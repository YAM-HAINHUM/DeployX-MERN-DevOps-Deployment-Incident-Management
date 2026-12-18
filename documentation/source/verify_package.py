from __future__ import annotations

import re
import sys
import zipfile
from pathlib import Path
from xml.etree import ElementTree
from pypdf import PdfReader
import pymupdf
from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parents[2]
DOCS = ROOT / "documentation"
REPORT_SOURCE = DOCS / "source" / "DeployX_Project_Report.md"
DOCX = DOCS / "DeployX_Project_Report.docx"
PDF = DOCS / "DeployX_Project_Report.pdf"
PREVIEW_DIR = DOCS / "images" / "report_previews"
FRONT_MATTER_HEADINGS = ["Declaration", "Acknowledgement", "Abstract"]
REQUIRED_HEADINGS = [
    "Introduction and background",
    "Problem statement and objectives",
    "Project scope and requirements",
    "Technology stack and architecture",
    "Application modules",
    "Authentication and authorization",
    "Admin dashboard and workspace",
    "Developer dashboard and workspace",
    "Project management",
    "Service management and monitoring",
    "Deployment management",
    "Incident management",
    "Activity logging",
    "Analytics: implemented dashboard summaries and limitations",
    "Notifications and real-time delivery: current status",
    "Alert and alarm management: current status",
    "Product report generation: current status",
    "Database design and Mongoose schemas",
    "API architecture and endpoint summary",
    "Frontend and backend architecture",
    "Application workflows",
    "User interface and visual evidence",
    "Security implementation and considerations",
    "Testing and validation",
    "CodeZero AI-assisted development",
    "Challenges and solutions",
    "Current limitations",
    "Future enhancements",
    "Conclusion",
    "References",
]


def fail(message: str, failures: list[str]) -> None:
    failures.append(message)
    print(f"FAIL: {message}")


def check_markdown_links(files: list[Path], failures: list[str]) -> int:
    checked = 0
    pattern = re.compile(r"!?\[[^\]]*\]\(([^)]+)\)")
    for file_path in files:
        text = file_path.read_text(encoding="utf-8")
        for target in pattern.findall(text):
            target = target.strip().split("#", 1)[0].strip()
            if not target or re.match(r"^(https?://|mailto:|data:)", target, re.I):
                continue
            checked += 1
            path = (file_path.parent / target).resolve()
            if not path.exists():
                fail(f"broken local link in {file_path.relative_to(ROOT)}: {target}", failures)
    return checked


def validate_docx(failures: list[str]) -> bool:
    if not DOCX.is_file():
        fail("DOCX deliverable is missing", failures)
        return False
    try:
        with zipfile.ZipFile(DOCX) as archive:
            bad_member = archive.testzip()
            if bad_member:
                fail(f"DOCX archive has a corrupt member: {bad_member}", failures)
                return False
            document_xml = archive.read("word/document.xml")
            word_files = [name for name in archive.namelist()
                          if name == "word/document.xml" or
                          (name.startswith("word/footer") and name.endswith(".xml"))]
            media_files = [name for name in archive.namelist() if name.startswith("word/media/")]
            word_roots = {
                name: ElementTree.fromstring(archive.read(name))
                for name in word_files
            }
        root = ElementTree.fromstring(document_xml)
        namespace = {"w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main"}
        text = " ".join(node.text or "" for node in root.findall(".//w:t", namespace))
        if ("DeployX" not in text or "Yash Anil Mahajan" not in text
                or not all(heading in text for heading in FRONT_MATTER_HEADINGS)):
            fail("DOCX does not contain expected title/author text", failures)
            return False
        headings = [node.text or "" for node in root.findall(".//w:p", namespace)]
        if not headings:
            fail("DOCX has no readable paragraphs", failures)
            return False
        fields = " ".join(node.text or "" for node in root.findall(".//w:instrText", namespace))
        if "TOC" not in fields:
            fail("DOCX is missing its automatic table-of-contents field", failures)
            return False
        if "Table of Contents" not in text or "Update this field in Word" not in text:
            fail("DOCX table-of-contents field/refresh hint is missing", failures)
            return False
        if "Figure 1." not in text or "Table 1." not in text:
            fail("DOCX architecture figure or numbered table captions are missing", failures)
            return False
        if not media_files:
            fail("DOCX architecture image asset is missing", failures)
            return False
        footer_fields = " ".join(
            node.text or ""
            for name, footer_root in word_roots.items()
            if name.startswith("word/footer")
            for node in footer_root.findall(".//w:instrText", namespace)
        )
        if "PAGE" not in footer_fields:
            fail("DOCX page-number footer field is missing", failures)
            return False
        print(f"PASS: DOCX archive and document XML are readable ({DOCX.stat().st_size} bytes)")
        return True
    except (OSError, zipfile.BadZipFile, KeyError, ElementTree.ParseError) as error:
        fail(f"DOCX is unreadable: {error}", failures)
        return False


