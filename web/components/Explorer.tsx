"use client";

import Link from "next/link";
import { Fragment, useEffect, useMemo, useState } from "react";
import { Help } from "./Help";
import { Bi } from "./Bi";
import { cierreMsDe, horaVisible } from "@/lib/hora";
import { motivoLegible } from "@/lib/motivo";

export type Fila = {
  slug?: string;
  expediente: string;
  organo: string;
  comunidad: string;
  objeto: string;
  objetoOriginal: string;
  titulo: string;
  nivel?: "nucleo" | "licencias";
  nivelTexto?: string;
  sinIva: number | null;
  conIva: number | null;
  estimado: number | null;
  cierreFecha: string | null;
  cierreHora: string | null;
  banderas: string[];
  ia: boolean;
  motivo: string;
  link: string;
  tituloOficial?: Txt;
  notaInclusion?: string | null;
  bloques?: BloquesVista;
};
export type Txt = { es: string; original: string };
export type BloquesVista = {
  que: string;
  sinIva: number | null;
  conIva: number | null;
  tipoIva: string;
  estimado: number | null;
  duracion: string;
  prorrogas: string;
  pago: string;
  criterios: { criterio: Txt; tipo: string; puntos: number | null; como: Txt }[];
  total: number | null;
  formula: Txt;
  formulaTipo: string;
  anormalidad: Txt;
  cierreFecha: string | null;
  cierreHora: string | null;
  donde: string;
};
export type FilaDescarte = { expediente: string; titulo: string; tituloOriginal: string; motivo: string };

type Pestana = "principal" | "tecnologia" | "descartes";

const eur = (v: number | null) =>
  v === null ? "No consta" : v === 0 ? "Sin importe" : new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" }).format(v);

// Cierre en hora peninsular (CET, UTC+1 en diciembre).
function cierreMs(f: Fila): number | null {
  if (!f.cierreFecha) return null;
  return cierreMsDe(f.cierreFecha, f.cierreHora);
}

function Cierre({ f, ahora }: { f: Fila; ahora: number | null }) {
  if (!f.cierreFecha) return <span className="t-meta">No consta</span>;
  const [y, m, d] = f.cierreFecha.split("-");
  const texto = `${d}/${m}/${y}${f.cierreHora ? ` ${horaVisible(f.cierreHora)}` : ""}`;
  const ms = cierreMs(f);
  let estado: React.ReactNode = null;
  if (ahora !== null && ms !== null) {
    const dias = Math.ceil((ms - ahora) / 86_400_000);
    estado =
      ms < ahora ? (
        <div className="t-meta closed">Cerrada</div>
      ) : (
        <div className={`t-meta${dias <= 7 ? " open-soon" : ""}`}>{dias === 1 ? "Cierra mañana" : dias <= 0 ? "Cierra hoy" : `Faltan ${dias} días`}</div>
      );
  }
  return (
    <>
      <span className="num">{texto}</span>
      {estado}
    </>
  );
}

const TIPO_CRITERIO: Record<string, string> = { formula: "Fórmula", juicio_valor: "Juicio de valor" };

function Dias({ ms, ahora }: { ms: number | null; ahora: number | null }) {
  if (ahora === null || ms === null) return null;
  const dias = Math.ceil((ms - ahora) / 86_400_000);
  if (ms < ahora) return <span className="pill pill-closed">Cerrada</span>;
  const t = dias <= 0 ? "Cierra hoy" : dias === 1 ? "Cierra mañana" : `Faltan ${dias} días`;
  return <span className={`pill${dias <= 7 ? " pill-soon" : ""}`}>{t}</span>;
}

