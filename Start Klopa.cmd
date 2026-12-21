@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
    echo Node.js is missing. Install the LTS version from https://nodejs.org and start this file again.
    pause
    exit /b 1
)
if not exist node_modules (
    echo First start: installing the packages. This takes a few minutes.
    call npm ci
    if errorlevel 1 (
        pause
        exit /b 1
    )
)
start "" /b cmd /c "timeout /t 8 /nobreak >nul & start http://localhost:3000"
call npm run dev
pause
