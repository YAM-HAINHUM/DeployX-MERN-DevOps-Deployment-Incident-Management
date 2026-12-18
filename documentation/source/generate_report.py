from __future__ import annotations

import io
import re
from pathlib import Path
from typing import Iterable

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor
from PIL import Image, ImageDraw, ImageFont
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfbase import pdfmetrics
from reportlab.platypus import (
    BaseDocTemplate,
    Flowable,
    Frame,
    Image as PdfImage,
    KeepTogether,
    PageTemplate,
    Paragraph,
    PageBreak,
    Spacer,
    Table,
    TableStyle,
)
from reportlab.platypus.tableofcontents import TableOfContents
from reportlab.graphics import renderPM
from svglib.svglib import svg2rlg


ROOT = Path(__file__).resolve().parents[2]
DOCS = ROOT / "documentation"
SOURCE = DOCS / "source" / "DeployX_Project_Report.md"
ASSET = ROOT / "client" / "public" / "favicon.svg"
DIAGRAM_DIR = DOCS / "images" / "diagrams"
REPORT_DIR = DOCS / "images" / "report_previews"
DOCX_OUT = DOCS / "DeployX_Project_Report.docx"
PDF_OUT = DOCS / "DeployX_Project_Report.pdf"
DIAGRAM_OUT = DIAGRAM_DIR / "mern-architecture.png"
LOGO_OUT = REPORT_DIR / "deployx-mark.png"
WATERMARK_OUT = REPORT_DIR / "deployx-watermark.png"
NAVY = "#172B4D"
BLUE = "#2D6CDF"
MID = "#52637A"
LIGHT = "#EEF3F8"
PDF_MAJOR_SECTION_STARTS = {3, 6, 18, 22, 25, 28}
PDF_FONT = "Times-Roman"
PDF_FONT_BOLD = "Times-Bold"
PDF_FONT_ITALIC = "Times-Italic"


def register_report_fonts() -> None:
    global PDF_FONT, PDF_FONT_BOLD, PDF_FONT_ITALIC
    regular = Path("C:/Windows/Fonts/times.ttf")
    bold = Path("C:/Windows/Fonts/timesbd.ttf")
    italic = Path("C:/Windows/Fonts/timesi.ttf")
    bold_italic = Path("C:/Windows/Fonts/timesbi.ttf")
    if not all(path.is_file() for path in (regular, bold, italic, bold_italic)):
        return
    pdfmetrics.registerFont(TTFont("TimesNewRomanDX", str(regular)))
    pdfmetrics.registerFont(TTFont("TimesNewRomanDX-Bold", str(bold)))
    pdfmetrics.registerFont(TTFont("TimesNewRomanDX-Italic", str(italic)))
    pdfmetrics.registerFont(TTFont("TimesNewRomanDX-BoldItalic", str(bold_italic)))
    pdfmetrics.registerFontFamily(
        "TimesNewRomanDX",
        normal="TimesNewRomanDX",
        bold="TimesNewRomanDX-Bold",
        italic="TimesNewRomanDX-Italic",
        boldItalic="TimesNewRomanDX-BoldItalic",
    )
    PDF_FONT = "TimesNewRomanDX"
    PDF_FONT_BOLD = "TimesNewRomanDX-Bold"
    PDF_FONT_ITALIC = "TimesNewRomanDX-Italic"


def font(size: int, bold: bool = False):
    candidates = [
        Path("C:/Windows/Fonts/timesbd.ttf" if bold else "C:/Windows/Fonts/times.ttf"),
        Path("C:/Windows/Fonts/arialbd.ttf" if bold else "C:/Windows/Fonts/arial.ttf"),
    ]
    for candidate in candidates:
        if candidate.exists():
            return ImageFont.truetype(str(candidate), size)
    return ImageFont.load_default()


def brand_drawing():
    svg_text = ASSET.read_text(encoding="utf-8")
    svg_text = re.sub(r";fill:color\(display-p3 [^)]+\)", "", svg_text)
    return svg2rlg(io.BytesIO(svg_text.encode("utf-8")))


