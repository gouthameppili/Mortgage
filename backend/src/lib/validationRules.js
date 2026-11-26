"use strict";

/**
 * Approved validation rules — deterministic only (decision log D-11 as
 * approved working defaults + Phase 4 approvals #2-#5 + Phase 8 rulings
 * P8-D-03/P8-D-04/P8-D-05). The LLM never applies these rules and never
 * decides outcomes; this module is the single authority the backend uses for
 * the final decision.
 *
 * No financial thresholds (salary/LTV/balance minimums), employment-duration
 * rules or numeric confidence/similarity thresholds exist anywhere here:
 * identity matching is threshold-free by design, and per P8-D-04 there is NO
 * minimum bank-statement duration rule (28/30/60/90 days) — only the approved
 * 35-day freshness rule.
 */

const PAYSLIP_FRESHNESS_DAYS = 35; // D-11: pay period within the last 35 days
const STATEMENT_FRESHNESS_DAYS = 35; // D-11: statement period ending within the last 35 days

const IDENTITY_CHECK_TYPES = new Set(["PAYSLIP", "BANK_STATEMENT"]); // C-13: payslip + bank statement only

const TYPE_LABELS = {
  PAYSLIP: "payslip",
  BANK_STATEMENT: "bank statement",
  IDENTITY_PROOF: "identity proof",
  ADDRESS_PROOF: "address proof",
  PURCHASE_AGREEMENT: "purchase agreement",
};

/**
 * Mandatory business fields per checklist type (P8-D-03: payslip has exactly
 * six mandatory items; the "salary period or pay date" item is satisfied by
 * the salary_period_start+salary_period_end pair OR a single pay_date).
 */
const REQUIRED_FIELDS = {
  PAYSLIP: [
    "employee_name",
    "employer_name",
    "salary_period_or_pay_date",
    "gross_earnings",
    "total_deductions",
    "net_salary",
  ],
  BANK_STATEMENT: [
    "statement_period_start",
    "statement_period_end",
    "opening_balance",
    "closing_balance",
  ],
  IDENTITY_PROOF: [],
  ADDRESS_PROOF: [],
  PURCHASE_AGREEMENT: [],
};

/** Optional payslip breakdown fields (P8-D-03): used for reconciliation when
 * available; never independently cause rejection. */
const PAYSLIP_OPTIONAL_FIELDS = {
  earnings: ["basic_pay", "hra", "special_allowance"],
  deductions: ["employee_pf", "professional_tax", "tds"],
};

// Equality window for the approved reconciliation arithmetic (float parsing
// tolerance only — not a business threshold).
const AMOUNT_EQUALITY_EPSILON = 0.005;

// ---------------------------------------------------------------------------
// Identity matching (P8-D-05) — deterministic, threshold-free:
// MATCH | MISMATCH | AMBIGUOUS. Normalization: trim, collapse repeated
// internal spaces, compare case-insensitively; punctuation and honorifics are
// PRESERVED; no comma-flip transformations; no fuzzy matching. Uncertain
// cases are always AMBIGUOUS and map to EXCEPTION in the decision step.
// ---------------------------------------------------------------------------

