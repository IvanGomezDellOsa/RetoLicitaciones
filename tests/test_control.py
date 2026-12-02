"""Cifras de control del 24/11/2026 contra la copia de data/raw registrada en data/manifest.json.

Esperado con estos archivos: 413 + 153 = 566. La guía dice 152 en el 1044 porque su copia era anterior a la
entrada de `CUCDCV-2026-19` (solo está en el .atom del 01/12). Se saltan si no está data/raw.
"""
from __future__ import annotations

from datetime import date

import pytest

from pipeline import ingest, selection
from pipeline.paths import FEEDS, RAW, read_json, read_jsonl_gz

FECHA = date(2026, 11, 24)
pytestmark = pytest.mark.skipif(not all((RAW / d).is_dir() for d in FEEDS.values()), reason="falta data/raw")


@pytest.fixture(scope="module")
def dia() -> dict:
    if not ingest.EXPEDIENTES.exists():
        ingest.run()
    if not selection.dia_path(FECHA).exists():
        selection.run(fecha=FECHA)
    return read_json(selection.dia_path(FECHA))


def expedientes(dia: dict) -> set[str]:
    return {e["actual"]["expediente"] for e in dia["expedientes"]}


def test_regla_canonica(dia):
    c = dia["control"]
    assert (c["643"]["canonica_entry_id"], c["1044"]["canonica_entry_id"], c["union"]["canonica_entry_id"]) == (413, 153, 566)
    assert len(dia["expedientes"]) == 566


def test_clave_expediente_organo_da_lo_mismo(dia):
    c = dia["control"]
    assert c["643"]["canonica_expediente_organo"] == 413
    assert c["1044"]["canonica_expediente_organo"] == 153


@pytest.mark.parametrize("variante, esperado", [
    ("solo_ultima_version", (414, 162)),
    ("solo_expediente", (357, 147)),
    ("contiene_doc_cn_del_dia", (476, 340)),
])
def test_variantes_descartadas(dia, variante, esperado):
    c = dia["control"]
    assert (c["643"][variante], c["1044"][variante]) == esperado


def test_procedimientos(dia):
    c = dia["control"]
    assert c["643"]["procedimientos"] == {"9": 191, "1": 161, "14": 34, "100": 19, "4": 3, "3": 2, "2": 2, "7": 1}
    assert c["1044"]["procedimientos"] == {"1": 69, "9": 48, "999": 32, "13": 2, "3": 2}


def test_historial_sobrescrito_excluido(dia):
    """Andalucía (y una vez Barbate) deja en la última versión solo la fecha del último DOC_CN (guía §4.1)."""
    sobrescritos = {
        "EXPT26-00040", "CONTR 2026 0000185738", "CONTR 2026 0000320425", "CONTR 2026 0000235705",
        "CONTR 2026 0000227011", "CONTR 2026 0000078982", "CONTR 2026 0000320294", "CONTR 2026 0000363341",
        "CONTR 2026 0000347539", "10996/2026",
    }
    assert not sobrescritos & expedientes(dia)


def test_diferencia_con_la_copia_de_la_guia(dia):
    assert "CUCDCV-2026-19" in expedientes(dia)


def test_doue_frente_a_perfil_cambia_cuatro_expedientes():
    """Usando solo la fecha del perfil del contratante el total no cambia, pero 4 expedientes cambian de día."""
    dia = FECHA.isoformat()
    cambian = {e["actual"]["expediente"] for e in read_jsonl_gz(ingest.EXPEDIENTES)
               if (selection.fecha_publicacion(e) == dia) != (selection.fecha_publicacion(e, solo_perfil=True) == dia)}
    assert cambian == {"A/SUM-034878/2026", "A/SUM-022251/2026", "PcPG/2026/829643", "PcPG/2026/829642"}
