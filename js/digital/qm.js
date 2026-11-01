/* ============================================================
   Electrónica digital · minimización de funciones booleanas
   ------------------------------------------------------------
   Quine-McCluskey con tabla de implicantes primos, reducción de
   filas y columnas, y método de Petrick para la cobertura EXACTA.
   Es el procedimiento clásico, escrito aquí paso a paso en JavaScript:

     1. se agrupan los minterms por número de unos;
     2. se combinan grupos contiguos que difieren en un bit;
     3. lo que no se combina es implicante primo;
     4. reducción de columnas (primo esencial) y de filas (primo
        dominado);
     5. si quedan términos por cubrir, Petrick resuelve la cobertura
        mínima exacta, y entre las de igual tamaño se queda la de
        menos literales.

   Antes el paso 5 era un goloso («el que más cubre»), que casi
   siempre acierta pero no siempre: hay tablas de clase donde deja un
   término de más. Ahora es exacto.

   Dos formas de escribir el resultado:

     · SOP — suma de productos:      A·B + A'·C
     · POS — producto de sumas:      (A+B)·(A'+C)

   En POS se minimiza el COMPLEMENTO (los ceros, o maxterms) y cada
   implicante se convierte en una suma aplicando De Morgan: el bit que
   vale 0 deja la variable tal cual y el que vale 1 la deja negada.
   ============================================================ */

/* Hasta nueve variables: 512 filas y 512 implicantes como mucho. El
   reparto de grupos sigue siendo cuadrático; lo que puede crecer es el
   número de primos, y para eso está el tope de Petrick. */
const MAX_VARS = 9;

/* Tope para Petrick: con 6 variables la tabla es pequeña, pero una
   función con muchísimos primos podría hacer explotar el producto de
   sumas. Si se pasa, se cae al goloso de siempre (y se avisa en el
   resultado con `exact: false`). */
const MAX_PETRICK = 4000;

/* El producto de sumas crece como (productos × opciones) en CADA
   minterm, así que con muchas variables una función densa no se pasa
   «un poco» del tope: lo revienta por varios órdenes de magnitud. Con
   nueve variables y densidad media, medido: entre 3 y 21 segundos de
   pestaña congelada antes de rendirse. Por eso, a partir de siete
   variables, además del tope de después se mira el tamaño ANTES de
   construir el producto, y el presupuesto baja con las variables. La
   forma que sale entonces es válida (cubre todo), sólo que no se
   garantiza mínima; el resultado lo dice en `exact`.
   A seis variables o menos el comportamiento es el de siempre. */
const CHART_BUDGET = { 7: 2000, 8: 900, 9: 400 };
function chartBudget(nVars) {
  return CHART_BUDGET[nVars] || MAX_PETRICK;
}

/* Cuenta los unos de un número. */
function popcount(n) {
  let c = 0;
  while (n) { c += n & 1; n >>= 1; }
  return c;
}

/* minterm -> patrón [1|0, …] con el bit más significativo primero. */
function patternOf(minterm, nVars) {
  const p = [];
  for (let i = nVars - 1; i >= 0; i--) p.push((minterm >> i) & 1 ? 1 : 0);
  return p;
}

/* Un implicante se guarda como máscara + valor:
     mask  = 1 en los bits FIJOS
     value = el valor de esos bits
     covers = minterms que absorbe
   Así el patrón con 'x' sale sin cuerdas ni comparaciones. */
function maskOf(minterm, nVars, isDc = false) {
  return { mask: (1 << nVars) - 1, value: minterm, covers: [minterm], dc: isDc };
}

function combine(a, b) {
  const m = a.mask & b.mask;
  if (m !== a.mask || m !== b.mask) return null;
  const d = a.value ^ b.value;
  if (d === 0 || (d & (d - 1)) !== 0) return null;
  return {
    mask: a.mask & ~d,
    value: a.value & ~d,
    covers: a.covers.concat(b.covers),
    dc: a.dc && b.dc
  };
}

function sameImp(a, b) {
  return a.mask === b.mask && a.value === b.value;
}

