/* ============================================================
   La barra del reto · plan 06 · N-01
   ------------------------------------------------------------
   Cuando `digital.html` se abre con `#reto=<id>`, esta barra muestra
   el enunciado y corrige la tabla con el comprobador puro de
   `js/challenge.js`. No hay IA: la solución está en el banco y la
   comparación es exacta.

   La barra NO toca el editor ni la tabla: lee el proyecto con
   `collectProject('digital')`, que es el mismo camino que usa
   Guardar/Compartir, y pinta el resultado. Si el usuario cierra la
   barra, se quita el hash para que recargar no la vuelva a abrir.
   ============================================================ */

import { lang, t } from './i18n.js';
import { collectProject } from './project-model.js';
import {
  challengeIdFromHash, challengeFromData, loadChallenges, checkChallenge,
  challengeKind, markChallengeDone
} from './challenge.js';

const esc = s => String(s == null ? '' : s)
  .replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

function say(v) {
  if (typeof v === 'string') return v;
  if (!v) return '';
  return v[lang()] || v.es || v.en || '';
}

function faultLine(f) {
  switch (f.code) {
    case 'CELL': return t('Fila {row}: esperaba {want} y hay {got}.', { row: f.row + 1, want: f.want, got: f.got });
    case 'N_VARS': return t('La tabla no tiene el número de variables del reto ({want}).', { want: f.want });
    case 'N_OUTS': return t('La tabla no tiene el número de salidas del reto ({want}).', { want: f.want });
    case 'ROWS': return t('Faltan filas en la tabla.');
    case 'NO_TABLE': return t('No hay tabla que corregir. Abre la pestaña Tabla.');
    case 'NO_NETLIST': return t('No hay circuito que corregir.');
    case 'COMPONENTS': {
      const parts = [];
      if (f.missing && f.missing.length) parts.push(t('Faltan piezas: {list}.', { list: f.missing.join(', ') }));
      if (f.extra && f.extra.length) parts.push(t('Sobran piezas: {list}.', { list: f.extra.join(', ') }));
      return parts.join(' ');
    }
    case 'NETS': return t('Las conexiones no coinciden con la solución.');
    default: return '';
  }
}

export async function mountChallengeBar() {
  const id = challengeIdFromHash();
  if (!id || typeof document === 'undefined') return null;

  let data;
  try { data = await loadChallenges(); } catch (e) {
    console.warn('[breadwire] retos:', e && e.message);
    return null;
  }
  const ch = challengeFromData(data, id);
  if (!ch) return null;

  let revealed = 0;
  let result = null;
  const bar = document.createElement('aside');
  bar.className = 'ch-bar';
  bar.id = 'bwChallengeBar';
  bar.setAttribute('aria-live', 'polite');
  document.body.appendChild(bar);

  function check() {
    let project = null;
    try { project = collectProject(challengeKind(ch)); } catch (_) { project = null; }
    result = checkChallenge(project, ch);
    if (result.ok) markChallengeDone(ch.id);
    else if (revealed < ch.hints.length) revealed += 1;
    paint();
  }

  function paint() {
    const hints = ch.hints.slice(0, revealed);
    const faults = result && !result.ok
      ? [...new Set(result.faults.slice(0, 6).map(faultLine).filter(Boolean))]
      : [];
    let out = '';
    if (result && result.ok) {
      out = `<p class="ch-pass"><b>${esc(t('¡Correcto!'))}</b></p>`;
    } else if (result) {
      out = `<p class="ch-fail">${esc(t('Casi: {pct}% de las salidas.', { pct: Math.round(result.score * 100) }))}</p>` +
        (faults.length ? `<ul class="ch-faults">${faults.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '');
    }
    const hintList = hints.map((h, i) =>
      `<li><b>${esc(t('Pista {n} de {total}:', { n: i + 1, total: ch.hints.length }))}</b> ${esc(say(h))}</li>`
    ).join('');
    bar.innerHTML =
      `<header class="ch-head">` +
        `<span class="ch-tag">${esc(t('Retos'))}</span>` +
        `<strong>${esc(say(ch.title))}</strong>` +
        `<button type="button" class="ch-x" data-act="close" title="${esc(t('Cerrar'))}" aria-label="${esc(t('Cerrar'))}">×</button>` +
      `</header>` +
      `<p class="ch-stmt">${esc(say(ch.statement))}</p>` +
      `<div class="ch-actions">` +
        `<button type="button" class="ch-check" data-act="check">${esc(t('Comprobar'))}</button>` +
        `<button type="button" class="ch-hint" data-act="hint"${revealed >= ch.hints.length ? ' disabled' : ''}>` +
          `${esc(revealed >= ch.hints.length ? t('Sin pistas.') : t('Pista'))}</button>` +
      `</div>` +
      `<div class="ch-out">${out}</div>` +
      (hintList ? `<ol class="ch-hints">${hintList}</ol>` : '');
  }

  bar.addEventListener('click', ev => {
    const b = ev.target.closest('button[data-act]');
    if (!b) return;
    const act = b.getAttribute('data-act');
    if (act === 'check') check();
    else if (act === 'hint' && revealed < ch.hints.length) { revealed += 1; paint(); }
    else if (act === 'close') {
      bar.remove();
      if (history.replaceState) {
        try { history.replaceState(null, '', location.pathname + location.search); } catch (_) { /* da igual */ }
      }
    }
  });

  paint();
  return bar;
}
