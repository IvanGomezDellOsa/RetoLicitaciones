"""Etapa `crosscheck`: cruces de completitud con fuentes oficiales distintas de PLACSP y auditoría unificada.

Cada fuente se descarga una vez a data/raw/cruces/ (no versionado) y se compara con la misma regla de fecha:
- Cataluña: Socrata (ybgg-dgi6), anuncios con fecha del día. Ojo: Socrata pisa la fecha con la última
  enmienda (trampa 6.6), así que un «faltante» puede ser una licitación anterior rectificada ese día.
- Euskadi: JSON de las últimas contrataciones (ventana móvil de 90 días).
- La Rioja: CSV de licitaciones.
- Madrid: feed Atom (CODICE) del portal autonómico, recorrido hacia atrás hasta antes del día.
- Galicia: RSS de últimas publicaciones (ventana móvil de unas dos semanas).
- TED: avisos españoles del día con CPV 72/48.
Andalucía y Navarra no tienen fuente abierta al día: control por muestreo declarado (enlaces de ficha).
Una fuente que falla se registra y no se reintenta más de 3 veces.
"""
from __future__ import annotations

import csv
import io
import json
import re
import time
from collections import Counter, defaultdict
from datetime import date
from email.utils import parsedate_to_datetime

import httpx
from lxml import etree

from . import rules
from .audit import AUDITORIA as AUDITORIA_FECHAS
from .codice import iter_feed
from .ingest import EXPEDIENTES
from .paths import OUT, RAW, read_json, read_jsonl_gz, rel, write_json
from .route import CLASIFICACION, EXCLUIR, INCLUIR, TECNOLOGIA_GENERAL
from .selection import dia_path, fecha_publicacion
from .signals import Reglas

CRUCES = RAW / "cruces"
AUDITORIA = OUT / "auditoria.json"
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"}
MESES_ES = {"ene": 1, "feb": 2, "mar": 3, "abr": 4, "may": 5, "jun": 6, "jul": 7, "ago": 8, "sep": 9, "sept": 9, "oct": 10, "nov": 11, "dic": 12}


def norm(exp: str | None) -> str:
    return re.sub(r"[\s\-_./]+", "", (exp or "").strip().lower())


def get(client: httpx.Client, url: str, json_body: dict | None = None, **kw) -> httpx.Response:
    """GET (o POST con cuerpo JSON) con hasta 3 intentos."""
    last = None
    for intento in range(3):
        try:
            r = client.post(url, json=json_body, **kw) if json_body is not None else client.get(url, **kw)
            if r.status_code == 200:
                return r
            last = f"HTTP {r.status_code}"
        except httpx.HTTPError as exc:
            last = f"{type(exc).__name__}: {exc}"
        time.sleep(2 * (intento + 1))
    raise RuntimeError(last)


def cached(client: httpx.Client, name: str, url: str, **kw) -> bytes:
    path = CRUCES / name
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(get(client, url, **kw).content)
    return path.read_bytes()


