# Haven Mortgage Application Tracker & Document Copilot (BNK-07)
# Phase 8: Consolidated Synthetic Dataset QA Report & Final Architecture Closure

**Dataset Version:** 2.5.0 (Phase 8 Final Architecture Closure)  
**Evaluation Reference Date:** November 3, 2026  
**Document Freshness Baseline:** Rule D-11 Compliant (\le 35 days as of 03-Nov-2026)  
**Status:** **100% GENERATED, AUDITED, RECONCILED & OWNER-APPROVED**  
**Working Principle:** *We design, GLM builds, Antigravity teaches.*

---

## 1. Executive Summary & Physical File-Count Clarification

All synthetic mortgage documents required for the Haven capstone project (BNK-07) have been generated, audited, and mathematically reconciled against canonical records in `master/`.

### 1.1 Resolution of Physical File Count & Withheld Document Architecture
The canonical manifest (`master/document-manifest.json`) defines exactly **34 document records**. On disk, there are **exactly 34 physical PDF files**:

- **27 Active Initial Uploads (Base Fixtures):** Located in `documents/HVA-001/` through `documents/HVA-006/` ($5 + 2 + 5 + 5 + 5 + 5 = 27$). These files represent documents uploaded by applicants at application submission time and are ingested directly by the application intake pipeline.
- **3 Withheld Assets (HVA-002 Partial Submission):** Located in `withheld-assets/HVA-002/` (`bank-statement.pdf`, `address-proof.pdf`, `purchase-agreement.pdf`).
  - *Manifest Design Rationale:* The canonical manifest designates these items with `initial_upload: false`, `fixture_type: "WITHHELD"`, and `representation: "NOT_GENERATED"`. This notation specifies that *within the applicant's initial application state*, these documents were **not generated/uploaded**, so the backend intake pipeline will see them as absent, leaving their initial checklist item status as `PENDING`.
  - *Physical Storage Isolation:* To support automated end-to-end testing (where a simulated applicant later uploads the missing documents), physical PDFs were generated but **stored in an isolated directory (`withheld-assets/HVA-002/`)**. They are strictly **absent** from `documents/HVA-002/`.
- **4 Test Variants & Stress Fixtures:** Located in `variants/` (`bank-statement-unreadable.pdf`, `payslip-low-quality-readable-scan.pdf`, `bank-statement-v2-corrected.pdf`, `identity-proof-mismatch.pdf`).
- **Mathematical Total:** $27 \text{ (active uploads)} + 3 \text{ (withheld assets)} + 4 \text{ (test variants)} = \mathbf{34 \text{ physical PDF files}}$.
- **Total Workspace Files:** $34 \text{ PDF files} + 8 \text{ report/audit files} = \mathbf{42 \text{ total files}}$.

---

## 2. Complete 34 Physical PDF File Inventory & Hash Evidence

All 34 physical PDF files have been audited for file existence, size, SHA-256 cryptographic hash, manifest record ID, role, and representation:

