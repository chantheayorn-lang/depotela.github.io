@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Depot Telachetuch Vang Krong (no login)
set NO_LOGIN=1
node server.js
pause
