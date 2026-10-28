/* ============================================================
   Primeros pasos: un globo que se marca solo (plan 09 · IF-03)
   ============================================================
   Al entrar al esquema se abría el **tutorial modal** de siete pantallas,
   antes de ver nada. Lo que hace falta en el primer minuto no es un
   recorrido por la interfaz, es **montar algo**: una pila, un LED y un
   cable. Eso es este globo.

   Tres cosas que lo separan de un tutorial de diapositivas:

     · **No tapa el lienzo**: es una tarjeta pequeña en una esquina.
     · **Se marca sola.** Cada paso se cumple por un hecho del modelo
       —hay una pila, hay un LED, los dos comparten una red—, no porque el
       usuario haya pulsado un botón. El paso que toca se resalta; los
       demás se van tachando solos.
     · **Se va y no vuelve.** Al montarlo entero desaparece, y lo apunta en
       `localStorage` (`breadwire.missions.v1`). También desaparece si se
       cierra a mano. No aparece si ya hay un circuito hecho.

   El tutorial de siempre no se borra: sigue en la tuerca, en «Cómo usar
   breadwire», para quien lo quiera ver entero a propósito.
   ============================================================ */

import { t } from './i18n.js';
import { state } from './editor/state.js';
import { analyze } from './editor/netlist.js';

export const MISSIONS_KEY = 'wireboard.missions.v1';

function yaVisto() {
  try { return localStorage.getItem(MISSIONS_KEY) === '1'; } catch (_) { return false; }
}
function marcarVisto() {
  try { localStorage.setItem(MISSIONS_KEY, '1'); } catch (_) { /* sin almacén, se vuelve a ver */ }
}

/* Lo que hay montado, en hechos del modelo. `unidos` es lo que importa:
   que una pata de la pila y una del LED estén en la MISMA red, que es lo
   mismo que decir que hay un cable entre ellas (o dos, si hace falta). */
export function missionState() {
  const comps = state.comps || [];
  const pila = comps.find(c => c.type === 'battery' || c.type === 'vsource');
  const led = comps.find(c => c.type === 'led');
  let unidos = false;
  if (pila && led) {
    try {
      const { pinNet } = analyze();
      const bp = ['+', '-'].map(s => pinNet.get(pila.ref + '.' + s)).filter(Boolean);
      const lp = ['A', 'K'].map(s => pinNet.get(led.ref + '.' + s)).filter(Boolean);
      unidos = bp.some(n => lp.includes(n));
    } catch (_) { /* si el netlist falla, no se marca nada */ }
  }
  return { pila: !!pila, led: !!led, unidos };
}

const PASOS = () => [
  { id: 'pila', txt: t('Coloca una pila (tecla B)') },
  { id: 'led', txt: t('Coloca un LED (tecla L)') },
  { id: 'unidos', txt: t('Únelos con un cable (tecla W)') }
];

/* Monta el globo. Devuelve `null` si no toca enseñarlo. */
export function startMissions(opts = {}) {
  if (typeof document === 'undefined') return null;
  if (yaVisto()) return null;
  /* Con un circuito ya hecho no se enseña: sería corregir a quien ya sabe. */
  if ((state.comps || []).length) return null;
  if (document.getElementById('bwMissions')) return null;

  const pasos = PASOS();
  const card = document.createElement('section');
  card.id = 'bwMissions';
  card.className = 'bw-mis';
  card.setAttribute('role', 'region');
  card.setAttribute('aria-label', t('Primeros pasos'));

  card.innerHTML =
    '<div class="bw-mis-head">' +
      '<b>' + t('Primeros pasos') + '</b>' +
      '<button class="bw-mis-x" type="button" aria-label="' + t('Cerrar') + '" title="' + t('Cerrar') + '">×</button>' +
    '</div>' +
    '<ol class="bw-mis-list">' +
      pasos.map(p => '<li data-paso="' + p.id + '"><span class="bw-mis-tick" aria-hidden="true"></span><span>' + p.txt + '</span></li>').join('') +
    '</ol>' +
    '<a class="bw-mis-go" href="protoboard.html">' + t('Ver el montaje en 2D') + ' →</a>';

  document.body.appendChild(card);

  const items = new Map(pasos.map(p => [p.id, card.querySelector('[data-paso="' + p.id + '"]')]));
  let hecho = { pila: false, led: false, unidos: false };

  function pintar(h) {
    for (const [id, el] of items) {
      if (!el) continue;
      const ok = !!h[id];
      el.classList.toggle('ok', ok);
      el.setAttribute('aria-checked', String(ok));
    }
    /* El primero que falta es el que se resalta. */
    const siguiente = pasos.find(p => !h[p.id]);
    for (const [id, el] of items) if (el) el.classList.toggle('now', !!siguiente && siguiente.id === id);
  }

  /* Parar sin más: se apaga el vigilante y nada más. Es lo que toca cuando
     la página se va o la tarjeta desaparece, porque **irse no es haberlo
     terminado**: quien recarga a los dos segundos tiene que volver a verlo. */
  function parar() {
    clearInterval(timer);
  }

  /* Cerrar de verdad: se apunta y no vuelve. Sólo pasa al montarlo entero o
     al pulsar el aspa. */
  function cerrar() {
    marcarVisto();
    card.remove();
    parar();
  }

  pintar(hecho);

  /* Se mira el modelo cada poco. Es una lectura de tres cosas; no toca el
     circuito ni fuerza un redibujado. */
  const timer = setInterval(() => {
    /* Si la tarjeta ya no está en la página (la quitaron, o se navegó), se
       para: un intervalo vivo es una fuga y, en las páginas simuladas de
       las pruebas, deja el proceso abierto para siempre. */
    if (card.isConnected === false) { parar(); return; }
    const h = missionState();
    if (h.pila === hecho.pila && h.led === hecho.led && h.unidos === hecho.unidos) return;
    hecho = h;
    pintar(hecho);
    if (hecho.pila && hecho.led && hecho.unidos) {
      /* Montado entero: el globo ha hecho su trabajo y se va solo. */
      setTimeout(cerrar, 900);
    }
  }, 400);
  /* En Node (pruebas) un intervalo mantiene vivo el proceso aunque no haya
     nada más que hacer; `unref` lo deja suelto. En el navegador no existe y
     no pasa nada. */
  if (timer && typeof timer.unref === 'function') timer.unref();

  card.querySelector('.bw-mis-x').addEventListener('click', ev => { ev.stopPropagation(); cerrar(); });
  /* Al salir de la página se para el vigilante, pero **no se marca como
     visto**: recargar no es haberlo terminado. */
  window.addEventListener('pagehide', parar, { once: true });
  card.querySelector('.bw-mis-go').addEventListener('click', () => marcarVisto());
  if (opts.onGo2D) card.querySelector('.bw-mis-go').addEventListener('click', opts.onGo2D);

  return { close: cerrar, state: () => hecho };
}
