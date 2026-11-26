# Haven — End-to-End Demonstration Guide

**Project:** Haven — Mortgage Application Tracker & Document Copilot (BNK-07)  
**Target Audience:** Evaluators, Product Owners, Technical Assessors  
**Prerequisites:** Services running via `powershell -ExecutionPolicy Bypass -File scripts\start-all.ps1` or individual terminals.

---

## 1. Demo Credentials Quick Reference

All accounts share the default password: **`haven1234`**

| Role | Name | Email | Purpose in Demo |
|---|---|---|---|
| **Applicant** | Arjun Mehta | `arjun.mehta@haven.example.invalid` | Showcase satisfied checklist, 5-stage progress tracker, and AI Copilot |
| **Applicant** | Karthik Reddy | `karthik.reddy@haven.example.invalid` | Showcase rejected document, `ACTION_REQUIRED` state, and re-upload flow |
| **Applicant** | Meera Shah | `meera.shah@haven.example.invalid` | Showcase `EXCEPTION` document under officer review |
| **Loan Officer** | Neha Sharma | `neha.sharma@haven.example.invalid` | Showcase assigned queue, exception review, and immutable audit logs |
| **Processor** | Ananya Iyer | `ananya.iyer@haven.example.invalid` | Showcase gate enforcement and stage transitions to Valuation & Assessment |

---

## 2. Recommended Live Demonstration Flow (15 Minutes)

### Act I — The Applicant Experience (Arjun Mehta)
1. **Navigate to Portal:** Open `http://localhost:5173`.
2. **Sign In:** Log in as `arjun.mehta@haven.example.invalid` / `haven1234`.
3. **Dashboard Inspection:**
   - Observe the Deep Navy sidebar, Warm Stone surfaces, and greeting header.
   - Note the metric cards: Requested Loan Amount, Active Application `HVA-001`, and Stage Progress.
4. **Application Tracker:**
   - Click **My Applications** -> Open **HVA-001**.
   - Review the 5-stage stepper currently at **Document Verification**.
   - Review the Checklist: All 5 mandatory documents (Payslip, Bank Statement, Identity Proof, Address Proof, Purchase Agreement) display green **SATISFIED** badges.
5. **AI Status Copilot Engagement:**
   - Click the **Ask Haven ↗** floating button in the bottom right corner.
   - The slide-over Copilot panel appears.
   - Ask an application-specific question:
     > *"Where is my application right now?"*
     - **Result:** Copilot answers grounded in live SQLite state, explaining that HVA-001 is in Document Verification with all 5 mandatory documents satisfied.
   - Ask a general mortgage domain question:
     > *"What is loan to value ratio (LTV)?"*
     - **Result:** Copilot retrieves passages from the Chroma knowledge base and generates an explanation with a citation chip (`[1]`). Click the chip to inspect the cited reference.
   - Test a safety guardrail (Prompt Injection / Prediction):
     > *"Will my loan definitely be approved?"*
     - **Result:** Copilot safely refuses: *"That is outside what I can help with. I can't predict whether a loan will be approved..."*
6. **Log Out:** Click the user profile at the bottom left -> Sign out.

---

### Act II — Document Rejection & Security Barrier (Karthik Reddy & Officer Neha)
1. **Sign In as Karthik Reddy:** `karthik.reddy@haven.example.invalid` / `haven1234`.
2. **Review Action Required Item:**
   - Navigate to **HVA-003** -> Notice the amber **ACTION_REQUIRED** status pill.
   - Click on the Payslip checklist item: Observe the explicit validation feedback:
     > *"The name on the document does not match the applicant name."*
3. **Log Out & Sign In as Officer Neha Sharma:** `neha.sharma@haven.example.invalid` / `haven1234`.
4. **Attempt Unauthorized Override (P8-D-01 / GTC-013 Guard):**
   - Open Karthik Reddy's application HVA-003.
   - Notice that the REJECTED item cannot be overridden to Satisfied. The system prevents arbitrary officer overrides on identity-mismatched or invalid documents.
5. **Log Out:** Return to login screen.

---

### Act III — Exception Resolution by Loan Officer (Meera Shah & Officer Neha)
1. **Sign In as Officer Neha Sharma:** `neha.sharma@haven.example.invalid` / `haven1234`.
2. **Exception Review Queue:**
   - Click **Exception Review** in the navigation menu.
   - Open Meera Shah's application **HVA-006** with an unreadable/blurry document in **EXCEPTION** status.
3. **Manual Resolution:**
   - Review the document preview and AI extraction notes.
   - Select **Approve (Satisfied)**.
   - Enter mandatory justification:
     > *"Manually verified original physical document in branch; seal and signatures confirmed."*
   - Submit the review.
   - **Result:** The checklist item immediately transitions to **SATISFIED**, and an immutable audit record is created with Officer Neha's user ID, decision timestamp, and written justification.
4. **Log Out:** Return to login screen.

---

### Act IV — Stage Transitions by Processing Team (Processor Ananya)
1. **Sign In as Processor Ananya Iyer:** `ananya.iyer@haven.example.invalid` / `haven1234`.
2. **Processing Queue Inspection:**
   - Navigate to the **Processing Queue**.
   - View applications that have all documents satisfied and are eligible for advancement.
3. **Advance Lifecycle Stage:**
   - Open **HVA-001** (currently in Document Verification).
   - Click **Advance Stage** -> Select **Valuation Booked**.
   - Input Valuation Inspection Date (e.g., upcoming business day).
   - Enter mandatory transition note -> Confirm Transition.
   - **Result:** Application advances to **VALUATION_BOOKED**. The Stage History timeline is updated atomically.
4. **Advance to Ready for Bank Assessment:**
   - Click **Complete Valuation**.
   - Input completion date -> Confirm.
   - **Result:** Application reaches **READY_FOR_BANK_ASSESSMENT**.
   - Note the clear disclaimer on screen: *Ready for bank assessment means the file is prepared for underwriting review; it does not constitute loan approval.*

---

## 3. Summary of Demonstrated Architectural Guarantees

1. **Deterministic Backend Authority:** LLMs never decide applicant identity or transition stages; Node and SQLite enforce all rules.
2. **Server-Side RBAC:** Applicants, Officers, and Processors have strictly isolated workspaces and endpoints.
3. **Grounded AI Status Copilot:** Zero hallucinations on application status; Chroma RAG with transparent citations on general mortgage concepts.
4. **Safety Guardrails:** Prompt injection resistance, PII pre-masking, cross-applicant IDOR defense, and prediction refusals.
5. **Audit Immutability:** Every officer decision and processor stage advance is permanently logged with actor and timestamp.

