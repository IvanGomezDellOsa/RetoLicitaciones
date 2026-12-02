"""Rutas del repositorio. Todo se expresa relativo a la raíz para que logs y salidas no dependan de la máquina."""
from __future__ import annotations

import gzip
import json
from pathlib import Path
from typing import Any, Iterable, Iterator

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
INTERIM = ROOT / "data" / "interim"
OUT = ROOT / "data" / "out"
REVIEW = ROOT / "data" / "review"
CONFIG = ROOT / "config"

# Conjuntos de PLACSP que se ingieren: código de sindicación -> carpeta en data/raw.
FEEDS: dict[str, str] = {
    "643": "licitacionesPerfilesContratanteCompleto3_202611",
    "1044": "PlataformasAgregadasSinMenores_202611",
}


def rel(path: Path) -> str:
    """Ruta relativa a la raíz con barras normales (para logs, manifiestos y JSON)."""
    return path.resolve().relative_to(ROOT).as_posix()


def write_json(path: Path, data: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=1, default=str), encoding="utf-8")
    tmp.replace(path)


def read_json(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def write_jsonl_gz(path: Path, rows: Iterable[dict]) -> int:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    n = 0
    with gzip.open(tmp, "wt", encoding="utf-8") as fh:
        for row in rows:
            fh.write(json.dumps(row, ensure_ascii=False, default=str) + "\n")
            n += 1
    tmp.replace(path)
    return n


def read_jsonl_gz(path: Path) -> Iterator[dict]:
    with gzip.open(path, "rt", encoding="utf-8") as fh:
        for line in fh:
            yield json.loads(line)
