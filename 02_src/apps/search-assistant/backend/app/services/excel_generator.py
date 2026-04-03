from __future__ import annotations

import logging
from pathlib import Path

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill

logger = logging.getLogger(__name__)

HEADER_FILL = PatternFill(start_color="F0F0F0", end_color="F0F0F0", fill_type="solid")
HEADER_FONT = Font(bold=True)
WRAP_ALIGNMENT = Alignment(wrap_text=True, vertical="top")

# Default column configs per search type
COLUMN_CONFIGS = {
    "news": [
        ("section", "Раздел", 25),
        ("title", "Заголовок", 40),
        ("source", "Источник", 20),
        ("date", "Дата публикации", 15),
        ("url", "URL", 30),
        ("summary", "Описание", 60),
    ],
    "events": [
        ("organizer", "Организатор", 25),
        ("event_name", "Мероприятие", 40),
        ("date", "Дата", 15),
        ("location", "Место", 20),
        ("url", "Ссылка", 30),
        ("cost", "Стоимость", 12),
        ("contacts", "Контакты", 20),
        ("agenda_summary", "Описание повестки", 60),
    ],
}


async def generate_excel(
    items: list[dict],
    search_type: str,
    output_dir: Path,
    filename: str = "report.xlsx",
    custom_columns: list[dict] | None = None,
    basis: list[dict] | None = None,
    search_params: dict | None = None,
) -> Path:
    """
    Generate an Excel report from structured search results.

    Args:
        items: List of result dicts.
        search_type: "news", "events", or "research".
        output_dir: Directory to save the file.
        filename: Output filename.
        custom_columns: Optional custom column definitions.
        basis: Optional sources/citations data.
        search_params: Optional search parameters for header.

    Returns:
        Path to the generated file.
    """
    output_dir.mkdir(parents=True, exist_ok=True)
    output_path = output_dir / filename

    wb = Workbook()
    ws = wb.active
    ws.title = "Результаты"

    row_offset = 1

    # Search params header (if provided)
    if search_params:
        ws.merge_cells(start_row=1, start_column=1, end_row=1, end_column=2)
        ws.cell(row=1, column=1, value="Параметры поиска").font = Font(bold=True)
        ws.cell(row=1, column=1).fill = PatternFill(start_color="E8F0FE", end_color="E8F0FE", fill_type="solid")

        param_row = 2
        for key, value in search_params.items():
            ws.cell(row=param_row, column=1, value=key).font = Font(bold=True)
            ws.cell(row=param_row, column=2, value=str(value))
            param_row += 1

        row_offset = param_row + 1

    # Determine columns
    if custom_columns:
        columns = [(c["name"], c.get("title", c["name"]), 25) for c in custom_columns]
    else:
        columns = COLUMN_CONFIGS.get(search_type, [])
        if not columns and items:
            # Auto-detect from first item
            columns = [(k, k, 25) for k in items[0].keys()]

    if not columns:
        logger.warning("No columns defined, generating empty file")
        wb.save(str(output_path))
        return output_path

    # Write headers
    header_row = row_offset
    for col_idx, (_, title, width) in enumerate(columns, 1):
        cell = ws.cell(row=header_row, column=col_idx, value=title)
        cell.font = HEADER_FONT
        cell.fill = HEADER_FILL
        ws.column_dimensions[cell.column_letter].width = width

    # Write data
    for row_idx, item in enumerate(items, header_row + 1):
        for col_idx, (field, _, _) in enumerate(columns, 1):
            value = item.get(field, "")
            cell = ws.cell(row=row_idx, column=col_idx, value=value)
            cell.alignment = WRAP_ALIGNMENT

    # Add basis sheet if provided
    if basis:
        _write_basis_sheet(wb, basis)

    wb.save(str(output_path))
    logger.info("Excel generated: %s (%d items)", output_path, len(items))
    return output_path


def _write_basis_sheet(wb: Workbook, basis: list[dict]) -> None:
    """Write sources/citations to a separate sheet."""
    ws = wb.create_sheet("Источники")

    headers = ["Обоснование", "Источник", "Цитата", "Уверенность", "URL"]
    for col_idx, header in enumerate(headers, 1):
        cell = ws.cell(row=1, column=col_idx, value=header)
        cell.font = HEADER_FONT
        cell.fill = HEADER_FILL

    ws.column_dimensions["A"].width = 40
    ws.column_dimensions["B"].width = 25
    ws.column_dimensions["C"].width = 50
    ws.column_dimensions["D"].width = 12
    ws.column_dimensions["E"].width = 35

    row = 2
    for basis_item in basis:
        reasoning = basis_item.get("reasoning", "")
        confidence = basis_item.get("confidence", "")
        citations = basis_item.get("citations", [])

        if citations:
            for citation in citations:
                excerpts = " | ".join(citation.get("excerpts", []))
                ws.cell(row=row, column=1, value=reasoning).alignment = WRAP_ALIGNMENT
                ws.cell(row=row, column=2, value=citation.get("title", "")).alignment = WRAP_ALIGNMENT
                ws.cell(row=row, column=3, value=excerpts).alignment = WRAP_ALIGNMENT
                ws.cell(row=row, column=4, value=confidence)
                ws.cell(row=row, column=5, value=citation.get("url", ""))
                row += 1
        elif reasoning:
            ws.cell(row=row, column=1, value=reasoning).alignment = WRAP_ALIGNMENT
            ws.cell(row=row, column=2, value="Общий анализ")
            ws.cell(row=row, column=4, value=confidence)
            row += 1
