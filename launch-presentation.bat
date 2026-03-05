@echo off
title Allianz Presentation Launcher
echo ---------------------------------------------------
echo    STARTING ALLIANZ THESIS PRESENTATION
echo ---------------------------------------------------
echo.
echo [1/3] Initializing Local Server...
cd /d "%~dp0"

:: Check if node_modules exists, if not, warn user
if not exist "node_modules" (
    echo.
    echo [ERROR] node_modules not found. Installing dependencies...
    call npm install
)

:: Start Vite server in a new minimized window
start "Presentation Server" /min npm run dev

echo [2/3] Waiting for server to spin up...
timeout /t 4 >nul

echo [3/3] Launching Google Chrome...
:: Try to open Chrome specifically, fallback to default browser if chrome not in path
start chrome --new-window "http://localhost:5173" 2>nul || start http://localhost:5173

echo.
echo Done! You can minimize this window or close it if the presentation is running.
timeout /t 3 >nul
exit
