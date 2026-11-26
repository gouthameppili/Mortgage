import { describe, it, expect } from "vitest";
import {
  normalizeName,
  extractLabeledNames,
  matchIdentity,
  parseDateLoose,
  parseAmount,
  applyPayslipRules,
  applyBankStatementRules,
  applyPresenceRules,
} from "../src/lib/validationRules.js";

function isoDaysAgo(days) {
  return new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
}

function field(value, present = true) {
  return { present, value, evidence: value ? `snippet: ${value}` : null };
}

describe("normalizeName (P8-D-05)", () => {
  it("trims, collapses internal spaces and compares case-insensitively", () => {
    expect(normalizeName("  Arjun \t Mehta ")).toBe("arjun mehta");
    expect(normalizeName("ARJUN MEHTA")).toBe("arjun mehta");
  });

  it("preserves punctuation and honorifics (no comma-flip, no stripping)", () => {
    expect(normalizeName("Mehta, Arjun")).toBe("mehta, arjun");
    expect(normalizeName("Dr. Arjun Mehta")).toBe("dr. arjun mehta");
    expect(normalizeName("Mehta, Arjun")).not.toBe(normalizeName("Arjun Mehta"));
  });
});

describe("extractLabeledNames", () => {
  it("finds employee/holder/name labels", () => {
    const text = [
      "Some header",
      "Employee: Arjun Mehta",
      "Account holder: Priya Nair",
      "Name : Karthik Reddy",
      "Unrelated: line",
    ].join("\n");
    expect(extractLabeledNames(text)).toEqual(["Arjun Mehta", "Priya Nair", "Karthik Reddy"]);
  });

  it("is bounded to the first few candidates", () => {
    const text = Array.from({ length: 10 }, (_, i) => `Employee: Person ${i}`).join("\n");
    expect(extractLabeledNames(text)).toHaveLength(5);
  });

  it("captures identity labels mid-line in docling table rows (defect fix)", () => {
    const text = [
      "Header line",
      "| Account Holder Name:  Vikramaditya Synthetic Sharma  Branch Name: Hyderabad Main (SYNTH-003)  Status: Active   |",
      "| Employee Name:  Arjun Mehta  Employee ID:  SYN-EMP-001  Designation:  Software Engineer   |",
    ].join("\n");
    expect(extractLabeledNames(text)).toContain("Vikramaditya Synthetic Sharma");
    expect(extractLabeledNames(text)).toContain("Arjun Mehta");
  });

  it("does not treat generic 'name' labels (e.g. Branch Name:) as identity candidates mid-line", () => {
    const text = "| Branch Name: Hyderabad Main Branch  Statement Date: 01-Nov-2026 |";
    expect(extractLabeledNames(text)).toEqual([]);
  });
});

describe("matchIdentity (deterministic, threshold-free, P8-D-05)", () => {
  it("MATCH on normalized exact labeled name", () => {
    expect(matchIdentity("Arjun Mehta", "Employee: Arjun Mehta\nEmployer: X").outcome).toBe("MATCH");
    expect(matchIdentity("Arjun  Mehta", "Employee: ARJUN MEHTA").outcome).toBe("MATCH");
  });

  it("MATCH via full-text presence when no labeled line exists", () => {
    expect(matchIdentity("Arjun Mehta", "This statement belongs to Arjun Mehta with balance 100").outcome).toBe(
      "MATCH"
    );
  });

  it("MISMATCH when first and last tokens clearly differ", () => {
    expect(matchIdentity("Arjun Mehta", "Account holder: Ravi Kumar").outcome).toBe("MISMATCH");
  });

  it("MISMATCH for comma-format names (P8-D-05: no comma-flip; punctuation preserved)", () => {
    // "Mehta, Arjun" does NOT normalize to "Arjun Mehta" under the approved
    // rules: both first and last tokens differ -> clear mismatch.
    expect(matchIdentity("Arjun Mehta", "Employee: Mehta, Arjun").outcome).toBe("MISMATCH");
  });

  it("MISMATCH detected from a docling table-row holder label (HVA-003 defect fix)", () => {
    const doclingRow =
      "| Account Holder Name:  Vikramaditya Synthetic Sharma  Branch Name: Hyderabad Main (SYNTH-003)   |";
    expect(matchIdentity("Karthik Reddy", doclingRow).outcome).toBe("MISMATCH");
  });

  it("AMBIGUOUS for partial names (initials, same surname)", () => {
    expect(matchIdentity("Arjun Mehta", "Account holder: A. Mehta").outcome).toBe("AMBIGUOUS");
    expect(matchIdentity("Arjun Mehta", "Employee: Mehta").outcome).toBe("AMBIGUOUS");
  });

  it("AMBIGUOUS when conflicting candidates exist", () => {
    const text = "Employee: Arjun Mehta\nAccount holder: Ravi Kumar";
    expect(matchIdentity("Arjun Mehta", text).outcome).toBe("AMBIGUOUS");
  });

  it("AMBIGUOUS when no name can be located", () => {
    expect(matchIdentity("Arjun Mehta", "No names anywhere in this text").outcome).toBe("AMBIGUOUS");
  });

  it("AMBIGUOUS when inputs are empty", () => {
    expect(matchIdentity("", "Employee: Arjun Mehta").outcome).toBe("AMBIGUOUS");
    expect(matchIdentity("Arjun Mehta", "   ").outcome).toBe("AMBIGUOUS");
  });
});

