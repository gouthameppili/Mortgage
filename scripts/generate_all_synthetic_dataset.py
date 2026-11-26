"""
Comprehensive Synthetic Document Generator for Haven (BNK-07)
Completes Phase 8: HVA-002 through HVA-006 + 4 Variants.
Leaves HVA-001 untouched.
"""

import os
import io
import math
import random
from PIL import Image, ImageFilter, ImageEnhance, ImageDraw
import pypdfium2

from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, KeepTogether, HRFlowable
)
from reportlab.pdfgen import canvas

# Palette
PRIMARY = colors.HexColor("#1A365D")
SECONDARY = colors.HexColor("#2B6CB0")
TEXT_COLOR = colors.HexColor("#2D3748")
LIGHT_BG = colors.HexColor("#F7FAFC")
BORDER_COLOR = colors.HexColor("#CBD5E0")
ALERT_RED = colors.HexColor("#C53030")
ALERT_BG = colors.HexColor("#FFF5F5")
SUCCESS_GREEN = colors.HexColor("#276749")


class WatermarkCanvas(canvas.Canvas):
    """
    Two-pass canvas to dynamically compute total pages and stamp
    prominent synthetic watermarks and headers/footers on EVERY page.
    """
    def __init__(self, *args, app_fixture_info="", **kwargs):
        super().__init__(*args, **kwargs)
        self.pages = []
        self.app_fixture_info = app_fixture_info

    def showPage(self):
        self.pages.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        num_pages = len(self.pages)
        for page in self.pages:
            self.__dict__.update(page)
            self.draw_watermark_and_chrome(num_pages)
            super().showPage()
        super().save()

    def draw_watermark_and_chrome(self, num_pages):
        self.saveState()
        w, h = A4

        # 1. Top Alert Banner on every page
        self.setFillColor(ALERT_BG)
        self.rect(0, h - 24, w, 24, fill=1, stroke=0)
        self.setStrokeColor(ALERT_RED)
        self.setLineWidth(0.8)
        self.line(0, h - 24, w, h - 24)

        self.setFont("Helvetica-Bold", 8)
        self.setFillColor(ALERT_RED)
        top_text = "*** SYNTHETIC — NOT A VALID DOCUMENT — FOR DEMO / TEST PURPOSES ONLY ***"
        self.drawCentredString(w / 2.0, h - 16, top_text)

        # 2. Bottom Running Banner & Page Number on every page
        self.setFillColor(ALERT_BG)
        self.rect(0, 0, w, 22, fill=1, stroke=0)
        self.setStrokeColor(BORDER_COLOR)
        self.setLineWidth(0.5)
        self.line(0, 22, w, 22)

        self.setFont("Helvetica-Bold", 7.5)
        self.setFillColor(ALERT_RED)
        footer_text = "SYNTHETIC — NOT A VALID DOCUMENT"
        self.drawString(36, 8, footer_text)

        self.setFont("Helvetica", 7.5)
        self.setFillColor(TEXT_COLOR)
        info_text = f"Haven Mortgage Capstone Fixture | Page {self._pageNumber} of {num_pages}"
        self.drawRightString(w - 36, 8, info_text)

        # 3. Prominent Diagonal Background Watermark across every page
        self.setFont("Helvetica-Bold", 38)
        self.setFillColor(colors.HexColor("#E2E8F0"), alpha=0.35)
        self.translate(w / 2.0, h / 2.0)
        self.rotate(45)
        self.drawCentredString(0, 0, "SYNTHETIC — NOT A VALID DOCUMENT")

        self.restoreState()


def render_pdf_to_scanned_pdf(input_pdf_path, output_pdf_path, quality="normal"):
    """
    Renders vector PDF to images, adds realistic scan effects, and saves as a pure raster image PDF.
    quality: 'normal' (legible scan), 'low' (mild skew, lower contrast), 'unreadable' (heavy blur and occlusion).
    """
    pdf = pypdfium2.PdfDocument(input_pdf_path)
    scanned_images = []

    for page_idx in range(len(pdf)):
        page = pdf[page_idx]
        pil_img = page.render(scale=2.0).to_pil()  # ~150-200 DPI

        # Convert to RGB
        pil_img = pil_img.convert("RGB")

        if quality == "normal":
            # Realistic slight scanner skew (0.2 - 0.4 degrees)
            angle = 0.3 if page_idx % 2 == 0 else -0.25
            pil_img = pil_img.rotate(angle, resample=Image.BICUBIC, expand=False, fillcolor=(255, 255, 255))
            # Slight contrast adjustment
            enhancer = ImageEnhance.Contrast(pil_img)
            pil_img = enhancer.enhance(1.08)
            # Slight brightness adjustment (paper tone)
            bright = ImageEnhance.Brightness(pil_img)
            pil_img = bright.enhance(0.98)

        elif quality == "low":
            # Mild skew (1.2 degrees) and reduced contrast
            pil_img = pil_img.rotate(1.2, resample=Image.BICUBIC, expand=False, fillcolor=(250, 250, 248))
            enhancer = ImageEnhance.Contrast(pil_img)
            pil_img = enhancer.enhance(0.72)  # Reduced contrast
            bright = ImageEnhance.Brightness(pil_img)
            pil_img = bright.enhance(0.92)  # Grayish paper tone

        elif quality == "unreadable":
            # Severe blur and occlusion preventing reliable extraction
            pil_img = pil_img.filter(ImageFilter.GaussianBlur(radius=7.5))
            draw = ImageDraw.Draw(pil_img)
            w, h = pil_img.size
            # Draw dark occlusion bands across transaction data
            draw.rectangle([w * 0.1, h * 0.35, w * 0.9, h * 0.55], fill=(40, 40, 40, 230))
            draw.rectangle([w * 0.15, h * 0.65, w * 0.85, h * 0.82], fill=(60, 60, 60, 230))

        scanned_images.append(pil_img)

    if scanned_images:
        scanned_images[0].save(
            output_pdf_path,
            save_all=True,
            append_images=scanned_images[1:],
            resolution=150.0
        )


