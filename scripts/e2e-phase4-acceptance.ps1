# Phase 4 FINAL ACCEPTANCE E2E (post-audit). Positive flow (HVA-001, real
# pipeline) + negative flow (HVA-003 identity mismatch -> REJECTED ->
# officer override attempt -> 403) + persisted-DB-state dump BEFORE cleanup.
$ErrorActionPreference = "Stop"
$base = "http://127.0.0.1:3000/api"

# Ensure space-free staging directory for Windows curl compatibility
$stagingDir = Join-Path $env:TEMP "haven_phase4_e2e"
New-Item -ItemType Directory -Force -Path $stagingDir | Out-Null

function Stage-Pdf($sourcePath) {
  $dest = Join-Path $stagingDir ([System.IO.Path]::GetFileName($sourcePath))
  Copy-Item -Path $sourcePath -Destination $dest -Force
  return $dest
}

function Assert-Status($response, $expected, $label) {
  if ($response.StatusCode -ne $expected) {
    throw "E2E FAIL [$label]: expected HTTP $expected, got $($response.StatusCode): $($response.Content)"
  }
  Write-Host "PASS [$label] HTTP $expected"
}

function Invoke-Api($method, $path, $token, $body, $label, $expected) {
  $headers = @{ Accept = "application/json" }
  if ($token) { $headers.Authorization = "Bearer $token" }
  $params = @{ Method = $method; Uri = "$base$path"; Headers = $headers; ContentType = "application/json" }
  if ($body) { $params.Body = ($body | ConvertTo-Json -Depth 5) }
  $res = Invoke-WebRequest -UseBasicParsing @params
  Assert-Status $res $expected $label
  return ($res.Content | ConvertFrom-Json)
}

foreach ($health in @(@{ url = "http://127.0.0.1:8000/health"; name = "ai-service" },
                      @{ url = "$base/health"; name = "backend" })) {
  $ok = $false
  foreach ($attempt in 1..10) {
    curl.exe -s --noproxy "*" --max-time 5 $health.url | Out-Null
    if ($LASTEXITCODE -eq 0) { $ok = $true; break }
    Start-Sleep -Seconds 3
  }
  if (-not $ok) { throw "E2E FAIL: $($health.name) not reachable at $($health.url). Run scripts/start-all.ps1 (Ollama with qwen2.5:3b required)." }
}
Write-Host "PASS [preflight] both services reachable"

Push-Location (Join-Path $PSScriptRoot "..\backend")
try {
  node scripts/cleanup-e2e.js | Out-Null
} finally { Pop-Location }

$docsDir = Join-Path $PSScriptRoot "..\haven_synthetic_dataset\synthetic-data\documents"

# ---------------------------------------------------------------- PHASE A
# Positive flow: HVA-001 (Arjun Mehta), all five checklist items.
$email = "e2e-$(Get-Date -Format 'yyyyMMddHHmmss')@test.example"
$reg = Invoke-Api POST "/auth/register" $null @{
  name = "Arjun Mehta"; email = $email; password = "Str0ngPass!1"
} "register applicant HVA-001" 201
$token = $reg.token
$app = Invoke-Api POST "/applications" $token @{
  propertyAddress = "7 E2E Lane, Bengaluru 560001"; propertyType = "APARTMENT"
  estimatedPropertyValuePaise = 850000000; requestedLoanAmountPaise = 510000000
} "create application" 201
$submitted = Invoke-Api POST "/applications/$($app.id)/submit" $token $null "submit" 200
$itemsByType = @{}
foreach ($item in $submitted.checklist) { $itemsByType[$item.type] = $item.id }

# 415 on non-PDF, no Document row.
$badFile = "$env:TEMP\opencode\e2e-not-a-pdf.txt"
New-Item -ItemType Directory -Force -Path "$env:TEMP\opencode" | Out-Null
Set-Content -Path $badFile -Value "this is definitely not a pdf" -Encoding ascii
$payslipItemId = $itemsByType["PAYSLIP"]
$raw = curl.exe -s -w "`n%{http_code}" -X POST -H "Authorization: Bearer $token" `
  -F "file=@$badFile;type=text/plain" `
  "$base/applications/$($app.id)/checklist-items/$payslipItemId/documents"
