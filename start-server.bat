@echo off
chcp 65001 >nul
title Azur Lane Juustagram Maker Server
echo Starting Azur Lane Juustagram Maker on http://127.0.0.1:8080 ...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server.ps1" -Port 8080 -OpenBrowser
pause
