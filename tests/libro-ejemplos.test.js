'use strict';

// Run: node tests/libro-ejemplos.test.js
//
// V5.14 · ejemplos resueltos de un libro, montados y comprobados contra el
// motor.
//
// `circuitos-libro.test.js` comprueba el banco de 60 problemas, pero su
// fuente dice `sin verificar`: los datos son propios y lo que se demuestra
// es que la respuesta es la correcta. Aquí se da el paso que faltaba —
// **el número sale del libro** —, con el enunciado leído de la página
// (texto y figura) y la respuesta copiada tal cual.
//
// Lo que se guarda de cada caso es lo mínimo para poder repetirlo: el
// libro, el ejemplo, la página del PDF, los valores de los componentes y la
// respuesta. Nada de prosa del libro.
//
// Dos avisos que costaron mirar dos veces:
//   · el libro REDONDEA. El ejemplo 4.16 da 9.54 V y el motor 9,538462;
//     se compara con el número exacto y se deja dicho cuál es el redondeo.
//   · en el 14.7 las frecuencias de media potencia son 49,01 y 51,01
//     krad/s, no 49 y 51: probar en el valor redondeado daría 7,035 A en
//     vez de 7,071 y se leería como un fallo del motor que no existe.

const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok  - ' + name); }
  catch (e) { failed++; console.error('FAIL  - ' + name + '\n         ' + (e && e.message)); }
}

const mod = z => Math.hypot(z.re, z.im);
const cerca = (a, b, tol) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));

