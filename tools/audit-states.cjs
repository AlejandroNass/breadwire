/* ============================================================
   Auditoría de estados (V1.10)
   ------------------------------------------------------------
   `planes/PLAN-VERIFICACION.md` V1.10 pide **vacío, cargando, error y
   sin conexión** en cada vista que pueda tenerlos. No todas pueden: una
   paleta no se queda «sin conexión», y un lienzo no «carga». Lo que se
   comprueba es cada estado **donde existe de verdad**, y que exista
   donde debería.

   Qué mira:
     A · **Vacío** — la paleta sin resultados, la placa sin piezas, el
         IDE sin Arduino y «Mis proyectos» sin sesión enseñan algo con
         texto, no una pantalla en blanco.
     B · **Nube** — los cinco estados de `cloud-status` (`saving`, `saved`,
         `offline`, `error`, `conflict`) pintan icono **y** texto.
     C · **Cargando** — el esqueleto de «Mis proyectos» se anuncia a un
         lector de pantalla, no sólo se ve.

   Uso:  node tools/audit-states.cjs [--json]
   ============================================================ */

const path = require('path');
const http = require('http');
const { spawn } = require('child_process');

const RAIZ = path.join(__dirname, '..');
const argv = process.argv.slice(2);
const json = argv.includes('--json');

function vivo(url) {
  return new Promise(resolve => {
    const req = http.get(url, res => { res.resume(); resolve(res.statusCode > 0); });
    req.on('error', () => resolve(false));
    req.setTimeout(1500, () => { req.destroy(); resolve(false); });
  });
}

async function asegurarServidor() {
  const base = 'http://localhost:3000';
  if (await vivo(base + '/home.html')) return { base, servidor: null };
  const servidor = spawn(process.execPath, [path.join(__dirname, 'serve.js')], { stdio: 'ignore' });
  for (let i = 0; i < 40; i++) {
    await new Promise(r => setTimeout(r, 250));
    if (await vivo(base + '/home.html')) return { base, servidor };
  }
  return { base, servidor };
}

