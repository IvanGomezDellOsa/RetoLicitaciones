"""Etapa `amount`: estado de importe, banderas de frontera y universo de clasificación.

Criterio (decisión D4): presupuesto base de licitación sin IVA < umbral. Se publican siempre las tres cifras
(sin IVA, con IVA, valor estimado) y se marca lo que cruza el umbral por otra vía, sin excluirlo.
"""
from __future__ import annotations

from collections import Counter
from datetime import date

from . import rules
from .paths import INTERIM, read_json, rel, write_json
from .selection import dia_path

LT, GE, SIN = "lt_umbral", "ge_umbral", "sin_importe"


def universo_path(fecha: date):
    return INTERIM / f"universo_{fecha.isoformat()}.json"


def evaluar(importes: dict, lotes: list[dict], umbral: float, cerca_factor: float, iva: float) -> dict:
    sin, con, est = importes["sin_iva"], importes["con_iva"], importes["estimado"]
    estado = SIN if not sin else LT if sin < umbral else GE
    banderas = []
    if estado == LT:
        if con is not None and con >= umbral:
            banderas.append("cruza_con_iva")
        if est is not None and est >= umbral:
            banderas.append("cruza_valor_estimado")
        con_ref = con if con is not None else sin * (1 + iva)
        if umbral * cerca_factor <= con_ref < umbral:
            banderas.append("cerca_umbral_con_iva")
    if sin and sin < 1:
        banderas.append("importe_simbolico")  # concesiones y enajenaciones con 0,01 € de presupuesto
    if estado == GE and any(l["sin_iva"] and l["sin_iva"] < umbral for l in lotes):
        banderas.append("lote_bajo_umbral")
    if sin and con is None:
        banderas.append("iva_no_informado")
    if sin and con is not None and abs(con - sin) < 0.005:
        banderas.append("iva_igual_sin_iva")  # exento o no sujeto (p. ej. prestación en el extranjero)
    return {"estado": estado, "banderas": banderas}


def en_universo(importe: dict) -> bool:
    return importe["estado"] in (LT, SIN) or "lote_bajo_umbral" in importe["banderas"]


def run(fecha: date, umbral: float | None = None, **_: object) -> dict:
    cfg = rules.load()["importe"]
    umbral = umbral or cfg["umbral"]
    dia = read_json(dia_path(fecha))
    universo, estados, banderas = [], Counter(), Counter()
    for e in dia["expedientes"]:
        e["importe"] = evaluar(e["actual"]["importes"], e["actual"]["lotes"], umbral, cfg["cerca_umbral_factor"], cfg["iva_general"])
        estados[(e["base"], e["importe"]["estado"])] += 1
        if en_universo(e["importe"]):
            banderas.update(e["importe"]["banderas"])
            universo.append(e)
    write_json(universo_path(fecha), {"fecha": fecha.isoformat(), "umbral": umbral, "expedientes": universo})
    return {
        "umbral": umbral,
        "estados_del_dia": {f"{b}:{s}": n for (b, s), n in sorted(estados.items())},
        "universo": len(universo),
        "banderas_en_universo": dict(banderas.most_common()),
        "salida": rel(universo_path(fecha)),
    }
