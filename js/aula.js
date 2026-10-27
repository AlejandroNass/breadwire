/* ============================================================
   Modo aula (plan 09 · IF-07) — BASE
   ------------------------------------------------------------
   Un profesor que proyecta o que deja los equipos del aula preparados
   quiere: letra más grande, menos distracciones y que el asistente no
   resuelva el ejercicio. Se enciende con la tecla **F** o con `?aula=1`
   en cualquier página (queda guardado en `wireboard.aula.v1`) y se apaga
   con `F` otra vez o con `?aula=0`.

   Lo que hace hoy: marca <html class="bw-aula">; `css/shell.css` agranda
   la interfaz, agranda los rótulos de las patas y esconde el asistente.
   Falta (ver planes/ESTADO.md): el interruptor visible en el engranaje y
   el «modo examen» de los retos.
   ============================================================ */

export const AULA_KEY = 'wireboard.aula.v1';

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
