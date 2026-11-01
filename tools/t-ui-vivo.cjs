/* ============================================================
   Sonda · los controles que nadie pulsaba (V1.02)
   ------------------------------------------------------------
   `cover-ui` enumera 1 036 controles y, cruzando con la evidencia que
   dejan las demás sondas, dice cuáles no pulsa nadie. Esta sonda es la
   que va a por ellos.

   Qué afirma, y qué no:

     · SÍ: el control **responde**. Al pulsarlo pasa algo observable —
       cambia el DOM, cambia el estado guardado, se abre un diálogo o
       cambia la URL — y no salta ningún error de consola.
     · NO: que haga lo *correcto*. Eso es la prueba de cada entorno, en
       su fase. Aquí se cierra el primer nivel: que no haya botones
       muertos.

   Cómo elige a quién pulsar: lee `tools/ui-manifest.json` y se queda con
   los controles visibles y habilitados **sin sonda declarada**. Cuando
   `cover-ui --declarar` le apunta los suyos, deja de pulsarlos: se
   mantiene sola y no repite trabajo.

   Cada clic se hace sobre una página recién cargada, para que un botón
   no ensucie al siguiente. Si aparece un diálogo, se cierra con Esc.

   Uso:  node tools/t-ui-vivo.cjs [--page=index.html] [--listar]
   ============================================================ */

const fs = require('fs');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');

const RAIZ = path.join(__dirname, '..');
const MANIFIESTO = path.join(__dirname, 'ui-manifest.json');

const argv = process.argv.slice(2);
const soloUna = (argv.find(a => a.startsWith('--page=')) || '').split('=')[1] || '';
const soloListar = argv.includes('--listar');

const PAGINAS = [
  'home.html', 'login.html', 'index.html', 'protoboard.html', 'protoboard3d.html',
  'simulador.html', 'digital.html', 'circuitos.html', 'projects.html',
  'privacidad.html', 'condiciones.html'
];

/* Lo que una persona hace antes de tocar los controles de esa página. Sin
   esto, la sonda acusa «tapado» donde lo que hay es un panel que se cierra. */
const PREPARAR = {
  'index.html': async page => {
    const x = page.locator('.bw-mis-x');
    if (await x.count().catch(() => 0)) {
      await x.first().click({ timeout: 2000 }).catch(() => {});
      await page.waitForTimeout(250);
    }
  }
};

const SELECTOR = [
  'button', 'input', 'select', 'textarea',
  '[role="button"]', '[role="tab"]', '[tabindex]:not([tabindex="-1"])'
].join(',');

function vivo(url) {
  return new Promise(resolve => {
    const req = http.get(url, res => { res.resume(); resolve(res.statusCode > 0); });
    req.on('error', () => resolve(false));
    req.setTimeout(1500, () => { req.destroy(); resolve(false); });
  });
}

function asegurarServidor() {
  return new Promise(async resolve => {
    const base = 'http://localhost:3000';
    if (await vivo(base + '/home.html')) return resolve({ base, servidor: null });
    const servidor = spawn(process.execPath, [path.join(__dirname, 'serve.js')], { stdio: 'ignore' });
    for (let i = 0; i < 40; i++) {
      await new Promise(r => setTimeout(r, 250));
      if (await vivo(base + '/home.html')) return resolve({ base, servidor });
    }
    resolve({ base, servidor });
  });
}

