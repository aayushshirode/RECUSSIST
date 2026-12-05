"""ReportLab A4 PDF Generator implementing 4 genuinely distinct ATS-friendly resume templates."""

import io
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.platypus import (
    BaseDocTemplate,
    Frame,
    FrameBreak,
    HRFlowable,
    PageTemplate,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

from app.schemas.resume import ResumeSectionSchema

NAVY_900 = colors.HexColor("#0F172A")
NAVY_700 = colors.HexColor("#1E3A8A")
ELECTRIC_500 = colors.HexColor("#2563EB")
SLATE_700 = colors.HexColor("#334155")
SLATE_500 = colors.HexColor("#64748B")
SLATE_200 = colors.HexColor("#E2E8F0")
SLATE_100 = colors.HexColor("#F1F5F9")
BLACK = colors.HexColor("#111827")


def _esc(val: object) -> str:
    return escape(str(val or "")).replace("\n", "<br/>")


def _section_lookup(sections: list[ResumeSectionSchema]) -> tuple[dict, list[ResumeSectionSchema]]:
    personal = {}
    ordered = sorted((s for s in sections if s.is_visible), key=lambda x: x.sort_order)
    for sec in ordered:
        if sec.section_type == "PERSONAL_INFO":
            personal = sec.structured_data or {}
            break
    return personal, [s for s in ordered if s.section_type != "PERSONAL_INFO"]


def _render_section_flowables(
    sec: ResumeSectionSchema,
    heading_style: ParagraphStyle,
    subheading_style: ParagraphStyle,
    body_style: ParagraphStyle,
    bullet_style: ParagraphStyle,
    accent_color: colors.Color,
    *,
    show_rule: bool = True,
) -> list:
    flows: list = []
    data = sec.structured_data or {}
    st = sec.section_type

    flows.append(Paragraph(_esc(sec.section_title.upper()), heading_style))
    if show_rule:
        flows.append(HRFlowable(width="100%", thickness=0.8, color=accent_color, spaceBefore=1, spaceAfter=5))

    if st == "SUMMARY":
        txt = data.get("text") or sec.plain_text or ""
        if txt:
            flows.append(Paragraph(_esc(txt), body_style))

    elif st in ("TECHNICAL_SKILLS", "SOFT_SKILLS", "LANGUAGES"):
        items = data.get("items") or []
        if items:
            joined = " &bull; ".join(_esc(item) for item in items if str(item).strip())
            flows.append(Paragraph(joined, body_style))
        elif sec.plain_text:
            flows.append(Paragraph(_esc(sec.plain_text), body_style))

    elif st == "EDUCATION":
        for edu in data.get("items") or []:
            deg = _esc(edu.get("degree", ""))
            inst = _esc(edu.get("institution", ""))
            yr = _esc(edu.get("year", ""))
            grade = _esc(edu.get("grade", ""))
            head_line = f"<b>{deg}</b>" + (f" &nbsp;|&nbsp; {yr}" if yr else "")
            if head_line.strip():
                flows.append(Paragraph(head_line, subheading_style))
            sub_parts = [p for p in [inst, f"Score: {grade}" if grade else ""] if p]
            if sub_parts:
                flows.append(Paragraph(" &mdash; ".join(sub_parts), body_style))
            flows.append(Spacer(1, 3))

    elif st in ("EXPERIENCE", "INTERNSHIPS"):
        for item in data.get("items") or []:
            title = _esc(item.get("title") or item.get("role") or "")
            org = _esc(item.get("company") or item.get("organization") or "")
            dur = _esc(item.get("duration") or "")
            loc = _esc(item.get("location") or "")
            header_parts = [f"<b>{title}</b>"]
            if org:
                header_parts.append(org)
            if loc:
                header_parts.append(loc)
            if dur:
                header_parts.append(f"<i>{dur}</i>")
            flows.append(Paragraph(" &nbsp;|&nbsp; ".join(header_parts), subheading_style))
            for b in item.get("bullets") or []:
                if str(b).strip():
                    flows.append(Paragraph(f"&bull;&nbsp;{_esc(b)}", bullet_style))
            flows.append(Spacer(1, 4))

    elif st == "PROJECTS":
        for proj in data.get("items") or []:
            name = _esc(proj.get("name", ""))
            stack = proj.get("tech_stack") or []
            stack_str = ", ".join(_esc(s) for s in stack if str(s).strip())
            link = _esc(proj.get("link", ""))
            line = f"<b>{name}</b>"
            if stack_str:
                line += f" &nbsp;<font color='#2563EB'>[{stack_str}]</font>"
            if link:
                line += f" &nbsp;|&nbsp; <font size='8'>{link}</font>"
            flows.append(Paragraph(line, subheading_style))
            for b in proj.get("bullets") or []:
                if str(b).strip():
                    flows.append(Paragraph(f"&bull;&nbsp;{_esc(b)}", bullet_style))
            flows.append(Spacer(1, 4))

    elif st == "CERTIFICATIONS":
        for cert in data.get("items") or []:
            if isinstance(cert, dict):
                parts = [p for p in [_esc(cert.get("name", "")), _esc(cert.get("issuer", "")), _esc(cert.get("year", ""))] if p]
                text_line = " &mdash; ".join(parts)
            else:
                text_line = _esc(cert)
            if text_line:
                flows.append(Paragraph(f"&bull;&nbsp;{text_line}", bullet_style))

    elif st == "ACHIEVEMENTS":
        for ach in data.get("items") or []:
            if str(ach).strip():
                flows.append(Paragraph(f"&bull;&nbsp;{_esc(ach)}", bullet_style))

    else:
        txt = data.get("text") or sec.plain_text or ""
        if txt:
            flows.append(Paragraph(_esc(txt), body_style))

    flows.append(Spacer(1, 7))
    return flows


def _build_modern_professional(sections: list[ResumeSectionSchema]) -> bytes:
    """Template 1: Two-column executive layout with full-width navy header banner."""
    buf = io.BytesIO()
    personal, body_sections = _section_lookup(sections)
    page_w, page_h = A4
    header_h = 88

    def draw_header_and_sidebar(canvas_obj, doc):
        canvas_obj.saveState()
        if doc.page == 1:
            # Navy top header block
            canvas_obj.setFillColor(NAVY_900)
            canvas_obj.rect(0, page_h - header_h, page_w, header_h, fill=1, stroke=0)
            # Sidebar tint on page 1
            canvas_obj.setFillColor(SLATE_100)
            canvas_obj.rect(0, 0, 190, page_h - header_h, fill=1, stroke=0)

            full_name = str(personal.get("full_name") or "Candidate Name")
            target_role = str(personal.get("target_role") or "")
            canvas_obj.setFillColor(colors.white)
            canvas_obj.setFont("Helvetica-Bold", 20)
            canvas_obj.drawString(28, page_h - 36, full_name[:55])
            if target_role:
                canvas_obj.setFillColor(colors.HexColor("#93C5FD"))
                canvas_obj.setFont("Helvetica-Bold", 10.5)
                canvas_obj.drawString(28, page_h - 54, target_role[:70])

            contacts = [
                personal.get("email"),
                personal.get("phone"),
                personal.get("location"),
                personal.get("linkedin"),
                personal.get("github"),
            ]
            contact_line = "  |  ".join(str(c) for c in contacts if c)
            canvas_obj.setFillColor(colors.HexColor("#E2E8F0"))
            canvas_obj.setFont("Helvetica", 8.5)
            canvas_obj.drawString(28, page_h - 72, contact_line[:115])
        else:
            canvas_obj.setFillColor(SLATE_100)
            canvas_obj.rect(0, 0, 190, page_h, fill=1, stroke=0)
        canvas_obj.restoreState()

    sidebar_frame = Frame(18, 28, 160, page_h - header_h - 42, id="sidebar", topPadding=6, bottomPadding=6)
    main_frame = Frame(204, 28, page_w - 228, page_h - header_h - 42, id="main", topPadding=6, bottomPadding=6)
    cont_sidebar = Frame(18, 28, 160, page_h - 56, id="sidebar2", topPadding=6, bottomPadding=6)
    cont_main = Frame(204, 28, page_w - 228, page_h - 56, id="main2", topPadding=6, bottomPadding=6)

    doc = BaseDocTemplate(
        buf,
        pagesize=A4,
        pageTemplates=[
            PageTemplate(id="first", frames=[sidebar_frame, main_frame], onPage=draw_header_and_sidebar),
            PageTemplate(id="later", frames=[cont_sidebar, cont_main], onPage=draw_header_and_sidebar),
        ],
    )

    styles = getSampleStyleSheet()
    h_style = ParagraphStyle("ModH", parent=styles["Normal"], fontName="Helvetica-Bold", fontSize=10, textColor=NAVY_700, spaceBefore=2, spaceAfter=2)
    sub_style = ParagraphStyle("ModSub", parent=styles["Normal"], fontName="Helvetica", fontSize=9.2, textColor=BLACK, leading=12.5)
    body_style = ParagraphStyle("ModBody", parent=styles["Normal"], fontName="Helvetica", fontSize=8.8, textColor=SLATE_700, leading=12.2)
    bullet_style = ParagraphStyle("ModBull", parent=body_style, leftIndent=10, spaceAfter=1.5)

    sidebar_types = {"TECHNICAL_SKILLS", "SOFT_SKILLS", "EDUCATION", "CERTIFICATIONS", "LANGUAGES"}
    sidebar_secs = [s for s in body_sections if s.section_type in sidebar_types]
    main_secs = [s for s in body_sections if s.section_type not in sidebar_types]

    story: list = []
    for sec in sidebar_secs:
        story.extend(_render_section_flowables(sec, h_style, sub_style, body_style, bullet_style, ELECTRIC_500))
    story.append(FrameBreak())
    for sec in main_secs:
        story.extend(_render_section_flowables(sec, h_style, sub_style, body_style, bullet_style, NAVY_700))

    if not story:
        story.append(Paragraph("Resume Content", body_style))

    doc.build(story)
    return buf.getvalue()


def _build_minimal_ats(sections: list[ResumeSectionSchema]) -> bytes:
    """Template 2: Single-column pure chronological ATS-optimized layout."""
    buf = io.BytesIO()
    personal, body_sections = _section_lookup(sections)
    doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=36, rightMargin=36, topMargin=32, bottomMargin=32)

    styles = getSampleStyleSheet()
    name_style = ParagraphStyle("MinName", parent=styles["Normal"], fontName="Helvetica-Bold", fontSize=18, textColor=BLACK, spaceAfter=3)
    role_style = ParagraphStyle("MinRole", parent=styles["Normal"], fontName="Helvetica-Bold", fontSize=10.5, textColor=NAVY_700, spaceAfter=4)
    contact_style = ParagraphStyle("MinContact", parent=styles["Normal"], fontName="Helvetica", fontSize=9, textColor=SLATE_700, spaceAfter=8)
    h_style = ParagraphStyle("MinH", parent=styles["Normal"], fontName="Helvetica-Bold", fontSize=10.5, textColor=NAVY_900, spaceBefore=4, spaceAfter=1)
    sub_style = ParagraphStyle("MinSub", parent=styles["Normal"], fontName="Helvetica", fontSize=9.5, textColor=BLACK, leading=13)
    body_style = ParagraphStyle("MinBody", parent=styles["Normal"], fontName="Helvetica", fontSize=9.2, textColor=SLATE_700, leading=13)
    bullet_style = ParagraphStyle("MinBull", parent=body_style, leftIndent=12, spaceAfter=1.5)

    story: list = [
        Paragraph(_esc(personal.get("full_name") or "Candidate Name"), name_style),
    ]
    if personal.get("target_role"):
        story.append(Paragraph(_esc(personal["target_role"]), role_style))
    contacts = [personal.get("email"), personal.get("phone"), personal.get("location"), personal.get("linkedin"), personal.get("github"), personal.get("portfolio")]
    contact_str = " | ".join(_esc(c) for c in contacts if c)
    if contact_str:
        story.append(Paragraph(contact_str, contact_style))
    story.append(HRFlowable(width="100%", thickness=1.2, color=NAVY_900, spaceAfter=8))

    for sec in body_sections:
        story.extend(_render_section_flowables(sec, h_style, sub_style, body_style, bullet_style, SLATE_200))

    doc.build(story)
    return buf.getvalue()


