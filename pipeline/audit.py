"""Etapa `audit`: casos frontera de la fecha de publicación (guía §4.1, plan puntos B, D y K).

Todo caso que la regla canónica deja dentro o fuera por un motivo no obvio queda listado con su evidencia,
para que la lista del día sea defendible frente a «la lista real».
"""
from __future__ import annotations

import re
import zipfile
from collections import Counter
from datetime import date

import httpx

from .codice import iter_feed
from .ingest import EXPEDIENTES
from .paths import FEEDS, OUT, RAW, read_jsonl_gz, rel, write_json
from .selection import fecha_publicacion

AUDITORIA = OUT / "auditoria_fechas.json"
BROWSER_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"
ZIP_URL = "https://contrataciondelsectorpublico.gob.es/sindicacion/sindicacion_1044/PlataformasAgregadasSinMenores_{mes}.zip"


def mes_anterior(fecha: date) -> str:
    y, m = (fecha.year, fecha.month - 1) if fecha.month > 1 else (fecha.year - 1, 12)
    return f"{y}{m:02d}"


def zip_mes_anterior(fecha: date) -> tuple[zipfile.ZipFile | None, dict]:
    """ZIP 1044 del mes anterior desde data/raw; si no está, un intento de descarga corto (los feeds piden UA de navegador)."""
    mes = mes_anterior(fecha)
    path = RAW / f"PlataformasAgregadasSinMenores_{mes}.zip"
    info = {"url": ZIP_URL.format(mes=mes), "archivo": rel(path) if path.parent.exists() else None}
    if not path.exists():
        try:
            with httpx.stream("GET", info["url"], headers={"User-Agent": BROWSER_UA}, timeout=httpx.Timeout(20, read=60),
                              follow_redirects=True) as r:
                if r.status_code != 200:
                    return None, info | {"descarga": f"HTTP {r.status_code}"}
                data = r.read()
            if not data.startswith(b"PK"):
                return None, info | {"descarga": f"respuesta que no es ZIP ({len(data)} bytes)"}
            path.write_bytes(data)
            info["descarga"] = f"descargado ahora ({len(data)} bytes)"
        except httpx.HTTPError as exc:
            return None, info | {"descarga": f"falló: {type(exc).__name__}: {exc}"[:300]}
    else:
        info["descarga"] = "ya estaba en data/raw"
    try:
        zf = zipfile.ZipFile(path)
        zf.testzip()
        return zf, info
    except zipfile.BadZipFile as exc:
        return None, info | {"descarga": f"ZIP inválido: {exc}"}


def historia_en_zip(zf: zipfile.ZipFile, ids: set[str]) -> dict[str, list[str]]:
    """Fechas DOC_CN que el ZIP del mes anterior tiene para cada id pedido."""
    found: dict[str, set[str]] = {}
    for name in sorted(n for n in zf.namelist() if n.endswith(".atom")):
        with zf.open(name) as fh:
            for kind, item in iter_feed(fh):
                if kind == "entry" and item["id"] in ids:
                    found.setdefault(item["id"], set()).update(
                        a["fecha"] for a in item["version"]["avisos"] if a["tipo"] == "DOC_CN")
    return {k: sorted(v) for k, v in found.items()}


def resumen_exp(e: dict, **extra) -> dict:
    a = e["actual"]
    return {"id": e["id"], "base": e["base"], "expediente": a["expediente"], "organo": a["organo"]["nombre"],
            "titulo": (a["titulo"] or "")[:160], "estado": a["estado"], "link": a["link"]} | extra


