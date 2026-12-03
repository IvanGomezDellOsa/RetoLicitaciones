# Revisión de la guía técnica y plan de trabajo

Primer entregable: revisión crítica de `GrokBot - Guia para Claude Code.md` (en adelante, «la guía»), verificada contra los datos reales de `data/raw/`, y plan paso a paso. Todavía no hay código del pipeline: se escribe cuando el plan esté aprobado. La verificación se hizo con un script exploratorio de solo lectura, fuera del repositorio.

## 0. Estado de partida

- **Repositorio:** `.gitignore` en la rama `claude/project-thread-hv3uyo` (excluye `data/raw/`, `.env*`, cachés de Python y `node_modules/.next/.vercel`). El clon local ya está en esa rama y `git check-ignore` confirma que `data/raw/` queda fuera. El `README.md` está en **UTF-16 LE con CRLF**: hay que pasarlo a UTF-8.
- **Dónde corre:** en la máquina local, donde están los datos. El entorno cloud no llega a ninguna fuente (403 del proxy) y la web de Hacienda bloquea accesos desde fuera de España sin VPN. Para bajar algo nuevo (ZIP de octubre, pliegos) se prueba primero desde la máquina local contra los dominios de datos; si fallan, descarga manual con VPN.
- **Inventario de `data/raw/`:** 643 = 122 `.atom` (~1,84 GB descomprimidos; último del 30/11), 1044 = 52 `.atom` (~275 MB; último del 01/12), 3 PDF de AMTEGA, OpenPLACSP (~620 MB, con JDK) y la guía. No hay `.zip` de datos: el SHA-256 de §5 de la guía no se puede comparar; se registra el hash de cada `.atom`.
- **Herramientas locales:** Python por defecto 3.10 (usar `py -3.13`; `lxml` no está instalado), `pdftotext` 4.06 de **xpdf** (sin `pdftoppm`), git, Node 24. Renderizado de páginas con PyMuPDF.

## 1. Verificación de la guía contra los datos

**Resultado: la guía se reproduce.** En el 643 todo coincide exactamente. En el 1044 sale un expediente de más en cada regla, y se explica.

| Regla | 643 | 1044 | Unión | Guía |
|---|---|---|---|---|
| Canónica (primer `DOC_CN` uniendo versiones) | 413 | **153** | **566** | 413 / 152 / 565 |
| Solo última versión | 414 | 162 | — | 414 / 161 |
| Deduplicado solo por `ContractFolderID` | 357 | 147 | — | 357 / 146 |
| «Contiene algún `DOC_CN` del 24/11» | 476 | **340** | — | 476 / 343 |

- **El +1 del 1044 es `CUCDCV-2026-19`** (Consorci Urbanístic de Cerdanyola, obra, 14.657,20 €, `ProcedureCode` 3). Solo aparece en el último `.atom` (actualizado el 30/11): la copia de la guía era anterior. No es de software. **La cifra de control con estos archivos es 413 + 153 = 566.**
- **Regla descartada «contiene un `DOC_CN`»: 340 en vez de 343.** No se puede explicar sin la copia que usó la guía (probablemente la regeneración diaria del ZIP reordena versiones intermedias). No afecta a la lista.
- **ProcedureCode:** 643 exacto (9→191, 1→161, 14→34, 100→19, 4→3, 3→2, 2→2, 7→1). 1044 igual salvo 3→2 por `CUCDCV-2026-19`.
- **Andalucía y Barbate:** los 9 andaluces y `10996/2026` tienen el primer `DOC_CN` que dice la guía, y la regla canónica los excluye.
- **Hosts del 1044:** Cataluña 84 (83 + `CUCDCV-2026-19`), Euskadi 36, Andalucía 15, Galicia 6, Madrid 6, Navarra 4, La Rioja 2. El 643 apunta todo a PLACSP.
- **Prefiltro de §8.2:** 37 / 16 / **53**, y con < 70.000 € sin IVA 16 / 11 / **27**. Exacto. **Las 17 candidatas están todas** entre los canónicos y pasan el prefiltro.
- **Colisiones de `ContractFolderID`:** 643 = 1.496 y `1/2026` en 33 órganos (exacto). 1044 = **198, no 1.195** como dice la guía. La diferencia depende de cómo se identifica al órgano (en el 1044 casi no hay NIF); no cambia el conteo del 24/11.
- **Importe sin IVA de los canónicos:** < 70.000 € = 208 (643) + 64 (1044) = **272**; vacío o 0 = 6 + 2 = **8** (concesiones, enajenaciones, un acuerdo marco); ≥ 70.000 € = 199 + 87. El importe con IVA está en 407 de 413 del 643 y en **0 de 153** del 1044.
- **Fechas:** `IssueDate` viene siempre como fecha sin hora, así que la zona horaria no afecta a la fecha de publicación; solo a los cierres.

