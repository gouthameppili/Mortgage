import { CHECKLIST_TYPES, CHECKLIST_TYPE_LABELS } from "../constants/documentTypes";

// Demo-only heuristic that simulates the backend + AI validation outcome for an
// uploaded file. The real decision is made by the backend/AI pipeline in a
// later phase; this exists purely so every visible outcome can be explored.

const KEYWORDS = {
  PAYSLIP: ["payslip", "salary", "pay-slip"],
  BANK_STATEMENT: ["bank-statement", "bank_statement", "statement"],
  IDENTITY_PROOF: ["identity", "passport", "license", "licence", "id-proof", "aadhaar", "pan"],
  ADDRESS_PROOF: ["address", "utility", "bill", "rental"],
  PURCHASE_AGREEMENT: ["purchase", "agreement", "sale-deed"],
};

export function simulateValidationOutcome(checklistItemType, fileName) {
  const name = String(fileName || "").toLowerCase();

  if (name.includes("unreadable") || name.includes("blur") || name.includes("scan-fail")) {
    return {
      validationResult: "EXCEPTION",
      detectedDocumentType: null,
      reason:
        "OCR could not extract usable text from the scanned document; the document requires manual review by the assigned officer.",
    };
  }

  if (name.includes("ai-fail") || name.includes("service-down")) {
    return {
      validationResult: "EXCEPTION",
      detectedDocumentType: null,
      reason:
        "The AI validation service did not respond after repeated attempts; the document was saved and routed for manual review.",
    };
  }

  if (name.includes("mismatch") && (checklistItemType === "PAYSLIP" || checklistItemType === "BANK_STATEMENT")) {
    return {
      validationResult: "REJECTED",
      detectedDocumentType: checklistItemType,
      reason:
        "The name extracted from the document does not match the applicant name on this application.",
    };
  }

  const ownKeywords = KEYWORDS[checklistItemType] || [];
  const ownHit = ownKeywords.some((keyword) => name.includes(keyword));
  if (!ownHit) {
    const otherType = CHECKLIST_TYPES.find(
      (type) => type !== checklistItemType && (KEYWORDS[type] || []).some((keyword) => name.includes(keyword))
    );
    if (otherType) {
      return {
        validationResult: "REJECTED",
        detectedDocumentType: otherType,
        reason: `A ${CHECKLIST_TYPE_LABELS[checklistItemType].toLowerCase()} was expected; the uploaded document appears to be a ${CHECKLIST_TYPE_LABELS[otherType].toLowerCase()}.`,
      };
    }
    return {
      validationResult: "EXCEPTION",
      detectedDocumentType: null,
      reason:
        "The document could not be classified with confidence; it has been routed for manual review by the assigned officer.",
    };
  }

  return {
    validationResult: "ACCEPTED",
    detectedDocumentType: checklistItemType,
    reason: null,
  };
}
