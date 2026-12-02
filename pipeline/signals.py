"""Etapa `signals`: señales de reglas (CPV y léxico multilingüe) para cada expediente del universo.

Las señales son rasgos para el enrutamiento y para auditar; no deciden solas. Cada una guarda qué regla
disparó y con qué texto, para poder medir el aporte de cada regla y ajustar config/rules.yaml con datos.
"""
from __future__ import annotations

import re
from collections import Counter
from datetime import date

from . import rules
from .amount import universo_path
from .paths import INTERIM, read_json, rel, write_json
from .selection import dia_path


def senales_path(fecha: date):
    return INTERIM / f"senales_{fecha.isoformat()}.json"


def texto(exp: dict) -> str:
    a = exp["actual"]
    partes = [a["titulo"] or ""]
    if a["objeto"] and a["objeto"] != a["titulo"]:
        partes.append(a["objeto"])
    return " | ".join(partes)


def cpvs(exp: dict) -> list[str]:
    a = exp["actual"]
    return sorted(set(a["cpv"]) | {c for l in a["lotes"] for c in l["cpv"]})


class Reglas:
    def __init__(self, cfg: dict):
        c = cfg["cpv"]
        self.nucleo = tuple(c["nucleo"])
        self.falsos = c["falsos_positivos"]
        self.falsos_prefijos = c["falsos_positivos_prefijos"]
        self.perifericos = c["perifericos"]
        lx = cfg["lexico"]
        self.fuertes = {k: re.compile(v, re.I) for k, v in lx["fuertes"].items()}
        self.ambiguas = {k: re.compile(v, re.I) for k, v in lx["ambiguas"].items()}
        self.ia_sigla = re.compile(lx["ia_sigla"])  # sensible a mayúsculas a propósito

    def falso_positivo(self, code: str) -> str | None:
        if code in self.falsos:
            return self.falsos[code]
        return next((v for p, v in self.falsos_prefijos.items() if code.startswith(p)), None)

    def evaluar(self, txt: str, codes: list[str]) -> dict:
        falsos = {c: self.falso_positivo(c) for c in codes if self.falso_positivo(c)}
        nucleo = [c for c in codes if c.startswith(self.nucleo) and c not in falsos]
        perif = {c: v for c in codes for p, v in self.perifericos.items() if c.startswith(p)}
        fuertes = {k: sorted({m.group(0) for m in rx.finditer(txt)}) for k, rx in self.fuertes.items()}
        fuertes = {k: v for k, v in fuertes.items() if v}
        if self.ia_sigla.search(txt):
            fuertes["ia_sigla"] = ["IA"]
        ambiguas = {k: sorted({m.group(0).lower() for m in rx.finditer(txt)}) for k, rx in self.ambiguas.items()}
        ambiguas = {k: v for k, v in ambiguas.items() if v}
        if nucleo or fuertes:
            fuerza = "fuerte"
        elif perif or falsos:
            fuerza = "debil"  # CPV periférico o falso positivo: indicio, no prueba; las ambiguas suman aquí
        else:
            fuerza = "ninguna"  # las palabras ambiguas solas no cuentan
        return {"fuerza": fuerza, "cpv_nucleo": nucleo, "cpv_falso_positivo": falsos, "cpv_periferico": perif,
                "lexico": fuertes, "ambiguas": ambiguas}


def prefiltro_guia(exp: dict, cfg: dict) -> bool:
    """Prefiltro de la guía §8.2, solo como control de regresión."""
    p = cfg["prefiltro_guia"]
    rx = re.compile(r"\b(" + "|".join(re.escape(w) for w in p["palabras"]) + r")\w*", re.I)
    t = texto(exp)
    return any(c.startswith(tuple(p["cpv_prefijos"])) for c in cpvs(exp)) or bool(rx.search(t) or re.search(r"\bIA\b", t))


def run(fecha: date, **_: object) -> dict:
    cfg = rules.load()
    reglas = Reglas(cfg)
    universo = read_json(universo_path(fecha))["expedientes"]
    senales = {e["id"]: reglas.evaluar(texto(e), cpvs(e)) for e in universo}

    aportes = Counter()
    for s in senales.values():
        aportes["cpv_nucleo"] += bool(s["cpv_nucleo"])
        aportes["cpv_falso_positivo"] += bool(s["cpv_falso_positivo"])
        aportes["cpv_periferico"] += bool(s["cpv_periferico"])
        for k in s["lexico"]:
            aportes[f"lexico:{k}"] += 1
        for k in s["ambiguas"]:
            aportes[f"ambigua:{k}"] += 1

    dia = read_json(dia_path(fecha))["expedientes"]
    umbral = read_json(universo_path(fecha))["umbral"]
    pf = [e for e in dia if prefiltro_guia(e, cfg)]
    control = {
        base: {"prefiltro": sum(e["base"] == base for e in pf),
               "prefiltro_lt_umbral": sum(e["base"] == base and (e["actual"]["importes"]["sin_iva"] or 0) > 0
                                          and e["actual"]["importes"]["sin_iva"] < umbral for e in pf)}
        for base in ("643", "1044")
    }
    resumen = {
        "universo": len(universo),
        "fuerza": dict(Counter(s["fuerza"] for s in senales.values())),
        "aportes_por_regla": dict(aportes.most_common()),
        "prefiltro_guia": control,
    }
    write_json(senales_path(fecha), {"fecha": fecha.isoformat(), "resumen": resumen, "senales": senales})
    return resumen | {"salida": rel(senales_path(fecha))}
