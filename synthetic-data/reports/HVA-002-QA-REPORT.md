# Haven Synthetic PDF Generation — HVA-002 QA Report

**Target:** HVA-002 (Priya Nair)  
**Applicant ID:** APP-002  
**Application ID:** HVA-002  
**Evaluation Reference Date:** November 3, 2026  
**Scenario:** PARTIAL_SUBMISSION (Missing Uploads Test Fixture)  
**Status:** **VERIFIED & AUDITED (2 Initial Uploads Active, 3 Assets Withheld)**  

---

## 1. Executive Summary & Submission Architecture

The **HVA-002** fixture tests application pipeline behavior under partial document submission. Per canonical design and manifest rules:
- **Initial Uploads (2 files):** `payslip.pdf` and `identity-proof.pdf` are uploaded to the active application folder `synthetic-data/documents/HVA-002/`.
- **Withheld Documents (3 files):** `bank-statement.pdf`, `address-proof.pdf`, and `purchase-agreement.pdf` have `initial_upload: false` and `representation: "NOT_GENERATED"`. In accordance with fixture isolation, these pre-generated withheld assets are stored securely in `synthetic-data/withheld-assets/HVA-002/` to ensure they are NOT visible to the backend during initial submission ingestion.
- **D-11 Freshness:** `payslip.pdf` is issued for October 2026 (disbursed `31-Oct-2026`, age 3 days $\le 35$ days).

### Summary of HVA-002 Document Fixtures

| Document Fixture | Filename | Location | Pages | File Size | Selectable Chars | Initial Upload | Expected Outcome |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **PAYSLIP** | `payslip.pdf` | `documents/HVA-002/` | 1 | 4,341 B | 1,565 | **Yes** | SATISFIED |
| **IDENTITY_PROOF** | `identity-proof.pdf` | `documents/HVA-002/` | 1 | 3,607 B | 1,246 | **Yes** | SATISFIED |
| **BANK_STATEMENT** | `bank-statement.pdf` | `withheld-assets/HVA-002/` | 2 | 9,307 B | 4,767 | **No (Withheld)** | Remains PENDING |
| **ADDRESS_PROOF** | `address-proof.pdf` | `withheld-assets/HVA-002/` | 1 | 4,749 B | 1,813 | **No (Withheld)** | Remains PENDING |
| **PURCHASE_AGREEMENT**| `purchase-agreement.pdf` | `withheld-assets/HVA-002/` | 3 | 7,357 B | 3,731 | **No (Withheld)** | Remains PENDING |

---

## 2. Arithmetic & Financial Reconciliation

### 2.1 Payslip Arithmetic (October 2026)
- **Basic Pay:** INR 28,800.00
- **HRA:** INR 14,400.00
- **Special Allowance:** INR 28,800.00
- **Gross Earnings:** INR 72,000.00 ($28,800 + 14,400 + 28,800 = 72,000$)
- **Employee PF:** INR 3,456.00
- **Professional Tax:** INR 200.00
- **TDS:** INR 1,800.00
- **Total Deductions:** INR 5,456.00 ($3,456 + 200 + 1,800 = 5,456$)
- **Net Salary:** **INR 66,544.00** ($72,000 - 5,456 = 66,544$) — **100% Reconciled**

### 2.2 Withheld Bank Statement Arithmetic (August–October 2026)
- **Opening Balance (01-Aug-2026):** INR 100,000.00
- **Credits:** 3 Salary credits @ INR 66,544.00 = INR 199,632.00 + Q2 Interest INR 640.00 = **INR 200,272.00**
- **Debits:** 22 debits totaling **INR 127,689.00**
- **Closing Balance (31-Oct-2026):** $100,000.00 + 200,272.00 - 127,689.00 = \mathbf{	ext{INR } 172,583.00}$ (26 transactions reconciled).

---

## 3. Canonical Field Verification

| Field | Canonical Value (`master/applicants.json`) | Extracted PDF Value | Status |
| :--- | :--- | :--- | :---: |
| Full Legal Name | Priya Nair | Priya Nair | **PASS** |
| Employer Name | Zenith Cloud Systems India | Zenith Cloud Systems India | **PASS** |
| Designation | Quality Assurance Engineer | Quality Assurance Engineer | **PASS** |
| Bank Name | Deccan Commercial Bank | Deccan Commercial Bank | **PASS** |
| Bank Account | SYNTH-ACC-HYD-002 | SYNTH-ACC-HYD-002 | **PASS** |
| Watermark on Every Page | Required | Present ("SYNTHETIC — NOT A VALID DOCUMENT") | **PASS** |
