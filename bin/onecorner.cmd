@echo off
setlocal
where node >nul 2>nul
if errorlevel 1 (
  echo One Corner requires Node.js 22 or later. Install Node.js and try again. 1>&2
  exit /b 1
)
node "%~dp0..\src\main.js" %*
exit /b %ERRORLEVEL%
