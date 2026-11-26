# Haven environment verification (Part K). Runs every infrastructure check end-to-end.
# Starts its own service instances, probes them, and stops them. Safe to re-run.
$ErrorActionPreference = "Continue"
$root = Split-Path -Parent $PSScriptRoot
$script:failures = 0

function Step($name, $scriptblock) {
    Write-Host "`n=== $name ===" -ForegroundColor Cyan
    try { & $scriptblock } catch { Write-Host "[FAIL] $name - $($_.Exception.Message)"; $script:failures++ }
}

Step "Tool versions" {
    node --version; npm --version; git --version
    & "C:\Users\GouthamEppili\.venvs\haven-ai\Scripts\python.exe" --version
}

Step "Ollama API + models" {
    $v = Invoke-RestMethod "http://127.0.0.1:11434/api/version" -TimeoutSec 5
    $t = Invoke-RestMethod "http://127.0.0.1:11434/api/tags" -TimeoutSec 5
    Write-Host "ollama $($v.version); models: $(($t.models | ForEach-Object name) -join ', ')"
    if (-not ($t.models | Where-Object name -like "llama3.1:8b*")) { throw "llama3.1:8b missing" }
}

Step "Python AI environment (12 checks)" {
    & "C:\Users\GouthamEppili\.venvs\haven-ai\Scripts\python.exe" (Join-Path $root "tests\verify_python_env.py")
    if ($LASTEXITCODE -ne 0) { $script:failures++ }
}

Step "Node backend environment (6 checks)" {
    Push-Location (Join-Path $root "backend")
    node scripts\verify_env.mjs
    if ($LASTEXITCODE -ne 0) { $script:failures++ }
    Pop-Location
}

Step "Frontend production build" {
    Push-Location (Join-Path $root "frontend")
    npm run build 2>&1 | Select-Object -Last 2
    if ($LASTEXITCODE -ne 0) { $script:failures++ }
    Pop-Location
}

Step "Service boot + connectivity (own instances)" {
    $runDir = Join-Path $root ".run"
    New-Item -ItemType Directory -Force -Path $runDir | Out-Null
    $venvPy = "C:\Users\GouthamEppili\.venvs\haven-ai\Scripts\python.exe"
    Start-Process -FilePath "cmd.exe" -ArgumentList "/c", "cd /d `"$root\ai-service`" && $venvPy -m uvicorn app.main:app --host 127.0.0.1 --port 8000" -RedirectStandardOutput "$runDir\verify-ai.out.log" -RedirectStandardError "$runDir\verify-ai.err.log" -WindowStyle Hidden
    Start-Process -FilePath "cmd.exe" -ArgumentList "/c", "cd /d `"$root\backend`" && npm run start" -RedirectStandardOutput "$runDir\verify-be.out.log" -RedirectStandardError "$runDir\verify-be.err.log" -WindowStyle Hidden
    Start-Sleep -Seconds 6
    $ai = Invoke-RestMethod "http://localhost:8000/health" -TimeoutSec 5
    $be = Invoke-RestMethod "http://localhost:3000/api/health" -TimeoutSec 5
    Write-Host "ai-service: $($ai.status) (ollama=$($ai.checks.ollama.reachable), chroma_dir=$($ai.checks.chroma_dir.present))"
    Write-Host "backend:    $($be.status) at $($be.timestamp)"
    if ($ai.status -ne "ok" -or $be.status -ne "ok") { throw "health checks not ok" }
    # stop the verification instances
    Get-CimInstance Win32_Process | Where-Object {
        $_.CommandLine -and ($_.CommandLine -match "uvicorn app.main:app" -or $_.CommandLine -match "haven-mortgage-capstone..backend")
    } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
    Write-Host "verification service instances stopped."
}

Write-Host "`n================ VERIFY-ALL DONE: $script:failures failing step(s) ================" -ForegroundColor $(if ($script:failures) { "Red" } else { "Green" })
exit $script:failures
