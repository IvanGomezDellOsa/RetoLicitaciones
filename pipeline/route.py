"""Etapa `route`: decisión por expediente combinando las probabilidades de Jev con las señales de reglas.

Decisiones: INCLUIR (nivel núcleo o licencias), EXCLUIR o REVISION (cola humana). Los umbrales viven en
config/rules.yaml (`enrutamiento`); el motivo legible y los scores crudos quedan en la salida para poder
ajustar los umbrales con datos (decisión D2).
"""
from __future__ import annotations

from collections import Counter
from datetime import date

from . import rules
from .amount import universo_path
from .jev import jev_path
from .paths import OUT, REVIEW, read_json, rel, write_json
from .signals import senales_path
from .translate import traducciones_path

CLASIFICACION = OUT / "clasificacion.json"
ZONA_GRIS = REVIEW / "zona_gris.md"
INCLUIR, EXCLUIR, REVISION = "INCLUIR", "EXCLUIR", "REVISION"

# Referencia de revisión manual de la guía §8.3 (no es verdad absoluta; sirve para que nada desaparezca sin motivo).
GUIA_17 = ["S-04790-2026", "LIC_000014/2026", "26/ANT/59252", "310/26", "2026000129/SERV/HAC", "300/2026/00590",
           "2026CONTRA000112", "2026-065", "PR-2027-50", "2611MS04", "CONMIX-0310/2026", "PcPG/2026/829652",
           "914787/26", "2026/CO_SSUM/0046", "962/2026", "8004330008-2026-0011604", "006_26001719"]
GUIA_DESCARTES = ["0008-26GPSU", "891/2026", "871/2026", "CON-SERV-2026000086", "1126.1026R", "2026/7318",
                  "2026/7316", "2026Qd600736", "A/SUM-042476/2026", "2026-02"]


def scores(respuesta: dict) -> dict:
    ans = respuesta["answers"]
    p = ans["category"]["probabilities"]
    return {
        "core_software": p.get("core_software", 0.0), "software_license": p.get("software_license", 0.0),
        "ict_adjacent": p.get("ict_adjacent", 0.0), "not_ict": p.get("not_ict", 0.0), "other": p.get("other", 0.0),
        "category": ans["category"]["choice"], "category_confidence": ans["category"]["confidence"],
        "involves_ai": ans["involves_ai"]["noul"], "involves_web": ans["involves_web"]["noul"],
        "mixed_hardware_software": ans["mixed_hardware_software"]["noul"],
    }


def decidir(s: dict, senal: dict, u: dict) -> tuple[str, str | None, str, list[str]]:
    """Devuelve (decisión, nivel, motivo, marcas)."""
    p_tech = s["core_software"] + s["software_license"]
    marcas = []
    if p_tech >= u["incluir_p_tech"]:
        nivel = "nucleo" if s["core_software"] >= s["software_license"] else "licencias"
        if nivel == "licencias" and max(s["involves_ai"], s["involves_web"]) >= u["forzar_core_ai_web"]:
            nivel = "nucleo"
            marcas.append("nucleo_por_ia_o_web")
        if senal["fuerza"] == "ninguna":
            marcas.append("inclusion_sin_senal")
        return INCLUIR, nivel, f"Jev: P(software)={p_tech:.2f} (núcleo {s['core_software']:.2f}, licencias {s['software_license']:.2f})", marcas
    if s["not_ict"] >= u["excluir_p_not_ict"]:
        if senal["cpv_nucleo"]:
            return REVISION, None, (f"Desacuerdo reglas/Jev: Jev P(no TIC)={s['not_ict']:.2f} pero CPV núcleo "
                                    f"{', '.join(senal['cpv_nucleo'])}"), ["desacuerdo"]
        return EXCLUIR, None, f"Jev: P(no TIC)={s['not_ict']:.2f}", marcas
    if s["ict_adjacent"] >= u["revisar_p_ict_adjacent"] or s["mixed_hardware_software"] >= u["revisar_mixed"]:
        return REVISION, None, (f"TIC adyacente: P(TIC adyacente)={s['ict_adjacent']:.2f}, "
                                f"mixto hardware/software={s['mixed_hardware_software']:.2f}"), ["tic_adyacente"]
    return REVISION, None, (f"Banda indeterminada: P(software)={p_tech:.2f}, P(TIC adyacente)={s['ict_adjacent']:.2f}, "
                            f"P(no TIC)={s['not_ict']:.2f}"), ["indeterminada"]


def _eur(v: float | None) -> str:
    return "—" if v is None else f"{v:,.2f} €".replace(",", "X").replace(".", ",").replace("X", ".")


