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

export function Explorer({ principales, tecnologia, descartes }: { principales: Fila[]; tecnologia: Fila[]; descartes: FilaDescarte[] }) {
  const [tab, setTab] = useState<Pestana>("principal");
  const [q, setQ] = useState("");
  const [nivel, setNivel] = useState<"todos" | "nucleo" | "licencias">("todos");
  const [comunidad, setComunidad] = useState("todas");
  const [plazo, setPlazo] = useState<"todos" | "abiertas" | "semana" | "cerradas">("todos");
  const [frontera, setFrontera] = useState(false);
  const [soloIa, setSoloIa] = useState(false);
  const [orden, setOrden] = useState<"nivel" | "importe" | "cierre">("nivel");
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
      texto: "Tecnología general",
      n: tecnologia.length,
      ayuda: (
        <p>
          Contratos de tecnología que no son software: hardware, redes, telecomunicaciones, audiovisual y su mantenimiento. El reto pide
          desarrollo web, software e IA, así que quedan fuera de la lista pero visibles, con el motivo.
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
        {pestanas.map((p) => (
          <span key={p.id} className="help-wrap">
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
          <div className="downloads">
            <span className="help-wrap">
              <a className="btn" href="/descargas/licitaciones.xlsx" download>Descargar Excel</a>
              <Help id="dl" label="Descargas">
                <p>El Excel tiene una fila por licitación con los 4 bloques, y hojas con el baremo, las citas de cada dato, tecnología general, descartes y la auditoría.</p>
                <p>También hay versión <a href="/descargas/licitaciones.md">Markdown</a>, <a href="/descargas/licitaciones.json">JSON</a> y un <a href="/descargas/cierres.ics">calendario de cierres</a> para importar en Google Calendar u Outlook.</p>
              </Help>
            </span>
            <a className="btn" href="/descargas/cierres.ics" download>Cierres (.ics)</a>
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
