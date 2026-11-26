import os
import sys
import json
import hashlib

sys.stdout.reconfigure(encoding='utf-8')

ROOT_DIR = r"C:\Users\GouthamEppili\OneDrive - The Ksquare Group\Desktop\KSG-2\CapStone"
SYNTHETIC_DIR = os.path.join(ROOT_DIR, "synthetic-data")
MASTER_DIR = os.path.join(ROOT_DIR, "haven-mortgage-capstone", "haven_synthetic_dataset", "master")
GOLDEN_DIR = os.path.join(ROOT_DIR, "haven-mortgage-capstone", "haven_synthetic_dataset", "golden-tests")

print("="*80)
print("HAVEN PHASE 8 — FINAL RE-VERIFICATION SUITE")
print("="*80)

# 1. Document Manifest Check
with open(os.path.join(MASTER_DIR, "document-manifest.json"), "r", encoding="utf-8") as f:
    manifest = json.load(f)

print(f"1. Document Manifest Check: {len(manifest)} manifest records.")
assert len(manifest) == 34, f"Expected 34 manifest records, found {len(manifest)}"

# Check each file exists
m_map = {}
for m in manifest:
    app_id = m["application_id"]
    fname = m["filename"]
    f_type = m.get("fixture_type", "BASE")
    if f_type == "WITHHELD":
        path = os.path.join(SYNTHETIC_DIR, "withheld-assets", app_id, fname)
    elif f_type in ["UNREADABLE_SCAN", "LOW_QUALITY_READABLE_SCAN", "CORRECTED_REUPLOAD", "CLEAR_MISMATCH_VARIANT"]:
        path = os.path.join(SYNTHETIC_DIR, "variants", fname)
    else:
        path = os.path.join(SYNTHETIC_DIR, "documents", app_id, fname)
    assert os.path.exists(path), f"Missing file: {path}"
print("   [OK] All 34 manifest fixtures exist physically on disk.")

# 2. Golden-Test Manifest Consistency Check
with open(os.path.join(GOLDEN_DIR, "test-cases.json"), "r", encoding="utf-8") as f:
    test_cases = json.load(f)
with open(os.path.join(GOLDEN_DIR, "expected-outcomes.json"), "r", encoding="utf-8") as f:
    expected_outcomes = json.load(f)

print(f"2. Golden-Test Cases Check: {len(test_cases)} test cases.")
assert len(test_cases) == 15, f"Expected 15 test cases, found {len(test_cases)}"
assert len(expected_outcomes["unresolved_rule_dependencies"]) == 0, "Unresolved dependencies should be empty!"
print("   [OK] All 15 golden test cases consistent; 0 unresolved dependencies remaining.")

# 3. SHA-256 Multi-Directory Equivalence Check
dirs = [
    os.path.join(ROOT_DIR, "synthetic-data"),
    os.path.join(ROOT_DIR, "haven-mortgage-capstone", "synthetic-data"),
    os.path.join(ROOT_DIR, "haven-mortgage-capstone", "haven_synthetic_dataset", "synthetic-data")
]

def hash_dir(base):
    res = {}
    for root, _, files in os.walk(base):
        for f in files:
            rel = os.path.relpath(os.path.join(root, f), base)
            p = os.path.join(root, f)
            with open(p, "rb") as fp:
                res[rel] = hashlib.sha256(fp.read()).hexdigest()
    return res

h0 = hash_dir(dirs[0])
h1 = hash_dir(dirs[1])
h2 = hash_dir(dirs[2])

print(f"3. SHA-256 Equivalence Check:")
print(f"   - Staging Directory: {len(h0)} files")
print(f"   - Build Mirror: {len(h1)} files")
print(f"   - Canonical Package Home: {len(h2)} files")

assert h0 == h1, f"Difference between Staging and Mirror 1: {set(h0.items()) ^ set(h1.items())}"
assert h0 == h2, f"Difference between Staging and Canonical Home: {set(h0.items()) ^ set(h2.items())}"
assert len(h0) == 42, f"Expected 42 files, found {len(h0)}"
print("   [OK] 100% SHA-256 bit-for-bit identical across all 42 files in all three directories!")

# 4. Architecture Consistency Check
with open(os.path.join(ROOT_DIR, "docs", "REQUIREMENTS_DECISION_LOG.md"), "r", encoding="utf-8") as f:
    dlog_content = f.read()

assert "P8-D-01" in dlog_content, "Missing P8-D-01 in decision log"
assert "P8-D-02" in dlog_content, "Missing P8-D-02 in decision log"
assert "P8-D-03" in dlog_content, "Missing P8-D-03 in decision log"
assert "P8-D-04" in dlog_content, "Missing P8-D-04 in decision log"
assert "P8-D-05" in dlog_content, "Missing P8-D-05 in decision log"
assert "P8-D-06" in dlog_content, "Missing P8-D-06 in decision log"
print("4. Architecture Consistency Check:")
print("   [OK] All six Phase 8 owner decisions (P8-D-01 through P8-D-06) verified in decision log.")

print("\n" + "="*80)
print("PHASE 8 FINAL RE-VERIFICATION SUITE: ALL CHECKS PASSED (100% VERIFIED)")
print("="*80)

