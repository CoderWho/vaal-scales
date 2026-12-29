@echo off
rem Kurmadan dener: kodu derler, uygulamayi acar ve bu pencereyi kapatir.
cd /d "%~dp0"
if not exist node_modules\electron\dist\electron.exe (
  echo Installing dependencies...
  call npm install || goto fail
  call node node_modules\electron\install.js || goto fail
)
echo Building...
node tools\build.mjs || goto fail
start "" "node_modules\electron\dist\electron.exe" .
exit /b 0
:fail
echo.
echo Could not start. The error is above.
pause
exit /b 1
