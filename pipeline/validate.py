"""Etapa `validate`: comprobaciones re-ejecutables de cada extracción de los 4 bloques (data/out/extract/).

La extracción la hace Claude en la sesión (licencia de prototipo, guía §2.2); este validador es lo que hace
auditable ese trabajo. Los fallos van a data/review/validacion.md y nunca se corrigen solos.
"""
from __future__ import annotations

import re
import unicodedata
from datetime import date
from pathlib import Path

from .paths import INTERIM, OUT, REVIEW, read_json, rel, write_json
from .selection import dia_path

EXTRACT = OUT / "extract"
VALIDACION_MD = REVIEW / "validacion.md"
VALIDACION_JSON = OUT / "validacion.json"
PAGINAS = INTERIM / "paginas"
NO_CONSTA = "No consta en el pliego"
BLOQUES = ("que_piden", "cuanto_pagan", "baremo", "cierre")


def normalizar(texto: str) -> str:
    """Compara citas con el texto de la página sin depender de saltos de línea, guiones de corte ni comillas."""
    t = unicodedata.normalize("NFKC", texto).replace("­", "")
    t = re.sub(r"-\s*\n\s*", "", t)  # palabra partida al final de línea
    t = t.translate(str.maketrans({"’": "'", "‘": "'", "´": "'", "“": '"', "”": '"',
                                   "«": '"', "»": '"', "–": "-", "—": "-", "•": " ",
                                   "": " ", " ": " "}))
    return re.sub(r"\s+", " ", t).strip().lower()


def texto_pagina(carpeta: str, doc_dir: str, pagina: int) -> str | None:
    base = PAGINAS / carpeta / doc_dir
    partes = [p.read_text(encoding="utf-8") for p in (base / f"p{pagina:03d}.txt", base / f"p{pagina:03d}.layout.txt") if p.exists()]
    return "\n".join(partes) if partes else None


def fuentes_de(ext: dict) -> list[tuple[str, dict]]:
    out = []
    for bloque in BLOQUES:
        b = ext[bloque]
        out += [(bloque, f) for f in b.get("fuentes", [])]
        if bloque == "baremo":
            for c in b.get("criterios", []):
                out += [(f"baremo.criterio:{c['criterio'][:30]}", f) for f in c.get("fuentes", [])]
            for k in ("formula_precio", "anormalidad"):
                out += [(f"baremo.{k}", f) for f in (b.get(k) or {}).get("fuentes", [])]
    out += [("decision", f) for f in (ext.get("decision") or {}).get("fuentes", [])]
    return out


def citas_en_imagen(ext: dict) -> list[str]:
    """Citas que vienen de una imagen del PDF (fórmulas): no se pueden buscar en el texto extraído."""
    return [f"{f['doc']} p. {f['pagina']}: «{f['cita'][:80]}» (verificada a ojo el {f['verificado_visual']})"
            for _, f in fuentes_de(ext) if f.get("origen") == "imagen" and f.get("verificado_visual")]


def check_citas(ext: dict) -> list[str]:
    fallos = []
    docs = ext["documentos"]
    for bloque, f in fuentes_de(ext):
        if f["doc"] == "feed":
            continue
        if f.get("origen") == "imagen":
            # El texto extraído no contiene la fórmula: se exige haberla comparado a mano con la página renderizada.
            if not f.get("verificado_visual"):
                fallos.append(f"{bloque}: cita en imagen sin verificación visual ({f['doc']} p. {f['pagina']})")
            continue
        if f["doc"] not in docs:
            fallos.append(f"{bloque}: documento «{f['doc']}» no declarado en `documentos`")
            continue
        texto = texto_pagina(ext["carpeta"], docs[f["doc"]], f["pagina"])
        if texto is None:
            fallos.append(f"{bloque}: no existe la página {f['pagina']} de {f['doc']}")
        elif normalizar(f["cita"]) not in normalizar(texto):
            fallos.append(f"{bloque}: la cita no está en {f['doc']} p. {f['pagina']}: «{f['cita'][:80]}»")
    return fallos


def check_esquema(ext: dict) -> list[str]:
    fallos = [f"falta el bloque {b}" for b in BLOQUES if b not in ext]
    if fallos:
        return fallos
    for b in BLOQUES:
        valor = ext[b]
        if not valor.get("fuentes") and b != "baremo" and NO_CONSTA not in str(valor):
            fallos.append(f"{b}: sin fuentes")
    for c in ext["baremo"].get("criterios", []):
        if not c.get("fuentes"):
            fallos.append(f"baremo: criterio «{c['criterio']}» sin fuentes")
    return fallos


def check_iva(cp: dict, tol: float = 1.0) -> list[str]:
    sin, con, tipo = cp.get("sin_iva"), cp.get("con_iva"), str(cp.get("tipo_iva") or "")
    if not isinstance(sin, (int, float)) or not isinstance(con, (int, float)):
        return []
    if "exento" in tipo or "no sujeto" in tipo:
        return [] if abs(con - sin) <= tol else [f"IVA exento pero con IVA {con} ≠ sin IVA {sin}"]
    m = re.match(r"(\d+(?:[.,]\d+)?)\s*%", tipo)
    if not m:
        return [f"tipo de IVA no reconocido: «{tipo}»"]
    esperado = sin * (1 + float(m.group(1).replace(",", ".")) / 100)
    return [] if abs(con - esperado) <= tol else [f"con IVA {con} ≠ sin IVA {sin} × (1 + {m.group(1)} %) = {esperado:.2f}"]


