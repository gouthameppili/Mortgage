import { beforeEach, describe, expect, it } from "vitest";
import { resetDb } from "../../mock/db";
import { processorService } from "../processorService";
import { officerService } from "../officerService";
import { applicationService } from "../applicationService";
import { documentService } from "../documentService";
import { notificationService } from "../notificationService";
import { authService } from "../authService";

const EMAILS = {
  arjun: "arjun.mehta@haven.example.invalid",
  meera: "meera.shah@haven.example.invalid",
  neha: "neha.sharma@haven.example.invalid",
  vikram: "vikram.rao@haven.example.invalid",
  ananya: "ananya.iyer@haven.example.invalid",
};
const PASSWORD = "haven1234";

async function loginAs(key) {
  await authService.login({ email: EMAILS[key], password: PASSWORD });
}

beforeEach(() => {
  resetDb();
  window.sessionStorage.clear();
});

describe("processor stage transitions", () => {
  it("refuses DOCUMENT_VERIFICATION while mandatory items are outstanding and changes nothing", async () => {
    await loginAs("ananya");
    await expect(
      processorService.transitionStage("HVA-002", { targetStage: "DOCUMENT_VERIFICATION" })
    ).rejects.toMatchObject({
      status: 409,
      payload: { error: { code: "MANDATORY_ITEMS_OUTSTANDING" } },
    });
    const detail = await processorService.getApplicationDetail("HVA-002");
    expect(detail.currentStage).toBe("DOCUMENT_COLLECTION");
    expect(detail.outstandingMandatoryCount).toBe(3);
  });

  it("rejects DOCUMENT_COLLECTION as a requested target", async () => {
    await loginAs("ananya");
    await expect(
      processorService.transitionStage("HVA-001", { targetStage: "DOCUMENT_COLLECTION" })
    ).rejects.toMatchObject({
      status: 400,
      payload: { error: { code: "STAGE_TRANSITION_NOT_ALLOWED" } },
    });
  });

  it("requires a valuation date to enter VALUATION_BOOKED", async () => {
    await loginAs("ananya");
    await expect(
      processorService.transitionStage("HVA-001", { targetStage: "VALUATION_BOOKED" })
    ).rejects.toMatchObject({ status: 400, payload: { error: { code: "VALIDATION_ERROR" } } });

    const response = await processorService.transitionStage("HVA-001", {
      targetStage: "VALUATION_BOOKED",
      valuationDate: "2026-11-10T09:30:00.000Z",
    });
    expect(response.application.currentStage).toBe("VALUATION_BOOKED");
    expect(response.application.valuationDate).toBe("2026-11-10T09:30:00.000Z");
    expect(response.stageHistory.previousStage).toBe("DOCUMENT_VERIFICATION");
    expect(response.notification.recipientUserId).toBe("APP-001");
    expect(response.notification.isRead).toBe(false);
  });

  it("records valuation completion from VALUATION_BOOKED", async () => {
    await loginAs("ananya");
    const response = await processorService.transitionStage("HVA-005", {
      targetStage: "READY_FOR_BANK_ASSESSMENT",
      valuationDate: "2026-11-04T12:00:00.000Z",
    });
    expect(response.application.currentStage).toBe("READY_FOR_BANK_ASSESSMENT");
    expect(response.stageHistory.previousStage).toBe("VALUATION_BOOKED");
  });

  it("refuses a transition from the wrong current stage", async () => {
    await loginAs("ananya");
    await expect(
      processorService.transitionStage("HVA-005", { targetStage: "DOCUMENT_VERIFICATION" })
    ).rejects.toMatchObject({
      status: 409,
      payload: { error: { code: "STAGE_TRANSITION_NOT_ALLOWED" } },
    });
  });
});

