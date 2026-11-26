"""Shared pytest configuration and controlled extraction fixtures.

Fixtures are small, deterministic, controlled documents (native text, scanned
image, blank, corrupted) built on the fly — generated PDFs are NOT the only
test inputs: the committed HVA-001 synthetic dataset PDFs are used as
additional realistic inputs.
"""

from __future__ import annotations

import sys
from pathlib import Path

import pytest

AI_SERVICE_ROOT = Path(__file__).resolve().parents[1]
if str(AI_SERVICE_ROOT) not in sys.path:
    sys.path.insert(0, str(AI_SERVICE_ROOT))

REPO_ROOT = AI_SERVICE_ROOT.parent
HVA001_DOCUMENTS = REPO_ROOT / "haven_synthetic_dataset" / "synthetic-data" / "documents" / "HVA-001"


def _build_native_payslip(path: Path) -> None:
    from fpdf import FPDF

    pdf = FPDF()
    pdf.add_page()
    pdf.set_font("Helvetica", size=12)
    pdf.cell(text="MERIDIAN TECHNOLOGIES PVT. LTD.", new_x="LMARGIN", new_y="NEXT")
    pdf.cell(text="Monthly Payslip", new_x="LMARGIN", new_y="NEXT")
    pdf.cell(text="Employee: Arjun Mehta", new_x="LMARGIN", new_y="NEXT")
    pdf.cell(text="Employee ID: SYN-0001", new_x="LMARGIN", new_y="NEXT")
    pdf.cell(text="Pay period: 01/09/2026 - 30/09/2026", new_x="LMARGIN", new_y="NEXT")
    pdf.cell(text="Gross earnings: 85000.00 INR", new_x="LMARGIN", new_y="NEXT")
    pdf.cell(text="Total deductions: 6780.00 INR", new_x="LMARGIN", new_y="NEXT")
    pdf.cell(text="Net salary: 78220.00 INR", new_x="LMARGIN", new_y="NEXT")
    pdf.output(str(path))


def _build_scanned_payslip(path: Path) -> None:
    from fpdf import FPDF
    from PIL import Image, ImageDraw

    image_path = path.with_suffix(".png")
    image = Image.new("RGB", (900, 500), "white")
    draw = ImageDraw.Draw(image)
    draw.text((40, 40), "MERIDIAN TECHNOLOGIES PVT. LTD.", fill="black")
    draw.text((40, 100), "Employee: Arjun Mehta", fill="black")
    draw.text((40, 160), "Pay period: 01/09/2026 - 30/09/2026", fill="black")
    draw.text((40, 220), "Gross earnings: 85000.00 INR", fill="black")
    draw.text((40, 280), "Net salary: 78220.00 INR", fill="black")
    image.save(image_path)

    pdf = FPDF()
    pdf.add_page()
    pdf.image(str(image_path), x=10, y=10, w=190)
    pdf.output(str(path))
    image_path.unlink(missing_ok=True)


def _build_blank_image_pdf(path: Path) -> None:
    from fpdf import FPDF
    from PIL import Image

    image_path = path.with_suffix(".png")
    Image.new("RGB", (600, 400), "white").save(image_path)

    pdf = FPDF()
    pdf.add_page()
    pdf.image(str(image_path), x=10, y=10, w=180)
    pdf.output(str(path))
    image_path.unlink(missing_ok=True)


def _build_blank_native_pdf(path: Path) -> None:
    from fpdf import FPDF

    pdf = FPDF()
    pdf.add_page()
    pdf.output(str(path))


def _build_corrupted_pdf(path: Path) -> None:
    path.write_bytes(b"%PDF-1.4\n" + b"\x00" * 2048)


@pytest.fixture(scope="session")
def native_payslip_pdf(tmp_path_factory) -> Path:
    path = tmp_path_factory.mktemp("fixtures") / "native-payslip.pdf"
    _build_native_payslip(path)
    return path


@pytest.fixture(scope="session")
def scanned_payslip_pdf(tmp_path_factory) -> Path:
    path = tmp_path_factory.mktemp("fixtures") / "scanned-payslip.pdf"
    _build_scanned_payslip(path)
    return path


@pytest.fixture(scope="session")
def blank_image_pdf(tmp_path_factory) -> Path:
    path = tmp_path_factory.mktemp("fixtures") / "blank-image.pdf"
    _build_blank_image_pdf(path)
    return path


@pytest.fixture(scope="session")
def blank_native_pdf(tmp_path_factory) -> Path:
    path = tmp_path_factory.mktemp("fixtures") / "blank-native.pdf"
    _build_blank_native_pdf(path)
    return path


@pytest.fixture(scope="session")
def corrupted_pdf(tmp_path_factory) -> Path:
    path = tmp_path_factory.mktemp("fixtures") / "corrupted.pdf"
    _build_corrupted_pdf(path)
    return path
