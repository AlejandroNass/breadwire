'use strict';

// Run: node --experimental-vm-modules tests/scope-window.test.js
//
// La ventana del osciloscopio digital (`createScope`, en
// `js/digital/scope.js`), sobre un DOM de mentira.
//
// `tests/scope.test.js` ya prueba las piezas puras (muestras, trazo,
// medidas, eje, CSV); la ventana entera —canales, arrastre, estirado,
// plegado, preferencias— no la miraba ninguna prueba de Node: 253 líneas
// que daban por buenas lo que dijera `tools/t-scope.cjs` en Chrome.
//
// Lo que se protege aquí, y por qué importa:
//   · la ventana no sabe de circuitos: sólo pide `readNet(c.net)`. Si eso
//     se rompe, el osciloscopio dibujaría lo que no es;
//   · los canales no se duplican y hay un tope: dos canales de la misma
//     red serían la misma onda dos veces, y sin tope la ventana se come
//     la pantalla;
//   · la ventana NO se sale de la pantalla: se mete siempre dentro, tanto
//     al colocarla como al estirarla (si se pierde fuera no hay forma de
//     traerla de vuelta);
//   · lo que el usuario deja hecho (posición, tamaño, plegada) se guarda y
//     se recupera, porque una ventana que vuelve a su sitio de fábrica en
//     cada visita es una ventana que hay que colocar cada vez;
//   · una muestra con la ventana cerrada no se guarda: el bucle de
//     simulación puede llamar mil veces y no debe llenar la traza de un
//     canal que nadie está mirando.

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const environment = require('./helpers/browser-stub.js');

const ROOT = path.resolve(__dirname, '..');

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

const later = () => new Promise(r => setTimeout(r, 0));

async function cargar(stored = []) {
  const env = environment();
  stored.forEach(([k, v]) => env.storage.set(k, v));
  env.storage.set('wireboard.lang.v1', 'es');
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'translator.js'), 'utf8'), env.context);
  const cache = new Map();
  const getModule = file => {
    if (!cache.has(file)) {
      cache.set(file, new vm.SourceTextModule(fs.readFileSync(file, 'utf8'), {
        context: env.context, identifier: file
      }));
    }
    return cache.get(file);
  };
  const entry = getModule(path.join(ROOT, 'js', 'digital', 'scope.js'));
  await entry.link((spec, parent) => getModule(path.resolve(path.dirname(parent.identifier), spec)));
  await entry.evaluate();
  /* La ventana se cuelga de `document.body`; `el()` da el nodo raíz. */
  env.el = sc => sc.el();
  env.prefs = () => JSON.parse(env.storage.get('wireboard.digital.scope.v1') || 'null');
  return { env, S: entry.namespace };
}

  /* La ventana usa **delegación de eventos**: un solo manejador en la raíz
     mira `ev.target.closest('[data-sc]')`. El doble de DOM no propaga
     eventos hacia arriba, así que se lanza el clic en la raíz con un
     `target` de mentira cuyo `closest` devuelve el botón que se quiere
     pulsar — que es exactamente lo que hace el navegador. */
  function pulsa(sc, accion) {
    const el = sc.el();
    const target = {
      closest: sel => (sel === '[data-sc]' ? { getAttribute: () => accion } : null)
    };
    el.listeners.filter(l => l.type === 'click').forEach(l => l.fn({ target, preventDefault() {}, stopPropagation() {} }));
  }

