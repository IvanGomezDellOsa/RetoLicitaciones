import { GENERADO } from "@/lib/data";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="wrap t-meta">
        <span>Datos abiertos de la Plataforma de Contratación del Sector Público y plataformas autonómicas. Generado el {GENERADO}.</span>
        <span>
          <a href="https://github.com/IvanGomezDellOsa/RetoLicitaciones">Código y metodología</a>
        </span>
      </div>
    </footer>
  );
}
