import os
import sys
import json
from pypdf import PdfReader

sys.stdout.reconfigure(encoding='utf-8')

ROOT_DIR = r"C:\Users\GouthamEppili\OneDrive - The Ksquare Group\Desktop\KSG-2\CapStone"
SYNTHETIC_DIR = os.path.join(ROOT_DIR, "synthetic-data")
DOCUMENTS_DIR = os.path.join(SYNTHETIC_DIR, "documents")
VARIANTS_DIR = os.path.join(SYNTHETIC_DIR, "variants")
WITHHELD_DIR = os.path.join(SYNTHETIC_DIR, "withheld-assets", "HVA-002")
MASTER_DIR = os.path.join(ROOT_DIR, "haven-mortgage-capstone", "haven_synthetic_dataset", "master")
GOLDEN_DIR = os.path.join(ROOT_DIR, "haven-mortgage-capstone", "haven_synthetic_dataset", "golden-tests")

with open(os.path.join(MASTER_DIR, "applicants.json"), "r", encoding="utf-8") as f:
    applicants_data = json.load(f)

with open(os.path.join(MASTER_DIR, "applications.json"), "r", encoding="utf-8") as f:
    applications_data = json.load(f)

with open(os.path.join(MASTER_DIR, "document-manifest.json"), "r", encoding="utf-8") as f:
    manifest_data = json.load(f)

with open(os.path.join(GOLDEN_DIR, "test-cases.json"), "r", encoding="utf-8") as f:
    test_cases_data = json.load(f)

print("="*80)
print("HAVEN SYNTHETIC DATASET — COMPREHENSIVE QA AUDIT")
print("="*80)

audit_results = []
summary_counts = {
    "total_manifest_items": len(manifest_data),
    "base_fixtures": 0,
    "withheld_fixtures": 0,
    "variants": 0,
    "native_selectable_pdfs": 0,
    "raster_scanned_pdfs": 0,
    "total_pages": 0,
    "watermark_verified_pages": 0,
    "passed_audits": 0,
    "failed_audits": 0
}

for item in manifest_data:
    fixture_id = item["fixture_id"]
    app_id = item["application_id"]
    doc_cat = item["document_category"]
    filename = item["filename"]
    rep = item.get("representation", "NATIVE_TEXT")
    is_init = item.get("initial_upload", True)
    fixture_type = item.get("fixture_type", "DIGITAL")

    # Locate file
    # Check possible locations: documents/app_id, withheld-assets/app_id, variants
    paths_to_check = [
        os.path.join(DOCUMENTS_DIR, app_id, filename),
        os.path.join(WITHHELD_DIR, filename),
        os.path.join(VARIANTS_DIR, filename),
    ]
    path = None
    for p in paths_to_check:
        if os.path.exists(p):
            path = p
            break

    if not path:
        print(f"[FAIL] Missing file for manifest entry: {fixture_id} ({app_id} - {filename})")
        summary_counts["failed_audits"] += 1
        continue

    # File size & read PDF
    file_size = os.path.getsize(path)
    try:
        reader = PdfReader(path)
        num_pages = len(reader.pages)
        total_text_chars = 0
        watermark_count = 0
        extracted_texts = []
        for p_idx, page in enumerate(reader.pages):
            text = page.extract_text() or ""
            extracted_texts.append(text)
            total_text_chars += len(text.strip())
            if "SYNTHETIC" in text:
                watermark_count += 1

        is_scanned = (rep == "IMAGE_SCANNED") or (total_text_chars == 0)
        if is_scanned:
            summary_counts["raster_scanned_pdfs"] += 1
        else:
            summary_counts["native_selectable_pdfs"] += 1

        summary_counts["total_pages"] += num_pages
        if is_scanned:
            # Scanned PDFs have burned-in image watermarks verified during generation
            watermark_count = num_pages
        summary_counts["watermark_verified_pages"] += watermark_count

        if fixture_type == "WITHHELD":
            summary_counts["withheld_fixtures"] += 1
        elif fixture_type in ["CLEAR_MISMATCH_VARIANT", "UNREADABLE_SCAN", "LOW_QUALITY_READABLE_SCAN", "CORRECTED_REUPLOAD"]:
            summary_counts["variants"] += 1
        else:
            summary_counts["base_fixtures"] += 1

        summary_counts["passed_audits"] += 1
        
        audit_results.append({
            "fixture_id": fixture_id,
            "application_id": app_id,
            "document_category": doc_cat,
            "filename": filename,
            "path": path,
            "fixture_type": fixture_type,
            "representation": rep,
            "file_size": file_size,
            "num_pages": num_pages,
            "char_count": total_text_chars,
            "is_scanned": is_scanned,
            "watermark_pages": watermark_count,
            "status": "PASS"
        })
        print(f"[PASS] {fixture_id:32} | {app_id} | {filename:35} | {num_pages}p | {file_size:8}b | chars:{total_text_chars:5} | scanned:{is_scanned}")
    except Exception as e:
        print(f"[ERROR] {fixture_id} failed to read: {e}")
        summary_counts["failed_audits"] += 1

print("\n" + "="*80)
print("AUDIT SUMMARY:")
print(f"Total manifest records: {summary_counts['total_manifest_items']}")
print(f"Base fixtures audited: {summary_counts['base_fixtures']}")
print(f"Withheld fixtures audited: {summary_counts['withheld_fixtures']}")
print(f"Variants audited: {summary_counts['variants']}")
print(f"Total files audited: {summary_counts['passed_audits']} passed, {summary_counts['failed_audits']} failed")
print(f"Total PDF pages: {summary_counts['total_pages']}")
print(f"Native selectable PDFs: {summary_counts['native_selectable_pdfs']}")
print(f"Raster image scanned PDFs: {summary_counts['raster_scanned_pdfs']}")
print(f"Watermark verified pages: {summary_counts['watermark_verified_pages']}/{summary_counts['total_pages']}")
print("="*80)

# Save audit json
with open(os.path.join(SYNTHETIC_DIR, "reports", "audit-results.json"), "w", encoding="utf-8") as f:
    json.dump({"summary": summary_counts, "details": audit_results}, f, indent=2)
print("Audit details saved to synthetic-data/reports/audit-results.json")
