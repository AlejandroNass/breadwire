/* ============================================================
   Electrónica digital · minimización de funciones booleanas
   ------------------------------------------------------------
   Quine-McCluskey con tabla de implicantes primos, reducción de
   filas y columnas, y método de Petrick para la cobertura EXACTA.
   Es el mismo procedimiento que usa Logisim-evolution en su módulo
   de análisis (`analyze/model/Implicant.computeMinimal`), portado a
   JavaScript:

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

function chooseCover(primes, ones, nVars = 0) {
  const budget = chartBudget(nVars);
  /* El producto previo sólo se acota a partir de 7 variables: hasta 6
     el tope de después basta y así el resultado no cambia. */
  const preBudget = nVars > 6 ? budget : Infinity;
  const coverOf = primes.map(p => p.covers.filter(m => ones.has(m)));
  const chosen = new Set();
  const covered = new Set();
  let exact = true;

  /* --- reducción de columnas: primos esenciales --- */
  for (const m of ones) {
    if (covered.has(m)) continue;
    const who = [];
    coverOf.forEach((c, i) => { if (!chosen.has(i) && c.includes(m)) who.push(i); });
    if (who.length === 1) {
      chosen.add(who[0]);
      coverOf[who[0]].forEach(x => covered.add(x));
    }
  }

  let pending = [...ones].filter(m => !covered.has(m));
  /* `pending` se consulta dentro de dos bucles dobles y en el goloso;
     con `includes` cada consulta recorría la lista entera y una función
     de nueve variables se iba al segundo sin necesidad. */
  const pendingSet = new Set(pending);

  /* --- reducción de filas: primo dominado ---
     Si lo que cubre A está contenido en lo que cubre B Y B no cuesta más
     literales que A, A sobra. Sin la condición del coste se borraba el de
     índice mayor entre dos que cubren lo mismo, y a veces era el barato:
     unos {0} con «no importa» {1,2,3,4} daba B'·C' en vez de A'. El nº de
     términos seguía siendo mínimo, pero no el de literales (lo cazó un
     cotejo exhaustivo contra fuerza bruta, 1–4 variables). */
  const alive = [];
  for (let i = 0; i < primes.length; i++) {
    if (chosen.has(i)) continue;
    const rem = coverOf[i].filter(m => pendingSet.has(m));
    if (!rem.length) continue;
    alive.push(i);
  }
  const keep = new Set(alive);
  for (const a of alive) {
    for (const b of alive) {
      if (a === b || !keep.has(a)) continue;
      const ca = coverOf[a].filter(m => pendingSet.has(m));
      const cb = coverOf[b].filter(m => pendingSet.has(m));
      if (!ca.every(m => cb.includes(m))) continue;
      const la = popcount(primes[a].mask), lb = popcount(primes[b].mask);
      if (lb > la) continue;
      if (ca.length < cb.length || lb < la || a > b) keep.delete(a);
    }
  }

  /* --- Petrick --- */
  let products = [new Set()];
  for (const m of pending) {
    const opts = [...keep].filter(i => coverOf[i].includes(m));
    if (!opts.length) continue;                  /* imposible: no debería pasar */
    if (products.length * opts.length > preBudget) { exact = false; break; }
    const next = [];
    for (const p of products) {
      for (const o of opts) {
        const s = new Set(p);
        s.add(o);
        next.push(s);
      }
    }
    products = absorb(next);
    if (products.length > budget) { exact = false; break; }
  }

  if (!exact) {
    /* Respaldo: el goloso de siempre, hasta no dejar nada pendiente. */
    let rest = pending.filter(m => !covered.has(m));
    let restSet = new Set(rest);
    while (rest.length) {
      let best = -1;
      let bestScore = -1;
      for (const i of keep) {
        const gain = coverOf[i].filter(m => restSet.has(m)).length;
        if (!gain) continue;
        const score = gain * 100 - popcount(primes[i].mask);
        if (score > bestScore) { bestScore = score; best = i; }
      }
      if (best < 0) break;
      chosen.add(best);
      coverOf[best].forEach(x => covered.add(x));
      rest = rest.filter(m => !covered.has(m));
      restSet = new Set(rest);
    }
    return { chosen: [...chosen], exact: false };
  }

  /* De las coberturas mínimas, la que usa menos literales (más bits
     «no importa»), que es el desempate de Logisim. */
  let bestSet = null;
  let bestScore = Infinity;
  for (const p of products) {
    const literals = [...p].reduce((acc, i) => acc + popcount(primes[i].mask), 0);
    const score = p.size * 1000 + literals;
    if (score < bestScore) { bestScore = score; bestSet = p; }
  }
  if (bestSet) for (const i of bestSet) chosen.add(i);

  return { chosen: [...chosen], exact: true };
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
