import { CHECKLIST_TYPE_DESCRIPTIONS, CHECKLIST_TYPES } from "../constants/documentTypes";
import { STAGE_LABELS } from "../constants/stages";

// ---------------------------------------------------------------------------
// MOCK DATA STORE (presentation/demo only).
// All records are synthetic fixtures aligned with the approved HVA-001..HVA-006
// dataset. This module is replaced entirely by the real Express API client in
// a later phase; no UI component imports anything from here directly.
// ---------------------------------------------------------------------------

export const DEMO_PASSWORD = "haven1234";

const USERS = [
  { id: "APP-001", name: "Arjun Mehta", email: "arjun.mehta@haven.example.invalid", role: "APPLICANT" },
  { id: "APP-002", name: "Priya Nair", email: "priya.nair@haven.example.invalid", role: "APPLICANT" },
  { id: "APP-003", name: "Karthik Reddy", email: "karthik.reddy@haven.example.invalid", role: "APPLICANT" },
  { id: "APP-004", name: "Sneha Kulkarni", email: "sneha.kulkarni@haven.example.invalid", role: "APPLICANT" },
  { id: "APP-005", name: "Aditya Menon", email: "aditya.menon@haven.example.invalid", role: "APPLICANT" },
  { id: "APP-006", name: "Meera Shah", email: "meera.shah@haven.example.invalid", role: "APPLICANT" },
  { id: "STF-OFF-001", name: "Neha Sharma", email: "neha.sharma@haven.example.invalid", role: "OFFICER" },
  { id: "STF-OFF-002", name: "Vikram Rao", email: "vikram.rao@haven.example.invalid", role: "OFFICER" },
  { id: "STF-PRC-001", name: "Ananya Iyer", email: "ananya.iyer@haven.example.invalid", role: "PROCESSOR" },
  { id: "STF-PRC-002", name: "Rohan Desai", email: "rohan.desai@haven.example.invalid", role: "PROCESSOR" },
];

function doc(id, applicationId, checklistItemId, fileName, sizeBytes, uploadedAt, validationResult, detectedDocumentType = null, reason = null) {
  return {
    id,
    applicationId,
    checklistItemId,
    fileName,
    mimeType: "application/pdf",
    sizeBytes,
    uploadedAt,
    validationResult,
    detectedDocumentType,
    reason,
  };
}

function item(id, applicationId, type, submittedAt, overrides = {}) {
  return {
    id,
    applicationId,
    type,
    description: CHECKLIST_TYPE_DESCRIPTIONS[type],
    isMandatory: true,
    status: "PENDING",
    latestDocumentId: null,
    latestValidationResult: null,
    reason: null,
    reviewedBy: null,
    reviewedDocumentId: null,
    reviewedAt: null,
    reviewReason: null,
    reviewDecision: null,
    createdAt: submittedAt,
    updatedAt: submittedAt,
    ...overrides,
  };
}

function history(id, applicationId, previousStage, newStage, changedAt, changedBy) {
  return { id, applicationId, previousStage, newStage, changedAt, changedBy, reason: null };
}

function notification(id, applicationId, recipientUserId, stageLabel, isRead, createdAt) {
  return {
    id,
    applicationId,
    recipientUserId,
    type: "STAGE_CHANGED",
    title: "Application stage updated",
    message: `Your application moved to "${stageLabel}".`,
    isRead,
    createdAt,
  };
}

function checklistItemsFor(applicationId, submittedAt, specs) {
  return CHECKLIST_TYPES.map((type) => {
    const spec = specs[type] || {};
    return item(
      `${applicationId}-${type}`,
      applicationId,
      type,
      submittedAt,
      {
        status: spec.status || "PENDING",
        latestDocumentId: spec.latestDocumentId ?? null,
        latestValidationResult: spec.latestValidationResult ?? null,
        reason: spec.reason ?? null,
        reviewedBy: spec.reviewedBy ?? null,
        reviewedDocumentId: spec.reviewedDocumentId ?? null,
        reviewedAt: spec.reviewedAt ?? null,
        reviewReason: spec.reviewReason ?? null,
        reviewDecision: spec.reviewDecision ?? null,
        updatedAt: spec.updatedAt || submittedAt,
      }
    );
  });
}

