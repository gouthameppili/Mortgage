# PRD — BNK-07 · Mortgage Application Tracker & Document Copilot (Haven)

**Version:** 1.0 · Capstone Phase 1 · Banking / Mortgage Lending
**Source of truth:** approved PRD v1.0 (`../docs/PRD - BNK-07 Mortgage Application Tracker & Document Copilot (5).docx`), restated here as the working PRD. Discovery + approved decisions: `../docs/DISCOVERY_REPORT.md`, `../docs/REQUIREMENTS_DECISION_LOG.md`.

## 0. Domain context
A mortgage is a long, document-heavy process that moves through fixed stages: application, document collection, verification, property valuation, then the bank's own assessment. Applicants rarely know which stage they are in or which documents are still missing, so they keep contacting the bank to ask. Haven shows the stage and outstanding items, checks uploaded documents against a checklist, and answers "where are we?" from the application's real data, never by guessing.

## 1. Problem statement
Applicants don't know their current stage, which documents are outstanding, or why an upload was wrong. They upload the wrong or incomplete documents and then call or email staff for updates. This hurts applicants (anxiety, delays) and the bank (repeat contacts, manual document checking, no single view of stuck applications). Haven gives applicants self-service visibility, catches bad documents at upload time, and gives officers one list of applications that need attention.

## 2. Target users
| Role | Responsibilities | Key restrictions |
|---|---|---|
| Applicant (primary) | Create and submit applications; view own applications, stages, statuses, checklists; upload/re-upload eligible documents; view AI validation results and rejection explanations; use the status copilot; view notifications | Sees only own applications; cannot change stages, mark documents verified, or make manual review decisions |
| Mortgage Officer | View assigned applications; monitor progress and outstanding documents; inspect uploaded documents and AI validation results; resolve EXCEPTION items by manual review (SATISFIED or ACTION_REQUIRED) with a mandatory written reason, recording officer ID, decision and timestamp | Sees and reviews only assigned applications; cannot override a clear AI REJECTED result, edit application fields, advance stages, or make underwriting decisions |
| Processing Team | In the MVP, view all ACTIVE applications; initiate permitted stage transitions, which the backend validates | Cannot bypass transition rules, make underwriting decisions, disburse funds, or act as an officer in a manual review |

*The Officer/Processor split is the PRD author's proposal, approved in the decision log (D-02).*

## 3. Goals & success metrics (given)
| Metric | How we measure it |
|---|---|
| Document-validation accuracy | Golden set of 6–10 synthetic PDFs: classification correctness, false-accept rate, false-reject rate, correct EXCEPTION handling |
| Copilot answer correctness vs. real status | Question set checked against live DB state: no fabricated stage or status, correct handling of missing data |
| Reduction in "where are we" contacts | Proxy: applicant can find stage, outstanding documents and rejection reasons without staff (acceptance scenarios 1, 3, 5) |

Numeric targets are set after the first golden-set run, not guessed now.

## 4. Scope — prioritised (MoSCoW + RICE, from approved PRD)
| Requirement | MoSCoW | RICE | When |
|---|---|---|---|
| Application tracker with 5 ordered stages | Must | 27 | Now |
| Create and submit application (DRAFT→ACTIVE, checklist generated) | Must | 27 | Now |
| Rejection with actionable explanation | Must | 25.6 | Now |
| Auth, RBAC, application-level access control | Must | 20 | Now |
| Document checklist + PDF upload | Must | 20 | Now |
| In-app notifications (stage change, viewable, mark as read) | Must | 18 | Now |
| Persistent copilot conversation | Must | 16.2 | Now |
| PII masking (Presidio) before LLM | Must | 12.8 | Now |
| Evaluation: golden set + injection and security tests | Must | 10.7 | Now |
| Officer blockers dashboard + document inspection | Must | 7.2 | Now |
| Processor stage progression + stage history | Must | 7.2 | Now |
| Grounded status copilot (live data + knowledge base) | Must | 6.3 | Now |
| AI document classification + completeness check | Must | 5.6 | Now |
| Officer resolution of EXCEPTION items (reason + audit) | Must | 2.8 | Now |
| OCR fallback, minimal (text → OCR → EXCEPTION) | Must | 1.8 | Now |
| Conversation summarization | Could | 0.9 | Later |
| OpenTelemetry tracing dashboards | Could | 0.7 | Later |
| Underwriting, approval/rejection, disbursement, email/SMS, messaging, fraud checks, officer override of clear REJECTED | Won't | n/a | Not planned |

