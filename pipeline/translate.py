"""Etapa `translate`: título y objeto en inglés para el clasificador (Jev rinde mejor en inglés).

Licencia de prototipo (guía §2.2): la traducción la hizo Claude en la sesión de trabajo y vive en un archivo
versionado, `data/review/translations.json`. En producción, `Translator` sería un servicio de traducción dentro
del pipeline con la misma interfaz. La traducción solo se usa para clasificar: nunca para extraer datos ni citar.
Si falta una traducción, se envía el original y se marca; los textos sin traducir quedan en
`data/review/pendientes_traduccion.json` para completarlos.
"""
from __future__ import annotations

from datetime import date
from typing import Protocol

from .amount import universo_path
from .paths import INTERIM, REVIEW, read_json, rel, write_json

TRANSLATIONS = REVIEW / "translations.json"
PENDIENTES = REVIEW / "pendientes_traduccion.json"


def traducciones_path(fecha: date):
    return INTERIM / f"traducciones_{fecha.isoformat()}.json"


class Translator(Protocol):
    def translate(self, id_: str, titulo: str, objeto: str | None) -> dict | None:
        """Devuelve {"idioma", "title_en", "object_en"} o None si no hay traducción."""


class FileTranslator:
    """Traducciones precalculadas, indexadas por id del expediente y comprobadas contra el texto original."""

    def __init__(self, path=TRANSLATIONS):
        rows = read_json(path) if path.exists() else []
        self.by_id = {r["id"]: r for r in rows}

    def translate(self, id_: str, titulo: str, objeto: str | None) -> dict | None:
        r = self.by_id.get(id_)
        if r is None or r["original"]["titulo"] != titulo:
            return None  # sin traducción o el texto cambió desde que se tradujo
        return {"idioma": r["idioma"], "title_en": r["traduccion"]["titulo"],
                "object_en": r["traduccion"].get("objeto") or r["traduccion"]["titulo"]}


def run(fecha: date, translator: Translator | None = None, **_: object) -> dict:
    translator = translator or FileTranslator()
    universo = read_json(universo_path(fecha))["expedientes"]
    salida, pendientes = {}, []
    for e in universo:
        a = e["actual"]
        titulo = a["titulo"] or ""
        objeto = a["objeto"] if a["objeto"] and a["objeto"] != titulo else None
        t = translator.translate(e["id"], titulo, objeto)
        if t is None:
            pendientes.append({"id": e["id"], "original": {"titulo": titulo, "objeto": objeto}})
            t = {"idioma": None, "title_en": titulo, "object_en": objeto or titulo}
        salida[e["id"]] = t | {"traducido": t["idioma"] is not None}
    write_json(traducciones_path(fecha), salida)
    write_json(PENDIENTES, pendientes)
    idiomas = {}
    for t in salida.values():
        idiomas[t["idioma"] or "sin_traducir"] = idiomas.get(t["idioma"] or "sin_traducir", 0) + 1
    return {"universo": len(universo), "traducidos": len(universo) - len(pendientes), "pendientes": len(pendientes),
            "idiomas": idiomas, "salida": rel(traducciones_path(fecha))}
