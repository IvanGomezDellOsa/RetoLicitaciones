"""Etapa `ingest`: todos los .atom de 643 y 1044 -> un registro por expediente (clave `entry/id`).

Un expediente aparece una vez por cada cambio. Se guarda la versión vigente completa (máximo `updated`),
un resumen de cada versión y la unión de todos los avisos (`ValidNoticeInfo`) de todas las versiones:
la fecha de publicación sale de esa historia, no de la última versión (guía §4.1).
"""
from __future__ import annotations

from collections import Counter

from .codice import iter_feed
from .paths import FEEDS, INTERIM, RAW, rel, write_json, write_jsonl_gz

EXPEDIENTES = INTERIM / "expedientes.jsonl.gz"
RESUMEN = INTERIM / "ingest_resumen.json"


def organo_clave(version: dict) -> str:
    """Identificador del órgano para la clave de control (ContractFolderID, órgano) de la guía §4.2."""
    ids = version["organo"]["ids"]
    return ids.get("NIF") or ids.get("DIR3") or ids.get("ID_PLATAFORMA") or (version["organo"]["nombre"] or "").strip().lower()


def run(**_: object) -> dict:
    expedientes: dict[str, dict] = {}
    bajas: dict[str, list[dict]] = {}
    por_archivo: dict[str, dict] = {}

    for base, carpeta in FEEDS.items():
        for path in sorted((RAW / carpeta).glob("*.atom")):
            counts = Counter()
            for kind, item in iter_feed(path):
                counts[kind] += 1
                if kind == "deleted":
                    bajas.setdefault(item["ref"], []).append({"when": item["when"], "tipo": item["tipo"], "archivo": path.name})
                    continue
                v = item["version"]
                exp = expedientes.setdefault(item["id"], {"id": item["id"], "base": base, "versiones": [], "avisos": set(), "actual": None})
                exp["versiones"].append({
                    "updated": v["updated"],
                    "archivo": path.name,
                    "expediente": v["expediente"],
                    "organo_clave": organo_clave(v),
                    "doc_cn": sorted({a["fecha"] for a in v["avisos"] if a["tipo"] == "DOC_CN"}),
                })
                exp["avisos"].update((a["tipo"], a["medio"], a["fecha"]) for a in v["avisos"])
                if exp["actual"] is None or (v["updated"] or "") >= (exp["actual"]["updated"] or ""):
                    exp["actual"] = v
            por_archivo[rel(path)] = dict(counts)

    def records():
        for exp in expedientes.values():
            exp["versiones"].sort(key=lambda x: x["updated"] or "")
            exp["avisos"] = [{"tipo": t, "medio": m, "fecha": f} for t, m, f in sorted(exp["avisos"], key=lambda a: (a[2], a[0] or "", a[1] or ""))]
            exp["bajas"] = bajas.get(exp["id"], [])
            yield exp

    n = write_jsonl_gz(EXPEDIENTES, records())
    por_base = Counter(e["base"] for e in expedientes.values())
    resumen = {
        "expedientes": n,
        "por_base": dict(por_base),
        "versiones": sum(len(e["versiones"]) for e in expedientes.values()),
        "bajas": sum(len(b) for b in bajas.values()),
        "bajas_tipo": dict(Counter(b["tipo"] for bs in bajas.values() for b in bs)),
        "bajas_sin_expediente_en_el_mes": sum(1 for ref in bajas if ref not in expedientes),
        "por_archivo": por_archivo,
    }
    write_json(RESUMEN, resumen)
    return {k: v for k, v in resumen.items() if k != "por_archivo"} | {"salida": rel(EXPEDIENTES)}
