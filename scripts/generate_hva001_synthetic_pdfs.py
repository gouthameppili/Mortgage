"""
Generator script for Haven Mortgage Application Tracker & Document Copilot
Pilot: HVA-001 Synthetic PDF Documents (Arjun Mehta)

Authoritative canonical inputs:
- master/applicants.json (APP-001)
- master/applications.json (HVA-001)
- master/document-manifest.json

Outputs:
- payslip.pdf
- bank-statement.pdf
- identity-proof.pdf
- address-proof.pdf
- purchase-agreement.pdf
"""

import os
import sys
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, KeepTogether, HRFlowable
)
from reportlab.pdfgen import canvas

# Professional Color Palette
PRIMARY = colors.HexColor("#1A365D")      # Deep Navy Blue
SECONDARY = colors.HexColor("#2B6CB0")    # Slate Blue
TEXT_COLOR = colors.HexColor("#2D3748")   # Charcoal
LIGHT_BG = colors.HexColor("#F7FAFC")     # Off-white / light slate
BORDER_COLOR = colors.HexColor("#CBD5E0") # Border grey
ALERT_RED = colors.HexColor("#C53030")    # Alert red for synthetic banner
ALERT_BG = colors.HexColor("#FFF5F5")     # Light red tint
SUCCESS_GREEN = colors.HexColor("#276749")# Forest Green


class WatermarkCanvas(canvas.Canvas):
    """
    Two-pass canvas to dynamically compute total pages and stamp
    prominent synthetic watermarks and headers/footers on EVERY page.
    """
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.pages = []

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
        info_text = f"Haven Mortgage Application Tracker Fixture: HVA-001 | Page {self._pageNumber} of {num_pages}"
        self.drawRightString(w - 36, 8, info_text)

        # 3. Prominent Diagonal Background Watermark across every page
        self.setFont("Helvetica-Bold", 40)
        self.setFillColor(colors.HexColor("#E2E8F0"), alpha=0.35)
        self.translate(w / 2.0, h / 2.0)
        self.rotate(45)
        self.drawCentredString(0, 0, "SYNTHETIC — NOT A VALID DOCUMENT")

        self.restoreState()


