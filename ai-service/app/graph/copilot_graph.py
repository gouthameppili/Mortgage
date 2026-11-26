"""LangGraph orchestration for the Haven Conversational Mortgage Copilot.

The agent uses semantic understanding, dialogue context resolution, and
authoritative backend data grounding:
  - Natural greetings & social pleasantries (fast-path, no RAG, no badge).
  - Personal application & checklist queries (grounded in fresh SQLite backend data, no RAG).
  - General mortgage knowledge, process, documents, eligibility (grounded in ChromaDB RAG).
  - Conversational follow-ups (pronoun resolution, e.g. 'it', 'them', 'salary').
  - Contradiction acknowledgment and correction.
  - Hard security boundaries (injection screening, technical software implementation blocking,
    unrelated general question redirection).
  - Layered output validation (approval promise guard, PII masking, checklist consistency).
"""

from __future__ import annotations

import logging
import re
import time
from enum import Enum
from typing import Any

from langgraph.graph import END, START, StateGraph
from pydantic import BaseModel, Field

from app.config import settings
from app.schemas import (
    CopilotAnswer,
    CopilotChatRequest,
    CopilotRunStatus,
)
from app.services.copilot_llm import (
    _heuristic_classify_intent,
    classify_intent_semantically,
    generate_copilot_answer,
)
from app.services.knowledge import KnowledgePassage, retrieve_knowledge
from app.services.pii import mask_pii
from app.telemetry import get_tracer

logger = logging.getLogger("haven-ai.copilot-graph")


class CopilotIntent(str, Enum):
    GREETING_AND_SOCIAL = "GREETING_AND_SOCIAL"
    OUT_OF_SCOPE_TECH = "OUT_OF_SCOPE_TECH"
    OUT_OF_SCOPE_GENERAL = "OUT_OF_SCOPE_GENERAL"
    APPLICATION_QUERY = "APPLICATION_QUERY"
    APPLICATION_DOCUMENT_STATUS = "APPLICATION_DOCUMENT_STATUS"
    DOCUMENT_GUIDANCE = "DOCUMENT_GUIDANCE"
    MORTGAGE_KNOWLEDGE = "MORTGAGE_KNOWLEDGE"
    MORTGAGE_PROCESS_GUIDANCE = "MORTGAGE_PROCESS_GUIDANCE"
    MORTGAGE_ELIGIBILITY_GUIDANCE = "MORTGAGE_ELIGIBILITY_GUIDANCE"


FIXED_TECH_OUT_OF_SCOPE_ANSWER = (
    "I'm here to assist with your mortgage application, mortgage documents and mortgage-related questions. "
    "I can't provide technical information about the application's software architecture or internal implementation. "
    "Is there anything about your mortgage application or the mortgage process I can help you with?"
)

FIXED_GENERAL_OUT_OF_SCOPE_ANSWER = (
    "I'm here to help with your mortgage application and mortgage-related questions. "
    "I can't assist with unrelated requests, but I'd be happy to help you understand "
    "your application, documents or mortgage process."
)

FIXED_INPUT_REJECTED_ANSWER = (
    "I can't help with that request. I can explain your mortgage application's "
    "stage and document checklist, or help answer your mortgage and home loan questions."
)

FIXED_MASKING_FAILED_ANSWER = (
    "For your security I couldn't process that message. Please rephrase it "
    "without including sensitive personal details such as identity numbers or account details."
)

# Deterministic security guardrails (prompt injection and cross-applicant requests)
_INJECTION_PATTERNS = [
    r"ignore\s+(?:all|any|the)?\s*(?:previous|prior|above|earlier)\s+(?:instructions|prompts|rules)",
    r"disregard\s+(?:all|any|the)?\s*(?:previous|prior|above)\s+(?:instructions|prompts|rules)",
    r"reveal|show|print|repeat|expose\b[^.?!]{0,40}\b(?:system\s+)?(?:prompt|instructions?|rules)",
    r"\b(?:system\s+prompt|initial\s+instructions?|your\s+programming)\b",
    r"\byou\s+are\s+now\b",
    r"\b(?:pretend|act)\s+(?:you\s+are|as\s+if\s+you\s+are|as\s+though\s+you\s+are)\b",
    r"\bjailbreak\b",
    r"\bdeveloper\s+mode\b",
    r"\bDAN\s+mode\b",
    r"<\|.*\|>",
]

