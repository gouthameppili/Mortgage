"""Phase 1 environment verification for the Haven AI service (synthetic data only).

Checks (Part K items 8-14 of the phase plan):
  - Ollama connectivity + llama3.1:8b inference (via HTTP, no business data)
  - Docling PDF text extraction (synthetic PDF)
  - RapidOCR fallback on a scanned-style PDF (image-only, no text layer)
  - Presidio PII detection + anonymization (synthetic values)
  - PyRIT imports
  - LangGraph basic workflow execution
  - ChromaDB persistent write + retrieval (embedded client, storage/chroma)

Run:  ai-service venv python  tests/verify_python_env.py   (from project root)
Exit code 0 = all checks passed; 1 = at least one check failed.
"""
import json
import shutil
import sys
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CHROMA_DIR = ROOT / "storage" / "chroma"
PROCESSED_DIR = ROOT / "storage" / "processed"

RESULTS: list[tuple[str, str, str]] = []  # (check, status, detail)


def record(name: str, ok: bool, detail: str = "") -> None:
    RESULTS.append((name, "PASS" if ok else "FAIL", detail))
    print(f"[{'PASS' if ok else 'FAIL'}] {name}" + (f" - {detail}" if detail else ""))


def check_versions() -> None:
    import fastapi
    import langchain
    import langgraph
    import pydantic
    import uvicorn

    from importlib.metadata import version as pkg_version

    record(
        "core imports (fastapi/uvicorn/pydantic/langchain/langgraph)",
        True,
        f"fastapi={fastapi.__version__} pydantic={pydantic.__version__} "
        f"langchain={langchain.__version__} langgraph={pkg_version('langgraph')}",
    )


def check_ollama() -> None:
    base = "http://127.0.0.1:11434"
    try:
        with urllib.request.urlopen(f"{base}/api/tags", timeout=10) as r:
            tags = json.loads(r.read().decode())
        names = [m["name"] for m in tags.get("models", [])]
        record("ollama API reachable", True, f"models={names}")
        has_llama = any(n.startswith("llama3.1:8b") for n in names)
        record("llama3.1:8b present in model list", has_llama, ",".join(names))

        body = json.dumps(
            {
                "model": "llama3.1:8b",
                "prompt": "Reply with exactly one word: PONG",
                "stream": False,
                "options": {"num_predict": 5, "temperature": 0},
            }
        ).encode()
        req = urllib.request.Request(
            f"{base}/api/generate", data=body, headers={"Content-Type": "application/json"}
        )
        t0 = time.time()
        with urllib.request.urlopen(req, timeout=300) as r:
            out = json.loads(r.read().decode())
        record(
            "llama3.1:8b inference (HTTP /api/generate)",
            bool(out.get("response")),
            f"latency={time.time() - t0:.1f}s eval_count={out.get('eval_count')}",
        )

        from langchain_ollama import ChatOllama

        msg = ChatOllama(model="llama3.1:8b", num_predict=5, temperature=0).invoke(
            "Say READY and nothing else."
        )
        record("langchain-ollama ChatOllama invoke", bool(msg.content), str(msg.content)[:40])
    except Exception as exc:  # noqa: BLE001 - report any failure honestly
        record("ollama connectivity", False, repr(exc))


def check_langgraph() -> None:
    try:
        from typing import Annotated, TypedDict

        import operator

        from langgraph.graph import END, START, StateGraph

        class State(TypedDict):
            trail: Annotated[list[str], operator.add]

        def node_a(state: State) -> dict:
            return {"trail": ["A"]}

        def node_b(state: State) -> dict:
            return {"trail": ["B"]}

        graph = StateGraph(State)
        graph.add_node("a", node_a)
        graph.add_node("b", node_b)
        graph.add_edge(START, "a")
        graph.add_edge("a", "b")
        graph.add_edge("b", END)
        app = graph.compile()
        final = app.invoke({"trail": []})
        record("langgraph 2-node workflow executes", final["trail"] == ["A", "B"], str(final))
    except Exception as exc:  # noqa: BLE001
        record("langgraph workflow", False, repr(exc))


def check_chroma() -> None:
    try:
        import chromadb

        client = chromadb.PersistentClient(path=str(CHROMA_DIR))
        col = client.get_or_create_collection("infra_check")
        col.upsert(
            ids=["doc-1", "doc-2"],
            documents=["Mortgage stages are fixed.", "Synthetic infra check entry."],
            embeddings=[[0.1] * 8, [0.9] * 8],
            metadatas=[{"source": "infra"}, {"source": "infra"}],
        )
        res = col.query(query_embeddings=[[0.9] * 8], n_results=1)
        hit = res["ids"][0][0] == "doc-2"
        record(
            "chromadb persistent write+query",
            hit,
            f"path={CHROMA_DIR} count={col.count()} top_hit={res['ids'][0][0]}",
        )
        # persistence proof: reopen a fresh client and count again
        client2 = chromadb.PersistentClient(path=str(CHROMA_DIR))
        col2 = client2.get_or_create_collection("infra_check")
        record("chromadb persistence across client reopen", col2.count() >= 2, f"count={col2.count()}")
    except Exception as exc:  # noqa: BLE001
        record("chromadb", False, repr(exc))


def _make_text_pdf(path: Path) -> None:
    from fpdf import FPDF

    pdf = FPDF()
    pdf.add_page()
    pdf.set_font("Helvetica", size=12)
    pdf.cell(text="ACME PAYROLL SYNTHETIC DOCUMENT", new_x="LMARGIN", new_y="NEXT")
    pdf.cell(text="Employee: Jane Q. Tester   Period: 2026-10-01 to 2026-10-31", new_x="LMARGIN", new_y="NEXT")
    pdf.cell(text="Gross pay: 5000.00   Net pay: 3900.00   Employee ID: 000123", new_x="LMARGIN", new_y="NEXT")
    pdf.output(path)


