/* ============================================================
   Textos del plan 03 (revisión, materiales, proyecto, instrumentos)
   ============================================================
   Diccionario propio en vez de crecer `js/i18n.js`: así este bloque
   de funciones se puede tocar sin pisar el diccionario principal, que
   edita medio programa. `T(texto, huecos)` busca aquí y, si no está,
   en el principal (los nombres de las piezas ya están traducidos allí).

   La clave es la frase española, como en el resto de breadwire.
   `tests/design-i18n.test.js` comprueba que cada `T('…')` de
   `js/design/` y cada mensaje del ERC están en inglés y en japonés.
   ============================================================ */

import { lang, t } from '../i18n.js';
import { EN } from './i18n-en.js';
import { JA } from './i18n-ja.js';

export { EN, JA };

function fill(text, vars) {
  return vars ? String(text).replace(/\{(\w+)\}/g, (m, k) => (vars[k] === undefined ? m : String(vars[k]))) : String(text);
}

export function T(text, vars) {
  if (text == null || text === '') return text;
  const id = lang();
  if (id === 'es') return fill(text, vars);
  const own = id === 'ja' ? (JA[text] !== undefined ? JA[text] : EN[text]) : EN[text];
  if (own !== undefined) return fill(own, vars);
  return t(text, vars);
}
