# Running Without Docker

## Current Situation

Docker is not installed on your system. You have two options:

## Option 1: Install Docker Desktop (Recommended)

### Why Docker?
The application requires 4 database services:
- Neo4j (Graph database)
- MongoDB (Document database)  
- Redis (Cache)
- MinIO (Object storage)

Docker makes it easy to run all these with one command.

### Installation Steps:

1. **Download Docker Desktop**:
   - Visit: https://www.docker.com/products/docker-desktop/
   - Download Windows version
   - Requires Windows 10/11 Pro, Enterprise, or Education (with Hyper-V)
   - Or Windows 10/11 Home with WSL 2

2. **Install**:
   - Run the installer
   - Follow the setup wizard
   - Restart your computer when prompted

3. **Start Docker Desktop**:
   - Launch Docker Desktop from Start menu
   - Wait for it to start (green icon in system tray)

4. **Run the application**:
   ```bash
   docker compose up -d
   npm run dev
   ```

## Option 2: Run Tests Only (No Docker Needed)

The test suite uses mocked database connections and can run without any services:

### Run Tests:

```bash
npm test
```

Or use the batch script:

```bash
run-mock-mode.bat
```

### What You Can Do Without Docker:

✅ Run all unit tests
✅ Run property-based tests  
✅ Run integration tests (with mocks)
✅ Build the application (`npm run build`)
✅ Lint the code (`npm run lint`)

### What You Cannot Do Without Docker:

❌ Start the actual application server
❌ Test with real databases
❌ Upload and process actual content
❌ Use the API endpoints

## Option 3: Install Services Manually (Advanced)

If you don't want Docker, you can install each service manually:

### Neo4j:
- Download: https://neo4j.com/download/
- Install Neo4j Desktop or Community Edition
- Set password to `password`

### MongoDB:
- Download: https://www.mongodb.com/try/download/community
- Install MongoDB Community Server
- Create user: `admin` with password `password`

### Redis:
- Download: https://github.com/microsoftarchive/redis/releases
- Or use: https://redis.io/docs/getting-started/installation/install-redis-on-windows/

### MinIO:
- Download: https://min.io/download
- Run: `minio.exe server C:\minio-data`

Then update `.env` with the correct connection strings.

## Recommendation

**For development**: Install Docker Desktop (easiest)
**For testing only**: Use `npm test` (no installation needed)

## Current Status

You can run tests right now without any additional installation:

```bash
npm test
```

This will verify that all code is working correctly using mocked connections.
