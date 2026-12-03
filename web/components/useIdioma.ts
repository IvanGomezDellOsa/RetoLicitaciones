"use client";
import { useSyncExternalStore } from "react";

export type Idioma = "es" | "original";

// El idioma vive en <html data-idioma>. Lo fija un script antes de pintar y lo cambia el selector.
// En el servidor y durante la hidratación vale "es": el HTML servido solo lleva la versión en castellano.
function suscribir(cambio: () => void) {
  const obs = new MutationObserver(cambio);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-idioma"] });
  return () => obs.disconnect();
}
const actual = (): Idioma => (document.documentElement.dataset.idioma === "original" ? "original" : "es");
const delServidor = (): Idioma => "es";

export function useIdioma(): Idioma {
  return useSyncExternalStore(suscribir, actual, delServidor);
}
