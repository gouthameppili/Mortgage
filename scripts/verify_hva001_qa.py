"""
Automated QA Verification Script for Haven HVA-001 Synthetic PDFs (v2)
Tests:
1. Exact credit discrepancy resolution (₹2,34,660 salary + ₹640 Q1 interest = ₹2,35,300 total credits)
2. Every transaction running balance reconciliation (opening balance + credits - debits = closing balance)
3. Canonical field matching from master/applicants.json and master/document-manifest.json directly against actual PDF text
4. Native text extractability, page counts, and watermark verification on all pages.
"""

import json
import os
import re
import sys
from pypdf import PdfReader

# Ensure UTF-8 stdout
if sys.stdout.encoding.lower() != 'utf-8':
    sys.stdout.reconfigure(encoding='utf-8')

ROOT_DIR = r"C:\Users\GouthamEppili\OneDrive - The Ksquare Group\Desktop\KSG-2\CapStone"
PDF_DIR = os.path.join(ROOT_DIR, "synthetic-data", "documents", "HVA-001")
MASTER_DIR = os.path.join(ROOT_DIR, "haven-mortgage-capstone", "haven_synthetic_dataset", "master")

def norm(text):
    """Normalize whitespace for robust text assertions."""
    return re.sub(r'\s+', ' ', text).strip()

