@echo off
cd /d "%~dp0server"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Install the LTS version from https://nodejs.org then run this file again.
  pause
  exit /b 1
)
if not exist .env (
  copy .env.example .env >nul
  echo Opening .env - put your MySQL password after DB_PASSWORD=, save, then run this file again.
  notepad .env
  exit /b
)
if not exist node_modules (
  call npm install
  if errorlevel 1 (
    echo npm install failed. Check your internet connection and try again.
    pause
    exit /b 1
  )
)
node server.js
pause
