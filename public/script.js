let currentSlide = 0;
const totalSlides = 8;
const slideshowTrack = document.getElementById('heroSlideshow');

if (slideshowTrack) {
    setInterval(() => {
        currentSlide = (currentSlide + 1) % totalSlides;
        const movePercentage = currentSlide * (100 / totalSlides);
        slideshowTrack.style.transform = `translateX(-${movePercentage}%)`;
    }, 2200);
}

function animateCounters() {
    const counters = document.querySelectorAll('.stat-number');
    counters.forEach(counter => {
        const target = parseFloat(counter.getAttribute('data-target'));
        const decimals = parseInt(counter.getAttribute('data-decimals')) || 0;
        const suffix = counter.getAttribute('data-suffix') || '';
        const duration = 1800;
        const steps = 40;
        const increment = target / steps;
        let current = 0;
        
        const timer = setInterval(() => {
            current += increment;
            if (current >= target) {
                counter.innerText = target.toFixed(decimals) + suffix;
                clearInterval(timer);
            } else {
                counter.innerText = current.toFixed(decimals) + suffix;
            }
        }, duration / steps);
    });
}

window.addEventListener('DOMContentLoaded', () => {
    animateCounters();
    if (window.location.hash === '#vault') {
        switchView('vault');
    }
});

function switchView(viewId) {
    document.querySelectorAll('.view-section').forEach(sec => sec.classList.remove('active'));
    document.querySelectorAll('.nav-links a').forEach(a => a.classList.remove('active'));
    
    const target = document.getElementById(viewId);
    if(target) target.classList.add('active');
    
    const navItem = document.getElementById('nav-' + viewId);
    if(navItem) navItem.classList.add('active');

    if (viewId === 'home') {
        animateCounters();
    }

    if(viewId === 'lost' || viewId === 'found') fetchItems();
    window.scrollTo(0, 0);
}

function toggleContactInput() {
    const type = document.getElementById('contactType').value;
    const phoneInput = document.getElementById('phoneNumberInput');
    const emailInput = document.getElementById('emailInput');
    
    if (phoneInput && emailInput) {
        if (type === 'phone') {
            phoneInput.style.display = 'block';
            emailInput.style.display = 'none';
        } else {
            phoneInput.style.display = 'none';
            emailInput.style.display = 'block';
        }
    }
}

let clickCount = 0;
const secretTrigger = document.getElementById('secretTrigger');
if (secretTrigger) {
    secretTrigger.addEventListener('click', () => {
        clickCount++;
        if (clickCount >= 5) {
            clickCount = 0;
            switchView('vault');
            document.getElementById('pinScreen').style.display = 'block';
            document.getElementById('adminDashboard').style.display = 'none';
            document.getElementById('pinInput').value = '';
        }
        setTimeout(() => { clickCount = 0; }, 1000);
    });
}

const pinInput = document.getElementById('pinInput');
if (pinInput) {
    pinInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') verifyPin();
    });
}

function verifyPin() {
    const pin = document.getElementById('pinInput').value;
    if (pin === '1234') {
        document.getElementById('pinScreen').style.display = 'none';
        document.getElementById('adminDashboard').style.display = 'block';
        fetchAdminItems();
    } else {
        alert('Invalid Security Pin. Access Denied.');
        document.getElementById('pinInput').value = '';
    }
}

function escapeHtml(str) {
    if (!str) return '';
    return str.toString()
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

const form = document.getElementById('itemForm');
if(form) {
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const submitBtn = document.getElementById('submitBtn');
        submitBtn.innerText = "TRANSMITTING TO CLOUD...";
        submitBtn.disabled = true;

        const contactType = document.getElementById('contactType').value;
        let finalContact = '';
        
        if (contactType === 'phone') {
            finalContact = document.getElementById('phoneNumberInput').value.trim();
            if(!finalContact) { 
                alert('Please enter a valid phone number.'); 
                submitBtn.innerText = "TRANSMIT ENTRY";
                submitBtn.disabled = false;
                return; 
            }
        } else {
            finalContact = document.getElementById('emailInput').value.trim();
            if(!finalContact) { 
                alert('Please enter an email address.'); 
                submitBtn.innerText = "TRANSMIT ENTRY";
                submitBtn.disabled = false;
                return; 
            }
        }

        const formData = new FormData();
        formData.append('type', document.getElementById('type').value);
        formData.append('title', document.getElementById('title').value);
        formData.append('description', document.getElementById('description').value);
        formData.append('contact', finalContact); 
        formData.append('image', document.getElementById('image').files[0]);

        try {
            const res = await fetch('/api/items', { method: 'POST', body: formData });
            const data = await res.json();
            
            if (res.ok) {
                alert('Item successfully registered on cloud database.');
                form.reset();
                toggleContactInput(); 
                switchView('lost');
            } else {
                alert(data.error || 'Transmission failed.');
            }
        } catch(err) {
            alert('Network error during upload.');
        } finally {
            submitBtn.innerText = "TRANSMIT ENTRY";
            submitBtn.disabled = false;
        }
    });
}