function normalizeName(value) {
  if (!value) return "";
  return String(value)
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

const NAME_LABEL_PATTERN = /^(?:\s*(?:employee(?:\s*name)?|account\s*holder(?:\s*name)?|name)\s*[:\-]\s*)(.+)$/i;

// Docling renders table rows as one long "|"-joined line, so identity labels
// often appear MID-line ("| Account Holder Name:  X  Branch Name: ...").
// Scan for the two APPROVED identity labels anywhere in a line and capture
// the value up to the next column/cell gap (2+ spaces, a pipe or line end).
// Plain "name:" stays line-anchored only — it is too generic to scan
// globally (e.g. "Branch Name:" would poison the candidates).
const MID_LINE_NAME_LABEL_PATTERN =
  /\b(?:employee(?:\s*name)?|account\s*holder(?:\s*name)?)\s*[:\-]\s*([^\n|]*?)(?=\s{2,}|\||$)/gi;

function extractLabeledNames(text) {
  const candidates = [];
  for (const line of String(text || "").split(/\r?\n/)) {
    const match = line.match(NAME_LABEL_PATTERN);
    if (match && match[1].trim()) candidates.push(match[1].trim());
  }
  for (const match of String(text || "").matchAll(MID_LINE_NAME_LABEL_PATTERN)) {
    if (match[1] && match[1].trim()) candidates.push(match[1].trim());
  }
  return candidates.slice(0, 5); // bound: first few labeled candidates only
}

function matchIdentity(applicantName, documentText) {
  const applicant = normalizeName(applicantName);
  if (!applicant) {
    return { outcome: "AMBIGUOUS", reason: "Application holder name is not available for identity matching" };
  }
  const text = String(documentText || "");
  if (!text.trim()) {
    return { outcome: "AMBIGUOUS", reason: "No document text is available for identity matching" };
  }

  const applicantTokens = applicant.split(" ");
  let sawCandidate = false;
  let sawMatch = false;
  let sawMismatch = false;

  for (const candidateRaw of extractLabeledNames(text)) {
    const candidate = normalizeName(candidateRaw);
    if (!candidate) continue;
    sawCandidate = true;
    if (candidate === applicant) {
      sawMatch = true;
      continue;
    }
    const candidateTokens = candidate.split(" ");
    const firstDifferent = candidateTokens[0] !== applicantTokens[0];
    const lastDifferent =
      candidateTokens[candidateTokens.length - 1] !== applicantTokens[applicantTokens.length - 1];
    // Documented MISMATCH rule (approved Phase 4 decision #3): both the first
    // and the last name token differ from the application holder's name.
    if (firstDifferent && lastDifferent) sawMismatch = true;
  }

  if (sawMatch && !sawMismatch) {
    return { outcome: "MATCH", reason: "The name on the document matches the application holder" };
  }
  if (sawMismatch && !sawMatch) {
    return { outcome: "MISMATCH", reason: "The name on the document clearly differs from the application holder" };
  }
  if (sawMismatch && sawMatch) {
    return { outcome: "AMBIGUOUS", reason: "The document contains conflicting name information" };
  }
  if (sawCandidate) {
    return { outcome: "AMBIGUOUS", reason: "The name on the document could not be matched unambiguously" };
  }

  // No labeled name lines: fall back to full-text presence of the full name.
  if (text.toLowerCase().includes(applicant)) {
    return { outcome: "MATCH", reason: "The name on the document matches the application holder" };
  }
  return { outcome: "AMBIGUOUS", reason: "No name could be located on the document for identity matching" };
}

// ---------------------------------------------------------------------------
// Loose value parsing (deterministic; unparseable values are reported, never
// guessed).
// ---------------------------------------------------------------------------

const MONTHS = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
  jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
};

function safeUtcDate(year, month, day) {
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return null;
  }
  return date;
}

function parseDateLoose(value) {
  if (!value) return null;
  const text = String(value).trim();

  let match = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); // ISO YYYY-MM-DD
  if (match) return safeUtcDate(Number(match[1]), Number(match[2]), Number(match[3]));

  match = text.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/); // numeric D/M/Y
  if (match) {
    let day = Number(match[1]);
    let month = Number(match[2]);
    // Indian documents are day-first; if the month component is impossible
    // (>12), interpret month-first instead. Deterministic and documented.
    if (month > 12 && day <= 12) {
      [day, month] = [month, day];
    }
    return safeUtcDate(Number(match[3]), month, day);
  }

  match = text.match(/^(\d{1,2})[\s\-]+([A-Za-z]{3,})\.?[\s\-]+(\d{4})/); // 01 Sep 2026 / 01-Sep-2026
  if (match) {
    const month = MONTHS[match[2].slice(0, 3).toLowerCase()];
    if (month !== undefined) return safeUtcDate(Number(match[3]), month + 1, Number(match[1]));
  }

  return null;
}

function parseAmount(value) {
  if (value === null || value === undefined) return null;
  const match = String(value).replace(/,/g, "").match(/-?\d+(?:\.\d+)?/);
  if (!match) return null;
  const amount = Number(match[0]);
  return Number.isFinite(amount) ? amount : null;
}

