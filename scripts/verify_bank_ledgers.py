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
print("BANK STATEMENT LEDGER ARITHMETIC VERIFICATION")
print("="*80)

# Import the transaction builder from generate_all_synthetic_dataset
sys.path.append(os.path.join(ROOT_DIR, "haven-mortgage-capstone", "scripts"))
from generate_all_synthetic_dataset import build_applicant_transactions

for applicant in applicants[1:]: # HVA-002 to HVA-006
    app_id = applicant["application_id"]
    name = applicant["full_legal_name"]
    net_sal = Decimal(str(applicant["monthly_salary"]["net_salary"]))
    
    txs, opening, closing, total_debits, total_credits = build_applicant_transactions(applicant)
    
    print(f"\n--- Checking {app_id} ({name}) ---")
    print(f"  Transactions count: {len(txs)}")
    print(f"  Opening Balance: {opening}")
    print(f"  Total Credits: {total_credits}")
    print(f"  Total Debits: {total_debits}")
    print(f"  Closing Balance: {closing}")
    
    # Check running balance
    calc_bal = opening
    credit_count = 0
    debit_count = 0
    salary_credit_count = 0
    for t in txs:
        c = Decimal(str(t["credit"]))
        d = Decimal(str(t["debit"]))
        b = Decimal(str(t["balance"]))
        if c > 0:
            credit_count += 1
            calc_bal += c
            if c == net_sal:
                salary_credit_count += 1
        if d > 0:
            debit_count += 1
            calc_bal -= d
        assert calc_bal == b, f"Running balance mismatch at {t['date']}: calc {calc_bal} vs stated {b}"
        
    assert opening + total_credits - total_debits == closing, f"Closing balance mismatch: {opening + total_credits - total_debits} vs {closing}"
    assert salary_credit_count == 3, f"Expected 3 salary credits of {net_sal}, found {salary_credit_count}"
    print(f"  [OK] Running balances and closing balance verified! Debits: {debit_count}, Credits: {credit_count} (3 salary credits of INR {net_sal})")

print("\n" + "="*80)
print("[ALL BANK STATEMENTS ARITHMETICALLY RECONCILED SUCCESSFULLY]")
print("="*80)

