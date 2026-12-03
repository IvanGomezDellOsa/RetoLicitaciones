import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { Help } from "@/components/Help";
import { McpUrl } from "@/components/McpUrl";
import { RESUMEN } from "@/lib/data";

export const metadata: Metadata = { title: "Cómo se hizo · Licitaciones 24/11/2026" };

const ETAPAS: [string, string, string][] = [
  ["Descarga", "manifest · ingest", "Los conjuntos de datos abiertos de la Plataforma de Contratación del Sector Público del mes: perfiles del contratante (643) y plataformas autonómicas agregadas (1044). Se guarda el hash de cada archivo."],
  ["Fecha", "select", "Cada licitación aparece una vez por cada cambio. Se unen todas sus versiones y cuenta la fecha del primer anuncio de licitación. Así salen las 566 del día."],
  ["Importe", "amount", "Presupuesto base sin IVA, con IVA y valor estimado de cada expediente y de cada lote. Quedan 291 por debajo de 70.000 € sin IVA o sin importe."],
  ["Señales", "signals · translate", "CPV, léxico en castellano, catalán, euskera y gallego, y traducción al castellano de los títulos que no lo están."],
  ["Clasificación", "jev · route", "Un clasificador (TypeSafe Jev) da probabilidades por categoría. Lo claro entra o sale solo; la franja dudosa pasa a revisión humana."],
  ["Pliegos", "docs · prepare", "Se descargan PCAP, PPT y anexos de las incluidas, se verifica el hash publicado y se extraen los 4 bloques con documento, página y cita literal."],
  ["Validación", "validate · crosscheck", "Comprobaciones de coherencia (puntos que suman 100, fechas, importes) y cruce con 6 fuentes independientes."],
  ["Salida", "export", "JSON, Excel, Markdown y calendario. Esta web y el MCP leen el mismo JSON."],
];

const HERRAMIENTAS: [string, string][] = [
  ["listar_licitaciones", "La lista con filtros: tipo, comunidad, importe máximo, solo abiertas."],
  ["obtener_licitacion", "Ficha completa de una licitación: los 4 bloques con sus citas del pliego."],
  ["buscar", "Busca texto en objeto, órgano y descripción de la lista principal y de tecnología general."],
  ["comparar_baremos", "Pone lado a lado criterios, puntos y fórmula de precio de varias licitaciones."],
  ["proximos_cierres", "Las que cierran en los próximos N días, con fecha, hora y dónde presentar."],
  ["estadisticas", "Embudo, reparto por tipo y comunidad, importes totales."],
  ["auditoria", "Cruces con otras fuentes y reglas de fecha: por qué la lista está completa."],
];

