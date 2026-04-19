from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path

from app.services.config_loader import CoworkConfig


class UnsafePathError(ValueError):
    pass


def assert_path_allowed(path: str, cfg: CoworkConfig) -> Path:
    """
    Raise UnsafePathError if the path:
      - does not exist
      - is not a directory
      - is not a descendant of any of cfg.workspaces
    Returns the resolved Path.
    """
    p = Path(path).resolve()
    if not p.exists():
        raise UnsafePathError(f"Path does not exist: {p}")
    if not p.is_dir():
        raise UnsafePathError(f"Path is not a directory: {p}")
    roots = [Path(w).resolve() for w in cfg.workspaces]
    if not any(_is_relative_to(p, r) for r in roots):
        raise UnsafePathError(f"Path is outside of configured workspaces: {p}")
    return p


def _is_relative_to(child: Path, parent: Path) -> bool:
    try:
        child.relative_to(parent)
        return True
    except ValueError:
        return False


def open_folder(path: Path) -> None:
    """Open the folder in the OS file manager."""
    if sys.platform.startswith("win"):
        os.startfile(str(path))
    elif sys.platform == "darwin":
        subprocess.Popen(["open", str(path)])
    else:
        subprocess.Popen(["xdg-open", str(path)])
