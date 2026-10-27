/* ============================================================
   Retos con corrección automática · plan 06 · N-01
   ------------------------------------------------------------
   Un reto es un enunciado y una solución escondida. La solución
   puede ser:

     · una TABLA de verdad (`type:'table'`), que es como breadwire
       guarda la función de un circuito digital;
     · un NETLIST normalizado (`type:'netlist'`), para los analógicos.

   Este módulo NO pinta nada: compara el proyecto del alumno con la
   solución y devuelve fallos con fila y columna, para que la interfaz
   pueda decir «fila 3: esperaba 1 y hay 0» en vez de un simple «mal».
   La venta del reto es esa: nadie más corrige un montaje.

   Reglas de la comparación de tablas:
   - Las filas van en orden binario y la primera variable es la más
     significativa, igual que en `js/digital/table.js`.
   - Se compara salida a salida. Una tabla con las dimensiones
     cambiadas no se puntúa a medias: se declara el fallo de tamaño.
   - `score` es la fracción de celdas correctas (0…1) y sirve para
     dar una pista, no para aprobar: `ok` exige TODAS.

   El netlist se compara por forma, no por nombres: las piezas se
   agrupan por tipo/valor/color y las redes por las patas que unen.
   Renombrar R1 a R9 no cambia la solución.
   ============================================================ */

import { applyProject, isProject, migrateProject } from './project-model.js';

export const CHALLENGE_URL = 'ejemplos/retos/index.json';
export const DONE_KEY = 'wireboard.challenge.done.v1';
export const HASH_KEY = 'reto';

export function isChallenge(ch) {
  return !!(ch && typeof ch.id === 'string' && ch.id
    && ch.title && ch.statement
    && ch.check && (ch.check.type === 'table' || ch.check.type === 'netlist'));
}

export function challengeKind(ch) {
  if (ch && ch.kind === 'analog') return 'analog';
  if (ch && ch.check && ch.check.type === 'netlist') return 'analog';
  return 'digital';
}

/* `#reto=xor-2` (también vale `#algo&reto=xor-2`). */
export function challengeIdFromHash(hash) {
  const raw = String(hash == null ? (typeof location !== 'undefined' ? location.hash : '') : hash);
  const m = raw.match(new RegExp('(?:^#|&)' + HASH_KEY + '=([^&]+)'));
  if (!m) return '';
  try { return decodeURIComponent(m[1]); } catch (_) { return m[1]; }
}

export function challengeFromData(data, id) {
  const items = data && Array.isArray(data.items) ? data.items : [];
  return items.filter(isChallenge).find(ch => ch.id === id) || null;
}

/* Proyecto de arranque: una tabla vacía con las dimensiones del reto.
   El alumno no empieza de cero: empieza con el marco correcto. */
export function starterProject(ch) {
  if (!isChallenge(ch)) throw new Error('El reto no es válido.');
  const kind = challengeKind(ch);
  if (kind === 'analog') {
    const p = migrateProject(ch.starter);
    if (!isProject(p)) throw new Error('El reto no trae un circuito de arranque.');
    return p;
  }
  const nVars = Number(ch.check.nVars);
  const nOuts = Number(ch.check.nOuts);
  if (!(nVars > 0 && nVars <= 9 && nOuts > 0 && nOuts <= 7)) {
    throw new Error('El reto tiene dimensiones fuera de rango.');
  }
  const cells = Array.from({ length: 2 ** nVars }, () => Array(nOuts).fill(0));
  return {
    app: 'breadwire', format: 1, kind: 'digital',
    title: (ch.title && (ch.title.es || ch.title.en)) || ch.id,
    digital: { table: { v: 1, nVars, nOuts, impl: 'sop', cells, exprs: [] } }
  };
}

export function pageFor(ch) {
  return challengeKind(ch) === 'analog' ? 'index.html' : 'digital.html';
}

/* Abre un reto: escribe su proyecto de arranque y navega al entorno.
   Devuelve `{ project, href }` si `opts.navigate === false`, que es lo
   que usan las pruebas para no mover una pestaña de verdad. */
export function startChallenge(ch, opts = {}) {
  const project = opts.project || starterProject(ch);
  const out = applyProject(project, opts);
  if (!out.ok) throw new Error(out.error || 'No se pudo abrir el reto.');
  const href = (opts.base || pageFor(ch)) + '#' + HASH_KEY + '=' + encodeURIComponent(ch.id);
  if (opts.navigate !== false && typeof location !== 'undefined') location.href = href;
  return { project, href };
}

/* ------------------------------------------------------------
   Comparación
   ------------------------------------------------------------ */
function result() { return { ok: false, score: 0, faults: [] }; }

export function checkChallenge(project, ch) {
  const out = result();
  if (!isChallenge(ch)) { out.faults.push({ code: 'BAD_CHALLENGE' }); return out; }
  const kind = challengeKind(ch);
  const p = project && project[kind] ? project : migrateProject(project);
  const body = (p && p[kind]) || p || {};
  return ch.check.type === 'table' ? checkTable(body.table, ch.check) : checkNetlist(body, ch.check);
}

