@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"

set PORT=8080

if not exist "dist" (
    echo Gerando build de producao em dist\ ...
    call npm run build
)

set LOCAL_IP=localhost
for /f "usebackq tokens=*" %%i in (`powershell -NoProfile -Command "(Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.InterfaceAlias -notmatch 'Loopback' -and $_.IPAddress -notmatch '^169\.254' } | Select-Object -First 1).IPAddress"`) do (
    set LOCAL_IP=%%i
)

echo ==================================================
echo   RoadFlow — Servidor Local Offline-First
echo ==================================================
echo   PC:      http://localhost:%PORT%
echo   Celular: http://%LOCAL_IP%:%PORT%  (mesma rede Wi-Fi)
echo ==================================================
echo   Feche esta janela ou pressione Ctrl+C para sair.
echo.

start "" "http://localhost:%PORT%"

where py >nul 2>nul
if %errorlevel%==0 (
    py -m http.server %PORT% --directory dist --bind 0.0.0.0
    goto :eof
)

where python >nul 2>nul
if %errorlevel%==0 (
    python -m http.server %PORT% --directory dist --bind 0.0.0.0
    goto :eof
)

where npx >nul 2>nul
if %errorlevel%==0 (
    npx serve -s dist -l %PORT%
    goto :eof
)

echo Erro: Python ou Node.js (npx) nao encontrado.
pause
