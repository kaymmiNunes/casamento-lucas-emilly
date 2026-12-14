@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Instale o Node.js 18 ou superior antes de abrir o convite.
  pause
  exit /b 1
)
start "" http://localhost:8080
node scripts/serve.mjs 8080 .
pause
