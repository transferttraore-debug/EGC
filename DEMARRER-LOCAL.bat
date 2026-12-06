@echo off
setlocal
cd /d "%~dp0"
echo Demarrage de GESTION RH & PAIE sur http://localhost:8000
start "Gestion RH PWA" /min cmd /c "py -m http.server 8000"
timeout /t 2 /nobreak >nul
start "" http://localhost:8000
