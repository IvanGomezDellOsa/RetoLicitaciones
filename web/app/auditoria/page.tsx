import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import Link from "next/link";
import { RESUMEN, auditoria } from "@/lib/data";

export const metadata: Metadata = { title: "Cobertura · Licitaciones 24/11/2026" };

type Cruce = {
  estado: string;
  registros_del_dia: number;
  coinciden: number;
  frontera_de_fecha: { expediente: string; titulo: string }[];
  no_en_placsp: { expediente: string; titulo: string; organo: string | null; link: string; motivo: string }[];
  no_en_placsp_con_senal_software: unknown[];
  en_placsp_no_en_fuente?: { expediente: string; titulo: string }[];
};

const NOTAS_CRUCE = [
  "Cataluña (Socrata) guarda la fecha de la última enmienda, por eso muchas «del día» son licitaciones anteriores modificadas.",
  "TED (Diario Oficial de la UE) solo recoge contratos grandes; los «de otra fecha» se publicaron antes en PLACSP.",
  "En Galicia, dos casos frontera se deben a la diferencia entre la fecha de envío al DOUE y la del perfil del contratante.",
  "Andalucía y Navarra no publican un conjunto abierto diario: se controlaron por muestreo de fichas, y es un límite de este control.",
];

// Motivo concreto de cada licitación que aparece en una fuente autonómica y no en PLACSP.
const MOTIVO_AUSENTE: Record<string, string> = {
  "2026/4197-G626_1": "Formación (no software)",
  "3288/2026": "Contrato menor de obras",
  "PcPG/2026/829647": "Auditoría financiera (no software)",
};

