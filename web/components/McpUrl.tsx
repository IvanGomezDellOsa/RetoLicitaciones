"use client";
import { useEffect, useState } from "react";

// URL del MCP lista para copiar: la del sitio publicado (NEXT_PUBLIC_SITE_URL) y, en el navegador, la del dominio
// desde el que se está viendo (producción o vista previa).
const SITIO = process.env.NEXT_PUBLIC_SITE_URL ?? "https://reto-licitaciones.vercel.app";

export function McpUrl({ prefijo = "", sufijo = "" }: { prefijo?: string; sufijo?: string }) {
  const [origen, setOrigen] = useState(SITIO);
  useEffect(() => {
    if (!/^https?:\/\/(localhost|127\.0\.0\.1)/.test(window.location.origin)) setOrigen(window.location.origin);
  }, []);
  return <>{`${prefijo}${origen}/api/mcp${sufijo}`}</>;
}
