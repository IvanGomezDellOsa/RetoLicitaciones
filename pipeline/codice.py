"""Lectura de entradas Atom/CODICE de PLACSP (especificación de sindicación, CODICE 2.x).

Los namespaces se resuelven con `{*}` para no acoplarse a los prefijos. Las URIs las decodifica el parser
(`&amp;` -> `&`); nunca se extraen con expresiones regulares sobre el texto crudo (trampa 6.1 de la guía).
"""
from __future__ import annotations

from pathlib import Path
from typing import BinaryIO, Iterator

from lxml import etree

ATOM_ENTRY = "{http://www.w3.org/2005/Atom}entry"
TOMBSTONE = "{http://purl.org/atompub/tombstones/1.0}deleted-entry"

# SyndicationTenderingProcessCode 2.07. Los códigos fuera de lista (p. ej. 14) se conservan con etiqueta.
PROCEDURES = {
    "1": "Abierto", "2": "Restringido", "3": "Negociado sin publicidad", "4": "Negociado con publicidad",
    "6": "Contrato menor", "7": "Derivado de acuerdo marco", "9": "Abierto simplificado",
    "10": "Asociación para la innovación", "13": "Licitación con negociación", "100": "Normas internas",
    "999": "Otros",
}
# ContractCode 2.08: solo los códigos citados en la guía; el resto se muestra con su número.
CONTRACT_TYPES = {"1": "Suministros", "2": "Servicios", "3": "Obras", "7": "Administrativo especial", "8": "Privado"}
# NUTS 2 de España -> comunidad autónoma.
NUTS2 = {
    "ES11": "Galicia", "ES12": "Principado de Asturias", "ES13": "Cantabria", "ES21": "País Vasco",
    "ES22": "Comunidad Foral de Navarra", "ES23": "La Rioja", "ES24": "Aragón", "ES30": "Comunidad de Madrid",
    "ES41": "Castilla y León", "ES42": "Castilla-La Mancha", "ES43": "Extremadura", "ES51": "Cataluña",
    "ES52": "Comunitat Valenciana", "ES53": "Illes Balears", "ES61": "Andalucía", "ES62": "Región de Murcia",
    "ES63": "Ceuta", "ES64": "Melilla", "ES70": "Canarias",
}
SIN_TERRITORIO = "Estatal / sin territorio"
DOC_REFS = {
    "LegalDocumentReference": "PCAP",
    "TechnicalDocumentReference": "PPT",
    "AdditionalDocumentReference": "Adicional",
}


def _t(el: etree._Element | None, path: str | None = None) -> str | None:
    if el is not None and path:
        el = el.find(path)
    if el is None or el.text is None:
        return None
    text = el.text.strip()
    return text or None


def _num(el: etree._Element | None, path: str) -> float | None:
    v = _t(el, path)
    try:
        return float(v) if v else None
    except ValueError:
        return None


def _cpvs(el: etree._Element | None) -> list[str]:
    if el is None:
        return []
    return sorted({c.text.strip() for c in el.iterfind("{*}RequiredCommodityClassification/{*}ItemClassificationCode") if c.text})


def comunidad(nuts: str | None) -> str:
    return NUTS2.get((nuts or "")[:4], SIN_TERRITORIO)


def procedure_label(code: str | None) -> str | None:
    if code is None:
        return None
    return PROCEDURES.get(code, f"Código no catalogado ({code})")


def _document(ref: etree._Element, tipo: str) -> dict:
    return {
        "tipo": tipo,
        "nombre": _t(ref, "{*}ID"),
        "uri": _t(ref, "{*}Attachment/{*}ExternalReference/{*}URI"),
        "hash": _t(ref, "{*}Attachment/{*}ExternalReference/{*}DocumentHash"),
    }


