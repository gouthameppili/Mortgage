# Haven Synthetic PDF Generation — HVA-001 QA Report (v3 Final Pilot)

**Pilot Target:** HVA-001 (Arjun Mehta)  
**Applicant ID:** APP-001  
**Application ID:** HVA-001  
**Evaluation Reference Date:** November 3, 2026  
**Status:** **APPROVED — ALL 5 FIXTURES SATISFIED (100% RECONCILED — ZERO DEVIATIONS)**  

---

## 1. Executive Summary & Verification Scope

In compliance with Haven pilot criteria and **Rule D-11 (Document Freshness $\le 35$ days)** as of evaluation date `03-Nov-2026`, the financial documents for **HVA-001** have been regenerated:
1. **Payslip:** October 2026 (Pay period: 01-Oct-2026 to 31-Oct-2026, Pay date: 31-Oct-2026; age = 3 days).
2. **Bank Statement:** August–October 2026 (Statement period: 01-Aug-2026 to 31-Oct-2026, Date: 01-Nov-2026; age = 3 days).
3. **Identity Proof, Address Proof & Purchase Agreement:** Kept strictly unchanged as authorized.

All five documents reconcile deterministically with the canonical records in [`master/applicants.json`](file:///C:/Users/GouthamEppili/OneDrive%20-%20The%20Ksquare%20Group/Desktop/KSG-2/CapStone/haven-mortgage-capstone/haven_synthetic_dataset/master/applicants.json), [`master/applications.json`](file:///C:/Users/GouthamEppili/OneDrive%20-%20The%20Ksquare%20Group/Desktop/KSG-2/CapStone/haven-mortgage-capstone/haven_synthetic_dataset/master/applications.json), and [`master/document-manifest.json`](file:///C:/Users/GouthamEppili/OneDrive%20-%20The%20Ksquare%20Group/Desktop/KSG-2/CapStone/haven-mortgage-capstone/haven_synthetic_dataset/master/document-manifest.json).

### Summary of HVA-001 PDF Fixtures

| Document Fixture | Filename | Pages | File Size | Document Period / Date | D-11 Freshness | Result |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **PAYSLIP** | [`payslip.pdf`](file:///C:/Users/GouthamEppili/OneDrive%20-%20The%20Ksquare%20Group/Desktop/KSG-2/CapStone/synthetic-data/documents/HVA-001/payslip.pdf) | 1 | 4,563 B | October 2026 (31-Oct-2026) | 3 days ($\le 35$ days) | **PASS** |
| **BANK_STATEMENT** | [`bank-statement.pdf`](file:///C:/Users/GouthamEppili/OneDrive%20-%20The%20Ksquare%20Group/Desktop/KSG-2/CapStone/synthetic-data/documents/HVA-001/bank-statement.pdf) | 2 | 9,763 B | 01-Aug-2026 to 31-Oct-2026 | 3 days ($\le 35$ days) | **PASS** |
| **IDENTITY_PROOF** | [`identity-proof.pdf`](file:///C:/Users/GouthamEppili/OneDrive%20-%20The%20Ksquare%20Group/Desktop/KSG-2/CapStone/synthetic-data/documents/HVA-001/identity-proof.pdf) | 1 | 4,126 B | Issued: 10-Jan-2020 (Permanent) | Non-expiring KYC | **PASS** |
| **ADDRESS_PROOF** | [`address-proof.pdf`](file:///C:/Users/GouthamEppili/OneDrive%20-%20The%20Ksquare%20Group/Desktop/KSG-2/CapStone/synthetic-data/documents/HVA-001/address-proof.pdf) | 1 | 5,475 B | Bill Date: 05-Aug-2026 | Utility verification | **PASS** |
| **PURCHASE_AGREEMENT**| [`purchase-agreement.pdf`](file:///C:/Users/GouthamEppili/OneDrive%20-%20The%20Ksquare%20Group/Desktop/KSG-2/CapStone/synthetic-data/documents/HVA-001/purchase-agreement.pdf) | 3 | 10,257 B | Executed: 18-Aug-2026 | Property conveyance | **PASS** |

---

## 2. Bank Statement Reconciliation & Transaction Count Audit

### 2.1 Transaction Count Clarification
- **Opening Balance (`SYNTH-OB-002`):** Baseline account state on 01-Aug-2026; **not a transaction**.
- **Page 1 Carryover & Page 2 Brought-Forward (`SYNTH-BF-003`):** Reporting pagination subtotals; **not transactions**.
- **Actual Transactions:** **Exactly 26 transactions**:
  - **Debit Entries:** **22 debits** (7 in August, 8 in September, 7 in October).
  - **Credit Entries:** **4 credits** (3 salary credits of INR 78,220.00 each + 1 quarterly interest credit of INR 640.00).
  - Total: $22 \text{ debits} + 4 \text{ credits} = \mathbf{26 \text{ actual transactions}}$.

### 2.2 Complete 26-Transaction Ledger & Running Balance Proof

| Txn # | Date | Description | Reference No. | Debit (INR) | Credit (INR) | Running Balance (INR) | Arithmetic Verification |
| :-: | :--- | :--- | :--- | :---: | :---: | :---: | :---: |
| — | 01-Aug-2026 | OPENING BALANCE B/F | SYNTH-OB-002 | — | — | **95,000.00** | Initial Baseline |
| 1 | 03-Aug-2026 | UPI/RENT/SYNTH-LANDLORD/RESIDENCY | SYNTH-TXN-201 | 15,000.00 | — | 80,000.00 | $95,000.00 - 15,000.00 = 80,000.00$ |
| 2 | 07-Aug-2026 | POS/PURCHASE/SAMPLE SUPERMARKET HYD | SYNTH-TXN-202 | 3,420.00 | — | 76,580.00 | $80,000.00 - 3,420.00 = 76,580.00$ |
| 3 | 12-Aug-2026 | UPI/ELECTRICITY BILL/TSPDCL-TEST | SYNTH-TXN-203 | 1,850.00 | — | 74,730.00 | $76,580.00 - 1,850.00 = 74,730.00$ |
| 4 | 15-Aug-2026 | NEFT/BROADBAND INTERNET SERVICE | SYNTH-TXN-204 | 1,180.00 | — | 73,550.00 | $74,730.00 - 1,180.00 = 73,550.00$ |
| 5 | 18-Aug-2026 | ATM/CASH WDL/DECCAN BANK HYD MAIN | SYNTH-TXN-205 | 5,000.00 | — | 68,550.00 | $73,550.00 - 5,000.00 = 68,550.00$ |
| 6 | 22-Aug-2026 | UPI/DINING/RESTO SYNTHETIC CAFE | SYNTH-TXN-206 | 1,240.00 | — | 67,310.00 | $68,550.00 - 1,240.00 = 67,310.00$ |
| 7 | 25-Aug-2026 | ACH/MUTUAL FUND SIP DEBIT/FOLIO9981 | SYNTH-TXN-207 | 10,000.00 | — | 57,310.00 | $67,310.00 - 10,000.00 = 57,310.00$ |
| **8** | **31-Aug-2026** | **ACH CR/MERIDIAN/SALARY AUG 2026** | **SYNTH-SAL-202608** | — | **78,220.00** | **135,530.00** | $\mathbf{57,310.00 + 78,220.00 = 135,530.00}$ |
| 9 | 02-Sep-2026 | UPI/RENT/SYNTH-LANDLORD/RESIDENCY | SYNTH-TXN-208 | 15,000.00 | — | 120,530.00 | $135,530.00 - 15,000.00 = 120,530.00$ |
| 10 | 06-Sep-2026 | POS/PURCHASE/GROCERY MART HYD | SYNTH-TXN-209 | 4,150.00 | — | 116,380.00 | $120,530.00 - 4,150.00 = 116,380.00$ |
| 11 | 10-Sep-2026 | UPI/MOBILE RECHARGE & UTILITY | SYNTH-TXN-210 | 999.00 | — | 115,381.00 | $116,380.00 - 999.00 = 115,381.00$ |
| 12 | 14-Sep-2026 | POS/FUEL STATION PETROL HYD | SYNTH-TXN-211 | 2,500.00 | — | 112,881.00 | $115,381.00 - 2,500.00 = 112,881.00$ |
| 13 | 18-Sep-2026 | AUTOPAY/CREDIT CARD BILL PAYMENT | SYNTH-TXN-212 | 12,450.00 | — | 100,431.00 | $112,881.00 - 12,450.00 = 100,431.00$ |
| 14 | 22-Sep-2026 | UPI/MED PLUS PHARMACY HEALTHCARE | SYNTH-TXN-213 | 1,820.00 | — | 98,611.00 | $100,431.00 - 1,820.00 = 98,611.00$ |
| 15 | 25-Sep-2026 | ACH/MUTUAL FUND SIP DEBIT/FOLIO9981 | SYNTH-TXN-214 | 10,000.00 | — | 88,611.00 | $98,611.00 - 10,000.00 = 88,611.00$ |
| 16 | 27-Sep-2026 | POS/ELECTRONICS & CONSUMABLES | SYNTH-TXN-215 | 3,850.00 | — | 84,761.00 | $88,611.00 - 3,850.00 = 84,761.00$ |
| **17** | **28-Sep-2026** | **INT CR/SAVINGS INTEREST Q2 2026** | **SYNTH-INT-2026Q2** | — | **640.00** | **85,401.00** | $\mathbf{84,761.00 + 640.00 = 85,401.00}$ |
| **18** | **30-Sep-2026** | **ACH CR/MERIDIAN/SALARY SEP 2026** | **SYNTH-SAL-202609** | — | **78,220.00** | **163,621.00** | $\mathbf{85,401.00 + 78,220.00 = 163,621.00}$ |
| — | **30-Sep-2026** | **PAGE 1 CARRYOVER SUBTOTAL** | — | **88,459.00** | **1,57,080.00** | **163,621.00** | $\mathbf{95,000 + 1,57,080 - 88,459}$ |
| — | **01-Oct-2026** | **PAGE 2 BROUGHT FORWARD** | **SYNTH-BF-003** | — | — | **163,621.00** | Exact Match to Page 1 |
| 19 | 03-Oct-2026 | UPI/RENT/SYNTH-LANDLORD/RESIDENCY | SYNTH-TXN-216 | 15,000.00 | — | 148,621.00 | $163,621.00 - 15,000.00 = 148,621.00$ |
| 20 | 08-Oct-2026 | POS/PURCHASE/ORGANIC RETAIL HYD | SYNTH-TXN-217 | 3,890.00 | — | 144,731.00 | $148,621.00 - 3,890.00 = 144,731.00$ |
| 21 | 12-Oct-2026 | UPI/ELECTRICITY BILL/TSPDCL-TEST | SYNTH-TXN-218 | 1,820.00 | — | 142,911.00 | $144,731.00 - 1,820.00 = 142,911.00$ |
| 22 | 16-Oct-2026 | UPI/DINING/WEEKEND RESTAURANT | SYNTH-TXN-219 | 2,120.00 | — | 140,791.00 | $142,911.00 - 2,120.00 = 140,791.00$ |
| 23 | 20-Oct-2026 | POS/FUEL & VEHICLE MAINTENANCE | SYNTH-TXN-220 | 2,400.00 | — | 138,391.00 | $140,791.00 - 2,400.00 = 138,391.00$ |
| 24 | 25-Oct-2026 | ACH/MUTUAL FUND SIP DEBIT/FOLIO9981 | SYNTH-TXN-221 | 10,000.00 | — | 128,391.00 | $138,391.00 - 10,000.00 = 128,391.00$ |
| 25 | 28-Oct-2026 | ATM/CASH WDL/DECCAN BANK HYD MAIN | SYNTH-TXN-222 | 4,000.00 | — | 124,391.00 | $128,391.00 - 4,000.00 = 124,391.00$ |
| **26** | **31-Oct-2026** | **ACH CR/MERIDIAN/SALARY OCT 2026** | **SYNTH-SAL-202610** | — | **78,220.00** | **202,611.00** | $\mathbf{124,391.00 + 78,220.00 = 202,611.00}$ |
| — | **31-Oct-2026** | **STATEMENT CLOSING TOTALS** | — | **1,27,689.00** | **2,35,300.00** | **202,611.00** | $\mathbf{95,000 + 2,35,300 - 127,689}$ |

### 2.3 Statement Arithmetic Proof
$$\begin{aligned}
\text{Opening Balance (01-Aug-2026)} &= \text{INR } 95,000.00 \\
\text{(+) Total Credits (4 credit entries)} &= \text{INR } 2,35,300.00 \quad (3 \times \text{INR } 78,220.00 \text{ salary} + \text{INR } 640.00 \text{ Q2 interest}) \\
\text{(−) Total Debits (22 debit entries)} &= \text{INR } 1,27,689.00 \\
\text{(=) Closing Balance (31-Oct-2026)} &= \mathbf{\text{INR } 202,611.00} \quad \text{[Exact to the paisa]}
\end{aligned}$$

---

## 3. Direct Content Verification Against Canonical JSON

Every field was extracted directly from the generated PDF files using `pypdf` and compared against the authoritative canonical records in `master/applicants.json` (APP-001) and `master/document-manifest.json`:

| Fixture / Category | Canonical JSON Key | Canonical Value | Actual Extracted PDF Value | Audit Result |
| :--- | :--- | :--- | :--- | :---: |
| **`payslip.pdf`** | `full_legal_name` | `"Arjun Mehta"` | `"Arjun Mehta"` | **PASS** |
| (PAYSLIP) | `employment.employer_name` | `"Meridian Technologies Pvt. Ltd."` | `"Meridian Technologies Pvt. Ltd."` | **PASS** |
| | `employment.designation` | `"Software Engineer"` | `"Software Engineer"` | **PASS** |
| | `employment.employment_start_date`| `"2022-06-13"` | `"2022-06-13"` | **PASS** |
| | Salary Month (Freshness) | D-11 Rule ($\le 35$ days) | `"October 2026"` (Disbursed: `31-Oct-2026`) | **PASS** |
| | `monthly_salary.basic_pay` | `34000` | `INR 34,000.00` | **PASS** |
| | `monthly_salary.hra` | `17000` | `INR 17,000.00` | **PASS** |
| | `monthly_salary.special_allowance` | `34000` | `INR 34,000.00` | **PASS** |
| | `monthly_salary.gross_earnings` | `85000` | `INR 85,000.00` | **PASS** |
| | `monthly_salary.employee_pf` | `4080` | `INR 4,080.00` | **PASS** |
| | `monthly_salary.professional_tax` | `200` | `INR 200.00` | **PASS** |
| | `monthly_salary.tds` | `2500` | `INR 2,500.00` | **PASS** |
| | `monthly_salary.total_deductions` | `6780` | `INR 6,780.00` | **PASS** |
| | `monthly_salary.net_salary` | `78220` | `INR 78,220.00` | **PASS** |
| | `bank_account.bank_name` | `"Deccan Cooperative Test Bank"` | `"Deccan Cooperative Test Bank"` | **PASS** |
| | `bank_account.account_reference` | `"SYNTH-ACCT-APP-001"` | `"SYNTH-ACCT-APP-001"` | **PASS** |
| **`bank-statement.pdf`** | `bank_account.account_holder_name`| `"Arjun Mehta"` | `"Arjun Mehta"` | **PASS** |
| (BANK_STATEMENT) | `bank_account.bank_name` | `"Deccan Cooperative Test Bank"` | `"Deccan Cooperative Test Bank"` | **PASS** |
| | `bank_account.account_reference` | `"SYNTH-ACCT-APP-001"` | `"SYNTH-ACCT-APP-001"` | **PASS** |
| | `bank_account.ifsc_placeholder` | `"SYNTH-IFSC-0001"` | `"SYNTH-IFSC-0001"` | **PASS** |
| | Statement Period (Freshness) | Ending 31-Oct-2026 ($\le 35$ days)| `01-Aug-2026 to 31-Oct-2026` | **PASS** |
| | August Salary Credit | `78220` | `31-Aug-2026: INR 78,220.00` | **PASS** |
| | September Salary Credit | `78220` | `30-Sep-2026: INR 78,220.00` | **PASS** |
| | October Salary Credit | `78220` | `31-Oct-2026: INR 78,220.00` | **PASS** |
| | Q2 Interest Credit | Reconciled ledger | `28-Sep-2026: INR 640.00` | **PASS** |
| | Transactions Count | 22 debits + 4 credits | `26 actual transactions` | **PASS** |
| **`identity-proof.pdf`** | `full_legal_name` | `"Arjun Mehta"` | `"Arjun Mehta"` | **PASS** |
| (IDENTITY_PROOF) | `date_of_birth` | `"1998-02-14"` | `"1998-02-14"` | **PASS** |
| | Mandatory Alert Banner | Specific requirement | `"SYNTHETIC ID — NOT A VALID AADHAAR/PAN DOCUMENT"` | **PASS** |
| | Synthetic Identifier Form | Synthetic identifier | `"SYNTH-ID-19980214-APP001"` | **PASS** |
| | No Real Aadhaar / PAN | No real PII format | Zero 12-digit UIDAI / 10-char PAN | **PASS** |
| **`address-proof.pdf`** | `residential_address.line1` | `"Flat SYN-001, Sample Residency, Fictional Road"` | `"Flat SYN-001, Sample Residency, Fictional Road"` | **PASS** |
| (ADDRESS_PROOF) | `residential_address.city` | `"Hyderabad"` | `"Hyderabad"` | **PASS** |
| | `residential_address.state` | `"Telangana"` | `"Telangana"` | **PASS** |
| | `residential_address.postal_code` | `"000000"` | `"000000"` | **PASS** |
| | Fictional Issuer | Fictional public utility | `"Telangana Synthetic Power Distribution Corporation Ltd."` | **PASS** |
| | Synthetic Reference | Fictional utility number | `"SYNTH-ELEC-UTIL-001"` | **PASS** |
| | Cross-Document Utility Payment | Date & Amount in Ledger | `Paid INR 1,850 on 12-Aug-2026 (Txn #3)` | **PASS** |
| **`purchase-agreement.pdf`**| Buyer Legal Name | `"Arjun Mehta"` | `"Arjun Mehta"` | **PASS** |
| (PURCHASE_AGREEMENT)| `property.address.line1` | `"Unit SYN-001, Sample Property Enclave, Fictional Street"`| `"Unit SYN-001, Sample Property Enclave, Fictional Street"` | **PASS** |
| | `property.address.city` | `"Hyderabad"` | `"Hyderabad"` | **PASS** |
| | `property.purchase_value_inr` | `5000000` | `INR 50,00,000.00 (Fifty Lakhs)` | **PASS** |
| | `requested_mortgage_amount_inr` | `3800000` | `INR 38,00,000.00 under HVA-001` | **PASS** |
| | Down Payment / Advance | Reconciles to 50L | `INR 12,00,000.00 (12L + 38L = 50L)` | **PASS** |
| | Fictional Seller & Witnesses | Fictional parties | `"Rajeshwar Rao Sharma", "Venkatesh Rao", "K. Suresh"` | **PASS** |

---

## 4. PDF Quality, Text Selectability & Watermark Verification

Every single page across all five PDF fixtures opens cleanly and contains native vector text and watermarks:

| Fixture File | Pages | Chars Extracted | Opens Successfully | Native Vector Text | Watermark on All Pages |
| :--- | :---: | :---: | :---: | :---: | :---: |
| [`payslip.pdf`](file:///C:/Users/GouthamEppili/OneDrive%20-%20The%20Ksquare%20Group/Desktop/KSG-2/CapStone/synthetic-data/documents/HVA-001/payslip.pdf) | 1 of 1 | 1,845 | **YES** | **YES** | **YES (Page 1)** |
| [`bank-statement.pdf`](file:///C:/Users/GouthamEppili/OneDrive%20-%20The%20Ksquare%20Group/Desktop/KSG-2/CapStone/synthetic-data/documents/HVA-001/bank-statement.pdf) | 2 of 2 | 5,319 | **YES** | **YES** | **YES (Pages 1 & 2)** |
| [`identity-proof.pdf`](file:///C:/Users/GouthamEppili/OneDrive%20-%20The%20Ksquare%20Group/Desktop/KSG-2/CapStone/synthetic-data/documents/HVA-001/identity-proof.pdf) | 1 of 1 | 1,697 | **YES** | **YES** | **YES (Page 1)** |
| [`address-proof.pdf`](file:///C:/Users/GouthamEppili/OneDrive%20-%20The%20Ksquare%20Group/Desktop/KSG-2/CapStone/synthetic-data/documents/HVA-001/address-proof.pdf) | 1 of 1 | 2,594 | **YES** | **YES** | **YES (Page 1)** |
| [`purchase-agreement.pdf`](file:///C:/Users/GouthamEppili/OneDrive%20-%20The%20Ksquare%20Group/Desktop/KSG-2/CapStone/synthetic-data/documents/HVA-001/purchase-agreement.pdf) | 3 of 3 | 7,846 | **YES** | **YES** | **YES (Pages 1, 2, 3)** |
| **TOTALS** | **8 Pages** | **19,301 Chars** | **ALL 5 OPEN** | **100% SELECTABLE** | **100% WATERMARKED (8 of 8)** |

---

## 5. Confirmation of Fixture Requirements Satisfaction

1. **Payslip:** October 2026 payslip matches canonical salary, deductions, net salary, employer, and employee identity, satisfies the D-11 freshness rule ($\le 35$ days), and reconciles arithmetic completely.
2. **Bank Statement:** August–October 2026 statement matches fictional bank and account reference, includes 3 canonical net salary credits (₹78,220 each), reconciles all 26 actual transactions, satisfies the D-11 freshness rule, and matches opening/closing balances to the paisa.
3. **Identity Proof:** Identifies Arjun Mehta with DOB 1998-02-14, displays mandatory alert banner, uses synthetic identifier, and contains no real PII.
4. **Address Proof:** Matches canonical residential address exactly, uses fictional utility issuer and synthetic consumer reference, and cross-reconciles payment with bank statement transaction #3.
5. **Purchase Agreement:** Matches canonical buyer name, property address, and purchase value (₹50,00,000), incorporates requested loan amount (₹38,00,000) and down payment (₹12,00,000), and reconciles consideration arithmetic exactly.

**Final Verdict:** Pilot HVA-001 is complete, verified, and ready for pilot sign-off.