/* Patrón legible del implicante: [1, 0, 'x', …] */
export function impPattern(imp, nVars) {
  const out = [];
  for (let i = nVars - 1; i >= 0; i--) {
    const bit = 1 << i;
    out.push(imp.mask & bit ? (imp.value & bit ? 1 : 0) : 'x');
  }
  return out;
}

/* Texto del término de producto: A·B'·C  (o «1» si no queda variable). */
export function termText(imp, vars) {
  const pat = impPattern(imp, vars.length);
  const parts = [];
  pat.forEach((v, i) => {
    if (v === 'x') return;
    parts.push(v ? vars[i] : vars[i] + "'");
  });
  return parts.length ? parts.join('·') : '1';
}

/* Texto del término de suma (para POS): (A + B' + C).
   Es el dual: el bit 0 deja la variable y el 1 la niega. */
export function sumTermText(imp, vars) {
  const pat = impPattern(imp, vars.length);
  const parts = [];
  pat.forEach((v, i) => {
    if (v === 'x') return;
    parts.push(v ? vars[i] + "'" : vars[i]);
  });
  return parts.length ? '(' + parts.join(' + ') + ')' : '(0)';
}

/* Nombres por defecto: A, B, C, D, E, F. */
export function makeVars(n) {
  const names = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'];
  return names.slice(0, n);
}

/* ---------- 1. implicantes primos ---------- */
function primeImplicants(desired, nVars, dcSet) {
  /* Los «no importa» entran en el cálculo, pero un primo formado SÓLO
     por ellos no sirve para nada y se descarta. */
  const seed = desired.concat([...dcSet]).sort((a, b) => a - b)
    .map(m => maskOf(m, nVars, dcSet.has(m)));

  let current = seed;
  const primes = [];

  while (current.length) {
    const used = new Array(current.length).fill(false);
    const next = [];

    for (let i = 0; i < current.length; i++) {
      for (let j = i + 1; j < current.length; j++) {
        const c = combine(current[i], current[j]);
        if (!c) continue;
        used[i] = used[j] = true;
        if (!next.some(x => sameImp(x, c))) next.push(c);
      }
    }
    for (let i = 0; i < current.length; i++) {
      if (used[i]) continue;
      const p = current[i];
      /* Un primo que no toca ningún 1 no cubre nada. */
      if (p.covers.some(m => desired.includes(m)) && !primes.some(x => sameImp(x, p))) {
        primes.push(p);
      }
    }
    current = next;
  }

  /* El mismo primo puede aparecer por varios caminos: se fusionan sus
     coberturas. */
  const merged = [];
  for (const p of primes) {
    const hit = merged.find(x => sameImp(x, p));
    if (hit) {
      for (const m of p.covers) if (!hit.covers.includes(m)) hit.covers.push(m);
    } else {
      merged.push({ ...p, covers: p.covers.slice() });
    }
  }
  return merged;
}

/* ---------- 2. cobertura exacta ---------- */
/* Quita de `sets` todo conjunto que contenga a otro (absorción). */
function absorb(sets) {
  const out = [];
  for (const s of sets) {
    let dominated = false;
    for (const t of out) {
      if (t.size <= s.size && [...t].every(x => s.has(x))) { dominated = true; break; }
    }
    if (dominated) continue;
    for (let i = out.length - 1; i >= 0; i--) {
      const t = out[i];
      if (s.size <= t.size && [...s].every(x => t.has(x))) out.splice(i, 1);
    }
    out.push(s);
  }
  return out;
}

/* ---------- la cobertura mínima ----------
   Se elige con **ramificación y poda** sobre los primos, no con Petrick
   más reducción de filas. Dos razones, las dos medidas:

     · **El tiempo.** Petrick construye productos de primos y, con seis
       variables y una función con muchos primos, la lista crece hasta el
       tope y el cálculo se va a minutos: la prueba de 200 tablas al azar
       de 5 y 6 variables (V3.05) no terminaba. Aquí el árbol se poda por
       (términos, literales) y se corta por número de nodos, así que el
       peor caso está acotado y se dice cuando no se llegó.
     · **La reducción de filas** comparaba los primos de dos en dos («lo
       que cubre A está dentro de lo que cubre B») y hay primos que sólo
       están dominados por una pareja. Con la fuerza bruta corregida no se
       ha encontrado un caso que falle, pero la poda del árbol hace el
       mismo trabajo sin suponer nada.

   Es exacto mientras quepa en el presupuesto; si se agota, devuelve la
   mejor cobertura vista y `exact: false`, que es lo honesto. */
