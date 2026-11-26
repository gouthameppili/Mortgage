# Haven dev startup script. Starts Jaeger, backend, AI service, and frontend services with logs in .run/.
# NOTE: Ollama must be started MANUALLY. Haven does NOT automatically start Ollama.
$ErrorActionPreference = "Continue"
$root = Split-Path -Parent $PSScriptRoot
$runDir = Join-Path $root ".run"
New-Item -ItemType Directory -Force -Path $runDir | Out-Null

Write-Host "============================================================" -ForegroundColor Cyan
Write-Host " Haven Dev Environment & Observability Startup" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "Stack Architecture:" -ForegroundColor Yellow
Write-Host "  0. Jaeger UI (Telemetry):     http://localhost:16686    (Docker)" -ForegroundColor White
Write-Host "  1. Ollama LLM:                http://127.0.0.1:11434    (Manual: 'ollama serve')" -ForegroundColor White
Write-Host "  2. AI Service (Agent/OTel):   http://127.0.0.1:8000     (FastAPI)" -ForegroundColor White
Write-Host "  3. Backend API (OTel/Pino):   http://localhost:3000     (Express)" -ForegroundColor White
Write-Host "  4. Frontend Portal:           http://localhost:5173     (React/Vite)" -ForegroundColor White
Write-Host "------------------------------------------------------------" -ForegroundColor Cyan

# 0. Ensure Jaeger UI is running
Write-Host "[0/4] Checking Jaeger Observability Server..." -ForegroundColor Cyan
$jaegerBin = Join-Path $root ".bin\jaeger\jaeger-1.64.0-windows-amd64\jaeger-all-in-one.exe"
try {
    $null = Invoke-RestMethod -Uri "http://localhost:16686" -TimeoutSec 1 -ErrorAction Stop
    Write-Host "[OK]   Jaeger UI is already active." -ForegroundColor Green
} catch {
    if (Test-Path $jaegerBin) {
        Write-Host "Starting native Jaeger standalone server..." -ForegroundColor Cyan
        Start-Process -FilePath $jaegerBin -ArgumentList "--collector.otlp.enabled=true" -WindowStyle Hidden
        Start-Sleep -Seconds 2
        Write-Host "[OK]   Jaeger standalone server started on port 16686." -ForegroundColor Green
    } else {
        try {
            Start-Process -FilePath "docker" -ArgumentList "compose", "up", "-d" -WorkingDirectory $root -Wait -NoNewWindow
            Write-Host "[OK]   Jaeger Docker container started." -ForegroundColor Green
        } catch {
            Write-Host "[WARN] Could not start Jaeger. Ensure Jaeger binary or Docker Desktop is ready." -ForegroundColor Yellow
        }
    }
}

# 1. Check if Ollama is running on port 11434
try {
    $ollamaCheck = Invoke-RestMethod -Uri "http://127.0.0.1:11434/api/version" -TimeoutSec 2 -ErrorAction Stop
    Write-Host "[OK]   Ollama detected running (Version: $($ollamaCheck.version))" -ForegroundColor Green
} catch {
    Write-Host "[WARN] Ollama is NOT detected on http://127.0.0.1:11434." -ForegroundColor Yellow
    Write-Host "       The web app will run, but Copilot will show:" -ForegroundColor Yellow
    Write-Host "       'AI service is unavailable. Please start Ollama and try again.'" -ForegroundColor Yellow
    Write-Host "       Start Ollama manually in a terminal using: ollama serve" -ForegroundColor Yellow
}
Write-Host "------------------------------------------------------------" -ForegroundColor Cyan

function Start-Service {
    param($Name, $WorkDir, $Command, $Args)
    $out = Join-Path $runDir "$Name.out.log"
    $err = Join-Path $runDir "$Name.err.log"
    Write-Host "Starting $Name in $WorkDir ..."
    Start-Process -FilePath "cmd.exe" -ArgumentList "/c", "cd /d `"$WorkDir`" && $Command $Args" `
        -RedirectStandardOutput $out -RedirectStandardError $err -WindowStyle Hidden
}

$venvPy = "C:\Users\GouthamEppili\.venvs\haven-ai\Scripts\python.exe"

Start-Service "ai-service" (Join-Path $root "ai-service") "$venvPy -m uvicorn app.main:app" "--host 127.0.0.1 --port 8000"
Start-Service "backend"    (Join-Path $root "backend")    "npm run dev" ""
Start-Service "frontend"   (Join-Path $root "frontend")   "npm run dev" ""

Start-Sleep -Seconds 6

Write-Host "------------------------------------------------------------" -ForegroundColor Cyan
Write-Host "Health Checks:" -ForegroundColor Yellow
foreach ($u in @(
    "http://localhost:16686",
    "http://localhost:8000/health",
    "http://localhost:3000/api/health",
    "http://localhost:5173/"
)) {
    try {
        $r = Invoke-RestMethod -Uri $u -TimeoutSec 5
        Write-Host "[OK]   $u" -ForegroundColor Green
    } catch {
        Write-Host "[WAIT] $u (starting up or pending)" -ForegroundColor DarkGray
    }
}
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "Application Ready!" -ForegroundColor Green
Write-Host "  Frontend Web UI: http://localhost:5173" -ForegroundColor White
Write-Host "  Jaeger UI:       http://localhost:16686" -ForegroundColor White
Write-Host "============================================================" -ForegroundColor Cyan
