import Link from "next/link";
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
          <Link href="/auditoria" {...aria("auditoria")}>Cobertura</Link>
          <Link href="/metodo" {...aria("metodo")}>Cómo se hizo</Link>
        </nav>
        <IdiomaToggle />
        <Link href="/metodo#mcp" className="btn btn-primary">Conectar por MCP</Link>
      </div>
    </header>
  );
}