## 2. Lo que está bien y se mantiene

1. **Fecha canónica = primer `DOC_CN` uniendo versiones.** Confirmada con los datos: las otras reglas meten o pierden expedientes.
2. **No deduplicar solo por `ContractFolderID`.**
3. **Tres importes visibles + umbral explícito + zona gris.**
4. **Trazabilidad `{doc, pagina, cita}` y «No consta en el pliego» en vez de relleno.**
5. **Trampas concretas** (UA invertido, `&amp;`, fórmula como imagen, Socrata pisando fechas, CPV 48952000).
6. **Arquitectura**: pipeline local de una corrida + web estática.

Aritmética comprobada: 24.000 × 1,21 = 29.040; 60.450 × 1,21 = 73.144,50; 57.953,80 × 1,21 = 70.124,10; 33.600 × 1,21 = 40.656; 25.200 × 1,21 = 30.492; ejemplo del art. 85 (media 83.750 → umbral 75.375; con medias de bajas, 73.750). Los artículos citados (100.1, 101.2, 118, 145.4, 145.7, 146.2, 149, 159.6, 29.2, 198.4) dicen lo que la guía les atribuye.

## 3. Errores, riesgos y mejoras

Ordenados por impacto en el resultado que se evalúa («comprobaremos contra la lista real de ese día»).

### 3.1 Alto impacto (afectan a qué entra en la lista)

**A. El prefiltro deja fuera 245 de 272 expedientes sin que nadie los mire.** El embudo revisa a mano solo las 27 que pasan CPV 72/48 o léxico. Una búsqueda rápida de «informática / telemático» entre los excluidos encontró 14 (material informático con electrodomésticos, redes y cableado, registradores meteorológicos): a primera vista ninguno es software, pero hoy no queda registrado.
*Propuesta:* **revisión exhaustiva de los 280** (272 < 70.000 € + 8 sin importe), título + CPV + órgano, con etiqueta y motivo por expediente. Convierte «creemos que no se escapa nada» en «miramos los 280 uno por uno». Es el argumento más fuerte frente a «la lista real».

**B. Historial sobrescrito: el riesgo está acotado a 13 expedientes andaluces.** 135 de los 153 canónicos del 1044 tienen una sola versión en noviembre con un único `DOC_CN` del 24/11: con el feed de noviembre no se puede descartar que se publicaran antes. Solo Andalucía sobrescribe el historial, así que el riesgo real son sus **13**.
*Propuesta:* contrastar los 13 andaluces con su ficha del portal (o, si la red lo permite, con el ZIP 1044 de octubre). Ninguno está hoy entre los candidatos de software, así que es auditoría, no cambia la lista salvo sorpresa.

**C. Clave de deduplicación: `entry/id`, confirmada.** Es estable por licitación en todos los archivos. La clave de la guía, `(ContractFolderID, órgano)`, **parte una licitación en dos** cuando se corrige el número o el NIF: 15 casos en el 1044 (`X2026001010` → `x2026001010`, FGC `AP17/26` → `CONTR/2026/0000000599`…), 8 en el 643 (Diputación de Córdoba cambia de NIF) y 1 cambio de órgano (Getxo). El 24/11 no cambia el conteo, pero la clave correcta es `entry/id`; la de la guía queda como verificación.

