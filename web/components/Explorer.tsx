"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Help } from "./Help";
import { Bi } from "./Bi";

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
  motivoDetalle?: string;
  link: string;
  tituloOficial?: Txt;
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
export type FilaDescarte = { expediente: string; titulo: string; tituloOriginal: string; motivo: string; motivoDetalle: string };

type Pestana = "principal" | "tecnologia" | "descartes";

const eur = (v: number | null) =>
  v === null ? "No consta" : new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" }).format(v);

// Cierre en hora peninsular (CET, UTC+1 en diciembre).
function cierreMs(f: Fila): number | null {
  if (!f.cierreFecha) return null;
  return Date.parse(`${f.cierreFecha}T${(f.cierreHora ?? "23:59").slice(0, 5)}:00+01:00`);
}

function Cierre({ f, ahora }: { f: Fila; ahora: number | null }) {
  if (!f.cierreFecha) return <span className="t-meta">No consta</span>;
  const [y, m, d] = f.cierreFecha.split("-");
  const texto = `${d}/${m}/${y}${f.cierreHora ? ` ${f.cierreHora.slice(0, 5)}` : ""}`;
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

function Tarjeta({ f, ahora, abierta }: { f: Fila; ahora: number | null; abierta: boolean }) {
  const b = f.bloques!;
  const cierre = { ...f, cierreFecha: b.cierreFecha, cierreHora: b.cierreHora };
  return (
    <article className="card" aria-labelledby={`t-${f.slug}`}>
      <header className="card-top">
        <div className="card-main">
          <div className="chips">
            <span className="chip">{f.nivelTexto}</span>
            {f.ia && <span className="chip chip-ia">IA</span>}
            {f.banderas.map((x) => (
              <span key={x} className="chip chip-warn">{x}</span>
            ))}
          </div>
          <h3 id={`t-${f.slug}`} className="t-h20 card-title">{f.objeto}</h3>
          <p className="card-meta">
            <span className="mono">{f.expediente}</span> · {f.organo} · {f.comunidad}
          </p>
        </div>
        <div className="card-actions">
          <Link href={`/licitacion/${f.slug}`} className="btn btn-primary">Ver ficha completa →</Link>
          <a className="btn" href={f.link} target="_blank" rel="noopener">Ficha oficial ↗</a>
        </div>
      </header>

      <dl className="card-stats">
        <div><dt>Sin IVA</dt><dd className="num stat">{eur(b.sinIva)}</dd></div>
        <div><dt>Con IVA{b.tipoIva ? ` (${b.tipoIva})` : ""}</dt><dd className="num stat">{eur(b.conIva)}</dd></div>
        <div><dt>Valor estimado</dt><dd className="num stat">{eur(b.estimado)}</dd></div>
        <div><dt>Cierre (hora peninsular)</dt><dd className="stat"><Cierre f={cierre} ahora={ahora} /></dd></div>
      </dl>

      <div className="card-body">
        <section className="cb cb-que">
          <h4 className="cb-title">Qué piden</h4>
          <p className="t-compact">{b.que}</p>
        </section>
        <div className="cb-side">
          <section className="cb">
            <h4 className="cb-title">Cuánto pagan</h4>
            <dl className="kv kv-compact t-compact">
              <dt>Duración</dt><dd>{b.duracion}</dd>
              <dt>Prórrogas</dt><dd>{b.prorrogas}</dd>
              <dt>Forma de pago</dt><dd>{b.pago}</dd>
            </dl>
          </section>
          <section className="cb">
            <h4 className="cb-title">Cierre</h4>
            <dl className="kv kv-compact t-compact">
              <dt>Dónde se presenta</dt><dd>{b.donde}</dd>
            </dl>
          </section>
        </div>
      </div>

      <details className="acc" open={abierta || undefined}>
        <summary>
          <span className="acc-title">Baremo completo y baja temeraria</span>
          <span className="acc-sub">
            {b.total !== null ? `${b.total} puntos` : "Puntos no constan"} · {b.criterios.length} {b.criterios.length === 1 ? "criterio" : "criterios"} · fórmula del precio {b.formulaTipo}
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
          <p className="t-compact"><strong className="cb-sub">Fórmula del precio ({b.formulaTipo}):</strong></p>
          <p className="formula"><Bi es={b.formula.es} original={b.formula.original} /></p>
          <p className="t-compact"><strong className="cb-sub">Anormalidad o baja temeraria:</strong> <Bi es={b.anormalidad.es} original={b.anormalidad.original} /></p>
        </div>
      </details>

      <details className="acc" open={abierta || undefined}>
        <summary>
          <span className="acc-title">Título oficial completo</span>
        </summary>
        <div className="acc-body t-compact">
          <Bi es={f.tituloOficial!.es} original={f.tituloOficial!.original} />
        </div>
      </details>
    </article>
  );
}

const IconoExcel = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <rect x="2" y="3" width="20" height="18" rx="2.5" fill="#107C41" />
    <path d="M7.2 7.5h2.3l1.9 3.2 1.9-3.2h2.2l-3 4.6 3.2 4.9h-2.3l-2-3.4-2 3.4H7.1l3.2-4.9z" fill="#fff" />
  </svg>
);
const IconoCalendario = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
    <rect x="3.5" y="5" width="17" height="15" rx="2" />
    <path d="M3.5 10h17M8 3v4M16 3v4M8 14h2M14 14h2M8 17h2" />
  </svg>
);

