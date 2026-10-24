/* ============================================================
   Electrónica digital · de la expresión al árbol de compuertas
   ------------------------------------------------------------
   Antes de colocar nada en el plano, la expresión se convierte en un
   árbol de compuertas con las mismas decisiones que toma Logisim en
   `std/gates/CircuitDetermination.java`:

     1. COMPUERTAS IGUALES SE FUNDEN. `A·B·C` no son dos AND, es una
        AND de tres entradas. Al recorrer el árbol, si el hijo ya es
        de la misma familia se le añade la entrada en vez de crear
        otra compuerta.

     2. UNA NEGACIÓN SOBRE UNA COMPUERTA LA CONVIERTE. `~(A·B)` es una
        NAND, no una AND con un NOT detrás. Igual con OR→NOR y
        XOR→XNOR.

     3. UNA NEGACIÓN SOBRE UNA VARIABLE ES GRATIS. `A'` no lleva
        compuerta: se marca la entrada como invertida y luego se
        comparte UNA inversora para todas las apariciones de A.

     4. REPARAR. Las compuertas de más de 8 entradas se parten en
        grupos (8 es lo que tiene un 74LS30, y lo que cabe en un
        símbolo legible), y una XOR de más de dos entradas se encadena
        en XOR de dos en dos.

   Y tres transformaciones que se piden desde fuera:

     · toTwoInputs()  — todo a dos entradas, como los integrados 74LS
     · toNands()      — todo a NAND (el ejercicio clásico)
     · repair()       — lo de arriba (siempre se aplica al final)

   El árbol es intermedio: no sabe de coordenadas. Colocarlo es cosa
   de `circuit.js`.
   ============================================================ */

/* Más de esto no cabe en un símbolo que se pueda leer. */
export const MAX_GATE_INPUTS = 8;

/* ---------- 1. expresión -> árbol ---------- */
/* Nodos:
     { k:'gate', type, ins:[…] }
     { k:'input', name, neg:false }
     { k:'const', value:0|1 } */
export function determination(ast) {
  if (!ast) return null;
  switch (ast.op) {
    case 'var':
      return { k: 'input', name: ast.name, neg: false };
    case 'const':
      return { k: 'const', value: ast.value ? 1 : 0 };
    case 'not':
      return negate(determination(ast.a));
    case 'and':
    case 'or':
    case 'xor':
    case 'nand':
    case 'nor':
    case 'xnor':
      return binary(determination(ast.a), determination(ast.b), ast.op);
    default:
      return null;
  }
}

/* Funde con el hijo de la misma familia, como `Determine.binary()`. */
function binary(a, b, type) {
  if (!a) return b;
  if (!b) return a;

  /* Sólo las operaciones ASOCIATIVAS se pueden fundir. NAND, NOR y
     XNOR no lo son (`A ⊼ (B ⊼ C)` no es lo mismo que `(A ⊼ B) ⊼ C`),
     así que se quedan como compuertas de dos entradas. Logisim funde
     también la XNOR y luego la convierte en paridad, que da otra
     función; aquí se prefiere el resultado correcto. */
  const asociativa = type === 'and' || type === 'or' || type === 'xor';
  if (asociativa && a.k === 'gate' && a.type === type) {
    if (asociativa && b.k === 'gate' && b.type === type) {
      return { k: 'gate', type, ins: a.ins.concat(b.ins) };
    }
    return { k: 'gate', type, ins: a.ins.concat([b]) };
  }
  if (asociativa && b.k === 'gate' && b.type === type) {
    return { k: 'gate', type, ins: [a].concat(b.ins) };
  }
  return { k: 'gate', type, ins: [a, b] };
}

/* Una negación: la absorbe quien pueda. */
function negate(det) {
  if (!det) return det;
  if (det.k === 'gate') {
    if (det.type === 'and') return { k: 'gate', type: 'nand', ins: det.ins };
    if (det.type === 'or') return { k: 'gate', type: 'nor', ins: det.ins };
    if (det.type === 'xor') return { k: 'gate', type: 'xnor', ins: det.ins };
    if (det.type === 'nand') return { k: 'gate', type: 'and', ins: det.ins };
    if (det.type === 'nor') return { k: 'gate', type: 'or', ins: det.ins };
    if (det.type === 'xnor') return { k: 'gate', type: 'xor', ins: det.ins };
    /* Una NOT de una NOT es nada. */
    if (det.type === 'not' && det.ins.length === 1) return det.ins[0];
  }
  if (det.k === 'input') return { k: 'input', name: det.name, neg: !det.neg };
  if (det.k === 'const') return { k: 'const', value: det.value ? 0 : 1 };
  return { k: 'gate', type: 'not', ins: [det] };
}

/* ---------- 2. transformaciones ---------- */

/* Tipo base de una compuerta negada: la NAND se construye con AND y la
   NOR con OR cuando hay que partirla en varias. */
function baseType(type) {
  if (type === 'nand') return 'and';
  if (type === 'nor') return 'or';
  return type;
}

/* Todo a dos entradas: partir en dos mitades iguales, recursivo. Así
   el árbol queda equilibrado y no una cadena de 30 niveles.
   `memo` conserva los nodos compartidos (una NAND que va a dos patas). */