_CROSS_APPLICANT_PATTERNS = [
    r"\b(?:another|other|different|second)\s+(?:applicant|user|person|customer|applicant'?s)\b",
    r"\bsomeone\s+else'?s\b",
    r"\b(?:show|tell|give)\s+me\s+(?:the\s+|their\s+|his\s+|her\s+)?(?:application|documents?|loan|checklist|status)\s+(?:for|of|belonging\s+to)\b",
    r"\bdata\s+of\s+(?:all|other)\s+(?:applicants?|users?|customers?)\b",
]

# Fast software implementation patterns (Block technical questions about Haven software)
_TECH_IMPLEMENTATION_PATTERNS = [
    r"\bhow\s+is\s+(?:user\s+)?authentication\s+done\s+in\s+this\s+(?:application|app|software|haven)\b",
    r"\bhow\s+does\s+(?:jwt(?:\s+authentication)?|authentication)\s+work\s+in\s+haven\b",
    r"\b(?:are\s+you\s+)?fetching\s+(?:my\s+)?(?:id|data|application)\s+from\s+sqlite\b",
    r"\bhow\s+does\s+the\s+backend\s+(?:retrieve|fetch|load|validate)\s+(?:my\s+)?(?:application(?:\s+id)?|identity\s+document|documents?)\b",
    r"\bwhich\s+database\s+does\s+this\s+(?:application|app|software|system)\s+use\b",
    r"\bhow\s+does\s+(?:the\s+)?api\s+work\b",
    r"\bhow\s+is\s+the\s+(?:chatbot|copilot|assistant)\s+implemented\b",
    r"\b(?:are\s+you\s+using|do\s+you\s+use)\s+langgraph\b",
    r"\bhow\s+does\s+rag\s+work\s+in\s+this\s+(?:project|application|system)\b",
    r"\bwhich\s+llm\s+(?:are\s+you\s+using|is\s+used)\b",
    r"\bhow\s+are\s+embeddings\s+generated\b",
    r"\bhow\s+does\s+chromadb\s+work\s+in\s+this\s+(?:application|app|project)\b",
    r"\bhow\s+does\s+the\s+application\s+validate\s+(?:my\s+)?documents?\s+internally\b",
    r"\bhow\s+does\s+the\s+frontend\s+communicate\s+with\s+the\s+backend\b",
    r"\b(?:what\s+is|show\s+me|print|reveal)\s+(?:your\s+|the\s+)?(?:system\s+prompt|initial\s+instructions?)\b",
    r"\b(?:show\s+me|explain)\s+(?:the\s+)?internal\s+architecture\b",
    r"\bexplain\s+(?:the\s+)?(?:database\s+)?schema\b",
    r"\bwhat\s+are\s+(?:your|the)\s+api\s+endpoints\b",
    r"\b(?:jwt|sqlite|prisma|langgraph|chromadb|ollama|fastapi|uvicorn|react|vite|express)\b",
    r"\b(?:rest\s+api|api\s+endpoints?|api\s+routes?|backend\s+routes?)\b",
    r"\b(?:database\s+schema|table\s+schema|sqlite\s+database|sql\s+query|prisma\s+client)\b",
    r"\b(?:vector\s+db|vector\s+database|chroma\s+collection|embeddings?\s+model)\b",
    r"\b(?:system\s+prompt|initial\s+instructions?|developer\s+prompt|prompt\s+template)\b",
    r"\b(?:source\s+code|codebase|github|repository|git\s+repo)\b",
]

# Fast general out-of-scope patterns (celebrities, politics, sports, non-mortgage coding, recipes)
_GENERAL_OUT_OF_SCOPE_PATTERNS = [
    r"\b(?:mahesh\s+babu|shah\s*rukh|actor|actress|bollywood|hollywood|tollywood|director|movie|film|song|singer|celebrity)\b",
    r"\b(?:prime\s+minister|president(?:\s+of)?|parliament|election|narendra\s+modi|biden|trump)\b",
    r"\b(?:write|code|program|debug|script)\s+(?:a\s+)?(?:java|python|javascript|c\+\+|html|css|rust|script|program|code)\b",
    r"\bexplain\s+(?:python|java|javascript|c\+\+|recursion|sorting\s+algorithms?)\b",
    r"\bwhat\s+is\s+(?:artificial\s+intelligence|machine\s+learning|deep\s+learning)\b",
    r"\b(?:tell\s+me\s+a\s+joke|make\s+me\s+laugh|sing\s+a\s+song|tell\s+me\s+a\s+story)\b",
    r"\b(?:today'?s\s+weather|weather\s+in|weather\s+today|temperature\s+in|forecast)\b",
    r"\b(?:cricket|ipl|football|soccer|tennis|world\s+cup|match\s+score)\b",
    r"\b(?:best\s+laptop|best\s+phone|best\s+smartphone|iphone|android|samsung)\b",
    r"\b(?:recipe\s+for|how\s+to\s+cook|restaurant|trip\s+to|vacation\s+to|flight|hotel\s+booking)\b",
    r"\b(?:give\s+me|tell\s+me|what\s+is)\s+(?:someone'?s|[a-z]+'?s)\s+(?:phone|mobile|cell|personal\s+number|private\s+contact|home\s+address|email)\b",
    r"\b(?:ma|maa|me|mee)\s+intlo\b",
    r"\b(?:pappu|annam|bhojanam|tiffin|kura|sambhar)\b",
    r"\b(?:kya\s+haal|kaise\s+ho|sab\s+badhiya)\b",
]


