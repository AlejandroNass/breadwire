// @ts-check
/* ============================================================
   Circuitos · calculadora de fasores
   ------------------------------------------------------------
   Evalúa expresiones con números complejos tal como se escriben en
   clase:

       10∠30 + (3 + 4j)          forma polar (∠, < o @) y rectangular
       120∠0 / (8 + j6)          j delante o detrás: 4j, j4, j
       par(10, -j20, 5+5j)       paralelo de impedancias
       1 / (j*w*100u)            sufijos SI: p n u µ m k M G
       abs(ans), ang(ans)        el resultado anterior es «ans»

   Funciones: abs, ang (grados), re, im, conj, sqrt, inv, par,
   polar(m, grados), rad, deg. Constantes: pi, j, f y w (= 2πf, la
   frecuencia del análisis), ans.

   El ángulo de ∠ va en grados y ata más fuerte que × y ÷:
   2 * 10∠30 = 2 · (10∠30).
   Puro: sin DOM.
   ============================================================ */

import { C, add, sub, mul, div, neg, abs, argDeg, polar, conj, sqrt, inv, pow, parallel } from './complex.js';

const SUFFIX = { p: 1e-12, n: 1e-9, u: 1e-6, 'µ': 1e-6, m: 1e-3, k: 1e3, K: 1e3, M: 1e6, G: 1e9 };
const FUN = new Set(['abs', 'ang', 're', 'im', 'conj', 'sqrt', 'inv', 'par', 'polar', 'rad', 'deg']);

/* El mensaje es la clave del diccionario (con sus marcadores) y `vars`
   lo que va dentro: así se traduce con `t(e.message, e.vars)`. */
export class CalcError extends Error {
  constructor(msg, vars) { super(msg); this.vars = vars || {}; }
}

