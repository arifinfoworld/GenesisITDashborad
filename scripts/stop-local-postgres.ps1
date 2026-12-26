$ErrorActionPreference = "Stop"

$dataDirectory = Join-Path $env:LOCALAPPDATA "ITDashboard\postgres-data"
$pgCtl = Join-Path $env:LOCALAPPDATA "Programs\ITDashboard\postgresql-18.7\bin\pg_ctl.exe"

if (-not (Test-Path (Join-Path $dataDirectory "PG_VERSION"))) {
  throw "The local dashboard PostgreSQL data directory is not initialized."
}
if (-not (Test-Path $pgCtl)) {
  throw "PostgreSQL 18.7 binaries are missing from the user-local installation."
}

& $pgCtl -D $dataDirectory status *> $null
if ($LASTEXITCODE -ne 0) {
  Write-Output "Dashboard PostgreSQL is already stopped."
  exit 0
}

& $pgCtl -D $dataDirectory -m fast -w -t 60 stop
if ($LASTEXITCODE -ne 0) {
  throw "Dashboard PostgreSQL could not be stopped cleanly."
}

Write-Output "Dashboard PostgreSQL stopped."