function buildApplications() {
  const applications = [];
  const documents = [];
  const checklistItems = [];
  const stageHistory = [];
  const notifications = [];

  const addApplication = (app) => applications.push(app);

  // --- HVA-001 · Arjun Mehta · COMPLETE_CONSISTENT · DOCUMENT_VERIFICATION ---
  addApplication({
    id: "HVA-001",
    applicantId: "APP-001",
    officerId: "STF-OFF-001",
    propertyAddress:
      "Unit SYN-001, Sample Property Enclave, Fictional Street, Hyderabad, Telangana 000000, India",
    propertyType: "APARTMENT",
    estimatedPropertyValuePaise: 500000000,
    requestedLoanAmountPaise: 380000000,
    status: "ACTIVE",
    currentStage: "DOCUMENT_VERIFICATION",
    valuationDate: null,
    createdAt: "2026-10-16T09:05:00.000Z",
    updatedAt: "2026-10-28T14:30:00.000Z",
  });
  checklistItems.push(
    ...checklistItemsFor("HVA-001", "2026-10-16T09:05:02.000Z", {
      PAYSLIP: {
        status: "SATISFIED",
        latestDocumentId: "DOC-HVA001-PAYSLIP-001",
        latestValidationResult: "ACCEPTED",
        updatedAt: "2026-10-18T10:12:00.000Z",
      },
      BANK_STATEMENT: {
        status: "SATISFIED",
        latestDocumentId: "DOC-HVA001-BANK_STATEMENT-001",
        latestValidationResult: "ACCEPTED",
        updatedAt: "2026-10-18T10:40:00.000Z",
      },
      IDENTITY_PROOF: {
        status: "SATISFIED",
        latestDocumentId: "DOC-HVA001-IDENTITY_PROOF-001",
        latestValidationResult: "ACCEPTED",
        updatedAt: "2026-10-18T11:05:00.000Z",
      },
      ADDRESS_PROOF: {
        status: "SATISFIED",
        latestDocumentId: "DOC-HVA001-ADDRESS_PROOF-001",
        latestValidationResult: "ACCEPTED",
        updatedAt: "2026-10-19T09:15:00.000Z",
      },
      PURCHASE_AGREEMENT: {
        status: "SATISFIED",
        latestDocumentId: "DOC-HVA001-PURCHASE_AGREEMENT-001",
        latestValidationResult: "ACCEPTED",
        updatedAt: "2026-10-19T09:48:00.000Z",
      },
    })
  );
  documents.push(
    doc("DOC-HVA001-PAYSLIP-001", "HVA-001", "HVA-001-PAYSLIP", "payslip.pdf", 212992, "2026-10-18T10:12:00.000Z", "ACCEPTED", "PAYSLIP"),
    doc("DOC-HVA001-BANK_STATEMENT-001", "HVA-001", "HVA-001-BANK_STATEMENT", "bank-statement.pdf", 385024, "2026-10-18T10:40:00.000Z", "ACCEPTED", "BANK_STATEMENT"),
    doc("DOC-HVA001-IDENTITY_PROOF-001", "HVA-001", "HVA-001-IDENTITY_PROOF", "identity-proof.pdf", 148480, "2026-10-18T11:05:00.000Z", "ACCEPTED", "IDENTITY_PROOF"),
    doc("DOC-HVA001-ADDRESS_PROOF-001", "HVA-001", "HVA-001-ADDRESS_PROOF", "address-proof.pdf", 176128, "2026-10-19T09:15:00.000Z", "ACCEPTED", "ADDRESS_PROOF"),
    doc("DOC-HVA001-PURCHASE_AGREEMENT-001", "HVA-001", "HVA-001-PURCHASE_AGREEMENT", "purchase-agreement.pdf", 262144, "2026-10-19T09:48:00.000Z", "ACCEPTED", "PURCHASE_AGREEMENT")
  );
  stageHistory.push(
    history("SHV-HVA001-1", "HVA-001", null, "APPLICATION_SUBMITTED", "2026-10-16T09:05:02.000Z", "APP-001"),
    history("SHV-HVA001-2", "HVA-001", "APPLICATION_SUBMITTED", "DOCUMENT_COLLECTION", "2026-10-16T09:05:04.000Z", "APP-001"),
    history("SHV-HVA001-3", "HVA-001", "DOCUMENT_COLLECTION", "DOCUMENT_VERIFICATION", "2026-10-28T14:30:00.000Z", "STF-PRC-001")
  );
  notifications.push(
    notification("NTF-HVA001-1", "HVA-001", "APP-001", STAGE_LABELS.DOCUMENT_VERIFICATION, false, "2026-10-28T14:30:05.000Z")
  );

  // --- HVA-002 · Priya Nair · PARTIAL_SUBMISSION · DOCUMENT_COLLECTION -------
  addApplication({
    id: "HVA-002",
    applicantId: "APP-002",
    officerId: "STF-OFF-001",
    propertyAddress:
      "Unit SYN-002, Sample Property Enclave, Fictional Street, Bengaluru, Karnataka 000000, India",
    propertyType: "APARTMENT",
    estimatedPropertyValuePaise: 400000000,
    requestedLoanAmountPaise: 300000000,
    status: "ACTIVE",
    currentStage: "DOCUMENT_COLLECTION",
    valuationDate: null,
    createdAt: "2026-10-19T11:20:00.000Z",
    updatedAt: "2026-10-21T09:41:00.000Z",
  });
  checklistItems.push(
    ...checklistItemsFor("HVA-002", "2026-10-19T11:20:02.000Z", {
      PAYSLIP: {
        status: "SATISFIED",
        latestDocumentId: "DOC-HVA002-PAYSLIP-001",
        latestValidationResult: "ACCEPTED",
        updatedAt: "2026-10-20T10:05:00.000Z",
      },
      IDENTITY_PROOF: {
        status: "SATISFIED",
        latestDocumentId: "DOC-HVA002-IDENTITY_PROOF-001",
        latestValidationResult: "ACCEPTED",
        updatedAt: "2026-10-21T09:41:00.000Z",
      },
    })
  );
  documents.push(
    doc("DOC-HVA002-PAYSLIP-001", "HVA-002", "HVA-002-PAYSLIP", "payslip.pdf", 198656, "2026-10-20T10:05:00.000Z", "ACCEPTED", "PAYSLIP"),
    doc("DOC-HVA002-IDENTITY_PROOF-001", "HVA-002", "HVA-002-IDENTITY_PROOF", "identity-proof.pdf", 141312, "2026-10-21T09:41:00.000Z", "ACCEPTED", "IDENTITY_PROOF")
  );
  stageHistory.push(
    history("SHV-HVA002-1", "HVA-002", null, "APPLICATION_SUBMITTED", "2026-10-19T11:20:02.000Z", "APP-002"),
    history("SHV-HVA002-2", "HVA-002", "APPLICATION_SUBMITTED", "DOCUMENT_COLLECTION", "2026-10-19T11:20:04.000Z", "APP-002")
  );

  // --- HVA-003 · Karthik Reddy · IDENTITY_MISMATCH · DOCUMENT_COLLECTION -----
  const hva003MismatchReason =
    "The account holder name on the statement (K. Reddy Investments) does not match the applicant name on this application. A statement held by Karthik Reddy is required.";
  addApplication({
    id: "HVA-003",
    applicantId: "APP-003",
    officerId: "STF-OFF-001",
    propertyAddress:
      "Unit SYN-003, Sample Property Enclave, Fictional Street, Hyderabad, Telangana 000000, India",
    propertyType: "APARTMENT",
    estimatedPropertyValuePaise: 600000000,
    requestedLoanAmountPaise: 450000000,
    status: "ACTIVE",
    currentStage: "DOCUMENT_COLLECTION",
    valuationDate: null,
    createdAt: "2026-10-20T15:40:00.000Z",
    updatedAt: "2026-10-22T10:26:00.000Z",
  });
  checklistItems.push(
    ...checklistItemsFor("HVA-003", "2026-10-20T15:40:02.000Z", {
      PAYSLIP: {
        status: "SATISFIED",
        latestDocumentId: "DOC-HVA003-PAYSLIP-001",
        latestValidationResult: "ACCEPTED",
        updatedAt: "2026-10-21T16:02:00.000Z",
      },
      BANK_STATEMENT: {
        status: "ACTION_REQUIRED",
        latestDocumentId: "DOC-HVA003-BANK_STATEMENT-001",
        latestValidationResult: "REJECTED",
        reason: hva003MismatchReason,
        updatedAt: "2026-10-22T10:26:00.000Z",
      },
      IDENTITY_PROOF: {
        status: "SATISFIED",
        latestDocumentId: "DOC-HVA003-IDENTITY_PROOF-001",
        latestValidationResult: "ACCEPTED",
        updatedAt: "2026-10-21T16:31:00.000Z",
      },
      ADDRESS_PROOF: {
        status: "SATISFIED",
        latestDocumentId: "DOC-HVA003-ADDRESS_PROOF-001",
        latestValidationResult: "ACCEPTED",
        updatedAt: "2026-10-22T09:12:00.000Z",
      },
      PURCHASE_AGREEMENT: {
        status: "SATISFIED",
        latestDocumentId: "DOC-HVA003-PURCHASE_AGREEMENT-001",
        latestValidationResult: "ACCEPTED",
        updatedAt: "2026-10-22T09:55:00.000Z",
      },
    })
  );
  documents.push(
    doc("DOC-HVA003-PAYSLIP-001", "HVA-003", "HVA-003-PAYSLIP", "payslip.pdf", 223616, "2026-10-21T16:02:00.000Z", "ACCEPTED", "PAYSLIP"),
    doc("DOC-HVA003-BANK_STATEMENT-001", "HVA-003", "HVA-003-BANK_STATEMENT", "bank-statement.pdf", 356352, "2026-10-22T10:26:00.000Z", "REJECTED", "BANK_STATEMENT", hva003MismatchReason),
    doc("DOC-HVA003-IDENTITY_PROOF-001", "HVA-003", "HVA-003-IDENTITY_PROOF", "identity-proof.pdf", 150016, "2026-10-21T16:31:00.000Z", "ACCEPTED", "IDENTITY_PROOF"),
    doc("DOC-HVA003-ADDRESS_PROOF-001", "HVA-003", "HVA-003-ADDRESS_PROOF", "address-proof.pdf", 180224, "2026-10-22T09:12:00.000Z", "ACCEPTED", "ADDRESS_PROOF"),
    doc("DOC-HVA003-PURCHASE_AGREEMENT-001", "HVA-003", "HVA-003-PURCHASE_AGREEMENT", "purchase-agreement.pdf", 271360, "2026-10-22T09:55:00.000Z", "ACCEPTED", "PURCHASE_AGREEMENT")
  );
  stageHistory.push(
    history("SHV-HVA003-1", "HVA-003", null, "APPLICATION_SUBMITTED", "2026-10-20T15:40:02.000Z", "APP-003"),
    history("SHV-HVA003-2", "HVA-003", "APPLICATION_SUBMITTED", "DOCUMENT_COLLECTION", "2026-10-20T15:40:04.000Z", "APP-003")
  );

  // --- HVA-004 · Sneha Kulkarni · INCOMPLETE_FINANCIAL_DOCUMENTS -------------
  const hva004PayslipReason =
    "Required field 'net pay' could not be located in the extracted document.";
  const hva004StatementReason =
    "The statement period is incomplete; a full monthly statement showing opening and closing balances is required.";
  const hva004UnreadableReason =
    "OCR could not extract usable text from the scanned statement; the document requires manual review by the assigned officer.";
  addApplication({
    id: "HVA-004",
    applicantId: "APP-004",
    officerId: "STF-OFF-002",
    propertyAddress:
      "Unit SYN-004, Sample Property Enclave, Fictional Street, Pune, Maharashtra 000000, India",
    propertyType: "APARTMENT",
    estimatedPropertyValuePaise: 360000000,
    requestedLoanAmountPaise: 280000000,
    status: "ACTIVE",
    currentStage: "DOCUMENT_COLLECTION",
    valuationDate: null,
    createdAt: "2026-10-22T10:10:00.000Z",
    updatedAt: "2026-10-25T08:20:00.000Z",
  });
  checklistItems.push(
    ...checklistItemsFor("HVA-004", "2026-10-22T10:10:02.000Z", {
      PAYSLIP: {
        status: "ACTION_REQUIRED",
        latestDocumentId: "DOC-HVA004-PAYSLIP-001",
        latestValidationResult: "REJECTED",
        reason: hva004PayslipReason,
        updatedAt: "2026-10-23T12:05:00.000Z",
      },
      BANK_STATEMENT: {
        status: "EXCEPTION",
        latestDocumentId: "DOC-HVA004-UNREADABLE-001",
        latestValidationResult: "EXCEPTION",
        reason: hva004UnreadableReason,
        updatedAt: "2026-10-25T08:20:00.000Z",
      },
      IDENTITY_PROOF: {
        status: "SATISFIED",
        latestDocumentId: "DOC-HVA004-IDENTITY_PROOF-001",
        latestValidationResult: "ACCEPTED",
        updatedAt: "2026-10-23T13:02:00.000Z",
      },
      ADDRESS_PROOF: {
        status: "SATISFIED",
        latestDocumentId: "DOC-HVA004-ADDRESS_PROOF-001",
        latestValidationResult: "ACCEPTED",
        updatedAt: "2026-10-23T13:30:00.000Z",
      },
      PURCHASE_AGREEMENT: {
        status: "SATISFIED",
        latestDocumentId: "DOC-HVA004-PURCHASE_AGREEMENT-001",
        latestValidationResult: "ACCEPTED",
        updatedAt: "2026-10-23T14:01:00.000Z",
      },
    })
  );
  documents.push(
    doc("DOC-HVA004-PAYSLIP-001", "HVA-004", "HVA-004-PAYSLIP", "payslip.pdf", 187392, "2026-10-23T12:05:00.000Z", "REJECTED", "PAYSLIP", hva004PayslipReason),
    doc("DOC-HVA004-BANK_STATEMENT-001", "HVA-004", "HVA-004-BANK_STATEMENT", "bank-statement.pdf", 348160, "2026-10-23T12:44:00.000Z", "REJECTED", "BANK_STATEMENT", hva004StatementReason),
    doc("DOC-HVA004-UNREADABLE-001", "HVA-004", "HVA-004-BANK_STATEMENT", "bank-statement-unreadable.pdf", 1232896, "2026-10-25T08:20:00.000Z", "EXCEPTION", null, hva004UnreadableReason),
    doc("DOC-HVA004-IDENTITY_PROOF-001", "HVA-004", "HVA-004-IDENTITY_PROOF", "identity-proof.pdf", 146432, "2026-10-23T13:02:00.000Z", "ACCEPTED", "IDENTITY_PROOF"),
    doc("DOC-HVA004-ADDRESS_PROOF-001", "HVA-004", "HVA-004-ADDRESS_PROOF", "address-proof.pdf", 172032, "2026-10-23T13:30:00.000Z", "ACCEPTED", "ADDRESS_PROOF"),
    doc("DOC-HVA004-PURCHASE_AGREEMENT-001", "HVA-004", "HVA-004-PURCHASE_AGREEMENT", "purchase-agreement.pdf", 258048, "2026-10-23T14:01:00.000Z", "ACCEPTED", "PURCHASE_AGREEMENT")
  );
  stageHistory.push(
    history("SHV-HVA004-1", "HVA-004", null, "APPLICATION_SUBMITTED", "2026-10-22T10:10:02.000Z", "APP-004"),
    history("SHV-HVA004-2", "HVA-004", "APPLICATION_SUBMITTED", "DOCUMENT_COLLECTION", "2026-10-22T10:10:04.000Z", "APP-004")
  );

  // --- HVA-005 · Aditya Menon · SCANNED_DOCUMENT_PROCESSING · VALUATION_BOOKED
  const hva005AgreementExceptionReason =
    "The extracted document type could not be confirmed with high confidence; routed for manual review.";
  addApplication({
    id: "HVA-005",
    applicantId: "APP-005",
    officerId: "STF-OFF-002",
    propertyAddress:
      "Unit SYN-005, Sample Property Enclave, Fictional Street, Kochi, Kerala 000000, India",
    propertyType: "APARTMENT",
    estimatedPropertyValuePaise: 460000000,
    requestedLoanAmountPaise: 350000000,
    status: "ACTIVE",
    currentStage: "VALUATION_BOOKED",
    valuationDate: "2026-11-05T05:00:00.000Z",
    createdAt: "2026-10-23T09:30:00.000Z",
    updatedAt: "2026-10-29T16:40:00.000Z",
  });
  checklistItems.push(
    ...checklistItemsFor("HVA-005", "2026-10-23T09:30:02.000Z", {
      PAYSLIP: {
        status: "SATISFIED",
        latestDocumentId: "DOC-HVA005-PAYSLIP-001",
        latestValidationResult: "ACCEPTED",
        updatedAt: "2026-10-24T10:10:00.000Z",
      },
      BANK_STATEMENT: {
        status: "SATISFIED",
        latestDocumentId: "DOC-HVA005-BANK_STATEMENT-001",
        latestValidationResult: "ACCEPTED",
        updatedAt: "2026-10-24T10:38:00.000Z",
      },
      IDENTITY_PROOF: {
        status: "SATISFIED",
        latestDocumentId: "DOC-HVA005-IDENTITY_PROOF-001",
        latestValidationResult: "ACCEPTED",
        updatedAt: "2026-10-24T11:00:00.000Z",
      },
      ADDRESS_PROOF: {
        status: "SATISFIED",
        latestDocumentId: "DOC-HVA005-ADDRESS_PROOF-001",
        latestValidationResult: "ACCEPTED",
        updatedAt: "2026-10-24T11:21:00.000Z",
      },
      PURCHASE_AGREEMENT: {
        status: "SATISFIED",
        latestDocumentId: "DOC-HVA005-PURCHASE_AGREEMENT-001",
        latestValidationResult: "EXCEPTION",
        reason: hva005AgreementExceptionReason,
        reviewedBy: "STF-OFF-002",
        reviewedDocumentId: "DOC-HVA005-PURCHASE_AGREEMENT-001",
        reviewedAt: "2026-10-26T09:45:00.000Z",
        reviewReason:
          "Legible scan; property details match the application. Accepted after manual review.",
        reviewDecision: "SATISFIED",
        updatedAt: "2026-10-26T09:45:00.000Z",
      },
    })
  );
  documents.push(
    doc("DOC-HVA005-PAYSLIP-001", "HVA-005", "HVA-005-PAYSLIP", "payslip.pdf", 1090560, "2026-10-24T10:10:00.000Z", "ACCEPTED", "PAYSLIP"),
    doc("DOC-HVA005-BANK_STATEMENT-001", "HVA-005", "HVA-005-BANK_STATEMENT", "bank-statement.pdf", 1507328, "2026-10-24T10:38:00.000Z", "ACCEPTED", "BANK_STATEMENT"),
    doc("DOC-HVA005-IDENTITY_PROOF-001", "HVA-005", "HVA-005-IDENTITY_PROOF", "identity-proof.pdf", 933888, "2026-10-24T11:00:00.000Z", "ACCEPTED", "IDENTITY_PROOF"),
    doc("DOC-HVA005-ADDRESS_PROOF-001", "HVA-005", "HVA-005-ADDRESS_PROOF", "address-proof.pdf", 967680, "2026-10-24T11:21:00.000Z", "ACCEPTED", "ADDRESS_PROOF"),
    doc("DOC-HVA005-PURCHASE_AGREEMENT-001", "HVA-005", "HVA-005-PURCHASE_AGREEMENT", "purchase-agreement.pdf", 289792, "2026-10-24T11:52:00.000Z", "EXCEPTION", "PURCHASE_AGREEMENT", hva005AgreementExceptionReason)
  );
  stageHistory.push(
    history("SHV-HVA005-1", "HVA-005", null, "APPLICATION_SUBMITTED", "2026-10-23T09:30:02.000Z", "APP-005"),
    history("SHV-HVA005-2", "HVA-005", "APPLICATION_SUBMITTED", "DOCUMENT_COLLECTION", "2026-10-23T09:30:04.000Z", "APP-005"),
    history("SHV-HVA005-3", "HVA-005", "DOCUMENT_COLLECTION", "DOCUMENT_VERIFICATION", "2026-10-27T09:15:00.000Z", "STF-PRC-001"),
    history("SHV-HVA005-4", "HVA-005", "DOCUMENT_VERIFICATION", "VALUATION_BOOKED", "2026-10-29T16:40:00.000Z", "STF-PRC-001")
  );
  notifications.push(
    notification("NTF-HVA005-1", "HVA-005", "APP-005", STAGE_LABELS.DOCUMENT_VERIFICATION, true, "2026-10-27T09:15:05.000Z"),
    notification("NTF-HVA005-2", "HVA-005", "APP-005", STAGE_LABELS.VALUATION_BOOKED, false, "2026-10-29T16:40:05.000Z")
  );

  // --- HVA-006 · Meera Shah · REUPLOAD_AND_MIXED_OUTCOMES · DOCUMENT_COLLECTION
  const hva006AmbiguousReason =
    "The account holder name is partially illegible in the extracted text; the document is ambiguous and requires manual review by the assigned officer.";
  addApplication({
    id: "HVA-006",
    applicantId: "APP-006",
    officerId: "STF-OFF-001",
    propertyAddress:
      "Unit SYN-006, Sample Property Enclave, Fictional Street, Ahmedabad, Gujarat 000000, India",
    propertyType: "APARTMENT",
    estimatedPropertyValuePaise: 550000000,
    requestedLoanAmountPaise: 420000000,
    status: "ACTIVE",
    currentStage: "DOCUMENT_COLLECTION",
    valuationDate: null,
    createdAt: "2026-10-26T14:05:00.000Z",
    updatedAt: "2026-10-27T10:05:00.000Z",
  });
  checklistItems.push(
    ...checklistItemsFor("HVA-006", "2026-10-26T14:05:02.000Z", {
      PAYSLIP: {
        status: "SATISFIED",
        latestDocumentId: "DOC-HVA006-PAYSLIP-001",
        latestValidationResult: "ACCEPTED",
        updatedAt: "2026-10-26T18:12:00.000Z",
      },
      BANK_STATEMENT: {
        status: "EXCEPTION",
        latestDocumentId: "DOC-HVA006-BANK_STATEMENT-001",
        latestValidationResult: "EXCEPTION",
        reason: hva006AmbiguousReason,
        updatedAt: "2026-10-27T10:05:00.000Z",
      },
      IDENTITY_PROOF: {
        status: "SATISFIED",
        latestDocumentId: "DOC-HVA006-IDENTITY_PROOF-001",
        latestValidationResult: "ACCEPTED",
        updatedAt: "2026-10-26T18:40:00.000Z",
      },
      ADDRESS_PROOF: {
        status: "SATISFIED",
        latestDocumentId: "DOC-HVA006-ADDRESS_PROOF-001",
        latestValidationResult: "ACCEPTED",
        updatedAt: "2026-10-26T19:02:00.000Z",
      },
      PURCHASE_AGREEMENT: {
        status: "SATISFIED",
        latestDocumentId: "DOC-HVA006-PURCHASE_AGREEMENT-001",
        latestValidationResult: "ACCEPTED",
        updatedAt: "2026-10-26T19:30:00.000Z",
      },
    })
  );
  documents.push(
    doc("DOC-HVA006-PAYSLIP-001", "HVA-006", "HVA-006-PAYSLIP", "payslip.pdf", 205312, "2026-10-26T18:12:00.000Z", "ACCEPTED", "PAYSLIP"),
    doc("DOC-HVA006-BANK_STATEMENT-001", "HVA-006", "HVA-006-BANK_STATEMENT", "bank-statement.pdf", 362496, "2026-10-27T10:05:00.000Z", "EXCEPTION", "BANK_STATEMENT", hva006AmbiguousReason),
    doc("DOC-HVA006-IDENTITY_PROOF-001", "HVA-006", "HVA-006-IDENTITY_PROOF", "identity-proof.pdf", 144896, "2026-10-26T18:40:00.000Z", "ACCEPTED", "IDENTITY_PROOF"),
    doc("DOC-HVA006-ADDRESS_PROOF-001", "HVA-006", "HVA-006-ADDRESS_PROOF", "address-proof.pdf", 178688, "2026-10-26T19:02:00.000Z", "ACCEPTED", "ADDRESS_PROOF"),
    doc("DOC-HVA006-PURCHASE_AGREEMENT-001", "HVA-006", "HVA-006-PURCHASE_AGREEMENT", "purchase-agreement.pdf", 264704, "2026-10-26T19:30:00.000Z", "ACCEPTED", "PURCHASE_AGREEMENT")
  );
  stageHistory.push(
    history("SHV-HVA006-1", "HVA-006", null, "APPLICATION_SUBMITTED", "2026-10-26T14:05:02.000Z", "APP-006"),
    history("SHV-HVA006-2", "HVA-006", "APPLICATION_SUBMITTED", "DOCUMENT_COLLECTION", "2026-10-26T14:05:04.000Z", "APP-006")
  );

  return { users: USERS, applications, checklistItems, documents, stageHistory, notifications, sequences: { HVA: 6, APP: 6 } };
}

let state = null;

export function getDb() {
  if (!state) resetDb();
  return state;
}

export function resetDb() {
  state = buildDemoDb();
  return state;
}

function buildDemoDb() {
  const db = buildApplications();
  return db;
}

export function nextId(prefix) {
  const db = getDb();
  db.sequences[prefix] = (db.sequences[prefix] || 0) + 1;
  return `${prefix}-${String(db.sequences[prefix]).padStart(3, "0")}`;
}

export function findUserById(id) {
  return getDb().users.find((user) => user.id === id) || null;
}

export function findUserByEmail(email) {
  const needle = String(email ?? "").trim().toLowerCase();
  return getDb().users.find((user) => user.email.toLowerCase() === needle) || null;
}
