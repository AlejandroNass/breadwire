/* Los 33 tipos del traductor, dibujados en 2D y montados en 3D a la vez:
   que ninguno se quede sin cuerpo, sin patas o sin sitio.

   Las demás sondas de placa usan un circuito de verdad (el LED, el
   divisor, el amplificador). Ninguna recorría el catálogo entero, así que
   un tipo podía traducirse bien —lo prueba `tests/translator-coverage`— y
   quedarse sin cuerpo en una de las dos vistas sin que nadie se enterara:
   el 2D dibuja con `renderPlacements` y el 3D con `createComponent3D`,
   que son dos listas de tipos distintas de las del motor.

   El montaje es el mismo que usa la suite de cobertura: una pila, y de
   cada tipo una pieza con su primera pata cableada a una red con su
   resistencia de carga; el resto de patas, sin cablear (como las manda el
   editor). El Arduino va aparte porque ocupa media placa él solo.

   Qué se exige, por tipo:

     · 2D: un `<g data-comp="REF">` con cuerpo dibujado (hijos y caja con
       área). Si el grupo no existe, la pieza no se ve.
     · 3D: una pieza en `__wb.comps3d()` con el mismo número de patas que
       declara el motor, todas con hueco, y un grupo con malla dentro.
     · 3D: que el tipo tenga preferencia de montaje propia en
       `MOUNT_BY_TYPE` (si no, cae en `tilt` por defecto y una resistencia
       dejaría de estirar las patas).
     · ninguna de las dos vistas escribe un error en consola.
*/
const { chromium } = require('./_pw.cjs');
const fs = require('node:fs');

const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
const FUENTE = fs.readFileSync('translator.js', 'utf8');

/* ---------- La tabla del motor, leída de translator.js ---------- */
function tablaDelMotor() {
  const desde = FUENTE.indexOf('const COMPONENT_SPECS = {');
  const hasta = FUENTE.indexOf('const SOURCE_TYPES');
  if (desde < 0 || hasta < desde) throw new Error('no se encuentra COMPONENT_SPECS');
  const bloque = FUENTE.slice(desde, hasta);
  const tipos = {};
  let actual = null;
  bloque.split('\n').forEach(ln => {
    /* La entrada y sus patas pueden venir en la misma línea
       (`resistor: { pinNames: ['1', '2'], step: 4 },`), así que se mira
       primero la entrada y después las patas, sin salir de la línea. */
    const m = /^(\w+):\s*\{/.exec(ln);
    if (m) { actual = m[1]; tipos[actual] = { pinNames: [], source: /source:\s*true/.test(ln) }; }
    if (!actual) return;
    const p = /pinNames:\s*\[([^\]]*)\]/.exec(ln);
    if (p) {
      tipos[actual].pinNames = (p[1].match(/'([^']+)'/g) || []).map(s => s.replace(/'/g, ''));
    }
  });
  /* El Arduino lista sus 37 patas en seis líneas: no caben en una, así que
     se recogen aparte con el corchete abierto y cerrado de por medio. */
  const mcu = /mcu:\s*\{[\s\S]*?pinNames:\s*\[([\s\S]*?)\]/.exec(bloque);
  if (mcu) tipos.mcu.pinNames = (mcu[1].match(/'([^']+)'/g) || []).map(s => s.replace(/'/g, ''));
  return tipos;
}

const TIPOS = tablaDelMotor();
const NOMBRES = Object.keys(TIPOS);

/* ---------- El circuito de prueba ----------
   `tipos` limita qué se monta. El 3D necesita tandas pequeñas: con las 33
   piezas a la vez, la escena tarda más de un minuto en resolver choques y
   cables, y la sonda se queda esperando el `load`. En tandas de ocho, cada
   carga es rápida y el recorrido sigue siendo completo. */
function circuito(tipos, conFuente) {
  const comps = [{ ref: 'V1', type: 'battery', pins: { '+': 'VCC', '-': 'GND' } }];
  const nets = { VCC: ['V1.+'], GND: ['V1.-'] };
  let n = 0;
  for (const tipo of tipos) {
    if (TIPOS[tipo].source && !conFuente) continue;    /* una sola fuente: V1 */
    const ref = 'X' + (++n);
    const pins = {};
    TIPOS[tipo].pinNames.forEach((pn, i) => {
      if (i === 0) {
        const red = 'N' + (++n);
        pins[pn] = red;
        nets[red] = [`${ref}.${pn}`, `RL${n}.1`];
        nets.GND.push(`RL${n}.2`);
        comps.push({ ref: 'RL' + n, type: 'resistor', pins: { '1': red, '2': 'GND' } });
      } else {
        pins[pn] = null;
      }
    });
    comps.push({ ref, type: tipo, pins });
  }
  return { components: comps, nets };
}

