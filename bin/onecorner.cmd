@echo off
setlocal
where node >nul 2>nul
if errorlevel 1 (
  echo One Corner requires Node.js 22 or later. Install Node.js and try again. 1>&2
  exit /b 1
)
if not exist "%~dp0..\src\main.js" (
  echo One Corner entry file not found next to bin\onecorner.cmd. 1>&2
  exit /b 1
)
node "%~dp0..\src\main.js" %*
exit /b %ERRORLEVEL%
