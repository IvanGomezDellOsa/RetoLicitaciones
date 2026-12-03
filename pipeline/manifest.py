"""Etapa `manifest`: tamaño y SHA-256 de cada insumo de data/raw, para fijar la copia de los datos."""
from __future__ import annotations

import hashlib
from pathlib import Path

from .paths import RAW, ROOT, rel, write_json

MANIFEST = ROOT / "data" / "manifest.json"
EXTENSIONS = {".atom", ".pdf", ".zip"}
EXCLUDED_DIRS = {"open-placsp-2.2-win"}  # herramienta de control manual, no es un insumo


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def run(**_: object) -> dict:
    files = sorted(
        p for p in RAW.rglob("*")
        if p.is_file() and p.suffix.lower() in EXTENSIONS and not EXCLUDED_DIRS & set(p.relative_to(RAW).parts)
    )
    entries = [{"path": rel(p), "bytes": p.stat().st_size, "sha256": sha256(p)} for p in files]
    write_json(MANIFEST, {"archivos": entries})
    by_dir: dict[str, int] = {}
    for e in entries:
        d = e["path"].rsplit("/", 1)[0]
        by_dir[d] = by_dir.get(d, 0) + 1
    return {"archivos": len(entries), "por_carpeta": by_dir, "salida": rel(MANIFEST)}