def make_brand_assets() -> None:
    DIAGRAM_DIR.mkdir(parents=True, exist_ok=True)
    REPORT_DIR.mkdir(parents=True, exist_ok=True)
    drawing = brand_drawing()
    if drawing is None:
        raise RuntimeError(f"Unable to read branding SVG: {ASSET}")
    drawing.width = 96
    drawing.height = 92
    renderPM.drawToFile(drawing, str(LOGO_OUT), fmt="PNG", dpi=180)
    mark = Image.open(LOGO_OUT).convert("RGB")
    watermark = Image.new("RGBA", mark.size, (126, 141, 160, 0))
    mark_pixels = mark.load()
    watermark_pixels = watermark.load()
    for y in range(mark.height):
        for x in range(mark.width):
            red, green, blue = mark_pixels[x, y]
            luminance = (red * 299 + green * 587 + blue * 114) // 1000
            opacity = int(22 * min(1.0, max(0.0, (255 - luminance) / 80)))
            if opacity:
                watermark_pixels[x, y] = (126, 141, 160, opacity)
    watermark.save(WATERMARK_OUT, optimize=True)

    width, height = 1500, 620
    image = Image.new("RGB", (width, height), "white")
    draw = ImageDraw.Draw(image)
    nodes = [
        ("User", 40, 250, 210, 350),
        ("React + Vite\nrole-based routes", 290, 190, 560, 410),
        ("Axios REST\nBearer JWT", 650, 235, 860, 365),
        ("Express API\nauth + validation", 950, 190, 1200, 410),
        ("Mongoose", 1280, 150, 1450, 260),
        ("MongoDB", 1280, 350, 1450, 460),
    ]
    for label, x1, y1, x2, y2 in nodes:
        draw.rounded_rectangle((x1, y1, x2, y2), radius=20, fill="#EEF3F8", outline=NAVY, width=4)
        lines = label.splitlines()
        line_height = 37
        top = (y1 + y2 - len(lines) * line_height) / 2
        for index, line in enumerate(lines):
            bounds = draw.textbbox((0, 0), line, font=font(29, True))
            draw.text(((x1 + x2 - (bounds[2] - bounds[0])) / 2, top + index * line_height),
                      line, fill=NAVY, font=font(29, True))

    def arrow(start, end):
        draw.line((start, end), fill=BLUE, width=6)
        import math
        angle = math.atan2(end[1] - start[1], end[0] - start[0])
        size = 17
        points = [
            end,
            (end[0] - size * math.cos(angle - 0.45), end[1] - size * math.sin(angle - 0.45)),
            (end[0] - size * math.cos(angle + 0.45), end[1] - size * math.sin(angle + 0.45)),
        ]
        draw.polygon(points, fill=BLUE)

    arrow((210, 300), (290, 300))
    arrow((560, 300), (650, 300))
    arrow((860, 300), (950, 300))
    arrow((1200, 250), (1280, 205))
    arrow((1365, 260), (1365, 350))
    draw.text((40, 30), "DeployX — verified MERN request/data path", fill=NAVY, font=font(40, True))
    draw.text((40, 530), "Health checks are user-triggered; no worker, Socket.IO, or report-export service is present.",
              fill=MID, font=font(23))
    image.save(DIAGRAM_OUT, optimize=True)


def parse_table(lines: list[str]) -> list[list[str]]:
    rows = []
    for line in lines:
        cells = [cell.strip() for cell in line.strip().strip("|").split("|")]
        if cells and all(re.fullmatch(r":?-{3,}:?", cell) for cell in cells):
            continue
        rows.append(cells)
    return rows


def inline(text: str) -> str:
    text = (text.replace("—", "-").replace("–", "-").replace("·", "|")
            .replace("’", "'").replace("‘", "'").replace("“", '"').replace("”", '"'))
    text = text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
    text = re.sub(r"\[([^]]+)\]\(([^)]+)\)", r'<link href="\2" color="#2D6CDF">\1</link>', text)
    text = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", text)
    text = re.sub(r"`([^`]+)`", r'<font name="Courier">\1</font>', text)
    text = re.sub(r"\*(.+?)\*", r"<i>\1</i>", text)
    return text


