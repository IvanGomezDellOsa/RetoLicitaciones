import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { Copiable } from "@/components/Copiable";
import { RESUMEN } from "@/lib/data";

export const metadata: Metadata = { title: "Cómo se hizo · Licitaciones 24/11/2026" };

const ETAPAS: [string, string][] = [
  ["Descarga", "Los conjuntos de datos abiertos de la Plataforma de Contratación del Sector Público del mes: perfiles del contratante (643) y plataformas autonómicas agregadas (1044). Se guarda el hash de cada archivo."],
  ["Fecha", "Cada licitación aparece una vez por cada cambio. Se unen todas sus versiones y cuenta la fecha del primer anuncio de licitación. Así salen las 566 del día."],
  ["Importe", "Presupuesto base sin IVA, con IVA y valor estimado de cada expediente y de cada lote. Quedan 291: 272 por debajo de 70.000 € sin IVA, 11 por tener un lote por debajo y 8 sin importe."],
  ["Señales", "CPV, léxico en castellano, catalán, euskera y gallego, y traducción al castellano de los títulos que no lo están."],
  ["Clasificación", "Un clasificador (TypeSafe Jev) da probabilidades por categoría. Lo claro entra o sale solo; la franja dudosa pasa a revisión humana."],
  ["Pliegos", "Se descargan PCAP, PPT y anexos de las incluidas, se verifica el hash publicado y se extraen los 4 bloques con documento, página y cita literal."],
  ["Validación", "Comprobaciones de coherencia (puntos que suman 100, fechas, importes) y cruce con 6 fuentes independientes."],
  ["Salida", "JSON, Excel, Markdown y calendario. Esta web y el MCP leen el mismo JSON."],
];

const HERRAMIENTAS: [string, string][] = [
  ["listar_licitaciones", "La lista con filtros: tipo, comunidad, importe máximo, solo abiertas."],
  ["obtener_licitacion", "Ficha completa de una licitación: los 4 bloques con sus citas del pliego."],
  ["buscar", "Busca texto en objeto, órgano y descripción de la lista principal y de «Hardware y TIC general»."],
  ["comparar_baremos", "Pone lado a lado criterios, puntos y fórmula de precio de varias licitaciones."],
  ["proximos_cierres", "Las que cierran en los próximos N días, con fecha, hora y dónde presentar."],
  ["estadisticas", "Embudo, reparto por tipo y comunidad, importes totales."],
  ["auditoria", "Cruces con otras fuentes y reglas de fecha: cómo se contrastó la lista."],
];

