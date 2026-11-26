"use strict";

const prisma = require("../lib/prisma");
const { ApiError } = require("../lib/errors");
const aiClient = require("./aiClient");
const applicationRepository = require("../repositories/applicationRepository");

/**
 * Applicant-facing Status Copilot (Phase 5).
 *
 * Responsibilities kept strictly inside the Node backend (LLD 4 approved flow):
 * - authenticate + authorize: only the owning APPLICANT may use the copilot
 *   for an application (route RBAC + service ownership check = IDOR defence).
 * - resolve the live application context on EVERY question; the AI service
 *   never queries the database.
 * - persist the user message and the assistant response (Prisma is the only
 *   writer), chronologically ordered.
 * - call the AI service with the minimum necessary structured context and
 *   validate its response shape before persisting anything from it.
 * - map AI failures to the approved 502/504 error codes.
 *
 * The copilot never changes stages, checklist statuses or documents, and never
 * returns other applicants' data.
 */

const RECENT_HISTORY_LIMIT = 8;
const CONTEXT_STAGE_HISTORY_LIMIT = 10;

function requireOwnedApplication(applicationId, user) {
  return applicationRepository.findDetailById(applicationId).then((app) => {
    if (!app) throw ApiError.notFound("Application not found");
    if (app.applicantId !== user.id) throw ApiError.forbidden();
    return app;
  });
}

const FRIENDLY_DOC_NAMES = {
  PAYSLIP: "Payslip",
  BANK_STATEMENT: "Bank Statement",
  IDENTITY_PROOF: "Identity Proof",
  ADDRESS_PROOF: "Address Proof",
  PURCHASE_AGREEMENT: "Purchase Agreement",
};

/**
 * Computes an authoritative checklist summary deterministically from Prisma records.
 * Distinguishes: SATISFIED, PENDING, ACTION_REQUIRED, EXCEPTION.
 * Pre-computes exact counts and explicit document categorizations so the LLM
 * never calculates or reclassifies statuses.
 */
function computeAuthoritativeChecklistSummary(checklistItems, latestDocumentByItem) {
  const items = (checklistItems || []).map((item) => {
    const latest = latestDocumentByItem ? latestDocumentByItem.get(item.id) : undefined;
    const reason = item.reviewReason || (latest ? latest.validationReason : null) || null;
    const friendlyName =
      FRIENDLY_DOC_NAMES[item.requiredDocumentType] || item.description || item.requiredDocumentType;
    return {
      type: item.requiredDocumentType,
      name: friendlyName,
      description: item.description,
      status: item.status, // "SATISFIED" | "PENDING" | "ACTION_REQUIRED" | "EXCEPTION"
      isMandatory: Boolean(item.isMandatory),
      latestValidationResult: latest ? latest.validationStatus : null,
      latestReason: reason,
      reviewDecision: item.reviewDecision || null,
      reviewReason: item.reviewReason || null,
    };
  });

  const mandatoryItems = items.filter((i) => i.isMandatory);
  const satisfiedItems = items.filter((i) => i.status === "SATISFIED");
  const pendingItems = items.filter((i) => i.status === "PENDING");
  const actionRequiredItems = items.filter((i) => i.status === "ACTION_REQUIRED");
  const exceptionItems = items.filter((i) => i.status === "EXCEPTION");

  const outstandingMandatory = mandatoryItems.filter((i) => i.status !== "SATISFIED");
  const allMandatorySatisfied = outstandingMandatory.length === 0 && mandatoryItems.length > 0;

  const formatDoc = (item) => ({
    type: item.type,
    name: item.name,
    description: item.description || item.name,
    status: item.status,
    is_mandatory: item.isMandatory,
    reason: item.latestReason || null,
  });

  let summaryStatement;
  if (allMandatorySatisfied) {
    summaryStatement = "All mandatory documents have been satisfied and verified.";
  } else {
    const parts = [];
    if (actionRequiredItems.length > 0) parts.push(`${actionRequiredItems.length} require action/re-upload`);
    if (pendingItems.length > 0) parts.push(`${pendingItems.length} pending submission`);
    if (exceptionItems.length > 0) parts.push(`${exceptionItems.length} under review`);
    summaryStatement = `${satisfiedItems.length} of ${mandatoryItems.length} mandatory documents are satisfied. Outstanding: ${parts.join(", ")}.`;
  }

  return {
    total_count: items.length,
    mandatory_count: mandatoryItems.length,
    satisfied_count: satisfiedItems.length,
    pending_count: pendingItems.length,
    action_required_count: actionRequiredItems.length,
    exception_count: exceptionItems.length,
    outstanding_mandatory_count: outstandingMandatory.length,
    all_mandatory_satisfied: allMandatorySatisfied,
    satisfied_documents: satisfiedItems.map((i) => i.name),
    pending_documents: pendingItems.map((i) => i.name),
    action_required_documents: actionRequiredItems.map(formatDoc),
    exception_documents: exceptionItems.map(formatDoc),
    summary_statement: summaryStatement,
  };
}

