import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { Explorer, type Fila, type FilaDescarte } from "@/components/Explorer";
import {
  FORMULA_TEXTO,
  NIVEL_TEXTO,
  RESUMEN,
  banderas,
  cierreDe,
  conIva,
  descartes,
  estimado,
  objetoCorto,
  principales,
  sinIva,
  slugOf,
  tecnologiaGeneral,
  texto,
} from "@/lib/data";

const bi = (t: string) => {
  const v = texto(t);
  return { es: v.es, original: v.original };
};

// Motivo de clasificación en lenguaje llano; el texto exacto con las probabilidades queda en el tooltip.
const pct = (v: string) => `${Math.round(Number(v) * 100)} % de confianza`;
function motivoLegible(m: string): { motivo: string; motivoDetalle: string } {
  const tic = m.match(/P\(TIC adyacente\)=([\d.]+)/);
  if (tic) return { motivo: `Hardware, redes o telecomunicaciones (${pct(tic[1])})`, motivoDetalle: m };
  const noTic = m.match(/P\(no TIC\)=([\d.]+)/);
  if (noTic) return { motivo: `Sin relación con tecnología (${pct(noTic[1])})`, motivoDetalle: m };
  const revision = m.match(/^(.*?)\s*\((revisión conjunta|lectura del pliego), [\d-]+\)$/);
  if (revision) return { motivo: `${revision[1]} · revisado a mano`, motivoDetalle: m };
  return { motivo: m, motivoDetalle: m };
}

const filasPrincipales: Fila[] = principales.map((l) => {
  const c = cierreDe(l);
  const b = l.bloques;
  return {
    slug: slugOf(l),
    expediente: l.expediente,
    organo: l.organo,
    comunidad: l.comunidad,
    objeto: objetoCorto(l),
    objetoOriginal: l.titulo,
    titulo: texto(l.titulo).es,
    nivel: l.nivel,
    nivelTexto: NIVEL_TEXTO[l.nivel],
    sinIva: sinIva(l),
    conIva: conIva(l),
    estimado: estimado(l),
    cierreFecha: c.fecha,
    cierreHora: c.hora,
    banderas: banderas(l).map((b) => b.texto),
    ia: Number(l.jev.involves_ai ?? 0) >= 0.7,
    motivo: l.motivo,
    link: l.link,
    tituloOficial: bi(l.titulo),
    bloques: {
      que: b.que_piden.resumen,
      sinIva: sinIva(l),
      conIva: conIva(l),
      tipoIva: b.cuanto_pagan.tipo_iva,
      estimado: estimado(l),
      duracion: b.cuanto_pagan.duracion,
      prorrogas: b.cuanto_pagan.prorrogas,
      pago: b.cuanto_pagan.forma_pago,
      criterios: b.baremo.criterios.map((x) => ({ criterio: bi(x.criterio), tipo: x.tipo, puntos: x.puntos, como: bi(x.como_se_calcula) })),
      total: b.baremo.total,
      formula: bi(b.baremo.formula_precio.texto),
      formulaTipo: (FORMULA_TEXTO[b.baremo.formula_precio.tipo_canonico] ?? b.baremo.formula_precio.tipo_canonico).toLowerCase(),
      anormalidad: bi(b.baremo.anormalidad.texto),
      cierreFecha: c.fecha,
      cierreHora: c.hora,
      donde: b.cierre.donde,
    },
  };
});

const filasTecnologia: Fila[] = tecnologiaGeneral.map((t) => {
  const c = cierreDe(t);
  return {
    expediente: t.expediente,
    organo: t.organo,
    comunidad: t.comunidad,
    objeto: texto(t.titulo).es,
    objetoOriginal: t.titulo,
    titulo: t.titulo,
    sinIva: sinIva(t),
    conIva: conIva(t),
    estimado: estimado(t),
    cierreFecha: c.fecha,
    cierreHora: c.hora,
    banderas: banderas(t).map((b) => b.texto),
    ia: false,
    ...motivoLegible(t.motivo),
    link: t.link,
  };
});

const filasDescartes: FilaDescarte[] = descartes.map((d) => ({ expediente: d.expediente, titulo: texto(d.titulo).es, tituloOriginal: d.titulo, ...motivoLegible(d.motivo) }));

const embudo = [
  { valor: RESUMEN.publicadas_el_dia, texto: "licitaciones publicadas en España el 24/11/2026" },
  { valor: RESUMEN.universo_importe, texto: "con presupuesto sin IVA inferior a 70.000 € o sin importe" },
  { valor: RESUMEN.lista_principal + RESUMEN.tecnologia_general, texto: "relacionadas con tecnología" },
  { valor: RESUMEN.lista_principal, texto: "de desarrollo web, software e IA", foco: true },
];

export default function Home() {
  const nNucleo = principales.filter((l) => l.nivel === "nucleo").length;
  const nLic = principales.length - nNucleo;
  const max = embudo[0].valor;
  return (
    <>
      <SiteHeader current="lista" />
      <main id="main" className="wrap">
        <h1 className="skip">
          Licitaciones de desarrollo web, software e IA publicadas en España el 24/11/2026 con presupuesto inferior a 70.000 € sin IVA
        </h1>
        <Explorer principales={filasPrincipales} tecnologia={filasTecnologia} descartes={filasDescartes} />

        <section className="opening" aria-labelledby="resumen">
          <div className="opening-claim">
            <h2 id="resumen" className="t-h20">Resumen</h2>
            <p className="t-compact">
              {RESUMEN.lista_principal} licitaciones de desarrollo web, software e IA publicadas el 24/11/2026 por debajo de 70.000 € sin IVA:{" "}
              {nNucleo} de desarrollo, plataformas e IA y {nLic} de licencias y suscripciones de software. De cada una se muestran los datos
              básicos y los cuatro bloques sacados del pliego (qué piden, cuánto pagan, el baremo y el cierre), con la página de donde sale cada dato.
            </p>
          </div>
          <figure className="opening-proof" aria-labelledby="embudo-cap">
            <div className="funnel" role="list">
              {embudo.map((e) => (
                <div key={e.texto} role="listitem" className={`funnel-row${e.foco ? " is-focus" : ""}`}>
                  <span className="funnel-value">{e.valor.toLocaleString("es-ES")}</span>
                  <span className="funnel-track">
                    <span className="t-compact">{e.texto}</span>
                    <span className="funnel-bar" aria-hidden="true">
                      <span style={{ width: `${Math.max(0.6, (e.valor / max) * 100)}%` }} />
                    </span>
                  </span>
                </div>
              ))}
            </div>
            <figcaption id="embudo-cap" className="t-meta funnel-caption">
              Todas las publicadas ese día en la Plataforma de Contratación del Sector Público, incluidas las 7 comunidades con portal
              propio. <Link href="/auditoria">Cómo comprobamos que no falta ninguna</Link>.
            </figcaption>
          </figure>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

