@echo off
cd /d "%~dp0"
python serve_lan.py %*
if errorlevel 9009 py -3 serve_lan.py %*
pause
