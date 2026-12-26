@echo off
chcp 65001 >nul
title Aura
cd /d "%~dp0"
"%~dp0python\python.exe" -P "%~dp0app\aura_launch.py"
if errorlevel 1 pause
