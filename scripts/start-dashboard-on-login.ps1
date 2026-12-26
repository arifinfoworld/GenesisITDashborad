$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $PSScriptRoot
$stateDirectory = Join-Path $env:LOCALAPPDATA "ITDashboard"
$logFile = Join-Path $stateDirectory "dashboard-startup.log"
$stdoutFile = Join-Path $stateDirectory "next-dev.stdout.log"
$stderrFile = Join-Path $stateDirectory "next-dev.stderr.log"
$dashboardUrl = "http://localhost:3000/login"

New-Item -ItemType Directory -Path $stateDirectory -Force | Out-Null
"[$(Get-Date -Format o)] Starting IT Dashboard startup." | Add-Content -Path $logFile

try {
  & (Join-Path $PSScriptRoot "start-local-postgres.ps1") *>> $logFile
} catch {
  "[$(Get-Date -Format o)] PostgreSQL startup failed: $_" | Add-Content -Path $logFile
  throw
}

function Test-DashboardReady {
  try {
    $response = Invoke-WebRequest -Uri $dashboardUrl -UseBasicParsing -TimeoutSec 5
    return $response.StatusCode -eq 200
  } catch {
    return $false
  }
}

if (-not (Test-DashboardReady)) {
  $listener = Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue |
    Select-Object -First 1

  if ($listener) {
    throw "Port 3000 is already in use, but the IT Dashboard is not responding there."
  }

  Start-Process `
    -FilePath $env:ComSpec `
    -ArgumentList @("/d", "/s", "/c", "npm run dev") `
    -WorkingDirectory $projectRoot `
    -WindowStyle Hidden `
    -RedirectStandardOutput $stdoutFile `
    -RedirectStandardError $stderrFile

  $deadline = (Get-Date).AddSeconds(120)
  while ((Get-Date) -lt $deadline -and -not (Test-DashboardReady)) {
    Start-Sleep -Seconds 2
  }
}

if (-not (Test-DashboardReady)) {
  "[$(Get-Date -Format o)] Dashboard did not become ready. See $stdoutFile and $stderrFile." |
    Add-Content -Path $logFile
  throw "IT Dashboard did not become ready within 120 seconds."
}

"[$(Get-Date -Format o)] Dashboard is ready at http://localhost:3000." | Add-Content -Path $logFile
Start-Process "http://localhost:3000"