// El RSS de Galicia corta los títulos largos: se marca el corte en lugar de dejar media palabra.
const tituloVisible = (fuente: string, t: string) => (fuente.startsWith("Galicia") && !/[.)»"…]$/.test(t) ? `${t.replace(/\s+\S*$/, "")}…` : t);

export default function Auditoria() {
  const a = auditoria;
  const cruces = Object.entries(a.cruces).filter(([, v]) => v && typeof v === "object" && "registros_del_dia" in (v as object)) as [string, Cruce][];
  const comunidades = Object.entries(a.conteos.por_comunidad).sort((x, y) => y[1] - x[1]);
  const maxCom = comunidades[0]?.[1] ?? 1;
  const reglas = a.conteos.control_reglas_de_fecha as Record<string, Record<string, number>>;
  const faltantes = cruces.flatMap(([k, v]) => v.no_en_placsp.map((n) => ({ fuente: k, ...n })));

  return (
    <>
      <SiteHeader current="auditoria" />
      <main id="main" className="wrap">
        <section className="opening" aria-labelledby="titulo">
          <div className="opening-claim">
            <h1 id="titulo" className="t-title">
              Las {RESUMEN.publicadas_el_dia} licitaciones del día, contrastadas con 6 fuentes
            </h1>
            <p className="t-lede">
              En las fuentes autonómicas y europeas que consultamos no encontramos ninguna licitación de software del 24/11/2026 que falte en la
              Plataforma de Contratación del Sector Público. Es un control por cruce hecho en poco tiempo, no una auditoría exhaustiva: podría haber
              casos que no detecta. Lo que no coincide está listado abajo con su motivo.
            </p>
          </div>
        </section>

        <ol className="recorrido" aria-label="Recorrido desde las publicadas hasta la lista">
          <li className="rec-paso">
            <span className="rec-n">{RESUMEN.publicadas_el_dia}</span>
            <span className="rec-t">publicadas el 24/11/2026</span>
          </li>
          <li className="rec-paso">
            <span className="rec-n">{RESUMEN.universo_importe}</span>
            <span className="rec-t">por debajo del umbral, por lote o sin importe</span>
          </li>
          <li className="rec-paso rec-final">
            <Link href="/" className="rec-sub rec-main">
              <span className="rec-n">{RESUMEN.lista_principal}</span>
              <span className="rec-t">en la lista principal</span>
            </Link>
            <span className="rec-sub">
              <span className="rec-n">{RESUMEN.tecnologia_general}</span>
              <span className="rec-t">hardware y TIC general</span>
            </span>
            <span className="rec-sub">
              <span className="rec-n">{a.descartes.length}</span>
              <span className="rec-t">descartadas</span>
            </span>
          </li>
        </ol>

        <section className="section" aria-labelledby="cruces" style={{ paddingTop: 0 }}>
          <div className="section-head">
            <h2 id="cruces" className="t-h24">
              Cruces con otras fuentes
            </h2>
            <p className="t-body t-meta">Cada fuente se consulta con la misma regla de fecha: primer anuncio de licitación del día. «En otra fecha» significa que la fuente lo fecha el 24/11 pero el primer anuncio fue anterior.</p>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">Fuente</th>
                  <th scope="col" className="n">Del día en la fuente</th>
                  <th scope="col" className="n">Coinciden</th>
                  <th scope="col" className="n">En otra fecha</th>
                  <th scope="col" className="n">No están en PLACSP</th>
                  <th scope="col" className="n">De software y faltan</th>
                </tr>
              </thead>
              <tbody>
                {cruces.map(([k, v]) => (
                  <tr key={k}>
                    <th scope="row" style={{ fontWeight: 500 }}>{k}</th>
                    <td className="n">{v.registros_del_dia}</td>
                    <td className="n">{v.coinciden}</td>
                    <td className="n">{v.frontera_de_fecha.length}</td>
                    <td className="n">{v.no_en_placsp.length}</td>
                    <td className="n">{v.no_en_placsp_con_senal_software.length}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="notas-cruce">
            {NOTAS_CRUCE.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
          {faltantes.length > 0 && (
            <div className="table-wrap">
              <table>
                <caption className="t-h16">Publicadas en una fuente autonómica y ausentes de PLACSP</caption>
                <thead>
                  <tr>
                    <th scope="col">Fuente</th>
                    <th scope="col">Expediente</th>
                    <th scope="col">Objeto</th>
                    <th scope="col">Motivo</th>
                  </tr>
                </thead>
                <tbody>
                  {faltantes.map((f) => (
                    <tr key={f.expediente}>
                      <td>{f.fuente}</td>
                      <td className="mono cell-id">{f.expediente}</td>
                      <td>
                        <a href={f.link}>{tituloVisible(f.fuente, f.titulo)}</a>
                      </td>
                      <td className="t-meta">{MOTIVO_AUSENTE[f.expediente] ?? "No es de software"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="section" aria-labelledby="fecha">
          <div className="section-head">
            <h2 id="fecha" className="t-h24">
              Qué cuenta como «publicada el 24/11»
            </h2>
            <p className="t-body t-meta">Cuántas licitaciones del día da cada regla posible, en las dos fuentes de PLACSP.</p>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">Regla</th>
                  <th scope="col" className="n">Perfiles en PLACSP (643)</th>
                  <th scope="col" className="n">Plataformas autonómicas (1044)</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ["Primer anuncio uniendo versiones (la usada)", "canonica_entry_id"],
                  ["Solo la última versión del expediente", "solo_ultima_version"],
                  ["Sin distinguir órgano (mismo número de expediente)", "solo_expediente"],
                  ["Tiene algún anuncio fechado ese día", "contiene_doc_cn_del_dia"],
                ].map(([t, k], i) => (
                  <tr key={k}>
                    <th scope="row" style={{ fontWeight: i === 0 ? 500 : 400 }}>{t}</th>
                    <td className="n">{reglas["643"]?.[k]}</td>
                    <td className="n">{reglas["1044"]?.[k]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="notes">
            <li>
              <strong>{a.fechas.historial_sobrescrito.length} licitaciones parecían del 24/11</strong> porque su plataforma borra el historial al
              rectificar: 9 de la plataforma autonómica de Andalucía y 1 del Ayuntamiento de Barbate (Cádiz), en su perfil de la plataforma estatal. Su primer anuncio es de octubre o noviembre.
            </li>
            <li>
              <strong>{(a.fechas.rectificadas_del_dia.por_base["643"] ?? 0) + (a.fechas.rectificadas_del_dia.por_base["1044"] ?? 0)} licitaciones anteriores se rectificaron ese día</strong>{" "}
              y no cuentan como nuevas.
            </li>
            <li>
              <strong>{a.fechas.doue_vs_perfil.length} casos</strong> tienen fecha distinta en el Diario Oficial de la UE y en el perfil del contratante; todos
              superan 70.000 €.
            </li>
            <li>
              Revisamos también el mes de octubre de las plataformas autonómicas y no encontramos ninguna de las {reglas["1044"]?.canonica_entry_id} del día publicada antes.
            </li>
          </ul>
        </section>

        <section className="section" aria-labelledby="comunidades">
          <div className="section-head">
            <h2 id="comunidades" className="t-h24">Publicadas el día por comunidad</h2>
            <p className="t-body t-meta">Por el lugar de ejecución o la dirección del órgano. «Estatal» agrupa órganos sin territorio concreto.</p>
          </div>
          <div className="funnel" role="list" style={{ maxWidth: 760 }}>
            {comunidades.map(([c, n]) => (
              <div key={c} role="listitem" className="funnel-row" style={{ gridTemplateColumns: "40px minmax(0, 1fr)" }}>
                <span className="funnel-value t-compact">{n}</span>
                <span className="funnel-track">
                  <span className="t-compact">{c}</span>
                  <span className="funnel-bar" aria-hidden="true">
                    <span style={{ width: `${(n / maxCom) * 100}%` }} />
                  </span>
                </span>
              </div>
            ))}
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