describe("officer exception review", () => {
  it("resolves an EXCEPTION item with a mandatory reason and audit fields", async () => {
    await loginAs("neha");
    const updated = await officerService.reviewChecklistException(
      "HVA-006",
      "HVA-006-BANK_STATEMENT",
      {
        documentId: "DOC-HVA006-BANK_STATEMENT-001",
        decision: "SATISFIED",
        reason: "Statement legible on re-inspection; holder name matches.",
      }
    );
    expect(updated.status).toBe("SATISFIED");
    expect(updated.reviewedBy).toBe("STF-OFF-001");
    expect(updated.reviewDecision).toBe("SATISFIED");
    expect(updated.reviewedAt).toBeTruthy();
    const detail = await officerService.getAssignedApplicationDetail("HVA-006");
    expect(detail.outstandingMandatoryCount).toBe(0);
  });

  it("rejects a missing reason", async () => {
    await loginAs("neha");
    await expect(
      officerService.reviewChecklistException("HVA-006", "HVA-006-BANK_STATEMENT", {
        documentId: "DOC-HVA006-BANK_STATEMENT-001",
        decision: "ACTION_REQUIRED",
        reason: "   ",
      })
    ).rejects.toMatchObject({ status: 400, payload: { error: { code: "VALIDATION_ERROR" } } });
  });

  it("refuses review of a rejected (non-EXCEPTION) item", async () => {
    await loginAs("neha");
    await expect(
      officerService.reviewChecklistException("HVA-003", "HVA-003-BANK_STATEMENT", {
        documentId: "DOC-HVA003-BANK_STATEMENT-001",
        decision: "SATISFIED",
        reason: "attempted override",
      })
    ).rejects.toMatchObject({
      status: 409,
      payload: { error: { code: "REVIEW_NOT_ALLOWED" } },
    });
  });

  it("rejects a stale document id with STALE_DOCUMENT", async () => {
    await loginAs("vikram");
    await expect(
      officerService.reviewChecklistException("HVA-004", "HVA-004-BANK_STATEMENT", {
        documentId: "DOC-HVA004-BANK_STATEMENT-001",
        decision: "ACTION_REQUIRED",
        reason: "stale attempt",
      })
    ).rejects.toMatchObject({
      status: 409,
      payload: { error: { code: "STALE_DOCUMENT" } },
    });
  });

  it("hides unassigned applications from the officer", async () => {
    await loginAs("neha");
    await expect(officerService.getAssignedApplicationDetail("HVA-004")).rejects.toMatchObject({
      status: 404,
    });
    const list = await officerService.listAssignedApplications();
    expect(list.items.map((entry) => entry.id).sort()).toEqual([
      "HVA-001",
      "HVA-002",
      "HVA-003",
      "HVA-006",
    ]);
  });
});

