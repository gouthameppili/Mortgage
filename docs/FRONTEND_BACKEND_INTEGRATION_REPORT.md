# FRONTEND-BACKEND INTEGRATION REPORT

**Project:** Haven Mortgage Application Tracker & Document Copilot (BNK-07)  
**Date:** 2026-11-04  
**Author:** Antigravity (Lead AI Software Engineering Agent)  
**Status:** COMPLETE & VERIFIED  

---

## 1. Executive Summary

This report documents the complete architectural and operational integration between the React SPA frontend and the Node.js/Express backend (`http://localhost:3000/api`), replacing standalone in-memory mock isolation with an authoritative dual-mode adapter architecture.

All three user roles (Applicant, Mortgage Officer, Processing Team) now have full real-time API communication with JWT authentication, multipart PDF uploading, stage transitions, exception reviews, notifications, and AI Status Copilot interactions, while maintaining 100% regression compatibility for automated unit and integration tests.

---

## 2. Integration Architecture

### 2.1 Communication Topology

```
+------------------------------------------------------------------------+
|                      React SPA (Port 5173 / Prod Build)                |
|  - AuthProvider & ThemeProvider                                        |
|  - Dual-Mode Service Layer (isLiveBackend auto-detect)                 |
+------------------------------------------------------------------------+
                                    |
             HTTP / REST (JSON & Multipart FormData) + Bearer JWT
                                    v
+------------------------------------------------------------------------+
|                    Node.js + Express 5 Backend (Port 3000)             |
|  - Authentication & RBAC Middleware (/api/auth)                        |
|  - Application Engine & Stage Transitions (/api/applications)          |
|  - Document Management & Ingestion Guard (/api/documents)              |
|  - Officer Exception Review (/api/officer)                             |
|  - Processor Worklist & Transitions (/api/processor)                  |
|  - Status Copilot Gateway (/api/applications/:id/copilot)              |
+------------------------------------------------------------------------+
                                    |
                   Internal HTTP / AI Orchestration
                                    v
+------------------------------------------------------------------------+
|                     FastAPI AI Service (Port 8000)                     |
|  - LangGraph State Machine Copilot                                     |
|  - Chroma Vector Store (Mortgage Knowledge Base)                       |
|  - Presidio PII Masking & De-identification                            |
|  - Local Ollama LLM (qwen2.5:3b) & Embeddings (nomic-embed-text)       |
+------------------------------------------------------------------------+
```

### 2.2 Dual-Mode Adapter Strategy (`isLiveBackend`)

To preserve existing vitest/jsdom unit tests that run without live database and backend servers, an adapter pattern was implemented in `frontend/src/services/apiClient.js`:

```javascript
export function isLiveBackend() {
  if (typeof window !== "undefined") {
    if (window.__USE_MOCK_API__ === true) return false;
    if (window.__USE_REAL_BACKEND__ === true) return true;
  }
  if (import.meta.env?.VITE_USE_MOCK === "true") return false;
  if (import.meta.env?.MODE === "test") return false;
  return true;
}
```

- **Browser Dev / Prod Mode:** Calls live backend via `apiRequest(path, options)` with automatic JWT injection and OpenAPI error formatting.
- **Unit / Vitest Test Mode:** Transparently delegates to deterministic in-memory mock data so all 76 frontend vitest tests execute in <5.2s.
- **Runtime Override:** Developers and E2E scripts can toggle `window.__USE_REAL_BACKEND__ = true` or `window.__USE_MOCK_API__ = true` directly in the browser console.

---

## 3. Endpoint Wiring Matrix