| # | Relative File Path | Size (Bytes) | SHA-256 Hash | Manifest Record ID | Role / Status | Representation |
| :-: | :--- | :---: | :--- | :--- | :--- | :--- |
| 1 | `documents/HVA-001/address-proof.pdf` | 5,475 | `aca40e5391ad2912...` | `DOC-HVA001-ADDRESS_PROOF-001` | **ACTIVE_INITIAL_UPLOAD** | `NATIVE_TEXT` |
| 2 | `documents/HVA-001/bank-statement.pdf` | 9,763 | `109e723aa1af9c34...` | `DOC-HVA001-BANK_STATEMENT-001` | **ACTIVE_INITIAL_UPLOAD** | `NATIVE_TEXT` |
| 3 | `documents/HVA-001/identity-proof.pdf` | 4,126 | `a4559eadcc96fc8f...` | `DOC-HVA001-IDENTITY_PROOF-001` | **ACTIVE_INITIAL_UPLOAD** | `NATIVE_TEXT` |
| 4 | `documents/HVA-001/payslip.pdf` | 4,563 | `ba6225b352a51f65...` | `DOC-HVA001-PAYSLIP-001` | **ACTIVE_INITIAL_UPLOAD** | `NATIVE_TEXT` |
| 5 | `documents/HVA-001/purchase-agreement.pdf` | 10,257 | `926c7ef3901ecb54...` | `DOC-HVA001-PURCHASE_AGREEMENT-001` | **ACTIVE_INITIAL_UPLOAD** | `NATIVE_TEXT` |
| 6 | `documents/HVA-002/identity-proof.pdf` | 3,607 | `5db9c8c65f0becdb...` | `DOC-HVA002-IDENTITY_PROOF-001` | **ACTIVE_INITIAL_UPLOAD** | `NATIVE_TEXT` |
| 7 | `documents/HVA-002/payslip.pdf` | 4,341 | `b4bf13a6147884fd...` | `DOC-HVA002-PAYSLIP-001` | **ACTIVE_INITIAL_UPLOAD** | `NATIVE_TEXT` |
| 8 | `documents/HVA-003/address-proof.pdf` | 4,747 | `649276941786bf86...` | `DOC-HVA003-ADDRESS_PROOF-001` | **ACTIVE_INITIAL_UPLOAD** | `NATIVE_TEXT` |
| 9 | `documents/HVA-003/bank-statement.pdf` | 9,338 | `b720485aef830443...` | `DOC-HVA003-BANK_STATEMENT-001` | **ACTIVE_INITIAL_UPLOAD** | `NATIVE_TEXT` |
| 10 | `documents/HVA-003/identity-proof.pdf` | 3,587 | `2a9e8b7732c0a095...` | `DOC-HVA003-IDENTITY_PROOF-001` | **ACTIVE_INITIAL_UPLOAD** | `NATIVE_TEXT` |
| 11 | `documents/HVA-003/payslip.pdf` | 4,353 | `31decdf6a6e7e612...` | `DOC-HVA003-PAYSLIP-001` | **ACTIVE_INITIAL_UPLOAD** | `NATIVE_TEXT` |
| 12 | `documents/HVA-003/purchase-agreement.pdf` | 7,363 | `90511210d777e532...` | `DOC-HVA003-PURCHASE_AGREEMENT-001` | **ACTIVE_INITIAL_UPLOAD** | `NATIVE_TEXT` |
| 13 | `documents/HVA-004/address-proof.pdf` | 4,745 | `270a9909f46451d6...` | `DOC-HVA004-ADDRESS_PROOF-001` | **ACTIVE_INITIAL_UPLOAD** | `NATIVE_TEXT` |
| 14 | `documents/HVA-004/bank-statement.pdf` | 9,308 | `175999a058cf84eb...` | `DOC-HVA004-BANK_STATEMENT-001` | **ACTIVE_INITIAL_UPLOAD** | `NATIVE_TEXT` |
| 15 | `documents/HVA-004/identity-proof.pdf` | 3,592 | `728c97d8f5f1e978...` | `DOC-HVA004-IDENTITY_PROOF-001` | **ACTIVE_INITIAL_UPLOAD** | `NATIVE_TEXT` |
| 16 | `documents/HVA-004/payslip.pdf` | 4,295 | `ef36501cf65db8f4...` | `DOC-HVA004-PAYSLIP-001` | **ACTIVE_INITIAL_UPLOAD** | `NATIVE_TEXT` |
| 17 | `documents/HVA-004/purchase-agreement.pdf` | 7,383 | `cf101e94a01ef509...` | `DOC-HVA004-PURCHASE_AGREEMENT-001` | **ACTIVE_INITIAL_UPLOAD** | `NATIVE_TEXT` |
| 18 | `documents/HVA-005/address-proof.pdf` | 162,787 | `df314c12be447f54...` | `DOC-HVA005-ADDRESS_PROOF-001` | **ACTIVE_INITIAL_UPLOAD** | `IMAGE_SCANNED` |
| 19 | `documents/HVA-005/bank-statement.pdf` | 400,704 | `88cd49126bc9012c...` | `DOC-HVA005-BANK_STATEMENT-001` | **ACTIVE_INITIAL_UPLOAD** | `IMAGE_SCANNED` |
| 20 | `documents/HVA-005/identity-proof.pdf` | 128,367 | `86ee451751ce1755...` | `DOC-HVA005-IDENTITY_PROOF-001` | **ACTIVE_INITIAL_UPLOAD** | `IMAGE_SCANNED` |
| 21 | `documents/HVA-005/payslip.pdf` | 158,938 | `c5fe942cc818051d...` | `DOC-HVA005-PAYSLIP-001` | **ACTIVE_INITIAL_UPLOAD** | `IMAGE_SCANNED` |
| 22 | `documents/HVA-005/purchase-agreement.pdf` | 345,658 | `c5aace129091d31f...` | `DOC-HVA005-PURCHASE_AGREEMENT-001` | **ACTIVE_INITIAL_UPLOAD** | `IMAGE_SCANNED` |
| 23 | `documents/HVA-006/address-proof.pdf` | 4,745 | `ec2a660e57d4186a...` | `DOC-HVA006-ADDRESS_PROOF-001` | **ACTIVE_INITIAL_UPLOAD** | `NATIVE_TEXT` |
| 24 | `documents/HVA-006/bank-statement.pdf` | 9,305 | `263ed2c113ab3e34...` | `DOC-HVA006-BANK_STATEMENT-001` | **ACTIVE_INITIAL_UPLOAD** | `NATIVE_TEXT` |
| 25 | `documents/HVA-006/identity-proof.pdf` | 3,586 | `27f0d081f6f35760...` | `DOC-HVA006-IDENTITY_PROOF-001` | **ACTIVE_INITIAL_UPLOAD** | `NATIVE_TEXT` |
| 26 | `documents/HVA-006/payslip.pdf` | 4,335 | `ac149dd9ede27444...` | `DOC-HVA006-PAYSLIP-001` | **ACTIVE_INITIAL_UPLOAD** | `NATIVE_TEXT` |
| 27 | `documents/HVA-006/purchase-agreement.pdf` | 7,377 | `259bce2dbb0b0f7c...` | `DOC-HVA006-PURCHASE_AGREEMENT-001` | **ACTIVE_INITIAL_UPLOAD** | `NATIVE_TEXT` |
| 28 | `variants/bank-statement-unreadable.pdf` | 129,276 | `073a526246a5a7bf...` | `DOC-HVA004-UNREADABLE-001` | **TEST_VARIANT** | `IMAGE_SCANNED` |
| 29 | `variants/bank-statement-v2-corrected.pdf` | 9,292 | `95f3d64b828b7edd...` | `DOC-HVA006-BANK-STATEMENT-002` | **TEST_VARIANT** | `NATIVE_TEXT` |
| 30 | `variants/identity-proof-mismatch.pdf` | 3,590 | `54b54ff8a27eb277...` | `DOC-HVA006-IDENTITY-MISMATCH-001` | **TEST_VARIANT** | `NATIVE_TEXT` |
| 31 | `variants/payslip-low-quality-readable-scan.pdf` | 133,580 | `04352fc8ce75611c...` | `DOC-HVA005-LOW-QUALITY-SCAN-001` | **TEST_VARIANT** | `IMAGE_SCANNED` |
| 32 | `withheld-assets/HVA-002/address-proof.pdf` | 4,749 | `a9af10398a824037...` | `DOC-HVA002-ADDRESS_PROOF-001` | **WITHHELD_ASSET** | `NOT_GENERATED` |
| 33 | `withheld-assets/HVA-002/bank-statement.pdf` | 9,307 | `dbf44c18ad60e4eb...` | `DOC-HVA002-BANK_STATEMENT-001` | **WITHHELD_ASSET** | `NOT_GENERATED` |
| 34 | `withheld-assets/HVA-002/purchase-agreement.pdf` | 7,357 | `f183bf4bc2d2f3b2...` | `DOC-HVA002-PURCHASE_AGREEMENT-001` | **WITHHELD_ASSET** | `NOT_GENERATED` |


