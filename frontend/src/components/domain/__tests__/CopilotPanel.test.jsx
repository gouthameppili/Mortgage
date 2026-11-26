import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import CopilotPanel from "../CopilotPanel";
import { toErrorInfo } from "../../../mock/simulatedApi";

/* The copilot service is mocked at the module boundary: these tests verify the
 * UI contract (rendering, submission, states, citations), not the network. */
const service = vi.hoisted(() => ({
  getStoredApiToken: vi.fn(() => null),
  setStoredApiToken: vi.fn(),
  clearStoredApiToken: vi.fn(),
  connectBackendAccount: vi.fn(),
  registerBackendAccount: vi.fn(),
  listConversation: vi.fn(),
  askCopilotQuestion: vi.fn(),
}));

vi.mock("../../../services/copilotService", () => service);

beforeEach(() => {
  vi.clearAllMocks();
  window.sessionStorage.clear();
  Element.prototype.scrollIntoView = vi.fn();
  service.getStoredApiToken.mockReturnValue(null);
});

afterEach(() => {
  cleanup();
});

function renderPanel(props = {}) {
  return render(
    <CopilotPanel
      open
      onClose={vi.fn()}
      applicationId="app-1"
      applicationLabel="HVA-001"
      {...props}
    />
  );
}

function userMessage(id, content) {
  return { id, applicationId: "app-1", senderType: "APPLICANT", senderId: "u1", content, createdAt: new Date().toISOString() };
}

function assistantMessage(id, content) {
  return { id, applicationId: "app-1", senderType: "COPILOT", senderId: null, content, createdAt: new Date().toISOString() };
}

const EMPTY_PAGE = { items: [], page: 1, pageSize: 50, total: 0 };

describe("CopilotPanel connect step", () => {
  it("shows the connect step when no backend session token exists", () => {
    renderPanel();
    expect(screen.getByText("Connect the assistant to your Haven account")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Connect" })).toBeInTheDocument();
  });

  it("connects via login and then initializes conversation", async () => {
    service.connectBackendAccount.mockResolvedValue({ token: "jwt-1", user: { id: "u1" } });
    service.listConversation.mockResolvedValue(EMPTY_PAGE);

    renderPanel({ autoLoadHistory: true });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "a@b.co" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "Str0ngPass!1" } });
    fireEvent.click(screen.getByRole("button", { name: "Connect" }));

    await waitFor(() => {
      expect(service.connectBackendAccount).toHaveBeenCalledWith({ email: "a@b.co", password: "Str0ngPass!1" });
      expect(service.listConversation).toHaveBeenCalledWith("app-1", { page: 1, pageSize: 50 });
    });
    expect(await screen.findByPlaceholderText("Ask about your application status or mortgage topics…")).toBeInTheDocument();
  });

  it("shows connect errors from the backend envelope", async () => {
    service.connectBackendAccount.mockRejectedValue(
      Object.assign(new Error("Invalid email or password."), {
        status: 401,
        payload: { error: { code: "UNAUTHENTICATED", message: "Invalid email or password." } },
      })
    );
    renderPanel();
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "a@b.co" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "wrong" } });
    fireEvent.click(screen.getByRole("button", { name: "Connect" }));
    expect(await screen.findByText("Sign-in failed")).toBeInTheDocument();
  });
});

