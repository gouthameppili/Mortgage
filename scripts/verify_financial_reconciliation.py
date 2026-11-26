import os
import sys
import json
from decimal import Decimal

sys.stdout.reconfigure(encoding='utf-8')

ROOT_DIR = r"C:\Users\GouthamEppili\OneDrive - The Ksquare Group\Desktop\KSG-2\CapStone"
MASTER_DIR = os.path.join(ROOT_DIR, "haven-mortgage-capstone", "haven_synthetic_dataset", "master")

with open(os.path.join(MASTER_DIR, "applicants.json"), "r", encoding="utf-8") as f:
    applicants = json.load(f)

print("="*80)
print("FINANCIAL & ARITHMETIC RECONCILIATION FOR ALL 6 APPLICANTS")
print("="*80)

for applicant in applicants:
    app_id = applicant["application_id"]
    name = applicant["full_legal_name"]
    print(f"\n--- Checking {app_id} ({name}) ---")
    
    # Payslip reconciliation
    sal = applicant["monthly_salary"]
    basic = Decimal(str(sal["basic_pay"]))
    hra = Decimal(str(sal["hra"]))
    special = Decimal(str(sal["special_allowance"]))
    gross = Decimal(str(sal["gross_earnings"]))
    
    calc_gross = basic + hra + special
    assert calc_gross == gross, f"Gross mismatch: {calc_gross} vs {gross}"
    
    pf = Decimal(str(sal["employee_pf"]))
    pt = Decimal(str(sal["professional_tax"]))
    tds = Decimal(str(sal["tds"]))
    deductions = Decimal(str(sal["total_deductions"]))
    
    calc_deductions = pf + pt + tds
    assert calc_deductions == deductions, f"Deduction mismatch: {calc_deductions} vs {deductions}"
    
    net = Decimal(str(sal["net_salary"]))
    calc_net = gross - deductions
    assert calc_net == net, f"Net mismatch: {calc_net} vs {net}"
    print(f"  [OK] Payslip arithmetic: Gross={gross}, Deductions={deductions}, Net={net}")
    
    # Property / Purchase Agreement
    prop_val = Decimal(str(applicant["property"]["purchase_value_inr"]))
    loan_amt = Decimal(str(applicant["requested_mortgage_amount_inr"]))
    ltv = (loan_amt / prop_val) * 100
    print(f"  [OK] Property: Value={prop_val}, Requested Loan={loan_amt} (LTV: {ltv:.2f}%)")
    
print("\n" + "="*80)
print("[ALL 6 APPLICANTS ARITHMETICALLY RECONCILED SUCCESSFULLY]")
print("="*80)
