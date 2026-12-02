"""Carga de config/rules.yaml (una sola fuente para umbrales, listas CPV, léxico y enrutamiento)."""
from __future__ import annotations

from functools import cache

import yaml

from .paths import CONFIG


@cache
def load() -> dict:
    return yaml.safe_load((CONFIG / "rules.yaml").read_text(encoding="utf-8"))
