"""Regresión: todas las extracciones versionadas pasan el validador (citas presentes en su página)."""
from __future__ import annotations

import pytest

from pipeline import validate
from pipeline.paths import read_json

EXTRACTS = sorted(validate.EXTRACT.glob("*.json"))
pytestmark = pytest.mark.skipif(not validate.PAGINAS.is_dir(), reason="falta data/interim/paginas (ejecutar docs y prepare)")


@pytest.mark.parametrize("path", EXTRACTS, ids=[p.stem for p in EXTRACTS])
def test_extraccion_valida(path):
    ext = read_json(path)
    assert validate.check_esquema(ext) == []
    assert validate.check_citas(ext) == []
    assert validate.check_iva(ext["cuanto_pagan"]) == []
