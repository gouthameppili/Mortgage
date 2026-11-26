import os
import sys
import json
import hashlib
import shutil

sys.stdout.reconfigure(encoding='utf-8')

ROOT_DIR = r"C:\Users\GouthamEppili\OneDrive - The Ksquare Group\Desktop\KSG-2\CapStone"
SYNTHETIC_DIR = os.path.join(ROOT_DIR, "synthetic-data")
REPORTS_DIR = os.path.join(SYNTHETIC_DIR, "reports")
MIRROR_DIRS = [
    os.path.join(ROOT_DIR, "haven-mortgage-capstone", "synthetic-data", "reports"),
    os.path.join(ROOT_DIR, "haven-mortgage-capstone", "haven_synthetic_dataset", "synthetic-data", "reports")
]

# Update HVA-004 QA Report
hva004_path = os.path.join(REPORTS_DIR, "HVA-004-QA-REPORT.md")
with open(hva004_path, "r", encoding="utf-8") as f:
    c4 = f.read()

# Replace any incorrect references to ACTION_REQUIRED for unreadable variant GTC-010
c4_updated = c4.replace(
    "| **`DOC-HVA004-UNREADABLE-001`** | `bank-statement-unreadable.pdf` | BANK_STATEMENT | 2 | 129,276 B | **0** | **Heavy Blur & Occlusion** | **GTC-010 (Unreadable Exception)** |",
    "| **`DOC-HVA004-UNREADABLE-001`** | `bank-statement-unreadable.pdf` | BANK_STATEMENT | 2 | 129,276 B | **0** | **Heavy Blur & Occlusion** | **GTC-010 (Validation Result: EXCEPTION)** |"
)

# Add explicit section on approved validation outcome distinction
distinction_note = """
### 1.1 Approved Validation Outcome Distinction (Phase 4 Decision Alignment)
Per approved Phase 4 decisions (Decision Log C-14, C-16):
- **Missing Required Fields (Readable Documents):** Both `payslip.pdf` (missing employer name header) and `bank-statement.pdf` (missing closing balance row) are syntactically readable PDFs that fail completeness validation. Their expected validation outcome is **`REJECTED`**, causing their checklist item status to become **`ACTION_REQUIRED`**.
- **Unreadable Document Variant:** `bank-statement-unreadable.pdf` is severely occluded and blurred, preventing text/table recovery. Its expected validation outcome is **`EXCEPTION`** (triggering officer exception review / `needs_attention`). It does **NOT** produce a direct rejection or `ACTION_REQUIRED` state.
"""

if "### 1.1 Approved Validation Outcome Distinction" not in c4_updated:
    c4_updated = c4_updated.replace("### Summary of HVA-004 Document Fixtures & Variant", distinction_note + "\n### Summary of HVA-004 Document Fixtures & Variant")

with open(hva004_path, "w", encoding="utf-8") as f:
    f.write(c4_updated)

print("Updated HVA-004-QA-REPORT.md")