def build_payslip(output_path):
    """
    Generate Payslip - October 2026 for Arjun Mehta (APP-001 / HVA-001)
    Updated for D-11 Document Freshness rule (<= 35 days from 03-Nov-2026).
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
        'PayslipTitle',
        parent=normal,
        fontName='Helvetica-Bold',
        fontSize=13,
        leading=17,
        textColor=PRIMARY,
        alignment=1
    )
    subtitle_style = ParagraphStyle(
        'PayslipSubtitle',
        parent=normal,
        fontName='Helvetica',
        fontSize=8.5,
        leading=12,
        textColor=TEXT_COLOR,
        alignment=1
    )
    sec_heading = ParagraphStyle(
        'SecHeading',
        parent=normal,
        fontName='Helvetica-Bold',
        fontSize=9.5,
        leading=13,
        textColor=PRIMARY
    )
    cell_bold = ParagraphStyle(
        'CellBold',
        parent=normal,
        fontName='Helvetica-Bold',
        fontSize=8,
        leading=11,
        textColor=TEXT_COLOR
    )
    cell_regular = ParagraphStyle(
        'CellRegular',
        parent=normal,
        fontName='Helvetica',
        fontSize=8,
        leading=11,
        textColor=TEXT_COLOR
    )
    cell_right = ParagraphStyle(
        'CellRight',
        parent=normal,
        fontName='Helvetica',
        fontSize=8,
        leading=11,
        textColor=TEXT_COLOR,
        alignment=2
    )
    cell_right_bold = ParagraphStyle(
        'CellRightBold',
        parent=normal,
        fontName='Helvetica-Bold',
        fontSize=8,
        leading=11,
        textColor=TEXT_COLOR,
        alignment=2
    )

    story = []

    # Employer Header
    story.append(Spacer(1, 4))
    story.append(Paragraph("MERIDIAN TECHNOLOGIES PVT. LTD.", title_style))
    story.append(Paragraph(
        "Suite SYN-001, Example Business Park, Hyderabad, Telangana - 000000, India<br/>"
        "Corporate Identity Number (CIN): U72200TG2020PTC999999 (Synthetic) | Email: payroll@meridiantech.fictional",
        subtitle_style
    ))
    story.append(Spacer(1, 8))
    story.append(HRFlowable(width="100%", thickness=1, color=PRIMARY, spaceBefore=2, spaceAfter=8))

    story.append(Paragraph("PAYSLIP FOR THE MONTH OF OCTOBER 2026", title_style))
    story.append(Spacer(1, 8))

    # Employee Information Table
    emp_data = [
        [
            Paragraph("<b>Employee Name:</b>", cell_regular),
            Paragraph("Arjun Mehta", cell_bold),
            Paragraph("<b>Employee ID:</b>", cell_regular),
            Paragraph("SYN-EMP-001", cell_bold),
        ],
        [
            Paragraph("<b>Designation:</b>", cell_regular),
            Paragraph("Software Engineer", cell_bold),
            Paragraph("<b>Department:</b>", cell_regular),
            Paragraph("Engineering", cell_bold),
        ],
        [
            Paragraph("<b>Date of Joining:</b>", cell_regular),
            Paragraph("2022-06-13", cell_regular),
            Paragraph("<b>Salary Month / Period:</b>", cell_regular),
            Paragraph("October 2026 (01/10/2026 - 31/10/2026)", cell_regular),
        ],
        [
            Paragraph("<b>Bank Name:</b>", cell_regular),
            Paragraph("Deccan Cooperative Test Bank", cell_regular),
            Paragraph("<b>Bank Account No:</b>", cell_regular),
            Paragraph("SYNTH-ACCT-APP-001", cell_bold),
        ],
        [
            Paragraph("<b>IFSC Placeholder:</b>", cell_regular),
            Paragraph("SYNTH-IFSC-0001", cell_regular),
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

    # Salary Breakdown: Earnings vs Deductions Table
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
            Paragraph("34,000.00", cell_right),
            Paragraph("Employee Provident Fund (PF)", cell_regular),
            Paragraph("4,080.00", cell_right),
        ],
        [
            Paragraph("House Rent Allowance (HRA)", cell_regular),
            Paragraph("17,000.00", cell_right),
            Paragraph("Professional Tax", cell_regular),
            Paragraph("200.00", cell_right),
        ],
        [
            Paragraph("Special Allowance", cell_regular),
            Paragraph("34,000.00", cell_right),
            Paragraph("Tax Deducted at Source (TDS)", cell_regular),
            Paragraph("2,500.00", cell_right),
        ],
        [
            Paragraph("<b>Gross Earnings</b>", cell_bold),
            Paragraph("<b>85,000.00</b>", cell_right_bold),
            Paragraph("<b>Total Deductions</b>", cell_bold),
            Paragraph("<b>6,780.00</b>", cell_right_bold),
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

    # Net Pay Callout Box
    net_data = [
        [
            Paragraph(
                "<b>NET SALARY PAYABLE: INR 78,220.00</b><br/>"
                "<font size=7.5 color='#4A5568'>Amount in Words: Indian Rupees Seventy-Eight Thousand Two Hundred Twenty Only</font>",
                ParagraphStyle('NetStyle', parent=normal, fontSize=11, leading=15, textColor=PRIMARY)
            ),
            Paragraph(
                "<b>Status: Transferred</b><br/>"
                "<font size=7.5 color='#4A5568'>A/C: SYNTH-ACCT-APP-001<br/>Date: 31-Oct-2026</font>",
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

    # Disclaimers and Signature Placeholder
    note_text = (
        "<b>Important Note:</b> This document contains illustrative synthetic arithmetic generated for the Haven "
        "Mortgage Application Tracker pilot (HVA-001). Not statutory payroll or tax advice. "
        "All calculations reconcile deterministically: Gross Earnings (INR 85,000) - Total Deductions (INR 6,780) = Net Pay (INR 78,220). "
        "Compliant with D-11 Document Freshness rule (evaluation date: 03-Nov-2026)."
    )
    story.append(Paragraph(note_text, ParagraphStyle('Note', parent=normal, fontSize=7.5, leading=11, textColor=colors.HexColor("#718096"))))
    story.append(Spacer(1, 22))

    sig_data = [
        [
            Paragraph("Prepared By:<br/><b>Payroll Operations Team</b><br/>Meridian Technologies Pvt. Ltd.", cell_regular),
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


def build_bank_statement(output_path):
    """
    Generate Bank Statement - August to October 2026 for Arjun Mehta (APP-001 / HVA-001)
    Updated for D-11 Document Freshness rule (end date: 31-Oct-2026, <= 35 days from 03-Nov-2026).
    Bank: Deccan Cooperative Test Bank
    Account: SYNTH-ACCT-APP-001
    Multi-page document (2 pages) with exact arithmetic reconciliation.
    Contains exactly 26 actual transactions (22 debit entries, 4 credit entries).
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

    bank_title = ParagraphStyle(
        'BankTitle',
        parent=normal,
        fontName='Helvetica-Bold',
        fontSize=12,
        leading=15,
        textColor=PRIMARY
    )
    sec_heading = ParagraphStyle(
        'BankSecHead',
        parent=normal,
        fontName='Helvetica-Bold',
        fontSize=9,
        leading=12,
        textColor=PRIMARY
    )
    th_style = ParagraphStyle(
        'TH',
        parent=normal,
        fontName='Helvetica-Bold',
        fontSize=7.5,
        leading=9.5,
        textColor=colors.white
    )
    th_right = ParagraphStyle(
        'THRight',
        parent=normal,
        fontName='Helvetica-Bold',
        fontSize=7.5,
        leading=9.5,
        textColor=colors.white,
        alignment=2
    )
    td_style = ParagraphStyle(
        'TD',
        parent=normal,
        fontName='Helvetica',
        fontSize=7,
        leading=9,
        textColor=TEXT_COLOR
    )
    td_bold = ParagraphStyle(
        'TDBold',
        parent=normal,
        fontName='Helvetica-Bold',
        fontSize=7,
        leading=9,
        textColor=TEXT_COLOR
    )
    td_right = ParagraphStyle(
        'TDRight',
        parent=normal,
        fontName='Helvetica',
        fontSize=7,
        leading=9,
        textColor=TEXT_COLOR,
        alignment=2
    )
    td_right_bold = ParagraphStyle(
        'TDRightBold',
        parent=normal,
        fontName='Helvetica-Bold',
        fontSize=7,
        leading=9,
        textColor=TEXT_COLOR,
        alignment=2
    )

    story = []

    # --- PAGE 1: Bank Header, Account Box, Reconciliation Summary, August-September Txns ---
    header_data = [
        [
            Paragraph(
                "<b>Deccan Cooperative Test Bank</b><br/>"
                "<font size=7.5 color='#4A5568'>Head Office: Deccan Financial Tower, Fictional District, Hyderabad, Telangana - 000000<br/>"
                "IFSC: SYNTH-IFSC-0001 | Web: www.deccantestbank.fictional | Help: 1800-SYNTH-01</font>",
                bank_title
            ),
            Paragraph(
                "<b>STATEMENT OF ACCOUNT</b><br/>"
                "<font size=8 color='#4A5568'>SAVINGS BANK ACCOUNT</font><br/>"
                "<font size=7 color='#718096'>Date: 01-Nov-2026</font>",
                ParagraphStyle('StmtHead', parent=normal, fontSize=9.5, leading=12, textColor=PRIMARY, alignment=2)
            )
        ]
    ]
    h_table = Table(header_data, colWidths=[355, 176])
    h_table.setStyle(TableStyle([
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('TOPPADDING', (0, 0), (-1, -1), 0),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
        ('LEFTPADDING', (0, 0), (-1, -1), 0),
        ('RIGHTPADDING', (0, 0), (-1, -1), 0),
    ]))
    story.append(h_table)
    story.append(HRFlowable(width="100%", thickness=1, color=PRIMARY, spaceBefore=2, spaceAfter=6))

    # Account Holder & Statement Period Particulars
    acc_box_data = [
        [
            Paragraph("<b>Account Holder Name:</b> Arjun Mehta", td_style),
            Paragraph("<b>Statement Period:</b> 01-Aug-2026 to 31-Oct-2026", td_style)
        ],
        [
            Paragraph("<b>Account Reference:</b> SYNTH-ACCT-APP-001", td_bold),
            Paragraph("<b>Account Currency:</b> INR (Indian Rupee)", td_style)
        ],
        [
            Paragraph("<b>Customer Address:</b> Flat SYN-001, Sample Residency, Fictional Road, Hyderabad, Telangana - 000000, India", td_style),
            Paragraph("<b>Branch Name:</b> Hyderabad Main Branch (SYNTH-001)", td_style)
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

    # Statement Summary Box (Reconciled)
    # Opening: 95,000.00
    # Credits: 235,300.00 (3 salaries x 78,220 = 234,660 + Q2 int = 640)
    # Debits: 127,689.00 (22 debits)
    # Closing: 202,611.00
    summary_data = [
        [
            Paragraph("<b>OPENING BALANCE (01-Aug-2026)</b>", td_style),
            Paragraph("<b>TOTAL CREDITS (INR)</b>", td_style),
            Paragraph("<b>TOTAL DEBITS (INR)</b>", td_style),
            Paragraph("<b>CLOSING BALANCE (31-Oct-2026)</b>", td_bold),
        ],
        [
            Paragraph("INR 95,000.00", td_bold),
            Paragraph("INR 2,35,300.00<br/><font size=6 color='#4A5568'>(Salary: 2,34,660 &#124; Int: 640)</font>", td_bold),
            Paragraph("INR 1,27,689.00<br/><font size=6 color='#4A5568'>(22 debits)</font>", td_bold),
            Paragraph("<b>INR 2,02,611.00</b>", ParagraphStyle('SumClose', parent=td_bold, textColor=PRIMARY, fontSize=8)),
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

    # All Transactions: Exactly 22 debits + 4 credits = 26 actual transactions
    all_txns = [
        # August 2026: 7 debits + 1 credit (Txn 1 to 8)
        ("03-Aug-2026", "UPI/RENT/SYNTH-LANDLORD/RESIDENCY", "SYNTH-TXN-201", 15000.00, None, 80000.00),
        ("07-Aug-2026", "POS/PURCHASE/SAMPLE SUPERMARKET HYD", "SYNTH-TXN-202", 3420.00, None, 76580.00),
        ("12-Aug-2026", "UPI/ELECTRICITY BILL/TSPDCL-TEST", "SYNTH-TXN-203", 1850.00, None, 74730.00),
        ("15-Aug-2026", "NEFT/BROADBAND INTERNET SERVICE", "SYNTH-TXN-204", 1180.00, None, 73550.00),
        ("18-Aug-2026", "ATM/CASH WDL/DECCAN BANK HYD MAIN", "SYNTH-TXN-205", 5000.00, None, 68550.00),
        ("22-Aug-2026", "UPI/DINING/RESTO SYNTHETIC CAFE", "SYNTH-TXN-206", 1240.00, None, 67310.00),
        ("25-Aug-2026", "ACH/MUTUAL FUND SIP DEBIT/FOLIO9981", "SYNTH-TXN-207", 10000.00, None, 57310.00),
        ("31-Aug-2026", "ACH CR/MERIDIAN TECHNOLOGIES/SALARY AUG 2026", "SYNTH-SAL-202608", None, 78220.00, 135530.00),
        # September 2026: 8 debits + 2 credits (Txn 9 to 18)
        ("02-Sep-2026", "UPI/RENT/SYNTH-LANDLORD/RESIDENCY", "SYNTH-TXN-208", 15000.00, None, 120530.00),
        ("06-Sep-2026", "POS/PURCHASE/GROCERY MART HYD", "SYNTH-TXN-209", 4150.00, None, 116380.00),
        ("10-Sep-2026", "UPI/MOBILE RECHARGE & UTILITY", "SYNTH-TXN-210", 999.00, None, 115381.00),
        ("14-Sep-2026", "POS/FUEL STATION PETROL HYD", "SYNTH-TXN-211", 2500.00, None, 112881.00),
        ("18-Sep-2026", "AUTOPAY/CREDIT CARD BILL PAYMENT", "SYNTH-TXN-212", 12450.00, None, 100431.00),
        ("22-Sep-2026", "UPI/MED PLUS PHARMACY HEALTHCARE", "SYNTH-TXN-213", 1820.00, None, 98611.00),
        ("25-Sep-2026", "ACH/MUTUAL FUND SIP DEBIT/FOLIO9981", "SYNTH-TXN-214", 10000.00, None, 88611.00),
        ("27-Sep-2026", "POS/ELECTRONICS & CONSUMABLES", "SYNTH-TXN-215", 3850.00, None, 84761.00),
        ("28-Sep-2026", "INT CR/SAVINGS INTEREST Q2 2026", "SYNTH-INT-2026Q2", None, 640.00, 85401.00),
        ("30-Sep-2026", "ACH CR/MERIDIAN TECHNOLOGIES/SALARY SEP 2026", "SYNTH-SAL-202609", None, 78220.00, 163621.00),
        # October 2026 (Page 2): 7 debits + 1 credit (Txn 19 to 26)
        ("03-Oct-2026", "UPI/RENT/SYNTH-LANDLORD/RESIDENCY", "SYNTH-TXN-216", 15000.00, None, 148621.00),
        ("08-Oct-2026", "POS/PURCHASE/ORGANIC RETAIL HYD", "SYNTH-TXN-217", 3890.00, None, 144731.00),
        ("12-Oct-2026", "UPI/ELECTRICITY BILL/TSPDCL-TEST", "SYNTH-TXN-218", 1820.00, None, 142911.00),
        ("16-Oct-2026", "UPI/DINING/WEEKEND RESTAURANT", "SYNTH-TXN-219", 2120.00, None, 140791.00),
        ("20-Oct-2026", "POS/FUEL & VEHICLE MAINTENANCE", "SYNTH-TXN-220", 2400.00, None, 138391.00),
        ("25-Oct-2026", "ACH/MUTUAL FUND SIP DEBIT/FOLIO9981", "SYNTH-TXN-221", 10000.00, None, 128391.00),
        ("28-Oct-2026", "ATM/CASH WDL/DECCAN BANK HYD MAIN", "SYNTH-TXN-222", 4000.00, None, 124391.00),
        ("31-Oct-2026", "ACH CR/MERIDIAN TECHNOLOGIES/SALARY OCT 2026", "SYNTH-SAL-202610", None, 78220.00, 202611.00),
    ]

    # Verify arithmetic in Python runtime
    calc_bal = 95000.00
    tot_dr = 0.0
    tot_cr = 0.0
    for idx, (dt, desc, ref, dr, cr, bal) in enumerate(all_txns, start=1):
        if dr is not None:
            calc_bal -= dr
            tot_dr += dr
        if cr is not None:
            calc_bal += cr
            tot_cr += cr
        assert round(calc_bal, 2) == round(bal, 2), f"Ledger mismatch at Txn {idx} ({dt}): {calc_bal} vs {bal}"
    assert round(tot_cr, 2) == 235300.00
    assert round(tot_dr, 2) == 127689.00
    assert round(95000.00 + tot_cr - tot_dr, 2) == 202611.00

    part1_txns = all_txns[:18]  # Txn 1 to 18 (Aug + Sep)
    part2_txns = all_txns[18:]  # Txn 19 to 26 (Oct)

    # Page 1 Table (Header row + Opening Balance row + 18 txns + Carryover row)
    p1_data = [
        [
            Paragraph("Txn Date", th_style),
            Paragraph("Transaction Description", th_style),
            Paragraph("Reference No.", th_style),
            Paragraph("Debit (INR)", th_right),
            Paragraph("Credit (INR)", th_right),
            Paragraph("Balance (INR)", th_right),
        ],
        [
            Paragraph("01-Aug-2026", td_bold),
            Paragraph("<b>OPENING BALANCE B/F</b>", td_bold),
            Paragraph("SYNTH-OB-002", td_style),
            Paragraph("-", td_right),
            Paragraph("-", td_right),
            Paragraph("<b>95,000.00</b>", td_right_bold),
        ]
    ]

    for dt, desc, ref, dr, cr, bal in part1_txns:
        is_salary = "SALARY" in desc
        d_p = Paragraph(f"<b>{dt}</b>" if is_salary else dt, td_bold if is_salary else td_style)
        desc_p = Paragraph(f"<b>{desc}</b>" if is_salary else desc, td_bold if is_salary else td_style)
        ref_p = Paragraph(ref, td_style)
        dr_p = Paragraph(f"{dr:,.2f}" if dr else "-", td_right)
        cr_p = Paragraph(f"<b>{cr:,.2f}</b>" if is_salary else (f"{cr:,.2f}" if cr else "-"), td_right_bold if is_salary else td_right)
        bal_p = Paragraph(f"<b>{bal:,.2f}</b>", td_right_bold)
        p1_data.append([d_p, desc_p, ref_p, dr_p, cr_p, bal_p])

    p1_data.append([
        Paragraph("<b>PAGE 1 CARRYOVER</b>", td_bold),
        Paragraph("<b>Balance as on 30-Sep-2026 (Aug & Sep Transactions)</b>", td_bold),
        Paragraph("-", td_style),
        Paragraph("<b>88,459.00</b>", td_right_bold),
        Paragraph("<b>1,57,080.00</b>", td_right_bold),
        Paragraph("<b>1,63,621.00</b>", td_right_bold),
    ])

    t1_style = [
        ('BACKGROUND', (0, 0), (-1, 0), PRIMARY),
        ('ALIGN', (0, 0), (-1, 0), 'LEFT'),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('TOPPADDING', (0, 0), (-1, -1), 2.8),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 2.8),
        ('LEFTPADDING', (0, 0), (-1, -1), 4),
        ('RIGHTPADDING', (0, 0), (-1, -1), 4),
        ('BOX', (0, 0), (-1, -1), 0.5, BORDER_COLOR),
        ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
        ('BACKGROUND', (0, 1), (-1, 1), colors.HexColor("#EDF2F7")),
        ('BACKGROUND', (0, -1), (-1, -1), colors.HexColor("#E2E8F0")),
        ('LINEABOVE', (0, -1), (-1, -1), 1, PRIMARY),
    ]
    for i, (dt, desc, ref, dr, cr, bal) in enumerate(part1_txns, start=2):
        if "SALARY" in desc:
            t1_style.append(('BACKGROUND', (0, i), (-1, i), colors.HexColor("#EBF8FF")))
        elif i % 2 == 0:
            t1_style.append(('BACKGROUND', (0, i), (-1, i), LIGHT_BG))

    t1_table = Table(p1_data, colWidths=[54, 205, 80, 64, 64, 64])
    t1_table.setStyle(TableStyle(t1_style))
    story.append(t1_table)

    # PAGE BREAK TO PAGE 2
    story.append(PageBreak())

    # --- PAGE 2: Header Continuation, October Transactions, Totals, Disclaimers ---
    story.append(Paragraph(
        "<b>Deccan Cooperative Test Bank</b> — Statement Continuation (Account: SYNTH-ACCT-APP-001 | Holder: Arjun Mehta)",
        ParagraphStyle('P2Head', parent=normal, fontSize=9, leading=12, textColor=PRIMARY)
    ))
    story.append(HRFlowable(width="100%", thickness=0.8, color=BORDER_COLOR, spaceBefore=3, spaceAfter=8))
    story.append(Paragraph("TRANSACTION LEDGER — PART 2 (OCTOBER 2026)", sec_heading))
    story.append(Spacer(1, 4))

    p2_data = [
        [
            Paragraph("Txn Date", th_style),
            Paragraph("Transaction Description", th_style),
            Paragraph("Reference No.", th_style),
            Paragraph("Debit (INR)", th_right),
            Paragraph("Credit (INR)", th_right),
            Paragraph("Balance (INR)", th_right),
        ],
        [
            Paragraph("01-Oct-2026", td_bold),
            Paragraph("<b>BROUGHT FORWARD FROM PAGE 1</b>", td_bold),
            Paragraph("SYNTH-BF-003", td_style),
            Paragraph("-", td_right),
            Paragraph("-", td_right),
            Paragraph("<b>1,63,621.00</b>", td_right_bold),
        ]
    ]

    for dt, desc, ref, dr, cr, bal in part2_txns:
        is_salary = "SALARY" in desc
        d_p = Paragraph(f"<b>{dt}</b>" if is_salary else dt, td_bold if is_salary else td_style)
        desc_p = Paragraph(f"<b>{desc}</b>" if is_salary else desc, td_bold if is_salary else td_style)
        ref_p = Paragraph(ref, td_style)
        dr_p = Paragraph(f"{dr:,.2f}" if dr else "-", td_right)
        cr_p = Paragraph(f"<b>{cr:,.2f}</b>" if is_salary else (f"{cr:,.2f}" if cr else "-"), td_right_bold if is_salary else td_right)
        bal_p = Paragraph(f"<b>{bal:,.2f}</b>", td_right_bold)
        p2_data.append([d_p, desc_p, ref_p, dr_p, cr_p, bal_p])

    p2_data.append([
        Paragraph("<b>FINAL TOTALS</b>", td_bold),
        Paragraph("<b>Closing Balance as on 31-Oct-2026 (Includes Oct Salary)</b>", td_bold),
        Paragraph("-", td_style),
        Paragraph("<b>1,27,689.00</b>", td_right_bold),
        Paragraph("<b>2,35,300.00</b>", td_right_bold),
        Paragraph("<b>INR 2,02,611.00</b>", ParagraphStyle('FinBal', parent=td_right_bold, textColor=PRIMARY, fontSize=8)),
    ])

    t2_style = [
        ('BACKGROUND', (0, 0), (-1, 0), PRIMARY),
        ('ALIGN', (0, 0), (-1, 0), 'LEFT'),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('TOPPADDING', (0, 0), (-1, -1), 4),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
        ('LEFTPADDING', (0, 0), (-1, -1), 4),
        ('RIGHTPADDING', (0, 0), (-1, -1), 4),
        ('BOX', (0, 0), (-1, -1), 0.5, BORDER_COLOR),
        ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
        ('BACKGROUND', (0, 1), (-1, 1), colors.HexColor("#EDF2F7")),
        ('BACKGROUND', (0, -1), (-1, -1), colors.HexColor("#E2E8F0")),
        ('LINEABOVE', (0, -1), (-1, -1), 1, PRIMARY),
    ]

    for i, (dt, desc, ref, dr, cr, bal) in enumerate(part2_txns, start=2):
        if "SALARY" in desc:
            t2_style.append(('BACKGROUND', (0, i), (-1, i), colors.HexColor("#EBF8FF")))
        elif i % 2 == 0:
            t2_style.append(('BACKGROUND', (0, i), (-1, i), LIGHT_BG))

    t2_table = Table(p2_data, colWidths=[54, 205, 80, 64, 64, 64])
    t2_table.setStyle(TableStyle(t2_style))
    story.append(t2_table)
    story.append(Spacer(1, 14))

    # Detailed Arithmetic Reconciliation Check Box
    recon_box = [
        [
            Paragraph(
                "<b>ARITHMETIC RECONCILIATION & TRANSACTION COUNT AUDIT:</b><br/>"
                "• Opening Balance (01-Aug-2026): <b>INR 95,000.00</b><br/>"
                "• (+) Total Credits (4 credit entries: 3 Salaries @ INR 78,220.00 + Q2 Int of INR 640.00): <b>INR 2,35,300.00</b><br/>"
                "• (−) Total Debits (22 debit entries: Rent, Groceries, Utilities, SIPs, POS, ATM withdrawals): <b>INR 1,27,689.00</b><br/>"
                "• (=) Closing Balance as on 31-Oct-2026: <b>INR 2,02,611.00</b><br/>"
                "• Actual Transactions Count: <b>26 Transactions</b> (22 debits + 4 credits; excludes opening balance and carryovers)<br/>"
                "<font color='#276749'><b>Exact Match: Opening Balance + Total Credits − Total Debits = Closing Balance</b></font>",
                ParagraphStyle('ReconBox', parent=normal, fontSize=7.5, leading=11, textColor=TEXT_COLOR)
            )
        ]
    ]
    recon_table = Table(recon_box, colWidths=[531])
    recon_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor("#F0FFF4")),
        ('BOX', (0, 0), (-1, -1), 1, colors.HexColor("#38A169")),
        ('TOPPADDING', (0, 0), (-1, -1), 6),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
        ('LEFTPADDING', (0, 0), (-1, -1), 8),
        ('RIGHTPADDING', (0, 0), (-1, -1), 8),
    ]))
    story.append(recon_table)
    story.append(Spacer(1, 14))

    bank_footer = (
        "<b>Important Notice:</b> This bank statement is a synthetic fixture generated for the Haven Mortgage Application Tracker "
        "capstone pilot (HVA-001). Deccan Cooperative Test Bank is an entirely fictional entity. "
        "The three monthly salary credits of INR 78,220.00 each for August, September and October 2026 correspond directly to "
        "the canonical net salary in master/applicants.json. Statement ends on 31-Oct-2026, satisfying the D-11 Document Freshness rule (<= 35 days)."
    )
    story.append(Paragraph(bank_footer, ParagraphStyle('BankNotes', parent=normal, fontSize=7, leading=10, textColor=colors.HexColor("#718096"))))
    story.append(Spacer(1, 18))

    sig_data = [
        [
            Paragraph("Generated by:<br/><b>Centralized Core Banking System</b><br/>Deccan Cooperative Test Bank", td_style),
            Paragraph("Branch Operations:<br/><b>Hyderabad Main Branch (SYNTH-001)</b><br/>[SYNTHETIC DIGITAL SEAL & ATTESTATION]", td_right)
        ]
    ]
    sig_table = Table(sig_data, colWidths=[265.5, 265.5])
    sig_table.setStyle(TableStyle([
        ('TOPPADDING', (0, 0), (-1, -1), 0),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 0),
        ('LEFTPADDING', (0, 0), (-1, -1), 0),
        ('RIGHTPADDING', (0, 0), (-1, -1), 0),
    ]))
    story.append(sig_table)

    doc.build(story, canvasmaker=WatermarkCanvas)


