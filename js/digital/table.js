/* ============================================================
   Electrónica digital · tabla de verdad
   ------------------------------------------------------------
   Modelo de la tabla y todo lo que se deduce de ella:

     · tamaño configurable (2–6 variables, 1–4 salidas);
     · cada celda vale 0, 1 o «X» (no importa);
     · minterms y don't-cares por salida;
     · expresión mínima por salida (Quine-McCluskey, `qm.js`).

   La tabla es la FUENTE DE VERDAD del entorno: la ecuación sólo es
   otra forma de escribirla (se parsea y se vuelca aquí), y el
   esquemático se genera a partir de ella. Así no hay dos verdades que
   puedan discrepar.

   Las filas van de 0 a 2^n−1 con la variable A como bit más
   significativo, igual que se escribe en los libros:

       A B C │ Y        m
       0 0 0 │ 0        m0
       0 0 1 │ 1        m1
       ...
   ============================================================ */

import { minimize, makeVars } from './qm.js';
import { parse, evalAst, varsOf } from './expr.js';

/* El tope no es un capricho: es lo que cabe en una tabla que alguien
   pueda leer. Nueve variables son 512 filas —un 74181 entero, con sus
   cuatro de selección y su M— y siete salidas, un decodificador de 7
   segmentos completo. Con más, la tabla deja de ser una tabla y pasa a
   ser un volcado. */
export const MAX_VARS = 9;
export const MAX_OUTS = 7;
export const VAR_NAMES = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'];
export const OUT_NAMES = ['Y0', 'Y1', 'Y2', 'Y3', 'Y4', 'Y5', 'Y6'];

/* ---------- creación y redimensionado ---------- */
/* Al cambiar de tamaño se CONSERVA lo que el usuario ya había escrito:
   pasar de 3 a 4 variables no debe borrar la tabla. Las filas nuevas
   nacen a 0 y las columnas nuevas también. */
export function makeCells(nVars, nOuts, prev) {
  const rows = 1 << nVars;
  const cells = [];
  for (let r = 0; r < rows; r++) {
    const row = new Array(nOuts).fill(0);
    if (prev && prev[r]) {
      for (let o = 0; o < nOuts; o++) {
        if (prev[r][o] !== undefined) row[o] = prev[r][o];
      }
    }
    cells.push(row);
  }
  return cells;
}

/* Entradas de una fila: {A:0, B:1, …}. */
export function rowInputs(row, nVars) {
  const env = {};
  for (let i = 0; i < nVars; i++) {
    env[VAR_NAMES[i]] = (row >> (nVars - 1 - i)) & 1;
  }
  return env;
}

export function rowBits(row, nVars) {
  const out = [];
  for (let i = 0; i < nVars; i++) out.push((row >> (nVars - 1 - i)) & 1);
  return out;
}

/* ---------- lectura de una salida ---------- */
export function mintermsOf(cells, out) {
  const list = [];
  cells.forEach((row, i) => { if (row[out] === 1) list.push(i); });
  return list;
}

export function dontCaresOf(cells, out) {
  const list = [];
  cells.forEach((row, i) => { if (row[out] === 'x') list.push(i); });
  return list;
}

/* Maxterms: filas donde la salida vale 0 (lo que se minimiza en POS). */
export function maxtermsOf(cells, out) {
  const list = [];
  cells.forEach((row, i) => { if (row[out] === 0) list.push(i); });
  return list;
}

/* Expresión mínima de una salida.
   `format` = 'sop' (suma de productos) o 'pos' (producto de sumas).
   Devuelve { expression, terms, ast, allOnes, allZeros, text }. */
export function expressionOf(cells, out, nVars, format = 'sop') {
  const ones = mintermsOf(cells, out);
  const dc = dontCaresOf(cells, out);
  const vars = makeVars(nVars);
  const res = minimize(ones, nVars, dc, { format });
  return { ...res, expression: res.expression, vars, format: res.format };
}

/* Resumen en forma de sumatoria / productoria, como se escribe a mano. */
export function summaryOf(cells, out, nVars, format = 'sop') {
  const dc = dontCaresOf(cells, out);
  if (format === 'pos') {
    const zeros = maxtermsOf(cells, out);
    const parts = ['ΠM(' + zeros.join(', ') + ')'];
    if (dc.length) parts.push('d(' + dc.join(', ') + ')');
    return parts.join(' · ');
  }
  const ones = mintermsOf(cells, out);
  const parts = ['Σm(' + ones.join(', ') + ')'];
  if (dc.length) parts.push('d(' + dc.join(', ') + ')');
  return parts.join(' · ');
}

/* ---------- ecuación → tabla ---------- */
/* Convierte una expresión escrita por el usuario en una columna de la
   tabla. Lanza un error con mensaje legible si no se puede. */
export function fillFromExpression(cells, out, nVars, src) {
  const ast = parse(src);
  if (!ast) throw new Error('expresión vacía');
  const used = varsOf(ast);
  for (const v of used) {
    if (VAR_NAMES.indexOf(v) < 0 || VAR_NAMES.indexOf(v) >= nVars) {
      throw new Error('la variable ' + v + ' no está en la tabla');
    }
  }
  const rows = 1 << nVars;
  for (let r = 0; r < rows; r++) {
    const env = rowInputs(r, nVars);
    cells[r][out] = evalAst(ast, env) ? 1 : 0;
  }
  return ast;
}

/* ---------- validaciones ---------- */
/* ¿La tabla tiene alguna fila con 1? Si no, no hay circuito que
   construir (la salida es constante 0). */
export function isEmpty(cells, out) {
  return !cells.some(row => row[out] === 1);
}