def run(fecha: date, **_: object) -> dict:
    dia = fecha.isoformat()
    expedientes = list(read_jsonl_gz(EXPEDIENTES))
    canon = [e for e in expedientes if fecha_publicacion(e) == dia]
    # Archivos de la última regeneración del feed: los que llevan la fecha más reciente en el nombre y la cabecera.
    ultimo_archivo = {}
    for base, d in FEEDS.items():
        nombres = [p.name for p in (RAW / d).glob("*.atom")]
        fechas = {n: m.group(1) for n in nombres if (m := re.search(r"_(\d{8})_", n))}
        ultima = max(fechas.values())
        ultimo_archivo[base] = sorted(n for n in nombres if fechas.get(n, ultima) == ultima)

    # (1) 1044 con una sola versión en el mes y un único DOC_CN del día: el feed del mes no puede descartar
    # un anuncio anterior. El riesgo real está en Andalucía, que sobrescribe el historial.
    unica = [e for e in canon if e["base"] == "1044" and len(e["versiones"]) == 1
             and {a["fecha"] for a in e["avisos"] if a["tipo"] == "DOC_CN"} == {dia}]
    por_portal = Counter((e["actual"]["link"] or "").split("/")[2] for e in unica)
    andaluces = [e for e in unica if "juntadeandalucia" in (e["actual"]["link"] or "")]
    zf, zip_info = zip_mes_anterior(fecha)
    contraste = None
    if zf is not None:
        canon_1044 = {e["id"]: e for e in canon if e["base"] == "1044"}
        prev = historia_en_zip(zf, set(canon_1044))
        contraste = {
            "canonicos_1044_presentes_en_mes_anterior": len(prev),
            "con_doc_cn_anterior_al_dia": [resumen_exp(canon_1044[k], doc_cn_mes_anterior=v) for k, v in prev.items()
                                           if v and min(v) < dia],
            "andaluces_presentes": [resumen_exp(canon_1044[e["id"]], doc_cn_mes_anterior=prev[e["id"]])
                                    for e in andaluces if e["id"] in prev],
        }

    # (2) Fecha del DOUE frente a la del perfil: cambian de día según el medio que se mire.
    doue_perfil = []
    for e in expedientes:
        a, b = fecha_publicacion(e), fecha_publicacion(e, solo_perfil=True)
        if (a == dia) != (b == dia):
            doue_perfil.append(resumen_exp(e, fecha_todos_los_medios=a, fecha_solo_perfil=b,
                                           sin_iva=e["actual"]["importes"]["sin_iva"],
                                           doc_cn=[x for x in e["avisos"] if x["tipo"] == "DOC_CN"]))

    # (3) Del día con una baja anterior (ANULADA o CERRADA) en el feed.
    con_baja = [resumen_exp(e, bajas=e["bajas"]) for e in canon if e["bajas"]]

    # (4) Rectificadas del día: expedientes anteriores con un DOC_CN re-emitido ese día.
    rect = [e for e in expedientes if any(a["tipo"] == "DOC_CN" and a["fecha"] == dia for a in e["avisos"])
            and (fecha_publicacion(e) or dia) < dia]

    # (5) Diferencia con la copia de los datos de la guía: del día y presentes solo en el último .atom.
    solo_ultimo = [resumen_exp(e, archivo=e["versiones"][0]["archivo"]) for e in canon
                   if all(v["archivo"] in ultimo_archivo[e["base"]] for v in e["versiones"])]

    # (6) Historial sobrescrito detectado: la última versión solo muestra el día, pero una anterior tenía un DOC_CN previo.
    sobrescrito = []
    for e in expedientes:
        ultima = e["versiones"][-1]["doc_cn"]
        if ultima and min(ultima) == dia and (fecha_publicacion(e) or dia) < dia:
            sobrescrito.append(resumen_exp(e, primer_doc_cn=fecha_publicacion(e), doc_cn_ultima_version=ultima,
                                           versiones=len(e["versiones"])))

    out = {
        "fecha": dia,
        "una_version_un_doc_cn_1044": {"total": len(unica), "por_portal": dict(por_portal),
                                       "andaluces": [resumen_exp(e) for e in andaluces],
                                       "zip_mes_anterior": zip_info, "contraste": contraste},
        "doue_vs_perfil": doue_perfil,
        "del_dia_con_baja_previa": con_baja,
        "rectificadas_del_dia": {"por_base": dict(Counter(e["base"] for e in rect)),
                                 "expedientes": [resumen_exp(e, primer_doc_cn=fecha_publicacion(e)) for e in rect]},
        "solo_en_ultimo_atom": {"ultimo_archivo": ultimo_archivo, "expedientes": solo_ultimo},
        "historial_sobrescrito": sobrescrito,
    }
    write_json(AUDITORIA, out)
    return {
        "una_version_un_doc_cn_1044": len(unica), "andaluces": len(andaluces), "zip_mes_anterior": zip_info,
        "contraste_mes_anterior": None if contraste is None else {
            "presentes": contraste["canonicos_1044_presentes_en_mes_anterior"],
            "con_doc_cn_anterior": len(contraste["con_doc_cn_anterior_al_dia"]),
            "andaluces_presentes": len(contraste["andaluces_presentes"])},
        "doue_vs_perfil": len(doue_perfil), "del_dia_con_baja_previa": len(con_baja),
        "rectificadas_del_dia": out["rectificadas_del_dia"]["por_base"],
        "solo_en_ultimo_atom": [x["expediente"] for x in solo_ultimo],
        "historial_sobrescrito": len(sobrescrito), "salida": rel(AUDITORIA),
    }