export default function Metodo() {
  const c = RESUMEN;
  return (
    <>
      <SiteHeader current="metodo" />
      <main id="main" className="wrap">
        <section className="opening" aria-labelledby="titulo">
          <div className="opening-claim">
            <h1 id="titulo" className="t-title">Cómo se extrajeron y validaron las {c.lista_principal} licitaciones del 24/11/2026</h1>
            <p className="t-lede">
              Un pipeline en Python corre en local: descarga los datos abiertos del día, clasifica con TypeSafe Jev, lee los pliegos y publica
              un sitio estático y un MCP de solo lectura en Vercel. De {c.publicadas_el_dia} licitaciones publicadas a {c.lista_principal} con sus
              pliegos leídos; el 96 % de las decisiones de clasificación fueron automáticas y costaron 0,0093 USD.
            </p>
          </div>
        </section>

        <section className="section" aria-labelledby="etapas" style={{ paddingTop: 0 }}>
          <div className="section-head">
            <h2 id="etapas" className="t-h24">
              Etapas
            </h2>
          </div>
          <ol className="etapas">
            {ETAPAS.map(([p, t], i) => (
              <li key={p}>
                <span className="etapa-n">{String(i + 1).padStart(2, "0")}</span>
                <span className="t-h16">{p}</span>
                <span className="t-compact etapa-text">{t}</span>
              </li>
            ))}
          </ol>
          <p className="t-meta">Cada etapa lee la salida de la anterior y escribe la suya a disco: si una falla, se repite solo esa. Todo junto:</p>
          <Copiable texto="python -m pipeline all --fecha 2026-11-24" etiqueta="Ejecutar el pipeline" />
        </section>

        <section className="section" aria-labelledby="criterios">
          <div className="section-head">
            <h2 id="criterios" className="t-h24">Decisiones de criterio</h2>
            <p className="t-body t-meta">El enunciado deja margen en tres puntos. Así se resolvieron y dónde se ve en la web.</p>
          </div>
          <div className="cols-2">
            <div className="prose">
              <h3 className="t-h16">Qué es «publicada el 24/11»</h3>
              <p>La fecha del primer anuncio de licitación, uniendo todas las versiones del expediente. Las rectificaciones y republicaciones de ese día no cuentan como nuevas. Comparativa de reglas en <a href="/auditoria#fecha">Cobertura</a>.</p>
            </div>
            <div className="prose">
              <h3 className="t-h16">Qué es «inferior a 70.000 €»</h3>
              <p>Presupuesto base de licitación sin IVA, estrictamente menor. Las que lo superan con IVA, por valor estimado o por lote, o que no publican importe, llevan una marca y tienen su propio filtro.</p>
            </div>
            <div className="prose">
              <h3 className="t-h16">Qué es «desarrollo web, software e IA»</h3>
              <p>Dos tipos en la lista: desarrollo, plataformas e IA ({c.por_nivel["Desarrollo, plataformas e IA"]}) y licencias y suscripciones de software ({c.por_nivel["Licencias y suscripciones de software"]}). Hardware, sistemas, redes y su mantenimiento van a la sección «Hardware y TIC general» ({c.tecnologia_general}). Un contrato mixto entra solo si el pliego muestra que predomina el software.</p>
            </div>
            <div className="prose">
              <h3 className="t-h16">Revisión humana, solo donde hace falta</h3>
              <p>Ningún expediente se revisó a mano por defecto. Se revisaron los 12 que el clasificador dejó en la franja dudosa y 3 cuyo pliego había que leer. Cada decisión queda escrita con su motivo y se reaplica en las siguientes ejecuciones.</p>
            </div>
          </div>
        </section>

        <section className="section" aria-labelledby="prototipo">
          <div className="section-head">
            <h2 id="prototipo" className="t-h24">Prototipo vs. producción</h2>
            <p className="t-body t-meta">Esta es una corrida puntual para un día. Qué se simplificó y cómo se automatizaría.</p>
          </div>
          <div className="cols-2">
            <div className="prose">
              <h3 className="t-h16">En esta corrida</h3>
              <ul>
                <li>Una sola ingesta: los conjuntos de datos del mes, filtrados al 24/11/2026.</li>
                <li>
                  La traducción previa de los textos en catalán y gallego y la lectura de los {c.lista_principal} pliegos se hicieron en una sesión
                  local, sobre el texto y las imágenes extraídas de los PDF, sin cablear otra API.
                </li>
                <li>La revisión humana de los casos dudosos se hizo en la misma sesión y quedó escrita en la configuración con su motivo.</li>
                <li>Los cruces con fuentes autonómicas se hicieron una vez; Andalucía y Navarra, por muestreo.</li>
              </ul>
            </div>
            <div className="prose">
              <h3 className="t-h16">En producción</h3>
              <ul>
                <li>Una tarea programada cada mañana descarga el día anterior, lo procesa y publica. Cada etapa es idempotente: repetirla no duplica nada.</li>
                <li>La traducción y la extracción de los 4 bloques pasan a una API de modelo de lenguaje con salida tipada, y las valida el mismo validador de citas, importes y puntos.</li>
                <li>Los casos dudosos llegan a una cola de revisión; lo que decide una persona se guarda y ajusta los umbrales.</li>
                <li>Cada fuente autonómica es un adaptador al mismo formato, y un cruce que encuentra una licitación de software ausente avisa antes de publicar.</li>
              </ul>
            </div>
          </div>
        </section>

        <section className="section" aria-labelledby="herramientas">
          <div className="section-head">
            <h2 id="herramientas" className="t-h24">Herramientas y flujo de trabajo</h2>
          </div>
          <ul className="notes">
            <li><strong>Investigación previa</strong> del dominio y de las fuentes oficiales con Grok Bot.</li>
            <li><strong>Desarrollo e iteración</strong> en Claude Code, con el modo de trabajo poteto-mode de Lauren Tan.</li>
            <li><strong>Clasificación</strong> con TypeSafe Jev: probabilidades por categoría y umbrales en un archivo de configuración.</li>
            <li><strong>Diseño</strong> a partir del DESIGN.md de Vercel (Evil Rabbit): Geist, paleta neutra, escala de 4 px y separadores de 1 px.</li>
          </ul>
        </section>

        <section className="section" aria-labelledby="mcp">
          <div className="section-head">
            <h2 id="mcp" className="t-h24">
              Conectar por MCP
            </h2>
            <p className="t-body t-meta">Conéctalo una vez y pregunta en lenguaje natural. No necesita cuenta ni clave.</p>
          </div>
          <div className="cols-2">
            <div className="prose">
              <h3 className="t-h16">Dirección</h3>
              <Copiable texto="{URL}" etiqueta="Dirección del MCP" />
              <h3 className="t-h16">Claude (web o escritorio)</h3>
              <p>Ajustes, Conectores, Añadir conector personalizado. Pega la dirección de arriba.</p>
              <h3 className="t-h16">Claude Code</h3>
              <Copiable texto="claude mcp add --transport http licitaciones {URL}" etiqueta="Comando para Claude Code" />
              <h3 className="t-h16">Cursor y otros clientes</h3>
              <Copiable texto={`{\n  "mcpServers": {\n    "licitaciones": { "url": "{URL}" }\n  }\n}`} etiqueta="Configuración para Cursor" />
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
                <li>Agéndame en Google Calendar todas las fechas de cierre de estas licitaciones. <span className="t-meta">(con el conector de Google Calendar)</span></li>
                <li>Envía por correo al equipo el resumen de las que incluyen IA. <span className="t-meta">(con el conector de Gmail)</span></li>
              </ul>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