**D. Fecha del DOUE vs fecha del perfil: 4 casos frontera, ninguno < 70.000 €.** Un `DOC_CN` trae una fecha por medio (perfil del contratante, DOUE, BOE, boletines). Usando solo «perfil», el total no cambia (153), pero salen 2 de Madrid (DOUE 24/11, perfil 25/11: `A/SUM-034878/2026`, `A/SUM-022251/2026`) y entran 2 de Galicia (DOUE 23/11, perfil 24/11: AMTEGA `PcPG/2026/829643`, SERGAS `PcPG/2026/829642`). Todos superan 70.000 €.
*Propuesta:* mantener la regla de la guía (mínimo sobre todos los medios) y listar estos 4 en «casos frontera de fecha» de la auditoría.

**E. Alcance temático: falta decidir qué significa «relacionadas con desarrollo web, software e IA».** De las 17: seis son licencias, dos son principalmente hardware o telecomunicaciones (RTVE línea Internet/firewall en Londres, 2.434 €; Menorca equipos + AutoCAD), una es digitalización de archivo (Reus) y **ninguna es de IA**.
*Propuesta:* tres niveles visibles en lista, Excel y web: **núcleo** (desarrollo, implantación, SaaS configurado, mantenimiento de aplicaciones, IA), **licencias de software** y **TIC adyacente / zona gris** (hardware con software, telecom, digitalización, hospedaje). Lista principal = núcleo + licencias, con la zona gris al lado y nunca oculta.

**F. Comunidad autónoma ≠ conjunto de origen.** Confirmado: el 643 trae 83 expedientes andaluces, 63 madrileños, 12 gallegos y 5 catalanes (entidades estatales y locales que publican en PLACSP). La comunidad se saca del NUTS del lugar de ejecución o de la dirección del órgano: el 1044 queda completo; **18 del 643 quedan sin comunidad** (NUTS «ES» u omitido, casi todos estatales) y se muestran como «Estatal / sin territorio».

### 3.2 Impacto medio (afectan a los 4 bloques o a la credibilidad)

**G. La copia de los datos se fija y se documenta.** La guía trabajó con una copia anterior. Las cifras de control pasan a ser las de estos archivos (566), con la diferencia explicada en el README. Registro del hash de cada `.atom` en un manifiesto.

**H. Error en la sensibilidad (§8.3).** «Exigiendo con IVA < 70.000 € queda fuera Calviá (15 o 16 según el estimado)» está mal: con IVA quedan fuera **Calviá (73.144,50 €) e ICUB (70.124,10 €)** → **15**. Además, **Diputació de Tarragona** queda a 69.696 € con IVA (frontera que la guía no marca); su valor estimado es 59.904 €, así que no cruza por ahí. Dato práctico: su plazo **cerró el 02/12/2026 a las 14:00**; la web debe mostrar el estado del plazo respecto de la fecha de consulta.

**I. Error en §1.3: los negociados sin publicidad sí pueden traer `DOC_CN`.** Hay 2 en el 643 y 2 en el 1044 el 24/11 (`ProcedureCode` 3). No se excluyen por procedimiento: entran o no por fecha, importe y tema como cualquier otro, con su procedimiento visible.

**J. Importes ausentes, cero o sin IVA español.** 8 canónicos tienen PBL vacío o 0: nunca cuentan como < 70.000 €; van a zona gris con motivo. RTVE (Londres) tiene el mismo importe con y sin IVA: el validador de IVA tiene que aceptar «exento / no sujeto». El 1044 nunca trae importe con IVA: sale del pliego.

**K. Bajas y reapariciones.** El 643 trae 129 bajas `ANULADA` y el 1044, 1.740 `CERRADA`. Hay 4 canónicos del 643 con una baja anulada anterior que se volvieron a publicar (`ASUM037055/130/3/2026/82589`, `2026/039827`, `2026/140163`, `2915/2026`). Se procesan las bajas y estos casos se muestran en la auditoría.

**L. Hora de cierre en Canarias.** Hay 22 canónicos canarios en el 643. Si el PCAP dice «hora canaria», se transcribe así y se convierte con `Atlantic/Canary` (UTC+0 en noviembre).

