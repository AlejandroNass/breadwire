/* ============================================================
   Validador de lo que propone el asistente · plan 04 · B-04
   ============================================================
   El modelo de lenguaje SOLO devuelve un JSON pequeño con su
   intención (una tabla de verdad, una expresión, un netlist, una
   lista de cambios…). Antes de que breadwire construya nada, aquí se
   comprueba que ese JSON tiene sentido: que las piezas existen en el
   catálogo, que cada pieza trae exactamente sus patas, que las redes
   unen al menos dos patas, que hay alimentación, que los valores se
   entienden y que nada es peligroso.

   Los errores se escriben PARA EL MODELO (en inglés, concretos, con la
   ruta del campo): vuelven a él en el bucle de corrección (`run.js`)
   para que arregle exactamente eso.

   Módulo puro, sin DOM. Lo prueba `tests/bot.test.js`.
   ============================================================ */

export const INTENTS = ['digital_table', 'digital_expr', 'analog', 'arduino', 'edit', 'explain', 'refuse'];
export const MODES = ['sop', 'pos', 'nand', 'nor'];
export const MAX_INPUTS = 6;
export const MAX_OUTPUTS = 4;
export const MAX_COMPONENTS = 40;
export const MAX_SKETCH = 12000;
/* Por encima de esto, un circuito de protoboard deja de ser seguro. */
export const MAX_SAFE_DC = 60;
export const MAX_SAFE_AC = 50;

/* Patas que se pueden dejar sin conectar (las demás, todas). */
const OPTIONAL = {
  lm311: ['BAL', 'STRB'],
  lm358: ['IN2+', 'IN2-', 'OUT2'],
  display: ['A', 'K'],
  pushbutton: ['1b', '2b'],
  potentiometer: ['W', 'B'],
  acs712: ['OUT', 'IP-']
};
/* Patas unidas por dentro: o van a la misma red o solo se escribe una. */
const INTERNAL = { pushbutton: [['1a', '1b'], ['2a', '2b']], acs712: [['IP+', 'IP-']] };
/* El Arduino trae muchas patas: se escriben solo las que se usan. */
const SUBSET = new Set(['mcu']);
const POWER = new Set(['battery', 'vsource', 'vsource_ac', 'mcu', 'isource', 'isource_ac']);

const LED_COLORS = {
  rojo: 'rojo', red: 'rojo', verde: 'verde', green: 'verde', amarillo: 'amarillo', yellow: 'amarillo',
  naranja: 'naranja', orange: 'naranja', ambar: 'naranja', amber: 'naranja', azul: 'azul', blue: 'azul',
  blanco: 'blanco', white: 'blanco'
};
export function ledColor(c) { return LED_COLORS[String(c || '').toLowerCase()] || null; }

/* Unidad que se espera en `value` según el tipo. */
const UNIT = {
  resistor: 'Ω', potentiometer: 'Ω', thermistor: 'Ω',
  capacitor: 'F', capacitor_el: 'F', inductor: 'H',
  battery: 'V', vsource: 'V', vsource_ac: 'V', zener: 'V',
  isource: 'A', isource_ac: 'A'
};

/* ------------------------------------------------------------
   parseValue('4.7k') → 4700 · ('4k7') → 4700 · ('10uF') → 1e-5
   ('9V') → 9 · ('100n') → 1e-7. null si no se entiende.
   ------------------------------------------------------------ */
const SUFFIX = { p: 1e-12, n: 1e-9, u: 1e-6, 'µ': 1e-6, m: 1e-3, k: 1e3, K: 1e3, M: 1e6, G: 1e9 };
export function parseValue(raw) {
  if (raw == null) return null;
  if (typeof raw === 'number') return isFinite(raw) ? raw : null;
  let s = String(raw).trim().replace(/\s+/g, '').replace(',', '.');
  if (!s) return null;
  s = s.replace(/(ohms?|Ω|F|H|V|A|Hz)$/i, '');
  if (/^meg/i.test(s.slice(-3))) s = s.slice(0, -3) + 'M';
  /* 4R7 → 4.7 Ω; «220R» → 220 */
  let r = /^(\d+)[Rr](\d+)$/.exec(s);
  if (r) return Number(r[1] + '.' + r[2]);
  s = s.replace(/[Rr]$/, '');
  /* 4k7 → 4.7k */
  let m = /^(\d+)([pnuµmkKMG])(\d+)$/.exec(s);
  if (m) return Number(m[1] + '.' + m[3]) * SUFFIX[m[2]];
  m = /^([-+]?\d*\.?\d+(?:e[-+]?\d+)?)([pnuµmkKMG]?)$/i.exec(s);
  if (!m) return null;
  /* «m» en minúscula es mili; una «M» es mega. */
  const k = m[2] ? SUFFIX[m[2]] : 1;
  const v = Number(m[1]) * k;
  return isFinite(v) ? v : null;
}