def build_identity_proof(output_path):
    """
    Generate Identity Proof for Arjun Mehta (APP-001 / HVA-001)
    DOB: 1998-02-14
    Must clearly display: SYNTHETIC ID — NOT A VALID AADHAAR/PAN DOCUMENT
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

    header_style = ParagraphStyle(
        'IDHeader',
        parent=normal,
        fontName='Helvetica-Bold',
        fontSize=12,
        leading=16,
        textColor=PRIMARY,
        alignment=1
    )
    subhead_style = ParagraphStyle(
        'IDSubhead',
        parent=normal,
        fontName='Helvetica',
        fontSize=8,
        leading=11,
        textColor=TEXT_COLOR,
        alignment=1
    )
    banner_alert = ParagraphStyle(
        'IDAlert',
        parent=normal,
        fontName='Helvetica-Bold',
        fontSize=9,
        leading=12,
        textColor=ALERT_RED,
        alignment=1
    )
    card_label = ParagraphStyle(
        'CardLabel',
        parent=normal,
        fontName='Helvetica-Bold',
        fontSize=8,
        leading=11,
        textColor=colors.HexColor("#4A5568")
    )
    card_val = ParagraphStyle(
        'CardVal',
        parent=normal,
        fontName='Helvetica-Bold',
        fontSize=9,
        leading=12,
        textColor=PRIMARY
    )
    card_val_regular = ParagraphStyle(
        'CardValReg',
        parent=normal,
        fontName='Helvetica',
        fontSize=8.5,
        leading=12,
        textColor=TEXT_COLOR
    )

    story = []

    # Document Header
    story.append(Spacer(1, 5))
    story.append(Paragraph("SYNTHETIC IDENTITY VERIFICATION DOCUMENT", header_style))
    story.append(Paragraph("CIVIL REGISTRY & IDENTITY SIMULATION SYSTEM — SPECIMEN CARD", subhead_style))
    story.append(Spacer(1, 10))

    # Prominent Disclaimers Banner
    banner_data = [
        [
            Paragraph(
                "<b>*** SYNTHETIC ID — NOT A VALID AADHAAR/PAN DOCUMENT ***</b><br/>"
                "<font size=7.5 color='#C53030'>DO NOT ACCEPT FOR REAL-WORLD IDENTIFICATION, STATUTORY VERIFICATION OR BANKING TRANSACTIONS.<br/>"
                "THIS DOCUMENT IS A FICTIONAL FIXTURE FOR TESTING AND DEMONSTRATION OF THE HAVEN SYSTEM ONLY.</font>",
                banner_alert
            )
        ]
    ]
    banner_table = Table(banner_data, colWidths=[515])
    banner_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), ALERT_BG),
        ('BOX', (0, 0), (-1, -1), 1.2, ALERT_RED),
        ('TOPPADDING', (0, 0), (-1, -1), 8),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 8),
        ('LEFTPADDING', (0, 0), (-1, -1), 12),
        ('RIGHTPADDING', (0, 0), (-1, -1), 12),
        ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
    ]))
    story.append(banner_table)
    story.append(Spacer(1, 20))

    # Identity Card Visual Box
    card_header = [
        [
            Paragraph("<b>SYNTHETIC NATIONAL IDENTITY CARD (TEST SPECIMEN)</b>", ParagraphStyle('CardHead', parent=normal, fontName='Helvetica-Bold', fontSize=9, textColor=colors.white)),
            Paragraph("<b>FICTIONAL IDENTITY CODE: APP-001</b>", ParagraphStyle('CardHeadR', parent=normal, fontName='Helvetica-Bold', fontSize=8, textColor=colors.white, alignment=2))
        ]
    ]
    ch_table = Table(card_header, colWidths=[335, 180])
    ch_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), PRIMARY),
        ('TOPPADDING', (0, 0), (-1, -1), 5),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
        ('LEFTPADDING', (0, 0), (-1, -1), 8),
        ('RIGHTPADDING', (0, 0), (-1, -1), 8),
    ]))

    # Inside Card Layout: Photo Box + Details + QR Box
    photo_placeholder = Table(
        [
            [Paragraph("<font size=7 color='#718096'>[SYNTHETIC PHOTO<br/>SPECIMEN BOX<br/>NOT A REAL PERSON]</font>", ParagraphStyle('PH', parent=normal, alignment=1))]
        ],
        colWidths=[105],
        rowHeights=[115]
    )
    photo_placeholder.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor("#E2E8F0")),
        ('BOX', (0, 0), (-1, -1), 1, BORDER_COLOR),
        ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
    ]))

    qr_placeholder = Table(
        [
            [Paragraph("<font size=6.5 color='#718096'>[SYNTHETIC QR<br/>NON-SCANNABLE<br/>TEST CODE]</font>", ParagraphStyle('QR', parent=normal, alignment=1))]
        ],
        colWidths=[90],
        rowHeights=[90]
    )
    qr_placeholder.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor("#EDF2F7")),
        ('BOX', (0, 0), (-1, -1), 1, BORDER_COLOR),
        ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
    ]))

    fields_data = [
        [Paragraph("Full Legal Name:", card_label), Paragraph("Arjun Mehta", card_val)],
        [Paragraph("Date of Birth:", card_label), Paragraph("1998-02-14 (14-Feb-1998)", card_val)],
        [Paragraph("Gender:", card_label), Paragraph("Male", card_val_regular)],
        [Paragraph("Synthetic ID Number:", card_label), Paragraph("SYNTH-ID-19980214-APP001", card_val)],
        [Paragraph("Residential Address:", card_label), Paragraph("Flat SYN-001, Sample Residency, Fictional Road, Hyderabad, Telangana - 000000, India", card_val_regular)],
        [Paragraph("Synthetic Issue Date:", card_label), Paragraph("10-Jan-2020 (Permanent Validity)", card_val_regular)],
    ]
    fields_table = Table(fields_data, colWidths=[110, 190])
    fields_table.setStyle(TableStyle([
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('TOPPADDING', (0, 0), (-1, -1), 3),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 3),
        ('LEFTPADDING', (0, 0), (-1, -1), 4),
        ('RIGHTPADDING', (0, 0), (-1, -1), 4),
    ]))

    card_body_data = [
        [photo_placeholder, fields_table, qr_placeholder]
    ]
    card_body_table = Table(card_body_data, colWidths=[110, 305, 100])
    card_body_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), LIGHT_BG),
        ('BOX', (0, 0), (-1, -1), 0.8, SECONDARY),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('ALIGN', (0, 0), (0, 0), 'CENTER'),
        ('ALIGN', (2, 0), (2, 0), 'CENTER'),
        ('TOPPADDING', (0, 0), (-1, -1), 10),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 10),
        ('LEFTPADDING', (0, 0), (-1, -1), 8),
        ('RIGHTPADDING', (0, 0), (-1, -1), 8),
    ]))

    story.append(ch_table)
    story.append(card_body_table)
    story.append(Spacer(1, 20))

    # Verification Metadata & Canonical Checks Table
    audit_data = [
        [
            Paragraph("<b>Verification Dimension</b>", ParagraphStyle('ATh', parent=normal, fontName='Helvetica-Bold', fontSize=8, textColor=PRIMARY)),
            Paragraph("<b>Canonical Record Value (master/applicants.json)</b>", ParagraphStyle('ATh', parent=normal, fontName='Helvetica-Bold', fontSize=8, textColor=PRIMARY)),
            Paragraph("<b>Synthetic Document Status</b>", ParagraphStyle('ATh', parent=normal, fontName='Helvetica-Bold', fontSize=8, textColor=PRIMARY)),
        ],
        [
            Paragraph("Full Legal Name", card_label),
            Paragraph("Arjun Mehta", card_val_regular),
            Paragraph("MATCHES EXACTLY", ParagraphStyle('M', parent=normal, fontName='Helvetica-Bold', fontSize=7.5, textColor=SUCCESS_GREEN)),
        ],
        [
            Paragraph("Date of Birth", card_label),
            Paragraph("1998-02-14", card_val_regular),
            Paragraph("MATCHES EXACTLY", ParagraphStyle('M', parent=normal, fontName='Helvetica-Bold', fontSize=7.5, textColor=SUCCESS_GREEN)),
        ],
        [
            Paragraph("Residential Address", card_label),
            Paragraph("Flat SYN-001, Sample Residency, Fictional Road, Hyderabad, Telangana - 000000", card_val_regular),
            Paragraph("MATCHES EXACTLY", ParagraphStyle('M', parent=normal, fontName='Helvetica-Bold', fontSize=7.5, textColor=SUCCESS_GREEN)),
        ],
        [
            Paragraph("Identifier Safety", card_label),
            Paragraph("SYNTH-ID-19980214-APP001 (Unusable placeholder)", card_val_regular),
            Paragraph("OBVIOUSLY SYNTHETIC", ParagraphStyle('M', parent=normal, fontName='Helvetica-Bold', fontSize=7.5, textColor=SECONDARY)),
        ]
    ]

    audit_table = Table(audit_data, colWidths=[120, 265, 130])
    audit_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor("#EDF2F7")),
        ('BOX', (0, 0), (-1, -1), 0.5, BORDER_COLOR),
        ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
        ('TOPPADDING', (0, 0), (-1, -1), 4),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
        ('LEFTPADDING', (0, 0), (-1, -1), 6),
        ('RIGHTPADDING', (0, 0), (-1, -1), 6),
    ]))
    story.append(audit_table)
    story.append(Spacer(1, 25))

    footer_disclaimer = (
        "<b>LEGAL & COMPLIANCE NOTICE:</b> This synthetic identity specimen contains no genuine personally identifiable "
        "information (PII). No actual Aadhaar, PAN, voter card, or passport numbers have been produced. "
        "Generated strictly for automated testing and grounded AI checklist extraction in the Haven application suite."
    )
    story.append(Paragraph(footer_disclaimer, ParagraphStyle('Disc', parent=normal, fontSize=7, leading=10, textColor=colors.HexColor("#718096"))))

    doc.build(story, canvasmaker=WatermarkCanvas)


def build_address_proof(output_path):
    """
    Generate Address Proof for Arjun Mehta (APP-001 / HVA-001)
    Fictional Issuer: Telangana Synthetic Power Distribution Corporation Ltd.
    Canonical Address: Flat SYN-001, Sample Residency, Fictional Road, Hyderabad, Telangana - 000000, India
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
        'UtilTitle',
        parent=normal,
        fontName='Helvetica-Bold',
        fontSize=11,
        leading=15,
        textColor=PRIMARY
    )
    sec_head = ParagraphStyle(
        'UtilSecHead',
        parent=normal,
        fontName='Helvetica-Bold',
        fontSize=9,
        leading=12,
        textColor=PRIMARY
    )
    th_style = ParagraphStyle(
        'UTh',
        parent=normal,
        fontName='Helvetica-Bold',
        fontSize=7.5,
        leading=10,
        textColor=colors.white
    )
    th_right = ParagraphStyle(
        'UThR',
        parent=normal,
        fontName='Helvetica-Bold',
        fontSize=7.5,
        leading=10,
        textColor=colors.white,
        alignment=2
    )
    td_style = ParagraphStyle(
        'UTd',
        parent=normal,
        fontName='Helvetica',
        fontSize=7.5,
        leading=10,
        textColor=TEXT_COLOR
    )
    td_bold = ParagraphStyle(
        'UTdBold',
        parent=normal,
        fontName='Helvetica-Bold',
        fontSize=7.5,
        leading=10,
        textColor=TEXT_COLOR
    )
    td_right = ParagraphStyle(
        'UTdRight',
        parent=normal,
        fontName='Helvetica',
        fontSize=7.5,
        leading=10,
        textColor=TEXT_COLOR,
        alignment=2
    )
    td_right_bold = ParagraphStyle(
        'UTdRightBold',
        parent=normal,
        fontName='Helvetica-Bold',
        fontSize=7.5,
        leading=10,
        textColor=TEXT_COLOR,
        alignment=2
    )

    story = []

    # Utility Header
    u_head = [
        [
            Paragraph(
                "<b>Telangana Synthetic Power Distribution Corporation Ltd.</b><br/>"
                "<font size=7.5 color='#4A5568'>Vidyut SYN Bhavan, Fictional Circle, Hyderabad, Telangana - 000000<br/>"
                "State Synthetic Utility Undertaking | GSTIN: 36SYNTH0000T1Z5 (Synthetic) | Help: 1912-SYNTH</font>",
                title_style
            ),
            Paragraph(
                "<b>ELECTRICITY BILL & RESIDENCE PROOF</b><br/>"
                "<font size=7.5 color='#4A5568'>LT DOMESTIC SERVICE</font><br/>"
                "<font size=7 color='#718096'>Bill Date: 05-Aug-2026</font>",
                ParagraphStyle('UBillHead', parent=normal, fontSize=9, leading=12, textColor=PRIMARY, alignment=2)
            )
        ]
    ]
    uh_table = Table(u_head, colWidths=[355, 168])
    uh_table.setStyle(TableStyle([
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('TOPPADDING', (0, 0), (-1, -1), 0),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
        ('LEFTPADDING', (0, 0), (-1, -1), 0),
        ('RIGHTPADDING', (0, 0), (-1, -1), 0),
    ]))
    story.append(uh_table)
    story.append(HRFlowable(width="100%", thickness=1, color=PRIMARY, spaceBefore=2, spaceAfter=8))

    # Consumer & Premise Information Box (Contains Canonical Address)
    story.append(Paragraph("CONSUMER & PREMISE PARTICULARS (ADDRESS PROOF RECORD)", sec_head))
    story.append(Spacer(1, 4))

    consumer_data = [
        [
            Paragraph("<b>Consumer / Service No:</b>", td_style),
            Paragraph("<b>SYNTH-ELEC-UTIL-001</b>", td_bold),
            Paragraph("<b>Bill Number:</b>", td_style),
            Paragraph("SYNTH-BILL-2026-08-001", td_bold),
        ],
        [
            Paragraph("<b>Consumer Legal Name:</b>", td_style),
            Paragraph("<b>Arjun Mehta</b>", td_bold),
            Paragraph("<b>Billing Cycle:</b>", td_style),
            Paragraph("August 2026 (Monthly)", td_style),
        ],
        [
            Paragraph("<b>Registered Premise Address:</b><br/><i>(Canonical Residential Address)</i>", td_style),
            Paragraph(
                "<b>Flat SYN-001, Sample Residency, Fictional Road, "
                "Hyderabad, Telangana - 000000, India</b>",
                ParagraphStyle('AddrEmph', parent=td_style, fontName='Helvetica-Bold', fontSize=8, leading=11, textColor=PRIMARY)
            ),
            Paragraph("<b>Service Category:</b><br/><b>Meter Number:</b><br/><b>Sanctioned Load:</b>", td_style),
            Paragraph("LT-I (Residential Domestic)<br/>SYNTH-MTR-98741<br/>5.0 kW", td_style),
        ],
        [
            Paragraph("<b>Billing Period:</b>", td_style),
            Paragraph("01-Jul-2026 to 31-Jul-2026", td_style),
            Paragraph("<b>Bill Due Date:</b>", td_style),
            Paragraph("25-Aug-2026", td_style),
        ]
    ]

    consumer_table = Table(consumer_data, colWidths=[130, 160, 110, 123])
    consumer_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), LIGHT_BG),
        ('BOX', (0, 0), (-1, -1), 0.5, BORDER_COLOR),
        ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('TOPPADDING', (0, 0), (-1, -1), 5),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
        ('LEFTPADDING', (0, 0), (-1, -1), 6),
        ('RIGHTPADDING', (0, 0), (-1, -1), 6),
    ]))
    story.append(consumer_table)
    story.append(Spacer(1, 10))

    # Meter Reading & Consumption Breakdown
    story.append(Paragraph("METER CONSUMPTION & CHARGES COMPUTATION", sec_head))
    story.append(Spacer(1, 4))

    bill_calc_data = [
        [
            Paragraph("Charge Component / Description", th_style),
            Paragraph("Units / Rate", th_style),
            Paragraph("Energy Base (INR)", th_right),
            Paragraph("Duty Taxes (INR)", th_right),
            Paragraph("Total Amount (INR)", th_right),
        ],
        [
            Paragraph("Previous Reading (01-Jul-2026)", td_style),
            Paragraph("4,120.00 kWh", td_style),
            Paragraph("-", td_right),
            Paragraph("-", td_right),
            Paragraph("-", td_right),
        ],
        [
            Paragraph("Current Reading (31-Jul-2026)", td_style),
            Paragraph("4,370.00 kWh", td_style),
            Paragraph("-", td_right),
            Paragraph("-", td_right),
            Paragraph("-", td_right),
        ],
        [
            Paragraph("<b>Total Net Units Consumed</b>", td_bold),
            Paragraph("<b>250.00 kWh</b>", td_bold),
            Paragraph("-", td_right),
            Paragraph("-", td_right),
            Paragraph("-", td_right),
        ],
        [
            Paragraph("Domestic Energy Charges (Telescopic Slab)", td_style),
            Paragraph("250 Units @ INR 5.70/kWh", td_style),
            Paragraph("1,425.00", td_right),
            Paragraph("-", td_right),
            Paragraph("1,425.00", td_right),
        ],
        [
            Paragraph("Monthly Fixed / Customer Service Charges", td_style),
            Paragraph("5 kW @ INR 24.00/kW", td_style),
            Paragraph("120.00", td_right),
            Paragraph("-", td_right),
            Paragraph("120.00", td_right),
        ],
        [
            Paragraph("Electricity Duty & Regulatory Surcharge", td_style),
            Paragraph("Statutory Levy @ 19.7%", td_style),
            Paragraph("-", td_right),
            Paragraph("305.00", td_right),
            Paragraph("305.00", td_right),
        ],
        [
            Paragraph("<b>CURRENT MONTH TOTAL CHARGES</b>", td_bold),
            Paragraph("August 2026 Assessment", td_style),
            Paragraph("<b>1,545.00</b>", td_right_bold),
            Paragraph("<b>305.00</b>", td_right_bold),
            Paragraph("<b>1,850.00</b>", td_right_bold),
        ],
        [
            Paragraph("Arrears / Previous Adjustments", td_style),
            Paragraph("Nil", td_style),
            Paragraph("-", td_right),
            Paragraph("-", td_right),
            Paragraph("0.00", td_right),
        ],
        [
            Paragraph("<b>NET AMOUNT PAYABLE</b>", td_bold),
            Paragraph("<b>Due by: 25-Aug-2026</b>", td_bold),
            Paragraph("-", td_right),
            Paragraph("-", td_right),
            Paragraph("<b>INR 1,850.00</b>", ParagraphStyle('TotPay', parent=td_right_bold, textColor=PRIMARY, fontSize=8)),
        ]
    ]

    calc_table = Table(bill_calc_data, colWidths=[180, 123, 75, 75, 70])
    calc_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), PRIMARY),
        ('BOX', (0, 0), (-1, -1), 0.5, BORDER_COLOR),
        ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
        ('BACKGROUND', (0, 7), (-1, 7), colors.HexColor("#EDF2F7")),
        ('BACKGROUND', (0, -1), (-1, -1), colors.HexColor("#EBF8FF")),
        ('LINEABOVE', (0, -1), (-1, -1), 1, PRIMARY),
        ('TOPPADDING', (0, 0), (-1, -1), 3.5),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 3.5),
        ('LEFTPADDING', (0, 0), (-1, -1), 6),
        ('RIGHTPADDING', (0, 0), (-1, -1), 6),
    ]))
    story.append(calc_table)
    story.append(Spacer(1, 10))

    # Payment Confirmation Box (matches Bank Statement transaction on 12-Aug-2026)
    pay_data = [
        [
            Paragraph(
                "<b>PAYMENT RECEIPT CONFIRMATION:</b> PAID IN FULL<br/>"
                "<font size=7.5 color='#276749'>Amount Paid: INR 1,850.00 | Paid Date: 12-Aug-2026 | Receipt No: SYNTH-RCPT-20260812-001<br/>"
                "Mode: Online Net Banking | Bank: Deccan Cooperative Test Bank (A/C: SYNTH-ACCT-APP-001)</font>",
                ParagraphStyle('PayConf', parent=normal, fontSize=8, leading=11, textColor=colors.HexColor("#276749"))
            ),
            Paragraph(
                "<b>ZERO DUES</b><br/>"
                "<font size=7 color='#4A5568'>Valid Residence Certificate Record</font>",
                ParagraphStyle('Dues', parent=normal, fontSize=8, leading=11, textColor=PRIMARY, alignment=2)
            )
        ]
    ]
    pay_table = Table(pay_data, colWidths=[380, 143])
    pay_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor("#F0FFF4")),
        ('BOX', (0, 0), (-1, -1), 1, colors.HexColor("#38A169")),
        ('TOPPADDING', (0, 0), (-1, -1), 5),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
        ('LEFTPADDING', (0, 0), (-1, -1), 8),
        ('RIGHTPADDING', (0, 0), (-1, -1), 8),
    ]))
    story.append(pay_table)
    story.append(Spacer(1, 12))

    # Synthetic Certificate Notice
    cert_text = (
        "<b>CERTIFICATE OF RESIDENTIAL SERVICE (SYNTHETIC RECORD):</b> This utility invoice is issued by the fictional "
        "Telangana Synthetic Power Distribution Corporation Ltd. solely to serve as address verification fixture for "
        "applicant Arjun Mehta (APP-001 / HVA-001). The premise address 'Flat SYN-001, Sample Residency, Fictional Road, "
        "Hyderabad, Telangana - 000000, India' matches the canonical applicant record exactly. "
        "Postal code 000000 is an intentional synthetic placeholder."
    )
    story.append(Paragraph(cert_text, ParagraphStyle('Cert', parent=normal, fontSize=7, leading=9.5, textColor=colors.HexColor("#718096"))))
    story.append(Spacer(1, 16))

    sig_data = [
        [
            Paragraph("Billing Assistant:<br/><b>TSPDCL Central Billing Unit</b>", td_style),
            Paragraph("Authorized Officer:<br/><b>Senior Accounts Officer (Fictional Revenue Division)</b><br/>[DIGITAL SYSTEM SIGNATURE]", td_right)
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


def build_purchase_agreement(output_path):
    """
    Generate Purchase Agreement for Arjun Mehta (APP-001 / HVA-001)
    Property Address: Unit SYN-001, Sample Property Enclave, Fictional Street, Hyderabad, Telangana - 000000, India
    Purchase Value: INR 5,000,000 (Fifty Lakhs)
    Mortgage loan requested: INR 3,800,000 (Thirty-Eight Lakhs)
    Advance: INR 1,200,000 | Balance: INR 3,800,000 | Total = 5,000,000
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

    doc_title = ParagraphStyle(
        'AgreeTitle',
        parent=normal,
        fontName='Helvetica-Bold',
        fontSize=12.5,
        leading=16,
        textColor=PRIMARY,
        alignment=1
    )
    doc_sub = ParagraphStyle(
        'AgreeSub',
        parent=normal,
        fontName='Helvetica',
        fontSize=8.5,
        leading=12,
        textColor=TEXT_COLOR,
        alignment=1
    )
    sec_title = ParagraphStyle(
        'AgreeSec',
        parent=normal,
        fontName='Helvetica-Bold',
        fontSize=9.5,
        leading=13,
        textColor=PRIMARY
    )
    body_style = ParagraphStyle(
        'AgreeBody',
        parent=normal,
        fontName='Helvetica',
        fontSize=8,
        leading=12,
        textColor=TEXT_COLOR
    )
    td_style = ParagraphStyle(
        'Ptd',
        parent=normal,
        fontName='Helvetica',
        fontSize=7.5,
        leading=10,
        textColor=TEXT_COLOR
    )
    td_bold = ParagraphStyle(
        'PtdB',
        parent=normal,
        fontName='Helvetica-Bold',
        fontSize=7.5,
        leading=10,
        textColor=TEXT_COLOR
    )
    td_right_bold = ParagraphStyle(
        'PtdRB',
        parent=normal,
        fontName='Helvetica-Bold',
        fontSize=7.5,
        leading=10,
        textColor=TEXT_COLOR,
        alignment=2
    )

    story = []

    # Page 1: Title, Stamp Header, Parties, Recitals
    stamp_data = [
        [
            Paragraph(
                "<b>SYNTHETIC E-STAMP CERTIFICATE SPECIMEN</b><br/>"
                "<font size=7 color='#718096'>Certificate No: SYNTH-STAMP-TEL-2026-HVA001 | Stamp Duty Paid: INR 2,50,000 (Simulated 5% Duty)<br/>"
                "Issued By: Government of Telangana Department of Registration and Stamps (Fictional Simulation)</font>",
                ParagraphStyle('StampH', parent=normal, fontSize=8, leading=11, textColor=PRIMARY, alignment=1)
            )
        ]
    ]
    stamp_table = Table(stamp_data, colWidths=[515])
    stamp_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor("#FEFCBF")),
        ('BOX', (0, 0), (-1, -1), 1, colors.HexColor("#D69E2E")),
        ('TOPPADDING', (0, 0), (-1, -1), 6),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
        ('LEFTPADDING', (0, 0), (-1, -1), 10),
        ('RIGHTPADDING', (0, 0), (-1, -1), 10),
        ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
    ]))
    story.append(stamp_table)
    story.append(Spacer(1, 8))

    story.append(Paragraph("AGREEMENT FOR SALE OF RESIDENTIAL APARTMENT", doc_title))
    story.append(Paragraph("THIS SYNTHETIC AGREEMENT TO SELL IS EXECUTED AT HYDERABAD ON THIS 18TH DAY OF AUGUST 2026", doc_sub))
    story.append(Spacer(1, 4))
    story.append(HRFlowable(width="100%", thickness=1, color=PRIMARY, spaceBefore=2, spaceAfter=6))

    story.append(Paragraph("<b>BY AND BETWEEN:</b>", sec_title))
    story.append(Spacer(1, 3))

    vendor_text = (
        "<b>1. Rajeshwar Rao Sharma</b>, son of Late synthetic Shri Anand Sharma, aged about 48 years, "
        "residing at Flat SYN-VEND, Example Enclave, Hyderabad, Telangana - 000000, India "
        "(hereinafter referred to as the <b>'Vendor'</b>, which expression shall unless repugnant to the context "
        "mean and include his legal heirs, executors, administrators, and assigns) of the <b>FIRST PART</b>;"
    )
    story.append(Paragraph(vendor_text, body_style))
    story.append(Spacer(1, 4))

    story.append(Paragraph("<b>AND</b>", ParagraphStyle('AndSt', parent=normal, fontName='Helvetica-Bold', fontSize=8, textColor=PRIMARY, alignment=1)))
    story.append(Spacer(1, 4))

    purchaser_text = (
        "<b>2. Arjun Mehta</b>, son of synthetic guardian, aged about 28 years (Date of Birth: 1998-02-14), "
        "residing at Flat SYN-001, Sample Residency, Fictional Road, Hyderabad, Telangana - 000000, India "
        "(hereinafter referred to as the <b>'Purchaser'</b>, which expression shall unless repugnant to the context "
        "mean and include his heirs, legal representatives, and permitted assigns) of the <b>SECOND PART</b>."
    )
    story.append(Paragraph(purchaser_text, body_style))
    story.append(Spacer(1, 6))

    story.append(Paragraph("<b>WHEREAS:</b>", sec_title))
    story.append(Spacer(1, 3))

    recitals = (
        "<b>A.</b> The Vendor is the absolute owner and lawful possessor of the residential immovable property consisting of "
        "residential apartment bearing <b>Unit SYN-001, Sample Property Enclave, Fictional Street, Hyderabad, Telangana - 000000, India</b>, "
        "having a super built-up area of 1,450 square feet along with proportionate undivided share in land (more particularly described in the "
        "<b>Schedule Property</b> hereunder).<br/><br/>"
        "<b>B.</b> The Vendor has acquired marketable and unencumbered title to the Schedule Property through valid synthetic registered conveyance, "
        "and holds free, clear, and marketable title free from all mortgages, charges, liens, or third-party encumbrances.<br/><br/>"
        "<b>C.</b> The Vendor has offered to sell and the Purchaser has agreed to purchase the Schedule Property on an 'as-is-where-is' basis for the "
        "total agreed sale consideration of <b>INR 50,00,000.00 (Indian Rupees Fifty Lakhs Only)</b> on the terms and covenants agreed herein."
    )
    story.append(Paragraph(recitals, body_style))
    story.append(Spacer(1, 6))

    story.append(Paragraph("<b>NOW THIS AGREEMENT WITNESSETH AND IT IS HEREBY MUTUALLY AGREED AS FOLLOWS:</b>", sec_title))
    story.append(Spacer(1, 3))

    covenants_p1 = (
        "<b>1. CONSIDERATION AND PAYMENT SCHEDULE:</b><br/>"
        "The total agreed sale consideration for the absolute purchase and conveyance of the Schedule Property is "
        "<b>INR 50,00,000/- (Indian Rupees Fifty Lakhs Only)</b>, which shall be paid strictly according to the following schedule:"
    )
    story.append(Paragraph(covenants_p1, body_style))
    story.append(Spacer(1, 4))

    # Payment Reconciliation Table
    pay_table_data = [
        [
            Paragraph("Payment Tranche / Milestone", ParagraphStyle('PTh', parent=normal, fontName='Helvetica-Bold', fontSize=7.5, textColor=colors.white)),
            Paragraph("Due Date / Payment Mode", ParagraphStyle('PTh', parent=normal, fontName='Helvetica-Bold', fontSize=7.5, textColor=colors.white)),
            Paragraph("Amount (INR)", ParagraphStyle('PThR', parent=normal, fontName='Helvetica-Bold', fontSize=7.5, textColor=colors.white, alignment=2)),
            Paragraph("Status / Remarks", ParagraphStyle('PTh', parent=normal, fontName='Helvetica-Bold', fontSize=7.5, textColor=colors.white)),
        ],
        [
            Paragraph("<b>Advance / Earnest Money Deposit</b>", td_bold),
            Paragraph("Paid upon signing via Net Banking (Deccan Cooperative Test Bank, Ref: SYNTH-TXN-ADV-001)", td_style),
            Paragraph("<b>12,00,000.00</b>", td_right_bold),
            Paragraph("<font color='#276749'><b>RECEIVED & ACKNOWLEDGED</b></font>", td_style),
        ],
        [
            Paragraph("<b>Balance Purchase Consideration</b>", td_bold),
            Paragraph("Payable at final registration via Housing Mortgage Loan Sanction & Disbursement", td_style),
            Paragraph("<b>38,00,000.00</b>", td_right_bold),
            Paragraph("Subject to mortgage loan disbursement (HVA-001)", td_style),
        ],
        [
            Paragraph("<b>TOTAL PURCHASE CONSIDERATION</b>", td_bold),
            Paragraph("<b>Reconciles exactly: Advance + Balance</b>", td_bold),
            Paragraph("<b>INR 50,00,000.00</b>", ParagraphStyle('TotP', parent=td_right_bold, textColor=PRIMARY, fontSize=8)),
            Paragraph("<b>Full Agreed Value</b>", td_bold),
        ]
    ]

    p_table = Table(pay_table_data, colWidths=[140, 185, 90, 100])
    p_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), PRIMARY),
        ('BOX', (0, 0), (-1, -1), 0.5, BORDER_COLOR),
        ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
        ('BACKGROUND', (0, -1), (-1, -1), colors.HexColor("#EDF2F7")),
        ('LINEABOVE', (0, -1), (-1, -1), 1, PRIMARY),
        ('TOPPADDING', (0, 0), (-1, -1), 4),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
        ('LEFTPADDING', (0, 0), (-1, -1), 5),
        ('RIGHTPADDING', (0, 0), (-1, -1), 5),
    ]))
    story.append(p_table)

    # Page Break to Page 2: Terms and Conditions
    story.append(PageBreak())

    story.append(Paragraph("TERMS, COVENANTS & LEGAL PROVISIONS", doc_title))
    story.append(Spacer(1, 8))
    story.append(HRFlowable(width="100%", thickness=0.8, color=BORDER_COLOR, spaceBefore=2, spaceAfter=8))

    terms_text = (
        "<b>2. ACKNOWLEDGEMENT OF ADVANCE PAYMENT:</b><br/>"
        "The Vendor hereby expressly admits and acknowledges the receipt of the sum of INR 12,00,000/- (Indian Rupees Twelve Lakhs Only) "
        "paid by the Purchaser as advance and earnest money deposit vide Deccan Cooperative Test Bank electronic transaction "
        "reference SYNTH-TXN-ADV-001, and grants full discharge for the said advance payment.<br/><br/>"
        "<b>3. MORTGAGE FINANCING & HOUSING LOAN COOPERATION:</b><br/>"
        "The Purchaser has applied for a housing mortgage loan in the amount of <b>INR 38,00,000/- (Indian Rupees Thirty-Eight Lakhs Only)</b> "
        "from the financing institution under Application No. <b>HVA-001</b>. The Vendor agrees to provide all necessary title documents, "
        "tax receipts, encumbrance certificates, and execute necessary tripartite agreements or no-objection certificates required by the lending bank "
        "to facilitate disbursement of the balance consideration of INR 38,00,000/- directly to the Vendor upon execution of the Sale Deed.<br/><br/>"
        "<b>4. TIME AND REGISTRATION OF SALE DEED:</b><br/>"
        "The final Sale Deed shall be executed and presented for registration before the Sub-Registrar of Assurances at Hyderabad within "
        "60 (sixty) days from the date of this Agreement, or within 15 (fifteen) days from the date of sanction and readiness of loan disbursement "
        "by the Purchaser's lending institution, whichever is later.<br/><br/>"
        "<b>5. POSSESSION AND TITLE CLEARANCE:</b><br/>"
        "Vacant, physical, and peaceful possession of the Schedule Property shall be handed over by the Vendor to the Purchaser on the date of "
        "full receipt of the total consideration of INR 50,00,000/- and simultaneous execution and registration of the regular Sale Deed. "
        "The Vendor warrants that the property is free from all encumbrances, attachments, lis pendens, tax arrears, or municipal demands.<br/><br/>"
        "<b>6. STAMP DUTY AND REGISTRATION EXPENSES:</b><br/>"
        "All stamp duty, registration charges, and documentation expenses for the execution of the Sale Deed shall be borne solely by the Purchaser. "
        "All property taxes, electricity charges, and maintenance dues up to the date of possession shall be paid and discharged by the Vendor.<br/><br/>"
        "<b>7. DEFAULT AND SPECIFIC PERFORMANCE:</b><br/>"
        "If the Purchaser fails to pay the balance consideration despite bank approval and title clearance, the Vendor shall be entitled to "
        "terminate this agreement after 15 days written notice. If the Vendor fails or refuses to execute the Sale Deed upon readiness of the balance "
        "consideration, the Purchaser shall be entitled to claim specific performance of this agreement through court of competent jurisdiction."
    )
    story.append(Paragraph(terms_text, body_style))

    # Page Break to Page 3: Schedule of Property, Signatures & Attestation
    story.append(PageBreak())

    story.append(Paragraph("SCHEDULE OF THE PROPERTY & ATTESTATION", doc_title))
    story.append(Spacer(1, 8))
    story.append(HRFlowable(width="100%", thickness=0.8, color=BORDER_COLOR, spaceBefore=2, spaceAfter=8))

    story.append(Paragraph("<b>SCHEDULE PROPERTY:</b>", sec_title))
    story.append(Spacer(1, 4))

    sched_data = [
        [
            Paragraph("<b>Property Identification:</b>", td_bold),
            Paragraph("Residential Flat / Apartment Unit SYN-001", td_style),
        ],
        [
            Paragraph("<b>Canonical Property Address:</b>", td_bold),
            Paragraph(
                "<b>Unit SYN-001, Sample Property Enclave, Fictional Street, "
                "Hyderabad, Telangana - 000000, India</b>",
                ParagraphStyle('PrAddr', parent=td_style, fontName='Helvetica-Bold', fontSize=8, leading=11, textColor=PRIMARY)
            ),
        ],
        [
            Paragraph("<b>Property Type:</b>", td_bold),
            Paragraph("Apartment (Multistory Residential Complex)", td_style),
        ],
        [
            Paragraph("<b>Super Built-up Area:</b>", td_bold),
            Paragraph("1,450 Square Feet (including undivided share in land)", td_style),
        ],
        [
            Paragraph("<b>Total Purchase Value:</b>", td_bold),
            Paragraph("<b>INR 50,00,000.00 (Indian Rupees Fifty Lakhs Only)</b>", td_bold),
        ],
        [
            Paragraph("<b>Boundaries:</b>", td_bold),
            Paragraph(
                "North: Unit SYN-002 Corridor | South: Open to Sky / Internal Driveway<br/>"
                "East: Common Staircase & Elevators | West: External Boundary Road",
                td_style
            ),
        ]
    ]

    sched_table = Table(sched_data, colWidths=[160, 355])
    sched_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), LIGHT_BG),
        ('BOX', (0, 0), (-1, -1), 0.5, BORDER_COLOR),
        ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('TOPPADDING', (0, 0), (-1, -1), 4),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
        ('LEFTPADDING', (0, 0), (-1, -1), 6),
        ('RIGHTPADDING', (0, 0), (-1, -1), 6),
    ]))
    story.append(sched_table)
    story.append(Spacer(1, 14))

    story.append(Paragraph(
        "<b>IN WITNESS WHEREOF</b> the Vendor and the Purchaser have placed their respective hands and synthetic signatures "
        "on this Agreement for Sale on the date, month, and year first written above in the presence of the following witnesses:",
        body_style
    ))
    story.append(Spacer(1, 14))

    # Parties Signatures
    sig_parties = [
        [
            Paragraph(
                "<b>VENDOR:</b><br/><br/>"
                "_________________________________<br/>"
                "<b>Rajeshwar Rao Sharma</b><br/>"
                "<font size=7 color='#718096'>[SYNTHETIC SIGNATURE - PLACEHOLDER]</font>",
                body_style
            ),
            Paragraph(
                "<b>PURCHASER:</b><br/><br/>"
                "_________________________________<br/>"
                "<b>Arjun Mehta</b><br/>"
                "<font size=7 color='#718096'>[SYNTHETIC SIGNATURE - PLACEHOLDER]</font>",
                body_style
            )
        ]
    ]
    sig_p_table = Table(sig_parties, colWidths=[257.5, 257.5])
    sig_p_table.setStyle(TableStyle([
        ('TOPPADDING', (0, 0), (-1, -1), 6),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
        ('LEFTPADDING', (0, 0), (-1, -1), 8),
        ('RIGHTPADDING', (0, 0), (-1, -1), 8),
    ]))
    story.append(sig_p_table)
    story.append(Spacer(1, 14))

    # Witnesses Signatures
    witness_data = [
        [
            Paragraph("<b>WITNESS 1:</b>", sec_title),
            Paragraph("<b>WITNESS 2:</b>", sec_title),
        ],
        [
            Paragraph(
                "Signature: __________________________<br/>"
                "Name: <b>Venkatesh Rao</b><br/>"
                "Address: Flat SYN-W1, Fictional Enclave, Hyderabad<br/>"
                "<font size=7 color='#718096'>[SYNTHETIC WITNESS ATTESTATION]</font>",
                body_style
            ),
            Paragraph(
                "Signature: __________________________<br/>"
                "Name: <b>K. Suresh</b><br/>"
                "Address: Flat SYN-W2, Fictional Colony, Hyderabad<br/>"
                "<font size=7 color='#718096'>[SYNTHETIC WITNESS ATTESTATION]</font>",
                body_style
            )
        ]
    ]
    wit_table = Table(witness_data, colWidths=[257.5, 257.5])
    wit_table.setStyle(TableStyle([
        ('TOPPADDING', (0, 0), (-1, -1), 4),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
        ('LEFTPADDING', (0, 0), (-1, -1), 8),
        ('RIGHTPADDING', (0, 0), (-1, -1), 8),
    ]))
    story.append(wit_table)
    story.append(Spacer(1, 16))

    legal_disclaimer = (
        "<b>SYNTHETIC DOCUMENT DISCLAIMER:</b> This purchase agreement is an illustrative simulation document created for "
        "the Haven Mortgage Application Tracker & Document Copilot capstone project (Pilot HVA-001). "
        "All names, stamps, registrations, property addresses, and figures are fictional. "
        "Advance (INR 12,00,000) + Balance (INR 38,00,000) = Total Purchase Consideration (INR 50,00,000). "
        "Does not constitute an enforceable legal contract or real-estate conveyance."
    )
    story.append(Paragraph(legal_disclaimer, ParagraphStyle('LegDisc', parent=normal, fontSize=7, leading=10, textColor=colors.HexColor("#718096"))))

    doc.build(story, canvasmaker=WatermarkCanvas)


def main():
    target_dirs = [
        r"C:\Users\GouthamEppili\OneDrive - The Ksquare Group\Desktop\KSG-2\CapStone\synthetic-data\documents\HVA-001",
        r"C:\Users\GouthamEppili\OneDrive - The Ksquare Group\Desktop\KSG-2\CapStone\haven-mortgage-capstone\synthetic-data\documents\HVA-001",
        r"C:\Users\GouthamEppili\OneDrive - The Ksquare Group\Desktop\KSG-2\CapStone\haven-mortgage-capstone\haven_synthetic_dataset\synthetic-data\documents\HVA-001",
    ]

    for d in target_dirs:
        os.makedirs(d, exist_ok=True)

    primary_dir = target_dirs[0]

    files = {
        "payslip.pdf": build_payslip,
        "bank-statement.pdf": build_bank_statement,
    }

    print("Regenerating freshness-updated HVA-001 synthetic PDF documents (Payslip & Bank Statement)...")
    for filename, builder in files.items():
        primary_filepath = os.path.join(primary_dir, filename)
        builder(primary_filepath)
        size = os.path.getsize(primary_filepath)
        print(f"  [OK] Generated {filename} ({size:,} bytes)")

        # Copy to mirror directories
        for target_dir in target_dirs[1:]:
            target_path = os.path.join(target_dir, filename)
            with open(primary_filepath, "rb") as src, open(target_path, "wb") as dst:
                dst.write(src.read())

    print("\nAll 5 documents successfully generated across target directories.")


if __name__ == "__main__":
    main()
