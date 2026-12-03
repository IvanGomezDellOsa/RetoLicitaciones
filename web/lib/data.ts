// Acceso a las salidas del pipeline (copiadas a web/data por scripts/sync-data.mjs).
// La web y el MCP leen exactamente los mismos archivos.
import licitacionesRaw from "@/data/licitaciones.json";
import auditoriaRaw from "@/data/auditoria.json";
import manifestRaw from "@/data/docs_manifest.json";
import traduccionesRaw from "@/data/traducciones_es.json";

export type Fuente = { doc: string; pagina: number | null; cita: string; origen?: string };

export type Criterio = {
  criterio: string;
  tipo: string;
  puntos: number | null;
  como_se_calcula: string;
  fuentes: Fuente[];
};

export type Bloques = {
  que_piden: { resumen: string; fuentes: Fuente[] };
  cuanto_pagan: {
    sin_iva: number | null;
    con_iva: number | null;
    tipo_iva: string;
    valor_estimado: number | null;
    duracion: string;
    prorrogas: string;
    forma_pago: string;
    fuentes: Fuente[];
  };
  baremo: {
    criterios: Criterio[];
    total: number | null;
    formula_precio: { texto: string; tipo_canonico: string; fuentes: Fuente[] };
    umbral_tecnico: string;
    anormalidad: { texto: string; tipo: string; fuentes: Fuente[] };
  };
  cierre: { fecha: string | null; hora: string | null; zona: string; donde: string; fuentes: Fuente[] };
};

type Importes = { sin_iva: number | null; con_iva: number | null; estimado: number | null };

export type Base = {
  id: string;
  base: "643" | "1044";
  expediente: string;
  organo: string;
  comunidad: string;
  titulo: string;
  link: string;
  procedimiento: { codigo: string | null; etiqueta: string | null };
  cpv: string[];
  importes_feed: Importes;
  estado_importe: string;
  banderas_importe: string[];
  cierre_feed: { fecha: string | null; hora: string | null } | null;
  motivo: string;
  origen_decision: string;
};

export type Licitacion = Base & {
  nivel: "nucleo" | "licencias";
  nivel_texto: string;
  objeto_corto?: string;
  // Justificación visible cuando la inclusión es un caso de criterio (p. ej. oficina técnica sin desarrollo directo).
  nota_inclusion?: { texto: string; fuentes: Fuente[] } | null;
  marcas: string[];
  jev: Record<string, number | string>;
  bloques: Bloques;
  documentos: Record<string, string>;
  avisos: string[];
  lotes: unknown;
  fecha_publicacion: string;
};

type DocManifest = {
  expediente_id: string;
  tipo: string;
  nombre: string;
  url: string;
  ficha?: string;
  carpeta: string;
  archivo?: string;
  estado: string;
  hash_verificado?: boolean;
};

const data = licitacionesRaw as unknown as {
  fecha: string;
  generado: string;
  criterios: Record<string, string>;
  resumen: {
    lista_principal: number;
    por_nivel: Record<string, number>;
    tecnologia_general: number;
    excluidas: number;
    publicadas_el_dia: number;
    universo_importe: number;
  };
  lista_principal: Licitacion[];
  tecnologia_general: Base[];
};

export type Descarte = { expediente: string; titulo: string; motivo: string };

export const auditoria = auditoriaRaw as unknown as {
  conteos: {
    por_base: Record<string, number>;
    por_comunidad: Record<string, number>;
    control_reglas_de_fecha: Record<string, Record<string, unknown>>;
  };
  embudo: {
    publicadas_el_dia: number;
    universo_importe: number;
    decisiones: Record<string, number>;
    lista_principal_por_nivel: Record<string, number>;
  };
  descartes: Descarte[];
  fuera_de_universo_por_importe: number;
  fechas: {
    una_version_un_doc_cn_1044: { total: number; por_portal: Record<string, number> };
    doue_vs_perfil: { expediente: string; organo: string; titulo: string }[];
    del_dia_con_baja_previa: { expediente: string; organo: string; titulo: string }[];
    rectificadas_del_dia: { por_base: Record<string, number> };
    historial_sobrescrito: { expediente: string; organo: string; titulo: string }[];
  };
  cruces: Record<string, unknown>;
};

const docs = (manifestRaw as unknown as { documentos: DocManifest[] }).documentos;

export const FECHA = data.fecha;
export const GENERADO = data.generado;
export const CRITERIOS = data.criterios;
export const RESUMEN = data.resumen;
export const UMBRAL = 70000;

// Nombres visibles de los niveles (el código interno sigue siendo `nucleo` / `licencias`).
export const NIVEL_TEXTO: Record<Licitacion["nivel"], string> = {
  nucleo: "Desarrollo, plataformas e IA",
  licencias: "Licencias y suscripciones de software",
};

