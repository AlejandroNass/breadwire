/* VHDL del circuito del plano.

   Lo que hace Logisim con «Generar ficheros de simulación VHDL» es escribir
   una descripción de hardware del circuito para llevarla a un sintetizador
   (Vivado, Quartus). Esto es lo mismo, con la misma limitación que tiene
   Logisim: **no todas las piezas se pueden describir**. Un multiplexor o un
   sumador son una expresión; un registro es un proceso con reloj; un
   integrado TTL de 74 series tendría que traer su propia biblioteca. Aquí se
   traduce lo que se puede traducir y **se dice qué se quedó fuera**, en vez
   de escribir un fichero que parezca completo y no lo sea.

   Traducido: entradas, salidas, reloj, compuertas (and/or/not/nand/nor/xor/
   xnor), buffer, constante, alimentación y tierra, multiplexor,
   decodificador, sumador, restador, comparador y negador.
   Lo demás (biestables, registros, contadores, RAM, displays, integrados,
   hojas) se queda fuera con un comentario en el fichero y en el aviso.

   El VHDL que sale es VHDL-93 liso: `std_logic` y `std_logic_vector`, y
   `numeric_std` para la aritmética. Nada de `std_logic_arith`, que no es
   estándar y no compila en Vivado. */

import { buildNets, pinCount, pinWidth } from './circuit.js';
import { libPins, LIB_DEFS } from './lib.js';

/* Palabras que no pueden ser nombre de señal. Si una entrada se llama «in»
   o «signal», el fichero no compila y el error que da el sintetizador no
   señala al culpable. */
const RESERVED = new Set(('abs access after alias all and architecture array assert attribute begin block ' +
  'body buffer bus case component configuration constant disconnect downto else elsif end entity exit file ' +
  'for function generate generic group guarded if impure in inertial inout is label library linkage literal ' +
  'loop map mod nand new next nor not null of on open or others out package port postponed procedure process ' +
  'pure range record register reject rem report return rol ror select severity shared signal sla sll sra srl ' +
  'subtype then to transport type unaffected units until use variable wait when while with xnor xor').split(/\s+/));

/* Nombres que usa el propio fichero. */
const PROPIOS = new Set(['rtl']);

function ident(name, used) {
  let s = String(name == null ? 'x' : name).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  s = s.replace(/[^A-Za-z0-9_]/g, '_').replace(/_+/g, '_').replace(/^_+|_+$/g, '');
  if (!s) s = 'n';
  if (/^[0-9]/.test(s)) s = 'n_' + s;
  if (RESERVED.has(s.toLowerCase()) || PROPIOS.has(s.toLowerCase())) s = 'p_' + s;
  let out = s;
  let i = 2;
  while (used.has(out.toLowerCase())) out = s + '_' + (i++);
  used.add(out.toLowerCase());
  return out;
}

const tipo = w => (w > 1 ? `std_logic_vector(${w - 1} downto 0)` : 'std_logic');

function literal(v, w) {
  const n = Math.max(0, Math.round(Number(v) || 0));
  if (w > 1) return '"' + (n & ((1 << w) - 1)).toString(2).padStart(w, '0') + '"';
  return "'" + (n ? 1 : 0) + "'";
}

const cero = w => (w > 1 ? `(others => '0')` : "'0'");

/* Las compuertas del plano son de un bit; `type` es la palabra de siempre. */
const GATE_OPS = {
  and: (a) => a.join(' and '),
  or: (a) => a.join(' or '),
  xor: (a) => a.join(' xor '),
  nand: (a) => `not (${a.join(' and ')})`,
  nor: (a) => `not (${a.join(' or ')})`,
  xnor: (a) => `not (${a.join(' xor ')})`,
  not: (a) => `not ${a[0]}`
};

/* ---------- el generador ---------- */

/**
 * Traduce un circuito del plano a VHDL.
 * @returns {{ text: string, entity: string, ports: number, translated: number,
 *             skipped: string[], signals: number }}
 */
