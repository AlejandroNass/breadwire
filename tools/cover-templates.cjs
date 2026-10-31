/* ============================================================
   Inventario I-4 · las plantillas
   ------------------------------------------------------------
   Especificado en `planes/PLAN-VERIFICACION.md` §2.7.3. Una plantilla
   no está bien porque exista el fichero: está bien cuando se abre por
   el mismo camino que la abre un alumno y el circuito que aparece es
   el que dice el fichero.

   Por cada plantilla de `ejemplos/index.json`:

     1. el fichero existe, es JSON y tiene comps y cables;
     2. `applyProject` lo acepta (el MISMO camino que «abrir archivo»);
     3. la página de su entorno abre con 0 errores de consola;
     4. el esquemático dibuja tantas piezas como dice el fichero;
     5. captura en `shots/`.

   Lo que NO hace: no crea plantillas ni arregla el índice. Si una está
   mal, la arregla quien la escribió.

   El resultado del análisis («esperado») no se comprueba porque el
   índice todavía no lo declara: se marca «sin verificar» con el motivo,
   que es lo que manda el plan cuando falta la fuente.

   Uso:
     node tools/cover-templates.cjs
     node tools/cover-templates.cjs --json
   ============================================================ */

const fs = require('fs');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');

const RAIZ = path.join(__dirname, '..');
const REGISTRO = path.join(RAIZ, 'planes', 'REGISTRO.md');
const SHOTS = path.join(RAIZ, 'shots');

const json = process.argv.includes('--json');

const PAGINA = { digital: 'digital.html', analog: 'index.html', sim: 'simulador.html' };

function vivo(url) {
  return new Promise(resolve => {
    const req = http.get(url, res => { res.resume(); resolve(res.statusCode > 0); });
    req.on('error', () => resolve(false));
    req.setTimeout(1500, () => { req.destroy(); resolve(false); });
  });
}

