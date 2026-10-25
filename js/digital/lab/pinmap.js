/* ============================================================
   Laboratorio digital · migrar montajes al patillaje del datasheet
   ------------------------------------------------------------
   El 24 oct 2026 muchos integrados pasaron a tener las patas donde dice
   su datasheet (`datasheet.js`, `catalog-fixes.js`). Un montaje guardado
   antes tiene sus cables en los números viejos: un cable a la pata 4 de
   un 74LS73 iba a 1K y ahora la 4 es VCC. Si se abriera tal cual, el
   circuito cambiaría de significado sin avisar.

   Aquí se calcula, por NOMBRE de pata, a qué pata nueva va cada pata
   vieja, y se reescriben los cables al abrir. Lo que no tiene
   equivalente en el chip real (p. ej. el CEP del 74196 del 097) se quita
   y se cuenta, para poder decirlo.
   ============================================================ */

export const PINMAP_VERSION = 2;

/* Nombres viejos que el chip real llama de otra manera. */
const ALIAS = {
  '74109': { '1K': '1Kb', '2K': '2Kb' },
  '74113': { '1CLR': '1PRE', '2CLR': '2PRE' },
  '74114': { '1CLK': 'CLK', '2CLK': 'CLK' },
  '74137': { G2A: 'GL', G2B: 'G2' },
  '74155': { '1A': 'A', '2A': 'A', '1B': 'B', '2B': 'B' },
  '74241': { n2G: '2G' },
  '74279': { '1S': '1S1', '3S': '3S1' },
  '74196': { CP: 'CLK1' },
  '74197': { CP: 'CLK1' },
  '74170': {
    WE: 'GW', RA0: 'RA', RA1: 'RB', WA0: 'WA', WA1: 'WB',
    Q0: 'Q1', Q1: 'Q2', Q2: 'Q3', Q3: 'Q4', D0: 'D1', D1: 'D2', D2: 'D3', D3: 'D4'
  },
  '74490': { '1CKA': '1CLK', '2CKA': '2CLK' }
};

/* Chips cuya estructura cambió tanto que los nombres no casan: se
   conservan los números de pata (las salidas siguen en las mismas). */
const KEEP_NUMBERS = new Set(['7451']);

export function buildPinMigration(before, after) {
  const out = {};
  for (const id of Object.keys(after)) {
    const a = before[id], b = after[id];
    if (!a || !b || !a.pinNames || !b.pinNames) continue;
    let same = a.pins === b.pins;
    for (let p = 1; same && p <= a.pins; p++) if (a.pinNames[p] !== b.pinNames[p]) same = false;
    if (same && a.vcc === b.vcc && a.gnd === b.gnd) continue;
    const map = {};
    if (KEEP_NUMBERS.has(id)) {
      for (let p = 1; p <= b.pins; p++) map[p] = p;
    } else {
      const alias = ALIAS[id] || {};
      const pinOf = new Map();
      for (let p = 1; p <= b.pins; p++) {
        const n = b.pinNames[p];
        if (n && n !== 'NC' && !pinOf.has(n)) pinOf.set(n, p);
      }
      for (let p = 1; p <= a.pins; p++) {
        const n = a.pinNames[p];
        const target = alias[n] || n;
        map[p] = n && n !== 'NC' && pinOf.has(target) ? pinOf.get(target) : null;
      }
    }
    out[id] = map;
  }
  return out;
}

/* Reescribe los cables de un laboratorio guardado (patas 1..N).
   Devuelve { moved, dropped }. */
export function migrateLabData(data, migration) {
  const res = { moved: 0, dropped: 0 };
  if (!data || !Array.isArray(data.comps)) return res;
  const typeOf = new Map(data.comps.filter(c => c && c.kind === 'chip').map(c => [c.id, c.type]));
  const keep = [];
  for (const w of data.wires || []) {
    let ok = true;
    for (const end of [w.a, w.b]) {
      const map = end && migration[typeOf.get(end.comp)];
      if (!map) continue;
      const np = map[end.pin];
      if (np === null || np === undefined) { ok = false; break; }
      if (np !== end.pin) { end.pin = np; res.moved++; }
    }
    if (ok) keep.push(w); else res.dropped++;
  }
  data.wires = keep;
  return res;
}

/* Lo mismo para el esquemático: ahí la pata de un integrado es un ÍNDICE
   (pata − 1). */
export function migrateCircuitData(data, migration) {
  const res = { moved: 0, dropped: 0 };
  if (!data || !Array.isArray(data.comps)) return res;
  const typeOf = new Map(data.comps.filter(c => c && c.kind === 'chip').map(c => [c.id, c.chip]));
  const keep = [];
  for (const w of data.wires || []) {
    let ok = true;
    for (const end of [w.a, w.b]) {
      const map = end && migration[typeOf.get(end.comp)];
      if (!map) continue;
      const np = map[end.pin + 1];
      if (np === null || np === undefined) { ok = false; break; }
      if (np !== end.pin + 1) { end.pin = np - 1; res.moved++; }
    }
    if (ok) keep.push(w); else res.dropped++;
  }
  data.wires = keep;
  return res;
}
