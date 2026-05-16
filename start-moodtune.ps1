$ErrorActionPreference = "Stop"
Set-Location -LiteralPath $PSScriptRoot

$node = Join-Path $env:LOCALAPPDATA "OpenAI\Codex\bin\node.exe"
if (-not (Test-Path -LiteralPath $node)) {
  $node = "node"
}

Write-Host "MoodTune is starting at http://localhost:4174"
Write-Host "Keep this window open while using the site."
Write-Host ""
Write-Host "Node: $node"
Write-Host "Project: $PWD"
Write-Host ""

& $node server.js
