# User Stories — Haven (BNK-07)

From approved PRD v1.0 §6. Each story becomes a GitHub issue; every commit references its ID.

## US-01 Authentication and access control
As a user, I want to register or log in securely, so that I only reach the screens and data my role allows.
- [ ] Passwords are stored hashed; private endpoints need a valid JWT.
- [ ] Permissions are enforced by the backend, not only by hiding UI elements.
- [ ] An applicant requesting another applicant's application or document is denied; an officer can open only assigned applications.
- [ ] Officer and processor accounts are seeded; public registration cannot create privileged roles.

## US-02 Create and submit an application
As an applicant, I want to create and submit a mortgage application, so that my request enters the workflow.
- [ ] I can enter the property address, property type, estimated value and requested loan amount.
- [ ] Submission fails with a clear message if a required field is missing.
- [ ] Submission changes the status from DRAFT to ACTIVE, generates the five mandatory checklist items and moves the application into Document Collection.

## US-03 Application tracking
As an applicant, I want to see my current stage and status, so that I know where I stand without contacting the bank.
- [ ] After login I see only my own applications, each with stage and status.
- [ ] The stage tracker shows all five stages with the current one marked.

## US-04 Document checklist
As an applicant, I want to see the required-document checklist, so that I know what is still outstanding.
- [ ] Every mandatory item shows PENDING, SATISFIED, ACTION_REQUIRED or EXCEPTION.
- [ ] The count of outstanding mandatory items is visible.

## US-05 Document upload
As an applicant, I want to upload a PDF against a checklist item, so that I can complete my requirements.
- [ ] Non-PDFs, wrong file signatures and files over the size limit are rejected with a clear message.
- [ ] Each upload creates a separate Document record; the latest validated attempt decides the item's status.
- [ ] I can re-upload while an item is PENDING, ACTION_REQUIRED or EXCEPTION; a SATISFIED item is locked.

## US-06 AI document validation
As an applicant, I want my upload checked automatically, so that I get a useful result in one step.
- [ ] Normal extraction runs first; OCR runs only when text is empty or unusable; if OCR fails the result is EXCEPTION.
- [ ] The backend does the identity check, Presidio masks relevant PII, and the LLM returns a schema-valid result that the backend validates and applies.
- [ ] A valid payslip or bank statement marks its checklist item SATISFIED only after all applicable validation checks pass; an AI failure or timeout never does.
- [ ] Unmasked extracted content and direct PII are not sent to the LLM or written to logs; only the minimum masked content and validation context may be sent.

## US-07 Incorrect document feedback
As an applicant, I want a clear reason when a document is wrong or incomplete, so that I can fix it.
- [ ] A bank statement in the payslip slot is REJECTED, the item shows ACTION_REQUIRED, and the reason says what document is expected.
- [ ] A clear name mismatch is REJECTED; an ambiguous or unreadable file becomes EXCEPTION, not a guess, and is left for the assigned officer's manual review.
- [ ] A rejected document does not change the stage.

## US-08 Status copilot
As an applicant, I want to ask about my application and get accurate answers without waiting for staff.
- [ ] Stage and pending-document answers match the live database at the time of the question.
- [ ] If information is unavailable, the copilot says so instead of inventing it.
- [ ] It never predicts approval, makes underwriting statements or reveals another applicant's information, and it resists prompt injection.
- [ ] General mortgage answers show their knowledge-base sources.

## US-09 Persistent copilot conversation
As an applicant, I want my chat to survive a page refresh, so that I don't lose it.
- [ ] Earlier messages are still shown after a refresh.
- [ ] Only recent messages are sent as context, current state is fetched from the database for every question, and history is never the source of truth.

## US-10 Officer dashboard and exception review
As a mortgage officer, I want to monitor my assigned applications, inspect document-validation results and resolve validation exceptions, so that I can help unblock applications.
- [ ] The dashboard displays application ID, applicant name, stage, status, outstanding mandatory-document count and needs-attention flag.
- [ ] I can open assigned applications and inspect their checklists and uploaded documents.
- [ ] Documents with EXCEPTION status can be manually reviewed by the assigned officer.
- [ ] I can mark an exception SATISFIED or ACTION_REQUIRED, with a mandatory review reason.
- [ ] Every manual decision is recorded with the reviewing officer, decision, reason and timestamp, so it can be audited.
- [ ] I cannot manually override a clear AI REJECTED result in the MVP.
- [ ] I cannot advance application stages, and a manual decision never advances the stage by itself.
- [ ] I cannot access applications that are not assigned to me.
- [ ] Only the assigned officer can resolve an exception; applicants cannot, and processing team members cannot act as an officer in a review. The backend enforces all of this.

## US-11 Processing stage updates
As a processing team member, I want to advance an eligible application, so that the workflow progresses.
- [ ] Document Collection → Document Verification only when all mandatory items are SATISFIED.
- [ ] Document Verification → Valuation Booked only when a processor confirms readiness and records the valuation booking.
- [ ] Valuation Booked → Ready for Bank Assessment only when a processor records the valuation as completed.
- [ ] A refused transition leaves the application unchanged; every successful one writes a StageHistory record.
- [ ] Applicants, officers and the AI cannot trigger a transition.

## US-12 Notifications
As an applicant, I want to be told when my stage changes, so that I don't have to keep checking.
- [ ] Every successful transition creates an unread in-app notification for the applicant.
- [ ] I can view my notifications and mark them as read.

## US-13 Evaluation and security testing
As a reviewer, I want measured evidence that the AI and security controls work, so that I can trust the results.
- [ ] A golden set of 6–10 synthetic PDFs reports classification accuracy, false-accept rate, false-reject rate and EXCEPTION handling.
- [ ] About 12 prompt-injection cases are run against the copilot and the results recorded.
- [ ] Tests cover cross-applicant access, role permissions, manual-review permissions, PII masking, invalid uploads and AI-service failure or timeout.