const isObj = x => x && typeof x === 'object' && !Array.isArray(x);
const REF_RE = /^[A-Za-z][A-Za-z0-9_]{0,11}$/;
const NET_RE = /^[A-Za-z0-9_+\-]{1,24}$/;

/* ------------------------------------------------------------
   validate(json, catalog, opts) → { ok, errors: [{ path, message }] }
   opts.context.netlist: el circuito actual (para `edit`).
   ------------------------------------------------------------ */
export function validate(json, catalog, opts = {}) {
  const errors = [];
  const err = (p, message) => errors.push({ path: p, message });

  if (!isObj(json)) {
    err('', 'The answer must be a single JSON object.');
    return { ok: false, errors };
  }
  if (!INTENTS.includes(json.intent)) err('intent', `intent must be one of ${INTENTS.join(', ')}; got ${JSON.stringify(json.intent)}.`);
  if (typeof json.title !== 'string' || !json.title.trim()) err('title', 'title is required (a short name, max 80 characters).');
  else if (json.title.length > 80) err('title', 'title is longer than 80 characters.');
  if (typeof json.explanation !== 'string' || !json.explanation.trim()) err('explanation', 'explanation is required.');
  else if (json.explanation.length > 1200) err('explanation', 'explanation is longer than 1200 characters.');
  if (errors.length) return { ok: false, errors };

  switch (json.intent) {
    case 'digital_table': checkTable(json, err); break;
    case 'digital_expr': checkExpr(json, err); break;
    case 'analog': checkComponents(json.components, catalog, err, { arduino: false }); break;
    case 'arduino':
      checkComponents(json.components, catalog, err, { arduino: true });
      if (typeof json.sketch !== 'string' || !json.sketch.trim()) err('sketch', 'intent arduino needs the Arduino sketch in "sketch".');
      else if (json.sketch.length > MAX_SKETCH) err('sketch', `sketch is longer than ${MAX_SKETCH} characters.`);
      else if (opts.compile) {
        let res = null;
        try { res = opts.compile(json.sketch); } catch (e) { res = { ok: false, errors: [{ line: 0, col: 0, msg: String(e && e.message) }] }; }
        if (res && !res.ok) {
          for (const e of (res.errors || []).slice(0, 3)) {
            err('sketch', `compile error at line ${e.line || '?'}, column ${e.col || '?'}: ${e.text || e.msg || e.message || e.code || 'error'}`);
          }
        }
      }
      break;
    case 'edit': checkChanges(json, catalog, err, opts); break;
    default: break; /* explain, refuse: solo texto */
  }
  return { ok: errors.length === 0, errors };
}

function checkTable(json, err) {
  const t = json.table;
  if (!isObj(t)) { err('table', 'intent digital_table needs "table" with inputs, outputs and rows.'); return; }
  const ins = t.inputs, outs = t.outputs;
  if (!Array.isArray(ins) || ins.length < 1 || ins.length > MAX_INPUTS) err('table.inputs', `inputs must be 1 to ${MAX_INPUTS} names.`);
  if (!Array.isArray(outs) || outs.length < 1 || outs.length > MAX_OUTPUTS) err('table.outputs', `outputs must be 1 to ${MAX_OUTPUTS} names.`);
  if (!Array.isArray(ins) || !Array.isArray(outs)) return;
  const names = [...ins, ...outs].map(String);
  if (new Set(names).size !== names.length) err('table', 'input and output names must be unique.');
  if (names.some(n => !/^[A-Za-z][A-Za-z0-9_]{0,7}$/.test(n))) err('table', 'names must be short identifiers (letters, digits, _; max 8).');
  const rows = t.rows;
  const want = 1 << ins.length;
  if (!Array.isArray(rows)) { err('table.rows', `rows must be an array of ${want} rows.`); return; }
  if (rows.length !== want) err('table.rows', `with ${ins.length} inputs there must be exactly ${want} rows (binary order, first input is the MSB); got ${rows.length}.`);
  rows.forEach((r, i) => {
    if (!Array.isArray(r) || r.length !== outs.length) {
      err(`table.rows[${i}]`, `each row has one cell per output (${outs.length}); row ${i} has ${Array.isArray(r) ? r.length : 'no array'}.`);
      return;
    }
    r.forEach((v, j) => {
      if (!(v === 0 || v === 1 || v === 'x' || v === 'X')) err(`table.rows[${i}][${j}]`, `cells are 0, 1 or "x"; got ${JSON.stringify(v)}.`);
    });
  });
  if (json.mode != null && !MODES.includes(json.mode)) err('mode', `mode must be one of ${MODES.join(', ')}.`);
}

