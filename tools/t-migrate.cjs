/* Sonda de la migración de patillaje (plan 02 · P0-04).
   ------------------------------------------------------------
   El 24 oct muchos integrados pasaron a tener las patas donde dice su
   datasheet. Un montaje guardado antes tiene los cables en los números
   viejos: al abrirlo hay que moverlos a la pata que ese NOMBRE ocupa en
   el chip real, avisar en la barra de estado y no perder ni un cable.

   Esta sonda hace el viaje entero: fabrica un montaje «antiguo»
   (`pinmap: 1`, cables en patas de antes), lo mete en `localStorage`,
   recarga y comprueba que

     1. sale el aviso de migración,
     2. el cable sigue ahí (no se ha quedado por el camino),
     3. ha quedado en la pata donde el chip real tiene ESE nombre,
     4. lo guardado vuelve a estar en `pinmap: 2`, que es lo que impide
        migrar dos veces el mismo montaje.

   La tabla de antes (`BEFORE_DATASHEET`) y la migración (`PIN_MIGRATION`)
   se piden a la propia aplicación desde la página: aquí no se copia la
   lógica, que es justo lo que hay que probar. Y se comprueba por NOMBRE
   de pata, no por el número que devuelve la migración: si las dos tablas
   se movieran a la vez, un número se movería con ellas y el error no se
   vería. */
const { chromium } = require('./_pw.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');

const LAB_KEY = 'wireboard.digital.lab.v1';

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));

  await page.addInitScript(() => {
    localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: Date.now() }));
    localStorage.setItem('wireboard.lang.v1', 'es');
  });

  await page.goto(BASE + '/digital.html', { waitUntil: 'load' });
  await page.waitForTimeout(900);

  /* ---------- 1 · buscar un caso de verdad ---------- */
  const caso = await page.evaluate(async () => {
    const cat = await import('/js/digital/lab/catalog.js');
    const { PIN_MIGRATION } = cat;
    for (const [type, map] of Object.entries(PIN_MIGRATION)) {
      const viejo = cat.BEFORE_DATASHEET[type];
      const nuevo = cat.LAB_CHIPS[type];
      if (!viejo || !nuevo) continue;
      for (const [p, q] of Object.entries(map)) {
        const desde = Number(p);
        if (q === null || q === undefined || q === desde) continue;
        const nombre = viejo.pinNames && viejo.pinNames[desde];
        /* El caso más limpio: el mismo nombre en las dos tablas. Los que
           cambiaron de nombre (1K → 1Kb) los cubre `buildPinMigration`
           con su tabla de alias y aquí sólo añadirían ruido. */
        if (!nombre || nombre === 'NC') continue;
        if (!nuevo.pinNames || nuevo.pinNames[q] !== nombre) continue;
        /* Una segunda pata para el otro extremo del cable: que también
           sea un nombre estable. */
        let otro = null;
        for (let r = 1; r <= nuevo.pins; r++) {
          if (r === q) continue;
          const n = nuevo.pinNames[r];
          if (!n || n === 'NC' || /VCC|GND/i.test(n)) continue;
          if (nuevo.pinNames[q] === n) continue;
          otro = { pin: r, nombre: n };
          break;
        }
        if (!otro) continue;
        return {
          type, desde, hasta: q, nombre,
          otro,
          viejoOtro: otro.pin, /* el otro extremo no se mueve: se queda */
          patas: nuevo.pins
        };
      }
    }
    return null;
  });

  if (!caso) {
    console.log('No hay ningún caso de migración que probar: el catálogo no ha cambiado.');
    await browser.close();
    process.exit(1);
  }

  /* ---------- 2 · fabricar el montaje viejo ---------- */
  const puesto = await page.evaluate(({ caso, LAB_KEY }) => {
    const lab = {
      v: 1,
      pinmap: 1, /* la marca de «esto es de antes» */
      comps: [{
        id: 'U1', kind: 'chip', type: caso.type,
        col: 4, band: 0, manual: true, state: null
      }],
      wires: [{
        id: 'w1',
        a: { comp: 'U1', pin: caso.desde },
        b: { comp: 'U1', pin: caso.otro.pin }
      }],
      buses: [],
      counters: { U: 1 },
      seq: 1
    };
    localStorage.setItem(LAB_KEY, JSON.stringify(lab));
    localStorage.removeItem('wireboard.digital.circuit.v1');
    localStorage.removeItem('wireboard.digital.sheets.v1');
    localStorage.removeItem('wireboard.digital.subs.v1');
    return true;
  }, { caso, LAB_KEY });

  /* ---------- 3 · recargar: aquí se migra ---------- */
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(1200);

  const tras = await page.evaluate(({ LAB_KEY }) => {
    const crudo = localStorage.getItem(LAB_KEY);
    const lab = crudo ? JSON.parse(crudo) : null;
    return {
      estado: (document.getElementById('status') || {}).textContent || '',
      cables2d: document.querySelectorAll('#svgBoard2d [data-wire]').length,
      integrados2d: document.querySelectorAll('#svgBoard2d .d2-chip').length,
      pinmap: lab ? lab.pinmap : null,
      cable: lab && lab.wires && lab.wires[0]
        ? { a: lab.wires[0].a.pin, b: lab.wires[0].b.pin } : null,
      cables: lab && lab.wires ? lab.wires.length : -1
    };
  }, { LAB_KEY });

  /* ---------- 4 · veredicto ---------- */
  const avisa = /patillaje del datasheet/i.test(tras.estado);
  const cable = tras.cable;
  const enSuSitio = !!cable && cable.a === caso.hasta && cable.b === caso.otro.pin;
  const guardadoAlDia = tras.pinmap === 2;
  const noSePierde = tras.cables === 1 && tras.cables2d >= 1 && tras.integrados2d >= 1;

  console.log('caso           ', `${caso.type} · «${caso.nombre}»: pata ${caso.desde} → ${caso.hasta}` +
    ` · el otro extremo en la ${caso.otro.pin} («${caso.otro.nombre}»)`);
  console.log('aviso          ', avisa ? `«${tras.estado.trim()}»` : `NO SALE · «${tras.estado.trim()}»`);
  console.log('el cable       ', cable ? `queda entre las patas ${cable.a} y ${cable.b}` : 'SE HA PERDIDO');
  console.log('en el 2D       ', `${tras.integrados2d} integrados · ${tras.cables2d} cables dibujados`);
  console.log('guardado       ', `pinmap ${tras.pinmap} · ${tras.cables} cable(s)`);
  console.log('consola        ', errs.length ? errs.slice(0, 3).join(' | ') : 'sin errores');

  const ok = puesto && avisa && enSuSitio && guardadoAlDia && noSePierde && errs.length === 0;
  console.log('resultado      ', ok ? 'todo ok' : 'REVISAR');
  await browser.close();
  process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
