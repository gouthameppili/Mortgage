# Stops Haven dev services started by start-all.ps1 (matches node/python/uvicorn/cmd runners under .run logs).
$procs = Get-CimInstance Win32_Process | Where-Object {
    $_.CommandLine -and (
        $_.CommandLine -match "haven-mortgage-capstone\\backend" -or
        $_.CommandLine -match "haven-mortgage-capstone\\frontend" -or
        $_.CommandLine -match "uvicorn app.main:app" -or
        $_.CommandLine -match "jaeger-all-in-one"
    )
}
if (-not $procs) { Write-Host "No Haven dev processes found."; exit 0 }
foreach ($p in $procs) {
    Write-Host "Stopping PID $($p.ProcessId): $($p.CommandLine.Substring(0, [Math]::Min(90, $p.CommandLine.Length)))"
    Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue
}
