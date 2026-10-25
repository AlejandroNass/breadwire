#!/usr/bin/env node
/* ============================================================
   Catálogo de piezas para el asistente (plan 04 · B-01)
   ------------------------------------------------------------
   Genera `js/bot/catalog.json` a partir de las piezas que el editor
   sabe dibujar (`DEFS` de js/editor/components.js) y de las notas a
   mano de `js/bot/catalog-notes.json`. Lo que el modelo recibe es
   exactamente lo que breadwire puede colocar: si alguien añade una
   pieza al editor, `tests/bot.test.js` falla hasta que se regenere.

     node tools/bot-catalog.mjs          escribe el catálogo
     node tools/bot-catalog.mjs --check  sale con 1 si está desfasado

   Para lo digital NO se mandan los integrados: el modelo da la tabla
   de verdad y breadwire elige y cablea los 74xx.
   ============================================================ */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'js', 'bot', 'catalog.json');

export async function buildCatalog() {
  const { DEFS } = await import(pathToFileURL(path.join(ROOT, 'js', 'editor', 'components.js')).href);
  const notes = JSON.parse(fs.readFileSync(path.join(ROOT, 'js', 'bot', 'catalog-notes.json'), 'utf8'));
  const types = {};
  for (const [type, def] of Object.entries(DEFS)) {
    if (def.decorative || !def.pins || !def.pins.length) continue;
    const n = notes[type] || {};
    types[type] = {
      name: def.name,
      prefix: def.prefix,
      pins: def.pins.map(p => p.n),
      note: n.note || '',
      value: n.value || ''
    };
  }
  return { version: 1, types };
}

/* Texto compacto que va en el prompt: una línea por pieza. */
export function catalogText(cat) {
  return Object.entries(cat.types)
    .map(([t, d]) => `${t} (${d.prefix}…) pins [${d.pins.join(', ')}]${d.value ? ' value e.g. ' + d.value : ''} — ${d.note}`)
    .join('\n');
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const cat = await buildCatalog();
  const text = JSON.stringify(cat, null, 1) + '\n';
  if (process.argv.includes('--check')) {
    const cur = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
    if (cur !== text) { console.error('js/bot/catalog.json está desfasado: node tools/bot-catalog.mjs'); process.exit(1); }
    console.log('catálogo al día (' + Object.keys(cat.types).length + ' piezas)');
  } else {
    fs.writeFileSync(OUT, text);
    const words = catalogText(cat).split(/\s+/).length;
    console.log('js/bot/catalog.json: ' + Object.keys(cat.types).length + ' piezas, ~' + Math.round(words * 1.4) + ' tokens en el prompt');
  }
}