(async () => {
  const manifiesto = JSON.parse(fs.readFileSync(MANIFIESTO, 'utf8'));
  const cubiertos = new Set(
    (manifiesto.controles || []).filter(c => c.sonda).map(c => c.pagina + '|' + c.clave)
  );

  const { base, servidor } = await asegurarServidor();
  const pw = require('./_pw.cjs');
  const browser = await pw.chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext();
  /* El idioma se fija en ESPAÑOL en cada carga (V5.23). Sin esto, pulsar el
     botón de japonés deja la aplicación en japonés para el resto de la
     tanda, y las claves de los controles pasan a estar en japonés: el
     manifiesto y la evidencia dejan de hablar del mismo control. La prueba
     del botón sigue valiendo —al pulsarlo, la página cambia—, pero el
     siguiente control se busca donde toca. */
  await ctx.addInitScript(() => {
    try { localStorage.setItem('wireboard.lang.v1', 'es'); } catch (_) { /* sin almacén */ }
  });
  const page = await ctx.newPage();

  const errores = [];
  page.on('pageerror', e => errores.push(String(e.message).slice(0, 120)));

  const resultados = [];
  const notas = [];
  const paginas = soloUna ? [soloUna] : PAGINAS;

  for (const nombre of paginas) {
    let lista = [];
    try {
      await page.goto(base + '/' + nombre, { waitUntil: 'networkidle', timeout: 30000 });
      /* 800 ms y no 400: la lista de nodos de Análisis y la paleta del
         traductor se pintan después del primer resuelto. Con menos, la
         sonda decía «no existe» de controles que sí están. */
      await page.waitForTimeout(800);
      if (PREPARAR[nombre]) await PREPARAR[nombre](page);
      lista = await page.evaluate(sel => {
        const claveDe = function (el) {
          const id = el.id || '';
          const datos = Object.entries(el.dataset || {}).map(function (p) { return 'data-' + p[0] + '=' + p[1]; }).join(',');
          const texto = (el.textContent || el.value || el.getAttribute('aria-label') || '')
            .replace(/\s+/g, ' ').trim().slice(0, 40);
          return id ? 'id:' + id : datos ? 'data:' + datos : 'txt:' + el.tagName.toLowerCase() + ':' + texto;
        };
        const salida = [];
        for (const el of document.querySelectorAll(sel)) {
          const visible = (el.offsetWidth > 0 || el.offsetHeight > 0) &&
            getComputedStyle(el).visibility !== 'hidden';
          if (!visible) continue;
          if (el.disabled || el.getAttribute('aria-disabled') === 'true') continue;
          if (el.tagName === 'A') continue;
          salida.push({ clave: claveDe(el), texto: (el.textContent || el.value || '').replace(/\s+/g, ' ').trim().slice(0, 30) });
        }
        return salida;
      }, SELECTOR);
    } catch (e) {
      resultados.push({ pagina: nombre, clave: '(la página)', texto: '', ok: false, motivo: 'no abre: ' + String(e.message).split('\n')[0].slice(0, 60) });
      continue;
    }

    const pendientes = lista.filter(c => !cubiertos.has(nombre + '|' + c.clave));
    if (!pendientes.length) continue;

    if (soloListar) {
      console.log(`\n${nombre}  (${pendientes.length})`);
      for (const c of pendientes) console.log(`   ${c.clave}  «${c.texto}»`);
      continue;
    }

    for (const c of pendientes) {
      /* Página limpia para cada clic: un botón no debe ensuciar al siguiente. */
      let antes = null, despues = null, motivo = '';
      errores.length = 0;
      try {
        /* Aislamiento de verdad: se borra lo guardado y se recarga. Sin esto,
           «Limpiar» en Análisis dejaba el circuito vacío guardado y los clics
           siguientes se hacían sobre una página sin nodos. */
        await page.goto(base + '/' + nombre, { waitUntil: 'domcontentloaded', timeout: 30000 });
        await page.evaluate(() => { try { localStorage.clear(); } catch (_) {} }).catch(() => {});
        await page.goto(base + '/' + nombre, { waitUntil: 'networkidle', timeout: 30000 });
        await page.waitForTimeout(800);
        if (PREPARAR[nombre]) await PREPARAR[nombre](page);

        const foto = () => page.evaluate(() => ({
          nodos: document.querySelectorAll('*').length,
          html: document.body.innerHTML.length,
          svg: document.querySelectorAll('svg *').length,
          url: location.href,
          dialogo: document.querySelectorAll('dialog[open], .bw-ask').length,
          store: Object.keys(localStorage).map(k => k + ':' + String(localStorage.getItem(k) || '').length).join(','),
          activo: document.activeElement ? (document.activeElement.id || document.activeElement.tagName) : ''
        }));

        antes = await foto();

        /* El elemento se busca por su clave, no por posición: la lista de
           arriba y la página de abajo son la misma, pero el orden del DOM
           puede cambiar entre carga y carga. */
        const buscar = () => page.evaluateHandle(({ sel, buscada }) => {
        const claveDe = function (el) {
          const id = el.id || '';
          const datos = Object.entries(el.dataset || {}).map(function (p) { return 'data-' + p[0] + '=' + p[1]; }).join(',');
          const texto = (el.textContent || el.value || el.getAttribute('aria-label') || '')
            .replace(/\s+/g, ' ').trim().slice(0, 40);
          return id ? 'id:' + id : datos ? 'data:' + datos : 'txt:' + el.tagName.toLowerCase() + ':' + texto;
        };
          let oculto = null;
          for (const el of document.querySelectorAll(sel)) {
            if (claveDe(el) !== buscada) continue;
            /* La misma clave puede repetirse: la portada tiene los botones de
               idioma dos veces, y la primera copia está oculta. Se elige la
               que se ve, que es la que puede pulsar una persona. */
            if (el.offsetWidth > 0 || el.offsetHeight > 0) return el;
            if (!oculto) oculto = el;
          }
          return oculto;
        }, { sel: SELECTOR, buscada: c.clave });

        /* Algunos controles (las etiquetas de nodo de Análisis) los pinta el
           resolutor después: si no está, se le da otra vuelta antes de darlo
           por «sólo con estado». */
        let handle = await buscar();
        if (!handle.asElement()) {
          await page.waitForTimeout(900);
          handle = await buscar();
        }
        const el = handle.asElement();
        if (!el) {
          /* No es un botón muerto: es un control que sólo existe cuando la
             página tiene estado (las etiquetas de nodo de Análisis salen al
             cargar un circuito). Se anota y lo cubre la sonda de su entorno. */
          notas.push({ pagina: nombre, clave: c.clave, texto: c.texto });
          continue;
        }

        /* Muchos controles viven dentro de grupos plegados —la paleta del
           traductor nace cerrada a propósito—. Se abre su grupo, que es lo
           que hace una persona antes de pulsar. */
        await el.evaluate(nodo => {
          for (let n = nodo.parentElement; n; n = n.parentElement) {
            if (n.classList && n.classList.contains('pgroup') && !n.classList.contains('open')) {
              const h = n.querySelector('.phead');
              if (h) h.click();
            }
            if (n.tagName === 'DETAILS' && !n.open) n.open = true;
          }
        }).catch(() => {});
        await page.waitForTimeout(220);

        /* Si después de abrirlo sigue tapado, eso sí es un hallazgo. */
        const tapado = await el.evaluate(nodo => {
          /* Se centra el control antes de medir: si queda en el borde de su
             columna, el punto medio puede caer sobre la barra de estado y
             la sonda diría «tapado» sin que nadie lo haya tapado. */
          if (nodo.scrollIntoView) nodo.scrollIntoView({ block: 'center', inline: 'nearest' });
          const r = nodo.getBoundingClientRect();
          const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          if (!top || top === nodo || nodo.contains(top)) return '';
          return top.tagName.toLowerCase() + (top.className && typeof top.className === 'string' ? '.' + top.className.trim().split(/\s+/)[0] : '');
        }).catch(() => '');
        if (tapado) {
          resultados.push({ pagina: nombre, clave: c.clave, texto: c.texto, ok: false, motivo: 'tapado por ' + tapado });
          continue;
        }

        await el.click({ timeout: 4000 });
        await page.waitForTimeout(320);

        /* Un diálogo abierto taparía el resto: se cierra. */
        if (await page.locator('dialog[open], .bw-ask').count().catch(() => 0)) {
          await page.keyboard.press('Escape').catch(() => {});
          await page.waitForTimeout(150);
        }

        despues = await foto();
        if (errores.length) motivo = 'error de consola: ' + errores[0];
        else if (JSON.stringify(antes) === JSON.stringify(despues)) motivo = 'no pasa nada al pulsarlo';
      } catch (e) {
        motivo = String(e.message).split('\n')[0].slice(0, 70);
      }
      resultados.push({ pagina: nombre, clave: c.clave, texto: c.texto, ok: !motivo, motivo });
    }
  }

  await browser.close();
  if (servidor) try { servidor.kill(); } catch (_) { /* nada */ }

  if (soloListar) return;

  const bien = resultados.filter(r => r.ok);
  const mal = resultados.filter(r => !r.ok);
  console.log(`Pulsados ${resultados.length} controles sin sonda · ${bien.length} responden · ${mal.length} no`);
  if (notas.length) {
    console.log(`\n${notas.length} control(es) que sólo existen con estado (los cubre la sonda de su entorno):`);
    for (const n of notas) console.log(`  · ${n.pagina} · ${n.clave}  «${n.texto}»`);
  }
  for (const r of mal) console.log(`  FALLA  ${r.pagina} · ${r.clave}  «${r.texto}»  → ${r.motivo}`);
  console.log(`\n${bien.length}/${resultados.length} controles responden`);

  /* La evidencia de lo pulsado la escribe el grabador de `_pw.cjs` al salir;
     después se declara con `cover-ui --declarar`. */
  process.exitCode = mal.length ? 1 : 0;
})().catch(e => {
  console.error('t-ui-vivo:', e && e.message);
  process.exitCode = 1;
});