**M. Prefiltro léxico: faltan términos y sobran ambigüedades.** Faltan, entre otros: «ciberseguridad», «datos / big data / business intelligence / cuadro de mando», «automatización / RPA», «algoritmo», «IA generativa / LLM», «SIG / geoportal / visor», «administración / tramitación electrónica», «e-learning / LMS / Moodle», «WordPress / Drupal», «accesibilidad web», «app móvil», «informática», «telemático», y las variantes del punto volado catalán (`l·l`, `l.l`, `ŀl`). Ambiguos que solo deben sumar con otro indicio: «licencia», «aplicación», «plataforma», «desarrollo», «digital». Revisar también la rama CPV 488xxxxx (servidores y hardware dentro de 48). Con la revisión exhaustiva (A), el prefiltro pasa a ser una medida de calidad, no la puerta de entrada.

**N. Normativa a confirmar antes de citarla.** (1) Que la reducción «en un tercio» de los porcentajes del art. 85 RGLCAP esté en el propio art. 85; (2) el umbral vigente del art. 159.1 tras las reformas. Se confirma contra el texto consolidado del BOE antes de usarlo en validadores o en la web.

### 3.3 Diseño, alcance y entrega

**O. TypeSafe Jev: aporta poco y añade una dependencia que el evaluador no puede reproducir.** Con 280 textos revisados uno por uno, Claude ya clasifica (y entiende ca/eu/gl sin traducir). Traducir con Claude para que otro clasificador decida es circular, y los umbrales 0,7 / 0,3 son arbitrarios sin un conjunto etiquetado. *Recomendación:* reglas + revisión exhaustiva, y Jev solo como **segunda opinión** medida contra esas etiquetas (tabla de acuerdo/desacuerdo), si hay clave y un motivo para incluirlo. Si no, se quita sin perder nada.

**P. Contradicción en la web: el MCP necesita los datos.** La guía dice «datos desde `public/`, no importados en funciones», pero la ruta MCP es una función. Con un JSON de cientos de KB, importarlo es trivial. *Propuesta:* un único `licitaciones.json` importado por la ruta MCP y servido también como estático.

**Q. Excel: una fila por licitación primero.** Hoja principal plana (datos básicos + 4 bloques resumidos + enlaces + nivel temático + zona gris) y hojas de detalle (baremo, fuentes con página y cita, auditoría, descartes).

**R. Afirmaciones de entorno que caducan.** Paquetes `mcp-handler@2` + `@modelcontextprotocol/server@2`, cambios de la spec MCP, límites de Vercel Hobby y planes con conectores: se verifican en la documentación al implementar.

**S. Contratos menores con publicidad.** La exclusión del 1143 es correcta, pero algunos portales publican invitaciones a menores con anuncio (el cruce de Socrata de la guía ya encontró dos). Una línea en el informe y, si aparecen, listados aparte.

**T. Priorizar lo que se evalúa.** Orden de corte si falta tiempo: (1) lista correcta + 4 bloques con cita, (2) auditoría y Excel, (3) web, (4) MCP, (5) cruces regionales completos, TED, BOE y `.ics`. Andalucía y Navarra: control por muestreo, declarado.

**U. Reproducibilidad de la extracción.** La extracción de los 4 bloques se hace en la sesión, no es código re-ejecutable. Se compensa versionando cada `extract/<id>.json`, los hashes de los PDF y un validador re-ejecutable, y se dice así en el README.

## 4. Decisiones tomadas

- **D1. Dónde corre:** en la máquina local, donde están los datos y la clave de la API.
- **D2. Clasificación híbrida con TypeSafe Jev.** Jev clasifica todos los expedientes del universo (< 70.000 € o sin importe). Lo claro entra o sale automáticamente; solo la banda indeterminada, los desacuerdos fuertes con las señales de reglas y la TIC adyacente pasan a revisión humana. Umbrales en configuración, scores crudos guardados. Objetivo de diseño: que la banda gris se achique con más datos y ajuste hasta ser casi autónoma. Esto sustituye la revisión exhaustiva a mano del punto A (que queda descartada por no escalar) y la recomendación del punto O.
- **D3. Alcance:** lista principal = núcleo + licencias. Lo dudoso y la TIC adyacente se revisan juntos y van a la lista o a una solapa «Zona gris / Tecnología general».
- **D4. Umbral:** presupuesto base sin IVA < 70.000 €. El enunciado del reto dice solo «importe inferior a 70.000 €» (el IVA solo aparece en el bloque «Cuánto pagan: importe sin y con IVA»), así que el criterio se declara en la UI y en la documentación. Los que cruzan por IVA o valor estimado, o vienen sin importe, quedan marcados y con filtros propios.

