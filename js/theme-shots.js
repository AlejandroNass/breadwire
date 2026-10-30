/* ============================================================
   Capturas según el tema (29 oct)
   ------------------------------------------------------------
   La portada y la puerta enseñan capturas reales de la aplicación
   (`img/home/`), sacadas con el tema de siempre. Con un tema secreto
   la página es blanca, menta, marfil o tinta, y una ventana azul
   marino en medio dice que la aplicación es otra cosa. Para esos
   temas hay una copia de cada captura en `img/home/temas/<tema>/`
   (las saca `tools/shots-temas.cjs`), y este módulo cambia el `src`
   de cada imagen —y el de las que se crean después, con
   `themedShot()`— cuando cambia el tema.
   ============================================================ */

const ROOT = document.documentElement;
export const SHOT_THEMES = ['workbuddy', 'deepseek', 'ivory', 'japan'];
/* Sólo las 17 que tienen copia; cualquier otra imagen se queda igual. */
const RE = /^((?:\.\/)?img\/home\/)(?:temas\/[a-z]+\/)?((?:guia\/[a-z]+-[1-3]|digital-3d|traductor|digital|simulador|circuitos)\.jpg)(\?.*)?$/;

export function themedShot(src, theme) {
  const m = RE.exec(src || '');
  if (!m) return src;
  const th = theme || ROOT.getAttribute('data-theme');
  return m[1] + (SHOT_THEMES.indexOf(th) >= 0 ? 'temas/' + th + '/' : '') + m[2] + (m[3] || '');
}

function sweep() {
  for (const im of document.querySelectorAll('img[src*="img/home/"]')) {
    const was = im.getAttribute('src');
    const now = themedShot(was);
    if (now !== was) im.setAttribute('src', now);
  }
}

sweep();
new MutationObserver(sweep).observe(ROOT, { attributes: true, attributeFilter: ['data-theme'] });