describe("parseDateLoose", () => {
  it("parses ISO, day-first numeric and textual dates", () => {
    expect(parseDateLoose("2026-09-30").getUTCMonth()).toBe(8);
    expect(parseDateLoose("30/09/2026").getUTCDate()).toBe(30);
    expect(parseDateLoose("01/09/2026").getUTCMonth()).toBe(8);
    expect(parseDateLoose("01 Sep 2026").getUTCMonth()).toBe(8);
  });

  it("parses hyphenated month-name dates (01-Aug-2026) common on Indian statements", () => {
    const parsed = parseDateLoose("01-Aug-2026");
    expect(parsed.getUTCMonth()).toBe(7);
    expect(parsed.getUTCDate()).toBe(1);
    expect(parseDateLoose("31-Oct-2026").getUTCMonth()).toBe(9);
  });

  it("interprets impossible day-first components as month-first", () => {
    expect(parseDateLoose("09/30/2026").getUTCDate()).toBe(30);
  });

  it("returns null for unparseable input without guessing", () => {
    expect(parseDateLoose("not a date")).toBeNull();
    expect(parseDateLoose("")).toBeNull();
    expect(parseDateLoose("2026-13-01")).toBeNull();
  });
});

describe("parseAmount", () => {
  it("parses plain, comma-separated and currency-prefixed amounts", () => {
    expect(parseAmount("78220.00")).toBe(78220);
    expect(parseAmount("INR 1,20,000.50")).toBe(120000.5);
    expect(parseAmount("85,000")).toBe(85000);
  });

  it("returns null when no number exists", () => {
    expect(parseAmount("n/a")).toBeNull();
    expect(parseAmount(null)).toBeNull();
  });
});