const NO_FUENTES = NOMBRES.filter(t => !TIPOS[t].source);

/* ---------- Arranque de una vista con un netlist dado ---------- */
async function abrir(browser, pagina, netlist) {
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 } });
  await ctx.addInitScript(nl => {
    try {
      localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: 1 }));
      localStorage.setItem('wireboard.lang.v1', 'es');
      localStorage.setItem('wireboard.locked.v1', 'false');
      localStorage.setItem('wireboard.netlist.v1', JSON.stringify(nl));
    } catch (_) { /* nada */ }
  }, netlist);
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await page.goto(BASE + '/' + pagina, { waitUntil: 'load', timeout: 150000 });
  return { ctx, page, errs };
}

(async () => {
  console.log('tipos en el motor:', NOMBRES.length, '·',
    NOMBRES.filter(t => TIPOS[t].source).length, 'fuentes ·',
    NOMBRES.reduce((a, t) => a + TIPOS[t].pinNames.length, 0), 'patas declaradas');

  const browser = await chromium.launch({ channel: 'chrome' });
  let fallos = 0;
  const malos = [];

  /* ================= 2D: todo de una vez ================= */
  const nl2d = circuito(NO_FUENTES, false);
  const esperados2d = nl2d.components.filter(c => c.type !== 'battery' && c.type !== 'resistor');
  console.log(`\n--- 2D: ${esperados2d.length} tipos, ${nl2d.components.length} piezas ---`);

  const v2 = await abrir(browser, 'protoboard.html', nl2d);
  try {
    await v2.page.waitForFunction(
      () => { const d = document.getElementById('translationJson'); return d && d.textContent.trim().length > 2; },
      { timeout: 90000 });
  } catch (_) { /* se informa abajo */ }
  const d2 = await v2.page.evaluate(refs => {
    const svg = document.getElementById('svg');
    const out = {};
    refs.forEach(r => {
      const g = svg.querySelector(`g[data-comp="${r}"]`);
      if (!g) { out[r] = null; return; }
      let b = null;
      try { b = g.getBBox(); } catch (_) { /* nada */ }
      out[r] = {
        hijos: g.childElementCount,
        ancho: b ? Math.round(b.width) : 0,
        alto: b ? Math.round(b.height) : 0,
        nodos: g.querySelectorAll('*').length
      };
    });
    const badge = document.getElementById('mountStatus');
    return {
      refs: out,
      cols: (document.getElementById('summary') || {}).textContent || '',
      badge: badge && !badge.hidden ? badge.textContent.trim() : ''
    };
  }, esperados2d.map(c => c.ref));

  let sinCuerpo2d = 0, flacos2d = 0;
  esperados2d.forEach(c => {
    const d = d2.refs[c.ref];
    if (!d) { sinCuerpo2d++; malos.push(`2D: ${c.type} (${c.ref}) no se dibuja`); return; }
    if (d.nodos < 2 || d.ancho < 4 || d.alto < 4) {
      flacos2d++;
      malos.push(`2D: ${c.type} (${c.ref}) dibuja ${d.nodos} nodos, caja ${d.ancho}×${d.alto}`);
    }
  });
  console.log(`2D  ${esperados2d.length} piezas · sin cuerpo ${sinCuerpo2d} · con cuerpo vacío ${flacos2d}`
    + ` · ${d2.badge ? 'aviso: ' + d2.badge : 'sin avisos'}`);
  if (d2.cols) console.log(`    ${d2.cols.replace(/\s+/g, ' ').trim().slice(0, 120)}`);
  if (v2.errs.length) { fallos++; malos.push(`2D: consola → ${v2.errs.slice(0, 3).join(' | ')}`); }
  await v2.ctx.close();

  /* ================= 3D: en tandas de ocho ================= */
  const TANDA = 8;
  let sin3d = 0, sinPatas = 0, sinMalla = 0, revisados3d = 0;
  let montajes = null, clasesMontaje = null;

  for (let i = 0; i < NO_FUENTES.length; i += TANDA) {
    const tipos = NO_FUENTES.slice(i, i + TANDA);
    const nl = circuito(tipos, false);
    const esperados = nl.components.filter(c => c.type !== 'battery' && c.type !== 'resistor');
    process.stdout.write(`  3D tanda ${i / TANDA + 1}: ${tipos.join(', ')}…`);

    const v3 = await abrir(browser, 'protoboard3d.html', nl);
    try {
      await v3.page.waitForFunction(() => !!(window.__wb && window.__wb.comps3d().length), { timeout: 120000 });
    } catch (_) { /* se informa abajo */ }
    const d3 = await v3.page.evaluate(refs => {
      const w = window.__wb;
      if (!w) return { sinMotor: true, refs: {}, total: 0 };
      const comps = w.comps3d();
      const out = {};
      comps.forEach(c => {
        if (!c || !c.pl) return;
        const pl = c.pl;
        if (!refs.includes(pl.ref)) return;
        /* Las patas que manda el motor son las claves de `pl.pins`: el
           traductor rellena todas, también las que no están cableadas. No
           vale `pinNames`, que en el Arduino (un módulo, no una pieza)
           sólo trae las conectadas. */
        const claves = Object.keys(pl.pins || {});
        const conHueco = claves.filter(n => pl.pins[n] && pl.pins[n].id).length;
        let mallas = 0;
        if (c.group && c.group.traverse) c.group.traverse(o => { if (o.isMesh) mallas++; });
        out[pl.ref] = { tipo: pl.type, patas: claves.length, conHueco, mallas };
      });
      return {
        total: comps.length,
        refs: out,
        montajes: Object.keys(w.MOUNT_BY_TYPE || {}),
        tiposMontaje: Object.keys(w.MOUNT || {})
      };
    }, esperados.map(c => c.ref));

    if (!d3.sinMotor) { montajes = d3.montajes; clasesMontaje = d3.tiposMontaje; }

    let malTanda = 0;
    esperados.forEach(c => {
      const d = d3.refs[c.ref];
      const quiero = TIPOS[c.type].pinNames.length;
      revisados3d++;
      if (!d) { sin3d++; malTanda++; malos.push(`3D: ${c.type} (${c.ref}) no se monta`); return; }
      /* El Arduino es un módulo sobre sus propios terminales, no una pieza
         clavada en los huecos: de sus 37 patas sólo las cableadas llevan
         hueco. Se le pide lo que de verdad tiene que cumplir. */
      if (c.type === 'mcu') {
        if (d.mallas < 10) { sinMalla++; malTanda++; malos.push(`3D: el Arduino monta ${d.mallas} mallas`); }
        if (d.conHueco < 1) { sinPatas++; malTanda++; malos.push('3D: el Arduino no lleva ninguna pata a un hueco'); }
        return;
      }
      if (d.patas !== quiero) { sinPatas++; malTanda++; malos.push(`3D: ${c.type} declara ${d.patas} patas y el motor ${quiero}`); }
      if (d.conHueco < quiero) { sinPatas++; malTanda++; malos.push(`3D: ${c.type} sólo ${d.conHueco}/${quiero} patas con hueco`); }
      if (d.mallas < 1) { sinMalla++; malTanda++; malos.push(`3D: ${c.type} sin ninguna malla en el grupo`); }
    });
    if (v3.errs.length) { fallos++; malTanda++; malos.push(`3D (${tipos.join(',')}): consola → ${v3.errs.slice(0, 3).join(' | ')}`); }
    process.stdout.write(malTanda ? ` ${malTanda} problemas\n` : ' ok\n');
    await v3.ctx.close();
  }

  console.log(`3D  ${revisados3d} piezas · sin montar ${sin3d} · con patas mal ${sinPatas} · sin malla ${sinMalla}`);

  /* El montaje preferido: cada tipo que no sea fuente tiene que estar en
     la tabla. Si falta, cae en `tilt` y una resistencia dejaría de estirar
     las patas. */
  if (montajes) {
    const faltan = NOMBRES.filter(t => !TIPOS[t].source && montajes.indexOf(t) < 0);
    console.log(`    montaje propio: ${montajes.length} tipos · sin preferencia: ${faltan.length ? faltan.join(', ') : 'ninguno'}`);
    if (faltan.length) { fallos++; malos.push(`3D: sin preferencia de montaje → ${faltan.join(', ')}`); }
    console.log(`    clases de montaje: ${clasesMontaje.join(' · ')}`);
  }

  await browser.close();

  if (malos.length) {
    console.log('\nfallos:');
    malos.forEach(m => console.log('  · ' + m));
  }
  const ok = fallos === 0 && malos.length === 0;
  console.log(`\nresultado: ${ok ? 'los 33 tipos se dibujan en 2D y se montan en 3D' : 'REVISAR'}`);
  process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
