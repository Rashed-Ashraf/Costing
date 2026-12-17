@echo off
setlocal
title Smart BOM Pricer and Quotation Generator
cd /d "%~dp0"

echo ========================================================
echo    Smart BOM Pricer and Quotation Generator
echo ========================================================
echo.

:: Check Node.js
where node >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo [ERROR] Node.js was not detected on your system.
    echo Please install Node.js from https://nodejs.org/
    echo.
    pause
    exit /b 1
)

:: Check dependencies
if not exist "node_modules\" (
    echo [INFO] Installing project dependencies. Please wait...
    call npm install
    if %ERRORLEVEL% neq 0 (
        echo [ERROR] npm install failed.
        pause
        exit /b 1
    )
)

echo [INFO] Launching local server at http://localhost:3000 ...
echo [INFO] Opening your web browser automatically in 3 seconds...
echo.
echo ========================================================
echo   Application is running! Keep this window open.
echo   Press Ctrl+C to stop the server.
echo ========================================================
echo.

:: Open browser in background after short delay
start "" powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Seconds 3; Start-Process 'http://localhost:3000'"

:: Start the Next.js server
call npm run dev

if %ERRORLEVEL% neq 0 (
    echo.
    echo [NOTICE] Server has stopped.
    pause
)