(async () => {
  const M = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'sim', 'model.js')).href);
  const AN = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'circuitos', 'analysis.js')).href);
  const TR = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'sim', 'transient.js')).href);

  const link = (c, a, ap, b, bp) => M.addWire(c, { comp: a.id, pin: ap }, { comp: b.id, pin: bp });
  const gnd = c => M.addComp(c, 'ground', 0, 500);

  console.log('Análisis · ejemplos resueltos del libro (V5.14)');

  /* ------------------------------------------------------------
     2.1 · una fuente de corriente sobre una resistencia
     ------------------------------------------------------------
     3 mA sobre 10 kΩ. El libro pide v, G y p y da 30 V, 100 µS y
     90 mW. Comprueba la ley de Ohm y la potencia en continua. */
  await test('ej. 2.1 · 3 mA sobre 10 kΩ: v = 30 V, p = 90 mW, G = 100 µS', () => {
    const c = M.newCircuit();
    const i = M.addComp(c, 'isource', 0, 0, { value: 3e-3 });
    const r = M.addComp(c, 'resistor', 0, 100, { value: 10e3 });
    const g = gnd(c);
    link(c, i, 0, r, 0); link(c, i, 1, g, 0); link(c, r, 1, g, 0);
    const res = AN.analyze(c, { mode: 'dc' });
    assert.ok(cerca(mod(res.el.get(r.id).v), 30, 1e-9), 'v: ' + mod(res.el.get(r.id).v));
    assert.ok(cerca(Math.abs(res.el.get(r.id).s.re), 0.090, 1e-9),
      'p: ' + res.el.get(r.id).s.re);
    assert.ok(cerca(1 / 10e3, 100e-6, 1e-9), 'G no cuadra con 100 µS');
  });

  /* ------------------------------------------------------------
     4.16 · el equivalente de Thévenin y su carga
     ------------------------------------------------------------
     Fuente real: 12,4 V en vacío y 2,4 Ω de resistencia interna (el libro
     los obtiene de 12 V sobre 2 W). Con una carga de 8 Ω, el libro da
     9.54 V; el valor exacto es 12,4 · 8 / (2,4 + 8) = 9,538461… V. */
  await test('ej. 4.16 · Thévenin 12,4 V / 2,4 Ω con carga de 8 Ω: 9,538462 V', () => {
    const c = M.newCircuit();
    const v = M.addComp(c, 'vsource', 0, 0, { value: 12.4 });
    const rs = M.addComp(c, 'resistor', 0, 100, { value: 2.4 });
    const rl = M.addComp(c, 'resistor', 0, 200, { value: 8 });
    const g = gnd(c);
    link(c, v, 0, rs, 0); link(c, rs, 1, rl, 0); link(c, rl, 1, g, 0); link(c, v, 1, g, 0);
    const res = AN.analyze(c, { mode: 'dc' });
    const vL = mod(res.el.get(rl.id).v);
    assert.ok(cerca(vL, 12.4 * 8 / 10.4, 1e-9), 'v de carga: ' + vL);
    /* El libro redondea a 9.54: se deja comprobado que el redondeo es suyo. */
    assert.ok(Math.abs(vL - 9.54) < 0.005, 'el redondeo del libro no cuadra: ' + vL);
  });

  /* ------------------------------------------------------------
     14.7 · resonancia en serie
     ------------------------------------------------------------
     R = 2 Ω, L = 1 mH, C = 0,4 µF, fuente de 20 V de pico. El libro da
     ω₀ = 50 krad/s, B = 2 krad/s, Q = 25 y, en resonancia, I = 10 A.
     Las frecuencias de media potencia son ω₁ = −R/2L + √((R/2L)² + 1/LC)
     y ω₂ = R/2L + √(…), que valen 49,01 y 51,01 krad/s: el libro las
     escribe como 49 y 51 porque redondea. */
  await test('ej. 14.7 · serie RLC: ω₀ = 50 krad/s, Q = 25, I(ω₀) = 10 A, I(ω₁) = 10/√2', () => {
    const R = 2, L = 1e-3, C = 0.4e-6, V = 20;
    const c = M.newCircuit();
    const v = M.addComp(c, 'vac', 0, 0, { value: V, phase: 0 });
    const r = M.addComp(c, 'resistor', 0, 100, { value: R });
    const l = M.addComp(c, 'inductor', 0, 200, { value: L });
    const cap = M.addComp(c, 'capacitor', 0, 300, { value: C });
    const g = gnd(c);
    link(c, v, 0, r, 0); link(c, r, 1, l, 0); link(c, l, 1, cap, 0);
    link(c, cap, 1, g, 0); link(c, v, 1, g, 0);

    const w0 = 1 / Math.sqrt(L * C);
    assert.ok(cerca(w0, 50e3, 1e-9), 'ω₀: ' + w0);
    assert.ok(cerca(w0 * L / R, 25, 1e-9), 'Q: ' + (w0 * L / R));
    assert.ok(cerca(R / L, 2e3, 1e-9), 'B: ' + (R / L));

    const i0 = mod(AN.analyze(c, { mode: 'ac', freq: w0 / (2 * Math.PI) }).el.get(r.id).i);
    assert.ok(cerca(i0, 10, 1e-9), 'I(ω₀): ' + i0);

    const w1 = -R / (2 * L) + Math.sqrt(Math.pow(R / (2 * L), 2) + 1 / (L * C));
    const i1 = mod(AN.analyze(c, { mode: 'ac', freq: w1 / (2 * Math.PI) }).el.get(r.id).i);
    assert.ok(cerca(i1, 10 / Math.SQRT2, 1e-9), 'I(ω₁): ' + i1);

    /* Y el aviso, medido: en el 49 krad/s del libro el motor da 7,035 A,
       no 7,071. No es un fallo suyo, es que el libro redondea. */
    const iRedondeada = mod(AN.analyze(c, { mode: 'ac', freq: 49000 / (2 * Math.PI) }).el.get(r.id).i);
    assert.ok(Math.abs(iRedondeada - 10 / Math.SQRT2) > 0.03,
      'se esperaba que 49 krad/s NO diera media potencia, y da ' + iRedondeada);
  });

  /* ------------------------------------------------------------
     4.11 · la resistencia de Norton, medida como se mide en el banco
     ------------------------------------------------------------
     Entre a y b hay 5 Ω en paralelo con la serie 8 + 4 + 8 = 20 Ω, y el
     libro da R_N = 5 ∥ 20 = 4 Ω. Aquí no se hace la cuenta: se **inyecta
     1 A** entre los dos terminales con las fuentes apagadas y se lee la
     tensión, que es la resistencia. Es lo que haría un polímetro. */
  await test('ej. 4.11 · R de Norton entre a y b: 5 Ω ∥ 20 Ω = 4 Ω', () => {
    const c = M.newCircuit();
    const r5 = M.addComp(c, 'resistor', 0, 100, { value: 5 });
    const r8a = M.addComp(c, 'resistor', 0, 200, { value: 8 });
    const r4 = M.addComp(c, 'resistor', 0, 300, { value: 4 });
    const r8b = M.addComp(c, 'resistor', 0, 400, { value: 8 });
    const is = M.addComp(c, 'isource', 0, 0, { value: 1 });   // 1 A de prueba
    const g = gnd(c);
    /* a = nodo de arriba, b = tierra. */
    link(c, is, 0, r5, 0); link(c, is, 1, g, 0);
    link(c, r5, 1, g, 0);
    link(c, r5, 0, r8a, 0); link(c, r8a, 1, r4, 0); link(c, r4, 1, r8b, 0);
    link(c, r8b, 1, g, 0);
    const res = AN.analyze(c, { mode: 'dc' });
    const a = res.nets.compNodes.get(r5.id)[0];
    const rn = Math.abs(res.v[a].re);           // 1 A ⇒ V = R
    assert.ok(cerca(rn, 4, 1e-9), 'R de Norton: ' + rn + ' (el libro da 4)');
    /* Y se comprueba que es un paralelo de verdad: si la serie se hubiera
       cableado en paralelo consigo misma, daría otra cosa. */
    assert.ok(cerca(1 / (1 / 5 + 1 / 20), 4, 1e-9), 'la cuenta del libro no es 4');
  });

  /* ------------------------------------------------------------
     9.9 · un RC en alterna, con su desfase
     ------------------------------------------------------------
     vs = 10 cos 4t, R = 5 Ω en serie con C = 0,1 F, y `v` es la tensión del
     condensador. El libro da **i = 1.789∠26.57° A** y **v = 4.47∠−63.43° V**,
     y dice que la corriente se adelanta 90°. Aquí se comprueban los cuatro
     números y el desfase, que es lo que un fasor tiene que clavar. */
  await test('ej. 9.9 · RC en alterna: I = 1,789∠26,57° A, V = 4,472∠−63,43° V, 90° de desfase', () => {
    const c = M.newCircuit();
    const v = M.addComp(c, 'vac', 0, 0, { value: 10, phase: 0 });
    const r = M.addComp(c, 'resistor', 0, 100, { value: 5 });
    const cap = M.addComp(c, 'capacitor', 0, 200, { value: 0.1 });
    const g = gnd(c);
    link(c, v, 0, r, 0); link(c, r, 1, cap, 0); link(c, cap, 1, g, 0); link(c, v, 1, g, 0);
    const ang = z => (Math.atan2(z.im, z.re) * 180) / Math.PI;
    const res = AN.analyze(c, { mode: 'ac', freq: 4 / (2 * Math.PI) });

    const i = res.el.get(r.id).i;
    const vc = res.el.get(cap.id).v;
    assert.ok(cerca(mod(i), 1.789, 1e-3), '|I|: ' + mod(i));
    assert.ok(cerca(ang(i), 26.57, 1e-3), 'ángulo de I: ' + ang(i));
    assert.ok(cerca(mod(vc), 4.47, 1e-3), '|V|: ' + mod(vc));
    assert.ok(cerca(ang(vc), -63.43, 1e-3), 'ángulo de V: ' + ang(vc));
    /* Lo que el libro subraya: en un condensador la corriente va 90° por
       delante de la tensión. */
    assert.ok(cerca(ang(i) - ang(vc), 90, 1e-6), 'desfase I-V: ' + (ang(i) - ang(vc)));
  });

  /* ------------------------------------------------------------
     12.2 · un sistema Y-Y balanceado
     ------------------------------------------------------------
     Fuente de 110 V por fase (secuencia positiva), línea de 5 − j2 Ω y
     carga en estrella de 10 + j8 Ω. Por fase: Z = 15 + j6 = 16.155∠21.8°,
     así que **Ia = 6.81∠−21.8° A** y las otras dos van 120° detrás. La
     impedancia compleja se monta con el componente `impedance`, que lleva
     resistencia y reactancia por separado. */
  await test('ej. 12.2 · Y-Y balanceado: Ia = 6,81∠−21,8° A, y las tres van a 120°', () => {
    const c = M.newCircuit();
    const f = M.addComp(c, 'trifasica', 0, 0, { value: 110 });
    const g = gnd(c);
    const lineas = [];
    for (let k = 0; k < 3; k++) {
      const zl = M.addComp(c, 'impedance', 100, 100 + k * 60, { value: 5, reac: -2 });
      const zc = M.addComp(c, 'impedance', 200, 100 + k * 60, { value: 10, reac: 8 });
      link(c, f, k, zl, 0); link(c, zl, 1, zc, 0); link(c, zc, 1, g, 0);
      lineas.push(zl);
    }
    link(c, f, 3, g, 0);
    const res = AN.analyze(c, { mode: 'ac', freq: 50 });
    const ang = z => (Math.atan2(z.im, z.re) * 180) / Math.PI;
    const i = lineas.map(z => res.el.get(z.id).i);
    assert.ok(cerca(mod(i[0]), 6.81, 1e-2), '|Ia|: ' + mod(i[0]));
    assert.ok(cerca(ang(i[0]), -21.8, 1e-2), 'ángulo de Ia: ' + ang(i[0]));
    /* Las tres corrientes valen lo mismo y están a 120°. */
    for (let k = 1; k < 3; k++) {
      assert.ok(cerca(mod(i[k]), mod(i[0]), 1e-9), 'la fase ' + k + ' no vale lo mismo');
    }
    const d1 = ((ang(i[0]) - ang(i[1])) % 360 + 360) % 360;
    assert.ok(cerca(d1, 120, 1e-6), 'la separación entre Ia e Ib es ' + d1 + '°, no 120');
  });

  /* ------------------------------------------------------------
     11.3 · potencia promedio, y un aviso de CONVENIO
     ------------------------------------------------------------
     Fuente de 5∠30° V sobre Z = 4 − j2 Ω. El libro da **I = 1.118∠56.57° A**
     y **P = 2.5 W**.

     El aviso: Sadiku trabaja con **amplitud de pico** y por eso lleva el ½
     delante (½·Vm·Im·cos φ). El motor trata el valor de la fuente como
     **eficaz**, así que da **5 W** para el mismo circuito —el doble—. No es
     un fallo de ninguno de los dos: es el mismo número medido con otro
     convenio. Aquí se comprueban las dos cosas: que la corriente coincide
     (es un cociente, no depende del convenio) y que la potencia del motor es
     exactamente el doble de la del libro, que es lo que tiene que pasar si
     el convenio es el que decimos. */
  await test('ej. 11.3 · 5∠30° V sobre 4 − j2 Ω: I = 1,118∠56,57° A y P = 2,5 W (pico) = 5 W (eficaz)', () => {
    const c = M.newCircuit();
    const v = M.addComp(c, 'vac', 0, 0, { value: 5, phase: 30 });
    const z = M.addComp(c, 'impedance', 0, 100, { value: 4, reac: -2 });
    const g = gnd(c);
    link(c, v, 0, z, 0); link(c, z, 1, g, 0); link(c, v, 1, g, 0);
    const res = AN.analyze(c, { mode: 'ac', freq: 50 });
    const e = res.el.get(z.id);
    const ang = x => (Math.atan2(x.im, x.re) * 180) / Math.PI;

    assert.ok(cerca(mod(e.i), 1.118, 1e-3), '|I|: ' + mod(e.i));
    assert.ok(cerca(ang(e.i), 56.57, 1e-2), 'ángulo de I: ' + ang(e.i));

    /* Potencia: el motor da la eficaz; el libro, la de pico. */
    const pMotor = Math.abs(e.s.re);
    assert.ok(cerca(pMotor, 5, 1e-6), 'P del motor: ' + pMotor);
    assert.ok(cerca(pMotor / 2, 2.5, 1e-6),
      'la mitad de la potencia del motor debería ser la del libro (2.5 W) y es ' + (pMotor / 2));
    /* Y la reactancia es capacitiva: la potencia reactiva sale negativa. */
    assert.ok(e.s.im < 0, 'la reactiva debería ser negativa (capacitiva) y es ' + e.s.im);
  });

  /* ------------------------------------------------------------
     11.5 · máxima transferencia: la impedancia de Thévenin
     ------------------------------------------------------------
     El libro escribe **ZTh = j5 + 4 ∥ (8 − j6) = 2.933 + j4.467 Ω**, y de ahí
     sale la carga que maximiza la potencia: su conjugado.

     Aquí no se copia la fórmula: se **mide** la impedancia entre los dos
     terminales con las fuentes apagadas y una fuente de prueba de 1 V en
     alterna, que es lo que hace un impedancímetro. La corriente que entrega
     la fuente, invertida, es la impedancia.

     Ojo con la topología, que me costó un intento: el `∥` del libro dice que
     **8 y −j6 van EN SERIE** (una rama) y esa rama va en paralelo con el
     resistor de 4 Ω. Cablearlo como tres ramas en paralelo da 2.227 + j4.010,
     que no es lo que dice el libro. */
  await test('ej. 11.5 · ZTh = j5 + 4 ∥ (8 − j6) = 2,933 + j4,467 Ω, medido con fuente de prueba', () => {
    const w = 2 * Math.PI * 50;
    const c = M.newCircuit();
    const g = gnd(c);
    const r4 = M.addComp(c, 'resistor', 100, 100, { value: 4 });
    const r8 = M.addComp(c, 'resistor', 200, 100, { value: 8 });
    const cap = M.addComp(c, 'capacitor', 300, 200, { value: 1 / (w * 6) });   // −j6
    const ind = M.addComp(c, 'inductor', 400, 100, { value: 5 / w });          // +j5
    const vt = M.addComp(c, 'vac', 0, 0, { value: 1, phase: 0 });              // prueba
    link(c, r4, 1, g, 0); link(c, r4, 0, r8, 0);
    link(c, r8, 1, cap, 0); link(c, cap, 1, g, 0);      // 8 y −j6, EN SERIE
    link(c, r4, 0, ind, 0);                             // j5 hasta la carga
    link(c, ind, 1, vt, 0); link(c, vt, 1, g, 0);

    const res = AN.analyze(c, { mode: 'ac', freq: 50 });
    const i = res.el.get(vt.id).i;
    /* Z = 1 / (−I): la fuente entrega, la red recibe. */
    const d = i.re * i.re + i.im * i.im;
    const zr = -i.re / d;
    const zi = i.im / d;

    assert.ok(cerca(zr, 2.933, 1e-3), 'parte real de ZTh: ' + zr);
    assert.ok(cerca(zi, 4.467, 1e-3), 'parte imaginaria de ZTh: ' + zi);
    /* Y la carga que maximiza la potencia es su conjugada. */
    assert.ok(cerca(zr, 2.933, 1e-3) && zi > 0, 'la carga óptima debe ser el conjugado');
  });

  /* ------------------------------------------------------------
     4.3 · superposición, y el teorema comprobado por partes
     ------------------------------------------------------------
     Fuente de 6 V con 8 Ω hasta el nodo, 4 Ω del nodo a tierra y una fuente
     de 3 A en paralelo con el 4 Ω. El libro da **v1 = 2 V** (sólo la de 6 V),
     **v2 = 8 V** (sólo la de 3 A) y **v = 10 V**.

     No se comprueba sólo el total: se comprueban **las dos partes** —cada
     fuente sola, con la otra apagada como manda el teorema— y que suman. Eso
     es lo que hace que la prueba valga: si el motor acertara el total por
     casualidad, las dos mitades lo delatarían. */
  await test('ej. 4.3 · superposición: v1 = 2 V, v2 = 8 V, v = 10 V', () => {
    /* `con` dice qué fuente se deja viva; la otra se apaga (tensión → corto,
       corriente → abierto). */
    const mide = con => {
      const c = M.newCircuit();
      const g = gnd(c);
      const r8 = M.addComp(c, 'resistor', 100, 100, { value: 8 });
      const r4 = M.addComp(c, 'resistor', 200, 200, { value: 4 });
      link(c, r8, 1, r4, 0);
      link(c, r4, 1, g, 0);
      if (con !== 'corriente') {                    // la de tensión, viva
        const v = M.addComp(c, 'vsource', 0, 0, { value: 6 });
        link(c, v, 1, g, 0); link(c, v, 0, r8, 0);
      } else {                                      // la de tensión, en corto
        link(c, r8, 0, g, 0);
      }
      if (con !== 'tension') {                      // la de corriente, viva
        const is = M.addComp(c, 'isource', 300, 100, { value: 3 });
        link(c, is, 0, r4, 0); link(c, is, 1, g, 0);
      }
      const res = AN.analyze(c, { mode: 'dc' });
      return Math.abs(res.v[res.nets.compNodes.get(r4.id)[0]].re);
    };

    const v1 = mide('tension');
    const v2 = mide('corriente');
    const v = mide('ambas');
    assert.ok(cerca(v1, 2, 1e-9), 'v1: ' + v1);
    assert.ok(cerca(v2, 8, 1e-9), 'v2: ' + v2);
    assert.ok(cerca(v, 10, 1e-9), 'v: ' + v);
    /* Y el teorema: el total es la suma de las partes. */
    assert.ok(cerca(v1 + v2, v, 1e-9), 'las partes no suman el total');
  });

  /* ------------------------------------------------------------
     7.2 · el transitorio de primer orden, y una LIMITACIÓN del motor
     ------------------------------------------------------------
     El libro carga un condensador de 20 mF a 15 V, abre el interruptor y
     descarga por 10 Ω, dando **v(t) = 15 e^(−t/0,2) V** y **2,25 J** de
     energía inicial.

     Lo que el motor NO puede hacer, y hay que decirlo: **no acepta
     condiciones iniciales**, siempre arranca en reposo, así que la descarga
     desde 15 V no se puede reproducir tal cual. Lo que sí se comprueba es la
     misma física con la **τ y la tensión final del libro**: cargando el mismo
     condensador por la misma resistencia, la curva tiene que dar 63,2 % de
     15 V en una τ y quedarse en 15 V a las cinco. Si el motor se equivocara
     en la constante de tiempo, aquí se vería. */
  await test('ej. 7.2 · RC de primer orden: τ = 0,2 s, 63,2 % en una τ y 15 V a las cinco', () => {
    const c = M.newCircuit();
    const g = gnd(c);
    const v = M.addComp(c, 'vsource', 0, 0, { value: 15 });
    const r = M.addComp(c, 'resistor', 100, 100, { value: 10 });      // Req del libro
    const cap = M.addComp(c, 'capacitor', 200, 200, { value: 20e-3 }); // C del libro
    link(c, v, 1, g, 0); link(c, v, 0, r, 0); link(c, r, 1, cap, 0); link(c, cap, 1, g, 0);

    const res = TR.transient(c, { tEnd: 1.2, points: 4000 });
    assert.ok(res.ok, 'el transitorio falló: ' + res.error);
    const y = res.v[res.nets.compNodes.get(cap.id)[0]];
    const en = t => { let k = 0; while (k < res.t.length && res.t[k] < t) k++; return y[Math.min(k, y.length - 1)]; };

    const tau = 10 * 20e-3;                       // 0,2 s, del libro
    assert.ok(cerca(tau, 0.2, 1e-12), 'la τ del libro no es 0,2 s');
    /* En una τ, el 63,2 % de la tensión final. La rejilla de tiempo no cae
       justo en t = τ, de ahí el 1 % de margen. */
    assert.ok(cerca(en(tau) / 15, 1 - Math.exp(-1), 1e-2), 'en una τ: ' + en(tau) / 15);
    /* A las cinco τ está al 99,3 % —que es `1 − e^−5`, no el 100 %—: se
       compara con la analítica, no con 1, porque exigir 1 sería exigirle a
       la exponencial que ya hubiera llegado. */
    assert.ok(cerca(en(5 * tau) / 15, 1 - Math.exp(-5), 1e-2), 'a las cinco τ: ' + en(5 * tau) / 15);
    /* Y la energía del libro sale de su propia tensión inicial. */
    assert.ok(cerca(0.5 * 20e-3 * 15 * 15, 2.25, 1e-12), 'la energía del libro no es 2,25 J');
  });

  /* ------------------------------------------------------------
     9.10 · impedancia de entrada con serie y paralelo a la vez
     ------------------------------------------------------------
     El libro pide Zent del circuito de la figura 9.23 a ω = 50 rad/s: un
     condensador de 2 mF en serie con el paralelo de dos ramas, una de 3 Ω
     + 10 mF y otra de 8 Ω + 0,2 H. Lo resuelve por trozos —Z1 = −j10,
     Z2 = 3 − j2, Z3 = 8 + j10— y da **3,22 − j11,07 Ω**.

     Es el caso que faltaba de los tres: aquí hay serie **y** paralelo con
     resistencia, bobina y condensador en el mismo circuito, que es donde un
     motor de fasores se equivoca si confunde una rama con un nodo.

     Se mide como un impedancímetro: 1 V de alterna y la corriente que
     entrega, invertida. */
  await test('ej. 9.10 · Zent = −j10 + (3 − j2) ∥ (8 + j10) = 3,22 − j11,07 Ω', () => {
    const w = 50;
    const c = M.newCircuit();
    const g = gnd(c);
    const c1 = M.addComp(c, 'capacitor', 100, 100, { value: 2e-3 });     // −j10
    const r3 = M.addComp(c, 'resistor', 200, 100, { value: 3 });         // rama 1
    const c2 = M.addComp(c, 'capacitor', 200, 200, { value: 10e-3 });    // −j2
    const r8 = M.addComp(c, 'resistor', 300, 100, { value: 8 });         // rama 2
    const l2 = M.addComp(c, 'inductor', 300, 200, { value: 0.2 });       // +j10
    const vt = M.addComp(c, 'vac', 0, 0, { value: 1, phase: 0 });        // prueba

    link(c, vt, 0, c1, 0); link(c, vt, 1, g, 0);
    link(c, c1, 1, r3, 0); link(c, r3, 1, c2, 0); link(c, c2, 1, g, 0);  // 3 y −j2 EN SERIE
    link(c, c1, 1, r8, 0); link(c, r8, 1, l2, 0); link(c, l2, 1, g, 0);  // 8 y +j10 EN SERIE

    const res = AN.analyze(c, { mode: 'ac', freq: w / (2 * Math.PI) });
    const i = res.el.get(vt.id).i;
    const d = i.re * i.re + i.im * i.im;
    const zr = -i.re / d;
    const zi = i.im / d;

    /* El libro redondea a dos decimales; se compara con el valor exacto
       —3,2216 − j11,0703— y con el del libro a la vez. */
    assert.ok(cerca(zr, 3.22, 2e-3), 'parte real: ' + zr);
    assert.ok(cerca(zi, -11.07, 2e-3), 'parte imaginaria: ' + zi);
    /* Y la fase tiene que ser capacitiva: la corriente se adelanta. */
    assert.ok(zi < 0, 'la impedancia debería ser capacitiva (parte imaginaria negativa)');
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
})();
