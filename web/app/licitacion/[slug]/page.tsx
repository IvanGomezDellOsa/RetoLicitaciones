import type { Metadata } from "next";
import Link from "next/link";
import { Bi } from "@/components/Bi";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { Help } from "@/components/Help";
import {
  FORMULA_TEXTO,
  NIVEL_TEXTO,
  banderas,
  documentosDe,
  eur,
  fechaLarga,
  getLicitacion,
  objetoCorto,
  texto,
  IDIOMA_NOMBRE,
  principales,
  slugOf,
  urlDocumento,
  type Fuente,
  type Licitacion,
} from "@/lib/data";

export const dynamicParams = false;

export function generateStaticParams() {
  return principales.map((l) => ({ slug: slugOf(l) }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const l = getLicitacion((await params).slug);
  return l ? { title: `${l.expediente} · ${l.organo}`, description: objetoCorto(l) } : {};
}

const ORIGEN: Record<string, string> = { imagen: "leída de la imagen de la página", feed: "dato del anuncio en la plataforma" };

function Fuentes({ l, fuentes }: { l: Licitacion; fuentes: Fuente[] }) {
  if (!fuentes?.length) return null;
  return (
    <details className="sources">
      <summary>
        {fuentes.length === 1 ? "1 cita del pliego" : `${fuentes.length} citas del pliego`}
      </summary>
      <ul>
        {fuentes.map((f, i) => {
          const url = f.doc !== "feed" ? urlDocumento(l, f.doc) : undefined;
          const donde = f.doc === "feed" ? "Anuncio en la plataforma" : `${f.doc}${f.pagina ? `, p. ${f.pagina}` : ""}`;
          return (
            <li key={i}>
              <span className="t-meta">
                {url ? <a href={`${url}${f.pagina ? `#page=${f.pagina}` : ""}`}>{donde} ↗</a> : donde}
                {f.origen && ORIGEN[f.origen] ? ` · ${ORIGEN[f.origen]}` : ""}
              </span>
              <blockquote>«<Bi t={texto(f.cita)} />»</blockquote>
            </li>
          );
        })}
      </ul>
    </details>
  );
}

function Hora({ fecha, hora }: { fecha: string | null; hora: string | null }) {
  return (
    <span className="num">
      {fechaLarga(fecha)}
      {hora ? `, ${hora.slice(0, 5)} h` : ""}
    </span>
  );
}

export default async function Ficha({ params }: { params: Promise<{ slug: string }> }) {
  const l = getLicitacion((await params).slug);
  if (!l) notFound();
  const b = l.bloques;
  const cp = b.cuanto_pagan;
  const docs = documentosDe(l);
  const marcas = banderas(l);
  const sinDesarrollo = l.marcas.includes("sin_desarrollo_directo");

  return (
    <>
      <SiteHeader />
      <main id="main" className="wrap">
        <p className="crumbs t-meta">
          <Link href="/">Licitaciones</Link> / {NIVEL_TEXTO[l.nivel]}
        </p>
        <header className="ficha-head">
          <h1 className="t-title">
            <span className="solo-es">{objetoCorto(l)}</span>
            <span className={`solo-orig${l.titulo.length > 140 ? " titulo-largo" : ""}`} lang={texto(l.titulo).idioma ?? "es"}>{l.titulo}</span>
          </h1>
          <p className="t-meta solo-es">
            Título oficial{texto(l.titulo).idioma ? ` (traducido del ${IDIOMA_NOMBRE[texto(l.titulo).idioma!]})` : ""}: {texto(l.titulo).es}
          </p>
          <p className="t-lede">{l.organo}</p>
          <dl className="ficha-facts">
            <div>
              <dt className="t-label">Expediente</dt>
              <dd className="mono">{l.expediente}</dd>
            </div>
            <div>
              <dt className="t-label">Tipo</dt>
              <dd>
                {NIVEL_TEXTO[l.nivel]}
                {sinDesarrollo && <div className="t-meta">Sin desarrollo directo: el pliego excluye programar</div>}
              </dd>
            </div>
            <div>
              <dt className="t-label">Publicada</dt>
              <dd className="num">{fechaLarga(l.fecha_publicacion)} · {l.comunidad}</dd>
            </div>
            <div>
              <dt className="t-label">Enlace directo</dt>
              <dd>
                <a href={l.link}>Ficha oficial ↗</a>
              </dd>
            </div>
          </dl>
          {marcas.length > 0 && (
            <div className="flags" style={{ flexDirection: "row", flexWrap: "wrap", gap: "var(--s4)" }}>
              {marcas.map((m) => (
                <span key={m.clave} className="help-wrap">
                  <span className="flag">{m.texto}</span>
                  <Help id={`b-${m.clave}`} label={m.texto}>
                    <p>{m.ayuda}</p>
                  </Help>
                </span>
              ))}
            </div>
          )}
        </header>

        <div className="blocks">
          <section className="block block-wide" aria-labelledby="que">
            <h2 id="que" className="t-h20">
              Qué piden
              <Help id="h-que" label="Qué piden">
                <p>Objeto y trabajos del contrato, resumidos en castellano a partir del pliego de prescripciones técnicas (PPT) y del pliego administrativo (PCAP). Las citas van en el idioma original.</p>
              </Help>
            </h2>
            <p className="t-body">{b.que_piden.resumen}</p>
            <Fuentes l={l} fuentes={b.que_piden.fuentes} />
          </section>

          <section className="block block-wide" aria-labelledby="pagan">
            <h2 id="pagan" className="t-h20">
              Cuánto pagan
              <Help id="h-pagan" label="Cuánto pagan">
                <p><strong>Sin IVA:</strong> presupuesto base de licitación, lo máximo que cobra el adjudicatario antes de impuestos. Es el criterio del umbral de 70.000 €.</p>
                <p><strong>Valor estimado:</strong> suma prórrogas y modificaciones previstas, por eso puede ser mayor.</p>
              </Help>
            </h2>
            <dl className="kv">
              <dt>Sin IVA</dt>
              <dd className="num">{eur(cp.sin_iva)}</dd>
              <dt>Con IVA</dt>
              <dd className="num">{eur(cp.con_iva)}{cp.tipo_iva ? ` (${cp.tipo_iva})` : ""}</dd>
              <dt>Valor estimado</dt>
              <dd className="num">{eur(cp.valor_estimado)}</dd>
              <dt>Duración</dt>
              <dd>{cp.duracion}</dd>
              <dt>Prórrogas</dt>
              <dd>{cp.prorrogas}</dd>
              <dt>Forma de pago</dt>
              <dd>{cp.forma_pago}</dd>
            </dl>
            <Fuentes l={l} fuentes={cp.fuentes} />
          </section>

          <section className="block block-wide" aria-labelledby="baremo">
            <h2 id="baremo" className="t-h20">
              Baremo
              <Help id="h-baremo" label="Baremo">
                <p>Criterios con los que se puntúan las ofertas. <strong>Fórmula:</strong> se calcula de forma automática. <strong>Juicio de valor:</strong> lo puntúa un comité.</p>
                <p>La <strong>anormalidad o baja temeraria</strong> es el umbral a partir del cual una oferta se considera demasiado barata y debe justificarse.</p>
              </Help>
            </h2>
            <div className="table-wrap">
              <table>
                <caption className="t-meta">Puntuación total: {b.baremo.total ?? "No consta"} puntos</caption>
                <thead>
                  <tr>
                    <th scope="col">Criterio</th>
                    <th scope="col" className="n">Puntos</th>
                    <th scope="col">Cómo se calcula</th>
                  </tr>
                </thead>
                <tbody>
                  {b.baremo.criterios.map((c, i) => (
                    <tr key={i}>
                      <th scope="row" style={{ fontWeight: 400 }}>
                        <Bi t={texto(c.criterio)} />
                        <div className="t-meta">{c.tipo === "formula" ? "Fórmula" : c.tipo === "juicio_valor" ? "Juicio de valor" : c.tipo}</div>
                      </th>
                      <td className="n">{c.puntos ?? "No consta"}</td>
                      <td><Bi t={texto(c.como_se_calcula)} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="cols-2">
              <div className="prose">
                <h3 className="t-h16">
                  Fórmula del precio · {FORMULA_TEXTO[b.baremo.formula_precio.tipo_canonico] ?? b.baremo.formula_precio.tipo_canonico}
                </h3>
                <p className="formula"><Bi t={texto(b.baremo.formula_precio.texto)} /></p>
                <Fuentes l={l} fuentes={b.baremo.formula_precio.fuentes} />
              </div>
              <div className="prose">
                <h3 className="t-h16">Ofertas anormalmente bajas</h3>
                <p><Bi t={texto(b.baremo.anormalidad.texto)} /></p>
                <Fuentes l={l} fuentes={b.baremo.anormalidad.fuentes} />
                {b.baremo.umbral_tecnico && (
                  <p className="t-meta">Umbral técnico: {b.baremo.umbral_tecnico}</p>
                )}
              </div>
            </div>
          </section>
          <section className="block block-wide" aria-labelledby="cierre">
            <h2 id="cierre" className="t-h20">
              Cierre
              <Help id="h-cierre" label="Cierre">
                <p>Fecha y hora límite para presentar ofertas, en hora peninsular española salvo que el pliego diga otra cosa, y dónde se presentan.</p>
              </Help>
            </h2>
            <dl className="kv">
              <dt>Fecha y hora</dt>
              <dd>
                <Hora fecha={b.cierre.fecha} hora={b.cierre.hora} />
                {b.cierre.zona && <div className="t-meta">{b.cierre.zona === "Europe/Madrid" ? "Hora peninsular" : b.cierre.zona}</div>}
              </dd>
              <dt>Dónde</dt>
              <dd>{b.cierre.donde}</dd>
            </dl>
            <Fuentes l={l} fuentes={b.cierre.fuentes} />
          </section>

        </div>

        {l.avisos.length > 0 && (
          <section className="section" aria-labelledby="avisos">
            <div className="section-head">
              <h2 id="avisos" className="t-h24">
                Avisos
                <Help id="h-avisos" label="Avisos">
                  <p>Discrepancias entre el anuncio y el pliego, erratas, fórmulas leídas de una imagen o decisiones de clasificación. Nada se corrige en silencio: se muestra aquí.</p>
                </Help>
              </h2>
            </div>
            <ul className="notes">
              {l.avisos.map((a, i) => (
                <li key={i}>{a}</li>
              ))}
            </ul>
          </section>
        )}

        <section className="section" aria-labelledby="clasif">
          <div className="section-head">
            <h2 id="clasif" className="t-h24">
              Por qué está en la lista
              <Help id="h-clasif" label="Clasificación">
                <p>Un clasificador (TypeSafe Jev) estima la probabilidad de cada categoría a partir del título, el objeto y los códigos CPV. Lo claro entra o sale solo; lo dudoso se revisa leyendo el pliego.</p>
              </Help>
            </h2>
          </div>
          <dl className="kv">
            <dt>Decisión</dt>
            <dd>
              {l.motivo}
              <div className="t-meta">{l.origen_decision === "automatica" ? "Automática" : "Revisión humana"}</div>
            </dd>
            <dt>Probabilidades</dt>
            <dd className="num t-compact">
              Desarrollo {Number(l.jev.core_software).toFixed(2)} · Licencias {Number(l.jev.software_license).toFixed(2)} · Tecnología general{" "}
              {Number(l.jev.ict_adjacent).toFixed(2)} · No tecnológico {Number(l.jev.not_ict).toFixed(2)} · IA {Number(l.jev.involves_ai).toFixed(2)}
            </dd>
            <dt>Procedimiento</dt>
            <dd>{l.procedimiento.etiqueta ?? "No consta"}</dd>
            <dt>CPV</dt>
            <dd className="mono">{l.cpv.join(" · ")}</dd>
          </dl>
        </section>

        {docs.length > 0 && (
          <section className="section" aria-labelledby="docs">
            <div className="section-head">
              <h2 id="docs" className="t-h24">Documentos</h2>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th scope="col">Documento</th>
                    <th scope="col">Tipo</th>
                    <th scope="col">
                      <span className="help-wrap">
                        Integridad
                        <Help id="h-hash" label="Integridad">
                          <p>El archivo descargado coincide con la huella (hash) que publica la plataforma, así que es el mismo documento oficial.</p>
                        </Help>
                      </span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {docs.map((d) => (
                    <tr key={d.url}>
                      <td>
                        <a href={d.url}>{d.nombre} ↗</a>
                      </td>
                      <td>{d.tipo}</td>
                      <td className="t-meta">{d.verificado ? "Huella verificada" : "Sin huella publicada"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
