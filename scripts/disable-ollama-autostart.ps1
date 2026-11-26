$startupFolder = [Environment]::GetFolderPath([Environment+SpecialFolder]::Startup)
$ollamaShortcut = Join-Path $startupFolder "Ollama.lnk"

if (Test-Path -LiteralPath $ollamaShortcut) {
    Remove-Item -LiteralPath $ollamaShortcut -Force
    Write-Host "[OK] Removed Ollama from Windows Startup folder." -ForegroundColor Green
} else {
    Write-Host "[INFO] Ollama.lnk not found in Startup folder." -ForegroundColor Yellow
}

Stop-Process -Name "ollama app", "ollama" -Force -ErrorAction SilentlyContinue
Start-Sleep -Milliseconds 800

$conn = Get-NetTCPConnection -LocalPort 11434 -ErrorAction SilentlyContinue
if ($conn) {
    Write-Host "[WARN] Port 11434 is still bound by PID $($conn.OwningProcess)." -ForegroundColor Yellow
} else {
    Write-Host "[SUCCESS] Ollama background process stopped. Port 11434 is now completely free!" -ForegroundColor Green
    Write-Host "You can now run 'ollama serve' manually in your PowerShell terminal whenever you want." -ForegroundColor Cyan
}