def validate_pdf(failures: list[str]) -> bool:
    if not PDF.is_file():
        fail("PDF deliverable is missing", failures)
        return False
    try:
        data = PDF.read_bytes()
        if len(data) < 1000 or not data.startswith(b"%PDF-") or b"%%EOF" not in data[-2048:]:
            fail("PDF header, minimum content, or final EOF marker is invalid", failures)
            return False
        reader = PdfReader(str(PDF))
        page_count = len(reader.pages)
        if page_count < 2:
            fail(f"PDF has too few page objects to be a complete report ({page_count})", failures)
            return False
        pages = [page.extract_text() or "" for page in reader.pages]
        toc_index = next((index for index, text in enumerate(pages)
                          if "Table of Contents" in text), None)
        if toc_index is None:
            fail("PDF table of contents is missing", failures)
            return False

        toc_lines = [line.strip() for line in pages[toc_index].splitlines() if line.strip()]
        toc_front_matter: dict[str, int] = {}
        for heading in FRONT_MATTER_HEADINGS:
            if heading not in toc_lines:
                fail(f"PDF table of contents is missing front-matter entry: {heading}", failures)
                continue
            heading_index = toc_lines.index(heading)
            if heading_index + 1 < len(toc_lines) and toc_lines[heading_index + 1].isdigit():
                toc_front_matter[heading] = int(toc_lines[heading_index + 1])
            actual_page = next(
                (page_number for page_number, text in enumerate(pages[:toc_index], 1)
                 if heading in (line.strip() for line in text.splitlines())),
                None,
            )
            if actual_page is None:
                fail(f"PDF front-matter heading is missing: {heading}", failures)
            elif toc_front_matter.get(heading) != actual_page:
                fail(f"PDF table-of-contents page mismatch for {heading}: "
                     f"TOC={toc_front_matter.get(heading)}, actual={actual_page}", failures)

        toc_pages: dict[int, int] = {}
        for index, line in enumerate(toc_lines[:-1]):
            match = re.match(r"^(\d+)\.\s+", line)
            if match and toc_lines[index + 1].isdigit():
                toc_pages[int(match.group(1))] = int(toc_lines[index + 1])

        for chapter_number, title in enumerate(REQUIRED_HEADINGS, 1):
            expected_line = f"{chapter_number}. {title}"
            actual_page = next(
                (page_number for page_number, text in enumerate(pages[toc_index + 1:], toc_index + 2)
                 if expected_line in (line.strip() for line in text.splitlines())),
                None,
            )
            if actual_page is None:
                fail(f"PDF chapter heading is missing: {expected_line}", failures)
                continue
            if toc_pages.get(chapter_number) != actual_page:
                fail(f"PDF table-of-contents page mismatch for chapter {chapter_number}: "
                     f"TOC={toc_pages.get(chapter_number)}, actual={actual_page}", failures)
        if failures:
            return False
        render_pdf_previews()
        print(f"PASS: PDF is readable with {page_count} pages and matching TOC page numbers "
              f"for {len(REQUIRED_HEADINGS)} chapters ({len(data)} bytes)")
        print("PASS: PDF page previews rendered for visual inspection")
        return True
    except OSError as error:
        fail(f"PDF cannot be read: {error}", failures)
        return False


