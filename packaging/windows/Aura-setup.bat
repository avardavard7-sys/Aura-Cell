@echo off
chcp 65001 >nul
title Aura - первая настройка
cd /d "%~dp0"
"%~dp0python\python.exe" -P -m sellbird setup
echo.
pause