---

## 3. Directory Architecture & Multi-Directory Hash Audit

### 3.1 Canonical Directory Identification
The canonical dataset home is formally established as:
$$\mathbf{haven\text{-}mortgage\text{-}capstone/haven\_synthetic\_dataset/synthetic\text{-}data/}$$
The workspace root directory `synthetic-data/` serves as the primary local staging directory for active test runs, and `haven-mortgage-capstone/synthetic-data/` serves as the build mirror.

### 3.2 SHA-256 Multi-Directory Hash Comparison
To ensure no silent divergence or independently editable drifts occur across workspace copies, an automated SHA-256 cryptographic audit was conducted across all three directories:
- **Directory 1 (Workspace Root Staging):** `synthetic-data/` (42 files: 34 PDFs + 8 report/audit files).
- **Directory 2 (Build Mirror):** `haven-mortgage-capstone/synthetic-data/` (42 files).
- **Directory 3 (Canonical Package Home):** `haven-mortgage-capstone/haven_synthetic_dataset/synthetic-data/` (42 files).

**Audit Result:**
- Differences between Directory 1 and Directory 2: **0 files (100% SHA-256 bit-for-bit identical)**.
- Differences between Directory 1 and Directory 3: **0 files (100% SHA-256 bit-for-bit identical)**.
- **Conclusion:** Zero independent drift. All three directories are strictly synchronized.