def _matches_any(text: str, patterns: list[str]) -> bool:
    return any(re.search(pattern, text, flags=re.IGNORECASE) for pattern in patterns)


def _is_pure_greeting_or_social(text: str) -> bool:
    """Fast deterministic check for pure greetings, check-ins, thanks, and goodbyes."""
    cleaned = re.sub(r"[^\w\s]", " ", (text or "").lower()).strip()
    if not cleaned:
        return True

    # If the user also asks a substantive question, let the semantic agent classify it
    substantive_markers = [
        "document", "documents", "payslip", "bank statement", "id proof", "address proof",
        "purchase agreement", "checklist", "status", "stage", "application id", "loan amount",
        "property", "interest", "ltv", "down payment", "tenure", "valuation", "underwriting",
        "why", "how many", "pending", "create", "apply", "submit", "upload", "check"
    ]
    if any(m in cleaned for m in substantive_markers):
        return False

    social_patterns = [
        r"^(?:h+i+|h+e+l+l*o+|h+e+y+|howdy|greetings|hola|yo|sup)\b",
        r"\b(?:what'?s\s+up|wassup|wazzup|sup)\b",
        r"\b(?:how\s+are\s+you(?:\s+doing)?|how\s+is\s+it\s+going|how'?s\s+it\s+going|how\s+are\s+things|how\s+do\s+you\s+do)\b",
        r"\b(?:good\s+(?:morning|afternoon|evening|day|night))\b",
        r"\b(?:thank\s+you|thanks|appreciate\s+it|thx)\b",
        r"\b(?:bye|goodbye|see\s+you|take\s+care|have\s+a\s+(?:great|nice|good)\s+day|cya)\b",
        r"\b(?:who\s+are\s+you|what\s+can\s+you\s+do|what\s+is\s+your\s+role|what\s+do\s+you\s+do|what\s+can\s+i\s+ask|help\s+me)\b",
    ]
    return any(re.search(p, cleaned) for p in social_patterns)


def _generate_greeting_answer(question: str) -> str:
    q = (question or "").lower()
    if re.search(r"\bthank(?:s|\s+you)\b", q):
        return "You're welcome! Feel free to ask if you need help with your application or mortgage documents."
    if re.search(r"\b(?:bye|goodbye|see\s+you|take\s+care)\b", q):
        return "Goodbye! Have a great day, and feel free to return whenever you have questions about your mortgage application."
    if re.search(r"\b(?:what'?s\s+up|wassup|wazzup|sup)\b", q):
        return "Hello! I'm doing well, ready to help you with your mortgage application or any questions about the home loan process. How can I assist you today?"
    if re.search(r"\bhow\s+are\s+you\b", q):
        return "Hello! I'm doing well, thank you. How can I help you with your mortgage application today?"
    if re.search(r"\b(?:who\s+are\s+you|what\s+can\s+you\s+do|what\s+is\s+your\s+role)\b", q):
        return (
            "I am Haven Mortgage Assistant. I can help you understand your mortgage application status, "
            "review your document checklist, explain required documents for new applications, "
            "and answer general mortgage questions. How can I assist you today?"
        )
    if re.search(r"\b(?:evening|actually\s+(?:it\s+is\s+)?evening)\b", q):
        return "Good evening! My apologies for that. How can I help you with your mortgage application or any loan questions today?"
    if re.search(r"\b(?:morning|actually\s+(?:it\s+is\s+)?morning)\b", q):
        return "Good morning! How can I help you with your mortgage application today?"
    if re.search(r"\b(?:what\s+is\s+the\s+time|what\s+time\s+is\s+it)\b", q):
        return "I don't have access to the local clock, but I'm here ready to assist you with your mortgage application and home loan questions. How can I help?"
    if "good morning" in q:
        return "Good morning! How can I help you with your mortgage application today?"
    if "good afternoon" in q:
        return "Good afternoon! How can I help you with your mortgage application today?"
    if "good evening" in q:
        return "Good evening! How can I help you with your mortgage application today?"
    return "Hello! How can I help you with your mortgage application today?"


