"""Etapa `select`: fecha canónica de publicación y expedientes del día.

Regla (guía §4.1): fecha de publicación = mínima `IssueDate` de los avisos `DOC_CN` de todas las versiones del
expediente y de todos los medios (perfil, DOUE, BOE, boletines). Clave del expediente: `entry/id`, estable por
licitación; la clave de la guía, (ContractFolderID, órgano), se calcula solo como control porque parte una
licitación en dos cuando se corrige el número de expediente o el NIF.
"""
from __future__ import annotations

from collections import Counter, defaultdict
from datetime import date
from typing import Iterable

from .ingest import EXPEDIENTES
from .paths import INTERIM, read_jsonl_gz, rel, write_json


def dia_path(fecha: date):
    return INTERIM / f"dia_{fecha.isoformat()}.json"


def fecha_publicacion(exp: dict, solo_perfil: bool = False) -> str | None:
    fechas = [a["fecha"] for a in exp["avisos"]
              if a["tipo"] == "DOC_CN" and (not solo_perfil or "perfil" in (a["medio"] or "").lower())]
    return min(fechas) if fechas else None


def control_counts(expedientes: Iterable[dict], fecha: date) -> dict:
    """Conteos del día con la regla canónica y con las variantes descartadas de la guía §8.1."""
    dia = fecha.isoformat()
    por_base: dict[str, dict] = defaultdict(lambda: {"canonica": 0, "solo_perfil": 0, "procedimientos": Counter()})
    grupos: dict[str, dict[str, dict[tuple, list]]] = defaultdict(lambda: {"exp_org": defaultdict(list), "exp": defaultdict(list)})
    for e in expedientes:
        b = por_base[e["base"]]
        if fecha_publicacion(e) == dia:
            b["canonica"] += 1
            b["procedimientos"][e["actual"]["procedimiento"]["codigo"]] += 1
        if fecha_publicacion(e, solo_perfil=True) == dia:
            b["solo_perfil"] += 1
        for v in e["versiones"]:
            folder = (v["expediente"] or "").strip()
            grupos[e["base"]]["exp_org"][(folder, v["organo_clave"])].append(v)
            grupos[e["base"]]["exp"][(folder,)].append(v)

    def first_cn(versions: list[dict]) -> str | None:
        fechas = [f for v in versions for f in v["doc_cn"]]
        return min(fechas) if fechas else None

    out = {}
    for base, b in sorted(por_base.items()):
        g = grupos[base]
        out[base] = {
            "canonica_entry_id": b["canonica"],
            "canonica_expediente_organo": sum(1 for vs in g["exp_org"].values() if first_cn(vs) == dia),
            "solo_ultima_version": sum(1 for vs in g["exp_org"].values()
                                       if first_cn([max(vs, key=lambda v: v["updated"] or "")]) == dia),
            "solo_expediente": sum(1 for vs in g["exp"].values() if first_cn(vs) == dia),
            "contiene_doc_cn_del_dia": sum(1 for vs in g["exp_org"].values() if any(dia in v["doc_cn"] for v in vs)),
            "canonica_solo_perfil": b["solo_perfil"],
            "procedimientos": dict(b["procedimientos"].most_common()),
        }
    out["union"] = {"canonica_entry_id": sum(v["canonica_entry_id"] for v in out.values())}
    return out


def run(fecha: date, **_: object) -> dict:
    dia = fecha.isoformat()
    expedientes = list(read_jsonl_gz(EXPEDIENTES))
    seleccion = []
    for e in expedientes:
        if fecha_publicacion(e) == dia:
            e["fecha_publicacion"] = dia
            e["fecha_publicacion_solo_perfil"] = fecha_publicacion(e, solo_perfil=True)
            seleccion.append(e)
    seleccion.sort(key=lambda e: (e["base"] != "643", e["id"]))
    control = control_counts(expedientes, fecha)
    write_json(dia_path(fecha), {"fecha": dia, "control": control, "expedientes": seleccion})
    return {"fecha": dia, "control": control, "salida": rel(dia_path(fecha))}