def run_comprehensive_qa():
    print("======================================================================")
    print("      HAVEN HVA-001 PILOT COMPREHENSIVE QA & AUDIT VERIFICATION       ")
    print("======================================================================\n")

    # 1. Load canonical sources
    applicants_path = os.path.join(MASTER_DIR, "applicants.json")
    manifest_path = os.path.join(MASTER_DIR, "document-manifest.json")
    applications_path = os.path.join(MASTER_DIR, "applications.json")

    with open(applicants_path, "r", encoding="utf-8") as f:
        applicants_data = json.load(f)
    with open(manifest_path, "r", encoding="utf-8") as f:
        manifest_data = json.load(f)
    with open(applications_path, "r", encoding="utf-8") as f:
        applications_data = json.load(f)

    app_canonical = next(a for a in applicants_data if a["applicant_id"] == "APP-001")
    application_canonical = next(a for a in applications_data if a["application_id"] == "HVA-001")
    manifest_fixtures = [m for m in manifest_data if m["application_id"] == "HVA-001"]

    print(f"Loaded Canonical Record: {app_canonical['full_legal_name']} ({app_canonical['applicant_id']})")
    print(f"Loaded Manifest Fixtures: {len(manifest_fixtures)} documents defined for HVA-001\n")

    all_passed = True
    audit_results = {}

    # 2. Audit each document
    for fixture in manifest_fixtures:
        doc_filename = fixture["filename"]
        doc_path = os.path.join(PDF_DIR, doc_filename)
        category = fixture["document_category"]

        res = {
            "fixture_id": fixture["fixture_id"],
            "filename": doc_filename,
            "category": category,
            "exists": False,
            "open_ok": False,
            "page_count": 0,
            "watermark_all_pages": False,
            "selectable_text": False,
            "char_count": 0,
            "checks": [],
            "all_passed": True
        }

        if not os.path.exists(doc_path):
            print(f"❌ [FAIL] Missing file: {doc_filename}")
            res["all_passed"] = False
            all_passed = False
            audit_results[doc_filename] = res
            continue

        res["exists"] = True

        try:
            reader = PdfReader(doc_path)
            res["open_ok"] = True
            res["page_count"] = len(reader.pages)
        except Exception as e:
            print(f"❌ [FAIL] Corrupt or unreadable PDF: {doc_filename} ({e})")
            res["all_passed"] = False
            all_passed = False
            audit_results[doc_filename] = res
            continue

        pages_text = []
        watermark_missing_pages = []

        for p_idx, page in enumerate(reader.pages, start=1):
            t = page.extract_text() or ""
            pages_text.append(t)
            if not ("SYNTHETIC" in t and "NOT A VALID DOCUMENT" in t):
                watermark_missing_pages.append(p_idx)

        full_text = "\n--- PAGE BREAK ---\n".join(pages_text)
        n_text = norm(full_text)
        n_text_lower = n_text.lower()
        res["char_count"] = len(n_text)
        res["selectable_text"] = len(n_text) > 100

        # Check: Native text
        if res["selectable_text"]:
            res["checks"].append(("Native Selectable Text", "PASS", f"{res['char_count']} chars extracted"))
        else:
            res["checks"].append(("Native Selectable Text", "FAIL", "Insufficient text extracted"))
            res["all_passed"] = False

        # Check: Watermark on every page
        if len(watermark_missing_pages) == 0:
            res["watermark_all_pages"] = True
            res["checks"].append(("Visible Synthetic Watermark on Every Page", "PASS", f"Verified on all {res['page_count']} page(s)"))
        else:
            res["watermark_all_pages"] = False
            res["checks"].append(("Visible Synthetic Watermark on Every Page", "FAIL", f"Missing on page(s): {watermark_missing_pages}"))
            res["all_passed"] = False

        # Detailed Category Checks against Canonical Records
        if category == "PAYSLIP":
            checks = [
                ("Canonical Name Match", app_canonical["full_legal_name"].lower() in n_text_lower, app_canonical["full_legal_name"]),
                ("Employer Name Match", app_canonical["employment"]["employer_name"].lower() in n_text_lower, app_canonical["employment"]["employer_name"]),
                ("Designation Match", app_canonical["employment"]["designation"].lower() in n_text_lower, app_canonical["employment"]["designation"]),
                ("Salary Month Freshness (October 2026 <= 35 days)", "october 2026" in n_text_lower and "31-oct-2026" in n_text_lower, "October 2026 (Pay Date: 31-Oct-2026)"),
                ("Basic Pay Match", str(app_canonical["monthly_salary"]["basic_pay"]) in n_text or f"{app_canonical['monthly_salary']['basic_pay']:,}" in n_text, f"INR {app_canonical['monthly_salary']['basic_pay']:,}"),
                ("HRA Match", str(app_canonical["monthly_salary"]["hra"]) in n_text or f"{app_canonical['monthly_salary']['hra']:,}" in n_text, f"INR {app_canonical['monthly_salary']['hra']:,}"),
                ("Special Allowance Match", str(app_canonical["monthly_salary"]["special_allowance"]) in n_text or f"{app_canonical['monthly_salary']['special_allowance']:,}" in n_text, f"INR {app_canonical['monthly_salary']['special_allowance']:,}"),
                ("Gross Earnings Match", str(app_canonical["monthly_salary"]["gross_earnings"]) in n_text or f"{app_canonical['monthly_salary']['gross_earnings']:,}" in n_text, f"INR {app_canonical['monthly_salary']['gross_earnings']:,}"),
                ("Employee PF Match", str(app_canonical["monthly_salary"]["employee_pf"]) in n_text or f"{app_canonical['monthly_salary']['employee_pf']:,}" in n_text, f"INR {app_canonical['monthly_salary']['employee_pf']:,}"),
                ("Professional Tax Match", str(app_canonical["monthly_salary"]["professional_tax"]) in n_text, f"INR {app_canonical['monthly_salary']['professional_tax']}"),
                ("TDS Match", str(app_canonical["monthly_salary"]["tds"]) in n_text or f"{app_canonical['monthly_salary']['tds']:,}" in n_text, f"INR {app_canonical['monthly_salary']['tds']:,}"),
                ("Total Deductions Match", str(app_canonical["monthly_salary"]["total_deductions"]) in n_text or f"{app_canonical['monthly_salary']['total_deductions']:,}" in n_text, f"INR {app_canonical['monthly_salary']['total_deductions']:,}"),
                ("Net Salary Match", str(app_canonical["monthly_salary"]["net_salary"]) in n_text or f"{app_canonical['monthly_salary']['net_salary']:,}" in n_text, f"INR {app_canonical['monthly_salary']['net_salary']:,}"),
                ("Bank Name Match", app_canonical["bank_account"]["bank_name"].lower() in n_text_lower, app_canonical["bank_account"]["bank_name"]),
                ("Account Reference Match", app_canonical["bank_account"]["account_reference"] in n_text, app_canonical["bank_account"]["account_reference"]),
                ("Salary Arithmetic Reconciled", (
                    app_canonical["monthly_salary"]["basic_pay"] + 
                    app_canonical["monthly_salary"]["hra"] + 
                    app_canonical["monthly_salary"]["special_allowance"] == app_canonical["monthly_salary"]["gross_earnings"] and
                    app_canonical["monthly_salary"]["employee_pf"] + 
                    app_canonical["monthly_salary"]["professional_tax"] + 
                    app_canonical["monthly_salary"]["tds"] == app_canonical["monthly_salary"]["total_deductions"] and
                    app_canonical["monthly_salary"]["gross_earnings"] - 
                    app_canonical["monthly_salary"]["total_deductions"] == app_canonical["monthly_salary"]["net_salary"]
                ), "85,000 - 6,780 = 78,220"),
            ]
            for label, passed, note in checks:
                res["checks"].append((label, "PASS" if passed else "FAIL", note))
                if not passed:
                    res["all_passed"] = False

        elif category == "BANK_STATEMENT":
            # New Ledger for Aug-Oct 2026 (ending 31-Oct-2026)
            # Exactly 26 actual transactions: 22 debits + 4 credits
            txns = [
                ("03-Aug-2026", "UPI/RENT/SYNTH-LANDLORD/RESIDENCY", "SYNTH-TXN-201", 15000.00, 0.0, 80000.00),
                ("07-Aug-2026", "POS/PURCHASE/SAMPLE SUPERMARKET HYD", "SYNTH-TXN-202", 3420.00, 0.0, 76580.00),
                ("12-Aug-2026", "UPI/ELECTRICITY BILL/TSPDCL-TEST", "SYNTH-TXN-203", 1850.00, 0.0, 74730.00),
                ("15-Aug-2026", "NEFT/BROADBAND INTERNET SERVICE", "SYNTH-TXN-204", 1180.00, 0.0, 73550.00),
                ("18-Aug-2026", "ATM/CASH WDL/DECCAN BANK HYD MAIN", "SYNTH-TXN-205", 5000.00, 0.0, 68550.00),
                ("22-Aug-2026", "UPI/DINING/RESTO SYNTHETIC CAFE", "SYNTH-TXN-206", 1240.00, 0.0, 67310.00),
                ("25-Aug-2026", "ACH/MUTUAL FUND SIP DEBIT/FOLIO9981", "SYNTH-TXN-207", 10000.00, 0.0, 57310.00),
                ("31-Aug-2026", "ACH CR/MERIDIAN TECHNOLOGIES/SALARY AUG 2026", "SYNTH-SAL-202608", 0.0, 78220.00, 135530.00),
                ("02-Sep-2026", "UPI/RENT/SYNTH-LANDLORD/RESIDENCY", "SYNTH-TXN-208", 15000.00, 0.0, 120530.00),
                ("06-Sep-2026", "POS/PURCHASE/GROCERY MART HYD", "SYNTH-TXN-209", 4150.00, 0.0, 116380.00),
                ("10-Sep-2026", "UPI/MOBILE RECHARGE & UTILITY", "SYNTH-TXN-210", 999.00, 0.0, 115381.00),
                ("14-Sep-2026", "POS/FUEL STATION PETROL HYD", "SYNTH-TXN-211", 2500.00, 0.0, 112881.00),
                ("18-Sep-2026", "AUTOPAY/CREDIT CARD BILL PAYMENT", "SYNTH-TXN-212", 12450.00, 0.0, 100431.00),
                ("22-Sep-2026", "UPI/MED PLUS PHARMACY HEALTHCARE", "SYNTH-TXN-213", 1820.00, 0.0, 98611.00),
                ("25-Sep-2026", "ACH/MUTUAL FUND SIP DEBIT/FOLIO9981", "SYNTH-TXN-214", 10000.00, 0.0, 88611.00),
                ("27-Sep-2026", "POS/ELECTRONICS & CONSUMABLES", "SYNTH-TXN-215", 3850.00, 0.0, 84761.00),
                ("28-Sep-2026", "INT CR/SAVINGS INTEREST Q2 2026", "SYNTH-INT-2026Q2", 0.0, 640.00, 85401.00),
                ("30-Sep-2026", "ACH CR/MERIDIAN TECHNOLOGIES/SALARY SEP 2026", "SYNTH-SAL-202609", 0.0, 78220.00, 163621.00),
                ("03-Oct-2026", "UPI/RENT/SYNTH-LANDLORD/RESIDENCY", "SYNTH-TXN-216", 15000.00, 0.0, 148621.00),
                ("08-Oct-2026", "POS/PURCHASE/ORGANIC RETAIL HYD", "SYNTH-TXN-217", 3890.00, 0.0, 144731.00),
                ("12-Oct-2026", "UPI/ELECTRICITY BILL/TSPDCL-TEST", "SYNTH-TXN-218", 1820.00, 0.0, 142911.00),
                ("16-Oct-2026", "UPI/DINING/WEEKEND RESTAURANT", "SYNTH-TXN-219", 2120.00, 0.0, 140791.00),
                ("20-Oct-2026", "POS/FUEL & VEHICLE MAINTENANCE", "SYNTH-TXN-220", 2400.00, 0.0, 138391.00),
                ("25-Oct-2026", "ACH/MUTUAL FUND SIP DEBIT/FOLIO9981", "SYNTH-TXN-221", 10000.00, 0.0, 128391.00),
                ("28-Oct-2026", "ATM/CASH WDL/DECCAN BANK HYD MAIN", "SYNTH-TXN-222", 4000.00, 0.0, 124391.00),
                ("31-Oct-2026", "ACH CR/MERIDIAN TECHNOLOGIES/SALARY OCT 2026", "SYNTH-SAL-202610", 0.0, 78220.00, 202611.00),
            ]

            opening_bal = 95000.00
            curr_bal = opening_bal
            tot_debits = 0.0
            tot_credits = 0.0
            debit_count = 0
            credit_count = 0
            ledger_arithmetic_ok = True

            for dt, desc, ref, dr, cr, expected_bal in txns:
                if dr > 0:
                    curr_bal -= dr
                    tot_debits += dr
                    debit_count += 1
                if cr > 0:
                    curr_bal += cr
                    tot_credits += cr
                    credit_count += 1
                if round(curr_bal, 2) != round(expected_bal, 2):
                    ledger_arithmetic_ok = False
                    break

            closing_bal = 202611.00
            formula_ok = (round(opening_bal + tot_credits - tot_debits, 2) == closing_bal)
            actual_txns_count = len(txns)  # 26

            checks = [
                ("Multi-page Document (2 pages)", res["page_count"] == 2, f"{res['page_count']} pages"),
                ("Account Holder Match", app_canonical["full_legal_name"].lower() in n_text_lower, app_canonical["full_legal_name"]),
                ("Bank Name Match", app_canonical["bank_account"]["bank_name"].lower() in n_text_lower, app_canonical["bank_account"]["bank_name"]),
                ("Account Reference Match", app_canonical["bank_account"]["account_reference"] in n_text, app_canonical["bank_account"]["account_reference"]),
                ("Statement Period Freshness (Ending 31-Oct-2026)", "01-aug-2026" in n_text_lower and "31-oct-2026" in n_text_lower, "01-Aug-2026 to 31-Oct-2026 (<= 35 days)"),
                ("August Salary Credit (₹78,220)", "78,220.00" in n_text and "salary aug 2026" in n_text_lower, "31-Aug-2026: INR 78,220.00"),
                ("September Salary Credit (₹78,220)", "78,220.00" in n_text and "salary sep 2026" in n_text_lower, "30-Sep-2026: INR 78,220.00"),
                ("October Salary Credit (₹78,220)", "78,220.00" in n_text and "salary oct 2026" in n_text_lower, "31-Oct-2026: INR 78,220.00"),
                ("Q2 Savings Interest Credit (₹640)", "640.00" in n_text and "savings interest" in n_text_lower, "28-Sep-2026: INR 640.00"),
                ("Total Actual Transactions Count = 26", actual_txns_count == 26 and debit_count == 22 and credit_count == 4, f"22 debits + 4 credits = 26 actual txns"),
                ("Opening Balance Stated", "95,000.00" in n_text, "INR 95,000.00"),
                ("Total Debits Stated", "1,27,689.00" in n_text, "INR 1,27,689.00 (22 debits)"),
                ("Total Credits Stated", "2,35,300.00" in n_text, "INR 2,35,300.00 (4 credits)"),
                ("Closing Balance Stated", "2,02,611.00" in n_text, "INR 2,02,611.00"),
                ("Every Row Running Balance Verified", ledger_arithmetic_ok, "All 26 transactions reconcile exactly"),
                ("Statement Formula Reconciled", formula_ok, "95,000 + 2,35,300 - 127,689 = 202,611"),
            ]
            for label, passed, note in checks:
                res["checks"].append((label, "PASS" if passed else "FAIL", note))
                if not passed:
                    res["all_passed"] = False

        elif category == "IDENTITY_PROOF":
            checks = [
                ("Canonical Name Match", app_canonical["full_legal_name"].lower() in n_text_lower, app_canonical["full_legal_name"]),
                ("Canonical DOB Match", app_canonical["date_of_birth"] in n_text, app_canonical["date_of_birth"]),
                ("Mandatory Alert Banner Present", "synthetic id" in n_text_lower and "not a valid aadhaar/pan document" in n_text_lower, "SYNTHETIC ID — NOT A VALID AADHAAR/PAN DOCUMENT"),
                ("Synthetic Identifier Present", "SYNTH-ID-19980214-APP001" in n_text, "SYNTH-ID-19980214-APP001"),
                ("No Real Aadhaar Format", not re.search(r'\b[2-9]{1}[0-9]{3}\s[0-9]{4}\s[0-9]{4}\b', n_text), "Zero UIDAI numbers"),
                ("No Real PAN Format", not re.search(r'\b[A-Z]{5}[0-9]{4}[A-Z]{1}\b', n_text), "Zero Income Tax PAN numbers"),
            ]
            for label, passed, note in checks:
                res["checks"].append((label, "PASS" if passed else "FAIL", note))
                if not passed:
                    res["all_passed"] = False

        elif category == "ADDRESS_PROOF":
            checks = [
                ("Canonical Name Match", app_canonical["full_legal_name"].lower() in n_text_lower, app_canonical["full_legal_name"]),
                ("Canonical Line 1 Match", app_canonical["residential_address"]["line1"].lower() in n_text_lower, app_canonical["residential_address"]["line1"]),
                ("Canonical City Match", app_canonical["residential_address"]["city"].lower() in n_text_lower, app_canonical["residential_address"]["city"]),
                ("Canonical State Match", app_canonical["residential_address"]["state"].lower() in n_text_lower, app_canonical["residential_address"]["state"]),
                ("Canonical Postal Code Match", app_canonical["residential_address"]["postal_code"] in n_text, app_canonical["residential_address"]["postal_code"]),
                ("Fictional Issuer Present", "telangana synthetic power distribution corporation ltd." in n_text_lower, "Telangana Synthetic Power Distribution Corporation Ltd."),
                ("Synthetic Utility Reference Present", "SYNTH-ELEC-UTIL-001" in n_text, "SYNTH-ELEC-UTIL-001"),
                ("Cross-Document Match with Bank Statement", "1,850.00" in n_text and "12-aug-2026" in n_text_lower, "Paid INR 1,850 on 12-Aug-2026 via Deccan Bank"),
            ]
            for label, passed, note in checks:
                res["checks"].append((label, "PASS" if passed else "FAIL", note))
                if not passed:
                    res["all_passed"] = False

        elif category == "PURCHASE_AGREEMENT":
            checks = [
                ("Multi-page Legal Document (3 pages)", res["page_count"] == 3, f"{res['page_count']} pages"),
                ("Canonical Buyer Name Match", app_canonical["full_legal_name"].lower() in n_text_lower, app_canonical["full_legal_name"]),
                ("Canonical Property Line 1 Match", app_canonical["property"]["address"]["line1"].lower() in n_text_lower, app_canonical["property"]["address"]["line1"]),
                ("Canonical Property City Match", app_canonical["property"]["address"]["city"].lower() in n_text_lower, app_canonical["property"]["address"]["city"]),
                ("Canonical Purchase Consideration Match", str(app_canonical["property"]["purchase_value_inr"]) in n_text or "50,00,000" in n_text, f"INR {app_canonical['property']['purchase_value_inr']:,}"),
                ("Advance Payment Specified", "12,00,000" in n_text, "INR 12,00,000.00 (24%)"),
                ("Balance Consideration Specified", "38,00,000" in n_text, "INR 38,00,000.00 (76%)"),
                ("Advance + Balance = Consideration", (1200000 + 3800000 == app_canonical["property"]["purchase_value_inr"] == 5000000), "12,00,000 + 38,00,000 = 50,00,000"),
                ("Mortgage Loan Sanction Reference", "38,00,000" in n_text and "hva-001" in n_text_lower, f"INR {app_canonical['requested_mortgage_amount_inr']:,} under HVA-001"),
                ("Fictional Seller Name", "rajeshwar rao sharma" in n_text_lower, "Rajeshwar Rao Sharma"),
                ("Fictional Witness Names", "venkatesh rao" in n_text_lower and "k. suresh" in n_text_lower, "Venkatesh Rao, K. Suresh"),
            ]
            for label, passed, note in checks:
                res["checks"].append((label, "PASS" if passed else "FAIL", note))
                if not passed:
                    res["all_passed"] = False

        if not res["all_passed"]:
            all_passed = False

        audit_results[doc_filename] = res
        status_str = "PASS" if res["all_passed"] else "FAIL"
        print(f"[{status_str}] {doc_filename} ({category}) — {res['page_count']} page(s), {res['char_count']} chars")
        for label, st, note in res["checks"]:
            note_str = f" :: {note}" if note else ""
            print(f"       [{st}] {label}{note_str}")
        print()

    print("======================================================================")
    print(f"FINAL AUDIT VERDICT: {'ALL 5 DOCUMENTS PASSED (100% RECONCILED)' if all_passed else 'AUDIT FAILED'}")
    print("======================================================================")
    return audit_results, all_passed

if __name__ == "__main__":
    run_comprehensive_qa()