def build_payslip_generic(output_path, applicant, omit_employer=False):
    """
    Builds a Payslip PDF matching canonical data.
    If omit_employer=True (for HVA-004), omits the employer name block.
    """
    doc = SimpleDocTemplate(
        output_path,
        pagesize=A4,
        leftMargin=36,
        rightMargin=36,
        topMargin=40,
        bottomMargin=36
    )

    styles = getSampleStyleSheet()
    normal = styles['Normal']

    title_style = ParagraphStyle(
        'PTitle', parent=normal, fontName='Helvetica-Bold', fontSize=13, leading=17, textColor=PRIMARY, alignment=1
    )
    subtitle_style = ParagraphStyle(
        'PSub', parent=normal, fontName='Helvetica', fontSize=8.5, leading=12, textColor=TEXT_COLOR, alignment=1
    )
    sec_heading = ParagraphStyle(
        'PSec', parent=normal, fontName='Helvetica-Bold', fontSize=9.5, leading=13, textColor=PRIMARY
    )
    cell_bold = ParagraphStyle('CB', parent=normal, fontName='Helvetica-Bold', fontSize=8, leading=11, textColor=TEXT_COLOR)
    cell_regular = ParagraphStyle('CR', parent=normal, fontName='Helvetica', fontSize=8, leading=11, textColor=TEXT_COLOR)
    cell_right = ParagraphStyle('CRight', parent=normal, fontName='Helvetica', fontSize=8, leading=11, textColor=TEXT_COLOR, alignment=2)
    cell_right_bold = ParagraphStyle('CRightB', parent=normal, fontName='Helvetica-Bold', fontSize=8, leading=11, textColor=TEXT_COLOR, alignment=2)

    emp_info = applicant['employment']
    sal_info = applicant['monthly_salary']
    bank_info = applicant['bank_account']
    name = applicant['full_legal_name']
    aid = applicant['applicant_id']

    story = []
    story.append(Spacer(1, 4))

    if not omit_employer:
        story.append(Paragraph(emp_info['employer_name'].upper(), title_style))
        story.append(Paragraph(
            f"{emp_info['employment_address']['line1']}, {emp_info['employment_address']['city']}, "
            f"{emp_info['employment_address']['state']} - {emp_info['employment_address']['postal_code']}, India<br/>"
            f"CIN: U72200TG2020PTC{random.randint(100000, 999999)} (Synthetic) | Email: payroll@fictional.org",
            subtitle_style
        ))
    else:
        # Deliberate Omission for HVA-004
        story.append(Paragraph("[EMPLOYER DETAILS OMITTED IN FIXTURE FOR FIELD-PRESENCE VALIDATION TEST]", ParagraphStyle('Omit', parent=title_style, textColor=ALERT_RED)))
        story.append(Paragraph("Address: [NOT PROVIDED] | Registration: [NOT PROVIDED]", subtitle_style))

    story.append(Spacer(1, 8))
    story.append(HRFlowable(width="100%", thickness=1, color=PRIMARY, spaceBefore=2, spaceAfter=8))

    story.append(Paragraph("PAYSLIP FOR THE MONTH OF OCTOBER 2026", title_style))
    story.append(Spacer(1, 8))

    emp_data = [
        [
            Paragraph("<b>Employee Name:</b>", cell_regular),
            Paragraph(name, cell_bold),
            Paragraph("<b>Employee ID:</b>", cell_regular),
            Paragraph(f"SYN-EMP-{aid[-3:]}", cell_bold),
        ],
        [
            Paragraph("<b>Designation:</b>", cell_regular),
            Paragraph(emp_info['designation'], cell_bold),
            Paragraph("<b>Department:</b>", cell_regular),
            Paragraph("Core Operations", cell_bold),
        ],
        [
            Paragraph("<b>Date of Joining:</b>", cell_regular),
            Paragraph(emp_info['employment_start_date'], cell_regular),
            Paragraph("<b>Salary Month / Period:</b>", cell_regular),
            Paragraph("October 2026 (01/10/2026 - 31/10/2026)", cell_regular),
        ],
        [
            Paragraph("<b>Bank Name:</b>", cell_regular),
            Paragraph(bank_info['bank_name'], cell_regular),
            Paragraph("<b>Bank Account No:</b>", cell_regular),
            Paragraph(bank_info['account_reference'], cell_bold),
        ],
        [
            Paragraph("<b>IFSC Placeholder:</b>", cell_regular),
            Paragraph(bank_info['ifsc_placeholder'], cell_regular),
            Paragraph("<b>Disbursement Date:</b>", cell_regular),
            Paragraph("31-Oct-2026", cell_regular),
        ],
        [
            Paragraph("<b>Total Working Days:</b>", cell_regular),
            Paragraph("31", cell_regular),
            Paragraph("<b>Days Paid:</b>", cell_regular),
            Paragraph("31", cell_regular),
        ]
    ]

    emp_table = Table(emp_data, colWidths=[110, 150, 120, 143])
    emp_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), LIGHT_BG),
        ('BOX', (0, 0), (-1, -1), 0.5, BORDER_COLOR),
        ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
        ('TOPPADDING', (0, 0), (-1, -1), 4),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
        ('LEFTPADDING', (0, 0), (-1, -1), 6),
        ('RIGHTPADDING', (0, 0), (-1, -1), 6),
    ]))
    story.append(emp_table)
    story.append(Spacer(1, 12))

    story.append(Paragraph("SALARY BREAKDOWN (INR)", sec_heading))
    story.append(Spacer(1, 4))

    salary_data = [
        [
            Paragraph("<b>EARNINGS</b>", cell_bold),
            Paragraph("<b>AMOUNT (INR)</b>", cell_right_bold),
            Paragraph("<b>DEDUCTIONS</b>", cell_bold),
            Paragraph("<b>AMOUNT (INR)</b>", cell_right_bold),
        ],
        [
            Paragraph("Basic Pay", cell_regular),
            Paragraph(f"{sal_info['basic_pay']:,.2f}", cell_right),
            Paragraph("Employee Provident Fund (PF)", cell_regular),
            Paragraph(f"{sal_info['employee_pf']:,.2f}", cell_right),
        ],
        [
            Paragraph("House Rent Allowance (HRA)", cell_regular),
            Paragraph(f"{sal_info['hra']:,.2f}", cell_right),
            Paragraph("Professional Tax", cell_regular),
            Paragraph(f"{sal_info['professional_tax']:,.2f}", cell_right),
        ],
        [
            Paragraph("Special Allowance", cell_regular),
            Paragraph(f"{sal_info['special_allowance']:,.2f}", cell_right),
            Paragraph("Tax Deducted at Source (TDS)", cell_regular),
            Paragraph(f"{sal_info['tds']:,.2f}", cell_right),
        ],
        [
            Paragraph("<b>Gross Earnings</b>", cell_bold),
            Paragraph(f"<b>{sal_info['gross_earnings']:,.2f}</b>", cell_right_bold),
            Paragraph("<b>Total Deductions</b>", cell_bold),
            Paragraph(f"<b>{sal_info['total_deductions']:,.2f}</b>", cell_right_bold),
        ]
    ]

    salary_table = Table(salary_data, colWidths=[170, 91.5, 170, 91.5])
    salary_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (1, 0), colors.HexColor("#E2E8F0")),
        ('BACKGROUND', (2, 0), (3, 0), colors.HexColor("#E2E8F0")),
        ('BACKGROUND', (0, -1), (1, -1), colors.HexColor("#EDF2F7")),
        ('BACKGROUND', (2, -1), (3, -1), colors.HexColor("#EDF2F7")),
        ('BOX', (0, 0), (-1, -1), 0.5, BORDER_COLOR),
        ('LINEBELOW', (0, 0), (-1, 0), 1, PRIMARY),
        ('LINEABOVE', (0, -1), (-1, -1), 1, PRIMARY),
        ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
        ('TOPPADDING', (0, 0), (-1, -1), 5),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
        ('LEFTPADDING', (0, 0), (-1, -1), 8),
        ('RIGHTPADDING', (0, 0), (-1, -1), 8),
    ]))
    story.append(salary_table)
    story.append(Spacer(1, 12))

    net_data = [
        [
            Paragraph(
                f"<b>NET SALARY PAYABLE: INR {sal_info['net_salary']:,.2f}</b><br/>"
                "<font size=7.5 color='#4A5568'>Illustrative synthetic payroll arithmetic</font>",
                ParagraphStyle('NetStyle', parent=normal, fontSize=11, leading=15, textColor=PRIMARY)
            ),
            Paragraph(
                f"<b>Status: Transferred</b><br/>"
                f"<font size=7.5 color='#4A5568'>A/C: {bank_info['account_reference']}<br/>Date: 31-Oct-2026</font>",
                ParagraphStyle('NetSub', parent=normal, fontSize=8.5, leading=12, textColor=TEXT_COLOR, alignment=2)
            )
        ]
    ]
    net_table = Table(net_data, colWidths=[360, 163])
    net_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor("#EBF8FF")),
        ('BOX', (0, 0), (-1, -1), 1, SECONDARY),
        ('TOPPADDING', (0, 0), (-1, -1), 8),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 8),
        ('LEFTPADDING', (0, 0), (-1, -1), 12),
        ('RIGHTPADDING', (0, 0), (-1, -1), 12),
    ]))
    story.append(net_table)
    story.append(Spacer(1, 18))

    note_text = (
        "<b>Important Note:</b> This document contains illustrative synthetic arithmetic generated for the Haven "
        f"Mortgage Application Tracker fixture ({applicant['application_id']}). Compliant with D-11 Document Freshness rule."
    )
    story.append(Paragraph(note_text, ParagraphStyle('Note', parent=normal, fontSize=7.5, leading=11, textColor=colors.HexColor("#718096"))))
    story.append(Spacer(1, 22))

    sig_data = [
        [
            Paragraph(f"Prepared By:<br/><b>Payroll Operations Team</b><br/>{emp_info['employer_name'] if not omit_employer else 'Fictional Payroll Service'}", cell_regular),
            Paragraph("Authorized Signatory:<br/><b>HR & Finance Department</b><br/>[SYNTHETIC DIGITAL AUTHENTICATION]", cell_right)
        ]
    ]
    sig_table = Table(sig_data, colWidths=[261.5, 261.5])
    sig_table.setStyle(TableStyle([
        ('TOPPADDING', (0, 0), (-1, -1), 0),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 0),
        ('LEFTPADDING', (0, 0), (-1, -1), 0),
        ('RIGHTPADDING', (0, 0), (-1, -1), 0),
    ]))
    story.append(sig_table)

    doc.build(story, canvasmaker=WatermarkCanvas)


