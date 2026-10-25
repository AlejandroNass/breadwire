/* ============================================================
   Proyecto guiado · plan 03 §S2
   ============================================================
   De cualquier circuito (hecho a mano o, más adelante, por el chatbot)
   saca sin IA lo que trae una guía de montaje de verdad:
     1. las piezas (la lista de materiales de `bom.js`),
     2. la tabla de patas de cada integrado (pata → nombre → red → con
        qué se une),
     3. los pasos de montaje en lenguaje natural,
     4. el código del micro, si lo hay,
   y una ficha con NIVEL y TIEMPO ESTIMADO (≈ 2 min por pieza + 1 min
   por conexión), como las tarjetas de los proyectos de la comunidad.

   Módulo puro: devuelve datos y, aparte, una página HTML imprimible
   (`sheetHtml`) que el panel abre en una pestaña nueva.
   ============================================================ */

import { refOrder } from './erc.js';

/* Numeración física de las patas de cada integrado: la del datasheet,
   que es la que se busca en la placa. */
export const PIN_NUMBERS = {
  lm358: ['OUT1', 'IN1-', 'IN1+', 'GND', 'IN2+', 'IN2-', 'OUT2', 'VCC'],
  lm311: ['GND', 'IN+', 'IN-', 'VCC-', 'BAL', 'STRB', 'OUT', 'VCC+'],
  opamp: [null, 'IN-', 'IN+', 'VCC-', null, 'OUT', 'VCC+', null],
  regulator: ['IN', 'GND', 'OUT'],
  display: ['VSS', 'VDD', 'V0', 'RS', null, 'E', null, null, null, null, 'D4', 'D5', 'D6', 'D7', 'A', 'K']
};

const IC_TYPES = new Set(['lm358', 'lm311', 'opamp', 'regulator', 'acs712', 'display', 'mcu', 'npn', 'pnp', 'transistor']);
const ADVANCED = new Set(['mcu', 'display', 'acs712', 'transformer']);
const SOURCES = new Set(['battery', 'vsource', 'isource', 'vsource_ac', 'isource_ac']);

function fill(text, vars) {
  return vars ? String(text).replace(/\{(\w+)\}/g, (m, k) => (vars[k] === undefined ? m : String(vars[k]))) : String(text);
}

/* ---------- nivel y tiempo ---------- */
export function levelOf(netlist) {
  const comps = (netlist && netlist.components) || [];
  const n = comps.length;
  const types = new Set(comps.map(c => c.type));
  const hasIc = [...types].some(t => IC_TYPES.has(t));
  if ([...types].some(t => ADVANCED.has(t)) || n > 15) return 'advanced';
  if (hasIc || n > 6) return 'intermediate';
  return 'beginner';
}

/* Conexiones = patas que hay que pinchar en una red con alguien más. */
export function connectionCount(netlist) {
  let k = 0;
  for (const list of Object.values((netlist && netlist.nets) || {})) if (list.length >= 2) k += list.length;
  return k;
}

export function minutesOf(netlist) {
  const parts = ((netlist && netlist.components) || []).length;
  const raw = parts * 2 + connectionCount(netlist);
  return Math.max(5, Math.ceil(raw / 5) * 5);
}

/* ---------- tabla de patas ---------- */
/* Para cada integrado, transistor o placa: una fila por pata usada (o
   por todas, en los integrados de 8 patas). */
export function pinTable(netlist) {
  const comps = ((netlist && netlist.components) || []).filter(c => IC_TYPES.has(c.type));
  const nets = (netlist && netlist.nets) || {};
  const out = [];
  for (const c of comps.sort((a, b) => refOrder(a.ref, b.ref))) {
    let order;
    if (PIN_NUMBERS[c.type]) order = PIN_NUMBERS[c.type];
    else if (c.type === 'npn' || c.type === 'pnp' || c.type === 'transistor') order = Array.isArray(c.pinout) ? c.pinout : ['E', 'B', 'C'];
    else order = Object.keys(c.pins || {});
    const rows = [];
    order.forEach((name, i) => {
      if (!name) return;
      const net = c.pins ? c.pins[name] : null;
      /* En el Arduino solo interesan las patas que se usan. */
      if (c.type === 'mcu' && !net) return;
      const others = net ? (nets[net] || []).filter(s => s !== c.ref + '.' + name).sort(refOrder) : [];
      /* Placas y módulos se rotulan por nombre en su conector. */
      const byName = c.type === 'mcu' || c.type === 'acs712';
      rows.push({ n: byName ? name : i + 1, name, net: net || null, to: others });
    });
    out.push({ ref: c.ref, type: c.type, rows });
  }
  return out;
}

