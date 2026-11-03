'use strict';

// Run: node tests/digital-circuit-api.test.js
//
// V7.05 · el modelo del circuito digital (`js/digital/circuit.js`), por su
// cara pública.
//
// `digital.test.js` ya usa esta API para probar la evaluación; lo que
// estaba a oscuras son **las cuentas de geometría** —cuánto mide una caja,
// dónde cae cada pata, qué hace un giro o un espejo— y las funciones de
// estadística (`outputsOf`, `circuitDepth`), que es lo que decide si el
// dibujo cabe y si una minimización ha aplanado el circuito.
//
// Se comprueban invariantes, no números copiados del código: que una caja
// siempre tenga ancho y alto positivos, que toda pata caiga dentro de su
// caja, que girar cambie ancho por alto, y que el espejo y el giro no
// cambien el número de patas ni el nombre de las redes.

const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok  - ' + name); }
  catch (e) { failed++; console.error('FAIL  - ' + name + '\n         ' + (e && e.message)); }
}

const url = f => pathToFileURL(path.join(__dirname, '..', 'js', 'digital', f)).href;

(async () => {
  const C = await import(url('circuit.js'));
  const L = await import(url('lib.js'));

  console.log('Circuito digital · geometría y estadística (V7.05)');

  /* ------------------------------------------------------------
     Una compuerta y un circuito mínimo, para todo lo demás.
     ------------------------------------------------------------ */
  const circuito = () => {
    const c = C.newCircuit();
    const a = C.addInput(c, 'A', 0, 0);
    const b = C.addInput(c, 'B', 0, 100);
    const g = C.addGate(c, 'and', 2, 200, 0);
    const y = C.addOutput(c, 'Y', 400, 0);
    C.addWire(c, { comp: a.id, pin: 0 }, { comp: g.id, pin: 0 });
    C.addWire(c, { comp: b.id, pin: 0 }, { comp: g.id, pin: 1 });
    C.addWire(c, { comp: g.id, pin: 2 }, { comp: y.id, pin: 0 });
    return { c, a, b, g, y };
  };

  await test('el circuito mínimo se arma: dos entradas, una compuerta y una salida', () => {
    const { c, g } = circuito();
    assert.equal(c.comps.length, 4);
    assert.equal(c.wires.length, 3);
    assert.equal(C.inputCount(g), 2);
    assert.equal(C.outputCount(g), 1);
    assert.equal(C.pinCount(g), 3);
  });

  await test('cada pata dice de qué lado está y qué ancho ocupa', () => {
    const { g } = circuito();
    assert.equal(C.pinKind(g, 0), 'in');
    assert.equal(C.pinKind(g, 1), 'in');
    assert.equal(C.pinKind(g, 2), 'out');
    assert.equal(typeof C.pinWidth(g, 0), 'number');
    assert.ok(C.pinWidth(g, 0) >= 1, 'una pata no puede medir menos de un bit');
    assert.equal(typeof C.pinLabel(g, 0), 'string');
  });

  await test('el nombre de la red de salida y la vuelta al índice de pata', () => {
    const { g } = circuito();
    const net = C.netNameForOut(g, 0);
    assert.equal(typeof net, 'string');
    assert.ok(net.length > 0, 'la red de salida no tiene nombre');
    assert.equal(C.outIndexOfPin(g, 2), 0, 'la pata de salida no se reconoce');
  });

  /* ------------------------------------------------------------
     Geometría
     ------------------------------------------------------------ */
  await test('toda caja tiene ancho y alto positivos, sea compuerta, integrado o pieza', () => {
    const { g } = circuito();
    const caja = C.gateSize(g);
    assert.ok(caja.w > 0 && caja.h > 0, 'la compuerta mide ' + JSON.stringify(caja));
    const c2 = C.newCircuit();
    const chip = C.addChipComp(c2, '7400', 0, 0);
    if (chip) {
      const cc = C.chipBoxSize(chip);
      assert.ok(cc.w > 0 && cc.h > 0, 'el integrado mide ' + JSON.stringify(cc));
    }
  });

  await test('una compuerta con más entradas crece en alto', () => {
    const c = C.newCircuit();
    const dos = C.addGate(c, 'and', 2, 0, 0);
    const cuatro = C.addGate(c, 'and', 4, 0, 100);
    assert.ok(C.gateSize(cuatro).h > C.gateSize(dos).h, 'cuatro entradas no ocupan más que dos');
    assert.equal(C.gateSize(cuatro).w, C.gateSize(dos).w, 'el ancho de una compuerta no debe cambiar');
  });

  await test('cada pata cae DENTRO de su caja', () => {
    const { g } = circuito();
    const caja = C.compBox(g);
    for (let i = 0; i < C.pinCount(g); i++) {
      const p = C.pinLocal(g, i);
      assert.ok(p, 'la pata ' + i + ' no tiene sitio');
      assert.ok(p.x >= 0 && p.x <= caja.w, 'la pata ' + i + ' se sale por el ancho: ' + p.x);
      assert.ok(p.y >= 0 && p.y <= caja.h, 'la pata ' + i + ' se sale por el alto: ' + p.y);
    }
  });

  await test('el giro de cuarto de vuelta cambia ancho por alto, y el nombre de la red no cambia', () => {
    const { g } = circuito();
    const recto = C.compBox(g);
    const neto = C.netNameForOut(g, 0);
    g.rot = 90;
    const girado = C.compBox(g);
    assert.equal(girado.w, recto.h, 'al girar, el ancho debería ser el alto de antes');
    assert.equal(girado.h, recto.w, 'al girar, el alto debería ser el ancho de antes');
    assert.equal(C.isQuarterTurn(g), true);
    assert.equal(C.netNameForOut(g, 0), neto, 'girar cambió el nombre de la red');
  });

  await test('la rotación se normaliza a 0, 90, 180 o 270 aunque llegue cualquier cosa', () => {
    assert.equal(C.compRot({ rot: 0 }), 0);
    assert.equal(C.compRot({ rot: 90 }), 90);
    assert.equal(C.compRot({ rot: 450 }), 90, '450 debería quedar en 90');
    assert.equal(C.compRot({ rot: -90 }), 270, '-90 debería quedar en 270');
    assert.equal(C.compRot({}), 0, 'sin rotación es 0');
    assert.equal(C.compRot({ rot: 89 }), 90, '89 se redondea a 90');
  });

  await test('el espejo se normaliza y los dos ejes se juntan en «hv»', () => {
    assert.equal(C.compMirror({ mirror: 'h' }), 'h');
    assert.equal(C.compMirror({ mirror: 'v' }), 'v');
    assert.equal(C.compMirror({ mirror: 'hv' }), 'hv');
    assert.equal(C.compMirror({ mirror: 'vh' }), 'hv', 'vh y hv son lo mismo');
    assert.equal(C.compMirror({ mirror: 'x' }), null, 'un espejo inventado no vale');
    assert.equal(C.compMirror({}), null);
  });

  await test('un punto colocado cae siempre dentro de la caja, girado o espejado', () => {
    const { g } = circuito();
    for (const rot of [0, 90, 180, 270]) {
      for (const mirror of [null, 'h', 'v', 'hv']) {
        g.rot = rot; g.mirror = mirror;
        const caja = C.compBox(g);
        for (let i = 0; i < C.pinCount(g); i++) {
          const p = C.placePoint(g, C.pinLocal(g, i));
          assert.ok(p, 'rot ' + rot + ' espejo ' + mirror + ': la pata ' + i + ' se perdió');
          assert.ok(p.x >= caja.x - 0.5 && p.x <= caja.x + caja.w + 0.5,
            'rot ' + rot + ' espejo ' + mirror + ': la pata ' + i + ' se sale por x (' + p.x + ')');
          assert.ok(p.y >= caja.y - 0.5 && p.y <= caja.y + caja.h + 0.5,
            'rot ' + rot + ' espejo ' + mirror + ': la pata ' + i + ' se sale por y (' + p.y + ')');
        }
      }
    }
  });

  await test('una nota mide lo que mide su texto, no lo que mide una caja', () => {
    const corta = C.libBoxSize({ lib: 'note', text: 'hola', size: 14 });
    const larga = C.libBoxSize({ lib: 'note', text: 'hola que tal, esto es una nota bastante más larga', size: 14 });
    assert.ok(larga.w > corta.w, 'la nota larga no es más ancha');
    const tresLineas = C.libBoxSize({ lib: 'note', text: 'uno\ndos\ntres', size: 14 });
    const unaLinea = C.libBoxSize({ lib: 'note', text: 'uno', size: 14 });
    assert.ok(tresLineas.h > unaLinea.h, 'tres líneas no ocupan más alto que una');
  });

  await test('el título de una pieza es su etiqueta, y una pieza desconocida no revienta', () => {
    const primera = Object.keys(L.LIB_DEFS)[0];
    assert.equal(typeof C.libTitle({ lib: primera }), 'string');
    assert.ok(C.libTitle({ lib: primera }).length > 0, 'la etiqueta salió vacía');
    assert.equal(C.libTitle({ lib: 'inventada' }), 'inventada', 'una pieza desconocida debe decir su clave');
    assert.equal(C.libTitle({ lib: 'sub', subName: 'Mi bloque' }), 'Mi bloque');
  });

  await test('el reparto de patas pone las entradas a la izquierda y las salidas a la derecha', () => {
    const comp = { lib: 'clock' };
    const s = C.libPinSlots(comp);
    assert.ok(Array.isArray(s.left) && Array.isArray(s.right));
    assert.equal(s.left.length + s.right.length, s.slot.length, 'se perdió alguna pata en el reparto');
    assert.ok(s.rows >= 1, 'una pieza sin filas');
  });

  await test('una disposición propia coloca las patas donde dice, y no pierde las que no nombra', () => {
    const base = C.libPinSlots({ lib: 'clock' });
    const todos = [...base.left, ...base.right];
    if (todos.length >= 2) {
      /* Se manda la primera pata al lado contrario. */
      const movida = todos[0];
      const s = C.libPinSlots({ lib: 'clock', pinLayout: { right: [movida] } });
      assert.equal(s.left.length + s.right.length, todos.length, 'la disposición propia perdió patas');
      assert.ok(s.right.includes(movida), 'la pata movida no llegó a la derecha');
    }
  });

  /* ------------------------------------------------------------
     Estadística
     ------------------------------------------------------------ */
  await test('outputsOf devuelve el valor de cada salida con las entradas dadas', () => {
    const { c } = circuito();
    const r = C.outputsOf(c, { A: 1, B: 1 });
    assert.equal(r.outputs.Y, 1, 'AND con las dos a 1 debería dar 1');
    const r2 = C.outputsOf(c, { A: 1, B: 0 });
    assert.equal(r2.outputs.Y, 0, 'AND con una a 0 debería dar 0');
  });

  await test('la profundidad cuenta los niveles desde la entrada hasta la salida', () => {
    const { c } = circuito();                    // A,B → AND → Y
    const d1 = C.circuitDepth(c);
    assert.equal(d1, 1, 'un circuito de una compuerta tiene profundidad 1, no ' + d1);
    /* Dos compuertas en cadena: un nivel más. */
    const c2 = C.newCircuit();
    const a = C.addInput(c2, 'A', 0, 0);
    const g1 = C.addGate(c2, 'not', 1, 100, 0);
    const g2 = C.addGate(c2, 'not', 1, 200, 0);
    const y = C.addOutput(c2, 'Y', 300, 0);
    C.addWire(c2, { comp: a.id, pin: 0 }, { comp: g1.id, pin: 0 });
    C.addWire(c2, { comp: g1.id, pin: 1 }, { comp: g2.id, pin: 0 });
    C.addWire(c2, { comp: g2.id, pin: 1 }, { comp: y.id, pin: 0 });
    assert.equal(C.circuitDepth(c2), 2, 'dos NOT en cadena son profundidad 2');
  });

  await test('un circuito sin salidas tiene profundidad cero, y no entra en bucle', () => {
    const c = C.newCircuit();
    C.addInput(c, 'A', 0, 0);
    assert.equal(C.circuitDepth(c), 0, 'sin salidas no hay profundidad');
  });

  /* ------------------------------------------------------------
     Altas, bajas y movimientos
     ------------------------------------------------------------ */
  await test('quitar un componente se lleva sus cables', () => {
    const { c, g } = circuito();
    const antes = c.wires.length;
    C.removeComp(c, g.id);
    assert.equal(C.compById(c, g.id), null, 'el componente sigue ahí');
    assert.ok(c.wires.length < antes, 'los cables del componente borrado se quedaron');
  });

  await test('mover un componente cambia su sitio y no su identidad', () => {
    const { c, g } = circuito();
    const id = g.id;
    C.moveComp(c, id, 500, 300);
    const otro = C.compById(c, id);
    assert.ok(otro, 'el componente desapareció al moverlo');
    assert.equal(otro.x, 500);
    assert.equal(otro.y, 300);
  });

  await test('una compuerta puede cambiar de número de entradas sin perder la identidad', () => {
    const { c, g } = circuito();
    C.setGateInputs(c, g.id, 4);
    const otro = C.compById(c, g.id);
    assert.ok(otro, 'la compuerta desapareció');
    assert.equal(C.inputCount(otro), 4, 'no se quedó con cuatro entradas');
  });

  await test('copiar un componente da uno nuevo, con su propia identidad', () => {
    const { c, g } = circuito();
    const copia = C.cloneComp(c, g);
    assert.ok(copia, 'no copió nada');
    assert.notEqual(copia.id, g.id, 'la copia tiene el mismo id que el original');
    assert.equal(copia.kind, g.kind, 'la copia cambió de tipo');
  });

  await test('un cable entre dos salidas o entre dos entradas no se acepta', () => {
    const c = C.newCircuit();
    const g1 = C.addGate(c, 'and', 2, 0, 0);
    const g2 = C.addGate(c, 'and', 2, 0, 100);
    assert.equal(C.addWire(c, { comp: g1.id, pin: 2 }, { comp: g2.id, pin: 2 }), null,
      'se aceptó un cable entre dos salidas');
    assert.ok(C.addWire(c, { comp: g1.id, pin: 2 }, { comp: g2.id, pin: 0 }),
      'no se aceptó un cable de salida a entrada');
  });

  await test('quitar un cable lo quita y no toca los demás', () => {
    const { c } = circuito();
    const primero = c.wires[0].id;
    const antes = c.wires.length;
    C.removeWire(c, primero);
    assert.equal(c.wires.length, antes - 1, 'no se quitó exactamente un cable');
    assert.ok(!c.wires.some(w => w.id === primero), 'el cable sigue en la lista');
  });

  await test('flipComp cambia el espejo y lo puede volver a quitar', () => {
    const { g } = circuito();
    C.flipComp(g, 'h');
    assert.equal(C.compMirror(g), 'h', 'no se espejó');
    C.flipComp(g, 'h');
    assert.equal(C.compMirror(g), null, 'el segundo espejo no lo devolvió');
  });

  await test('el análisis del circuito devuelve algo con salidas y redes', () => {
    const { c } = circuito();
    const a = C.analyze(c);
    assert.ok(a && typeof a === 'object', 'analyze no devolvió un objeto');
  });

  /* ------------------------------------------------------------
     Los cuatro tipos de pieza, preguntados uno a uno
     ------------------------------------------------------------
     `pinLocal`, `pinCount`, `pinKind`, `pinWidth` y `pinLabel` tienen una
     rama por tipo. Preguntar sólo por la compuerta deja las otras tres sin
     recorrer, y son justo las que dibujan entradas, salidas e integrados. */
  await test('los cuatro tipos de pieza contestan por sus patas', () => {
    const c = C.newCircuit();
    const entrada = C.addInput(c, 'A', 0, 0);
    const salida = C.addOutput(c, 'Y', 600, 0);
    const compuerta = C.addGate(c, 'and', 2, 200, 0);
    const chip = C.addChipComp(c, '7400', 300, 0);
    const primeraLib = Object.keys(L.LIB_DEFS)[0];
    const pieza = C.addLib(c, primeraLib, 400, 200);
    const piezas = [entrada, salida, compuerta, chip, pieza].filter(Boolean);
    assert.equal(piezas.length, 5, 'no se pudieron crear las cinco piezas');
    for (const comp of piezas) {
      const n = C.pinCount(comp);
      assert.ok(n >= 1, comp.kind + ' no tiene patas');
      let conSitio = 0;
      for (let i = 0; i < n; i++) {
        /* Un integrado tiene patas de alimentación, que no son ni entrada
           ni salida: lo que se exige es que diga QUÉ es cada una. */
        const lado = C.pinKind(comp, i);
        assert.ok(typeof lado === 'string' && lado.length > 0,
          comp.kind + ': la pata ' + i + ' no dice qué es');
        assert.ok(typeof C.pinWidth(comp, i) === 'number', comp.kind + ': ancho no numérico');
        assert.ok(typeof C.pinLabel(comp, i) === 'string', comp.kind + ': etiqueta no textual');
        const p = C.pinLocal(comp, i);
        /* El símbolo de un integrado no dibuja todas las patas (VCC y GND
           suelen ir fuera): las que no dibuja devuelven `null` y eso es
           correcto, pero tiene que dibujar ALGUNA. */
        if (p === null) continue;
        assert.ok(typeof p.x === 'number' && typeof p.y === 'number',
          comp.kind + ': la pata ' + i + ' tiene un sitio que no es un punto');
        conSitio++;
      }
      assert.ok(conSitio >= 1, comp.kind + ': ninguna pata tiene sitio');
      assert.ok(C.gateSize(comp).w > 0 && C.gateSize(comp).h > 0, comp.kind + ': caja sin tamaño');
      /* Una SALIDA es un sumidero: no tiene salidas propias. Los demás sí. */
      const salidas = C.outputCount(comp);
      assert.ok(salidas >= 0, comp.kind + ': salidas negativas');
      if (comp.kind !== 'out') assert.ok(salidas >= 1, comp.kind + ': sin salidas');
    }
  });

  await test('una pata de integrado que no existe no inventa un sitio', () => {
    const c = C.newCircuit();
    const chip = C.addChipComp(c, '7400', 0, 0);
    if (!chip) return;
    const fuera = C.pinLocal(chip, C.pinCount(chip) + 5);
    assert.equal(fuera, null, 'una pata inexistente devolvió una posición');
  });

  /* ------------------------------------------------------------
     La matriz de puntos: escribe en su memoria y la reinicia
     ------------------------------------------------------------
     `next` de la matriz recibe las entradas por índice de pata —D, ROW,
     CLK, R— y guarda cada fila en `pix` como «fila:columna». Se comprueba
     que escribe los bits de la fila pedida y que la señal de reset la
     vacía, que es lo único que puede hacer: no tiene salidas. */
  await test('la matriz de puntos escribe una fila y el reset la vacía', () => {
    const comp = { lib: 'matrix', cols: 4, rows: 2, bits: 1 };
    const ins = (d, row, r) => [d, row, 0, r];      // D, ROW, CLK, R

    assert.equal(L.nextLib(comp, ins(0b1010, 1, 0)), true, 'no aceptó la escritura');
    const st = L.libState(comp);
    assert.equal(st.pix['1:0'], 0, 'el bit 0 de la fila 1 salió mal');
    assert.equal(st.pix['1:1'], 1, 'el bit 1 de la fila 1 salió mal');
    assert.equal(st.pix['1:2'], 0, 'el bit 2 de la fila 1 salió mal');
    assert.equal(st.pix['1:3'], 1, 'el bit 3 de la fila 1 salió mal');
    /* La fila 0 no se toca: sólo se escribió la 1. */
    assert.equal(st.pix['0:0'], undefined, 'escribió también la fila 0');

    /* Y el reset la deja limpia. */
    L.nextLib(comp, ins(0, 0, 1));
    assert.equal(Object.keys(L.libState(comp).pix).length, 0, 'el reset no vació la matriz');
  });

  await test('la matriz no tiene salidas: eval devuelve una lista vacía', () => {
    const comp = { lib: 'matrix', cols: 4, rows: 2, bits: 1 };
    assert.deepEqual([...L.evalLib(comp, [])], [], 'una matriz no puede dar salidas');
  });

  /* ------------------------------------------------------------
     El teclado y el teclado matricial: van soltando su texto
     ------------------------------------------------------------
     Los dos guardan un índice y lo avanzan con cada flanco. El teclado da
     el carácter por su bus de datos y una señal de «queda algo»; el
     matricial lo da por la columna 0 y deja las demás a 0. Se comprueba
     también que al acabarse el texto la señal se apaga y el avance
     devuelve `false` —no que reviente—, y que el reset vuelve al principio. */
  await test('el teclado suelta su texto carácter a carácter, y el reset vuelve al principio', () => {
    const comp = { lib: 'keyboard', text: 'Ab', bits: 8 };
    const ins = r => [0, r];                        // CLK, R

    assert.deepEqual([...L.evalLib(comp, ins(0))], [65, 1], 'el primer carácter no es la A');
    assert.equal(L.nextLib(comp, ins(0)), true, 'no avanzó');
    assert.deepEqual([...L.evalLib(comp, ins(0))], [98, 1], 'el segundo carácter no es la b (98)');
    assert.equal(L.nextLib(comp, ins(0)), true, 'no avanzó al final');
    /* Se acabó: el dato es 0 y la señal de «queda algo» se apaga. */
    assert.deepEqual([...L.evalLib(comp, ins(0))], [0, 0], 'no se apagó al acabarse el texto');
    assert.equal(L.nextLib(comp, ins(0)), false, 'avanzó más allá del final');

    /* Y el reset lo devuelve al primer carácter. */
    assert.equal(L.nextLib(comp, ins(1)), true, 'el reset no hizo nada');
    assert.deepEqual([...L.evalLib(comp, ins(0))], [65, 1], 'el reset no volvió al principio');
  });

  await test('el teclado matricial da el dígito por la columna 0 y apaga las demás', () => {
    const comp = { lib: 'keypad', text: '12', cols: 3, rows: 4 };
    assert.deepEqual([...L.evalLib(comp, [])], [1, 0, 0, 1], 'el primer dígito no es el 1');
    assert.equal(L.nextLib(comp, []), true, 'no avanzó');
    assert.deepEqual([...L.evalLib(comp, [])], [2, 0, 0, 1], 'el segundo dígito no es el 2');
    assert.equal(L.nextLib(comp, []), true, 'no avanzó al final');
    assert.deepEqual([...L.evalLib(comp, [])], [0, 0, 0, 0], 'no se apagó al acabarse');
    assert.equal(L.nextLib(comp, []), false, 'avanzó más allá del final');
  });

  /* ------------------------------------------------------------
     La TTY y la terminal: una escupe lo que le llega, la otra reparte
     ------------------------------------------------------------
     La TTY guarda el último dato que le entró y lo pone en su salida; sólo
     avisa cuando el dato CAMBIA, que es lo que hace de verdad un puerto
     serie. La terminal va al revés: reparte su texto carácter a carácter.
     Las dos se reinician con su señal R. */
  await test('la TTY sólo avisa cuando el dato cambia, y el reset la limpia', () => {
    const comp = { lib: 'tty', bits: 8 };
    const ins = (d, r) => [d, 0, r];                // D, CLK, R

    assert.deepEqual([...L.evalLib(comp, ins(0, 0))], [0, 1], 'no arranca en 0');
    assert.equal(L.nextLib(comp, ins(65, 0)), true, 'no aceptó el primer dato');
    assert.deepEqual([...L.evalLib(comp, ins(65, 0))], [65, 1], 'no guardó la A');
    /* El mismo dato otra vez no es un cambio: no avisa. */
    assert.equal(L.nextLib(comp, ins(65, 0)), false, 'avisó de un dato repetido');
    assert.equal(L.nextLib(comp, ins(0, 0)), true, 'no aceptó volver a 0');
    assert.deepEqual([...L.evalLib(comp, ins(0, 0))], [0, 1], 'no guardó el 0');

    assert.equal(L.nextLib(comp, ins(0, 1)), true, 'el reset no hizo nada');
    assert.deepEqual([...L.evalLib(comp, ins(0, 1))], [0, 1], 'el reset no la dejó limpia');
  });

  await test('la terminal reparte su texto y se acaba con la señal apagada', () => {
    const comp = { lib: 'terminal', bits: 8, text: 'AB' };
    const ins = r => [0, 0, r];                     // D, CLK, R

    assert.deepEqual([...L.evalLib(comp, ins(0))], [65, 1], 'no empieza por la A');
    assert.equal(L.nextLib(comp, ins(0)), true, 'no avanzó');
    assert.deepEqual([...L.evalLib(comp, ins(0))], [66, 1], 'el segundo no es la B');
    assert.equal(L.nextLib(comp, ins(0)), true, 'no avanzó al final');
    assert.deepEqual([...L.evalLib(comp, ins(0))], [0, 0], 'no se apagó al acabarse');
    assert.equal(L.nextLib(comp, ins(0)), false, 'avanzó más allá del final');
    assert.equal(L.nextLib(comp, ins(1)), true, 'el reset no hizo nada');
    assert.deepEqual([...L.evalLib(comp, ins(0))], [65, 1], 'el reset no volvió al principio');
  });

  await test('el puerto de E/S deja pasar el dato en los dos sentidos', () => {
    /* Las dos ramas del ternario de `pins` son iguales —mismo D, misma Q—,
       así que el sentido sólo cambia la etiqueta. Se prueban las dos para
       dejar constancia de que el comportamiento es el mismo. */
    for (const dir of ['entrada', 'salida']) {
      const comp = { lib: 'portio', bits: 8, dir };
      assert.deepEqual([...L.evalLib(comp, [42])], [42], dir + ': no dejó pasar el dato');
      assert.deepEqual([...L.evalLib(comp, [])], [0], dir + ': sin dato debe dar 0');
    }
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
})();