function Tarjeta({ f, ahora, abierto }: { f: Fila; ahora: number | null; abierto: boolean }) {
  const b = f.bloques!;
  const [y, m, d] = (b.cierreFecha ?? "--").split("-");
  const ms = cierreMs({ ...f, cierreFecha: b.cierreFecha, cierreHora: b.cierreHora });
  return (
    <article className="card" aria-labelledby={`t-${f.slug}`}>
      <header className="card-head">
        <div className="card-head-main">
          <div className="badges">
            <span className="badge">{f.nivelTexto}</span>
            {f.ia && <span className="badge badge-strong">Con IA</span>}
            {f.banderas.map((x) => (
              <span key={x} className="badge badge-warn">▲ {x}</span>
            ))}
          </div>
          <h3 id={`t-${f.slug}`} className="card-title">
            <Link href={`/licitacion/${f.slug}`}>{f.objeto}</Link>
          </h3>
          <p className="card-meta">
            <span className="mono">{f.expediente}</span> · {f.organo} · {f.comunidad}
          </p>
          {f.notaInclusion && <p className="card-nota"><strong>Por qué entra:</strong> {f.notaInclusion}</p>}
        </div>
        <div className="card-actions">
          <Link href={`/licitacion/${f.slug}`} className="btn btn-primary">Ver ficha completa →</Link>
          <a href={f.link} className="btn" target="_blank" rel="noopener">Ficha oficial ↗</a>
        </div>
      </header>

      <dl className="card-stats">
        <div><dt>Sin IVA</dt><dd className="num stat">{eur(b.sinIva)}</dd></div>
        <div><dt>Con IVA</dt><dd className="num stat">{eur(b.conIva)}</dd></div>
        <div>
          <dt>Cierre <span className="dt-note">(hora peninsular)</span></dt>
          <dd className="num stat">
            {b.cierreFecha ? `${d}/${m}/${y}${b.cierreHora ? ` · ${horaVisible(b.cierreHora)}` : ""}` : "No consta"} <Dias ms={ms} ahora={ahora} />
          </dd>
        </div>
      </dl>

      <section className="cb">
        <h4 className="cb-title">Qué piden</h4>
        <p className="t-compact">{b.que}</p>
      </section>

      <dl className="card-grid t-compact">
        <div><dt>Duración</dt><dd>{b.duracion}</dd></div>
        <div><dt>Prórrogas</dt><dd>{b.prorrogas}</dd></div>
        <div><dt>Forma de pago</dt><dd>{b.pago}</dd></div>
        <div><dt>Dónde se presenta</dt><dd>{b.donde}</dd></div>
      </dl>

      <details className="acc" open={abierto} key={`b-${abierto}`}>
        <summary>
          Baremo y baja temeraria
          <span className="acc-note">
            {b.criterios.length} {b.criterios.length === 1 ? "criterio" : "criterios"}
            {b.total !== null ? ` · ${b.total} puntos` : ""} · fórmula {b.formulaTipo.toLowerCase()}
          </span>
        </summary>
        <div className="acc-body">
          <div className="table-wrap">
            <table className="t-compact baremo-table">
              <thead>
                <tr>
                  <th scope="col">Criterio</th>
                  <th scope="col" className="n">Puntos</th>
                  <th scope="col">Cómo se calcula</th>
                </tr>
              </thead>
              <tbody>
                {b.criterios.map((c, i) => (
                  <tr key={i}>
                    <td>
                      <Bi es={c.criterio.es} original={c.criterio.original} />
                      <div className="t-meta">{TIPO_CRITERIO[c.tipo] ?? c.tipo}</div>
                    </td>
                    <td className="n">{c.puntos ?? "No consta"}</td>
                    <td><Bi es={c.como.es} original={c.como.original} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="cb-title">Fórmula del precio · {b.formulaTipo}</p>
          <p className="formula"><Bi es={b.formula.es} original={b.formula.original} /></p>
          <p className="cb-title">Anormalidad o baja temeraria</p>
          <p className="t-compact"><Bi es={b.anormalidad.es} original={b.anormalidad.original} /></p>
        </div>
      </details>

      <details className="acc" open={abierto} key={`t-${abierto}`}>
        <summary>Título oficial completo</summary>
        <div className="acc-body">
          <p className="t-compact"><Bi es={f.tituloOficial!.es} original={f.tituloOficial!.original} /></p>
        </div>
      </details>
    </article>
  );
}

function Motivo({ texto }: { texto: string }) {
  const m = motivoLegible(texto);
  return (
    <span title={m.crudo}>
      {m.texto}
      {m.detalle && <span className="t-meta"> ({m.detalle})</span>}
    </span>
  );
}

const IconoExcel = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <rect x="2" y="3" width="20" height="18" rx="2.5" fill="#107C41" />
    <path d="M7.2 7.5h2.3l1.9 3.2 1.9-3.2h2.2l-3 4.6 3.2 4.9h-2.3l-2-3.4-2 3.4H7.1l3.2-4.9z" fill="#fff" />
  </svg>
);
const IconoFiltro = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
    <path d="M4 6h16M7 12h10M10 18h4" />
  </svg>
);
const IconoDescarga = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
  </svg>
);
const IconoTexto = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6" />
  </svg>
);
const IconoCalendario = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
    <rect x="3.5" y="5" width="17" height="15" rx="2" />
    <path d="M3.5 10h17M8 3v4M16 3v4M8 14h2M14 14h2M8 17h2" />
  </svg>
);

