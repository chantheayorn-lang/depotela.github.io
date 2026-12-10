@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Depot Telachetuch Vang Krong
rem Stop the server when all app pages are closed
set AUTO_EXIT=1
set HOST=127.0.0.1
rem Open the browser after 3 seconds, so the server has time to start
start "" /min cmd /c "ping -n 4 127.0.0.1 >nul & start http://localhost:3000"
node server.js
if errorlevel 1 pause
