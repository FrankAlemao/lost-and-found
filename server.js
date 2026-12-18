require('dotenv').config();
// Initialize Azure Application Insights
const appInsights = require('applicationinsights');
if (process.env.APPLICATIONINSIGHTS_CONNECTION_STRING) {
    appInsights.setup(process.env.APPLICATIONINSIGHTS_CONNECTION_STRING)
        .setAutoCollectRequests(true)
        .setAutoCollectPerformance(true, true)
        .setAutoCollectExceptions(true)
        .setAutoCollectDependencies(true)
        .setAutoCollectConsole(true)
        .start();
}

// ... existing code (const express = require('express'); etc.) ...
const express = require('express');
const multer = require('multer');
const { BlobServiceClient } = require('@azure/storage-blob');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(express.json());
app.use(express.static('public'));
app.use('/uploads', express.static('uploads'));

const upload = multer({ 
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        if (file.mimetype && file.mimetype.startsWith('image/')) {
            cb(null, true);
        } else {
            cb(new Error('Only image files are permitted.'), false);
        }
    }
});

if (!fs.existsSync('./uploads')) fs.mkdirSync('./uploads');
const LOCAL_DB_FILE = path.join(__dirname, 'data.json');

const AZURE_STORAGE_CONNECTION_STRING = process.env.AZURE_STORAGE_CONNECTION_STRING;
const containerName = "itemimages";

async function getContainerClient() {
    if (!AZURE_STORAGE_CONNECTION_STRING) return null;
    try {
        const blobServiceClient = BlobServiceClient.fromConnectionString(AZURE_STORAGE_CONNECTION_STRING);
        const containerClient = blobServiceClient.getContainerClient(containerName);
        await containerClient.createIfNotExists({ access: 'blob' });
        return containerClient;
    } catch(e) {
        return null;
    }
}

async function loadItems() {
    try {
        const containerClient = await getContainerClient();
        if (containerClient) {
            const blobClient = containerClient.getBlobClient('items.json');
            if (await blobClient.exists()) {
                const downloadResponse = await blobClient.download();
                const downloaded = await streamToString(downloadResponse.readableStreamBody);
                return JSON.parse(downloaded);
            }
            return [];
        } else {
            if (fs.existsSync(LOCAL_DB_FILE)) {
                const data = fs.readFileSync(LOCAL_DB_FILE, 'utf8');
                return JSON.parse(data);
            }
            return [];
        }
    } catch (e) {
        return [];
    }
}

async function saveItems(itemsArray) {
    try {
        const containerClient = await getContainerClient();
        if (containerClient) {
            const blockBlobClient = containerClient.getBlockBlobClient('items.json');
            const data = JSON.stringify(itemsArray);
            await blockBlobClient.upload(data, data.length, { overwrite: true });
        } else {
            fs.writeFileSync(LOCAL_DB_FILE, JSON.stringify(itemsArray, null, 2));
        }
    } catch (e) {
        console.error("Save error", e);
    }
}

async function streamToString(readableStream) {
    return new Promise((resolve, reject) => {
        const chunks = [];
        readableStream.on("data", (data) => {
            chunks.push(data instanceof Buffer ? data : Buffer.from(data));
        });
        readableStream.on("end", () => {
            resolve(Buffer.concat(chunks).toString("utf8"));
        });
        readableStream.on("error", reject);
    });
}

app.get('/api/items', async (req, res) => {
    try {
        const items = await loadItems();
        res.json(items);
    } catch (err) {
        res.status(500).json({ error: "Failed to fetch items" });
    }
});

app.post('/api/items', (req, res) => {
    upload.single('image')(req, res, async (err) => {
        if (err) return res.status(400).json({ error: err.message });

        try {
            const { type, title, description, contact } = req.body;
            if (!type || !title || !description) {
                return res.status(400).json({ error: "Missing required fields." });
            }

            let imageUrl = "https://images.unsplash.com/photo-1584438784894-089d6a62b8fa?auto=format&fit=crop&w=500&q=80";
            const containerClient = await getContainerClient();

            if (req.file) {
                if (containerClient) {
                    const blobName = `${uuidv4()}-${req.file.originalname}`;
                    const blockBlobClient = containerClient.getBlockBlobClient(blobName);
                    await blockBlobClient.upload(req.file.buffer, req.file.buffer.length);
                    imageUrl = blockBlobClient.url;
                } else {
                    const localFileName = `${uuidv4()}-${req.file.originalname}`;
                    const localPath = path.join(__dirname, 'uploads', localFileName);
                    fs.writeFileSync(localPath, req.file.buffer);
                    imageUrl = `/uploads/${localFileName}`;
                }
            }

            const newItem = { 
                id: uuidv4(), 
                type, 
                title, 
                description, 
                contact: contact || '', 
                imageUrl, 
                status: 'Active', // Active or Claim Pending
                claimNote: '',
                createdAt: new Date().toISOString()
            };

            const items = await loadItems();
            items.push(newItem);
            await saveItems(items);

            res.status(201).json(newItem);
        } catch (serverErr) {
            res.status(500).json({ error: "Internal server error" });
        }
    });
});

app.put('/api/items/:id', async (req, res) => {
    try {
        const { title, description, type, contact, status, claimNote } = req.body;
        let items = await loadItems();
        items = items.map(item => {
            if (item.id === req.params.id) {
                return { 
                    ...item, 
                    title: title !== undefined ? title : item.title, 
                    description: description !== undefined ? description : item.description,
                    type: type !== undefined ? type : item.type,
                    contact: contact !== undefined ? contact : item.contact,
                    status: status !== undefined ? status : item.status,
                    claimNote: claimNote !== undefined ? claimNote : item.claimNote
                };
            }
            return item;
        });
        await saveItems(items);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: "Error updating item" });
    }
});

app.delete('/api/items/:id', async (req, res) => {
    try {
        let items = await loadItems();
        items = items.filter(i => i.id !== req.params.id);
        await saveItems(items);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: "Error deleting item" });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running securely on port ${PORT}`));