export function Explorer({ principales, tecnologia, descartes }: { principales: Fila[]; tecnologia: Fila[]; descartes: FilaDescarte[] }) {
  const [tab, setTab] = useState<Pestana>("principal");
  const [q, setQ] = useState("");
  const [nivel, setNivel] = useState<"todos" | "nucleo" | "licencias">("todos");
  const [comunidad, setComunidad] = useState("todas");
  const [plazo, setPlazo] = useState<"todos" | "abiertas" | "semana" | "cerradas">("todos");
  const [frontera, setFrontera] = useState(false);
  const [soloIa, setSoloIa] = useState(false);
  const [orden, setOrden] = useState<"nivel" | "importe" | "cierre">("nivel");
  const [vista, setVista] = useState<"completa" | "compacta">("completa");
  const [verFiltros, setVerFiltros] = useState(false);
  const [todoAbierto, setTodoAbierto] = useState(false);
  // La hora actual solo se conoce en el navegador: evita diferencias entre servidor y cliente.
  const [ahora, setAhora] = useState<number | null>(null);
  useEffect(() => setAhora(Date.now()), []);

  const base = tab === "principal" ? principales : tecnologia;
  const comunidades = useMemo(() => Array.from(new Set(base.map((f) => f.comunidad))).sort((a, b) => a.localeCompare(b, "es")), [base]);
  const activos = (tab === "principal" && nivel !== "todos" ? 1 : 0) + (comunidad !== "todas" ? 1 : 0) + (plazo !== "todos" ? 1 : 0) + (frontera ? 1 : 0) + (tab === "principal" && soloIa ? 1 : 0);

  const filas = useMemo(() => {
    const t = q.trim().toLocaleLowerCase("es");
    const out = base.filter((f) => {
      if (t && !`${f.expediente} ${f.organo} ${f.objeto} ${f.objetoOriginal} ${f.titulo}`.toLocaleLowerCase("es").includes(t)) return false;
      if (tab === "principal" && nivel !== "todos" && f.nivel !== nivel) return false;
      if (comunidad !== "todas" && f.comunidad !== comunidad) return false;
      if (frontera && f.banderas.length === 0) return false;
      if (tab === "principal" && soloIa && !f.ia) return false;
      if (plazo !== "todos" && ahora !== null) {
        const ms = cierreMs(f);
        if (ms === null) return false;
        if (plazo === "cerradas" && ms >= ahora) return false;
        if (plazo === "abiertas" && ms < ahora) return false;
        if (plazo === "semana" && (ms < ahora || ms - ahora > 7 * 86_400_000)) return false;
      }
      return true;
    });
    if (orden === "importe") out.sort((a, b) => (a.sinIva ?? 0) - (b.sinIva ?? 0));
    if (orden === "cierre") out.sort((a, b) => (cierreMs(a) ?? Infinity) - (cierreMs(b) ?? Infinity));
    return out;
  }, [base, q, tab, nivel, comunidad, frontera, soloIa, plazo, orden, ahora]);

  const descartesFiltrados = useMemo(() => {
    const t = q.trim().toLocaleLowerCase("es");
    return t ? descartes.filter((d) => `${d.expediente} ${d.titulo} ${d.tituloOriginal} ${d.motivo}`.toLocaleLowerCase("es").includes(t)) : descartes;
  }, [descartes, q]);

  const limpiar = () => {
    setQ("");
    setNivel("todos");
    setComunidad("todas");
    setPlazo("todos");
    setFrontera(false);
    setSoloIa(false);
  };

  const pestanas: { id: Pestana; texto: string; n: number }[] = [
    { id: "principal", texto: "Licitaciones", n: principales.length },
    { id: "tecnologia", texto: "Hardware y TIC general", n: tecnologia.length },
    { id: "descartes", texto: "Descartadas", n: descartes.length },
  ];
  const completa = tab === "principal" && vista === "completa";

  return (
    <section aria-labelledby="explorar" className="explorer">
      <h2 id="explorar" className="skip">Explorar licitaciones</h2>
      <div className="tabs" role="tablist" aria-label="Conjuntos">
        {pestanas.map((p, i) => (
          <Fragment key={p.id}>
          {i === 1 && <span className="tabs-divider" aria-hidden="true" />}
          <button
            type="button"
            role="tab"
            id={`tab-${p.id}`}
            aria-selected={tab === p.id}
            aria-controls="panel"
            className={`tab ${i === 0 ? "tab-main" : "tab-sup"}`}
            onClick={() => setTab(p.id)}
          >
            {p.texto} <span className="count">{p.n}</span>
          </button>
          </Fragment>
        ))}
      </div>

      <div id="panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === "tecnologia" && (
          <p className="tab-note">No son desarrollo, software ni IA: hardware, redes, telecomunicaciones, audiovisual y su mantenimiento. Quedan fuera de la lista y se muestran aparte con el motivo.</p>
        )}
        {tab === "descartes" && (
          <p className="tab-note">Publicadas el día por debajo de 70.000 € sin relación con la tecnología (obras, suministros, servicios generales), con el motivo de la clasificación.</p>
        )}

        <div className="toolbar">
          <input
            id="q"
            type="search"
            aria-label="Buscar"
            placeholder="Buscar por expediente, órgano u objeto"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          {tab !== "descartes" && (
            <button type="button" className="btn" aria-expanded={verFiltros} aria-controls="filtros" onClick={() => setVerFiltros((v) => !v)}>
              <IconoFiltro />
              Filtros
              {activos > 0 && <span className="btn-count">{activos}</span>}
            </button>
          )}
          {tab === "principal" && (
            <span className="seg seg-strong" role="group" aria-label="Vista">
              <button type="button" aria-pressed={vista === "completa"} onClick={() => setVista("completa")}>Vista completa</button>
              <button type="button" aria-pressed={vista === "compacta"} onClick={() => setVista("compacta")}>Vista compacta</button>
            </span>
          )}
          <button type="button" className="btn toolbar-end" popoverTarget="exportar">
            <IconoDescarga />
            Exportar
          </button>
          <div id="exportar" popover="auto" className="menu-pop">
            <a href="/descargas/licitaciones.xlsx" download>
              <IconoExcel />
              <span>Excel<small>Una fila por licitación con los 4 bloques, baremos y citas</small></span>
            </a>
            <a href="/descargas/cierres.ics" download>
              <IconoCalendario />
              <span>Añadir los cierres a mi calendario<small>Archivo .ics para Google Calendar, Outlook o Apple Calendar</small></span>
            </a>
            <a href="/descargas/licitaciones.md" download>
              <IconoTexto />
              <span>Markdown<small>Documento de texto legible</small></span>
            </a>
            <a href="/descargas/licitaciones.json" download>
              <IconoTexto />
              <span>JSON<small>Datos completos para programas</small></span>
            </a>
          </div>
        </div>

        {verFiltros && tab !== "descartes" && (
          <div className="filters" id="filtros">
            {tab === "principal" && (
              <div className="field f-sel">
                <label htmlFor="nivel" className="t-label">Tipo</label>
                <select id="nivel" value={nivel} onChange={(e) => setNivel(e.target.value as typeof nivel)}>
                  <option value="todos">Todos</option>
                  <option value="nucleo">Desarrollo, plataformas e IA</option>
                  <option value="licencias">Licencias y suscripciones</option>
                </select>
              </div>
            )}
            <div className="field f-sel">
              <label htmlFor="comunidad" className="t-label">Comunidad</label>
              <select id="comunidad" value={comunidad} onChange={(e) => setComunidad(e.target.value)}>
                <option value="todas">Todas</option>
                {comunidades.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="field f-sel">
              <label htmlFor="plazo" className="t-label">Plazo (hora peninsular)</label>
              <select id="plazo" value={plazo} onChange={(e) => setPlazo(e.target.value as typeof plazo)}>
                <option value="todos">Todos</option>
                <option value="abiertas">Abiertas</option>
                <option value="semana">Cierran en 7 días</option>
                <option value="cerradas">Cerradas</option>
              </select>
            </div>
            <div className="field f-sel">
              <label htmlFor="orden" className="t-label">Ordenar por</label>
              <select id="orden" value={orden} onChange={(e) => setOrden(e.target.value as typeof orden)}>
                <option value="nivel">Tipo e importe</option>
                <option value="importe">Importe sin IVA</option>
                <option value="cierre">Fecha de cierre</option>
              </select>
            </div>
            <div className="f-checks">
              <span className="help-wrap">
                <label className="check">
                  <input type="checkbox" checked={frontera} onChange={(e) => setFrontera(e.target.checked)} />
                  Solo casos frontera de importe
                </label>
                <Help id="f-frontera" label="Casos frontera">
                  <p>El criterio es el presupuesto base <strong>sin IVA</strong> inferior a 70.000 €. Se marcan las que superan el umbral con IVA, por valor estimado (que suma prórrogas y modificaciones), entran por un lote o no informan importe.</p>
                </Help>
              </span>
              {tab === "principal" && (
                <label className="check">
                  <input type="checkbox" checked={soloIa} onChange={(e) => setSoloIa(e.target.checked)} />
                  Con inteligencia artificial
                </label>
              )}
            </div>
          </div>
        )}

        <div className="status-line">
          <p className="t-meta" aria-live="polite">
            {tab === "descartes"
              ? `${descartesFiltrados.length} de ${descartes.length} descartadas`
              : `${filas.length} de ${base.length} ${tab === "principal" ? "licitaciones" : "contratos de hardware y TIC general"}`}
            {(activos > 0 || q) && (
              <>
                {" · "}
                <button type="button" onClick={limpiar} className="link-btn">Quitar filtros</button>
              </>
            )}
          </p>
          {completa && filas.length > 0 && (
            <button type="button" className="link-btn" onClick={() => setTodoAbierto((v) => !v)}>
              {todoAbierto ? "Contraer todas" : "Expandir todas"}
            </button>
          )}
        </div>

        {tab === "descartes" ? (
          <div className="table-wrap">
            <table>
              <caption className="skip">Licitaciones descartadas por tema</caption>
              <thead>
                <tr>
                  <th scope="col">Expediente</th>
                  <th scope="col">Título</th>
                  <th scope="col">Motivo</th>
                </tr>
              </thead>
              <tbody>
                {descartesFiltrados.map((d, i) => (
                  <tr key={`${d.expediente}-${i}`}>
                    <td className="cell-id mono">{d.expediente}</td>
                    <td><Bi es={d.titulo} original={d.tituloOriginal} /></td>
                    <td className="t-compact"><Motivo texto={d.motivo} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : filas.length === 0 ? (
          <p className="empty">Ninguna licitación cumple estos filtros.</p>
        ) : completa ? (
          <div className="cards">
            {filas.map((f) => (
              <Tarjeta key={f.slug} f={f} ahora={ahora} abierto={todoAbierto} />
            ))}
          </div>
        ) : (
          <div className="table-wrap">
            <table className="cards-on-mobile">
              <caption className="skip">{tab === "principal" ? "Licitaciones" : "Hardware y TIC general"}</caption>
              <thead>
                <tr>
                  <th scope="col">Objeto y órgano</th>
                  <th scope="col">{tab === "principal" ? "Tipo" : "Motivo"}</th>
                  <th scope="col" className="n">Sin IVA</th>
                  <th scope="col">Cierre</th>
                  <th scope="col">Frontera</th>
                </tr>
              </thead>
              <tbody>
                {filas.map((f) => (
                  <tr key={`${f.expediente}-${f.organo}`}>
                    <td className="row-title">
                      {f.slug ? (
                        <Link href={`/licitacion/${f.slug}`}><Bi es={f.objeto} original={f.objetoOriginal} /></Link>
                      ) : (
                        <a href={f.link}><Bi es={f.objeto} original={f.objetoOriginal} /></a>
                      )}
                      <div className="row-sub t-compact">
                        {f.organo} · <span className="mono">{f.expediente}</span> · {f.comunidad}
                      </div>
                    </td>
                    <td className="t-compact" data-label={tab === "principal" ? "Tipo:" : "Motivo:"}>
                      {tab === "principal" ? (
                        <>
                          {f.nivelTexto}
                          {f.ia && <div className="t-meta">Con IA</div>}
                        </>
                      ) : (
                        <Motivo texto={f.motivo} />
                      )}
                    </td>
                    <td className="n" data-label="Sin IVA:">{eur(f.sinIva)}</td>
                    <td className="t-compact" data-label="Cierre:">
                      <Cierre f={f} ahora={ahora} />
                    </td>
                    <td>
                      <div className="flags">
                        {f.banderas.map((b) => (
                          <span key={b} className="flag">{b}</span>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
