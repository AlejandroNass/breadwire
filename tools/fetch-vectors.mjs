/* Descarga los vectores de prueba de chips lógicos REALES del proyecto
   minipro (los que usa el programador TL866 para comprobar un 74xx) y
   los deja en `tests/fixtures/minipro-vectors.json`, que es lo que lee
   `tests/datasheet.test.js` para cotejar el catálogo con el integrado de
   verdad.

   El archivo NO va al repositorio (está en .gitignore): minipro es GPL-3
   y su base de datos es suya. Se baja cuando se quiere hacer el cotejo.

   Uso:  node tools/fetch-vectors.mjs
*/
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const URL = 'https://gitlab.com/DavidGriffith/minipro/-/raw/master/logicic.xml';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'tests', 'fixtures');
const out = path.join(outDir, 'minipro-vectors.json');

const res = await fetch(URL);
if (!res.ok) { console.error('No se pudo descargar ' + URL + ': HTTP ' + res.status); process.exit(1); }
const xml = await res.text();
const ics = {};
for (const m of xml.matchAll(/<ic name="([^"]+)"[^>]*pins="(\d+)"[^>]*>([\s\S]*?)<\/ic>/g)) {
  const vecs = [...m[3].matchAll(/<vector[^>]*>([^<]*)<\/vector>/g)].map(v => v[1].trim().split(/\s+/));
  for (const name of m[1].split(',')) {
    const n = name.trim();
    if (n && !ics[n]) ics[n] = { pins: Number(m[2]), vecs };
  }
}
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(out, JSON.stringify({ source: URL, fetched: new Date().toISOString(), ics }));
console.log(`${Object.keys(ics).length} integrados → ${path.relative(root, out)}`);
