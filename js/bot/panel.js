/* ============================================================
   Panel del asistente · plan 04 · B-07
   ============================================================
   Chat lateral que se abre desde el engranaje («Asistente») o con
   Ctrl+K. Cada respuesta llega YA COMPROBADA por breadwire (validador,
   construcción, revisión, traductor, compilador; ver run.js) y se
   enseña como una tarjeta: título, explicación, vista previa (piezas o
   tabla), avisos, y los botones Aplicar · Ver código · Descartar.

   Seguridad (plan 04 §6): todo lo que escribe el modelo se pinta con
   `textContent`, nunca como HTML; lo que se aplica al lienzo es lo que
   construyó breadwire, no texto del modelo.
   ============================================================ */

import { T } from '../design/i18n.js';
import { askConfirm } from '../ask.js';
import { lang } from '../i18n.js';
import { runAssistant } from './run.js';
import { createProxyCall } from './client.js';
import { session } from '../auth/session.js';
import { applyAnalog, applyDigital, currentNetlist } from './apply.js';
import { currentFacts, readDigitalTable } from './facts.js';
import { track } from '../metrics.js';

const SUGGESTIONS = [
  'Sumador de 2 bits',
  'LED que se enciende de noche con una LDR',
  'Semáforo con Arduino',
  'Mayoría de tres votos'
];

const ERR_TEXT = {
  not_configured: 'El asistente aún no está configurado en este servidor: falta la clave del modelo de IA (GEMINI_API_KEY o GROQ_API_KEY).',
  daily_limit: 'Has llegado al límite de peticiones de hoy. Vuelve mañana.',
  busy: 'El asistente está muy solicitado hoy. Inténtalo más tarde.',
  offline: 'Sin conexión: el asistente necesita internet.',
  timeout: 'El modelo ha tardado demasiado. Inténtalo otra vez.',
  too_large: 'El mensaje es demasiado largo.',
  provider_failed: 'El proveedor de IA no ha respondido. Inténtalo en un momento.'
};

let catalogPromise = null;
function loadCatalog() {
  if (!catalogPromise) catalogPromise = fetch(new URL('./catalog.json', import.meta.url)).then(r => r.json());
  return catalogPromise;
}

function ensureCss() {
  if (document.getElementById('bwBotCss')) return;
  const link = document.createElement('link');
  link.id = 'bwBotCss';
  link.rel = 'stylesheet';
  link.href = new URL('../../css/bot.css', import.meta.url).href;
  document.head.appendChild(link);
}

/* Las dependencias pesadas, solo cuando hace falta construir. */
async function loadDeps() {
  const [circ, table, comp] = await Promise.all([
    import('../digital/circuit.js'), import('../digital/table.js'), import('../digital/arduino/compiler.js')
  ]);
  const deps = {
    fromTable: circ.fromTable, expressionOf: table.expressionOf,
    fillFromExpression: table.fillFromExpression, makeCells: table.makeCells, compile: comp.compile
  };
  /* En el editor está el traductor cargado: lo que se aplica se monta y
     se verifica antes de enseñarse. */
  if (typeof window !== 'undefined' && window.translateCircuit && window.verifyTranslation) {
    const [{ makeBoard }, { makeTranslateCheck }] = await Promise.all([import('../protoboard/board.js'), import('./translate-check.js')]);
    deps.translateCheck = makeTranslateCheck({ makeBoard, translateCircuit: window.translateCircuit, verify: window.verifyTranslation });
  }
  return deps;
}

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

