/* ============================================================
   Las cifras de la portada (V6.00)
   ------------------------------------------------------------
   La portada dice «Una lección guiada, {n} plantillas ordenadas por
   nivel y {m} retos que se corrigen solos». Los números NO se escriben
   en el HTML: se cuentan de los índices de verdad, con el mismo filtro
   que usa el selector de plantillas.

   Por qué existe este módulo: una cifra escrita a mano es una promesa
   que nadie comprueba. El día que se añade una plantilla, la portada
   sigue diciendo 22 y no hay nada que avise. Contándolas, el número no
   puede mentir: o el índice tiene 40, o la portada dice 40.

   Es puro: no toca el DOM ni hace `fetch`. `tests/portada-cifras.test.js`
   le pasa los índices leídos del disco y comprueba las cuentas.
   ============================================================ */

export const LEVELS = ['beginner', 'intermediate', 'advanced'];

/* Orden de los entornos, el mismo que en la portada. No manda en la
   lista: sólo desempata (V6.05). */
const ORDER = { traductor: 0, digital: 1, simulador: 2, circuitos: 3 };

const envOf = it => it.env || (it.kind === 'analog' ? 'traductor' : 'digital');

/* Los minutos, como número. Un índice sin `minutes` no puede colarse al
   principio de la lista: se va al final de su nivel. */
const mins = it => (Number.isFinite(Number(it.minutes)) ? Number(it.minutes) : Infinity);
const rank = it => LEVELS.indexOf(it.level);
const titulo = it => (typeof it.title === 'string' ? it.title : (it.title && (it.title.es || it.title.en)) || '');

/* El orden que se pinta (V6.05): de más fácil a más difícil. Manda el
   nivel, luego el tiempo y sólo después el entorno y el título. Antes
   mandaba el entorno, y dentro de cada entorno el orden del fichero, así
   que la lista iba 10, 20, 30, 60 minutos y volvía a 10: la portada
   prometía «ordenadas por nivel» y no lo estaba. El desempate por título
   hace que barajar los índices dé exactamente la misma lista. */
function dificultad(a, b) {
  return rank(a) - rank(b) ||
    mins(a) - mins(b) ||
    ORDER[envOf(a)] - ORDER[envOf(b)] ||
    titulo(a).localeCompare(titulo(b), 'es');
}

/* Las plantillas que el selector enseña de verdad: las de `index.json`
   son proyectos (llevan `file`), las de `entornos.json` abren su entorno
   (llevan `href` a una de las tres páginas) y todas tienen que estar en
   un nivel que el selector sepa filtrar. */
export function elegir(index, entornos) {
  const items = o => (o && Array.isArray(o.items) ? o.items : []);
  return [
    ...items(index).filter(it => it && it.file && it.title),
    ...items(entornos).filter(it => it && it.href && it.title &&
      ORDER[it.env] !== undefined && /^(index|digital|simulador|circuitos)\.html\?/.test(it.href))
  ].filter(it => LEVELS.indexOf(it.level) !== -1)
    .sort(dificultad);
}

/* Las dos cifras de la frase. `retos` cuenta lo mismo que la pestaña de
   retos del selector: los que tienen un nivel que se puede filtrar. */
export function contar({ index, entornos, retos } = {}) {
  const tpl = elegir(index, entornos);
  const ch = (retos && Array.isArray(retos.items) ? retos.items : [])
    .filter(it => it && LEVELS.indexOf(it.level) !== -1);
  return { plantillas: tpl.length, retos: ch.length };
}

/* Escribe las cifras en la frase ya traducida, que llega con `{n}` y
   `{m}` dentro. Sin cifras (el índice no cargó) se quitan los huecos:
   mejor una frase sin número que un número inventado. */
export function rellenar(el, cuentas) {
  if (!el) return false;
  const txt = String(el.textContent || '')
    .replace(/\{n\}/g, cuentas && cuentas.plantillas != null ? cuentas.plantillas : '')
    .replace(/\{m\}/g, cuentas && cuentas.retos != null ? cuentas.retos : '');
  el.textContent = txt.replace(/\s+/g, ' ').replace(/\s+([,.;:])/g, '$1').trim();
  return true;
}