def blocks() -> Iterable[tuple[str, object]]:
    lines = SOURCE.read_text(encoding="utf-8").splitlines()
    index = 0
    while index < len(lines):
        raw = lines[index]
        text = raw.strip()
        if not text:
            index += 1
            continue
        if text.startswith("```"):
            index += 1
            while index < len(lines) and not lines[index].strip().startswith("```"):
                index += 1
            index += 1
            continue
        if text.startswith("|"):
            table_lines = []
            while index < len(lines) and lines[index].strip().startswith("|"):
                table_lines.append(lines[index])
                index += 1
            yield "table", parse_table(table_lines)
            continue
        match = re.match(r"^(#{1,3})\s+(.+)$", text)
        if match:
            yield f"h{len(match.group(1))}", match.group(2).strip()
            index += 1
            continue
        if text.startswith(">"):
            quote = []
            while index < len(lines) and lines[index].strip().startswith(">"):
                quote.append(lines[index].strip()[1:].strip())
                index += 1
            yield "quote", " ".join(quote)
            continue
        if re.match(r"^[-*]\s+", text):
            items = []
            while index < len(lines) and re.match(r"^\s*[-*]\s+", lines[index]):
                items.append(re.sub(r"^\s*[-*]\s+", "", lines[index]).strip())
                index += 1
            yield "list", items
            continue
        if re.match(r"^\d+\.\s+", text):
            items = []
            while index < len(lines) and re.match(r"^\s*\d+\.\s+", lines[index]):
                items.append(re.sub(r"^\s*\d+\.\s+", "", lines[index]).strip())
                index += 1
            yield "list", items
            continue
        paragraph = [text]
        index += 1
        while index < len(lines):
            following = lines[index].strip()
            if (not following or following.startswith(("#", "|", ">", "```"))
                    or re.match(r"^[-*]\s+", following) or re.match(r"^\d+\.\s+", following)):
                break
            paragraph.append(following)
            index += 1
        yield "p", " ".join(paragraph)


def add_page_field(paragraph) -> None:
    run = paragraph.add_run()
    begin = OxmlElement("w:fldChar")
    begin.set(qn("w:fldCharType"), "begin")
    instruction = OxmlElement("w:instrText")
    instruction.set(qn("xml:space"), "preserve")
    instruction.text = " PAGE "
    separate = OxmlElement("w:fldChar")
    separate.set(qn("w:fldCharType"), "separate")
    value = OxmlElement("w:t")
    value.text = "1"
    end = OxmlElement("w:fldChar")
    end.set(qn("w:fldCharType"), "end")
    for item in (begin, instruction, separate, value, end):
        run._r.append(item)


def set_cell_shading(cell, fill: str) -> None:
    properties = cell._tc.get_or_add_tcPr()
    shading = OxmlElement("w:shd")
    shading.set(qn("w:fill"), fill.replace("#", ""))
    properties.append(shading)


def set_repeat_table_header(row) -> None:
    element = OxmlElement("w:tblHeader")
    element.set(qn("w:val"), "true")
    row._tr.get_or_add_trPr().append(element)


def set_row_no_split(row) -> None:
    row._tr.get_or_add_trPr().append(OxmlElement("w:cantSplit"))


