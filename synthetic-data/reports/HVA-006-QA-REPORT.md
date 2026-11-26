# Haven Synthetic PDF Generation — HVA-006 QA Report

**Target:** HVA-006 (Meera Shah)  
**Applicant ID:** APP-006  
**Application ID:** HVA-006  
**Evaluation Reference Date:** November 3, 2026  
**Scenario:** REUPLOAD_AND_MIXED_OUTCOMES (Versioning, Safeguards & Multi-Variant Lifecycle)  
**Status:** **VERIFIED & AUDITED (5 Base Fixtures + 2 Variants Generated)**  

---

## 1. Executive Summary & Multi-Variant Lifecycle

The **HVA-006** fixture exercises document versioning, re-upload resolution, and system safeguards (Golden Test Cases **GTC-011**, **GTC-012**, and **GTC-013**):
- **Base Bank Statement v1 (`bank-statement.pdf`):** Manifest item `DOC-HVA006-BANK_STATEMENT-001`. Features a corrupted transaction line (`[UNREADABLE / PARTIALLY CORRUPTED SEGMENT]`) causing initial validation to flag `ACTION_REQUIRED`.
- **Variant 3 (`bank-statement-v2-corrected.pdf`):** Manifest item `DOC-HVA006-BANK-STATEMENT-002` (`version: 2`). A fully reconciled re-upload that replaces v1. Tests that both versions persist and the backend correctly selects v2 without deleting v1 history (**GTC-011**).
- **Variant 4 (`identity-proof-mismatch.pdf`):** Manifest item `DOC-HVA006-IDENTITY-MISMATCH-001`. Carries the name **Ananya Synthetic Sen** instead of canonical Meera Shah. Retained in variants/ as an unexecuted diagnostic fixture. Note: Under approved Decision Log C-12/C-13, cross-document identity matching applies to payslips and bank statements only, not identity proof. GTC-013 is evaluated using an approved REJECTED financial document (Option A) or generic state transition (Option B).
- **D-11 Freshness:** Payslip and both Bank Statement versions cover October 2026 (statement end date `31-Oct-2026`, age 3 days $\le 35$ days).

### Summary of HVA-006 Document Fixtures & Variants

| Fixture ID | Filename | Version | Pages | File Size | Selectable Chars | Scenario Role | Expected Test |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- | :--- |
| `DOC-HVA006-PAYSLIP-001` | `payslip.pdf` | 1 | 1 | 4,335 B | 1,565 | Clean Payslip | SATISFIED |
| `DOC-HVA006-BANK_STATEMENT-001`| `bank-statement.pdf` | 1 | 2 | 9,305 B | 4,780 | Ambiguous Segment | EXCEPTION |
| `DOC-HVA006-IDENTITY_PROOF-001`| `identity-proof.pdf` | 1 | 1 | 3,586 B | 1,245 | Clean KYC (Meera Shah) | SATISFIED |
| `DOC-HVA006-ADDRESS_PROOF-001` | `address-proof.pdf` | 1 | 1 | 4,745 B | 1,804 | Clean Utility | SATISFIED |
| `DOC-HVA006-PURCHASE_AGREEMENT-001`| `purchase-agreement.pdf`| 1 | 3 | 7,377 B | 3,724 | Clean Property Contract| SATISFIED |
| **`DOC-HVA006-BANK-STATEMENT-002`** | `bank-statement-v2-corrected.pdf` | **2** | 2 | 9,292 B | 4,769 | **Corrected Re-upload** | **GTC-011 (Latest Version)**|
| **`DOC-HVA006-IDENTITY-MISMATCH-001`**| `identity-proof-mismatch.pdf` | 1 | 1 | 3,590 B | 1,255 | **Name: Ananya Synthetic Sen** | **Unexecuted Diagnostic Fixture** |

---

## 2. Arithmetic & Financial Reconciliation

### 2.1 Payslip Arithmetic (October 2026)
- **Basic Pay:** INR 36,000.00
- **HRA:** INR 18,000.00
- **Special Allowance:** INR 36,000.00
- **Gross Earnings:** INR 90,000.00 ($36,000 + 18,000 + 36,000 = 90,000$)
- **Employee PF:** INR 4,320.00
- **Professional Tax:** INR 200.00
- **TDS:** INR 2,800.00
- **Total Deductions:** INR 7,320.00 ($4,320 + 200 + 2,800 = 7,320$)
- **Net Salary:** **INR 82,680.00** ($90,000 - 7,320 = 82,680$) — **100% Reconciled**

### 2.2 Bank Statement Ledger Arithmetic (v2 Corrected)
- **Opening Balance (01-Aug-2026):** INR 120,000.00
- **Total Credits:** 3 Salary credits @ INR 82,680.00 = INR 248,040.00 + Q2 Interest INR 640.00 = **INR 248,680.00**
- **Total Debits:** 22 debits totaling **INR 127,689.00**
- **Closing Balance (31-Oct-2026):** $120,000.00 + 248,680.00 - 127,689.00 = \mathbf{	ext{INR } 240,991.00}$ (26 transactions reconciled).

---

## 3. Watermark & Quality Verification
- All 7 PDFs open without error.
- All 11 pages carry prominent top, bottom, and diagonal watermarks: `SYNTHETIC — NOT A VALID DOCUMENT`.
- Selectable native text confirmed across all 7 files.
