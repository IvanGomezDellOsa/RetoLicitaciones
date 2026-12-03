"use client";
import { useEffect, useState } from "react";
import { Help } from "./Help";

type Idioma = "es" | "original";
const CLAVE = "idioma";

// Selector «Español / Original». Guarda la elección en el navegador y acepta ?idioma=original en la URL.
export function IdiomaToggle() {
  const [idioma, setIdioma] = useState<Idioma>("es");
  useEffect(() => {
    setIdioma(document.documentElement.dataset.idioma === "original" ? "original" : "es");
  }, []);
  const elegir = (v: Idioma) => {
    setIdioma(v);
    document.documentElement.dataset.idioma = v;
    try {
      localStorage.setItem(CLAVE, v);
    } catch {}
  };
  return (
    <span className="help-wrap">
      <span className="seg" role="group" aria-label="Idioma de los datos">
        <button type="button" aria-pressed={idioma === "es"} onClick={() => elegir("es")}>Español</button>
        <button type="button" aria-pressed={idioma === "original"} onClick={() => elegir("original")}>Original</button>
      </span>
      <Help id="idioma" label="Idioma de los datos">
        <p><strong>Español</strong>: todo en castellano. Los títulos, criterios, fórmulas y citas en catalán o gallego se muestran traducidos.</p><p>Euskadi publica sus anuncios en castellano, así que no hay textos en euskera que traducir.</p>
        <p><strong>Original</strong>: el título oficial y las citas del pliego tal como se publicaron, sin traducir.</p>
        <p>La traducción no se usa para decidir nada: los datos se extraen y se citan siempre del original.</p>
      </Help>
    </span>
  );
}

// Se ejecuta antes de pintar para que no parpadee la versión equivocada.
export const SCRIPT_IDIOMA = `try{var p=new URLSearchParams(location.search).get("idioma");var v=p==="original"||p==="es"?p:localStorage.getItem("${CLAVE}");if(p)localStorage.setItem("${CLAVE}",p);document.documentElement.dataset.idioma=v==="original"?"original":"es"}catch(e){document.documentElement.dataset.idioma="es"}`;