def setup_docx() -> Document:
    document = Document()
    section = document.sections[0]
    section.page_width = Inches(8.27)
    section.page_height = Inches(11.7)
    section.top_margin = Inches(0.75)
    section.bottom_margin = Inches(0.75)
    section.left_margin = Inches(0.82)
    section.right_margin = Inches(0.82)
    normal = document.styles["Normal"]
    normal.font.name = "Times New Roman"
    normal.font.size = Pt(10)
    normal.paragraph_format.space_before = Pt(0)
    normal.paragraph_format.space_after = Pt(3)
    normal.paragraph_format.line_spacing = 1.08
    normal.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    for name, size in (("Heading 1", 12), ("Heading 2", 11), ("Heading 3", 11)):
        style = document.styles[name]
        style.font.name = "Times New Roman"
        style.font.size = Pt(size)
        style.font.bold = True
        style.font.color.rgb = RGBColor(23, 43, 77)
        style.paragraph_format.space_before = Pt(8)
        style.paragraph_format.space_after = Pt(4)
        style.paragraph_format.keep_with_next = True
    header = section.header.paragraphs[0]
    header.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    header.add_run("DeployX — Software Developer Intern Assessment").font.size = Pt(8)
    header.runs[0].font.name = "Times New Roman"
    footer = section.footer.paragraphs[0]
    footer.alignment = WD_ALIGN_PARAGRAPH.CENTER
    footer.add_run("Frigga Cloud Labs  |  Page ")
    add_page_field(footer)
    return document


def add_docx_toc(document) -> None:
    paragraph = document.add_paragraph()
    run = paragraph.add_run()
    begin = OxmlElement("w:fldChar")
    begin.set(qn("w:fldCharType"), "begin")
    instruction = OxmlElement("w:instrText")
    instruction.set(qn("xml:space"), "preserve")
    instruction.text = ' TOC \\o "1-1" \\h \\z \\u '
    separate = OxmlElement("w:fldChar")
    separate.set(qn("w:fldCharType"), "separate")
    hint = OxmlElement("w:t")
    hint.text = "Update this field in Word to refresh the table of contents."
    end = OxmlElement("w:fldChar")
    end.set(qn("w:fldCharType"), "end")
    for item in (begin, instruction, separate, hint, end):
        run._r.append(item)


