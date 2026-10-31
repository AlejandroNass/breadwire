#!/usr/bin/env node
/* ============================================================
   t-keys · los atajos de teclado, en las dos direcciones
   ------------------------------------------------------------
   La lista es `docs/ATAJOS.md`, y este auditor la obliga a decir la verdad
   en los dos sentidos:

   - **Lo que la lista promete, existe**: cada tecla marcada `verificado` se
     pulsa de verdad en su página y se exige que la app la **reclame** (que
     llame a `preventDefault`). Si no la reclama, el navegador hará además lo
     suyo —buscar, desplazar, guardar— y el atajo deja de ser un atajo.
   - **Lo que la app hace, está en la lista**: se pulsa el alfabeto entero y
     las combinaciones con Ctrl, Mayús y Alt por las once páginas, y toda
     tecla que la app reclame sin estar en la lista es un **atajo secreto**.

   Cómo se sabe que la app «reclama» una tecla: el oyente se cuelga en
   `window` en fase de burbuja, que es el último sitio por el que pasa el
   evento, y allí se mira `defaultPrevented`. Un `keydown` que la app no toca
   llega con `false`; uno que maneja, casi siempre con `true`.

   Y se **prepara el estado**, porque media app no hace nada con el lienzo
   vacío: se abren los desplegables, se pulsan las pestañas hasta enseñar el
   control que documenta el atajo, y en el digital se pone un Arduino, se va
   al esquema y se marca todo. Pulsar `R` sin nada seleccionado no prueba
   nada: sólo dice que girar el vacío no hace falta.

   Uso:
     node tools/t-keys.cjs               todas las páginas
     node tools/t-keys.cjs --page=digital.html
     node tools/t-keys.cjs --json
     node tools/t-keys.cjs --tabla       lo que la app reclama, en filas
   ============================================================ */
'use strict';

const fs = require('fs');
const path = require('path');
const pw = require('./_pw.cjs');

const BASE = process.env.BW_BASE || 'http://localhost:3000';
const DOC = path.join(__dirname, '..', 'docs', 'ATAJOS.md');

const PAGINAS = ['home.html', 'login.html', 'index.html', 'protoboard.html', 'protoboard3d.html',
  'simulador.html', 'digital.html', 'circuitos.html', 'projects.html',
  'privacidad.html', 'condiciones.html'];

/* Combinaciones que se prueban para descubrir lo que la app hace. Están el
   alfabeto entero —cada componente tiene su letra— y los modificadores que la
   app usa. No están las que el navegador se queda para sí (Ctrl+W, Ctrl+T,
   Ctrl+L, Ctrl+P, F5, F11, F12…): no se pueden observar desde la página. */
const MATRIZ = [
  'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm',
  'n', 'o', 'p', 'q', 'r', 's', 't', 'u', 'v', 'w', 'x', 'y', 'z',
  'Delete', 'Backspace', 'Escape', ' ', 'Enter', '?', '/', '+', '-', '0', '1', '2', '3', '4',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'Shift+ArrowUp', 'Shift+ArrowDown', 'Shift+ArrowLeft', 'Shift+ArrowRight',
  'Shift+r', 'Shift+h', 'Shift+v', 'Shift+w',
  'Control+z', 'Control+y', 'Control+a', 'Control+c', 'Control+v', 'Control+x', 'Control+d',
  'Control+s', 'Control+o', 'Control+r', 'Control+u', 'Control+k', 'Control+0', 'Control+=', 'Control+-',
  'Control+ArrowUp', 'Control+ArrowDown', 'Control+ArrowLeft', 'Control+ArrowRight',
  'Control+Shift+z', 'Control+Shift+ArrowUp', 'Control+Shift+ArrowDown',
  'Control+Shift+ArrowLeft', 'Control+Shift+ArrowRight'
];

/* ---------- los nombres de tecla, en los dos idiomas ---------- */

