import os
import sys
import json

sys.stdout.reconfigure(encoding='utf-8')

ROOT_DIR = r"C:\Users\GouthamEppili\OneDrive - The Ksquare Group\Desktop\KSG-2\CapStone"
MASTER_DIR = os.path.join(ROOT_DIR, "haven-mortgage-capstone", "haven_synthetic_dataset", "master")
GOLDEN_DIR = os.path.join(ROOT_DIR, "haven-mortgage-capstone", "haven_synthetic_dataset", "golden-tests")

applications = json.load(open(os.path.join(MASTER_DIR, "applications.json"), encoding="utf-8"))
manifest = json.load(open(os.path.join(MASTER_DIR, "document-manifest.json"), encoding="utf-8"))
test_cases = json.load(open(os.path.join(GOLDEN_DIR, "test-cases.json"), encoding="utf-8"))
expected_outcomes = json.load(open(os.path.join(GOLDEN_DIR, "expected-outcomes.json"), encoding="utf-8"))

print("=== APPLICATIONS ===")
for app in applications:
    print(f"{app['application_id']}: {app.get('scenario')} | Notes: {app.get('notes')}")

print("\n=== TEST CASES (15 GOLDEN OBJECTIVES) ===")
for tc in test_cases:
    print(f"{tc['test_id']}: [{tc['scenario']}] -> {tc['objective']} ({tc.get('notes')})")

print("\n=== EXPECTED OUTCOMES ===")
print(json.dumps(expected_outcomes, indent=2)[:500])