def parse_entry(entry: etree._Element) -> dict:
    """Una versión de un expediente tal como viene en una entrada Atom."""
    cfs = entry.find("{*}ContractFolderStatus")
    link = entry.find("{*}link")
    party = cfs.find("{*}LocatedContractingParty/{*}Party") if cfs is not None else None
    pp = cfs.find("{*}ProcurementProject") if cfs is not None else None
    tp = cfs.find("{*}TenderingProcess") if cfs is not None else None

    org_ids = {}
    if party is not None:
        for pid in party.iterfind("{*}PartyIdentification/{*}ID"):
            if pid.text:
                org_ids[pid.get("schemeName") or "?"] = pid.text.strip()

    lotes = []
    if cfs is not None:
        for lot in cfs.iterfind("{*}ProcurementProjectLot"):
            lpp = lot.find("{*}ProcurementProject")
            lotes.append({
                "id": _t(lot, "{*}ID"),
                "nombre": _t(lpp, "{*}Name"),
                "sin_iva": _num(lpp, "{*}BudgetAmount/{*}TaxExclusiveAmount") if lpp is not None else None,
                "con_iva": _num(lpp, "{*}BudgetAmount/{*}TotalAmount") if lpp is not None else None,
                "cpv": _cpvs(lpp),
            })

    period = pp.find("{*}PlannedPeriod") if pp is not None else None
    duration = None
    if period is not None:
        measure = period.find("{*}DurationMeasure")
        duration = {
            "valor": _t(measure),
            "unidad": measure.get("unitCode") if measure is not None else None,
            "inicio": _t(period, "{*}StartDate"),
            "fin": _t(period, "{*}EndDate"),
        }

    docs = []
    if cfs is not None:
        for tag, tipo in DOC_REFS.items():
            docs += [_document(ref, tipo) for ref in cfs.iterfind(f"{{*}}{tag}")]
        docs += [_document(ref, "General") for ref in cfs.iterfind("{*}GeneralDocument/{*}GeneralDocumentDocumentReference")]

    criterios = []
    if cfs is not None:
        for c in cfs.iterfind("{*}TenderingTerms/{*}AwardingTerms/{*}AwardingCriteria"):
            criterios.append({
                "tipo": _t(c, "{*}AwardingCriteriaTypeCode"),
                "subtipo": _t(c, "{*}AwardingCriteriaSubTypeCode"),
                "descripcion": _t(c, "{*}Description"),
                "peso": _num(c, "{*}WeightNumeric"),
            })

    avisos = []
    if cfs is not None:
        for vni in cfs.iterfind("{*}ValidNoticeInfo"):
            code = _t(vni, "{*}NoticeTypeCode")
            for aps in vni.iterfind("{*}AdditionalPublicationStatus"):
                media = _t(aps, "{*}PublicationMediaName")
                for d in aps.iter("{*}IssueDate"):
                    if d.text:
                        # IssueDate viene como fecha sin hora (AAAA-MM-DD, hora peninsular): se compara tal cual.
                        avisos.append({"tipo": code, "medio": media, "fecha": d.text.strip()[:10]})

    lugar_nuts = _t(pp, "{*}RealizedLocation/{*}CountrySubentityCode") if pp is not None else None
    org_nuts = _t(party, "{*}PostalAddress/{*}CountrySubentityCode") if party is not None else None
    proc = _t(tp, "{*}ProcedureCode") if tp is not None else None
    tipo = _t(pp, "{*}TypeCode") if pp is not None else None

    return {
        "updated": _t(entry, "{*}updated"),
        "expediente": _t(cfs, "{*}ContractFolderID") if cfs is not None else None,
        "estado": _t(cfs, "{*}ContractFolderStatusCode") if cfs is not None else None,
        "titulo": _t(entry, "{*}title"),
        "objeto": _t(pp, "{*}Name") if pp is not None else None,
        "resumen": _t(entry, "{*}summary"),
        "link": link.get("href") if link is not None else None,
        "organo": {
            "nombre": _t(party, "{*}PartyName/{*}Name") if party is not None else None,
            "ids": org_ids,
            "nuts": org_nuts,
        },
        "tipo_contrato": {"codigo": tipo, "etiqueta": CONTRACT_TYPES.get(tipo or "")},
        "procedimiento": {"codigo": proc, "etiqueta": procedure_label(proc)},
        "cpv": _cpvs(pp),
        "lotes": lotes,
        "importes": {
            "sin_iva": _num(pp, "{*}BudgetAmount/{*}TaxExclusiveAmount") if pp is not None else None,
            "con_iva": _num(pp, "{*}BudgetAmount/{*}TotalAmount") if pp is not None else None,
            "estimado": _num(pp, "{*}BudgetAmount/{*}EstimatedOverallContractAmount") if pp is not None else None,
        },
        "duracion": duration,
        "opciones": _t(pp, "{*}ContractExtension/{*}OptionsDescription") if pp is not None else None,
        "cierre": {
            "fecha": _t(tp, "{*}TenderSubmissionDeadlinePeriod/{*}EndDate") if tp is not None else None,
            "hora": _t(tp, "{*}TenderSubmissionDeadlinePeriod/{*}EndTime") if tp is not None else None,
        },
        "lugar_nuts": lugar_nuts,
        "comunidad": comunidad(lugar_nuts if comunidad(lugar_nuts) != SIN_TERRITORIO else org_nuts),
        "documentos": docs,
        "criterios": criterios,
        "avisos": avisos,
    }


def iter_feed(path: Path | BinaryIO) -> Iterator[tuple[str, dict]]:
    """Recorre un .atom (ruta o archivo abierto, p. ej. dentro de un ZIP) en streaming. Devuelve ("entry", {id, version}) o ("deleted", {ref, when, tipo})."""
    for _, el in etree.iterparse(str(path) if isinstance(path, Path) else path, events=("end",), tag=(ATOM_ENTRY, TOMBSTONE), huge_tree=True):
        if el.tag == TOMBSTONE:
            comment = el.find("{*}comment")
            yield "deleted", {"ref": el.get("ref"), "when": el.get("when"),
                              "tipo": comment.get("type") if comment is not None else None}
        else:
            yield "entry", {"id": _t(el, "{*}id"), "version": parse_entry(el)}
        el.clear(keep_tail=False)
        while el.getprevious() is not None:
            del el.getparent()[0]