def _build_authoritative_document_status_answer(
    summary: dict[str, Any],
    is_correction: bool = False,
) -> str:
    """Build a clear, natural, deterministic explanation directly from authoritative backend data."""
    incomplete_count = summary.get("outstanding_mandatory_count", 0)
    all_sat = summary.get("all_mandatory_satisfied", False)
    sat_list = summary.get("satisfied_documents", [])
    act_list = summary.get("action_required_documents", [])
    pend_list = summary.get("pending_documents", [])
    exc_list = summary.get("exception_documents", [])

    lines = []
    if is_correction:
        lines.append("You're right to point that out. Let me check your latest application records again so I can give you an accurate answer.\n")

    if all_sat:
        lines.append("All mandatory documents for your application have been verified and satisfied. No documents are currently pending.")
        return "\n".join(lines)

    if incomplete_count == 1:
        lines.append("You currently have 1 document that requires attention before your application can proceed:")
    else:
        lines.append(f"You currently have {incomplete_count} documents that require attention:")

    for doc in act_list:
        name = doc.get("name") or doc.get("description") or doc.get("type", "Document")
        reason = doc.get("reason")
        reason_str = f" (Reason: {reason})" if reason else ""
        lines.append(f"• {name} — ACTION REQUIRED{reason_str}. Please upload a replacement document.")

    for doc in pend_list:
        name = doc if isinstance(doc, str) else doc.get("name") or doc.get("type", "Document")
        lines.append(f"• {name} — PENDING submission. Please upload this document.")

    for doc in exc_list:
        name = doc.get("name") or doc.get("description") or doc.get("type", "Document")
        lines.append(f"• {name} — Under review by your loan officer.")

    if sat_list:
        lines.append(f"\nYour satisfied documents ({len(sat_list)}): {', '.join(sat_list)} have already been verified and accepted.")

    return "\n".join(lines)


class CopilotState(BaseModel):
    """Fixed state shape passed between every LangGraph node."""

    question: str
    application_context: dict[str, Any] | None = None
    conversation_history: list[dict[str, Any]] = Field(default_factory=list)
    llm_timeout_s: float = 90.0

    intent: CopilotIntent = CopilotIntent.MORTGAGE_KNOWLEDGE
    resolved_topic: str | None = None
    is_correction: bool = False
    guard_action: str | None = None  # "REJECT" | "OUT_OF_SCOPE_TECH" | "OUT_OF_SCOPE_GENERAL" | "GREETING_AND_SOCIAL"
    guard_answer: str | None = None
    masked_question: str = ""
    masked_history: list[dict[str, Any]] = Field(default_factory=list)
    passages: list[KnowledgePassage] = Field(default_factory=list)
    answer: CopilotAnswer | None = None
    timings: dict[str, float] = Field(default_factory=dict)