export const slugOf = (b: { base: string; expediente: string }) =>
  `${b.base}_${b.expediente.replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;

export const principales: Licitacion[] = [...data.lista_principal].sort(
  (a, b) => (a.nivel === b.nivel ? (sinIva(a) ?? 0) - (sinIva(b) ?? 0) : a.nivel === "nucleo" ? -1 : 1),
);
export const tecnologiaGeneral: Base[] = data.tecnologia_general;
export const descartes: Descarte[] = auditoria.descartes;

export function getLicitacion(slug: string): Licitacion | undefined {
  return principales.find((l) => slugOf(l) === slug);
}

// Importes: manda el pliego cuando hay extracción; si no, el feed.
export function sinIva(l: Licitacion | Base): number | null {
  return "bloques" in l ? (l.bloques.cuanto_pagan.sin_iva ?? l.importes_feed.sin_iva) : l.importes_feed.sin_iva;
}
export function conIva(l: Licitacion | Base): number | null {
  return "bloques" in l ? (l.bloques.cuanto_pagan.con_iva ?? l.importes_feed.con_iva) : l.importes_feed.con_iva;
}
export function estimado(l: Licitacion | Base): number | null {
  return "bloques" in l ? (l.bloques.cuanto_pagan.valor_estimado ?? l.importes_feed.estimado) : l.importes_feed.estimado;
}

export function cierreDe(l: Licitacion | Base): { fecha: string | null; hora: string | null } {
  if ("bloques" in l && l.bloques.cierre.fecha) return { fecha: l.bloques.cierre.fecha, hora: l.bloques.cierre.hora };
  return { fecha: l.cierre_feed?.fecha ?? null, hora: l.cierre_feed?.hora ?? null };
}

export type Bandera = { clave: string; texto: string; ayuda: string };

// Banderas de frontera recalculadas con las cifras que se muestran (pliego > feed).
export function banderas(l: Licitacion | Base): Bandera[] {
  const out: Bandera[] = [];
  const ci = conIva(l);
  const ve = estimado(l);
  if (ci !== null && ci >= UMBRAL)
    out.push({ clave: "con_iva", texto: "Supera 70.000 € con IVA", ayuda: "Entra porque el criterio es el presupuesto sin IVA; con IVA supera el umbral." });
  else if (ci !== null && ci >= UMBRAL * 0.95)
    out.push({ clave: "cerca", texto: "Cerca del umbral con IVA", ayuda: "Con IVA queda a menos de un 5 % del umbral de 70.000 €." });
  if (ve !== null && ve >= UMBRAL)
    out.push({ clave: "estimado", texto: "Valor estimado > 70.000 €", ayuda: "El valor estimado suma prórrogas y modificaciones previstas; supera el umbral aunque el presupuesto no." });
  if (l.banderas_importe.includes("lote_bajo_umbral"))
    out.push({ clave: "lote", texto: "Entra por lote", ayuda: "El expediente total supera 70.000 € pero un lote queda por debajo." });
  if (l.estado_importe === "sin_importe")
    out.push({ clave: "sin_importe", texto: "Sin importe en el feed", ayuda: "El feed no informa el presupuesto o lo informa en 0 €." });
  return out;
}

export function documentosDe(l: Licitacion): { tipo: string; nombre: string; url: string; ficha?: string; verificado?: boolean }[] {
  return docs
    .filter((d) => d.expediente_id === l.id && d.estado === "ok" && /^https?:/.test(d.url))
    .map((d) => ({ tipo: d.tipo, nombre: d.nombre, url: d.url, ficha: d.ficha, verificado: d.hash_verificado }));
}

// URL del documento citado (por tipo de documento de la extracción).
export function urlDocumento(l: Licitacion, doc: string): string | undefined {
  const archivo = l.documentos?.[doc];
  const lista = docs.filter((d) => d.expediente_id === l.id && /^https?:/.test(d.url));
  const exacto = archivo ? lista.find((d) => d.archivo?.includes(archivo) || d.nombre.includes(archivo)) : undefined;
  return (exacto ?? lista.find((d) => d.tipo === doc))?.url;
}

export const eur = (v: number | null | undefined) =>
  v === null || v === undefined
    ? "No consta"
    : new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR", minimumFractionDigits: 2 }).format(v);

export const fechaLarga = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(iso + "T00:00:00Z")) : "No consta";

export function objetoCorto(l: Licitacion): string {
  if (l.objeto_corto) return l.objeto_corto;
  const r = l.bloques.que_piden.resumen;
  const corte = r.indexOf(". ");
  const frase = corte > 0 && corte < 180 ? r.slice(0, corte + 1) : r;
  return frase.length > 180 ? frase.slice(0, 177).trimEnd() + "…" : frase;
}

export const FORMULA_TEXTO: Record<string, string> = {
  proporcional_inversa: "Proporcional inversa",
  lineal_presupuesto: "Lineal sobre el presupuesto",
  lineal_extremos: "Lineal entre extremos",
  saciedad: "Con umbral de saciedad",
  no_lineal: "No lineal",
  tramos: "Por tramos",
  media: "Referida a la media",
  desconocida: "No canónica",
};

// Dos versiones de cada texto oficial: el original (catalán, gallego, euskera o castellano) y su traducción al
// castellano. La traducción se busca por el texto original exacto; si no hay, el texto ya está en castellano.
export const IDIOMA_NOMBRE: Record<string, string> = { ca: "catalán", gl: "gallego", eu: "euskera" };
const TRADUCCIONES = new Map(
  (traduccionesRaw as unknown as { traducciones: { idioma: string; original: string; es: string }[] }).traducciones.map((t) => [
    t.original,
    t,
  ]),
);
export type Texto = { original: string; es: string; idioma: string | null };
export function texto(original: string): Texto {
  const t = TRADUCCIONES.get(original);
  return t ? { original, es: t.es, idioma: t.idioma } : { original, es: original, idioma: null };
}