function daysBetween(from, to) {
  return Math.floor((to.getTime() - from.getTime()) / 86_400_000);
}

// ---------------------------------------------------------------------------
// D-11 rule application per document type. Outcomes: ACCEPTED | REJECTED |
// EXCEPTION + reason. Missing/incomplete required fields are deterministic
// failures (REJECTED + item ACTION_REQUIRED), never extraction exceptions
// (approved Phase 4 decision #2).
// ---------------------------------------------------------------------------

function missingFieldsResult(type, fields) {
  const missing = REQUIRED_FIELDS[type].filter((field) => !fields[field] || fields[field].present !== true);
  if (missing.length === 0) return null;
  return {
    outcome: "REJECTED",
    reason: `Required information is missing on this ${TYPE_LABELS[type]}: ${missing.join(", ")}.`,
    missingFields: missing,
  };
}

function amountsEqual(a, b) {
  return Math.abs(a - b) <= AMOUNT_EQUALITY_EPSILON;
}

/** The mandatory "salary period or pay date" item (P8-D-03 #3): satisfied by
 * the salary_period_start+salary_period_end pair OR a single pay_date. */
function payslipPeriodPresent(fields) {
  return (
    (fields.salary_period_start && fields.salary_period_start.present === true &&
      fields.salary_period_end && fields.salary_period_end.present === true) ||
    (fields.pay_date && fields.pay_date.present === true)
  );
}

function payslipMissingItems(fields) {
  const missing = [];
  for (const item of ["employee_name", "employer_name", "gross_earnings", "total_deductions", "net_salary"]) {
    if (!fields[item] || fields[item].present !== true) missing.push(item);
  }
  if (!payslipPeriodPresent(fields)) missing.push("salary_period_or_pay_date");
  return missing;
}

/**
 * Reconciles the approved core arithmetic (P8-D-03):
 * Gross Earnings - Total Deductions = Net Salary. When the optional breakdown
 * components are ALL available on one side, they are also reconciled against
 * their total. Missing optional breakdown fields never cause rejection.
 */
function payslipReconciliation(fields) {
  const gross = parseAmount(fields.gross_earnings.value);
  const deductions = parseAmount(fields.total_deductions.value);
  const net = parseAmount(fields.net_salary.value);
  if (gross !== null && deductions !== null && net !== null && !amountsEqual(gross - deductions, net)) {
    return `The payslip amounts do not reconcile (gross earnings minus total deductions must equal the net salary payable).`;
  }

  const earningsParts = PAYSLIP_OPTIONAL_FIELDS.earnings
    .map((key) => (fields[key] && fields[key].present === true ? parseAmount(fields[key].value) : null));
  if (gross !== null && earningsParts.every((part) => part !== null) &&
      !amountsEqual(earningsParts.reduce((sum, part) => sum + part, 0), gross)) {
    return `The payslip earnings breakdown does not reconcile with the gross earnings.`;
  }

  const deductionParts = PAYSLIP_OPTIONAL_FIELDS.deductions
    .map((key) => (fields[key] && fields[key].present === true ? parseAmount(fields[key].value) : null));
  if (deductions !== null && deductionParts.every((part) => part !== null) &&
      !amountsEqual(deductionParts.reduce((sum, part) => sum + part, 0), deductions)) {
    return `The payslip deductions breakdown does not reconcile with the total deductions.`;
  }

  return null;
}