/**
 * Builds the structured application context for the AI service.
 * Includes authorized application stage, checklist state, requested loan
 * amount, property details, and stage history. Does NOT expose officer PII
 * or other applicants' data.
 */
function buildApplicationContext(
  application,
  latestDocumentByItem,
  stageHistoryRows,
  applicantApplications = [],
  applicantName = null
) {
  const mandatoryItems = application.checklistItems.filter((item) => item.isMandatory);
  const loanPaise = application.requestedLoanAmount != null ? Number(application.requestedLoanAmount) : null;
  const propPaise = application.estimatedPropertyValue != null ? Number(application.estimatedPropertyValue) : null;
  const loanInr = loanPaise != null ? loanPaise / 100 : null;
  const propInr = propPaise != null ? propPaise / 100 : null;

  const resolvedName =
    applicantName || (application.applicant ? application.applicant.name : null);

  const appsList =
    applicantApplications && applicantApplications.length > 0
      ? applicantApplications
      : [application];

  const checklistSummary = computeAuthoritativeChecklistSummary(
    application.checklistItems,
    latestDocumentByItem
  );

  return {
    application_id: application.id,
    application_reference: application.id,
    applicant_name: resolvedName,
    applicant_application_count: appsList.length,
    applicant_applications: appsList.map((app) => {
      const appLoanPaise = app.requestedLoanAmount != null ? Number(app.requestedLoanAmount) : null;
      const appLoanInr = appLoanPaise != null ? appLoanPaise / 100 : null;
      return {
        id: app.id,
        status: app.status,
        stage: app.currentStage ? app.currentStage.name : null,
        property_address: app.propertyAddress || null,
        property_type: app.propertyType || null,
        requested_loan_amount_formatted: appLoanInr != null ? `₹${appLoanInr.toLocaleString("en-IN")}` : null,
        is_current: app.id === application.id,
      };
    }),
    status: application.status,
    current_stage: application.currentStage ? application.currentStage.name : null,
    requested_loan_amount_inr: loanInr,
    requested_loan_amount_formatted: loanInr != null ? `₹${loanInr.toLocaleString("en-IN")}` : null,
    estimated_property_value_inr: propInr,
    estimated_property_value_formatted: propInr != null ? `₹${propInr.toLocaleString("en-IN")}` : null,
    property_type: application.propertyType || null,
    property_address: application.propertyAddress || null,
    checklist: application.checklistItems.map((item) => {
      const latest = latestDocumentByItem ? latestDocumentByItem.get(item.id) : undefined;
      return {
        type: item.requiredDocumentType,
        description: item.description,
        status: item.status,
        is_mandatory: item.isMandatory,
        latest_validation_result: latest ? latest.validationStatus : null,
        latest_reason: latest ? latest.validationReason : null,
        review_decision: item.reviewDecision,
        review_reason: item.reviewReason,
      };
    }),
    checklist_summary: checklistSummary,
    outstanding_mandatory_count: checklistSummary.outstanding_mandatory_count,
    needs_attention:
      application.status === "ON_HOLD" ||
      checklistSummary.action_required_count > 0 ||
      checklistSummary.exception_count > 0,
    stage_history: stageHistoryRows
      .slice(0, CONTEXT_STAGE_HISTORY_LIMIT)
      .reverse()
      .map((entry) => ({
        previous_stage: entry.previousStage ? entry.previousStage.name : null,
        new_stage: entry.newStage.name,
        changed_at: entry.changedAt ? new Date(entry.changedAt).toISOString() : null,
      })),
  };
}