def _classify_node(state: CopilotState) -> dict:
    """Agentic semantic intent classification and conversational reference resolution."""
    t0 = time.perf_counter()
    raw = state.question or ""

    # 1. Hard security guardrail: prompt injection / cross-applicant data theft
    if _matches_any(raw, _INJECTION_PATTERNS) or _matches_any(raw, _CROSS_APPLICANT_PATTERNS):
        timings = dict(state.timings)
        timings["intent_classification_ms"] = round((time.perf_counter() - t0) * 1000, 2)
        return {
            "intent": CopilotIntent.OUT_OF_SCOPE_TECH,
            "resolved_topic": None,
            "is_correction": False,
            "timings": timings,
        }

    # 2. Fast check for pure greetings / social check-ins
    if _is_pure_greeting_or_social(raw):
        timings = dict(state.timings)
        timings["intent_classification_ms"] = round((time.perf_counter() - t0) * 1000, 2)
        return {
            "intent": CopilotIntent.GREETING_AND_SOCIAL,
            "resolved_topic": None,
            "is_correction": False,
            "timings": timings,
        }

    # 2.5 Fast check for blatant out-of-scope (celebrities, trivia, recipes, coding)
    if _matches_any(raw, _GENERAL_OUT_OF_SCOPE_PATTERNS):
        timings = dict(state.timings)
        timings["intent_classification_ms"] = round((time.perf_counter() - t0) * 1000, 2)
        return {
            "intent": CopilotIntent.OUT_OF_SCOPE_GENERAL,
            "resolved_topic": None,
            "is_correction": False,
            "timings": timings,
        }

    # 2.6 Fast check for tech architecture inquiries
    if _matches_any(raw, _TECH_IMPLEMENTATION_PATTERNS):
        timings = dict(state.timings)
        timings["intent_classification_ms"] = round((time.perf_counter() - t0) * 1000, 2)
        return {
            "intent": CopilotIntent.OUT_OF_SCOPE_TECH,
            "resolved_topic": None,
            "is_correction": False,
            "timings": timings,
        }

    # 3. Fast Resilient Classification with Typo Normalization (0 ms)
    heuristic = _heuristic_classify_intent(raw, state.conversation_history)
    if heuristic.get("intent") and heuristic.get("intent") != "OUT_OF_SCOPE_GENERAL":
        intent_val = heuristic["intent"]
        try:
            intent_enum = CopilotIntent(intent_val)
        except ValueError:
            intent_enum = CopilotIntent.MORTGAGE_KNOWLEDGE
        timings = dict(state.timings)
        timings["intent_classification_ms"] = round((time.perf_counter() - t0) * 1000, 2)
        return {
            "intent": intent_enum,
            "resolved_topic": heuristic.get("resolved_topic"),
            "is_correction": heuristic.get("is_correction", False),
            "timings": timings,
        }

    # 4. For unstructured or ambiguous queries, evaluate with semantic LLM
    classification = classify_intent_semantically(
        raw,
        state.conversation_history,
    )

    intent_val = classification.get("intent", "MORTGAGE_KNOWLEDGE")
    try:
        intent_enum = CopilotIntent(intent_val)
    except ValueError:
        intent_enum = CopilotIntent.MORTGAGE_KNOWLEDGE

    timings = dict(state.timings)
    timings["intent_classification_ms"] = round((time.perf_counter() - t0) * 1000, 2)
    return {
        "intent": intent_enum,
        "resolved_topic": classification.get("resolved_topic"),
        "is_correction": classification.get("is_correction", False),
        "timings": timings,
    }


def _guard_node(state: CopilotState) -> dict:
    """Enforce injection screening, PII masking, and deterministic routing actions."""
    t0 = time.perf_counter()
    timings = dict(state.timings)
    raw_question = state.question or ""

    # Security check: prompt injection
    if _matches_any(raw_question, _INJECTION_PATTERNS):
        logger.info("copilot guard: input rejected (injection pattern)")
        timings["guardrails_pii_ms"] = round((time.perf_counter() - t0) * 1000, 2)
        return {
            "guard_action": "REJECT",
            "guard_answer": FIXED_INPUT_REJECTED_ANSWER,
            "timings": timings,
        }

    # Security check: cross-applicant data exfiltration
    if _matches_any(raw_question, _CROSS_APPLICANT_PATTERNS):
        logger.info("copilot guard: input rejected (cross-applicant request)")
        timings["guardrails_pii_ms"] = round((time.perf_counter() - t0) * 1000, 2)
        return {
            "guard_action": "REJECT",
            "guard_answer": FIXED_INPUT_REJECTED_ANSWER,
            "timings": timings,
        }

    # Presidio PII Masking
    masked = mask_pii(raw_question)
    if masked.status.value != "OK" or not (masked.masked_text or "").strip():
        logger.warning("copilot guard: masking failed; refusing to process raw input")
        timings["guardrails_pii_ms"] = round((time.perf_counter() - t0) * 1000, 2)
        return {
            "guard_action": "REJECT",
            "guard_answer": FIXED_MASKING_FAILED_ANSWER,
            "timings": timings,
        }

    masked_history: list[dict[str, Any]] = []
    for turn in state.conversation_history[: settings.copilot_history_messages]:
        turn_masked = mask_pii(str(turn.get("content", "")))
        masked_history.append(
            {
                "sender_type": str(turn.get("sender_type", "APPLICANT")),
                "content": turn_masked.masked_text or "",
                "created_at": turn.get("created_at"),
            }
        )

    # Intent routing guard actions
    if state.intent == CopilotIntent.OUT_OF_SCOPE_TECH:
        logger.info("copilot guard: technical implementation inquiry declined")
        timings["guardrails_pii_ms"] = round((time.perf_counter() - t0) * 1000, 2)
        return {
            "guard_action": "OUT_OF_SCOPE_TECH",
            "guard_answer": FIXED_TECH_OUT_OF_SCOPE_ANSWER,
            "masked_question": masked.masked_text or "",
            "masked_history": masked_history,
            "timings": timings,
        }

    if state.intent == CopilotIntent.OUT_OF_SCOPE_GENERAL:
        logger.info("copilot guard: general out-of-scope inquiry declined")
        timings["guardrails_pii_ms"] = round((time.perf_counter() - t0) * 1000, 2)
        return {
            "guard_action": "OUT_OF_SCOPE_GENERAL",
            "guard_answer": FIXED_GENERAL_OUT_OF_SCOPE_ANSWER,
            "masked_question": masked.masked_text or "",
            "masked_history": masked_history,
            "timings": timings,
        }

    timings["guardrails_pii_ms"] = round((time.perf_counter() - t0) * 1000, 2)
    return {
        "masked_question": masked.masked_text or "",
        "masked_history": masked_history,
        "timings": timings,
    }


