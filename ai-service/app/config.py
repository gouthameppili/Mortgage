"""Haven AI service configuration (Phase 1 infrastructure + Phase 4 validation).

Env prefix is AI_ (pydantic-settings). OLLAMA_BASE_URL is additionally
accepted without the prefix for compatibility with the committed .env.example.
"""

from __future__ import annotations

from pathlib import Path

from dotenv import load_dotenv
from pydantic_settings import BaseSettings, SettingsConfigDict

from pydantic import AliasChoices, Field

load_dotenv()

PROJECT_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="AI_",
        env_file=".env",
        extra="ignore",
        populate_by_name=True,
    )

    service_port: int = 8000
    service_host: str = "127.0.0.1"

    ollama_base_url: str = Field(
        default="http://127.0.0.1:11434",
        validation_alias=AliasChoices("AI_OLLAMA_BASE_URL", "OLLAMA_BASE_URL"),
    )
    llm_provider: str = "ollama"
    llm_model: str = Field(
        default="qwen2.5:3b",
        validation_alias=AliasChoices("AI_LLM_MODEL", "LLM_MODEL"),
    )
    embedding_provider: str = "ollama"
    embedding_model: str = "nomic-embed-text"

    # Approved working defaults for document validation (the Node backend may
    # override per request): 120 s LLM call timeout, max 2 attempts, 300 s
    # overall validation budget (Docling extraction time counts within it).
    llm_call_timeout_s: float = 120.0
    llm_max_attempts: int = 2
    validation_budget_s: float = 300.0

    # Phase 5 Status Copilot: Chroma retrieval over the approved knowledge
    # base and bounded generation defaults (the Node backend may override the
    # per-request LLM timeout).
    chroma_collection_name: str = "mortgage_knowledge"
    copilot_retrieval_k: int = 4
    copilot_retrieval_max_distance: float | None = 0.95
    copilot_history_messages: int = 8
    copilot_max_context_chars: int = 6000
    copilot_llm_timeout_s: float = 90.0
    copilot_max_attempts: int = 2

    # OpenTelemetry / Jaeger observability
    otel_enabled: bool = True
    otel_service_name: str = "haven-ai-service"
    otel_exporter_otlp_endpoint: str = Field(
        default="http://localhost:4318/v1/traces",
        validation_alias=AliasChoices("AI_OTEL_EXPORTER_OTLP_ENDPOINT", "OTEL_EXPORTER_OTLP_ENDPOINT"),
    )

    chroma_dir: Path = PROJECT_ROOT / "storage" / "chroma"
    processed_dir: Path = PROJECT_ROOT / "storage" / "processed"
    upload_dir: Path = PROJECT_ROOT / "storage" / "uploads"


settings = Settings()
