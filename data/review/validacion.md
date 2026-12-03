# Validación de las extracciones de los 4 bloques

Generado por `pipeline validate`. Un fallo no se corrige solo: se revisa contra el pliego.
Las fórmulas que el PDF trae como imagen no se pueden buscar en el texto extraído: se compararon a mano con la página renderizada y se listan aparte con la fecha. Una cita en imagen sin esa marca cuenta como fallo.

## 006_26001719 — OK (26 citas)
- Aviso: El PCAP no fija la fecha de cierre: remite al anuncio del perfil (mínimo 30 días naturales desde el envío al DOUE) y fija la hora (12:00). La fecha 28/12/2026 sale del feed. Si el DOUE y el perfil difieren, prevalece el DOUE.
- Aviso: La fórmula del precio está pegada como imagen en el PCAP p. 21 (pdftotext no la ve); se transcribe desde la página renderizada, con la errata «unitati» del original.
- Aviso: Órgano: el feed dice «Institut de Cultura de Barcelona»; el PCAP (p. 7) dice que el órgano de contratación es la Gerència de l'ICUB por delegación.
- Aviso: Juicio de valor 45 % (> 40 %), justificado en el PCAP (p. 17) por tratarse de prestaciones intelectuales.
- Aviso: Con IVA (70.124,10 €) y valor estimado (278.178,24 €) superan 70.000 €; entra por el presupuesto sin IVA (decisión D4).
- Aviso: Incluida con la marca «sin desarrollo directo» (revisión conjunta): es una oficina técnica de proyectos web y el pliego excluye desarrollar.
- Cita en imagen, no comprobable contra el texto: PCAP p. 21: «(Preu unitari màx. − preu unitari ofert) / (preu unitati màx − millor preu unita» (verificada a ojo el 2026-12-03)

## 2026/CO_SSUM/0046 — OK (18 citas)
- Aviso: El PCAP remite fecha y hora de cierre al anuncio; salen del feed.
- Aviso: Fórmula por bajas con suelo: si la mayor baja es inferior al 10 %, se divide por 10 %, así que nadie obtiene los 75 puntos con bajas pequeñas.
- Aviso: La tabla del valor estimado del PCAP (p. 6) sale desordenada en el texto: se toma 44.628,09 € sin prórrogas ni modificaciones, coherente con el feed.
- Aviso: El 1044 no trae importe con IVA: sale del PCAP (54.000,00 €).
- Aviso: Nivel licencias: soporte de licencias de una herramienta comercial; las aplicaciones propias en CA Plex no se desarrollan en este contrato.

## 2611MS04 — OK (13 citas)
- Aviso: El pliego fija la hora límite en 13:00:59 (las ofertas desde las 13:01:00 son extemporáneas), igual que el feed.
- Aviso: El 1044 no trae importe con IVA: sale del quadre de característiques (26.620,00 €).
- Aviso: La cláusula 16 remite las condiciones especiales de pago al apartado J del quadre, pero el apartado de pago es el K («No»); errata de referencia.

## 8004330008-2026-0011604 — OK (27 citas)
- Aviso: El plazo ya terminó el 02/12/2026 a las 14:00 (feed); la web debe mostrar el estado del plazo respecto de la fecha de consulta.
- Aviso: Con IVA 69.696,00 €: a 304 € del umbral (marca «cerca del umbral con IVA»). El 1044 no trae el importe con IVA; sale del PCAP.
- Aviso: La fórmula del precio es una imagen (PCAP p. 41), transcrita desde la página renderizada. No es ninguno de los tipos canónicos: con VP = 1, la oferta igual al presupuesto obtiene P · Om / IL puntos, no 0.
- Aviso: El precio pesa solo 20 puntos y las mejoras automáticas 80.
- Aviso: Nivel licencias: suscripción SaaS de GLPI con alojamiento y mantenimiento, sin implantación a medida; los módulos de IA son mejoras opcionales puntuables.
- Cita en imagen, no comprobable contra el texto: PCAP p. 41: «Pv = [1 − ((Ov − Om) / IL) × (1 / VP)] × P» (verificada a ojo el 2026-12-03)

## 914787/26 — OK (17 citas)
- Aviso: La fórmula del precio está como imagen en el PCAP p. 8; se transcribe desde la página renderizada (la imagen tiene un trazo extra entre «Pr» y «−» en el denominador).
- Aviso: El PCAP remite fecha, hora y lugar al anuncio; la fecha y la hora salen del feed.
- Aviso: El PPT lleva en la cabecera «Exp. 914778/2026», que es otro expediente del AMB del mismo día (compra de 82 portátiles); el objeto del PPT sí es BIMcollab.
- Aviso: El PPT dice que el mantenimiento vigente vale hasta octubre de 2024, fecha probablemente desactualizada.
- Aviso: El 1044 no trae importe con IVA: sale del PCAP (39.679,53 €).
- Cita en imagen, no comprobable contra el texto: PCAP p. 8: «Pot = (Pr − Of) / (Pr − Oe) * 100» (verificada a ojo el 2026-12-03)

## CONMIX-0310/2026 — OK (20 citas)
- Aviso: Es la única licitación del día con IA explícita (clasificación documental con IA y chatbot con IA generativa).
- Aviso: El pliego da el plazo como regla (10 días hábiles desde el día siguiente a la publicación); fecha y hora salen del feed.
- Aviso: El 1044 no trae importe con IVA: sale del PCAP (34.099,93 €).
- Aviso: El valor estimado (33.818,11 €) suma al presupuesto el 20 % de posibles modificaciones.

## PcPG/2026/829652 — OK (20 citas)
- Aviso: Importe mal etiquetado en el feed: el 1044 da 29.040 € como sin IVA, pero el PCAP fija 24.000 € sin IVA + 5.040 € de IVA = 29.040 € con IVA (guía §6.4). Manda el PCAP.
- Aviso: Pliegos bajados a mano de contratosdegalicia.gal (reCAPTCHA v3), versión en castellano con marca de agua «TRADUCIDO»; el original es en gallego.
- Aviso: La fórmula del precio es una imagen (PCAP p. 6) y se transcribe desde la página renderizada.
- Aviso: El PCAP fija la hora (14:00) y remite la fecha a la publicación oficial; la fecha 11/12/2026 sale del feed.
- Aviso: El producto incluye IA (transcripción y generación de informes con IA), pero el contrato es la renovación de suscripciones de software comercial: nivel licencias.
- Aviso: sin IVA del pliego 24000.0 ≠ feed 29040.0: manda el pliego
- Cita en imagen, no comprobable contra el texto: PCAP p. 6: «Vi = 100 × (Bi/Be)^(1/(8−n)) ∀ Bi; Vi = 100 × (Bi/Be)^(1/2) ∀ Bi» (verificada a ojo el 2026-12-03)

## 2026-065 — OK (25 citas)
- Aviso: Con IVA (73.144,50 €) supera 70.000 €; entra por el presupuesto sin IVA (decisión D4).
- Aviso: Plazo: 15 días naturales desde el día siguiente a la publicación del 24/11 = 09/12/2026, coherente con el feed.
- Aviso: Abierto simplificado con 20 % de juicio de valor (≤ 25 %).
- Aviso: Hora de cierre peninsular: el feed y el PCAP dan 23:59 sin indicar hora local de Baleares (misma zona que la península).
- Aviso: Nivel núcleo: el PPT pide implantar el SaaS (análisis funcional, configuración y migración), no solo la suscripción.

## 2026000129/SERV/HAC — OK (19 citas)
- Aviso: Incoherencia interna del importe con IVA: el texto dice 30.942,00 € y la tabla 30.492,00 € (PCAP p. 4); 25.200 × 1,21 = 30.492, que coincide con el feed. Se toma 30.492,00 €.
- Aviso: La fórmula del precio define Ofx y Ofi como porcentajes de baja: tal como está escrita (Ofx/Ofi), la oferta con menor baja obtendría más puntos que la de mayor baja. Se transcribe sin corregir (guía §6.5).
- Aviso: El PCAP da el plazo como regla (10 días hábiles desde el día siguiente a la publicación, 23:59; con errata «23;59»). La fecha 10/12/2026 del feed es coherente con la regla: en Castilla y León el lunes 07/12/2026 es festivo (traslado del Día de la Constitución, Decreto 9/2025 de calendario laboral) y el 08/12 es festivo nacional, así que el décimo día hábil desde el 25/11 es el 10/12.
- Aviso: El PPT (p. 6) fija el inicio de los lotes el 01/11/2026 y el 15/11/2026, antes de la publicación; prevé el acta de inicio si la formalización es posterior.
- Aviso: Dos lotes no reflejados en la guía: lote 1 = 11.925 € y lote 2 = 13.275 € sin IVA (3 anualidades).
- Aviso: Nivel: mantenimiento, licencias y soporte de dos productos de software comercial (VIDsigner y Evalos 8), sin desarrollo; las tabletas son un elemento secundario del lote 1. Se reclasifica de núcleo a licencias.
- Aviso: ProcedureCode 14 en el feed: el PCAP confirma «Abierto Simplificado Abreviado (art. 159.6 LCSP)».

## 2026CONTRA000112 — OK (16 citas)
- Aviso: El PCAP da el plazo como regla (15 días naturales desde el día siguiente a la publicación del 24/11/2026, es decir, hasta el 09/12/2026) y no fija hora; la hora 23:59 sale del feed.
- Aviso: El PPT (p. 3) dice «tres suscripciones por tres meses» donde el PCAP (p. 4) dice «por tres años»: errata del PPT; manda el PCAP.
- Aviso: El PCAP describe en el objeto licencias de AutoCAD y en otras partes la colección AEC completa; el PPT detalla la colección AEC.

## 26/ANT/59252 — OK (17 citas)
- Aviso: Los datos concretos están en el Anexo I y el Anexo III del PCAP (documento «04 ANEXOS PCAP»); el PCAP es un modelo general de la Universidad.
- Aviso: El pliego remite el plazo al anuncio; fecha y hora (10/12/2026 18:00) salen del feed.
- Aviso: La entrega prevista (11/11/2026) es anterior a la publicación; el anexo prevé la fecha de formalización si es posterior.
- Aviso: La anualidad 2027 se presupuesta con IVA no deducible del 9 % (25.129,83 €), distinto del IVA del 21 % del presupuesto base (25.528,58 €).
- Aviso: ProcedureCode 14 en el feed: el anexo dice «abierto simplificado con valor estimado inferior a 60.000 €».

## 300/2026/00590 — OK (26 citas)
- Aviso: La fórmula del precio está como imagen en el PCAP p. 41; se transcribe desde la página renderizada.
- Aviso: El pliego remite fecha y hora de cierre al anuncio; salen del feed.
- Aviso: Inicio previsto del contrato el 01/12/2026, a pocos días de la publicación y antes del cierre de ofertas.
- Aviso: El criterio 2.1 se llama «plazo de resolución» pero puntúa tiempos de respuesta.
- Aviso: Nivel núcleo: plataforma web en SaaS personalizada y mantenida, aunque el contrato se tramita como arrendamiento de suministro con licencias de ebooks.
- Cita en imagen, no comprobable contra el texto: PCAP p. 41: «Y = M x X / K» (verificada a ojo el 2026-12-03)

## 310/26 — OK (21 citas)
- Aviso: Los datos concretos están en el cuadro de características (documento adicional), no en el PCAP, que es un modelo.
- Aviso: El cuadro da el plazo como regla (10 días hábiles desde la publicación, 23:59); la fecha 10/12/2026 sale del feed. Es coherente con la regla: en Cantabria el lunes 07/12/2026 es festivo (traslado del Día de la Constitución, calendario publicado en el BOC del 11/12/2025) y el 08/12 es festivo nacional, así que el décimo día hábil desde el 25/11 es el 10/12.
- Aviso: El criterio de experiencia valora la trayectoria de la empresa (años como partner, entornos y técnicos certificados) y se puntúa por tramos.
- Aviso: Nivel licencias: renovación de licencias de software comercial con una bolsa accesoria de horas; el PPT descarta expresamente pasar a SaaS.
