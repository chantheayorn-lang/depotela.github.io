@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Depot Telachetuch Vang Krong (LAN)
set HOST=0.0.0.0
node server.js
pause
