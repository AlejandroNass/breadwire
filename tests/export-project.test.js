'use strict';

// Run: node --experimental-vm-modules tests/export-project.test.js
//
// Exportar el proyecto: la parte que NO es pintar.
//
// `js/editor/export-project.js` son 902 líneas y casi todas dibujan un
// PDF en un canvas, que aquí no existe. Pero el módulo tiene una mitad
// pura que sí se puede comprobar sin navegador, y es la que decide qué
// archivo se lleva el usuario:
//
//   · `readBoardConfig()` / `readViewState()`: la configuración de la
//     placa y las posiciones de las fuentes viajan en el JSON. Si leen
//     basura tienen que decir `null`, no reventar la exportación.
//   · `projectData()`: la forma exacta del archivo que vuelve a entrar
//     por «Importar esquema». La compatibilidad con los archivos ya
//     exportados depende de que `comps`, `wires` y `uid` sigan en la raíz.
//   · `componentGroups()`: la lista de materiales AGRUPADA. Dos
//     resistencias de 1 kΩ son una fila de «2 ×»; una de 1 kΩ y otra de
//     10 kΩ no, porque no son intercambiables.
//
// Se carga con el doble de DOM y el traductor, como `modules.test.js`.

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const environment = require('./helpers/browser-stub.js');

const ROOT = path.resolve(__dirname, '..');
let passed = 0;
let failed = 0;

/* Acepta pruebas con `await` dentro: la mitad que dibuja el PDF y abre
   ventanas lo necesita. Si `fn` no devuelve promesa, se comporta como
   antes. */
async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log('ok  - ' + name);
  } catch (e) {
    failed++;
    console.log('FALLO - ' + name);
    console.log('        ' + (e && e.stack ? e.stack.split('\n').slice(0, 8).join('\n        ') : e));
  }
}

