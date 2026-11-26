import os
import sys
from pypdf import PdfReader

sys.stdout.reconfigure(encoding='utf-8')

ROOT_DIR = r"C:\Users\GouthamEppili\OneDrive - The Ksquare Group\Desktop\KSG-2\CapStone"
SYNTHETIC_DIR = os.path.join(ROOT_DIR, "synthetic-data")

print("="*80)
print("ANOMALY SPECIFICATION AUDIT")
print("="*80)

# 1. HVA-003: Bank statement holder mismatch
p = os.path.join(SYNTHETIC_DIR, "documents", "HVA-003", "bank-statement.pdf")
r = PdfReader(p)
t = "\n".join([page.extract_text() for page in r.pages])
has_mismatch_name = "Vikramaditya Synthetic Sharma" in t
has_canonical_name = "Karthik Reddy" in t
print(f"HVA-003 Bank Statement: Holder is 'Vikramaditya Synthetic Sharma': {has_mismatch_name} | 'Karthik Reddy' present: {has_canonical_name}")

# 2. HVA-004: Missing employer on payslip, missing closing balance on bank statement
p_pay = os.path.join(SYNTHETIC_DIR, "documents", "HVA-004", "payslip.pdf")
r_pay = PdfReader(p_pay)
t_pay = "\n".join([page.extract_text() for page in r_pay.pages])
omits_employer = "EMPLOYER DETAILS OMITTED" in t_pay
has_canonical_emp = "Nexus Global Solutions" in t_pay
print(f"HVA-004 Payslip: Employer omitted marker present: {omits_employer} | Canonical employer present: {has_canonical_emp}")

p_stmt = os.path.join(SYNTHETIC_DIR, "documents", "HVA-004", "bank-statement.pdf")
r_stmt = PdfReader(p_stmt)
t_stmt = "\n".join([page.extract_text() for page in r_stmt.pages])
omits_closing = "CLOSING BALANCE OMITTED" in t_stmt
has_closing_total = "STATEMENT CLOSING TOTALS" in t_stmt
print(f"HVA-004 Bank Statement: Closing omitted marker present: {omits_closing} | Closing totals present: {has_closing_total}")

# 3. HVA-005: Pure raster scans (0 text characters)
hva005_dir = os.path.join(SYNTHETIC_DIR, "documents", "HVA-005")
print("HVA-005 Base Fixtures (Raster check):")
for f in os.listdir(hva005_dir):
    r_5 = PdfReader(os.path.join(hva005_dir, f))
    chars = sum(len(page.extract_text() or "") for page in r_5.pages)
    print(f"  {f:25}: {len(r_5.pages)} pages, extractable chars = {chars}")

# 4. HVA-006: Bank statement ambiguous segment vs v2 corrected
p_v1 = os.path.join(SYNTHETIC_DIR, "documents", "HVA-006", "bank-statement.pdf")
r_v1 = PdfReader(p_v1)
t_v1 = "\n".join([page.extract_text() for page in r_v1.pages])
v1_has_ambiguous = "UNREADABLE / PARTIALLY CORRUPTED SEGMENT" in t_v1
print(f"HVA-006 Bank Statement v1: Has ambiguous segment: {v1_has_ambiguous}")

p_v2 = os.path.join(SYNTHETIC_DIR, "variants", "bank-statement-v2-corrected.pdf")
r_v2 = PdfReader(p_v2)
t_v2 = "\n".join([page.extract_text() for page in r_v2.pages])
v2_has_ambiguous = "UNREADABLE / PARTIALLY CORRUPTED SEGMENT" in t_v2
v2_has_clean_salary = "ACH CR/ORION/SALARY OCT 2026" in t_v2
print(f"HVA-006 Bank Statement v2: Ambiguous segment absent: {not v2_has_ambiguous} | Clean Oct salary present: {v2_has_clean_salary}")

# 5. HVA-006 Mismatch variant: name Ananya Synthetic Sen
p_mismatch = os.path.join(SYNTHETIC_DIR, "variants", "identity-proof-mismatch.pdf")
r_mis = PdfReader(p_mismatch)
t_mis = "\n".join([page.extract_text() for page in r_mis.pages])
has_ananya = "Ananya Synthetic Sen" in t_mis
has_meera = "Meera Shah" in t_mis
print(f"HVA-006 Identity Mismatch Variant: Name is 'Ananya Synthetic Sen': {has_ananya} | 'Meera Shah' present: {has_meera}")

print("="*80)

