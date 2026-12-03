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
export type FilaDescarte = { expediente: string; titulo: string; tituloOriginal: string; motivo: string };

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

function Tarjeta({ f, ahora }: { f: Fila; ahora: number | null }) {
  const b = f.bloques!;
  return (
    <article className="card" aria-labelledby={`t-${f.slug}`}>
      <header className="card-head">
        <p className="t-meta card-kicker">
          {f.nivelTexto}
          {f.ia && " · Incluye IA"}
        </p>
        <h3 id={`t-${f.slug}`} className="t-h20 card-title">{f.objeto}</h3>
        <p className="t-compact card-official">
          <span className="t-meta">Título oficial: </span>
          <Bi es={f.tituloOficial!.es} original={f.tituloOficial!.original} />
        </p>
        <dl className="card-facts t-compact">
          <div><dt>Expediente</dt><dd className="mono">{f.expediente}</dd></div>
          <div><dt>Órgano de contratación</dt><dd>{f.organo}</dd></div>
          <div><dt>Comunidad</dt><dd>{f.comunidad}</dd></div>
          <div><dt>Enlace directo</dt><dd><a href={f.link} target="_blank" rel="noopener">Ficha oficial ↗</a></dd></div>
        </dl>
        {f.banderas.length > 0 && (
          <div className="flags flags-row">
            {f.banderas.map((x) => (
              <span key={x} className="flag">{x}</span>
            ))}
          </div>
        )}
      </header>

      <div className="card-blocks">
        <section className="cb cb-que">
          <h4 className="t-label cb-title">Qué piden</h4>
          <p className="t-compact">{b.que}</p>
        </section>

        <section className="cb cb-pagan">
          <h4 className="t-label cb-title">Cuánto pagan</h4>
          <dl className="kv kv-compact t-compact">
            <dt>Sin IVA</dt><dd className="num">{eur(b.sinIva)}</dd>
            <dt>Con IVA</dt><dd className="num">{eur(b.conIva)}{b.tipoIva ? ` (${b.tipoIva})` : ""}</dd>
            <dt>Valor estimado</dt><dd className="num">{eur(b.estimado)}</dd>
            <dt>Duración</dt><dd>{b.duracion}</dd>
            <dt>Prórrogas</dt><dd>{b.prorrogas}</dd>
            <dt>Forma de pago</dt><dd>{b.pago}</dd>
          </dl>
        </section>

        <section className="cb cb-baremo">
          <h4 className="t-label cb-title">Baremo{b.total !== null ? ` · ${b.total} puntos` : ""}</h4>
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
        </section>

        <section className="cb cb-cierre">
          <h4 className="t-label cb-title">Cierre</h4>
          <dl className="kv kv-compact t-compact">
            <dt>Fecha y hora</dt>
            <dd><Cierre f={{ ...f, cierreFecha: b.cierreFecha, cierreHora: b.cierreHora }} ahora={ahora} /> <span className="t-meta">hora peninsular</span></dd>
            <dt>Dónde se presenta</dt><dd>{b.donde}</dd>
          </dl>
        </section>
      </div>

      <footer className="card-foot">
        <Link href={`/licitacion/${f.slug}`} className="btn">Ver ficha y citas completas →</Link>
        <span className="t-meta">Citas literales en el idioma original con su página, enlaces a cada PDF, scores del clasificador y avisos del validador.</span>
      </footer>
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
      if (soloIa && !f.ia) return false;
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

  const pestanas: { id: Pestana; texto: string; n: number; ayuda: React.ReactNode }[] = [
    {
      id: "principal",
      texto: "Lista principal",
      n: principales.length,
      ayuda: (
        <p>
          Licitaciones cuyo objeto es software: <strong>desarrollo, plataformas e IA</strong> (se construye, implanta o personaliza algo) y{" "}
          <strong>licencias y suscripciones de software</strong> (se compra o renueva un producto existente).
        </p>
      ),
    },
    {
      id: "tecnologia",
      texto: "Tecnología general (no software)",
      n: tecnologia.length,
      ayuda: (
        <p>
          No forman parte de lo pedido. Son contratos de tecnología que no son software (hardware, redes, telecomunicaciones, audiovisual y su
          mantenimiento), separados de las demás descartadas para que se vea por qué quedaron fuera, con el motivo de cada uno.
        </p>
      ),
    },
    {
      id: "descartes",
      texto: "Descartadas",
      n: descartes.length,
      ayuda: (
        <p>
          Publicadas el día por debajo del umbral que no tienen relación con la tecnología (obras, suministros, servicios generales). Cada una
          con el motivo de la clasificación.
        </p>
      ),
    },
  ];

  return (
    <section aria-labelledby="explorar" className="explorer">
      <h2 id="explorar" className="skip">Explorar licitaciones</h2>
      <div className="tabs" role="tablist" aria-label="Conjuntos">
        {pestanas.map((p, i) => (
          <span key={p.id} className={`help-wrap${p.id !== "principal" ? " tab-out" : ""}`}>
            {i === 1 && <span className="tabs-sep t-meta" aria-hidden="true">Fuera de la consigna:</span>}
            <button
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
            <Help id={`tab-${p.id}`} label={p.texto}>
              {p.ayuda}
            </Help>
          </span>
        ))}
      </div>

      <div id="panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        <div className="filters">
          <div className="field f-search">
            <label htmlFor="q" className="t-label">Buscar</label>
            <input id="q" type="search" placeholder="Expediente, órgano u objeto" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          {tab !== "descartes" && (
            <>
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
                <span className="t-label">
                  <label htmlFor="plazo">Plazo</label>
                  <Help id="f-plazo" label="Plazo">
                    <p>Estado del plazo de presentación de ofertas respecto de la fecha y hora en que miras la página, en hora peninsular española.</p>
                  </Help>
                </span>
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
                  <span className="help-wrap">
                    <label className="check">
                      <input type="checkbox" checked={soloIa} onChange={(e) => setSoloIa(e.target.checked)} />
                      Con inteligencia artificial
                    </label>
                    <Help id="f-ia" label="Inteligencia artificial">
                      <p>El objeto del contrato incluye IA (aprendizaje automático, IA generativa, chatbots, clasificación automática). Lo decide el clasificador con probabilidad de 0,7 o más.</p>
                    </Help>
                  </span>
                )}
              </div>
            </>
          )}
        </div>

        <div className="status-line">
          <p className="t-meta" aria-live="polite">
            {tab === "descartes"
              ? `${descartesFiltrados.length} de ${descartes.length} descartadas`
              : `${filas.length} de ${base.length} ${tab === "principal" ? "licitaciones" : "contratos de tecnología general"}`}
            {" · "}
            <button type="button" onClick={limpiar} className="t-meta" style={{ background: "none", border: 0, padding: 0, textDecoration: "underline", cursor: "pointer", font: "inherit" }}>
              Quitar filtros
            </button>
          </p>
          {tab === "principal" && (
            <span className="seg" role="group" aria-label="Vista">
              <button type="button" aria-pressed={vista === "completa"} onClick={() => setVista("completa")}>Vista completa</button>
              <button type="button" aria-pressed={vista === "compacta"} onClick={() => setVista("compacta")}>Vista compacta</button>
            </span>
          )}
          <div className="downloads">
            <span className="help-wrap">
              <a className="btn" href="/descargas/licitaciones.xlsx" download><IconoExcel />Descargar Excel</a>
              <Help id="dl" label="Descargas">
                <p>El Excel tiene una fila por licitación con los 4 bloques, y hojas con el baremo, las citas de cada dato, tecnología general, descartes y la auditoría.</p>
                <p>También hay versión <a href="/descargas/licitaciones.md">Markdown</a>, <a href="/descargas/licitaciones.json">JSON</a> y un <a href="/descargas/cierres.ics">calendario de cierres</a> para importar en Google Calendar u Outlook.</p>
              </Help>
            </span>
            <span className="help-wrap">
              <a className="btn" href="/descargas/cierres.ics" download><IconoCalendario />Añadir los cierres a mi calendario</a>
              <Help id="ics" label="Calendario de cierres">
                <p>Descarga un archivo de calendario (.ics) con la fecha y hora de cierre de las {principales.length} licitaciones, cada una con su objeto, dónde se presenta y el enlace oficial.</p>
                <p>Ábrelo o impórtalo en Google Calendar, Outlook o Apple Calendar y tendrás los plazos como eventos.</p>
              </Help>
            </span>
          </div>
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
                    <td className="t-meta">{d.motivo}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : filas.length === 0 ? (
          <p className="empty">Ninguna licitación cumple estos filtros.</p>
        ) : tab === "principal" && vista === "completa" ? (
          <div className="cards">
            {filas.map((f) => (
              <Tarjeta key={f.slug} f={f} ahora={ahora} />
            ))}
          </div>
        ) : (
          <div className="table-wrap">
            <table className="cards-on-mobile">
              <caption className="skip">{tab === "principal" ? "Lista principal" : "Tecnología general"}</caption>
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
                          {f.ia && <div className="t-meta">Incluye IA</div>}
                        </>
                      ) : (
                        <span className="t-meta">{f.motivo}</span>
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
