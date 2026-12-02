# Revisión de la guía técnica y plan de trabajo

Primer entregable: revisión crítica de `GrokBot - Guia para Claude Code.md` (en adelante, «la guía») y plan paso a paso. Todavía no hay código del pipeline: se escribe cuando el plan esté aprobado.

## 0. Estado de partida

- El repositorio tiene solo un `README.md` (codificado en **UTF-16 LE con CRLF**: conviene pasarlo a UTF-8, porque GitHub y muchas herramientas lo leen mal).
- `.gitignore` creado y subido (rama `claude/project-thread-hv3uyo`), excluyendo `data/raw/`, `.env*`, cachés de Python y `node_modules/.next/.vercel`.
- **`data/raw/` no existe en el clon con el que trabajo.** Está en la máquina local (no se versiona, como debe ser). Además, el entorno cloud de esta sesión tiene la red cerrada a todas las fuentes (PLACSP, contractaciopublica.cat, Socrata, TypeSafe, la página del reto): todas devuelven 403 del proxy. Antes de la Etapa 1 hay que decidir dónde corre el pipeline (§3, decisión D1).
- **Inventario de `data/raw/` (revisión de solo lectura en la máquina local, 02/12/2026):** 643 = 122 `.atom` (~1,84 GB descomprimidos; último archivo del 30/11), 1044 = 52 `.atom` (~275 MB; último del 01/12), 3 PDF de AMTEGA, OpenPLACSP (~620 MB, con JDK) y la guía. No hay `.zip` de datos: no se puede comparar el SHA-256 de §5 de la guía; se registrará el hash de cada `.atom`. Los feeds incluyen `<at:deleted-entry>` (bajas `CERRADA`) que hay que procesar.
- **Herramientas locales:** Python por defecto 3.10 (usar `py -3.13`), `pdftotext` 4.06 de **xpdf** (no poppler; sin `pdftoppm`), git, Node 24. Renderizado de páginas con PyMuPDF, que no depende de poppler.
- **El clon local no tiene commits ni `.gitignore`:** un `git add .` hoy subiría ~2,7 GB. Antes de cualquier operación de Git local hay que traer la rama de trabajo, que ya trae el `.gitignore`.
- Por eso, **las cifras de la guía (413 / 152 / 565, el embudo 53 → 27 → 17, hashes y páginas de pliegos) no las pude verificar todavía.** Lo que sí revisé: coherencia interna, aritmética, artículos de la LCSP/RGLCAP y diseño del pipeline.

## 1. Lo que está bien y se mantiene

La guía es sólida. En particular:

1. **Fecha canónica = primer `DOC_CN` uniendo versiones**, con las tres capas de por qué (`updated`, «contiene un DOC_CN», última versión). Es el núcleo del reto y está bien razonado.
2. **No deduplicar solo por `ContractFolderID`** (colisiones entre órganos).
3. **Tres importes visibles + umbral explícito + zona gris.** Deja al evaluador aplicar otro criterio.
4. **Trazabilidad `{doc, pagina, cita}` y «No consta en el pliego» en vez de relleno.**
5. **Trampas concretas** (UA invertido, `&amp;`, fórmula como imagen, Socrata pisando fechas, CPV 48952000). Son el tipo de detalle que demuestra trabajo real.
6. **Arquitectura**: pipeline local de una corrida + web estática. Correcta para una foto de un día.

Comprobaciones aritméticas que cuadran: 24.000 × 1,21 = 29.040; 60.450 × 1,21 = 73.144,50; 57.953,80 × 1,21 = 70.124,10; 33.600 × 1,21 = 40.656; 25.200 × 1,21 = 30.492; ejemplo del art. 85 (media 83.750 → umbral 75.375; con medias de bajas, 73.750). Los artículos citados (100.1, 101.2, 118, 145.4, 145.7, 146.2, 149, 159.6, 29.2, 198.4) dicen lo que la guía les atribuye.

## 2. Errores, riesgos y mejoras

Ordenados por impacto en el resultado que se evalúa («comprobaremos contra la lista real de ese día»).

### 2.1 Alto impacto (afectan a qué entra en la lista)

**A. La recuperación (recall) depende de un prefiltro que nadie audita.** El embudo revisa a mano solo lo que pasó CPV 72/48 o léxico (53). Lo que no tenga ese CPV ni esas palabras se pierde sin rastro. La propia guía deja como *opcional* puntuar el resto (Etapa 2, paso 5).
*Propuesta:* hacerlo **obligatorio**, y sin API: los expedientes del 24/11 con PBL < 70.000 € son unos cientos. Una revisión exhaustiva de título + CPV + órgano de todos ellos (lo hago en la sesión, con el motivo de cada descarte guardado) es barata y convierte «creemos que no se nos escapa nada» en «miramos los N uno por uno». Es el argumento más fuerte frente a «la lista real».

