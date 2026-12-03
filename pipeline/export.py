"""Etapa `export`: licitaciones.json, licitaciones.xlsx, licitaciones.md y cierres.ics en data/out/.

Junta la clasificación, las extracciones de los 4 bloques (con sus fuentes) y la auditoría. Los tres formatos
declaran los mismos criterios de fecha, importe y tema.
"""
from __future__ import annotations

from datetime import date, datetime, timezone

import yaml
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

from . import amount, rules
from .crosscheck import AUDITORIA
from .paths import OUT, read_json, rel, write_json
from .route import CLASIFICACION, DECISIONES, EXCLUIR, INCLUIR, TECNOLOGIA_GENERAL
from .selection import dia_path
from .validate import EXTRACT, VALIDACION_JSON

JSON_OUT, XLSX_OUT, MD_OUT, ICS_OUT = (OUT / f for f in ("licitaciones.json", "licitaciones.xlsx", "licitaciones.md", "cierres.ics"))


def eur(v) -> str:
    if not isinstance(v, (int, float)):
        return "—" if v in (None, "") else str(v)
    return f"{v:,.2f} €".replace(",", "X").replace(".", ",").replace("X", ".")


def etiquetas() -> dict[str, str]:
    return rules.load()["lista_principal"]["etiquetas"]


def criterios(umbral: float) -> dict:
    NIVEL = etiquetas()
    return {
        "fecha": "Publicadas el día: primer anuncio de licitación (DOC_CN) en esa fecha, uniendo todas las versiones del expediente en los conjuntos 643 y 1044 de PLACSP.",
        "importe": f"Presupuesto base de licitación sin IVA inferior a {eur(umbral)}. Se muestran siempre sin IVA, con IVA y valor estimado; las banderas marcan lo que cruza el umbral por otra vía.",
        "tema": f"Desarrollo web, software e IA. Lista principal con dos niveles: «{NIVEL['nucleo']}» (desarrollo, implantación, plataformas, IA) y «{NIVEL['licencias']}». "
                "Hardware, administración de sistemas, redes, telecomunicaciones y su mantenimiento van aparte, en «Tecnología general».",
        "fuentes_de_los_bloques": "Cada dato de los 4 bloques sale del pliego (PCAP, PPT, cuadro de características o anexos) con documento, página y cita literal; «No consta en el pliego» cuando no aparece.",
    }


def importe_sin_iva(p: dict):
    """Manda el pliego; el feed solo si no hay extracción (p. ej. AMTEGA rotula como sin IVA el importe con IVA)."""
    return ((p["bloques"] or {}).get("cuanto_pagan") or {}).get("sin_iva") or p["importes_feed"]["sin_iva"]


def importe_del_pliego(ext: dict | None, feed: dict, estado_feed: str, banderas_feed: list[str], cfg: dict) -> tuple[str, list[str]]:
    """Estado y banderas recalculados con las cifras del pliego (cuanto_pagan); el feed solo rellena huecos.

    El feed a veces no trae el IVA o lo rotula mal, y la etapa `amount` solo ve el feed: aquí manda el pliego.
    «Entra por lote» se conserva del feed, porque depende de los lotes del anuncio y no del total del pliego.
    """
    cp = (ext or {}).get("cuanto_pagan") or {}
    if not cp:
        return estado_feed, banderas_feed
    importes = {"sin_iva": cp.get("sin_iva") or feed["sin_iva"],
                "con_iva": cp.get("con_iva") if cp.get("con_iva") is not None else feed["con_iva"],
                "estimado": cp.get("valor_estimado") if cp.get("valor_estimado") is not None else feed["estimado"]}
    r = amount.evaluar(importes, [], cfg["umbral"], cfg["cerca_umbral_factor"], cfg["iva_general"])
    banderas = r["banderas"] + [b for b in banderas_feed if b == "lote_bajo_umbral" and b not in r["banderas"]]
    estado = estado_feed if "lote_bajo_umbral" in banderas else r["estado"]
    return estado, banderas


def resumen_baremo(b: dict) -> str:
    return "; ".join(f"{c['criterio']}: {c['puntos']}" for c in b["criterios"])