def zona_gris_md(fecha: date, filas: list[dict]) -> str:
    rev = [f for f in filas if f["decision"] == REVISION]
    lines = [f"# Zona gris: expedientes del {fecha.isoformat()} que van a revisión humana", "",
             f"{len(rev)} de {len(filas)} expedientes del universo. Generado por `pipeline route`; los umbrales están en "
             "`config/rules.yaml`.", "",
             "| Base | Expediente | Órgano | Título original / traducción | CPV | Sin IVA | Núcleo | Licencia | TIC ady. | No TIC | IA | Web | Mixto | Motivo |",
             "|---|---|---|---|---|---|---|---|---|---|---|---|---|---|"]
    for f in sorted(rev, key=lambda x: -(x["jev"]["core_software"] + x["jev"]["software_license"])):
        j = f["jev"]
        cell = lambda t: (t or "").replace("|", "/").replace("\n", " ")
        lines.append(
            f"| {f['base']} | {cell(f['expediente'])} | {cell(f['organo'])[:60]} | {cell(f['titulo'])[:140]} <br> *{cell(f['titulo_en'])[:140]}* "
            f"| {' '.join(f['cpv'][:4])} | {_eur(f['importes']['sin_iva'])} | {j['core_software']:.2f} | {j['software_license']:.2f} "
            f"| {j['ict_adjacent']:.2f} | {j['not_ict']:.2f} | {j['involves_ai']:.2f} | {j['involves_web']:.2f} "
            f"| {j['mixed_hardware_software']:.2f} | {cell(f['motivo'])} |")
    return "\n".join(lines) + "\n"


def run(fecha: date, **_: object) -> dict:
    u = rules.load()["enrutamiento"]
    universo = read_json(universo_path(fecha))["expedientes"]
    senales = read_json(senales_path(fecha))["senales"]
    traducciones = read_json(traducciones_path(fecha))
    if not jev_path(fecha).exists():
        return {"omitida": "falta la salida de la etapa jev"}
    jev = read_json(jev_path(fecha))
    filas = []
    for e in universo:
        a, r = e["actual"], jev["resultados"].get(e["id"], {})
        if "respuesta" not in r:
            decision, nivel, motivo, marcas, s = REVISION, None, f"Sin respuesta de Jev: {r.get('error', 'no consultado')}", ["sin_jev"], None
        else:
            s = scores(r["respuesta"])
            decision, nivel, motivo, marcas = decidir(s, senales[e["id"]], u)
        filas.append({
            "id": e["id"], "base": e["base"], "expediente": a["expediente"], "organo": a["organo"]["nombre"],
            "comunidad": a["comunidad"], "titulo": a["titulo"], "titulo_en": traducciones[e["id"]]["title_en"],
            "cpv": sorted(set(a["cpv"]) | {c for l in a["lotes"] for c in l["cpv"]}),
            "importes": a["importes"], "estado_importe": e["importe"]["estado"], "banderas_importe": e["importe"]["banderas"],
            "procedimiento": a["procedimiento"], "cierre": a["cierre"], "link": a["link"],
            "senales": senales[e["id"]], "jev": s, "jev_modelo": r.get("respuesta", {}).get("model"),
            "decision": decision, "nivel": nivel, "motivo": motivo, "marcas": marcas,
        })

    by_exp = {f["expediente"]: f for f in filas}
    comparacion = [{"expediente": x, "grupo": g, "en_universo": x in by_exp,
                    "decision": by_exp[x]["decision"] if x in by_exp else None,
                    "nivel": by_exp[x]["nivel"] if x in by_exp else None,
                    "motivo": by_exp[x]["motivo"] if x in by_exp else "fuera del universo"}
                   for g, xs in (("guia_17", GUIA_17), ("guia_descartes", GUIA_DESCARTES)) for x in xs]
    decisiones = Counter(f["decision"] for f in filas)
    resumen = {
        "universo": len(filas),
        "decisiones": dict(decisiones),
        "niveles_incluidos": dict(Counter(f["nivel"] for f in filas if f["decision"] == INCLUIR)),
        "marcas": dict(Counter(m for f in filas for m in f["marcas"])),
        "tasa_automatizacion": round((decisiones[INCLUIR] + decisiones[EXCLUIR]) / len(filas), 3),
        "coste_jev_usd": jev["resumen"]["coste_estimado_usd_total"],
        "umbrales": u,
    }
    write_json(CLASIFICACION, {"fecha": fecha.isoformat(), "resumen": resumen, "comparacion_guia": comparacion, "expedientes": filas})
    ZONA_GRIS.write_text(zona_gris_md(fecha, filas), encoding="utf-8")
    return resumen | {"salidas": [rel(CLASIFICACION), rel(ZONA_GRIS)]}