**B. El historial sobrescrito (Andalucía) también puede venir de meses anteriores.** La regla une versiones *del ZIP de noviembre*. Si una licitación de octubre no tuvo ninguna versión en noviembre antes de una rectificación que borra el historial, el ZIP de noviembre solo verá el `DOC_CN` re-emitido del 24/11 y la contará como nueva.
*Propuesta:* ingerir también el ZIP 1044 de **octubre** (y septiembre si es barato; el 1044 pesa ~13 MB/mes) y marcar como sospechoso cualquier expediente del 24/11 que ya exista en meses anteriores. Para el 643 basta con comprobarlo para los candidatos finales.

**C. Clave de deduplicación: probablemente exista una mejor.** En PLACSP el `entry/id` de Atom suele ser un identificador estable de la licitación (no de la versión). La guía lo trata como «identifica la entrada». *Primera comprobación (8 archivos por conjunto):* el `<id>` se repite solo entre versiones de la misma licitación; ningún `<id>` tuvo dos `ContractFolderID` y ningún par `(ContractFolderID, órgano)` tuvo dos `<id>`. Es la clave natural; `(ContractFolderID, órgano)` queda como comprobación cruzada. Se confirma sobre todos los archivos en la Etapa 1.

**D. Qué `IssueDate` de un `DOC_CN`.** Un `ValidNoticeInfo` puede tener varios `AdditionalPublicationStatus` (perfil del contratante, DOUE, BOE), cada uno con su fecha. Tomar el mínimo de todos puede elegir la fecha de envío al DOUE en lugar de la de publicación en el perfil. *Propuesta:* usar la del medio «Perfil del contratante» (o equivalente de la plataforma) y guardar las demás; medir si cambia algún expediente.

**E. Alcance temático: falta decidir explícitamente qué significa «relacionadas con desarrollo web, software e IA».** De las 17 candidatas, seis son renovación de licencias, dos son principalmente hardware o telecomunicaciones (RTVE línea Internet/firewall, 2.434 €; Menorca equipos + AutoCAD), una es digitalización de archivo (Reus, que la propia guía §5.2 suele dejar fuera) y ninguna es de IA. No es un error de la guía, pero sí la decisión con más impacto en el resultado.
*Propuesta:* tres niveles visibles en lista, Excel y web: **núcleo** (desarrollo, implantación, SaaS configurado, mantenimiento de aplicaciones, IA), **licencias de software** e **TIC adyacente / zona gris** (hardware con software, telecom, digitalización, hospedaje). La lista principal = núcleo + licencias, con la zona gris al lado y nunca oculta. Así se cubre cualquier lectura del evaluador.

**F. Comunidad autónoma ≠ conjunto de origen.** La tabla 643/1044 describe *plataformas*, no territorio: Universidad de Sevilla (Andalucía) y el Área de Cultura del Ayuntamiento de Madrid vienen por el 643. El filtro «comunidad» de la web no puede derivarse del conjunto. *Propuesta:* sacarlo de la dirección del órgano o del lugar de ejecución del CODICE (código NUTS / `CountrySubentityCode`) y medir cuántos quedan sin comunidad.

### 2.2 Impacto medio (afectan a los 4 bloques o a la credibilidad)

**G. Cifras de la guía como hipótesis, no como verdad.** La guía dice «comprobado» en hashes, páginas y conteos, pero vienen de otra sesión de IA y no hay forma de re-ejecutar aquel análisis. Las trato como hipótesis: si el pipeline no las reproduce, se explica la diferencia expediente por expediente, pero no se fuerza el resultado para que cuadre. Además, si el ZIP de noviembre se descargó antes de fin de mes, el definitivo (ya cerrado) tendrá más versiones y las cifras pueden moverse un poco por estados o bajas posteriores. Hay que registrar fecha y SHA-256 del ZIP usado.

**H. Error en la sensibilidad (§8.3).** «Exigiendo con IVA < 70.000 € queda fuera Calviá (15 o 16 según el estimado)» está mal: con IVA quedan fuera **Calviá (73.144,50 €) e ICUB (70.124,10 €)**, así que son **15** sin importar el estimado. Además, **Diputació de Tarragona (GLPI SaaS)** queda a 69.696 € con IVA (frontera real que la guía no marca) y no se informa su valor estimado: si tiene prórrogas, también puede cruzar.

