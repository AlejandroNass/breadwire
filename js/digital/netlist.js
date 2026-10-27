/* ============================================================
   Electrónica digital · netlist (circuito a nivel de compuertas)
   ------------------------------------------------------------
   Un netlist es una lista plana de compuertas con nombre de red en
   cada pata:

     { vars: ['A','B','C'],
       inputs:  [{ name:'A', net:'A' }, …],
       gates:   [{ id:'g1', type:'and', ins:['A','B'], out:'g1' }, …],
       outputs: [{ name:'Y', net:'g5' }] }

   Las redes son cadenas: el nombre de la variable para las entradas y
   el id de la compuerta para lo que sale de ella. Así se puede pasar
   el mismo circuito al simulador, al dibujo y al montaje sin
   conversiones.

   Tres vías de construcción:
     · fromAst()  — respeta lo que escribió el usuario (A·B + C').
     · fromSOP()  — suma de productos mínima (Quine-McCluskey).
     · fromNAND() — sólo NAND, el ejercicio clásico de laboratorio.
   ============================================================ */

import { gateEval, GATES } from './gates.js';

let seq = 0;
const nextId = () => 'g' + (++seq);

export function newNetlist(vars) {
  return {
    vars: vars.slice(),
    inputs: vars.map(v => ({ name: v, net: v })),
    gates: [],
    outputs: []
  };
}

function push(nl, type, ins) {
  const g = { id: nextId(), type, ins: ins.slice(), out: '' };
  g.out = g.id;
  nl.gates.push(g);
  return g.out;
}

/* Abre un nodo asociativo en su lista de operandos: A·(B·C) → [A,B,C]. */
function flatten(ast, op) {
  if (ast && ast.op === op) return flatten(ast.a, op).concat(flatten(ast.b, op));
  return [ast];
}

/* Compuerta de n entradas, encadenando si hay más de 4. */
function emit(nl, type, nets) {
  const base = type === 'nand' ? 'and' : type === 'nor' ? 'or' : type;
  const negate = type === 'nand' || type === 'nor';

  if (nets.length <= 4) return push(nl, type, nets);

  /* Más de 4 entradas: se agrupan de 4 en 4 con la operación base y el
     último nivel aplica la negación (si toca). */
  const groups = [];
  for (let i = 0; i < nets.length; i += 4) {
    const chunk = nets.slice(i, i + 4);
    groups.push(chunk.length === 1 ? chunk[0] : push(nl, base, chunk));
  }
  const last = groups.length === 1 ? groups[0] : push(nl, base, groups);
  return negate ? push(nl, 'not', [last]) : last;
}

/* ---------- 1. desde el árbol de la expresión ---------- */
export function fromAst(ast, vars) {
  seq = 0;
  const nl = newNetlist(vars);

  function walk(node) {
    switch (node.op) {
      case 'var': return node.name;
      case 'const': {
        if (node.value === 1) {
          /* Constante 1: se fabrica con una variable OR su negada, que es
             la forma de tener un «1» sin inventar un pin de alimentación
             en el esquema. */
          const v = vars[0];
          const nv = push(nl, 'not', [v]);
          return push(nl, 'or', [v, nv]);
        }
        const v = vars[0];
        return push(nl, 'and', [v, push(nl, 'not', [v])]);
      }
      case 'not':
        return push(nl, 'not', [walk(node.a)]);
      case 'and': case 'nand': {
        const list = flatten(node, node.op).map(walk);
        return emit(nl, node.op, list);
      }
      case 'or': case 'nor': {
        const list = flatten(node, node.op).map(walk);
        return emit(nl, node.op, list);
      }
      case 'xor': case 'xnor': {
        const list = flatten(node, node.op).map(walk);
        if (list.length <= 2) return push(nl, node.op, list);
        /* Cadena de XOR de 2 en 2. */
        let acc = list[0];
        for (let i = 1; i < list.length; i++) acc = push(nl, node.op, [acc, list[i]]);
        return acc;
      }
      default:
        throw new Error('Operación desconocida: ' + node.op);
    }
  }

  const out = walk(ast);
  nl.outputs = [{ name: 'Y', net: out }];
  return nl;
}

