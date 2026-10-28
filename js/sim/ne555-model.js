/* ============================================================
   El 555 por dentro (plan 06 · N-17)
   ============================================================
   El solucionador de continua (`js/sim/solver.js`) resuelve **un punto de
   trabajo**: no tiene tiempo, y un 555 oscila porque *recuerda*. Por eso su
   modelo vive aparte, con estado, y se enchufará al bucle de
   `js/sim/transient.js` —una llamada por paso, con las tensiones del paso
   anterior—.

   Esto de aquí es **sólo el biestable con sus dos comparadores**: dado lo que
   hay en TRIG, THRESH y RESET, decir qué saca OUT y si el transistor de
   descarga está en conducción. Es puro y no toca el motor, así que se puede
   probar entero sin simulador (y así se prueba: `tests/ne555-model.test.js`).

   Las reglas son las de la hoja de datos, y el orden importa:

     1. RESET a 0 manda sobre todo: OUT a 0 y descarga abierta (conduce).
     2. TRIG por debajo de Vcc/3 **pone** el biestable (OUT a 1, descarga
        cortada), aunque THRESH también esté alto.
     3. Si no, THRESH por encima de 2·Vcc/3 lo **quita** (OUT a 0, descarga
        conduciendo).
     4. Si no pasa ninguna de las dos, el biestable **se queda como estaba**.
        Esto es lo que hace que oscile: entre umbral y umbral, el 555 no
        cambia de idea.

   El transistor de descarga es lo que cierra el camino de descarga del
   condensador: cuando conduce, DISCH se lleva a ~0 V; cuando no, queda al
   aire (en el motor, una fuente de 0 o una rama abierta).
   ============================================================ */

export const VCC_DEFAULT = 5;

/* Estado inicial: recién alimentado, el biestable está quitado (OUT a 0) y
   la descarga conduce, que es como arranca un 555 de verdad. */
export function createNe555(vcc = VCC_DEFAULT) {
  return { vcc: Number(vcc) > 0 ? Number(vcc) : VCC_DEFAULT, out: 0, disch: true, last: null };
}

/**
 * Un paso del biestable.
 *
 * @param {{vcc:number,out:number,disch:boolean}} st  estado actual
 * @param {{trig:number, thresh:number, reset:number}} v  tensiones del paso
 * @returns {{out:number, disch:boolean, changed:boolean, why:string}}
 */
export function stepNe555(st, v = {}) {
  const vcc = Number(st && st.vcc) > 0 ? Number(st.vcc) : VCC_DEFAULT;
  const trig = Number(v.trig) || 0;
  const thresh = Number(v.thresh) || 0;
  const reset = v.reset == null ? vcc : Number(v.reset) || 0;
  const lo = vcc / 3;
  const hi = 2 * vcc / 3;

  let out = st ? st.out : 0;
  let why = 'hold';

  if (reset < lo) {
    /* RESET manda: mientras esté bajo, la salida está a 0 y descarga. */
    out = 0;
    why = 'reset';
  } else if (trig < lo) {
    /* Disparo: pone el biestable. Gana a THRESH si los dos están a la vez,
       que es lo que dice la hoja de datos. */
    out = 1;
    why = 'set';
  } else if (thresh > hi) {
    out = 0;
    why = 'clear';
  }

  const disch = out === 0;
  return { out, disch, changed: !!st && (st.out !== out || st.disch !== disch), why };
}

/* Aplica el paso al estado, que es lo que hará el bucle del transitorio. */
export function advanceNe555(st, v) {
  const r = stepNe555(st, v);
  st.out = r.out;
  st.disch = r.disch;
  st.last = r.why;
  return st;
}
