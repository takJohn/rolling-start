@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Install Node.js 20 or later from nodejs.org first. & pause & exit /b 1)
node host.mjs --open
if errorlevel 1 pause
