import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import App from "./App";
import { resetDb } from "./mock/db";
import { authService, applicationService } from "./services";
import { processorService } from "./services/processorService";
import { officerService } from "./services/officerService";

const PASSWORD = "haven1234";
const EMAILS = {
  arjun: "arjun.mehta@haven.example.invalid",
  priya: "priya.nair@haven.example.invalid",
  karthik: "karthik.reddy@haven.example.invalid",
  meera: "meera.shah@haven.example.invalid",
  neha: "neha.sharma@haven.example.invalid",
  vikram: "vikram.rao@haven.example.invalid",
  ananya: "ananya.iyer@haven.example.invalid",
};

let errorSpy;

beforeEach(() => {
  resetDb();
  window.sessionStorage.clear();
  errorSpy = vi.spyOn(console, "error").mockImplementation((message, ...rest) => {
    const text = String(message);
    if (text.includes("not wrapped in act")) return;
    throw new Error(`console.error during render: ${text} ${rest.join(" ")}`);
  });
});

afterEach(() => {
  cleanup();
  errorSpy.mockRestore();
});

async function loginAs(key) {
  await authService.login({ email: EMAILS[key], password: PASSWORD });
}

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>
  );
}

describe("applicant screens", () => {
  it("redirects an anonymous visitor to the login screen", async () => {
    renderAt("/");
    expect(await screen.findByRole("button", { name: "Sign in" })).toBeInTheDocument();
  });

  it("renders the applicant dashboard for Arjun Mehta", async () => {
    await loginAs("arjun");
    renderAt("/app");
    await screen.findByText("Application journey");
    await waitFor(() => {
      expect(screen.getByText("Application journey")).toBeInTheDocument();
      expect(screen.getByText("Next step")).toBeInTheDocument();
      expect(screen.getByText("Requested loan amount")).toBeInTheDocument();
      expect(screen.getByText("Documents to action")).toBeInTheDocument();
    });
    expect(screen.getByRole("link", { name: "Start a new application" })).toBeInTheDocument();
  });

  it("renders the applications list for Arjun Mehta", async () => {
    await loginAs("arjun");
    renderAt("/app/applications");
    expect(await screen.findByText("HVA-001")).toBeInTheDocument();
    expect(screen.getByText("Document Verification")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "New application" })).toBeInTheDocument();
  });

  it("renders the empty state for an applicant without applications", async () => {
    await authService.register({
      name: "Empty Applicant",
      email: "empty.applicant@haven.example.invalid",
      password: "password123",
    });
    renderAt("/app/applications");
    expect(await screen.findByText("No applications yet")).toBeInTheDocument();
  });

  it("renders the tracker for HVA-001 with progress and document link", async () => {
    await loginAs("arjun");
    renderAt("/app/applications/HVA-001");
    expect(await screen.findByText("Application tracker")).toBeInTheDocument();
    expect(screen.getByText("Current stage: Document Verification")).toBeInTheDocument();
    expect(screen.getByText("60% complete")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Review documents" })).toBeInTheDocument();
  });

  it("renders the details page for HVA-001 with property information and activity", async () => {
    await loginAs("arjun");
    renderAt("/app/applications/HVA-001/details");
    expect(await screen.findByText("Property information")).toBeInTheDocument();
    expect(screen.getByText("Application summary")).toBeInTheDocument();
    expect(screen.getByText("Recent application activity")).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getAllByText(/Application moved to|Application submitted| uploaded/).length).toBeGreaterThan(0);
    });
  });

  it("renders the document centre for HVA-001 with satisfied items", async () => {
    await loginAs("arjun");
    renderAt("/app/documents");
    expect(await screen.findByText("Required documents")).toBeInTheDocument();
    expect(screen.getByText("Total required")).toBeInTheDocument();
    expect(screen.getAllByText("Satisfied").length).toBeGreaterThanOrEqual(5);
  });

  it("renders the officer-review notice for Meera Shah on dashboard and tracker", async () => {
    await loginAs("meera");
    renderAt("/app");
    expect(
      await screen.findByRole("heading", { name: "Officer review in progress" })
    ).toBeInTheDocument();
    cleanup();
    renderAt("/app/applications/HVA-006");
    expect(await screen.findByText(/Outstanding checklist items:/)).toBeInTheDocument();
    expect(screen.getByText("1 items to action")).toBeInTheDocument();
  });

  it("renders the action-required case for HVA-003 in the document centre", async () => {
    await loginAs("karthik");
    renderAt("/app/documents");
    expect(
      await screen.findAllByText("Action required").then((nodes) => nodes.length)
    ).toBeGreaterThan(0);
    expect(screen.getAllByText(/does not match the applicant name/).length).toBeGreaterThan(0);
  });

  it("renders the submission confirmation for HVA-002", async () => {
    await loginAs("priya");
    renderAt("/app/applications/HVA-002/submitted");
    expect(await screen.findByText("Application HVA-002 submitted")).toBeInTheDocument();
    expect(screen.getByText("5 mandatory items, all PENDING")).toBeInTheDocument();
  });

  it("renders the new application form", async () => {
    await loginAs("arjun");
    renderAt("/app/applications/new");
    expect(await screen.findByLabelText(/Property address/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Property type/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save draft" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Continue →" })).toBeInTheDocument();
  });

  it("renders the draft submit card for a fresh draft", async () => {
    await loginAs("arjun");
    const draft = await applicationService.createApplication({
      propertyAddress:
        "Unit SYN-009, Sample Property Enclave, Fictional Street, Kochi, Kerala 000000, India",
      propertyType: "PLOT",
      estimatedPropertyValuePaise: 300000000,
      requestedLoanAmountPaise: 200000000,
    });
    renderAt(`/app/applications/${draft.id}`);
    expect(await screen.findByText("Draft application")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Submit application" })).toBeInTheDocument();
  });

  it("renders notifications with unread state and an empty variant for Meera", async () => {
    await loginAs("arjun");
    renderAt("/app/notifications");
    expect(
      await screen.findByText('Your application moved to "Document Verification".')
    ).toBeInTheDocument();
    expect(screen.getAllByText("New").length).toBeGreaterThan(0);
    cleanup();
    await authService.login({ email: EMAILS.meera, password: PASSWORD });
    renderAt("/app/notifications");
    expect(await screen.findByText("No notifications yet")).toBeInTheDocument();
  });

  it("opens the real Status Copilot panel (connect step without a backend session)", async () => {
    await loginAs("arjun");
    renderAt("/app/applications/HVA-001");
    fireEvent.click(await screen.findByRole("button", { name: /Ask Haven/ }));
    expect(await screen.findByText("Ask Haven — Status Copilot")).toBeInTheDocument();
    expect(
      screen.getByText("Connect the assistant to your Haven account")
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Connect" })).toBeInTheDocument();
  });
});