async function run() {
  const env = environment();
  /* La interfaz se prueba en español, que es el idioma FUENTE: sin esto,
     `t()` devolvería el inglés y los nombres de la lista de materiales no
     serían los que ve el usuario. */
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
  const entry = get(path.join(ROOT, 'js', 'editor', 'export-project.js'));
  await entry.link((spec, parent) => get(path.resolve(path.dirname(parent.identifier), spec)));
  await entry.evaluate();
  env.modules = modules;

  const X = entry.namespace;
  const S = modules.get(path.join(ROOT, 'js', 'editor', 'state.js')).namespace;
  const N = modules.get(path.join(ROOT, 'js', 'editor', 'netlist.js')).namespace;

  /* Deja el esquema en un estado conocido y devuelve el estado.
     `projectData()` de verdad llama a `buildNetlist()`, que lee
     `state.A.nets`: hace falta analizar, no basta con rellenar `comps`. */
  const conEsquema = comps => {
    S.state.comps = comps.map((c, i) => ({ id: 'c' + (i + 1), x: i * 40, y: 0, rot: 0, ...c }));
    S.state.wires = [];
    S.state.uid = comps.length;
    S.state.A = N.analyze();
    return S.state;
  };
  const comp = (type, extra = {}) => ({ type, ...extra });

  console.log('\n-- lo guardado, leído con desconfianza --');

  test('sin nada guardado no hay configuración, y no hay error', () => {
    env.storage.delete('wireboard.boardConfig.v1');
    env.storage.delete('wireboard.batteryPositions.v1');
    env.storage.delete('wireboard.sourcePositions.v1');
    assert.equal(X.readBoardConfig(), null, 'sin placa guardada devuelve null');
    assert.equal(X.readViewState(), null, 'sin posiciones devuelve null');
  });

  test('una configuración guardada vuelve tal cual', () => {
    env.storage.set('wireboard.boardConfig.v1', JSON.stringify({ cols: 60, rows: 30, density: 0.1 }));
    const b = X.readBoardConfig();
    assert.ok(b, 'la lee');
    assert.equal(b.cols, 60);
    assert.equal(b.density, 0.1);
  });

  test('lo guardado que no es un objeto no se cuela', () => {
    /* `localStorage` lo escribe cualquiera: un número, un texto o un
       `null` tienen que leerse como «no hay nada». Una LISTA es el caso
       raro: `typeof [] === 'object'`, así que la comprobación la deja
       pasar. Hoy no rompe nada (nadie la indexa por nombre), y esta
       prueba lo deja escrito en vez de disimularlo. */
    for (const basura of ['null', '7', '"texto"']) {
      env.storage.set('wireboard.boardConfig.v1', basura);
      assert.equal(X.readBoardConfig(), null, basura + ' no es una configuración');
    }
    env.storage.set('wireboard.boardConfig.v1', '[1,2]');
    assert.deepEqual(X.readBoardConfig().join(','), '1,2', 'una lista se cuela: se deja dicho');
  });

  test('lo guardado que no es JSON tampoco rompe la exportación', () => {
    env.storage.set('wireboard.boardConfig.v1', '{esto no es json');
    assert.equal(X.readBoardConfig(), null, 'una entrada rota se lee como vacía');
  });

  test('las posiciones de las fuentes viajan juntas, o no viajan', () => {
    env.storage.delete('wireboard.batteryPositions.v1');
    env.storage.delete('wireboard.sourcePositions.v1');
    assert.equal(X.readViewState(), null, 'sin ninguna de las dos no hay vista');
    /* Con una sola, la vista existe y la otra queda vacía. */
    env.storage.set('wireboard.batteryPositions.v1', JSON.stringify({ BT1: { x: 10, y: 20 } }));
    const v = X.readViewState();
    assert.ok(v, 'con una basta para que haya vista');
    assert.equal(v.battery.BT1.x, 10);
    assert.equal(v.scene, null, 'la que falta queda a null');
    /* Y con las dos. */
    env.storage.set('wireboard.sourcePositions.v1', JSON.stringify({ V1: { x: 1, y: 2 } }));
    const w = X.readViewState();
    assert.equal(w.battery.BT1.x, 10);
    assert.equal(w.scene.V1.y, 2);
  });

  console.log('\n-- el archivo que vuelve a entrar --');

  test('el proyecto lleva los campos viejos en la raíz y los nuevos al lado', () => {
    /* La compatibilidad es el requisito: un archivo exportado hoy tiene
       que poder importarse con el importador de siempre, que busca
       `comps`, `wires` y `uid` en la raíz. */
    const st = conEsquema([comp('resistor', { ref: 'R1' }), comp('led', { ref: 'D1' })]);
    S.state.wires = [{ id: 'w1', pts: [{ x: 0, y: 0 }, { x: 10, y: 0 }] }];
    S.state.uid = 3;
    const p = X.projectData();
    assert.equal(p.format, 'wireboard-project');
    assert.equal(p.version, 2);
    assert.equal(p.app, 'breadwire');
    assert.ok(p.exportedAt && !Number.isNaN(Date.parse(p.exportedAt)), 'la fecha es una fecha');
    /* Los tres de siempre, en la raíz. */
    assert.equal(p.comps.length, 2, 'comps en la raíz');
    assert.equal(p.wires.length, 1, 'wires en la raíz');
    assert.equal(p.wires[0].pts.length, 2, 'y el cable conserva sus puntos');
    assert.equal(typeof p.uid, 'number', 'uid en la raíz');
    /* Y los nuevos, que son opcionales al importar. */
    assert.ok('board' in p, 'board viaja');
    assert.ok('view' in p, 'view viaja');
    /* El netlist es un OBJETO (`components` + `nets`), no una lista: es el
       mismo que se dibuja en la pestaña «Redes» y el mismo formato con el
       que se compara contra la placa. */
    assert.ok(p.netlist && typeof p.netlist === 'object', 'el netlist viaja');
    assert.ok(Array.isArray(p.netlist.components), 'con sus componentes');
    assert.equal(p.netlist.components.length, 2, 'los dos del esquema');
    assert.ok(p.netlist.nets && typeof p.netlist.nets === 'object', 'y sus redes por id');
    assert.ok(p.comps.every(c => c.id && c.type), 'cada componente sale con id y tipo');
    void st;
  });

  test('sin placa guardada, el proyecto se exporta igual', () => {
    /* `board: null` es válido: el importador no toca la placa si no hay
       nada que restaurar. */
    conEsquema([]);
    env.storage.delete('wireboard.boardConfig.v1');
    const p = X.projectData();
    assert.equal(p.board, null, 'sin placa, null y no un objeto vacío');
    assert.equal(p.comps.length, 0);
    assert.equal(p.wires.length, 0);
  });

  console.log('\n-- la lista de materiales, agrupada --');

  test('dos resistencias iguales son una fila de «2 ×»', () => {
    /* Las bandas son lo que decide: rojo-rojo-marrón es 220 Ω y no se
       junta con una de otro valor. */
    const bandas = { d1: 'rojo', d2: 'rojo', mult: 'marron', tol: 'oro' };
    conEsquema([
      comp('resistor', { ref: 'R1', bands: bandas }),
      comp('resistor', { ref: 'R2', bands: bandas })
    ]);
    const g = X.componentGroups();
    assert.equal(g.length, 1, 'una sola fila');
    assert.equal(g[0].qty, 2, 'con dos unidades');
    assert.equal(g[0].refs.join(','), 'R1,R2', 'y sus dos referencias');
    assert.equal(g[0].type, 'resistor');
    assert.ok(g[0].name, 'y un nombre legible');
  });

  test('resistencias de distinto valor NO se agrupan', () => {
    conEsquema([
      comp('resistor', { ref: 'R1', bands: { d1: 'rojo', d2: 'rojo', mult: 'marron', tol: 'oro' } }),
      comp('resistor', { ref: 'R2', bands: { d1: 'marron', d2: 'negro', mult: 'rojo', tol: 'oro' } })
    ]);
    const g = X.componentGroups();
    assert.equal(g.length, 2, 'son dos filas: no son intercambiables');
    assert.ok(g[0].detail !== g[1].detail, 'y se distinguen por el detalle');
  });

  test('las referencias se ordenan como las lee una persona', () => {
    /* R2 antes que R10: el orden de texto pondría R10 primero. */
    const bandas = { d1: 'rojo', d2: 'rojo', mult: 'marron', tol: 'oro' };
    conEsquema([
      comp('resistor', { ref: 'R10', bands: bandas }),
      comp('resistor', { ref: 'R2', bands: bandas }),
      comp('resistor', { ref: 'R1', bands: bandas })
    ]);
    assert.equal(X.componentGroups()[0].refs.join(','), 'R1,R2,R10');
  });

  test('dos tipos distintos no se agrupan aunque se llamen parecido', () => {
    conEsquema([comp('resistor', { ref: 'R1' }), comp('led', { ref: 'D1' })]);
    const g = X.componentGroups();
    assert.equal(g.length, 2);
    const tipos = g.map(x => x.type).sort().join(',');
    assert.equal(tipos, 'led,resistor');
  });

  test('un componente sin referencia cuenta igual, pero no inventa una', () => {
    conEsquema([comp('led', { ref: 'D1' }), comp('led', {})]);
    const g = X.componentGroups();
    assert.equal(g.length, 1, 'los dos van a la misma fila');
    assert.equal(g[0].qty, 2, 'cuentan los dos');
    assert.equal(g[0].refs.length, 1, 'pero sólo hay una referencia que enseñar');
    assert.equal(g[0].refs[0], 'D1');
  });

  test('sin componentes la lista está vacía, no es null', () => {
    conEsquema([]);
    /* Se compara por contenido: un arreglo de otro reino de `vm` no es
       «reference-equal» con `[]` de este, aunque lo parezca. */
    assert.equal(X.componentGroups().length, 0);
  });

  test('un componente de un tipo que ya no existe no revienta la lista', () => {
    /* Un esquema guardado con un tipo que se retiró tiene que poder
       exportarse: la lista de materiales es lo último que se puede caer. */
    conEsquema([comp('tipo-retirado', { ref: 'X1' }), comp('resistor', { ref: 'R1' })]);
    const g = X.componentGroups();
    assert.ok(g.length >= 1, 'sale al menos la resistencia');
    const raro = g.find(x => x.type === 'tipo-retirado');
    assert.ok(raro, 'y el tipo desconocido también aparece');
    assert.equal(raro.qty, 1, 'con su unidad');
  });

  test('la lista no depende del orden en que se colocaron las piezas', () => {
    /* Dos esquemas con las mismas piezas en distinto orden dan la MISMA
       lista: si no, el PDF saldría distinto cada vez que se exporta. */
    const bandas = { d1: 'rojo', d2: 'rojo', mult: 'marron', tol: 'oro' };
    const a = comp('resistor', { ref: 'R1', bands: bandas });
    const b = comp('resistor', { ref: 'R2', bands: bandas });
    const c = comp('led', { ref: 'D1' });
    conEsquema([a, b, c]);
    const uno = JSON.stringify(X.componentGroups());
    conEsquema([c, b, a]);
    const otro = JSON.stringify(X.componentGroups());
    assert.equal(uno, otro, 'el orden de colocación no cambia la lista');
  });

  console.log('\n-- la ventana de «qué quieres exportar» --');
  await probarVentanas(env, X, conEsquema, comp);

  console.log('\n-- el PDF: lo que el usuario va a imprimir --');
  await probarPdf(env, X, conEsquema, comp);

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
}