const IconoFiltros = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
    <path d="M4 6h16M7 12h10M10 18h4" />
  </svg>
);
const IconoExportar = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19h14" />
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
  // «Expandir todas»: cambia el estado inicial de los acordeones y los vuelve a montar.
  const [todasAbiertas, setTodasAbiertas] = useState(false);
  const [generacion, setGeneracion] = useState(0);
  // La hora actual solo se conoce en el navegador: evita diferencias entre servidor y cliente.
  const [ahora, setAhora] = useState<number | null>(null);
  useEffect(() => setAhora(Date.now()), []);

  const base = tab === "principal" ? principales : tecnologia;
  const comunidades = useMemo(() => Array.from(new Set(base.map((f) => f.comunidad))).sort((a, b) => a.localeCompare(b, "es")), [base]);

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

  const activos =
    (tab === "principal" && nivel !== "todos" ? 1 : 0) +
    (comunidad !== "todas" ? 1 : 0) +
    (plazo !== "todos" ? 1 : 0) +
    (frontera ? 1 : 0) +
    (tab === "principal" && soloIa ? 1 : 0) +
    (orden !== "nivel" ? 1 : 0);
  const hayFiltro = activos > 0 || q.trim() !== "";

  const limpiar = () => {
    setQ("");
    setNivel("todos");
    setComunidad("todas");
    setPlazo("todos");
    setFrontera(false);
    setSoloIa(false);
    setOrden("nivel");
  };

  const expandir = (v: boolean) => {
    setTodasAbiertas(v);
    setGeneracion((g) => g + 1);
  };

  const pestanas: { id: Pestana; texto: string; n: number }[] = [
    { id: "principal", texto: "Licitaciones", n: principales.length },
    { id: "tecnologia", texto: "Hardware y TIC general", n: tecnologia.length },
    { id: "descartes", texto: "Descartadas", n: descartes.length },
  ];
  const notaPestana: Record<Pestana, string | null> = {
    principal: null,
    tecnologia:
      "Contratos de tecnología que no son desarrollo, software ni IA (hardware, redes, telecomunicaciones, audiovisual y su mantenimiento). Quedan fuera de la consigna; se listan con el motivo.",
    descartes: "Publicadas ese día por debajo del umbral y sin relación con la tecnología (obras, suministros, servicios generales). Quedan fuera de la consigna.",
  };

  return (
    <section aria-labelledby="explorar" className="explorer">
      <h2 id="explorar" className="skip">Explorar licitaciones</h2>
      <div className="tabs" role="tablist" aria-label="Conjuntos">
        {pestanas.map((p) => (
          <button
            key={p.id}
            type="button"
            role="tab"
            id={`tab-${p.id}`}
            aria-selected={tab === p.id}
            aria-controls="panel"
            className="tab"
            onClick={() => setTab(p.id)}
          >
            {p.texto} <span className="count">{p.n}</span>
          </button>
        ))}
      </div>

      <div id="panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {notaPestana[tab] && <p className="tab-note">{notaPestana[tab]}</p>}

        <div className="toolbar">
          <label htmlFor="q" className="skip">Buscar</label>
          <input id="q" className="toolbar-search" type="search" placeholder="Buscar por expediente, órgano u objeto" value={q} onChange={(e) => setQ(e.target.value)} />
          {tab !== "descartes" && (
            <button type="button" className="btn" aria-expanded={verFiltros} aria-controls="filtros" onClick={() => setVerFiltros((v) => !v)}>
              <IconoFiltros />
              Filtros
              {activos > 0 && <span className="badge-count" aria-label={`${activos} activos`}>{activos}</span>}
            </button>
          )}
          {tab === "principal" && (
            <span className="seg seg-strong" role="group" aria-label="Vista">
              <button type="button" aria-pressed={vista === "completa"} onClick={() => setVista("completa")}>Vista completa</button>
              <button type="button" aria-pressed={vista === "compacta"} onClick={() => setVista("compacta")}>Vista compacta</button>
            </span>
          )}
          <button type="button" className="btn" popoverTarget="menu-exportar">
            <IconoExportar />
            Exportar
          </button>
          <div id="menu-exportar" popover="auto" className="help-pop menu-pop" role="menu">
            <a role="menuitem" href="/descargas/licitaciones.xlsx" download>
              <IconoExcel />
              <span><strong>Excel</strong><span className="t-meta">Una fila por licitación con los 4 bloques, y hojas con el baremo y las citas</span></span>
            </a>
            <a role="menuitem" href="/descargas/cierres.ics" download>
              <IconoCalendario />
              <span><strong>Añadir los cierres a mi calendario</strong><span className="t-meta">Archivo .ics para Google Calendar, Outlook o Apple Calendar</span></span>
            </a>
            <a role="menuitem" href="/descargas/licitaciones.md" download>
              <span className="menu-ico mono">MD</span>
              <span><strong>Markdown</strong><span className="t-meta">El informe completo en texto</span></span>
            </a>
            <a role="menuitem" href="/descargas/licitaciones.json" download>
              <span className="menu-ico mono">{"{}"}</span>
              <span><strong>JSON</strong><span className="t-meta">Los mismos datos que usan esta web y el MCP</span></span>
            </a>
          </div>
        </div>

        {tab !== "descartes" && verFiltros && (
          <div className="filters" id="filtros">
            {tab === "principal" && (
              <div className="field f-sel">
                <span className="t-label">
                  <label htmlFor="nivel">Tipo</label>
                  <Help id="f-nivel" label="Tipo">
                    <p><strong>Desarrollo, plataformas e IA:</strong> se desarrolla, implanta o personaliza software, una web o un sistema con IA.</p>
                    <p><strong>Licencias y suscripciones:</strong> se compra, renueva o da soporte a un producto de software existente.</p>
                  </Help>
                </span>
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
              <label htmlFor="plazo" className="t-label">Plazo de presentación</label>
              <select id="plazo" value={plazo} onChange={(e) => setPlazo(e.target.value as typeof plazo)}>
                <option value="todos">Todos</option>
                <option value="abiertas">Abiertas hoy</option>
                <option value="semana">Cierran en 7 días</option>
                <option value="cerradas">Ya cerradas</option>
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
            {hayFiltro && (
              <>
                {" · "}
                <button type="button" onClick={limpiar} className="link-btn">Quitar filtros</button>
              </>
            )}
          </p>
          {tab === "principal" && vista === "completa" && filas.length > 0 && (
            <button type="button" className="link-btn" onClick={() => expandir(!todasAbiertas)}>
              {todasAbiertas ? "Contraer todas" : "Expandir todas"}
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
                    <td className="t-meta" title={d.motivoDetalle}>{d.motivo}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : filas.length === 0 ? (
          <p className="empty">Ninguna licitación cumple estos filtros.</p>
        ) : tab === "principal" && vista === "completa" ? (
          <div className="cards" key={generacion}>
            {filas.map((f) => (
              <Tarjeta key={f.slug} f={f} ahora={ahora} abierta={todasAbiertas} />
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
                        <a href={f.link} target="_blank" rel="noopener"><Bi es={f.objeto} original={f.objetoOriginal} /></a>
                      )}
                      <div className="row-sub t-compact">
                        {f.organo} · <span className="mono">{f.expediente}</span> · {f.comunidad}
                      </div>
                    </td>
                    <td className="t-compact" data-label={tab === "principal" ? "Tipo:" : "Motivo:"}>
                      {tab === "principal" ? (
                        <>
                          {f.nivelTexto}
                          {f.ia && <div className="t-meta">Incluye IA</div>}
                        </>
                      ) : (
                        <span className="t-meta" title={f.motivoDetalle}>{f.motivo}</span>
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