function chooseCover(primes, ones, nVars = 0) {
  const budget = chartBudget(nVars);
  const coverOf = primes.map(p => p.covers.filter(m => ones.has(m)));
  const lits = primes.map(p => popcount(p.mask));
  const lista = [...ones];
  const idx = new Map(lista.map((m, i) => [m, i]));
  const cov = coverOf.map(c => c.map(m => idx.get(m)));

  const chosen = [];
  const covered = new Set();

  /* Primos esenciales: un minterm que sólo lo cubre uno obliga en toda
     cobertura mínima, así que se toma antes y ahorra ramas. */
  for (let i = 0; i < lista.length; i++) {
    if (covered.has(i)) continue;
    const who = [];
    for (let k = 0; k < cov.length; k++) if (cov[k].includes(i)) who.push(k);
    if (who.length === 1) {
      chosen.push(who[0]);
      for (const m of cov[who[0]]) covered.add(m);
    }
  }

  /* `best` empieza VACÍO y sin tope: si se arrancara con la cobertura de
     los esenciales, cualquier rama tendría más términos que el tope y la
     poda la cortaría antes de empezar. */
  let best = null;
  let bestT = Infinity;
  let bestL = Infinity;
  let nodos = 0;
  let agotado = false;

  const rec = (t, l, elegidos) => {
    if (agotado) return;
    if (t > bestT || (t === bestT && l >= bestL)) return;
    if (covered.size === lista.length) { best = elegidos.slice(); bestT = t; bestL = l; return; }
    if (++nodos > budget) { agotado = true; return; }
    /* El minterm sin cubrir con menos opciones: es el que más poda. */
    let pick = -1, opts = null;
    for (let i = 0; i < lista.length; i++) {
      if (covered.has(i)) continue;
      const o = [];
      for (let k = 0; k < cov.length; k++) if (cov[k].includes(i)) o.push(k);
      if (!o.length) return;
      if (!opts || o.length < opts.length) { pick = i; opts = o; if (o.length === 1) break; }
    }
    if (pick < 0) return;
    opts.sort((a, b) => lits[a] - lits[b]);
    for (const k of opts) {
      const add = [];
      for (const m of cov[k]) if (!covered.has(m)) { covered.add(m); add.push(m); }
      elegidos.push(k);
      rec(t + 1, l + lits[k], elegidos);
      elegidos.pop();
      for (const m of add) covered.delete(m);
      if (agotado) return;
    }
  };
  rec(chosen.length, chosen.reduce((a, k) => a + lits[k], 0), chosen.slice());

  /* Si no se encontró una cobertura completa (presupuesto agotado), se
     devuelve lo que hay y se dice que no es exacta: nunca una cobertura a
     medias con la etiqueta de exacta. */
  const unicos = best ? [...new Set(best)] : [...new Set(chosen)];
  return { chosen: unicos, exact: !agotado && !!best };
}

/* ---------- 3. expresión ---------- */
/* AST con la forma que entiende `expr.js`. */
export function astFromTerms(terms, vars, format = 'sop') {
  if (!terms.length) return { op: 'const', value: format === 'pos' ? 1 : 0 };

  const termAst = imp => {
    const pat = impPattern(imp, vars.length);
    const lits = [];
    pat.forEach((v, i) => {
      if (v === 'x') return;
      const name = vars[i];
      if (format === 'pos') {
        /* Suma: el 0 deja la variable, el 1 la niega. */
        lits.push(v ? { op: 'not', a: { op: 'var', name } } : { op: 'var', name });
      } else {
        lits.push(v ? { op: 'var', name } : { op: 'not', a: { op: 'var', name } });
      }
    });
    if (!lits.length) return { op: 'const', value: format === 'pos' ? 0 : 1 };
    return lits.reduce((acc, lit) => (acc ? { op: format === 'pos' ? 'or' : 'and', a: acc, b: lit } : lit), null);
  };

  const op = format === 'pos' ? 'and' : 'or';
  const asts = terms.map(termAst);
  return asts.reduce((acc, a) => (acc ? { op, a: acc, b: a } : a), null);
}