describe("officer screens", () => {
  it("renders the assigned queue for Neha Sharma with attention pills", async () => {
    await loginAs("neha");
    renderAt("/officer");
    expect(await screen.findByText("HVA-001")).toBeInTheDocument();
    expect(screen.getByText("HVA-006")).toBeInTheDocument();
    expect(screen.getByText("Needs attention")).toBeInTheDocument();
    expect(screen.getByText("1 exception")).toBeInTheDocument();
    expect(screen.getAllByText("Clear").length).toBeGreaterThan(0);
  });

  it("renders the exception review panel for HVA-006", async () => {
    await loginAs("neha");
    renderAt("/officer/applications/HVA-006");
    expect(await screen.findByText(/EXCEPTION — manual review required/)).toBeInTheDocument();
    expect(screen.getByText("Record manual decision")).toBeInTheDocument();
    expect(screen.getByLabelText(/Review reason/)).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Satisfied/ })).toBeChecked();
  });

  it("renders the exception review screen at /officer/exceptions", async () => {
    await loginAs("neha");
    renderAt("/officer/exceptions");
    expect(await screen.findByText("AI validation summary")).toBeInTheDocument();
    expect(screen.getByText("Uploaded document")).toBeInTheDocument();
    expect(screen.getByText("Record manual decision")).toBeInTheDocument();
  });

  it("renders the rejected-item note (no override) for HVA-003", async () => {
    await loginAs("neha");
    renderAt("/officer/applications/HVA-003");
    expect(await screen.findByText("Rejected by automated validation")).toBeInTheDocument();
    expect(screen.queryByText("Record manual decision")).not.toBeInTheDocument();
  });

  it("renders the audit trail for the manually accepted HVA-005 item (Vikram Rao)", async () => {
    await loginAs("vikram");
    renderAt("/officer/applications/HVA-005");
    expect(await screen.findByText("Manual review audit record")).toBeInTheDocument();
    expect(screen.getByText(/Accepted after manual review/)).toBeInTheDocument();
  });
});

