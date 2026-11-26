export const CHECKLIST_TYPES = [
  "PAYSLIP",
  "BANK_STATEMENT",
  "IDENTITY_PROOF",
  "ADDRESS_PROOF",
  "PURCHASE_AGREEMENT",
];

export const CHECKLIST_TYPE_LABELS = {
  PAYSLIP: "Payslip",
  BANK_STATEMENT: "Bank Statement",
  IDENTITY_PROOF: "Identity Proof",
  ADDRESS_PROOF: "Address Proof",
  PURCHASE_AGREEMENT: "Purchase Agreement",
};

export const CHECKLIST_TYPE_DESCRIPTIONS = {
  PAYSLIP: "Latest payslip showing employer name, pay period and net pay.",
  BANK_STATEMENT:
    "Most recent bank statement covering a full month, showing the account holder name and balances.",
  IDENTITY_PROOF: "Government-issued identity proof (e.g., passport or driver's licence).",
  ADDRESS_PROOF: "Recent proof of address (e.g., utility bill or rental agreement).",
  PURCHASE_AGREEMENT: "Signed purchase agreement for the property being purchased.",
};

export const PROPERTY_TYPES = [
  "APARTMENT",
  "INDEPENDENT_HOUSE",
  "VILLA",
  "PLOT",
  "OTHER",
];

export const PROPERTY_TYPE_LABELS = {
  APARTMENT: "Apartment",
  INDEPENDENT_HOUSE: "Independent House",
  VILLA: "Villa",
  PLOT: "Plot",
  OTHER: "Other",
};