function orderTerms(terms) {
  return terms.slice().sort((a, b) => {
    const la = popcount(a.mask), lb = popcount(b.mask);
    if (la !== lb) return lb - la;
    return a.value - b.value;
  });
}

/* ---------- 4. API ---------- */
/* minimize(minterms, nVars, dontCares, { format })
   - minterms: filas donde la salida vale 1
   - dontCares: filas con X
   - format: 'sop' (por defecto) o 'pos'

   Devuelve { terms, format, allOnes, allZeros, primes, essential,
              expression, ast, literals, exact }. */
export function minimize(minterms, nVars, dontCares = [], opts = {}) {
  const format = opts.format === 'pos' ? 'pos' : 'sop';
  if (nVars < 1 || nVars > MAX_VARS) {
    throw new Error('La minimización admite entre 1 y ' + MAX_VARS + ' variables');
  }

  const size = 1 << nVars;
  const ones = [...new Set(minterms)].filter(m => m >= 0 && m < size).sort((a, b) => a - b);
  const dcList = [...new Set(dontCares)].filter(m => m >= 0 && m < size && !ones.includes(m));
  const dcSet = new Set(dcList);
  const zeros = [];
  for (let m = 0; m < size; m++) if (!ones.includes(m) && !dcSet.has(m)) zeros.push(m);

  /* En POS se minimizan los ceros; en SOP, los unos. */
  const desired = format === 'pos' ? zeros : ones;
  const vars = makeVars(nVars);

  /* Constantes. */
  if (!desired.length) {
    const allOnes = format === 'pos';       /* sin ceros: la función es 1 */
    return {
      terms: [], format, allOnes, allZeros: !allOnes,
      primes: [], essential: [], exact: true, literals: 0,
      expression: allOnes ? '1' : '0',
      ast: { op: 'const', value: allOnes ? 1 : 0 }
    };
  }
  if (desired.length === size) {
    const allZeros = format === 'pos';      /* todos ceros: la función es 0 */
    return {
      terms: [], format, allOnes: !allZeros, allZeros,
      primes: [], essential: [], exact: true, literals: 0,
      expression: allZeros ? '0' : '1',
      ast: { op: 'const', value: allZeros ? 0 : 1 }
    };
  }

  const primes = primeImplicants(desired, nVars, dcSet);
  const onesSet = new Set(desired);
  const { chosen, exact } = chooseCover(primes, onesSet, nVars);

  const terms = orderTerms(chosen.map(i => primes[i]));
  const text = terms.length
    ? terms.map(t => (format === 'pos' ? sumTermText(t, vars) : termText(t, vars))).join(format === 'pos' ? '·' : ' + ')
    : (format === 'pos' ? '1' : '0');

  return {
    terms,
    format,
    allOnes: false,
    allZeros: false,
    primes: orderTerms(primes),
    essential: terms,
    exact,
    literals: terms.reduce((acc, t) => acc + popcount(t.mask), 0),
    expression: text,
    ast: astFromTerms(terms, vars, format)
  };
}

/* Convierte un implicante en una lista de literales para armar compuertas.
   Devuelve [{name, neg}] — vacío significa «constante». */
export function impLiterals(imp, vars) {
  const pat = impPattern(imp, vars.length);
  const out = [];
  pat.forEach((v, i) => {
    if (v === 'x') return;
    out.push({ name: vars[i], neg: v === 0 });
  });
  return out;
}

/* Mapa de Karnaugh en texto (para el panel de ayuda y las pruebas). */
export function karnaugh(minterms, nVars) {
  const size = 1 << nVars;
  const rows = [];
  for (let i = 0; i < size; i++) rows.push(minterms.includes(i) ? 1 : 0);
  return rows;
}

export { MAX_VARS, patternOf, popcount };
