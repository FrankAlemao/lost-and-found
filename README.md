# Lost & Found Registry

A Node.js and Express website for reporting, browsing, and managing lost and found belongings.

## Run locally

1. Install dependencies:

   ```sh
   npm install
   ```

2. Optionally copy `.env.example` to `.env` and configure Azure Storage or Application Insights.

3. Start the website:

   ```sh
   npm start
   ```

4. Open `http://localhost:3000`.

Without Azure Storage configuration, records are saved in the local `data.json` file and uploaded images are saved in `uploads/`. Both are intentionally excluded from version control.

## Configuration

- `PORT`: HTTP port, defaults to `3000`.
- `AZURE_STORAGE_CONNECTION_STRING`: Optional Azure Blob Storage connection string.
- `APPLICATIONINSIGHTS_CONNECTION_STRING`: Optional Azure Application Insights connection string.
