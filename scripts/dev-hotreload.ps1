# Backend :8080 + alohida terminalda: cd frontend; npm run dev
# Docker shart emas (mock).

$ErrorActionPreference = "Stop"
$Root = Resolve-Path (Join-Path $PSScriptRoot "..")

$nodeDir = "C:\Program Files\nodejs"
if (Test-Path "$nodeDir\node.exe") {
    $env:Path = "$nodeDir;$env:Path"
}

if (-not $env:OS_SHELL_MOCK -or $env:OS_SHELL_MOCK -eq "") {
    $env:OS_SHELL_MOCK = "1"
}

$env:WEB_ROOT = Join-Path $Root "backend\web"
New-Item -ItemType Directory -Force -Path $env:WEB_ROOT | Out-Null
$env:HOST = "127.0.0.1"
$env:PORT = "8080"

Write-Host "API (mock=$env:OS_SHELL_MOCK): http://127.0.0.1:8080"
Write-Host "2-terminal: cd `"$Root\frontend`"; npm.cmd run dev  →  http://127.0.0.1:5173"

Push-Location (Join-Path $Root "backend")
go run ./cmd/server
