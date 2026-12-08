@echo off
set "PATH=C:\Users\Amanda Custodio\AppData\Local\nvm\v22.17.1;%PATH%"
cd /d "%~dp0"
if "%1"=="" (
  call npm start
) else (
  call npm %*
)