class Indice:
    """Todos los expedientes del mes (643 + 1044) por número de expediente normalizado, con búsqueda flexible."""

    def __init__(self):
        self.por_exp: dict[str, list[dict]] = defaultdict(list)
        self.fichas: list[dict] = []
        for e in read_jsonl_gz(EXPEDIENTES):
            folders = {v["expediente"] for v in e["versiones"] if v["expediente"]}
            ficha = {"id": e["id"], "base": e["base"], "expediente": e["actual"]["expediente"],
                     "fecha_publicacion": fecha_publicacion(e), "titulo": (e["actual"]["titulo"] or "")[:140],
                     "comunidad": e["actual"]["comunidad"], "link": e["actual"]["link"]}
            ficha["organo"] = (e["actual"]["organo"]["nombre"] or "").lower()
            ficha["cpv"] = set(e["actual"]["cpv"])
            self.fichas.append(ficha)
            for f in folders:
                self.por_exp[norm(f)].append(ficha)

    def buscar(self, expediente: str) -> list[dict]:
        return self.por_exp.get(norm(expediente), []) if norm(expediente) else []

    def buscar_flexible(self, registro: dict) -> tuple[list[dict], str]:
        """Para fuentes sin número de expediente fiable (TED): el número dentro del título del otro lado,
        códigos con forma de expediente dentro del título, y mismo órgano con título parecido (guía §6.17)."""
        ident = (registro.get("expediente") or "").strip()
        if ident:
            hits = [f for f in self.fichas if ident.lower() in f["titulo"].lower()]
            if hits:
                return hits, "número de la fuente dentro del título en PLACSP"
        for code in re.findall(r"[A-Za-z0-9]+(?:[_./-][A-Za-z0-9]+)+", registro.get("titulo") or ""):
            if len(code) >= 6 and (hits := self.buscar(code)):
                return hits, f"código {code} del título"
        palabras = {w for w in re.findall(r"\w{5,}", (registro.get("titulo") or "").lower())}
        organo = (registro.get("organo") or "").lower()
        if organo and palabras:
            hits = [f for f in self.fichas if f["organo"] and (f["organo"] in organo or organo in f["organo"])
                    and len(palabras & set(re.findall(r"\w{5,}", f["titulo"].lower()))) >= max(2, len(palabras) // 3)]
            if hits:
                return hits, "mismo órgano y título parecido"
            hits = [f for f in self.fichas if f["organo"] and (f["organo"] in organo or organo in f["organo"])
                    and f["cpv"] & set(registro.get("cpv") or [])]
            if len(hits) == 1:
                return hits, "mismo órgano y mismo CPV (título en otro idioma)"
        return [], ""


def comparar(registros: list[dict], indice: Indice, dia: str, reglas: Reglas) -> dict:
    """registros: [{expediente, titulo, organo, importe, cpv, link}] publicados el día según la fuente."""
    coinciden, frontera, faltan = [], [], []
    for r in registros:
        hits = indice.buscar(r["expediente"])
        if not hits and r.get("ted"):
            hits, como = indice.buscar_flexible(r)
            r = r | ({"encontrado_por": como} if hits else {})
        if any(h["fecha_publicacion"] == dia for h in hits):
            coinciden.append(r["expediente"])
        elif hits:
            frontera.append(r | {"placsp_primer_doc_cn": sorted({h["fecha_publicacion"] or "sin DOC_CN" for h in hits}),
                                 "motivo": "En PLACSP con otra fecha de primer anuncio: enmienda o republicación en la fuente"})
        else:
            s = reglas.evaluar(r.get("titulo") or "", r.get("cpv") or [])
            faltan.append(r | {"senal_software": s["fuerza"], "motivo": "No está en los conjuntos 643/1044 del mes"})
    return {"registros_del_dia": len(registros), "coinciden": len(coinciden), "frontera_de_fecha": frontera,
            "no_en_placsp": faltan,
            "no_en_placsp_con_senal_software": [f for f in faltan if f["senal_software"] != "ninguna"]}


def fuente_cataluna(client, dia: str) -> list[dict]:
    raw = cached(client, f"socrata_{dia}.json", "https://analisi.transparenciacatalunya.cat/resource/ybgg-dgi6.json",
                 params={"$where": f"data_publicacio_anunci between '{dia}T00:00:00' and '{dia}T23:59:59'", "$limit": 5000},
                 headers=UA)
    rows = [r for r in json.loads(raw) if r.get("fase_publicacio") == "Anunci de licitació"]
    por_exp = {}
    for r in rows:
        enlace = r.get("enllac_publicacio") or {}
        por_exp.setdefault(r["codi_expedient"], {
            "expediente": r["codi_expedient"], "titulo": (r.get("denominacio") or "")[:140], "organo": r.get("nom_organ"),
            "importe": r.get("pressupost_licitacio_sense"), "cpv": [str(r.get("codi_cpv") or "")[:8]],
            "link": enlace.get("url") if isinstance(enlace, dict) else enlace, "fecha_fuente": r.get("data_publicacio_anunci")})
    return list(por_exp.values())


def fuente_euskadi(client, dia: str) -> list[dict]:
    raw = cached(client, "euskadi_contratos.json",
                 "https://opendata.euskadi.eus/contenidos/ds_contrataciones/ultimas_contrataciones_admin/opendata/contratos.json", headers=UA)
    d = date.fromisoformat(dia).strftime("%d/%m/%Y")
    return [{"expediente": r["contratacion_expediente"], "titulo": (r["contratacion_titulo_contrato"] or "")[:140],
             "organo": r["contratacion_poder_adjudicador_titulo"], "importe": None, "cpv": [], "link": r.get("friendlyUrl")}
            for r in json.loads(raw) if r["contratacion_fecha_de_publicacion_documento"] == d]


def fuente_larioja(client, dia: str) -> list[dict]:
    raw = cached(client, "larioja.csv", "https://ias1.larioja.org/opendata/download?r=Y2Q9MTc5fGNmPTAz", headers=UA)
    rd = csv.DictReader(io.StringIO(raw.decode("latin-1")), delimiter=";")
    d = date.fromisoformat(dia).strftime("%Y/%m/%d")
    out = {}
    for r in rd:
        if (r.get("FECHA_PUBLICA_LICITACION") or "").startswith(d):
            out.setdefault(r["CODIGO_EXPEDIENTE"].strip(), {
                "expediente": r["CODIGO_EXPEDIENTE"].strip(), "titulo": r["OBJETO_CONTRATO"].strip()[:140],
                "organo": r["ORGANO_CONTRATACION"].strip(), "importe": r["PRESUPUESTO_LICITACION"].strip(),
                "cpv": re.findall(r"\d{8}", r.get("CPVS") or ""), "link": (r.get("ENLACE_LICITACION") or "").strip()})
    return list(out.values())


def fuente_madrid(client, dia: str) -> list[dict]:
    """Feed CODICE del portal: se recorre hacia atrás hasta que el mínimo `updated` de la página es anterior al día."""
    base = "https://contratos-publicos.comunidad.madrid/feed/licitaciones2"
    url, pagina, por_id = base, 0, {}
    while url and pagina < 60:
        raw = cached(client, f"madrid_licitaciones2_{pagina:02d}.atom", url, headers=UA)
        root = etree.fromstring(raw)
        updated = []
        for kind, item in iter_feed(io.BytesIO(raw)):
            if kind != "entry":
                continue
            v = item["version"]
            updated.append(v["updated"] or "")
            prev = por_id.get(item["id"], {"avisos": []})
            por_id[item["id"]] = {"version": v, "avisos": prev["avisos"] + v["avisos"]}
        nxt = [l.get("href") for l in root.findall("{*}link") if l.get("rel") == "next"]
        if not updated or min(updated)[:10] < dia or not nxt:
            break
        url, pagina = nxt[0], pagina + 1
    out = []
    for item in por_id.values():
        cn = [a["fecha"] for a in item["avisos"] if a["tipo"] == "DOC_CN"]
        v = item["version"]
        if cn and min(cn) == dia:
            out.append({"expediente": v["expediente"], "titulo": (v["titulo"] or "")[:140], "organo": v["organo"]["nombre"],
                        "importe": v["importes"]["sin_iva"], "cpv": v["cpv"], "link": v["link"]})
    return out


def fuente_galicia(client, dia: str) -> list[dict]:
    raw = cached(client, "galicia_ultimas.rss", "https://www.contratosdegalicia.gal/rss/ultimas-publicacions.rss", headers=UA)
    root = etree.fromstring(raw)
    d = date.fromisoformat(dia)
    out = []
    for it in root.iter("item"):
        m = re.search(r"(\d{1,2}) (\w+)\.? (\d{4})", it.findtext("pubDate") or "")
        if not m or (int(m.group(3)), MESES_ES.get(m.group(2)[:4].rstrip("."), 0), int(m.group(1))) != (d.year, d.month, d.day):
            continue
        titulo = it.findtext("title") or ""
        n = re.search(r"ID: (\d+)", titulo)
        out.append({"expediente": f"PcPG/{d.year}/{n.group(1)}" if n else titulo[:40], "titulo": titulo[:140],
                    "organo": None, "importe": None, "cpv": [], "link": it.findtext("link")})
    return out


def fuente_ted(client, dia: str) -> list[dict]:
    path = CRUCES / f"ted_{dia}.json"
    if not path.exists():
        notices, page = [], 1
        while True:
            r = get(client, "https://api.ted.europa.eu/v3/notices/search", headers=UA, json_body={
                "query": f"buyer-country=ESP AND publication-date={dia.replace('-', '')}",
                "fields": ["publication-number", "notice-type", "classification-cpv", "buyer-name", "notice-title",
                           "internal-identifier-proc"], "limit": 250, "page": page})
            batch = r.json().get("notices", [])
            notices += batch
            if len(batch) < 250:
                break
            page += 1
        write_json(path, notices)
    out = []
    for n in read_json(path):
        cpv = sorted(set(n.get("classification-cpv") or []))
        if not str(n.get("notice-type", "")).startswith("cn") or not any(c.startswith(("72", "48")) for c in cpv):
            continue
        ident = n.get("internal-identifier-proc") or []
        ident = ident[0] if isinstance(ident, list) and ident else (ident or "")
        titulo = n.get("notice-title") or {}
        titulo = (titulo.get("spa") or titulo.get("cat") or next(iter(titulo.values()), "")) if isinstance(titulo, dict) else titulo
        buyer = n.get("buyer-name") or {}
        buyer = next(iter(buyer.values()), [""]) if isinstance(buyer, dict) else buyer
        out.append({"expediente": str(ident), "titulo": str(titulo)[:140], "organo": buyer[0] if isinstance(buyer, list) and buyer else str(buyer),
                    "importe": None, "cpv": cpv, "link": f"https://ted.europa.eu/es/notice/{n['publication-number']}",
                    "ted": n["publication-number"]})
    return out


FUENTES = {
    "Cataluña (Socrata)": ("Cataluña", fuente_cataluna),
    "Euskadi (JSON 90 días)": ("País Vasco", fuente_euskadi),
    "La Rioja (CSV)": ("La Rioja", fuente_larioja),
    "Madrid (feed del portal)": ("Comunidad de Madrid", fuente_madrid),
    "Galicia (RSS)": ("Galicia", fuente_galicia),
    "TED (CPV 72/48)": (None, fuente_ted),
}


def run(fecha: date, **_: object) -> dict:
    dia = fecha.isoformat()
    indice, reglas = Indice(), Reglas(rules.load())
    canon = read_json(dia_path(fecha))["expedientes"]
    cruces = {}
    with httpx.Client(timeout=httpx.Timeout(30, read=180), follow_redirects=True) as client:
        for nombre, (comunidad, fn) in FUENTES.items():
            try:
                registros = fn(client, dia)
            except (RuntimeError, ValueError, KeyError, etree.XMLSyntaxError) as exc:
                cruces[nombre] = {"estado": "error", "error": str(exc)[:300]}
                continue
            res = comparar(registros, indice, dia, reglas)
            if comunidad:
                en_fuente = {norm(r["expediente"]) for r in registros}
                res["en_placsp_no_en_fuente"] = [
                    {"expediente": e["actual"]["expediente"], "titulo": (e["actual"]["titulo"] or "")[:120], "link": e["actual"]["link"]}
                    for e in canon if e["base"] == "1044" and e["actual"]["comunidad"] == comunidad
                    and norm(e["actual"]["expediente"]) not in en_fuente]
            cruces[nombre] = {"estado": "ok"} | res
    # Casos frontera de la guía §4.1 en Socrata: siguen siendo enmiendas, no publicaciones del día.
    for exp in ("067-26", "CONTR/2026/0000000550"):
        cruces.setdefault("casos_frontera_guia", []).append(
            {"expediente": exp, "placsp": [{k: h[k] for k in ("base", "fecha_publicacion", "titulo")} for h in indice.buscar(exp)]})
    cruces["muestreo_manual"] = {
        "Andalucía": "Sin dataset abierto al día; control por muestreo de las fichas (ver una_version_un_doc_cn_1044.andaluces en auditoria_fechas).",
        "Comunidad Foral de Navarra": "Sin cruce automático en este prototipo; control por muestreo de las 4 fichas del 1044.",
    }
    auditoria = unificar(fecha, cruces)
    write_json(AUDITORIA, auditoria)
    return {"fuentes": {k: ({kk: (len(vv) if isinstance(vv, list) else vv) for kk, vv in v.items()} if isinstance(v, dict) else v)
                        for k, v in cruces.items() if k in FUENTES}, "salida": rel(AUDITORIA)}


def unificar(fecha: date, cruces: dict) -> dict:
    dia = read_json(dia_path(fecha))
    clasif = read_json(CLASIFICACION)
    fechas = read_json(AUDITORIA_FECHAS) if AUDITORIA_FECHAS.exists() else {}
    exps = clasif["expedientes"]
    canon = dia["expedientes"]
    return {
        "fecha": fecha.isoformat(),
        "criterios": {
            "fecha": "Primer anuncio de licitación (DOC_CN) del día, uniendo todas las versiones del expediente (643 + 1044)",
            "importe": f"Presupuesto base de licitación sin IVA < {rules.load()['importe']['umbral']:,.0f} €".replace(",", "."),
            "tema": f"Desarrollo web, software e IA: niveles «{rules.load()['lista_principal']['etiquetas']['nucleo']}» y «{rules.load()['lista_principal']['etiquetas']['licencias']}» en la lista principal; hardware, administración de sistemas, redes y telecomunicaciones en Tecnología general",
        },
        "conteos": {
            "por_base": dict(Counter(e["base"] for e in canon)),
            "por_comunidad": dict(Counter(e["actual"]["comunidad"] for e in canon).most_common()),
            "control_reglas_de_fecha": dia["control"],
        },
        "embudo": {
            "publicadas_el_dia": len(canon),
            "universo_importe": clasif["resumen"]["universo"],
            "decisiones": clasif["resumen"]["decisiones"],
            "lista_principal_por_nivel": clasif["resumen"]["niveles_incluidos"],
        },
        "lista_principal": [{k: f[k] for k in ("expediente", "organo", "nivel", "motivo")} for f in exps if f["decision"] == INCLUIR],
        "tecnologia_general": [{k: f[k] for k in ("expediente", "organo", "titulo", "motivo")} for f in exps if f["decision"] == TECNOLOGIA_GENERAL],
        "descartes": [{"expediente": f["expediente"], "titulo": (f["titulo"] or "")[:100], "motivo": f["motivo"]} for f in exps if f["decision"] == EXCLUIR],
        "fuera_de_universo_por_importe": sum(1 for e in canon if e["actual"]["importes"]["sin_iva"] and e["actual"]["importes"]["sin_iva"] >= rules.load()["importe"]["umbral"]
                                             and e["id"] not in {f["id"] for f in exps}),
        "fechas": fechas,
        "cruces": cruces,
    }
