/* ============================================================
   Arduino · el IDE
   ------------------------------------------------------------
   La pestaña «Arduino» del entorno digital: el editor del sketch, los
   botones del IDE de Arduino (Verificar, Subir, Detener, Reiniciar),
   la consola de compilación y el monitor serie.

   No dibuja la placa: el Uno se ve y se cablea en el 2D y en el 3D como
   cualquier otra pieza. Aquí se escribe lo que va DENTRO. El sketch se
   guarda en la propia pieza (`comp.code`), así que viaja con el montaje
   al guardar el archivo.

   Y es el que hace correr los micros: un bucle con
   `requestAnimationFrame` que avanza cada Arduino en marcha lo que ha
   pasado de tiempo real (por la velocidad elegida) y avisa a la
   aplicación para repintar cuando una pata cambia.
   ============================================================ */

import { compile, fill } from './compiler.js';
/* Plan 03 · T2: el taller de bloques. El generador es puro y vive en
   `blocks.js`; aquí sólo se le enchufa Blockly como editor. */
import { blockDefs, toolbox, toCpp, starterWorkspace } from './blocks.js';
import { createPlotter } from './plotter.js';
import { T } from '../../design/i18n.js';
import { attachMcu } from './attach.js';
import { SKETCHES, DEFAULT_SKETCH } from './examples.js';
import { BOARDS, BOARD_IDS, getBoard } from './boards.js';
/* Plan 06 · N-09: el sketch en un `.ino` para llevarlo a una placa de
   verdad. El texto lo compone un módulo puro (`ino.js`). */
import { sketchFile, inoName, boardOf } from './ino.js';
import { MCU_IO_PINS } from '../board.js';
import { t } from '../../i18n.js';
/* Reemplazar el sketch que alguien tiene escrito se pregunta, como en los
   otros entornos: llegar con `?ejemplo=` no es motivo para tirarlo. */
import { askConfirm } from '../../ask.js';

const KW_TYPES = /^(void|bool|boolean|char|byte|int|short|long|unsigned|signed|float|double|word|String|const|static|volatile|uint8_t|int8_t|uint16_t|int16_t|uint32_t|int32_t|size_t|enum)$/;
const KW_CTRL = /^(if|else|for|while|do|switch|case|default|break|continue|return|sizeof|true|false)$/;
const KW_FN = /^(setup|loop|pinMode|digitalWrite|digitalRead|analogRead|analogWrite|delay|delayMicroseconds|millis|micros|tone|noTone|shiftOut|shiftIn|pulseIn|attachInterrupt|detachInterrupt|digitalPinToInterrupt|random|randomSeed|map|constrain|min|max|abs|sq|sqrt|pow|sin|cos|tan|bitRead|bitWrite|bitSet|bitClear|bit|lowByte|highByte|Serial|print|println|begin|available|read|write|parseInt|interrupts|noInterrupts)$/;
const KW_CONST = /^(HIGH|LOW|INPUT|OUTPUT|INPUT_PULLUP|LED_BUILTIN|A[0-5]|MSBFIRST|LSBFIRST|CHANGE|RISING|FALLING|DEC|HEX|OCT|BIN|PI|NOTE_[A-G]S?\d)$/;

function esc(s) {
  return String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
}

/* Coloreado de sintaxis con los colores del IDE 2 de Arduino. Se hace
   con una sola expresión que va reconociendo trozos en orden: un
   comentario se come todo lo que lleva dentro, una cadena también. */
export function highlight(src) {
  const re = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?)|(^[ \t]*#[^\n]*)|(\b0[xX][0-9a-fA-F]+[uUlL]*\b|\b0[bB][01]+\b|\b\d+\.?\d*(?:[eE][+-]?\d+)?[fFuUlL]*\b)|([A-Za-z_]\w*)/gm;
  let out = '';
  let last = 0;
  let m;
  while ((m = re.exec(src))) {
    out += esc(src.slice(last, m.index));
    const tok = m[0];
    let cls = '';
    if (m[1]) cls = 'c';
    else if (m[2]) cls = 's';
    else if (m[3]) cls = 'p';
    else if (m[4]) cls = 'n';
    else if (KW_TYPES.test(tok)) cls = 'k';
    else if (KW_CTRL.test(tok)) cls = 'k2';
    else if (KW_FN.test(tok)) cls = 'f';
    else if (KW_CONST.test(tok)) cls = 'q';
    out += cls ? `<span class="ide-${cls}">${esc(tok)}</span>` : esc(tok);
    last = m.index + tok.length;
  }
  out += esc(src.slice(last));
  return out;
}

/* Texto de un error o aviso del compilador en el idioma de la página. */
function msgOf(e) {
  if (!e) return '';
  if (e.key) {
    const params = {};
    /* Los huecos pueden llevar un trozo de frase («al final de la
       instrucción»), que también se traduce; el espacio de delante es
       del molde y se conserva. */
    for (const [k, v] of Object.entries(e.params || {})) {
      if (typeof v !== 'string') { params[k] = v; continue; }
      const lead = (/^\s*/.exec(v) || [''])[0];
      params[k] = lead + t(v.trim());
    }
    return t(e.key, params);
  }
  return e.msg || '';
}

const SPEEDS = [1, 0.5, 0.25, 0.1];