def construir(fecha: date) -> dict:
    cfg = rules.load()
    NIVEL = etiquetas()
    clasif = read_json(CLASIFICACION)
    dia = {e["id"]: e for e in read_json(dia_path(fecha))["expedientes"]}
    extracts = {e["id"]: e for e in (read_json(p) for p in sorted(EXTRACT.glob("*.json")))}
    validacion = {r["expediente"]: r for r in read_json(VALIDACION_JSON)["resultados"]} if VALIDACION_JSON.exists() else {}
    principal, tecnologia = [], []
    for f in clasif["expedientes"]:
        a = dia[f["id"]]["actual"]
        base = {"id": f["id"], "base": f["base"], "expediente": f["expediente"], "organo": f["organo"], "comunidad": f["comunidad"],
                "titulo": f["titulo"], "link": f["link"], "procedimiento": f["procedimiento"], "cpv": f["cpv"],
                "importes_feed": f["importes"], "estado_importe": f["estado_importe"], "banderas_importe": f["banderas_importe"],
                "cierre_feed": f["cierre"], "motivo": f["motivo"], "origen_decision": f["origen"]}
        if f["decision"] == INCLUIR:
            ext = extracts.get(f["id"])
            estado, banderas = importe_del_pliego(ext, f["importes"], f["estado_importe"], f["banderas_importe"], cfg["importe"])
            principal.append(base | {
                "estado_importe": estado, "banderas_importe": banderas, "banderas_importe_feed": f["banderas_importe"],
                "nivel": f["nivel"], "nivel_texto": NIVEL[f["nivel"]], "marcas": f["marcas"],
                "objeto_corto": ext.get("objeto_corto") if ext else None,
                "nota_inclusion": ext.get("nota_inclusion") if ext else None,
                "jev": f["jev"], "senales": {k: f["senales"][k] for k in ("fuerza", "cpv_nucleo", "lexico")},
                "bloques": {k: ext[k] for k in ("que_piden", "cuanto_pagan", "baremo", "cierre")} if ext else None,
                "documentos": ext["documentos"] if ext else None, "avisos": ext["avisos"] if ext else [],
                "validacion": validacion.get(f["expediente"], {}).get("fallos", []),
                "lotes": ext.get("lotes") if ext else None, "fecha_publicacion": fecha.isoformat(),
                "organo_ids": a["organo"]["ids"]})
        elif f["decision"] == TECNOLOGIA_GENERAL:
            tecnologia.append(base)
    principal.sort(key=lambda x: (x["nivel"] != "nucleo", importe_sin_iva(x) or 0))
    return {
        "fecha": fecha.isoformat(),
        "generado": datetime.now(timezone.utc).date().isoformat(),
        "criterios": criterios(cfg["importe"]["umbral"]),
        "resumen": {"lista_principal": len(principal),
                    "por_nivel": {NIVEL[k]: sum(p["nivel"] == k for p in principal) for k in NIVEL},
                    "tecnologia_general": len(tecnologia),
                    "excluidas": clasif["resumen"]["decisiones"].get(EXCLUIR, 0),
                    "publicadas_el_dia": len(dia), "universo_importe": clasif["resumen"]["universo"]},
        "lista_principal": principal,
        "tecnologia_general": tecnologia,
    }


