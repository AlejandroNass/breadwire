'use strict';

// Run: node tests/shopping.test.js
//
// Lista de la compra (plan 06 · N-05). La BOM ya agrupaba piezas; lo que se
// comprueba aquí es lo que falta para pedir de verdad:
//   · el margen (+2 resistencias, +1 LED, +5 cables) se aplica UNA vez;
//   · el total sale de las líneas redondeadas, no de un número inventado;
//   · un tipo sin precio se declara en `missing`, no se suma como 0;
//   · el enlace de búsqueda lleva la consulta escapada y no pide clave.

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const BOM = pathToFileURL(path.join(ROOT, 'js', 'design', 'bom.js')).href;

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('ok  - ' + name);
  } catch (e) {
    failed++;
    console.log('FALLO - ' + name);
    console.log('        ' + (e && e.message));
  }
}

async function run() {
  const B = await import(BOM);

  const netlist = {
    components: [
      { ref: 'R1', type: 'resistor', bands: [2, 2, 1, 0] },
      { ref: 'R2', type: 'resistor', bands: [2, 2, 1, 0] },
      { ref: 'D1', type: 'led', color: 'red' },
      { ref: 'U1', type: 'mcu' }
    ],
    nets: {}
  };
  const rows = B.buildBom(netlist, { name: t => t, resValue: () => '220 Ω' });

  test('la BOM agrupa las dos resistencias iguales', () => {
    const r = rows.find(x => x.type === 'resistor');
    assert.equal(r.qty, 2);
    assert.deepEqual(r.refs, ['R1', 'R2']);
    assert.equal(r.value, '220 Ω');
  });

  test('el margen se aplica a resistencias, LED y cables', () => {
    assert.equal(B.shoppingQty({ type: 'resistor', qty: 1 }), 3);
    assert.equal(B.shoppingQty({ type: 'led', qty: 2 }), 3);
    assert.equal(B.shoppingQty({ type: 'jumper', qty: 7 }), 12);
    assert.equal(B.shoppingQty({ type: 'mcu', qty: 1 }), 1);
  });

  test('el total suma las líneas con precio', () => {
    const est = B.estimateBom(rows);
    assert.equal(est.missing.length, 0);
    const by = type => est.lines.find(l => l.type === type);
    assert.equal(by('resistor').buy, 4);
    assert.equal(by('resistor').line, 0.08);
    assert.equal(by('led').buy, 2);
    assert.equal(by('led').line, 0.16);
    assert.equal(by('mcu').line, 12);
    assert.equal(est.total, 12.24);
    assert.equal(B.money(est.total), '12,24 €');
  });

  test('un tipo sin precio va a missing y no se suma', () => {
    const est = B.estimateBom([{ type: 'foo', name: 'Raro', qty: 2 }]);
    assert.deepEqual(est.missing, ['foo']);
    assert.equal(est.lines[0].line, null);
    assert.equal(est.total, 0);
  });

  test('la lista del laboratorio incluye fuente, protoboard y resistencias', () => {
    const lab = {
      comps: [
        { id: 'U1', kind: 'chip', type: '7400' },
        { id: 'D1', kind: 'led' },
        { id: 'S1', kind: 'switch' }
      ]
    };
    const labRows = B.buildLabBom(lab, { chipMeta: () => ({ name: '74LS00', pins: 14, title: '' }) });
    const est = B.estimateBom(labRows);
    assert.ok(est.total > 10, 'el total incluye la fuente y la placa: ' + est.total);
    assert.ok(est.missing.length === 0, 'tipos sin precio: ' + est.missing.join(', '));
    assert.ok(est.lines.some(l => l.type === 'psu'), 'falta la fuente');
    assert.ok(est.lines.some(l => l.type === 'breadboard'), 'falta la protoboard');
    assert.ok(est.lines.some(l => l.type === 'resistor' && l.buy > l.qty), 'faltan las resistencias con margen');
  });

  test('el enlace de búsqueda escapa la consulta y no usa API', () => {
    const url = B.shopUrl({ type: 'resistor', name: 'Resistencia', value: '220 Ω', pkg: 'Axial 1/4 W' }, { locale: 'es' });
    assert.ok(url.startsWith('https://www.amazon.es/s?k='), url);
    assert.ok(url.includes('220%20%E2%84%A6') || url.includes('220%20%CE%A9'), url);
    assert.ok(!/api[_-]?key|token=/i.test(url));
    assert.ok(B.shopUrl({ type: 'led', value: 'Rojo' }, { vendor: 'mouser' }).startsWith('https://www.mouser.es/'));
  });

  /* Revisión del 26 oct (N-05): el público está en Colombia. Por defecto
     la lista enseña pesos y busca en MercadoLibre Colombia; con 'es'
     vuelve a euros y Amazon España. */
  test('la moneda y la tienda se eligen y pesos es lo normal', () => {
    assert.equal(B.shopLocale(), 'co');
    assert.equal(B.shopLocale({ locale: 'es' }), 'es');
    assert.equal(B.shopLocale({ locale: 'fr' }), 'co', 'una sigla rara cae en co');

    const est = B.estimateBom(rows);
    assert.equal(est.currency, 'COP');
    assert.equal(est.locale, 'co');
    assert.match(est.money(est.total), /^\$ [\d.,]+$/, est.money(est.total));
    assert.equal(B.estimateBom(rows, { locale: 'es' }).money(12.24), '12,24 €');

    const co = B.shopUrl({ type: 'led', value: 'Rojo' });
    assert.ok(co.startsWith('https://listado.mercadolibre.com.co/'), co);
    assert.ok(!co.includes('%20'), 'MercadoLibre quiere guiones: ' + co);

    /* se guarda y se lee del almacén */
    const map = new Map();
    const st = { getItem: k => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)) };
    B.setShopLocale('es', { storage: st });
    assert.equal(B.shopLocale({ storage: st }), 'es');
    B.setShopLocale('co', { storage: st });
    assert.equal(B.shopLocale({ storage: st }), 'co');
  });

  test('los precios de la tabla son números positivos o 0', () => {
    for (const [type, p] of Object.entries(B.PRICES)) {
      assert.equal(typeof p, 'number', type);
      assert.ok(p >= 0, type);
    }
  });

  console.log('');
  console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
}

run().catch(error => { console.error(error); process.exitCode = 1; });