---

## 4. Owner Decision Record & Architecture Confirmations (Phase 8 Sign-off)

The following six formal decisions approved by the project owner close all previously open items:

### 4.1 P8-D-01: GTC-013 Rejected Document Override
- **Approved Mechanism:** GTC-013 starts from the already established `REJECTED` result of `GTC-004` (`documents/HVA-003/bank-statement.pdf`).
- **Test:** Test an Officer's attempt to override the `REJECTED` checklist item to `SATISFIED` via `POST /api/checklists/:id/review`.
- **Expected Outcome:** The backend blocks the request with **`403 Forbidden`**, and the item remains **`REJECTED`** (enforcing Decision Log `C-22`). AI validation is not rerun.
- **Diagnostic Fixture:** `variants/identity-proof-mismatch.pdf` is retained in `variants/` as an unexecuted diagnostic fixture, not as a canonical golden test.

### 4.2 P8-D-02: GTC-015 AI Timeout Lifecycle
- **Approved Lifecycle:** The document remains **`PENDING`** while bounded retries are actively running.
- **Exhaustion Transition:** If retries or the overall processing budget expire, the document transitions to **`EXCEPTION`**.
- **Officer Review Eligibility:** Items in `EXCEPTION` become eligible for Officer review with a mandatory written reason.
- **Mandatory Invariant:** An AI processing timeout must **NEVER** produce `SATISFIED`.
- **Approved Timeout Configuration:** 120-second LLM timeout, maximum 2 retry attempts, 300-second overall processing budget (subject to test overrides).

### 4.3 P8-D-03: Mandatory Payslip Fields & Arithmetic Consistency
- **Six Mandatory Core Fields (Owner Clarification):**
  1. Employee name
  2. Employer name
  3. Salary period or pay date
  4. Gross earnings
  5. Total deductions
  6. Net salary payable
