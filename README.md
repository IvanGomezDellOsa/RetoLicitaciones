# RetoLicitaciones

Pipeline reproducible que lista las licitaciones de software, web e IA publicadas en España en un día dado (el reto: 24/11/2026, importe < 70.000 €) a partir de los datos abiertos de PLACSP, con los cuatro bloques de los pliegos citados por página.

Criterios de la lista:

- **Fecha:** primera publicación del anuncio de licitación (`DOC_CN`) el día pedido, uniendo todas las versiones del expediente en los conjuntos 643 y 1044 de PLACSP.
- **Importe:** presupuesto base de licitación sin IVA inferior a 70.000 €. Se muestran siempre las tres cifras (sin IVA, con IVA y valor estimado) y se marca lo que cruza el umbral por otra vía.
- **Tema:** desarrollo web, software e IA. La lista principal tiene dos niveles visibles: *Desarrollo, plataformas e IA* (desarrollo, implantación, plataformas, IA) y *Licencias y suscripciones de software* (suscripción, renovación o soporte de software comercial), con un filtro «solo desarrollo». Hardware, administración de sistemas, redes, telecomunicaciones y su mantenimiento van aparte, en *Tecnología general*.

Revisión de la guía técnica, decisiones y plan: [docs/01-revision-guia-y-plan.md](docs/01-revision-guia-y-plan.md).

## Cómo reproducir (provisional)

Requisitos: Python 3.11 o superior. Los insumos (`.atom` de los conjuntos 643 y 1044 de PLACSP y los PDF descargados a mano) van en `data/raw/`, que no se versiona; `data/manifest.json` registra el tamaño y el SHA-256 de cada archivo usado.

```powershell
py -3.13 -m venv .venv
.venv\Scripts\python -m pip install -e ".[dev]"
.venv\Scripts\python -m pipeline all --fecha 2026-11-24
.venv\Scripts\python -m pytest
```

Cada etapa se puede lanzar sola (`manifest`, `ingest`, `select`, `amount`, `signals`, `translate`, `jev`, `route`, `audit`, `docs`, `prepare`, `validate`, `crosscheck`, `export`) y escribe su salida a disco. La clave de TypeSafe va en `.env` (ver `.env.example`); sin clave, la etapa `jev` se salta y lo avisa.

Qué deja cada parte:

- `data/out/clasificacion.json`: decisión por expediente del universo (INCLUIR, TECNOLOGIA_GENERAL, EXCLUIR), con señales, probabilidades de Jev y motivo.
- `data/review/decisiones_revision.yaml`: decisiones humanas y lecturas de pliego que se aplican por encima del clasificador.
- `data/out/docs_manifest.json`: pliegos descargados (URL, hash, tamaño, estado); los PDF quedan en `data/raw/pliegos/`.
- `data/out/licitaciones.xlsx`, `.json`, `.md` y `cierres.ics`: el entregable (lista principal con los 4 bloques, Tecnología general, auditoría y criterios).
- `data/out/auditoria.json`: conteos, embudo, descartes con motivo, casos frontera de fecha y cruces con Socrata, Euskadi, La Rioja, Madrid, Galicia y TED.
- `data/out/extract/*.json`: los 4 bloques de cada licitación, con cita literal y página. Los escribe Claude en la sesión (licencia de prototipo); `pipeline validate` comprueba que cada cita está en su página y deja el informe en `data/review/validacion.md`.