function checkExpr(json, err) {
  if (typeof json.expression !== 'string' || !json.expression.trim()) { err('expression', 'intent digital_expr needs "expression".'); return; }
  if (json.expression.length > 200) err('expression', 'expression is longer than 200 characters.');
  const vars = new Set((json.expression.match(/[A-Za-z]/g) || []).map(c => c.toUpperCase()));
  for (const v of vars) if (!'ABCDEF'.includes(v)) err('expression', `use only the variables A, B, C, D, E, F; found ${v}.`);
  if (json.mode != null && !MODES.includes(json.mode)) err('mode', `mode must be one of ${MODES.join(', ')}.`);
}

/* Las patas y redes de una lista de componentes. Devuelve el netlist
   ya normalizado si no hay errores. */
export function checkComponents(list, catalog, err, opts = {}) {
  const types = (catalog && catalog.types) || {};
  if (!Array.isArray(list) || !list.length) { err('components', 'components must be a non-empty array.'); return null; }
  if (list.length > MAX_COMPONENTS) err('components', `at most ${MAX_COMPONENTS} components.`);
  const refs = new Set();
  const netPins = new Map();
  let power = false;
  list.forEach((c, i) => {
    const at = `components[${i}]`;
    if (!isObj(c)) { err(at, 'each component is an object {ref, type, pins}.'); return; }
    const who = c.ref ? `${at} (${c.ref})` : at;
    if (typeof c.ref !== 'string' || !REF_RE.test(c.ref)) err(at + '.ref', `ref must look like R1, D2, U1; got ${JSON.stringify(c.ref)}.`);
    else if (refs.has(c.ref.toUpperCase())) err(at + '.ref', `ref ${c.ref} is repeated.`);
    else refs.add(c.ref.toUpperCase());
    const def = types[c.type];
    if (!def) { err(at + '.type', `unknown type ${JSON.stringify(c.type)}; use only types from the catalog.`); return; }
    if (POWER.has(c.type)) power = true;
    if (!isObj(c.pins)) { err(at + '.pins', `pins must be an object {pin: net}; the type ${c.type} has pins ${def.pins.join(', ')}.`); return; }
    const given = Object.keys(c.pins);
    const unknown = given.filter(p => !def.pins.includes(p));
    if (unknown.length) err(at + '.pins', `${who}: the type ${c.type} has pins ${def.pins.join(', ')}; got ${unknown.join(', ')}.`);
    if (!SUBSET.has(c.type)) {
      const optional = new Set(OPTIONAL[c.type] || []);
      const missing = def.pins.filter(p => !(p in c.pins) && !optional.has(p));
      if (missing.length) err(at + '.pins', `${who}: missing pins ${missing.join(', ')} (the type ${c.type} has pins ${def.pins.join(', ')}).`);
    } else if (!given.length) err(at + '.pins', `${who}: connect at least one pin.`);
    for (const [a, b] of INTERNAL[c.type] || []) {
      if (c.pins[a] && c.pins[b] && c.pins[a] !== c.pins[b]) {
        err(at + '.pins', `${who}: pins ${a} and ${b} are joined inside the part, so they must be on the same net (or give only ${a}).`);
      }
    }
    for (const [p, n] of Object.entries(c.pins)) {
      if (!def.pins.includes(p)) continue;
      if (typeof n !== 'string' || !NET_RE.test(n)) { err(`${at}.pins.${p}`, `${who}: net names are short words like VCC, GND, N1; got ${JSON.stringify(n)}.`); continue; }
      if (!netPins.has(n)) netPins.set(n, []);
      netPins.get(n).push(`${c.ref}.${p}`);
    }
    /* Valores. */
    const unit = UNIT[c.type];
    if (c.value != null && c.value !== '' && unit) {
      const v = parseValue(c.value);
      if (v == null || v < 0) err(at + '.value', `${who}: value ${JSON.stringify(c.value)} is not understood; write it like 470, 4.7k, 10u, 9V.`);
      else if ((c.type === 'vsource' || c.type === 'battery') && v > MAX_SAFE_DC) err(at + '.value', `${who}: ${v} V is not safe on a breadboard; stay at or below ${MAX_SAFE_DC} V.`);
      else if (c.type === 'vsource_ac' && v > MAX_SAFE_AC) err(at + '.value', `${who}: mains or high AC voltage (${v} V) is not allowed; use at most ${MAX_SAFE_AC} V.`);
    }
    if (c.type === 'led' && c.color != null && !ledColor(c.color)) err(at + '.color', `${who}: color must be red, green, yellow, orange, blue or white.`);
  });
  for (const [n, pins] of netPins) {
    if (pins.length < 2) err('nets.' + n, `net ${n} connects only ${pins[0]}; every net needs at least two pins (or leave that pin out if the type allows it).`);
  }
  if (!power) err('components', 'there is no power source (battery, vsource or mcu).');
  if (opts.arduino && !list.some(c => c && c.type === 'mcu')) err('components', 'intent arduino needs one component of type mcu.');
  return netPins;
}