def build_bank_statement_generic(output_path, applicant, holder_name_override=None, omit_closing=False, ambiguous_segment=False):
    """
    Builds a 2-page Bank Statement PDF (August to October 2026, ending 31-Oct-2026).
    Reconciles exactly 26 actual transactions (22 debits + 4 credits).
    """
    doc = SimpleDocTemplate(
        output_path,
        pagesize=A4,
        leftMargin=32,
        rightMargin=32,
        topMargin=40,
        bottomMargin=36
    )

    styles = getSampleStyleSheet()
    normal = styles['Normal']

    bank_title = ParagraphStyle('BTitle', parent=normal, fontName='Helvetica-Bold', fontSize=12, leading=15, textColor=PRIMARY)
    sec_heading = ParagraphStyle('BSec', parent=normal, fontName='Helvetica-Bold', fontSize=9, leading=12, textColor=PRIMARY)
    th_style = ParagraphStyle('BTH', parent=normal, fontName='Helvetica-Bold', fontSize=7.5, leading=9.5, textColor=colors.white)
    th_right = ParagraphStyle('BTHR', parent=normal, fontName='Helvetica-Bold', fontSize=7.5, leading=9.5, textColor=colors.white, alignment=2)
    td_style = ParagraphStyle('BTD', parent=normal, fontName='Helvetica', fontSize=7, leading=9, textColor=TEXT_COLOR)
    td_bold = ParagraphStyle('BTDB', parent=normal, fontName='Helvetica-Bold', fontSize=7, leading=9, textColor=TEXT_COLOR)
    td_right = ParagraphStyle('BTDR', parent=normal, fontName='Helvetica', fontSize=7, leading=9, textColor=TEXT_COLOR, alignment=2)
    td_right_bold = ParagraphStyle('BTDRB', parent=normal, fontName='Helvetica-Bold', fontSize=7, leading=9, textColor=TEXT_COLOR, alignment=2)

    holder_name = holder_name_override if holder_name_override else applicant['full_legal_name']
    bank_info = applicant['bank_account']
    net_sal = float(applicant['monthly_salary']['net_salary'])
    emp_name = applicant['employment']['employer_name']
    addr = applicant['residential_address']

    # Deterministic opening balance & interest
    opening_bal = 90000.00 + (float(applicant['applicant_id'][-1]) * 5000.00)
    int_credit = 640.00

    # 3 Monthly salaries = net_sal * 3
    # Total credits = (net_sal * 3) + int_credit
    tot_credits = (net_sal * 3) + int_credit

    # 22 Debits across Aug (7), Sep (8), Oct (7)
    # Total debits ~ 125,000 - 135,000
    debit_amounts = [
        # August (7)
        15000.00, 3420.00, 1850.00, 1180.00, 5000.00, 1240.00, 10000.00,
        # September (8)
        15000.00, 4150.00, 999.00, 2500.00, 12450.00, 1820.00, 10000.00, 3850.00,
        # October (7)
        15000.00, 3890.00, 1820.00, 2120.00, 2400.00, 10000.00, 4000.00
    ]
    tot_debits = sum(debit_amounts)
    closing_bal = opening_bal + tot_credits - tot_debits

    story = []

    # Page 1 Header
    h_table = Table([
        [
            Paragraph(
                f"<b>{bank_info['bank_name']}</b><br/>"
                f"<font size=7.5 color='#4A5568'>Branch Office: {addr['city']} Main Financial Centre | IFSC: {bank_info['ifsc_placeholder']}<br/>"
                f"Web: www.{bank_info['bank_name'].lower().replace(' ', '')}.fictional | Help: 1800-SYNTH-BANK</font>",
                bank_title
            ),
            Paragraph(
                "<b>STATEMENT OF ACCOUNT</b><br/>"
                "<font size=8 color='#4A5568'>SAVINGS BANK ACCOUNT</font><br/>"
                "<font size=7 color='#718096'>Date: 01-Nov-2026</font>",
                ParagraphStyle('StmtHead', parent=normal, fontSize=9.5, leading=12, textColor=PRIMARY, alignment=2)
            )
        ]
    ], colWidths=[355, 176])
    h_table.setStyle(TableStyle([
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('TOPPADDING', (0, 0), (-1, -1), 0),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
        ('LEFTPADDING', (0, 0), (-1, -1), 0),
        ('RIGHTPADDING', (0, 0), (-1, -1), 0),
    ]))
    story.append(h_table)
    story.append(HRFlowable(width="100%", thickness=1, color=PRIMARY, spaceBefore=2, spaceAfter=6))

    acc_box_data = [
        [
            Paragraph(f"<b>Account Holder Name:</b> {holder_name}", td_bold if holder_name_override else td_style),
            Paragraph("<b>Statement Period:</b> 01-Aug-2026 to 31-Oct-2026", td_style)
        ],
        [
            Paragraph(f"<b>Account Reference:</b> {bank_info['account_reference']}", td_bold),
            Paragraph("<b>Account Currency:</b> INR (Indian Rupee)", td_style)
        ],
        [
            Paragraph(f"<b>Customer Address:</b> {addr['line1']}, {addr['city']}, {addr['state']} - {addr['postal_code']}, India", td_style),
            Paragraph(f"<b>Branch Name:</b> {addr['city']} Main (SYNTH-{applicant['applicant_id'][-3:]})", td_style)
        ],
        [
            Paragraph("<b>Account Status:</b> Active (KYC Compliant)", td_style),
            Paragraph("<b>Nomination Registered:</b> Yes (Synthetic)", td_style)
        ]
    ]
    acc_table = Table(acc_box_data, colWidths=[265.5, 265.5])
    acc_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), LIGHT_BG),
        ('BOX', (0, 0), (-1, -1), 0.5, BORDER_COLOR),
        ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
        ('TOPPADDING', (0, 0), (-1, -1), 3),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 3),
        ('LEFTPADDING', (0, 0), (-1, -1), 6),
        ('RIGHTPADDING', (0, 0), (-1, -1), 6),
    ]))
    story.append(acc_table)
    story.append(Spacer(1, 6))

    # Summary Box
    summary_data = [
        [
            Paragraph("<b>OPENING BALANCE (01-Aug-2026)</b>", td_style),
            Paragraph("<b>TOTAL CREDITS (INR)</b>", td_style),
            Paragraph("<b>TOTAL DEBITS (INR)</b>", td_style),
            Paragraph("<b>CLOSING BALANCE (31-Oct-2026)</b>", td_bold),
        ],
        [
            Paragraph(f"INR {opening_bal:,.2f}", td_bold),
            Paragraph(f"INR {tot_credits:,.2f}<br/><font size=6 color='#4A5568'>(Salary: {net_sal*3:,.0f} &#124; Int: {int_credit:,.0f})</font>", td_bold),
            Paragraph(f"INR {tot_debits:,.2f}<br/><font size=6 color='#4A5568'>(22 debits)</font>", td_bold),
            Paragraph(f"<b>INR {closing_bal:,.2f}</b>" if not omit_closing else "<font color='#C53030'><b>[OMITTED / INCOMPLETE]</b></font>", ParagraphStyle('SumClose', parent=td_bold, textColor=PRIMARY, fontSize=8)),
        ]
    ]
    summary_table = Table(summary_data, colWidths=[132.75, 132.75, 132.75, 132.75])
    summary_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor("#EDF2F7")),
        ('BACKGROUND', (0, 1), (-1, 1), colors.HexColor("#EBF8FF")),
        ('BOX', (0, 0), (-1, -1), 0.5, SECONDARY),
        ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E0")),
        ('TOPPADDING', (0, 0), (-1, -1), 4),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
        ('LEFTPADDING', (0, 0), (-1, -1), 6),
        ('RIGHTPADDING', (0, 0), (-1, -1), 6),
        ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
    ]))
    story.append(summary_table)
    story.append(Spacer(1, 6))

    story.append(Paragraph("TRANSACTION LEDGER — PART 1 (AUGUST & SEPTEMBER 2026)", sec_heading))
    story.append(Spacer(1, 3))

    # Build ledger
    txns = []
    # August (7 debits, 1 salary credit)
    aug_descs = [
        "UPI/RENT/SYNTH-LANDLORD/RESIDENCY", "POS/PURCHASE/SAMPLE SUPERMARKET", "UPI/ELECTRICITY BILL/POWER-TEST",
        "NEFT/BROADBAND INTERNET SERVICE", "ATM/CASH WDL/MAIN BRANCH", "UPI/DINING/RESTO SYNTHETIC CAFE",
        "ACH/MUTUAL FUND SIP DEBIT/FOLIO9981"
    ]
    cur_bal = opening_bal
    for d, desc, dr in zip(["03-Aug-2026", "07-Aug-2026", "12-Aug-2026", "15-Aug-2026", "18-Aug-2026", "22-Aug-2026", "25-Aug-2026"], aug_descs, debit_amounts[:7]):
        cur_bal -= dr
        txns.append((d, desc, f"SYNTH-TXN-{len(txns)+1:03d}", dr, None, cur_bal))
    cur_bal += net_sal
    txns.append(("31-Aug-2026", f"ACH CR/{emp_name.upper()}/SALARY AUG 2026", "SYNTH-SAL-202608", None, net_sal, cur_bal))

    # September (8 debits, 1 interest credit, 1 salary credit)
    sep_descs = [
        "UPI/RENT/SYNTH-LANDLORD/RESIDENCY", "POS/PURCHASE/GROCERY MART", "UPI/MOBILE RECHARGE & UTILITY",
        "POS/FUEL STATION PETROL", "AUTOPAY/CREDIT CARD BILL PAYMENT", "UPI/MED PLUS PHARMACY",
        "ACH/MUTUAL FUND SIP DEBIT/FOLIO9981", "POS/ELECTRONICS & CONSUMABLES"
    ]
    for d, desc, dr in zip(["02-Sep-2026", "06-Sep-2026", "10-Sep-2026", "14-Sep-2026", "18-Sep-2026", "22-Sep-2026", "25-Sep-2026", "27-Sep-2026"], sep_descs, debit_amounts[7:15]):
        cur_bal -= dr
        txns.append((d, desc, f"SYNTH-TXN-{len(txns)+1:03d}", dr, None, cur_bal))
    cur_bal += int_credit
    txns.append(("28-Sep-2026", "INT CR/SAVINGS INTEREST Q2 2026", "SYNTH-INT-2026Q2", None, int_credit, cur_bal))
    cur_bal += net_sal
    txns.append(("30-Sep-2026", f"ACH CR/{emp_name.upper()}/SALARY SEP 2026", "SYNTH-SAL-202609", None, net_sal, cur_bal))

    p1_txns = txns[:18]
    p1_carryover_bal = cur_bal
    p1_deb = sum(debit_amounts[:15])
    p1_cred = (net_sal * 2) + int_credit

    # October (7 debits, 1 salary credit)
    oct_descs = [
        "UPI/RENT/SYNTH-LANDLORD/RESIDENCY", "POS/PURCHASE/ORGANIC RETAIL", "UPI/ELECTRICITY BILL/POWER-TEST",
        "UPI/DINING/WEEKEND RESTAURANT", "POS/FUEL & VEHICLE MAINTENANCE", "ACH/MUTUAL FUND SIP DEBIT/FOLIO9981",
        "ATM/CASH WDL/MAIN BRANCH"
    ]
    for idx_oct, (d, desc, dr) in enumerate(zip(["03-Oct-2026", "08-Oct-2026", "12-Oct-2026", "16-Oct-2026", "20-Oct-2026", "25-Oct-2026", "28-Oct-2026"], oct_descs, debit_amounts[15:])):
        cur_bal -= dr
        if ambiguous_segment and idx_oct == 2:
            # Deliberate ambiguity for HVA-006 v1
            txns.append(("12-Oct-2026", "[UNREADABLE / PARTIALLY CORRUPTED SEGMENT]", "SYNTH-TXN-AMB", dr, None, cur_bal))
        else:
            txns.append((d, desc, f"SYNTH-TXN-{len(txns)+1:03d}", dr, None, cur_bal))
    cur_bal += net_sal
    txns.append(("31-Oct-2026", f"ACH CR/{emp_name.upper()}/SALARY OCT 2026", "SYNTH-SAL-202610", None, net_sal, cur_bal))

    p2_txns = txns[18:]

    # Page 1 Table
    p1_data = [
        [Paragraph("Txn Date", th_style), Paragraph("Transaction Description", th_style), Paragraph("Reference No.", th_style), Paragraph("Debit (INR)", th_right), Paragraph("Credit (INR)", th_right), Paragraph("Balance (INR)", th_right)],
        [Paragraph("01-Aug-2026", td_bold), Paragraph("<b>OPENING BALANCE B/F</b>", td_bold), Paragraph("SYNTH-OB-002", td_style), Paragraph("-", td_right), Paragraph("-", td_right), Paragraph(f"<b>{opening_bal:,.2f}</b>", td_right_bold)]
    ]
    for dt, desc, ref, dr, cr, bal in p1_txns:
        is_sal = "SALARY" in desc
        p1_data.append([
            Paragraph(f"<b>{dt}</b>" if is_sal else dt, td_bold if is_sal else td_style),
            Paragraph(f"<b>{desc}</b>" if is_sal else desc, td_bold if is_sal else td_style),
            Paragraph(ref, td_style),
            Paragraph(f"{dr:,.2f}" if dr else "-", td_right),
            Paragraph(f"<b>{cr:,.2f}</b>" if is_sal else (f"{cr:,.2f}" if cr else "-"), td_right_bold if is_sal else td_right),
            Paragraph(f"<b>{bal:,.2f}</b>", td_right_bold)
        ])
    p1_data.append([
        Paragraph("<b>PAGE 1 CARRYOVER</b>", td_bold), Paragraph("<b>Balance as on 30-Sep-2026</b>", td_bold), Paragraph("-", td_style),
        Paragraph(f"<b>{p1_deb:,.2f}</b>", td_right_bold), Paragraph(f"<b>{p1_cred:,.2f}</b>", td_right_bold), Paragraph(f"<b>{p1_carryover_bal:,.2f}</b>", td_right_bold)
    ])

    t1_table = Table(p1_data, colWidths=[54, 205, 80, 64, 64, 64])
    t1_style = [
        ('BACKGROUND', (0, 0), (-1, 0), PRIMARY), ('ALIGN', (0, 0), (-1, 0), 'LEFT'), ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('TOPPADDING', (0, 0), (-1, -1), 2.8), ('BOTTOMPADDING', (0, 0), (-1, -1), 2.8), ('LEFTPADDING', (0, 0), (-1, -1), 4),
        ('RIGHTPADDING', (0, 0), (-1, -1), 4), ('BOX', (0, 0), (-1, -1), 0.5, BORDER_COLOR), ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
        ('BACKGROUND', (0, 1), (-1, 1), colors.HexColor("#EDF2F7")), ('BACKGROUND', (0, -1), (-1, -1), colors.HexColor("#E2E8F0")), ('LINEABOVE', (0, -1), (-1, -1), 1, PRIMARY)
    ]
    for i, (dt, desc, ref, dr, cr, bal) in enumerate(p1_txns, start=2):
        if "SALARY" in desc:
            t1_style.append(('BACKGROUND', (0, i), (-1, i), colors.HexColor("#EBF8FF")))
        elif i % 2 == 0:
            t1_style.append(('BACKGROUND', (0, i), (-1, i), LIGHT_BG))
    t1_table.setStyle(TableStyle(t1_style))
    story.append(t1_table)

    story.append(PageBreak())

    # Page 2
    story.append(Paragraph(f"<b>{bank_info['bank_name']}</b> — Statement Continuation (Account: {bank_info['account_reference']} | Holder: {holder_name})", ParagraphStyle('P2Head', parent=normal, fontSize=9, leading=12, textColor=PRIMARY)))
    story.append(HRFlowable(width="100%", thickness=0.8, color=BORDER_COLOR, spaceBefore=3, spaceAfter=8))
    story.append(Paragraph("TRANSACTION LEDGER — PART 2 (OCTOBER 2026)", sec_heading))
    story.append(Spacer(1, 4))

    p2_data = [
        [Paragraph("Txn Date", th_style), Paragraph("Transaction Description", th_style), Paragraph("Reference No.", th_style), Paragraph("Debit (INR)", th_right), Paragraph("Credit (INR)", th_right), Paragraph("Balance (INR)", th_right)],
        [Paragraph("01-Oct-2026", td_bold), Paragraph("<b>BROUGHT FORWARD FROM PAGE 1</b>", td_bold), Paragraph("SYNTH-BF-003", td_style), Paragraph("-", td_right), Paragraph("-", td_right), Paragraph(f"<b>{p1_carryover_bal:,.2f}</b>", td_right_bold)]
    ]
    for dt, desc, ref, dr, cr, bal in p2_txns:
        is_sal = "SALARY" in desc
        p2_data.append([
            Paragraph(f"<b>{dt}</b>" if is_sal else dt, td_bold if is_sal else td_style),
            Paragraph(f"<b>{desc}</b>" if is_sal else desc, td_bold if is_sal else td_style),
            Paragraph(ref, td_style),
            Paragraph(f"{dr:,.2f}" if dr else "-", td_right),
            Paragraph(f"<b>{cr:,.2f}</b>" if is_sal else (f"{cr:,.2f}" if cr else "-"), td_right_bold if is_sal else td_right),
            Paragraph(f"<b>{bal:,.2f}</b>", td_right_bold)
        ])
    p2_data.append([
        Paragraph("<b>FINAL TOTALS</b>", td_bold), Paragraph("<b>Closing Balance as on 31-Oct-2026</b>", td_bold), Paragraph("-", td_style),
        Paragraph(f"<b>{tot_debits:,.2f}</b>", td_right_bold), Paragraph(f"<b>{tot_credits:,.2f}</b>", td_right_bold), Paragraph(f"<b>INR {closing_bal:,.2f}</b>" if not omit_closing else "<font color='#C53030'><b>[OMITTED]</b></font>", ParagraphStyle('FinBal', parent=td_right_bold, textColor=PRIMARY, fontSize=8))
    ])

    t2_table = Table(p2_data, colWidths=[54, 205, 80, 64, 64, 64])
    t2_style = [
        ('BACKGROUND', (0, 0), (-1, 0), PRIMARY), ('ALIGN', (0, 0), (-1, 0), 'LEFT'), ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('TOPPADDING', (0, 0), (-1, -1), 4), ('BOTTOMPADDING', (0, 0), (-1, -1), 4), ('LEFTPADDING', (0, 0), (-1, -1), 4),
        ('RIGHTPADDING', (0, 0), (-1, -1), 4), ('BOX', (0, 0), (-1, -1), 0.5, BORDER_COLOR), ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
        ('BACKGROUND', (0, 1), (-1, 1), colors.HexColor("#EDF2F7")), ('BACKGROUND', (0, -1), (-1, -1), colors.HexColor("#E2E8F0")), ('LINEABOVE', (0, -1), (-1, -1), 1, PRIMARY)
    ]
    for i, (dt, desc, ref, dr, cr, bal) in enumerate(p2_txns, start=2):
        if "SALARY" in desc:
            t2_style.append(('BACKGROUND', (0, i), (-1, i), colors.HexColor("#EBF8FF")))
        elif i % 2 == 0:
            t2_style.append(('BACKGROUND', (0, i), (-1, i), LIGHT_BG))
    t2_table.setStyle(TableStyle(t2_style))
    story.append(t2_table)
    story.append(Spacer(1, 14))

    recon_box = [
        [
            Paragraph(
                f"<b>ARITHMETIC RECONCILIATION SUMMARY:</b><br/>"
                f"• Opening Balance: <b>INR {opening_bal:,.2f}</b><br/>"
                f"• (+) Total Credits (4 credit entries: 3 Salaries @ INR {net_sal:,.2f} + Q2 Int of INR {int_credit:,.2f}): <b>INR {tot_credits:,.2f}</b><br/>"
                f"• (−) Total Debits (22 debit entries): <b>INR {tot_debits:,.2f}</b><br/>"
                f"• (=) Closing Balance as on 31-Oct-2026: <b>INR {closing_bal:,.2f}</b><br/>"
                f"• Total Actual Transactions Count: <b>26 Transactions</b> (22 debits + 4 credits)<br/>"
                "<font color='#276749'><b>Exact Match: Opening Balance + Total Credits − Total Debits = Closing Balance</b></font>",
                ParagraphStyle('ReconBox', parent=normal, fontSize=7.5, leading=11, textColor=TEXT_COLOR)
            )
        ]
    ]
    recon_table = Table(recon_box, colWidths=[531])
    recon_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor("#F0FFF4")), ('BOX', (0, 0), (-1, -1), 1, colors.HexColor("#38A169")),
        ('TOPPADDING', (0, 0), (-1, -1), 6), ('BOTTOMPADDING', (0, 0), (-1, -1), 6), ('LEFTPADDING', (0, 0), (-1, -1), 8), ('RIGHTPADDING', (0, 0), (-1, -1), 8)
    ]))
    story.append(recon_table)
    story.append(Spacer(1, 14))

    bank_footer = (
        f"<b>Important Notice:</b> Fictional institution fixture ({applicant['application_id']}). "
        f"Statement period ending 31-Oct-2026 satisfies D-11 freshness rule."
    )
    story.append(Paragraph(bank_footer, ParagraphStyle('BankNotes', parent=normal, fontSize=7, leading=10, textColor=colors.HexColor("#718096"))))
    story.append(Spacer(1, 18))

    sig_table = Table([[
        Paragraph(f"Generated by:<br/><b>Centralized Core Banking System</b><br/>{bank_info['bank_name']}", td_style),
        Paragraph(f"Branch Operations:<br/><b>{addr['city']} Main Branch</b><br/>[SYNTHETIC DIGITAL SEAL & ATTESTATION]", td_right)
    ]], colWidths=[265.5, 265.5])
    sig_table.setStyle(TableStyle([('TOPPADDING', (0, 0), (-1, -1), 0), ('BOTTOMPADDING', (0, 0), (-1, -1), 0)]))
    story.append(sig_table)

    doc.build(story, canvasmaker=WatermarkCanvas)


