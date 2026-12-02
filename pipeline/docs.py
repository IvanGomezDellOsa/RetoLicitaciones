"""Etapa `docs`: descarga de pliegos de las candidatas (INCLUIR, PENDIENTE_PLIEGO y las decididas leyendo el pliego).

Fuentes, por orden:
- URIs del feed (`LegalDocumentReference`, `TechnicalDocumentReference`, `AdditionalDocumentReference`,
  `GeneralDocument`), ya decodificadas por el parser (trampa 6.1: nada de regex sobre el XML).
- Cataluña: el JSON de la publicación (enlazado desde Socrata) añade memoria, cuadro de características y
  otros documentos que el 1044 no trae; el MD5 va en la propia URL de descarga.
- Descarga manual cuando el portal lo impide (Galicia: reCAPTCHA v3), desde data/raw.

User-Agent por host (trampa 6.2): el servlet de PDFs estatales rechaza navegadores y acepta un UA tipo curl;
los demás portales piden UA de navegador. Formato real por bytes mágicos (Euskadi no manda Content-Type).
Los archivos van a data/raw/pliegos/ (no versionado); data/out/docs_manifest.json registra cada documento.
"""
from __future__ import annotations

import base64
import hashlib
import io
import re
import shutil
import time
import zipfile
from datetime import date, datetime, timezone
from pathlib import Path

import httpx

from .paths import OUT, RAW, read_json, rel, write_json
from .route import CLASIFICACION, INCLUIR, PENDIENTE_PLIEGO
from .selection import dia_path

PLIEGOS = RAW / "pliegos"
DOCS_MANIFEST = OUT / "docs_manifest.json"
BROWSER_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"
CURL_UA = "curl/8.5.0"
SOCRATA = "https://analisi.transparenciacatalunya.cat/resource/ybgg-dgi6.json"
CAT_DOWNLOAD = "https://contractaciopublica.cat/portal-api/descarrega-document/{id}/{hash}"
CAT_CATEGORIAS = {  # categoría del JSON de contractaciopublica.cat -> tipo de documento
    "plecsDeClausulesAdministratives": "PCAP",
    "plecsDePrescripcionsTecniques": "PPT",
    "memoriaJustificativaContracte": "Memoria",
    "altresDocuments": "Adicional",
}
# Documentos bajados a mano porque el portal no permite la descarga automática (guía §6.4).
MANUALES = {
    "PcPG/2026/829652": {
        "origen": "descarga manual desde la ficha de contratosdegalicia.gal (reCAPTCHA v3)",
        "archivos": [("AMTEGA Galicia (N=829652)/FAC829652_1.pdf", "PCAP"),
                     ("AMTEGA Galicia (N=829652)/FTC829652_1.pdf", "PPT"),
                     ("AMTEGA Galicia (N=829652)/FO829652_3.pdf", "Adicional")],
    },
}
REINTENTOS = 3


def safe_id(base: str, expediente: str) -> str:
    return f"{base}_{re.sub(r'[^A-Za-z0-9]+', '-', expediente).strip('-')}"


def slug(nombre: str) -> str:
    stem = re.sub(r"\.[A-Za-z0-9]{2,4}$", "", nombre or "doc")
    return re.sub(r"[^A-Za-z0-9]+", "-", stem).strip("-")[:60] or "doc"


def user_agent(url: str) -> str:
    return CURL_UA if "/FileSystem/servlet/" in url else BROWSER_UA


def formato(data: bytes) -> str:
    if data.startswith(b"%PDF"):
        return "pdf"
    if data.startswith(b"PK"):
        try:
            names = zipfile.ZipFile(io.BytesIO(data)).namelist()
        except zipfile.BadZipFile:
            return "bin"
        if "[Content_Types].xml" in names:
            return "docx" if any(n.startswith("word/") for n in names) else "xlsx" if any(n.startswith("xl/") for n in names) else "office"
        return "zip"
    if data.startswith(b"\xd0\xcf\x11\xe0"):
        return "doc"
    head = data[:512].lstrip().lower()
    if head.startswith((b"<!doctype html", b"<html")) or b"<html" in head:
        return "html"
    if head.startswith(b"<?xml") or head.startswith(b"<"):
        return "xml"
    return "bin"


def fetch(client: httpx.Client, url: str) -> bytes:
    last = None
    for intento in range(REINTENTOS):
        try:
            r = client.get(url, headers={"User-Agent": user_agent(url)})
            if r.status_code == 200 and r.content:
                return r.content
            last = f"HTTP {r.status_code}"
            if r.status_code in (400, 401, 403, 404, 410):
                break
        except httpx.HTTPError as exc:
            last = f"{type(exc).__name__}: {exc}"
        time.sleep(2 * (intento + 1))
    raise RuntimeError(last or "sin contenido")


def check_hash(data: bytes, hash_feed: str | None, kind: str) -> bool | None:
    if not hash_feed:
        return None
    if kind == "sha1_b64":  # DocumentHash de CODICE: SHA-1 en Base64
        return base64.b64encode(hashlib.sha1(data).digest()).decode() == hash_feed
    return hashlib.md5(data).hexdigest().upper() == hash_feed.upper()  # Cataluña: MD5 en la URL