export function createBotPanel() {
  ensureCss();
  const root = el('section', 'bot');
  root.id = 'bwBot';
  root.hidden = true;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', T('Asistente'));
  root.innerHTML = `
    <header class="bot-head">
      <h2></h2>
      <button type="button" class="bot-x" data-act="close"></button>
    </header>
    <div class="bot-log" aria-live="polite"></div>
    <div class="bot-sug"></div>
    <button type="button" class="bot-explain" data-act="explain" hidden></button>
    <form class="bot-form">
      <textarea class="bot-in" rows="2"></textarea>
      <button type="submit" class="bot-send"></button>
    </form>
    <p class="bot-privacy"></p>`;
  document.body.appendChild(root);
  const $ = s => root.querySelector(s);
  $('.bot-head h2').textContent = T('Asistente');
  $('.bot-x').textContent = '×';
  $('.bot-x').setAttribute('aria-label', T('Cerrar'));
  $('.bot-x').title = T('Cerrar');
  $('.bot-in').placeholder = T('Describe el circuito que quieres…');
  $('.bot-in').setAttribute('aria-label', T('Describe el circuito que quieres…'));
  $('.bot-send').textContent = T('Enviar');
  $('.bot-privacy').textContent = T('Tu texto se envía a un proveedor de IA. No escribas datos personales.');
  const log = $('.bot-log');
  const input = $('.bot-in');
  const sug = $('.bot-sug');
  for (const s of SUGGESTIONS) {
    const b = el('button', 'bot-chip', T(s));
    b.type = 'button';
    b.addEventListener('click', () => { input.value = T(s); send(); });
    sug.appendChild(b);
  }
  /* B-09: explicar el circuito que hay ahora con SUS datos (tabla,
     piezas, avisos), para que el modelo no invente cifras. */
  const explainBtn = $('.bot-explain');
  explainBtn.textContent = T('Explícame este circuito');
  explainBtn.title = T('Usa la tabla, las piezas y los avisos que ya ha calculado breadwire');
  explainBtn.addEventListener('click', () => send(T('Explícame este circuito paso a paso.')));
  const refreshExplain = () => {
    explainBtn.hidden = !(currentNetlist() || readDigitalTable());
  };
  refreshExplain();

  const convo = [];
  let busy = false;

  function bubble(role, text) {
    const b = el('div', 'bot-msg ' + role, text);
    log.appendChild(b);
    log.scrollTop = log.scrollHeight;
    return b;
  }

  function card(res) {
    const { json, result } = res;
    const c = el('article', 'bot-card' + (res.ok ? '' : ' warn'));
    c.appendChild(el('h3', 'bot-card-t', json.title || ''));
    c.appendChild(el('p', 'bot-card-x', json.explanation || ''));
    if (result && result.kind === 'digital' && result.cells) {
      const tbl = el('table', 'bot-tt');
      const head = el('tr');
      [...result.names.inputs, ...result.names.outputs].forEach((n, i) => {
        const th = el('th', i >= result.nVars ? 'o' : '', n);
        head.appendChild(th);
      });
      tbl.appendChild(head);
      result.cells.forEach((row, r) => {
        const tr = el('tr');
        for (let i = 0; i < result.nVars; i++) tr.appendChild(el('td', '', String((r >> (result.nVars - 1 - i)) & 1)));
        row.forEach(v => tr.appendChild(el('td', 'o', String(v))));
        tbl.appendChild(tr);
      });
      c.appendChild(tbl);
      result.exprs.forEach((e, i) => { if (e) c.appendChild(el('p', 'bot-expr', `${result.names.outputs[i]} = ${e}`)); });
    }
    if (result && result.kind === 'analog' && result.netlist) {
      const parts = el('div', 'bot-parts');
      for (const p of result.netlist.components) parts.appendChild(el('span', 'bot-part', p.ref + (p.value ? ' · ' + p.value : '')));
      c.appendChild(parts);
      if (result.diff) {
        const d = result.diff;
        /* El plan 04 (B-08) pide el diff con las piezas añadidas en verde y
           las quitadas en rojo ANTES de aceptar: así se ve de un vistazo qué
           toca el cambio. Cada trozo va en su `span`, y el texto sigue siendo
           clave traducible. */
        const p = el('p', 'bot-diff');
        const put = (kind, text) => {
          if (!text) return;
          if (p.childNodes.length) p.appendChild(document.createTextNode(' · '));
          p.appendChild(el('span', 'bot-diff-' + kind, text));
        };
        put('add', d.added.length ? T('Añade: {refs}', { refs: d.added.join(', ') }) : '');
        put('rem', d.removed.length ? T('Quita: {refs}', { refs: d.removed.join(', ') }) : '');
        put('chg', d.changed.length ? T('Cambia: {refs}', { refs: d.changed.join(', ') }) : '');
        if (p.childNodes.length) c.appendChild(p);
      }
      const notes = (result.issues || []).filter(i => i.level !== 'error');
      for (const i of notes) c.appendChild(el('p', 'bot-issue ' + i.level, T(i.msg, i.vars)));
    }
    if (!res.ok && res.errors && res.errors.length) {
      c.appendChild(el('p', 'bot-issue error', T('No he conseguido un circuito correcto en tres intentos. Lo último que falló:')));
      for (const e of res.errors.slice(0, 3)) c.appendChild(el('p', 'bot-issue error mono', e));
    }
    const acts = el('div', 'bot-acts');
    const canApply = res.ok && result && (result.kind === 'analog' || (result.kind === 'digital' && result.circuit));
    if (canApply) {
      const b = el('button', 'bot-btn primary', T('Aplicar al lienzo'));
      b.type = 'button';
      b.addEventListener('click', async () => {
        b.disabled = true;
        const here = (location.pathname.split('/').pop() || '');
        if (result.kind === 'digital' && !(await askConfirm(T('Esto sustituye el circuito del entorno digital. ¿Seguir?'), { ok: 'Sustituir' }))) { b.disabled = false; return; }
        const out = result.kind === 'digital' ? await applyDigital(result) : await applyAnalog(result);
        if (out.ok && out.here) {
          refreshExplain();
          bubble('sys', out.verified
            ? T('Aplicado. El esquema da exactamente las conexiones propuestas. Ctrl+Z lo deshace.')
            : T('Aplicado, pero el dibujo no reproduce todas las conexiones: revísalo. Ctrl+Z lo deshace.'));
        } else if (!out.ok) {
          bubble('sys', T('No se pudo aplicar.'));
          b.disabled = false;
        }
        void here;
      });
      acts.appendChild(b);
    }
    if (result && result.sketch) {
      const b = el('button', 'bot-btn', T('Ver código'));
      b.type = 'button';
      const pre = el('pre', 'bot-code', result.sketch);
      pre.hidden = true;
      b.addEventListener('click', () => { pre.hidden = !pre.hidden; });
      const copy = el('button', 'bot-btn', T('Copiar código'));
      copy.type = 'button';
      copy.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(result.sketch); copy.textContent = T('Copiado'); } catch (_) { pre.hidden = false; }
      });
      acts.appendChild(b);
      acts.appendChild(copy);
      c.appendChild(pre);
    }
    const drop = el('button', 'bot-btn ghost', T('Descartar'));
    drop.type = 'button';
    drop.addEventListener('click', () => c.remove());
    acts.appendChild(drop);
    c.appendChild(acts);
    log.appendChild(c);
    log.scrollTop = log.scrollHeight;
  }

  async function send(textArg) {
    const text = (textArg != null ? String(textArg) : input.value).trim();
    if (!text || busy) return;
    busy = true;
    input.value = '';
    sug.hidden = true;
    bubble('user', text);
    const status = bubble('sys pending', T('Pensando…'));
    convo.push({ role: 'user', content: text });
    const netlist = currentNetlist();
    const context = { lang: lang(), netlist: netlist || null };
    try { context.facts = currentFacts({ netlist }); } catch (_) { /* sin datos */ }
    try {
      const [catalog, deps] = await Promise.all([loadCatalog(), loadDeps()]);
      /* Con sesión, la cuota se cuenta por usuario; sin ella, por IP
         (plan 04 · B-11). `session.token()` devuelve null si no hay
         cuenta, y entonces no se manda la cabecera. */
      const proxy = createProxyCall({ context, getToken: () => session.token() });
      const call = async (messages, attempt) => {
        if (attempt > 1) status.textContent = T('Comprobando y corrigiendo (intento {n} de 3)…', { n: attempt });
        return proxy(messages, attempt);
      };
      const res = await runAssistant({ messages: convo, context: { netlist }, call, catalog, deps });
      status.remove();
      if (res.fatal) {
        bubble('sys err', T(ERR_TEXT[res.error] || 'El asistente no ha podido responder.'));
        convo.pop();
      } else {
        if (res.json) {
          convo.push({ role: 'assistant', content: JSON.stringify(res.json) });
          track('bot_usado', { intent: res.json.intent || '' });
        }
        if (res.json && (res.json.intent === 'explain' || res.json.intent === 'refuse')) {
          const m = bubble('bot', '');
          m.appendChild(el('b', '', res.json.title || ''));
          m.appendChild(el('p', '', res.json.explanation || ''));
        } else if (res.json) card(res);
        else bubble('sys err', T('El asistente no ha podido responder.'));
      }
    } catch (e) {
      status.remove();
      bubble('sys err', T('El asistente no ha podido responder.'));
      console.warn('[breadwire] asistente:', e && e.message);
    }
    busy = false;
    refreshExplain();
    input.focus();
  }

  $('.bot-form').addEventListener('submit', e => { e.preventDefault(); send(); });
  input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });
  root.addEventListener('keydown', e => { if (e.key === 'Escape') api.close(); });
  $('.bot-x').addEventListener('click', () => api.close());

  const api = {
    open() {
      root.hidden = false;
      refreshExplain();
      root.classList.remove('bot-in-anim');
      void root.offsetWidth;
      root.classList.add('bot-in-anim');
      input.focus();
    },
    close() { root.hidden = true; },
    toggle() { if (root.hidden) api.open(); else api.close(); },
    isOpen: () => !root.hidden
  };
  return api;
}
