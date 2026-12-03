"use client";
import { useEffect, useState } from "react";

// Muestra la URL del MCP con el dominio desde el que se está viendo la web (producción o vista previa).
export function McpUrl({ prefijo = "", sufijo = "" }: { prefijo?: string; sufijo?: string }) {
  const [origen, setOrigen] = useState("https://<este-sitio>");
  useEffect(() => setOrigen(window.location.origin), []);
  return <>{`${prefijo}${origen}/api/mcp${sufijo}`}</>;
}
