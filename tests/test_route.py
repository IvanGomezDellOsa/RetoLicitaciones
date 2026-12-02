"""Enrutamiento: umbrales de config/rules.yaml aplicados a probabilidades de Jev y señales de reglas."""
from __future__ import annotations

from pipeline import route, rules

U = rules.load()["enrutamiento"]
SIN_SENAL = {"fuerza": "ninguna", "cpv_nucleo": []}
CON_CPV = {"fuerza": "fuerte", "cpv_nucleo": ["72200000"]}


def s(core=0.0, lic=0.0, adj=0.0, no=0.0, other=0.0, ai=0.0, web=0.0, mixed=0.0):
    return {"core_software": core, "software_license": lic, "ict_adjacent": adj, "not_ict": no, "other": other,
            "involves_ai": ai, "involves_web": web, "mixed_hardware_software": mixed}


def test_licencia_clara_se_incluye_como_licencia():
    assert route.decidir(s(lic=0.95, core=0.05), CON_CPV, U)[:2] == ("INCLUIR", "licencias")


def test_ia_o_web_fuerza_nivel_nucleo():
    d, nivel, _, marcas = route.decidir(s(lic=0.6, core=0.3, ai=0.9), CON_CPV, U)
    assert (d, nivel) == ("INCLUIR", "nucleo") and "nucleo_por_ia_o_web" in marcas


def test_inclusion_sin_senal_queda_marcada():
    assert "inclusion_sin_senal" in route.decidir(s(core=0.9), SIN_SENAL, U)[3]


def test_no_tic_se_excluye_salvo_cpv_nucleo():
    assert route.decidir(s(no=0.9), SIN_SENAL, U)[0] == "EXCLUIR"
    d, _, motivo, _ = route.decidir(s(no=0.9), CON_CPV, U)
    assert d == "REVISION" and motivo.startswith("Desacuerdo")


def test_tic_adyacente_y_banda_indeterminada_van_a_revision():
    assert route.decidir(s(adj=0.8, no=0.2), SIN_SENAL, U)[3] == ["tic_adyacente"]
    assert route.decidir(s(core=0.4, adj=0.3, no=0.3), SIN_SENAL, U)[3] == ["indeterminada"]


def test_tecnologia_general_automatica_solo_si_no_hay_rastro_de_software():
    assert route.decidir(s(adj=0.97, core=0.01, lic=0.01), SIN_SENAL, U)[0] == "TECNOLOGIA_GENERAL"
    assert route.decidir(s(adj=0.89, lic=0.11), SIN_SENAL, U)[0] == "REVISION"   # Menorca: hardware + licencia


def test_decisiones_de_revision_son_validas():
    decisiones = route.cargar_decisiones()
    assert decisiones and all(d["decision"] in route.DECISIONES_VALIDAS for d in decisiones.values())
