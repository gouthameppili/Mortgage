# Haven Synthetic PDF Generation — HVA-004 QA Report

**Target:** HVA-004 (Sneha Kulkarni)  
**Applicant ID:** APP-004  
**Application ID:** HVA-004  
**Evaluation Reference Date:** November 3, 2026  
**Scenario:** INCOMPLETE_FINANCIAL_DOCUMENTS (Missing Fields & Unreadable Variant)  
**Status:** **VERIFIED & AUDITED (Deliberate Incompleteness & Variant Generated)**  

---

## 1. Executive Summary & Incompleteness Architecture

The **HVA-004** fixture targets Golden Test Cases **GTC-005** (missing required payslip field), **GTC-006** (incomplete bank statement missing closing balance), and **GTC-010** (unreadable document handling):
- **Base Payslip (`payslip.pdf`):** In strict compliance with `master/document-manifest.json` (`DOC-HVA004-PAYSLIP-001`), the employer header is omitted and replaced with `[EMPLOYER DETAILS OMITTED IN FIXTURE FOR FIELD-PRESENCE VALIDATION TEST]`. Tests that the parser reports the missing employer field without hallucinating a default employer.
- **Base Bank Statement (`bank-statement.pdf`):** In strict compliance with manifest item `DOC-HVA004-BANK_STATEMENT-001`, the closing balance row and account summary block are suppressed (`[CLOSING BALANCE OMITTED IN FIXTURE FOR INCOMPLETE-STATEMENT TEST]`). Tests that the ledger analyzer detects missing closing balance.
- **Variant 1 (`bank-statement-unreadable.pdf`):** Manifest item `DOC-HVA004-UNREADABLE-001`. A raster image PDF subjected to heavy Gaussian blur ($\sigma=6.5$) and 50% opacity grey occlusion rectangles across the ledger. Designed to test graceful fallback and exception logging when extraction confidence is critically degraded.


### 1.1 Approved Validation Outcome Distinction (Phase 4 Decision Alignment)
Per approved Phase 4 decisions (Decision Log C-14, C-16):
- **Missing Required Fields (Readable Documents):** Both `payslip.pdf` (missing employer name header) and `bank-statement.pdf` (missing closing balance row) are syntactically readable PDFs that fail completeness validation. Their expected validation outcome is **`REJECTED`**, causing their checklist item status to become **`ACTION_REQUIRED`**.
- **Unreadable Document Variant:** `bank-statement-unreadable.pdf` is severely occluded and blurred, preventing text/table recovery. Its expected validation outcome is **`EXCEPTION`** (triggering officer exception review / `needs_attention`). It does **NOT** produce a direct rejection or `ACTION_REQUIRED` state.

### Summary of HVA-004 Document Fixtures & Variant

| Fixture ID | Filename | Category | Pages | File Size | Selectable Chars | Incompleteness / Anomaly | Test Objective |
| :--- | :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| `DOC-HVA004-PAYSLIP-001` | `payslip.pdf` | PAYSLIP | 1 | 4,295 B | 1,521 | Employer Name Omitted | GTC-005 |
| `DOC-HVA004-BANK_STATEMENT-001`| `bank-statement.pdf` | BANK_STATEMENT | 2 | 9,308 B | 4,758 | Closing Balance Omitted | GTC-006 |
| `DOC-HVA004-IDENTITY_PROOF-001` | `identity-proof.pdf` | IDENTITY_PROOF | 1 | 3,592 B | 1,247 | Normal Complete | Baseline KYC |
| `DOC-HVA004-ADDRESS_PROOF-001` | `address-proof.pdf` | ADDRESS_PROOF | 1 | 4,745 B | 1,813 | Normal Complete | Baseline Utility |
| `DOC-HVA004-PURCHASE_AGREEMENT-001`| `purchase-agreement.pdf` | PURCHASE_AGREEMENT | 3 | 7,383 B | 3,716 | Normal Complete | Baseline Legal |
| **`DOC-HVA004-UNREADABLE-001`** | `bank-statement-unreadable.pdf` | BANK_STATEMENT | 2 | 129,276 B | **0** | **Heavy Blur & Occlusion** | **GTC-010 (Validation Result: EXCEPTION)** |

---

## 2. Arithmetic & Financial Reconciliation

### 2.1 Payslip Arithmetic (October 2026)
- **Basic Pay:** INR 27,200.00
- **HRA:** INR 13,600.00
- **Special Allowance:** INR 27,200.00
- **Gross Earnings:** INR 68,000.00 ($27,200 + 13,600 + 27,200 = 68,000$)
- **Employee PF:** INR 3,264.00
- **Professional Tax:** INR 200.00
- **TDS:** INR 1,500.00
- **Total Deductions:** INR 4,964.00 ($3,264 + 200 + 1,500 = 4,964$)
- **Net Salary:** **INR 63,036.00** ($68,000 - 4,964 = 63,036$) — **100% Reconciled**

### 2.2 Bank Statement Arithmetic (Underlying Reconciliation)
- **Opening Balance (01-Aug-2026):** INR 110,000.00
- **Credits:** 3 Salary credits @ INR 63,036.00 = INR 189,108.00 + Q2 Interest INR 640.00 = **INR 189,748.00**
- **Debits:** 22 debits totaling **INR 127,689.00**
- **Calculated Closing Balance:** $110,000.00 + 189,748.00 - 127,689.00 = \mathbf{	ext{INR } 172,059.00}$ (all 26 transactions mathematically reconciled; display suppressed in base PDF for test purposes).

---

## 3. Watermark & Quality Verification
- All 6 PDFs open cleanly without PDF syntax errors.
- Every page across both base fixtures and the unreadable variant carries the watermark: `SYNTHETIC — NOT A VALID DOCUMENT`.