| Endpoint | Method | Frontend Service Call | Role Enforced | Payload / Response Contract |
|---|---|---|---|---|
| `/api/auth/login` | POST | `authService.login()` | Public | `{ email, password }` -> `{ token, user }` |
| `/api/auth/register` | POST | `authService.register()` | Public | `{ name, email, password, ... }` -> `{ token, user }` |
| `/api/auth/me` | GET | `authService.getCurrentUser()` | All authenticated | Bearer Token -> `UserDTO` |
| `/api/applications` | GET | `applicationService.listMyApplications()` | APPLICANT | Query pagination -> `{ items, page, pageSize, total }` |
| `/api/applications` | POST | `applicationService.createApplication()` | APPLICANT | Property details -> `ApplicationDTO` (status DRAFT) |
| `/api/applications/:id` | GET | `applicationService.getApplicationDetail()` | APPLICANT | ID param -> `ApplicationDetailDTO` with checklist items |
| `/api/applications/:id/submit` | POST | `applicationService.submitApplication()` | APPLICANT | ID param -> transitions DRAFT -> ACTIVE / DOCUMENT_COLLECTION |
| `/api/applications/:id/stage-history` | GET | `applicationService.getStageHistory()` | Owner / Officer / Processor | ID param -> `{ items: StageHistoryEntry[] }` |
| `/api/applications/:id/checklist-items/:itemId/documents` | POST | `documentService.uploadDocument()` | APPLICANT | Multipart FormData (`file`) -> `{ document, checklistItem }` |
| `/api/applications/:id/documents` | GET | `documentService.listApplicationDocuments()` | APPLICANT | ID param -> `{ items: DocumentDTO[] }` |
| `/api/documents/:id/file` | GET | Direct stream | Owner / Assigned Officer | Content-Disposition `inline; filename="...pdf"` |
| `/api/officer/applications` | GET | `officerService.listAssignedApplications()` | OFFICER | Officer query -> `{ items: ApplicationSummary[] }` |
| `/api/officer/applications/:id` | GET | `officerService.getAssignedApplicationDetail()` | OFFICER | ID param -> `{ ...summary, checklist, documents }` |
| `/api/officer/applications/:id/checklist-items/:itemId/review` | POST | `officerService.reviewChecklistException()` | OFFICER | `{ documentId, decision, reason }` -> updated item |
| `/api/processor/applications` | GET | `processorService.listActiveApplications()` | PROCESSOR | Active query -> `{ items: ApplicationSummary[] }` |
| `/api/processor/applications/:id` | GET | `processorService.getApplicationDetail()` | PROCESSOR | ID param -> full application detail |
| `/api/processor/applications/:id/transitions` | POST | `processorService.transitionStage()` | PROCESSOR | `{ targetStage, valuationDate?, reason? }` -> updated app |
| `/api/notifications` | GET | `notificationService.listNotifications()` | APPLICANT | Query pagination -> `{ items: NotificationDTO[] }` |
| `/api/notifications/:id` | PATCH | `notificationService.markNotificationRead()` | APPLICANT | `{ read: true }` -> updated notification |
| `/api/applications/:id/copilot/messages` | GET | `copilotService.listConversation()` | APPLICANT | Query pagination -> `{ items, page, pageSize, total }` |
| `/api/applications/:id/copilot/messages` | POST | `copilotService.askCopilotQuestion()` | APPLICANT | `{ message }` -> `{ userMessage, assistantMessage, sources }` |

---

## 4. Document Upload & AI Validation Pipeline

1. **File Selection & Validation:** The `UploadPanel` enforces client-side PDF verification (`mimeType: application/pdf`, file size <= 10MB).
2. **Multipart Streaming:** The `documentService.uploadDocument` creates a standard HTML5 `FormData` container, attaching the raw `File` binary with key `"file"`.
3. **Backend Intake & Guard:** Multer in `applicationRoutes.js` captures the file into memory storage, passes it through `pdfGuard.js` (header signature `%PDF-`, size cap), and registers the unvalidated document record.
4. **AI Inference & Extraction:** The backend dispatches the document to the FastAPI AI service at `http://localhost:8000/validate`.
5. **Deterministic Validation:** Backend receives extracted financial entities and executes deterministic Python/JS rule evaluations.
6. **Persistence & Response:** Checklist item status is updated to `SATISFIED`, `ACTION_REQUIRED`, or `EXCEPTION`, and the updated JSON response is returned to the UI with a 300-second network abort timeout cushion.

---

## 5. Verification Results

- **Frontend Vitest Suite:** 6 / 6 test files passed, 76 / 76 tests passed.
- **Backend Vitest Suite:** 14 / 14 test files passed, 224 / 224 tests passed (including Workflows A, B, C, D, and E in `backend/test/finalWorkflows.test.js`).
- **Production Build:** Vite 8 production build succeeded in 681ms with 0 errors and 0 warnings.

