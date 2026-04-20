from __future__ import annotations

from pathlib import Path

from fastapi import APIRouter, HTTPException

from app.services.manifest import Domain
from app.services.registry import list_domains
from app.settings import settings

router = APIRouter(prefix="/api", tags=["domains"])


def get_domains() -> list[Domain]:
    return list_domains(Path(settings.APP_DATA_DIR), settings.WORKSPACE_ROOTS)


def _manifest_path(domain: Domain) -> Path:
    """Resolve the filesystem path of the manifest for this domain."""
    if domain.paths:
        primary = Path(domain.paths[0].path)
        return primary / ".cowork" / "manifest.json"
    return Path(settings.APP_DATA_DIR) / "domains" / domain.id / "manifest.json"


def _is_safe_manifest_path(path: Path, app_data_dir: Path, workspace_roots: list[str]) -> bool:
    """
    Validate that `path` matches one of the two sanctioned manifest templates.
    Returns True only for:
      - <workspace_root>/.../.cowork/manifest.json  (folder-attached)
      - <app_data_dir>/domains/<id>/manifest.json   (config-only)
    Any other shape returns False.
    """
    p = path.resolve()
    if p.name != "manifest.json":
        return False

    # Template A: inside a workspace root, last two path parts are ".cowork/manifest.json"
    for root in workspace_roots:
        try:
            root_resolved = Path(root).resolve()
        except (OSError, ValueError):
            continue
        try:
            rel = p.relative_to(root_resolved)
        except ValueError:
            continue
        parts = rel.parts
        if len(parts) >= 2 and parts[-1] == "manifest.json" and parts[-2] == ".cowork":
            return True

    # Template B: <app_data_dir>/domains/<id>/manifest.json (exactly 3 parts deep)
    try:
        app_data_resolved = app_data_dir.resolve()
        rel = p.relative_to(app_data_resolved)
        parts = rel.parts
        if len(parts) == 3 and parts[0] == "domains" and parts[2] == "manifest.json":
            return True
    except (ValueError, OSError):
        pass

    return False


@router.get("/domains", response_model=list[Domain])
def list_domains_endpoint() -> list[Domain]:
    return get_domains()


@router.delete("/domains/{domain_id}")
def delete_domain(domain_id: str) -> dict[str, bool]:
    domain = next((d for d in get_domains() if d.id == domain_id), None)
    if domain is None:
        # Also look among sub-domains (they aren't top-level in the tree but have manifests on disk).
        # For Inc 3 we only delete top-level domains — sub-domain deletion API surface comes later.
        raise HTTPException(status_code=404, detail=f"Domain '{domain_id}' not found")

    manifest = _manifest_path(domain)
    app_data_dir = Path(settings.APP_DATA_DIR)
    if not _is_safe_manifest_path(manifest, app_data_dir, settings.WORKSPACE_ROOTS):
        raise HTTPException(status_code=400, detail=f"Refusing to delete unsafe path: {manifest}")
    if not manifest.exists():
        raise HTTPException(status_code=404, detail=f"Manifest file missing: {manifest}")

    manifest.unlink()
    return {"ok": True}
