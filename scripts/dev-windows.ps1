# Bitta port: frontend build + Go. Docker shart emas (standart OS_SHELL_MOCK=1).

$ErrorActionPreference = "Stop"
$Root = Resolve-Path (Join-Path $PSScriptRoot "..")

$nodeDir = "C:\Program Files\nodejs"
if (Test-Path "$nodeDir\node.exe") {
    $env:Path = "$nodeDir;$env:Path"
}

if (-not $env:OS_SHELL_MOCK -or $env:OS_SHELL_MOCK -eq "") {
    $env:OS_SHELL_MOCK = "1"
}

function Find-Npm {
    $candidates = @(
        "C:\Program Files\nodejs\npm.cmd",
        "$env:ProgramFiles\nodejs\npm.cmd"
    )
    foreach ($p in $candidates) {
        if (Test-Path $p) { return $p }
    }
    $cmd = Get-Command npm.cmd -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    return $null
}

$npm = Find-Npm
if (-not $npm) {
    Write-Host "Node.js topilmadi. https://nodejs.org"
    exit 1
}

$webOut = Join-Path $Root "backend\web"
New-Item -ItemType Directory -Force -Path $webOut | Out-Null

Push-Location (Join-Path $Root "frontend")
& $npm install
if ($LASTEXITCODE -ne 0) { Pop-Location; exit $LASTEXITCODE }
& $npm run build
if ($LASTEXITCODE -ne 0) { Pop-Location; exit $LASTEXITCODE }
Pop-Location

Copy-Item -Path (Join-Path $Root "frontend\dist\*") -Destination $webOut -Recurse -Force

$env:WEB_ROOT = (Resolve-Path $webOut).Path
$env:HOST = "127.0.0.1"
if (-not $env:PORT) { $env:PORT = "8080" }

Write-Host "OS_SHELL_MOCK=$env:OS_SHELL_MOCK  — http://${env:HOST}:${env:PORT}"
Write-Host "Haqiqiy Docker: `$env:OS_SHELL_MOCK='0' qo'shib qayta ishga tushiring."

Push-Location (Join-Path $Root "backend")
go run ./cmd/server
