@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
    echo Node.js is missing. Install the LTS version from https://nodejs.org and start this file again.
    pause
    exit /b 1
)
rem Installs on the first start, and again when an update brought other packages.
fc /b package-lock.json node_modules\klopa-installed.txt >nul 2>nul
if errorlevel 1 (
    echo Installing the packages. This takes a few minutes.
    call npm ci
    if errorlevel 1 (
        pause
        exit /b 1
    )
    copy /y package-lock.json node_modules\klopa-installed.txt >nul
)
start "" /b cmd /c "timeout /t 8 /nobreak >nul & start http://localhost:3000"
call npm run dev
pause