def build_identity_proof_generic(output_path, applicant, name_override=None):
    """
    Builds Identity Proof PDF matching canonical data or deliberate mismatch name.
    """
    doc = SimpleDocTemplate(
        output_path,
        pagesize=A4,
        leftMargin=40,
        rightMargin=40,
        topMargin=45,
        bottomMargin=40
    )

    styles = getSampleStyleSheet()
    normal = styles['Normal']

    header_style = ParagraphStyle('IDH', parent=normal, fontName='Helvetica-Bold', fontSize=12, leading=16, textColor=PRIMARY, alignment=1)
    subhead_style = ParagraphStyle('IDSub', parent=normal, fontName='Helvetica', fontSize=8, leading=11, textColor=TEXT_COLOR, alignment=1)
    banner_alert = ParagraphStyle('IDAlert', parent=normal, fontName='Helvetica-Bold', fontSize=9, leading=12, textColor=ALERT_RED, alignment=1)
    card_label = ParagraphStyle('CLabel', parent=normal, fontName='Helvetica-Bold', fontSize=8, leading=11, textColor=colors.HexColor("#4A5568"))
    card_val = ParagraphStyle('CVal', parent=normal, fontName='Helvetica-Bold', fontSize=9, leading=12, textColor=PRIMARY)
    card_val_reg = ParagraphStyle('CValReg', parent=normal, fontName='Helvetica', fontSize=8.5, leading=12, textColor=TEXT_COLOR)

    name = name_override if name_override else applicant['full_legal_name']
    dob = applicant['date_of_birth']
    addr = applicant['residential_address']
    aid = applicant['applicant_id']

    story = [
        Spacer(1, 5),
        Paragraph("SYNTHETIC IDENTITY VERIFICATION DOCUMENT", header_style),
        Paragraph("CIVIL REGISTRY & IDENTITY SIMULATION SYSTEM — SPECIMEN CARD", subhead_style),
        Spacer(1, 10),
        Table([[
            Paragraph(
                "<b>*** SYNTHETIC ID — NOT A VALID AADHAAR/PAN DOCUMENT ***</b><br/>"
                "<font size=7.5 color='#C53030'>DO NOT ACCEPT FOR REAL-WORLD IDENTIFICATION OR STATUTORY VERIFICATION.<br/>"
                "THIS DOCUMENT IS A FICTIONAL FIXTURE FOR TESTING AND DEMONSTRATION OF THE HAVEN SYSTEM ONLY.</font>",
                banner_alert
            )
        ]], colWidths=[515]),
        Spacer(1, 20)
    ]

    ch_table = Table([[
        Paragraph("<b>SYNTHETIC NATIONAL IDENTITY CARD (TEST SPECIMEN)</b>", ParagraphStyle('CH', parent=normal, fontName='Helvetica-Bold', fontSize=9, textColor=colors.white)),
        Paragraph(f"<b>FICTIONAL IDENTITY CODE: {aid}</b>", ParagraphStyle('CHR', parent=normal, fontName='Helvetica-Bold', fontSize=8, textColor=colors.white, alignment=2))
    ]], colWidths=[335, 180])
    ch_table.setStyle(TableStyle([('BACKGROUND', (0, 0), (-1, -1), PRIMARY), ('TOPPADDING', (0, 0), (-1, -1), 5), ('BOTTOMPADDING', (0, 0), (-1, -1), 5)]))

    photo_placeholder = Table([[Paragraph("<font size=7 color='#718096'>[SYNTHETIC PHOTO<br/>SPECIMEN BOX<br/>NOT A REAL PERSON]</font>", ParagraphStyle('PH', parent=normal, alignment=1))]], colWidths=[105], rowHeights=[115])
    photo_placeholder.setStyle(TableStyle([('BACKGROUND', (0, 0), (-1, -1), colors.HexColor("#E2E8F0")), ('BOX', (0, 0), (-1, -1), 1, BORDER_COLOR), ('ALIGN', (0, 0), (-1, -1), 'CENTER'), ('VALIGN', (0, 0), (-1, -1), 'MIDDLE')]))

    qr_placeholder = Table([[Paragraph("<font size=6.5 color='#718096'>[SYNTHETIC QR<br/>NON-SCANNABLE<br/>TEST CODE]</font>", ParagraphStyle('QR', parent=normal, alignment=1))]], colWidths=[90], rowHeights=[90])
    qr_placeholder.setStyle(TableStyle([('BACKGROUND', (0, 0), (-1, -1), colors.HexColor("#EDF2F7")), ('BOX', (0, 0), (-1, -1), 1, BORDER_COLOR), ('ALIGN', (0, 0), (-1, -1), 'CENTER'), ('VALIGN', (0, 0), (-1, -1), 'MIDDLE')]))

    fields_data = [
        [Paragraph("Full Legal Name:", card_label), Paragraph(name, card_val)],
        [Paragraph("Date of Birth:", card_label), Paragraph(f"{dob}", card_val)],
        [Paragraph("Gender:", card_label), Paragraph("Verified (Synthetic)", card_val_reg)],
        [Paragraph("Synthetic ID Number:", card_label), Paragraph(f"SYNTH-ID-{dob.replace('-', '')}-{aid}", card_val)],
        [Paragraph("Residential Address:", card_label), Paragraph(f"{addr['line1']}, {addr['city']}, {addr['state']} - {addr['postal_code']}, India", card_val_reg)],
        [Paragraph("Synthetic Issue Date:", card_label), Paragraph("10-Jan-2020 (Permanent Validity)", card_val_reg)],
    ]
    fields_table = Table(fields_data, colWidths=[110, 190])
    fields_table.setStyle(TableStyle([('VALIGN', (0, 0), (-1, -1), 'TOP'), ('TOPPADDING', (0, 0), (-1, -1), 3), ('BOTTOMPADDING', (0, 0), (-1, -1), 3)]))

    card_body = Table([[photo_placeholder, fields_table, qr_placeholder]], colWidths=[110, 305, 100])
    card_body.setStyle(TableStyle([('BACKGROUND', (0, 0), (-1, -1), LIGHT_BG), ('BOX', (0, 0), (-1, -1), 0.8, SECONDARY), ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'), ('TOPPADDING', (0, 0), (-1, -1), 10), ('BOTTOMPADDING', (0, 0), (-1, -1), 10), ('LEFTPADDING', (0, 0), (-1, -1), 8), ('RIGHTPADDING', (0, 0), (-1, -1), 8)]))

    story.extend([ch_table, card_body, Spacer(1, 25)])

    footer_disclaimer = (
        "<b>LEGAL & COMPLIANCE NOTICE:</b> This synthetic identity specimen contains no genuine personally identifiable "
        "information (PII). No actual Aadhaar, PAN, voter card, or passport numbers have been produced. "
        f"Generated strictly for testing the Haven application suite ({applicant['application_id']})."
    )
    story.append(Paragraph(footer_disclaimer, ParagraphStyle('Disc', parent=normal, fontSize=7, leading=10, textColor=colors.HexColor("#718096"))))

    doc.build(story, canvasmaker=WatermarkCanvas)


def build_address_proof_generic(output_path, applicant):
    """
    Builds Address Proof PDF matching canonical address.
    """
    doc = SimpleDocTemplate(
        output_path,
        pagesize=A4,
        leftMargin=36,
        rightMargin=36,
        topMargin=40,
        bottomMargin=36
    )

    styles = getSampleStyleSheet()
    normal = styles['Normal']

    title_style = ParagraphStyle('UTitle', parent=normal, fontName='Helvetica-Bold', fontSize=11, leading=15, textColor=PRIMARY)
    sec_head = ParagraphStyle('USec', parent=normal, fontName='Helvetica-Bold', fontSize=9, leading=12, textColor=PRIMARY)
    td_style = ParagraphStyle('UTD', parent=normal, fontName='Helvetica', fontSize=7.5, leading=10, textColor=TEXT_COLOR)
    td_bold = ParagraphStyle('UTDB', parent=normal, fontName='Helvetica-Bold', fontSize=7.5, leading=10, textColor=TEXT_COLOR)
    td_right = ParagraphStyle('UTDR', parent=normal, fontName='Helvetica', fontSize=7.5, leading=10, textColor=TEXT_COLOR, alignment=2)
    td_right_bold = ParagraphStyle('UTDRB', parent=normal, fontName='Helvetica-Bold', fontSize=7.5, leading=10, textColor=TEXT_COLOR, alignment=2)

    name = applicant['full_legal_name']
    addr = applicant['residential_address']
    aid = applicant['applicant_id']

    story = [
        Table([[
            Paragraph(
                f"<b>{addr['state']} Synthetic Power Distribution Corporation Ltd.</b><br/>"
                f"<font size=7.5 color='#4A5568'>Vidyut SYN Bhavan, Fictional Circle, {addr['city']}, {addr['state']} - {addr['postal_code']}<br/>"
                f"State Synthetic Utility Undertaking | Help: 1912-SYNTH</font>",
                title_style
            ),
            Paragraph(
                "<b>ELECTRICITY BILL & RESIDENCE PROOF</b><br/>"
                "<font size=7.5 color='#4A5568'>LT DOMESTIC SERVICE</font><br/>"
                "<font size=7 color='#718096'>Bill Date: 05-Aug-2026</font>",
                ParagraphStyle('UBillHead', parent=normal, fontSize=9, leading=12, textColor=PRIMARY, alignment=2)
            )
        ]], colWidths=[355, 168]),
        HRFlowable(width="100%", thickness=1, color=PRIMARY, spaceBefore=2, spaceAfter=8),
        Paragraph("CONSUMER & PREMISE PARTICULARS (ADDRESS PROOF RECORD)", sec_head),
        Spacer(1, 4)
    ]

    consumer_data = [
        [
            Paragraph("<b>Consumer / Service No:</b>", td_style),
            Paragraph(f"<b>SYNTH-ELEC-UTIL-{aid[-3:]}</b>", td_bold),
            Paragraph("<b>Bill Number:</b>", td_style),
            Paragraph(f"SYNTH-BILL-2026-08-{aid[-3:]}", td_bold),
        ],
        [
            Paragraph("<b>Consumer Legal Name:</b>", td_style),
            Paragraph(f"<b>{name}</b>", td_bold),
            Paragraph("<b>Billing Cycle:</b>", td_style),
            Paragraph("August 2026 (Monthly)", td_style),
        ],
        [
            Paragraph("<b>Registered Premise Address:</b><br/><i>(Canonical Residential Address)</i>", td_style),
            Paragraph(
                f"<b>{addr['line1']}, {addr['city']}, {addr['state']} - {addr['postal_code']}, India</b>",
                ParagraphStyle('AddrEmph', parent=td_style, fontName='Helvetica-Bold', fontSize=8, leading=11, textColor=PRIMARY)
            ),
            Paragraph("<b>Service Category:</b><br/><b>Meter Number:</b>", td_style),
            Paragraph(f"LT-I (Domestic)<br/>SYNTH-MTR-{aid[-3:]}99", td_style),
        ],
        [
            Paragraph("<b>Billing Period:</b>", td_style),
            Paragraph("01-Jul-2026 to 31-Jul-2026", td_style),
            Paragraph("<b>Bill Due Date:</b>", td_style),
            Paragraph("25-Aug-2026", td_style),
        ]
    ]

    c_table = Table(consumer_data, colWidths=[130, 160, 110, 123])
    c_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), LIGHT_BG), ('BOX', (0, 0), (-1, -1), 0.5, BORDER_COLOR),
        ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")), ('TOPPADDING', (0, 0), (-1, -1), 5), ('BOTTOMPADDING', (0, 0), (-1, -1), 5)
    ]))
    story.extend([c_table, Spacer(1, 10), Paragraph("METER CONSUMPTION & CHARGES COMPUTATION", sec_head), Spacer(1, 4)])

    bill_calc = [
        [Paragraph("Charge Component", td_bold), Paragraph("Units / Rate", td_bold), Paragraph("Base (INR)", td_right_bold), Paragraph("Taxes (INR)", td_right_bold), Paragraph("Total Amount (INR)", td_right_bold)],
        [Paragraph("Net Units Consumed", td_style), Paragraph("250.00 kWh", td_style), Paragraph("-", td_right), Paragraph("-", td_right), Paragraph("-", td_right)],
        [Paragraph("Domestic Energy Charges", td_style), Paragraph("250 @ INR 5.70", td_style), Paragraph("1,425.00", td_right), Paragraph("-", td_right), Paragraph("1,425.00", td_right)],
        [Paragraph("Fixed Customer Charges", td_style), Paragraph("5 kW @ INR 24.00", td_style), Paragraph("120.00", td_right), Paragraph("-", td_right), Paragraph("120.00", td_right)],
        [Paragraph("Duty & Regulatory Surcharges", td_style), Paragraph("Statutory Levy", td_style), Paragraph("-", td_right), Paragraph("305.00", td_right), Paragraph("305.00", td_right)],
        [Paragraph("<b>NET AMOUNT PAYABLE</b>", td_bold), Paragraph("<b>Due by: 25-Aug-2026</b>", td_bold), Paragraph("-", td_right), Paragraph("-", td_right), Paragraph("<b>INR 1,850.00</b>", ParagraphStyle('TP', parent=td_right_bold, textColor=PRIMARY, fontSize=8))]
    ]
    b_table = Table(bill_calc, colWidths=[180, 123, 75, 75, 70])
    b_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), PRIMARY), ('BOX', (0, 0), (-1, -1), 0.5, BORDER_COLOR),
        ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")), ('BACKGROUND', (0, -1), (-1, -1), colors.HexColor("#EBF8FF"))
    ]))
    story.extend([b_table, Spacer(1, 10)])

    pay_conf = Table([[
        Paragraph(
            "<b>PAYMENT RECEIPT CONFIRMATION:</b> PAID IN FULL<br/>"
            f"<font size=7.5 color='#276749'>Amount Paid: INR 1,850.00 | Paid Date: 12-Aug-2026 | Receipt: SYNTH-RCPT-{aid[-3:]}<br/>"
            f"Mode: Online Net Banking | Bank: {applicant['bank_account']['bank_name']}</font>",
            ParagraphStyle('PC', parent=normal, fontSize=8, leading=11, textColor=SUCCESS_GREEN)
        ),
        Paragraph("<b>ZERO DUES</b><br/><font size=7 color='#4A5568'>Valid Residence Proof Record</font>", ParagraphStyle('ZD', parent=normal, fontSize=8.5, leading=11, textColor=PRIMARY, alignment=2))
    ]], colWidths=[380, 143])
    pay_conf.setStyle(TableStyle([('BACKGROUND', (0, 0), (-1, -1), colors.HexColor("#F0FFF4")), ('BOX', (0, 0), (-1, -1), 1, colors.HexColor("#38A169")), ('TOPPADDING', (0, 0), (-1, -1), 5), ('BOTTOMPADDING', (0, 0), (-1, -1), 5)]))
    story.extend([pay_conf, Spacer(1, 14)])

    cert_text = (
        f"<b>CERTIFICATE OF RESIDENTIAL SERVICE:</b> Issued solely as residence address proof fixture for "
        f"{name} ({applicant['application_id']}). Address matches canonical record exactly."
    )
    story.append(Paragraph(cert_text, ParagraphStyle('Cert', parent=normal, fontSize=7, leading=9.5, textColor=colors.HexColor("#718096"))))
    story.append(Spacer(1, 16))

    sig_table = Table([[
        Paragraph("Billing Assistant:<br/><b>Central Billing Unit</b>", td_style),
        Paragraph("Authorized Officer:<br/><b>Senior Accounts Officer</b><br/>[DIGITAL SYSTEM SIGNATURE]", td_right)
    ]], colWidths=[261.5, 261.5])
    sig_table.setStyle(TableStyle([('TOPPADDING', (0, 0), (-1, -1), 0), ('BOTTOMPADDING', (0, 0), (-1, -1), 0)]))
    story.append(sig_table)

    doc.build(story, canvasmaker=WatermarkCanvas)


