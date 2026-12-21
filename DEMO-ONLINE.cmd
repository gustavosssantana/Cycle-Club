@echo off
chcp 65001 >nul
title Cycle Club - Demo online
cd /d "%~dp0"

where cloudflared >nul 2>nul
if errorlevel 1 (
  if not exist "C:\Program Files (x86)\cloudflared\cloudflared.exe" (
    echo Instalando o Cloudflare Tunnel (gratis, so na primeira vez)...
    winget install --id Cloudflare.cloudflared -e --accept-source-agreements --accept-package-agreements
  )
)

node scripts\demo-online.mjs
echo.
echo A demo foi encerrada. Pode fechar esta janela.
pause
