/* ============================================================
   De la placa al esquemático (y de ahí a la tabla)
   ------------------------------------------------------------
   El camino de ida ya existía: tabla → circuito → netlist → placa.
   Éste es el de vuelta, el que hace que la placa pueda ser la fuente:
   el usuario monta en el 2D/3D (saca un 7408, lo cablea pata a pata,
   pone interruptores y un LED) y de ahí sale el esquemático con sus
   integrados y sus cables, y de ahí la tabla de verdad.

   Lo que se reconstruye:

     · cada interruptor o pulsador → una entrada A, B, C… (y se le apunta
       el nombre en la placa, que es lo que lee `checkLab`);
     · cada LED → una salida Y0, Y1…;
     · cada integrado → su símbolo, con las mismas patas;
     · cada red de la placa → cables en estrella desde la pata que manda
       (una salida) a cada pata que escucha. `addWire` sólo une salida con
       entrada, así que una red con tres patas son dos cables, no uno.

   Las redes de alimentación no se dibujan: en el esquemático el VCC y el
   GND de un integrado son implícitos.

   Devuelve también `notes`: lo que no se pudo llevar (una red sin nadie
   que la mande, dos salidas peleando, una pata de más…). El llamador
   decide si eso es un aviso o nada.
   ============================================================ */

import { newCircuit, addInput, addOutput, addChipComp, addLib, addWire, pinKind } from '../circuit.js';
import { chipDef } from './engine.js';
import { LIB_DEFS } from '../lib.js';

export const VAR_NAMES = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'];
export const OUT_NAMES = ['Y0', 'Y1', 'Y2', 'Y3', 'Y4', 'Y5', 'Y6'];

/* Unión de patas por cables, igual que hace el motor pero sin simular
   nada: aquí sólo interesa qué patas comparten red. */
function netsOf(lab) {
  const parent = new Map();
  const k = (id, pin) => id + ':' + pin;
  const find = key => {
    let x = key;
    while (parent.get(x) !== x) {
      parent.set(x, parent.get(parent.get(x)));
      x = parent.get(x);
    }
    return x;
  };
  const add = key => { if (!parent.has(key)) parent.set(key, key); };
  const union = (a, b) => {
    add(a); add(b);
    const ra = find(a), rb = find(b);
    if (ra !== rb) parent.set(ra, rb);
  };

  for (const w of lab.wires || []) {
    if (!w || !w.a || !w.b) continue;
    union(k(w.a.comp, w.a.pin), k(w.b.comp, w.b.pin));
  }
  /* Un interruptor cerrado une sus dos patas, como en el motor. */
  for (const c of lab.comps) {
    if (c.kind === 'switch' && c.closed) union(k(c.id, 1), k(c.id, 2));
  }

  const groups = new Map();
  for (const key of parent.keys()) {
    const root = find(key);
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root).push(key);
  }
  return groups;
}

/* Patas de una pieza de la placa que tienen equivalente en el plano.
   Los interruptores y los LED tienen una sola pata útil (la 1): la otra
   es el otro extremo del contacto y en el plano no existe. */
function circuitPinOf(labComp, pin) {
  if (labComp.kind === 'switch' || labComp.kind === 'button') return pin === 1 ? 0 : null;
  if (labComp.kind === 'led') return pin === 1 ? 0 : null;
  /* La pata p de la placa es la pata p−1 del plano: el índice del
     esquemático empieza en 0 y el número de pata del DIP en 1. Vale
     igual para un integrado, para un display y para un módulo, porque
     los tres numeran sus patas en el mismo orden que `libPins`. */
  if (labComp.kind === 'chip' || labComp.kind === 'display' || labComp.kind === 'module') {
    return pin - 1;
  }
  return null;                       /* VCC, GND, reloj… */
}

