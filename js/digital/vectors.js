/* ============================================================
   Vectores de prueba
   ------------------------------------------------------------
   Es el «Test Vector» de Logisim: una lista de casos, cada uno con el
   valor de las entradas y el que deben dar las salidas. Se ejecutan
   todos de una vez contra el esquemático y se dice, fila por fila,
   cuáles pasan y cuáles no.

   La tabla de verdad y los vectores son la misma idea dicha de dos
   formas. Por eso hay un camino de ida —`vectorsFromTable`— y otro de
   vuelta —`tableFromVectors`—: si los dos coinciden, la tabla y el
   dibujo no pueden estar contando cosas distintas.

   Formato de una fila (lo de siempre, en binario):

       0000 1
       0001 0
       1x10 -        el 1 y el 0 son obligatorios; x y - no se miran

   También se admite hexadecimal (`0x0F`) para los buses, y los comentarios
   con `#` o `//`. Los separadores pueden ser espacios, comas o `->`.
   ============================================================ */

import { outputsOf } from './circuit.js';
import { maskOf } from './lib.js';

/* Las entradas y las salidas del circuito, en el orden en que se leen:
   de arriba abajo y, a igual altura, de izquierda a derecha. Es el mismo
   orden en que `fromTable` las coloca, así que la fila i de la tabla y
   la fila i de los vectores hablan de lo mismo. */
export function vectorComps(circuit) {
  const byPos = (a, b) => ((a.y || 0) - (b.y || 0)) || ((a.x || 0) - (b.x || 0));
  const comps = (circuit && circuit.comps) || [];
  return {
    ins: comps.filter(c => c.kind === 'in').sort(byPos),
    outs: comps.filter(c => c.kind === 'out').sort(byPos)
  };
}

/* Ancho de cada entrada/salida, para escribir la fila sin perder ceros. */
export function vectorWidths(circuit) {
  const { ins, outs } = vectorComps(circuit);
  return {
    ins: ins.map(c => Math.max(1, c.bits || 1)),
    outs: outs.map(c => Math.max(1, c.bits || 1))
  };
}

/* Tabla de verdad → vectores. `cells` son las filas de `makeCells`: sólo
   llevan las salidas, porque las entradas van implícitas en el número de
   fila (A es el bit más significativo, como en los libros). */
export function vectorsFromTable(cells, nVars, nOuts) {
  const rows = [];
  (cells || []).forEach((cell, r) => {
    const bits = [];
    for (let i = nVars - 1; i >= 0; i--) bits.push((r >> i) & 1);
    const expect = [];
    for (let j = 0; j < nOuts; j++) expect.push(cell[j] ? 1 : 0);
    rows.push({ bits, expect });
  });
  return rows;
}

/* Vectores → tabla. Devuelve las filas con el mismo formato que
   `makeCells` (sólo salidas), o `null` si los vectores no cubren todas
   las combinaciones: una tabla a medias no se puede comparar. */
export function tableFromVectors(rows, nVars, nOuts) {
  const total = 2 ** nVars;
  const cells = new Array(total).fill(null);
  for (const row of rows) {
    let idx = 0;
    for (let i = 0; i < nVars; i++) idx = (idx << 1) | (row.bits[i] ? 1 : 0);
    if (cells[idx]) return null;               /* combinación repetida */
    const cell = [];
    for (let j = 0; j < nOuts; j++) cell.push(row.expect[j] == null ? 0 : (row.expect[j] ? 1 : 0));
    cells[idx] = cell;
  }
  return cells.every(Boolean) ? cells : null;
}

/* ---------- texto ---------- */
const isDontCare = tok => tok === 'x' || tok === 'X' || tok === '-' || tok === '?';

function tokenValue(tok) {
  if (isDontCare(tok)) return null;
  if (/^0x[0-9a-f]+$/i.test(tok)) return parseInt(tok.slice(2), 16);
  if (/^[01]+$/.test(tok)) return parseInt(tok, 2);
  if (/^[0-9a-f]+$/i.test(tok)) return parseInt(tok, 16);
  return undefined;
}

/* Lee el texto de los vectores. Devuelve {rows, errors}. Una fila que no
   se entiende se salta y se dice en qué línea, en vez de romper la
   comprobación entera. */
export function parseVectors(text, nIn, nOut) {
  const rows = [];
  const errors = [];
  const lines = String(text == null ? '' : text).split(/\r?\n/);
  lines.forEach((raw, i) => {
    const line = raw.replace(/(#|\/\/).*$/, '').trim();
    if (!line) return;
    const toks = line.split(/[\s,;|]+/).filter(x => x && x !== '->' && x !== '=>' && x !== '=');
    if (toks.length < nIn + nOut) {
      errors.push({ line: i + 1, message: 'faltan valores' });
      return;
    }
    const vals = toks.map(tokenValue);
    if (vals.some(v => v === undefined)) {
      errors.push({ line: i + 1, message: 'valor que no se entiende' });
      return;
    }
    rows.push({
      bits: vals.slice(0, nIn),
      expect: vals.slice(nIn, nIn + nOut)
    });
  });
  return { rows, errors };
}

function binText(v, width) {
  if (v == null) return 'x';
  return (v >>> 0).toString(2).padStart(Math.max(1, width), '0');
}

/* Vectores → texto, con una columna por entrada y otra por salida. */
export function formatVectors(rows, widths) {
  const wIn = (widths && widths.ins) || [];
  const wOut = (widths && widths.outs) || [];
  const out = [];
  for (const row of rows || []) {
    const left = (row.bits || []).map((b, i) => binText(b, wIn[i] || 1)).join(' ');
    const right = (row.expect || []).map((b, i) => binText(b, wOut[i] || 1)).join(' ');
    out.push((left + '  ' + right).trim());
  }
  return out.join('\n');
}

/* ---------- ejecución ---------- */
/* Pasa cada fila por el circuito y compara. `expect[j] === null` es un
   «no importa»: esa salida no se mira, como la x de Logisim. */
export function runVectors(circuit, rows) {
  const { ins, outs } = vectorComps(circuit);
  const nIn = ins.length;
  const nOut = outs.length;
  const results = [];

  for (const row of rows || []) {
    const inputs = {};
    for (let i = 0; i < nIn; i++) {
      const bits = ins[i].bits || 1;
      const raw = row.bits[i];
      /* Una entrada de un bit vale 0 o 1; una de bus lleva el valor
         entero (un «1010» es diez, no «todos los unos»). */
      inputs[ins[i].name] = raw == null ? 0
        : bits > 1 ? (raw & maskOf(bits))
          : (raw ? 1 : 0);
    }
    let outputs = {};
    try {
      outputs = outputsOf(circuit, inputs).outputs;
    } catch (_) { outputs = {}; }

    const got = outs.map(c => (Number(outputs[c.name]) || 0) & maskOf(c.bits || 1));
    const ok = (row.expect || []).every((e, j) => e == null || e === got[j]);
    results.push({ bits: row.bits, expect: row.expect, got, ok });
  }

  const passed = results.filter(r => r.ok).length;
  return {
    total: results.length,
    passed,
    failed: results.length - passed,
    ok: results.length > 0 && passed === results.length,
    results,
    nIn,
    nOut,
    inputs: ins.map(c => c.name),
    outputs: outs.map(c => c.name)
  };
}
