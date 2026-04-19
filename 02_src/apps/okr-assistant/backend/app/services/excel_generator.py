"""xlsx export for an OKR contour.

`build_xlsx(contour, artifacts, out_path)` — creates a workbook with three
sheets:
  1. "Дерево OKR"  — иерархия Objective → KR → Initiative
  2. "Таблица"     — плоская KR-таблица для экспорта / печати
  3. "Каденция"    — key-value из cadence-артефакта

`artifacts` передаётся уже загруженным, чтобы export-router не трогал БД внутри
этого модуля.
"""

from __future__ import annotations

import json
import logging
from pathlib import Path
from typing import Any, Iterable

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.worksheet.worksheet import Worksheet

logger = logging.getLogger(__name__)

HEADER_FILL = PatternFill(start_color="EFEFEF", end_color="EFEFEF", fill_type="solid")
HEADER_FONT = Font(bold=True)
OBJECTIVE_FONT = Font(bold=True)
WRAP_ALIGN = Alignment(wrap_text=True, vertical="top")
TITLE_FONT = Font(bold=True, size=14)


def _parse_data(raw: Any) -> dict[str, Any]:
    if isinstance(raw, dict):
        return raw
    if not raw:
        return {}
    try:
        return json.loads(raw)
    except (json.JSONDecodeError, TypeError):
        return {}


def _by_kind(artifacts: Iterable[Any], kind: str) -> list[Any]:
    return [a for a in artifacts if a.kind == kind]


def _children(artifacts: Iterable[Any], parent_id: str) -> list[Any]:
    items = [a for a in artifacts if a.parent_id == parent_id]
    items.sort(key=lambda a: (a.position, a.created_at))
    return items


# ---------------------------------------------------------------------------
# Public entry point
# ---------------------------------------------------------------------------


def build_xlsx(contour: Any, artifacts: list[Any], out_path: Path) -> None:
    """Produce an OKR workbook at `out_path`.

    `contour` — Contour ORM row (attributes: title, level, horizon, phase, status).
    `artifacts` — list of Artifact ORM rows for the contour, any order.
    """
    wb = Workbook()

    # Sheet 1 — tree
    tree_ws = wb.active
    tree_ws.title = "Дерево OKR"
    _build_tree_sheet(tree_ws, contour, artifacts)

    # Sheet 2 — flat table
    table_ws = wb.create_sheet("Таблица")
    _build_table_sheet(table_ws, contour, artifacts)

    # Sheet 3 — cadence
    cadence_ws = wb.create_sheet("Каденция")
    _build_cadence_sheet(cadence_ws, artifacts)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    wb.save(str(out_path))
    logger.info("xlsx built: %s", out_path)


# ---------------------------------------------------------------------------
# Sheets
# ---------------------------------------------------------------------------


def _write_contour_header(ws: Worksheet, contour: Any) -> int:
    """Write contour meta block at the top. Returns next-free row index (1-based)."""
    ws.cell(row=1, column=1, value=contour.title).font = TITLE_FONT
    ws.cell(
        row=2,
        column=1,
        value=f"Уровень: {contour.level}  •  Горизонт: {contour.horizon}  •  Фаза: {contour.phase}  •  Статус: {contour.status}",
    )
    return 4  # skip one blank row


