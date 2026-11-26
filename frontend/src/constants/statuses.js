export const APPLICATION_STATUSES = ["DRAFT", "ACTIVE", "ON_HOLD", "WITHDRAWN"];

export const APPLICATION_STATUS_LABELS = {
  DRAFT: "Draft",
  ACTIVE: "Active",
  ON_HOLD: "On hold",
  WITHDRAWN: "Withdrawn",
};

export const CHECKLIST_STATUSES = ["PENDING", "SATISFIED", "ACTION_REQUIRED", "EXCEPTION"];

export const CHECKLIST_STATUS_LABELS = {
  PENDING: "Pending",
  SATISFIED: "Satisfied",
  ACTION_REQUIRED: "Action required",
  EXCEPTION: "Exception",
};

export const CHECKLIST_STATUS_HELP = {
  PENDING: "No document has been uploaded for this item yet.",
  SATISFIED: "The latest document passed all applicable validation checks.",
  ACTION_REQUIRED:
    "The latest document was rejected. Read the reason and upload a corrected document.",
  EXCEPTION:
    "The latest document could not be validated automatically and is waiting for the assigned mortgage officer's review. This is not a rejection.",
};

export const VALIDATION_RESULTS = ["ACCEPTED", "REJECTED", "EXCEPTION"];

export const VALIDATION_RESULT_LABELS = {
  ACCEPTED: "Accepted",
  REJECTED: "Rejected",
  EXCEPTION: "Exception",
};

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export const OFFICER_DECISIONS = ["SATISFIED", "ACTION_REQUIRED"];

export const OFFICER_DECISION_LABELS = {
  SATISFIED: "Satisfied",
  ACTION_REQUIRED: "Action required",
};
