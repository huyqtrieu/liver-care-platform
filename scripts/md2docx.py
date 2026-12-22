#!/usr/bin/env python3
"""Convert a focused subset of Markdown to a .docx (for BRD/SRS handover).

Usage:
    .venv/bin/python scripts/md2docx.py docs/01-requirements/BRD.md docs/01-requirements/BRD.docx

Supports: ATX headings (#..####), paragraphs, bullet/numbered lists (one nesting
level), pipe tables, horizontal rules, blockquotes, and inline **bold** /
*italic* / `code`. Vietnamese is Latin-script so the standard Calibri/Arial
typeface renders the diacritics without extra font wiring.
"""

from __future__ import annotations

import re
import sys

from pathlib import Path

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor

# Brand-adjacent heading colour (matches the app's medical blue #2563EB).
HEADING_COLOR = RGBColor(0x25, 0x63, 0xEB)
BODY_FONT = "Calibri"
MONO_FONT = "Consolas"

INLINE_RE = re.compile(r"(\*\*.+?\*\*|`[^`]+?`|\*[^*]+?\*)")


def add_inline(paragraph, text: str) -> None:
    """Append runs for **bold**, `code` and *italic* spans."""
    for token in INLINE_RE.split(text):
        if not token:
            continue
        if token.startswith("**") and token.endswith("**") and len(token) >= 4:
            run = paragraph.add_run(token[2:-2])
            run.bold = True
        elif token.startswith("`") and token.endswith("`") and len(token) >= 2:
            run = paragraph.add_run(token[1:-1])
            run.font.name = MONO_FONT
            run.font.size = Pt(9.5)
        elif token.startswith("*") and token.endswith("*") and len(token) >= 2:
            run = paragraph.add_run(token[1:-1])
            run.italic = True
        else:
            paragraph.add_run(token)
    return paragraph


def configure_document(doc: Document) -> Document:
    normal = doc.styles["Normal"]
    normal.font.name = BODY_FONT
    normal.font.size = Pt(11)
    # Keep the heading font Latin too so Vietnamese renders consistently.
    for name, size in (("Heading 1", 20), ("Heading 2", 15), ("Heading 3", 12.5), ("Heading 4", 11)):
        style = doc.styles[name]
        style.font.name = BODY_FONT
        style.font.size = Pt(size)
        style.font.color.rgb = HEADING_COLOR
        style.font.bold = True
    for section in doc.sections:
        section.left_margin = section.right_margin = Pt(72)  # 1 inch
        section.top_margin = section.bottom_margin = Pt(72)
    return doc


def is_table_separator(line: str) -> bool:
    s = line.strip().replace("|", "").replace(":", "").replace(" ", "")
    return bool(s) and set(s) <= {"-"}


def split_cells(line: str) -> list[str]:
    s = line.strip()
    if s.startswith("|"):
        s = s[1:]
    if s.endswith("|"):
        s = s[:-1]
    return [c.strip() for c in s.split("|")]


def add_table(doc: Document, block: list[str]) -> None:
    header = split_cells(block[0])
    rows = [split_cells(line) for line in block[2:]]
    ncols = len(header)
    table = doc.add_table(rows=1, cols=ncols)
    table.style = "Table Grid"
    for j, cell_text in enumerate(header):
        cell = table.rows[0].cells[j]
        cell.paragraphs[0].text = ""
        run = cell.paragraphs[0].add_run(cell_text)
        run.bold = True
        run.font.name = BODY_FONT
        run.font.size = Pt(10.5)
    for row in rows:
        cells = table.add_row().cells
        for j in range(ncols):
            cells[j].paragraphs[0].text = ""
            add_inline(cells[j].paragraphs[0], row[j] if j < len(row) else "")
            for r in cells[j].paragraphs[0].runs:
                r.font.size = Pt(10.5)
    doc.add_paragraph()


LIST_RE = re.compile(r"^(\s*)([-*+]|\d+[.)])\s+(.*)$")
HEADING_RE = re.compile(r"^(#{1,6})\s+(.*)$")
RULE_RE = re.compile(r"^(-{3,}|\*{3,}|_{3,})$")
IMAGE_RE = re.compile(r"^!\[([^\]]*)\]\(([^)\s]+)\)$")


def add_image(doc: Document, alt: str, path: Path) -> None:
    """Insert a centred picture (max page width) with an italic caption."""
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run()
    run.add_picture(str(path), width=Inches(6.4))
    if alt:
        cap = doc.add_paragraph()
        cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
        cap_run = cap.add_run(alt)
        cap_run.italic = True
        cap_run.font.size = Pt(9.5)
        cap_run.font.color.rgb = RGBColor(0x5F, 0x6B, 0x80)


def convert(md_path: str, docx_path: str) -> None:
    md_dir = Path(md_path).resolve().parent
    with open(md_path, encoding="utf-8") as f:
        lines = f.read().splitlines()

    doc = configure_document(Document())
    i = 0
    n = len(lines)
    while i < n:
        line = lines[i]
        stripped = line.strip()

        if not stripped:
            i += 1
            continue

        # Embedded image: ![caption](relative-or-absolute.png)
        image = IMAGE_RE.match(stripped)
        if image:
            img_path = Path(image.group(2))
            if not img_path.is_absolute():
                img_path = md_dir / img_path
            if img_path.is_file():
                add_image(doc, image.group(1), img_path)
            else:
                p = doc.add_paragraph()
                p.add_run(f"[thiếu hình: {image.group(2)}]").italic = True
            i += 1
            continue

        # Pipe table: header line followed by a |---| separator.
        if stripped.startswith("|") and i + 1 < n and is_table_separator(lines[i + 1]):
            block = [lines[i]]
            j = i + 1
            while j < n and lines[j].strip().startswith("|"):
                block.append(lines[j])
                j += 1
            add_table(doc, block)
            i = j
            continue

        heading = HEADING_RE.match(stripped)
        if heading:
            level = min(len(heading.group(1)), 4)
            p = doc.add_heading("", level=level)
            add_inline(p, heading.group(2))
            i += 1
            continue

        if RULE_RE.match(stripped):
            doc.add_paragraph("")
            i += 1
            continue

        if stripped.startswith(">"):
            p = doc.add_paragraph()
            p.paragraph_format.left_indent = Pt(18)
            add_inline(p, stripped.lstrip("> ").strip()).italic = False
            for run in p.runs:
                run.font.color.rgb = RGBColor(0x5F, 0x6B, 0x80)
            i += 1
            continue

        if LIST_RE.match(line):
            items = []
            while i < n and LIST_RE.match(lines[i]):
                items.append(lines[i])
                i += 1
            for item in items:
                m = LIST_RE.match(item)
                indent = len(m.group(1))
                is_bullet = m.group(2) in ("-", "*", "+")
                level = min(indent // 2, 2)
                style = "List Bullet" if is_bullet else "List Number"
                if level:
                    style += f" {level + 1}"
                p = doc.add_paragraph(style=style)
                add_inline(p, m.group(3))
            continue

        p = doc.add_paragraph()
        add_inline(p, stripped)
        i += 1

    doc.save(docx_path)


if __name__ == "__main__":
    if len(sys.argv) != 3:
        print("usage: md2docx.py <input.md> <output.docx>", file=sys.stderr)
        sys.exit(2)
    convert(sys.argv[1], sys.argv[2])
    print(f"wrote {sys.argv[2]}")