function applyPayslipRules(fields, { now = new Date() } = {}) {
  const missing = payslipMissingItems(fields);
  if (missing.length > 0) {
    return {
      outcome: "REJECTED",
      reason: `Required information is missing on this payslip: ${missing.join(", ")}.`,
      missingFields: missing,
    };
  }

  // Freshness uses the period end when a period is shown, otherwise the pay date.
  const end = parseDateLoose(fields.salary_period_end?.present === true ? fields.salary_period_end.value : null) ||
    parseDateLoose(fields.pay_date?.present === true ? fields.pay_date.value : null);
  if (!end) {
    return {
      outcome: "EXCEPTION",
      reason: "The pay period or pay date on this payslip could not be interpreted unambiguously; officer review is required.",
    };
  }
  if (fields.salary_period_start?.present === true) {
    const start = parseDateLoose(fields.salary_period_start.value);
    if (!start || start.getTime() > end.getTime()) {
      return {
        outcome: "EXCEPTION",
        reason: "The pay period on this payslip could not be interpreted unambiguously; officer review is required.",
      };
    }
  }

  const ageDays = daysBetween(end, now);
  if (ageDays > PAYSLIP_FRESHNESS_DAYS) {
    return {
      outcome: "REJECTED",
      reason: `The payslip pay period ended ${ageDays} days ago; a payslip within the last ${PAYSLIP_FRESHNESS_DAYS} days is required.`,
    };
  }

  if (
    parseAmount(fields.gross_earnings.value) === null ||
    parseAmount(fields.total_deductions.value) === null ||
    parseAmount(fields.net_salary.value) === null
  ) {
    return {
      outcome: "EXCEPTION",
      reason: "The pay amounts on this payslip could not be interpreted unambiguously; officer review is required.",
    };
  }

  const reconciliationProblem = payslipReconciliation(fields);
  if (reconciliationProblem) {
    return { outcome: "REJECTED", reason: reconciliationProblem };
  }

  return { outcome: "ACCEPTED", reason: "The payslip contains the required information and is within the accepted period." };
}

function applyBankStatementRules(fields, identity, { now = new Date() } = {}) {
  if (identity.outcome === "MISMATCH") {
    return { outcome: "REJECTED", reason: `${identity.reason} A statement in the application holder's name is required.` };
  }

  // Missing mandatory fields are deterministic failures (approved decision #2)
  // and take precedence over an ambiguous identity result.
  const missing = missingFieldsResult("BANK_STATEMENT", fields);
  if (missing) return missing;

  if (identity.outcome === "AMBIGUOUS") {
    return {
      outcome: "EXCEPTION",
      reason: `${identity.reason} Officer review is required.`,
    };
  }

  const start = parseDateLoose(fields.statement_period_start.value);
  const end = parseDateLoose(fields.statement_period_end.value);
  if (!start || !end || end.getTime() < start.getTime()) {
    return {
      outcome: "EXCEPTION",
      reason: "The statement period could not be interpreted unambiguously; officer review is required.",
    };
  }

  // P8-D-04: there is NO minimum statement-duration rule (28/30/60/90 days).
  // Only the approved D-11 freshness rule applies to the period end.
  const ageDays = daysBetween(end, now);
  if (ageDays > STATEMENT_FRESHNESS_DAYS) {
    return {
      outcome: "REJECTED",
      reason: `The bank statement period ended ${ageDays} days ago; a statement ending within the last ${STATEMENT_FRESHNESS_DAYS} days is required.`,
    };
  }

  if (parseAmount(fields.opening_balance.value) === null || parseAmount(fields.closing_balance.value) === null) {
    return {
      outcome: "EXCEPTION",
      reason: "The statement balances could not be interpreted unambiguously; officer review is required.",
    };
  }

  return {
    outcome: "ACCEPTED",
    reason: "The bank statement contains the required information and covers an accepted period.",
  };
}

/**
 * Presence checks only for IDENTITY_PROOF / ADDRESS_PROOF / PURCHASE_AGREEMENT
 * (approved Phase 4 decision #5): correct document-type classification and
 * non-empty usable extracted content. No additional field-level rules.
 */
function applyPresenceRules(requiredType) {
  // Extraction status OK (non-empty usable content) is verified by the caller;
  // the type match is verified by the caller before dispatching here.
  return {
    outcome: "ACCEPTED",
    reason: `The uploaded ${TYPE_LABELS[requiredType]} was recognised and contains readable content.`,
  };
}

module.exports = {
  PAYSLIP_FRESHNESS_DAYS,
  STATEMENT_FRESHNESS_DAYS,
  PAYSLIP_OPTIONAL_FIELDS,
  IDENTITY_CHECK_TYPES,
  TYPE_LABELS,
  REQUIRED_FIELDS,
  normalizeName,
  extractLabeledNames,
  matchIdentity,
  parseDateLoose,
  parseAmount,
  daysBetween,
  applyPayslipRules,
  applyBankStatementRules,
  applyPresenceRules,
};
