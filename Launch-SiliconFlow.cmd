@echo off
setlocal
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
 echo Python environment missing. Follow README.md first.
 exit /b 1
)
if exist ".cache\node\node.exe" set "PATH=%CD%\.cache\node;%PATH%"
".venv\Scripts\python.exe" launch.py %*
if errorlevel 1 (
 if "%~1"=="" pause
 exit /b 1
)
