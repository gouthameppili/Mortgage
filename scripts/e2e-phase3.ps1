# Live E2E for Phase 3 core workflow (uploads arrive in Phase 4; checklist
# satisfaction is assisted directly through Prisma). Verifies the approved
# contract end-to-end against the running dev server on port 8000.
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

# 1. Register a fresh applicant (timestamped to stay idempotent).
$email = "e2e-$(Get-Date -Format 'yyyyMMddHHmmss')@test.example"
$reg = Invoke-Api POST "/auth/register" $null @{
  name = "E2E Applicant"; email = $email; password = "Str0ngPass!1"
} "register applicant" 201
$token = $reg.token

# 2. Create the application.
$app = Invoke-Api POST "/applications" $token @{
  propertyAddress = "7 E2E Lane, Bengaluru 560001"
  propertyType = "APARTMENT"
  estimatedPropertyValuePaise = 850000000
  requestedLoanAmountPaise = 510000000
} "create application" 201
if ($app.status -ne "DRAFT") { throw "E2E FAIL: expected DRAFT" }

# 3. Submit -> ACTIVE + DOCUMENT_COLLECTION + 5 checklist items.
$submitted = Invoke-Api POST "/applications/$($app.id)/submit" $token $null "submit" 200
if ($submitted.currentStage -ne "DOCUMENT_COLLECTION") { throw "E2E FAIL: expected DOCUMENT_COLLECTION" }
if ($submitted.checklist.Count -ne 5) { throw "E2E FAIL: expected 5 checklist items" }
if ($submitted.outstandingMandatoryCount -ne 5) { throw "E2E FAIL: expected 5 outstanding" }

# 4. Stage history shows both events; unauthenticated caller is rejected.
$history = Invoke-Api GET "/applications/$($app.id)/stage-history" $token $null "stage history (owner)" 200
if ($history.items.Count -ne 2) { throw "E2E FAIL: expected 2 history events" }
try {
  Invoke-WebRequest -UseBasicParsing -Uri "$base/applications/$($app.id)/stage-history" | Out-Null
  throw "E2E FAIL: unauthenticated stage history must fail"
} catch {
  if ($_.Exception.Response.StatusCode -ne 401) { throw "E2E FAIL: expected 401, got $_" }
}
Write-Host "PASS [stage history unauthenticated] HTTP 401"

# 5. Processor login + premature transition -> 409 MANDATORY_ITEMS_OUTSTANDING.
$procLogin = Invoke-Api POST "/auth/login" $null @{
  email = "processor@haven.test"; password = "Processor@Dev123"
} "processor login" 200
$procToken = $procLogin.token

$bodyFile = "$env:TEMP\opencode\e2e-transition.json"
Set-Content -Path $bodyFile -Value '{"targetStage":"DOCUMENT_VERIFICATION"}' -Encoding ascii
$raw = curl.exe -s -w "`n%{http_code}" -X POST -H "Authorization: Bearer $procToken" `
  -H "Content-Type: application/json" --data-binary "@$bodyFile" "$base/processor/applications/$($app.id)/transitions"
$lines = $raw -split "`r?`n"
$status = [int]($lines[-1])
$errBody = ($lines[0..($lines.Count - 2)] -join "`n") | ConvertFrom-Json
if ($status -ne 409) { throw "E2E FAIL: expected 409, got $status" }
if ($errBody.error.code -ne "MANDATORY_ITEMS_OUTSTANDING") { throw "E2E FAIL: wrong code $($errBody.error.code)" }
Write-Host "PASS [premature transition] 409 MANDATORY_ITEMS_OUTSTANDING"

# 6. Direct-DB assist: satisfy all items (upload pipeline is Phase 4).
Push-Location (Join-Path $PSScriptRoot "..\backend")
try {
  node -e "const {PrismaClient}=require('@prisma/client');const p=new PrismaClient();p.checklistItem.updateMany({where:{applicationId:'$($app.id)'},data:{status:'SATISFIED'}}).then(r=>{console.log('satisfied',r.count);return p.`$disconnect()}).catch(e=>{console.error(e);process.exit(1)})"
  if ($LASTEXITCODE -ne 0) { throw "E2E FAIL: checklist satisfaction assist failed" }
} finally {
  Pop-Location
}

# 7. Transition through the remaining stages.
$t1 = Invoke-Api POST "/processor/applications/$($app.id)/transitions" $procToken @{ targetStage = "DOCUMENT_VERIFICATION" } "transition -> DOCUMENT_VERIFICATION" 200
if ($t1.application.currentStage -ne "DOCUMENT_VERIFICATION") { throw "E2E FAIL: bad stage" }
if ($t1.notification.isRead -ne $false) { throw "E2E FAIL: notification must be unread" }

$t2 = Invoke-Api POST "/processor/applications/$($app.id)/transitions" $procToken @{
  targetStage = "VALUATION_BOOKED"; valuationDate = "2026-11-10T10:00:00.000Z"
} "transition -> VALUATION_BOOKED" 200
if ($t2.application.valuationDate -ne "2026-11-10T10:00:00.000Z") { throw "E2E FAIL: valuation date missing" }

$t3 = Invoke-Api POST "/processor/applications/$($app.id)/transitions" $procToken @{
  targetStage = "READY_FOR_BANK_ASSESSMENT"; valuationDate = "2026-11-12T15:30:00.000Z"
} "transition -> READY_FOR_BANK_ASSESSMENT" 200
if ($t3.application.valuationDate -ne "2026-11-12T15:30:00.000Z") { throw "E2E FAIL: valuation date not replaced" }

# 8. Officer sees the assignment; applicant sees the notifications.
$offLogin = Invoke-Api POST "/auth/login" $null @{ email = "officer@haven.test"; password = "Officer@Dev123" } "officer login" 200
$offList = Invoke-Api GET "/officer/applications" $offLogin.token $null "officer list" 200
if (-not ($offList.items | Where-Object { $_.id -eq $app.id })) { throw "E2E FAIL: app not in officer list" }
$offDetail = Invoke-Api GET "/officer/applications/$($app.id)" $offLogin.token $null "officer detail" 200
if ($offDetail.checklist.Count -ne 5) { throw "E2E FAIL: officer checklist" }
# PS 5.1 note: an empty JSON array parses to $null; check the property itself.
if ($null -eq $offDetail.PSObject.Properties["documents"]) { throw "E2E FAIL: documents array missing" }

$notes = Invoke-Api GET "/notifications" $token $null "applicant notifications" 200
if ($notes.items.Count -lt 3) { throw "E2E FAIL: expected >=3 notifications" }
$firstNote = $notes.items[0]
if ($firstNote.isRead) { throw "E2E FAIL: newest notification must be unread" }
$marked = Invoke-Api PATCH "/notifications/$($firstNote.id)" $token @{ isRead = $true } "mark notification read" 200
if (-not $marked.isRead) { throw "E2E FAIL: mark-read" }

Write-Host ""
Write-Host "PHASE 3 E2E COMPLETE - all steps passed." -ForegroundColor Green
Write-Host "Application: $($app.id)  Applicant email: $email"
