"use client";
import type { ReactNode } from "react";
import { useIdioma } from "./useIdioma";

type Texto = { original: string; es: string; idioma: string | null };
const NOMBRE: Record<string, string> = { ca: "catalán", gl: "gallego", eu: "euskera" };

// Un texto en sus dos versiones. Solo se pinta la del idioma elegido, así el castellano no arrastra el original
// para quien lee la página sin estilos (lectores de texto, traductores, modo lectura).
export function Bi({ t, es, original }: { t?: Texto; es?: string; original?: string }) {
  const idioma = useIdioma();
  const v = t ?? { es: es ?? "", original: original ?? es ?? "", idioma: null };
  if (v.es === v.original) return <>{v.original}</>;
  return idioma === "original" ? (
    <span lang={v.idioma ?? undefined}>{v.original}</span>
  ) : (
    <span title={v.idioma ? `Traducido. Original en ${NOMBRE[v.idioma] ?? v.idioma}` : undefined}>{v.es}</span>
  );
}

// Dos contenidos distintos según el idioma elegido (por ejemplo, el titular de la ficha).
export function SegunIdioma({ es, original }: { es: ReactNode; original: ReactNode }) {
  return <>{useIdioma() === "original" ? original : es}</>;
}