/* `env` = {
     root, bar        el <section> de la vista y su barra de herramientas
     getLab()         el laboratorio que está puesto
     addUno(code)     la aplicación añade un Uno a la placa y lo devuelve
     onCode(comp)     el sketch ha cambiado (para guardar)
     refresh()        repintar el montaje (una pata ha cambiado)
     setStatus(msg, isErr)
     onSelect(compId) se eligió otro Arduino (para resaltarlo en la placa)
   } */
export function createIde(env) {
  const runs = new Map();                 /* id de la pieza → micro */
  let sel = null;                         /* id del Arduino elegido */
  let serialText = '';
  let autoscroll = true;
  let raf = 0;
  let lastT = 0;
  let dirty = false;
  let lastPaint = 0;
  let speedIx = 0;
  let errLine = 0;
  let saveTimer = 0;
  let consoleHtml = '';

  const root = env.root;
  root.innerHTML = `
    <div class="ide">
      <div class="ide-empty" hidden>
        <p id="ideEmptyMsg">${t('No hay ningún Arduino en la placa.')}</p>
        <button class="sim-tool accent" type="button" data-ide="add">${t('Añadir un Arduino Uno a la placa')}</button>
        <p class="ide-hint">${t('Después, cablea sus patas en el 2D o en el 3D como las de cualquier integrado.')}</p>
      </div>
      <div class="ide-work">
        <div class="ide-edit">
          <div class="ide-tabs"><span class="ide-file">sketch.ino</span><span class="ide-state" data-ide="state"></span>
            <span class="ide-seg" role="group" aria-label="${T('Vista del sketch')}">
              <button class="sim-tool on" type="button" data-ide="vcode" aria-pressed="true">${T('Texto')}</button>
              <button class="sim-tool" type="button" data-ide="vblocks" aria-pressed="false">${T('Bloques')}</button>
            </span>
            <button class="sim-tool" type="button" data-ide="ino" title="${T('Descargar el sketch en .ino para abrirlo en el IDE de Arduino')}">${T('Descargar .ino')}</button>
          </div>
          <div class="ide-debug" data-ide="debug">
            <button class="sim-tool" type="button" data-ide="pause" disabled title="${t('Parar el sketch en la sentencia que está ejecutando')}">${t('Pausa')}</button>
            <button class="sim-tool" type="button" data-ide="step" disabled title="${t('Ejecutar una sola sentencia y volver a parar')}">${t('Paso')}</button>
            <button class="sim-tool" type="button" data-ide="cont" disabled title="${t('Seguir ejecutando hasta el próximo punto de ruptura')}">${t('Continuar')}</button>
            <span class="ide-debug-line" data-ide="dline"></span>
            <div class="ide-vars" data-ide="vars" aria-live="polite"></div>
          </div>
          <div class="ide-editor">
            <pre class="ide-gutter" aria-hidden="true"></pre>
            <div class="ide-code">
              <pre class="ide-hl" aria-hidden="true"></pre>
              <textarea class="ide-ta" spellcheck="false" autocapitalize="off" autocomplete="off"
                aria-label="${t('Código del sketch')}" wrap="off"></textarea>
            </div>
          </div>
          <div class="ide-blocks" data-ide="blocks" hidden></div>
          <div class="ide-console" role="log" aria-live="polite"></div>
        </div>
        <div class="ide-serial">
          <div class="ide-serial-head">
            <span class="ide-serial-title">${t('Monitor serie')}</span>
            <span class="ide-baud" data-ide="baud"></span>
            <span class="ide-seg" role="group" aria-label="${T('Vista del monitor')}">
              <button class="sim-tool on" type="button" data-ide="vtext" aria-pressed="true">${T('Texto')}</button>
              <button class="sim-tool" type="button" data-ide="vplot" aria-pressed="false">${T('Gráfico')}</button>
            </span>
            <label class="ide-chk"><input type="checkbox" data-ide="auto" checked> ${t('Autodesplazar')}</label>
            <button class="sim-tool" type="button" data-ide="clear">${t('Limpiar')}</button>
          </div>
          <pre class="ide-out" data-ide="out"></pre>
          <div class="ide-plot" data-ide="plot" hidden></div>
          <form class="ide-send" data-ide="form">
            <input type="text" data-ide="in" placeholder="${t('Mensaje para el Arduino')}" aria-label="${t('Mensaje para el Arduino')}">
            <select data-ide="eol" aria-label="${t('Fin de línea')}">
              <option value="">${t('Sin fin de línea')}</option>
              <option value="\n" selected>${t('Nueva línea')}</option>
              <option value="\r\n">CR + LF</option>
            </select>
            <button class="sim-tool" type="submit">${t('Enviar')}</button>
          </form>
        </div>
      </div>
    </div>`;

  const q = sel => root.querySelector(sel);
  const ta = q('.ide-ta');

  /* ---------- taller de bloques (plan 03 · T2) ----------
     El textarea sigue siendo la única fuente de verdad para compilar: en
     modo bloques se rellena con el C++ generado y se pone de sólo
     lectura. Así el compilador, el resaltado, el numerador de líneas y el
     mapeo de errores no se tocan: no hay dos caminos que se puedan
     desincronizar. */
  const blocksEl = q('[data-ide="blocks"]');
  const editorEl = q('.ide-editor');
  let bws = null;

  /* ---------- el taller de bloques pesa 1,1 MB ----------
     Plan 07 · E-01: Blockly **no** se descarga con la página. Antes había un
     `<script src="./vendor/blockly/blockly.min.js">` en `digital.html` y lo
     bajaba todo el mundo, también quien nunca abre un bloque. Ahora se pide
     la primera vez que se pulsa «Bloques» y se recuerda la promesa: dos
     pulsaciones seguidas no lo piden dos veces. */
  let blocklyPedido = null;
  function cargarBlockly() {
    if (window.Blockly) return Promise.resolve(true);
    if (!blocklyPedido) {
      blocklyPedido = new Promise(ok => {
        const s = document.createElement('script');
        s.src = './vendor/blockly/blockly.min.js';
        s.onload = () => ok(!!window.Blockly);
        /* Sin red o con el archivo roto: se dice en la consola del IDE, no
           se deja la pestaña en blanco. */
        s.onerror = () => ok(false);
        document.head.appendChild(s);
      });
    }
    return blocklyPedido;
  }

  async function ensureBlockly() {
    if (!window.Blockly && !(await cargarBlockly())) return false;
    if (!window.__bwBlocksDefined) {
      window.Blockly.defineBlocksWithJsonArray(blockDefs());
      window.__bwBlocksDefined = true;
    }
    if (bws) return true;
    blocksEl.hidden = false;
    bws = window.Blockly.inject(blocksEl, {
      toolbox: toolbox(),
      grid: { spacing: 24, length: 3, colour: '#3a3935', snap: true },
      zoom: { controls: true, wheel: true, startScale: 0.85 },
      trashcan: true
    });
    let saved = null;
    try { saved = comp() && comp().blocks; } catch (_) { saved = null; }
    try {
      window.Blockly.serialization.workspaces.load(saved || starterWorkspace(), bws);
    } catch (_) {
      /* Un taller guardado por otra versión de Blockly puede no cargar.
         Antes que dejar la pestaña en blanco, se empieza de cero. */
      window.Blockly.serialization.workspaces.load(starterWorkspace(), bws);
    }
    bws.addChangeListener(ev => { if (!ev || !ev.isUiEvent) syncFromBlocks(); });
    return true;
  }

  function syncFromBlocks() {
    if (!bws) return;
    const json = window.Blockly.serialization.workspaces.save(bws);
    const c = comp();
    if (c) c.blocks = json;
    ta.value = toCpp(json);
    /* El mismo evento que escribe una persona: guarda y recompila. */
    ta.dispatchEvent(new Event('input'));
  }

  async function setBlocksMode(on) {
    if (on && !(await ensureBlockly())) {
      stateEl.textContent = t('No se pudo cargar el editor de bloques.');
      return;
    }
    blocksEl.hidden = !on;
    if (editorEl) editorEl.hidden = on;
    ta.readOnly = on;
    const vb = q('[data-ide="vcode"]');
    const bb = q('[data-ide="vblocks"]');
    if (vb) { vb.classList.toggle('on', !on); vb.setAttribute('aria-pressed', String(!on)); }
    if (bb) { bb.classList.toggle('on', on); bb.setAttribute('aria-pressed', String(on)); }
    if (on) {
      syncFromBlocks();
      /* Blockly mide su contenedor al inyectarse; si estaba oculto, mide
         cero. Se le pide que vuelva a medir al hacerse visible. */
      if (bws && window.Blockly.svgResize) window.Blockly.svgResize(bws);
    }
  }

  const vcodeBtn = q('[data-ide="vcode"]');
  const vblocksBtn = q('[data-ide="vblocks"]');
  if (vcodeBtn) vcodeBtn.addEventListener('click', () => setBlocksMode(false));
  if (vblocksBtn) vblocksBtn.addEventListener('click', () => setBlocksMode(true));

  /* ---------- descargar el .ino (plan 06 · N-09) ----------
     breadwire compila a JavaScript, así que no hay nada que flashear: lo que
     se puede hacer —y sirve— es sacar el sketch, que es C++ de Arduino de
     verdad, y que cada uno lo suba con su IDE. El texto lo compone
     `ino.js`, que se prueba en Node. */
  const inoBtn = q('[data-ide="ino"]');
  if (inoBtn) {
    inoBtn.addEventListener('click', () => {
      const c = comp();
      const board = boardOf(c);
      const texto = sketchFile({ code: ta.value, board });
      const nombre = inoName(c && c.ref, board);
      const url = URL.createObjectURL(new Blob([texto], { type: 'text/plain;charset=utf-8' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = nombre;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      stateEl.textContent = T('Sketch descargado: {file}', { file: nombre });
    });
  }
  const hl = q('.ide-hl');
  const gutter = q('.ide-gutter');
  const con = q('.ide-console');
  const out = q('[data-ide="out"]');
  const stateEl = q('[data-ide="state"]');
  const baudEl = q('[data-ide="baud"]');
  /* Trazador serie (plan 03 §T3): los mismos datos del monitor, en gráfica. */
  const plotEl = q('[data-ide="plot"]');
  const plotter = createPlotter(plotEl);
  function setSerialView(plot) {
    out.hidden = plot;
    plotEl.hidden = !plot;
    for (const [k, on] of [['vtext', !plot], ['vplot', plot]]) {
      const b = q(`[data-ide="${k}"]`);
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    if (plot) plotter.show();
  }

  /* --- barra --- */
  const bar = env.bar;
  const btn = name => bar.querySelector(`[data-ide="${name}"]`);
  const boardSel = bar.querySelector('#ideBoard');
  const modelSel = bar.querySelector('#ideModel');
  const exSel = bar.querySelector('#ideExample');
  const speedSel = bar.querySelector('#ideSpeed');
  /* El modelo de placa: la pieza es la misma para las tres, lo que cambia
     son las constantes del compilador, las patas que existen, el PWM, el
     ADC y la tensión (ver `boards.js`). Los nombres son propios, no se
     traducen. */
  modelSel.innerHTML = BOARD_IDS.map(id => {
    const b = BOARDS[id];
    return `<option value="${id}">${esc(b.name)} · ${b.vcc} V</option>`;
  }).join('');
  exSel.innerHTML = `<option value="">${t('Ejemplos…')}</option>` +
    SKETCHES.map(s => `<option value="${s.id}">${esc(t(s.name))}</option>`).join('');
  speedSel.innerHTML = SPEEDS.map((v, i) => `<option value="${i}">${v === 1 ? t('Tiempo real') : '×' + String(v).replace('.', ',')}</option>`).join('');

  const lab = () => env.getLab();
  const mcuComps = () => (lab() ? lab().comps.filter(c => c.kind === 'mcu') : []);
  const comp = () => mcuComps().find(c => c.id === sel) || null;

  /* ---------- depurador (plan 08 · C-06) ----------
     El motor ya sabía parar (`mcu.paused`), avanzar una sentencia
     (`mcu.step()`), respetar puntos de ruptura (`mcu.setBreakpoints()`) y
     listar las globales (`mcu.globals()`); lo que no existía era la cara.
     Aquí están los tres botones, la canaleta que se pulsa y el panel de
     variables. */
  const bps = new Set();          /* líneas con punto de ruptura */
  let curLine = 0;                /* línea donde está parado; 0 si corre */
  let lastDbgKey = '';
  const mcuOf = () => { const c = comp(); return c ? (runs.get(c.id) || null) : null; };
  const dlineEl = q('[data-ide="dline"]');
  const varsEl = q('[data-ide="vars"]');
  const dBtn = n => q(`[data-ide="${n}"]`);

  function paintCode() {
    const src = ta.value;
    hl.innerHTML = highlight(src) + '\n';
    const n = src.split('\n').length;
    /* La canaleta lleva tres marcas a la vez: el error de compilación, el
       punto de ruptura y la línea donde está parado el depurador. */
    let g = '';
    for (let i = 1; i <= n; i++) {
      const cls = ['ide-ln'];
      if (i === errLine) cls.push('err');
      if (bps.has(i)) cls.push('bp');
      if (i === curLine) cls.push('cur');
      g += `<span class="${cls.join(' ')}">${i}</span>\n`;
    }
    gutter.innerHTML = g;
    if (errLine || curLine) {
      /* Las bandas van por debajo del texto: el error primero y encima la
         línea del depurador, que es la que se está mirando. */
      const lines = hl.innerHTML.split('\n');
      for (const [ln, clase] of [[errLine, 'ide-errbg'], [curLine, 'ide-curbg']]) {
        if (!ln || lines[ln - 1] === undefined) continue;
        lines[ln - 1] = `<span class="${clase}">${lines[ln - 1] || ' '}</span>`;
      }
      hl.innerHTML = lines.join('\n');
    }
    syncScroll();
  }
  function syncScroll() {
    hl.scrollTop = ta.scrollTop;
    hl.scrollLeft = ta.scrollLeft;
    gutter.scrollTop = ta.scrollTop;
  }

  /* ---------- depurador: estado, variables y botones ---------- */
  function fmtVal(v) {
    if (typeof v === 'number') return Number.isInteger(v) ? String(v) : String(Number(v.toFixed(4)));
    if (typeof v === 'boolean') return v ? 'true' : 'false';
    if (v && typeof v.length === 'number') {
      const a = Array.prototype.slice.call(v, 0, 8).map(x => (typeof x === 'number' ? x : JSON.stringify(x)));
      return '[' + a.join(', ') + (v.length > 8 ? ', …' : '') + ']';
    }
    return String(v);
  }

  function paintVars(m) {
    if (!m) { varsEl.innerHTML = ''; return; }
    let list = null;
    try { list = m.globals(); } catch (_) { list = null; }
    if (!list || !list.length) {
      varsEl.innerHTML = `<span class="ide-var-none">${t('Sin variables globales')}</span>`;
      return;
    }
    varsEl.innerHTML = list.map(v =>
      `<span class="ide-var"><b>${esc(v.name)}</b> ${esc(fmtVal(v.value))}</span>`).join('');
  }

  /* Se llama desde el bucle; sólo repinta cuando algo cambia de verdad,
     porque `paintCode()` rehace el resaltado entero. */
  function syncDebug(force) {
    const m = mcuOf();
    const paused = !!(m && m.state === 'running' && m.paused);
    const line = paused ? (m.line || 0) : 0;
    const key = `${m ? m.state : 'none'}|${paused}|${line}|${bps.size}`;
    if (!force && key === lastDbgKey) return;
    lastDbgKey = key;

    if (dBtn('pause')) dBtn('pause').disabled = !(m && m.state === 'running') || paused;
    if (dBtn('step')) dBtn('step').disabled = !(m && m.state === 'running');
    if (dBtn('cont')) dBtn('cont').disabled = !paused;
    dlineEl.textContent = paused ? t('Parado en la línea {n}', { n: line }) : '';
    paintVars(paused ? m : null);

    if (line !== curLine) { curLine = line; paintCode(); }
    else if (force) paintCode();
  }

  /* Un clic en la canaleta pone o quita un punto de ruptura. */
  gutter.addEventListener('click', ev => {
    const el = ev.target && ev.target.closest ? ev.target.closest('.ide-ln') : null;
    if (!el) return;
    const n = Number(el.textContent);
    if (!n) return;
    if (bps.has(n)) bps.delete(n); else bps.add(n);
    for (const m of runs.values()) m.setBreakpoints([...bps]);
    paintCode();
    syncDebug(true);
  });

  dBtn('pause').addEventListener('click', () => {
    const m = mcuOf();
    if (!m || m.state !== 'running') return;
    m.paused = true;
    dirty = true;
    syncDebug(true);
  });
  dBtn('step').addEventListener('click', () => {
    const m = mcuOf();
    if (!m || m.state !== 'running') return;
    m.step();
    dirty = true;
    syncDebug(true);
  });
  dBtn('cont').addEventListener('click', () => {
    const m = mcuOf();
    if (!m) return;
    m.resume();
    dirty = true;
    syncDebug(true);
  });

  function log(html, kind = '') {
    consoleHtml += `<div class="ide-msg ${kind}">${html}</div>`;
    con.innerHTML = consoleHtml;
    con.scrollTop = con.scrollHeight;
  }
  function clearLog() { consoleHtml = ''; con.innerHTML = ''; }

  /* --- elegir Arduino --- */
  function syncBoards() {
    const list = mcuComps();
    if (sel && !list.some(c => c.id === sel)) sel = null;
    if (!sel && list.length) sel = list[0].id;
    boardSel.innerHTML = list.map(c => `<option value="${c.id}"${c.id === sel ? ' selected' : ''}>${esc(c.name || c.id)} · ${esc(getBoard(c.board).name)}</option>`).join('');
    /* Cada select apagado dice por qué, pegado al control (`title` para el
       ratón y `aria-describedby` al aviso que ya se ve). Sin eso, tres
       selects grises que nadie sabe por qué lo están. */
    const hay = list.length > 0;
    const sinMcu = hay ? '' : t('No hay ningún Arduino en la placa.');
    boardSel.disabled = list.length < 2;
    boardSel.title = list.length < 2
      ? (hay ? t('Solo hay un Arduino en la placa: no hay nada que elegir') : sinMcu)
      : '';
    modelSel.value = getBoard(comp() && comp().board).id;
    modelSel.disabled = !hay;
    exSel.disabled = !hay;
    for (const s of [modelSel, exSel]) {
      s.title = sinMcu;
      if (hay) s.removeAttribute('aria-describedby');
      else s.setAttribute('aria-describedby', 'ideEmptyMsg');
    }
    q('.ide-empty').hidden = hay;
    q('.ide-work').hidden = !hay;
    for (const name of ['verify', 'upload', 'stop', 'reset']) {
      const b = btn(name);
      if (b) b.disabled = !hay;
    }
  }

  function loadCode() {
    const c = comp();
    const code = c ? (c.code || '') : '';
    if (ta.value !== code) ta.value = code;
    errLine = 0;
    paintCode();
    paintState();
  }

  function select(id) {
    sel = id;
    syncBoards();
    loadCode();
    if (env.onSelect) env.onSelect(id);
  }

  /* --- compilar y subir --- */
  function verify(quiet) {
    const c = comp();
    if (!c) return null;
    const res = compile(ta.value, { board: c.board });
    clearLog();
    errLine = 0;
    if (!res.ok) {
      const e = res.errors[0];
      errLine = e.line || 0;
      log(`<b>${t('Error de compilación')}</b> · ${t('línea {l}, columna {c}', { l: e.line, c: e.col })}: ${esc(msgOf(e))}`, 'err');
      log(esc(t('Corrige el error y vuelve a pulsar Verificar.')), 'dim');
      paintCode();
      jumpTo(e.line, e.col);
      env.setStatus(t('El sketch tiene un error en la línea {l}.', { l: e.line }), true);
      return null;
    }
    for (const w of res.warnings) log(`${t('Aviso')} · ${t('línea {l}', { l: w.line })}: ${esc(msgOf(w))}`, 'warn');
    /* La RAM que se compara es la de la placa elegida: decirle «de 2048» a
       quien compila para un ESP32 sería mentira. */
    const bd = getBoard(c.board);
    const maxRam = bd.ramBytes >= 8192
      ? Math.round(bd.ramBytes / 1024) + ' KB'
      : String(bd.ramBytes);
    log(esc(t('Compilado sin errores. Las variables globales usan {n} bytes de RAM (de {max}).', { n: res.ram, max: maxRam })), 'ok');
    paintCode();
    if (!quiet) env.setStatus(t('Sketch verificado: sin errores.'));
    return res;
  }

  function upload() {
    const c = comp();
    if (!c) return;
    if (!verify(true)) return;
    stopOne(c.id, true);
    const m = attachMcu(() => env.getLab(), c, {
      onSettle: () => { dirty = true; },
      onSerial: text => { appendSerial(text); plotter.push(text, (m.vt || 0) / 1e6); },
      onWarn: msg => log(`${t('Aviso')}: ${esc(msgOf(msg))}`, 'warn'),
      /* El depurador necesita que cada sentencia avise de su línea; sin
         esto, `$ln()` no se emite y los puntos de ruptura no paran nada. */
      debug: true
    });
    m.speed = SPEEDS[speedIx];
    m.setBreakpoints([...bps]);
    runs.set(c.id, m);
    m.reset();
    serialText = '';
    out.textContent = '';
    plotter.clear();
    log(esc(t('Subido. El Arduino ejecuta el sketch.')), 'ok');
    env.setStatus(t('Sketch subido a {name}.', { name: c.name || c.id }));
    dirty = true;
    start();
  }

  function stopOne(id, silent) {
    const m = runs.get(id);
    if (!m) return;
    m.stop();
    runs.delete(id);
    const c = mcuComps().find(x => x.id === id);
    if (c) c._mcu = null;
    dirty = true;
    if (!silent) {
      log(esc(t('Detenido.')), 'dim');
      env.setStatus(t('Arduino detenido.'));
    }
  }

  function resetOne() {
    const c = comp();
    const m = c && runs.get(c.id);
    if (!m) { upload(); return; }
    m.reset();
    serialText = '';
    out.textContent = '';
    log(esc(t('Reiniciado: el sketch vuelve a empezar por setup().')), 'dim');
    dirty = true;
    start();
  }

  function jumpTo(line, col) {
    const lines = ta.value.split('\n');
    let pos = 0;
    for (let i = 0; i < Math.max(0, line - 1) && i < lines.length; i++) pos += lines[i].length + 1;
    pos += Math.max(0, (col || 1) - 1);
    try { ta.focus({ preventScroll: true }); ta.setSelectionRange(pos, pos); } catch (_) { /* nada */ }
    const lh = parseFloat(getComputedStyle(ta).lineHeight) || 18;
    ta.scrollTop = Math.max(0, (line - 4) * lh);
    syncScroll();
  }

  /* --- monitor serie --- */
  function appendSerial(text) {
    serialText += text;
    if (serialText.length > 20000) serialText = serialText.slice(-16000);
    out.textContent = serialText;
    if (autoscroll) out.scrollTop = out.scrollHeight;
  }

  /* --- bucle de los micros --- */
  function start() {
    if (raf) return;
    lastT = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function frame(now) {
    raf = 0;
    const dt = Math.min(100, Math.max(0, now - lastT));
    lastT = now;
    relink();
    let alive = 0;
    let txWas = false;
    for (const [id, m] of runs) {
      if (m.state !== 'running') continue;
      txWas = txWas || m.txBlink > m.vt;
      m.run(dt);
      if (m.state === 'error') {
        log(`<b>${t('Error al ejecutar')}</b>${m.error.line ? ' · ' + t('línea {l}', { l: m.error.line }) : ''}: ${esc(msgOf(m.error))}`, 'err');
        env.setStatus(t('El sketch se ha parado por un error.'), true);
        errLine = m.error.line || 0;
        paintCode();
        dirty = true;
      }
      if (m.state === 'running') alive++;
      if (txWas !== (m.txBlink > m.vt)) dirty = true;
      void id;
    }
    /* Repintar como mucho a ~16 Hz: el 3D se reconstruye entero en cada
       repintado y un sketch que conmuta cada milisegundo no se vería mejor
       a 60 Hz, sólo iría peor. */
    if (dirty && now - lastPaint > 60) {
      dirty = false;
      lastPaint = now;
      env.refresh();
    }
    paintState();
    syncDebug(false);
    if (alive || dirty) raf = requestAnimationFrame(frame);
  }

  /* Si la aplicación cambió el laboratorio (deshacer, abrir), los micros
     se vuelven a enganchar a sus piezas o se paran si la pieza ya no
     existe. */
  function relink() {
    const L = lab();
    if (!L) return;
    for (const [id, m] of runs) {
      const c = L.comps.find(x => x.id === id && x.kind === 'mcu');
      if (!c) { m.stop(); runs.delete(id); dirty = true; continue; }
      if (c._mcu !== m) c._mcu = m;
    }
  }

  let lastStateText = '';
  function paintState() {
    const c = comp();
    const m = c && runs.get(c.id);
    let txt;
    let cls = '';
    if (!m) txt = t('Sin cargar');
    else if (m.state === 'running' && m.paused) { txt = t('En pausa · línea {n}', { n: m.line || 0 }); cls = 'pause'; }
    else if (m.state === 'running') {
      const secs = (m.vt / 1e6).toFixed(1).replace('.', ',');
      const pct = Math.round(m.lag * 100);
      txt = t('Ejecutando · {s} s', { s: secs }) + (pct < 97 ? ' · ' + t('{p} % del tiempo real', { p: pct }) : '');
      cls = 'run';
    } else if (m.state === 'error') { txt = t('Parado por un error'); cls = 'err'; }
    else if (m.state === 'done') txt = t('Terminado');
    else txt = t('Detenido');
    const key = txt + cls;
    if (key !== lastStateText) {
      lastStateText = key;
      stateEl.textContent = txt;
      stateEl.className = 'ide-state ' + cls;
    }
    baudEl.textContent = m && m.serialOn ? t('{b} baudios', { b: m.baud || 9600 }) : '';
    const up = btn('stop');
    if (up) up.disabled = !m || m.state !== 'running';
  }

  /* --- eventos --- */
  ta.addEventListener('input', () => {
    const c = comp();
    if (c) {
      c.code = ta.value;
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => env.onCode && env.onCode(c), 400);
    }
    if (errLine) errLine = 0;
    paintCode();
  });
  ta.addEventListener('scroll', syncScroll);
  ta.addEventListener('keydown', ev => {
    /* Punto de ruptura sin ratón (la canaleta no recibe foco): Ctrl+B en la
       línea donde está el cursor. */
    if ((ev.ctrlKey || ev.metaKey) && !ev.altKey && (ev.key === 'b' || ev.key === 'B')) {
      ev.preventDefault();
      const n = ta.value.slice(0, ta.selectionStart).split('\n').length;
      if (bps.has(n)) bps.delete(n); else bps.add(n);
      for (const m of runs.values()) m.setBreakpoints([...bps]);
      paintCode();
      syncDebug(true);
      return;
    }
    if (ev.key === 'Tab' && !ev.ctrlKey && !ev.altKey) {
      ev.preventDefault();
      const a = ta.selectionStart, b = ta.selectionEnd;
      ta.setRangeText('  ', a, b, 'end');
      ta.dispatchEvent(new Event('input'));
      return;
    }
    if (ev.key === 'Enter' && !ev.ctrlKey && !ev.altKey && !ev.shiftKey) {
      /* Mantener la sangría de la línea anterior, y sumar un nivel tras «{». */
      const a = ta.selectionStart;
      const before = ta.value.slice(0, a);
      const line = before.slice(before.lastIndexOf('\n') + 1);
      let ind = (/^[ \t]*/.exec(line) || [''])[0];
      if (/\{\s*$/.test(line)) ind += '  ';
      ev.preventDefault();
      ta.setRangeText('\n' + ind, a, ta.selectionEnd, 'end');
      ta.dispatchEvent(new Event('input'));
      return;
    }
    /* Los atajos del IDE de Arduino: Ctrl+R verifica, Ctrl+U sube. */
    if ((ev.ctrlKey || ev.metaKey) && (ev.key === 'r' || ev.key === 'R')) { ev.preventDefault(); verify(); }
    if ((ev.ctrlKey || ev.metaKey) && (ev.key === 'u' || ev.key === 'U')) { ev.preventDefault(); upload(); }
  });

  /* Y valen desde toda la página, no sólo con el cursor dentro del sketch.
     El `title` de los botones está en la barra del IDE, que se ve siempre, y
     promete «(Ctrl+R)» sin decir «con el cursor en el código»: tal como
     estaba, pulsarlo desde cualquier otro sitio no hacía nada. Se calla
     cuando el IDE no está a la vista y cuando se escribe en un campo. */
  document.addEventListener('keydown', ev => {
    if (ev.target === ta) return;                    // ése ya lo lleva el de arriba
    if (!(ev.ctrlKey || ev.metaKey) || ev.altKey) return;
    if (!bar.offsetWidth) return;                    // el IDE no está en pantalla
    const tag = (ev.target && ev.target.tagName) || '';
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(tag)) return;
    const k = String(ev.key).toLowerCase();
    if (k === 'r') { ev.preventDefault(); verify(); }
    else if (k === 'u') { ev.preventDefault(); upload(); }
  });

  bar.addEventListener('click', ev => {
    const b = ev.target.closest('[data-ide]');
    if (!b || b.disabled) return;
    const what = b.getAttribute('data-ide');
    if (what === 'verify') verify();
    else if (what === 'upload') upload();
    else if (what === 'stop') { const c = comp(); if (c) stopOne(c.id); }
    else if (what === 'reset') resetOne();
  });
  boardSel.addEventListener('change', () => select(boardSel.value));

  /* ---------- el modelo de placa (plan 06 · N-07) ----------
     El compilador y el motor ya sabían de Uno, ESP32 y Pico desde el
     principio (`boards.js`), pero no había forma de elegir desde la
     interfaz: toda pieza nacía siendo un Uno. Esto es la puerta que
     faltaba. Al cambiar de modelo se para el micro, se recompila el mismo
     sketch con las constantes de la placa nueva y, si estaba corriendo,
     se vuelve a subir, para que el cambio se vea en el acto. */
  modelSel.addEventListener('change', () => {
    const c = comp();
    if (!c) return;
    const id = modelSel.value;
    if (getBoard(c.board).id === id) return;
    const corriendo = runs.has(c.id);
    stopOne(c.id, true);
    c.board = id;
    /* La placa va dentro de la pieza, como el sketch: viaja con el montaje. */
    if (env.onCode) env.onCode(c);
    syncBoards();
    /* El montaje se vuelve a armar con la placa nueva: la pieza dibujada es
       otra (otro contorno, otras cotas, otras patas), así que la vista no
       puede seguir con el modelo de antes. Sin esto el 2D seguía enseñando
       el Uno hasta que algo más rehiciera la placa. */
    if (env.refresh) env.refresh();
    const b = getBoard(id);
    /* Se compila primero y se cuenta la placa después: `verify()` empieza
       limpiando la consola, así que lo que se escriba antes se pierde. */
    const res = verify(true);
    log(`${t('Placa')} · <b>${esc(b.name)}</b> · ${b.mcu} · ${b.vcc} V · ${b.clockMHz} MHz · ${1 << b.adcBits} ${t('niveles de ADC')}`, 'ok');
    if (b.nIO > MCU_IO_PINS) {
      /* Decirlo en vez de dejarlo a la imaginación: la pieza dibujada —sea
         la del Uno, la del ESP32 o la de la Pico— saca 20 patas de propósito
         general y no tiene sitio para más. */
      log(esc(t('La pieza dibujada saca {n} patas: de esta placa sólo se pueden cablear las {a}–{b}.', { n: MCU_IO_PINS, a: 0, b: MCU_IO_PINS - 1 })), 'warn');
    }
    if (res && corriendo) upload();
    else env.setStatus(t('Placa cambiada a {name}.', { name: b.name }));
  });
  /* Cargar un ejemplo en el editor. Es una función y no un trozo del
     `change` porque hay dos caminos que tienen que hacer exactamente lo
     mismo: elegirlo en el desplegable y llegar con `?ejemplo=` en la URL.
     Y no mira si hay placa: el código se puede leer aunque no haya nada
     que lo ejecute —eso es lo que hacía que las plantillas de Arduino
     abrieran siempre el parpadeo—. */
  function aplicarEjemplo(id) {
    const ex = SKETCHES.find(s => s.id === id);
    if (!ex) return false;
    ta.value = ex.code;
    ta.dispatchEvent(new Event('input'));
    clearLog();
    log(esc(t('Ejemplo cargado: {name}. Lee la cabecera para ver cómo se cablea y pulsa Subir.', { name: t(ex.name) })), 'dim');
    return true;
  }

  exSel.addEventListener('change', () => {
    const id = exSel.value;
    exSel.value = '';
    if (!comp()) return;
    aplicarEjemplo(id);
  });
  speedSel.addEventListener('change', () => {
    speedIx = Number(speedSel.value) || 0;
    for (const m of runs.values()) m.speed = SPEEDS[speedIx];
  });
  root.addEventListener('click', ev => {
    const b = ev.target.closest('[data-ide]');
    if (!b) return;
    const what = b.getAttribute('data-ide');
    if (what === 'add') {
      const c = env.addUno(DEFAULT_SKETCH);
      if (c) select(c.id);
    } else if (what === 'clear') {
      serialText = '';
      out.textContent = '';
      plotter.clear();
    } else if (what === 'vtext') setSerialView(false);
    else if (what === 'vplot') setSerialView(true);
  });
  q('[data-ide="auto"]').addEventListener('change', ev => { autoscroll = ev.target.checked; });
  q('[data-ide="form"]').addEventListener('submit', ev => {
    ev.preventDefault();
    const inp = q('[data-ide="in"]');
    const c = comp();
    const m = c && runs.get(c.id);
    if (!m || m.state !== 'running') {
      env.setStatus(t('Sube el sketch antes de mandarle nada.'), true);
      return;
    }
    m.sendSerial(inp.value + q('[data-ide="eol"]').value);
    inp.value = '';
  });

  syncBoards();
  loadCode();

  /* `digital.html?ejemplo=blink` (V6.02): la portada y las lecciones enlazan a
     un sketch ya cargado. Si no hay placa se añade una, y el sketch se pone
     por el mismo camino que el desplegable —`aplicarEjemplo()`—, que es el
     que sabe dejar el editor y el registro como están cuando se elige uno a
     mano. */
  (function desdeLaUrl() {
    let pedido = null;
    try { pedido = new URLSearchParams(location.search).get('ejemplo'); } catch (_) { return; }
    if (!pedido || !SKETCHES.some(s => s.id === pedido)) return;
    /* El sketch se pone cuando la página ha terminado de arrancar, y no
       aquí mismo: este módulo se monta ANTES de que el arranque monte su
       ejemplo, y montarlo rehace el laboratorio entero —con su placa y su
       parpadeo—, así que lo que se escribiera aquí se perdía. Pasaba con
       `?ejemplo=boton` y `?ejemplo=semaforo`, que abrían el parpadeo
       mientras la lección prometía otro sketch (V6.10). La pestaña se
       pulsa en el mismo momento, por lo mismo: el arranque devuelve la
       vista que tenía guardada. */
    const abrirIde = async () => {
      if (!comp()) { const c = env.addUno(DEFAULT_SKETCH); if (c) select(c.id); }
      /* Lo que hay en el editor es del usuario y no es el parpadeo de
         fábrica: se pregunta, como en los otros entornos. Lo que trae la
         URL manda sobre el ejemplo montado, pero no sobre el trabajo de
         alguien sin avisar. */
      const actual = (ta.value || '').trim();
      const propio = actual && actual !== DEFAULT_SKETCH.trim();
      if (propio && !(await askConfirm(t('Se reemplazará el sketch que tienes escrito. ¿Continuar?')))) {
        const tab0 = document.querySelector('[data-view="ide"]');
        if (tab0) tab0.click();
        return;
      }
      aplicarEjemplo(pedido);
      const tab = document.querySelector('[data-view="ide"]');
      if (tab) tab.click();
    };
    if (document.readyState === 'complete') setTimeout(abrirIde, 0);
    else window.addEventListener('load', () => setTimeout(abrirIde, 0), { once: true });
    try { history.replaceState(null, '', location.pathname); } catch (_) { /* nada que limpiar */ }
  })();

  return {
    /* La placa ha cambiado (se añadió o se quitó un Arduino). */
    sync() { syncBoards(); if (comp() && ta.value !== (comp().code || '')) loadCode(); else paintState(); },
    select,
    relink,
    running: () => [...runs.values()].some(m => m.state === 'running'),
    /* Para las sondas: el micro del Arduino elegido. */
    mcu: id => runs.get(id || sel) || null,
    serial: () => serialText,
    plot: () => plotter.series(),
    verify, upload,
    stopAll() { for (const id of [...runs.keys()]) stopOne(id, true); },
    /* La aplicación movió una pata por su cuenta (pulsador, interruptor):
       las interrupciones tienen que enterarse. */
    sense() { for (const m of runs.values()) m.sense(); if (runs.size) start(); }
  };
}

export { DEFAULT_SKETCH, fill };