export function labToCircuit(lab, opts = {}) {
  const vars = opts.varNames || VAR_NAMES;
  const outs = opts.outNames || OUT_NAMES;
  const c = newCircuit();
  const map = new Map();             /* comp de la placa → comp del plano */
  const notes = [];

  /* Reparto del lienzo: entradas a la izquierda, integrados en el medio,
     displays y módulos a su derecha, y las salidas al final. Se cuentan
     ANTES de colocar nada porque las salidas se crean en el paso 2 y
     tienen que caer a la derecha de todo lo demás (antes caían encima
     del display: el 7447 con su visualizador salía con las Y0…Y6
     atravesando la caja del display). */
  const nChips = lab.comps.filter(x => x.kind === 'chip').length;
  const nParts = lab.comps.filter(x => x.kind === 'display' || x.kind === 'module').length;
  const chipX = i => 220 + i * 200;
  const outX = 220 + Math.max(1, nChips + nParts) * 200 + 30;

  /* ---------- 1 · interruptores → entradas ---------- */
  const switches = lab.comps.filter(x => x.kind === 'switch' || x.kind === 'button');
  const usedVars = new Set(switches.map(s => s.name).filter(n => vars.includes(n)));
  let vi = 0;
  for (const sw of switches) {
    let name = vars.includes(sw.name) ? sw.name : null;
    if (!name) {
      while (vi < vars.length && usedVars.has(vars[vi])) vi++;
      name = vars[vi] || null;
      if (name) { usedVars.add(name); vi++; }
    }
    if (!name) { notes.push({ kind: 'tooManyInputs', comp: sw.id }); continue; }
    sw.name = name;                  /* se apunta en la placa: `checkLab` lo lee */
    const comp = addInput(c, name, 40, 70 + (usedVars.size - 1) * 80);
    map.set(sw.id, comp.id);
  }

  /* ---------- 2 · LED → salidas ---------- */
  const leds = lab.comps.filter(x => x.kind === 'led');
  const usedOuts = new Set(leds.map(l => l.name).filter(n => outs.includes(n)));
  let oi = 0;
  for (const led of leds) {
    let name = outs.includes(led.name) ? led.name : null;
    if (!name) {
      while (oi < outs.length && usedOuts.has(outs[oi])) oi++;
      name = outs[oi] || null;
      if (name) { usedOuts.add(name); oi++; }
    }
    if (!name) { notes.push({ kind: 'tooManyOutputs', comp: led.id }); continue; }
    led.name = name;
    const comp = addOutput(c, name, outX, 70 + (usedOuts.size - 1) * 80);
    map.set(led.id, comp.id);
  }

  /* ---------- 2b · display → las siete salidas de segmentos ----------
     Sin ningún LED, el display ES la salida del montaje: sus patas a…g
     son las siete salidas de la tabla, que es exactamente la tabla del
     7447 (BCD → segmentos) que se estudia en clase. El punto decimal se
     queda fuera: siete es el tope de la tabla. */
  const dispOuts = new Map();        /* 'DS1:3' → id de la salida del plano */
  if (!leds.length) {
    const displays = lab.comps.filter(x => x.kind === 'display');
    let k = 0;
    for (const d of displays) {
      for (const p of [1, 2, 3, 4, 5, 6, 7]) {
        const name = outs[k];
        if (!name) { notes.push({ kind: 'tooManyOutputs', comp: d.id }); break; }
        const comp = addOutput(c, name, outX, 70 + k * 80);
        usedOuts.add(name);
        dispOuts.set(d.id + ':' + p, comp.id);
        k++;
      }
    }
  }

  /* ---------- 3 · integrados → símbolos ---------- */
  let ci = 0;
  for (const ch of lab.comps.filter(x => x.kind === 'chip')) {
    if (!chipDef(ch.type)) { notes.push({ kind: 'unknownChip', comp: ch.id, type: ch.type }); continue; }
    const comp = addChipComp(c, ch.type, chipX(ci), 60);
    map.set(ch.id, comp.id);
    /* El símbolo del plano y el integrado de la placa son la misma pieza:
       se dejan enlazados para que `syncChips` no monte una copia. */
    ch.link = comp.id;
    ci++;
  }

  /* ---------- 3b · displays y módulos → piezas del plano ----------
     Un display de la placa es el `segdisp` del plano (ocho patas de
     entrada y el dibujo de un display de verdad), y un módulo —el
     zumbador, la barra de LED, el osciloscopio— es la misma pieza de la
     biblioteca con sus mismos parámetros. Antes se quedaban por el
     camino: el esquemático del 7447 salía sin el display, y sin display
     no había tabla que enseñar. */
  let mi = 0;
  for (const d of lab.comps.filter(x => x.kind === 'display')) {
    const comp = addLib(c, 'segdisp', chipX(nChips + mi), 60,
      { activeLow: d.activeLow !== false });
    if (!comp) { notes.push({ kind: 'unknownPart', comp: d.id, type: 'segdisp' }); continue; }
    map.set(d.id, comp.id);
    d.link = comp.id;
    mi++;
  }
  for (const m of lab.comps.filter(x => x.kind === 'module')) {
    const def = LIB_DEFS[m.lib];
    if (!def || m.lib === 'sub') { notes.push({ kind: 'unknownPart', comp: m.id, type: m.lib }); continue; }
    const params = {};
    for (const p of def.params || []) if (m[p.key] !== undefined) params[p.key] = m[p.key];
    const comp = addLib(c, m.lib, chipX(nChips + mi), 60, params);
    if (!comp) { notes.push({ kind: 'unknownPart', comp: m.id, type: m.lib }); continue; }
    map.set(m.id, comp.id);
    m.link = comp.id;
    mi++;
  }

  /* ---------- 4 · redes → cables ---------- */
  const groups = netsOf(lab);
  for (const [, keys] of groups) {
    const pins = [];
    let power = false;
    for (const key of keys) {
      const [id, pinText] = key.split(':');
      const pin = Number(pinText);
      const labComp = lab.comps.find(x => x.id === id);
      if (!labComp) continue;
      if (labComp.kind === 'vcc' || labComp.kind === 'gnd') { power = true; continue; }
      const compId = map.get(id);
      if (!compId) continue;                     /* módulo o display: no va al plano */
      const cpin = circuitPinOf(labComp, pin);
      if (cpin === null) continue;
      const comp = c.comps.find(x => x.id === compId);
      const kind = pinKind(comp, cpin);
      if (kind === 'none') { power = true; continue; }   /* VCC/GND del integrado */
      pins.push({ compId, pin: cpin, kind });
      /* La pata del display que además es salida de la tabla: se tiende
         otro cable desde el mismo driver hasta la salida. */
      const outId = dispOuts.get(key);
      if (outId) pins.push({ compId: outId, pin: 0, kind: 'in' });
    }
    if (power || pins.length < 2) continue;

    const drivers = pins.filter(p => p.kind === 'out');
    const loads = pins.filter(p => p.kind === 'in');
    if (drivers.length > 1) {
      notes.push({ kind: 'short', pins: drivers });
      continue;                                   /* dos salidas juntas: no se dibuja */
    }
    if (!drivers.length) {
      notes.push({ kind: 'floating', pins });
      continue;                                   /* nadie manda: no hay cable que tender */
    }
    const from = drivers[0];
    for (const to of loads) addWire(c, { comp: from.compId, pin: from.pin }, { comp: to.compId, pin: to.pin });
  }

  return {
    circuit: c,
    notes,
    vars: [...usedVars],
    outs: [...usedOuts],
    chips: ci
  };
}