if ([int](($raw -split "`r?`n")[-1]) -ne 415) { throw "E2E FAIL [non-PDF]: expected 415" }
Write-Host "PASS [non-PDF upload] 415"

# Five real uploads -> ACCEPTED / SATISFIED (one retry tolerated on cold model).
$plan = @(
  @{ type = "PAYSLIP"; file = "HVA-001\payslip.pdf" },
  @{ type = "BANK_STATEMENT"; file = "HVA-001\bank-statement.pdf" },
  @{ type = "IDENTITY_PROOF"; file = "HVA-001\identity-proof.pdf" },
  @{ type = "ADDRESS_PROOF"; file = "HVA-001\address-proof.pdf" },
  @{ type = "PURCHASE_AGREEMENT"; file = "HVA-001\purchase-agreement.pdf" }
)
$documentIds = @()
foreach ($entry in $plan) {
  $itemId = $itemsByType[$entry.type]
  $pdf = Join-Path $docsDir $entry.file
  $stagedPdf = Stage-Pdf $pdf
  Write-Host "UPLOAD $($entry.type) ..." -NoNewline
  $body = $null
  foreach ($tryNum in 1..3) {
    if ($tryNum -gt 1) { Start-Sleep -Seconds 3; Write-Host " retry($tryNum) ..." -NoNewline }
    $raw = curl.exe -s --max-time 360 -w "`n%{http_code}" -X POST -H "Authorization: Bearer $token" `
      -F "file=@$stagedPdf;type=application/pdf" `
      "$base/applications/$($app.id)/checklist-items/$itemId/documents"
    $lines = $raw -split "`r?`n"
    if ([int]$lines[-1] -ne 201) { throw "E2E FAIL [$($entry.type) upload]: HTTP $($lines[-1])" }
    $body = ($lines[0..($lines.Count - 2)] -join "`n") | ConvertFrom-Json
    if ($body.document.validationResult -eq "ACCEPTED") { break }
  }
  if ($body.document.validationResult -ne "ACCEPTED") {
    throw "E2E FAIL [$($entry.type)]: expected ACCEPTED, got $($body.document.validationResult)"
  }
  if ($body.checklistItem.status -ne "SATISFIED") {
    throw "E2E FAIL [$($entry.type)]: expected SATISFIED, got $($body.checklistItem.status)"
  }
  $documentIds += $body.document.id
  Write-Host " ACCEPTED / SATISFIED"
}

# ---------------------------------------------------------------- PHASE B
# Negative flow: HVA-003 (Karthik Reddy) uploads the mismatched-holder bank
# statement (GTC-004 scenario) -> REJECTED + ACTION_REQUIRED; officer override
# attempt -> 403 (P8-D-01/GTC-013); state unchanged; no AI rerun.
$email3 = "e2e-b-$(Get-Date -Format 'yyyyMMddHHmmss')@test.example"
$reg3 = Invoke-Api POST "/auth/register" $null @{
  name = "Karthik Reddy"; email = $email3; password = "Str0ngPass!1"
} "register applicant HVA-003" 201
$app3 = Invoke-Api POST "/applications" $reg3.token @{
  propertyAddress = "12 Mismatch Road, Hyderabad 500001"; propertyType = "APARTMENT"
  estimatedPropertyValuePaise = 620000000; requestedLoanAmountPaise = 350000000
} "create application 2" 201
$sub3 = Invoke-Api POST "/applications/$($app3.id)/submit" $reg3.token $null "submit 2" 200
$bsItem3 = ($sub3.checklist | Where-Object { $_.type -eq "BANK_STATEMENT" }).id

$stagedPdf3 = Stage-Pdf (Join-Path $docsDir 'HVA-003\bank-statement.pdf')
$raw = curl.exe -s --max-time 360 -w "`n%{http_code}" -X POST -H "Authorization: Bearer $($reg3.token)" `
  -F "file=@$stagedPdf3;type=application/pdf" `
  "$base/applications/$($app3.id)/checklist-items/$bsItem3/documents"