def build_docx() -> None:
    document = setup_docx()
    title = document.add_paragraph()
    title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    title.paragraph_format.space_before = Pt(84)
    title.add_run().add_picture(str(LOGO_OUT), width=Inches(0.72))
    title = document.add_paragraph()
    title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    title.paragraph_format.space_before = Pt(22)
    run = title.add_run("DeployX")
    run.bold = True
    run.font.name = "Times New Roman"
    run.font.size = Pt(24)
    run.font.color.rgb = RGBColor(23, 43, 77)
    subtitle = document.add_paragraph()
    subtitle.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = subtitle.add_run("DevOps Deployment & Incident Management Platform")
    r.font.name = "Times New Roman"
    r.font.size = Pt(14)
    document.add_paragraph("\nSoftware Developer Intern Assessment").alignment = WD_ALIGN_PARAGRAPH.CENTER
    document.add_paragraph("Submitted by: Yash Anil Mahajan").alignment = WD_ALIGN_PARAGRAPH.CENTER
    document.add_paragraph("Frigga Cloud Labs").alignment = WD_ALIGN_PARAGRAPH.CENTER
    document.add_paragraph("MongoDB · Express.js · React.js · Node.js").alignment = WD_ALIGN_PARAGRAPH.CENTER
    document.add_page_break()

    report_body_started = False
    table_number = 0
    current_heading = "DeployX project report"
    for kind, value in blocks():
        if kind == "h1":
            continue
        if not report_body_started:
            if kind == "h2" and value.lower() == "declaration":
                report_body_started = True
            else:
                continue
        if kind == "h2" and value.lower() == "table of contents":
            toc_heading = document.add_paragraph()
            toc_heading.paragraph_format.keep_with_next = True
            toc_run = toc_heading.add_run("Table of Contents")
            toc_run.font.name = "Times New Roman"
            toc_run.font.size = Pt(12)
            toc_run.font.bold = True
            toc_run.font.color.rgb = RGBColor(23, 43, 77)
            add_docx_toc(document)
            document.add_page_break()
            continue
        if kind == "h2":
            chapter_match = re.match(r"^(\d+)\.", value)
            if chapter_match and int(chapter_match.group(1)) in PDF_MAJOR_SECTION_STARTS:
                document.add_page_break()
        if kind in ("h2", "h3"):
            current_heading = value
            heading = document.add_heading(value, level=1 if kind == "h2" else 2)
            heading.paragraph_format.keep_with_next = True
            if value.startswith("4. Technology stack"):
                image_paragraph = document.add_paragraph()
                image_paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
                image_paragraph.paragraph_format.keep_with_next = True
                image_paragraph.add_run().add_picture(str(DIAGRAM_OUT), width=Inches(6.3))
                caption = document.add_paragraph()
                caption.alignment = WD_ALIGN_PARAGRAPH.CENTER
                caption.paragraph_format.space_after = Pt(3)
                caption_run = caption.add_run(
                    "Figure 1. Verified DeployX MERN request and persistence path."
                )
                caption_run.font.name = "Times New Roman"
                caption_run.font.size = Pt(9)
                caption_run.italic = True
            continue
        if kind == "p":
            paragraph = document.add_paragraph()
            paragraph.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
            paragraph.add_run(value.replace("**", "").replace("`", ""))
        elif kind == "quote":
            paragraph = document.add_paragraph()
            paragraph.paragraph_format.left_indent = Inches(0.2)
            paragraph.paragraph_format.right_indent = Inches(0.2)
            paragraph.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
            run = paragraph.add_run(value.replace("**", "").replace("`", ""))
            run.italic = True
            run.font.color.rgb = RGBColor(82, 99, 122)
        elif kind == "list":
            for item in value:
                paragraph = document.add_paragraph(style="List Bullet")
                paragraph.paragraph_format.left_indent = Inches(0.3)
                paragraph.paragraph_format.space_after = Pt(2)
                paragraph.add_run(re.sub(r"\*\*(.*?)\*\*", r"\1", item).replace("`", ""))
        elif kind == "table":
            rows = value
            if not rows:
                continue
            table_number += 1
            caption = document.add_paragraph()
            caption.alignment = WD_ALIGN_PARAGRAPH.CENTER
            caption.paragraph_format.space_before = Pt(2)
            caption.paragraph_format.space_after = Pt(2)
            caption_run = caption.add_run(f"Table {table_number}. {current_heading}")
            caption_run.font.name = "Times New Roman"
            caption_run.font.size = Pt(9)
            caption_run.italic = True
            columns = max(len(row) for row in rows)
            table = document.add_table(rows=0, cols=columns)
            table.style = "Table Grid"
            for row_index, cells in enumerate(rows):
                row = table.add_row()
                set_row_no_split(row)
                for col in range(columns):
                    cell = row.cells[col]
                    cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
                    cell.text = cells[col] if col < len(cells) else ""
                    for paragraph in cell.paragraphs:
                        paragraph.paragraph_format.space_after = Pt(1)
                        paragraph.paragraph_format.line_spacing = 1.0
                        paragraph.alignment = WD_ALIGN_PARAGRAPH.LEFT
                        for run in paragraph.runs:
                            run.font.name = "Times New Roman"
                            run.font.size = Pt(9)
                    if row_index == 0:
                        set_cell_shading(cell, NAVY)
                        for paragraph in cell.paragraphs:
                            for run in paragraph.runs:
                                run.font.bold = True
                                run.font.color.rgb = RGBColor(255, 255, 255)
                if row_index == 0:
                    set_repeat_table_header(row)
            document.add_paragraph()

    settings = document.settings._element
    update = OxmlElement("w:updateFields")
    update.set(qn("w:val"), "true")
    settings.append(update)
    document.save(DOCX_OUT)