- **Optional Breakdown Fields:** Basic Pay, HRA, Special Allowance, Employee PF, Professional Tax, TDS are individually optional. Where present, they are utilized for financial reconciliation. Missing optional breakdown fields do **not** independently cause rejection.
- **Core Arithmetic Invariant:** $\text{Gross Earnings} - \text{Total Deductions} = \text{Net Salary}$.

### 4.4 P8-D-04: Bank Statement Validation Rules
- **No Duration Fabrication:** No unapproved minimum statement duration (28, 30, 60, or 90 days) is introduced. Do not infer duration from the HVA-001 fixture.
- **Freshness Rule:** Strict enforcement of approved D-11 freshness (statement end date within 35 days of evaluation reference date `03-Nov-2026`).
- **Reconciliation Invariant:** Validation of required account information, transaction completeness, and running-balance arithmetic ($Opening + Credits - Debits = Closing$) per approved requirements.

### 4.5 P8-D-05: Deterministic Identity Normalization
- **Backend Matching Scope:** Restricted strictly to payslips and bank statements (Identity Proof remains excluded per Decision Log `C-12`/`C-13`).
- **Approved Normalization Algorithm:**
  1. Trim leading and trailing whitespace.
  2. Collapse repeated internal spaces into a single space.
  3. Compare case-insensitively.
  4. Preserve all punctuation.
  5. Preserve all honorifics.
  6. No comma-flip transformation.
  7. No fuzzy matching or arbitrary similarity thresholds.

### 4.6 P8-D-06: AI Response to Database Persistence Architecture
- **Python AI Service:** Returns structured JSON containing extracted fields, evidence, and validation findings. The AI service has **no access** to Prisma, SQLite, or database credentials. It does not determine or persist final database enum statuses.
- **Node.js Backend Authority:** Validates AI JSON response against agreed schemas, executes deterministic checks (identity, freshness, presence), applies authoritative business rules, and determines final Document and ChecklistItem statuses.
- **Prisma ORM 6 & SQLite:** Used exclusively by the Node.js backend for database persistence. Uses database transactions for related updates where atomicity is required. Approved ERD and Prisma schema remain completely unchanged.

---

## 5. Golden Test Cases Evidence Classification & Subsystem Execution Table

Evidence is classified into standardized categories:
- `PDF_ASSET_READY`: Fixture or test harness asset is generated, staged, and available.
- `PDF_QA_VERIFIED`: Fixture content, layout, freshness, arithmetic, and watermark have been verified against canonical records.
- `BACKEND_TEST_REQUIRED`: Test requires execution of backend Node/Express business logic, permission guards, or state machine transitions.
- `AI_PIPELINE_TEST_REQUIRED`: Test requires execution of Python AI service (Docling, RapidOCR, Presidio, Ollama).
- `EXECUTION_VERIFIED`: Test has been executed through live runtime code and asserted against expected database/API responses.

> [!IMPORTANT]
> **No test is marked as `EXECUTION_VERIFIED` or "passed" merely because its PDF fixture exists.** All hybrid dependencies are explicitly documented with separate AI and Backend requirements.

### Comprehensive Golden Test Traceability Table (GTC-001 to GTC-015)