$lines = $raw -split "`r?`n"
if ([int]$lines[-1] -ne 201) { throw "E2E FAIL [HVA-003 upload]: HTTP $($lines[-1])" }
$neg = ($lines[0..($lines.Count - 2)] -join "`n") | ConvertFrom-Json
if ($neg.document.validationResult -ne "REJECTED") {
  throw "E2E FAIL [HVA-003]: expected REJECTED, got $($neg.document.validationResult) ($($neg.document.reason))"
}
if ($neg.checklistItem.status -ne "ACTION_REQUIRED") {
  throw "E2E FAIL [HVA-003]: expected ACTION_REQUIRED, got $($neg.checklistItem.status)"
}
Write-Host "PASS [HVA-003 mismatch] REJECTED + ACTION_REQUIRED"

$offLogin = Invoke-Api POST "/auth/login" $null @{
  email = "officer@haven.test"; password = "Officer@Dev123"
} "officer login" 200

# Ensure app3 is assigned to this officer so GTC-013 tests the review guard
# (officer cannot override a REJECTED item) rather than an unassigned 403.
Push-Location (Join-Path $PSScriptRoot "..\backend")
try {
  node -e "const {PrismaClient}=require('@prisma/client');const p=new PrismaClient();(async()=>{await p.application.update({where:{id:'$($app3.id)'},data:{assignedOfficerId:'$($offLogin.user.id)'}});await p.`$disconnect();})()"
} finally { Pop-Location }

$reviewJson = Join-Path $stagingDir "review-override.json"
Set-Content -Path $reviewJson -Value (@{
  documentId = $neg.document.id
  decision = "SATISFIED"
  reason = "Override attempt"
} | ConvertTo-Json -Compress)
$raw = curl.exe -s -w "`n%{http_code}" -X POST -H "Authorization: Bearer $($offLogin.token)" `
  -H "Content-Type: application/json" `
  -d "@$reviewJson" `
  "$base/officer/applications/$($app3.id)/checklist-items/$bsItem3/review"
$lines = $raw -split "`r?`n"
if ([int]$lines[-1] -ne 403) {
  throw "E2E FAIL [GTC-013]: expected 403, got $($lines[-1]) : $($lines[0..($lines.Count-2)] -join ' ')"
}
Write-Host "PASS [GTC-013 officer override] 403 FORBIDDEN"

# State must be unchanged after the 403.
$itemNow = Invoke-Api GET "/officer/applications/$($app3.id)" $offLogin.token $null "officer detail" 200
$bsNow = $itemNow.checklist | Where-Object { $_.id -eq $bsItem3 }
if ($bsNow.status -ne "ACTION_REQUIRED") { throw "E2E FAIL: item changed after 403: $($bsNow.status)" }
if ($bsNow.reviewDecision) { throw "E2E FAIL: reviewDecision written after 403" }
Write-Host "PASS [state unchanged] item still ACTION_REQUIRED, no review audit"

# ---------------------------------------------------------------- PHASE C
# Persisted-DB-state dump (before cleanup): documents + checklist items.
$env:ACCEPTANCE_DB_DUMP = Join-Path $PSScriptRoot "..\.run\acceptance-db-state.json"
Push-Location (Join-Path $PSScriptRoot "..\backend")
try {
  node -e "const {PrismaClient}=require('@prisma/client');const fs=require('node:fs');const p=new PrismaClient();(async()=>{const docs=await p.document.findMany({include:{checklistItem:{select:{id:true,requiredDocumentType:true,status:true,reviewDecision:true,applicationId:true}}}});const items=await p.checklistItem.findMany();fs.writeFileSync(process.env.ACCEPTANCE_DB_DUMP,JSON.stringify({documents:docs,checklistItems:items},null,2));console.log('dumped',docs.length,'documents,',items.length,'items');await p.`$disconnect()})().catch(e=>{console.error(e);process.exit(1)})"
  if ($LASTEXITCODE -ne 0) { throw "E2E FAIL: DB dump failed" }
} finally { Pop-Location }
Write-Host "PASS [DB dump] written to .run/acceptance-db-state.json"

# ---------------------------------------------------------------- PHASE D
# Cleanup rows + files (evidence preserved in the dump + log).
Push-Location (Join-Path $PSScriptRoot "..\backend")
try {
  node scripts/cleanup-e2e.js
} finally { Pop-Location }

Write-Host ""
Write-Host "PHASE 4 ACCEPTANCE E2E COMPLETE - all steps passed." -ForegroundColor Green
Write-Host "Applicants: $email (positive) / $email3 (negative HVA-003)"