/* ---------- 2. suma de productos mínima ---------- */
/* `terms` son implicantes de Quine-McCluskey (mask/value). */
export function fromSOP(terms, vars, impPatternFn) {
  seq = 0;
  const nl = newNetlist(vars);

  if (!terms.length) {
    const v = vars[0];
    nl.outputs = [{ name: 'Y', net: push(nl, 'and', [v, push(nl, 'not', [v])]) }];
    return nl;
  }

  const termNets = terms.map(t => {
    const pat = impPatternFn(t, vars.length);
    const lits = [];
    pat.forEach((v, i) => {
      if (v === 'x') return;
      lits.push(v ? vars[i] : push(nl, 'not', [vars[i]]));
    });
    if (!lits.length) return null;              /* término constante 1 */
    if (lits.length === 1) return lits[0];
    return push(nl, 'and', lits);
  });

  /* Un término que vale 1 siempre hace la función 1. */
  if (termNets.some(n => n === null)) {
    const v = vars[0];
    nl.outputs = [{ name: 'Y', net: push(nl, 'or', [v, push(nl, 'not', [v])]) }];
    return nl;
  }

  const net = termNets.length === 1 ? termNets[0] : push(nl, 'or', termNets);
  nl.outputs = [{ name: 'Y', net }];
  return nl;
}

/* ---------- 3. sólo NAND (dos niveles) ---------- */
export function fromNAND(terms, vars, impPatternFn) {
  seq = 0;
  const nl = newNetlist(vars);

  if (!terms.length) {
    const v = vars[0];
    nl.outputs = [{ name: 'Y', net: push(nl, 'and', [v, push(nl, 'not', [v])]) }];
    return nl;
  }

  const parts = terms.map(t => {
    const pat = impPatternFn(t, vars.length);
    const lits = [];
    pat.forEach((v, i) => {
      if (v === 'x') return;
      lits.push(v ? vars[i] : push(nl, 'not', [vars[i]]));
    });
    if (!lits.length) return 'one';
    if (lits.length === 1) return push(nl, 'not', [lits[0]]);   /* ~l */
    return push(nl, 'nand', lits);                              /* ~(l1·l2…) */
  });

  if (parts.includes('one')) {
    /* Algún término es 1: la salida es 1. */
    const v = vars[0];
    nl.outputs = [{ name: 'Y', net: push(nl, 'or', [v, push(nl, 'not', [v])]) }];
    return nl;
  }

  /* NAND de todos los ~términos = suma de los términos. */
  const net = parts.length === 1 ? push(nl, 'not', [parts[0]]) : push(nl, 'nand', parts);
  nl.outputs = [{ name: 'Y', net }];
  return nl;
}

/* ---------- 4. constantes ---------- */
/* Un «1» o un «0» sin inventar pines de alimentación: se fabrican con
   una variable y su negada (A + A' = 1, A · A' = 0). */
export function constantNetlist(vars, value) {
  seq = 0;
  const nl = newNetlist(vars);
  const v = vars[0];
  const nv = push(nl, 'not', [v]);
  const net = value ? push(nl, 'or', [v, nv]) : push(nl, 'and', [v, nv]);
  nl.outputs = [{ name: 'Y', net }];
  return nl;
}

/* ---------- consultas ---------- */
export function countByType(nl) {
  const c = {};
  for (const g of nl.gates) c[g.type] = (c[g.type] || 0) + 1;
  return c;
}

export function depthOf(nl) {
  const memo = new Map();
  const byNet = new Map(nl.gates.map(g => [g.out, g]));
  function depth(net, seen) {
    if (memo.has(net)) return memo.get(net);
    const g = byNet.get(net);
    if (!g || seen.has(net)) return 0;
    seen.add(net);
    let d = 0;
    for (const i of g.ins) d = Math.max(d, depth(i, seen));
    seen.delete(net);
    memo.set(net, d + 1);
    return d + 1;
  }
  let d = 0;
  for (const o of nl.outputs) d = Math.max(d, depth(o.net, new Set()));
  return d;
}

/* ¿La compuerta es de las que tienen burbuja en la salida? */
export function isNegated(type) {
  return GATES[type] && (type === 'not' || type === 'nand' || type === 'nor' || type === 'xnor');
}

export { gateEval };
