"""Etapa `prepare`: texto por página, limpieza de bandas de firma, secciones y páginas a PNG.

- Texto por página con PyMuPDF (`pNNN.txt`) y, si está instalado, `pdftotext -layout` (`pNNN.layout.txt`),
  que conserva mejor las columnas de las tablas de importes y baremos.
- Se quitan las líneas de firma electrónica y código seguro de verificación que los portales intercalan en
  cada página (cortan tablas por la mitad). Se cuentan, no se ocultan.
- Se renderizan a PNG las páginas de criterios y anormalidad y las que tienen imágenes y hablan de puntos o
  fórmulas: la fórmula del precio a veces está pegada como imagen (trampa 6.3, ICUB p. 21).
- Una página con muy poco texto e imágenes queda marcada como posible escaneado (OCR solo si hace falta).
"""
from __future__ import annotations

import re
import shutil
import subprocess
from datetime import date
from pathlib import Path

import pymupdf

from .docs import DOCS_MANIFEST
from .paths import INTERIM, ROOT, read_json, rel, write_json

PAGINAS = INTERIM / "paginas"
PREPARACION = INTERIM / "preparacion.json"
POCO_TEXTO = 200  # caracteres

FIRMA = re.compile(
    r"(c[oó]digo seguro de verificaci[oó]n|codi segur de verificaci[oó]|\bCSV\b|firmado (electr[oó]nicamente )?por|"
    r"signat (electr[oò]nicament )?per|documento firmado|document signat|verificable en|verificar (este|la) documento|"
    r"puede verificar|pot verificar|autenticidad de (este|el) documento|se puede comprobar con|FIRMANTE - FECHA|CN=|Und\. reg|"
    r"^\s*[0-9A-Z]{20,}\s*$|validaci[oó]n del documento|sede electr[oó]nica.*verifica|"
    r"^\s*p[aàá](gina|xina)\s*:?\s*\d+\s*(de|/)\s*\d+\s*$|fecha de firma|data de signatura|"
    r"[0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12})", re.I)

SECCIONES = {
    "criterios": r"criterios? de (adjudicaci[oó]n|valoraci[oó]n)|criteris d.adjudicaci[oó]|criteris de valoraci[oó]|adjudikazio[- ]irizpide|esleitze[- ]irizpide",
    "anormalidad": r"anormalmente bajas?|baja temeraria|desproporcionad|anormalment baix|anormalmente baix|neurriz kanpo",
    "cuadro_resumen": r"cuadro (resumen|de caracter[ií]sticas)|quadre (resum|de caracter[ií]stiques)|car[aá]tula|anexo i\b|annex i\b",
    "pago": r"forma de pago|abono del precio|pago del precio|abonament|forma de pagament|r[eé]gimen de pagos|facturaci[oó]n",
    "presentacion": r"plazo de presentaci[oó]n|presentaci[oó]n de (las )?(ofertas|proposiciones)|termini de presentaci[oó]|presentaci[oó] d.ofertes|lugar de presentaci[oó]n",
    "duracion": r"duraci[oó]n|durada|plazo de ejecuci[oó]n|termini d.execuci[oó]|pr[oò]rrog",
    "presupuesto": r"presupuesto base|pressupost base|valor estimado|valor estimat|orzamento base",
}
SECCIONES_RX = {k: re.compile(v, re.I) for k, v in SECCIONES.items()}
FORMULA_RX = re.compile(r"f[oó]rmula|puntuaci[oó]|punts|puntos|\bP\s*=|\bPi\b|oferta m[aá]s baja|millor oferta", re.I)


def limpiar(texto: str) -> tuple[str, int]:
    lineas = texto.splitlines()
    keep = [l for l in lineas if not FIRMA.search(l)]
    return "\n".join(keep), len(lineas) - len(keep)


def layout_por_pagina(pdf: Path) -> list[str] | None:
    exe = shutil.which("pdftotext")
    if not exe:
        return None
    r = subprocess.run([exe, "-layout", "-enc", "UTF-8", str(pdf), "-"], capture_output=True, timeout=300)
    if r.returncode != 0:
        return None
    return r.stdout.decode("utf-8", errors="replace").split("\f")


def preparar_pdf(pdf: Path, destino: Path) -> dict:
    destino.mkdir(parents=True, exist_ok=True)
    doc = pymupdf.open(pdf)
    layout = layout_por_pagina(pdf)
    paginas = []
    for i, page in enumerate(doc, 1):
        texto, quitadas = limpiar(page.get_text("text", sort=True))
        (destino / f"p{i:03d}.txt").write_text(texto, encoding="utf-8")
        if layout and i - 1 < len(layout):
            (destino / f"p{i:03d}.layout.txt").write_text(limpiar(layout[i - 1])[0], encoding="utf-8")
        secciones = [k for k, rx in SECCIONES_RX.items() if rx.search(texto)]
        imagenes = len(page.get_images())
        png = None
        if {"criterios", "anormalidad"} & set(secciones) or (imagenes and FORMULA_RX.search(texto)):
            png = destino / f"p{i:03d}.png"
            if not png.exists():
                page.get_pixmap(dpi=110).save(png)
        paginas.append({"pagina": i, "caracteres": len(texto.strip()), "lineas_firma_quitadas": quitadas,
                        "secciones": secciones, "imagenes": imagenes, "png": rel(png) if png else None,
                        "posible_escaneado": len(texto.strip()) < POCO_TEXTO and imagenes > 0})
    return {"paginas": len(doc), "detalle": paginas}


def run(**_: object) -> dict:
    docs = read_json(DOCS_MANIFEST)["documentos"]
    salida, avisos = [], []
    for d in docs:
        if d.get("estado") != "ok":
            continue
        fuentes = [ROOT / d["archivo"]] if d["formato"] == "pdf" else [ROOT / x for x in d.get("extraidos", []) if x.lower().endswith(".pdf")]
        if not fuentes:
            salida.append({"carpeta": d["carpeta"], "archivo": d["archivo"], "tipo": d["tipo"], "omitido": f"formato {d['formato']}"})
            continue
        for pdf in fuentes:
            destino = PAGINAS / d["carpeta"] / pdf.stem
            try:
                info = preparar_pdf(pdf, destino)
            except (RuntimeError, ValueError) as exc:
                avisos.append(f"No se pudo extraer ({rel(pdf)}): {exc}")
                continue
            escaneadas = [p["pagina"] for p in info["detalle"] if p["posible_escaneado"]]
            if escaneadas:
                avisos.append(f"{rel(pdf)}: páginas con poco texto e imágenes {escaneadas}")
            salida.append({"carpeta": d["carpeta"], "expediente": d["expediente"], "tipo": d["tipo"], "archivo": rel(pdf),
                           "texto": rel(destino), "paginas": info["paginas"],
                           "secciones": {k: [p["pagina"] for p in info["detalle"] if k in p["secciones"]] for k in SECCIONES},
                           "png": [p["pagina"] for p in info["detalle"] if p["png"]],
                           "posible_escaneado": escaneadas, "detalle": info["detalle"]})
    write_json(PREPARACION, {"documentos": salida, "avisos": avisos})
    return {"documentos": len(salida), "pdf_procesados": sum("paginas" in s for s in salida),
            "paginas": sum(s.get("paginas", 0) for s in salida), "png": sum(len(s.get("png", [])) for s in salida),
            "omitidos": [f"{s['archivo']} ({s['omitido']})" for s in salida if "omitido" in s],
            "avisos": avisos, "salida": rel(PREPARACION)}