def escribir_xlsx(data: dict, auditoria: dict, decisiones: list[dict]) -> None:
    wb = Workbook()
    head = Font(bold=True, color="FFFFFF")
    fill = PatternFill("solid", fgColor="1F4E79")

    def hoja(ws, cols, rows, widths=None):
        ws.append(cols)
        for c in ws[1]:
            c.font, c.fill = head, fill
            c.alignment = Alignment(wrap_text=True, vertical="top")
        for r in rows:
            ws.append(r)
        for i, w in enumerate(widths or [], 1):
            ws.column_dimensions[get_column_letter(i)].width = w
        for row in ws.iter_rows(min_row=2):
            for c in row:
                c.alignment = Alignment(wrap_text=True, vertical="top")
        ws.freeze_panes = "A2"
        ws.auto_filter.ref = ws.dimensions

    ws = wb.active
    ws.title = "Licitaciones"
    rows = []
    for p in data["lista_principal"]:
        b = p["bloques"] or {}
        cp, br, ci = b.get("cuanto_pagan", {}), b.get("baremo", {}), b.get("cierre", {})
        rows.append([p["nivel_texto"], p["base"], p["expediente"], p["organo"], p["comunidad"], p["objeto_corto"], p["titulo"], p["link"],
                     cp.get("sin_iva"), cp.get("con_iva"), cp.get("valor_estimado"), ", ".join(p["banderas_importe"]),
                     b.get("que_piden", {}).get("resumen"), cp.get("duracion"), cp.get("prorrogas"), cp.get("forma_pago"),
                     resumen_baremo(br) if br else None, (br.get("formula_precio") or {}).get("texto"),
                     (br.get("anormalidad") or {}).get("texto"), ci.get("fecha"), ci.get("hora"), ci.get("donde"),
                     ", ".join(p["marcas"]), (p.get("nota_inclusion") or {}).get("texto"), " | ".join(p["avisos"])])
    hoja(ws, ["Nivel", "Base", "Expediente", "Órgano", "Comunidad", "Objeto", "Título original", "Enlace", "Sin IVA (€)", "Con IVA (€)",
              "Valor estimado (€)", "Banderas de importe", "Qué piden", "Duración", "Prórrogas", "Forma de pago", "Baremo",
              "Fórmula del precio", "Anormalidad", "Cierre (fecha)", "Cierre (hora)", "Dónde se presenta", "Marcas", "Por qué entra", "Avisos"],
         rows, [26, 6, 22, 30, 16, 50, 50, 30, 12, 12, 14, 22, 60, 30, 25, 40, 50, 45, 45, 12, 8, 40, 20, 50, 60])
    for row in ws.iter_rows(min_row=2, min_col=9, max_col=11):
        for c in row:
            c.number_format = '#,##0.00 "€"'

    rows = [[p["expediente"], c["criterio"], c["tipo"], c["puntos"], c["como_se_calcula"]]
            for p in data["lista_principal"] if p["bloques"] for c in p["bloques"]["baremo"]["criterios"]]
    hoja(wb.create_sheet("Baremo"), ["Expediente", "Criterio", "Tipo", "Puntos", "Cómo se calcula"], rows, [22, 45, 14, 8, 80])

    rows = []
    for p in data["lista_principal"]:
        if not p["bloques"]:
            continue
        for bloque, v in p["bloques"].items():
            fuentes = list(v.get("fuentes", []))
            if bloque == "baremo":
                fuentes += [f for c in v["criterios"] for f in c.get("fuentes", [])]
                fuentes += [f for k in ("formula_precio", "anormalidad") for f in (v.get(k) or {}).get("fuentes", [])]
            rows += [[p["expediente"], bloque, f["doc"], (p["documentos"] or {}).get(f["doc"], "feed"), f.get("pagina"), f["cita"],
                      f.get("origen", "texto")] for f in fuentes]
    hoja(wb.create_sheet("Fuentes"), ["Expediente", "Bloque", "Documento", "Archivo", "Página", "Cita literal", "Origen"],
         rows, [22, 14, 10, 40, 8, 90, 10])

    rows = [[t["base"], t["expediente"], t["organo"], t["comunidad"], t["titulo"], t["importes_feed"]["sin_iva"], t["motivo"], t["link"]]
            for t in data["tecnologia_general"]]
    hoja(wb.create_sheet("Tecnología general"), ["Base", "Expediente", "Órgano", "Comunidad", "Título", "Sin IVA (€)", "Motivo", "Enlace"],
         rows, [6, 22, 30, 16, 60, 12, 70, 30])

    emb = auditoria["embudo"]
    rows = [["Publicadas el día (643 + 1044)", emb["publicadas_el_dia"]], ["Universo por importe", emb["universo_importe"]]]
    rows += [[f"Decisión {k}", v] for k, v in emb["decisiones"].items()]
    rows += [[f"Comunidad: {k}", v] for k, v in auditoria["conteos"]["por_comunidad"].items()]
    for fuente, v in auditoria["cruces"].items():
        if isinstance(v, dict) and "registros_del_dia" in v:
            rows.append([f"Cruce {fuente}", f"{v['registros_del_dia']} del día; {v['coinciden']} coinciden; "
                                            f"{len(v['frontera_de_fecha'])} con otra fecha en PLACSP; {len(v['no_en_placsp'])} no están en PLACSP "
                                            f"({len(v['no_en_placsp_con_senal_software'])} con señal de software)"])
        elif isinstance(v, dict) and v.get("estado") == "error":
            rows.append([f"Cruce {fuente}", f"error: {v['error']}"])
    rows += [["Rectificadas del día (DOC_CN re-emitido de licitaciones anteriores)", str(auditoria["fechas"].get("rectificadas_del_dia", {}).get("por_base"))],
             ["Casos frontera DOUE / perfil", len(auditoria["fechas"].get("doue_vs_perfil", []))],
             ["Historiales sobrescritos detectados", len(auditoria["fechas"].get("historial_sobrescrito", []))]]
    hoja(wb.create_sheet("Auditoría"), ["Medida", "Valor"], rows, [70, 90])

    rows = [[d["expediente"], d["titulo"], d["motivo"]] for d in auditoria["descartes"]]
    hoja(wb.create_sheet("Descartes"), ["Expediente", "Título", "Motivo"], rows, [24, 70, 60])

    rows = [[k, v] for k, v in data["criterios"].items()]
    rows += [[f"Decisión: {d['expediente']}", f"{d['decision']}{' / ' + d['nivel'] if d.get('nivel') else ''}: {d['motivo']} ({d['autor']}, {d['fecha']})"]
             for d in decisiones]
    hoja(wb.create_sheet("Criterios y decisiones"), ["Criterio o decisión", "Detalle"], rows, [40, 120])
    wb.save(XLSX_OUT)


