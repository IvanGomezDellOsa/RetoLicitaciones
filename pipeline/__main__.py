"""CLI: `python -m pipeline <etapa> --fecha AAAA-MM-DD [--umbral 70000]`.

Cada etapa lee lo que dejó la anterior en disco y escribe su propia salida, así que se puede relanzar sola.
"""
from __future__ import annotations

import argparse
import importlib
import json
import sys
import time
from datetime import date

# Orden de ejecución de `all`. Cada nombre es un módulo de `pipeline` con una función `run(**opts) -> dict`.
STAGES = ["manifest", "ingest", "select", "amount", "signals", "translate", "jev", "route", "audit", "docs", "prepare", "validate", "crosscheck", "export"]
MODULES = {"select": "selection"}  # `select` choca con el módulo estándar del mismo nombre


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="pipeline", description=__doc__)
    parser.add_argument("etapa", choices=STAGES + ["all"])
    parser.add_argument("--fecha", type=date.fromisoformat, default=date(2026, 11, 24),
                        help="día de publicación objetivo (AAAA-MM-DD)")
    parser.add_argument("--umbral", type=float, default=None,
                        help="umbral de presupuesto base sin IVA en euros (por defecto, el de config/rules.yaml)")
    args = parser.parse_args(argv)
    sys.stdout.reconfigure(encoding="utf-8")

    for stage in STAGES if args.etapa == "all" else [args.etapa]:
        module = importlib.import_module(f"pipeline.{MODULES.get(stage, stage)}")
        t0 = time.perf_counter()
        summary = module.run(fecha=args.fecha, umbral=args.umbral)
        print(f"== {stage} ({time.perf_counter() - t0:.1f} s)")
        print(json.dumps(summary, ensure_ascii=False, indent=1, default=str))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