export function toVhdl(circuit, opts = {}) {
  const c = circuit || { comps: [], wires: [] };
  const nets = buildNets(c);
  const used = new Set();
  const skipped = [];
  let translated = 0;

  /* --- 1 · puertos: entradas, salidas y relojes --- */
  const portOf = new Map();          // comp.id -> { name, dir, bits }
  const ports = [];
  for (const comp of c.comps) {
    if (comp.kind === 'in' || comp.kind === 'out') {
      const p = {
        name: ident(comp.name || comp.id, used),
        dir: comp.kind === 'in' ? 'in' : 'out',
        bits: Math.max(1, Number(comp.bits) || 1)
      };
      portOf.set(comp.id, p);
      ports.push(p);
    } else if (comp.kind === 'lib' && comp.lib === 'clock') {
      /* Un reloj, en VHDL, no es una pieza: es una pata de la entidad. */
      const p = { name: ident(comp.name || 'CLK', used), dir: 'in', bits: 1 };
      portOf.set(comp.id, p);
      ports.push(p);
    }
  }

  /* --- 2 · nombre de cada red ---
     Una red que toca una entrada (o un reloj) ya tiene nombre: el del
     puerto. Si el que la empuja es una compuerta, necesita señal. */
  const netName = new Map();         // nombre de red del motor -> nombre VHDL
  const sigOf = new Map();           // nombre de red del motor -> { name, bits }
  for (const net of nets.netList) {
    const pines = net.pins;
    const puerto = pines.find(p => portOf.has(p.comp.id) && portOf.get(p.comp.id).dir === 'in');
    if (puerto) {
      netName.set(net.name, portOf.get(puerto.comp.id).name);
      continue;
    }
    const bits = Math.max(1, ...pines.map(p => pinWidth(p.comp, p.pin) || 1));
    const name = ident(net.name, used);
    netName.set(net.name, name);
    sigOf.set(net.name, { name, bits });
  }

  /* Nombre VHDL de la red de una pata. Sin red, o con una red que nadie
     empuja, vale cero: es lo que hace el motor, y callarlo daría un VHDL
     que simula distinto que el plano. */
  const netAtPin = (comp, pin) => {
    const n = nets.netOf.get(keyOf(comp.id, pin)) || null;
    if (!n) return { name: null, bits: pinWidth(comp, pin) || 1 };
    return { name: netName.get(n) || null, bits: pinWidth(comp, pin) || 1 };
  };
  const valor = (comp, pin) => {
    const n = netAtPin(comp, pin);
    return n.name || cero(pinWidth(comp, pin) || 1);
  };

  /* --- 3 · una asignación por salida de cada pieza --- */
  const asignaciones = [];           // líneas concurrentes
  const ayudas = [];                 // señales temporales de la aritmética
  const push = (net, expr) => {
    const dst = netName.get(net);
    if (!dst) return false;
    asignaciones.push(`${dst} <= ${expr};`);
    return true;
  };
  /* Las salidas de una pieza, en orden, con su nombre de red. */
  const salidasDe = comp => {
    const pins = comp.kind === 'lib' ? libPins(comp) : null;
    const out = [];
    const total = pinCount(comp);
    for (let i = 0; i < total; i++) {
      if (pins ? pins[i] && pins[i].dir !== 'out' : i < inputCountOf(comp)) continue;
      const net = nets.netOf.get(keyOf(comp.id, i)) || null;
      out.push({ pin: i, net, bits: pinWidth(comp, i) || 1 });
    }
    return out;
  };

  for (const comp of c.comps) {
    if (comp.kind === 'in' || comp.kind === 'out') continue;
    /* Un reloj ya es un puerto (paso 1): no hay nada que traducir. */
    if (comp.kind === 'lib' && comp.lib === 'clock') continue;

    if (comp.kind === 'gate') {
      const n = inputCountOf(comp);
      const ins = [];
      for (let i = 0; i < n; i++) ins.push(valor(comp, i));
      const f = GATE_OPS[comp.type];
      if (!f) { skipped.push('compuerta ' + comp.type); continue; }
      const outs = salidasDe(comp);
      if (!outs.length) continue;
      if (push(outs[0].net, f(ins))) translated++;
      continue;
    }

    if (comp.kind !== 'lib') {
      /* Integrados y hojas: su VHDL sería una biblioteca entera. */
      skipped.push(comp.chip ? 'integrado ' + comp.chip : (comp.lib === 'sub' ? 'hoja ' + (comp.sub || '') : 'pieza'));
      continue;
    }

    const r = libToVhdl(comp, valor, salidasDe, push, ayudas, used);
    if (r && r.done) {
      translated++;
      continue;
    }
    skipped.push(labelOf(comp));
  }

  /* --- 4 · las salidas que cuelgan de una señal interna --- */
  for (const comp of c.comps) {
    if (comp.kind !== 'out') continue;
    const p = portOf.get(comp.id);
    const n = netAtPin(comp, 0);
    if (!n.name) { asignaciones.push(`${p.name} <= ${cero(p.bits)};`); continue; }
    if (n.name === p.name) continue;         // la red ya se llama como el puerto
    asignaciones.push(`${p.name} <= ${n.name};`);
  }

  /* --- 5 · el texto --- */
  const entity = ident(opts.entity || 'circuito', used);
  const fecha = opts.date || new Date().toISOString().slice(0, 10);
  const L = [];
  L.push('-- Generado por breadwire · ' + fecha);
  if (opts.sheet) L.push('-- Hoja: ' + opts.sheet);
  L.push('-- Piezas traducidas: ' + translated + ' · sin traducir: ' + skipped.length);
  if (skipped.length) L.push('-- Sin traducir: ' + [...new Set(skipped)].join(', '));
  L.push('');
  L.push('library ieee;');
  L.push('use ieee.std_logic_1164.all;');
  L.push('use ieee.numeric_std.all;');
  L.push('');
  L.push(`entity ${entity} is`);
  if (ports.length) {
    L.push('  port (');
    ports.forEach((p, i) => {
      const coma = i === ports.length - 1 ? '' : ';';
      L.push(`    ${p.name} : ${p.dir === 'in' ? 'in ' : 'out'} ${tipo(p.bits)}${coma}`);
    });
    L.push('  );');
  }
  L.push(`end entity ${entity};`);
  L.push('');
  L.push(`architecture rtl of ${entity} is`);
  for (const s of sigOf.values()) L.push(`  signal ${s.name} : ${tipo(s.bits)};`);
  for (const a of ayudas) L.push(`  signal ${a.name} : ${a.decl};`);
  L.push('begin');
  for (const a of ayudas) L.push('  ' + a.line);
  for (const a of asignaciones) L.push('  ' + a);
  if (skipped.length) {
    L.push('');
    L.push('  -- Sin traducir (no hay VHDL para esto en el exportador): ' + [...new Set(skipped)].join(', '));
  }
  L.push('end architecture rtl;');
  L.push('');

  return {
    text: L.join('\n'),
    entity,
    ports: ports.length,
    translated,
    skipped: [...new Set(skipped)],
    signals: sigOf.size
  };
}