def _build_technical_engineer(sections: list[ResumeSectionSchema]) -> bytes:
    """Template 3: Developer-centric layout with technical skill matrix and project cards."""
    buf = io.BytesIO()
    personal, body_sections = _section_lookup(sections)
    doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=32, rightMargin=32, topMargin=30, bottomMargin=30)

    styles = getSampleStyleSheet()
    name_style = ParagraphStyle("TechName", parent=styles["Normal"], fontName="Helvetica-Bold", fontSize=19, textColor=NAVY_900)
    role_style = ParagraphStyle("TechRole", parent=styles["Normal"], fontName="Courier-Bold", fontSize=10, textColor=ELECTRIC_500, spaceBefore=2, spaceAfter=4)
    contact_style = ParagraphStyle("TechContact", parent=styles["Normal"], fontName="Courier", fontSize=8.3, textColor=SLATE_700)
    h_style = ParagraphStyle("TechH", parent=styles["Normal"], fontName="Helvetica-Bold", fontSize=10, textColor=ELECTRIC_500, spaceBefore=4, spaceAfter=2)
    sub_style = ParagraphStyle("TechSub", parent=styles["Normal"], fontName="Helvetica", fontSize=9.4, textColor=BLACK, leading=13)
    body_style = ParagraphStyle("TechBody", parent=styles["Normal"], fontName="Helvetica", fontSize=9, textColor=SLATE_700, leading=12.8)
    bullet_style = ParagraphStyle("TechBull", parent=body_style, leftIndent=12, spaceAfter=1.5)

    # Left-bordered developer banner table
    header_lines = [Paragraph(_esc(personal.get("full_name") or "Software Engineer"), name_style)]
    if personal.get("target_role"):
        header_lines.append(Paragraph(f"// {_esc(personal['target_role'])}", role_style))
    links = [personal.get("email"), personal.get("phone"), personal.get("github"), personal.get("linkedin"), personal.get("portfolio")]
    link_text = " | ".join(_esc(x) for x in links if x)
    if link_text:
        header_lines.append(Paragraph(link_text, contact_style))

    banner = Table([[header_lines]], colWidths=[A4[0] - 64])
    banner.setStyle(
        TableStyle(
            [
                ("LINEBEFORE", (0, 0), (0, 0), 4, ELECTRIC_500),
                ("BACKGROUND", (0, 0), (0, 0), SLATE_100),
                ("LEFTPADDING", (0, 0), (0, 0), 12),
                ("TOPPADDING", (0, 0), (0, 0), 10),
                ("BOTTOMPADDING", (0, 0), (0, 0), 10),
            ]
        )
    )
    story: list = [banner, Spacer(1, 10)]

    # Order technical skills & projects prominently
    priority_order = {"SUMMARY": 1, "TECHNICAL_SKILLS": 2, "PROJECTS": 3, "EXPERIENCE": 4, "INTERNSHIPS": 5, "EDUCATION": 6, "CERTIFICATIONS": 7}
    ordered = sorted(body_sections, key=lambda s: (priority_order.get(s.section_type, 20), s.sort_order))
    for sec in ordered:
        story.extend(_render_section_flowables(sec, h_style, sub_style, body_style, bullet_style, ELECTRIC_500))

    doc.build(story)
    return buf.getvalue()


