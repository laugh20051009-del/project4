@echo off
cd /d "%~dp0"

set "NODE_EXE=%LOCALAPPDATA%\OpenAI\Codex\bin\node.exe"
if not exist "%NODE_EXE%" set "NODE_EXE=node"

echo MoodTune is starting at http://localhost:4174
echo Keep this window open while using the site.
echo.
echo Node: %NODE_EXE%
echo Project: %CD%
echo.
"%NODE_EXE%" server.js

echo.
echo MoodTune stopped or failed to start.
echo If you see an error above, send it to Codex.
pause