function checkChanges(json, catalog, err, opts) {
  const ch = json.changes;
  if (!Array.isArray(ch) || !ch.length) { err('changes', 'intent edit needs a non-empty "changes" list.'); return; }
  const base = opts.context && opts.context.netlist;
  if (!base || !Array.isArray(base.components)) { err('changes', 'there is no current circuit to edit; answer with intent analog instead.'); return; }
  let next = null;
  try { next = applyChanges(base, ch, catalog); } catch (e) { err('changes', String(e && e.message)); return; }
  checkComponents(next.components, catalog, (p, m) => err('result.' + p, m), {});
}

/* ------------------------------------------------------------
   Netlist normalizado: { components: [{ref,type,pins,value?,color?}], nets }
   ------------------------------------------------------------ */
export function toNetlist(components) {
  const comps = components.map(c => {
    const o = { ref: c.ref, type: c.type, pins: { ...c.pins } };
    if (c.value != null && c.value !== '') o.value = String(c.value);
    if (c.type === 'led') o.color = ledColor(c.color) || 'rojo';
    return o;
  });
  const nets = {};
  for (const c of comps) for (const [p, n] of Object.entries(c.pins)) if (n) (nets[n] = nets[n] || []).push(`${c.ref}.${p}`);
  return { components: comps, nets };
}

/* Aplica la lista de cambios de `edit` a un netlist (sin tocarlo). */
export function applyChanges(netlist, changes, catalog) {
  const types = (catalog && catalog.types) || {};
  const comps = netlist.components.map(c => ({ ...c, pins: { ...(c.pins || {}) } }));
  const find = ref => comps.find(c => String(c.ref).toUpperCase() === String(ref || '').toUpperCase());
  changes.forEach((c, i) => {
    const at = `changes[${i}]`;
    if (!isObj(c)) throw new Error(`${at}: each change is an object with "op".`);
    switch (c.op) {
      case 'add':
        if (!c.ref || !c.type || !isObj(c.pins)) throw new Error(`${at}: add needs ref, type and pins.`);
        if (find(c.ref)) throw new Error(`${at}: ${c.ref} already exists.`);
        if (!types[c.type]) throw new Error(`${at}: unknown type ${c.type}.`);
        comps.push({ ref: c.ref, type: c.type, pins: { ...c.pins }, ...(c.value != null ? { value: c.value } : {}), ...(c.color ? { color: c.color } : {}) });
        break;
      case 'remove': {
        const k = comps.indexOf(find(c.ref));
        if (k < 0) throw new Error(`${at}: there is no ${c.ref} to remove.`);
        comps.splice(k, 1);
        break;
      }
      case 'set_value': {
        const x = find(c.ref);
        if (!x) throw new Error(`${at}: there is no ${c.ref}.`);
        if (c.value == null) throw new Error(`${at}: set_value needs value.`);
        x.value = String(c.value);
        break;
      }
      case 'connect': {
        const x = find(c.ref);
        if (!x) throw new Error(`${at}: there is no ${c.ref}.`);
        if (!c.pin || !c.net) throw new Error(`${at}: connect needs pin and net.`);
        x.pins[c.pin] = c.net;
        break;
      }
      case 'disconnect': {
        const x = find(c.ref);
        if (!x) throw new Error(`${at}: there is no ${c.ref}.`);
        delete x.pins[c.pin];
        break;
      }
      default:
        throw new Error(`${at}: op must be add, remove, set_value, connect or disconnect.`);
    }
  });
  return toNetlist(comps.map(c => ({ ...c, pins: Object.fromEntries(Object.entries(c.pins).filter(([, n]) => n)) })));
}

/* Tabla del modelo → celdas de js/digital/table.js (0, 1 o 'x'). */
export function tableToCells(table) {
  return table.rows.map(r => r.map(v => (v === 'x' || v === 'X' ? 'x' : v ? 1 : 0)));
}