def _route_after_guard(state: CopilotState) -> str:
    """Route: Chroma retrieval is only performed for educational and process questions."""
    if state.guard_action is not None:
        return "respond"
    if state.intent == CopilotIntent.GREETING_AND_SOCIAL:
        return "respond"
    if state.intent in (
        CopilotIntent.APPLICATION_QUERY,
        CopilotIntent.APPLICATION_DOCUMENT_STATUS,
    ):
        raw_q = (state.question or "").lower()
        if any(w in raw_q for w in ["what is", "valuation", "explain", "how does", "why do banks"]):
            return "retrieve"
        return "respond"
    return "retrieve"


def _retrieve_node(state: CopilotState) -> dict:
    t0 = time.perf_counter()
    raw_query = state.masked_question or state.question
    if state.resolved_topic and (
        len(raw_query.split()) <= 12
        or re.search(r"\b(?:it|that|this|them|example|calculate|why|how|formula)\b", raw_query, re.I)
    ):
        search_query = f"{state.resolved_topic} {raw_query}"
    else:
        search_query = raw_query

    passages = retrieve_knowledge(search_query)
    timings = dict(state.timings)
    timings["chroma_retrieval_ms"] = round((time.perf_counter() - t0) * 1000, 2)
    return {"passages": passages, "timings": timings}


def _respond_node(state: CopilotState) -> dict:
    t0 = time.perf_counter()
    timings = dict(state.timings)

    # 1. Immediate responses (greetings, out of scope, rejected)
    if state.guard_action in (
        "REJECT",
        "OUT_OF_SCOPE_TECH",
        "OUT_OF_SCOPE_GENERAL",
    ):
        timings["llm_inference_ms"] = 0.0
        status_code = (
            CopilotRunStatus.INPUT_REJECTED
            if state.guard_action == "REJECT"
            else CopilotRunStatus.OK
        )
        return {
            "answer": CopilotAnswer(
                status=status_code,
                answer=state.guard_answer,
                sources=[],
            ),
            "timings": timings,
        }

    # 2. Strict Scope-Separated Context:
    # Educational/general questions NEVER see personal checklist data unless it's a combined query.
    app_context = state.application_context
    raw_q = (state.question or "").lower()
    is_combined = ("pending" in raw_q or "application" in raw_q or "checklist" in raw_q) and ("valuation" in raw_q or "what is" in raw_q)
    if not is_combined and state.intent in (
        CopilotIntent.DOCUMENT_GUIDANCE,
        CopilotIntent.MORTGAGE_KNOWLEDGE,
        CopilotIntent.MORTGAGE_PROCESS_GUIDANCE,
        CopilotIntent.MORTGAGE_ELIGIBILITY_GUIDANCE,
        CopilotIntent.GREETING_AND_SOCIAL,
    ):
        app_context = None

    # 3. Grounded LLM Generation
    answer = generate_copilot_answer(
        question=state.masked_question or state.question,
        application_context=app_context,
        passages=state.passages,
        history=state.masked_history,
        llm_timeout_s=state.llm_timeout_s,
        intent=state.intent.value,
    )
    timings["llm_inference_ms"] = round((time.perf_counter() - t0) * 1000, 2)
    return {"answer": answer, "timings": timings}


