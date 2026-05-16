@echo off
cd /d "%~dp0"

set "NODE_EXE=%LOCALAPPDATA%\OpenAI\Codex\bin\node.exe"
if not exist "%NODE_EXE%" set "NODE_EXE=node"

echo Opening MoodTune...
echo.
echo A server window will stay open. Do not close it while using the site.
echo.

start "MoodTune Server" cmd /k ""%NODE_EXE%" "%~dp0server.js""
timeout /t 2 /nobreak >nul
start "" "http://localhost:4174"
