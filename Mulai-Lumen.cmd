@echo off
chcp 65001 >nul
cd /d "%~dp0app"
if not exist node_modules (
  echo Menyiapkan dependensi pertama kali...
  call npm install --no-audit --no-fund
)
if not exist dist (
  echo Membangun Lumen Reader...
  call npm run build
)
node server.mjs
