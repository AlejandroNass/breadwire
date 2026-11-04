'use strict';

// Run: node tests/circuitos.test.js
//
// El entorno de Análisis de circuitos (el cuarto). **No tenía ni una suite**:
// 1 791 líneas de matemática —números complejos, un evaluador de expresiones y
// un análisis nodal modificado en CC y CA— que sólo se miraban de refilón desde
// las sondas de Chrome. Aquí se prueban las tres piezas puras:
//
//   · `complex.js` — la aritmética con la que está hecho todo lo demás;
//   · `calc.js` — el evaluador de la calculadora (precedencia, producto
//     implícito, ángulo en grados, funciones) y la impedancia de un elemento;
//   · `analysis.js` — impedancias, valor de las fuentes, y **el análisis
//     completo sobre los ocho ejemplos de clase**, que traen su respuesta
//     escrita al lado en el propio fichero: el divisor da 4 V, y el filtro RC
//     está a su frecuencia de corte, así que el condensador ve 1/√2 de la
//     entrada y −45°.
//
// Si el análisis cambia de convenio (pico o eficaz, sentido de la corriente),
// esto se pone rojo. Es justo lo que se quiere.

const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok  - ' + name); }
  catch (e) { failed++; console.error('FAIL  - ' + name + '\n         ' + (e && e.message)); }
}

const cerca = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol;
const modulo = z => Math.hypot(z.re, z.im);
const grados = z => (Math.atan2(z.im, z.re) * 180) / Math.PI;