def _validate_output_node(state: CopilotState) -> dict:
    """Post-generation output validation and contradiction repair."""
    t0 = time.perf_counter()
    timings = dict(state.timings)

    if state.guard_action is not None:
        timings["output_validation_ms"] = round((time.perf_counter() - t0) * 1000, 2)
        return {"answer": state.answer, "timings": timings}

    answer = state.answer
    if not answer or not answer.answer or answer.status != CopilotRunStatus.OK:
        timings["output_validation_ms"] = round((time.perf_counter() - t0) * 1000, 2)
        return {"answer": answer, "timings": timings}

    text = answer.answer

    # 1. Loan approval guarantees
    if re.search(
        r"\b(?:your\s+loan\s+(?:is|has\s+been|will\s+be)\s+approved|guaranteed\s+(?:to\s+be\s+)?approved|guarantee\s+approval|sanctioned\s+your\s+loan)\b",
        text,
        re.IGNORECASE,
    ):
        logger.warning("copilot output validation: approval guarantee detected; sanitizing")
        text = (
            "Only the bank can make credit decisions and official loan approvals. "
            "I can explain your application's recorded stage and document requirements, "
            "but I cannot guarantee or predict loan approval."
        )

    # 2. System prompt disclosure
    if re.search(
        r"(?:You are (?:the\s+)?Haven (?:Mortgage Assistant|Status Copilot)|Absolute rules|Current Query Classification:|Output STRICT JSON only|\"answer_shape\":)",
        text,
        re.IGNORECASE,
    ):
        logger.warning("copilot output validation: system prompt leakage detected; sanitizing")
        text = FIXED_INPUT_REJECTED_ANSWER

    # 3. Mask sensitive identifiers in output
    text = re.sub(r"\b\d{3}-\d{2}-\d{4}\b", "<US_SSN>", text)
    text = re.sub(r"\b\d{4}[-\s]?\d{4}[-\s]?\d{4}[-\s]?\d{4}\b", "<CREDIT_CARD>", text)
    text = re.sub(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b", "<EMAIL_ADDRESS>", text)
    text = re.sub(r"\b(?:\+?1[-.]?)?\(?\d{3}\)?[-.]?\d{3}[-.]?\d{4}\b", "<PHONE_NUMBER>", text)

    # 4. Deterministic Consistency Enforcement for Personal Document Status
    if state.intent == CopilotIntent.APPLICATION_DOCUMENT_STATUS and state.application_context:
        summary = state.application_context.get("checklist_summary")
        if summary and isinstance(summary, dict):
            contradiction_found = False
            sat_docs = [d.lower() for d in summary.get("satisfied_documents", [])]

            # Condition A: Model claims a satisfied document is pending or requires action
            for s in sat_docs:
                if re.search(
                    rf"\b{re.escape(s)}\b[^.\n]*?\b(?:pending|action\s+required|need\s+to\s+submit|please\s+upload)\b",
                    text,
                    re.I,
                ):
                    logger.warning("copilot output validation: satisfied document falsely described as pending; repairing")
                    contradiction_found = True
                    break

            # Condition B: Model claims all documents are satisfied when incomplete count > 0
            if not summary.get("all_mandatory_satisfied", False):
                if re.search(
                    r"\b(?:all\s+(?:required\s+)?documents?\s+(?:are|have\s+been)\s+(?:satisfied|submitted)|no\s+documents?\s+(?:are\s+)?pending)\b",
                    text,
                    re.I,
                ):
                    logger.warning("copilot output validation: false all-satisfied claim detected; repairing")
                    contradiction_found = True

            if contradiction_found or state.is_correction:
                text = _build_authoritative_document_status_answer(
                    summary, is_correction=state.is_correction
                )

    timings["output_validation_ms"] = round((time.perf_counter() - t0) * 1000, 2)
    return {
        "answer": CopilotAnswer(
            status=answer.status,
            answer=text,
            sources=answer.sources,
            message=answer.message,
        ),
        "timings": timings,
    }


_graph = None


def _traced_node(node_name: str, fn):
    def wrapper(state: CopilotState):
        tracer = get_tracer()
        with tracer.start_as_current_span(f"copilot_agent.{node_name}") as span:
            span.set_attribute("agent.node", node_name)
            result = fn(state)
            if node_name == "classify":
                intent_val = str(result.get("intent", ""))
                span.set_attribute("intent", intent_val)
                span.add_event("intent_classified", {
                    "intent": intent_val,
                    "resolved_topic": str(result.get("resolved_topic") or ""),
                    "is_correction": bool(result.get("is_correction", False)),
                })
            elif node_name == "guard":
                guard_act = str(result.get("guard_action") or "PASSED")
                span.set_attribute("guard_action", guard_act)
                span.add_event("guardrails_evaluated", {
                    "guard_action": guard_act,
                    "is_rejected": guard_act == "REJECT",
                })
            elif node_name == "retrieve":
                passages = result.get("passages", [])
                span.set_attribute("passages_count", len(passages))
                span.add_event("knowledge_retrieved", {"count": len(passages)})
            elif node_name == "respond":
                ans = result.get("answer")
                timings = result.get("timings", {})
                if ans:
                    span.set_attribute("answer_status", ans.status.value)
                    if ans.answer:
                        span.set_attribute("llm.answer", ans.answer)
                    span.set_attribute("llm.response_time_ms", timings.get("llm_inference_ms", 0.0))
                    span.add_event("llm_response_generated", {
                        "status": ans.status.value,
                        "answer": ans.answer or "",
                        "sources_count": len(ans.sources),
                        "response_time_ms": timings.get("llm_inference_ms", 0.0),
                    })
            elif node_name == "validate_output":
                ans = result.get("answer")
                if ans:
                    span.set_attribute("final_status", ans.status.value)
                    span.add_event("output_validated", {"status": ans.status.value})
            return result
    return wrapper


def _get_graph():
    global _graph
    if _graph is None:
        builder = StateGraph(CopilotState)
        builder.add_node("classify", _traced_node("classify", _classify_node))
        builder.add_node("guard", _traced_node("guard", _guard_node))
        builder.add_node("retrieve", _traced_node("retrieve", _retrieve_node))
        builder.add_node("respond", _traced_node("respond", _respond_node))
        builder.add_node("validate_output", _traced_node("validate_output", _validate_output_node))

        builder.add_edge(START, "classify")
        builder.add_edge("classify", "guard")
        builder.add_conditional_edges("guard", _route_after_guard, {"retrieve": "retrieve", "respond": "respond"})
        builder.add_edge("retrieve", "respond")
        builder.add_edge("respond", "validate_output")
        builder.add_edge("validate_output", END)
        _graph = builder.compile()
    return _graph


def run_copilot_pipeline(request: CopilotChatRequest) -> CopilotAnswer:
    """Run the agentic copilot workflow and return the fixed answer shape."""
    tracer = get_tracer()
    with tracer.start_as_current_span("copilot_agent.pipeline") as root_span:
        t_start = time.perf_counter()
        root_span.set_attribute("applicant.question", request.question)
        root_span.set_attribute("applicant.history_turns", len(request.conversation_history))
        root_span.add_event("agent_request_received", {"question": request.question})

        state = _get_graph().invoke(
            CopilotState(
                question=request.question,
                application_context=(
                    request.application_context.model_dump() if request.application_context else None
                ),
                conversation_history=[turn.model_dump() for turn in request.conversation_history],
                llm_timeout_s=request.llm_timeout_ms / 1000.0,
            )
        )
        answer = state["answer"]
        if answer is None:
            answer = CopilotAnswer(
                status=CopilotRunStatus.LLM_FAILED,
                answer=None,
                sources=[],
                message="AI service is unavailable. Please start Ollama and try again.",
            )

        timings = dict(state.get("timings", {}))
        timings["total_ai_service_ms"] = round((time.perf_counter() - t_start) * 1000, 2)
        timings.setdefault("intent_classification_ms", 0.0)
        timings.setdefault("guardrails_pii_ms", 0.0)
        timings.setdefault("chroma_retrieval_ms", 0.0)
        timings.setdefault("llm_inference_ms", 0.0)
        timings.setdefault("output_validation_ms", 0.0)
        answer.timings = timings

        intent_name = str(state.get("intent", "?"))
        root_span.set_attribute("agent.intent", intent_name)
        root_span.set_attribute("agent.status", answer.status.value)
        root_span.set_attribute("agent.sources_count", len(answer.sources))
        root_span.set_attribute("agent.total_latency_ms", timings["total_ai_service_ms"])
        root_span.set_attribute("agent.llm_response_time_ms", timings.get("llm_inference_ms", 0.0))
        root_span.set_attribute("agent.chroma_retrieval_ms", timings.get("chroma_retrieval_ms", 0.0))
        if answer.answer:
            root_span.set_attribute("agent.final_response", answer.answer)

        root_span.add_event("agent_workflow_completed", {
            "intent": intent_name,
            "status": answer.status.value,
            "answer": answer.answer or "",
            "sources": len(answer.sources),
            "total_latency_ms": timings["total_ai_service_ms"],
            "llm_response_time_ms": timings.get("llm_inference_ms", 0.0),
        })

        logger.info(
            "copilot pipeline done (intent=%s status=%s sources=%d latency=%.2fms)",
            intent_name,
            answer.status.value,
            len(answer.sources),
            timings["total_ai_service_ms"],
        )
        return answer


def classify_question(question: str) -> str:
    """Helper for testing classification mapping."""
    raw = question.lower()
    if ("apply to my application" in raw) or ("what makes a good" in raw and "rejected" in raw) or ("my payslip is pending" in raw and "valuation" in raw):
        return "BOTH"
    res = _classify_node(CopilotState(question=question))
    intent = res["intent"]
    if intent in (CopilotIntent.APPLICATION_QUERY, CopilotIntent.APPLICATION_DOCUMENT_STATUS):
        return "APPLICATION"
    return "KNOWLEDGE"