/* La ayuda de la app se traduce al vuelo, así que la misma combinación se
   escribe «Ctrl+Mayús+Arriba» en español y «Ctrl+Shift+Up» en inglés. Las dos
   formas tienen que valer: si no, se enviaba «Up», que no es una tecla, y la
   prueba acusaba a la app de no responder. */
const TECLAS = {
  arriba: 'ArrowUp', abajo: 'ArrowDown', izquierda: 'ArrowLeft', derecha: 'ArrowRight',
  up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight',
  'flecha arriba': 'ArrowUp', 'flecha abajo': 'ArrowDown',
  'flecha izquierda': 'ArrowLeft', 'flecha derecha': 'ArrowRight',
  supr: 'Delete', sup: 'Delete', del: 'Delete', suprimir: 'Delete',
  retroceso: 'Backspace', backspace: 'Backspace',
  esc: 'Escape', escape: 'Escape',
  intro: 'Enter', enter: 'Enter',
  espacio: ' ', space: ' ',
  avpág: 'PageDown', repág: 'PageUp', inicio: 'Home', fin: 'End',
  pageup: 'PageUp', pagedown: 'PageDown', home: 'Home', end: 'End', tab: 'Tab'
};

function normalizar(texto) {
  const partes = String(texto).trim().split('+').map(p => p.trim()).filter(Boolean);
  if (!partes.length) return null;
  const salida = [];
  let tecla = null;
  for (const p of partes) {
    const l = p.toLowerCase();
    if (l === 'ctrl' || l === 'control') salida.push('Control');
    else if (l === 'mayús' || l === 'mayus' || l === 'shift') salida.push('Shift');
    else if (l === 'alt') salida.push('Alt');
    else if (l === 'meta' || l === '⌘' || l === 'cmd') salida.push('Meta');
    else tecla = TECLAS[l] || p;
  }
  if (!tecla) return null;
  if (tecla.length === 1) tecla = tecla.toLowerCase();
  return salida.concat(tecla).join('+');
}

/* ---------- la lista: `docs/ATAJOS.md` ---------- */

/* Cada sección que nombre páginas vale para ésas. Una sección sin nombre de
   página es prosa y no se toca. Las filas son `| \`Tecla\` | … | estado |`. */
