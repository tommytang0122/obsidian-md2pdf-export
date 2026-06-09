@echo off
REM Usage: run.bat "C:\path\to\folder-or-file.md" [output.pdf]
REM First run installs deps automatically.
setlocal
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js not found. Install from https://nodejs.org & exit /b 1)
if not exist "node_modules\puppeteer-core" (echo [setup] installing dependencies... & call npm install || exit /b 1)
node "%~dp0make.js" %*
endlocal
