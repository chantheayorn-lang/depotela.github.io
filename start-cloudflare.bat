@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Depot Telachetuch Vang Krong - Cloudflare Tunnel
set TRUST_PROXY=cloudflare
set NO_LOGIN=
set HOST=127.0.0.1
node server.js
pause