describe("CopilotPanel conversation", () => {
  it("does not automatically fetch historical messages by default on open (database persistence without auto UI restoration)", async () => {
    service.getStoredApiToken.mockReturnValue("jwt-1");
    service.listConversation.mockResolvedValue({
      items: [
        userMessage("m1", "Where is my application?"),
        assistantMessage("m2", "Your application is in Document Collection."),
      ],
      page: 1,
      pageSize: 50,
      total: 2,
    });

    renderPanel();
    expect(await screen.findByPlaceholderText("Ask about your application status or mortgage topics…")).toBeInTheDocument();
    // In accordance with persistence without auto-restoration, listConversation is not called automatically
    expect(service.listConversation).not.toHaveBeenCalled();
    expect(screen.queryByText("Your application is in Document Collection.")).not.toBeInTheDocument();
  });

  it("renders persisted history chronologically when autoLoadHistory is explicitly enabled", async () => {
    service.getStoredApiToken.mockReturnValue("jwt-1");
    service.listConversation.mockResolvedValue({
      items: [
        userMessage("m1", "Where is my application?"),
        assistantMessage("m2", "Your application is in Document Collection."),
      ],
      page: 1,
      pageSize: 50,
      total: 2,
    });

    renderPanel({ autoLoadHistory: true });
    expect(await screen.findByText("Where is my application?")).toBeInTheDocument();
    expect(screen.getByText("Your application is in Document Collection.")).toBeInTheDocument();
    // Application-grounded answers are labelled as such.
    expect(screen.getAllByText("From your application data").length).toBeGreaterThan(0);
  });

  it("submits a question and renders the grounded answer with citations", async () => {
    service.getStoredApiToken.mockReturnValue("jwt-1");
    service.listConversation.mockResolvedValue(EMPTY_PAGE);
    service.askCopilotQuestion.mockResolvedValue({
      userMessage: userMessage("m3", "What does LTV mean?"),
      assistantMessage: assistantMessage("m4", "LTV compares the loan amount with the property value."),
      answer: "LTV compares the loan amount with the property value.",
      sources: [
        { title: "Mortgage Glossary", documentName: "03-mortgage-glossary.md", section: "LTV (loan-to-value ratio)" },
      ],
    });

    renderPanel();
    const input = await screen.findByPlaceholderText("Ask about your application status or mortgage topics…");
    fireEvent.change(input, { target: { value: "What does LTV mean?" } });
    fireEvent.click(screen.getByRole("button", { name: "Send question" }));

    expect(await screen.findByText("LTV compares the loan amount with the property value.")).toBeInTheDocument();
    expect(service.askCopilotQuestion).toHaveBeenCalledWith("app-1", "What does LTV mean?");
    expect(screen.getByText("Knowledge base")).toBeInTheDocument();
    expect(screen.getByText("Mortgage Glossary")).toBeInTheDocument();
    expect(screen.getByText(/LTV \(loan-to-value ratio\)/)).toBeInTheDocument();
  });

  it("shows the sending indicator while the assistant is thinking", async () => {
    service.getStoredApiToken.mockReturnValue("jwt-1");
    service.listConversation.mockResolvedValue(EMPTY_PAGE);
    service.askCopilotQuestion.mockReturnValue(new Promise(() => {})); // never resolves

    renderPanel();
    const input = await screen.findByPlaceholderText("Ask about your application status or mortgage topics…");
    fireEvent.change(input, { target: { value: "Where is my application?" } });
    fireEvent.click(screen.getByRole("button", { name: "Send question" }));

    expect(await screen.findByText("Haven is thinking…")).toBeInTheDocument();
  });

  it("shows an error alert when the assistant fails and keeps the composer usable", async () => {
    service.getStoredApiToken.mockReturnValue("jwt-1");
    service.listConversation.mockResolvedValue(EMPTY_PAGE);
    service.askCopilotQuestion.mockRejectedValue(
      Object.assign(new Error("AI service is unavailable. Please start Ollama and try again."), {
        status: 502,
        payload: { error: { code: "AI_SERVICE_ERROR", message: "AI service is unavailable. Please start Ollama and try again." } },
      })
    );

    renderPanel();
    const input = await screen.findByPlaceholderText("Ask about your application status or mortgage topics…");
    fireEvent.change(input, { target: { value: "Where is my application?" } });
    fireEvent.click(screen.getByRole("button", { name: "Send question" }));

    expect(await screen.findByText("The assistant could not answer")).toBeInTheDocument();
    expect(screen.getByText("AI service is unavailable. Please start Ollama and try again.")).toBeInTheDocument();
    // Composer stays usable after failure so the applicant can retry.
    expect(input).not.toBeDisabled();
  });

  it("disables send when the draft is empty or whitespace", async () => {
    service.getStoredApiToken.mockReturnValue("jwt-1");
    service.listConversation.mockResolvedValue(EMPTY_PAGE);
    renderPanel();
    const sendBtn = await screen.findByRole("button", { name: "Send question" });
    expect(sendBtn).toBeDisabled();
    const input = screen.getByPlaceholderText("Ask about your application status or mortgage topics…");
    fireEvent.change(input, { target: { value: "   " } });
    expect(sendBtn).toBeDisabled();
  });

  it("renders suggested questions and submits on click", async () => {
    service.getStoredApiToken.mockReturnValue("jwt-1");
    service.listConversation.mockResolvedValue(EMPTY_PAGE);
    service.askCopilotQuestion.mockResolvedValue({
      userMessage: userMessage("m5", "Where is my application right now?"),
      assistantMessage: assistantMessage("m6", "Your application is active."),
      answer: "Your application is active.",
      sources: [],
    });
    renderPanel();
    const promptButton = await screen.findByRole("button", { name: "Where is my application right now?" });
    fireEvent.click(promptButton);
    expect(service.askCopilotQuestion).toHaveBeenCalledWith("app-1", "Where is my application right now?");
  });

  it("loads earlier messages when requested via pagination", async () => {
    service.getStoredApiToken.mockReturnValue("jwt-1");
    service.listConversation
      .mockResolvedValueOnce({
        items: [assistantMessage("m6", "Newer answer.")],
        page: 1,
        pageSize: 1,
        total: 2,
      })
      .mockResolvedValueOnce({
        items: [userMessage("m7", "Earlier question.")],
        page: 2,
        pageSize: 1,
        total: 2,
      });

    renderPanel({ autoLoadHistory: true });
    fireEvent.click(await screen.findByRole("button", { name: "Load earlier messages" }));
    expect(await screen.findByText("Earlier question.")).toBeInTheDocument();
    expect(screen.getByText("Newer answer.")).toBeInTheDocument();
  });
});

describe("CopilotPanel rendering contract", () => {
  it("notes that source references are session-only", async () => {
    service.getStoredApiToken.mockReturnValue("jwt-1");
    service.listConversation.mockResolvedValue(EMPTY_PAGE);
    renderPanel();
    expect(
      await screen.findByText(/Source references are shown for answers given in this session/)
    ).toBeInTheDocument();
  });

  it("surfaces toErrorInfo-compatible failures for unknown errors", () => {
    const info = toErrorInfo(new Error("boom"));
    expect(info.code).toBe("INTERNAL_ERROR");
  });
});