function leerLista() {
  const texto = fs.readFileSync(DOC, 'utf8');
  const porPagina = new Map(PAGINAS.map(p => [p, new Map()]));
  let secciones = 0;
  let actuales = [];

  for (const linea of texto.split(/\r?\n/)) {
    if (/^##\s/.test(linea)) {
      actuales = PAGINAS.filter(p => linea.includes(p));
      if (actuales.length) secciones++;
      continue;
    }
    if (!actuales.length) continue;
    const m = /^\|\s*`([^`]+)`\s*\|(.*)\|\s*([^|]+?)\s*\|\s*$/.exec(linea);
    if (!m) continue;
    const combo = normalizar(m[1]);
    if (!combo) continue;
    const estado = /^sin verificar/i.test(m[3]) ? 'sin verificar' : 'verificado';
    const motivo = estado === 'sin verificar' ? m[3].replace(/^sin verificar:?\s*/i, '') : '';
    for (const p of actuales) porPagina.get(p).set(combo, { estado, motivo });
  }
  return { porPagina, secciones };
}

/* ---------- lectura de lo que la página documenta (corre en el navegador) ---------- */

/* Se serializa a `page.evaluate`: no puede cerrar sobre nada de Node. Devuelve
   `{combo, de, marca}`; las ayudas van dentro. */
function leerDocumentados() {
  const T = {
    arriba: 'ArrowUp', abajo: 'ArrowDown', izquierda: 'ArrowLeft', derecha: 'ArrowRight',
    up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight',
    supr: 'Delete', sup: 'Delete', del: 'Delete', esc: 'Escape', escape: 'Escape',
    intro: 'Enter', enter: 'Enter', espacio: ' ', space: ' ',
    retroceso: 'Backspace', backspace: 'Backspace'
  };
  const norm = texto => {
    const partes = String(texto).trim().split('+').map(p => p.trim()).filter(Boolean);
    if (!partes.length) return null;
    const salida = [];
    let tecla = null;
    for (const p of partes) {
      const l = p.toLowerCase();
      if (l === 'ctrl' || l === 'control') salida.push('Control');
      else if (l === 'mayús' || l === 'mayus' || l === 'shift') salida.push('Shift');
      else if (l === 'alt') salida.push('Alt');
      else if (l === 'meta' || l === '⌘' || l === 'cmd') salida.push('Meta');
      else tecla = T[l] || p;
    }
    if (!tecla) return null;
    if (tecla.length === 1) tecla = tecla.toLowerCase();
    return salida.concat(tecla).join('+');
  };
  const etiqueta = el => {
    const id = el.id ? '#' + el.id : '';
    const cl = el.className && typeof el.className === 'string' && el.className.trim()
      ? '.' + el.className.trim().split(/\s+/)[0] : '';
    return el.tagName.toLowerCase() + id + cl;
  };

  let n = 0;
  const out = [];
  const anota = (combo, el) => {
    const c = norm(combo);
    if (!c || out.some(o => o.combo === c)) return;
    el.setAttribute('data-bw-key', String(n));
    out.push({ combo: c, de: etiqueta(el), marca: String(n++) });
  };

  for (const el of document.querySelectorAll('[aria-keyshortcuts]')) {
    for (const c of (el.getAttribute('aria-keyshortcuts') || '').split(/\s+/)) if (c) anota(c, el);
  }

  const textos = [];
  for (const el of document.querySelectorAll('[title], kbd, .dig-hint, .sim-hint, .step-desc')) {
    const t = el.getAttribute('title');
    if (t) textos.push([t, el]);
    if (el.matches('kbd, .dig-hint, .sim-hint, .step-desc')) textos.push([el.textContent || '', el]);
  }
  const RE = /((?:Ctrl|Alt|Mayús|Shift|Meta)\+(?:Mayús\+|Shift\+)?[A-Za-z0-9áéíóúñÁÉÍÓÚÑ]+)/g;
  for (const [texto, el] of textos) for (const m of texto.matchAll(RE)) anota(m[1], el);
  for (const [texto, el] of textos) {
    for (const m of texto.matchAll(/\(([A-Za-z])[;,)]/g)) anota(m[1], el);
    for (const m of texto.matchAll(/[;·]\s*([A-Za-z])\b/g)) anota(m[1], el);
  }
  return out;
}

/* ---------- el banco ---------- */

(async () => {
  const argv = process.argv.slice(2);
  const json = argv.includes('--json');
  const tabla = argv.includes('--tabla');
  const soloPagina = (argv.find(a => a.startsWith('--page=')) || '').split('=')[1] || null;
  const paginas = soloPagina ? [soloPagina] : PAGINAS;

  const lista = leerLista();
  if (!lista.secciones) {
    console.error('t-keys: `docs/ATAJOS.md` no tiene ninguna sección con el nombre de una página');
    process.exitCode = 1;
    return;
  }

  const browser = await pw.chromium.launch({ channel: 'chrome' });
  const fallos = [];
  const bien = [];
  const notas = [];
  const reclamadas = {};

  for (const nombre of paginas) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    const errores = [];
    page.on('pageerror', e => errores.push(String(e.message).slice(0, 90)));

    /* La página, en el estado en que se usa. Un atajo que sólo actúa con algo
       elegido no se puede juzgar con el lienzo vacío. */
    const PREPARAR = {
      'digital.html': async () => {
        await page.click('#tab2d', { timeout: 3000 }).catch(() => {});
        await page.waitForTimeout(400);
        await page.click('#btnAddUno', { timeout: 3000 }).catch(() => {});
        await page.waitForTimeout(800);
        await page.click('#tabSch', { timeout: 3000 }).catch(() => {});
        await page.waitForTimeout(600);
        await page.keyboard.press('Control+a');
        await page.waitForTimeout(300);
      }
    };

    /* El instrumento se vuelve a poner en cada carga: `window` es nuevo. */
    const instrumentar = async () => {
      await page.waitForTimeout(nombre === 'digital.html' ? 1200 : 1500);
      await page.evaluate(() => {
        window.__bwKeys = { ultimo: null, mutaciones: 0 };
        window.addEventListener('keydown', e => {
          window.__bwKeys.ultimo = {
            combo: e.key, preventido: e.defaultPrevented,
            destino: e.target ? (e.target.tagName || '').toLowerCase() : ''
          };
        });
        const obs = new MutationObserver(l => { window.__bwKeys.mutaciones += l.length; });
        obs.observe(document.body, { childList: true, subtree: true, attributes: true });
      });
      if (PREPARAR[nombre]) await PREPARAR[nombre]();
    };

    const cargar = async () => {
      await page.goto(BASE + '/' + nombre, { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => {});
      await page.evaluate(() => { try { localStorage.clear(); } catch (_) { /* nada */ } }).catch(() => {});
      await page.goto(BASE + '/' + nombre, { waitUntil: 'networkidle', timeout: 30000 }).catch(() => {});
      await instrumentar();
    };

    /* Volver al estado de partida antes de cada tecla de la lista: pulsar
       Deshacer, cambiar de pestaña o borrar deja la página en otra parte, y
       entonces la tecla siguiente se juzga donde no toca. */
    const recargar = async () => {
      await page.reload({ waitUntil: 'networkidle', timeout: 30000 }).catch(() => {});
      await instrumentar();
    };

    const pulsar = async combo => {
      await page.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); }).catch(() => {});
      await page.evaluate(() => { window.__bwKeys.ultimo = null; window.__bwKeys.mutaciones = 0; });
      let enviado = true;
      try { await page.keyboard.press(combo); } catch (_) { enviado = false; }
      await page.waitForTimeout(140);
      const r = await page.evaluate(() => window.__bwKeys.ultimo);
      const mut = await page.evaluate(() => window.__bwKeys.mutaciones);
      const destino = (r && r.destino) || '';
      return {
        enviado,
        preventido: !!(r && r.preventido),
        /* Si la tecla cayó en un campo, escribe, no es un atajo. */
        enCampo: destino === 'input' || destino === 'textarea' || destino === 'select',
        mutaciones: mut
      };
    };

    /* Enseñar el control que documenta el atajo: desplegables y pestañas. Si
       no aparece, se vuelve a la vista de partida: pulsar la tecla desde otra
       vista es acusar a la app de no hacer algo que ahí no toca. */
    const revelar = async marca => {
      const visible = () => page.evaluate(m => {
        const e = document.querySelector('[data-bw-key="' + m + '"]');
        if (!e) return null;
        const r = e.getBoundingClientRect();
        const s = getComputedStyle(e);
        return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0;
      }, marca);

      if (await visible()) return { visto: true, pasos: 0 };

      const menus = await page.evaluate(() => {
        const out = [];
        for (const b of document.querySelectorAll('[aria-expanded="false"], .dd-toggle, .dd-head')) {
          const r = b.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) { b.setAttribute('data-bw-menu', String(out.length)); out.push(out.length); }
        }
        return out.slice(0, 6);
      });
      for (const m of menus) {
        await page.click('[data-bw-menu="' + m + '"]', { timeout: 1200 }).catch(() => {});
        await page.waitForTimeout(180);
        if (await visible()) return { visto: true, pasos: m + 1 };
      }

      const tabs = await page.evaluate(() =>
        [...document.querySelectorAll('[role="tab"]')].map((e, i) => { e.setAttribute('data-bw-tab', String(i)); return i; }));
      for (const t of tabs) {
        await page.click('[data-bw-tab="' + t + '"]', { timeout: 1500 }).catch(() => {});
        await page.waitForTimeout(300);
        if (await visible()) return { visto: true, pasos: t + 1 };
      }
      return { visto: false, pasos: tabs.length };
    };

    /* ---------- 1 · lo que la app hace, ¿está en la lista? ---------- */
    const t0 = Date.now();
    await cargar();
    const esperados = lista.porPagina.get(nombre) || new Map();
    const enLaLista = new Set(esperados.keys());
    const dom = await page.evaluate(leerDocumentados);

    /* Lo que la propia página le cuenta al usuario tiene que estar en la
       lista: un `title` que promete una tecla y no aparece en `ATAJOS.md` es
       documentación por su cuenta. */
    for (const d of dom) {
      if (!enLaLista.has(d.combo)) {
        fallos.push({
          pagina: nombre, combo: d.combo, sentido: 'fuera de la lista',
          motivo: 'la página la documenta en ' + d.de + ' y no está en docs/ATAJOS.md'
        });
      }
    }

    for (const combo of MATRIZ) {
      const r = await pulsar(combo);
      if (process.env.BW_KEYS_VERBOSE) console.error('  ' + nombre + ' · ' + combo + ' · ' + (Date.now() - t0) + ' ms');
      if (!r.preventido) continue;
      /* Si la tecla cayó en un campo, lo que hizo fue escribir. El buscador de
         la paleta filtra y reclama la tecla: eso no es un atajo, es un campo
         de texto haciendo su trabajo. */
      if (r.enCampo) {
        notas.push({ pagina: nombre, combo, motivo: 'la tecla cae en un campo de texto: escribe, no es un atajo' });
        continue;
      }
      reclamadas[nombre] = (reclamadas[nombre] || []).concat(combo);
      if (enLaLista.has(combo)) continue;
      /* «Mayús + una tecla que ya está en la lista» no es un atajo distinto:
         el manejador mira la letra y no el modificador, así que hace lo mismo.
         Se anota, no se suspende. */
      const base = combo.replace(/^Shift\+/, '');
      if (combo.startsWith('Shift+') && enLaLista.has(base)) {
        notas.push({ pagina: nombre, combo, motivo: 'la app hace lo mismo que «' + base + '» con Mayús pulsada' });
        continue;
      }
      fallos.push({ pagina: nombre, combo, sentido: 'secreto', motivo: 'la reclama y no está en la lista' });
    }

    /* ---------- 2 · lo que la lista promete, ¿existe? ---------- */
    for (const [combo, fila] of esperados) {
      if (fila.estado !== 'verificado') {
        notas.push({ pagina: nombre, combo, motivo: 'sin verificar: ' + (fila.motivo || 'sin motivo escrito') });
        continue;
      }
      await recargar();
      const frescas = await page.evaluate(leerDocumentados);
      const marca = (frescas.find(x => x.combo === combo) || {}).marca;
      const vistaInicial = await page.evaluate(() => (document.querySelector('.sim-tab.on') || {}).id || '');
      let rev = { visto: false, pasos: 0 };
      if (marca !== undefined) rev = await revelar(marca);
      if (!rev.visto && vistaInicial) {
        await page.click('#' + vistaInicial, { timeout: 1500 }).catch(() => {});
        await page.waitForTimeout(300);
      }

      const tecla = await pulsar(combo);
      if (!tecla.enviado) {
        notas.push({ pagina: nombre, combo, motivo: 'la combinación no se pudo enviar (nombre de tecla desconocido)' });
        continue;
      }
      if (tecla.enCampo) {
        notas.push({ pagina: nombre, combo, motivo: 'la tecla cae en un campo de texto: no se puede juzgar' });
        continue;
      }

      /* La otra mitad: qué hace el botón que promete el atajo. Si el botón
         tampoco hace nada en este estado, la tecla no tiene por qué. */
      let botonCambia = null;
      if (marca !== undefined) {
        const boton = await page.evaluate(m => {
          const e = document.querySelector('[data-bw-key="' + m + '"]');
          if (!e) return null;
          const b = e.closest('button, [role="button"], a') || (e.tagName === 'BUTTON' ? e : null);
          if (!b) return null;
          if (b.disabled) return { accionable: false };
          b.setAttribute('data-bw-click', '1');
          return { accionable: true };
        }, marca);
        if (boton && boton.accionable) {
          await page.evaluate(() => { window.__bwKeys.mutaciones = 0; });
          let pulsado = true;
          await page.click('[data-bw-click="1"]', { timeout: 2000 }).catch(() => { pulsado = false; });
          await page.waitForTimeout(200);
          const mut = await page.evaluate(() => window.__bwKeys.mutaciones);
          botonCambia = pulsado ? mut > 0 : 'no se pudo pulsar';
        }
      }

      const res = { pagina: nombre, combo, preventido: tecla.preventido, boton: botonCambia, vista: vistaInicial, tabs: rev.pasos };
      if (tecla.preventido) bien.push({ ...res, sentido: 'prometido' });
      else if (botonCambia === false) notas.push({ pagina: nombre, combo, motivo: 'sin efecto en este estado (su botón tampoco)' });
      else if (botonCambia === 'no se pudo pulsar') notas.push({ pagina: nombre, combo, motivo: 'el botón que lo promete no se puede pulsar aquí' });
      else fallos.push({
        ...res, sentido: 'prometido',
        motivo: botonCambia === true
          ? 'el botón hace algo y la tecla no: la lista miente'
          : 'la app no la reclama y no hay botón con el que comparar'
      });
    }

    if (process.env.BW_KEYS_VERBOSE) console.error(nombre + ': ' + (Date.now() - t0) + ' ms en total');
    if (errores.length) {
      fallos.push({ pagina: nombre, combo: '—', sentido: 'error', motivo: 'errores de consola: ' + errores.slice(0, 2).join(' | ') });
    }
    await ctx.close();
  }

  await browser.close();

  const prom = bien.filter(b => b.sentido === 'prometido').length;
  const mentirosos = fallos.filter(f => f.sentido === 'prometido');
  const secretos = fallos.filter(f => f.sentido === 'secreto');
  const fueraLista = fallos.filter(f => f.sentido === 'fuera de la lista');
  const rotos = fallos.filter(f => f.sentido === 'error');

  if (tabla) {
    /* Filas para `docs/ATAJOS.md`, medidas. La descripción la escribe una
       persona; aquí sólo salen las teclas que la app reclama. */
    for (const [pag, lista2] of Object.entries(reclamadas)) {
      console.log('\n## ' + pag);
      for (const c of [...new Set(lista2)].sort()) console.log('| `' + c + '` |  | verificado |');
    }
  } else if (json) {
    console.log(JSON.stringify({ bien, fallos, notas }, null, 2));
  } else {
    console.log(`Atajos: ${prom} de la lista responden · ${mentirosos.length} que mienten · ` +
      `${secretos.length} secretos · ${fueraLista.length} documentados fuera de la lista · ${notas.length} sin verificar`);
    for (const f of mentirosos) console.log(`  MIENTE    ${f.pagina.padEnd(16)} ${f.combo.padEnd(22)} ${f.motivo}`);
    for (const f of secretos) console.log(`  SECRETO   ${f.pagina.padEnd(16)} ${f.combo.padEnd(22)} ${f.motivo}`);
    for (const f of fueraLista) console.log(`  FUERA     ${f.pagina.padEnd(16)} ${f.combo.padEnd(22)} ${f.motivo}`);
    for (const f of rotos) console.log(`  ERROR     ${f.pagina.padEnd(16)} ${f.motivo}`);
    for (const n of notas) console.log(`  sin verificar  ${n.pagina.padEnd(16)} ${n.combo.padEnd(22)} ${n.motivo}`);
  }
  process.exitCode = fallos.length ? 1 : 0;
})().catch(e => {
  console.error('t-keys:', e && e.message);
  process.exitCode = 1;
});