function generateContactButton(contactInfo, itemType) {
    if (!contactInfo) return '';
    const label = itemType === 'Lost' ? 'Contact Owner' : 'Contact Finder';
    const safeContact = escapeHtml(contactInfo);
    
    if (contactInfo.includes('+') || /^[0-9\s-+()]{8,}/.test(contactInfo)) {
        const cleanNum = contactInfo.replace(/\D/g, '');
        return `<a href="https://wa.me/${cleanNum}?text=Hello,%20regarding%20your%20${itemType.toLowerCase()}%20item%20listing%20on%20Lostfound." target="_blank" style="background:#25D366; color:#fff; text-decoration:none; padding:10px 15px; display:block; text-align:center; font-size:0.8rem; font-weight:bold; letter-spacing:1px; margin-top:10px;">💬 ${label} via WhatsApp</a>`;
    } else if (contactInfo.includes('@')) {
        return `<a href="mailto:${safeContact}?subject=Regarding Lostfound ${itemType} Item" style="background:var(--accent); color:#000; text-decoration:none; padding:10px 15px; display:block; text-align:center; font-size:0.8rem; font-weight:bold; letter-spacing:1px; margin-top:10px;">✉️ ${label} via Email</a>`;
    }
    return `<p style="font-size:0.85rem; color:var(--accent); margin-top:5px;">Contact: ${safeContact}</p>`;
}

let globalItems = [];

async function fetchItems() {
    try {
        const res = await fetch('/api/items');
        globalItems = await res.json();
        applyFilters('lost');
        applyFilters('found');
    } catch(e) { console.error(e); }
}

function applyFilters(page) {
    let query = '', sort = 'latest', year = 'all', category = 'all';

    if (page === 'lost') {
        query = document.getElementById('searchLost').value.toLowerCase();
        sort = document.getElementById('sortLost').value;
        year = document.getElementById('yearLost').value;
        category = 'Lost';
    } else if (page === 'found') {
        query = document.getElementById('searchFound').value.toLowerCase();
        sort = document.getElementById('sortFound').value;
        year = document.getElementById('yearFound').value;
        category = 'Found';
    } else if (page === 'vault') {
        query = document.getElementById('searchVault').value.toLowerCase();
        sort = document.getElementById('sortVault').value;
        year = document.getElementById('yearVault').value;
        category = document.getElementById('catVault').value;
    }

    let filtered = globalItems.filter(item => {
        if (category !== 'all' && item.type !== category) return false;
        if (query && !item.title.toLowerCase().includes(query) && !item.description.toLowerCase().includes(query)) {
            return false;
        }
        if (year !== 'all') {
            const itemYear = item.createdAt ? new Date(item.createdAt).getFullYear().toString() : '2026';
            if (itemYear !== year) return false;
        }
        return true;
    });

    filtered.sort((a, b) => {
        const dateA = new Date(a.createdAt || 0);
        const dateB = new Date(b.createdAt || 0);
        return sort === 'latest' ? dateB - dateA : dateA - dateB;
    });

    if (page === 'lost') {
        renderGrid('lostList', filtered);
    } else if (page === 'found') {
        renderGrid('foundList', filtered);
    } else if (page === 'vault') {
        renderAdminGrid(filtered);
    }
}

// Open Luxury Details Modal
function openItemModal(title, description, imageUrl, type, date, contact) {
    document.getElementById('modalImg').src = imageUrl;
    document.getElementById('modalTitle').innerText = title;
    document.getElementById('modalDesc').innerText = description;
    document.getElementById('modalDate').innerText = date;
    
    const badge = document.getElementById('modalBadge');
    badge.className = `badge ${type.toLowerCase()}`;
    badge.innerText = type;

    const contactArea = document.getElementById('modalContactArea');
    contactArea.innerHTML = generateContactButton(contact, type);

    document.getElementById('itemModal').style.display = 'flex';
}

