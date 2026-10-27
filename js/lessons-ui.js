/* ============================================================
   Lecciones guiadas (plan 06 · N-13) — la cara
   ------------------------------------------------------------
   `js/lessons.js` carga, valida y guarda el paso de cada lección, pero
   no tenía por dónde tocarse. Aquí están las dos piezas:

     · `mountLessonCard(contenedor)` — la tarjeta de la portada, con su
       progreso y el botón de empezar o continuar;
     · `initLessonBar()` — la barra de abajo en los entornos, que dice
       «paso 2 de 3», el texto del paso y deja ir al anterior o al
       siguiente. Sólo aparece si la URL trae `?leccion=`.

   La lección viaja en la URL (`?leccion=ley-de-ohm&paso=2`) y no en el
   almacén: así dos pestañas pueden estar en pasos distintos y volver
   atrás con el botón del navegador funciona solo.

   La barra va **fija abajo**, no dentro de `main`: cada entorno tiene su
   rejilla (editor, simulador, digital) y meter un hijo más arriba
   rompería el reparto de columnas. Abajo estorba menos y se ve igual.
   ============================================================ */

import { lang, t } from './i18n.js';
import { loadLessons, lessonStep, setLessonStep, lessonDone } from './lessons.js';

const txt = o => (o && (o[lang()] || o.es)) || '';

function leer() {
  try {
    /* `js/gate.js` (script clásico del `<head>`, lo primero que corre) deja
       la query en `window.__bwQuery`: algunos entornos la borran al consumir
       su `?ejemplo=`, y para cuando llegamos aquí ya no estaría. */
    const qs = (typeof window !== 'undefined' && window.__bwQuery) || location.search;
    const p = new URLSearchParams(qs);
    const id = p.get('leccion');
    if (!id) return null;
    return { id, paso: Math.max(1, Number(p.get('paso')) || 1) };
  } catch (_) { return null; }
}

/* La query se lee **al cargar el módulo**, no cuando arranca `initTheme()`:
   varios entornos limpian la URL con `history.replaceState` en cuanto
   consumen su `?ejemplo=`, y para entonces `?leccion=` ya no estaría. */
const Q0 = leer();

/* Enlace a un paso, con la lección puesta para que la barra siga allí. */
function hrefPaso(lesson, k) {
  const s = lesson.steps[k - 1];
  if (!s) return null;
  const base = s.href || 'index.html';
  const sep = base.includes('?') ? '&' : '?';
  return base + sep + 'leccion=' + encodeURIComponent(lesson.id) + '&paso=' + k;
}

/* ---------- la tarjeta de la portada ---------- */
export async function mountLessonCard(el) {
  if (!el) return false;
  let lessons = [];
  try { lessons = await loadLessons(); } catch (_) { lessons = []; }
  if (!lessons.length) { el.hidden = true; return false; }
  el.hidden = false;
  el.innerHTML = '';

  for (const l of lessons) {
    const hecha = lessonDone(l);
    const paso = lessonStep(l.id);          /* 0 = sin empezar; si no, el paso en el que se quedó */
    /* Se enseña el paso en el que se quedó, no el siguiente: «Continuar»
       devuelve a donde estaba, que es lo que uno espera al volver. */
    const k = paso > 0 ? Math.min(paso, l.steps.length) : 1;

    const card = document.createElement('article');
    card.className = 'bw-les-card' + (hecha ? ' done' : '');

    const h = document.createElement('h3');
    h.className = 'bw-les-title';
    h.textContent = txt(l.title);

    const meta = document.createElement('p');
    meta.className = 'bw-les-meta';
    meta.textContent = t('{n} pasos · {m} min', { n: l.steps.length, m: l.minutes || 20 });

    const prog = document.createElement('p');
    prog.className = 'bw-les-prog';
    prog.textContent = hecha
      ? t('Hecha')
      : paso > 0
        ? t('Paso {n} de {m}', { n: k, m: l.steps.length })
        : t('Sin empezar');

    const go = document.createElement('a');
    go.className = 'sim-tool accent bw-les-go';
    go.href = hrefPaso(l, k);
    go.textContent = t(hecha ? 'Repetir' : paso > 0 ? 'Continuar' : 'Empezar');

    card.append(h, meta, prog, go);
    el.appendChild(card);
  }
  return true;
}

/* ---------- la barra del entorno ---------- */
export async function initLessonBar() {
  const q = Q0;
  if (!q) return false;
  let lessons = [];
  try { lessons = await loadLessons(); } catch (_) { return false; }
  const lesson = lessons.find(l => l.id === q.id);
  if (!lesson) return false;

  const M = lesson.steps.length;
  const k = Math.min(q.paso, M);
  /* Se apunta el paso al llegar: el progreso se guarda por haber estado,
     no por haber pulsado «siguiente». */
  setLessonStep(lesson, k);

  const bar = document.createElement('div');
  bar.className = 'bw-les-bar';
  bar.setAttribute('role', 'region');
  bar.setAttribute('aria-label', txt(lesson.title));

  const head = document.createElement('div');
  head.className = 'bw-les-bar-head';
  const name = document.createElement('b');
  name.textContent = txt(lesson.title);
  const count = document.createElement('span');
  count.className = 'bw-les-count';
  count.textContent = t('Paso {n} de {m}', { n: k, m: M });
  head.append(name, count);

  const text = document.createElement('p');
  text.className = 'bw-les-text';
  text.textContent = txt(lesson.steps[k - 1].text);

  const acts = document.createElement('div');
  acts.className = 'bw-les-acts';

  const prev = document.createElement('a');
  prev.className = 'sim-tool';
  prev.textContent = t('Anterior');
  if (k > 1) prev.href = hrefPaso(lesson, k - 1);
  else prev.setAttribute('aria-disabled', 'true');

  const next = document.createElement('a');
  next.className = 'sim-tool accent';
  if (k < M) {
    next.textContent = t('Siguiente');
    next.href = hrefPaso(lesson, k + 1);
  } else {
    next.textContent = t('Terminar');
    /* Al terminar se marca la lección como hecha y se vuelve a la portada. */
    next.href = 'home.html';
    next.addEventListener('click', () => setLessonStep(lesson, M));
  }

  const quit = document.createElement('button');
  quit.type = 'button';
  quit.className = 'bw-les-quit';
  quit.setAttribute('aria-label', t('Cerrar la lección'));
  quit.textContent = '×';
  quit.addEventListener('click', () => bar.remove());

  acts.append(prev, next, quit);
  bar.append(head, text, acts);
  document.body.appendChild(bar);
  return true;
}