def escribir_md(data: dict, auditoria: dict) -> None:
    r = data["resumen"]
    L = [f"# Licitaciones de desarrollo web, software e IA publicadas el {date.fromisoformat(data['fecha']).strftime('%d/%m/%Y')} (< 70.000 € sin IVA)", ""]
    L += ["## Criterios", ""] + [f"- **{k.capitalize().replace('_', ' ')}.** {v}" for k, v in data["criterios"].items()] + [""]
    L += ["## Resultado", "",
          f"- Publicadas el día en PLACSP (643 + 1044): {r['publicadas_el_dia']}; por debajo del umbral, por lote o sin importe: {r['universo_importe']}.",
          f"- **Lista principal: {r['lista_principal']}** ({', '.join(f'{v} {k.lower()}' for k, v in r['por_nivel'].items())}).",
          f"- Tecnología general (fuera de la lista): {r['tecnologia_general']}. Excluidas por tema: {r['excluidas']}.", "",
          "| Nivel | Expediente | Órgano | Objeto | Sin IVA | Cierre |", "|---|---|---|---|---|---|"]
    for p in data["lista_principal"]:
        ci = (p["bloques"] or {}).get("cierre", {})
        L.append(f"| {p['nivel_texto']} | [{p['expediente']}]({p['link']}) | {p['organo']} | {p['objeto_corto'] or ''} "
                 f"| {eur(importe_sin_iva(p))} | {ci.get('fecha', '')} {ci.get('hora', '')} |")
    L.append("")
    for p in data["lista_principal"]:
        b = p["bloques"]
        if not b:
            continue
        cp, br, ci = b["cuanto_pagan"], b["baremo"], b["cierre"]
        L += [f"## {p['expediente']} · {p['organo']}", "",
              f"*{p['nivel_texto']}* · {p['comunidad']} · [ficha]({p['link']})", "",
              *([f"**Por qué entra.** {p['nota_inclusion']['texto']}", ""] if p.get("nota_inclusion") else []),
              f"**Qué piden.** {b['que_piden']['resumen']}", "",
              f"**Cuánto pagan.** {eur(cp['sin_iva'])} sin IVA; {eur(cp['con_iva'])} con IVA ({cp['tipo_iva']}); valor estimado {eur(cp['valor_estimado'])}. "
              f"Duración: {cp['duracion']}. Prórrogas: {cp['prorrogas']}. Pago: {cp['forma_pago']}.", "",
              "**Baremo.**", "", "| Criterio | Puntos | Cómo se calcula |", "|---|---|---|"]
        L += [f"| {c['criterio']} | {c['puntos']} | {c['como_se_calcula']} |" for c in br["criterios"]]
        L += ["", f"Fórmula del precio: `{br['formula_precio']['texto']}`.", "", f"Ofertas anormalmente bajas: {br['anormalidad']['texto']}.", "",
              f"**Cierre.** {ci['fecha']} a las {ci['hora']} (hora peninsular). Dónde: {ci['donde']}.", ""]
        if p["avisos"]:
            L += ["Avisos:", ""] + [f"- {a}" for a in p["avisos"]] + [""]
    L += ["## Tecnología general (fuera de la lista principal)", "", "| Expediente | Órgano | Título | Motivo |", "|---|---|---|---|"]
    L += [f"| {t['expediente']} | {t['organo']} | {(t['titulo'] or '')[:80]} | {t['motivo'][:120]} |" for t in data["tecnologia_general"]]
    L += ["", "## Auditoría", ""]
    for fuente, v in auditoria["cruces"].items():
        if isinstance(v, dict) and "registros_del_dia" in v:
            L.append(f"- **{fuente}:** {v['registros_del_dia']} del día; {v['coinciden']} coinciden; {len(v['frontera_de_fecha'])} están en PLACSP con otra fecha "
                     f"de primer anuncio; {len(v['no_en_placsp'])} no están en PLACSP ({len(v['no_en_placsp_con_senal_software'])} con señal de software).")
    L += [f"- **Muestreo manual:** {k}: {v}" for k, v in auditoria["cruces"].get("muestreo_manual", {}).items()]
    L += ["", "Detalle completo en `data/out/auditoria.json` y en la hoja «Auditoría» del Excel.", ""]
    MD_OUT.write_text("\n".join(L), encoding="utf-8")


