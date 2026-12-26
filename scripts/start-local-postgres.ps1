$ErrorActionPreference = "Stop"

$postgresHome = Join-Path $env:LOCALAPPDATA "Programs\ITDashboard\postgresql-18.7"
$dataDirectory = Join-Path $env:LOCALAPPDATA "ITDashboard\postgres-data"
$pgCtl = Join-Path $postgresHome "bin\pg_ctl.exe"

if (-not (Test-Path (Join-Path $dataDirectory "PG_VERSION"))) {
  throw "The local dashboard PostgreSQL data directory is not initialized."
}
if (-not (Test-Path $pgCtl)) {
  throw "PostgreSQL 18.7 binaries are missing from the user-local installation."
}

& $pgCtl -D $dataDirectory status *> $null
if ($LASTEXITCODE -eq 0) {
  Write-Output "Dashboard PostgreSQL is already running on 127.0.0.1:5433."
  exit 0
}

if (Get-NetTCPConnection -LocalPort 5433 -State Listen -ErrorAction SilentlyContinue) {
  throw "Port 5433 is occupied by a process other than the dashboard PostgreSQL instance."
}

$logFile = Join-Path (Split-Path -Parent $dataDirectory) "postgresql.log"
& $pgCtl -D $dataDirectory -l $logFile -o "-h 127.0.0.1 -p 5433" -w -t 60 start
if ($LASTEXITCODE -ne 0) {
  throw "Dashboard PostgreSQL could not start. Check $logFile."
}

Write-Output "Dashboard PostgreSQL started on 127.0.0.1:5433."
