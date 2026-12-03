"""Etapa `jev`: clasificación temática con TypeSafe Jev (System One) sobre el universo.

Una request por expediente con todas las preguntas juntas (se evalúan en paralelo en el servidor). El `state`
va en inglés (pre-traducción) con el título original al lado y sin importes: el tema no depende del importe.
Caché en disco por hash de (modelo, state, preguntas) para no repagar al relanzar. La clave vive en `.env`
(fuera del repo) y nunca se registra.
"""
from __future__ import annotations

import hashlib
import json
import os
import random
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import date

import httpx
import yaml
from dotenv import load_dotenv

from . import rules
from .amount import universo_path
from .paths import CONFIG, INTERIM, ROOT, read_json, rel, write_json
from .signals import cpvs
from .translate import traducciones_path

CACHE = INTERIM / "jev_cache"
CONTRACT_TYPES_EN = {"1": "Supplies", "2": "Services", "3": "Works", "7": "Special administrative contract", "8": "Private contract"}
PROCEDURES_EN = {"1": "Open", "2": "Restricted", "3": "Negotiated without publicity", "4": "Negotiated with publicity",
                 "6": "Minor contract", "7": "Based on a framework agreement", "9": "Simplified open",
                 "10": "Innovation partnership", "13": "Competitive procedure with negotiation", "100": "Internal rules",
                 "999": "Other"}

QUESTIONS = {
    "category": {
        "type": "choice",
        "instructions": "What is the main object of this public contract?",
        "criteria": {
            "core_software": "Developing, implementing, configuring, integrating or maintaining software applications, "
                             "websites, web portals, apps or data/AI systems, including SaaS that is implemented or "
                             "configured for the buyer",
            "software_license": "Buying, renewing or subscribing to licenses or support of existing commercial software, "
                                "with no relevant development",
            "ict_adjacent": "IT hardware, telecommunications, networks, hosting, IT helpdesk, document digitization or IT "
                            "training, where software is secondary",
            "not_ict": "Goods, works or services unrelated to information technology",
            "other": "None of the above fits well",
        },
    },
    "involves_ai": {"type": "noul", "instructions": "The contract involves artificial intelligence, machine learning, "
                    "natural language processing, computer vision, chatbots or automated document analysis."},
    "involves_web": {"type": "noul", "instructions": "The contract involves building, redesigning or maintaining a "
                     "website, web portal or web application."},
    "mixed_hardware_software": {"type": "noul", "instructions": "The contract combines IT hardware supply with software "
                                "licenses or software services in the same object."},
}


class JevError(RuntimeError):
    pass


def jev_path(fecha: date):
    return INTERIM / f"jev_{fecha.isoformat()}.json"


def cpv_labels() -> dict:
    return yaml.safe_load((CONFIG / "cpv_en.yaml").read_text(encoding="utf-8"))


def build_state(exp: dict, tr: dict, labels: dict) -> dict:
    a = exp["actual"]
    return {
        "title_en": tr["title_en"],
        "object_en": tr["object_en"],
        "title_original": a["titulo"],
        "cpv": [{"code": c, "label_en": labels["codigos"].get(c) or labels["divisiones"].get(c[:2], "Unknown")}
                for c in cpvs(exp)[:8]],
        "contracting_body": a["organo"]["nombre"],
        "contract_type": CONTRACT_TYPES_EN.get(a["tipo_contrato"]["codigo"] or "", a["tipo_contrato"]["codigo"]),
        "procedure": PROCEDURES_EN.get(a["procedimiento"]["codigo"] or "", a["procedimiento"]["codigo"]),
    }


class JevClient:
    RETRY = {429, 500, 502, 503, 504, 529}

    def __init__(self, cfg: dict, api_key: str):
        self.cfg = cfg
        self.http = httpx.Client(timeout=cfg["timeout_s"], headers={"Authorization": f"Bearer {api_key}"})

    def ask(self, state: dict) -> tuple[dict, bool]:
        body = {"model": self.cfg["model"], "state": state, "questions": QUESTIONS}
        key = hashlib.sha256(json.dumps(body, sort_keys=True, ensure_ascii=False).encode()).hexdigest()
        cached = CACHE / f"{key}.json"
        if cached.exists():
            return read_json(cached), True
        for attempt in range(self.cfg["reintentos"] + 1):
            try:
                r = self.http.post(self.cfg["url"], json=body)
            except httpx.TransportError as exc:
                if attempt == self.cfg["reintentos"]:
                    raise JevError(f"red: {exc}") from exc
            else:
                if r.status_code == 200:
                    data = r.json()
                    write_json(cached, data)
                    return data, False
                if r.status_code not in self.RETRY or attempt == self.cfg["reintentos"]:
                    raise JevError(f"HTTP {r.status_code}: {r.text[:300]}")
                retry_after = r.headers.get("Retry-After")
                if retry_after and retry_after.isdigit():
                    time.sleep(int(retry_after))
                    continue
            time.sleep(min(30, 2 ** attempt) + random.random())
        raise JevError("sin respuesta")


def run(fecha: date, **_: object) -> dict:
    load_dotenv(ROOT / ".env")
    api_key = os.environ.get("TYPESAFE_API_KEY", "").strip()
    if not api_key:
        return {"omitida": "TYPESAFE_API_KEY vacía en .env: la etapa jev no se ejecutó"}
    cfg = rules.load()["jev"]
    labels = cpv_labels()
    universo = read_json(universo_path(fecha))["expedientes"]
    traducciones = read_json(traducciones_path(fecha))
    client = JevClient(cfg, api_key)

    def one(exp: dict) -> tuple[str, dict]:
        state = build_state(exp, traducciones[exp["id"]], labels)
        try:
            resp, from_cache = client.ask(state)
            return exp["id"], {"state": state, "respuesta": resp, "cache": from_cache}
        except JevError as exc:
            return exp["id"], {"state": state, "error": str(exc)}

    with ThreadPoolExecutor(max_workers=cfg["concurrencia"]) as pool:
        resultados = dict(pool.map(one, universo))

    ok = [r for r in resultados.values() if "respuesta" in r]
    nuevos = [r for r in ok if not r["cache"]]
    tokens_in = sum(r["respuesta"]["usage"]["input_tokens"] for r in ok)
    tokens_in_nuevos = sum(r["respuesta"]["usage"]["input_tokens"] for r in nuevos)
    resumen = {
        "modelo_pedido": cfg["model"],
        "modelos_respuesta": sorted({r["respuesta"]["model"] for r in ok}),
        "expedientes": len(universo),
        "respondidos": len(ok),
        "desde_cache": len(ok) - len(nuevos),
        "errores": {k: v["error"] for k, v in resultados.items() if "error" in v},
        "tokens_input_total": tokens_in,
        "tokens_output_total": sum(r["respuesta"]["usage"]["output_tokens"] for r in ok),
        "coste_estimado_usd_total": round(tokens_in / 1e6 * cfg["coste_usd_por_mtok_input"], 4),
        "coste_estimado_usd_esta_corrida": round(tokens_in_nuevos / 1e6 * cfg["coste_usd_por_mtok_input"], 4),
    }
    write_json(jev_path(fecha), {"fecha": fecha.isoformat(), "preguntas": QUESTIONS, "resumen": resumen, "resultados": resultados})
    return resumen | {"salida": rel(jev_path(fecha))}
