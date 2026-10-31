'use strict';

/* ============================================================
   Congela el cable de la versión ANTERIOR del traductor (v9) en los 60
   casos de V2.12, para que `density.test.js` pueda exigir «nunca peor»
   sin depender de git en cada pasada.
   ------------------------------------------------------------
   Uso:  node tools/make-density-baseline.cjs [ref]

   `ref` es el commit del que se saca `translator.js` (por defecto
   `3ea10b8`, el último antes de la reescritura v10). Se copia a un
   temporal **fuera del árbol** y se ejecuta con `eval`, igual que hace
   la prueba con el traductor de hoy: script clásico, `window` global.

   Qué se guarda, por caso: longitud de cable, ancho de la placa más
   llena (en columnas locales), piezas, puentes y problemas. La prueba
   compara longitud y ancho; lo demás va para que un rojo se pueda leer.

   No se ejecuta en la puerta: es un congelador, como
   `make-translator-golden.cjs`. Se corre a mano cuando cambie la matriz.
   ============================================================ */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');
const { matriz, clave, opciones } = require('./_golden-cases.cjs');

const RAIZ = path.resolve(__dirname, '..');
const REF = process.argv[2] || '3ea10b8';
const SALIDA = path.join(RAIZ, 'tests', 'fixtures', 'density-baseline-v9.json');

const fuente = execFileSync('git', ['show', `${REF}:translator.js`], { cwd: RAIZ, encoding: 'utf8' });
const tmp = path.join(os.tmpdir(), `breadwire-translator-${REF}.js`);
fs.writeFileSync(tmp, fuente);

global.window = global;
eval(fs.readFileSync(tmp, 'utf8'));
fs.unlinkSync(tmp);

/* Ancho de la placa más llena, en columnas locales. Las fuentes no cuentan:
   van fuera de la rejilla y su ancho no lo decide el mando. */
function anchoPorPlaca(tr) {
  const spans = new Map();
  tr.placements.forEach(p => {
    if (p.external) return;
    Object.values(p.pins).forEach(h => {
      if (!h || h.rail) return;
      const m = h.module || 0;
      const s = spans.get(m);
      if (!s) spans.set(m, { lo: h.lx, hi: h.lx });
      else { s.lo = Math.min(s.lo, h.lx); s.hi = Math.max(s.hi, h.lx); }
    });
  });
  const anchos = [...spans.values()].map(s => s.hi - s.lo + 1);
  return { max: anchos.length ? Math.max(...anchos) : 0, placas: anchos.length, anchos };
}

(async () => {
  const { makeBoard, modulesRect } = await import(
    pathToFileURL(path.join(RAIZ, 'js', 'protoboard', 'board.js')).href
  );
  const F = JSON.parse(fs.readFileSync(path.join(RAIZ, 'tests', 'fixtures', 'translator-circuits.json'), 'utf8'));

  const salida = {};
  for (const caso of matriz()) {
    const board = makeBoard({ cols: 30, rails: true, modules: modulesRect(caso.R, caso.C) });
    const tr = translateCircuit(F[caso.nombre], board, opciones(caso.d));
    const a = anchoPorPlaca(tr);
    salida[clave(caso)] = {
      longitud: Math.round(tr.totalLength * 1000) / 1000,
      ancho: a.max,
      placas: a.placas,
      piezas: tr.placements.length,
      puentes: tr.jumpers.length,
      problemas: tr.problems.length
    };
  }

  fs.writeFileSync(SALIDA, JSON.stringify({
    version: 'v9',
    ref: REF,
    casos: Object.keys(salida).length,
    nota: 'Cable y ancho de la versión anterior del traductor en los 60 casos de V2.12. Generado por tools/make-density-baseline.cjs; no se edita a mano.',
    salida
  }, null, 1) + '\n');

  const totales = Object.values(salida);
  console.log(`v9 (${REF}): ${totales.length} casos · ${totales.reduce((s, c) => s + c.longitud, 0).toFixed(1)} de cable en total`);
  console.log(`escrito: ${path.relative(RAIZ, SALIDA)}`);
})().catch(error => { console.error(error); process.exitCode = 1; });