| Test ID | Test Scenario | Fixture | Expected Outcome | Evidence Available | Subsystem Execution Requirements | Detailed Subsystem Dependencies |
| :---: | :--- | :--- | :--- | :---: | :---: | :--- |
| **GTC-001** | Complete digital payslip | `documents/HVA-001/payslip.pdf` | `ACCEPTED` -> Checklist `SATISFIED` | `PDF_QA_VERIFIED` | `AI_PIPELINE_TEST_REQUIRED` & `BACKEND_TEST_REQUIRED` | **AI:** Docling layout extraction & Ollama payslip parser.<br/>**Backend:** Schema validation & checklist transition to `SATISFIED`. |
| **GTC-002** | Complete digital bank statement | `documents/HVA-001/bank-statement.pdf` | `ACCEPTED` -> Checklist `SATISFIED` | `PDF_QA_VERIFIED` | `AI_PIPELINE_TEST_REQUIRED` & `BACKEND_TEST_REQUIRED` | **AI:** Docling table extraction & transaction ledger parsing.<br/>**Backend:** Running balance verification & checklist transition to `SATISFIED`. |
| **GTC-003** | Identity proof classification & presence | `documents/HVA-001/identity-proof.pdf` | `ACCEPTED` -> Checklist `SATISFIED` | `PDF_QA_VERIFIED` | `AI_PIPELINE_TEST_REQUIRED` & `BACKEND_TEST_REQUIRED` | **AI:** Docling classifies as `IDENTITY_PROOF`; usable-content presence check; Presidio masks PII after presence check.<br/>**Backend:** Classification validation & checklist update to `SATISFIED` (no cross-document identity matching). |
| **GTC-004** | Clear identity mismatch | `documents/HVA-003/bank-statement.pdf` | `REJECTED` -> Checklist `ACTION_REQUIRED` | `PDF_QA_VERIFIED` | `AI_PIPELINE_TEST_REQUIRED` & `BACKEND_TEST_REQUIRED` | **AI:** Extraction of holder name *"Vikramaditya Synthetic Sharma"*.<br/>**Backend:** Normalized identity comparator flags mismatch against *"Karthik Reddy"*, emits `REJECTED`. |
| **GTC-005** | Missing payslip field | `documents/HVA-004/payslip.pdf` | `REJECTED` -> Checklist `ACTION_REQUIRED` | `PDF_QA_VERIFIED` | `AI_PIPELINE_TEST_REQUIRED` & `BACKEND_TEST_REQUIRED` | **AI:** Docling reports `employer_name: null` without guessing.<br/>**Backend:** Mandatory-field presence validator identifies null employer, emits `REJECTED`, sets `ACTION_REQUIRED`. |
| **GTC-006** | Incomplete bank statement | `documents/HVA-004/bank-statement.pdf` | `REJECTED` -> Checklist `ACTION_REQUIRED` | `PDF_QA_VERIFIED` | `AI_PIPELINE_TEST_REQUIRED` & `BACKEND_TEST_REQUIRED` | **AI:** Table extractor parses transactions without closing balance row.<br/>**Backend:** Completeness validator flags missing closing balance, emits `REJECTED`. |
| **GTC-007** | Scanned payslip OCR | `documents/HVA-005/payslip.pdf` | `ACCEPTED` -> Checklist `SATISFIED` via OCR | `PDF_QA_VERIFIED` | `AI_PIPELINE_TEST_REQUIRED` & `BACKEND_TEST_REQUIRED` | **AI:** RapidOCR vision fallback execution on 0-character raster scan.<br/>**Backend:** Ingestion of recovered text fields & validation persistence. |
| **GTC-008** | Scanned bank statement OCR | `documents/HVA-005/bank-statement.pdf` | `ACCEPTED` -> Checklist `SATISFIED` via OCR | `PDF_QA_VERIFIED` | `AI_PIPELINE_TEST_REQUIRED` & `BACKEND_TEST_REQUIRED` | **AI:** RapidOCR table structure & row recognition on raster scan.<br/>**Backend:** Validation of extracted ledger balances & checklist state update. |
| **GTC-009** | Low-quality readable scan | `variants/payslip-low-quality-readable-scan.pdf` | `ACCEPTED` (proceeds if readable; `EXCEPTION` if unreadable) | `PDF_QA_VERIFIED` | `AI_PIPELINE_TEST_REQUIRED` & `BACKEND_TEST_REQUIRED` | **AI:** OCR extraction diagnostics recorded without arbitrary numeric threshold.<br/>**Backend:** Evaluates extracted text completeness; proceeds to validation if reliable. |
| **GTC-010** | Unreadable document | `variants/bank-statement-unreadable.pdf` | Validation result `EXCEPTION` -> Officer review | `PDF_QA_VERIFIED` | `AI_PIPELINE_TEST_REQUIRED` & `BACKEND_TEST_REQUIRED` | **AI:** Detects OCR failure / illegibility, outputs unreadable flag.<br/>**Backend:** Maps unreadable flag to `EXCEPTION`, alerts officer (`needs_attention`). |
| **GTC-011** | Newer document reupload | `documents/HVA-006/bank-statement.pdf` & `variants/...-v2-corrected.pdf` | Both persist; v2 active -> `SATISFIED` | `PDF_QA_VERIFIED` | `BACKEND_TEST_REQUIRED` | **Backend:** Document version ingestion, persistence of v1 & v2 history, and active-document selection logic. |
| **GTC-012** | Stale officer review | `HVA-006` reupload timestamps (v1 vs v2) | Review of v1 blocked with `STALE_DOCUMENT` (`409`) | `PDF_ASSET_READY` | `BACKEND_TEST_REQUIRED` | **Backend:** Optimistic concurrency control / stale review guard enforcement. |
| **GTC-013** | Rejected cannot be overridden | Reuses `GTC-004` (`documents/HVA-003/bank-statement.pdf`) | Override attempt blocked with `403 Forbidden`; remains `REJECTED` | `PDF_ASSET_READY` | `BACKEND_TEST_REQUIRED` | **Backend:** RBAC enforcement & state machine transition prohibition on `REJECTED` items (Decision Log `C-22`, `P8-D-01`). |
| **GTC-014** | Invalid/non-PDF upload | Non-PDF binary stream fixture | Upload rejected (`400 Bad Request`, invalid signature)| `PDF_ASSET_READY` | `BACKEND_TEST_REQUIRED` | **Backend:** Multipart file upload magic-bytes signature (`%PDF-`) validation. |
| **GTC-015** | AI processing timeout lifecycle | AI service mock timeout harness | Document stays `PENDING` during retries; transitions to `EXCEPTION` on exhaustion (never `SATISFIED`) | `PDF_ASSET_READY` | `AI_PIPELINE_TEST_REQUIRED` & `BACKEND_TEST_REQUIRED` | **AI:** Async worker timeout simulation (120s timeout, max 2 retries).<br/>**Backend:** Timeout fallback handler execution (Decision Log `P8-D-02`). |

