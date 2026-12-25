@echo off
cd /d "%~dp0"
if not exist "node_modules" (
  echo Installing dependencies for UniAtlas...
  call npm install
)
echo Starting UniAtlas at http://localhost:5173 ...
call npm run dev
