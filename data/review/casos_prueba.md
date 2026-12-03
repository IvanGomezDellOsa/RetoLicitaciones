# Casos de prueba: extracción frente a la guía §7.5

Las tres extracciones (`data/out/extract/`) pasan `pipeline validate`: todas las citas aparecen en el texto de su página, salvo la fórmula de ICUB, que es una imagen y va marcada como tal.

| Caso | Dato de la guía §7.5 | Extracción | Resultado |
|---|---|---|---|
| Antequera `2026CONTRA000112` | 33.600 € sin IVA / 40.656 € con IVA (PCAP p. 4-5) | 33.600 / 40.656; valor estimado 33.600 (PCAP p. 4 y 5) | Coincide |
| | 36 meses sin prórroga (PCAP p. 5) | «36 meses a contar desde la formalización del contrato, sin posibilidad de prórroga» (p. 5) | Coincide |
| | Pago: suministro tras la recepción, soporte al final de cada año (p. 20 §21.1) | Igual (p. 20); el PPT p. 3 detalla 30.000 € tras la instalación y 1.200 €/año | Coincide |
| | 100 pts precio, `Pt = (Ofx / Oft) × Pmax` (p. 11), sin juicio de valor | Igual (p. 11) | Coincide |
| | Anormalidad: art. 85 RGLCAP (p. 12) | Remisión al art. 85, solo respecto del precio (p. 12) | Coincide |
| | Cierre 09/12/2026 23:59 (feed); PCAP: 15 días naturales sin hora | Igual (PCAP p. 8 + feed) | Coincide |
| | Presentación en PLACSP | Herramienta de presentación de PLACSP (p. 8) | Coincide |
| | §6.14: «el PCAP no da fecha de inicio y el PPT sí (feb. 2027)» | Es al revés: el PCAP (p. 3) fija el inicio el 01/02/2027, remitiendo al PPT | **Difiere** (la guía atribuye el dato al documento equivocado) |
| | §6.14: el PPT p. 3 dice «tres meses» | Confirmado: «tres suscripciones por tres meses» (PPT p. 3) | Coincide |
| ICUB `006_26001719` | 57.953,80 / 70.124,10 / 278.178,24 € | Igual (PCAP p. 4 y 6) | Coincide |
| | 1 año desde 01/01/2027 + hasta 3 de prórroga (p. 7 §3.1-3.2) | Igual (p. 7); añade la prórroga excepcional de hasta 9 meses (§3.3) | Coincide |
| | Pago mensual (p. 28 §17.4) | Factura electrónica mensual (p. 28) | Coincide |
| | 100 = 45 juicio de valor (B1-B3) + 55 automáticos (C1 25 + C2-C4) | B1, B2 y B3 de 15 cada uno; C1 25, C2 10, C3 10 y C4 10 (p. 17-23) | Coincide |
| | C1 sobre precios unitarios máximos 66,44 €/h sénior y 27,18 €/h júnior | 15 puntos sénior y 10 júnior (p. 21) | Coincide (la guía no daba el reparto 15/10) |
| | Fórmula del precio como imagen (p. 21) | Confirmado en la página renderizada; transcrita con la errata «unitati» del original | Coincide |
| | Anormalidad: 10 % bajo la media; un licitador, > 20 % sobre el presupuesto neto (p. 23 §10.6) | Igual (p. 23) | Coincide |
| | Cierre 28/12/2026 12:00 | Hora en el PCAP (p. 14 §9.7); fecha del feed (el PCAP remite al anuncio) | Coincide |
| | Presentación en la sede del Ayuntamiento, no en PLACSP | Portal de contratación electrónica del Ayuntamiento de Barcelona (p. 14 §9.8) | Coincide |
| | No consta | Umbral técnico mínimo: no consta en el pliego | Nuevo |
| Burgos `2026000129/SERV/HAC` | 25.200 / 30.492 / 42.000 € | Igual (PCAP p. 4) | Coincide |
| | Prórroga anual hasta 2 años (p. 5 §5) | Igual (p. 5) | Coincide |
| | Pago mensual (p. 15 §20) | Igual (p. 15) | Coincide |
| | Abreviado 159.6, `ProcedureCode 14` | El PCAP lo confirma (p. 1 y 3) | Coincide |
| | 100 pts precio, `Pi = Pmax (Ofx/Ofi)` con Ofx/Ofi en % de baja (p. 8 §11) | Igual (p. 8); se añade que, tal como está escrita, puntúa más a quien menos baja | Coincide |
| | Anormalidad art. 85 RGLCAP (p. 9) | Igual (p. 9) | Coincide |
| | Burgos 30.942 frente a 30.492 € (§4.3) | Igual (p. 4) | Coincide |
| | No consta | **Dos lotes**: lote 1 VIDsigner 11.925 €, lote 2 Evalos 8 13.275 € (sin IVA, 3 años) | Nuevo |
| | No consta | Cierre: el feed dice 10/12/2026; con 10 días hábiles desde el 25/11 cuadra, porque el 07/12 es festivo en Castilla y León (traslado de la Constitución) y el 08/12 es nacional | Nuevo (resuelto) |
| | No consta | El PPT fija el inicio de los lotes el 01/11 y el 15/11/2026, antes de la publicación | Nuevo |
| | Tema | Mantenimiento, licencias y soporte de software comercial (VIDsigner, Evalos 8); las tabletas son secundarias | Nivel licencias, no núcleo |
