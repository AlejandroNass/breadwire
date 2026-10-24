/* ============================================================
   Electrónica digital · traductor tabla ⇄ circuito
   ------------------------------------------------------------
   Es el puente del entorno: de una TABLA DE VERDAD (o de una
   expresión) sale un circuito de compuertas, y del circuito se
   vuelve a comprobar la tabla. Lo importante no es que dibuje algo,
   sino que el dibujo HAGA lo que dice la tabla: por eso toda
   traducción termina con una verificación fila por fila.

   Tres formas de construir:
     · «suma de productos»  — Quine-McCluskey + AND/OR/NOT (lo normal)
     · «sólo NAND»          — el ejercicio clásico de laboratorio
     · «expresión»          — se respeta lo que escribió el usuario
   ============================================================ */

import { parse, evalAst, varsOf, truthTableFromAst, astToString } from './expr.js';
import { minimize, termText, makeVars, impPattern, MAX_VARS } from './qm.js';
import { fromAst, fromSOP, fromNAND, constantNetlist } from './netlist.js';
import { truthTable } from './sim.js';

/* ---------- desde la tabla ---------- */
export function translateTable(minterms, nVars, mode = 'sop', dontCares = []) {
  if (nVars < 1 || nVars > MAX_VARS) {
    throw new Error('La tabla admite entre 1 y ' + MAX_VARS + ' variables');
  }
  const vars = makeVars(nVars);
  const res = minimize(minterms, nVars, dontCares);

  let nl;
  if (res.allOnes) nl = constantNetlist(vars, 1);
  else if (res.allZeros) nl = constantNetlist(vars, 0);
  else if (mode === 'nand') nl = fromNAND(res.terms, vars, impPattern);
  else nl = fromSOP(res.terms, vars, impPattern);

  const expr = res.terms.length
    ? res.terms.map(t => termText(t, vars)).join(' + ')
    : res.allOnes ? '1' : '0';

  const check = verify(nl, minterms, nVars, dontCares);

  return {
    vars,
    netlist: nl,
    expression: expr,
    terms: res.terms,
    allOnes: res.allOnes,
    allZeros: res.allZeros,
    /* `exact: false` = la forma cubre la tabla pero no se garantiza que
       sea la más pequeña (siete variables o más, ver CHART_BUDGET). Se
       arrastra hasta arriba para que quien lo enseñe pueda avisar. */
    exact: res.exact !== false,
    verified: check.ok,
    mismatches: check.mismatches,
    mode
  };
}

/* ---------- desde una expresión ---------- */
export function translateExpr(src, mode = 'expr') {
  const ast = parse(src);
  const vars = varsOf(ast);
  if (!vars.length) throw new Error('La expresión no tiene variables');
  if (vars.length > MAX_VARS) throw new Error('Como mucho ' + MAX_VARS + ' variables');

  /* La tabla se deduce de la expresión: así el usuario ve lo mismo que
     va a simular. */
  const rows = truthTableFromAst(ast, vars);
  const minterms = rows.map((r, i) => (r.out ? i : -1)).filter(i => i >= 0);

  let nl;
  let expression;
  let terms = null;
  let mres = null;

  if (mode === 'expr') {
    nl = fromAst(ast, vars);
    expression = astToString(ast);
  } else {
    mres = minimize(minterms, vars.length);
    terms = mres.terms;
    nl = mode === 'nand'
      ? fromNAND(terms, vars, impPattern)
      : fromSOP(terms, vars, impPattern);
    expression = mres.expression;
  }

  const check = verify(nl, minterms, vars.length);

  return {
    vars,
    netlist: nl,
    expression,
    terms,
    allOnes: mres ? mres.allOnes : minterms.length === (1 << vars.length),
    allZeros: minterms.length === 0,
    exact: !mres || mres.exact !== false,
    verified: check.ok,
    mismatches: check.mismatches,
    mode,
    minterms,
    ast
  };
}

/* ---------- verificación ---------- */
/* Compara la tabla del circuito con la que se pidió. Los «no importa»
   no cuentan como fallo. */
export function verify(nl, minterms, nVars, dontCares = []) {
  const rows = truthTable(nl);
  const want = new Set(minterms);
  const dc = new Set(dontCares);
  const mismatches = [];

  rows.forEach((r, i) => {
    if (dc.has(i)) return;
    const expected = want.has(i) ? 1 : 0;
    if (r.out !== expected) mismatches.push({ row: i, bits: r.bits, expected, got: r.out });
  });

  return { ok: mismatches.length === 0, mismatches, rows };
}

/* ---------- utilidades de presentación ---------- */
export function bitsToIndex(bits) {
  let n = 0;
  for (const b of bits) n = (n << 1) | (b ? 1 : 0);
  return n;
}

export function indexToBits(i, nVars) {
  const out = [];
  for (let b = nVars - 1; b >= 0; b--) out.push((i >> b) & 1);
  return out;
}

/* Nombre de minterm para la tabla: m0, m1… */
export function mintermName(i) {
  return 'm' + i;
}

/* Resumen del circuito para el panel: compuertas por tipo. */
export function gateSummary(nl) {
  const c = {};
  for (const g of nl.gates) c[g.type] = (c[g.type] || 0) + 1;
  return c;
}

export { evalAst, varsOf, truthTableFromAst, parse, astToString, makeVars, termText };
