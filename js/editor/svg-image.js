/* ============================================================
   SVG → canvas (para el PDF)
   ------------------------------------------------------------
   Las dos vistas del proyecto (el esquema y la protoboard 2D) se
   dibujan como SVG y se visten con CSS EXTERNO (css/editor.css y
   css/protoboard.css). Un SVG cargado como imagen NO ve esas hojas
   de estilo: sin ayuda saldría en negro, sin colores ni grosores.

   Por eso, antes de rasterizar, se clona el SVG y se le mete dentro
   un <style> con las reglas de la página y, como atributo `style`
   del elemento raíz, TODAS las variables CSS ya resueltas (--accent,
   --canvas-bg, --mono…). Con eso el clon se pinta igual que en
   pantalla.

   Las tipografías web no se pueden incrustar sin descargarlas, así
   que el texto cae a las alternativas del sistema que ya declara
   `--mono` y `--sans` (Segoe UI, monospace…). A tamaño de PDF se
   leen perfectamente y el dibujo —que es lo importante— sale igual.
   ============================================================ */

const SVG_NS = 'http://www.w3.org/2000/svg';

/* ------------------------------------------------------------
   Recoge el CSS de un documento: las reglas propias y todas las
   variables ya resueltas.

   Se pide el documento a propósito porque las dos vistas NO viven en
   la misma página: el esquema usa css/editor.css y la protoboard 2D
   usa css/protoboard.css. Al rasterizar cada una hay que inlinear SU
   hoja; si se inlinearan las dos, las clases que comparten nombre
   (`--`, `.comp`, `.ref`…) se pisarían y el dibujo saldría mezclado.
   ------------------------------------------------------------ */
export function collectDocumentCss(doc) {
  const d = doc || document;
  let rules = '';
  const sheets = Array.from(d.styleSheets || []);
  for (const sheet of sheets) {
    let list;
    try { list = sheet.cssRules; } catch (_) { continue; } /* hoja de otro origen (Google Fonts) */
    if (!list) continue;
    for (const rule of Array.from(list)) {
      /* 1 = CSSStyleRule. Se descartan @media, @supports y @font-face. */
      if (rule.type === 1) rules += rule.cssText + '\n';
    }
  }

  let vars = '';
  const view = d.defaultView;
  if (view) {
    const cs = view.getComputedStyle(d.documentElement);
    for (let i = 0; i < cs.length; i++) {
      const name = cs[i];
      if (name && name.charAt(0) === '-' && name.charAt(1) === '-') {
        vars += name + ':' + cs.getPropertyValue(name).trim() + ';';
      }
    }
  }
  return { rules, vars };
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('no se pudo cargar la imagen'));
    img.src = src;
  });
}

/* ------------------------------------------------------------
   svgToCanvas(svgEl, opts)
   ------------------------------------------------------------
   - `viewBox`: recorte a usar. Si no se pasa, se respeta el del SVG.
   - `scale`: píxeles de lienzo por unidad del viewBox. Se pone en el
     ancho/alto del clon ANTES de rasterizar, para que el navegador
     dibuje el vector ya a resolución final y no salga borroso.
   - `background`: color de fondo del lienzo (el del propio lienzo).
   ------------------------------------------------------------ */
export async function svgToCanvas(svgEl, opts = {}) {
  const scale = opts.scale || 2;
  const viewBox = opts.viewBox || svgEl.getAttribute('viewBox');
  if (!viewBox) throw new Error('el SVG no tiene viewBox');

  const vb = viewBox.trim().split(/[\s,]+/).map(Number);
  const [vx, vy, vw, vh] = vb;
  if (!vw || !vh) throw new Error('viewBox inválido');

  const css = opts.css || collectDocumentCss(document);

  const clone = svgEl.cloneNode(true);
  clone.setAttribute('xmlns', SVG_NS);
  clone.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
  if (clone.classList) clone.classList.remove('canvas-zoom-target');

  /* El <style> va primero para que las reglas no pisen los estilos en
     línea de los elementos (que son los que traen los colores de red). */
  const style = document.createElementNS(SVG_NS, 'style');
  style.textContent = ':root{' + css.vars + '}\n' + css.rules;
  clone.insertBefore(style, clone.firstChild);

  clone.setAttribute('style', css.vars);
  clone.setAttribute('width', Math.round(vw * scale));
  clone.setAttribute('height', Math.round(vh * scale));
  clone.setAttribute('viewBox', vx + ' ' + vy + ' ' + vw + ' ' + vh);

  const xml = new XMLSerializer().serializeToString(clone);
  const blobUrl = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }));

  let img;
  try {
    img = await loadImage(blobUrl);
  } finally {
    URL.revokeObjectURL(blobUrl);
  }

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(vw * scale);
  canvas.height = Math.round(vh * scale);
  const ctx = canvas.getContext('2d');
  if (opts.background) {
    ctx.fillStyle = opts.background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/* ------------------------------------------------------------
   Caja real del dibujo (para que el PDF no enseñe el vacío que
   rodea al circuito). Se mide sobre el SVG VIVO, que sí está
   maquetado: `getBBox()` da la caja en unidades del usuario.
   ------------------------------------------------------------ */
export function contentBox(svgEl, selectors, pad = 40) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  selectors.forEach(sel => {
    svgEl.querySelectorAll(sel).forEach(el => {
      if (typeof el.getBBox !== 'function') return;
      let b;
      try { b = el.getBBox(); } catch (_) { return; }
      if (!b || (!b.width && !b.height)) return;
      x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y);
      x1 = Math.max(x1, b.x + b.width); y1 = Math.max(y1, b.y + b.height);
    });
  });
  if (!isFinite(x0)) return null;
  return {
    x: x0 - pad, y: y0 - pad,
    width: (x1 - x0) + pad * 2, height: (y1 - y0) + pad * 2
  };
}

/* Carga un archivo SVG del propio sitio (el logotipo) y lo devuelve
   como imagen lista para `drawImage`. El logotipo trae sus colores
   escritos, así que no necesita el apaño de las variables. */
export async function loadSvgImage(url) {
  const res = await fetch(url, { cache: 'force-cache' });
  if (!res.ok) throw new Error('no se pudo leer ' + url);
  const text = await res.text();
  const blobUrl = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    return await loadImage(blobUrl);
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}
