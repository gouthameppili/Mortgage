# Live E2E for Phase 4 (document upload + AI validation). Exercises the real
# pipeline end to end: upload -> Docling/RapidOCR extraction -> PII masking ->
# Ollama LLM validation -> backend final decision + checklist update.
#
# Prerequisites (scripts/start-all.ps1 + Ollama running with llama3.1:8b):
#   - ai-service on http://localhost:8000
#   - backend  on http://127.0.0.1:3000
# Rows/files are cleaned up with backend/scripts/cleanup-e2e.js afterwards.
$ErrorActionPreference = "Stop"
$base = "http://127.0.0.1:3000/api"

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

# 0. Preflight: both services must be up (hint otherwise).
foreach ($health in @(@{ url = "http://localhost:8000/health"; name = "ai-service" },
                      @{ url = "$base/health"; name = "backend" })) {
  try { Invoke-RestMethod -Uri $health.url -TimeoutSec 5 | Out-Null }
  catch {
    throw "E2E FAIL: $($health.name) is not reachable at $($health.url). Run scripts/start-all.ps1 (and ensure Ollama with llama3.1:8b is running)."
  }
}
Write-Host "PASS [preflight] both services reachable"

# 0.5 Remove leftover e2e-* rows/files from any earlier failed run (idempotent).
Push-Location (Join-Path $PSScriptRoot "..\backend")
try {
  node scripts/cleanup-e2e.js | Out-Null
  if ($LASTEXITCODE -ne 0) { throw "E2E FAIL: pre-cleanup failed" }
} finally {
  Pop-Location
}

# 1. Register a fresh applicant (timestamped; cleanup-e2e.js removes e2e-* rows).
$email = "e2e-$(Get-Date -Format 'yyyyMMddHHmmss')@test.example"
$reg = Invoke-Api POST "/auth/register" $null @{
  name = "Arjun Mehta"; email = $email; password = "Str0ngPass!1"
} "register applicant" 201
$token = $reg.token

# 2. Create + submit the application -> 5 checklist items.
$app = Invoke-Api POST "/applications" $token @{
  propertyAddress = "7 E2E Lane, Bengaluru 560001"
  propertyType = "APARTMENT"
  estimatedPropertyValuePaise = 850000000
  requestedLoanAmountPaise = 510000000
} "create application" 201
$submitted = Invoke-Api POST "/applications/$($app.id)/submit" $token $null "submit" 200
$itemsByType = @{}
foreach ($item in $submitted.checklist) { $itemsByType[$item.type] = $item.id }
if ($itemsByType.Count -ne 5) { throw "E2E FAIL: expected 5 checklist items, got $($itemsByType.Count)" }
Write-Host "PASS [checklist] 5 items"

# 3. Invalid non-PDF upload -> 415, and NO Document row is created.
$badFile = "$env:TEMP\opencode\e2e-not-a-pdf.txt"
New-Item -ItemType Directory -Force -Path "$env:TEMP\opencode" | Out-Null
Set-Content -Path $badFile -Value "this is definitely not a pdf" -Encoding ascii
$payslipItemId = $itemsByType["PAYSLIP"]
$raw = curl.exe -s -w "`n%{http_code}" -X POST -H "Authorization: Bearer $token" `
  -F "file=@$badFile;type=text/plain" `
  "$base/applications/$($app.id)/checklist-items/$payslipItemId/documents"
$lines = $raw -split "`r?`n"
$status = [int]($lines[-1])
if ($status -ne 415) { throw "E2E FAIL [non-PDF upload]: expected 415, got $status : $($lines -join ' ')" }
Write-Host "PASS [non-PDF upload] 415 UNSUPPORTED_MEDIA_TYPE"

