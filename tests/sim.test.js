'use strict';

// Run: node tests/sim.test.js
//
// Suite del SIMULADOR ANALÓGICO (`js/sim/`), que hasta hoy sólo tenía sondas
// de navegador: 4 500 líneas sin una sola comprobación automática.
//
// Se comprueba la física, no que «devuelva algo»: un divisor de 1 k y 1 k a
// 9 V tiene que dar 4,5 V, un LED rojo con 1 k tiene que comer 7,2 mA y un
// cortocircuito de la fuente tiene que salir como error, no como un número
// enorme. También el formateo (que es lo que lee el usuario en el panel) y el
// reparto automático de piezas.

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const mod = name => pathToFileURL(path.resolve(__dirname, '..', 'js', 'sim', name)).href;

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

const cerca = (got, want, tol, que) => {
  assert.ok(Math.abs(got - want) <= tol,
    `${que || 'valor'}: salió ${got}, se esperaba ${want} (±${tol})`);
};

async function run() {
  const M = await import(mod('model.js'));
  const S = await import(mod('solver.js'));
  const F = await import(mod('format.js'));
  const L = await import(mod('layout.js'));
  const E = await import(mod('examples.js'));

  const { newCircuit, addComp, addWire, buildNets } = M;
  const link = (c, a, ap, b, bp) => addWire(c, { comp: a.id, pin: ap }, { comp: b.id, pin: bp });
  /* Tensión del nodo de una pata, en voltios. */
  const nodo = (c, res, comp, pin) => {
    const nets = buildNets(c);
    return res.v[nets.compNodes.get(comp.id)[pin]];
  };

  /* ---------- 1 · lo que no se puede simular ---------- */
  test('un circuito vacío no simula y lo dice', () => {
    const r = S.simulate(newCircuit());
    assert.equal(r.ok, false);
    assert.equal(r.error, 'empty');
  });

  test('una fuente con las dos patas en el mismo nodo es un cortocircuito', () => {
    const c = newCircuit();
    const v = addComp(c, 'vsource', 100, 100, { value: 9 });
    const g = addComp(c, 'ground', 100, 300);
    link(c, v, 0, g, 0);
    link(c, v, 1, g, 0);
    const r = S.simulate(c);
    assert.equal(r.ok, false);
    assert.equal(r.error, 'sourceShort');
    assert.match(S.errorText(r.error), /cortocircuito/i);
  });

  /* ---------- 2 · divisor de tensión ---------- */
  test('divisor 1k/1k a 9 V: 4,5 V en el punto medio y 4,5 mA', () => {
    const c = newCircuit();
    const g = addComp(c, 'ground', 100, 500);
    const v = addComp(c, 'vsource', 100, 300, { value: 9 });
    const r1 = addComp(c, 'resistor', 300, 200, { value: 1000 });
    const r2 = addComp(c, 'resistor', 300, 400, { value: 1000 });
    link(c, v, 0, r1, 0);
    link(c, r1, 1, r2, 0);
    link(c, r2, 1, g, 0);
    link(c, v, 1, g, 0);
    const res = S.simulate(c);
    assert.equal(res.ok, true, 'debería resolver');
    cerca(nodo(c, res, r1, 1), 4.5, 1e-6, 'punto medio');
    cerca(res.el.get(r1.id).i, 4.5e-3, 1e-9, 'corriente');
    /* La misma corriente por las dos: es serie. */
    cerca(res.el.get(r2.id).i, res.el.get(r1.id).i, 1e-12, 'corriente en serie');
  });

  test('divisor 1k/2k a 9 V: 6 V y 3 V', () => {
    const c = newCircuit();
    const g = addComp(c, 'ground', 100, 500);
    const v = addComp(c, 'vsource', 100, 300, { value: 9 });
    const r1 = addComp(c, 'resistor', 300, 200, { value: 1000 });
    const r2 = addComp(c, 'resistor', 300, 400, { value: 2000 });
    link(c, v, 0, r1, 0);
    link(c, r1, 1, r2, 0);
    link(c, r2, 1, g, 0);
    link(c, v, 1, g, 0);
    const res = S.simulate(c);
    assert.equal(res.ok, true);
    cerca(nodo(c, res, r1, 1), 6, 1e-6, 'punto medio');
    cerca(nodo(c, res, r2, 1), 0, 1e-9, 'la pata de abajo es tierra');
    /* La caída en la de 2k son los 6 V que le quedan al punto medio. */
    cerca(nodo(c, res, r2, 0) - nodo(c, res, r2, 1), 6, 1e-6, 'caída en 2k');
    cerca(res.el.get(r1.id).i, 3e-3, 1e-9, 'corriente');
  });

  /* ---------- 3 · el LED y el diodo ---------- */
  test('LED rojo con 1k a 9 V: 7,2 mA y encendido', () => {
    const c = newCircuit();
    const g = addComp(c, 'ground', 100, 500);
    const v = addComp(c, 'vsource', 100, 300, { value: 9 });
    const r = addComp(c, 'resistor', 300, 200, { value: 1000 });
    const d = addComp(c, 'led', 500, 300, { color: 'red' });
    link(c, v, 0, r, 0);
    link(c, r, 1, d, 0);
    link(c, d, 1, v, 1);
    link(c, v, 1, g, 0);
    const res = S.simulate(c);
    assert.equal(res.ok, true);
    /* 9 V − 1,8 V de umbral del rojo, sobre 1 kΩ ≈ 7,2 mA. El modelo es una
       exponencial con resistencia serie (Shockley), no un codo ideal: da
       7,41 mA, que es la respuesta buena. Se pide el orden, no el decimal. */
    const i = res.el.get(d.id).i;
    assert.ok(i > 7.2e-3 && i < 7.6e-3, `corriente del LED fuera de rango: ${i}`);
    const led = res.leds.get(d.id);
    assert.ok(led, 'el LED tiene que estar en el mapa de luces');
    /* `glow` no es un booleano: solver.js hace min(1.35, i/0.02), así que a
       7,4 mA vale ~0,37 y sólo llega a 1 con 20 mA. Se comprueba la escala y,
       sobre todo, el orden: menos corriente tiene que lucir menos. */
    cerca(led.glow, i / 0.02, 1e-9, 'glow = corriente / 20 mA');
    assert.ok(led.glow > 0.3, `el LED debería lucir (glow ${led.glow})`);

    const flojo = newCircuit();
    const g2 = addComp(flojo, 'ground', 100, 500);
    const v2 = addComp(flojo, 'vsource', 100, 300, { value: 9 });
    const r2 = addComp(flojo, 'resistor', 300, 200, { value: 4700 });
    const d2 = addComp(flojo, 'led', 500, 300, { color: 'red' });
    link(flojo, v2, 0, r2, 0);
    link(flojo, r2, 1, d2, 0);
    link(flojo, d2, 1, v2, 1);
    link(flojo, v2, 1, g2, 0);
    const res2 = S.simulate(flojo);
    assert.ok(res2.leds.get(d2.id).glow < led.glow,
      'con 4,7 kΩ el LED tiene que lucir menos que con 1 kΩ');
  });

  test('el mismo LED al revés no conduce', () => {
    const c = newCircuit();
    const g = addComp(c, 'ground', 100, 500);
    const v = addComp(c, 'vsource', 100, 300, { value: 9 });
    const r = addComp(c, 'resistor', 300, 200, { value: 1000 });
    const d = addComp(c, 'led', 500, 300, { color: 'red' });
    link(c, v, 0, r, 0);
    link(c, r, 1, d, 1);          /* cátodo al resistor: al revés */
    link(c, d, 0, v, 1);
    link(c, v, 1, g, 0);
    const res = S.simulate(c);
    assert.equal(res.ok, true);
    cerca(res.el.get(d.id).i, 0, 1e-6, 'corriente en inversa');
    const led = res.leds.get(d.id);
    assert.ok(!led || led.glow < 0.05, 'al revés no puede lucir');
  });

  /* ---------- 4 · interruptor y nodos ---------- */
  test('el interruptor abierto corta y el cerrado deja pasar', () => {
    const montar = cerrado => {
      const c = newCircuit();
      const g = addComp(c, 'ground', 100, 500);
      const v = addComp(c, 'vsource', 100, 300, { value: 9 });
      const s = addComp(c, 'switch', 300, 300, { closed: cerrado });
      const r = addComp(c, 'resistor', 500, 300, { value: 1000 });
      link(c, v, 0, s, 0);
      link(c, s, 1, r, 0);
      link(c, r, 1, v, 1);
      link(c, v, 1, g, 0);
      return { c, r };
    };
    const abierto = montar(false);
    const ra = S.simulate(abierto.c);
    assert.equal(ra.ok, true);
    cerca(ra.el.get(abierto.r.id).i, 0, 1e-6, 'corriente con el interruptor abierto');

    const cerrado = montar(true);
    const rc = S.simulate(cerrado.c);
    assert.equal(rc.ok, true);
    cerca(rc.el.get(cerrado.r.id).i, 9e-3, 1e-6, 'corriente con el interruptor cerrado');
  });

  test('dos tierras son el mismo nodo y un interruptor cerrado une redes', () => {
    const c = newCircuit();
    const g1 = addComp(c, 'ground', 100, 100);
    const g2 = addComp(c, 'ground', 400, 100);
    const s = addComp(c, 'switch', 250, 300, { value: 1 });
    const r = addComp(c, 'resistor', 250, 450, { value: 100 });
    link(c, g1, 0, s, 0);
    link(c, s, 1, r, 0);
    link(c, r, 1, g2, 0);
    const nets = buildNets(c);
    assert.equal(nets.compNodes.get(g1.id)[0], 0, 'la tierra es el nodo 0');
    assert.equal(nets.compNodes.get(g2.id)[0], 0, 'la otra tierra también');
    assert.equal(nets.compNodes.get(s.id)[0], nets.compNodes.get(s.id)[1],
      'con el interruptor cerrado sus dos patas son el mismo nodo');
  });

  /* ---------- 5 · piezas sueltas ---------- */
  test('una resistencia al aire no tumba el resto del circuito', () => {
    const c = newCircuit();
    const g = addComp(c, 'ground', 100, 500);
    const v = addComp(c, 'vsource', 100, 300, { value: 9 });
    const r = addComp(c, 'resistor', 300, 200, { value: 1000 });
    const d = addComp(c, 'led', 500, 300, { color: 'red' });
    link(c, v, 0, r, 0);
    link(c, r, 1, d, 0);
    link(c, d, 1, v, 1);
    link(c, v, 1, g, 0);
    /* Esta no toca nada: es la que se acaba de arrastrar al lienzo. */
    const suelta = addComp(c, 'resistor', 800, 800, { value: 4700 });
    const res = S.simulate(c);
    assert.equal(res.ok, true, 'la isla no puede dejar el circuito sin resolver');
    assert.ok(res.el.get(d.id).i > 1e-3, 'el LED sigue luciendo');
    assert.ok(res.v.length > 1, 'hay vector de tensiones');
    assert.ok(suelta.id, 'la pieza suelta sigue en el circuito');
  });

  /* ---------- 6 · lo que lee el usuario ---------- */
  test('las magnitudes se escriben como en el panel', () => {
    assert.equal(F.fmtI(0.0072), '7.2 mA');
    assert.equal(F.fmtV(4.5), '4.5 V');
    assert.equal(F.fmtR(4700), '4.7 kΩ');
    assert.equal(F.si(0), '0');
    assert.equal(F.si(null), '—');
    assert.equal(F.si(2.2e6, 'Ω'), '2.2 MΩ');
  });

  test('las bandas de una resistencia de 1 kΩ son marrón-negro-rojo-oro', () => {
    const b = F.resistorBands(1000);
    assert.equal(b.length, 4);
    assert.equal(b[0], '#7a4a1e', 'marrón');
    assert.equal(b[1], '#1a1a1a', 'negro');
    assert.equal(b[2], '#e03a3a', 'rojo');
    assert.equal(b[3], '#d4af37', 'oro');
  });

  /* ---------- 7 · reparto y ejemplos ---------- */
  test('el reparto pone todas las piezas en rejilla, sin encimarse', () => {
    const c = E.EXAMPLES.find(e => e.id === 'seriesParallel').build();
    const out = L.layout(c);
    assert.ok(out.items.length === c.comps.length, 'una casilla por pieza');
    const vistos = new Set();
    for (const it of out.items) {
      assert.ok(Number.isFinite(it.x) && Number.isFinite(it.y), 'casilla con coordenadas');
      const k = it.x + ',' + it.y;
      assert.ok(!vistos.has(k), 'dos piezas en la misma casilla');
      vistos.add(k);
    }
  });

  test('los cinco ejemplos simulan sin error y el divisor da su mitad', () => {
    for (const ex of E.EXAMPLES) {
      const c = ex.build();
      const r = S.simulate(c);
      assert.equal(r.ok, true, `el ejemplo «${ex.id}» no simula (${r.error || ''})`);
      assert.ok(r.el.size > 0, `el ejemplo «${ex.id}» no midió nada`);
    }
    const div = E.EXAMPLES.find(e => e.id === 'divider').build();
    const r = S.simulate(div);
    const rs = div.comps.filter(c => c.type === 'resistor');
    const nets = buildNets(div);
    const medio = r.v[nets.compNodes.get(rs[0].id)[1]];
    cerca(medio, 4.5, 1e-6, 'el divisor de ejemplo');
  });

  console.log(`\nResultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
}

run().catch(e => { console.error(e); process.exitCode = 1; });