function closeModal() {
    document.getElementById('itemModal').style.display = 'none';
}

// Bridge function: Allows Person B to instantly convert a Lost item into a Found item
async function foundThisItem(id, title) {
    const finderContact = prompt(`You are marking "${title}" as found. Please enter your WhatsApp or Email so the owner can contact you:`);
    if (!finderContact || finderContact.trim() === '') return;

    const res = await fetch(`/api/items/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'Found', contact: finderContact })
    });

    if (res.ok) {
        alert('🎉 Success! This item has been moved to the Found Property Inventory with your contact info.');
        fetchItems(); // Refresh galleries instantly
        switchView('found'); // Jump to found page to see it
    } else {
        alert('Failed to update item status.');
    }
}

function renderGrid(elementId, items) {
    const container = document.getElementById(elementId);
    container.innerHTML = '';

    if (items.length === 0) {
        container.innerHTML = '<p style="color:var(--text-muted); grid-column: 1/-1; text-align:center; padding: 20px;">No records match your search criteria.</p>';
        return;
    }

    items.forEach(item => {
        const dateStr = item.createdAt ? new Date(item.createdAt).toLocaleDateString() : 'Recent';
        const escapedTitle = escapeHtml(item.title).replace(/'/g, "\\'");
        const escapedDesc = escapeHtml(item.description).replace(/'/g, "\\'").replace(/\n/g, ' ');
        const escapedImg = escapeHtml(item.imageUrl);
        const escapedContact = escapeHtml(item.contact || '');

        // If it's a Lost item, give finders a direct button to bridge it to the Found inventory!
        let finderBridgeButton = '';
        if (item.type === 'Lost') {
            finderBridgeButton = `<button onclick="event.stopPropagation(); foundThisItem('${item.id}', '${escapedTitle}')" style="background:var(--accent); color:#000; border:none; padding:8px; cursor:pointer; font-size:0.75rem; font-weight:bold; letter-spacing:1px; width:100%; margin-top:8px;">🔍 I Found This Item!</button>`;
        }

        const actionButton = generateContactButton(item.contact, item.type);

        container.innerHTML += `
            <div class="item-card" onclick="openItemModal('${escapedTitle}', '${escapedDesc}', '${escapedImg}', '${item.type}', '${dateStr}', '${escapedContact}')">
                <img src="${escapedImg}" alt="Item">
                <div style="display:flex; justify-content:space-between; align-items:center;">
                    <span class="badge ${item.type.toLowerCase()}">${item.type}</span>
                    <span class="date-stamp">${dateStr}</span>
                </div>
                <h3>${escapeHtml(item.title)}</h3>
                <p>${escapeHtml(item.description)}</p>
                ${finderBridgeButton}
                ${actionButton}
            </div>
        `;
    });
}

async function fetchAdminItems() {
    try {
        const res = await fetch('/api/items');
        globalItems = await res.json();
        applyFilters('vault');
    } catch(e) { console.error(e); }
}

function renderAdminGrid(items) {
    const adminList = document.getElementById('adminList');
    adminList.innerHTML = '';

    if (items.length === 0) {
        adminList.innerHTML = '<p style="color:var(--text-muted); grid-column: 1/-1; text-align:center; padding: 20px;">No matching database records found.</p>';
        return;
    }

    items.forEach(item => {
        const dateStr = item.createdAt ? new Date(item.createdAt).toLocaleString() : 'Recent';
        const escapedTitle = escapeHtml(item.title).replace(/'/g, "\\'");
        const escapedDesc = escapeHtml(item.description).replace(/'/g, "\\'").replace(/\n/g, ' ');
        const escapedImg = escapeHtml(item.imageUrl);
        const escapedContact = escapeHtml(item.contact || '');

        adminList.innerHTML += `
            <div class="item-card" id="admin-card-${escapeHtml(item.id)}" onclick="openItemModal('${escapedTitle}', '${escapedDesc}', '${escapedImg}', '${item.type}', '${dateStr}', '${escapedContact}')">
                <img src="${escapedImg}" alt="Item">
                <div style="display:flex; justify-content:space-between; align-items:center;">
                    <span class="badge ${item.type.toLowerCase()}">${item.type}</span>
                    <span class="date-stamp">${dateStr}</span>
                </div>
                <h3>${escapeHtml(item.title)}</h3>
                <p>${escapeHtml(item.description)}</p>
                <p style="font-size:0.75rem; color:var(--accent);">Contact: ${escapeHtml(item.contact || 'N/A')}</p>
                
                <div style="display:flex; flex-direction:column; gap:8px; margin-top:10px;" onclick="event.stopPropagation()">
                    <button onclick="resolveItem('${escapeHtml(item.id)}', '${escapedTitle}')" style="background:#25D366; color:#000; border:none; padding:8px; cursor:pointer; font-size:0.75rem; font-weight:bold; letter-spacing:1px; width:100%;">✓ Mark as Reunited</button>
                    <div style="display:flex; gap:8px;">
                        <button onclick="enableInlineEdit('${escapeHtml(item.id)}', '${escapedTitle}', '${escapedDesc}', '${escapeHtml(item.type)}', '${escapedContact}')" style="background:#c5a059; color:#000; border:none; padding:8px 12px; cursor:pointer; font-size:0.75rem; letter-spacing:1px; flex:1; font-weight:bold;">Edit</button>
                        <button onclick="deleteItem('${escapeHtml(item.id)}')" style="background:#ff4d4d; color:#fff; border:none; padding:8px 12px; cursor:pointer; font-size:0.75rem; letter-spacing:1px; flex:1; font-weight:bold;">Purge</button>
                    </div>
                </div>
            </div>
        `;
    });
}

function enableInlineEdit(id, title, desc, type, contact) {
    const card = document.getElementById(`admin-card-${id}`);
    const cleanContact = (contact === 'undefined' || contact === 'null') ? '' : contact;
    
    card.innerHTML = `
        <label style="font-size:0.7rem; color:var(--accent); font-weight:bold; letter-spacing:1px;">EDIT RECORD</label>
        
        <label style="font-size:0.65rem; color:var(--text-muted); margin-top:4px;">Status / Type:</label>
        <select id="edit-type-${id}" style="padding:8px; font-size:0.8rem;">
            <option value="Lost" ${type==='Lost'?'selected':''}>Lost</option>
            <option value="Found" ${type==='Found'?'selected':''}>Found</option>
        </select>
        
        <label style="font-size:0.65rem; color:var(--text-muted);">Item Title:</label>
        <input type="text" id="edit-title-${id}" value="${escapeHtml(title)}" style="padding:8px; font-size:0.8rem;">
        
        <label style="font-size:0.65rem; color:var(--text-muted);">Description:</label>
        <textarea id="edit-desc-${id}" rows="2" style="padding:8px; font-size:0.8rem;">${escapeHtml(desc)}</textarea>
        
        <label style="font-size:0.65rem; color:var(--text-muted);">Contact (Phone / Email):</label>
        <input type="text" id="edit-contact-${id}" value="${escapeHtml(cleanContact)}" placeholder="e.g. +91 9876543210" style="padding:8px; font-size:0.8rem;">
        
        <div style="display:flex; gap:10px; margin-top:10px;" onclick="event.stopPropagation()">
            <button onclick="saveInlineEdit('${id}')" style="background:#51cf66; color:#000; border:none; padding:8px; cursor:pointer; font-size:0.75rem; font-weight:bold; flex:1;">Save</button>
            <button onclick="fetchAdminItems()" style="background:#888; color:#fff; border:none; padding:8px; cursor:pointer; font-size:0.75rem; font-weight:bold; flex:1;">Cancel</button>
        </div>
    `;
}

async function saveInlineEdit(id) {
    const title = document.getElementById(`edit-title-${id}`).value;
    const description = document.getElementById(`edit-desc-${id}`).value;
    const type = document.getElementById(`edit-type-${id}`).value;
    const contact = document.getElementById(`edit-contact-${id}`).value;

    const res = await fetch(`/api/items/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, description, type, contact })
    });

    if (res.ok) {
        alert('Record updated successfully.');
        fetchAdminItems();
    } else {
        alert('Failed to update record.');
    }
}

async function resolveItem(id, title) {
    if(confirm(`Has "${title}" been successfully reunited with its owner? This will archive and remove it from the public registry.`)) {
        const res = await fetch(`/api/items/${id}`, { method: 'DELETE' });
        if (res.ok) {
            alert('🎉 Asset successfully marked as reunited! It has been removed from the public registry.');
            fetchAdminItems();
        } else {
            alert('Failed to update status.');
        }
    }
}

async function deleteItem(id) {
    if(confirm('Are you sure you want to purge this record from the archive?')) {
        await fetch(`/api/items/${id}`, { method: 'DELETE' });
        fetchAdminItems();
    }
}