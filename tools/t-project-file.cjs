/* Sonda del bloque «Proyecto» del engranaje (plan 02 · P1-08).

   Lo que se mide, y por qué:

   · El grupo aparece SOLO en las páginas que declaran su entorno con
     `<body data-project-kind>`: en la portada, en `home`, en `projects`
     y en las legales no hay proyecto que guardar.
   · «Guardar» descarga un `.breadwire.json` de verdad: se abre el
     archivo y se mira el JSON (`format: 1`, `kind`, las claves del
     entorno). Un botón que descarga un archivo vacío pasaría cualquier
     prueba que solo mirase que se ha pulsado.
   · «Abrir» devuelve el montaje a su sitio tras BORRARLO del almacén:
     la prueba limpia `localStorage`, importa el archivo exportado y
     comprueba que vuelve lo que había. Es la ida y vuelta completa, con
     la recarga de la página incluida.
   · Y avisa antes de pisar un proyecto abierto (un `confirm`), como
     hace «Importar» en el menú Archivo.

   Uso:  node tools/t-project-file.cjs        (host en BW_URL o :3000) */
const fs = require('node:fs');
const { chromium } = require('./_pw.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');

let ok = 0;
let fallos = 0;
function check(nombre, cond, extra) {
  if (cond) { ok++; console.log('  ok   ' + nombre + (extra ? '  · ' + extra : '')); }
  else { fallos++; console.log('  FALLA ' + nombre + (extra ? '  · ' + extra : '')); }
}

async function nuevaPagina(ctx, ruta) {
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.addInitScript(() => {
    try { localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: Date.now() })); } catch (_) {}
  });
  await page.goto(BASE + ruta, { waitUntil: 'load' });
  await page.waitForTimeout(700);
  return { page, errs };
}

/* Abre el engranaje y despliega el grupo «Proyecto». Devuelve si el
   grupo estaba ahí. */
async function abrirGrupo(page) {
  if (!(await page.locator('#themeGear').count())) return false;
  await page.click('#themeGear');
  await page.waitForTimeout(200);
  const grupo = page.locator('[data-group="project"]');
  if (!(await grupo.count())) return false;
  const head = page.locator('[data-group="project"] .sp-group-head');
  if (await head.count()) {
    await head.click();
    await page.waitForTimeout(180);
  }
  return true;
}

/* Pulsa «Guardar» y devuelve el archivo descargado, ya leído. */
async function exportar(page) {
  const espera = page.waitForEvent('download', { timeout: 8000 }).catch(() => null);
  await page.click('[data-pf="save"]');
  const dl = await espera;
  if (!dl) return { error: 'no hubo descarga' };
  const ruta = await dl.path();
  if (!ruta) return { error: 'la descarga no tiene archivo' };
  const texto = fs.readFileSync(ruta, 'utf8');
  let json = null;
  try { json = JSON.parse(texto); } catch (e) { return { error: 'el archivo no es JSON', texto }; }
  return { nombre: dl.suggestedFilename(), json, texto };
}