/* ============================================================
   Las ventanas de la exportación
   ------------------------------------------------------------
   Los dos diálogos son de verdad (se construyen con marcado, se les
   engancha el `click` en la capa de fondo y se cierran al elegir), y sin
   navegador no se probaban: `exportProject()` no tenía ni una línea
   cubierta. Aquí sí: el doble de DOM ya soporta `querySelector`,
   `appendChild`, `focus` y eventos, así que lo que se ejercita es el
   código tal cual.

   El truco para ver qué elige el usuario: se abre la ventana, se busca en
   el `body` del doble la capa que acaba de colgar y se le dispara el clic
   sobre el botón que se quiera. No hay que esperar a un `setTimeout`.
   ============================================================ */
async function probarVentanas(env, X, conEsquema, comp) {
  const S = env.modules.get(path.join(ROOT, 'js', 'editor', 'state.js')).namespace;
  /* `<body>` y `<document>` del doble: singletons de verdad (uno por
     acceso sería imposible de probar —lo que la app cuelga en uno la
     prueba no lo vería en el otro—). `env.get('body')` devuelve el mismo. */
  const cuerpo = env.cuerpo;
  const doc = env.doc;
  /* ------------------------------------------------------------
     Ganchos de la ventana
     ------------------------------------------------------------
     El doble no cuece el marcado en un árbol: lo que un módulo cuelga con
     `appendChild` son nodos, y el marcado es una cadena aparte. Así que
     los nodos CON manejadores son los que la app creó de verdad, y no los
     que el doble inventa al leer el `innerHTML`.
     ```
       const back = document.createElement('div');
       back.innerHTML = '<div class="bwdlg-foot"><button data-kind="cancel"></button></div>';
       const cancel = back.querySelector('[data-kind="cancel"]');   // ← éste es inventado
       cancel.textContent = 'Cancelar';
     ```
     ese `<button>` de mentira no está colgado de nada, y el clic del
     usuario aterriza en la capa de fondo. Por eso, para pulsar como pulsa
     una persona, la prueba le da a la app sus propios nodos: los registra
     en los huecos de búsqueda del doble —un solo gancho, porque en los dos
     diálogos el botón importante vive solo en su caja— y luego sólo dispara
     el `click` en la capa.

     Se usa `defineProperty` y no `Object.assign` porque el `appendChild`
     del doble limpia la caché de búsquedas del nodo al recibir un hijo, y
     los tres hijos se cuelgan en el MISMO momento que los ganchos.
     ------------------------------------------------------------ */
  const ponerGanchos = (capa, ganchos) => {
    const guardar = (sel, nodo) => {
      Object.defineProperty(capa, '__stub' + sel, { value: nodo, configurable: true });
      nodo.parentNode = capa;
    };
    for (const [sel, nodo] of Object.entries(ganchos)) if (nodo) guardar(sel, nodo);
    cuerpo.appendChild(capa);
    Object.defineProperty(capa, 'querySelector', {
      configurable: true,
      value(sel) {
        if (this['__stub' + sel]) return this['__stub' + sel];
        return this._hijos.find(h => casaGancho(sel, h)) || null;
      }
    });
  };
  /* «button[data-kind=json]» o «[data-mode=download]», que es lo único que
     se le pide a los ganchos. */
  const casaGancho = (sel, nodo) => {
    const m = /^(?:button)?\[([\w:-]+)(?:="([^"]*)")?\]$/.exec(String(sel).trim());
    if (!m || !nodo || !nodo.dataset) return false;
    const val = nodo.dataset[m[1].replace(/^data-/, '')];
    return val !== undefined && (m[2] === undefined || val === m[2]);
  };

  /* Instala los ganchos en cuanto aparece la capa. Se llama justo después de
     `exportProject()`, que abre la ventana en el acto (antes del primer
     `await`), así que la capa ya está en el cuerpo. */
  const abrir = (ganchos) => {
    const capa = cuerpo.children.find(h => h && h.className === 'bwdlg-back');
    if (capa) ponerGanchos(capa, ganchos);
    return capa;
  };
  /* Un botón de mentira con la misma forma que los de la app: lo único que
     la capa lee es su `dataset` para saber qué eligió el usuario, y el
     `click` lo dispara la CAPA (que es donde está el manejador), no el
     botón.

     `closest` no es adorno: `botonHasta()` sube desde el `target` con
     `el.closest(sel)`, y un nodo sin `closest` que además está fuera del
     árbol no encuentra nada — el diálogo se quedaba abierto y la promesa
     sin resolver, que es un cuelgue y no un fallo. El botón de verdad sí
     se encuentra a sí mismo, así que el de mentira también. */
  const boton = (kind, attr = 'kind') => ({
    dataset: { [attr]: kind },
    parentNode: null,
    click: () => {},
    closest(sel) {
      const m = /^(?:button)?\[([\w:-]+)(?:="([^"]*)")?\]$/.exec(String(sel).trim());
      if (!m) return null;
      /* El selector nombra el ATRIBUTO (`data-kind`) y `dataset` lo guarda
         sin el prefijo (`kind`): con la clave tal cual, `closest` no
         encontraba nunca el botón y el diálogo no se cerraba. */
      const clave = m[1].replace(/^data-/, '');
      const val = this.dataset[clave];
      if (val === undefined) return null;
      if (m[2] !== undefined && val !== m[2]) return null;
      return this;
    }
  });
  /* La caja de opciones del diálogo. Es un nodo REAL (la app sacó uno con
     `back.querySelector('.bwdlg-opts')` y le colgó los cuatro botones), pero
     no cuelga de la capa: en el doble no hay árbol donde el marcado la
     sitúe. Se busca entre los nodos creados, y `ponerGanchos` se la da a la
     capa para que `back.querySelector('.bwdlg-opts')` dé con ella. */
  const opciones = () => {
    for (const el of env.elements.values()) {
      if (el && el.className === 'bwdlg-opts' && el._hijos.length) return el;
    }
    return null;
  };
  /* Lo que se ha descargado DE VERDAD: `download()` crea un `<a download>`
     y lo pulsa. El doble deja esos nodos en `elements`, así que aquí se
     leen sus nombres. Se mira el efecto que ve el usuario y no un valor de
     retorno: `exportProject()` es un comando de menú y no devuelve nada. */
  const descargas = () => [...env.elements.values()]
    .filter(e => e && typeof e.download === 'string' && e.download)
    .map(e => e.download);
  /* Los nombres que enseña la ventana de entrega: son `<span>` colgados de
     `.bwdlg-files` con `appendChild`, y en el doble eso NO aparece en
     `innerHTML` —marcado y árbol son dos vistas distintas, como en el
     navegador antes de cocer el marcado—. Se leen los hijos, que es donde
     están. Se queda con la ÚLTIMA, que es la ventana recién abierta. */
  const nombresEnLaVentana = () => {
    let ultima = null;
    for (const el of env.elements.values()) {
      if (el && el.className === 'bwdlg-files' && el._hijos.length) ultima = el;
    }
    return ultima ? ultima._hijos.map(h => h.textContent) : [];
  };

  await test('la ventana ofrece las siete salidas, y son las siete', async () => {
    conEsquema([comp('resistor', { ref: 'R1' })]);
    /* Se abren los tres botones que la app crea de verdad: el de «PDF» es
       el que trae el resto de sentido (una exportación de sólo JSON no
       toca ninguna de las rutas lentas). */
    const bJson = boton('json'), bPdf = boton('pdf'), bCancel = boton('cancel');
    const p = X.exportProject();
    const capa = abrir({ 'button[data-kind=json]': bJson, 'button[data-kind=pdf]': bPdf, '[data-kind=cancel]': bCancel });
    assert.ok(capa, 'la ventana se abre');
    assert.equal(capa.className, 'bwdlg-back');
    /* Las opciones se crearon de verdad: cuatro, una por salida, en la caja
       de opciones. Wokwi está entre ellas porque el plan 06 lo pidió. */
    const caja = opciones(capa);
    assert.ok(caja, 'no hay caja de opciones');
    const kinds = caja.children.map(b => b.dataset.kind);
    assert.equal(kinds.join(','), 'json,pdf,both,wokwi,tabla,montaje,esquema', 'las salidas son otras: ' + kinds.join(','));
    /* Y cada una lleva su título y su pista. */
    const sinTexto = caja.children.filter(b => !b.children.some(h => h.textContent));
    assert.equal(sinTexto.length, 0, 'alguna opción sale sin título');
    /* El texto de «Cancelar» va en el botón REAL que la app sacó del
       marcado (el doble no lo cuelga de la capa, pero es el mismo que el
       usuario ve). Se comprueba que lo escribió. */
    const textos = [...env.elements.values()]
      .filter(e => e.tagName === 'BUTTON' && e.textContent).map(e => e.textContent);
    assert.ok(textos.includes('Cancelar'), 'ningún botón dice «Cancelar»: ' + textos.join(' / '));
    /* Cancelar no exporta nada. El clic se dispara en la CAPA —que es donde
       vive el manejador— con el botón como `target`: llamar al `click` del
       botón de mentira no hace nada, porque ese botón no tiene manejador
       propio y la promesa se quedaría esperando para siempre. */
    capa.fire('click', { target: bCancel });
    assert.equal(await p, undefined, 'cancelar no exporta nada');
    assert.equal(capa.parentNode, null, 'al cerrar, la ventana se quita del cuerpo');
  });

  await test('el clic en la PISTA de una opción también elige', async () => {
    /* Las opciones son `<button><b>título</b><span>pista</span></button>` y
       el clic se escucha en la capa de fondo: `e.target` es el `<b>` o el
       `<span>`, no el botón. Preguntando sólo por el `e.target` directo,
       media opción no hacía nada —pulsar la pista no elegía la opción y el
       diálogo se quedaba abierto como si no hubiera oído—. */
    conEsquema([comp('resistor', { ref: 'R1' })]);
    const p = X.exportProject();
    const capa = abrir({});
    const caja = opciones(capa);
    const pdf = caja.children.find(b => b.dataset.kind === 'pdf');
    /* Lo que hay debajo del dedo: el `<span>` de la pista. */
    const pista = pdf.children[1];
    assert.ok(pista, 'la opción no tiene pista');
    capa.fire('click', { target: pista });
    /* El clic en la pista elige el PDF y CIERRA. Antes no cerraba nada
       —`botonHasta()` subía el árbol sin encontrar el botón— y la prueba se
       salvaba con un Escape, que es justo lo que tapaba el fallo: la
       aserción decía «el clic cerró» y quien cerraba era la tecla. */
    assert.equal(capa.parentNode, null, 'el clic en la pista no cerró la ventana');
    assert.equal(doc._listeners.filter(l => l.type === 'keydown').length, 0,
      'al elegir con el clic, el teclado se queda enganchado');
    await p;
  });

  await test('un clic en el fondo también cancela, y la ventana se cierra una sola vez', async () => {
    conEsquema([comp('resistor', { ref: 'R1' })]);
    const p = X.exportProject();
    const capa = abrir({});
    /* Se dispara dos veces: la segunda no puede resolver otra vez ni
       dejar el `keydown` enganchado. Si se cerrara dos veces, la promesa
       quedaría mal resuelta y el `document` seguiría escuchando. */
    capa.fire('click', { target: capa });
    capa.fire('click', { target: capa });
    assert.equal(await p, undefined);
    assert.equal(doc._listeners.filter(l => l.type === 'keydown').length, 0, 'el teclado quedó enganchado');
  });

  /* Contesta a la ventana de entrega (la segunda) en cuanto aparece. La
     exportación la abre después de construir los archivos, así que hay que
     dejar correr la cola: se sondea el cuerpo hasta que hay una capa nueva
     y se pulsa su «Descargar». Sin esto la promesa de `exportProject()`
     no termina nunca —y una promesa que nadie resuelve no es un fallo,
     es que Node se queda sin nada que hacer y sale con 0—. */
  const contestarEntrega = async (capa, intentos = 40) => {
    for (let i = 0; i < intentos; i++) {
      await new Promise(r => setTimeout(r, 5));
      const otra = cuerpo.children.find(h => h && h.className === 'bwdlg-back' && h !== capa);
      if (!otra) continue;
      const bajar = boton('download', 'mode');
      ponerGanchos(otra, { '[data-mode=download]': bajar });
      otra.fire('click', { target: bajar });
      return otra;
    }
    return null;
  };

  await test('el clic en una opción elige la opción, y sólo esa', async () => {
    /* Pulsar «Proyecto» cierra la ventana con `'json'` y la exportación
       sigue con lo elegido: sale el archivo y NO el PDF, que es lo lento. */
    conEsquema([comp('resistor', { ref: 'R1' })]);
    const bJson = boton('json');
    const p = X.exportProject();
    const capa = abrir({ 'button[data-kind=json]': bJson });
    capa.fire('click', { target: bJson });
    /* La marca se toma ANTES del clic: `contestarEntrega` pulsa «Descargar»
       y la descarga ocurre en el mismo turno en que se resuelve la ventana,
       así que tomarla después la contaría ya hecha y el recuento daría 0. */
    const antes = descargas().length;
    const entrega = await contestarEntrega(capa);
    assert.ok(entrega, 'no llegó la ventana de entrega');
    await p;
    /* Se comprueba el EFECTO: se descargó un archivo y es el proyecto.
       `exportProject()` no devuelve nada —es un comando de menú—, así que
       pedirle el artefacto era pedirle algo que nunca prometió. */
    const nuevos = descargas().slice(antes);
    assert.equal(nuevos.length, 1, 'se descargaron ' + nuevos.length + ' archivos: ' + nuevos.join(', '));
    /* El nombre lleva la fecha, para que dos exportaciones no se pisen. */
    assert.ok(/^breadwire-\d{8}-\d{4}\.json$/.test(nuevos[0]), 'nombre con fecha: ' + nuevos[0]);
    assert.equal(nuevos.filter(n => /\.pdf$/.test(n)).length, 0,
      'y NO el PDF, que es justo lo que no se eligió');
  });

  await test('la entrega enseña qué archivos lleva y los descarga', async () => {
    conEsquema([comp('resistor', { ref: 'R1' })]);
    const bJson = boton('json');
    const p = X.exportProject();
    const primera = abrir({ 'button[data-kind=json]': bJson });
    primera.fire('click', { target: bJson });
    /* La ventana de entrega dice los nombres antes de bajar nada; se
       comprueba ANTES de contestarla, que es cuando el usuario la mira. */
    const entrega = await (async () => {
      for (let i = 0; i < 40; i++) {
        await new Promise(r => setTimeout(r, 5));
        const otra = cuerpo.children.find(h => h && h.className === 'bwdlg-back' && h !== primera);
        if (otra) return otra;
      }
      return null;
    })();
    assert.ok(entrega, 'no se abrió la ventana de entrega');
    /* Los nombres van en `<span>` colgados de `.bwdlg-files`: en el doble
       eso NO aparece en `innerHTML`, así que se leen los hijos. */
    const nombres = nombresEnLaVentana();
    assert.ok(nombres.some(n => /^breadwire-\d{8}-\d{4}\.json$/.test(n)),
      'la ventana no enseña el nombre del archivo: ' + nombres.join(', '));
    const antes = descargas().length;
    const bajar = boton('download', 'mode');
    ponerGanchos(entrega, { '[data-mode=download]': bajar });
    entrega.fire('click', { target: bajar });
    await p;
    assert.equal(descargas().length - antes, 1, 'no se descargó el archivo que la ventana anunciaba');
    assert.equal(primera.parentNode, null, 'la primera ventana ya se había cerrado');
    assert.ok(/^Descargado breadwire-/.test(env.get('toast').textContent), 'el aviso no dice qué se descargó');
  });

  await test('la flecha y el Enter no se comen: Escape cierra la ventana', async () => {
    conEsquema([comp('resistor', { ref: 'R1' })]);
    const p = X.exportProject();
    assert.equal(doc._listeners.filter(l => l.type === 'keydown').length, 1, 'el teclado se engancha una vez');
    let cortado = false;
    doc._listeners.find(l => l.type === 'keydown').fn({
      key: 'Escape',
      preventDefault() {},
      stopPropagation() { cortado = true; }
    });
    assert.equal(await p, undefined, 'Escape cierra la ventana sin exportar');
    assert.ok(cortado, 'y no deja que la tecla llegue al editor');
    assert.equal(doc._listeners.filter(l => l.type === 'keydown').length, 0, 'al cerrar, el teclado se suelta');
  });

  await test('con el esquema vacío no se abre ninguna ventana, y lo dice', async () => {
    /* Sin nada que exportar la app avisa en vez de abrir un diálogo que
       terminaría en un archivo vacío. */
    conEsquema([]);
    S.state.wires = [];
    const antes = cuerpo.children.length;
    await X.exportProject();
    assert.equal(cuerpo.children.length, antes, 'no se cuelga ninguna ventana');
    const aviso = env.get('toast');
    assert.ok(/nada que exportar/i.test(aviso.textContent), 'el aviso lo explica: «' + aviso.textContent + '»');
  });

  await test('dos exportaciones a la vez no abren dos ventanas', async () => {
    conEsquema([comp('resistor', { ref: 'R1' })]);
    const bCancel = boton('cancel');
    const primera = X.exportProject();
    const capa = abrir({ '[data-kind=cancel]': bCancel });
    const segunda = X.exportProject();      /* se tiene que salir en el acto */
    assert.equal(await segunda, undefined, 'la segunda no hace nada');
    capa.fire('click', { target: bCancel });
    assert.equal(await primera, undefined);
    assert.equal(capa.parentNode, null, 'y sólo hubo una ventana');
  });
}