def _build_tree_sheet(ws: Worksheet, contour: Any, artifacts: list[Any]) -> None:
    row = _write_contour_header(ws, contour)

    # Context block
    contexts = _by_kind(artifacts, "context")
    if contexts:
        ctx = _parse_data(contexts[0].data_json)
        ws.cell(row=row, column=1, value="Контекст").font = HEADER_FONT
        row += 1
        ws.cell(row=row, column=1, value="Миссия").font = Font(bold=True)
        ws.cell(row=row, column=2, value=ctx.get("mission", "")).alignment = WRAP_ALIGN
        row += 1
        for label, key in (
            ("Приоритеты", "priorities"),
            ("Ограничения", "constraints"),
            ("Стейкхолдеры", "stakeholders"),
        ):
            ws.cell(row=row, column=1, value=label).font = Font(bold=True)
            value = ctx.get(key) or []
            if isinstance(value, list):
                value = "\n".join(f"• {v}" for v in value)
            ws.cell(row=row, column=2, value=value).alignment = WRAP_ALIGN
            row += 1
        row += 1

    # Header
    headers = ["Элемент", "Владелец", "Обоснование/Описание"]
    for col_idx, title in enumerate(headers, 1):
        cell = ws.cell(row=row, column=col_idx, value=title)
        cell.font = HEADER_FONT
        cell.fill = HEADER_FILL
    row += 1

    objectives = _by_kind(artifacts, "objective")
    objectives.sort(key=lambda a: (a.position, a.created_at))

    for obj in objectives:
        obj_data = _parse_data(obj.data_json)
        title = obj_data.get("title") or "(без названия)"
        ws.cell(row=row, column=1, value=f"O: {title}").font = OBJECTIVE_FONT
        ws.cell(row=row, column=2, value=obj_data.get("owner", "")).alignment = WRAP_ALIGN
        rationale = obj_data.get("rationale") or obj_data.get("description", "")
        ws.cell(row=row, column=3, value=rationale).alignment = WRAP_ALIGN
        row += 1

        krs = _children(artifacts, obj.id)
        for kr in krs:
            if kr.kind != "key_result":
                continue
            kr_data = _parse_data(kr.data_json)
            label_cell = ws.cell(
                row=row,
                column=1,
                value=f"   ├─ KR: {kr_data.get('formulation', '')}",
            )
            label_cell.alignment = Alignment(
                wrap_text=True, vertical="top", indent=1
            )
            ws.cell(row=row, column=2, value=kr_data.get("owner", "")).alignment = WRAP_ALIGN
            desc = (
                f"{kr_data.get('baseline', '')} → {kr_data.get('target', '')}"
                f" {kr_data.get('unit', '')}".strip()
            )
            metric = kr_data.get("metric_type", "")
            source = kr_data.get("data_source", "")
            tail = []
            if metric:
                tail.append(f"тип: {metric}")
            if source:
                tail.append(f"источник: {source}")
            full_desc = desc + ("\n" + " • ".join(tail) if tail else "")
            ws.cell(row=row, column=3, value=full_desc).alignment = WRAP_ALIGN
            row += 1

            inits = _children(artifacts, kr.id)
            for init in inits:
                if init.kind != "initiative":
                    continue
                init_data = _parse_data(init.data_json)
                ws.cell(
                    row=row,
                    column=1,
                    value=f"      └─ Init: {init_data.get('title', '')}",
                ).alignment = Alignment(wrap_text=True, vertical="top", indent=2)
                ws.cell(row=row, column=3, value=init_data.get("description", "")).alignment = WRAP_ALIGN
                row += 1

    # Annotations block
    annotations = _by_kind(artifacts, "annotation")
    if annotations:
        row += 1
        ws.cell(row=row, column=1, value="Аннотации").font = HEADER_FONT
        row += 1
        for a in annotations:
            d = _parse_data(a.data_json)
            ws.cell(row=row, column=1, value="•").alignment = Alignment(vertical="top")
            ws.cell(row=row, column=2, value=d.get("summary", "")).alignment = WRAP_ALIGN
            related = d.get("related_artifact_ids") or []
            if related:
                ws.cell(row=row, column=3, value=", ".join(related)).alignment = WRAP_ALIGN
            row += 1

    # Column widths
    ws.column_dimensions["A"].width = 50
    ws.column_dimensions["B"].width = 25
    ws.column_dimensions["C"].width = 60


