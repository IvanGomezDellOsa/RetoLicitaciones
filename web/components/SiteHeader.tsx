import Link from "next/link";
import { Help } from "./Help";
import { IdiomaToggle } from "./IdiomaToggle";

export function SiteHeader({ current }: { current?: "lista" | "auditoria" | "metodo" }) {
  const aria = (k: string) => (current === k ? ({ "aria-current": "page" } as const) : {});
  return (
    <header className="site-header">
      <div className="wrap">
        <Link href="/" className="site-name">
          Licitaciones · 24/11/2026
        </Link>
        <nav className="site-nav" aria-label="Secciones">
          <Link href="/" {...aria("lista")}>Licitaciones</Link>
          <Link href="/auditoria" {...aria("auditoria")}>Cómo sabemos que están todas</Link>
          <Link href="/metodo" {...aria("metodo")}>Cómo se hizo</Link>
        </nav>
        <IdiomaToggle />
        <span className="help-wrap">
          <Link href="/metodo#mcp" className="btn btn-primary">Conectar por MCP</Link>
          <Help id="mcp-header" label="MCP">
            <p><strong>MCP</strong> (Model Context Protocol) es un estándar abierto para que un asistente de IA, como Claude o ChatGPT, consulte datos y herramientas externas.</p>
            <p>Este sitio publica un MCP de solo lectura con estas mismas licitaciones. Lo conectas una vez en tu asistente y le preguntas en lenguaje natural, combinándolo con tus otros conectores.</p>
            <p>Ejemplos:</p>
            <ul>
              <li>«¿Qué licitaciones de esta lista cierran esta semana y dónde se presentan?»</li>
              <li>«Compara los baremos de las tres de mayor presupuesto y dime en cuál pesa menos el precio.»</li>
            </ul>
          </Help>
        </span>
      </div>
    </header>
  );
}
