@echo off
echo Starting BharatContent AI Platform...
echo.
echo NOTE: This application requires the following services to be running:
echo   - Neo4j (port 7687)
echo   - MongoDB (port 27017)
echo   - Redis (port 6379)
echo   - MinIO (port 9000)
echo.
echo To start these services with Docker, run:
echo   docker compose up -d
echo.
echo Starting application in development mode...
npm run dev