async function run() {
  /* ============================================================
     1 · Abrir y cerrar
     ============================================================ */
  await (async () => {
    const { env, S } = await cargar();

    test('nace cerrada y no pinta nada hasta que se abre', () => {
      const sc = S.createScope({});
      assert.equal(sc.isOpen(), false);
      assert.equal(sc.el(), null, 'sin abrir no hay nodo: no se construye por si acaso');
      sc.open();
      assert.equal(sc.isOpen(), true);
      assert.ok(sc.el(), 'al abrir ya hay nodo');
      assert.equal(sc.el().hidden, false);
    });

    test('cerrar la esconde; toggle la abre y la cierra', () => {
      const sc = S.createScope({});
      sc.open();
      const el = sc.el();
      sc.close();
      assert.equal(sc.isOpen(), false);
      assert.equal(el.hidden, true);
      sc.toggle();
      assert.equal(sc.isOpen(), true);
      assert.equal(el.hidden, false);
      sc.toggle();
      assert.equal(sc.isOpen(), false);
    });

    test('el nodo se construye una vez y se reutiliza', () => {
      const sc = S.createScope({});
      sc.open();
      const primero = sc.el();
      sc.close();
      sc.open();
      assert.equal(sc.el(), primero, 'reabrir no crea otra ventana');
    });

    test('cierra sin haber abierto nunca: no revienta', () => {
      const sc = S.createScope({});
      sc.close();
      assert.equal(sc.isOpen(), false);
    });

    test('la ventana se presenta como una región con nombre', () => {
      const sc = S.createScope({});
      sc.open();
      const el = sc.el();
      assert.equal(el.getAttribute('role'), 'region');
      assert.ok(el.getAttribute('aria-label'), 'una región necesita nombre accesible');
      assert.ok(el.innerHTML.includes('dg-sc-head'), 'tiene cabecera');
      assert.ok(el.innerHTML.includes('dg-sc-body'), 'tiene cuerpo');
      assert.ok(el.innerHTML.includes('dg-sc-axis'), 'tiene eje');
      assert.ok(el.innerHTML.includes('dg-sc-grip'), 'tiene la esquina para estirar');
    });

    test('dice en pantalla que no mide tensiones', () => {
      /* El motor es de niveles lógicos. Enseñar «V» sería mentir: la
         ventana tiene que decirlo. */
      const sc = S.createScope({});
      sc.open();
      assert.ok(/sin tensiones/.test(sc.el().innerHTML), 'la ventana debe advertir de que son niveles, no voltios');
    });
  })();

  /* ============================================================
     2 · Canales
     ============================================================ */
  await (async () => {
    const { S } = await cargar();

    test('sin canales el cuerpo dice cómo añadir uno', () => {
      const sc = S.createScope({});
      sc.open();
      assert.equal(sc.channels().length, 0);
      const cuerpo = sc.el().querySelector('.dg-sc-body');
      assert.ok(/Añadir al osciloscopio/.test(cuerpo.innerHTML),
        'la ventana vacía tiene que explicar cómo se añade un canal');
    });

    test('añadir un canal lo devuelve con color y etiqueta', () => {
      const sc = S.createScope({});
      sc.open();
      const c = sc.addChannel({ net: 'n1' });
      assert.ok(c);
      assert.equal(c.net, 'n1');
      assert.equal(c.label, 'n1', 'sin etiqueta, se usa el nombre de la red');
      assert.match(c.color, /^#[0-9a-fA-F]{6}$/);
      assert.equal(sc.channels().length, 1);
    });

    test('la misma red no entra dos veces', () => {
      /* Dos canales de la misma red serían la misma onda dibujada dos
         veces, cada una comiendo un carril. */
      const sc = S.createScope({});
      sc.open();
      const a = sc.addChannel({ net: 'n1' });
      const b = sc.addChannel({ net: 'n1', label: 'otra' });
      assert.equal(sc.channels().length, 1);
      assert.equal(a, b, 'se devuelve el que ya estaba');
    });

    test('sin red no se añade nada', () => {
      const sc = S.createScope({});
      sc.open();
      assert.equal(sc.addChannel(null), null);
      assert.equal(sc.addChannel({}), null);
      assert.equal(sc.channels().length, 0);
    });

    test('hay un tope de canales y se respeta', () => {
      const sc = S.createScope({ maxChannels: 2 });
      sc.open();
      assert.ok(sc.addChannel({ net: 'a' }));
      assert.ok(sc.addChannel({ net: 'b' }));
      assert.equal(sc.addChannel({ net: 'c' }), null, 'el tercero no entra');
      assert.equal(sc.channels().length, 2);
    });

    test('cada canal nuevo avisa a quien escucha', () => {
      let avisos = 0;
      const sc = S.createScope({ onChange: () => { avisos++; } });
      sc.open();
      sc.addChannel({ net: 'a' });
      sc.addChannel({ net: 'b' });
      assert.equal(avisos, 2, 'el panel que ofrece los canales se repinta con cada uno');
    });

    test('quitar un canal devuelve si estaba, y avisa', () => {
      let avisos = 0;
      const sc = S.createScope({ onChange: () => { avisos++; } });
      sc.open();
      sc.addChannel({ id: 'c1', net: 'n1' });
      avisos = 0;
      assert.equal(sc.removeChannel('c1'), true);
      assert.equal(sc.channels().length, 0);
      assert.equal(avisos, 1);
      assert.equal(sc.removeChannel('c1'), false, 'quitarlo dos veces no es un cambio');
    });

    test('quitar un canal que no está no es un cambio', () => {
      const sc = S.createScope({});
      sc.open();
      assert.equal(sc.removeChannel('fantasma'), false);
    });

    test('la lista que se entrega es una copia, no la de dentro', () => {
      /* Si fuera la misma, quien la reciba podría vaciar los canales de la
         ventana sin pasar por su API. */
      const sc = S.createScope({});
      sc.open();
      sc.addChannel({ net: 'a' });
      const lista = sc.channels();
      lista.push({ net: 'intruso' });
      assert.equal(sc.channels().length, 1);
    });

    test('cada canal sale en el cuerpo con su carril y su onda', () => {
      const sc = S.createScope({});
      sc.open();
      sc.addChannel({ id: 'c1', net: 'n1', label: 'Reloj' });
      /* El canal se pinta en el CUERPO, que es un nodo aparte. */
      const html = sc.el().querySelector('.dg-sc-body').innerHTML;
      assert.ok(html.includes('data-ch="c1"'), 'falta el carril del canal');
      assert.ok(html.includes('Reloj'), 'falta la etiqueta');
      assert.ok(html.includes('dg-sc-trace'), 'falta el trazo');
    });
  })();

  /* ============================================================
     3 · Muestrear
     ============================================================ */
  await (async () => {
    const { S } = await cargar();

    test('cada muestra entra en el canal que le toca', () => {
      const sc = S.createScope({});
      sc.open();
      sc.addChannel({ net: 'a' });
      sc.addChannel({ net: 'b' });
      sc.sample(net => (net === 'a' ? 1 : 0));
      const [a, b] = sc.channels();
      assert.deepEqual([...a.series], [1]);
      assert.deepEqual([...b.series], [0]);
    });

    test('con la ventana cerrada no se guarda nada', () => {
      /* El bucle de simulación llama cientos de veces por minuto: si
         guardara con la ventana cerrada, al abrirla la traza empezaría a
         mitad de una historia que nadie vio. */
      const sc = S.createScope({});
      sc.addChannel({ net: 'a' });
      sc.open();
      sc.sample(() => 1);
      sc.close();
      sc.sample(() => 1);
      sc.sample(() => 1);
      assert.equal(sc.channels()[0].series.length, 1);
    });

    test('sin canal no se muestrea (y no revienta)', () => {
      const sc = S.createScope({});
      sc.open();
      sc.sample(() => 1);
      assert.equal(sc.channels().length, 0);
    });

    test('sin lector no se muestrea', () => {
      const sc = S.createScope({});
      sc.open();
      sc.addChannel({ net: 'a' });
      sc.sample(null);
      sc.sample('no soy una función');
      assert.equal(sc.channels()[0].series.length, 0);
    });

    test('la traza se queda con las últimas muestras', () => {
      const sc = S.createScope({});
      sc.open();
      sc.addChannel({ net: 'a' });
      for (let i = 0; i < S.DEPTH + 50; i++) sc.sample(() => i % 2);
      assert.equal(sc.channels()[0].series.length, S.DEPTH, 'el tope de profundidad se respeta');
    });

    test('vaciar deja las trazas a cero pero los canales siguen', () => {
      const sc = S.createScope({});
      sc.open();
      sc.addChannel({ net: 'a' });
      sc.addChannel({ net: 'b' });
      sc.sample(() => 1);
      sc.clear();
      assert.equal(sc.channels().map(c => c.series.length).join(','), '0,0');
      assert.equal(sc.channels().length, 2, 'vaciar es vaciar las trazas, no quitar canales');
    });

    test('vaciar sin canales no revienta', () => {
      const sc = S.createScope({});
      sc.open();
      sc.clear();
      assert.equal(sc.channels().length, 0);
    });
  })();

  /* ============================================================
     4 · La ventana se queda dentro de la pantalla
     ============================================================ */
  await (async () => {
    const { S } = await cargar();

    test('sin coordenadas se coloca abajo a la derecha, dentro', () => {
      const sc = S.createScope({});
      sc.open();
      const b = sc.box();
      assert.ok(b.x >= 4 && b.y >= 4, 'la ventana nace dentro de la pantalla');
      assert.ok(b.x + b.w <= 960 + 1, 'no se sale por la derecha');
      assert.ok(b.y + b.h <= 640 + 1, 'no se sale por abajo');
    });

    test('una posición fuera de la pantalla se mete dentro', () => {
      const sc = S.createScope({});
      sc.open();
      sc.setBox(-500, -500, 400, 300);
      const b = sc.box();
      assert.ok(b.x >= 4, `se salió por la izquierda (x=${b.x})`);
      assert.ok(b.y >= 4, `se salió por arriba (y=${b.y})`);
      sc.setBox(5000, 5000, 400, 300);
      const c = sc.box();
      assert.ok(c.x + c.w <= 960 + 1, `se salió por la derecha (x+w=${c.x + c.w})`);
      assert.ok(c.y + c.h <= 640 + 1, `se salió por abajo (y+h=${c.y + c.h})`);
    });

    test('un tamaño de locos se recorta al mínimo y al máximo', () => {
      const sc = S.createScope({});
      sc.open();
      sc.setBox(100, 100, 10, 10);
      let b = sc.box();
      assert.equal(b.w, 320, 'por debajo del mínimo se sube al mínimo');
      assert.equal(b.h, 180);
      sc.setBox(100, 100, 99999, 99999);
      b = sc.box();
      assert.ok(b.w <= 960 - 16, 'por encima del ancho de la pantalla se recorta');
      assert.ok(b.h <= 640 - 16);
    });

    test('colocarla escribe su posición y su tamaño en el estilo', () => {
      const sc = S.createScope({});
      sc.open();
      sc.setBox(50, 60, 400, 300);
      const st = sc.el().style;
      assert.equal(String(st.left), '50px');
      assert.equal(String(st.top), '60px');
      assert.equal(String(st.width), '400px');
      assert.equal(String(st.height), '300px');
    });
  })();

  /* ============================================================
     5 · Plegar
     ============================================================ */
  await (async () => {
    const { S } = await cargar();

    test('plegar deja la ventana en la cabecera y con su botón cambiado', () => {
      /* Plegada sólo se ve la cabecera: es lo que permite dejarla abierta
         sin que tape el circuito. */
      const sc = S.createScope({});
      sc.open();
      const el = sc.el();
      const boton = el.querySelector('[data-sc="fold"]');
      assert.ok(boton);
      assert.equal(boton.getAttribute('aria-expanded'), 'true');
      pulsa(sc, 'fold');
      assert.equal(sc.box().collapsed, true);
      assert.equal(el.style.height, 'auto', 'plegada no lleva alto fijo');
      assert.ok(el.classList.contains('folded'));
      assert.equal(boton.getAttribute('aria-expanded'), 'false');
      assert.equal(boton.textContent, 'Desplegar', 'el botón dice lo que hará');
      pulsa(sc, 'fold');
      assert.equal(sc.box().collapsed, false);
      assert.equal(boton.textContent, 'Encoger');
    });

    test('plegada no se puede colocar por debajo del borde', () => {
      const sc = S.createScope({});
      sc.open();
      pulsa(sc, 'fold');
      sc.setBox(100, 640, 400, 300);
      assert.ok(sc.box().y <= 640 - 44, 'plegada sólo ocupa la cabecera: el tope es 44');
    });
  })();

  /* ============================================================
     6 · Lo que se recuerda entre visitas
     ============================================================ */
  await (async () => {
    const { env, S } = await cargar();

    test('la posición y el tamaño se guardan y se recuperan', () => {
      const a = S.createScope({});
      a.open();
      a.setBox(70, 80, 400, 300);
      assert.ok(env.prefs(), 'al colocar se guarda');
      const guardado = env.prefs();
      assert.equal(guardado.x, 70);
      assert.equal(guardado.w, 400);
      /* Otra ventana (otra visita) con el mismo almacén. */
      const b = S.createScope({});
      b.open();
      const caja = b.box();
      assert.equal(caja.x, 70, 'la ventana vuelve donde se dejó');
      assert.equal(caja.w, 400);
    });

    test('el plegado también se recuerda', () => {
      const a = S.createScope({});
      a.open();
      pulsa(a, 'fold');
      const b = S.createScope({});
      b.open();
      assert.equal(b.box().collapsed, true, 'la ventana vuelve plegada como se dejó');
    });

    test('preferencias con basura no rompen la ventana', () => {
      const { env: e2, S: S2 } = { env, S };
      e2.storage.set('wireboard.digital.scope.v1', '{no soy json');
      const sc = S2.createScope({});
      sc.open();
      assert.equal(sc.isOpen(), true, 'con el almacén roto la ventana abre igual');
      const b = sc.box();
      assert.equal(b.w, 540, 'y con el tamaño de fábrica');
    });

    test('una preferencia con valores imposibles se ignora', async () => {
      const { S: S2, env: e2 } = await cargar([
        ['wireboard.digital.scope.v1', JSON.stringify({ x: 'no', y: null, w: true, h: {}, collapsed: 'sí' })]
      ]);
      const sc = S2.createScope({});
      sc.open();
      const b = sc.box();
      assert.equal(b.w, 540, 'un ancho que no es número se descarta');
      assert.equal(b.h, 320);
      assert.equal(b.collapsed, true, '`collapsed` se toma como booleano, sea lo que sea');
    });
  })();

  /* ============================================================
     7 · Botones de la cabecera
     ============================================================ */
  await (async () => {
    const { S } = await cargar();

    test('vaciar desde el botón deja las trazas a cero', () => {
      const sc = S.createScope({});
      sc.open();
      sc.addChannel({ net: 'a' });
      sc.sample(() => 1);
      pulsa(sc, 'clear');
      assert.equal(sc.channels()[0].series.length, 0);
    });

    test('el ✕ cierra la ventana', () => {
      const sc = S.createScope({});
      sc.open();
      pulsa(sc, 'close');
      assert.equal(sc.isOpen(), false);
    });

    test('CSV entrega el texto por `onCsv`', () => {
      let csv = null;
      const sc = S.createScope({ onCsv: texto => { csv = texto; } });
      sc.open();
      sc.addChannel({ id: 'A', net: 'a' });
      sc.sample(() => 1);
      pulsa(sc, 'csv');
      assert.ok(csv, 'el botón de CSV tiene que entregar algo');
      assert.equal(csv.split('\n')[0], 'muestra,a',
        'la cabecera del CSV lleva el nombre de cada canal (la etiqueta, no el id)');
    });

    test('CSV sin `onCsv` no revienta', () => {
      const sc = S.createScope({});
      sc.open();
      pulsa(sc, 'csv');
      assert.equal(sc.isOpen(), true);
    });

    test('un clic que no es en un botón de la cabecera no hace nada', () => {
      const sc = S.createScope({});
      sc.open();
      /* El doble no propaga eventos, así que se comprueba el manejador
         como lo haría el navegador: un objetivo sin `data-sc`. */
      const el = sc.el();
      const objetivo = { closest: () => null };
      el.listeners.filter(l => l.type === 'click').forEach(l => l.fn({ target: objetivo }));
      assert.equal(sc.isOpen(), true);
    });
  })();

  /* ============================================================
     8 · Arrastrar y estirar
     ============================================================ */
  await (async () => {
    const { S } = await cargar();

    test('arrastrar por la cabecera mueve la ventana y la deja dentro', () => {
      const sc = S.createScope({});
      sc.open();
      sc.setBox(100, 100, 400, 300);
      const el = sc.el();
      const head = el.querySelector('.dg-sc-head');
      assert.ok(head, 'la cabecera tiene que existir para poder arrastrar');
      /* El doble de DOM da los mismos números que el navegador para la
         caja (0,0,960,640) y el panel arranca en 100,100: el
         desplazamiento del puntero dentro de la cabecera sale de ahí. */
      head.fire('pointerdown', { button: 0, clientX: 120, clientY: 120, pointerId: 1, target: { closest: () => null } });
      head.fire('pointermove', { clientX: 320, clientY: 220 });
      const b = sc.box();
      assert.ok(b.x > 100, 'arrastrar a la derecha mueve la ventana a la derecha');
      assert.ok(b.x + b.w <= 960 + 1, 'y sigue dentro de la pantalla');
      head.fire('pointerup', {});
      assert.ok(sc.box().x === b.x, 'al soltar se queda donde está');
    });

    test('arrastrar con el botón derecho no mueve nada', () => {
      const sc = S.createScope({});
      sc.open();
      sc.setBox(100, 100, 400, 300);
      const head = sc.el().querySelector('.dg-sc-head');
      head.fire('pointerdown', { button: 2, clientX: 120, clientY: 120, pointerId: 1, target: { closest: () => null } });
      head.fire('pointermove', { clientX: 500, clientY: 500 });
      assert.equal(sc.box().x, 100, 'el botón derecho abre el menú, no arrastra');
    });

    test('arrastrar desde un botón de la cabecera no mueve la ventana', () => {
      /* Si no, pulsar «Vaciar» con un poco de temblor movía la ventana. */
      const sc = S.createScope({});
      sc.open();
      sc.setBox(100, 100, 400, 300);
      const head = sc.el().querySelector('.dg-sc-head');
      head.fire('pointerdown', { button: 0, clientX: 120, clientY: 120, pointerId: 1, target: { closest: () => ({}) } });
      head.fire('pointermove', { clientX: 500, clientY: 500 });
      assert.equal(sc.box().x, 100);
    });

    test('estirar por la esquina cambia el tamaño con sus mínimos', () => {
      const sc = S.createScope({});
      sc.open();
      sc.setBox(100, 100, 400, 300);
      const grip = sc.el().querySelector('.dg-sc-grip');
      assert.ok(grip, 'la esquina tiene que existir');
      grip.fire('pointerdown', { button: 0, clientX: 500, clientY: 400, pointerId: 2 });
      grip.fire('pointermove', { clientX: 700, clientY: 500 });
      const b = sc.box();
      assert.ok(b.w > 400, 'estirar hacia la derecha ensancha');
      assert.ok(b.h > 300, 'y hacia abajo alarga');
      /* Y hacia el otro lado no baja de los mínimos: la ventana se queda
         con lo que tenía al empezar a estirar, menos el desplazamiento,
         pero nunca por debajo de 320×180. */
      grip.fire('pointermove', { clientX: 0, clientY: 0 });
      const c = sc.box();
      assert.ok(c.w >= 320, `se quedó en ${c.w}, por debajo del ancho mínimo`);
      assert.ok(c.h >= 180, `se quedó en ${c.h}, por debajo del alto mínimo`);
      grip.fire('pointerup', {});
    });

    test('un movimiento sin arrastre previo no mueve nada', () => {
      const sc = S.createScope({});
      sc.open();
      sc.setBox(100, 100, 400, 300);
      const head = sc.el().querySelector('.dg-sc-head');
      head.fire('pointermove', { clientX: 800, clientY: 600 });
      assert.equal(sc.box().x, 100);
    });

    await test('el botón CSV entrega las muestras a quien lo pidió', () => {
      const csv = [];
      const sc = S.createScope({ onCsv: texto => csv.push(texto) });
      sc.open();
      const b = sc.el().querySelector('[data-sc="csv"]');
      assert.ok(b, 'no hay botón de CSV');
      sc.el().fire('click', { target: b });
      assert.equal(csv.length, 1, 'no avisó del CSV');
      /* Sin canales ni muestras el texto sale vacío: lo que se comprueba
         aquí es que el botón AVISA a quien lo pidió, no el contenido —eso lo
         cubren las pruebas de `csvOf` y de las muestras—. */
      assert.equal(typeof csv[0], 'string', 'no entregó un texto');
    });

    await test('sin quien recoja el CSV, el botón no revienta', () => {
      const sc = S.createScope({});
      sc.open();
      const b = sc.el().querySelector('[data-sc="csv"]');
      sc.el().fire('click', { target: b });
      assert.ok(true, 'no revienta');
    });

    await test('arrastrar por la cabecera mueve la ventana y la deja suelta al soltar', () => {
      const sc = S.createScope({});
      sc.open();
      sc.setBox(100, 100, 400, 300);
      const head = sc.el().querySelector('.dg-sc-head');
      const root = sc.el();
      head.fire('pointerdown', { button: 0, clientX: 120, clientY: 130, target: head, pointerId: 1 });
      assert.equal(root.classList.contains('dragging'), true, 'no se marcó como arrastrando');
      head.fire('pointermove', { clientX: 320, clientY: 230 });
      assert.ok(sc.box().x > 100, 'la ventana no se movió');
      head.fire('pointerup', {});
      assert.equal(root.classList.contains('dragging'), false, 'siguió marcada como arrastrando tras soltar');
    });

    await test('un arrastre que no empieza en el botón izquierdo no hace nada', () => {
      const sc = S.createScope({});
      sc.open();
      sc.setBox(100, 100, 400, 300);
      const head = sc.el().querySelector('.dg-sc-head');
      head.fire('pointerdown', { button: 2, clientX: 120, clientY: 130, target: head, pointerId: 1 });
      head.fire('pointermove', { clientX: 500, clientY: 500 });
      assert.equal(sc.box().x, 100, 'se movió con el botón derecho');
    });

    await test('estirar por la esquina cambia el tamaño, con su mínimo', () => {
      const sc = S.createScope({});
      sc.open();
      sc.setBox(100, 100, 400, 300);
      const grip = sc.el().querySelector('.dg-sc-grip');
      assert.ok(grip, 'no hay esquina para estirar');
      grip.fire('pointerdown', { button: 0, clientX: 500, clientY: 400, pointerId: 1 });
      grip.fire('pointermove', { clientX: 600, clientY: 500 });
      assert.ok(sc.box().w > 400, 'no creció al estirar');
      /* Y no baja del mínimo, por mucho que se encoja. */
      grip.fire('pointermove', { clientX: -5000, clientY: -5000 });
      assert.ok(sc.box().w >= 320, 'se quedó por debajo del ancho mínimo: ' + sc.box().w);
      assert.ok(sc.box().h >= 180, 'se quedó por debajo del alto mínimo: ' + sc.box().h);
      grip.fire('pointerup', {});
    });

    await test('plegar y desplegar cambia el botón y no pierde la ventana', () => {
      const sc = S.createScope({});
      sc.open();
      const b = sc.el().querySelector('[data-sc="fold"]');
      assert.ok(b, 'no hay botón de plegar');
      sc.el().fire('click', { target: b });
      assert.equal(sc.el().classList.contains('folded'), true, 'no se plegó');
      assert.equal(b.getAttribute('aria-expanded'), 'false');
      sc.el().fire('click', { target: b });
      assert.equal(sc.el().classList.contains('folded'), false, 'no se desplegó');
      assert.equal(b.getAttribute('aria-expanded'), 'true');
    });
  })();

  console.log('');
  console.log(`${passed} ok, ${failed} fallidos`);
  if (failed) process.exit(1);
}

run().catch(e => { console.error(e && e.stack || e); process.exit(1); });