**I. Hora de cierre en Canarias.** La guía dice «normalizar a Europe/Madrid». Los órganos canarios suelen fijar el plazo en **hora canaria** (UTC+0 en noviembre). Si el PCAP dice «hora canaria», hay que transcribirlo así y convertir con `Atlantic/Canary`.

**J. Importes ausentes o no comparables.** Faltan reglas para: PBL vacío o 0 (acuerdos marco, precios unitarios), importes por lote sin total, y el 1044 sin `TotalAmount`. *Propuesta:* nunca descartar por importe ausente: va a zona gris con motivo «importe no informado en el feed» y se completa desde el pliego.

**K. Prefiltro léxico: faltan términos y sobran ambigüedades.** Faltan, entre otros: «ciberseguridad», «datos / big data / business intelligence / cuadro de mando», «automatización / RPA», «algoritmo», «IA generativa / LLM», «SIG / geoportal / visor», «administración electrónica / tramitación electrónica», «e-learning / LMS / Moodle», «WordPress / Drupal», «accesibilidad web», «app móvil»; y las variantes del punto volado catalán (`l·l`, `l.l`, `ŀl`). Ambiguos que solo deben sumar con otro indicio: «licencia» (de obras, de taxi), «aplicación» (de pintura, de fitosanitarios), «plataforma», «desarrollo», «digital». `\bIA\b` tiene que ser sensible a mayúsculas. Revisar también la rama CPV 488xxxxx (servidores y hardware dentro de 48).

**L. Normativa a confirmar antes de citarla en la entrega.** No pude verificar sin red: (1) que la reducción «en un tercio» de los porcentajes del art. 85 RGLCAP esté en el propio art. 85 y no en otro precepto; (2) el umbral vigente del art. 159.1 (procedimiento simplificado) tras las reformas. Se confirma contra el texto consolidado del BOE antes de usarlo en validadores o en la web.

### 2.3 Diseño, alcance y entrega

**M. TypeSafe Jev: aporta poco y añade una dependencia que el evaluador no puede reproducir.** Sobre ~50–300 textos, Claude ya los clasifica (y los entiende en ca/eu/gl sin traducir). Traducir con Claude para que otro clasificador decida es circular, y los umbrales 0,7 / 0,3 son arbitrarios sin un conjunto etiquetado. Tampoco pude comprobar la API (red cerrada). *Mi recomendación:* clasificación principal por reglas + revisión exhaustiva (punto A), y Jev solo como **segunda opinión** medida contra esas etiquetas (tabla de acuerdo/desacuerdo), si tienes clave y un motivo para incluirlo (por ejemplo, que la empresa lo valore). Si no, se puede quitar sin perder nada. Decisión D2.

**N. Contradicción en la web: el MCP necesita los datos.** La guía dice «datos servidos desde `public/`, no importados en funciones», pero la ruta MCP es una función y necesita leerlos. Con un JSON de cientos de KB, importarlo en la función es trivial (el límite de 250 MB no aplica). *Propuesta:* un único `licitaciones.json` importado por la ruta MCP y servido también como estático para la web.

**O. Excel: una fila por licitación primero.** «Una hoja por bloque» obliga al evaluador a cruzar hojas. *Propuesta:* hoja principal plana (datos básicos + 4 bloques resumidos + enlaces + nivel temático + zona gris), y hojas de detalle (baremo criterio a criterio, fuentes con página y cita, auditoría, descartes).

**P. Afirmaciones de entorno que caducan rápido.** Paquetes `mcp-handler@2` + `@modelcontextprotocol/server@2`, cambios de la spec MCP del 2026-07-28, límites de Vercel Hobby y planes de Claude/ChatGPT con conectores: se verifican contra la documentación en el momento de implementar, no se copian de la guía.

**Q. Contratos menores con publicidad.** La exclusión del 1143 es correcta, pero algunos portales (Cataluña, por ejemplo) publican invitaciones a contratos menores con anuncio; el cruce de Socrata ya encontró dos «contracte menor». Conviene una línea en el informe: «se excluyen aunque tengan anuncio, porque no tienen PCAP/PPT ni baremo» y listarlos aparte si aparecen.

**R. Alcance: priorizar lo que se evalúa.** La guía planea cruces con 7 CCAA, TED, BOE, Jev, web, MCP, `.ics`… El evaluador compara una lista y lee 4 bloques. Propongo este orden de corte si falta tiempo: (1) lista correcta + 4 bloques con cita, (2) auditoría y Excel, (3) web, (4) MCP, (5) cruces regionales completos, TED, BOE y `.ics`. Andalucía y Navarra sin dataset al día: control por muestreo, declarado.

**S. Reproducibilidad de la extracción.** La extracción de los 4 bloques la hago en la sesión: no es código re-ejecutable. Se compensa versionando cada `extract/<id>.json`, los PDF usados (hash) y un validador que se puede re-ejecutar. Hay que decirlo en el README tal cual.

