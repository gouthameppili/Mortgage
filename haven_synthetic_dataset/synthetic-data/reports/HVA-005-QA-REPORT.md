# Haven Synthetic PDF Generation — HVA-005 QA Report

**Target:** HVA-005 (Aditya Menon)  
**Applicant ID:** APP-005  
**Application ID:** HVA-005  
**Evaluation Reference Date:** November 3, 2026  
**Scenario:** SCANNED_DOCUMENT_PROCESSING (Genuine Raster Images / OCR Stress Test)  
**Status:** **VERIFIED & AUDITED (All 5 Base Fixtures Scanned + Variant 2 Generated)**  

---

## 1. Executive Summary & Scanned Document Architecture

The **HVA-005** fixture evaluates the OCR fallback pipeline (RapidOCR / Docling image pipeline) under genuine physical scanning conditions (Golden Test Cases **GTC-007**, **GTC-008**, and **GTC-009**):
- **Image-Based Scanned PDFs:** Per canonical manifest requirement (`representation: "IMAGE_SCANNED"`), all 5 base fixtures for HVA-005 are genuine raster image PDFs. They contain **exactly 0 selectable text characters** (verified by `pypdf.PdfReader.extract_text() == ""`).
- **Scan Simulation Fidelity:** Rendered at 150 DPI with slight physical skew ($0.3^\circ$), subtle scanner sensor noise, paper texture tinting, and contrast curves mimicking a flatbed office scanner.
- **Variant 2 (`payslip-low-quality-readable-scan.pdf`):** Manifest item `DOC-HVA005-LOW-QUALITY-SCAN-001`. A 1-page raster scanned payslip rendered with reduced DPI (100 DPI), mild blur, and lower contrast to evaluate extraction uncertainty diagnostics without failing readability. Per approved governance: OCR confidence is recorded strictly as diagnostic evidence; no unapproved numerical confidence threshold determines the business outcome; a readable scan with reliably extracted required information proceeds to validation; an unreadable or ambiguous result produces EXCEPTION.

### Summary of HVA-005 Document Fixtures & Variant

| Fixture ID | Filename | Pages | File Size | Selectable Chars | Representation | Scan DPI / Skew | Expected Test |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `DOC-HVA005-PAYSLIP-001` | `payslip.pdf` | 1 | 158,938 B | **0** | IMAGE_SCANNED | 150 DPI / $0.3^\circ$ | GTC-007 (Payslip OCR) |
| `DOC-HVA005-BANK_STATEMENT-001`| `bank-statement.pdf` | 2 | 400,704 B | **0** | IMAGE_SCANNED | 150 DPI / $0.3^\circ$ | GTC-008 (Bank OCR) |
| `DOC-HVA005-IDENTITY_PROOF-001` | `identity-proof.pdf` | 1 | 128,367 B | **0** | IMAGE_SCANNED | 150 DPI / $0.3^\circ$ | OCR KYC verification |
| `DOC-HVA005-ADDRESS_PROOF-001` | `address-proof.pdf` | 1 | 162,787 B | **0** | IMAGE_SCANNED | 150 DPI / $0.3^\circ$ | OCR Address verification|
| `DOC-HVA005-PURCHASE_AGREEMENT-001`| `purchase-agreement.pdf` | 3 | 345,658 B | **0** | IMAGE_SCANNED | 150 DPI / $0.3^\circ$ | OCR Legal verification |
| **`DOC-HVA005-LOW-QUALITY-SCAN-001`**| `payslip-low-quality-readable-scan.pdf` | 1 | 133,580 B | **0** | IMAGE_SCANNED | 100 DPI / Low Contrast | **GTC-009 (Diagnostic Evidence)** |

---

## 2. Arithmetic & Financial Reconciliation

### 2.1 Payslip Arithmetic (October 2026)
- **Basic Pay:** INR 32,000.00
- **HRA:** INR 16,000.00
- **Special Allowance:** INR 32,000.00
- **Gross Earnings:** INR 80,000.00 ($32,000 + 16,000 + 32,000 = 80,000$)
- **Employee PF:** INR 3,840.00
- **Professional Tax:** INR 200.00
- **TDS:** INR 2,200.00
- **Total Deductions:** INR 6,240.00 ($3,840 + 200 + 2,200 = 6,240$)
- **Net Salary:** **INR 73,760.00** ($80,000 - 6,240 = 73,760$) — **100% Reconciled**

### 2.2 Bank Statement Arithmetic (August–October 2026)
- **Opening Balance (01-Aug-2026):** INR 115,000.00
- **Total Credits:** 3 Salary credits @ INR 73,760.00 = INR 221,280.00 + Q2 Interest INR 640.00 = **INR 221,920.00**
- **Total Debits:** 22 debits totaling **INR 127,689.00**
- **Closing Balance (31-Oct-2026):** $115,000.00 + 221,920.00 - 127,689.00 = \mathbf{	ext{INR } 209,231.00}$ (26 transactions reconciled).

---

## 3. Watermark & Scanned Image Integrity
- Watermark `SYNTHETIC — NOT A VALID DOCUMENT` is burned directly into every scanned page image at rendering time.
- All 6 PDFs open properly in PDF viewers and contain valid image catalog streams.
