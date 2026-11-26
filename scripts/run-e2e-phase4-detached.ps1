# Fully-detached Phase 4 E2E runner: starts services if needed, runs e2e-phase4,
# writes all output to .run/e2e-phase4-result.log (survives console interrupts).
$ErrorActionPreference = "Continue"
$root = "C:\Users\GouthamEppili\OneDrive - The Ksquare Group\Desktop\KSG-2\CapStone\haven-mortgage-capstone"
$log = Join-Path $root ".run\e2e-phase4-result.log"
"=== runner started $(Get-Date -Format o) ===" | Out-File $log -Encoding utf8

function Test-Listening($port) {
  return [bool](Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue)
}

if (-not (Test-Listening 8000)) {
  "starting ai-service..." | Out-File $log -Append -Encoding utf8
  $cmd = "cmd.exe /c cd /d `"$root\ai-service`" && C:\Users\GouthamEppili\.venvs\haven-ai\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000"
  Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = $cmd } | Out-Null
  Start-Sleep -Seconds 12
}

if (-not (Test-Listening 3000)) {
  "starting backend..." | Out-File $log -Append -Encoding utf8
  $cmd = "cmd.exe /c cd /d `"$root\backend`" && node src/server.js"
  Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = $cmd } | Out-Null
  Start-Sleep -Seconds 8
}

"running e2e-phase4..." | Out-File $log -Append -Encoding utf8
Push-Location (Join-Path $root "backend")
try {
  node scripts/cleanup-e2e.js 2>&1 | Out-File $log -Append -Encoding utf8
  & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $root "scripts\e2e-phase4.ps1") 2>&1 |
    Out-File $log -Append -Encoding utf8
  "EXITCODE: $LASTEXITCODE" | Out-File $log -Append -Encoding utf8
} finally {
  Pop-Location
}
"=== runner finished $(Get-Date -Format o) ===" | Out-File $log -Append -Encoding utf8