def _build_table_sheet(ws: Worksheet, contour: Any, artifacts: list[Any]) -> None:
    row = _write_contour_header(ws, contour)

    headers = [
        "Objective",
        "KR",
        "Статус",
        "Тип метрики",
        "Baseline",
        "Current",
        "Target",
        "Единица",
        "Владелец",
        "Источник данных",
    ]
    for col_idx, title in enumerate(headers, 1):
        cell = ws.cell(row=row, column=col_idx, value=title)
        cell.font = HEADER_FONT
        cell.fill = HEADER_FILL
    row += 1

    status_label = {
        "draft": "Черновик",
        "progress": "В работе",
        "done": "Готово",
        "risk": "Риск",
    }

    objectives = _by_kind(artifacts, "objective")
    objectives.sort(key=lambda a: (a.position, a.created_at))

    for obj in objectives:
        obj_data = _parse_data(obj.data_json)
        obj_title = obj_data.get("title", "")

        krs = [c for c in _children(artifacts, obj.id) if c.kind == "key_result"]
        if not krs:
            cell = ws.cell(row=row, column=1, value=obj_title)
            cell.alignment = WRAP_ALIGN
            row += 1
            continue

        for kr in krs:
            kr_data = _parse_data(kr.data_json)
            status_raw = kr_data.get("status") or ""
            status = status_label.get(status_raw, status_raw)
            current = kr_data.get("current")
            if current is None:
                current = ""
            values = [
                obj_title,
                kr_data.get("formulation", ""),
                status,
                kr_data.get("metric_type", ""),
                kr_data.get("baseline", ""),
                current,
                kr_data.get("target", ""),
                kr_data.get("unit", ""),
                kr_data.get("owner", ""),
                kr_data.get("data_source", ""),
            ]
            for col_idx, v in enumerate(values, 1):
                cell = ws.cell(row=row, column=col_idx, value=v)
                cell.alignment = WRAP_ALIGN
            row += 1

    widths = [35, 45, 14, 14, 14, 14, 14, 12, 20, 25]
    for idx, w in enumerate(widths, 1):
        col_letter = ws.cell(row=1, column=idx).column_letter
        ws.column_dimensions[col_letter].width = w


def _build_cadence_sheet(ws: Worksheet, artifacts: list[Any]) -> None:
    cadences = _by_kind(artifacts, "cadence")
    checkpoints = _by_kind(artifacts, "checkpoint")

    ws.cell(row=1, column=1, value="Каденция").font = TITLE_FONT

    row = 3
    if cadences:
        cadence = _parse_data(cadences[0].data_json)
        pairs = [
            ("Частота", cadence.get("frequency", "")),
            ("Формат", cadence.get("format", "")),
            ("Участники", cadence.get("participants", [])),
            ("Критерии эскалации", cadence.get("escalation_criteria", [])),
        ]

        ws.cell(row=row, column=1, value="Поле").font = HEADER_FONT
        ws.cell(row=row, column=1).fill = HEADER_FILL
        ws.cell(row=row, column=2, value="Значение").font = HEADER_FONT
        ws.cell(row=row, column=2).fill = HEADER_FILL
        row += 1

        for label, val in pairs:
            ws.cell(row=row, column=1, value=label).font = Font(bold=True)
            if isinstance(val, list):
                val = "\n".join(f"• {v}" for v in val)
            ws.cell(row=row, column=2, value=val).alignment = WRAP_ALIGN
            row += 1
    else:
        ws.cell(row=row, column=1, value="Правила каденции не заданы").alignment = WRAP_ALIGN
        row += 1

    if checkpoints:
        row += 1
        ws.cell(row=row, column=1, value="Контрольные точки").font = TITLE_FONT
        row += 2

        headers = ["Когда", "Что", "Кто", "Формат"]
        for col_idx, title in enumerate(headers, 1):
            cell = ws.cell(row=row, column=col_idx, value=title)
            cell.font = HEADER_FONT
            cell.fill = HEADER_FILL
        row += 1

        checkpoints_sorted = sorted(checkpoints, key=lambda a: (a.position, a.created_at))
        for cp in checkpoints_sorted:
            d = _parse_data(cp.data_json)
            who = d.get("who") or []
            if isinstance(who, list):
                who_text = ", ".join(str(x) for x in who)
            else:
                who_text = str(who)
            values = [
                d.get("when", ""),
                d.get("what", ""),
                who_text,
                d.get("format", ""),
            ]
            for col_idx, v in enumerate(values, 1):
                cell = ws.cell(row=row, column=col_idx, value=v)
                cell.alignment = WRAP_ALIGN
            row += 1

    ws.column_dimensions["A"].width = 30
    ws.column_dimensions["B"].width = 45
    ws.column_dimensions["C"].width = 35
    ws.column_dimensions["D"].width = 35