describe("processor screens", () => {
  it("renders the processing queue with next-action hints", async () => {
    await loginAs("ananya");
    renderAt("/processor");
    expect(await screen.findByText("HVA-005")).toBeInTheDocument();
    expect(screen.getAllByText("Book valuation").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Blocked").length).toBeGreaterThan(0);
    expect(screen.getByText("Active applications")).toBeInTheDocument();
  });

  it("renders the blocked transition and shows the refusal feedback for HVA-002", async () => {
    await loginAs("ananya");
    renderAt("/processor/applications/HVA-002");
    expect(
      await screen.findByText("Transition blocked — 3 item(s) not satisfied")
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Move to Document Verification" }));
    fireEvent.click(await screen.findByRole("button", { name: "Confirm transition" }));
    expect(await screen.findByText("Transition refused — no changes were made")).toBeInTheDocument();
    expect(screen.getByText(/MANDATORY_ITEMS_OUTSTANDING/)).toBeInTheDocument();
    expect(screen.getByText(/All mandatory checklist items must be SATISFIED/)).toBeInTheDocument();
  });

  it("renders the valuation booking form for HVA-001", async () => {
    await loginAs("ananya");
    renderAt("/processor/applications/HVA-001");
    expect(await screen.findByLabelText(/Valuation date and time/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Book valuation" })).toBeInTheDocument();
  });

  it("renders the valuation completion form and booked date for HVA-005", async () => {
    await loginAs("ananya");
    renderAt("/processor/applications/HVA-005");
    expect(await screen.findByLabelText(/Valuation completion date and time/)).toBeInTheDocument();
    expect(screen.getByText(/5 Nov 2026/)).toBeInTheDocument();
    expect(screen.getByText("Stage history")).toBeInTheDocument();
  });

  it("shows the bank-assessment note for a completed application", async () => {
    await loginAs("ananya");
    await processorService.transitionStage("HVA-005", {
      targetStage: "READY_FOR_BANK_ASSESSMENT",
      valuationDate: "2026-11-04T12:00:00.000Z",
    });
    renderAt("/processor/applications/HVA-005");
    expect(await screen.findAllByText("Ready for Bank Assessment").then((nodes) => nodes.length)).toBeGreaterThan(0);
    expect(
      screen.getAllByText(/It is not a loan approval|never labelled as a loan approval/i).length
    ).toBeGreaterThan(0);
    expect(screen.getByText("No further transition is available in this workflow.")).toBeInTheDocument();
  });
});

describe("role separation", () => {
  it("blocks an applicant from officer routes", async () => {
    await loginAs("arjun");
    renderAt("/officer");
    expect(await screen.findByText("This area belongs to another role")).toBeInTheDocument();
  });

  it("blocks an officer from applicant routes", async () => {
    await loginAs("neha");
    renderAt("/app");
    expect(await screen.findByText("This area belongs to another role")).toBeInTheDocument();
  });

  it("renders the not-found page for unknown paths", async () => {
    renderAt("/nowhere");
    expect(await screen.findByText("This page does not exist")).toBeInTheDocument();
  });
});

describe("cross-role workflow smoke", () => {
  it("officer review unlocks the processor transition for HVA-006", async () => {
    await loginAs("neha");
    const updated = await officerService.reviewChecklistException(
      "HVA-006",
      "HVA-006-BANK_STATEMENT",
      {
        documentId: "DOC-HVA006-BANK_STATEMENT-001",
        decision: "SATISFIED",
        reason: "Holder name confirmed with the applicant by phone.",
      }
    );
    expect(updated.status).toBe("SATISFIED");

    await authService.login({ email: EMAILS.ananya, password: PASSWORD });
    const response = await processorService.transitionStage("HVA-006", {
      targetStage: "DOCUMENT_VERIFICATION",
    });
    expect(response.application.currentStage).toBe("DOCUMENT_VERIFICATION");
    expect(response.notification.message).toContain("Document Verification");
  });
});

describe("async state settling", () => {
  it("settles all async resources on the HVA-004 officer view", async () => {
    await loginAs("vikram");
    renderAt("/officer/applications/HVA-004");
    expect(await screen.findByText("Record manual decision")).toBeInTheDocument();
    await waitFor(() => expect(screen.getAllByText("Exception").length).toBeGreaterThan(0));
    expect(screen.getAllByText(/OCR could not extract usable text/).length).toBeGreaterThan(0);
    expect(screen.getByText("Upload history (2 attempts)")).toBeInTheDocument();
  });
});
