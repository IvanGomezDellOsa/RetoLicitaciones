"""Estado de importe y banderas de frontera (decisión D4: presupuesto base sin IVA < umbral)."""
from __future__ import annotations

from collections import Counter
from datetime import date

import pytest

from pipeline import amount
from pipeline.paths import FEEDS, RAW

U = 70000


def ev(sin, con=None, est=None, lotes=()):
    return amount.evaluar({"sin_iva": sin, "con_iva": con, "estimado": est},
                          [{"sin_iva": l} for l in lotes], U, 0.95, 0.21)


@pytest.mark.parametrize("caso, estado, banderas", [
    (ev(60450, 73144.5, 60450), "lt_umbral", {"cruza_con_iva"}),                          # Calviá 2000
    (ev(57953.8, None, 278178.24), "lt_umbral", {"cruza_valor_estimado", "iva_no_informado"}),  # ICUB
    (ev(57600, None, 59904), "lt_umbral", {"cerca_umbral_con_iva", "iva_no_informado"}),  # Tarragona
    (ev(2434.3, 2434.3, 2434.3), "lt_umbral", {"iva_igual_sin_iva"}),                     # RTVE Londres
    (ev(70000, 84700, 70000), "ge_umbral", set()),                                        # inferior estricto
    (ev(0, 0, 214300), "sin_importe", set()),
    (ev(None), "sin_importe", set()),
    (ev(150000, 181500, 150000, lotes=(100000, 50000)), "ge_umbral", {"lote_bajo_umbral"}),
])
def test_evaluar(caso, estado, banderas):
    assert caso["estado"] == estado
    assert set(caso["banderas"]) == banderas


@pytest.mark.skipif(not all((RAW / d).is_dir() for d in FEEDS.values()), reason="falta data/raw")
def test_universo_del_dia():
    from pipeline.paths import read_json
    fecha = date(2026, 11, 24)
    if not amount.universo_path(fecha).exists():
        amount.run(fecha=fecha)
    exps = read_json(amount.universo_path(fecha))["expedientes"]
    estados = Counter(e["importe"]["estado"] for e in exps)
    assert estados["lt_umbral"] == 272
    assert estados["sin_importe"] == 8
    assert estados["ge_umbral"] == sum("lote_bajo_umbral" in e["importe"]["banderas"] for e in exps)