export default function Metodo() {
  const c = RESUMEN;
  return (
    <>
      <SiteHeader current="metodo" />
      <main id="main" className="wrap">
        <section className="opening" aria-labelledby="titulo">
          <div className="opening-claim">
            <h1 id="titulo" className="t-title">Un proceso que se repite cada día sin tocar código</h1>
            <p className="t-lede">
              De {c.publicadas_el_dia} licitaciones publicadas a {c.lista_principal} con sus pliegos leídos. El 96 % de las decisiones fueron
              automáticas y la clasificación costó 0,0093 USD. Las reglas viven en un archivo de configuración.
            </p>
          </div>
        </section>

        <section className="section" aria-labelledby="etapas" style={{ paddingTop: 0 }}>
          <div className="section-head">
            <h2 id="etapas" className="t-h24">
              Etapas
              <Help id="h-etapas" label="Etapas">
                <p>Cada etapa se lanza sola, lee la salida de la anterior y escribe la suya a disco. Si una falla, se repite solo esa.</p>
              </Help>
            </h2>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">Paso</th>
                  <th scope="col">Comando</th>
                  <th scope="col">Qué hace</th>
                </tr>
              </thead>
              <tbody>
                {ETAPAS.map(([p, cmd, t]) => (
                  <tr key={p}>
                    <th scope="row" style={{ fontWeight: 500 }}>{p}</th>
                    <td className="mono t-meta">{cmd}</td>
                    <td>{t}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <pre className="cmd">python -m pipeline all --fecha 2026-11-24</pre>
        </section>

        <section className="section" aria-labelledby="criterios">
          <div className="section-head">
            <h2 id="criterios" className="t-h24">Decisiones de criterio</h2>
            <p className="t-body t-meta">El enunciado deja margen en tres puntos. Así se resolvieron y dónde se ve en la web.</p>
          </div>
          <div className="cols-2">
            <div className="prose">
              <h3 className="t-h16">Qué es «publicada el 24/11»</h3>
              <p>La fecha del primer anuncio de licitación, uniendo todas las versiones del expediente. Las rectificaciones y republicaciones de ese día no cuentan como nuevas. Comparativa de reglas en <a href="/auditoria#fecha">Cómo sabemos que están todas</a>.</p>
            </div>
            <div className="prose">
              <h3 className="t-h16">Qué es «inferior a 70.000 €»</h3>
              <p>Presupuesto base de licitación sin IVA, estrictamente menor. Las que lo superan con IVA, por valor estimado o por lote, o que no publican importe, llevan una marca y tienen su propio filtro.</p>
            </div>
            <div className="prose">
              <h3 className="t-h16">Qué es «desarrollo web, software e IA»</h3>
              <p>Dos tipos en la lista: desarrollo, plataformas e IA ({c.por_nivel["Desarrollo, plataformas e IA"]}) y licencias y suscripciones de software ({c.por_nivel["Licencias y suscripciones de software"]}). Hardware, sistemas, redes y su mantenimiento van a la pestaña «Tecnología general» ({c.tecnologia_general}). Un contrato mixto entra solo si el pliego muestra que predomina el software.</p>
            </div>
            <div className="prose">
              <h3 className="t-h16">Revisión humana, solo donde hace falta</h3>
              <p>Ningún expediente se revisó a mano por defecto. Se revisaron los 12 que el clasificador dejó en la franja dudosa y 3 cuyo pliego había que leer. Cada decisión queda escrita con su motivo y se reaplica en las siguientes ejecuciones.</p>
            </div>
          </div>
        </section>

        <section className="section" aria-labelledby="diario">
          <div className="section-head">
            <h2 id="diario" className="t-h24">Cómo funcionaría solo cada día</h2>
          </div>
          <div className="cols-2">
            <div className="prose">
              <h3 className="t-h16">Ejecución diaria</h3>
              <ul>
                <li>Una tarea programada a primera hora descarga el día anterior, lo procesa y publica. Cada etapa es idempotente: repetirla no duplica nada.</li>
                <li>La clave de cada licitación es su identificador estable en la plataforma, así que una rectificación actualiza la ficha en lugar de crear otra.</li>
                <li>Las licitaciones dudosas llegan a una cola de revisión. Lo que decide una persona se guarda y entrena los umbrales: la franja dudosa se achica con el tiempo.</li>
                <li>Si un cruce con otra fuente encuentra una licitación de software que falta, se avisa antes de publicar.</li>
              </ul>
            </div>
            <div className="prose">
              <h3 className="t-h16">Plataformas autonómicas</h3>
              <ul>
                <li>Las 7 comunidades con portal propio ya entran por el conjunto agregado 1044 de la plataforma estatal. Lo que falta son las fuentes directas para comprobar que no se pierde nada.</li>
                <li>Cada fuente nueva es un adaptador que devuelve el mismo formato (expediente, órgano, fechas, importes, enlaces). Cataluña, Euskadi, Galicia, Madrid, La Rioja y el Diario Oficial de la UE ya están; Andalucía y Navarra se controlan por muestreo.</li>
              </ul>
              <h3 className="t-h16">Como servicio</h3>
              <ul>
                <li>Cada cliente define su filtro (temas, importes, territorios) sobre el mismo conjunto diario, que se procesa una sola vez.</li>
                <li>Recibe alertas, un calendario de cierres y el MCP para preguntar a su asistente de IA. El coste por día y cliente es casi nulo: lo caro, leer pliegos, se hace una vez por licitación.</li>
              </ul>
            </div>
          </div>
        </section>

        <section className="section" aria-labelledby="mcp">
          <div className="section-head">
            <h2 id="mcp" className="t-h24">
              Conectar por MCP
              <Help id="h-mcp" label="MCP">
                <p><strong>MCP</strong> (Model Context Protocol) es un estándar abierto para que un asistente de IA consulte datos externos. Este es de solo lectura: el asistente puede leer las licitaciones, no cambiar nada.</p>
              </Help>
            </h2>
            <p className="t-body t-meta">Conéctalo una vez y pregunta en lenguaje natural. No necesita cuenta ni clave.</p>
          </div>
          <div className="cols-2">
            <div className="prose">
              <h3 className="t-h16">Dirección</h3>
              <pre className="cmd"><McpUrl /></pre>
              <h3 className="t-h16">Claude (web o escritorio)</h3>
              <p>Ajustes, Conectores, Añadir conector personalizado. Pega la dirección de arriba.</p>
              <h3 className="t-h16">Claude Code</h3>
              <pre className="cmd"><McpUrl prefijo="claude mcp add --transport http licitaciones " /></pre>
              <h3 className="t-h16">Cursor y otros clientes</h3>
              <pre className="cmd">{`{\n  "mcpServers": {\n    "licitaciones": { "url": "`}<McpUrl />{`" }\n  }\n}`}</pre>
            </div>
            <div className="prose">
              <h3 className="t-h16">Herramientas</h3>
              <div className="table-wrap">
                <table>
                  <tbody>
                    {HERRAMIENTAS.map(([n, t]) => (
                      <tr key={n}>
                        <th scope="row" className="mono" style={{ fontWeight: 500 }}>{n}</th>
                        <td>{t}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <h3 className="t-h16">Preguntas de ejemplo</h3>
              <ul>
                <li>¿Qué licitaciones de esta lista cierran esta semana y dónde se presentan?</li>
                <li>Compara los baremos de las tres de mayor presupuesto y dime en cuál pesa menos el precio.</li>
                <li>¿Hay alguna que pida experiencia en inteligencia artificial? Resume qué piden.</li>
              </ul>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