(async () => {
  const CX = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'circuitos', 'complex.js')).href);
  const CA = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'circuitos', 'calc.js')).href);
  const AN = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'circuitos', 'analysis.js')).href);
  const EX = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'circuitos', 'examples.js')).href);
  const VN = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'circuitos', 'vista-nodos.js')).href);

  console.log('Análisis de circuitos (cuarto entorno)');

  /* ---------- números complejos ---------- */
  await test('complejos: las identidades de siempre', () => {
    const a = CX.C(3, 4), b = CX.C(1, -2);
    assert.deepStrictEqual(CX.add(a, b), CX.C(4, 2));
    assert.deepStrictEqual(CX.sub(a, b), CX.C(2, 6));
    assert.deepStrictEqual(CX.mul(a, b), CX.C(3 * 1 - 4 * -2, 3 * -2 + 4 * 1));
    assert.ok(cerca(CX.abs(a), 5), 'el módulo de 3+4j no es 5');
    assert.deepStrictEqual(CX.conj(a), CX.C(3, -4));
    assert.deepStrictEqual(CX.neg(a), CX.C(-3, -4));
  });

  await test('complejos: dividir deshace multiplicar, y el inverso cumple Z·Z⁻¹ = 1', () => {
    const a = CX.C(2.5, -1.5), b = CX.C(-0.5, 3);
    const vuelta = CX.div(CX.mul(a, b), b);
    assert.ok(cerca(vuelta.re, a.re) && cerca(vuelta.im, a.im), 'div(mul(a,b),b) no da a');
    const uno = CX.mul(b, CX.inv(b));
    assert.ok(cerca(uno.re, 1) && cerca(uno.im, 0), 'b·b⁻¹ no da 1');
    assert.ok(CX.isZero(CX.div(CX.ZERO, b)), 'cero entre algo no da cero');
  });

  await test('complejos: 1∠90 es j, y el ángulo se mide en grados', () => {
    const j = CX.polar(1, 90);
    assert.ok(cerca(j.re, 0, 1e-9) && cerca(j.im, 1, 1e-9), 'polar(1,90) no es j');
    assert.ok(cerca(CX.argDeg(j), 90, 1e-9), 'argDeg(j) no es 90');
    assert.ok(cerca(CX.argDeg(CX.C(-1, 0)), 180, 1e-9), 'argDeg(-1) no es 180');
    assert.ok(cerca(CX.argDeg(CX.C(0, -1)), -90, 1e-9), 'argDeg(-j) no es -90');
  });

  /* ---------- el evaluador de la calculadora ---------- */
  /* El evaluador trabaja con complejos: devuelve `{ re, im }`, no un número. */
  const num = (src, env) => CA.evaluate(src, env).re;

  await test('la calculadora respeta la precedencia y los paréntesis', () => {
    assert.strictEqual(num('2+3*4'), 14);
    assert.strictEqual(num('(2+3)*4'), 20);
    assert.strictEqual(num('2^3^2'), 512, 'la potencia asocia por la derecha');
    assert.strictEqual(num('-2^2'), -4, 'el menos va antes que la potencia');
    assert.strictEqual(num('10/4'), 2.5);
  });

  await test('la calculadora entiende el producto implícito y las constantes', () => {
    assert.strictEqual(num('2(3+4)'), 14, 'producto implícito');
    assert.ok(cerca(num('2pi'), 2 * Math.PI), 'no entiende 2pi');
    assert.ok(cerca(num('1k'), 1000), 'no entiende el sufijo k');
  });

  await test('la calculadora conoce j, la frecuencia y el resultado anterior', () => {
    assert.strictEqual(CA.evaluate('j').im, 1, 'j no es la unidad imaginaria');
    assert.ok(cerca(num('w', { f: 1000 }), 2 * Math.PI * 1000), 'w no es 2πf');
    assert.ok(cerca(num('f', { f: 50 }), 50), 'f no es la frecuencia del entorno');
    assert.ok(cerca(num('ans', { ans: CX.C(7, 0) }), 7), 'ans no devuelve el resultado anterior');
    assert.ok(cerca(num('sqrt(16)'), 4), 'sqrt');
    assert.ok(cerca(num('abs(-3)'), 3), 'abs');
  });

  await test('la calculadora rechaza lo que no entiende, y dice qué', () => {
    assert.throws(() => CA.evaluate(''), CA.CalcError, 'una expresión vacía no lanza CalcError');
    assert.throws(() => CA.evaluate('2+'), CA.CalcError, 'una expresión a medias no lanza CalcError');
    assert.throws(() => CA.evaluate('(1+2'), CA.CalcError, 'un paréntesis sin cerrar no lanza CalcError');
    /* El mensaje es una plantilla («No conozco «{s}»»): la pantalla sustituye
       `vars.s`. Lo que se comprueba es que el nombre viaje. */
    try { CA.evaluate('R*2'); assert.fail('no lanzó'); }
    catch (e) {
      assert.ok(e instanceof CA.CalcError, 'no es CalcError');
      assert.strictEqual(e.vars.s, 'R', 'el nombre del desconocido no viaja en vars.s');
    }
  });

  await test('la impedancia de un elemento suelto es la de su hoja de datos', () => {
    const f = 1000, w = 2 * Math.PI * f;
    const r = CA.elementZ('R', 1000, f);
    assert.ok(cerca(r.re, 1000) && cerca(r.im, 0), 'una resistencia no es real');
    const l = CA.elementZ('L', 0.1, f);
    assert.ok(cerca(l.re, 0) && cerca(l.im, w * 0.1), 'la bobina no es jωL');
    const c = CA.elementZ('C', 1e-6, f);
    assert.ok(cerca(c.im, -1 / (w * 1e-6)), 'el condensador no es −1/ωC');
  });

  /* ---------- el análisis ---------- */
  await test('impedancias y fuentes en CC y en CA', () => {
    const R = { type: 'resistor', value: 1000 };
    const L = { type: 'inductor', value: 0.1 };
    const Cc = { type: 'capacitor', value: 1e-6 };
    assert.ok(cerca(AN.impedanceOf(R, 0).re, 1000), 'la resistencia cambia con ω');
    assert.ok(cerca(AN.impedanceOf(L, 0).im, 0), 'en CC la bobina no es un corto');
    assert.strictEqual(AN.impedanceOf(Cc, 0).re, Infinity, 'en CC el condensador no es abierto');

    const v = { type: 'vsource', value: 10 };
    assert.strictEqual(AN.sourceValue(v, 'dc').re, 10);
    assert.ok(CX.isZero(AN.sourceValue(v, 'ac')), 'en CA una fuente de continua no se apaga');
  });

  await test('el divisor de tensión de clase da 4 V en la carga', () => {
    const c = EX.EXAMPLES.find(e => e.id === 'divisor').build();
    const res = AN.analyze(c, { mode: 'dc' });
    assert.strictEqual(res.ok, true, 'el análisis falló: ' + res.error);
    const r2 = c.comps.filter(x => x.type === 'resistor')[1];
    const v = res.el.get(r2.id).v;
    assert.ok(cerca(v.re, 4, 1e-6), 'V(R2) no es 4 V, es ' + v.re.toFixed(4));
    assert.ok(cerca(v.im, 0), 'en continua la tensión no puede tener parte imaginaria');
  });

  await test('el balance de potencias cuadra en los ocho ejemplos', () => {
    for (const ej of EX.EXAMPLES) {
      const c = ej.build();
      const res = AN.analyze(c, { mode: ej.mode, freq: ej.freq });
      assert.strictEqual(res.ok, true, ej.id + ': ' + res.error);
      const err = res.totals.error;
      assert.ok(err < 1e-6, ej.id + ': lo que entrega no es lo que absorbe (' + err.toExponential(2) + ')');
    }
  });

  await test('el filtro RC, a su frecuencia de corte, deja 1/√2 y −45°', () => {
    const ej = EX.EXAMPLES.find(e => e.id === 'rc');
    const c = ej.build();
    const res = AN.analyze(c, { mode: 'ac', freq: ej.freq });
    assert.strictEqual(res.ok, true);
    const cap = c.comps.find(x => x.type === 'capacitor');
    const v = res.el.get(cap.id).v;
    const src = c.comps.find(x => /^v/.test(x.type));
    const cociente = modulo(v) / Math.abs(src.value);
    assert.ok(cerca(cociente, 1 / Math.SQRT2, 0.01), 'la ganancia en corte no es 0,707: ' + cociente.toFixed(4));
    assert.ok(cerca(grados(v), -45, 1), 'la fase en corte no es −45°: ' + grados(v).toFixed(2));
  });

  await test('sin circuito, o en CA sin frecuencia, el análisis lo dice en vez de inventar', () => {
    assert.strictEqual(AN.analyze({ comps: [], wires: [] }).error, 'empty');
    const c = EX.EXAMPLES.find(e => e.id === 'divisor').build();
    assert.strictEqual(AN.analyze(c, { mode: 'ac', freq: 0 }).error, 'noFreq');
  });

  /* ---------- el barrido de Bode (PLAN 1.6) ----------
     El panel enseñaba «corte 1 591,3 Hz» y «ancho de banda 31,8 Hz» y **ninguna
     prueba los calculaba**: eran dos afirmaciones sin respaldo. Ahora salen de
     las fórmulas —fc = 1/(2πRC) y BW = R/(2πL)— con la R, la C y la L **leídas
     del ejemplo**, no copiadas: si el ejemplo cambia, la prueba lo sigue. */
  await test('el barrido del filtro RC corta donde dice 1/(2πRC)', () => {
    const c = EX.EXAMPLES.find(e => e.id === 'rc').build();
    const R = c.comps.find(x => x.type === 'resistor').value;
    const cap = c.comps.find(x => x.type === 'capacitor');
    const C = cap.value;
    /* La salida, sobre el condensador: el paso bajo del ejemplo. */
    const res = AN.sweep(c, { out: { kind: 'comp', id: cap.id, what: 'v' }, from: 10, to: 1e5, points: 400 });
    assert.strictEqual(res.ok, true, 'el barrido falló: ' + res.error);
    const fc = AN.cutoffs(res);
    assert.strictEqual(fc.length, 1, 'un paso bajo tiene un corte y salieron ' + fc.length);
    const teor = 1 / (2 * Math.PI * R * C);
    assert.ok(Math.abs(fc[0] - teor) / teor < 0.001,
      'el corte no está a 1/(2πRC): ' + fc[0].toFixed(1) + ' Hz frente a ' + teor.toFixed(1) + ' Hz');
  });

  await test('el barrido del RLC serie da su ancho de banda R/(2πL)', () => {
    const c = EX.EXAMPLES.find(e => e.id === 'rlc').build();
    const res0 = c.comps.find(x => x.type === 'resistor');
    const R = res0.value;
    const L = c.comps.find(x => x.type === 'inductor').value;
    /* Sobre la resistencia, que es la banda pasante del serie. */
    const res = AN.sweep(c, { out: { kind: 'comp', id: res0.id, what: 'v' }, from: 1, to: 1e4, points: 600 });
    assert.strictEqual(res.ok, true, 'el barrido falló: ' + res.error);
    const fc = AN.cutoffs(res);
    assert.strictEqual(fc.length, 2, 'una banda pasante tiene dos cortes y salieron ' + fc.length);
    const bw = fc[1] - fc[0];
    const teor = R / (2 * Math.PI * L);
    assert.ok(Math.abs(bw - teor) / teor < 0.005,
      'el ancho de banda no es R/(2πL): ' + bw.toFixed(2) + ' Hz frente a ' + teor.toFixed(2) + ' Hz');
  });

  console.log('\n-- la vista con sus nodos (F1.17) --');

  await test('una pata girada cae donde la dibuja la placa, no donde dice su coordenada', () => {
    /* La pieza está en (100, 100) y su pata en (10, 0). Sin girar, la pata
       cae a la derecha; girada 90°, cae debajo. Si esto se equivoca, la
       etiqueta del nodo aparece al lado de otra pata y el dibujo miente. */
    const p0 = VN.posicionPata({ x: 100, y: 100, rot: 0 }, [10, 0]);
    assert.ok(cerca(p0.x, 110) && cerca(p0.y, 100), JSON.stringify(p0));
    const p90 = VN.posicionPata({ x: 100, y: 100, rot: 90 }, [10, 0]);
    assert.ok(cerca(p90.x, 100) && cerca(p90.y, 110), JSON.stringify(p90));
    const p180 = VN.posicionPata({ x: 100, y: 100, rot: 180 }, [10, 0]);
    assert.ok(cerca(p180.x, 90) && cerca(p180.y, 100), JSON.stringify(p180));
  });

  await test('la etiqueta del nodo lleva su nombre y su tensión, y la tierra es «0»', () => {
    assert.strictEqual(VN.etiquetaNodo(0, 0), '0 · 0V');
    assert.strictEqual(VN.etiquetaNodo(3, 4.5), 'N3 · 4.5 V');
    /* Sin medida (nodo flotante o sin analizar) queda sólo el nombre: no se
       inventa un cero. */
    assert.strictEqual(VN.etiquetaNodo(2, null), 'N2');
    assert.strictEqual(VN.etiquetaNodo(2, NaN), 'N2');
  });

  console.log('');
  console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
})().catch(error => { console.error(error); process.exitCode = 1; });