## 3. Decisiones que necesito

- **D1. Dónde corre el pipeline.** Opciones: (a) en tu PC, donde ya están `data/raw/` y hay red a las fuentes, mediante una sesión de control remoto que yo dirijo; (b) abrir la red del entorno cloud a los hosts de PLACSP y regionales, volver a bajar los ZIP (~200 MB) y subir los 3 PDF de Galicia. Recomiendo **(a)**: los insumos ya están, los captchas ya se resolvieron y no hay que tocar la configuración.
- **D2. Jev:** ¿se mantiene como segunda opinión, como clasificador principal, o se quita? (recomiendo segunda opinión o quitarlo; punto M).
- **D3. Alcance temático:** ¿lista principal = núcleo + licencias, con TIC adyacente en zona gris? (punto E).
- **D4. Umbral:** confirmar PBL sin IVA < 70.000 € como criterio, con IVA y valor estimado como zona gris.

## 4. Plan paso a paso

Cada paso termina con algo verificable. Nada de diseño web hasta tener datos validados y acordar la estructura.

| # | Paso | Resultado verificable |
|---|---|---|
| 0 | Preparación: README a UTF-8, estructura `pipeline/`, `data/out/`, `docs/`, entorno Python fijado (`pyproject.toml`) y registro de insumos (`data/manifest.json`: archivo, tamaño, SHA-256, fecha) | Manifest generado sobre `data/raw/` |
| 1 | **Ingesta y normalización** de 643 + 1044 (noviembre; 1044 también octubre) con parser XML real; modelo interno por expediente con historia completa de `DOC_CN`, versión vigente, importes, CPV, lotes, documentos, órgano con NIF/DIR3/ID plataforma, comunidad por NUTS | Parquet/JSON intermedio + conteos por archivo |
| 2 | **Fecha canónica y deduplicación.** Verificar `entry/id` como clave estable (C), medio del `IssueDate` (D), sospechosos por historial previo (B) | Reproducir 413 / 152 / 565 y las cifras de sensibilidad de §8.1 como **tests**; cada diferencia explicada |
| 3 | **Importe** (umbral, zona gris por IVA, valor estimado, lotes, importe ausente) | Conteo por tramo y lista de frontera |
| 4 | **Selección temática:** prefiltro ancho (CPV + léxico ampliado, K) para medir; después **revisión exhaustiva** de todos los expedientes del día < 70.000 € (A), con etiqueta núcleo / licencias / adyacente / fuera y motivo; Jev según D2 | `clasificacion.json` con motivo por expediente; comparación con las 17 de §8.3 (ninguna desaparece sin motivo) |
| 5 | **Descarga de pliegos** de las candidatas (UA por host, `&amp;` decodificado, `DocumentHash` validado, magic bytes); Galicia desde los PDF locales | `docs_manifest.json` con URL, hash, tamaño, origen |
| 6 | **Preparación de texto:** `pdftotext -layout` por página, limpieza de bandas de firma, detección de secciones, PNG de páginas de baremo y de huecos | Carpeta por documento con páginas y PNG |
| 7 | **Extracción de los 4 bloques**, primero los 3 casos de prueba (Antequera, ICUB, Burgos) comparados con §7.5, después el resto | `extract/<id>.json` con cita por campo |
| 8 | **Validadores:** esquema, cita presente en la página, IVA, suma del baremo vs `WeightNumeric`, reglas 159.6 / 159, cierre posterior a publicación, zona horaria (I) | Informe de validación; fallos a cola de revisión, sin autocorrección |
| 9 | **Cruces** priorizados: Cataluña (Socrata, con casos frontera de fecha), Euskadi, La Rioja; Madrid y Galicia si da tiempo; TED solo software; Andalucía/Navarra por muestreo declarado | `auditoria.json` con faltantes listados |
| 10 | **Exportación:** `licitaciones.json`, `.xlsx` (hoja plana + detalle, O), `.md`, `auditoria.json` | Archivos en `data/out/` |
| 11 | **Pausa: acordar contigo el diseño web** (estructura, vistas, filtros) | — |
| 12 | Web estática + descarga Excel + MCP de solo lectura en Vercel (N, P) | Despliegue + prueba con el inspector MCP |
| 13 | README final: criterios, decisiones, licencias de prototipo, cómo reproducir, limitaciones | README revisado |

**Control de calidad durante todo el plan:** cada etapa escribe a disco y es re-ejecutable por separado; las cifras de control son tests; ningún dato sin fuente; ninguna desaparición sin motivo registrado.