def _build_academic_fresher(sections: list[ResumeSectionSchema]) -> bytes:
    """Template 4: Centered formal academic layout putting Education and Projects upfront."""
    buf = io.BytesIO()
    personal, body_sections = _section_lookup(sections)
    doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=38, rightMargin=38, topMargin=34, bottomMargin=34)

    styles = getSampleStyleSheet()
    name_style = ParagraphStyle("AcName", parent=styles["Normal"], fontName="Times-Bold", fontSize=19, textColor=BLACK, alignment=TA_CENTER, spaceAfter=3)
    role_style = ParagraphStyle("AcRole", parent=styles["Normal"], fontName="Times-Italic", fontSize=11, textColor=NAVY_700, alignment=TA_CENTER, spaceAfter=4)
    contact_style = ParagraphStyle("AcContact", parent=styles["Normal"], fontName="Times-Roman", fontSize=9.5, textColor=SLATE_700, alignment=TA_CENTER, spaceAfter=8)
    h_style = ParagraphStyle("AcH", parent=styles["Normal"], fontName="Times-Bold", fontSize=11, textColor=NAVY_900, spaceBefore=5, spaceAfter=2, alignment=TA_LEFT)
    sub_style = ParagraphStyle("AcSub", parent=styles["Normal"], fontName="Times-Roman", fontSize=10, textColor=BLACK, leading=13.5)
    body_style = ParagraphStyle("AcBody", parent=styles["Normal"], fontName="Times-Roman", fontSize=9.8, textColor=BLACK, leading=13.2)
    bullet_style = ParagraphStyle("AcBull", parent=body_style, leftIndent=14, spaceAfter=2)

    story: list = [Paragraph(_esc(personal.get("full_name") or "Candidate Name"), name_style)]
    if personal.get("target_role"):
        story.append(Paragraph(_esc(personal["target_role"]), role_style))
    contacts = [personal.get("email"), personal.get("phone"), personal.get("location"), personal.get("linkedin"), personal.get("github")]
    c_str = " &bull; ".join(_esc(c) for c in contacts if c)
    if c_str:
        story.append(Paragraph(c_str, contact_style))
    story.append(HRFlowable(width="100%", thickness=1.0, color=NAVY_700, spaceAfter=8))

    priority_order = {"SUMMARY": 1, "EDUCATION": 2, "INTERNSHIPS": 3, "PROJECTS": 4, "TECHNICAL_SKILLS": 5, "CERTIFICATIONS": 6, "ACHIEVEMENTS": 7}
    ordered = sorted(body_sections, key=lambda s: (priority_order.get(s.section_type, 20), s.sort_order))
    for sec in ordered:
        story.extend(_render_section_flowables(sec, h_style, sub_style, body_style, bullet_style, NAVY_700))

    doc.build(story)
    return buf.getvalue()


def generate_resume_pdf_bytes(template_key: str, sections: list[ResumeSectionSchema]) -> bytes:
    """Render an A4 PDF byte buffer using the requested RECUSSIST template layout."""
    if template_key == "minimal-ats":
        return _build_minimal_ats(sections)
    if template_key == "technical-engineer":
        return _build_technical_engineer(sections)
    if template_key == "academic-fresher":
        return _build_academic_fresher(sections)
    return _build_modern_professional(sections)
