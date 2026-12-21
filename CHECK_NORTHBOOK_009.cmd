@echo off
setlocal
cd /d "%~dp0"
title Northbook 009 - Complete Verification
if not exist ".env" (
 echo ERROR: Set up .env and PostgreSQL first. See README.md.
 goto :stop
)
where npm >nul 2>nul
if errorlevel 1 (
 echo ERROR: Node.js/npm not found.
 goto :stop
)
if not exist "node_modules\next\package.json" (
 call npm ci
 if errorlevel 1 goto :stop
)
echo === 1 / 5: Source syntax and imports ===
call npm run check:source
if errorlevel 1 goto :stop
echo === 2 / 5: Offline regression smoke checks ===
call npm run smoke
if errorlevel 1 goto :stop
echo === 3 / 5: ESLint ===
call npm run lint
if errorlevel 1 goto :stop
echo === 4 / 5: Vitest ===
call npm test
if errorlevel 1 goto :stop
echo === 5 / 5: Next.js production build ===
call npm run build
if errorlevel 1 goto :stop
echo.
echo ALL CHECKS PASSED.
:stop
echo.
echo Press any key to close.
pause >nul
