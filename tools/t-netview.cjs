/* Sonda de la vista «Sólo conexiones» (plan 08 · C-08).

   Con un LED con resistencia montado, el botón tiene que:
     · ocultar la placa (los rectángulos de la placa, las tiras y los
       agujeros dejan de verse) sin recalcular el montaje;
     · dibujar una estrella por red, con un radio y un punto por pata y
       el nombre de la red;
     · volver al dibujo normal al pulsarlo otra vez, sin errores.

   Uso: BW_URL=http://127.0.0.1:3000 node tools/t-netview.cjs */
const { chromium } = require('./_pw.cjs');

const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');

let ok = 0, bad = 0;
function check(name, cond, info) {
  if (cond) { ok++; console.log('ok  - ' + name); }
  else { bad++; console.log('FALLO - ' + name + (info !== undefined ? '  ' + JSON.stringify(info) : '')); }
}

const NETLIST = {
  components: [
    { ref: 'V1', type: 'battery', value: '9V', pins: { '+': 'n1', '-': 'n2' } },
    { ref: 'R1', type: 'resistor', value: '220', pins: { 1: 'n1', 2: 'n3' } },
    { ref: 'D1', type: 'led', color: 'red', pins: { A: 'n3', K: 'n2' } }
  ],
  nets: {
    n1: ['V1.+', 'R1.1'],
    n2: ['V1.-', 'D1.K'],
    n3: ['R1.2', 'D1.A']
  }
};

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));

  await page.addInitScript(nl => {
    localStorage.setItem('wireboard.netlist.v1', JSON.stringify(nl));
    localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: 1 }));
    localStorage.setItem('wireboard.lang.v1', 'es');
  }, NETLIST);

  await page.goto(BASE + '/protoboard.html', { waitUntil: 'load' });
  await page.waitForFunction(() => {
    const d = document.getElementById('translationJson');
    return d && d.textContent && d.textContent.length > 10;
  }, { timeout: 30000 });
  await page.waitForTimeout(500);

  const antes = await page.evaluate(() => ({
    clase: document.getElementById('svg').classList.contains('netview'),
    placa: getComputedStyle(document.querySelector('#svg .bd')).display,
    jumpers: document.querySelectorAll('#svg [data-jumper]').length
  }));
  check('sin pulsar, se ve la placa', antes.placa !== 'none' && !antes.clase, antes);
  check('y el montaje tiene cables', antes.jumpers > 0, antes);

  await page.click('#btnNetView');
  await page.waitForTimeout(400);

  const despues = await page.evaluate(() => {
    const svg = document.getElementById('svg');
    const capa = document.getElementById('netViewLayer');
    const bd = document.querySelector('#svg .bd');
    return {
      clase: svg.classList.contains('netview'),
      pulsado: document.getElementById('btnNetView').getAttribute('aria-pressed'),
      placa: bd ? getComputedStyle(bd).display : 'sin placa',
      agujero: getComputedStyle(document.querySelector('#svg .hole')).display,
      cables: [...document.querySelectorAll('#svg [data-jumper]')].filter(e => getComputedStyle(e).display !== 'none').length,
      radios: capa ? capa.querySelectorAll('.netview-spoke').length : 0,
      puntos: capa ? capa.querySelectorAll('.netview-pin').length : 0,
      centros: capa ? capa.querySelectorAll('.netview-hub').length : 0,
      nombres: capa ? [...capa.querySelectorAll('.netview-lbl')].map(t => t.textContent) : []
    };
  });
  check('el botón queda pulsado', despues.pulsado === 'true', despues.pulsado);
  check('la placa se oculta', despues.clase && despues.placa === 'none' && despues.agujero === 'none', despues);
  check('los cables dejan el sitio a las redes', despues.cables === 0, despues.cables);
  check('hay una estrella por red (3)', despues.centros === 3, despues.centros);
  /* Un radio y un punto por pata: las patas de las piezas más los extremos
     de los cables de cada red (los cables unen tiras de la misma red, así
     que añaden puntos). Lo que se exige es que haya al menos las seis
     patas del circuito y que radios y puntos cuadren. */
  check('con un radio y un punto por pata, y al menos las 6 patas',
    despues.radios === despues.puntos && despues.puntos >= 6,
    { radios: despues.radios, puntos: despues.puntos });
  check('y el nombre de cada red', despues.nombres.sort().join(',') === 'n1,n2,n3', despues.nombres);

  /* Las estrellas se pintan dentro del lienzo, no fuera. */
  const dentro = await page.evaluate(() => {
    const svg = document.getElementById('svg').getBoundingClientRect();
    return [...document.querySelectorAll('#netViewLayer .netview-hub')].every(c => {
      const r = c.getBoundingClientRect();
      return r.left >= svg.left && r.right <= svg.right && r.top >= svg.top && r.bottom <= svg.bottom;
    });
  });
  check('los centros caen dentro del lienzo', dentro);

  await page.screenshot({ path: require('node:path').join(require('node:os').tmpdir(), 'bw-netview.png') });

  await page.click('#btnNetView');
  await page.waitForTimeout(400);
  const vuelta = await page.evaluate(() => ({
    clase: document.getElementById('svg').classList.contains('netview'),
    pulsado: document.getElementById('btnNetView').getAttribute('aria-pressed'),
    placa: getComputedStyle(document.querySelector('#svg .bd')).display,
    capa: !!document.getElementById('netViewLayer')
  }));
  check('al volver, la placa reaparece', !vuelta.clase && vuelta.placa !== 'none', vuelta);
  check('y el botón se suelta', vuelta.pulsado === 'false', vuelta.pulsado);

  check('sin errores de consola', errs.length === 0, errs.slice(0, 3));

  console.log('\nResultado: ' + ok + ' ok, ' + bad + ' fallidos');
  await browser.close();
  process.exit(bad ? 1 : 0);
})();
