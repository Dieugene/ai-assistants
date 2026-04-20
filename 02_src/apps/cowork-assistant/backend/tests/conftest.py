from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.services.manifest import Domain, write_manifest
from app.settings import settings


@pytest.fixture
def seed_registry(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    """
    Seed a test registry under tmp_path.
    Usage:
        def test_something(seed_registry, client):
            seed_registry([Domain(id="x", kind="global", name="X", order=10)])
            ...
    After calling, settings.APP_DATA_DIR and settings.WORKSPACE_ROOTS
    are monkeypatched to the tmp_path-backed directories.
    Returns (appdata, workspace) tuple.
    """
    def _seed(domains: list[Domain] | None = None) -> tuple[Path, Path]:
        appdata = tmp_path / "appdata"
        ws = tmp_path / "workspace"
        ws.mkdir(exist_ok=True)

        if domains is None:
            domains = [
                Domain(id="global-assistant", kind="global", name="Global Assistant", order=10),
            ]
        for d in domains:
            if d.paths:
                primary = Path(d.paths[0].path)
                primary.mkdir(parents=True, exist_ok=True)
                write_manifest(primary / ".cowork" / "manifest.json", d)
            else:
                write_manifest(appdata / "domains" / d.id / "manifest.json", d)

        monkeypatch.setattr(settings, "APP_DATA_DIR", str(appdata))
        monkeypatch.setattr(settings, "WORKSPACE_ROOTS", [str(ws)])
        return appdata, ws

    return _seed


@pytest.fixture
def client() -> TestClient:
    return TestClient(app)
