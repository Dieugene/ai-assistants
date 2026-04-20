from __future__ import annotations

import logging
from pathlib import Path

from app.services.manifest import Domain, SubDomain, read_manifest

logger = logging.getLogger(__name__)

_MANIFEST_NAME = "manifest.json"
_COWORK_DIR = ".cowork"


def scan_config_only(app_data_dir: Path) -> list[Domain]:
    """Scan <app_data_dir>/domains/<id>/manifest.json."""
    domains_dir = app_data_dir / "domains"
    if not domains_dir.exists():
        return []
    results: list[Domain] = []
    for sub in sorted(domains_dir.iterdir()):
        if not sub.is_dir():
            continue
        manifest_file = sub / _MANIFEST_NAME
        if not manifest_file.exists():
            continue
        d = read_manifest(manifest_file)
        if d is not None:
            results.append(d)
        else:
            logger.warning("skipped malformed manifest: %s", manifest_file)
    return results


def scan_folder_attached(workspace_roots: list[str]) -> list[Domain]:
    """Recursively scan each workspace root for any <dir>/.cowork/manifest.json."""
    results: list[Domain] = []
    for root_str in workspace_roots:
        root = Path(root_str)
        if not root.exists():
            continue
        for manifest_file in root.rglob(f"{_COWORK_DIR}/{_MANIFEST_NAME}"):
            d = read_manifest(manifest_file)
            if d is not None:
                results.append(d)
            else:
                logger.warning("skipped malformed manifest: %s", manifest_file)
    return results


def assemble_tree(domains: list[Domain]) -> list[Domain]:
    """
    Given flat domains (some with parent_id), return top-level (parent_id is None)
    with `children` populated as SubDomain objects from their sub-domain manifests.
    """
    by_parent: dict[str | None, list[Domain]] = {}
    for d in domains:
        by_parent.setdefault(d.parent_id, []).append(d)

    top = sorted(by_parent.get(None, []), key=lambda d: d.order)
    for parent in top:
        kids = sorted(by_parent.get(parent.id, []), key=lambda d: d.order)
        parent.children = [
            SubDomain(
                id=c.id,
                name=c.name,
                continuity=c.continuity,
                session=(c.sessions[0] if c.sessions else None),
                branch=None,
                paths=c.paths,
                github=c.github,
            )
            for c in kids
        ]
    return top


def list_domains(app_data_dir: Path, workspace_roots: list[str]) -> list[Domain]:
    """Public entrypoint: scan both sources, dedupe by id, build tree."""
    flat = scan_config_only(app_data_dir) + scan_folder_attached(workspace_roots)
    seen: dict[str, Domain] = {}
    for d in flat:
        if d.id not in seen:
            seen[d.id] = d
        else:
            logger.warning("duplicate domain id %s — keeping first", d.id)
    return assemble_tree(list(seen.values()))