def build_purchase_agreement_generic(output_path, applicant):
    """
    Builds a 3-page Purchase Agreement PDF matching canonical buyer, property, and consideration.
    """
    doc = SimpleDocTemplate(
        output_path,
        pagesize=A4,
        leftMargin=40,
        rightMargin=40,
        topMargin=42,
        bottomMargin=38
    )

    styles = getSampleStyleSheet()
    normal = styles['Normal']

    doc_title = ParagraphStyle('ATitle', parent=normal, fontName='Helvetica-Bold', fontSize=12.5, leading=16, textColor=PRIMARY, alignment=1)
    doc_sub = ParagraphStyle('ASub', parent=normal, fontName='Helvetica', fontSize=8.5, leading=12, textColor=TEXT_COLOR, alignment=1)
    sec_title = ParagraphStyle('ASec', parent=normal, fontName='Helvetica-Bold', fontSize=9.5, leading=13, textColor=PRIMARY)
    body_style = ParagraphStyle('ABody', parent=normal, fontName='Helvetica', fontSize=8, leading=12, textColor=TEXT_COLOR)
    td_style = ParagraphStyle('APTD', parent=normal, fontName='Helvetica', fontSize=7.5, leading=10, textColor=TEXT_COLOR)
    td_bold = ParagraphStyle('APTDB', parent=normal, fontName='Helvetica-Bold', fontSize=7.5, leading=10, textColor=TEXT_COLOR)
    td_right_bold = ParagraphStyle('APTDRB', parent=normal, fontName='Helvetica-Bold', fontSize=7.5, leading=10, textColor=TEXT_COLOR, alignment=2)

    buyer_name = applicant['full_legal_name']
    buyer_dob = applicant['date_of_birth']
    buyer_addr = applicant['residential_address']
    prop = applicant['property']
    prop_addr = prop['address']
    purchase_val = float(prop['purchase_value_inr'])
    loan_req = float(applicant['requested_mortgage_amount_inr'])
    advance = purchase_val - loan_req
    aid = applicant['applicant_id']
    app_id = applicant['application_id']

    story = [
        Table([[
            Paragraph(
                f"<b>SYNTHETIC E-STAMP CERTIFICATE SPECIMEN</b><br/>"
                f"<font size=7 color='#718096'>Certificate No: SYNTH-STAMP-{prop_addr['state'][:3].upper()}-2026-{app_id} | Stamp Duty Paid: INR {purchase_val*0.05:,.0f}<br/>"
                "Issued By: Department of Registration and Stamps (Fictional Simulation)</font>",
                ParagraphStyle('StampH', parent=normal, fontSize=8, leading=11, textColor=PRIMARY, alignment=1)
            )
        ]], colWidths=[515]),
        Spacer(1, 8),
        Paragraph("AGREEMENT FOR SALE OF RESIDENTIAL PROPERTY", doc_title),
        Paragraph(f"THIS SYNTHETIC AGREEMENT TO SELL IS EXECUTED AT {prop_addr['city'].upper()} ON THIS 18TH DAY OF AUGUST 2026", doc_sub),
        Spacer(1, 4),
        HRFlowable(width="100%", thickness=1, color=PRIMARY, spaceBefore=2, spaceAfter=6),
        Paragraph("<b>BY AND BETWEEN:</b>", sec_title),
        Spacer(1, 3),
        Paragraph(
            f"<b>1. Rajeshwar Rao Sharma</b>, son of Late synthetic Shri Anand Sharma, aged about 48 years, "
            f"residing at Flat SYN-VEND, Example Enclave, {prop_addr['city']}, {prop_addr['state']} - 000000, India "
            "(hereinafter referred to as the <b>'Vendor'</b>) of the <b>FIRST PART</b>;",
            body_style
        ),
        Spacer(1, 4),
        Paragraph("<b>AND</b>", ParagraphStyle('AndSt', parent=normal, fontName='Helvetica-Bold', fontSize=8, textColor=PRIMARY, alignment=1)),
        Spacer(1, 4),
        Paragraph(
            f"<b>2. {buyer_name}</b>, son/daughter of synthetic guardian, aged about 28 years (Date of Birth: {buyer_dob}), "
            f"residing at {buyer_addr['line1']}, {buyer_addr['city']}, {buyer_addr['state']} - {buyer_addr['postal_code']}, India "
            "(hereinafter referred to as the <b>'Purchaser'</b>) of the <b>SECOND PART</b>.",
            body_style
        ),
        Spacer(1, 6),
        Paragraph("<b>WHEREAS:</b>", sec_title),
        Spacer(1, 3),
        Paragraph(
            f"<b>A.</b> The Vendor is the absolute owner and lawful possessor of residential property bearing "
            f"<b>{prop_addr['line1']}, {prop_addr['city']}, {prop_addr['state']} - {prop_addr['postal_code']}, India</b>, "
            "having built-up area of 1,450 sq. ft. along with proportionate undivided share in land.<br/><br/>"
            f"<b>B.</b> The Vendor has agreed to sell and Purchaser has agreed to purchase the property for agreed consideration of "
            f"<b>INR {purchase_val:,.2f}</b> on the terms and covenants agreed herein.",
            body_style
        ),
        Spacer(1, 6),
        Paragraph("<b>1. CONSIDERATION AND PAYMENT SCHEDULE:</b>", sec_title),
        Spacer(1, 4),
        Table([
            [Paragraph("Payment Tranche", td_bold), Paragraph("Due Date / Mode", td_bold), Paragraph("Amount (INR)", td_right_bold), Paragraph("Status", td_bold)],
            [Paragraph("<b>Advance / Down Payment</b>", td_bold), Paragraph("Paid upon signing via Net Banking", td_style), Paragraph(f"<b>{advance:,.2f}</b>", td_right_bold), Paragraph("<font color='#276749'><b>RECEIVED</b></font>", td_style)],
            [Paragraph("<b>Balance Consideration</b>", td_bold), Paragraph(f"Payable via Housing Mortgage Loan ({app_id})", td_style), Paragraph(f"<b>{loan_req:,.2f}</b>", td_right_bold), Paragraph("Mortgage Sanction", td_style)],
            [Paragraph("<b>TOTAL PURCHASE CONSIDERATION</b>", td_bold), Paragraph("<b>Advance + Balance = Consideration</b>", td_bold), Paragraph(f"<b>INR {purchase_val:,.2f}</b>", ParagraphStyle('TP', parent=td_right_bold, textColor=PRIMARY, fontSize=8)), Paragraph("<b>Full Agreed Value</b>", td_bold)]
        ], colWidths=[140, 185, 90, 100]),
        PageBreak(),
        Paragraph("TERMS, COVENANTS & LEGAL PROVISIONS", doc_title),
        Spacer(1, 8),
        HRFlowable(width="100%", thickness=0.8, color=BORDER_COLOR, spaceBefore=2, spaceAfter=8),
        Paragraph(
            f"<b>2. ACKNOWLEDGEMENT OF ADVANCE:</b> Vendor acknowledges receipt of INR {advance:,.2f} paid as advance.<br/><br/>"
            f"<b>3. MORTGAGE FINANCING:</b> Purchaser has applied for housing loan of <b>INR {loan_req:,.2f}</b> under Application <b>{app_id}</b>.<br/><br/>"
            "<b>4. TIME AND REGISTRATION:</b> Final Sale Deed shall be registered within 60 days of loan disbursement readiness.<br/><br/>"
            "<b>5. POSSESSION & TITLE CLEARANCE:</b> Peaceful possession shall be delivered upon full receipt of consideration.<br/><br/>"
            "<b>6. STAMP DUTY:</b> Registration expenses borne solely by Purchaser. Property taxes discharged by Vendor to date of possession.<br/><br/>"
            "<b>7. DEFAULT & REMEDIES:</b> Standard contractual performance terms apply.",
            body_style
        ),
        PageBreak(),
        Paragraph("SCHEDULE OF PROPERTY & ATTESTATION", doc_title),
        Spacer(1, 8),
        HRFlowable(width="100%", thickness=0.8, color=BORDER_COLOR, spaceBefore=2, spaceAfter=8),
        Paragraph("<b>SCHEDULE PROPERTY:</b>", sec_title),
        Spacer(1, 4),
        Table([
            [Paragraph("<b>Property Address:</b>", td_bold), Paragraph(f"<b>{prop_addr['line1']}, {prop_addr['city']}, {prop_addr['state']} - {prop_addr['postal_code']}, India</b>", td_style)],
            [Paragraph("<b>Property Type:</b>", td_bold), Paragraph("Residential Apartment / Unit", td_style)],
            [Paragraph("<b>Total Purchase Value:</b>", td_bold), Paragraph(f"<b>INR {purchase_val:,.2f}</b>", td_bold)],
            [Paragraph("<b>Boundaries:</b>", td_bold), Paragraph("North: Corridor | South: Driveway | East: Staircase | West: Boundary Road", td_style)]
        ], colWidths=[160, 355]),
        Spacer(1, 14),
        Paragraph("<b>IN WITNESS WHEREOF</b> the Vendor and Purchaser have placed their synthetic signatures:", body_style),
        Spacer(1, 14),
        Table([
            [Paragraph("<b>VENDOR:</b><br/><br/>_______________________<br/><b>Rajeshwar Rao Sharma</b><br/><font size=7 color='#718096'>[SYNTHETIC SIGNATURE]</font>", body_style),
             Paragraph(f"<b>PURCHASER:</b><br/><br/>_______________________<br/><b>{buyer_name}</b><br/><font size=7 color='#718096'>[SYNTHETIC SIGNATURE]</font>", body_style)]
        ], colWidths=[257.5, 257.5]),
        Spacer(1, 14),
        Table([
            [Paragraph("<b>WITNESS 1:</b><br/>Name: <b>Venkatesh Rao</b><br/>Address: Hyderabad [SYNTHETIC ATTESTATION]", body_style),
             Paragraph("<b>WITNESS 2:</b><br/>Name: <b>K. Suresh</b><br/>Address: Hyderabad [SYNTHETIC ATTESTATION]", body_style)]
        ], colWidths=[257.5, 257.5]),
        Spacer(1, 16),
        Paragraph(
            f"<b>SYNTHETIC DISCLAIMER:</b> Fictional simulation fixture for Haven ({app_id}). "
            f"Advance (INR {advance:,.2f}) + Balance (INR {loan_req:,.2f}) = Consideration (INR {purchase_val:,.2f}).",
            ParagraphStyle('LegDisc', parent=normal, fontSize=7, leading=10, textColor=colors.HexColor("#718096"))
        )
    ]

    doc.build(story, canvasmaker=WatermarkCanvas)