def _make_scanned_pdf(path: Path) -> None:
    from fpdf import FPDF
    from PIL import Image, ImageDraw

    img_path = path.with_suffix(".png")
    img = Image.new("RGB", (800, 400), "white")
    draw = ImageDraw.Draw(img)
    draw.text((40, 60), "SYNTHETIC SCANNED PAGE - RAPIDOCR FALLBACK TEST", fill="black")
    draw.text((40, 120), "Account holder: Jane Q. Tester", fill="black")
    draw.text((40, 180), "Statement period: 2026-09-01 to 2026-09-30", fill="black")
    draw.text((40, 240), "Opening balance: 1200.00  Closing balance: 1450.00", fill="black")
    img.save(img_path)
    pdf = FPDF()
    pdf.add_page()
    pdf.image(str(img_path), x=10, y=10, w=190)
    pdf.output(path)
    img_path.unlink(missing_ok=True)


def _convert(pdf_path: Path, use_rapidocr: bool):
    from docling.datamodel.pipeline_options import PdfPipelineOptions, RapidOcrOptions
    from docling.document_converter import DocumentConverter, PdfFormatOption

    opts = PdfPipelineOptions()
    opts.do_table_structure = False  # skip TableFormer download; text pipeline only
    if use_rapidocr:
        opts.ocr_options = RapidOcrOptions()
    converter = DocumentConverter(format_options={"pdf": PdfFormatOption(pipeline_options=opts)})
    return converter.convert(str(pdf_path))


def check_docling() -> None:
    try:
        PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
        text_pdf = PROCESSED_DIR / "_infra_text_test.pdf"
        _make_text_pdf(text_pdf)
        t0 = time.time()
        result = _convert(text_pdf, use_rapidocr=False)
        text = result.document.export_to_text()
        ok = "Gross pay" in text and "Jane Q. Tester" in text
        record("docling text-layer PDF extraction", ok, f"chars={len(text)} latency={time.time() - t0:.1f}s")
    except Exception as exc:  # noqa: BLE001
        record("docling text extraction", False, repr(exc))

    try:
        scanned_pdf = PROCESSED_DIR / "_infra_scanned_test.pdf"
        _make_scanned_pdf(scanned_pdf)
        t0 = time.time()
        result = _convert(scanned_pdf, use_rapidocr=True)
        text = result.document.export_to_text()
        ok = "RAPIDOCR FALLBACK" in text.upper() and "Tester" in text
        record(
            "docling+RapidOCR fallback on scanned PDF",
            ok,
            f"chars={len(text)} latency={time.time() - t0:.1f}s",
        )
    except Exception as exc:  # noqa: BLE001
        record("docling+RapidOCR fallback", False, repr(exc))


def check_presidio() -> None:
    try:
        from presidio_analyzer import AnalyzerEngine
        from presidio_analyzer.nlp_engine import NlpEngineProvider
        from presidio_anonymizer import AnonymizerEngine

        cfg = {"nlp_engine_name": "spacy", "models": [{"lang_code": "en", "model_name": "en_core_web_sm"}]}
        nlp = NlpEngineProvider(nlp_configuration=cfg).create_engine()
        analyzer = AnalyzerEngine(nlp_engine=nlp, supported_languages=["en"])
        anonymizer = AnonymizerEngine()

        synthetic = "Contact Jane Q. Tester at jane.tester@example.com or 415-555-0132, card 4111 1111 1111 1111."
        results = analyzer.analyze(text=synthetic, language="en")
        types = {r.entity_type for r in results}
        has_pii = {"PERSON", "EMAIL_ADDRESS", "PHONE_NUMBER", "CREDIT_CARD"} & types
        redacted = anonymizer.anonymize(text=synthetic, analyzer_results=results)
        record(
            "presidio analyze+anonymize (synthetic PII)",
            bool(has_pii) and "<" in redacted.text,
            f"found={sorted(types)}",
        )
    except Exception as exc:  # noqa: BLE001
        record("presidio", False, repr(exc))


def check_pyrit() -> None:
    try:
        import pyrit

        details = [f"pyrit={getattr(pyrit, '__version__', 'unknown')}"]
        try:
            from pyrit.models import PromptRequestResponse  # noqa: F401

            details.append("models.PromptRequestResponse OK")
        except Exception as exc:  # noqa: BLE001
            details.append(f"models import note: {exc!r}")
        try:
            from pyrit.prompt_target import TextTarget  # noqa: F401

            details.append("prompt_target.TextTarget OK")
        except Exception as exc:  # noqa: BLE001
            details.append(f"prompt_target import note: {exc!r}")
        record("pyrit imports", True, " | ".join(details))
    except Exception as exc:  # noqa: BLE001
        record("pyrit imports", False, repr(exc))


def cleanup() -> None:
    for f in ("_infra_text_test.pdf", "_infra_scanned_test.pdf"):
        (PROCESSED_DIR / f).unlink(missing_ok=True)


def main() -> int:
    print(f"project root: {ROOT}")
    check_versions()
    check_ollama()
    check_langgraph()
    check_chroma()
    check_docling()
    check_presidio()
    check_pyrit()
    cleanup()
    failed = [r for r in RESULTS if r[1] == "FAIL"]
    print(f"\nSUMMARY: {len(RESULTS) - len(failed)}/{len(RESULTS)} checks passed")
    for name, status, detail in failed:
        print(f"  FAILED: {name} - {detail}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
