from __future__ import annotations

import logging
import re
from pathlib import Path

from docx import Document
from docx.shared import Pt, Inches
from docx.enum.text import WD_ALIGN_PARAGRAPH

logger = logging.getLogger(__name__)


async def generate_docx(
    content: str,
    output_dir: Path,
    filename: str = "report.docx",
    title: str | None = None,
    basis: list[dict] | None = None,
) -> Path:
    """
    Generate a DOCX report from markdown-like text content.

    Args:
        content: Text content (may contain markdown formatting).
        output_dir: Directory to save the file.
        filename: Output filename.
        title: Optional document title.
        basis: Optional sources/citations data.

    Returns:
        Path to the generated file.
    """
    output_dir.mkdir(parents=True, exist_ok=True)
    output_path = output_dir / filename

    doc = Document()

    # Style setup
    style = doc.styles["Normal"]
    style.font.name = "Calibri"
    style.font.size = Pt(11)
    style.paragraph_format.space_after = Pt(6)

    if title:
        heading = doc.add_heading(title, level=0)
        heading.alignment = WD_ALIGN_PARAGRAPH.LEFT

    # Parse and add content
    _add_markdown_content(doc, content)

    # Add basis section
    if basis:
        doc.add_page_break()
        doc.add_heading("Источники и обоснования", level=1)
        for item in basis:
            reasoning = item.get("reasoning", "")
            confidence = item.get("confidence", "")
            citations = item.get("citations", [])

            if reasoning:
                p = doc.add_paragraph()
                run = p.add_run(reasoning)
                run.bold = True
                if confidence:
                    p.add_run(f" (уверенность: {confidence})")

            for cit in citations:
                cit_title = cit.get("title", "")
                cit_url = cit.get("url", "")
                excerpts = cit.get("excerpts", [])
                text = f"  {cit_title}"
                if cit_url:
                    text += f" — {cit_url}"
                doc.add_paragraph(text, style="List Bullet")
                for excerpt in excerpts[:2]:
                    p = doc.add_paragraph()
                    run = p.add_run(f'  "{excerpt}"')
                    run.italic = True
                    run.font.size = Pt(9)

    doc.save(str(output_path))
    logger.info("DOCX generated: %s", output_path)
    return output_path


def _add_markdown_content(doc: Document, text: str) -> None:
    """Simple markdown-to-docx converter for headings, lists, bold, italic."""
    lines = text.split("\n")
    i = 0
    while i < len(lines):
        line = lines[i]

        # Headings
        if line.startswith("### "):
            doc.add_heading(line[4:].strip(), level=3)
        elif line.startswith("## "):
            doc.add_heading(line[3:].strip(), level=2)
        elif line.startswith("# "):
            doc.add_heading(line[2:].strip(), level=1)
        # Bullet list
        elif line.strip().startswith("- ") or line.strip().startswith("* "):
            text = line.strip()[2:]
            p = doc.add_paragraph(style="List Bullet")
            _add_formatted_runs(p, text)
        # Numbered list
        elif re.match(r"^\d+\.\s", line.strip()):
            text = re.sub(r"^\d+\.\s", "", line.strip())
            p = doc.add_paragraph(style="List Number")
            _add_formatted_runs(p, text)
        # Horizontal rule
        elif line.strip() in ("---", "***", "___"):
            doc.add_paragraph("─" * 50)
        # Empty line
        elif not line.strip():
            pass
        # Regular paragraph
        else:
            p = doc.add_paragraph()
            _add_formatted_runs(p, line)

        i += 1


def _add_formatted_runs(paragraph, text: str) -> None:
    """Parse bold/italic markdown and add as formatted runs."""
    # Simple pattern: **bold**, *italic*, ***bold italic***
    pattern = r"(\*\*\*(.+?)\*\*\*|\*\*(.+?)\*\*|\*(.+?)\*|([^*]+))"
    for match in re.finditer(pattern, text):
        if match.group(2):  # ***bold italic***
            run = paragraph.add_run(match.group(2))
            run.bold = True
            run.italic = True
        elif match.group(3):  # **bold**
            run = paragraph.add_run(match.group(3))
            run.bold = True
        elif match.group(4):  # *italic*
            run = paragraph.add_run(match.group(4))
            run.italic = True
        elif match.group(5):  # plain text
            paragraph.add_run(match.group(5))