def escribir_ics(data: dict) -> int:
    def esc(t: str) -> str:
        return t.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,").replace("\n", " ")
    L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//RetoLicitaciones//cierres//ES", "CALSCALE:GREGORIAN",
         "BEGIN:VTIMEZONE", "TZID:Europe/Madrid",
         "BEGIN:STANDARD", "DTSTART:19701025T030000", "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU",
         "TZOFFSETFROM:+0200", "TZOFFSETTO:+0100", "TZNAME:CET", "END:STANDARD",
         "BEGIN:DAYLIGHT", "DTSTART:19700329T020000", "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU",
         "TZOFFSETFROM:+0100", "TZOFFSETTO:+0200", "TZNAME:CEST", "END:DAYLIGHT", "END:VTIMEZONE"]
    n = 0
    for p in data["lista_principal"]:
        ci = (p["bloques"] or {}).get("cierre") or {}
        if not ci.get("fecha"):
            continue
        hms = (ci.get("hora") or "23:59")  # se conservan los segundos si el pliego los da (CCMA cierra a las 13:00:59)
        hms = (hms + ":00")[:8] if len(hms) == 5 else hms[:8]
        dt = ci["fecha"].replace("-", "") + "T" + hms.replace(":", "")
        L += ["BEGIN:VEVENT", f"UID:{p['id'].rsplit('/', 1)[-1]}@retolicitaciones", f"DTSTAMP:{data['generado'].replace('-', '')}T000000Z",
              f"DTSTART;TZID=Europe/Madrid:{dt}", f"DTEND;TZID=Europe/Madrid:{dt}",
              f"SUMMARY:{esc('Cierre licitación ' + p['expediente'] + ' · ' + p['organo'])}",
              f"DESCRIPTION:{esc(((p['bloques'] or {}).get('que_piden', {}).get('resumen') or '')[:300] + ' Dónde: ' + (ci.get('donde') or ''))}",
              f"URL:{p['link']}", "END:VEVENT"]
        n += 1
    L.append("END:VCALENDAR")
    def fold(line: str) -> str:  # RFC 5545: líneas de 75 octetos como máximo
        out, cur = [], ""
        for ch in line:
            if len((cur + ch).encode("utf-8")) > 75:
                out.append(cur)
                cur = " " + ch
            else:
                cur += ch
        return "\r\n".join(out + [cur])

    ICS_OUT.write_text("\r\n".join(fold(l) for l in L) + "\r\n", encoding="utf-8", newline="")
    return n


def run(fecha: date, **_: object) -> dict:
    data = construir(fecha)
    auditoria = read_json(AUDITORIA)
    decisiones = yaml.safe_load(DECISIONES.read_text(encoding="utf-8")) or []
    write_json(JSON_OUT, data | {"auditoria": rel(AUDITORIA)})
    escribir_xlsx(data, auditoria, decisiones)
    escribir_md(data, auditoria)
    eventos = escribir_ics(data)
    return {"lista_principal": data["resumen"], "eventos_ics": eventos,
            "salidas": [rel(p) for p in (JSON_OUT, XLSX_OUT, MD_OUT, ICS_OUT)]}
