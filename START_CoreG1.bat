@echo off
title CoreG1 Desktop Application

echo ========================================
echo   CoreG1 Pharmacy Management System
echo ========================================
echo.
echo Starting application...
echo.

REM Check if node_modules exists
if not exist "node_modules\" (
    echo Installing dependencies...
    call npm install
    echo.
)

REM Check if renderer/node_modules exists
if not exist "renderer\node_modules\" (
    echo Installing renderer dependencies...
    cd renderer
    call npm install
    cd ..
    echo.
)

REM Check if renderer/dist exists
if not exist "renderer\dist\" (
    echo Building renderer for first time...
    cd renderer
    call npm run build
    cd ..
    echo.
)

echo Starting CoreG1...
echo.
echo The application window will open shortly.
echo Do NOT close this window - it keeps the app running.
echo.

REM Start the Electron app
npx electron .

pause
