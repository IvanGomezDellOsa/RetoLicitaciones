// MCP público de solo lectura: las mismas licitaciones que la web, desde el mismo JSON.
import { cierreMsDe } from "@/lib/hora";
import { createMcpHandler } from "mcp-handler";
import { z } from "zod";
import {
  FECHA,
  GENERADO,
  CRITERIOS,
  RESUMEN,
  NIVEL_TEXTO,
  auditoria,
  banderas,
  cierreDe,
  conIva,
  estimado,
  getLicitacion,
  objetoCorto,
  principales,
  sinIva,
  slugOf,
  tecnologiaGeneral,
  texto,
  type Base,
  type Licitacion,
} from "@/lib/data";

const SITIO = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "";
const ficha = (l: Base) => `${SITIO}/licitacion/${slugOf(l)}`;
const cierreIso = (l: Base) => {
  const c = cierreDe(l);
  return c.fecha ? new Date(cierreMsDe(c.fecha, c.hora)) : null;
};

// Los textos oficiales van en su idioma original; si no están en castellano se añade «<campo>_es» con la traducción.
function conTraducciones(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(conTraducciones);
  if (!v || typeof v !== "object") return v;
  const r: Record<string, unknown> = {};
  for (const [k, x] of Object.entries(v)) {
    r[k] = conTraducciones(x);
    if (typeof x === "string") {
      const t = texto(x);
      if (t.idioma) {
        r[`${k}_es`] = t.es;
        r[`${k}_idioma`] = t.idioma;
      }
    }
  }
  return r;
}

const resumenDe = (l: Licitacion) => {
  const c = cierreDe(l);
  return {
    id: slugOf(l),
    expediente: l.expediente,
    organo: l.organo,
    comunidad: l.comunidad,
    tipo: NIVEL_TEXTO[l.nivel],
    objeto: objetoCorto(l),
    ...(conTraducciones({ titulo_oficial: l.titulo }) as object),
    importe_sin_iva: sinIva(l),
    importe_con_iva: conIva(l),
    valor_estimado: estimado(l),
    cierre: c.fecha ? `${c.fecha}${c.hora ? " " + c.hora : ""} (hora peninsular)` : null,
    avisos_importe: banderas(l).map((b) => b.texto),
    ficha_web: ficha(l),
    ficha_oficial: l.link,
  };
};

const resumenTG = (t: Base) => ({
  expediente: t.expediente,
  organo: t.organo,
  comunidad: t.comunidad,
  ...(conTraducciones({ titulo: t.titulo }) as object),
  importe_sin_iva: sinIva(t),
  motivo: t.motivo,
  ficha_oficial: t.link,
});

const json = (v: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(v, null, 1) }] });
const error = (t: string) => ({ content: [{ type: "text" as const, text: t }], isError: true });

const buscarLicitacion = (id: string) =>
  getLicitacion(id) ?? principales.find((l) => l.expediente.toLowerCase() === id.trim().toLowerCase());

