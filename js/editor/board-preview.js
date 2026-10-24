/* ============================================================
   Vista 2D de la protoboard, para el PDF
   ------------------------------------------------------------
   La vista 2D no vive en el editor: vive en `protoboard.html` y la
   construye `js/protoboard/*` a partir del netlist guardado. En vez de
   duplicar aquí todo ese dibujo (y arriesgar que las dos copias se
   separen), se abre esa página en un iframe oculto, se espera a que
   termine de montar el circuito y se recoge su SVG tal cual: es
   EXACTAMENTE la vista que ve el usuario, con los mismos colores, la
   misma colocación y los mismos puentes.

   El iframe es del mismo origen, así que se puede leer su documento.
   Se coloca fuera de la pantalla —no con `display:none`— porque el
   montaje mide el tamaño de la ventana para encuadrar la cámara.

   La vista se guarda en caché: al exportar el PDF se pide una sola vez
   y, si el usuario vuelve a exportar sin tocar el circuito, se
   reutiliza. La clave de la caché es el netlist guardado, así que
   nunca devuelve un montaje de otro circuito.
   ============================================================ */

import { collectDocumentCss } from './svg-image.js';

/* Tope de espera. El montaje tarda ~1 s con un circuito normal; 20 s
   ya es «algo va mal» y es mejor entregar el PDF sin la vista 2D que
   dejar al usuario mirando un cartel de «generando». */
const READY_TIMEOUT = 20000;
const POLL_EVERY = 100;

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

/* ------------------------------------------------------------
   waitForBuild(doc, deadline)
   ------------------------------------------------------------
   `build()` deja el volcado de la traducción en `#translationJson`.
   Ojo: con el circuito vacío ese volcado es `'{}'`, que NO está vacío
   como texto, así que mirar «hay algo de texto» daba por bueno un
   montaje que aún no había empezado. La señal buena es que el volcado
   traiga `placements` (o que el circuito esté realmente vacío) Y que
   la capa fija ya tenga dibujo Y que el texto lleve dos lecturas
   seguidas igual: así no se recoge el SVG a medio pintar.
   ------------------------------------------------------------ */
async function waitForBuild(doc, deadline) {
  let prev = null;
  while (Date.now() < deadline) {
    const dump = doc.getElementById('translationJson');
    const layer = doc.querySelector('#svg #staticLayer');
    const text = dump ? (dump.textContent || '') : '';
    const ready = !!layer && layer.childElementCount > 0
      && (text.indexOf('"placements"') >= 0 || text.trim() === '{}');
    if (ready && text === prev) return true;
    prev = ready ? text : null;
    await sleep(POLL_EVERY);
  }
  return false;
}

/* Caja real del dibujo de la protoboard. El viewBox de la página deja
   márgenes generosos (250 a la izquierda, 140 a la derecha, 120 arriba
   y abajo) que en pantalla sirven para arrastrar las fuentes, pero en
   un PDF serían un marco vacío enorme. Se recorta a lo que hay dibujado
   —la placa, los componentes, los puentes y las FUENTES— más un margen
   corto.

   Las fuentes, las pilas y el Arduino no están en la capa fija: se
   dibujan aparte en `#batteryLayer`, y pueden quedar a la izquierda de
   la placa (x = 120) o donde el usuario las haya arrastrado. Si solo
   se midiera `#staticLayer`, el PDF se las comería. */
function boardContentBox(svgEl) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  svgEl.querySelectorAll('#staticLayer, #batteryLayer').forEach(layer => {
    if (typeof layer.getBBox !== 'function') return;
    let b;
    try { b = layer.getBBox(); } catch (_) { return; }
    if (!b || (!b.width && !b.height)) return;
    x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y);
    x1 = Math.max(x1, b.x + b.width); y1 = Math.max(y1, b.y + b.height);
  });
  if (!isFinite(x0)) return null;
  const pad = Math.max(24, (x1 - x0) * 0.015);
  return { x: x0 - pad, y: y0 - pad, width: (x1 - x0) + pad * 2, height: (y1 - y0) + pad * 2 };
}

/* Clave de caché: el netlist que el montaje lee de localStorage. */
function cacheKey() {
  try {
    const raw = localStorage.getItem('wireboard.netlist.v1') || '';
    return raw.length + ':' + raw.slice(0, 160) + ':' + raw.slice(-160);
  } catch (_) { return null; }
}

let cached = null; /* { key, markup, box, css } */

/* ------------------------------------------------------------
   renderBoardPreview()
   ------------------------------------------------------------
   Devuelve `{ svg, box, viewBox, css }` o `null` si algo falla:
     · `svg`     el elemento <svg> de la protoboard 2D, ya montado;
     · `box`     el recorte ajustado al dibujo (objeto);
     · `viewBox` ese mismo recorte como cadena, listo para el SVG;
     · `css`     las reglas y variables del iframe (protoboard.css),
                 que son las que visten esta vista y NO están en el
                 editor.

   El SVG que se devuelve vive en un documento aparte (el del iframe).
   Se devuelve ya «revivido» dentro del documento del editor: al cerrar
   el iframe su documento se destruye y un nodo suelto de un documento
   muerto no se puede clonar ni medir.
   ------------------------------------------------------------ */
export async function renderBoardPreview() {
  const key = cacheKey();
  if (cached && key && cached.key === key && cached.markup) {
    return { svg: revive(cached.markup), box: cached.box, viewBox: viewBoxOf(cached.box), css: cached.css };
  }

  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.setAttribute('title', 'vista previa de la protoboard');
  /* Fuera de la vista, pero con tamaño real: la página lo necesita
     para medir y encuadrar. */
  frame.style.cssText = 'position:fixed;left:-10000px;top:0;width:1400px;height:900px;border:0;visibility:hidden';
  frame.src = 'protoboard.html';

  const loaded = new Promise(resolve => {
    frame.addEventListener('load', () => resolve(true), { once: true });
    setTimeout(() => resolve(false), READY_TIMEOUT);
  });

  document.body.appendChild(frame);
  try {
    if (!(await loaded)) return null;
    const doc = frame.contentDocument;
    if (!doc) return null;
    if (!(await waitForBuild(doc, Date.now() + READY_TIMEOUT))) return null;

    const svgEl = doc.getElementById('svg');
    if (!svgEl || !svgEl.getAttribute('viewBox')) return null;
    const box = boardContentBox(svgEl) || parseBox(svgEl.getAttribute('viewBox'));
    const css = collectDocumentCss(doc);
    const markup = svgEl.outerHTML;
    cached = { key, markup, box, css };
    return { svg: revive(markup), box, viewBox: viewBoxOf(box), css };
  } catch (_) {
    return null;
  } finally {
    frame.remove();
  }
}

/* Reconstruye el <svg> dentro del documento del editor a partir del
   marcado guardado. */
function revive(markup) {
  const wrap = document.createElement('div');
  wrap.innerHTML = markup;
  return wrap.firstElementChild;
}

/* El SVG de la protoboard se queda en el documento del iframe, que ya
   no existe; por eso la caché guarda el elemento y aquí se reengancha
   a un documento vivo antes de rasterizar. */
function viewBoxOf(box) {
  return box ? box.x + ' ' + box.y + ' ' + box.width + ' ' + box.height : null;
}

function parseBox(str) {
  const v = String(str || '').trim().split(/[\s,]+/).map(Number);
  if (v.length !== 4 || v.some(n => !isFinite(n))) return null;
  return { x: v[0], y: v[1], width: v[2], height: v[3] };
}

/* Vacía la caché (por si el llamador sabe que el montaje cambió). */
export function clearBoardPreviewCache() { cached = null; }
