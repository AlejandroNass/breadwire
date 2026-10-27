/* ============================================================
   Modo aula (plan 09 · IF-07)
   ------------------------------------------------------------
   Un profesor que proyecta o que deja los equipos del aula preparados
   quiere: letra más grande, menos distracciones y que el asistente no
   resuelva el ejercicio. Se enciende de tres maneras —la tecla **F**,
   `?aula=1` y el interruptor del engranaje— en cualquier página, queda
   guardado en `wireboard.aula.v1` y se apaga igual.

   Lo que hace: marca <html class="bw-aula">; `css/shell.css` agranda
   la interfaz, agranda los rótulos de las patas y esconde el
   asistente. Falta (ver planes/ESTADO.md §3.1): el contraste para
   mucha luz y el «modo examen» de los retos.

   Este módulo **no importa nada**: el interruptor del engranaje lo
   cuelga `js/theme.js`, que es quien construye el panel. Se hace así
   porque tres páginas (portada, 3D y proyectos) montan la tuerca por su
   cuenta y no pasan por `js/shell.js`; si el arranque viviera allí, en
   esas tres la tecla `F` y el interruptor no existirían.
   ============================================================ */

export const AULA_KEY = 'wireboard.aula.v1';

/* El interruptor del engranaje se pinta solo cuando existe, y puede no
   existir (la página de login no monta el panel). `setAula` avisa por
   aquí para que la tecla F y el interruptor no se contradigan: si se
   enciende con la tecla, la píldora del engranaje dice «Encendido». */
let pintar = null;

function store() {
  try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (_) { return null; }
}

export function aulaOn() {
  const st = store();
  try { return !!st && st.getItem(AULA_KEY) === '1'; } catch (_) { return false; }
}

export function setAula(on) {
  const st = store();
  try { if (st) { if (on) st.setItem(AULA_KEY, '1'); else st.removeItem(AULA_KEY); } } catch (_) { /* sin almacén */ }
  if (typeof document !== 'undefined') document.documentElement.classList.toggle('bw-aula', !!on);
  if (pintar) { try { pintar(!!on); } catch (_) { /* el panel se fue */ } }
  return !!on;
}

/* Lee `?aula=1|0` y aplica lo guardado. */
export function initAula() {
  if (typeof location === 'undefined' || typeof document === 'undefined') return false;
  let q = null;
  try { q = new URLSearchParams(location.search).get('aula'); } catch (_) { q = null; }
  instalarTecla();
  if (q === '1') return setAula(true);
  if (q === '0') return setAula(false);
  if (aulaOn()) document.documentElement.classList.add('bw-aula');
  return aulaOn();
}

/* Enciende o apaga y devuelve el estado nuevo. */
export function toggleAula() {
  return setAula(!aulaOn());
}

/* La tecla F. No se usa `Esc` para salir aunque el plan lo pedía: en esta
   aplicación `Esc` ya cierra menús, cancela el cable a medias y quita la
   selección, y colgarle además la salida del modo aula haría que pulsar
   `Esc` para deseleccionar sacara al profesor de la proyección. `F`
   enciende y apaga, y con la misma tecla se vuelve.

   No se dispara mientras se escribe (el buscador de la paleta, el nombre
   de una hoja) ni con modificadores, para no pisar Ctrl+F. */
let teclaPuesta = false;
function instalarTecla() {
  if (teclaPuesta || typeof document === 'undefined' || !document.addEventListener) return;
  teclaPuesta = true;
  document.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
    if (e.key !== 'f' && e.key !== 'F') return;
    const t = e.target;
    const escribiendo = t && (t.isContentEditable || /^(input|textarea|select)$/i.test(t.tagName || ''));
    if (escribiendo) return;
    e.preventDefault();
    toggleAula();
  });
}

/* ---------- el interruptor del engranaje ----------
   La cabecera del grupo **es** el interruptor, sin acordeón: un clic y
   la clase está puesta. Se hace así, y no con un grupo plegable, porque
   `js/theme.js` cuelga este grupo **después** de enganchar el acordeón a
   las cabeceras, así que la nuestra no lo tiene; una cabecera que parece
   desplegable y no despliega nada sería peor que ninguna. Y porque el
   estado se lee de un vistazo, que es de lo que va el modo aula.

   El texto va en español y lo traduce el observador de `js/i18n.js`,
   que también mira `title`. Los dos estados están en el DOM a la vez y
   se alternan con `hidden` para no reescribir texto ya traducido. */
const AULA_ICO = '<svg class="dd-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4.5" width="18" height="12" rx="2"/><path d="M12 16.5v3"/><path d="M8.5 19.5h7"/></svg>';

/* La cuelga `js/theme.js` al final del panel. Devuelve el nodo o `null`
   si no hay DOM (pruebas en node). */
export function buildAulaSection() {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') return null;

  const group = document.createElement('div');
  group.className = 'sp-group';
  group.setAttribute('data-group', 'aula');

  const head = document.createElement('button');
  head.type = 'button';
  head.className = 'sp-group-head sp-aula';
  head.innerHTML = AULA_ICO +
    '<span>Modo aula</span>' +
    '<span class="sp-aula-state">' +
      '<span data-aula-on>Encendido</span>' +
      '<span data-aula-off>Apagado</span>' +
    '</span>';
  head.title = 'Agranda la interfaz para proyectar y esconde el asistente (tecla F)';

  const on = head.querySelector('[data-aula-on]');
  const off = head.querySelector('[data-aula-off]');

  pintar = estado => {
    head.classList.toggle('on', estado);
    head.setAttribute('aria-pressed', String(estado));
    if (on) on.hidden = !estado;
    if (off) off.hidden = estado;
  };
  pintar(aulaOn());

  /* El `stopPropagation` es obligatorio: el panel del engranaje se cierra
     con cualquier clic que llegue a `window`. */
  head.addEventListener('click', e => {
    if (e && e.stopPropagation) e.stopPropagation();
    toggleAula();
  });

  group.appendChild(head);
  return group;
}