const normal = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const handler = createMcpHandler(
  (server) => {
    const soloLectura = { readOnlyHint: true, openWorldHint: false };

    server.registerTool(
      "listar_licitaciones",
      {
        title: "Listar licitaciones",
        description: `Licitaciones de desarrollo web, software e IA publicadas en España el ${FECHA} con presupuesto base sin IVA inferior a 70.000 €. Filtros opcionales.`,
        inputSchema: z.object({
          tipo: z.enum(["desarrollo", "licencias"]).optional().describe("desarrollo = desarrollo, plataformas e IA; licencias = licencias y suscripciones de software"),
          comunidad: z.string().optional().describe("Comunidad autónoma, p. ej. Cataluña"),
          importe_max: z.number().optional().describe("Importe máximo sin IVA en euros"),
          solo_abiertas: z.boolean().optional().describe("Solo las que aún admiten ofertas"),
        }),
        annotations: soloLectura,
      },
      async ({ tipo, comunidad, importe_max, solo_abiertas }) => {
        const ahora = new Date();
        const r = principales.filter((l) => {
          if (tipo && (tipo === "desarrollo" ? "nucleo" : "licencias") !== l.nivel) return false;
          if (comunidad && !normal(l.comunidad).includes(normal(comunidad))) return false;
          const imp = sinIva(l);
          if (importe_max !== undefined && imp !== null && imp > importe_max) return false;
          if (solo_abiertas) {
            const c = cierreIso(l);
            if (c && c < ahora) return false;
          }
          return true;
        });
        return json({ total: r.length, criterios: CRITERIOS, licitaciones: r.map(resumenDe) });
      },
    );

    server.registerTool(
      "obtener_licitacion",
      {
        title: "Obtener licitación",
        description: "Ficha completa en su idioma original, con traducción al castellano en los campos «_es» cuando el original está en catalán o gallego: qué piden, cuánto pagan, baremo (criterios, puntos, fórmula de precio, anormalidad) y cierre, cada dato con documento, página y cita del pliego.",
        inputSchema: z.object({ id: z.string().describe("id devuelto por listar_licitaciones o número de expediente") }),
        annotations: soloLectura,
      },
      async ({ id }) => {
        const l = buscarLicitacion(id);
        if (!l) return error(`No hay ninguna licitación con id o expediente «${id}» en la lista principal.`);
        return json({ ...resumenDe(l), bloques: conTraducciones(l.bloques), avisos: l.avisos, motivo_inclusion: l.motivo, documentos: l.documentos });
      },
    );

    server.registerTool(
      "buscar",
      {
        title: "Buscar",
        description: "Busca un texto en objeto, órgano y descripción. Incluye la lista principal y la pestaña de tecnología general (hardware, sistemas, redes).",
        inputSchema: z.object({ texto: z.string().min(2) }),
        annotations: soloLectura,
      },
      async ({ texto: consulta }) => {
        const q = normal(consulta);
        const p = principales.filter((l) => normal(`${l.titulo} ${texto(l.titulo).es} ${l.organo} ${l.bloques.que_piden.resumen} ${l.expediente}`).includes(q));
        const t = tecnologiaGeneral.filter((l) => normal(`${l.titulo} ${texto(l.titulo).es} ${l.organo} ${l.expediente}`).includes(q));
        return json({ lista_principal: p.map(resumenDe), tecnologia_general: t.map(resumenTG) });
      },
    );

    server.registerTool(
      "comparar_baremos",
      {
        title: "Comparar baremos",
        description: "Criterios de adjudicación, puntos, fórmula de precio y umbral de anormalidad de varias licitaciones, lado a lado.",
        inputSchema: z.object({ ids: z.array(z.string()).min(2).max(6) }),
        annotations: soloLectura,
      },
      async ({ ids }) => {
        const r = ids.map((id) => {
          const l = buscarLicitacion(id);
          if (!l) return { id, error: "no encontrada" };
          const b = l.bloques.baremo;
          const precio = b.criterios.filter((c) => /precio|preu|prezo|oferta econ/i.test(c.criterio)).reduce((s, c) => s + (c.puntos ?? 0), 0);
          return {
            id: slugOf(l),
            objeto: objetoCorto(l),
            importe_sin_iva: sinIva(l),
            total_puntos: b.total,
            puntos_precio: precio || null,
            criterios: conTraducciones(b.criterios.map((c) => ({ criterio: c.criterio, tipo: c.tipo, puntos: c.puntos, como_se_calcula: c.como_se_calcula }))),
            ...(conTraducciones({ formula_precio: b.formula_precio.texto }) as object),
            anormalidad: b.anormalidad.texto,
            ficha_web: ficha(l),
          };
        });
        return json(r);
      },
    );

    server.registerTool(
      "proximos_cierres",
      {
        title: "Próximos cierres",
        description: "Licitaciones de la lista que cierran en los próximos N días desde ahora, con fecha, hora y dónde presentar la oferta.",
        inputSchema: z.object({ dias: z.number().int().min(1).max(60).default(7) }),
        annotations: soloLectura,
      },
      async ({ dias }) => {
        const ahora = Date.now();
        const limite = ahora + dias * 864e5;
        const r = principales
          .map((l) => ({ l, c: cierreIso(l) }))
          .filter(({ c }) => c && c.getTime() >= ahora && c.getTime() <= limite)
          .sort((a, b) => a.c!.getTime() - b.c!.getTime())
          .map(({ l }) => ({ ...resumenDe(l), donde_presentar: l.bloques.cierre.donde }));
        return json({ desde: new Date(ahora).toISOString(), dias, total: r.length, licitaciones: r });
      },
    );

    server.registerTool(
      "estadisticas",
      {
        title: "Estadísticas",
        description: "Embudo del día (publicadas, bajo umbral, tecnología, lista final), reparto por tipo y comunidad e importe total.",
        inputSchema: z.object({}),
        annotations: soloLectura,
      },
      async () => {
        const porComunidad: Record<string, number> = {};
        for (const l of principales) porComunidad[l.comunidad] = (porComunidad[l.comunidad] ?? 0) + 1;
        const total = principales.reduce((s, l) => s + (sinIva(l) ?? 0), 0);
        return json({
          fecha: FECHA,
          generado: GENERADO,
          embudo: RESUMEN,
          lista_principal_por_comunidad: porComunidad,
          importe_total_sin_iva: Math.round(total * 100) / 100,
          publicadas_el_dia_por_comunidad: auditoria.conteos.por_comunidad,
        });
      },
    );

    server.registerTool(
      "auditoria",
      {
        title: "Auditoría de completitud",
        description: "Cómo se contrastó la lista: cruces con fuentes autonómicas y europeas, reglas de fecha y casos frontera.",
        inputSchema: z.object({}),
        annotations: soloLectura,
      },
      async () => {
        const cruces = Object.fromEntries(
          Object.entries(auditoria.cruces)
            .filter(([, v]) => v && typeof v === "object" && "registros_del_dia" in (v as object))
            .map(([k, v]) => {
              const c = v as { registros_del_dia: number; coinciden: number; frontera_de_fecha: unknown[]; no_en_placsp: unknown[]; no_en_placsp_con_senal_software: unknown[] };
              return [k, { del_dia: c.registros_del_dia, coinciden: c.coinciden, en_otra_fecha: c.frontera_de_fecha.length, no_en_placsp: c.no_en_placsp.length, de_software_y_faltan: c.no_en_placsp_con_senal_software.length }];
            }),
        );
        return json({
          criterios: CRITERIOS,
          cruces,
          reglas_de_fecha: auditoria.conteos.control_reglas_de_fecha,
          historial_sobrescrito: auditoria.fechas.historial_sobrescrito.length,
          rectificadas_del_dia: auditoria.fechas.rectificadas_del_dia.por_base,
          web: `${SITIO}/auditoria`,
        });
      },
    );
  },
  { serverInfo: { name: "licitaciones-tic-24-11-2026", version: "1.0.0" } },
);

export { handler as GET, handler as POST, handler as DELETE };
