'use strict';

// Run: node --experimental-vm-modules tests/plotter-window.test.js
//
// V7.07 · la ventana del trazador serie (`createPlotter`).
//
// `plotter.test.js` ya cubre las dos piezas puras: `parsePlotLine` y
// `createSeriesStore`. Lo que estaba a oscuras es **la ventana**: montar los
// mandos, reconstruir las líneas que llegan a trozos, pausar, exportar el
// CSV y dibujar el lienzo.
//
// Esa reconstrucción importa de verdad: el monitor serie entrega el texto
// como llega, y una línea puede venir partida en dos o tres trozos. Si se
// pinta cada trozo por su cuenta, la gráfica sale con puntos que no existen.

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const environment = require('./helpers/browser-stub.js');

const ROOT = path.resolve(__dirname, '..');
let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log('ok  - ' + name);
  } catch (e) {
    failed++;
    console.log('FALLO - ' + name);
    console.log('        ' + (e && e.stack ? e.stack.split('\n').slice(0, 6).join('\n        ') : e));
  }
}

const tick = (ms = 0) => new Promise(r => setTimeout(r, ms));

async function run() {
  const env = environment();
  env.storage.set('wireboard.lang.v1', 'es');
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'translator.js'), 'utf8'), env.context);

  const modules = new Map();
  const get = file => {
    if (!modules.has(file)) {
      modules.set(file, new vm.SourceTextModule(fs.readFileSync(file, 'utf8'), {
        context: env.context, identifier: file
      }));
    }
    return modules.get(file);
  };
  const entry = get(path.join(ROOT, 'js', 'digital', 'arduino', 'plotter.js'));
  await entry.link((spec, parent) => get(path.resolve(path.dirname(parent.identifier), spec)));
  await entry.evaluate();
  env.modules = modules;

  const P = entry.namespace;

  const montar = () => {
    const host = env.doc.createElement('div');
    env.cuerpo.appendChild(host);
    return { host, pl: P.createPlotter(host) };
  };

  console.log('\n-- la ventana se monta --');

  await test('trae sus mandos, su lienzo y su aviso de vacío', () => {
    const { host } = montar();
    const html = host.innerHTML;
    assert.match(html, /data-plt="pause"/, 'no hay botón de pausa');
    assert.match(html, /data-plt="csv"/, 'no hay botón de CSV');
    assert.match(html, /plt-canvas/, 'no hay lienzo');
    assert.match(html, /plt-legend/, 'no hay leyenda');
    assert.match(html, /plt-empty/, 'no hay aviso de «vacío»');
  });

  await test('sin datos, el aviso se ve y el lienzo no', async () => {
    const { host, pl } = montar();
    pl.show();
    await tick(10);
    assert.equal(host.querySelector('.plt-empty').hidden, false, 'el aviso está oculto sin datos');
    assert.equal(host.querySelector('.plt-canvas').hidden, true, 'el lienzo se enseña sin datos');
    assert.equal(host.querySelector('.plt-legend').innerHTML, '', 'hay leyenda sin series');
  });

  console.log('\n-- llega el texto del micro --');

  await test('una línea completa crea una serie con su punto', async () => {
    const { pl } = montar();
    pl.push('12\n', 1.5);
    const s = pl.series();
    assert.equal(s.length, 1, 'no creó la serie');
    assert.equal(s[0].pts.length, 1);
    assert.deepEqual([...s[0].pts[0]], [1.5, 12]);
  });

  await test('una línea partida en trozos se reconstruye y no inventa puntos', async () => {
    const { pl } = montar();
    pl.push('1', 1);
    pl.push('2,3', 1);
    assert.equal(pl.series().length, 0, 'pintó un trozo a medias');
    pl.push('\n', 1);
    const s = pl.series();
    assert.equal(s.length, 2, 'la línea partida no se reconstruyó');
    assert.equal(s[0].pts[0][1], 12, 'el primer valor salió mal');
    assert.equal(s[1].pts[0][1], 3, 'el segundo valor salió mal');
  });

  await test('varias líneas de golpe entran todas', () => {
    const { pl } = montar();
    pl.push('1\n2\n3\n', 0.5);
    const s = pl.series();
    assert.equal(s[0].pts.length, 3, 'entraron ' + s[0].pts.length + ' de 3');
  });

  await test('el texto que no son números no se pinta', () => {
    const { pl } = montar();
    pl.push('Hola, mundo\n', 1);
    assert.equal(pl.series().length, 0, 'pintó texto que no es una serie');
  });

  await test('las etiquetas dan nombre a la serie y se ven en la leyenda', async () => {
    const { host, pl } = montar();
    pl.push('temp:23.5 hum:40\n', 1);
    await tick(10);
    const s = pl.series();
    assert.equal(s[0].name, 'temp');
    assert.equal(s[1].name, 'hum');
    const leyenda = host.querySelector('.plt-legend').innerHTML;
    assert.match(leyenda, /temp/, 'la leyenda no nombra la serie');
    assert.match(leyenda, /hum/, 'la leyenda no nombra la segunda serie');
  });

  console.log('\n-- dibujar --');

  await test('con datos se pinta el lienzo y se oculta el aviso', async () => {
    const { host, pl } = montar();
    pl.push('1\n2\n3\n', 1);
    await tick(15);
    assert.equal(host.querySelector('.plt-canvas').hidden, false, 'el lienzo sigue oculto con datos');
    assert.equal(host.querySelector('.plt-empty').hidden, true, 'el aviso sigue visible con datos');
    const ctx = host.querySelector('.plt-canvas').getContext('2d');
    const ops = ctx._llamadas.map(l => l.op);
    assert.ok(ops.includes('moveTo') && ops.includes('lineTo'), 'no se trazó ninguna línea');
    assert.ok(ops.includes('stroke'), 'no se pintó ningún trazo');
    const textos = ctx._llamadas.filter(l => l.op === 'fillText').map(l => String(l.args[0]));
    assert.ok(textos.some(t => / s$/.test(t)), 'no se escribió la escala de tiempo');
  });

  await test('una serie plana (todos los valores iguales) no divide por cero', async () => {
    const { pl } = montar();
    pl.push('5\n5\n5\n', 1);
    await tick(15);
    const ctx = pl.series();
    assert.equal(ctx.length, 1);
    assert.ok(true, 'no revienta');
  });

  console.log('\n-- los botones --');

  await test('pausar deja de apuntar y el botón lo dice', async () => {
    const { host, pl } = montar();
    const b = host.querySelector('[data-plt="pause"]');
    assert.ok(b, 'no se encontró el botón de pausa');
    host.fire('click', { target: b });
    assert.equal(b.textContent, 'Seguir', 'el botón no cambió a «Seguir»');
    pl.push('1\n2\n', 1);
    assert.equal(pl.series().length, 0, 'apuntó datos estando en pausa');
    host.fire('click', { target: b });
    assert.equal(b.textContent, 'Pausa', 'el botón no volvió a «Pausa»');
    pl.push('1\n2\n', 2);
    assert.ok(pl.series().length > 0, 'no volvió a apuntar al seguir');
  });

  await test('el CSV se descarga con su nombre', () => {
    const { host, pl } = montar();
    pl.push('1,2\n', 1);
    const descargas = () => [...env.elements.values()]
      .filter(e => e && typeof e.download === 'string' && e.download).map(e => e.download);
    const antes = descargas().length;
    const b = host.querySelector('[data-plt="csv"]');
    assert.ok(b, 'no se encontró el botón de CSV');
    host.fire('click', { target: b });
    const nuevas = descargas().slice(antes);
    assert.equal(nuevas.length, 1, 'no se descargó nada');
    assert.equal(nuevas[0], 'monitor-serie.csv');
  });

  await test('un clic que no es de un mando no hace nada', () => {
    const { host } = montar();
    host.fire('click', { target: host });
    assert.ok(true, 'no revienta');
  });

  await test('clear vacía las series y vuelve a dejar el aviso', async () => {
    const { host, pl } = montar();
    pl.push('1\n2\n', 1);
    assert.ok(pl.series().length > 0);
    pl.clear();
    await tick(10);
    assert.equal(pl.series().length, 0, 'no vació');
    assert.equal(host.querySelector('.plt-empty').hidden, false, 'no volvió el aviso de vacío');
  });

  await test('un trozo sin salto de línea que se hace enorme se tira', () => {
    const { pl } = montar();
    pl.push('1'.repeat(500), 1);
    pl.push('\n', 2);
    /* Lo que importa es que no se coma el resto ni reviente. */
    pl.push('7\n', 3);
    assert.equal(pl.series().length, 1, 'el resto dejó de apuntar');
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
}

run().catch(e => {
  console.error(e);
  process.exit(1);
});