# 4. Upload the five HVA-001 synthetic PDFs; each upload response carries the
#    backend's final decision (ACCEPTED expected: complete, consistent fixtures
#    designed for the approved D-11 rules).
$docsDir = Join-Path $PSScriptRoot "..\haven_synthetic_dataset\synthetic-data\documents\HVA-001"
$plan = @(
  @{ type = "PAYSLIP";             file = "payslip.pdf" },
  @{ type = "BANK_STATEMENT";      file = "bank-statement.pdf" },
  @{ type = "IDENTITY_PROOF";      file = "identity-proof.pdf" },
  @{ type = "ADDRESS_PROOF";       file = "address-proof.pdf" },
  @{ type = "PURCHASE_AGREEMENT";  file = "purchase-agreement.pdf" }
)
$documentIds = @()
$retriedTypes = @()
foreach ($entry in $plan) {
  $itemId = $itemsByType[$entry.type]
  $pdf = Join-Path $docsDir $entry.file
  Write-Host "UPLOAD $($entry.type) ($($entry.file)) ..." -NoNewline

  # A cold Ollama can overrun the 300s backend budget on the first document
  # (GTC-015: timeout -> EXCEPTION, never SATISFIED). EXCEPTION items stay
  # receptive, so one reupload exercises the approved latest-wins behaviour
  # (GTC-011: both versions persist).
  $body = $null
  foreach ($tryNum in 1..2) {
    if ($tryNum -eq 2) { Start-Sleep -Seconds 3; Write-Host " retry after EXCEPTION ..." -NoNewline; $retriedTypes += $entry.type }
    $raw = curl.exe -s --max-time 360 -w "`n%{http_code}" -X POST -H "Authorization: Bearer $token" `
      -F "file=@$pdf;type=application/pdf" `
      "$base/applications/$($app.id)/checklist-items/$itemId/documents"
    $lines = $raw -split "`r?`n"
    $status = [int]($lines[-1])
    if ($status -ne 201) {
      throw "E2E FAIL [$($entry.type) upload]: expected 201, got $status : $($lines -join ' ')"
    }
    $body = ($lines[0..($lines.Count - 2)] -join "`n") | ConvertFrom-Json
    if ($body.document.validationResult -ne "EXCEPTION") { break }
  }
  if ($body.document.validationResult -ne "ACCEPTED") {
    throw "E2E FAIL [$($entry.type)]: expected ACCEPTED after retry, got $($body.document.validationResult) ($($body.message)). Is Ollama (llama3.1:8b) running?"
  }
  if ($body.checklistItem.status -ne "SATISFIED") {
    throw "E2E FAIL [$($entry.type)]: expected checklist SATISFIED, got $($body.checklistItem.status)"
  }
  $documentIds += $body.document.id
  Write-Host " ACCEPTED / SATISFIED (doc $($body.document.id))"
}

# 5. List shows all uploads (versions preserved) and every item's latest
#    document is ACCEPTED.
$list = Invoke-Api GET "/applications/$($app.id)/documents" $token $null "list documents (owner)" 200
if ($list.items.Count -lt 5) { throw "E2E FAIL: expected >=5 documents in list, got $($list.items.Count)" }
$latestByItem = @{}
foreach ($doc in $list.items) {
  $existing = $latestByItem[$doc.checklistItemId]
  if (-not $existing -or $doc.uploadedAt -gt $existing.uploadedAt) { $latestByItem[$doc.checklistItemId] = $doc }
}
if ($latestByItem.Count -ne 5) { throw "E2E FAIL: expected 5 checklist items with documents, got $($latestByItem.Count)" }
foreach ($doc in $latestByItem.Values) {
  if ($doc.validationResult -ne "ACCEPTED") { throw "E2E FAIL: latest document for item $($doc.checklistItemId) is $($doc.validationResult), expected ACCEPTED" }
}
if ($retriedTypes.Count -gt 0) {
  Write-Host "NOTE reupload versions preserved for: $($retriedTypes -join ', ') (GTC-011)"
}

# 6. Applicant can download a stored file; unauthenticated caller cannot.
$raw = curl.exe -s -o "$env:TEMP\opencode\e2e-download.pdf" -w "%{http_code}" `
  -H "Authorization: Bearer $token" "$base/documents/$($documentIds[0])/file"
if ([int]$raw -ne 200) { throw "E2E FAIL [download]: expected 200, got $raw" }
$head = [System.IO.File]::ReadAllBytes("$env:TEMP\opencode\e2e-download.pdf")[0..3]
if (-not ($head[0] -eq 0x25 -and $head[1] -eq 0x50 -and $head[2] -eq 0x44 -and $head[3] -eq 0x46)) {
  throw "E2E FAIL [download]: fetched file is not a PDF"
}
Write-Host "PASS [document download] PDF bytes returned"

try {
  Invoke-WebRequest -UseBasicParsing -Uri "$base/documents/$($documentIds[0])/file" | Out-Null
  throw "E2E FAIL: unauthenticated download must fail"
} catch {
  if ($_.Exception.Response.StatusCode -ne 401) { throw "E2E FAIL: expected 401, got $_" }
}
Write-Host "PASS [unauthenticated download] HTTP 401"

# 7. SATISFIED items are locked: reuploading is rejected with 409.
$raw = curl.exe -s -w "`n%{http_code}" -X POST -H "Authorization: Bearer $token" `
  -F "file=@$(Join-Path $docsDir 'payslip.pdf');type=application/pdf" `
  "$base/applications/$($app.id)/checklist-items/$payslipItemId/documents"
$lines = $raw -split "`r?`n"
$status = [int]($lines[-1])
if ($status -ne 409) { throw "E2E FAIL [locked reupload]: expected 409, got $status" }
Write-Host "PASS [locked reupload] 409 CHECKLIST_ITEM_LOCKED"

# 8. Cleanup rows + stored files (including earlier e2e-* leftovers).
Push-Location (Join-Path $PSScriptRoot "..\backend")
try {
  node scripts/cleanup-e2e.js
  if ($LASTEXITCODE -ne 0) { throw "E2E FAIL: cleanup failed" }
} finally {
  Pop-Location
}

Write-Host ""
Write-Host "PHASE 4 E2E COMPLETE - all steps passed." -ForegroundColor Green
Write-Host "Cleaned application: $($app.id)  Applicant email: $email"
