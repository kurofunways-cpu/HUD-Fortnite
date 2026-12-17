@echo off
chcp 65001 >nul
cd /d "%~dp0"
title HUD V11.4.1
if exist ".venv\Scripts\python.exe" (
  ".venv\Scripts\python.exe" app.py
) else (
  echo Modo de demonstracao. Para video ou tela, execute instalar.bat.
  py -3 app.py
)
if errorlevel 1 (
  echo Verifique se o Python 3.11 ou 3.12 com Tk esta instalado.
  pause
  exit /b 1
)