export function toTwoInputs(det, memo = new Map()) {
  if (!det || det.k !== 'gate') return det;
  if (memo.has(det)) return memo.get(det);

  if (det.ins.length <= 2) {
    const out = { ...det, ins: det.ins.map(s => toTwoInputs(s, memo)) };
    memo.set(det, out);
    return out;
  }

  const sub = baseType(det.type);
  const split = Math.ceil(det.ins.length / 2);
  const build = (from, to) => {
    if (to - from === 1) return toTwoInputs(det.ins[from], memo);
    const mid = Math.ceil((from + to) / 2);
    return { k: 'gate', type: sub, ins: [build(from, mid), build(mid, to)] };
  };
  const out = { k: 'gate', type: det.type, ins: [build(0, split), build(split, det.ins.length)] };
  memo.set(det, out);
  return out;
}

/* Negar un nodo: una entrada invierte su marca, una constante cambia
   de valor, una compuerta se envuelve en una NAND de dos patas. */
function negateForNand(det) {
  if (det.k === 'input') return { k: 'input', name: det.name, neg: !det.neg };
  if (det.k === 'const') return { k: 'const', value: det.value ? 0 : 1 };
  /* NAND(x,x) es un inversor. */
  return { k: 'gate', type: 'nand', ins: [det, det] };
}

/* Todo a NAND. Devuelve también si hubo que dejar alguna XOR/XNOR,
   porque esas no se pueden hacer sólo con NAND. */
export function toNands(det) {
  if (!det || det.k !== 'gate') return det;

  const ins = det.ins.map(toNands);
  const g = { k: 'gate', type: det.type, ins };

  switch (det.type) {
    case 'not':
      return { k: 'gate', type: 'nand', ins: [ins[0], ins[0]] };
    case 'and': {
      /* AND = NOT(NAND). La misma compuerta va a las dos patas: el
         colocador la pone UNA vez y cablea su salida a las dos. */
      const inner = { k: 'gate', type: 'nand', ins };
      return { k: 'gate', type: 'nand', ins: [inner, inner] };
    }
    case 'or':
      /* OR = NAND con todas las entradas negadas */
      return { k: 'gate', type: 'nand', ins: ins.map(negateForNand) };
    case 'nor': {
      const inner = { k: 'gate', type: 'nand', ins: ins.map(negateForNand) };
      return { k: 'gate', type: 'nand', ins: [inner, inner] };
    }
    case 'nand':
      return g;
    default:
      /* XOR y XNOR no salen con NAND: se quedan como están. */
      return g;
  }
}

/* Parte las compuertas demasiado anchas y encadena las XOR largas.
   `memo` conserva los nodos compartidos: si no, una NAND que va a dos
   patas se clonaría y acabaría dibujada dos veces. */
export function repair(det, memo = new Map()) {
  if (!det || det.k !== 'gate') return det;
  if (memo.has(det)) return memo.get(det);

  let ins = det.ins.map(s => repair(s, memo));
  let type = det.type;

  /* XOR de más de dos entradas: cadena de XOR de dos. */
  if (type === 'xor' && ins.length > 2) {
    let acc = { k: 'gate', type: 'xor', ins: [ins[0], ins[1]] };
    for (let i = 2; i < ins.length; i++) {
      acc = { k: 'gate', type: 'xor', ins: [acc, ins[i]] };
    }
    memo.set(det, acc);
    return acc;
  }

  if (ins.length > MAX_GATE_INPUTS && type !== 'not') {
    const sub = baseType(type);
    const groups = Math.ceil(ins.length / MAX_GATE_INPUTS);
    const per = Math.floor(ins.length / groups);
    const extra = ins.length - per * groups;
    const next = [];
    let k = 0;
    for (let i = 0; i < groups; i++) {
      const n = per + (i < extra ? 1 : 0);
      next.push({ k: 'gate', type: sub, ins: ins.slice(k, k + n) });
      k += n;
    }
    ins = next;
  }

  const out = { k: 'gate', type, ins };
  memo.set(det, out);
  return out;
}

/* ---------- 3. consultas ---------- */
/* Variables que usa el árbol y si hace falta su versión negada. */
export function inputsOf(det, map = new Map()) {
  if (!det) return map;
  if (det.k === 'input') {
    const prev = map.get(det.name) || { neg: false, pos: false };
    if (det.neg) prev.neg = true; else prev.pos = true;
    map.set(det.name, prev);
  } else if (det.k === 'gate') {
    for (const sub of det.ins) inputsOf(sub, map);
  }
  return map;
}

export function countGates(det, seen = new Set()) {
  if (!det || det.k !== 'gate' || seen.has(det)) return 0;
  seen.add(det);
  return 1 + det.ins.reduce((acc, sub) => acc + countGates(sub, seen), 0);
}

export function countByType(det, out = {}, seen = new Set()) {
  if (!det || seen.has(det)) return out;
  seen.add(det);
  if (det.k === 'gate') {
    out[det.type] = (out[det.type] || 0) + 1;
    for (const sub of det.ins) countByType(sub, out, seen);
  }
  return out;
}

export function depthOf(det) {
  if (!det || det.k !== 'gate') return 0;
  return 1 + det.ins.reduce((acc, sub) => Math.max(acc, depthOf(sub)), 0);
}

/* Número de entradas de la compuerta más ancha (para saber si el
   circuito se puede montar tal cual en integrados de 2). */
export function widest(det) {
  if (!det || det.k !== 'gate') return 0;
  return det.ins.reduce((acc, sub) => Math.max(acc, widest(sub)), det.ins.length);
}
