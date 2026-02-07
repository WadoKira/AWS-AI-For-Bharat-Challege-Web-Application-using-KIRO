@echo off
echo ============================================
echo BharatContent AI - Mock Mode (No Docker)
echo ============================================
echo.
echo WARNING: Running in MOCK mode without databases.
echo This is for testing purposes only.
echo.
echo For full functionality, install Docker Desktop:
echo https://www.docker.com/products/docker-desktop/
echo.
echo Starting tests (tests use mocked connections)...
echo.
npm test
