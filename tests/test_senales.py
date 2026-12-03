"""Señales de reglas: léxico multilingüe, falsos positivos de CPV y control contra el prefiltro de la guía."""
from __future__ import annotations

from datetime import date

import pytest

from pipeline import rules, signals
from pipeline.paths import FEEDS, RAW, read_json

R = signals.Reglas(rules.load())


@pytest.mark.parametrize("texto", ["Obras en la vía pública", "Servicio de media maratón", "Material de higiene"])
def test_ia_no_captura_palabras_comunes(texto):
    assert "ia_sigla" not in R.evaluar(texto, [])["lexico"]


@pytest.mark.parametrize("texto", ["Sistema de IA para expedientes", "Servei d'intel·ligència artificial",
                                   "Servei d'intel.ligència artificial", "Servei d'inteŀligència artificial",
                                   "Plataforma de intelixencia artificial", "Adimen artifizialeko sistema"])
def test_ia_multilingue(texto):
    assert {"ia", "ia_sigla"} & set(R.evaluar(texto, [])["lexico"])


def test_megafonia_es_falso_positivo():
    s = R.evaluar("Suministro e instalación del sistema de megafonía", ["48952000"])
    assert s["cpv_nucleo"] == [] and s["fuerza"] == "debil"


def test_ambiguas_solas_no_son_senal():
    s = R.evaluar("Alquiler de plataformas elevadoras para el desarrollo de la campaña", ["34952000"])
    assert s["ambiguas"] and s["fuerza"] == "ninguna"


@pytest.mark.skipif(not all((RAW / d).is_dir() for d in FEEDS.values()), reason="falta data/raw")
def test_prefiltro_de_la_guia_sigue_dando_53_y_27():
    fecha = date(2026, 11, 24)
    if not signals.senales_path(fecha).exists():
        signals.run(fecha=fecha)
    c = read_json(signals.senales_path(fecha))["resumen"]["prefiltro_guia"]
    assert (c["643"]["prefiltro"], c["1044"]["prefiltro"]) == (37, 16)
    assert (c["643"]["prefiltro_lt_umbral"], c["1044"]["prefiltro_lt_umbral"]) == (16, 11)