/* ---------- pasos ---------- */
/* Pasos en lenguaje natural. Orden de taller: integrados primero (a
   caballo de la ranura central), luego el resto de piezas, después los
   cables y LA ALIMENTACIÓN AL FINAL: con la pila conectada, un error de
   montaje ya quema algo. `opts.label(text, vars)` traduce. */
export function assemblySteps(netlist, opts = {}) {
  const L = opts.label || fill;
  const name = opts.name || (t => t);
  const value = opts.value || (() => '');
  const comps = ((netlist && netlist.components) || []).slice().sort((a, b) => refOrder(a.ref, b.ref));
  const nets = (netlist && netlist.nets) || {};
  const steps = [];
  const desc = c => {
    const v = value(c);
    return v ? `${c.ref} (${L(name(c.type))} ${v})` : `${c.ref} (${L(name(c.type))})`;
  };

  steps.push(L('Reúne las piezas de la lista de materiales y comprueba los valores antes de empezar.'));

  const ics = comps.filter(c => ['lm358', 'lm311', 'opamp'].includes(c.type));
  for (const c of ics) {
    steps.push(L('Coloca {part} a caballo de la ranura central, con la muesca (pata 1) a la izquierda.', { part: desc(c) }));
  }
  for (const c of comps) {
    if (ics.includes(c) || SOURCES.has(c.type)) continue;
    let tip = '';
    if (c.type === 'led') tip = L('La pata larga (ánodo) va hacia {net}.', { net: (c.pins && c.pins.A) || '—' });
    else if (c.type === 'capacitor_el') tip = L('El + (pata larga) va hacia {net}; la franja marca el −.', { net: (c.pins && c.pins['+']) || '—' });
    else if (c.type === 'diode' || c.type === 'zener') tip = L('La franja (cátodo) va hacia {net}.', { net: (c.pins && c.pins.K) || '—' });
    else if (c.type === 'npn' || c.type === 'pnp' || c.type === 'transistor') {
      tip = L('Con la cara plana hacia ti, las patas son {pins} de izquierda a derecha.', { pins: (Array.isArray(c.pinout) ? c.pinout : ['E', 'B', 'C']).join('-') });
    } else if (c.type === 'regulator') tip = L('Con las letras hacia ti: IN, GND y OUT de izquierda a derecha.');
    steps.push(L('Coloca {part}.', { part: desc(c) }) + (tip ? ' ' + tip : ''));
  }

  /* Cables: una frase por red. Las redes de alimentación las últimas,
     junto a la fuente. */
  const srcNets = new Set();
  for (const c of comps) if (SOURCES.has(c.type)) for (const n of Object.values(c.pins || {})) if (n) srcNets.add(n);
  const ids = Object.keys(nets).filter(id => nets[id].length >= 2)
    .sort((a, b) => (srcNets.has(a) - srcNets.has(b)) || refOrder(a, b));
  for (const id of ids) {
    const list = nets[id].slice().sort(refOrder);
    if (srcNets.has(id)) continue;
    steps.push(L('Une {pins} (red {net}).', { pins: list.join(', '), net: id }));
  }
  for (const c of comps.filter(x => SOURCES.has(x.type))) {
    const parts = [];
    for (const [pin, n] of Object.entries(c.pins || {})) {
      if (!n) continue;
      const others = (nets[n] || []).filter(s => s !== c.ref + '.' + pin).sort(refOrder);
      if (others.length) parts.push(`${c.ref}.${pin} → ${others.join(', ')}`);
    }
    steps.push(L('Por último, conecta la alimentación {part}: {links}.', { part: desc(c), links: parts.join('; ') || '—' }));
  }
  steps.push(L('Antes de encender, repasa la pestaña «Revisión»: sin errores, el circuito está listo.'));
  return steps;
}

/* ---------- ficha completa ---------- */
export function buildGuide(netlist, ctx = {}) {
  return {
    title: ctx.title || 'breadwire',
    level: levelOf(netlist),
    minutes: minutesOf(netlist),
    parts: ((netlist && netlist.components) || []).length,
    connections: connectionCount(netlist),
    bom: ctx.bom || [],
    pins: pinTable(netlist),
    steps: assemblySteps(netlist, ctx),
    issues: ctx.issues || [],
    code: ctx.code || ''
  };
}

/* ---------- página imprimible ---------- */
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

export const LEVEL_TEXT = { beginner: 'Principiante', intermediate: 'Intermedio', advanced: 'Avanzado' };