def check_baremo(baremo: dict, pesos_feed: list[float], procedimiento: str) -> list[str]:
    fallos = []
    crit = baremo.get("criterios", [])
    puntos = [c["puntos"] for c in crit if isinstance(c.get("puntos"), (int, float))]
    total = baremo.get("total")
    if crit and isinstance(total, (int, float)) and abs(sum(puntos) - total) > 0.01:
        fallos.append(f"la suma de puntos {sum(puntos)} ≠ total {total}")
    if pesos_feed and puntos and abs(sum(pesos_feed) - sum(puntos)) > 0.5:
        fallos.append(f"la suma de puntos {sum(puntos)} ≠ suma de WeightNumeric del feed {sum(pesos_feed)}")
    jv = sum(c["puntos"] for c in crit if c.get("tipo") == "juicio_valor" and isinstance(c.get("puntos"), (int, float)))
    p = procedimiento.lower()
    if ("159.6" in p or "abreviado" in p or "sumari" in p) and jv > 0:
        fallos.append(f"procedimiento abreviado (159.6) con {jv} puntos de juicio de valor")
    elif "simplificado" in p and total and jv / total > 0.45:
        fallos.append(f"abierto simplificado con juicio de valor {jv}/{total} (> 45 %)")
    elif "simplificado" in p and total and jv / total > 0.25:
        fallos.append(f"aviso: abierto simplificado con juicio de valor {jv}/{total} (> 25 %; solo válido en prestaciones intelectuales)")
    return fallos


def check_cierre(cierre: dict, publicacion: str, comunidad: str) -> list[str]:
    fallos = []
    f = cierre.get("fecha")
    if f and re.fullmatch(r"\d{4}-\d{2}-\d{2}", f) and f <= publicacion:
        fallos.append(f"cierre {f} no posterior a la publicación {publicacion}")
    zona = cierre.get("zona")
    if comunidad == "Canarias" and zona != "Atlantic/Canary":
        fallos.append("expediente canario: comprobar si la hora de cierre es canaria (zona Atlantic/Canary)")
    return fallos


def run(fecha: date, **_: object) -> dict:
    dia = {e["id"]: e for e in read_json(dia_path(fecha))["expedientes"]}
    resultados = []
    for path in sorted(EXTRACT.glob("*.json")):
        ext = read_json(path)
        exp = dia.get(ext["id"])
        a = exp["actual"] if exp else {}
        fallos = check_esquema(ext)
        avisos = list(ext.get("avisos", []))
        if not fallos:
            fallos += check_citas(ext)
            fallos += check_iva(ext["cuanto_pagan"])
            fallos += check_baremo(ext["baremo"], [c["peso"] for c in a.get("criterios", []) if c.get("peso") is not None],
                                   ext.get("procedimiento_pliego", ""))
            fallos += check_cierre(ext["cierre"], fecha.isoformat(), a.get("comunidad", ""))
            sin_pliego, sin_feed = ext["cuanto_pagan"].get("sin_iva"), a.get("importes", {}).get("sin_iva")
            if isinstance(sin_pliego, (int, float)) and sin_feed and abs(sin_pliego - sin_feed) > 0.5:
                avisos.append(f"sin IVA del pliego {sin_pliego} ≠ feed {sin_feed}: manda el pliego")
        resultados.append({"archivo": rel(path), "expediente": ext.get("expediente"), "fallos": fallos, "avisos": avisos,
                           "citas": len(fuentes_de(ext)) if "que_piden" in ext else 0,
                           "verificadas_a_ojo": citas_en_imagen(ext) if "que_piden" in ext else []})
    write_json(VALIDACION_JSON, {"fecha": fecha.isoformat(), "resultados": resultados})
    lines = ["# Validación de las extracciones de los 4 bloques", "",
             "Generado por `pipeline validate`. Un fallo no se corrige solo: se revisa contra el pliego.",
             "Las fórmulas que el PDF trae como imagen no se pueden buscar en el texto extraído: se compararon a mano con la página renderizada y se listan aparte con la fecha. Una cita en imagen sin esa marca cuenta como fallo.", ""]
    for r in resultados:
        estado = "OK" if not r["fallos"] else f"{len(r['fallos'])} fallo(s)"
        lines.append(f"## {r['expediente']} — {estado} ({r['citas']} citas)")
        lines += [f"- Fallo: {x}" for x in r["fallos"]] + [f"- Aviso: {x}" for x in r["avisos"]]
        lines += [f"- Cita en imagen, no comprobable contra el texto: {x}" for x in r["verificadas_a_ojo"]] + [""]
    VALIDACION_MD.write_text("\n".join(lines), encoding="utf-8")
    return {"extracciones": len(resultados), "con_fallos": sum(bool(r["fallos"]) for r in resultados),
            "citas_verificadas_a_ojo": sum(len(r["verificadas_a_ojo"]) for r in resultados),
            "detalle": {r["expediente"]: r["fallos"] for r in resultados if r["fallos"]}, "salida": rel(VALIDACION_MD)}
