import os
import sys
import hashlib
import json

sys.stdout.reconfigure(encoding='utf-8')

ROOT = r"C:\Users\GouthamEppili\OneDrive - The Ksquare Group\Desktop\KSG-2\CapStone\synthetic-data"
MANIFEST_PATH = r"C:\Users\GouthamEppili\OneDrive - The Ksquare Group\Desktop\KSG-2\CapStone\haven-mortgage-capstone\haven_synthetic_dataset\master\document-manifest.json"

with open(MANIFEST_PATH, "r", encoding="utf-8") as f:
    manifest = json.load(f)

m_map = {}
for m in manifest:
    m_map[(m["application_id"], m["filename"])] = m

rows = []
for root, _, files in os.walk(ROOT):
    for f in sorted(files):
        if not f.endswith(".pdf"):
            continue
        p = os.path.join(root, f)
        rel = os.path.relpath(p, ROOT).replace("\\", "/")
        size = os.path.getsize(p)
        with open(p, "rb") as fp:
            sha = hashlib.sha256(fp.read()).hexdigest()
        
        if rel.startswith("documents/"):
            parts = rel.split("/")
            app_id = parts[1]
            fname = parts[2]
            m_item = m_map.get((app_id, fname), {})
            role = "ACTIVE_INITIAL_UPLOAD"
        elif rel.startswith("withheld-assets/"):
            parts = rel.split("/")
            app_id = parts[1]
            fname = parts[2]
            m_item = m_map.get((app_id, fname), {})
            role = "WITHHELD_ASSET"
        elif rel.startswith("variants/"):
            fname = rel.split("/")[1]
            m_item = next((m for m in manifest if m["filename"] == fname), {})
            role = "TEST_VARIANT"
        else:
            role = "OTHER"
            m_item = {}
            
        rows.append({
            "path": rel,
            "size": size,
            "sha256": sha,
            "fixture_id": m_item.get("fixture_id", "N/A"),
            "role": role,
            "representation": m_item.get("representation", "N/A")
        })

print(f"Total PDF files on disk: {len(rows)}")
active_count = sum(1 for r in rows if r["role"] == "ACTIVE_INITIAL_UPLOAD")
withheld_count = sum(1 for r in rows if r["role"] == "WITHHELD_ASSET")
variant_count = sum(1 for r in rows if r["role"] == "TEST_VARIANT")

print(f"Active Initial Uploads (in documents/): {active_count}")
print(f"Withheld Assets (in withheld-assets/HVA-002/): {withheld_count}")
print(f"Test Variants (in variants/): {variant_count}")
print(f"Sum: {active_count} + {withheld_count} + {variant_count} = {len(rows)}")

# Output markdown table
print("\n| # | Relative File Path | Size (Bytes) | SHA-256 Hash | Manifest Record ID | Role / Status | Representation |")
print("| :-: | :--- | :---: | :--- | :--- | :--- | :--- |")
for i, r in enumerate(rows, 1):
    print(f"| {i} | `{r['path']}` | {r['size']:,} | `{r['sha256'][:16]}...` | `{r['fixture_id']}` | **{r['role']}** | `{r['representation']}` |")

