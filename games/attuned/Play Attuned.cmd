@echo off
title Attuned
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is needed to run the game: https://nodejs.org
  pause
  exit /b 1
)
node tools\serve.mjs --lan --open
pause