/* Importa un archivo por el input escondido y espera a la recarga. */
async function importar(page, ruta) {
  let confirmado = 0;
  const onDialog = async d => { confirmado++; await d.accept(); };
  page.on('dialog', onDialog);
  const nav = page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 9000 }).catch(() => null);
  await page.setInputFiles('[data-group="project"] .sp-file', ruta);
  await nav;
  page.off('dialog', onDialog);
  await page.waitForTimeout(500);
  return confirmado;
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
  const errores = [];

  /* ---------- A · el esquema analógico ---------- */
  console.log('\nA · analógico (index.html)');
  let rutaAnalog = null;
  {
    const { page, errs } = await nuevaPagina(ctx, '/index.html');

    /* El editor arranca vacío: se carga el ejemplo del menú Archivo, que
       es lo que haría una persona. */
    await page.click('#fileMenu [data-dd-btn]');
    await page.waitForTimeout(220);
    await page.click('#miExample');
    await page.waitForTimeout(900);

    const hay = await abrirGrupo(page);
    check('el grupo «Proyecto» está en el engranaje', hay);

    const botones = await page.locator('[data-group="project"] [data-pf]').count();
    check('tiene los dos botones (guardar y abrir)', botones === 2, botones + ' botones');

    const abierto = await page.locator('[data-group="project"]').getAttribute('class');
    check('el grupo se despliega al pulsarlo', /\bopen\b/.test(abierto || ''), abierto);

    const comps = await page.evaluate(() => {
      try { return (JSON.parse(localStorage.getItem('wireboard.v1') || '{}').comps || []).length; }
      catch (_) { return -1; }
    });
    check('el esquema de partida tiene piezas', comps > 0, comps + ' piezas');

    const exp = await exportar(page);
    check('«Guardar» descarga un archivo', !exp.error, exp.error || exp.nombre);
    if (!exp.error) {
      check('el nombre acaba en .breadwire.json', /\.breadwire\.json$/.test(exp.nombre), exp.nombre);
      check('el archivo es un proyecto del formato 1',
        exp.json && exp.json.format === 1 && exp.json.kind === 'analog',
        exp.json ? 'format=' + exp.json.format + ' kind=' + exp.json.kind : 'sin JSON');
      check('lleva el esquema dentro',
        !!(exp.json && exp.json.analog && exp.json.analog.editor
          && (exp.json.analog.editor.comps || []).length === comps),
        exp.json && exp.json.analog && exp.json.analog.editor
          ? (exp.json.analog.editor.comps || []).length + ' piezas' : 'sin esquema');
      /* Se guarda el archivo para reimportarlo: se copia a un temporal
         propio porque el de Playwright desaparece al cerrar el contexto. */
      rutaAnalog = 'tmp-project-file-analog.json';
      fs.writeFileSync(rutaAnalog, exp.texto);
    }

    /* Se borra el montaje del almacén y se recarga: el editor queda
       vacío, como un navegador recién estrenado. */
    await page.evaluate(() => {
      localStorage.removeItem('wireboard.v1');
      localStorage.removeItem('wireboard.netlist.v1');
      localStorage.removeItem('wireboard.boardConfig.v1');
    });
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(700);
    const vacio = await page.evaluate(() => {
      try { return (JSON.parse(localStorage.getItem('wireboard.v1') || '{}').comps || []).length; }
      catch (_) { return -1; }
    });
    check('tras borrar, el almacén está vacío', vacio === 0, vacio + ' piezas');

    if (rutaAnalog) {
      const confirma = await importar(page, rutaAnalog);
      const volvio = await page.evaluate(() => {
        try { return (JSON.parse(localStorage.getItem('wireboard.v1') || '{}').comps || []).length; }
        catch (_) { return -1; }
      });
      check('«Abrir» devuelve las piezas del archivo', volvio === comps, volvio + ' de ' + comps);
      check('con el almacén vacío no pregunta nada', confirma === 0, confirma + ' avisos');

      /* Segunda importación, ahora con un proyecto abierto: tiene que
         avisar antes de pisarlo. */
      await abrirGrupo(page);
      const confirma2 = await importar(page, rutaAnalog);
      check('con un proyecto abierto avisa antes de pisarlo', confirma2 === 1, confirma2 + ' avisos');
    }

    errores.push(...errs);
    await page.close();
  }

  /* ---------- B · el entorno digital ---------- */
  console.log('\nB · digital (digital.html)');
  let rutaDigital = null;
  {
    const { page, errs } = await nuevaPagina(ctx, '/digital.html');
    const hay = await abrirGrupo(page);
    check('el grupo también está en digital', hay);

    /* Se cambia la tabla desde la barra (Todo 1) para que lo exportado
       no sea el ejemplo de fábrica: si la tabla no viajara, al abrir el
       archivo volvería a 4 unos de 8. */
    const unos = () => page.evaluate(() => document.querySelectorAll('.dt-y.v1').length);
    const celdas = () => page.evaluate(() => document.querySelectorAll('.dt-y').length);
    const antes = await unos();
    await page.click('#btnAll1');
    await page.waitForTimeout(400);
    const trasTodo1 = await unos();
    check('la tabla responde (Todo 1 pone todas las salidas a 1)',
      trasTodo1 === (await celdas()) && trasTodo1 > antes, trasTodo1 + '/' + (await celdas()));

    /* Y sobrevive a la recarga: la tabla de verdad es la fuente de la
       que sale el circuito, y hasta ahora se perdía al refrescar. */
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(1100);
    check('la tabla sobrevive a la recarga', (await unos()) === trasTodo1,
      (await unos()) + ' de ' + trasTodo1);

    await abrirGrupo(page);
    const exp = await exportar(page);
    check('«Guardar» descarga un archivo', !exp.error, exp.error || exp.nombre);
    if (!exp.error) {
      check('el archivo es un proyecto digital del formato 1',
        exp.json && exp.json.format === 1 && exp.json.kind === 'digital',
        exp.json ? 'format=' + exp.json.format + ' kind=' + exp.json.kind : 'sin JSON');
      check('lleva el circuito dentro',
        !!(exp.json && exp.json.digital && exp.json.digital.circuit
          && (exp.json.digital.circuit.comps || []).length > 0),
        exp.json && exp.json.digital && exp.json.digital.circuit
          ? (exp.json.digital.circuit.comps || []).length + ' piezas' : 'sin circuito');
      const tabla = exp.json && exp.json.digital && exp.json.digital.table;
      check('lleva la tabla de verdad dentro', !!(tabla && Array.isArray(tabla.cells)),
        tabla ? tabla.nVars + ' entradas × ' + tabla.nOuts + ' salidas' : 'sin tabla');
      /* El laboratorio solo se guarda si el montaje se tocó a mano; si
         viene, tiene que traer la forma que espera `readSavedLab()`
         (`v: 1` y la versión del patillaje dentro). */
      const lab = exp.json && exp.json.digital && exp.json.digital.lab;
      if (lab) {
        check('el laboratorio viaja con su versión y su patillaje',
          lab.v === 1 && Number(lab.pinmap) > 0,
          'v=' + lab.v + ' pinmap=' + lab.pinmap);
      } else {
        check('el laboratorio viaja con su versión y su patillaje', true, 'sin montaje a mano: no aplica');
      }
      rutaDigital = 'tmp-project-file-digital.json';
      fs.writeFileSync(rutaDigital, exp.texto);
    }

    /* Ida y vuelta: se borra el proyecto del almacén, se recarga (vuelve
       el ejemplo de fábrica) y se abre el archivo. */
    if (rutaDigital) {
      await page.evaluate(() => {
        for (const k of Object.keys(localStorage)) if (/^wireboard\.digital\./.test(k)) localStorage.removeItem(k);
      });
      await page.reload({ waitUntil: 'load' });
      await page.waitForTimeout(1100);
      const vuelta = await unos();
      check('tras borrar, vuelve el ejemplo de fábrica', vuelta < trasTodo1, vuelta + ' de ' + trasTodo1);

      await abrirGrupo(page);
      await importar(page, rutaDigital);
      const recuperado = await unos();
      check('«Abrir» devuelve la tabla del archivo', recuperado === trasTodo1,
        recuperado + ' de ' + trasTodo1);
    }

    errores.push(...errs);
    await page.close();
  }

  /* ---------- C · donde no hay proyecto, no hay grupo ---------- */
  console.log('\nC · páginas sin proyecto');
  for (const ruta of ['/home.html', '/projects.html', '/login.html', '/privacidad.html']) {
    const { page, errs } = await nuevaPagina(ctx, ruta);
    const gear = await page.locator('#themeGear').count();
    const grupo = await page.locator('[data-group="project"]').count();
    check('sin grupo «Proyecto» en ' + ruta, grupo === 0, gear ? 'engranaje sí, grupo no' : 'sin engranaje');
    errores.push(...errs);
    await page.close();
  }

  /* ---------- D · consola limpia ---------- */
  console.log('\nD · consola');
  check('ninguna página dio error de consola', errores.length === 0,
    errores.length ? errores.slice(0, 3).join(' | ') : '0 errores');

  if (rutaAnalog && fs.existsSync(rutaAnalog)) fs.unlinkSync(rutaAnalog);
  if (rutaDigital && fs.existsSync(rutaDigital)) fs.unlinkSync(rutaDigital);

  console.log('\n' + (fallos ? 'HAY FALLOS' : 'todo ok') + ' (' + ok + ' ok, ' + fallos + ' fallos)');
  await browser.close();
  process.exit(fallos ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