class ReportDocument(BaseDocTemplate):
    def __init__(self, filename: Path, styles):
        super().__init__(str(filename), pagesize=A4,
                         leftMargin=0.72 * inch, rightMargin=0.72 * inch,
                         topMargin=0.72 * inch, bottomMargin=0.68 * inch,
                         title="DeployX Project Report",
                         author="Yash Anil Mahajan")
        frame = Frame(self.leftMargin, self.bottomMargin, self.width, self.height,
                      id="normal", leftPadding=0, rightPadding=0, topPadding=0, bottomPadding=0)
        self.addPageTemplates([PageTemplate(id="report", frames=[frame], onPage=self.draw_page)])
        self.styles = styles
        self.heading_pages = {}

    def draw_page(self, canvas, document):
        canvas.saveState()
        canvas.setStrokeColor(colors.HexColor("#D7E0EA"))
        canvas.setLineWidth(0.4)
        canvas.line(self.leftMargin, A4[1] - 0.52 * inch, A4[0] - self.rightMargin, A4[1] - 0.52 * inch)
        canvas.setFont(PDF_FONT, 8)
        canvas.setFillColor(colors.HexColor(MID))
        canvas.drawRightString(A4[0] - self.rightMargin, A4[1] - 0.43 * inch,
                               "DeployX | Software Developer Intern Assessment")
        canvas.line(self.leftMargin, 0.52 * inch, A4[0] - self.rightMargin, 0.52 * inch)
        canvas.drawCentredString(A4[0] / 2, 0.35 * inch,
                                 f"Frigga Cloud Labs  |  Page {document.page}")
        if document.page > 1:
            width, height = 0.95 * inch, 0.91 * inch
            canvas.drawImage(
                str(WATERMARK_OUT),
                A4[0] / 2 - width / 2,
                A4[1] / 2 - height / 2,
                width=width,
                height=height,
                mask="auto",
            )
        canvas.restoreState()

    def afterFlowable(self, flowable: Flowable):
        if isinstance(flowable, Paragraph) and flowable.style.name in (
            "ChapterHeading",
            "SectionHeading",
            "FrontMatterHeading",
        ):
            text = flowable.getPlainText()
            level = 0 if flowable.style.name != "SectionHeading" else 1
            key = f"toc-{len(self.heading_pages)}"
            self.heading_pages[text] = self.page
            self.canv.bookmarkPage(key)
            self.canv.addOutlineEntry(text, key, level=level, closed=False)


def pdf_styles():
    styles = getSampleStyleSheet()
    styles.add(ParagraphStyle(name="BodyDX", parent=styles["BodyText"], fontName=PDF_FONT,
                              fontSize=10, leading=12, alignment=TA_JUSTIFY,
                              textColor=colors.HexColor("#202B3A"), spaceAfter=4))
    styles.add(ParagraphStyle(name="ChapterHeading", parent=styles["Heading2"], fontName=PDF_FONT_BOLD,
                              fontSize=12, leading=15, textColor=colors.HexColor(NAVY),
                              spaceBefore=5, spaceAfter=5, keepWithNext=True))
    styles.add(ParagraphStyle(name="FrontMatterHeading", parent=styles["Heading2"], fontName=PDF_FONT_BOLD,
                              fontSize=12, leading=15, textColor=colors.HexColor(NAVY),
                              spaceBefore=7, spaceAfter=4, keepWithNext=True))
    styles.add(ParagraphStyle(name="SectionHeading", parent=styles["Heading3"], fontName=PDF_FONT_BOLD,
                              fontSize=10.5, leading=13, textColor=colors.HexColor(NAVY),
                              spaceBefore=7, spaceAfter=3, keepWithNext=True))
    styles.add(ParagraphStyle(name="QuoteDX", parent=styles["BodyDX"], leftIndent=12, rightIndent=12,
                              textColor=colors.HexColor(MID), fontName=PDF_FONT_ITALIC))
    styles.add(ParagraphStyle(name="ListDX", parent=styles["BodyDX"], leftIndent=16, firstLineIndent=-9,
                              alignment=TA_LEFT, spaceAfter=2))
    styles.add(ParagraphStyle(name="TableDX", parent=styles["BodyDX"], fontSize=9, leading=10.2,
                              alignment=TA_LEFT, spaceAfter=0))
    styles.add(ParagraphStyle(name="TableHeaderDX", parent=styles["TableDX"], fontName=PDF_FONT_BOLD,
                              textColor=colors.white))
    styles.add(ParagraphStyle(name="CaptionDX", parent=styles["BodyDX"], fontSize=8, leading=10,
                              alignment=TA_CENTER, fontName=PDF_FONT_ITALIC, textColor=colors.HexColor(MID)))
    styles.add(ParagraphStyle(name="TitleDX", parent=styles["Title"], fontName=PDF_FONT_BOLD,
                              fontSize=22, leading=27, textColor=colors.HexColor(NAVY), alignment=TA_CENTER))
    styles.add(ParagraphStyle(name="SubTitleDX", parent=styles["BodyDX"], fontSize=13, leading=17,
                              alignment=TA_CENTER))
    styles.add(ParagraphStyle(name="TOCHeadingDX", parent=styles["Heading1"], fontName=PDF_FONT_BOLD,
                              fontSize=14, textColor=colors.HexColor(NAVY), spaceAfter=12))
    return styles


