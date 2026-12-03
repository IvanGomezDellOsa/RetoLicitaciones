"""Validadores de las extracciones de los 4 bloques."""
from __future__ import annotations

from pipeline import validate as v


def test_normalizar_ignora_saltos_guiones_y_comillas():
    pagina = "El objeto del contrato es la adqui-\nsición de «tres» licencias de software"
    assert v.normalizar("la adquisición de \"tres\" licencias de software") in v.normalizar(pagina)


def test_iva():
    assert v.check_iva({"sin_iva": 33600, "con_iva": 40656, "tipo_iva": "21%"}) == []
    assert v.check_iva({"sin_iva": 30492, "con_iva": 30942, "tipo_iva": "21%"})          # Burgos: cifra incoherente
    assert v.check_iva({"sin_iva": 2434.3, "con_iva": 2434.3, "tipo_iva": "exento"}) == []
    assert v.check_iva({"sin_iva": 100, "con_iva": "No consta en el pliego", "tipo_iva": "21%"}) == []


def test_baremo():
    crit = [{"criterio": "precio", "tipo": "formula", "puntos": 55}, {"criterio": "memoria", "tipo": "juicio_valor", "puntos": 45}]
    assert v.check_baremo({"criterios": crit, "total": 100}, [], "abierto") == []
    assert v.check_baremo({"criterios": crit[:1], "total": 100}, [], "abierto")             # no suma el total
    assert v.check_baremo({"criterios": crit, "total": 100}, [55, 25], "abierto")           # distinto del feed
    assert v.check_baremo({"criterios": crit, "total": 100}, [], "Abierto simplificado abreviado (159.6)")
    assert v.check_baremo({"criterios": crit, "total": 100}, [], "abierto simplificado")    # juicio de valor > 25 %


def test_cierre():
    assert v.check_cierre({"fecha": "2026-11-24"}, "2026-11-24", "Andalucía")
    assert v.check_cierre({"fecha": "2026-12-09", "zona": "Europe/Madrid"}, "2026-11-24", "Andalucía") == []
    assert v.check_cierre({"fecha": "2026-12-09", "zona": "Europe/Madrid"}, "2026-11-24", "Canarias")


def test_cita_inexistente_falla(tmp_path, monkeypatch):
    carpeta = tmp_path / "c" / "d"
    carpeta.mkdir(parents=True)
    (carpeta / "p001.txt").write_text("Pt=(Ofx/Oft) x Pmax.", encoding="utf-8")
    monkeypatch.setattr(v, "PAGINAS", tmp_path)
    ext = {"carpeta": "c", "documentos": {"PCAP": "d"}, "que_piden": {"fuentes": [{"doc": "PCAP", "pagina": 1, "cita": "Pt=(Ofx/Oft) x Pmax."}]},
           "cuanto_pagan": {"fuentes": [{"doc": "PCAP", "pagina": 1, "cita": "100 puntos"}]}, "baremo": {}, "cierre": {"fuentes": []}}
    fallos = v.check_citas(ext)
    assert len(fallos) == 1 and "cuanto_pagan" in fallos[0]


def test_cita_en_imagen_exige_verificacion_visual():
    imagen = {"doc": "PCAP", "pagina": 21, "origen": "imagen", "cita": "Y = M x X / K"}
    ext = {"carpeta": "c", "documentos": {"PCAP": "d"}, "que_piden": {"fuentes": []}, "cuanto_pagan": {"fuentes": []},
           "baremo": {"formula_precio": {"fuentes": [imagen]}}, "cierre": {"fuentes": []}}
    fallos = v.check_citas(ext)
    assert len(fallos) == 1 and "sin verificación visual" in fallos[0]
    assert v.citas_en_imagen(ext) == []
    imagen["verificado_visual"] = "2026-12-03"
    assert v.check_citas(ext) == []
    assert len(v.citas_en_imagen(ext)) == 1