function checkTable(table, want) {
  const out = result();
  if (!table || !Array.isArray(table.cells)) {
    out.faults.push({ code: 'NO_TABLE' });
    return out;
  }
  const nVars = Number(want.nVars);
  const nOuts = Number(want.nOuts);
  if (Number(table.nVars) !== nVars) {
    out.faults.push({ code: 'N_VARS', got: table.nVars, want: nVars });
    return out;
  }
  if (Number(table.nOuts) !== nOuts) {
    out.faults.push({ code: 'N_OUTS', got: table.nOuts, want: nOuts });
    return out;
  }
  const expected = want.cells || [];
  if (table.cells.length !== expected.length) {
    out.faults.push({ code: 'ROWS', got: table.cells.length, want: expected.length });
    return out;
  }
  let total = 0;
  let good = 0;
  for (let r = 0; r < expected.length; r++) {
    const row = table.cells[r] || [];
    for (let c = 0; c < nOuts; c++) {
      total++;
      const got = row[c] === 1 ? 1 : 0;
      const expect = expected[r][c] === 1 ? 1 : 0;
      if (got === expect) good++;
      else out.faults.push({ code: 'CELL', row: r, col: c, got, want: expect });
    }
  }
  out.score = total ? good / total : 0;
  out.ok = out.faults.length === 0;
  return out;
}

/* ---------------- netlist ---------------- */
const norm = v => String(v == null ? '' : v).trim().toLowerCase();

function componentKey(c) {
  if (!c || !c.type) return '';
  return [norm(c.type), norm(c.value), norm(c.color)].filter(Boolean).join('|');
}

function countBy(list) {
  const m = new Map();
  for (const k of list) if (k) m.set(k, (m.get(k) || 0) + 1);
  return m;
}

function multisetDiff(want, got) {
  const w = countBy(want);
  const g = countBy(got);
  const missing = [];
  const extra = [];
  for (const [k, n] of w) {
    const d = n - (g.get(k) || 0);
    for (let i = 0; i < d; i++) missing.push(k);
  }
  for (const [k, n] of g) {
    const d = n - (w.get(k) || 0);
    for (let i = 0; i < d; i++) extra.push(k);
  }
  return { missing, extra };
}

/* Cada red se representa por las patas que une, con el TIPO de pieza en
   vez de su referencia: así `R1` y `R9` son la misma solución. */
function netSignatures(netlist) {
  const comps = Array.isArray(netlist.components) ? netlist.components : [];
  const byRef = new Map(comps.map(c => [c.ref, c]));
  const label = pin => {
    const s = String(pin);
    const i = s.lastIndexOf('.');
    if (i < 0) return s;
    const ref = s.slice(0, i);
    const p = s.slice(i + 1);
    const c = byRef.get(ref);
    return (c && c.type ? c.type : ref) + ':' + p;
  };
  let nets = [];
  if (netlist.nets && typeof netlist.nets === 'object' && !Array.isArray(netlist.nets)) {
    nets = Object.keys(netlist.nets).map(name => (netlist.nets[name] || []).map(label));
  } else {
    const map = new Map();
    for (const c of comps) {
      for (const [pin, net] of Object.entries(c.pins || {})) {
        if (!map.has(net)) map.set(net, []);
        map.get(net).push((c.type || c.ref) + ':' + pin);
      }
    }
    nets = [...map.values()];
  }
  return nets.map(pins => pins.slice().sort().join('+')).sort();
}

function checkNetlist(project, want) {
  const out = result();
  const netlist = project && project.netlist ? project.netlist : project;
  if (!netlist || !Array.isArray(netlist.components)) {
    out.faults.push({ code: 'NO_NETLIST' });
    return out;
  }
  const wantComps = (want.components || []).map(c => (c.type ? componentKey(c) : norm(c)));
  const gotComps = netlist.components.map(componentKey).filter(Boolean);
  const comps = multisetDiff(wantComps, gotComps);
  if (comps.missing.length || comps.extra.length) {
    out.faults.push({ code: 'COMPONENTS', missing: comps.missing, extra: comps.extra });
  }
  if (Array.isArray(want.nets)) {
    const wantNets = want.nets.map(n => (Array.isArray(n) ? n.map(norm).slice().sort().join('+') : norm(n))).sort();
    const gotNets = netSignatures(netlist);
    const nets = multisetDiff(wantNets, gotNets);
    if (nets.missing.length || nets.extra.length) {
      out.faults.push({ code: 'NETS', missing: nets.missing, extra: nets.extra });
    }
  }
  out.ok = out.faults.length === 0;
  out.score = out.ok ? 1 : 0;
  return out;
}

/* ------------------------------------------------------------
   Cargar y recordar
   ------------------------------------------------------------ */
export async function loadChallenges(fetcher) {
  const f = fetcher || (typeof fetch === 'function' ? fetch : null);
  if (!f) throw new Error('No hay fetch para cargar los retos.');
  const res = await f(CHALLENGE_URL, { cache: 'no-cache' });
  if (!res || !res.ok) throw new Error('No se pudieron cargar los retos (HTTP ' + (res && res.status) + ').');
  const data = await res.json();
  return {
    items: (data && Array.isArray(data.items) ? data.items : []).filter(isChallenge),
    error: null
  };
}

export function completedChallenges(storage) {
  try {
    const st = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
    const raw = st && st.getItem(DONE_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch (_) { return []; }
}

export function markChallengeDone(id, storage) {
  try {
    const st = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!st || !id) return false;
    const list = completedChallenges(st);
    if (list.indexOf(id) === -1) list.push(id);
    st.setItem(DONE_KEY, JSON.stringify(list.slice(-100)));
    return true;
  } catch (_) { return false; }
}