def render_pdf_previews() -> None:
    PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
    for existing in PREVIEW_DIR.iterdir():
        if re.fullmatch(r"academic-report-(?:page|contact-sheet)-\d{2}\.png", existing.name):
            existing.unlink()
    pdf = pymupdf.open(PDF)
    page_count = len(pdf)
    scale = 0.72
    matrix = pymupdf.Matrix(scale, scale)
    sample_pages = sorted(set(page for page in (1, 2, 3, 6, 11, 18, 24, page_count)
                               if 1 <= page <= page_count))
    for page_number in sample_pages:
        pixmap = pdf[page_number - 1].get_pixmap(matrix=matrix, alpha=False)
        image = Image.frombytes("RGB", (pixmap.width, pixmap.height), pixmap.samples)
        image.save(PREVIEW_DIR / f"academic-report-page-{page_number:02}.png", optimize=True)

    thumbnail_scale = 0.42
    thumbnail_matrix = pymupdf.Matrix(thumbnail_scale, thumbnail_scale)
    columns = 3
    gap = 18
    label_height = 24
    sheet_number = 0
    for start in range(0, page_count, 9):
        sheet_number += 1
        pages = list(range(start, min(start + 9, page_count)))
        thumbnails = []
        for page_index in pages:
            pixmap = pdf[page_index].get_pixmap(matrix=thumbnail_matrix, alpha=False)
            image = Image.frombytes("RGB", (pixmap.width, pixmap.height), pixmap.samples)
            thumbnails.append(image)
        cell_width = max(image.width for image in thumbnails)
        cell_height = max(image.height for image in thumbnails) + label_height
        rows = (len(pages) + columns - 1) // columns
        sheet = Image.new("RGB", (gap + columns * (cell_width + gap),
                                  gap + rows * (cell_height + gap)), "#e6ebf2")
        draw = ImageDraw.Draw(sheet)
        try:
            label_font = ImageFont.truetype("C:/Windows/Fonts/arial.ttf", 14)
        except OSError:
            label_font = ImageFont.load_default()
        for offset, (page_index, thumbnail) in enumerate(zip(pages, thumbnails)):
            row, column = divmod(offset, columns)
            x = gap + column * (cell_width + gap)
            y = gap + row * (cell_height + gap)
            draw.rectangle((x, y, x + cell_width, y + cell_height - 1),
                           fill="white", outline="#9aa9bb", width=1)
            draw.text((x + 5, y + 4), f"Page {page_index + 1}", fill="#172b4d", font=label_font)
            sheet.paste(thumbnail, (x, y + label_height))
        sheet.save(PREVIEW_DIR / f"academic-report-contact-sheet-{sheet_number:02}.png",
                   optimize=True)
    pdf.close()


def main() -> int:
    failures: list[str] = []
    required_paths = [
        ROOT / "README.md",
        DOCS / "README.md",
        DOCS / "API_Documentation.md",
        DOCS / "ARCHITECTURE.md",
        DOCS / "TESTING_REPORT.md",
        ROOT / "server" / ".env.example",
    ]
    for path in required_paths:
        if not path.is_file():
            fail(f"required documentation/configuration file is missing: {path.relative_to(ROOT)}", failures)
    if not REPORT_SOURCE.is_file():
        fail(f"report Markdown source is missing: {REPORT_SOURCE}", failures)
        return 1

    report = REPORT_SOURCE.read_text(encoding="utf-8")
    for heading in REQUIRED_HEADINGS:
        if not re.search(rf"^## \d+\. {re.escape(heading)}\s*$", report, re.M):
            fail(f"required report chapter is missing: {heading}", failures)
    for required in ("Current source", "not in this checkout", "did not run"):
        if required.lower() not in report.lower():
            fail(f"evidence/limitation statement is missing: {required}", failures)

    markdown_files = [ROOT / "README.md"] + list(DOCS.rglob("*.md"))
    checked_links = check_markdown_links(markdown_files, failures)
    diagram_sources = DOCS / "images" / "diagrams" / "mermaid-sources.md"
    if not diagram_sources.is_file() or "```mermaid" not in diagram_sources.read_text(encoding="utf-8"):
        fail("editable Mermaid diagram source is missing", failures)
    screenshots_index = DOCS / "images" / "screenshots" / "README.md"
    preview_index = DOCS / "images" / "report_previews" / "README.md"
    for path in (screenshots_index, preview_index):
        if not path.is_file():
            fail(f"evidence index is missing: {path.relative_to(ROOT)}", failures)
    if not (DOCS / "images" / "diagrams" / "mern-architecture.png").is_file():
        fail("generated architecture diagram image is missing", failures)

    validate_docx(failures)
    validate_pdf(failures)

    if failures:
        print(f"\nVerification failed: {len(failures)} issue(s); checked {checked_links} local Markdown links.")
        return 1
    print(f"\nVerification passed: report chapters, evidence indexes, diagram, {checked_links} local Markdown links, DOCX and PDF.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