(async () => {
  const { base, servidor } = await asegurarServidor();
  const pw = require('./_pw.cjs');
  const browser = await pw.chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    try {
      localStorage.setItem('wireboard.lang.v1', 'es');
      localStorage.setItem('wireboard.tutorial.v1', '1');
      localStorage.setItem('wireboard.tutorial.home.v1', '1');
    } catch (_) { /* nada */ }
  });

  const fallos = [];
  const bien = [];
  const apunta = (estado, vista, ok, detalle) => {
    (ok ? bien : fallos).push({ estado, vista, detalle });
    console.log(`${ok ? 'ok   ' : 'FALLA'}  ${estado.padEnd(11)} ${vista.padEnd(18)} ${detalle || ''}`);
  };

  /* ---------- A · estados vacíos ---------- */

  /* 1 · la paleta sin resultados */
  await page.goto(base + '/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(700);
  await page.evaluate(() => {
    const i = document.getElementById('paletteSearch');
    i.value = 'zzzzzz';
    i.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.waitForTimeout(400);
  const paleta = await page.evaluate(() => {
    const e = document.getElementById('paletteEmpty');
    if (!e) return { hay: false };
    const r = e.getBoundingClientRect();
    return { hay: !e.hidden && r.height > 0, texto: (e.textContent || '').trim() };
  });
  apunta('vacío', 'index.html', paleta.hay && paleta.texto.length > 8, paleta.texto || 'no aparece');

  /* 2 · la placa sin piezas */
  await page.goto(base + '/protoboard.html', { waitUntil: 'load' });
  await page.waitForTimeout(800);
  const placa = await page.evaluate(() => {
    const e = document.getElementById('emptyNotice');
    if (!e) return { hay: false };
    const r = e.getBoundingClientRect();
    return { hay: !e.hidden && r.height > 0, texto: (e.textContent || '').replace(/\s+/g, ' ').trim() };
  });
  apunta('vacío', 'protoboard.html', placa.hay && placa.texto.length > 12, placa.texto ? placa.texto.slice(0, 50) : 'no aparece');

  /* 3 · el IDE sin Arduino */
  await page.goto(base + '/digital.html', { waitUntil: 'load' });
  await page.waitForTimeout(900);
  await page.click('#tabIde').catch(() => {});
  await page.waitForTimeout(500);
  const ide = await page.evaluate(() => {
    const e = document.querySelector('.ide-empty');
    if (!e) return { hay: false };
    const r = e.getBoundingClientRect();
    return { hay: !e.hidden && r.height > 0, texto: (e.textContent || '').replace(/\s+/g, ' ').trim() };
  });
  apunta('vacío', 'digital.html', ide.hay && ide.texto.length > 12, ide.texto ? ide.texto.slice(0, 50) : 'no aparece');

  /* 4 · «Mis proyectos» sin sesión */
  await page.goto(base + '/projects.html', { waitUntil: 'load' });
  await page.waitForTimeout(900);
  const pj = await page.evaluate(() => {
    const e = document.getElementById('pjGate');
    if (!e) return { hay: false };
    const r = e.getBoundingClientRect();
    return { hay: !e.hidden && r.height > 0, texto: (e.textContent || '').replace(/\s+/g, ' ').trim() };
  });
  apunta('vacío', 'projects.html', pj.hay && pj.texto.length > 12, pj.texto ? pj.texto.slice(0, 50) : 'no aparece');

  /* ---------- B · los cinco estados de la nube ---------- */
  /* Se piden a `cloud-status` directamente: no hace falta red ni cuenta, y
     así se comprueba el estado tal como lo pinta la app. */
  await page.goto(base + '/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(500);
  const nube = await page.evaluate(async () => {
    const m = await import('/js/auth/cloud-status.js');
    const salida = [];
    for (const estado of ['saving', 'saved', 'offline', 'error', 'conflict']) {
      m.setCloudStatus(estado, 'prueba ' + estado, 0);
      await new Promise(r => setTimeout(r, 120));
      const chip = document.getElementById('bwCloudChip');
      const r = chip ? chip.getBoundingClientRect() : null;
      salida.push({
        estado,
        visible: !!(chip && r && r.height > 0),
        icono: !!(chip && chip.querySelector('svg')),
        texto: chip ? (chip.textContent || '').trim() : ''
      });
    }
    m.hideCloudStatus();
    return salida;
  });
  for (const n of nube) {
    apunta('nube', 'cloud-status', n.visible && n.icono && n.texto.length > 3,
      `${n.estado}: ${n.visible ? 'visible' : 'OCULTO'} · ${n.icono ? 'icono' : 'SIN ICONO'} · «${n.texto}»`);
  }

  /* ---------- C · el estado de carga se anuncia ---------- */
  const carga = await page.evaluate(async () => {
    const r = await fetch('/projects.html');
    const html = await r.text();
    const m = /<div[^>]*id="pjSkel"[^>]*>/.exec(html);
    if (!m) return { hay: false };
    /* El esqueleto es decorativo a propósito. Lo que se anuncia es la línea
       `#pjLoading`, que vive justo al lado. */
    const aviso = /id="pjLoading"[^>]*role="status"|role="status"[^>]*id="pjLoading"/.test(html);
    return { hay: true, etiqueta: m[0], anunciado: aviso };
  });
  apunta('cargando', 'projects.html', carga.hay && carga.anunciado,
    carga.hay ? (carga.anunciado ? 'se anuncia' : 'el esqueleto NO se anuncia: es aria-hidden') : 'no hay esqueleto');

  /* ---------- D · el error de «Mis proyectos» se anuncia ---------- */
  /* El aviso de error es `#pjBanner` con `role="alert"`: cuando aparece, el
     lector de pantalla lo lee sin que nadie lo busque. Se comprueban las dos
     mitades —que el marcado lo declara y que la función que lo enciende
     escribe en él— porque sin nube no hay error que provocar en vivo. */
  const error = await page.evaluate(async () => {
    const r = await fetch('/projects.html');
    const html = await r.text();
    const m = /<p[^>]*id="pjBanner"[^>]*>/.exec(html);
    const js = await (await fetch('/js/auth/projects-page.js')).text();
    const fn = /function banner\(text, kind\) \{([\s\S]{0,300}?)\n\}/.exec(js);
    return {
      marcado: !!m && /role="alert"/.test(m[0]),
      enciende: !!(fn && /pjBanner/.test(fn[1]) && /hidden = false/.test(fn[1])),
      etiqueta: m ? m[0] : ''
    };
  });
  apunta('error', 'projects.html', error.marcado && error.enciende,
    error.marcado
      ? (error.enciende ? 'role=alert y la función lo enciende' : 'el marcado lo declara pero nadie lo enciende')
      : 'no hay aviso de error');

  await browser.close();
  if (servidor) try { servidor.kill(); } catch (_) { /* nada */ }

  if (json) {
    console.log(JSON.stringify({ fallos, bien }, null, 2));
  } else {
    console.log(`\nEstados: ${bien.length} ok · ${fallos.length} fallo(s)`);
    /* Qué vistas pueden tener los cuatro estados, y cuáles no. No todas
       pueden: el traductor y el digital son locales y no tienen ni carga ni
       error de red. Decirlo es parte de la prueba. */
    console.log('\nVistas que pueden tenerlos:');
    console.log('  projects.html   vacío · cargando · error · sin conexión');
    console.log('  index.html      vacío (buscador) · sin conexión (chip de la nube)');
    console.log('  protoboard.html vacío (placa)');
    console.log('  digital.html    vacío (sin Arduino)');
    console.log('  Las tres de edición no tienen carga ni error de red: trabajan con lo que hay en el equipo.');
    for (const f of fallos) console.log(`  ${f.estado.padEnd(11)} ${f.vista.padEnd(18)} ${f.detalle}`);
  }
  process.exitCode = fallos.length ? 1 : 0;
})().catch(e => {
  console.error('audit-states:', e && e.message);
  process.exitCode = 1;
});