def add_pdf_table(rows, available_width):
    data = []
    for row_index, row in enumerate(rows):
        style = "TableHeaderDX" if row_index == 0 else "TableDX"
        data.append([Paragraph(inline(str(cell)), getSampleStyleSheet()[style]
                               if False else pdf_style_cache[style]) for cell in row])
    col_count = max(len(row) for row in data)
    widths = [available_width / col_count] * col_count
    table = Table(data, colWidths=widths, repeatRows=1, hAlign="LEFT", splitByRow=1)
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor(NAVY)),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("GRID", (0, 0), (-1, -1), 0.35, colors.HexColor("#AAB7C7")),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 4),
        ("RIGHTPADDING", (0, 0), (-1, -1), 4),
        ("TOPPADDING", (0, 0), (-1, -1), 3),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor(LIGHT)]),
    ]))
    return table


pdf_style_cache = {}


def build_pdf() -> dict[str, int]:
    styles = pdf_styles()
    pdf_style_cache.update({"TableDX": styles["TableDX"], "TableHeaderDX": styles["TableHeaderDX"]})
    toc_pages: dict[str, int] = {}
    source_blocks = list(blocks())
    chapter_headings = [
        value for kind, value in source_blocks
        if kind == "h2" and re.match(r"^\d+\.", value)
    ]
    front_matter_headings = ["Declaration", "Acknowledgement", "Abstract"]

    def build_story(document: ReportDocument) -> list:
        story = [
            Spacer(1, 0.65 * inch),
            PdfImage(str(LOGO_OUT), width=0.65 * inch, height=0.62 * inch, hAlign="CENTER"),
            Spacer(1, 0.22 * inch),
            Paragraph("DeployX", styles["TitleDX"]),
            Paragraph("DevOps Deployment &amp; Incident Management Platform", styles["SubTitleDX"]),
            Spacer(1, 0.42 * inch),
            Paragraph("Software Developer Intern Assessment", styles["SubTitleDX"]),
            Spacer(1, 0.18 * inch),
            Paragraph("Submitted by: Yash Anil Mahajan", styles["SubTitleDX"]),
            Paragraph("Frigga Cloud Labs", styles["SubTitleDX"]),
            Paragraph("MongoDB | Express.js | React.js | Node.js", styles["SubTitleDX"]),
            Spacer(1, 0.35 * inch),
            Paragraph("Source-verified project report", styles["CaptionDX"]),
            PageBreak(),
        ]
        in_front_matter = False
        for kind, value in source_blocks:
            if kind == "h2" and value in front_matter_headings:
                in_front_matter = True
                story.append(Paragraph(inline(value), styles["FrontMatterHeading"]))
            elif kind == "h2" and value.lower() == "table of contents":
                break
            elif in_front_matter and kind == "p":
                story.append(Paragraph(inline(value), styles["BodyDX"]))
            elif in_front_matter and kind == "quote":
                story.append(Paragraph(inline(value), styles["QuoteDX"]))
            elif in_front_matter and kind == "list":
                story.extend(Paragraph("- " + inline(item), styles["ListDX"]) for item in value)

        story.extend([PageBreak(), Paragraph("Table of Contents", styles["TOCHeadingDX"])])
        toc_headings = front_matter_headings + chapter_headings
        toc_rows = [
            [
                Paragraph(inline(entry), styles["TableDX"]),
                Paragraph(str(toc_pages.get(entry, 1)), styles["TableDX"]),
            ]
            for entry in toc_headings
        ]
        toc_table = Table(toc_rows, colWidths=[document.width - 34, 34], hAlign="LEFT")
        toc_table.setStyle(TableStyle([
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("ALIGN", (1, 0), (1, -1), "RIGHT"),
            ("LEFTPADDING", (0, 0), (-1, -1), 2),
            ("RIGHTPADDING", (0, 0), (-1, -1), 2),
            ("TOPPADDING", (0, 0), (-1, -1), 2),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 2),
            ("LINEBELOW", (0, 0), (-1, -1), 0.25, colors.HexColor("#D7E0EA")),
        ]))
        story.extend([toc_table, PageBreak()])

        in_report_body = False
        current_heading = "DeployX project report"
        table_number = 0
        for kind, value in source_blocks:
            if kind == "h2" and re.match(r"^\d+\.", value):
                in_report_body = True
            if not in_report_body:
                continue
            if kind == "h2":
                current_heading = value
                chapter_match = re.match(r"^(\d+)\.", value)
                if chapter_match and int(chapter_match.group(1)) in PDF_MAJOR_SECTION_STARTS:
                    story.append(PageBreak())
                story.append(Paragraph(inline(value), styles["ChapterHeading"]))
                if value.startswith("4. Technology stack"):
                    story.extend([
                        Spacer(1, 4),
                        PdfImage(str(DIAGRAM_OUT), width=7.0 * inch, height=2.9 * inch, kind="proportional"),
                        Paragraph("Figure 1. Verified DeployX MERN request and persistence path. The probe is request-driven; absent automation components are intentionally omitted.",
                                  styles["CaptionDX"]),
                        Spacer(1, 6),
                    ])
            elif kind == "h3":
                current_heading = value
                story.append(Paragraph(inline(value), styles["SectionHeading"]))
            elif kind == "p":
                story.append(Paragraph(inline(value), styles["BodyDX"]))
            elif kind == "quote":
                story.append(Paragraph(inline(value), styles["QuoteDX"]))
            elif kind == "list":
                for item in value:
                    story.append(Paragraph("- " + inline(item), styles["ListDX"]))
            elif kind == "table":
                table_number += 1
                story.append(Paragraph(
                    f"Table {table_number}. {inline(current_heading)}",
                    styles["CaptionDX"],
                ))
                story.append(add_pdf_table(value, document.width))
                story.append(Spacer(1, 5))
        return story

    previous_pages = None
    for _ in range(5):
        document = ReportDocument(PDF_OUT, styles)
        document.build(build_story(document))
        page_map = document.heading_pages
        if page_map == previous_pages:
            return page_map
        previous_pages = page_map
        toc_pages = page_map
    raise RuntimeError("PDF table-of-contents page numbers did not stabilize after five builds")


def main() -> None:
    if not SOURCE.is_file():
        raise FileNotFoundError(f"Report Markdown source not found: {SOURCE}")
    if not ASSET.is_file():
        raise FileNotFoundError(f"DeployX logo asset not found: {ASSET}")
    register_report_fonts()
    make_brand_assets()
    build_docx()
    build_pdf()
    print(f"Generated {DOCX_OUT.relative_to(ROOT)}")
    print(f"Generated {PDF_OUT.relative_to(ROOT)}")
    print(f"Generated source-based diagram {DIAGRAM_OUT.relative_to(ROOT)}")
    print(f"PDF size: {PDF_OUT.stat().st_size} bytes")
    print(f"DOCX size: {DOCX_OUT.stat().st_size} bytes")


if __name__ == "__main__":
    main()
