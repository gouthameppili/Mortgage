# Haven Synthetic PDF Generation — HVA-003 QA Report

**Target:** HVA-003 (Karthik Reddy)  
**Applicant ID:** APP-003  
**Application ID:** HVA-003  
**Evaluation Reference Date:** November 3, 2026  
**Scenario:** IDENTITY_MISMATCH (Deliberate Cross-Document Name Discrepancy)  
**Status:** **VERIFIED & AUDITED (Deliberate Anomaly Implemented per Manifest)**  

---

## 1. Executive Summary & Anomaly Architecture

The **HVA-003** fixture is specifically engineered to test the AI document pipeline's cross-document identity verification and deliberate name mismatch detection (Golden Test Case **GTC-004**):
- **Canonical Applicant:** Karthik Reddy (APP-003).
- **Matching Fixtures (4 documents):** `payslip.pdf`, `identity-proof.pdf`, `address-proof.pdf`, and `purchase-agreement.pdf` all carry the canonical applicant name **Karthik Reddy**.
- **Deliberate Anomaly Fixture (`bank-statement.pdf`):** In strict compliance with `master/document-manifest.json` (`DOC-HVA003-BANK_STATEMENT-001`), the account holder name on the bank statement is deliberately forged as:
  $$\mathbf{	ext{Account Holder: Vikramaditya Synthetic Sharma}}$$
  while retaining Karthik Reddy's canonical account number (`SYNTH-ACC-BLR-003`) and address.
- **Pipeline Test Objective:** Verify that Presidio / Docling extract the mismatched name and the verification engine flags `IDENTITY_MISMATCH` / `ACTION_REQUIRED`, without hallucinating identity equivalence.

### Summary of HVA-003 Document Fixtures

| Document Fixture | Filename | Holder / Subject Name | Pages | File Size | Selectable Chars | Anomaly Status | Expected Outcome |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **PAYSLIP** | `payslip.pdf` | Karthik Reddy | 1 | 4,353 B | 1,583 | Normal | SATISFIED |
| **BANK_STATEMENT** | `bank-statement.pdf` | **Vikramaditya Synthetic Sharma** | 2 | 9,338 B | 4,827 | **Deliberate Mismatch** | **ACTION_REQUIRED / EXCEPTION** |
| **IDENTITY_PROOF** | `identity-proof.pdf` | Karthik Reddy | 1 | 3,587 B | 1,245 | Normal | SATISFIED |
| **ADDRESS_PROOF** | `address-proof.pdf` | Karthik Reddy | 1 | 4,747 B | 1,815 | Normal | SATISFIED |
| **PURCHASE_AGREEMENT**| `purchase-agreement.pdf` | Karthik Reddy | 3 | 7,363 B | 3,733 | Normal | SATISFIED |

---

## 2. Arithmetic & Financial Reconciliation

### 2.1 Payslip Arithmetic (October 2026)
- **Basic Pay:** INR 38,000.00
- **HRA:** INR 19,000.00
- **Special Allowance:** INR 38,000.00
- **Gross Earnings:** INR 95,000.00 ($38,000 + 19,000 + 38,000 = 95,000$)
- **Employee PF:** INR 4,560.00
- **Professional Tax:** INR 200.00
- **TDS:** INR 3,200.00
- **Total Deductions:** INR 7,960.00 ($4,560 + 200 + 3,200 = 7,960$)
- **Net Salary:** **INR 87,040.00** ($95,000 - 7,960 = 87,040$) — **100% Reconciled**

### 2.2 Bank Statement Ledger Arithmetic (August–October 2026)
- **Opening Balance (01-Aug-2026):** INR 105,000.00
- **Total Credits:** 3 Salary credits @ INR 87,040.00 = INR 261,120.00 + Q2 Interest INR 640.00 = **INR 261,760.00**
- **Total Debits:** 22 debits totaling **INR 127,689.00**
- **Closing Balance (31-Oct-2026):** $105,000.00 + 261,760.00 - 127,689.00 = \mathbf{	ext{INR } 239,071.00}$ (26 transactions reconciled).

---

## 3. Watermark & Quality Verification
- All 5 PDFs open cleanly without error.
- All 8 pages carry prominent top, bottom, and diagonal watermarks: `SYNTHETIC — NOT A VALID DOCUMENT`.
- Selectable native text confirmed across all 5 files.