/* `L(text, vars)` traduce; `issueText(issue)` pinta un aviso ya traducido. */
export function sheetHtml(g, opts = {}) {
  const L = opts.label || fill;
  const lang = opts.lang || 'es';
  const issueText = opts.issueText || (i => fill(i.msg, i.vars));
  const bomRows = g.bom.map(r => `<tr><td class="n">${r.qty}</td><td>${esc(r.refs.join(', '))}</td><td>${esc(L(r.name))}</td><td class="v">${esc(r.value)}</td><td>${esc(L(r.pkg))}</td><td class="mute">${esc(L(r.note))}</td></tr>`).join('');
  const pins = g.pins.map(t => `<h3>${esc(t.ref)}</h3><table><thead><tr><th>${esc(L('Pata'))}</th><th>${esc(L('Nombre'))}</th><th>${esc(L('Red'))}</th><th>${esc(L('Se une con'))}</th></tr></thead><tbody>` +
    t.rows.map(r => `<tr><td class="n">${esc(r.n)}</td><td>${esc(r.name)}</td><td>${esc(r.net || '—')}</td><td>${esc(r.to.join(', ') || (r.net ? '—' : L('sin conectar')))}</td></tr>`).join('') +
    '</tbody></table>').join('');
  const steps = g.steps.map(s => `<li>${esc(s)}</li>`).join('');
  const lvl = { error: L('Error'), warning: L('Aviso'), info: L('Nota') };
  const issues = g.issues.length
    ? '<ul class="issues">' + g.issues.map(i => `<li class="${i.level}"><b>${esc(lvl[i.level])}</b> ${esc(issueText(i))}</li>`).join('') + '</ul>'
    : `<p class="ok">${esc(L('Sin errores ni avisos.'))}</p>`;
  const code = g.code ? `<h2>${esc(L('Código'))}</h2><pre>${esc(g.code)}</pre>` : '';
  return `<!doctype html><html lang="${esc(lang)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(g.title)} · ${esc(L('Hoja del proyecto'))}</title>
<style>
:root{--ink:#1f1e1d;--mute:#6e6a62;--line:#e1ded4;--accent:#c2603f;--paper:#fdfcf9}
*{box-sizing:border-box}
body{margin:0;background:var(--paper);color:var(--ink);font:14px/1.55 system-ui,-apple-system,'Segoe UI',sans-serif}
main{max-width:820px;margin:0 auto;padding:40px 24px 64px}
h1{font:500 30px/1.2 'Iowan Old Style','Palatino Linotype',Georgia,serif;margin:0 0 6px}
h2{font:600 13px system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:var(--mute);margin:34px 0 10px;padding-bottom:6px;border-bottom:1px solid var(--line)}
h3{font:600 14px ui-monospace,Consolas,monospace;margin:18px 0 6px}
.meta{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 0}
.tag{border:1px solid var(--line);border-radius:999px;padding:3px 11px;font-size:12.5px;color:var(--mute)}
.tag b{color:var(--ink);font-weight:600}
table{width:100%;border-collapse:collapse;font-size:13px}
th,td{text-align:left;padding:7px 8px;border-bottom:1px solid var(--line);vertical-align:top}
th{font-weight:600;font-size:11.5px;color:var(--mute);text-transform:uppercase;letter-spacing:.05em}
td.n,td.v{font-family:ui-monospace,Consolas,monospace;white-space:nowrap}
.mute{color:var(--mute)}
ol{padding-left:22px}ol li{margin:0 0 8px}
ul.issues{list-style:none;padding:0}ul.issues li{padding:8px 10px;border-left:3px solid var(--line);margin:0 0 6px;background:#fff}
ul.issues li.error{border-color:#b8322b}ul.issues li.warning{border-color:#c98a12}ul.issues li.info{border-color:#3b62c4}
.ok{color:#2f7d4f}
pre{background:#f0eee6;border-radius:8px;padding:14px;overflow:auto;font:12.5px/1.5 ui-monospace,Consolas,monospace}
.bar{position:sticky;top:0;background:var(--paper);padding:10px 0;display:flex;justify-content:flex-end}
.bar button{font:500 13px system-ui,sans-serif;border:1px solid var(--line);background:#fff;border-radius:8px;padding:7px 14px;cursor:pointer}
.bar button:hover{border-color:var(--accent);color:var(--accent)}
@media print{.bar{display:none}main{padding:0}h2{break-after:avoid}table,li{break-inside:avoid}}
</style></head><body><main>
<div class="bar"><button type="button" onclick="print()">${esc(L('Imprimir o guardar en PDF'))}</button></div>
<h1>${esc(g.title)}</h1>
<div class="meta"><span class="tag">${esc(L('Nivel'))} <b>${esc(L(LEVEL_TEXT[g.level]))}</b></span><span class="tag">${esc(L('Tiempo'))} <b>≈ ${g.minutes} min</b></span><span class="tag"><b>${g.parts}</b> ${esc(L('piezas'))}</span><span class="tag"><b>${g.connections}</b> ${esc(L('conexiones'))}</span></div>
<h2>${esc(L('Piezas'))}</h2>
<table><thead><tr><th>${esc(L('Cant.'))}</th><th>${esc(L('Referencias'))}</th><th>${esc(L('Componente'))}</th><th>${esc(L('Valor'))}</th><th>${esc(L('Encapsulado'))}</th><th>${esc(L('Notas'))}</th></tr></thead><tbody>${bomRows}</tbody></table>
${pins ? `<h2>${esc(L('Tabla de patas'))}</h2>${pins}` : ''}
<h2>${esc(L('Pasos de montaje'))}</h2><ol>${steps}</ol>
<h2>${esc(L('Revisión'))}</h2>${issues}
${code}
<p class="mute" style="margin-top:40px;font-size:12px">${esc(L('Hecho con breadwire.'))}</p>
</main></body></html>`;
}