const copilotService = {
  /**
   * Conversation history for one owned application, chronological ascending
   * (oldest first; page 1 starts at the oldest message). Applicants can read
   * only their own conversation.
   * Stored in DB and retained for 7 days.
   */
  async getConversation(user, applicationId, { page, pageSize }) {
    const application = await requireOwnedApplication(applicationId, user);
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const where = {
      applicationId: application.id,
      createdAt: { gte: sevenDaysAgo },
    };
    const [items, total] = await prisma.$transaction([
      prisma.message.findMany({
        where,
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.message.count({ where }),
    ]);
    const { messageToApi } = require("../lib/serializers");
    return { items: items.map(messageToApi), page, pageSize, total };
  },

  /**
   * One copilot turn (approved LLD 4 flow):
   * 1. authorize + resolve live application data;
   * 2. persist the user message;
   * 3. send question + minimal context + recent (PII-safe) history to the AI
   *    service;
   * 4. validate the response, persist the assistant message and return the
   *    approved CopilotAnswerResponse shape.
   *
   * Failure behaviour: the user message stays persisted (honest record of the
   * question asked) but NO assistant message is created for failed/timeout/
   * malformed AI responses. The applicant can simply ask again.
   */
  async ask(user, applicationId, message) {
    const t0 = process.hrtime.bigint();
    const requestId = `req_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const application = await requireOwnedApplication(applicationId, user);
    const [latestDocumentByItem, stageHistoryRows, applicantApplications] = await Promise.all([
      applicationRepository.latestDocumentsByItem(application.checklistItems.map((item) => item.id)),
      applicationRepository.listStageHistory(application.id),
      prisma.application.findMany({
        where: { applicantId: user.id },
        include: { currentStage: true },
        orderBy: { createdAt: "desc" },
      }),
    ]);
    const tAuthContext = Number(process.hrtime.bigint() - t0) / 1e6;

    const tPersistUser0 = process.hrtime.bigint();
    const userMessage = await prisma.message.create({
      data: {
        applicationId: application.id,
        senderId: user.id,
        senderType: "APPLICANT",
        content: message,
      },
    });
    const tUserPersist = Number(process.hrtime.bigint() - tPersistUser0) / 1e6;

    const historyRows = await prisma.message.findMany({
      where: { applicationId: application.id },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: RECENT_HISTORY_LIMIT + 1,
    });
    const conversationHistory = historyRows
      .filter((row) => row.id !== userMessage.id)
      .slice(0, RECENT_HISTORY_LIMIT)
      .reverse()
      .map((row) => ({
        sender_type: row.senderType,
        content: row.content,
        created_at: row.createdAt ? new Date(row.createdAt).toISOString() : null,
      }));

    const tAi0 = process.hrtime.bigint();
    let observation;
    try {
      observation = await aiClient.askCopilot({
        question: message,
        applicationContext: buildApplicationContext(
          application,
          latestDocumentByItem,
          stageHistoryRows,
          applicantApplications,
          user.name || (application.applicant ? application.applicant.name : null)
        ),
        conversationHistory,
        requestId,
      });
    } catch (err) {
      if (err instanceof aiClient.AiServiceError) {
        throw err.code === "AI_SERVICE_TIMEOUT"
          ? ApiError.aiServiceTimeout()
          : ApiError.aiServiceError();
      }
      throw err;
    }
    const tAi = Number(process.hrtime.bigint() - tAi0) / 1e6;

    if (observation.status === "LLM_TIMEOUT") {
      throw ApiError.aiServiceTimeout();
    }
    if (observation.status === "LLM_FAILED") {
      throw ApiError.aiServiceError(observation.message || "AI service is unavailable. Please start Ollama and try again.");
    }

    const tPersistAssistant0 = process.hrtime.bigint();
    const assistantMessage = await prisma.message.create({
      data: {
        applicationId: application.id,
        senderId: null,
        senderType: "COPILOT",
        content: observation.answer,
      },
    });
    const tAssistantPersist = Number(process.hrtime.bigint() - tPersistAssistant0) / 1e6;
    const tTotal = Number(process.hrtime.bigint() - t0) / 1e6;

    const { messageToApi } = require("../lib/serializers");

    // Citations are only mapped when approved knowledge passages were retrieved and cited.
    // Never fabricate or attach fallback citations for greetings, conversational turns, or out-of-scope replies.
    const mappedSources = (observation.sources || []).map((source) => ({
      title: source.title,
      ...(source.document_name !== undefined && source.document_name !== null
        ? { documentName: source.document_name }
        : {}),
      ...(source.section !== undefined && source.section !== null ? { section: source.section } : {}),
      ...(source.reference !== undefined && source.reference !== null
        ? { reference: source.reference }
        : {}),
    }));

    return {
      requestId,
      userMessage: messageToApi(userMessage),
      assistantMessage: messageToApi(assistantMessage),
      answer: observation.answer,
      sources: mappedSources,
      timings: {
        auth_context_lookup_ms: Math.round(tAuthContext * 100) / 100,
        db_persistence_ms: Math.round((tUserPersist + tAssistantPersist) * 100) / 100,
        ai_service_ms: Math.round(tAi * 100) / 100,
        ai_timings: observation.timings || null,
        total_backend_ms: Math.round(tTotal * 100) / 100,
      },
    };
  },
};

module.exports = copilotService;
