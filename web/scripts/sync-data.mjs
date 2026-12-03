// Copia las salidas del pipeline (../data/out) a la web antes de compilar.
// La web no recalcula nada: solo muestra lo que el pipeline generó y validó.
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const web = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(web, "..", "data", "out");
const dataDir = join(web, "data");
const downloads = join(web, "public", "descargas");
mkdirSync(dataDir, { recursive: true });
mkdirSync(downloads, { recursive: true });

const copies = [
  ["licitaciones.json", dataDir],
  ["auditoria.json", dataDir],
  ["docs_manifest.json", dataDir],
  ["licitaciones.xlsx", downloads],
  ["licitaciones.md", downloads],
  ["licitaciones.json", downloads],
  ["cierres.ics", downloads],
];
// Traducciones al castellano de los textos oficiales (capa aparte: los originales no se tocan).
const review = join(web, "..", "data", "review");
copyFileSync(join(review, "traducciones_es.json"), join(dataDir, "traducciones_es.json"));

for (const [name, dest] of copies) {
  const src = join(out, name);
  if (!existsSync(src)) throw new Error(`Falta ${name} en data/out: ejecuta el pipeline antes de compilar la web.`);
  copyFileSync(src, join(dest, name));
}
console.log(`sync-data: ${copies.length + 1} archivos copiados desde data/out`);
