"use client";
import { useEffect, useState } from "react";

// Bloque de código con botón «Copiar». «{URL}» se reemplaza por la URL del MCP del sitio que se está viendo.
const SITIO = process.env.NEXT_PUBLIC_SITE_URL ?? "https://reto-licitaciones.vercel.app";

export function Copiable({ texto, etiqueta }: { texto: string; etiqueta?: string }) {
  const [origen, setOrigen] = useState(SITIO);
  const [copiado, setCopiado] = useState(false);
  useEffect(() => {
    if (!/^https?:\/\/(localhost|127\.0\.0\.1)/.test(window.location.origin)) setOrigen(window.location.origin);
  }, []);
  const valor = texto.replaceAll("{URL}", `${origen}/api/mcp`);
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(valor);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 1600);
    } catch {}
  };
  return (
    <div className="copy">
      <pre className="cmd" aria-label={etiqueta}>{valor}</pre>
      <button type="button" className="btn copy-btn" onClick={copiar} aria-live="polite">
        {copiado ? "Copiado" : "Copiar"}
      </button>
    </div>
  );
}