**Principio de diseño:** la solución es conceptual y escalable, no un ajuste para el 24/11. La fecha es un parámetro, las reglas viven en configuración y cada decisión deja rastro para poder ajustarla con datos. El formulario del reto pide además responder «¿Cómo lo dejarías funcionando solo cada día y cómo meterías también las plataformas autonómicas (o lo convertirías en un SaaS)?»: el diseño tiene que poder contestarlo con lo construido.

## 5. Plan paso a paso

Cada paso termina con algo verificable. Nada de diseño web hasta tener datos validados y acordar la estructura.

| # | Paso | Resultado verificable |
|---|---|---|
| 0 | Preparación: README a UTF-8, estructura `pipeline/`, `data/out/`, `docs/`, entorno con `py -3.13` (`pyproject.toml`, `lxml`, PyMuPDF), manifiesto de insumos con hash por archivo | `data/manifest.json` |
| 1 | **Ingesta y normalización** de 643 + 1044 con parser XML en streaming; modelo por `entry/id` con historia completa de `DOC_CN` por medio, versión vigente, importes, CPV, lotes, documentos, órgano, comunidad por NUTS y bajas | Intermedio + conteos por archivo |
| 2 | **Fecha canónica y deduplicación** | Tests: 413 / 153 / 566 y las cifras de §1; diferencias con la guía explicadas (`CUCDCV-2026-19`) |
| 3 | **Importe** (umbral, IVA, valor estimado, lotes, ausentes, exentos) | 272 + 8 y lista de frontera |
| 4 | **Selección temática híbrida:** señales de reglas (CPV, léxico) + traducción + Jev sobre los 280; enrutamiento automático por umbrales y cola de revisión para la banda gris | `clasificacion.json` con scores y motivo; ninguna de las 17 desaparece sin motivo |
| 5 | **Auditoría de fechas:** 13 andaluces contra su ficha / ZIP de octubre; 4 casos DOUE/perfil; 4 republicadas tras baja | Sección de auditoría |
| 6 | **Descarga de pliegos** de las candidatas (UA por host, `&amp;` decodificado, `DocumentHash`, magic bytes); Galicia desde los PDF locales; lo que no baje desde la máquina local, lista para descarga manual con VPN | `docs_manifest.json` |
| 7 | **Preparación de texto:** texto por página, limpieza de bandas de firma, secciones, PNG de páginas de baremo y huecos (PyMuPDF) | Carpeta por documento |
| 8 | **Extracción de los 4 bloques:** primero Antequera, ICUB y Burgos contra §7.5 de la guía; después el resto | `extract/<id>.json` con cita por campo |
| 9 | **Validadores:** esquema, cita en la página, IVA (incluido exento), suma del baremo vs `WeightNumeric`, reglas 159.6 / 159, cierre posterior a publicación, zona horaria | Informe; fallos a revisión, sin autocorrección |
| 10 | **Cruces** priorizados: Cataluña (Socrata), Euskadi, La Rioja; Madrid y Galicia si da tiempo; TED solo software | `auditoria.json` |
| 11 | **Exportación:** `licitaciones.json`, `.xlsx` (hoja plana + detalle), `.md`, `auditoria.json` | `data/out/` |
| 12 | **Pausa: acordar el diseño web** | — |
| 13 | Web estática + Excel + MCP de solo lectura en Vercel | Despliegue + prueba con el inspector MCP |
| 14 | README final: criterios, decisiones, licencias de prototipo, cómo reproducir, limitaciones | README revisado |
