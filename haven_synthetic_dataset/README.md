# Haven synthetic dataset package — v1.0 draft

This package is the canonical fictional data specification for the Haven capstone.

## Contents
- `master/applicants.json`: six canonical applicant profiles, salary arithmetic, fictional bank and property details.
- `master/staff.json`: two officers and two processors.
- `master/applications.json`: six application scenarios.
- `master/document-manifest.json`: 30 base fixtures plus four variants.
- `golden-tests/test-cases.json`: 15 test objectives.
- `golden-tests/expected-outcomes.json`: grounded expectations and unresolved rule dependencies.
- `knowledge-base/mortgage-reference/README.md`: proposed KB topics.

## Non-negotiable constraints
1. Do not change approved ERD, API, HLD, LLD, business rules or architecture to fit this dataset.
2. OpenCode must inspect actual Prisma schema, storage conventions and seed implementation before integration.
3. Do not hard-code officer assignments; use existing least-loaded assignment logic.
4. Do not mark a document SATISFIED merely because it exists or was uploaded.
5. HVA-002 has two initial uploads; three documents are withheld and remain PENDING.
6. Keep every upload attempt and apply existing latest-document/stale-review logic.
7. Every PDF page must visibly say `SYNTHETIC — NOT A VALID DOCUMENT`.
8. No actual Aadhaar/PAN numbers, bank details, real signatures, logos, seals or real applicant records.
9. Postal code `000000`, account references and IFSC-like values are obvious unusable placeholders.
10. Salary arithmetic is illustrative, not statutory payroll/tax advice.
11. Do not invent financial thresholds or validation mappings absent from approved requirements.

## Generation sequence
Generate HVA-001's five digital PDFs as a pilot. Compare all fields with the canonical applicant record and manifest; verify arithmetic, PDF readability, native text extraction, layout and watermark. Wait for review before generating the rest.

## Counts
6 applicants | 4 staff | 6 applications | 30 base fixtures | 4 variants | 15 test objectives | 5–8 KB references planned (not generated).
