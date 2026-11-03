'use strict';

// Run: node --experimental-vm-modules tests/help.test.js
//
// V7.04 · la ayuda (`js/help.js`), entera menos lo que está muerto.
//
// Es la ventana «Cómo usar breadwire» y el grupo que vive dentro del panel
// de configuración. Hasta hoy no tenía prueba: 198 de sus 303 líneas
// estaban a oscuras, incluidas las tres guías (esquema, placa y digitales),
// que es el texto que lee quien no sabe por dónde empezar.
//
// Lo que se comprueba:
//   · cada vista tiene SU guía, y las tres no son la misma;
//   · la ventana se abre, se cierra por el aspa, por el fondo y por Esc, y
//     no deja el teclado enganchado;
//   · abrirla dos veces deja UNA ventana, no dos;
//   · el grupo del panel trae los pasos y sus dos botones, y cada botón
//     hace lo suyo;
//   · `initHelp` deja la vista puesta y las hojas de estilo cargadas.
//
// Lo que NO se comprueba: que se vea bonito. Eso es `t-visual`, en Chrome.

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
  const entry = get(path.join(ROOT, 'js', 'help.js'));
  await entry.link((spec, parent) => get(path.resolve(path.dirname(parent.identifier), spec)));
  await entry.evaluate();
  env.modules = modules;

  const H = entry.namespace;
  const cuerpo = env.cuerpo;
  const doc = env.doc;

  const capas = () => cuerpo.children.filter(h => h && h.className === 'bw-help-overlay');
  const ultima = () => capas()[capas().length - 1] || null;
  const titulos = ov => {
    const card = ov.children[0];
    const html = card ? card.innerHTML : '';
    const out = [];
    const re = /<b class="bw-help-t">([^<]*)<\/b>/g;
    let m;
    while ((m = re.exec(html))) out.push(m[1]);
    return out;
  };
  /* Quitar la ventana sin más deja su `keydown` enganchado —el doble no
     desengancha solo, igual que el navegador—, así que la limpieza tiene
     que soltar también el teclado. Si no, una prueba cuenta los oyentes de
     las anteriores y el diagnóstico sale por otro lado. */
  const limpiar = () => {
    for (const c of capas()) c.remove();
    doc._listeners = doc._listeners.filter(l => l.type !== 'keydown');
  };

  console.log('\n-- las tres guías --');

  await test('la del esquema habla de dibujar y de la paleta', () => {
    limpiar();
    H.openHelp('schematic');
    const t = titulos(ultima());
    assert.ok(t.length >= 4, 'la guía del esquema tiene ' + t.length + ' pasos');
    assert.ok(t.some(x => /ejemplo|dibuja/i.test(x)), 'no invita a dibujar: ' + t.join(' | '));
  });

  await test('la de la placa habla del montaje y de la guía paso a paso', () => {
    limpiar();
    H.openHelp('board');
    const t = titulos(ultima());
    assert.ok(t.length >= 4, 'la guía de la placa tiene ' + t.length + ' pasos');
    assert.ok(t.some(x => /montaje/i.test(x)), 'no habla del montaje: ' + t.join(' | '));
  });

  await test('la de digitales empieza por la tabla de verdad', () => {
    limpiar();
    H.openHelp('digital');
    const t = titulos(ultima());
    assert.ok(t.length >= 4, 'la guía digital tiene ' + t.length + ' pasos');
    assert.match(t[0], /tabla de verdad/i, 'el primer paso no es la tabla: ' + t[0]);
  });

  await test('las tres guías NO son la misma', () => {
    limpiar();
    const vistas = ['schematic', 'board', 'digital'].map(v => {
      H.openHelp(v);
      const t = titulos(ultima()).join('|');
      limpiar();
      return t;
    });
    assert.notEqual(vistas[0], vistas[1], 'esquema y placa enseñan lo mismo');
    assert.notEqual(vistas[1], vistas[2], 'placa y digitales enseñan lo mismo');
    assert.notEqual(vistas[0], vistas[2], 'esquema y digitales enseñan lo mismo');
  });

  await test('la vista de 3D también tiene guía propia', () => {
    limpiar();
    H.openHelp('board3d');
    assert.ok(titulos(ultima()).length >= 3, 'la vista 3D no tiene guía');
  });

  await test('una vista que no se conoce cae en la guía general, no revienta', () => {
    limpiar();
    H.openHelp('vista-inventada');
    const t = titulos(ultima());
    assert.ok(t.length >= 4, 'la guía general tiene ' + t.length + ' pasos');
    assert.match(t[0], /ejemplo|dibuja/i, 'no es la guía general: ' + t[0]);
  });

  console.log('\n-- abrir y cerrar la ventana --');

  await test('abrirla la cuelga del cuerpo, con su papel de diálogo y su título', () => {
    limpiar();
    H.openHelp('schematic');
    const ov = ultima();
    assert.ok(ov, 'no se colgó ninguna ventana');
    assert.equal(ov.getAttribute('role'), 'dialog');
    assert.equal(ov.getAttribute('aria-modal'), 'true');
    const card = ov.children[0];
    assert.equal(card.className, 'bw-help-card');
    assert.match(card.innerHTML, /bwHelpTitle/, 'no hay título con id para el aria');
    assert.match(card.innerHTML, /bw-help-close/, 'no hay aspa de cerrar');
  });

  await test('abrirla dos veces deja UNA ventana', () => {
    limpiar();
    H.openHelp('schematic');
    H.openHelp('digital');
    assert.equal(capas().length, 1, 'quedaron ' + capas().length + ' ventanas');
    assert.match(titulos(ultima())[0], /tabla de verdad/i, 'se quedó la guía vieja');
  });

  await test('el aspa cierra y suelta el teclado', () => {
    limpiar();
    H.openHelp('schematic');
    const ov = ultima();
    const aspa = ov.children[0].querySelector('.bw-help-close');
    assert.ok(aspa, 'no se encontró el aspa');
    aspa.fire('click');
    assert.equal(capas().length, 0, 'el aspa no cerró');
    assert.equal(doc._listeners.filter(l => l.type === 'keydown').length, 0,
      'el teclado quedó enganchado tras cerrar');
  });

  await test('un clic en el fondo cierra, y uno dentro de la tarjeta no', () => {
    limpiar();
    H.openHelp('schematic');
    const ov = ultima();
    /* Dentro: el blanco no es la capa. */
    ov.fire('click', { target: ov.children[0] });
    assert.equal(capas().length, 1, 'un clic dentro cerró la ventana');
    /* En el fondo: sí. */
    ov.fire('click', { target: ov });
    assert.equal(capas().length, 0, 'el clic en el fondo no cerró');
  });

  await test('Escape cierra y no deja la tecla seguir', () => {
    limpiar();
    H.openHelp('board');
    const ov = ultima();
    const onKey = doc._listeners.find(l => l.type === 'keydown');
    assert.ok(onKey, 'no se enganchó el teclado');
    let cortado = false;
    onKey.fn({ key: 'Escape', stopPropagation() { cortado = true; } });
    assert.ok(cortado, 'la tecla siguió su camino');
    assert.equal(capas().length, 0, 'Escape no cerró');
    assert.equal(ov.parentNode, null, 'la ventana sigue colgada');
  });

  console.log('\n-- el grupo del panel de configuración --');

  await test('el grupo trae la cabecera plegable, los pasos y los dos botones', () => {
    const g = H.buildHelpSection('schematic');
    assert.ok(g, 'no devolvió el grupo');
    assert.equal(g.className, 'sp-group');
    assert.equal(g.getAttribute('data-group'), 'help');
    const html = g.innerHTML;
    assert.match(html, /sp-group-head/, 'no hay cabecera plegable');
    assert.match(html, /aria-expanded="false"/, 'la cabecera no nace plegada');
    assert.match(html, /bw-help-inline/, 'no lleva los pasos dentro');
    assert.match(html, /data-help-open/, 'no tiene el botón de abrir en ventana');
    assert.match(html, /data-help-tour/, 'no tiene el botón del tutorial');
  });

  await test('el botón «abrir en ventana» abre la ventana de esa vista', () => {
    limpiar();
    const g = H.buildHelpSection('digital');
    const abrir = g.querySelector('[data-help-open]');
    assert.ok(abrir, 'no hay botón de abrir');
    abrir.fire('click', { stopPropagation() {} });
    assert.equal(capas().length, 1, 'el botón no abrió la ventana');
    assert.match(titulos(ultima())[0], /tabla de verdad/i, 'abrió la guía equivocada');
  });

  await test('el botón del tutorial no revienta aunque el tutorial no cargue', () => {
    const g = H.buildHelpSection('schematic');
    const tour = g.querySelector('[data-help-tour]');
    assert.ok(tour, 'no hay botón del tutorial');
    /* En el doble, `import('./tutorial.js')` no está enlazado: tiene que
       quedarse en un rechazo silencioso, no en una excepción. */
    tour.fire('click', { stopPropagation() {} });
  });

  await test('el grupo sin vista usa la que dejó puesta initHelp', () => {
    H.initHelp('board');
    const g = H.buildHelpSection();
    assert.match(g.innerHTML, /montaje/i, 'no usó la vista que dejó initHelp');
  });

  console.log('\n-- el arranque --');

  await test('initHelp no cuelga nada del header y deja las hojas puestas', () => {
    /* Página recién cargada: las hojas todavía no están. Hay que decírselo
       al doble, porque su `getElementById` crea el nodo al vuelo y
       `ensureStyles` creería que ya existen. */
    const real = doc.getElementById;
    doc.getElementById = id => (id === 'bw-help-style' ? null : real(id));
    try {
      assert.equal(H.initHelp('schematic'), null, 'initHelp devolvió algo');
    } finally {
      doc.getElementById = real;
    }
    const estilos = env.get('html').children.filter(h => h && h.tagName === 'STYLE');
    assert.ok(estilos.length >= 1, 'no inyectó las hojas de estilo');
    assert.ok(estilos.some(s => /bw-help/.test(s.textContent)), 'las hojas no traen los estilos de la ayuda');
  });

  await test('las hojas de estilo se ponen una sola vez', () => {
    const antes = env.get('html').children.filter(h => h && h.tagName === 'STYLE' && /bw-help/.test(h.textContent)).length;
    H.initHelp('schematic');
    H.initHelp('board');
    const despues = env.get('html').children.filter(h => h && h.tagName === 'STYLE' && /bw-help/.test(h.textContent)).length;
    assert.equal(despues, antes, 'se inyectaron copias de más: ' + antes + ' → ' + despues);
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
}

run().catch(e => {
  console.error(e);
  process.exit(1);
});