/* ------------------------------------------------------------
   labGuide(lab, h, opts) → la misma ficha que `buildGuide`
   ------------------------------------------------------------
   Para el montaje digital. `h` = { buildNets, chipMeta }. */
export function labGuide(lab, h, opts = {}) {
  const L = opts.label || fill;
  const comps = (lab && Array.isArray(lab.comps)) ? lab.comps : [];
  const wires = (lab && Array.isArray(lab.wires)) ? lab.wires : [];
  const byId = new Map(comps.map(c => [c.id, c]));
  const meta = c => (c && c.kind === 'chip' && h.chipMeta ? h.chipMeta(c.type) : null);
  const pinLabel = (c, p) => {
    const m = meta(c);
    const n = m && m.def && m.def.pinNames ? m.def.pinNames[p] : null;
    return n ? `${c.id}.${p} (${n})` : `${c.id}.${p}`;
  };
  const chips = comps.filter(c => c.kind === 'chip').sort((a, b) => refOrder(a.id, b.id));
  const parts = comps.filter(c => c.kind !== 'vcc' && c.kind !== 'gnd');

  const steps = [L('Reúne las piezas de la lista de materiales y comprueba los valores antes de empezar.')];
  for (const c of chips) {
    const m = meta(c);
    steps.push(L('Coloca {ref} ({name}) a caballo de la ranura central, en la columna {col}, con la muesca a la izquierda.',
      { ref: c.id, name: (m && m.name) || c.type, col: (Number(c.col) || 0) + 1 }));
  }
  for (const c of chips) {
    const m = meta(c);
    if (m) steps.push(L('Alimenta {ref}: pata {vcc} al riel + y pata {gnd} al riel −.', { ref: c.id, vcc: m.vcc, gnd: m.gnd }));
  }
  for (const c of comps) {
    if (c.kind === 'led') steps.push(L('Pon el LED {ref} con una resistencia de 330 Ω en serie hasta GND.', { ref: c.name || c.id }));
    if (c.kind === 'switch' || c.kind === 'button') {
      steps.push(L('Pon {ref} entre el riel + y su cable, con una resistencia de 10 kΩ de ese cable a GND.', { ref: c.name || c.id }));
    }
  }
  const endName = (c, p) => (c.kind === 'chip' ? pinLabel(c, p) : (c.name || c.id));
  for (const w of wires) {
    const a = byId.get(w.a.comp), b = byId.get(w.b.comp);
    if (!a || !b) continue;
    steps.push(L('Une {a} con {b}.', { a: endName(a, w.a.pin), b: endName(b, w.b.pin) }));
  }
  steps.push(L('Por último, conecta la fuente de 5 V a los rieles y enciende.'));

  /* Tabla de patas: los integrados, con el nombre del datasheet. */
  const pins = [];
  if (h.buildNets) {
    const { netOf, nets } = h.buildNets(lab);
    for (const c of chips) {
      const m = meta(c);
      if (!m) continue;
      const rows = [];
      for (let p = 1; p <= m.pins; p++) {
        const net = netOf(c.id, p);
        const list = (nets.get(net) || []).filter(x => !(x.comp === c.id && x.pin === p)).map(x => `${x.comp}.${x.pin}`).sort(refOrder);
        const rail = net === 'VCC' || net === 'GND';
        rows.push({ n: p, name: (m.def && m.def.pinNames && m.def.pinNames[p]) || '', net: list.length || rail ? net : null, to: list });
      }
      pins.push({ ref: c.id, type: c.type, rows });
    }
  }

  const n = parts.length;
  const conns = wires.length * 2 + chips.length * 2;
  const level = comps.some(c => c.kind === 'mcu') || chips.length > 4 ? 'advanced' : (chips.length ? 'intermediate' : 'beginner');
  const mcu = comps.find(c => c.kind === 'mcu' && c.code);
  return {
    title: opts.title || 'breadwire',
    level,
    minutes: Math.max(5, Math.ceil((n * 2 + conns) / 5) * 5),
    parts: n,
    connections: conns,
    bom: opts.bom || [],
    pins,
    steps,
    issues: opts.issues || [],
    code: mcu ? String(mcu.code) : ''
  };
}
