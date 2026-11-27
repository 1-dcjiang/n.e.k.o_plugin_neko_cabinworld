@echo off
setlocal
cd /d "%~dp0"

set "NEKO_PYTHON="
if exist "%~dp0.venv\Scripts\python.exe" set "NEKO_PYTHON=%~dp0.venv\Scripts\python.exe"
if not defined NEKO_PYTHON (
  where py >nul 2>nul
  if not errorlevel 1 set "NEKO_PYTHON=py -3"
)
if not defined NEKO_PYTHON (
  where python >nul 2>nul
  if not errorlevel 1 set "NEKO_PYTHON=python"
)
if not defined NEKO_PYTHON (
  echo.
  echo [ERROR] Python 3.10 or newer was not found.
  echo.
  pause
  exit /b 1
)

echo.
echo Starting Neko Cabin V2 frontend and backend...
echo N.E.K.O host is not required.
echo.
%NEKO_PYTHON% "%~dp0tools\dev\standalone_server.py" %*
set "EXIT_CODE=%ERRORLEVEL%"
if not "%EXIT_CODE%"=="0" (
  echo.
  echo [ERROR] Local server exited with code %EXIT_CODE%.
  pause
)
exit /b %EXIT_CODE%