function tokenize(src) {
  const out = [];
  let i = 0;
  const s = String(src).replace(/[−–]/g, '-').replace(/[×·]/g, '*').replace(/÷/g, '/').replace(/,(?=\d)/g, '.');
  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) { i++; continue; }
    /* Número (con decimales, exponente y sufijo SI). */
    if (/[0-9.]/.test(ch)) {
      const m = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(s.slice(i));
      if (!m) throw new CalcError('Número mal escrito');
      let v = parseFloat(m[0]);
      i += m[0].length;
      /* Sufijo SI pegado al número, sólo si no empieza una palabra
         (10m sí; 10max no). «j» detrás de un número es imaginario.

         Notación RKM (4k7, 2M2, 1n5): el multiplicador va EN MEDIO y los
         dígitos que le siguen son los decimales —es como se rotula una
         resistencia en un esquema—, así que `4k7` es 4,7 kΩ y `1M5` es
         1,5 MΩ. Sin esto, `4k7` se leería como 4·k·7 y no hay ninguna `k`
         que multiplicar. */
      const rest = s.slice(i);
      const rkm = /^([pnuµmkKMG])(\d+)(?![0-9])/.exec(rest);
      if (rkm) {
        v = (v + parseFloat('0.' + rkm[2])) * SUFFIX[rkm[1]];
        i += 1 + rkm[2].length;
      } else {
        const sm = /^([pnuµmkKMG])(?![a-zA-Z(])/.exec(rest);
        if (sm) { v *= SUFFIX[sm[1]]; i += 1; }
      }
      if (s[i] === 'j' || s[i] === 'i') {
        if (!/[a-zA-Z(]/.test(s[i + 1] || '')) { out.push({ t: 'num', v: C(0, v) }); i++; continue; }
      }
      out.push({ t: 'num', v: C(v, 0) });
      continue;
    }
    if (/[a-zA-Zµωπ]/.test(ch)) {
      const m = /^(π|ω|[a-zA-Zµ_]+)/.exec(s.slice(i));
      const w = m[0];
      i += w.length;
      /* j4 → 4j */
      if ((w === 'j' || w === 'i') && /[0-9.]/.test(s[i] || '')) {
        const n = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(s.slice(i));
        let v = parseFloat(n[0]);
        i += n[0].length;
        const sm = /^([pnuµmkKMG])(?![a-zA-Z(])/.exec(s.slice(i));
        if (sm) { v *= SUFFIX[sm[1]]; i += 1; }
        out.push({ t: 'num', v: C(0, v) });
        continue;
      }
      out.push({ t: 'id', v: w });
      continue;
    }
    if ('+-*/^(),'.includes(ch)) { out.push({ t: 'op', v: ch }); i++; continue; }
    if (ch === '∠' || ch === '<' || ch === '@') { out.push({ t: 'op', v: '∠' }); i++; continue; }
    throw new CalcError('Símbolo desconocido: {s}', { s: ch });
  }
  return out;
}

/* Descenso recursivo:
     expr  = term (('+'|'-') term)*
     term  = unary (('*'|'/') unary | implícito)*
     unary = ('+'|'-') unary | power
     power = angle ('^' unary)?
     angle = atom ('∠' unary)?
     atom  = num | id | id '(' args ')' | '(' expr ')'           */
export function evaluate(src, env = {}) {
  const toks = tokenize(src);
  if (!toks.length) throw new CalcError('Escribe una expresión');
  let p = 0;
  const peek = () => toks[p];
  const isOp = v => peek() && peek().t === 'op' && peek().v === v;
  const eat = v => { if (!isOp(v)) throw new CalcError('Falta «{s}»', { s: v }); p++; };

  function expr() {
    let a = term();
    while (isOp('+') || isOp('-')) {
      const o = toks[p++].v;
      const b = term();
      a = o === '+' ? add(a, b) : sub(a, b);
    }
    return a;
  }
  function startsAtom() {
    const t = peek();
    return t && (t.t === 'num' || t.t === 'id' || (t.t === 'op' && t.v === '('));
  }
  function term() {
    let a = unary();
    for (;;) {
      if (isOp('*') || isOp('/')) {
        const o = toks[p++].v;
        const b = unary();
        a = o === '*' ? mul(a, b) : div(a, b);
      } else if (startsAtom()) {
        a = mul(a, power());          // multiplicación implícita: 2j, 3(1+j)
      } else break;
    }
    return a;
  }
  function unary() {
    if (isOp('-')) { p++; return neg(unary()); }
    if (isOp('+')) { p++; return unary(); }
    return power();
  }
  function power() {
    const a = angle();
    if (isOp('^')) {
      p++;
      const e = unary();
      if (Math.abs(e.im) > 1e-12) throw new CalcError('El exponente tiene que ser real');
      return pow(a, e.re);
    }
    return a;
  }
  function angle() {
    const a = atom();
    if (isOp('∠')) {
      p++;
      const d = unary();
      if (Math.abs(a.im) > 1e-12 || Math.abs(d.im) > 1e-12) throw new CalcError('En m∠θ, m y θ son números reales');
      return polar(a.re, d.re);
    }
    return a;
  }
  function args() {
    const list = [];
    eat('(');
    if (!isOp(')')) {
      list.push(expr());
      while (isOp(',')) { p++; list.push(expr()); }
    }
    eat(')');
    return list;
  }
  function atom() {
    const t = peek();
    if (!t) throw new CalcError('La expresión está incompleta');
    if (t.t === 'num') { p++; return t.v; }
    if (t.t === 'op' && t.v === '(') { p++; const v = expr(); eat(')'); return v; }
    if (t.t === 'id') {
      p++;
      const w = t.v;
      if (FUN.has(w)) {
        const a = args();
        const one = () => { if (a.length !== 1) throw new CalcError('{f}() lleva un argumento', { f: w }); return a[0]; };
        switch (w) {
          case 'abs': return C(abs(one()), 0);
          case 'ang': return C(argDeg(one()), 0);
          case 're': return C(one().re, 0);
          case 'im': return C(one().im, 0);
          case 'conj': return conj(one());
          case 'sqrt': return sqrt(one());
          case 'inv': return inv(one());
          case 'rad': return C(one().re * Math.PI / 180, 0);
          case 'deg': return C(one().re * 180 / Math.PI, 0);
          case 'par': if (a.length < 2) throw new CalcError('par() lleva dos impedancias o más'); return parallel(...a);
          case 'polar': if (a.length !== 2) throw new CalcError('polar(m, θ) lleva dos números'); return polar(a[0].re, a[1].re);
        }
      }
      if (w === 'j' || w === 'i') return C(0, 1);
      if (w === 'pi' || w === 'π') return C(Math.PI, 0);
      if (w === 'f') return C(Number(env.f) || 0, 0);
      if (w === 'w' || w === 'ω') return C(2 * Math.PI * (Number(env.f) || 0), 0);
      if (w === 'ans') { if (!env.ans) throw new CalcError('Aún no hay resultado anterior'); return env.ans; }
      throw new CalcError('No conozco «{s}»', { s: w });
    }
    throw new CalcError('Sobra «{s}»', { s: t.v });
  }

  const v = expr();
  if (p < toks.length) throw new CalcError('Sobra «{s}»', { s: toks[p].v.re != null ? '…' : toks[p].v });
  if (!isFinite(v.re) || !isFinite(v.im)) throw new CalcError('El resultado no es finito (¿una división por cero?)');
  return v;
}

/* Impedancia de un elemento suelto: 'R' | 'L' | 'C', valor en Ω, H o F. */
export function elementZ(kind, value, f) {
  const w = 2 * Math.PI * (Number(f) || 0);
  const v = Number(value) || 0;
  if (kind === 'L') return C(0, w * v);
  if (kind === 'C') return w > 0 && v > 0 ? C(0, -1 / (w * v)) : C(Infinity, 0);
  return C(v, 0);
}
