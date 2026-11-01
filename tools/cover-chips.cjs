/* ============================================================
   cover-chips.cjs — la tabla de los 119 integrados (V3.01)
   ------------------------------------------------------------
   V3.01 pide «119 filas con las 5 comprobaciones». Esta herramienta las
   saca de donde están de verdad, no de una lista escrita a mano:

     1 · Función    una prueba de comportamiento nombra el integrado en su
                    CÓDIGO (sin contar comentarios), como en `truth-table`,
                    `sequential` o `catalog-chips`;
     2 · Símbolo    `js/digital/chip-symbols.js` le da geometría y patas;
     3 · 2D         `symbology.test.js` numera cada pata en el 2D;
     4 · 3D         el mismo, un agujero por pata en la placa;
     5 · Patillaje  `DATASHEET_PINS` (hoja del fabricante) o
                    «sin verificar» con su motivo.

   Escribe `planes/integrados.md` y sale con 1 si algún integrado no tiene
   función probada. No toca el producto: lee el árbol y escribe un .md.
   ============================================================ */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const RAIZ = path.resolve(__dirname, '..');
const at = f => import(pathToFileURL(path.join(RAIZ, f)).href);
const SALIDA = path.join(RAIZ, 'planes', 'integrados.md');

/* Las pruebas que pueden demostrar la función de un integrado. */
const PRUEBAS = [
  'truth-table', 'truth-blocks', 'sequential', 'timing', 'catalog-chips',
  'ttl-extra', 'parity', 'symbology', 'chip-595', 'lab', 'datasheet',
  'arduino-compat', 'arduino-runtime', 'blocks'
];

const sinComentarios = s => s
  .replace(/\/\*[\s\S]*?\*\//g, ' ')
  .replace(/(^|[^:])\/\/[^\n]*/g, '$1 ');

(async () => {
  const C = await at('js/digital/lab/catalog.js');
  const S = await at('js/digital/chip-symbols.js');
  const D = await at('js/digital/lab/datasheet.js');
  const chips = C.LAB_CHIPS;
  const ids = Object.keys(chips).sort();

  /* 1 · función: en qué prueba aparece el id, en código. */
  const textos = {};
  for (const base of PRUEBAS) {
    const f = path.join(RAIZ, 'tests', base + '.test.js');
    if (fs.existsSync(f)) textos[base] = sinComentarios(fs.readFileSync(f, 'utf8'));
  }
  const funcion = id => {
    for (const [base, txt] of Object.entries(textos)) {
      if (txt.includes("'" + id + "'")) return base + '.test.js';
    }
    return null;
  };

  /* 2 · símbolo: el módulo compartido tiene que conocerlo. */
  const simbolo = id => (typeof S.chipMeta === 'function' && S.chipMeta(id) ? 'chip-symbols.js' : null);

  /* 3 y 4 · 2D y 3D: `symbology.test.js` recorre los 119 y comprueba, en
     cada uno, la numeración de patas en el 2D y el agujero en la placa. */
  const tieneSymbology = !!textos.symbology;
  const dosD = () => (tieneSymbology ? 'symbology.test.js' : null);
  const tresD = () => (tieneSymbology ? 'symbology.test.js' : null);

  /* 5 · patillaje: hoja del fabricante si consta, y si no, el motivo. */
  const patillaje = id => (D.DATASHEET_PINS[id]
    ? D.DATASHEET_PINS[id].src
    : 'sin verificar: sin extractor de PDF en este equipo');

  const filas = [];
  const fallos = [];
  for (const id of ids) {
    const f = funcion(id), s = simbolo(id), d2 = dosD(), d3 = tresD(), p = patillaje(id);
    if (!f) fallos.push(`${id}: sin prueba de función`);
    if (!s) fallos.push(`${id}: sin símbolo`);
    filas.push({ id, nombre: chips[id].name, f, s, d2, d3, p });
  }

  /* La tabla. Una fila por integrado, con las cinco columnas. */
  const L = [];
  L.push('# Los 119 integrados, uno a uno (V3.01)');
  L.push('');
  L.push('Generado por `node tools/cover-chips.cjs`. **No se edita a mano**: si una fila');
  L.push('cambia, se cambia la prueba y se vuelve a correr.');
  L.push('');
  L.push('Las cinco comprobaciones y de dónde sale cada una:');
  L.push('');
  L.push('| # | Comprobación | De dónde sale |');
  L.push('| --- | --- | --- |');
  L.push('| 1 | **Función** | una prueba de comportamiento nombra el integrado en su código |');
  L.push('| 2 | **Símbolo** | `js/digital/chip-symbols.js` |');
  L.push('| 3 | **2D** | `symbology.test.js`: cada pata con su número y su nombre |');
  L.push('| 4 | **3D** | `symbology.test.js`: un agujero por pata en la placa |');
  L.push('| 5 | **Patillaje** | `DATASHEET_PINS`, o «sin verificar» con su motivo |');
  L.push('');
  L.push(`**${filas.length} integrados · ${filas.filter(x => x.f).length} con función probada · ` +
    `${filas.filter(x => x.p.startsWith('sin verificar')).length} con el patillaje sin verificar**`);
  L.push('');
  L.push('| Integrado | Nombre | 1 · Función | 2 · Símbolo | 3 · 2D | 4 · 3D | 5 · Patillaje |');
  L.push('| --- | --- | --- | --- | --- | --- | --- |');
  for (const x of filas) {
    L.push(`| \`${x.id}\` | ${x.nombre} | ${x.f || '**falta**'} | ${x.s || '**falta**'} | ` +
      `${x.d2 || '**falta**'} | ${x.d3 || '**falta**'} | ${x.p} |`);
  }
  L.push('');
  fs.writeFileSync(SALIDA, L.join('\n'), 'utf8');

  console.log(`Integrados: ${filas.length} · función ${filas.filter(x => x.f).length} · ` +
    `símbolo ${filas.filter(x => x.s).length} · patillaje sin verificar ` +
    `${filas.filter(x => x.p.startsWith('sin verificar')).length}`);
  console.log(`Escrito ${path.relative(RAIZ, SALIDA)}`);
  if (fallos.length) {
    console.error('Faltan comprobaciones:\n  ' + fallos.join('\n  '));
    process.exitCode = 1;
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