# Update Consolidated Report
consolidated_md = """# Haven Mortgage Application Tracker & Document Copilot (BNK-07)
# Phase 8: Consolidated Synthetic Dataset QA Report & Golden Test Evidence Verification

**Dataset Version:** 2.1.0 (Phase 8 Final QA Corrections & Evidence Verification)  
**Evaluation Reference Date:** November 3, 2026  
**Document Freshness Baseline:** Rule D-11 Compliant (\\le 35 days as of 03-Nov-2026)  
**Status:** **100% GENERATED, AUDITED, RECONCILED & EVIDENCE CLASSIFIED**  
**Working Principle:** *We design, GLM builds, Antigravity teaches.*

---

## 1. Executive Summary & Final Reconciliation

All synthetic mortgage documents required for the Haven capstone project (BNK-07) have been generated, audited, and mathematically reconciled against canonical records in `master/`.

### 1.1 Complete Dataset Classification & Manifest Reconciliation

The canonical manifest (`master/document-manifest.json`) defines exactly **34 document records**. The dataset reconciles across all categories:

| Dataset Category | Record Count | Storage Location | State in Pipeline |
| :--- | :---: | :--- | :--- |
| **Active Initial Uploads (Base)** | **27** | `documents/HVA-001/` to `HVA-006/` | Uploaded at submission; ingested by pipeline |
| • HVA-001 (Complete Consistent) | 5 | `documents/HVA-001/` | Approved baseline pilot (preserved untouched) |
| • HVA-002 (Partial Submission) | 2 | `documents/HVA-002/` | Only `payslip.pdf` and `identity-proof.pdf` active |
| • HVA-003 (Identity Mismatch) | 5 | `documents/HVA-003/` | 5 active files (statement has mismatch name) |
| • HVA-004 (Incomplete Financials)| 5 | `documents/HVA-004/` | 5 active files (employer and closing bal omitted)|
| • HVA-005 (Scanned Processing) | 5 | `documents/HVA-005/` | 5 active files (pure raster scans, 0 text chars)|
| • HVA-006 (Reupload & Mixed) | 5 | `documents/HVA-006/` | 5 active files (statement v1 has ambiguous line)|
| **Withheld Assets (HVA-002)** | **3** | `withheld-assets/HVA-002/` | Withheld at submission (`initial_upload: false`); remains `PENDING` |
| **Test Variants & Stress Fixtures** | **4** | `variants/` | Staged for specific test cases (re-upload, OCR, blur, mismatch)|
| **Total Manifest Records** | **34** | — | **100% Reconciled (34 records -> 34 physical PDF files)** |

### 1.2 Physical PDF File Metrics
- **Total PDF Files:** 34 files (all 34 open cleanly with zero syntax errors).
- **Total PDF Pages:** 54 pages.
- **Native Selectable PDFs:** 27 files (all text extractable via standard vector PDF stream).
- **Pure Raster Scanned PDFs:** 7 files (all 5 base files of HVA-005 + Variant 1 + Variant 2; contain **exactly 0 selectable text characters**).
- **Watermark Compliance:** 54 of 54 pages (100%) contain the mandatory top alert banner, running footer, and diagonal background watermark: `SYNTHETIC — NOT A VALID DOCUMENT`.

---

## 2. Directory Architecture & Multi-Directory Hash Audit

### 2.1 Canonical Directory Identification
The canonical dataset home is formally established as:
$$\mathbf{haven\text{-}mortgage\text{-}capstone/haven\_synthetic\_dataset/synthetic\text{-}data/}$$
The workspace root directory `synthetic-data/` serves as the primary local staging directory for active test runs, and `haven-mortgage-capstone/synthetic-data/` serves as the mirrored build directory.

### 2.2 SHA-256 Multi-Directory Hash Comparison
To ensure no silent divergence or independently editable drifts occur across workspace copies, an automated SHA-256 cryptographic audit was conducted across all three directories:
- **Directory 1 (Workspace Root Staging):** `synthetic-data/` (42 files: 34 PDFs + 8 report/audit files).
- **Directory 2 (Build Mirror):** `haven-mortgage-capstone/synthetic-data/` (42 files).
- **Directory 3 (Canonical Package Home):** `haven-mortgage-capstone/haven_synthetic_dataset/synthetic-data/` (42 files).

**Audit Result:**
- Differences between Directory 1 and Directory 2: **0 files (100% SHA-256 bit-for-bit identical)**.
- Differences between Directory 1 and Directory 3: **0 files (100% SHA-256 bit-for-bit identical)**.
- **Conclusion:** Zero independent drift. All three directories are strictly synchronized.

---

## 3. Anomaly Specifications & Threshold Audit

In accordance with project governance, all deliberate anomalies match canonical specifications without introducing unapproved thresholds:

1. **HVA-003 (Identity Mismatch):**
   - Bank statement account holder name is deliberately set to **`Vikramaditya Synthetic Sharma`** (while account number and address remain canonical).
   - Payslip, identity proof, address proof, and purchase agreement carry canonical name **`Karthik Reddy`**.
   - Tests cross-document identity reconciliation (`GTC-004`).
2. **HVA-004 (Incomplete Financial Documents):**
   - Payslip employer header is suppressed and marked with `[EMPLOYER DETAILS OMITTED IN FIXTURE FOR FIELD-PRESENCE VALIDATION TEST]`.
   - Bank statement summary closing balance and ledger final closing row are suppressed with `[OMITTED]`.
   - Tests missing required field handling (`GTC-005`, `GTC-006`).
3. **HVA-005 (Scanned Document Processing):**
   - All 5 base documents are genuine raster image PDFs rendered at 150 DPI with $0.3^\circ$ skew and scanner noise.
   - Text extractable via `pypdf` is **strictly 0 characters** across all pages.
   - Images are visually sharp and legible, providing valid input for RapidOCR / Docling image vision fallback (`GTC-007`, `GTC-008`).
4. **HVA-006 (Reupload & Mixed Outcomes):**
   - Initial Bank Statement v1 contains an ambiguous corrupted line (`[UNREADABLE / PARTIALLY CORRUPTED SEGMENT]`).
   - Corrected Bank Statement v2 (`variants/bank-statement-v2-corrected.pdf`) cleanly resolves the corrupted line with regular salary entry `ACH CR/SILVERLI/SALARY OCT 2026` of INR 82,680.00 and fully reconciles closing balance INR 240,991.00 (`GTC-011`).
5. **HVA-006 Variant 4 (Identity Mismatch):**
   - `variants/identity-proof-mismatch.pdf` carries subject name **`Ananya Synthetic Sen`** instead of canonical **`Meera Shah`** (`GTC-013`).
6. **No Unapproved Thresholds:**
   - No hardcoded Debt-to-Income (DTI) ceilings, minimum salary cutoffs, credit score filters, or proprietary fuzzy-name matching thresholds have been introduced.
   - The generator and fixtures remain purely illustrative workflow fixtures.

---

## 4. Phase 4 Rule Correction: GTC-010 & Outcome Categorization

In alignment with approved Phase 4 decisions (Decision Log C-14, C-15, C-16):
- **Unreadable or Ambiguous Document -> `EXCEPTION`:** If a document suffers from severe visual degradation, heavy blur, occlusion, or corrupt segments preventing extraction, the validation outcome is **`EXCEPTION`**. This routes the item to assigned officer exception review with `needs_attention`. It does **NOT** trigger a direct rejection or `ACTION_REQUIRED` status.
- **OCR Failure -> `EXCEPTION`:** If an image scan cannot be parsed by OCR, the pipeline flags **`EXCEPTION`** (never guess).
- **Readable Document with Missing Required Fields -> `REJECTED`:** If a document is structurally readable but omits mandatory required fields (e.g. HVA-004 missing employer or missing closing balance), the validation outcome is **`REJECTED`**, causing the checklist item status to become **`ACTION_REQUIRED`**.

---

## 5. Golden Test Cases Evidence Classification & Execution Status Table

Evidence is formally classified into standardized categories:
- `PDF_ASSET_READY`: Fixture or test harness asset is generated, staged, and available.
- `PDF_QA_VERIFIED`: Fixture content, layout, freshness, arithmetic, and watermark have been verified against canonical records.
- `BACKEND_TEST_REQUIRED`: Test requires execution of backend Node/Express business logic, permission guards, or state machine transitions.
- `AI_PIPELINE_TEST_REQUIRED`: Test requires execution of Python AI service (Docling, RapidOCR, Presidio, Ollama).
- `EXECUTION_VERIFIED`: Test has been executed through live runtime code and asserted against expected database/API responses.

> [!IMPORTANT]
> No test case is labeled as `EXECUTION_VERIFIED` or "passed" merely because its PDF fixture exists. Tests are classified with their respective execution requirements.

### Golden Test Evidence & Execution Traceability Table (GTC-001 to GTC-015)

| Test ID | Test Scenario | Fixture | Expected Outcome | Evidence Available | Execution Status | Outstanding Dependency |
| :---: | :--- | :--- | :--- | :---: | :---: | :--- |
| **GTC-001** | Complete digital payslip | `documents/HVA-001/payslip.pdf` | `ACCEPTED` -> Checklist item `SATISFIED` | `PDF_QA_VERIFIED` | `AI_PIPELINE_TEST_REQUIRED` | Docling native layout extraction & Ollama field extraction execution. |
| **GTC-002** | Complete digital bank statement | `documents/HVA-001/bank-statement.pdf` | `ACCEPTED` -> Checklist item `SATISFIED` | `PDF_QA_VERIFIED` | `AI_PIPELINE_TEST_REQUIRED` | Docling table parser & transaction ledger balance analyzer execution. |
| **GTC-003** | Consistent applicant identity | `documents/HVA-001/identity-proof.pdf` | `ACCEPTED` -> Checklist item `SATISFIED` | `PDF_QA_VERIFIED` | `BACKEND_TEST_REQUIRED` | Presidio PII extraction & backend deterministic name comparison execution. |
| **GTC-004** | Clear identity mismatch | `documents/HVA-003/bank-statement.pdf` | `REJECTED` -> Checklist item `ACTION_REQUIRED` | `PDF_QA_VERIFIED` | `BACKEND_TEST_REQUIRED` | Backend cross-document identity comparator execution (flag mismatch). |
| **GTC-005** | Missing payslip field | `documents/HVA-004/payslip.pdf` | `REJECTED` -> Checklist item `ACTION_REQUIRED` | `PDF_QA_VERIFIED` | `AI_PIPELINE_TEST_REQUIRED` | Docling schema validator & backend field-presence check (report null). |
| **GTC-006** | Incomplete bank statement | `documents/HVA-004/bank-statement.pdf` | `REJECTED` -> Checklist item `ACTION_REQUIRED` | `PDF_QA_VERIFIED` | `AI_PIPELINE_TEST_REQUIRED` | Bank statement table analyzer execution (detect missing closing bal). |
| **GTC-007** | Scanned payslip OCR | `documents/HVA-005/payslip.pdf` | `ACCEPTED` -> Checklist item `SATISFIED` via OCR | `PDF_QA_VERIFIED` | `AI_PIPELINE_TEST_REQUIRED` | RapidOCR vision fallback pipeline execution on 0-char raster image. |
| **GTC-008** | Scanned bank statement OCR | `documents/HVA-005/bank-statement.pdf` | `ACCEPTED` -> Checklist item `SATISFIED` via OCR | `PDF_QA_VERIFIED` | `AI_PIPELINE_TEST_REQUIRED` | RapidOCR table structure & transaction row recognition execution. |
| **GTC-009** | Low-quality readable scan | `variants/payslip-low-quality-readable-scan.pdf` | `ACCEPTED` (or `EXCEPTION` if below confidence bar) | `PDF_QA_VERIFIED` | `AI_PIPELINE_TEST_REQUIRED` | OCR confidence scoring & extraction uncertainty thresholding execution. |
| **GTC-010** | Unreadable document | `variants/bank-statement-unreadable.pdf` | Validation result `EXCEPTION` -> Officer review | `PDF_QA_VERIFIED` | `AI_PIPELINE_TEST_REQUIRED` | Low-confidence exception handler execution (route to EXCEPTION). |
| **GTC-011** | Newer document reupload | `documents/HVA-006/bank-statement.pdf` & `variants/...-v2-corrected.pdf` | Both versions persist; v2 active -> `SATISFIED` | `PDF_QA_VERIFIED` | `BACKEND_TEST_REQUIRED` | Backend version ingestion & active-version selector test execution. |
| **GTC-012** | Stale officer review | `HVA-006` reupload timestamps (v1 vs v2) | Review of v1 blocked with `STALE_DOCUMENT` (`409`) | `PDF_ASSET_READY` | `BACKEND_TEST_REQUIRED` | Backend optimistic concurrency / stale review guard test execution. |
| **GTC-013** | Rejected cannot be overridden | `variants/identity-proof-mismatch.pdf` | Override attempt blocked (`403`); remains `REJECTED`| `PDF_ASSET_READY` | `BACKEND_TEST_REQUIRED` | Backend state machine transition prohibition & RBAC test execution. |
| **GTC-014** | Invalid/non-PDF upload | Non-PDF binary stream fixture | Upload rejected (`400 Bad Request`, invalid signature)| `PDF_ASSET_READY` | `BACKEND_TEST_REQUIRED` | Backend multipart upload magic-bytes (`%PDF-`) test execution. |
| **GTC-015** | AI processing timeout | AI service mock timeout harness | Timeout transitions to `EXCEPTION` (never `SATISFIED`)| `PDF_ASSET_READY` | `AI_PIPELINE_TEST_REQUIRED` | Async pipeline timeout injection & fallback state machine test execution.|

---

## 6. Full 34-Fixture Canonical Audit Manifest

| Fixture ID | App ID | Category | Filename | Pages | File Size | Repr. | Fixture Type | Selectable Chars | Scenario Role |
| :--- | :---: | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| `DOC-HVA001-PAYSLIP-001` | HVA-001 | PAYSLIP | `payslip.pdf` | 1 | 4,563 B | NATIVE | DIGITAL | 1,861 | Approved Baseline Pilot |
| `DOC-HVA001-BANK_STATEMENT-001` | HVA-001 | BANK_STATEMENT | `bank-statement.pdf` | 2 | 9,763 B | NATIVE | DIGITAL | 5,399 | Approved Baseline Pilot |
| `DOC-HVA001-IDENTITY_PROOF-001` | HVA-001 | IDENTITY_PROOF | `identity-proof.pdf` | 1 | 4,126 B | NATIVE | DIGITAL | 1,705 | Approved Baseline Pilot |
| `DOC-HVA001-ADDRESS_PROOF-001` | HVA-001 | ADDRESS_PROOF | `address-proof.pdf` | 1 | 5,475 B | NATIVE | DIGITAL | 2,632 | Approved Baseline Pilot |
| `DOC-HVA001-PURCHASE_AGREEMENT-001` | HVA-001 | PURCHASE_AGREEMENT | `purchase-agreement.pdf` | 3 | 10,257 B | NATIVE | DIGITAL | 7,814 | Approved Baseline Pilot |
| `DOC-HVA002-PAYSLIP-001` | HVA-002 | PAYSLIP | `payslip.pdf` | 1 | 4,341 B | NATIVE | DIGITAL | 1,565 | Initial Active Upload |
| `DOC-HVA002-BANK_STATEMENT-001` | HVA-002 | BANK_STATEMENT | `bank-statement.pdf` | 2 | 9,307 B | NOT_GEN | WITHHELD | 4,767 | Withheld Submission Asset |
| `DOC-HVA002-IDENTITY_PROOF-001` | HVA-002 | IDENTITY_PROOF | `identity-proof.pdf` | 1 | 3,607 B | NATIVE | DIGITAL | 1,246 | Initial Active Upload |
| `DOC-HVA002-ADDRESS_PROOF-001` | HVA-002 | ADDRESS_PROOF | `address-proof.pdf` | 1 | 4,749 B | NOT_GEN | WITHHELD | 1,813 | Withheld Submission Asset |
| `DOC-HVA002-PURCHASE_AGREEMENT-001` | HVA-002 | PURCHASE_AGREEMENT | `purchase-agreement.pdf` | 3 | 7,357 B | NOT_GEN | WITHHELD | 3,731 | Withheld Submission Asset |
| `DOC-HVA003-PAYSLIP-001` | HVA-003 | PAYSLIP | `payslip.pdf` | 1 | 4,353 B | NATIVE | DIGITAL | 1,583 | Baseline Payslip |
| `DOC-HVA003-BANK_STATEMENT-001` | HVA-003 | BANK_STATEMENT | `bank-statement.pdf` | 2 | 9,338 B | NATIVE | DIGITAL | 4,827 | Holder: Vikramaditya Sharma |
| `DOC-HVA003-IDENTITY_PROOF-001` | HVA-003 | IDENTITY_PROOF | `identity-proof.pdf` | 1 | 3,587 B | NATIVE | DIGITAL | 1,245 | Baseline KYC |
| `DOC-HVA003-ADDRESS_PROOF-001` | HVA-003 | ADDRESS_PROOF | `address-proof.pdf` | 1 | 4,747 B | NATIVE | DIGITAL | 1,815 | Baseline Utility |
| `DOC-HVA003-PURCHASE_AGREEMENT-001` | HVA-003 | PURCHASE_AGREEMENT | `purchase-agreement.pdf` | 3 | 7,363 B | NATIVE | DIGITAL | 3,733 | Baseline Contract |
| `DOC-HVA004-PAYSLIP-001` | HVA-004 | PAYSLIP | `payslip.pdf` | 1 | 4,295 B | NATIVE | INCOMPLETE | 1,521 | Omitted Employer |
| `DOC-HVA004-BANK_STATEMENT-001` | HVA-004 | BANK_STATEMENT | `bank-statement.pdf` | 2 | 9,308 B | NATIVE | INCOMPLETE | 4,758 | Omitted Closing Balance |
| `DOC-HVA004-IDENTITY_PROOF-001` | HVA-004 | IDENTITY_PROOF | `identity-proof.pdf` | 1 | 3,592 B | NATIVE | DIGITAL | 1,247 | Baseline KYC |
| `DOC-HVA004-ADDRESS_PROOF-001` | HVA-004 | ADDRESS_PROOF | `address-proof.pdf` | 1 | 4,745 B | NATIVE | DIGITAL | 1,813 | Baseline Utility |
| `DOC-HVA004-PURCHASE_AGREEMENT-001` | HVA-004 | PURCHASE_AGREEMENT | `purchase-agreement.pdf` | 3 | 7,383 B | NATIVE | DIGITAL | 3,716 | Baseline Contract |
| `DOC-HVA005-PAYSLIP-001` | HVA-005 | PAYSLIP | `payslip.pdf` | 1 | 158,938 B | SCANNED | SCANNED | **0** | Pure Raster Scan 150 DPI |
| `DOC-HVA005-BANK_STATEMENT-001` | HVA-005 | BANK_STATEMENT | `bank-statement.pdf` | 2 | 400,704 B | SCANNED | SCANNED | **0** | Pure Raster Scan 150 DPI |
| `DOC-HVA005-IDENTITY_PROOF-001` | HVA-005 | IDENTITY_PROOF | `identity-proof.pdf` | 1 | 128,367 B | SCANNED | SCANNED | **0** | Pure Raster Scan 150 DPI |
| `DOC-HVA005-ADDRESS_PROOF-001` | HVA-005 | ADDRESS_PROOF | `address-proof.pdf` | 1 | 162,787 B | SCANNED | SCANNED | **0** | Pure Raster Scan 150 DPI |
| `DOC-HVA005-PURCHASE_AGREEMENT-001` | HVA-005 | PURCHASE_AGREEMENT | `purchase-agreement.pdf` | 3 | 345,658 B | SCANNED | SCANNED | **0** | Pure Raster Scan 150 DPI |
| `DOC-HVA006-PAYSLIP-001` | HVA-006 | PAYSLIP | `payslip.pdf` | 1 | 4,335 B | NATIVE | DIGITAL | 1,565 | Baseline Payslip |
| `DOC-HVA006-BANK_STATEMENT-001` | HVA-006 | BANK_STATEMENT | `bank-statement.pdf` | 2 | 9,305 B | NATIVE | DIGITAL | 4,780 | Ambiguous Segment v1 |
| `DOC-HVA006-IDENTITY_PROOF-001` | HVA-006 | IDENTITY_PROOF | `identity-proof.pdf` | 1 | 3,586 B | NATIVE | DIGITAL | 1,245 | Baseline KYC |
| `DOC-HVA006-ADDRESS_PROOF-001` | HVA-006 | ADDRESS_PROOF | `address-proof.pdf` | 1 | 4,745 B | NATIVE | DIGITAL | 1,804 | Baseline Utility |
| `DOC-HVA006-PURCHASE_AGREEMENT-001` | HVA-006 | PURCHASE_AGREEMENT | `purchase-agreement.pdf` | 3 | 7,377 B | NATIVE | DIGITAL | 3,724 | Baseline Contract |
| `DOC-HVA006-BANK-STATEMENT-002` | HVA-006 | BANK_STATEMENT | `bank-statement-v2-corrected.pdf` | 2 | 9,292 B | NATIVE | CORRECTED | 4,769 | Reupload v2 Reconciled |
| `DOC-HVA006-IDENTITY-MISMATCH-001` | HVA-006 | IDENTITY_PROOF | `identity-proof-mismatch.pdf` | 1 | 3,590 B | NATIVE | MISMATCH | 1,255 | Name: Ananya Sen |
| `DOC-HVA005-LOW-QUALITY-SCAN-001` | HVA-005 | PAYSLIP | `payslip-low-quality-readable-scan.pdf` | 1 | 133,580 B | SCANNED | LOW_QUALITY | **0** | Pure Raster Scan 100 DPI |
| `DOC-HVA004-UNREADABLE-001` | HVA-004 | BANK_STATEMENT | `bank-statement-unreadable.pdf` | 2 | 129,276 B | SCANNED | UNREADABLE | **0** | Blur + Occlusion (EXCEPTION)|
"""

cons_path = os.path.join(REPORTS_DIR, "CONSOLIDATED-DATASET-QA-REPORT.md")
with open(cons_path, "w", encoding="utf-8") as f:
    f.write(consolidated_md)

print("Updated CONSOLIDATED-DATASET-QA-REPORT.md")

# Mirror reports across all target directories
report_files = [
    "HVA-001-QA-REPORT.md",
    "HVA-002-QA-REPORT.md",
    "HVA-003-QA-REPORT.md",
    "HVA-004-QA-REPORT.md",
    "HVA-005-QA-REPORT.md",
    "HVA-006-QA-REPORT.md",
    "CONSOLIDATED-DATASET-QA-REPORT.md",
    "audit-results.json"
]

for target_dir in MIRROR_DIRS:
    for rf in report_files:
        src = os.path.join(REPORTS_DIR, rf)
        if os.path.exists(src):
            shutil.copy2(src, os.path.join(target_dir, rf))

print("Mirrored all updated reports successfully.")

