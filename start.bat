@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Depot Telachetuch Vang Krong
node server.js
pause
