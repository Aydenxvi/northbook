@echo off
setlocal
cd /d "%~dp0"
title Northbook 009 - COMPASS

echo ==================================================
echo     NORTHBOOK 009 / COMPASS - WINDOWS LAUNCHER
echo ==================================================
echo.
where node >nul 2>nul
if errorlevel 1 (
 echo ERROR: Install Node.js LTS first.
 goto :stop
)
where npm >nul 2>nul
if errorlevel 1 (
 echo ERROR: npm is not available.
 goto :stop
)
if not exist ".env" (
 echo ERROR: Set up .env and PostgreSQL first. See README.md.
 goto :stop
)
where docker >nul 2>nul
if errorlevel 1 (
 echo WARNING: Docker not found. Ensure PostgreSQL is running separately.
) else (
 docker inspect -f "{{.State.Running}}" finance-tracker-db 2>nul | findstr /C:"true" >nul
 if errorlevel 1 (
  echo ERROR: Existing container finance-tracker-db is not running.
  echo Start it in Docker Desktop. No database reset is necessary.
  goto :stop
 )
)
if not exist "node_modules\next\package.json" (
 echo Installing dependencies...
 call npm ci
 if errorlevel 1 goto :stop
)
echo.
echo Starting Northbook at http://localhost:3000
call npm run dev
:stop
echo.
echo Press any key to close.
pause >nul
