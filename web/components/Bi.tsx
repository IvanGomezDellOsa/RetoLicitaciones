import type { Texto } from "@/lib/data";

// Un texto en sus dos versiones. Se muestra una u otra según el selector de idioma (atributo en <html>),
// sin JavaScript por texto. Si el original ya está en castellano, hay una sola versión.
export function Bi({ t, es, original }: { t?: Texto; es?: string; original?: string }) {
  const v = t ?? { es: es ?? "", original: original ?? es ?? "", idioma: null };
  if (v.es === v.original) return <>{v.original}</>;
  return (
    <>
      <span className="v-es" title={v.idioma ? `Traducido. Original en ${NOMBRE[v.idioma] ?? v.idioma}` : undefined}>
        {v.es}
      </span>
      <span className="v-orig" lang={v.idioma ?? undefined}>
        {v.original}
      </span>
    </>
  );
}

const NOMBRE: Record<string, string> = { ca: "catalán", gl: "gallego", eu: "euskera" };