function keyOf(comp, pin) { return comp + ':' + pin; }

function inputCountOf(comp) {
  if (comp.kind === 'gate') return Math.max(1, Number(comp.ins) || 2);
  const pins = libPins(comp);
  return pins.filter(p => p.dir !== 'out').length;
}

function labelOf(comp) {
  const def = LIB_DEFS[comp.lib];
  return def ? def.label : comp.lib;
}

/* ---------- piezas de biblioteca que sí se pueden describir ---------- */
/* `valor(comp, pin)` devuelve el nombre VHDL de la red de esa pata (o un
   cero literal si está al aire), `salidasDe(comp)` da las salidas con su
   red y su ancho, y `push(net, expr)` escribe la asignación. Devuelve
   `{ done: true }` si la pieza quedó traducida; `null` si no hay VHDL
   para ella y hay que decir que se quedó fuera. */
function libToVhdl(comp, valor, salidasDe, push, ayudas, used) {
  const ancho = Math.max(1, Number(comp.bits) || 1);
  /* Una pieza cuyas salidas no van a ninguna parte no aporta nada al
     fichero: no es que no se sepa traducir, es que no está conectada. */
  if (!salidasDe(comp).some(o => o.net)) return { done: true, vacia: true };
  /* Asigna una expresión a cada salida de la pieza, en orden. Si alguna
     salida no tiene red (cable sin tender), esa expresión se descarta: el
     resto de la pieza sigue valiendo. */
  const emitir = lista => {
    let n = 0;
    salidasDe(comp).forEach((o, i) => {
      if (!o.net || !lista[i]) return;
      if (push(o.net, lista[i])) n++;
    });
    return n;
  };

  switch (comp.lib) {
    case 'buf':
      return emitir([valor(comp, 0)]) ? { done: true } : null;

    case 'negator':
      return emitir([`std_logic_vector(-signed(${valor(comp, 0)}))`]) ? { done: true } : null;

    case 'const': {
      const v = Number(comp.value) || 0;
      return emitir([literal(v, ancho)]) ? { done: true } : null;
    }
    case 'power':
      return emitir(["'1'"]) ? { done: true } : null;
    case 'ground':
      return emitir(["'0'"]) ? { done: true } : null;

    case 'mux': {
      const selBits = Math.max(1, Number(comp.selBits) || 1);
      const n = 2 ** selBits;
      const sel = valor(comp, n);
      /* Cadena de `when`: el último dato es el `else`, como en VHDL. */
      const trozos = [];
      for (let i = 0; i < n - 1; i++) {
        trozos.push(`${valor(comp, i)} when ${sel} = ${literal(i, selBits)}`);
      }
      trozos.push(valor(comp, n - 1));
      return emitir([trozos.join(' else ')]) ? { done: true } : null;
    }

    case 'decoder': {
      const selBits = Math.max(1, Number(comp.selBits) || 1);
      const n = 2 ** selBits;
      const sel = valor(comp, 0);
      const conEn = !!comp.enable;
      const en = conEn ? valor(comp, 1) : null;
      const lista = [];
      for (let i = 0; i < n; i++) {
        const cond = `${sel} = ${literal(i, selBits)}` + (conEn ? ` and ${en} = '1'` : '');
        lista.push(`'1' when ${cond} else '0'`);
      }
      return emitir(lista) ? { done: true } : null;
    }

    /* La aritmética necesita dos señales de apoyo: el acarreo metido en un
       vector del ancho de los datos (un `std_logic` suelto no se puede
       sumar a un vector sin un `resize` que no admite) y el resultado con
       un bit de más para que el acarreo de salida no se pierda. */
    case 'adder':
    case 'subtractor': {
      const esResta = comp.lib === 'subtractor';
      const a = valor(comp, 0), b = valor(comp, 1);
      const arrastre = valor(comp, 2);
      const ac = ident((esResta ? 'bi_' : 'ci_') + comp.id, used);
      const t = ident((esResta ? 'resta_' : 'suma_') + comp.id, used);
      ayudas.push({
        name: ac,
        decl: `std_logic_vector(${ancho - 1} downto 0)`,
        line: `${ac} <= (0 => ${arrastre}, others => '0');`
      });
      ayudas.push({
        name: t,
        decl: `unsigned(${ancho} downto 0)`,
        line: `${t} <= resize(unsigned(${a}), ${ancho + 1}) ${esResta ? '-' : '+'} ` +
          `resize(unsigned(${b}), ${ancho + 1}) ${esResta ? '-' : '+'} resize(unsigned(${ac}), ${ancho + 1});`
      });
      return emitir([`std_logic_vector(${t}(${ancho - 1} downto 0))`, `${t}(${ancho})`])
        ? { done: true } : null;
    }

    case 'comparator': {
      const a = valor(comp, 0), b = valor(comp, 1);
      const T = comp.signed ? 'signed' : 'unsigned';
      return emitir([
        `'1' when ${T}(${a}) > ${T}(${b}) else '0'`,
        `'1' when ${T}(${a}) = ${T}(${b}) else '0'`,
        `'1' when ${T}(${a}) < ${T}(${b}) else '0'`
      ]) ? { done: true } : null;
    }

    default:
      return null;
  }
}

/** Nombre de fichero recomendado: `circuito.vhd`. */
export function vhdlFileName(name) {
  const base = String(name || 'circuito').trim().replace(/[^A-Za-z0-9_.-]+/g, '-') || 'circuito';
  return /\.vhd$/i.test(base) ? base : base + '.vhd';
}