/* ============================================================
   El PDF
   ============================================================ */
async function probarPdf(env, X, conEsquema, comp) {
  const PDF = env.modules.get(path.join(ROOT, 'js', 'editor', 'pdf.js')).namespace;

  /* ------------------------------------------------------------
     Un esquema que se puede MEDIR
     ------------------------------------------------------------
     `renderExportPages` empieza por `schematicBox()`, que mide lo
     dibujado con `contentBox(svg, ['.comp', '.wire', …])` y suelta
     «no hay nada dibujado» cuando no hay ni una caja. Es lo correcto: un
     PDF sin dibujo no se genera.

     En el doble el `<svg>` del editor está vacío —nadie ha pulsado para
     colocar piezas—, así que la prueba le da un dibujo con geometría
     DECLARADA (`x`, `y`, `width`, `height`), que es exactamente lo que
     mediría el navegador. No se finge una caja: se dibuja, y luego se
     mide lo dibujado. */
  const svg = env.doc.getElementById('svg');
  const dibujarEsquema = (cajas) => {
    svg.innerHTML = cajas.map(([clase, x, y, w, h]) =>
      `<g class="${clase}" x="${x}" y="${y}" width="${w}" height="${h}"></g>`).join('');
  };
  const ESQUEMA = [
    ['comp', 100, 100, 120, 60],
    ['comp', 300, 220, 120, 60],
    ['wire', 220, 130, 80, 4],
    ['wire', 360, 280, 4, 60]
  ];

  await test('sin vista 2D el PDF sale igual: esquema y lista, nada revienta', async () => {
    /* En el doble, el iframe de la protoboard no trae documento (es lo
       que pasa cuando la vista 2D no ha cargado a tiempo). El PDF tiene
       que entregarse SIN esa hoja, no fallar entero. */
    conEsquema([comp('resistor', { ref: 'R1' }), comp('led', { ref: 'D1' })]);
    dibujarEsquema(ESQUEMA);
    const fases = [];
    const paginas = await X.renderExportPages((texto, frac) => fases.push([texto, frac]));
    assert.ok(paginas.length >= 2, 'al menos la hoja del esquema y la de la lista');
    /* La lista de componentes ocupa al menos una hoja SIEMPRE, aunque no
       haya piezas: la hoja vacía con «0 componentes» es la prueba de que
       el archivo se generó, no un fallo. */
    const hojas = paginas.map(p => ({ w: Math.round(p.width), h: Math.round(p.height) }));
    assert.ok(hojas.every(h => h.w > 0 && h.h > 0), 'toda hoja tiene tamaño');
    /* El esquema y la lista van en vertical; si la protoboard hubiera
       entrado, podría ir en horizontal. Aquí sólo se comprueba que las
       que hay son A4 o A4 giradas, no un tamaño inventado. */
    const A4_W = Math.round(PDF.A4_W), A4_H = Math.round(PDF.A4_H);
    for (const h of hojas) {
      const par = [h.w, h.h].sort((a, b) => a - b).join('x');
      assert.equal(par, [A4_W, A4_H].sort((a, b) => a - b).join('x'), 'hoja A4: ' + par);
    }
    /* Y cada fase se dijo, con su avance. */
    assert.ok(fases.length >= 2, 'se anunciaron las fases');
    assert.ok(fases.every(f => typeof f[0] === 'string' && f[0].length > 0), 'cada fase lleva su texto');
  });

  await test('cada hoja lleva la marca de agua, y en la banda de abajo', async () => {
    conEsquema([comp('resistor', { ref: 'R1' })]);
    dibujarEsquema(ESQUEMA);
    const paginas = await X.renderExportPages(null);
    /* El nombre de la aplicación va escrito en la banda oscura del pie,
       en TODAS las hojas: es la marca de agua. */
    const nombres = paginas.map(p => p.canvas._contexto2d._llamadas
      .filter(l => l.op === 'fillText' && l.args[0] === 'breadwire'));
    nombres.forEach((n, i) => assert.equal(n.length, 1, 'la hoja ' + (i + 1) + ' lleva la marca'));
    /* Y va DENTRO de la hoja, no fuera: el texto del pie se pinta por
       debajo del cuerpo pero por encima del borde inferior. */
    for (const p of paginas) {
      const c = p.canvas._contexto2d._llamadas.find(l => l.op === 'fillText' && l.args[0] === 'breadwire');
      const y = c.args[2];
      assert.ok(y > 0 && y < p.canvas.height, 'la marca cae dentro de la hoja (y=' + y + ')');
    }
  });

  await test('la numeración de páginas empieza en 1 y acaba en el total', async () => {
    conEsquema([comp('resistor', { ref: 'R1' })]);
    dibujarEsquema(ESQUEMA);
    const paginas = await X.renderExportPages(null);
    const total = paginas.length;
    paginas.forEach((p, i) => {
      const marca = p.canvas._contexto2d._llamadas
        .find(l => l.op === 'fillText' && /^\d+ \/ \d+$/.test(String(l.args[0])));
      assert.ok(marca, 'la hoja ' + (i + 1) + ' no dice «n / total»');
      assert.equal(marca.args[0], (i + 1) + ' / ' + total, 'la numeración no cuadra');
    });
  });

  await test('la hoja del esquema dice cuántas piezas, cables y redes lleva', async () => {
    conEsquema([comp('resistor', { ref: 'R1' }), comp('led', { ref: 'D1' })]);
    dibujarEsquema(ESQUEMA);
    const paginas = await X.renderExportPages(null);
    /* La PRIMERA hoja es la del esquema: si el reparto la perdiera, el
       subtítulo con las cuentas no estaría en ninguna parte y esta prueba
       se cae —que es justo lo que tiene que hacer—. */
    const textos = paginas[0].canvas._contexto2d._llamadas
      .filter(l => l.op === 'fillText').map(l => String(l.args[0])).join(' | ');
    assert.ok(/2 componentes/.test(textos), 'no dice los componentes: ' + textos.slice(0, 160));
    assert.ok(/cables/.test(textos), 'no dice los cables');
    assert.ok(/redes/.test(textos), 'no dice las redes');
  });

  await test('la lista de materiales va agrupada, con la cantidad delante', async () => {
    const bandas = { d1: 'rojo', d2: 'rojo', mult: 'marron', tol: 'oro' };
    const piezas = [];
    for (let i = 1; i <= 4; i++) piezas.push(comp('resistor', { ref: 'R' + i, bands: bandas }));
    conEsquema(piezas);
    const paginas = await X.renderExportPages(null);
    const textos = paginas.map(p => p.canvas._contexto2d._llamadas
      .filter(l => l.op === 'fillText').map(l => String(l.args[0]))).flat().join(' | ');
    assert.ok(/4 ×/.test(textos), 'no sale la fila de «4 ×»: ' + textos.slice(0, 200));
    assert.ok(/R1/.test(textos), 'no salen las referencias');
  });

  await test('un esquema vacío da una lista de «0 componentes», no una hoja en blanco', async () => {
    conEsquema([]);
    const paginas = await X.renderExportPages(null);
    const textos = paginas.map(p => p.canvas._contexto2d._llamadas
      .filter(l => l.op === 'fillText').map(l => String(l.args[0]))).flat().join(' | ');
    assert.ok(/0 componentes/.test(textos), 'la hoja no dice que está vacía: ' + textos.slice(0, 200));
  });

  await test('sin nada dibujado en el lienzo, exportar avisa en vez de dar un PDF en blanco', async () => {
    /* `schematicBox()` mide con `getBBox()` sobre el SVG vivo. En el doble
       no hay nada medible, así que devuelve null: es el mismo caso que un
       lienzo sin dibujo. La exportación tiene que decirlo, no generar un
       PDF de hojas vacías. */
    conEsquema([comp('resistor', { ref: 'R1' })]);
    dibujarEsquema([]);          /* el lienzo, vacío: sin cajas no hay nada que medir */
    await assert.rejects(() => X.renderExportPages(null), /nada dibujado/i);
  });

  await test('el PDF que se entrega es un PDF de verdad', async () => {
    conEsquema([comp('resistor', { ref: 'R1' }), comp('led', { ref: 'D1' })]);
    dibujarEsquema(ESQUEMA);
    const paginas = await X.renderExportPages(null);
    const blob = PDF.buildPdf(paginas, { quality: 0.9 });
    assert.equal(blob.type, 'application/pdf');
    const texto = Buffer.from(await blob.arrayBuffer()).toString('latin1');
    assert.ok(texto.startsWith('%PDF-1.4'), 'no empieza por la cabecera');
    assert.ok(/\n%%EOF\n?$/.test(texto), 'no termina en %%EOF');
    /* Una página del PDF por hoja dibujada: si el reparto se comiera una,
       el archivo saldría con menos hojas que las que el usuario vio. */
    const cuenta = Number((/\/Count (\d+)/.exec(texto) || [])[1]);
    assert.equal(cuenta, paginas.length, 'el PDF dice ' + cuenta + ' hojas y se dibujaron ' + paginas.length);
  });
}

run().catch(e => {
  console.error(e);
  process.exit(1);
});