describe("applicant workflow", () => {
  it("registers an applicant and refuses duplicate emails", async () => {
    const response = await authService.register({
      name: "Demo Applicant",
      email: "demo.applicant@haven.example.invalid",
      password: "password123",
    });
    expect(response.user.role).toBe("APPLICANT");
    await expect(
      authService.register({
        name: "Demo Applicant",
        email: "demo.applicant@haven.example.invalid",
        password: "password123",
      })
    ).rejects.toMatchObject({ status: 409, payload: { error: { code: "CONFLICT" } } });
  });

  it("rejects a wrong password", async () => {
    await expect(
      authService.login({ email: EMAILS.arjun, password: "wrong-password" })
    ).rejects.toMatchObject({ status: 401, payload: { error: { code: "UNAUTHENTICATED" } } });
  });

  it("submits a draft: ACTIVE status, checklist of five, auto stage entry and assignment", async () => {
    await loginAs("arjun");
    const draft = await applicationService.createApplication({
      propertyAddress: "Unit SYN-007, Sample Property Enclave, Fictional Street, Bengaluru, Karnataka 000000, India",
      propertyType: "APARTMENT",
      estimatedPropertyValuePaise: 420000000,
      requestedLoanAmountPaise: 310000000,
    });
    expect(draft.status).toBe("DRAFT");
    expect(draft.currentStage).toBeNull();

    const submitted = await applicationService.submitApplication(draft.id);
    expect(submitted.status).toBe("ACTIVE");
    expect(submitted.currentStage).toBe("DOCUMENT_COLLECTION");
    expect(submitted.checklist).toHaveLength(5);
    expect(submitted.checklist.every((entry) => entry.status === "PENDING")).toBe(true);
    // The officer is auto-assigned internally, but the serialized summary
    // (ApplicationSummary contract) must not expose the officer id.
    expect(submitted.officerId).toBeUndefined();

    const history = await applicationService.getStageHistory(draft.id);
    expect(history.items).toHaveLength(2);
    expect(history.items[0].newStage).toBe("DOCUMENT_COLLECTION");
    expect(history.items[1].newStage).toBe("APPLICATION_SUBMITTED");
    expect(history.items[0].changedBy).toBe("APP-001");
  });

  it("refuses a second submission of the same application", async () => {
    await loginAs("arjun");
    const draft = await applicationService.createApplication({
      propertyAddress: "Unit SYN-008, Sample Property Enclave, Fictional Street, Pune, Maharashtra 000000, India",
      propertyType: "VILLA",
      estimatedPropertyValuePaise: 500000000,
      requestedLoanAmountPaise: 350000000,
    });
    await applicationService.submitApplication(draft.id);
    await expect(applicationService.submitApplication(draft.id)).rejects.toMatchObject({
      status: 409,
      payload: { error: { code: "CONFLICT" } },
    });
  });

  it("blocks uploads against SATISFIED items and non-PDF or oversized files", async () => {
    await loginAs("meera");
    await expect(
      documentService.uploadDocument("HVA-006", "HVA-006-PAYSLIP", {
        fileName: "payslip.pdf",
        mimeType: "application/pdf",
        sizeBytes: 1024,
      })
    ).rejects.toMatchObject({ status: 409, payload: { error: { code: "CHECKLIST_ITEM_LOCKED" } } });

    await expect(
      documentService.uploadDocument("HVA-006", "HVA-006-BANK_STATEMENT", {
        fileName: "notes.txt",
        mimeType: "text/plain",
        sizeBytes: 1024,
      })
    ).rejects.toMatchObject({ status: 415, payload: { error: { code: "UNSUPPORTED_MEDIA_TYPE" } } });

    await expect(
      documentService.uploadDocument("HVA-006", "HVA-006-BANK_STATEMENT", {
        fileName: "huge.pdf",
        mimeType: "application/pdf",
        sizeBytes: 10 * 1024 * 1024 + 1,
      })
    ).rejects.toMatchObject({ status: 413, payload: { error: { code: "FILE_TOO_LARGE" } } });
  });

  it("applies simulated outcomes: accepted, wrong-type rejected and unreadable exception", async () => {
    await loginAs("meera");

    const rejected = await documentService.uploadDocument("HVA-006", "HVA-006-BANK_STATEMENT", {
      fileName: "payslip.pdf",
      mimeType: "application/pdf",
      sizeBytes: 204800,
    });
    expect(rejected.document.validationResult).toBe("REJECTED");
    expect(rejected.checklistItem.status).toBe("ACTION_REQUIRED");

    const exception = await documentService.uploadDocument("HVA-006", "HVA-006-BANK_STATEMENT", {
      fileName: "unreadable-scan.pdf",
      mimeType: "application/pdf",
      sizeBytes: 204800,
    });
    expect(exception.document.validationResult).toBe("EXCEPTION");
    expect(exception.checklistItem.status).toBe("EXCEPTION");

    const accepted = await documentService.uploadDocument("HVA-006", "HVA-006-BANK_STATEMENT", {
      fileName: "bank-statement.pdf",
      mimeType: "application/pdf",
      sizeBytes: 204800,
    });
    expect(accepted.document.validationResult).toBe("ACCEPTED");
    expect(accepted.checklistItem.status).toBe("SATISFIED");

    const detail = await applicationService.getApplicationDetail("HVA-006");
    expect(detail.outstandingMandatoryCount).toBe(0);
  });

  it("lists and marks notifications read for the owning applicant only", async () => {
    await loginAs("arjun");
    const list = await notificationService.listNotifications();
    expect(list.total).toBe(1);
    expect(list.items[0].isRead).toBe(false);
    const marked = await notificationService.markNotificationRead(list.items[0].id);
    expect(marked.isRead).toBe(true);

    await authService.login({ email: EMAILS.meera, password: PASSWORD });
    const meeraList = await notificationService.listNotifications();
    expect(meeraList.total).toBe(0);
    await expect(notificationService.markNotificationRead(marked.id)).rejects.toMatchObject({
      status: 404,
    });
  });

  it("keeps stage history visible to the owner but hides other applicants' data", async () => {
    await loginAs("arjun");
    const history = await applicationService.getStageHistory("HVA-001");
    expect(history.items).toHaveLength(3);
    await loginAs("meera");
    await expect(applicationService.getApplicationDetail("HVA-001")).rejects.toMatchObject({
      status: 404,
    });
  });
});