def documentos_cataluna(client: httpx.Client, exp: dict) -> list[dict]:
    """Documentos de la publicación catalana, localizada en Socrata por expediente y enlace de la ficha."""
    a = exp["actual"]
    pub_id = (a["link"] or "").rstrip("/").rsplit("/", 1)[-1]
    rows = client.get(SOCRATA, params={"codi_expedient": a["expediente"]}, headers={"User-Agent": BROWSER_UA}).json()
    for row in rows:
        enlace = row.get("enllac_publicacio") or {}
        url_json = row.get("url_json_licitacio") or {}
        enlace = enlace.get("url", "") if isinstance(enlace, dict) else str(enlace)
        url_json = url_json.get("url", "") if isinstance(url_json, dict) else str(url_json)
        if enlace.endswith(pub_id) and url_json:
            data = client.get(url_json, headers={"User-Agent": BROWSER_UA}).json()
            dp = data["publicacio"]["dadesPublicacio"]
            docs = []
            for cat, tipo in CAT_CATEGORIAS.items():
                for lang_docs in (dp.get(cat) or {}).values():
                    for d in lang_docs:
                        docs.append({"tipo": tipo, "nombre": d["titol"], "hash": d["hash"], "hash_tipo": "md5",
                                     "uri": CAT_DOWNLOAD.format(id=d["id"], hash=d["hash"]), "origen": "json de contractaciopublica.cat"})
            return docs
    return []


def guardar(data: bytes, destino: Path) -> list[str]:
    destino.parent.mkdir(parents=True, exist_ok=True)
    destino.write_bytes(data)
    if destino.suffix != ".zip":
        return []
    carpeta = destino.with_suffix("")
    with zipfile.ZipFile(destino) as zf:
        zf.extractall(carpeta)
    return [rel(p) for p in sorted(carpeta.rglob("*")) if p.is_file()]


def run(fecha: date, **_: object) -> dict:
    clasif = read_json(CLASIFICACION)["expedientes"]
    objetivo = {f["id"]: f for f in clasif if f["decision"] in (INCLUIR, PENDIENTE_PLIEGO) or f.get("pliego_leido")}
    dia = {e["id"]: e for e in read_json(dia_path(fecha))["expedientes"] if e["id"] in objetivo}
    previo = {(d["expediente_id"], d["url"]): d for d in read_json(DOCS_MANIFEST)["documentos"]} if DOCS_MANIFEST.exists() else {}

    registros = []
    with httpx.Client(timeout=httpx.Timeout(20, read=90), follow_redirects=True) as client:
        for eid, exp in dia.items():
            a = exp["actual"]
            sid = safe_id(exp["base"], a["expediente"])
            candidatos = [{"tipo": d["tipo"] if d["tipo"] != "General" else "Anuncio", "nombre": d["nombre"], "uri": d["uri"],
                           "hash": d["hash"], "hash_tipo": "sha1_b64", "origen": "feed"} for d in a["documentos"] if d["uri"]]
            if "contractaciopublica.cat" in (a["link"] or ""):
                try:
                    extra = documentos_cataluna(client, exp)
                except (httpx.HTTPError, KeyError, ValueError) as exc:
                    extra = []
                    registros.append({"expediente_id": eid, "expediente": a["expediente"], "url": SOCRATA, "tipo": "indice",
                                      "estado": "error", "error": f"JSON de la publicación: {exc}"[:300], "ficha": a["link"]})
                ya = {c["uri"].rsplit("/", 2)[-2] for c in candidatos if "descarrega-document" in c["uri"]}
                candidatos += [c for c in extra if c["uri"].rsplit("/", 2)[-2] not in ya]
            if a["expediente"] in MANUALES:
                m = MANUALES[a["expediente"]]
                candidatos += [{"tipo": t, "nombre": Path(p).name, "uri": f"data/raw/{p}", "hash": None, "hash_tipo": None,
                                "origen": m["origen"]} for p, t in m["archivos"]]

            for i, c in enumerate(candidatos, 1):
                prev = previo.get((eid, c["uri"]))
                if prev and prev["estado"] == "ok" and (RAW.parent.parent / prev["archivo"]).exists():
                    registros.append(prev)
                    continue
                reg = {"expediente_id": eid, "expediente": a["expediente"], "base": exp["base"], "carpeta": sid,
                       "tipo": c["tipo"], "nombre": c["nombre"], "url": c["uri"], "origen": c["origen"],
                       "hash_publicado": c["hash"], "ficha": a["link"]}
                try:
                    if c["uri"].startswith("data/raw/"):
                        data = (RAW.parent.parent / c["uri"]).read_bytes()
                    else:
                        data = fetch(client, c["uri"])
                    fmt = formato(data)
                    destino = PLIEGOS / sid / f"{i:02d}_{c['tipo']}_{slug(c['nombre'])}.{fmt}"
                    extraidos = guardar(data, destino)
                    ok_hash = check_hash(data, c["hash"], c["hash_tipo"])
                    reg |= {"estado": "ok" if ok_hash is not False else "hash_distinto", "formato": fmt,
                            "archivo": rel(destino), "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest(),
                            "hash_verificado": ok_hash, "extraidos": extraidos,
                            "descargado": datetime.now(timezone.utc).isoformat(timespec="seconds")}
                except (RuntimeError, OSError) as exc:
                    reg |= {"estado": "error", "error": str(exc)[:300]}
                registros.append(reg)

    write_json(DOCS_MANIFEST, {"fecha": fecha.isoformat(), "documentos": registros})
    fallos = [r for r in registros if r["estado"] != "ok"]
    por_exp = {}
    for r in registros:
        por_exp.setdefault(r["expediente"], []).append(f"{r['tipo']}:{r.get('formato', r['estado'])}")
    return {"expedientes": len(dia), "documentos": len(registros),
            "ok": sum(r["estado"] == "ok" for r in registros),
            "hash_verificado": sum(r.get("hash_verificado") is True for r in registros),
            "fallos": [{k: r.get(k) for k in ("expediente", "tipo", "nombre", "estado", "error", "ficha")} for r in fallos],
            "por_expediente": por_exp, "salida": rel(DOCS_MANIFEST)}
