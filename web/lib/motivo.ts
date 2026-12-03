// Motivo de clasificación en lenguaje llano. Las probabilidades exactas del clasificador quedan para el tooltip.
export type MotivoLegible = { texto: string; detalle: string | null; crudo: string };

const pct = (p: string) => `${Math.round(Number(p) * 100)} %`;

export function motivoLegible(crudo: string): MotivoLegible {
  let m = crudo.match(/P\(TIC adyacente\)=([\d.]+)/);
  if (m) return { texto: "Hardware, redes o telecomunicaciones", detalle: `${pct(m[1])} de confianza`, crudo };
  m = crudo.match(/^Jev: P\(no TIC\)=([\d.]+)/);
  if (m) return { texto: "No es tecnología", detalle: `${pct(m[1])} de confianza`, crudo };
  m = crudo.match(/^(.*) \((revisión conjunta|lectura del pliego), [\d-]+\)$/);
  if (m) return { texto: m[1], detalle: m[2] === "revisión conjunta" ? "revisado a mano" : "leído en el pliego", crudo };
  return { texto: crudo, detalle: null, crudo };
}