MoSCoW decides what must exist; where the two disagree (AI items, OCR, officer exception resolution), MoSCoW wins.

## 5. The honest MVP
- **Demo data:** ≥2 synthetic applicants, 1 officer, 1 processor, 3 applications at different stages/checklist states; officer holds several of them (isolation, dashboard, copilot states).
- **Checklist:** fixed illustrative 5-item mandatory list (payslip, bank statement, identity proof, address proof, purchase agreement), generated at submission.
- **Validation depth:** full only for payslip and bank statement (type, identity consistency, period, required fields); other three get type classification + presence checks.
- **Identity matching:** backend-only, payslip + bank statement.
- **OCR, minimal:** text extraction first; OCR if empty/unusable; if OCR fails → EXCEPTION + re-upload request; ≥1 scanned test PDF.
- **Privacy:** after backend identity check, Presidio masks relevant PII; only minimum masked content + validation context goes to the LLM.
- **Authority:** backend applies ACCEPTED/REJECTED/EXCEPTION, updates records, enforces stage transitions. LLM never writes to the DB or advances an application.
- **Re-uploads:** latest validated attempt decides item status; re-upload allowed while PENDING/ACTION_REQUIRED/EXCEPTION; SATISFIED locked.
- **Copilot:** application answers from live SQLite state; general mortgage answers from a small Chroma knowledge base with sources shown.
- **Officer view:** dashboard + application detail (checklists, documents, AI results); needs-attention when any mandatory item is ACTION_REQUIRED/EXCEPTION or status is ON_HOLD; no editing or stage advancement.
- **Officer exception review:** EXCEPTION items only, assigned officer only, mandatory reason, audited; no override of clear REJECTED; manual decision never advances a stage by itself.
- **Data model:** review metadata on ChecklistItem (reviewedBy, reviewedAt, reviewReason, reviewDecision).
- **Stages:** 1 Application Submitted → 2 Document Collection (auto after submission) → 3 Document Verification (processor; only when all mandatory items SATISFIED) → 4 Valuation Booked (processor confirms readiness + records booking) → 5 Ready for Bank Assessment (processor records valuation completed). **Stage 5 does not mean approval.**
- **Status:** DRAFT / ACTIVE / ON_HOLD / WITHDRAWN; only DRAFT→ACTIVE is implemented in the MVP.
- **MVP exclusions:** no override of clear REJECTED, no conversation summarization, no tracing dashboards, no extra dashboard filters.

## 6. User stories + acceptance criteria
See `USER_STORIES.md` (US-01 … US-13, each with testable acceptance criteria; tracked as GitHub issues, commits reference IDs).

## 7. Assumptions, risks, open questions
Resolved per `../docs/REQUIREMENTS_DECISION_LOG.md` (D-01 … D-15). Working defaults approved for: confidence thresholds (calibrated on golden set), payslip/bank-statement required fields and date windows, upload size (10 MB), officer assignment, valuation record fields, JWT lifetime (8h), KB corpus, copilot audience.

## 8. Out of scope (for this sprint)
- Underwriting decisions · funds disbursement
- Loan approval/rejection incl. approval predictions
- Email and SMS notifications · applicant–officer messaging
- Officer override/correction of clear AI REJECTED results
- Document authenticity verification or fraud detection (name matching is a consistency check only)
