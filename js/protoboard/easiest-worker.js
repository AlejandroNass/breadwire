/* ============================================================
   Worker del montaje «más fácil» (plan 02 · P1-05)
   ------------------------------------------------------------
   `translateCircuit(…, { easiest: true })` prueba seis traducciones
   completas —la de siempre y cinco con recocido— y se queda con la más
   fácil. En el medidor de desfase con el mando al 60 % y el tablero
   Grande eso son **7,7 s** de cálculo puro: la página se quedaba
   congelada y el mando no se podía ni tocar.

   Es un Worker de MÓDULO, y no clásico, por una razón concreta: la placa
   que hay que traducir (`makeBoard`) lleva tres funciones dentro
   (`holeById`, `holeAt`, `moduleOfCol`) y `postMessage` no puede clonar
   funciones. Así que en vez de mandar la placa se mandan sus tres datos
   —columnas, rieles y reparto de módulos— y aquí se reconstruye con el
   mismo `board.js` que usa la página. Ni una línea de lógica duplicada.

   `translator.js` entra con `import()`, no con `importScripts` (eso no
   existe en un Worker de módulo), y antes hay que poner `self.window =
   self`: el traductor termina colgando su API de `window`, que en un
   Worker no existe.
   ============================================================ */
import { makeBoard } from './board.js';

/* El manejador se registra YA, antes de esperar al traductor. Con el
   `await import()` delante, el primer pedido llegaba mientras el Worker
   aún estaba cargando, no había nadie escuchando y se perdía: el
   transporte se quedaba «ocupado» para siempre y el mando de densidad
   dejaba de hacer nada desde el primer movimiento. Ahora cada mensaje
   espera a que el traductor esté listo. */
self.window = self;
const listo = import('../../translator.js');

self.onmessage = async ev => {
  const { id, netlist, board: cfg, options } = ev.data || {};
  try {
    await listo;
    const board = makeBoard({ cols: cfg.cols, rails: cfg.rails, modules: cfg.modules });
    const sinFacil = Object.assign({}, options, { easiest: false });
    /* Primero la traducción de siempre, que la página puede pintar ya, y
       después la de las seis variantes. Dos mensajes del mismo pedido. */
    const base = self.translateCircuit(netlist, board, sinFacil);
    self.postMessage({ id, etapa: 'base', ok: true, result: base });
    if (options && options.easiest) {
      const facil = self.translateCircuit(netlist, board, options);
      self.postMessage({ id, etapa: 'facil', ok: true, result: facil });
    }
  } catch (e) {
    self.postMessage({ id, etapa: 'error', ok: false, error: String((e && e.message) || e) });
  }
};
