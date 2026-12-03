// Horas de cierre: el pliego o el feed pueden dar HH:MM o HH:MM:SS (CCMA cierra a las 13:00:59).
// Sin dependencias de datos para poder usarlo también en componentes de cliente.

/** Hora completa HH:MM:SS; sin hora, el final del día. */
export function horaHMS(h: string | null | undefined): string {
  if (!h) return "23:59:00";
  return h.length === 5 ? `${h}:00` : h.slice(0, 8);
}

/** Hora para mostrar: HH:MM, o HH:MM:SS cuando los segundos no son cero. */
export function horaVisible(h: string): string {
  const x = horaHMS(h);
  return x.endsWith(":00") ? x.slice(0, 5) : x;
}

/** Instante del cierre en hora peninsular (CET, UTC+1 en diciembre). */
export function cierreMsDe(fecha: string, hora: string | null | undefined): number {
  return Date.parse(`${fecha}T${horaHMS(hora)}+01:00`);
}
