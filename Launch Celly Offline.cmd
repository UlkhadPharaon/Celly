@echo off
setlocal EnableExtensions
cd /d "%~dp0"
set "CELLY_PORT=4173"
set "CELLY_URL=http://127.0.0.1:4173/"
if not exist "dist\index.html" goto missing
call :probe
if not errorlevel 1 goto ready
set "NODE=node.exe"
if exist "%~dp0runtime\node.exe" set "NODE=%~dp0runtime\node.exe"
"%NODE%" --version >nul 2>&1
if errorlevel 1 goto missing
start "Celly offline server" /min "%NODE%" "%~dp0scripts\serve-local.mjs"
for /l %%i in (1,1,12) do (
  call :probe
  if not errorlevel 1 goto ready
  ping -n 2 127.0.0.1 >nul
)
echo Celly could not start. Check whether port 4173 is already occupied.
goto fail
:missing
echo Celly requires the built dist folder and Node.js 24. See README.md.
goto fail
:probe
powershell.exe -NoProfile -NonInteractive -Command "try { $r = Invoke-WebRequest -UseBasicParsing '%CELLY_URL%' -Method Head -TimeoutSec 1; if ($r.Headers['X-Celly-Offline'] -eq '1') { exit 0 } } catch {}; exit 1" >nul 2>&1
exit /b %errorlevel%
:ready
if /i not "%~1"=="test" start "" "%CELLY_URL%"
exit /b 0
:fail
if /i not "%~1"=="test" pause
exit /b 1
