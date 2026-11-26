"use strict";

/**
 * The five mandatory checklist items created at submission, per the approved
 * contract (POST /api/applications/{id}/submit) and PRD §5.
 *
 * NOTE: description copy is a working default (flagged in the Phase 3 report
 * for owner approval) — the contract requires the field but does not fix its
 * wording.
 */
const CHECKLIST_DEFINITIONS = [
  {
    type: "PAYSLIP",
    description: "Latest payslip showing employer name, pay period and net pay.",
  },
  {
    type: "BANK_STATEMENT",
    description: "Most recent bank statement covering a full month, showing the account holder name and balances.",
  },
  {
    type: "IDENTITY_PROOF",
    description: "Government-issued identity proof (e.g., passport or driver's licence).",
  },
  {
    type: "ADDRESS_PROOF",
    description: "Recent proof of address (e.g., utility bill or rental agreement).",
  },
  {
    type: "PURCHASE_AGREEMENT",
    description: "Signed purchase agreement for the property being purchased.",
  },
];

/** Human-readable stage names for notification copy (proposed, flagged for approval). */
const STAGE_LABELS = {
  APPLICATION_SUBMITTED: "Application Submitted",
  DOCUMENT_COLLECTION: "Document Collection",
  DOCUMENT_VERIFICATION: "Document Verification",
  VALUATION_BOOKED: "Valuation Booked",
  READY_FOR_BANK_ASSESSMENT: "Ready for Bank Assessment",
};

const NOTIFICATION_STAGE_CHANGED_TITLE = "Application stage updated";

module.exports = { CHECKLIST_DEFINITIONS, STAGE_LABELS, NOTIFICATION_STAGE_CHANGED_TITLE };
