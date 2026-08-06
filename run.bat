@echo off
cd /d "%~dp0"
if not exist node_modules (
  echo Installing dependencies...
  call npm install
  if errorlevel 1 goto :error
)
call npm run build
if errorlevel 1 goto :error
pause
exit /b 0

:error
echo.
echo The poster build failed. Review the error shown above.
pause
exit /b 1