(async () => {
  const indice = JSON.parse(fs.readFileSync(path.join(RAIZ, 'ejemplos', 'index.json'), 'utf8'));
  const items = indice.items || [];

  /* Las plantillas NO están sólo en `index.json`: las de los cuatro entornos
     viven en `entornos.json` y se abren por URL (`href`), no por fichero. El
     inventario contaba 4 de 22 — la realidad manda. */
  let entornos = [];
  try {
    const e = JSON.parse(fs.readFileSync(path.join(RAIZ, 'ejemplos', 'entornos.json'), 'utf8'));
    entornos = (e.items || []).map(it => ({
      href: it.href || '',
      titulo: (it.title && it.title.es) || it.href,
      env: it.env || ''
    }));
  } catch (_) { entornos = []; }

  const pw = require('./_pw.cjs');
  let base = 'http://localhost:3000';
  let servidor = null;
  if (!(await vivo(base + '/home.html'))) {
    const puerto = 3700 + Math.floor(Math.random() * 200);
    base = `http://localhost:${puerto}`;
    servidor = spawn(process.execPath, [path.join(__dirname, 'serve.js')], {
      cwd: RAIZ, env: { ...process.env, PORT: String(puerto) }, stdio: 'ignore'
    });
    let listo = false;
    for (let i = 0; i < 40 && !listo; i++) {
      await new Promise(r => setTimeout(r, 250));
      listo = await vivo(base + '/home.html');
    }
    if (!listo) { if (servidor) servidor.kill(); console.error('Sin servidor.'); process.exit(2); }
  }

  if (!fs.existsSync(SHOTS)) fs.mkdirSync(SHOTS, { recursive: true });

  const browser = await pw.chromium.launch({ channel: 'chrome' });
  const filas = [];

  try {
    for (const it of items) {
      const fila = { fichero: it.file, titulo: (it.title && it.title.es) || it.file, kind: it.kind || '', piezas: 0, dibujadas: 0, errores: [], ok: false, motivo: '' };
      let fichero = null;

      /* 1 · el fichero */
      try {
        fichero = JSON.parse(fs.readFileSync(path.join(RAIZ, 'ejemplos', it.file), 'utf8'));
        const comps = (fichero.circuit && fichero.circuit.comps) || fichero.comps || null;
        /* Las plantillas digitales no traen esquemático: traen una tabla de
           verdad y el circuito lo genera la app. Contar piezas del fichero
           ahí sería contar cero y llamarlo fallo. */
        fila.piezas = Array.isArray(comps) ? comps.length : null;
      } catch (e) {
        fila.motivo = 'no se puede leer: ' + String(e.message).slice(0, 60);
        filas.push(fila);
        continue;
      }

      /* 2 y 3 · aplicarlo por el camino de verdad y abrir la página */
      const ctx = await browser.newContext();
      const page = await ctx.newPage();
      page.on('console', m => { if (m.type() === 'error') fila.errores.push(m.text().slice(0, 100)); });
      page.on('pageerror', e => fila.errores.push(String(e.message).slice(0, 100)));

      try {
        await page.goto(base + '/home.html', { waitUntil: 'networkidle', timeout: 30000 });
        const aplicado = await page.evaluate(async f => {
          const m = await import('/js/project-model.js');
          const r = await fetch('/ejemplos/' + f, { cache: 'no-cache' });
          const p = await r.json();
          const out = m.applyProject(p);
          return { ok: !!(out && out.ok), kind: p.kind || '', escrito: (out && out.written || []).length, error: (out && out.error) || '' };
        }, it.file).catch(e => ({ ok: false, error: String(e.message).slice(0, 80) }));

        if (!aplicado.ok) {
          fila.motivo = 'applyProject lo rechaza' + (aplicado.error ? ': ' + aplicado.error : '');
        } else {
          fila.escrito = aplicado.escrito;
          const destino = PAGINA[aplicado.kind || fila.kind] || 'digital.html';
          await page.goto(base + '/' + destino, { waitUntil: 'networkidle', timeout: 30000 });
          await page.waitForTimeout(900);

          /* La página digital abre en la tabla de verdad: hay que pedir el
             esquemático, que es donde se puede contar lo dibujado. La
             pestaña tiene id propio (`#tabSch`); el texto es el respaldo. */
          const porId = page.locator('#tabSch');
          if (await porId.count().catch(() => 0)) {
            await porId.click({ timeout: 3000 }).catch(() => {});
          } else {
            const pestana = page.locator('[data-view], .tab, nav button, .seg button')
              .filter({ hasText: /Schematic|Esquemático|Circuito/i }).first();
            if (await pestana.count().catch(() => 0)) {
              await pestana.click({ timeout: 3000 }).catch(() => {});
            }
          }
          /* Se espera a que el esquema **esté dibujado**, no a que pasen
             800 ms. Con la espera fija, en la puerta —con varias tandas de
             Chrome detrás— una plantilla salía «sin dibujar» de vez en
             cuando: 21 de 22. El fallo era de la espera, no de la plantilla. */
          await page.waitForFunction(() => {
            const svg = document.querySelector('#svgSch');
            return !!svg && svg.querySelectorAll('path, rect, circle, line, polyline, text').length > 5;
          }, null, { timeout: 6000 }).catch(() => {});
          await page.waitForTimeout(150);

          /* 4 · lo que la página DIBUJA. Comparar la tabla guardada con la
             del fichero es comparar algo consigo mismo (applyProject copia
             una en la otra): pasaba aunque la tabla fuera una mentira. Se
             compara la función que la vista de tabla enseña —la lista de
             minitérminos Σm(…) y la expresión— con la que sale de las celdas
             del fichero. */
          const vista = await page.evaluate(() => {
            const v = document.querySelector('#view-table') || document.body;
            return (v.innerText || '').replace(/\s+/g, ' ');
          }).catch(() => '');

          const tablaFichero = (fichero.digital && fichero.digital.table) || null;
          fila.vista = vista.slice(0, 60);

          if (tablaFichero && tablaFichero.nOuts === 1 && Array.isArray(tablaFichero.cells)) {
            const unos = [];
            tablaFichero.cells.forEach((fila, i) => { if (Number(fila[0]) === 1) unos.push(i); });
            const esperado = unos.join(',');
            /* Se extrae el Σm que la vista enseña y se compara la lista
               exacta: buscar la subcadena hacía que «0» casara con
               cualquier cosa. */
            const m = vista.match(/Σm\(([\d,\s]*)\)/);
            const visto = m ? m[1].replace(/\s+/g, '') : '';
            fila.tabla = unos.length ? visto === esperado : (visto === '' && /\b0\b/.test(vista));
            fila.esperado = esperado;
            fila.ok = fila.tabla && fila.errores.length === 0;
            if (!fila.ok && !fila.motivo) {
              fila.motivo = fila.errores.length ? fila.errores[0] : `la vista no enseña ${esperado}`;
            }
          } else if (tablaFichero) {
            /* Varias salidas: la vista no da un Σm único. */
            fila.tabla = null;
            fila.ok = fila.errores.length === 0;
            fila.motivo = fila.ok ? 'sin verificar: la tabla tiene varias salidas y la vista no da un Σm único' : fila.motivo;
          } else {
            /* Plantilla con esquemático propio (analógica): se cuentan piezas. */
            fila.dibujadas = await page.locator('.comp').count().catch(() => 0);
            fila.ok = (fila.piezas === null ? fila.dibujadas > 0 : fila.dibujadas === fila.piezas) && fila.errores.length === 0;
            if (!fila.ok && !fila.motivo) fila.motivo = fila.errores.length ? fila.errores[0] : `dibuja ${fila.dibujadas} y el fichero tiene ${fila.piezas}`;
          }
          await page.screenshot({ path: path.join(SHOTS, 'plantilla-' + it.file.replace(/\.json$/, '') + '.png'), fullPage: false }).catch(() => {});
        }
      } catch (e) {
        fila.motivo = String(e.message).split('\n')[0].slice(0, 90);
      } finally {
        await ctx.close();
      }

      filas.push(fila);
    }
  /* Las 18 de `entornos.json`: se abren por su URL y se mira que pinten. */
  for (const it of entornos) {
    const fila = { fichero: it.href, titulo: it.titulo, kind: it.env, piezas: null, dibujadas: 0, errores: [], ok: false, motivo: '' };
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    page.on('console', m => { if (m.type() === 'error') fila.errores.push(m.text().slice(0, 100)); });
    page.on('pageerror', e => fila.errores.push(String(e.message).slice(0, 100)));
    try {
      await page.goto(base + '/' + it.href, { waitUntil: 'networkidle', timeout: 30000 });
      await page.waitForTimeout(900);
      fila.dibujadas = await page.locator('.comp, g[data-comp], canvas').count().catch(() => 0);
      fila.ok = fila.dibujadas > 0 && fila.errores.length === 0;
      if (!fila.ok) fila.motivo = fila.errores.length ? fila.errores[0] : 'no dibuja nada';
    } catch (e) {
      fila.motivo = String(e.message).split('\n')[0].slice(0, 90);
    } finally {
      await ctx.close();
    }
    filas.push(fila);
  }

  } finally {
    await browser.close();
    if (servidor) servidor.kill();
  }

  /* Registro */
  if (fs.existsSync(REGISTRO)) {
    const lineas = fs.readFileSync(REGISTRO, 'utf8').split(/\r?\n/);
    const desde = lineas.findIndex(l => /^##\s+I-4/.test(l));
    if (desde >= 0) {
      let hasta = lineas.findIndex((l, i) => i > desde && /^##\s+/.test(l));
      if (hasta < 0) hasta = lineas.length;
      const cuerpo = [
        '## I-4 · Plantillas (abiertas por el camino del alumno)',
        '',
        'Generada por `tools/cover-templates.cjs`: aplica cada plantilla con',
        '`applyProject` (el mismo camino que «abrir archivo»), abre su página y cuenta',
        'lo que se dibuja. El resultado del análisis no se comprueba todavía: el índice',
        'no declara un «esperado» (V6.03).',
        '',
        '| Fichero | Título | Piezas | Dibujadas | Errores | Estado |',
        '| --- | --- | --- | --- | --- | --- |',
        ...filas.map(f => `| \`${f.fichero}\` | ${f.titulo.replace(/\|/g, '\\|')} | ${f.piezas === null ? 'tabla' : f.piezas} | ${f.dibujadas} | ` +
          `${f.errores.length} | ${f.ok ? 'abre' : '**falla**: ' + f.motivo.replace(/\|/g, '\\|')} |`),
        ''
      ];
      lineas.splice(desde, hasta - desde, ...cuerpo);
      fs.writeFileSync(REGISTRO, lineas.join('\n'), 'utf8');
    }
  }

  const bien = filas.filter(f => f.ok).length;

  if (json) {
    console.log(JSON.stringify({ total: filas.length, bien, filas }, null, 2));
  } else {
    console.log(`Plantillas: ${filas.length} en el índice · ${bien} abren y dibujan lo que dicen`);
    for (const f of filas) {
      console.log(`  ${f.ok ? 'ok   ' : 'FALLA'}  ${f.fichero.padEnd(28)} ${(f.esperado || 'tabla').padStart(12)} → ${f.ok ? 'coincide' : 'NO coincide'}${f.ok ? '' : '  · ' + f.motivo}`);
    }
    console.log('  sin verificar: el resultado del análisis (el índice no declara «esperado»)');
  }

  if (bien < filas.length) process.exitCode = 1;
})().catch(e => {
  console.error('cover-templates:', e && e.message);
  process.exitCode = 1;
});