describe("applyPayslipRules (P8-D-03: exactly six mandatory items)", () => {
  const validFields = () => ({
    employee_name: field("Arjun Mehta"),
    employer_name: field("Meridian Technologies Pvt. Ltd."),
    salary_period_start: field(isoDaysAgo(40)),
    salary_period_end: field(isoDaysAgo(10)),
    gross_earnings: field("85000.00"),
    total_deductions: field("6780.00"),
    net_salary: field("78220.00"),
  });

  it("ACCEPTED when all six mandatory items are present, fresh and reconciling", () => {
    expect(applyPayslipRules(validFields()).outcome).toBe("ACCEPTED");
  });

  it("ACCEPTED when only a single pay date is shown (period OR pay date)", () => {
    const fields = validFields();
    delete fields.salary_period_start;
    delete fields.salary_period_end;
    fields.pay_date = field(isoDaysAgo(10));
    expect(applyPayslipRules(fields).outcome).toBe("ACCEPTED");
  });

  it("REJECTED when any of the six mandatory items is missing (decision #2)", () => {
    for (const key of ["employee_name", "employer_name", "gross_earnings", "total_deductions", "net_salary"]) {
      const fields = validFields();
      delete fields[key];
      const result = applyPayslipRules(fields);
      expect(result.outcome).toBe("REJECTED");
      expect(result.reason).toContain(key);
    }
  });

  it("REJECTED when neither a salary period nor a pay date is present", () => {
    const fields = validFields();
    delete fields.salary_period_start;
    delete fields.salary_period_end;
    const result = applyPayslipRules(fields);
    expect(result.outcome).toBe("REJECTED");
    expect(result.reason).toContain("salary_period_or_pay_date");
  });

  it("REJECTED when the pay period violates the 35-day freshness rule", () => {
    const fields = validFields();
    fields.salary_period_end = field(isoDaysAgo(40));
    fields.salary_period_start = field(isoDaysAgo(70));
    const result = applyPayslipRules(fields);
    expect(result.outcome).toBe("REJECTED");
    expect(result.reason).toContain("35 days");
  });

  it("EXCEPTION when dates are unparseable (never guess)", () => {
    const fields = validFields();
    fields.salary_period_end = field("someday");
    expect(applyPayslipRules(fields).outcome).toBe("EXCEPTION");
  });

  it("EXCEPTION when amounts are unparseable", () => {
    const fields = validFields();
    fields.net_salary = field("not-a-number");
    expect(applyPayslipRules(fields).outcome).toBe("EXCEPTION");
  });

  it("REJECTED when the core arithmetic does not reconcile (P8-D-03)", () => {
    const fields = validFields();
    fields.net_salary = field("70000.00"); // 85000 - 6780 != 70000
    const result = applyPayslipRules(fields);
    expect(result.outcome).toBe("REJECTED");
    expect(result.reason).toContain("do not reconcile");
  });

  it("ACCEPTED when optional breakdown fields are present and reconcile", () => {
    const fields = validFields();
    fields.basic_pay = field("34000.00");
    fields.hra = field("17000.00");
    fields.special_allowance = field("34000.00");
    fields.employee_pf = field("4080.00");
    fields.professional_tax = field("200.00");
    fields.tds = field("2500.00");
    expect(applyPayslipRules(fields).outcome).toBe("ACCEPTED");
  });

  it("REJECTED when ALL earnings breakdown components are present but disagree with gross", () => {
    const fields = validFields();
    fields.basic_pay = field("34000.00");
    fields.hra = field("17000.00");
    fields.special_allowance = field("30000.00"); // sum 81000 != 85000
    const result = applyPayslipRules(fields);
    expect(result.outcome).toBe("REJECTED");
    expect(result.reason).toContain("earnings breakdown");
  });

  it("REJECTED when ALL deduction breakdown components are present but disagree with total", () => {
    const fields = validFields();
    fields.employee_pf = field("4080.00");
    fields.professional_tax = field("200.00");
    fields.tds = field("1000.00"); // sum 5280 != 6780
    const result = applyPayslipRules(fields);
    expect(result.outcome).toBe("REJECTED");
    expect(result.reason).toContain("deductions breakdown");
  });

  it("missing optional breakdown fields never independently cause rejection", () => {
    // Only SOME components present (partial breakdown) -> reconciliation is
    // skipped, not guessed; the payslip stays ACCEPTED.
    const fields = validFields();
    fields.basic_pay = field("34000.00");
    expect(applyPayslipRules(fields).outcome).toBe("ACCEPTED");
  });
});

describe("applyBankStatementRules (D-11 + P8-D-04: no minimum duration)", () => {
  const validFields = () => ({
    statement_period_start: field(isoDaysAgo(35)),
    statement_period_end: field(isoDaysAgo(5)),
    opening_balance: field("1200.00"),
    closing_balance: field("1450.00"),
  });
  const match = { outcome: "MATCH", reason: "ok" };

  it("ACCEPTED for a fresh statement with matching holder and required balances", () => {
    expect(applyBankStatementRules(validFields(), match).outcome).toBe("ACCEPTED");
  });

  it("ACCEPTED for a short fresh period (P8-D-04: no 28/30/60/90-day minimum)", () => {
    const fields = validFields();
    fields.statement_period_start = field(isoDaysAgo(8));
    fields.statement_period_end = field(isoDaysAgo(5));
    expect(applyBankStatementRules(fields, match).outcome).toBe("ACCEPTED");
  });

  it("REJECTED on clear holder mismatch", () => {
    const result = applyBankStatementRules(validFields(), { outcome: "MISMATCH", reason: "clearly differs" });
    expect(result.outcome).toBe("REJECTED");
  });

  it("EXCEPTION on ambiguous holder identity", () => {
    const result = applyBankStatementRules(validFields(), { outcome: "AMBIGUOUS", reason: "unclear" });
    expect(result.outcome).toBe("EXCEPTION");
  });

  it("REJECTED when the statement is older than the freshness window", () => {
    const fields = validFields();
    fields.statement_period_end = field(isoDaysAgo(50));
    fields.statement_period_start = field(isoDaysAgo(80));
    const result = applyBankStatementRules(fields, match);
    expect(result.outcome).toBe("REJECTED");
    expect(result.reason).toContain("35 days");
  });

  it("REJECTED when required fields are missing", () => {
    const fields = validFields();
    delete fields.closing_balance;
    const result = applyBankStatementRules(fields, match);
    expect(result.outcome).toBe("REJECTED");
    expect(result.reason).toContain("closing_balance");
  });
});

describe("applyPresenceRules (approved decision #5: presence only)", () => {
  it("ACCEPTED without field-level rules", () => {
    const result = applyPresenceRules("IDENTITY_PROOF");
    expect(result.outcome).toBe("ACCEPTED");
    expect(Object.keys(result)).not.toContain("missingFields");
  });
});
