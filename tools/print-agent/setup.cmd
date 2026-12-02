@echo off
rem Itzuvishi print agent setup (S-236). Double-click on the PC next to the printer.
rem The studio gives a copy of this file with the computer code already inside (ITZ_TOKEN).
rem Running it again later = update the agent to the latest version.
title Itzuvishi print agent setup
set "ITZ_TOKEN="
set "D=%LOCALAPPDATA%\Itzuvishi"
if not exist "%D%" mkdir "%D%"
echo Downloading the installer...
curl.exe -fsSL -o "%D%\install.ps1" "https://www.hoshaya.co.il/tools/print-agent/install.ps1"
if errorlevel 1 (
  echo Download failed. Check the internet connection and try again.
  pause
  exit /b 1
)
powershell -NoProfile -ExecutionPolicy Bypass -File "%D%\install.ps1" -Token "%ITZ_TOKEN%"