def main():
    root_dirs = [
        r"C:\Users\GouthamEppili\OneDrive - The Ksquare Group\Desktop\KSG-2\CapStone\synthetic-data",
        r"C:\Users\GouthamEppili\OneDrive - The Ksquare Group\Desktop\KSG-2\CapStone\haven-mortgage-capstone\synthetic-data",
        r"C:\Users\GouthamEppili\OneDrive - The Ksquare Group\Desktop\KSG-2\CapStone\haven-mortgage-capstone\haven_synthetic_dataset\synthetic-data"
    ]

    import json
    with open('haven-mortgage-capstone/haven_synthetic_dataset/master/applicants.json', 'r', encoding='utf-8') as f:
        applicants = {a['application_id']: a for a in json.load(f)}

    print("=== STARTING FULL PHASE 8 SYNTHETIC DATASET GENERATION ===\n")

    # Temp dir for intermediate vector PDFs before scanning
    temp_dir = "temp_vector_pdfs"
    os.makedirs(temp_dir, exist_ok=True)

    # -------------------------------------------------------------
    # HVA-002: Priya Nair (Missing Documents Scenario)
    # 2 initial uploads: payslip.pdf, identity-proof.pdf
    # 3 withheld assets: bank-statement.pdf, address-proof.pdf, purchase-agreement.pdf
    # -------------------------------------------------------------
    app2 = applicants['HVA-002']
    hva002_doc_dir = os.path.join(root_dirs[0], "documents", "HVA-002")
    hva002_withheld_dir = os.path.join(root_dirs[0], "withheld-assets", "HVA-002")
    os.makedirs(hva002_doc_dir, exist_ok=True)
    os.makedirs(hva002_withheld_dir, exist_ok=True)

    print("Generating HVA-002 fixtures...")
    build_payslip_generic(os.path.join(hva002_doc_dir, "payslip.pdf"), app2)
    build_identity_proof_generic(os.path.join(hva002_doc_dir, "identity-proof.pdf"), app2)
    # Generate withheld test assets in withheld-assets/HVA-002
    build_bank_statement_generic(os.path.join(hva002_withheld_dir, "bank-statement.pdf"), app2)
    build_address_proof_generic(os.path.join(hva002_withheld_dir, "address-proof.pdf"), app2)
    build_purchase_agreement_generic(os.path.join(hva002_withheld_dir, "purchase-agreement.pdf"), app2)
    print("  [OK] HVA-002: 2 initial uploads generated in documents/HVA-002, 3 withheld generated in withheld-assets/HVA-002.")

    # -------------------------------------------------------------
    # HVA-003: Karthik Reddy (Identity Mismatch Scenario)
    # Deliberate alternate name in bank-statement.pdf
    # -------------------------------------------------------------
    app3 = applicants['HVA-003']
    hva003_doc_dir = os.path.join(root_dirs[0], "documents", "HVA-003")
    os.makedirs(hva003_doc_dir, exist_ok=True)

    print("Generating HVA-003 fixtures...")
    build_payslip_generic(os.path.join(hva003_doc_dir, "payslip.pdf"), app3)
    build_bank_statement_generic(os.path.join(hva003_doc_dir, "bank-statement.pdf"), app3, holder_name_override="Vikramaditya Synthetic Sharma")
    build_identity_proof_generic(os.path.join(hva003_doc_dir, "identity-proof.pdf"), app3)
    build_address_proof_generic(os.path.join(hva003_doc_dir, "address-proof.pdf"), app3)
    build_purchase_agreement_generic(os.path.join(hva003_doc_dir, "purchase-agreement.pdf"), app3)
    print("  [OK] HVA-003: 5 documents generated (Bank statement holder: Vikramaditya Synthetic Sharma).")

    # -------------------------------------------------------------
    # HVA-004: Sneha Kulkarni (Missing/Incomplete Fields Scenario)
    # payslip.pdf omits employer name
    # bank-statement.pdf omits closing balance
    # Variant: bank-statement-unreadable.pdf (severe blur/occlusion)
    # -------------------------------------------------------------
    app4 = applicants['HVA-004']
    hva004_doc_dir = os.path.join(root_dirs[0], "documents", "HVA-004")
    variants_dir = os.path.join(root_dirs[0], "variants")
    os.makedirs(hva004_doc_dir, exist_ok=True)
    os.makedirs(variants_dir, exist_ok=True)

    print("Generating HVA-004 fixtures...")
    build_payslip_generic(os.path.join(hva004_doc_dir, "payslip.pdf"), app4, omit_employer=True)
    build_bank_statement_generic(os.path.join(hva004_doc_dir, "bank-statement.pdf"), app4, omit_closing=True)
    build_identity_proof_generic(os.path.join(hva004_doc_dir, "identity-proof.pdf"), app4)
    build_address_proof_generic(os.path.join(hva004_doc_dir, "address-proof.pdf"), app4)
    build_purchase_agreement_generic(os.path.join(hva004_doc_dir, "purchase-agreement.pdf"), app4)

    # Variant 1: bank-statement-unreadable.pdf
    temp_unreadable_vector = os.path.join(temp_dir, "temp_hva004_bs.pdf")
    build_bank_statement_generic(temp_unreadable_vector, app4)
    render_pdf_to_scanned_pdf(temp_unreadable_vector, os.path.join(variants_dir, "bank-statement-unreadable.pdf"), quality="unreadable")
    print("  [OK] HVA-004: 5 base fixtures + Variant 1 (bank-statement-unreadable.pdf) generated.")

    # -------------------------------------------------------------
    # HVA-005: Aditya Menon (Scanned Documents Scenario)
    # All 5 base documents are pure image-based scanned PDFs!
    # Variant: payslip-low-quality-readable-scan.pdf
    # -------------------------------------------------------------
    app5 = applicants['HVA-005']
    hva005_doc_dir = os.path.join(root_dirs[0], "documents", "HVA-005")
    os.makedirs(hva005_doc_dir, exist_ok=True)

    print("Generating HVA-005 fixtures (Genuine Image-Based Scanned PDFs)...")
    base_scans = [
        ("payslip.pdf", build_payslip_generic),
        ("bank-statement.pdf", build_bank_statement_generic),
        ("identity-proof.pdf", build_identity_proof_generic),
        ("address-proof.pdf", build_address_proof_generic),
        ("purchase-agreement.pdf", build_purchase_agreement_generic),
    ]

    for fname, builder in base_scans:
        t_vec = os.path.join(temp_dir, f"temp_hva005_{fname}")
        builder(t_vec, app5)
        out_scan = os.path.join(hva005_doc_dir, fname)
        render_pdf_to_scanned_pdf(t_vec, out_scan, quality="normal")
        print(f"    - Rendered raster scanned PDF: {fname}")

    # Variant 2: payslip-low-quality-readable-scan.pdf
    t_low = os.path.join(temp_dir, "temp_hva005_payslip_low.pdf")
    build_payslip_generic(t_low, app5)
    render_pdf_to_scanned_pdf(t_low, os.path.join(variants_dir, "payslip-low-quality-readable-scan.pdf"), quality="low")
    print("  [OK] HVA-005: 5 image-based scanned PDFs + Variant 2 (low-quality-scan) generated.")

    # -------------------------------------------------------------
    # HVA-006: Meera Shah (Ambiguous & Corrected Reupload Scenario)
    # Base: bank-statement.pdf (v1 ambiguous segment)
    # Variant 3: bank-statement-v2-corrected.pdf (v2 corrected)
    # Variant 4: identity-proof-mismatch.pdf (clear name mismatch)
    # -------------------------------------------------------------
    app6 = applicants['HVA-006']
    hva006_doc_dir = os.path.join(root_dirs[0], "documents", "HVA-006")
    os.makedirs(hva006_doc_dir, exist_ok=True)

    print("Generating HVA-006 fixtures...")
    build_payslip_generic(os.path.join(hva006_doc_dir, "payslip.pdf"), app6)
    # Base v1 bank statement with ambiguous segment
    build_bank_statement_generic(os.path.join(hva006_doc_dir, "bank-statement.pdf"), app6, ambiguous_segment=True)
    build_identity_proof_generic(os.path.join(hva006_doc_dir, "identity-proof.pdf"), app6)
    build_address_proof_generic(os.path.join(hva006_doc_dir, "address-proof.pdf"), app6)
    build_purchase_agreement_generic(os.path.join(hva006_doc_dir, "purchase-agreement.pdf"), app6)

    # Variant 3: bank-statement-v2-corrected.pdf
    build_bank_statement_generic(os.path.join(variants_dir, "bank-statement-v2-corrected.pdf"), app6, ambiguous_segment=False)

    # Variant 4: identity-proof-mismatch.pdf
    build_identity_proof_generic(os.path.join(variants_dir, "identity-proof-mismatch.pdf"), app6, name_override="Ananya Synthetic Sen")
    print("  [OK] HVA-006: 5 base fixtures + Variant 3 (v2 corrected) + Variant 4 (identity mismatch) generated.")

    # -------------------------------------------------------------
    # Mirror files to haven-mortgage-capstone/synthetic-data and haven_synthetic_dataset/synthetic-data
    # -------------------------------------------------------------
    import shutil
    for target_root in root_dirs[1:]:
        print(f"Mirroring generated files to {target_root}...")
        for subfolder in ["documents", "withheld-assets", "variants"]:
            src_sub = os.path.join(root_dirs[0], subfolder)
            dst_sub = os.path.join(target_root, subfolder)
            if os.path.exists(src_sub):
                shutil.copytree(src_sub, dst_sub, dirs_exist_ok=True)

    # Cleanup temp
    shutil.rmtree(temp_dir, ignore_errors=True)
    print("\n=== GENERATION COMPLETE ===")


if __name__ == "__main__":
    main()

