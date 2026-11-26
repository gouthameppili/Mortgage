export const APPLICATION_STAGES = [
  "APPLICATION_SUBMITTED",
  "DOCUMENT_COLLECTION",
  "DOCUMENT_VERIFICATION",
  "VALUATION_BOOKED",
  "READY_FOR_BANK_ASSESSMENT",
];

export const STAGE_LABELS = {
  APPLICATION_SUBMITTED: "Application Submitted",
  DOCUMENT_COLLECTION: "Document Collection",
  DOCUMENT_VERIFICATION: "Document Verification",
  VALUATION_BOOKED: "Valuation Booked",
  READY_FOR_BANK_ASSESSMENT: "Ready for Bank Assessment",
};

export const STAGE_DESCRIPTIONS = {
  APPLICATION_SUBMITTED: "The applicant has successfully submitted the application.",
  DOCUMENT_COLLECTION: "Applicant uploads the mandatory documents.",
  DOCUMENT_VERIFICATION: "Documents verified; all mandatory items must be SATISFIED to enter.",
  VALUATION_BOOKED: "Valuation booked and scheduled by the processing team.",
  READY_FOR_BANK_ASSESSMENT: "Valuation completed; ready for the bank's own assessment (not an approval).",
};

export const BANK_ASSESSMENT_NOTE =
  "Ready for Bank Assessment means the application is ready for the bank's own assessment. It is not a loan approval.";

export function stageIndex(stage) {
  const index = APPLICATION_STAGES.indexOf(stage);
  return index === -1 ? -1 : index;
}