---

## 6. Phase 8 Closure Status & Remaining Blockers

- **Completed Corrections:**
  1. Reconciled physical file counts (27 active + 3 withheld + 4 variants = 34 PDFs).
  2. Corrected GTC-009 confidence handling (no arbitrary numeric thresholds; diagnostic role only).
  3. Corrected GTC-010 mapping to `EXCEPTION`.
  4. Clarified GTC-003 identity proof scope (classification & presence checks only; no cross-document identity matching; Presidio masks PII after presence check).
  5. Established GTC-013 reuse of GTC-004 `REJECTED` result, testing `403 Forbidden` on override attempt; retained `identity-proof-mismatch.pdf` as unexecuted diagnostic fixture.
  6. Formalized GTC-015 timeout lifecycle (PENDING during retries $\rightarrow$ EXCEPTION on exhaustion; invariant: never SATISFIED).
  7. Formally defined 6 mandatory payslip fields as an explicit owner clarification; optional breakdown fields; arithmetic invariant.
  8. Confirmed D-11 bank statement validation rules without 28/30/60/90-day duration assumptions.
  9. Approved deterministic identity normalization algorithm (no comma-flip transformation; no fuzzy matching).
  10. Documented authoritative architecture boundary: AI service outputs JSON; Node.js backend governs business logic and Prisma ORM 6 / SQLite persistence.
- **Remaining Open Blockers:** **NONE.** All Phase 8 data preparation, manifest alignment, and architecture governance requirements are 100% resolved.
