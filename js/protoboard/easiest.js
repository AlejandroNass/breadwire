/* ============================================================
   El montaje «más fácil», fuera del hilo de la página
   ------------------------------------------------------------
   El mando de densidad y la casilla «Más fácil» lanzan
   `translateCircuit(…, { easiest: true })`, que prueba seis traducciones
   completas y se queda con la mejor. Medido en Chrome con el medidor de
   desfase, tablero Grande (126 columnas) y el mando al 70 %: **2,8 s la
   traducción de siempre y 22 s con «más fácil»** en el hilo principal.
   Con la página congelada, el mando no se podía ni tocar; el plan 02 pide
   que no bloquee más de 100 ms.

   Aquí se pide a `easiest-worker.js`, que contesta en DOS pasos:

     · `base`  — la traducción de siempre, en cuanto está (~2,8 s);
     · `facil` — la de las seis variantes, cuando termina (~20 s más).

   La página pinta la base en cuanto llega y la cambia por la fácil al
   final: es la opción (b) del plan, sin bloquear ni un fotograma.

   Sólo hay un cálculo a la vez. Si mientras tanto se pide otro montaje
   (el usuario sigue moviendo el mando), se guarda el último y se lanza al
   terminar; las respuestas que ya no interesan se tiran.

   Sin `Worker` —el DOM simulado de `tests/modules.test.js`, o un navegador
   muy viejo— esto no hace nada y quien llama traduce en línea, como
   siempre. Por eso el módulo no decide nada: sólo transporta.
   ============================================================ */

let worker = null;
let ocupado = false;
let pendiente = null;   /* el pedido más reciente que aún no ha salido */
let cbActual = null;
let idActual = 0;
let esperaFacil = false;
let roto = false;      /* el Worker no arrancó: no se insiste */

/* ¿Se puede? En el DOM simulado de las suites no hay `Worker`. */
export function hayWorker() {
  return !roto && typeof Worker !== 'undefined';
}

function crear() {
  if (worker) return worker;
  if (!hayWorker()) return null;
  try {
    /* `type: 'module'`: el Worker importa `board.js` y `translator.js` con
       `import()`. La placa no puede viajar por `postMessage` (lleva tres
       funciones dentro), así que se reconstruye allí con sus tres datos. */
    worker = new Worker(new URL('./easiest-worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ev => {
      const msg = ev.data || {};
      /* La base llega antes que la fácil, y las dos son del mismo pedido:
         hasta que no llega la última, el Worker sigue ocupado. */
      const ultima = !(msg.etapa === 'base' && esperaFacil);
      if (ultima) ocupado = false;
      const cb = cbActual;
      if (msg.id !== idActual) { if (ultima) enviar(); return; }
      if (cb) cb(msg.ok ? msg.etapa : 'error', msg.ok ? msg.result : null);
      if (ultima) {
        cbActual = null;
        enviar();
      }
    };
    worker.onerror = () => {
      /* Si el Worker no arranca (CSP, fichero que falta) no se vuelve a
         intentar, y quien esperaba recibe `'error'` para traducir en
         línea: antes se quedaba con «Calculando…» para siempre. */
      roto = true;
      worker = null;
      ocupado = false;
      const cb = cbActual;
      cbActual = null;
      pendiente = null;
      if (cb) cb('error', null);
    };
  } catch (_) {
    worker = null;
  }
  return worker;
}

function enviar() {
  if (ocupado || !pendiente) return;
  const w = crear();
  const pedido = pendiente;
  pendiente = null;
  if (!w) return;
  ocupado = true;
  cbActual = pedido.alLlegar;
  esperaFacil = !!pedido.options.easiest;
  idActual += 1;
  w.postMessage({ id: idActual, netlist: pedido.netlist, board: pedido.placa, options: pedido.options });
}

/* Pide la traducción. `placa` son los tres datos con los que se reconstruye
   la placa en el Worker (`cols`, `rails`, `modules`). `alLlegar(etapa,
   resultado)` se llama con `base` y, si `options.easiest`, otra vez con
   `facil`; quien llama debe comprobar que el circuito no ha cambiado
   mientras tanto (lo hace `build()` comparando su clave). */
export function pedirFacil(netlist, placa, options, alLlegar) {
  if (!hayWorker()) return false;
  pendiente = { netlist, placa, options, alLlegar };
  enviar();
  return true;
}
