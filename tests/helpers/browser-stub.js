'use strict';

// Minimal DOM/storage doubles for module integration tests; not a browser renderer.
const vm = require('node:vm');
const { URL: NodeURL, URLSearchParams } = require('node:url');

/* `URL` del navegador para el banco de pruebas: la de Node más los dos
   métodos de objeto que usa la app (`createObjectURL`). Antes sólo había un
   objeto con esos métodos, así que `new URLSearchParams(location.search)`
   —que usa el cargador de ejemplo de `js/editor/main.js`— reventaba la
   suite con «URLSearchParams is not defined». */
class BrowserURL extends NodeURL {}
BrowserURL.createObjectURL = () => 'blob:mock';
BrowserURL.revokeObjectURL = () => {};

/* Temporizadores. Antes eran `()=>1`: el callback NUNCA se ejecutaba. Con eso,
   cualquier trozo de la app que espere un fotograma (`requestAnimationFrame`)
   o un `setTimeout` se quedaba esperando para siempre y la suite se colgaba
   sin decir por qué (pasaba en `modules.test.js` al quitar los rieles).
   Ahora se apoyan en los temporizadores reales de Node, que es lo que hace un
   navegador: el callback llega en el siguiente turno, no en el mismo.
   `BW_STUB_TIMERS=0` devuelve el comportamiento mudo de antes. */
const REAL_TIMERS = process.env.BW_STUB_TIMERS !== '0';
const later = (fn, ms) => (REAL_TIMERS ? setTimeout(fn, ms || 0) : 1);
const cancel = id => { if (REAL_TIMERS) clearTimeout(id); };

/* Un JPEG de verdad, aunque mida 12 bytes: cabecera SOI, un APP0 y el
   EOI. Es lo que `buildPdf` (js/editor/pdf.js) mete tal cual en el PDF y
   lo que `project-format.test.js` ya usa para comprobar el archivo. Hace
   falta que tenga la forma de un JPEG —y no un texto cualquiera— porque
   lo que se prueba después es que el PDF lo incruste como `/DCTDecode`
   sin recomprimir nada. */
const JPEG_MINIMO = Buffer.from([
  0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46, 0x49, 0x46, 0xFF, 0xD9
]).toString('base64');

/* ------------------------------------------------------------
   Contexto 2D que APUNTA lo que le piden
   ------------------------------------------------------------
   El canvas de verdad no existe aquí, pero el dibujo del PDF sí es
   lógica: qué se pinta, en qué orden y con qué color. Un contexto mudo
   dejaría pasar cualquier barbaridad (pintar la marca de agua fuera de
   la hoja, una tarjeta de tamaño negativo, dos páginas idénticas
   encima); uno que apunta permite comprobarlo.

   No dibuja nada: guarda llamadas. `fillRect` y `fillText` también
   apuntan su `fillStyle` en ese momento, no el de después, que es lo
   único que se podría comprobar de un canvas sin píxeles.
   ------------------------------------------------------------ */
function contexto2d(canvas) {
  const llamadas = [];
  const ctx = {
    canvas,
    _llamadas: llamadas,
    fillStyle: '#000000',
    strokeStyle: '#000000',
    lineWidth: 1,
    font: '10px sans-serif',
    textAlign: 'start',
    textBaseline: 'alphabetic'
  };
  const apunta = nombre => (...args) => { llamadas.push({ op: nombre, args }); };
  for (const op of ['beginPath', 'closePath', 'moveTo', 'lineTo', 'arcTo', 'arc',
    'stroke', 'fill', 'save', 'restore', 'translate', 'rotate', 'scale',
    'drawImage', 'setTransform', 'clearRect', 'rect', 'quadraticCurveTo',
    'bezierCurveTo', 'strokeRect', 'clip']) {
    ctx[op] = apunta(op);
  }
  ctx.fillRect = (...args) => { llamadas.push({ op: 'fillRect', args, fillStyle: ctx.fillStyle }); };
  ctx.fillText = (...args) => { llamadas.push({ op: 'fillText', args, fillStyle: ctx.fillStyle, font: ctx.font }); };
  ctx.strokeText = (...args) => { llamadas.push({ op: 'strokeText', args, fillStyle: ctx.strokeStyle, font: ctx.font }); };
  /* Todo texto mide lo mismo por carácter. No hace falta más: lo que se
     comprueba con `measureText` es que el reparto en líneas no pierda
     nada ni se quede en bucle, no el ancho exacto de una tipografía que
     aquí no existe. */
  ctx.measureText = text => ({ width: String(text).length * 6 });
  canvas._contexto2d = ctx;
  return ctx;
}

function environment() {
  const elements = new Map(), storage = new Map(), events = [];

  /* ---------- buscador dentro del marcado ----------
     `innerHTML` es una cadena: no hay árbol. Para que un módulo pueda
     hacer `root.querySelector('.dg-sc-head')` después de escribir su
     marcado —que es lo que hace el navegador y lo que hace la app— se
     buscan las etiquetas de esa cadena y se devuelve un nodo NUEVO por
     hallazgo, con sus clases y atributos ya puestos. No es un analizador
     de HTML: entiende etiquetas, atributos entre comillas y el cierre
     automático de las vacías. Con eso basta para las ventanas de la app,
     y lo que no entiende devuelve `null`/`[]`, como antes. */
  const VACIAS = new Set(['br', 'hr', 'img', 'input', 'meta', 'link', 'source', 'path', 'circle', 'line', 'rect', 'polyline', 'polygon', 'ellipse', 'use', 'stop']);
  function analizar(html) {
    const out = [];
    const re = /<([a-zA-Z][\w-]*)((?:\s+[^<>]*?)?)\/?>/g;
    let m;
    while ((m = re.exec(String(html || '')))) {
      const tag = m[1].toLowerCase();
      const attrs = {};
      const ar = /([\w:-]+)\s*=\s*"([^"]*)"|([\w:-]+)\s*=\s*'([^']*)'/g;
      let a;
      while ((a = ar.exec(m[2] || ''))) {
        attrs[(a[1] || a[3])] = a[2] !== undefined ? a[2] : a[4];
      }
      /* Atributos SIN valor (`data-help-tour`, `disabled`, `selected`): el
         navegador los deja con cadena vacía y `querySelector('[data-x]')`
         casa con ellos. Este doble no los veía, así que un botón escrito
         así no se encontraba nunca y su manejador no se enganchaba. El
         `\s` delante y el `(?=\s|$)` detrás evitan tocar los que sí llevan
         `=`, que ya están recogidos arriba. */
      const sueltos = /\s([\w:-]+)(?=\s|$)/g;
      let s;
      while ((s = sueltos.exec(m[2] || ''))) {
        if (attrs[s[1]] === undefined) attrs[s[1]] = '';
      }
      out.push({ tag, attrs });
      /* El contenido de una etiqueta no vacía también se mira: los
         módulos anidan (un `<div>` dentro de otro) y hay que poder
         encontrarlo. Las vacías ya están cerradas en sí mismas. */
      void VACIAS;
    }
    return out;
  }
  function casa(spec, nodo) {
    const s = spec.trim();
    /* `:scope > .algo`: hijo DIRECTO del nodo desde el que se busca. Es lo
       que usa `splitBodyLayers` para saber si un grupo ya tiene capa de
       cuerpo, y sin entenderlo el doble decía siempre «no» y volvía a
       envolver un grupo ya envuelto. Aquí la profundidad la resuelve
       `buscarEn`, que sabe a qué nodo pertenece cada descendiente; este
       `casa` sólo mira la parte de después del `>`. */
    const hijo = /^:scope\s*>\s*(.+)$/.exec(s);
    const t = hijo ? hijo[1].trim() : s;
    if (hijo) {
      const directo = t.split(/\s+/)[0];
      return casaSimple(directo, nodo);
    }
    return casaSimple(t, nodo);
  }
  function casaSimple(s, nodo) {
    s = s.trim();
    /* Un descendiente no directo: se queda con el último tramo, que es lo
       que el doble sabe identificar. */
    if (/\s/.test(s.replace(/\[[^\]]*\]/g, ''))) s = s.split(/\s+/).pop();
    /* Etiqueta y atributo juntos: `button[data-kind="cancel"]`. Sin esto,
       el selector compuesto no casaba con NADA —ni el regex de más abajo
       lo aceptaba ni el de atributo lo veía entero— y el doble devolvía
       `null`: los diálogos de exportar no encontraban su botón de cerrar,
       y la fuga estaba tapada porque el `?.`/`if` de cada módulo lo
       dejaba pasar en silencio. */
    const compuesto = /^([a-zA-Z][\w-]*)\[([\w:-]+)(?:=(?:"([^"]*)"|'([^']*)'|([^\]"']*)))?\]$/.exec(s);
    if (compuesto) {
      if (nodo.tag !== compuesto[1].toLowerCase()) return false;
      const val = nodo.attrs[compuesto[2]];
      if (val === undefined) return false;
      const esperado = compuesto[3] !== undefined ? compuesto[3] : compuesto[4] !== undefined ? compuesto[4] : compuesto[5];
      return esperado === undefined || String(val) === esperado;
    }
    /* Selector de atributo: `[data-sc]`, `[data-sc="clear"]`. La app usa
       los dos para enganchar los manejadores de las ventanas.
       Las comillas del selector NO son las del atributo: el regex anterior
       exigía que el valor empezara por «"» y éste ya viene sin comillas,
       así que `[data-kind="cancel"]` no casaba con `data-kind="cancel"`.
       El doble devolvía `null`, el módulo no encontraba su botón y lo que
       se rompía era la ventana entera —el botón de cerrar de los diálogos
       de exportar—, sin que ninguna prueba lo dijera. */
    const at = /^\[([\w:-]+)(?:=(?:"([^"]*)"|'([^']*)'|([^\]"']*)))?\]$/.exec(s);
    if (at) {
      const val = nodo.attrs[at[1]];
      if (val === undefined) return false;
      const esperado = at[2] !== undefined ? at[2] : at[3] !== undefined ? at[3] : at[4];
      return esperado === undefined || String(val) === esperado;
    }
    const m = /^([a-zA-Z][\w-]*)?((?:[.#][\w-]+)*)$/.exec(s);
    if (!m) return false;
    const [, tag, resto] = m;
    if (tag && nodo.tag !== tag.toLowerCase()) return false;
    const partes = resto.match(/[.#][\w-]+/g) || [];
    const clases = (nodo.attrs.class || '').split(/\s+/);
    for (const p of partes) {
      if (p[0] === '.' && !clases.includes(p.slice(1))) return false;
      if (p[0] === '#' && nodo.attrs.id !== p.slice(1)) return false;
    }
    return true;
  }
  function nodoDe(desc, dueño) {
    const el = new Element((desc.attrs.id || desc.tag || 'nodo').toString());
    el.tagName = (desc.tag || '').toUpperCase();
    for (const [k, v] of Object.entries(desc.attrs)) el.attributes[k] = v;
    el.className = desc.attrs.class || '';
    /* `dataset` sale de los atributos `data-*`, como en el navegador:
       `data-plt="pause"` es `el.dataset.plt === 'pause'`. Sin esto, un nodo
       nacido del marcado tenía `dataset` vacío y el código que pregunta por
       él —el trazador serie, por ejemplo— no reconocía su propio botón. */
    for (const [k, v] of Object.entries(desc.attrs)) {
      if (!k.startsWith('data-')) continue;
      const camel = k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
      el.dataset[camel] = v;
    }
    if (desc.attrs.id) el.id = desc.attrs.id;
    const clases = (desc.attrs.class || '').split(/\s+/).filter(Boolean);
    for (const c of clases) el.classList.add(c);
    el.innerHTML = '';
    el.parentNode = dueño || null;
    el._stubMarkup = true;
    /* La clave lleva sufijo: si coincidiera con el `id` del atributo,
       pisaría en el mapa el nodo de verdad que creó el módulo —el de la
       tuerca, por ejemplo— y una prueba que luego lo buscara por id
       encontraría este doble sin manejadores, y el clic no haría nada. */
    elements.set(el.id + '@' + (++contadorMarcado), el);
    return el;
  }
  let contadorMarcado = 0;
  /* Cada nodo recuerda qué devolvió para cada selector: el navegador da
     SIEMPRE el mismo nodo para `root.querySelector('.x')`, y de eso
     depende todo — `build()` engancha el manejador al nodo que saca, y una
     prueba que lo busque después tiene que encontrar ESE nodo, no un doble
     nuevo sin manejadores. Sin esta caché, media docena de pruebas leían
     un botón que no hacía nada.
     Y se tira cuando cambia el marcado: si el módulo reescribe
     `bodyEl.innerHTML` con los canales nuevos, el nodo cacheado de antes
     seguiría enseñando los viejos. El navegador también los sustituye. */
  const memoriaSelectores = new WeakMap();
  function marcarSucio(el) {
    const cache = memoriaSelectores.get(el);
    if (cache) cache.clear();
  }
  /* `style` del navegador es una `CSSStyleDeclaration`: se lee y se escribe
     como un objeto normal, pero además tiene `setProperty`, `getPropertyValue`
     y `removeProperty`. Con un `{}` pelado, cualquier módulo que pinte una
     variable CSS desde JavaScript (`sv.style.setProperty('--hue', …)`) revienta
     en la prueba y no en la app. */
  function estilo() {
    const s = {};
    s.setProperty = (k, v) => { s[k] = String(v); };
    s.getPropertyValue = k => (s[k] === undefined ? '' : String(s[k]));
    s.removeProperty = k => { const v = s[k]; delete s[k]; return v === undefined ? '' : String(v); };
    return s;
  }
  /* Descripción de un nodo REAL para el comparador de selectores: lo que
     el navegador mira para casar (`tagName`, clases, atributos y
     `dataset`). */
  const descDe = el => {
    const attrs = { ...(el.attributes || {}), class: el.className || '', id: el.id || '' };
    for (const [k, v] of Object.entries(el.dataset || {})) attrs['data-' + k] = String(v);
    return { tag: String(el.tagName || '').toLowerCase(), attrs };
  };
  /* Busca en el ÁRBOL de nodos colgados con `appendChild`, no en el
     marcado. Hacía falta: `document.querySelector('.bw-help-overlay')`
     tiene que encontrar la ventana que ya está abierta —para no abrir dos—
     y esa ventana no está en ningún `innerHTML`, está colgada del cuerpo.
     Antes devolvía un nodo inventado y la ayuda se abría dos veces. */
  const buscarEnArbol = (nodo, sel) => {
    for (const h of (nodo && nodo._hijos) || []) {
      if (h && h.tagName && casa(sel, descDe(h))) return h;
      const dentro = buscarEnArbol(h, sel);
      if (dentro) return dentro;
    }
    return null;
  };
  function buscarEn(dueño, sel) {
    if (!dueño || typeof dueño !== 'object') return null;
    let cache = memoriaSelectores.get(dueño);
    if (!cache) { cache = new Map(); memoriaSelectores.set(dueño, cache); }
    if (cache.has(sel)) return cache.get(sel);
    let encontrado = null;
    for (const d of analizar(dueño && dueño.innerHTML)) {
      if (casa(sel, d)) { encontrado = nodoDe(d, dueño); break; }
    }
    cache.set(sel, encontrado);
    return encontrado;
  }
  function todosEn(dueño, sel) {
    if (!dueño || typeof dueño !== 'object') return [];
    let cache = memoriaSelectores.get(dueño);
    if (!cache) { cache = new Map(); memoriaSelectores.set(dueño, cache); }
    const clave = 'ALL:' + sel;
    if (cache.has(clave)) return cache.get(clave).slice();
    const fuera = analizar(dueño && dueño.innerHTML)
      .filter(d => casa(sel, d)).map(d => nodoDe(d, dueño));
    cache.set(clave, fuera);
    return fuera.slice();
  }

  class Element {
    constructor(id) {
      this._innerHTML = '';
      /* Los hijos reales del árbol. `innerHTML` describe el marcado
         declarado (lo que lee `querySelector`); `children` es lo que el
         módulo ha colgado con `appendChild`, que es lo que mueve
         `splitBodyLayers`. Son dos vistas distintas, como en el navegador
         antes de que el parser cueza el marcado. */
      this._hijos = [];
      this.parentNode = null;
      /* `innerHTML` con setter: al cambiar el marcado se tira la caché de
         búsquedas, que es lo que haría el navegador al sustituir los
         hijos. */
      Object.defineProperty(this, 'innerHTML', {
        get() { return this._innerHTML; },
        set(v) { this._innerHTML = String(v); marcarSucio(this); },
        enumerable: true, configurable: true
      });
      this.id = id; this.textContent = ''; this.value = '';
      this.checked = false; this.hidden = false; this.disabled = false;
      this.style = estilo(); this.dataset = {}; this.attributes = {};
      this.clientWidth = 960; this.clientHeight = 640;
      this.scrollLeft = 0; this.scrollTop = 0;
      this.viewBox = {baseVal:{x:0,y:0,width:960,height:640}};
      const classes = new Set();
      this.classList = {
        add: (...names) => names.forEach(n=>classes.add(n)),
        remove: (...names) => names.forEach(n=>classes.delete(n)),
        contains: n=>classes.has(n),
        /* `toggle(clase, false)` QUITA la clase y devuelve `false`. Con
           `on ?? !tiene`, un `false` explícito se tomaba por «no se pasa
           fuerza» y se INVERTÍA: el aviso de la app (showToast) apagaba
           la clase justo cuando pedía quitarla, y ninguna prueba podía ver
           el error porque el doble hacía lo contrario que el navegador. */
        toggle: (n, on) => { const next = on === undefined ? !classes.has(n) : !!on; if (next) classes.add(n); else classes.delete(n); return next; }
      };
      this.listeners = [];
    }
    addEventListener(type, fn, options) { this.listeners.push({type,fn});events.push([this.id,type,options]); }
    setAttribute(k,v) { this.attributes[k] = String(v); if(k==='viewBox') { const [x,y,width,height]=String(v).split(' ').map(Number);this.viewBox.baseVal={x,y,width,height}; } }
    getAttribute(k) { return this.attributes[k] ?? null; }
    /* `querySelector` busca DENTRO del marcado del propio nodo, como el
       navegador. Antes devolvía siempre `null`, y eso hacía imposible
       probar cualquier módulo que construye un trozo de interfaz con
       `innerHTML` y luego le engancha manejadores —que es como están
       escritas media docena de ventanas de la app—. Sólo entiende
       selectores simples (etiqueta, `.clase`, `#id`, y la combinación
       `tag.clase`); lo que no sabe, devuelve `null`, que es lo mismo que
       hacía antes. */
    querySelector(sel) { return buscarEnArbol(this, sel) || buscarEn(this, sel); }
    querySelectorAll(sel) { return todosEn(this, sel); }
    /* `closest(sel)` sube desde el propio nodo hasta la raíz y devuelve el
       primero que casa — el propio nodo incluido —, como el navegador.
       Devolvía SIEMPRE `null`, y eso no es «no encontrado»: es una mentira
       que dejaba pasar código roto. `botonHasta()` (js/editor/
       export-project.js) sube por el árbol con `el.closest(sel)` porque el
       clic aterriza en el `<b>` o el `<span>` de la opción y no en el
       botón; con `null` el diálogo no se cerraba nunca y la promesa se
       quedaba sin resolver, que es un cuelgue y no un fallo.

       Los atributos se juntan de los dos sitios donde el navegador los
       tiene: `attributes` (lo que vino en el marcado o puso
       `setAttribute`) y `dataset`, que en un navegador ESCRIBE el atributo
       `data-*` y por eso `closest('[data-kind=json]')` casa con un botón
       al que sólo se le puso `dataset.kind`. */
    closest(sel) {
      const attrs = el => {
        const out = { ...el.attributes, class: el.className || '', id: el.id || '' };
        for (const [k, v] of Object.entries(el.dataset || {})) out['data-' + k] = String(v);
        return out;
      };
      let el = this;
      while (el) {
        if (el.tagName) {
          const desc = { tag: String(el.tagName).toLowerCase(), attrs: attrs(el) };
          if (casa(sel, desc)) return el;
        }
        el = el.parentNode;
      }
      return null;
    }
    /* ---------- árbol de nodos ----------
       El navegador tiene padre e hijos, y hay código de la app que los
       MUEVE: `splitBodyLayers` (js/protoboard/dom.js) reestructura cada
       `[data-comp]` en dos capas moviendo nodos de un grupo a otro. Con
       `appendChild` vacío y sin `children`, `Array.from(g.children)`
       reventaba con «undefined is not iterable» en cuanto el doble supo
       resolver un `querySelector` de verdad — el fallo estaba latente
       desde siempre y sólo salió al arreglar los selectores. */
    get children() { return this._hijos.slice(); }
    get childNodes() { return this._hijos.slice(); }
    get firstChild() { return this._hijos[0] || null; }
    get lastChild() { return this._hijos[this._hijos.length - 1] || null; }
    /* `nextSibling`/`previousSibling` son de la lista de hermanos y la
       exportación los usa para colocar el fondo justo detrás del `<style>`.
       Sin ellos, `insertBefore(rect, undefined)` acaba al final del dibujo y
       el SVG sale con el rectángulo tapando el esquema. */
    get nextSibling() {
      if (!this.parentNode) return null;
      const h = this.parentNode._hijos;
      return h[h.indexOf(this) + 1] || null;
    }
    get previousSibling() {
      if (!this.parentNode) return null;
      const h = this.parentNode._hijos;
      const i = h.indexOf(this);
      return i > 0 ? h[i - 1] : null;
    }
    get firstElementChild() { return this._hijos[0] || null; }
    appendChild(nodo) {
      if (!nodo) return nodo;
      /* `appendChild` MUEVE: si ya tenía padre, primero se desengancha. */
      if (nodo.parentNode && typeof nodo.parentNode.removeChild === 'function') {
        nodo.parentNode.removeChild(nodo);
      }
      this._hijos.push(nodo);
      nodo.parentNode = this;
      marcarSucio(this);
      return nodo;
    }
    insertBefore(nodo, ref) {
      if (!nodo) return nodo;
      const i = this._hijos.indexOf(ref);
      if (i < 0) return this.appendChild(nodo);
      if (nodo.parentNode && typeof nodo.parentNode.removeChild === 'function') {
        nodo.parentNode.removeChild(nodo);
      }
      this._hijos.splice(i, 0, nodo);
      nodo.parentNode = this;
      marcarSucio(this);
      return nodo;
    }
    removeChild(nodo) {
      const i = this._hijos.indexOf(nodo);
      if (i >= 0) this._hijos.splice(i, 1);
      if (nodo) nodo.parentNode = null;
      marcarSucio(this);
      return nodo;
    }
    /* El DOM del navegador tiene `append(...nodos)` además de
       `appendChild`; este doble no lo tenía y cualquier módulo que lo
       usara (js/ask.js) reventaba en las suites lentas, no en las rápidas. */
    append(...nodos) { for (const n of nodos) this.appendChild(n); }
    remove() { if (this.parentNode) this.parentNode.removeChild(this); }
    click() { this.fire('click'); }
    /* Foco y selección: el navegador los tiene y `js/ask.js` los usa al
       abrir un diálogo. Sin ellos, la suite lenta moría al importar un
       esquemático con trabajo pendiente. */
    focus() { this.focused = true; }
    blur() { this.focused = false; }
    select() {}
    fire(type, extra={}) { for(const l of this.listeners) if(l.type===type) l.fn({target:this,preventDefault(){},stopPropagation(){},...extra}); }
    /* Un `<iframe>` del doble no carga ninguna página. `contentDocument`
       devuelve `null` —lo que el navegador da mientras el iframe todavía
       no ha cargado nada— en vez de `undefined`, que es lo que hace el
       doble al no tener la propiedad: el módulo que lo lea tiene que
       poder distinguir «no hay documento» de «no existe la propiedad», y
       `js/editor/board-preview.js` ya se guarda de los dos. Ese `null` es
       también lo que hace que exportar el PDF sin la vista 2D entregue las
       hojas del esquema y la lista, en vez de reventar. */
    get contentDocument() { return null; }
    getBoundingClientRect() { return { left:0, top:0, width:960, height:640 }; }
    /* `cloneNode(true)` es como `js/editor/svg-image.js` saca un SVG aparte
       para rasterizarlo sin tocar el vivo. Sin este método, `svgToCanvas`
       reventaba al clonar y ninguna prueba podía llegar al PDF. Copia lo
       que este doble sabe llevar: marcado, atributos, clases, hijos.
       `querySelector` sobre el clon sigue leyendo el marcado, que es lo
       único que hay. */
    cloneNode() {
      const c = new Element(this.id + ':clon');
      c._innerHTML = this._innerHTML;
      c.id = this.id; c.tagName = this.tagName;
      c.className = this.className;
      c.textContent = this.textContent;
      c.value = this.value;
      c.attributes = { ...this.attributes };
      c.dataset = { ...this.dataset };
      for (const k of Object.keys(this.attributes)) c.attributes[k] = this.attributes[k];
      for (const h of this._hijos) c.appendChild(h.cloneNode(true));
      return c;
    }
    /* El SVG de verdad mide con `getBBox()`. Aquí se mide lo que el nodo
       DECLARA —`<rect x y width height>`, `<circle cx cy r>`, un
       `<g transform>` con sus hijos, o el `viewBox` de un `<svg>`— y no se
       inventa nada: un nodo sin geometría declarada devuelve ceros, y
       `contentBox` (js/editor/svg-image.js) lo descarta igual que
       descartaría cualquier elemento que no supiera medir.

       Fingir una caja constante sería peor: `contentBox` la daría por
       buena y la prueba del PDF mediría un dibujo que no existe. Leer la
       geometría declarada es medir de verdad. */
    getBBox() {
      const n = k => Number(this.attributes[k]);
      const tiene = (...ks) => ks.every(k => this.attributes[k] !== undefined);
      let caja = null;
      if (tiene('x', 'y', 'width', 'height')) {
        caja = { x: n('x'), y: n('y'), width: n('width'), height: n('height') };
      } else if (tiene('cx', 'cy', 'r')) {
        caja = { x: n('cx') - n('r'), y: n('cy') - n('r'), width: n('r') * 2, height: n('r') * 2 };
      } else if (this.viewBox && this.viewBox.baseVal) {
        const v = this.viewBox.baseVal;
        if (v.width || v.height) caja = { x: v.x, y: v.y, width: v.width, height: v.height };
      }
      if (!caja) {
        /* Un `<g>` no tiene caja propia: la de sus hijos. */
        const hijos = this._hijos.map(h => (h && typeof h.getBBox === 'function' ? h.getBBox() : null))
          .filter(b => b && (b.width || b.height));
        if (hijos.length) {
          const x0 = Math.min(...hijos.map(b => b.x));
          const y0 = Math.min(...hijos.map(b => b.y));
          const x1 = Math.max(...hijos.map(b => b.x + b.width));
          const y1 = Math.max(...hijos.map(b => b.y + b.height));
          caja = { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
        }
      }
      return caja || { x: 0, y: 0, width: 0, height: 0 };
    }
    /* `getContext('2d')` devuelve SIEMPRE el mismo objeto para el mismo
       canvas: es lo que dice el estándar y de lo que depende el dibujo del
       PDF. Este doble creaba uno nuevo en cada llamada y, al crearlo,
       pisaba `canvas._contexto2d` (ver `contexto2d`), así que se perdía el
       registro de TODO lo dibujado antes.

       El destrozo se veía justo donde importa: `renderExportPages` pinta la
       marca de agua al final, pidiendo otra vez `c.getContext('2d')` para
       cada hoja. Con el doble viejo, tras ese bucle cada `_llamadas`
       contenía sólo el pie —`breadwire`, `Esquema + montaje en protoboard`
       y `n / total`— y ninguna hoja recordaba su título ni sus cuentas: dos
       hojas distintas se leían como la misma. La prueba del PDF habría
       culpado al producto de un fallo que era del doble. */
    getContext() { return this._contexto2d || contexto2d(this); }
    toDataURL() { return 'data:image/jpeg;base64,' + JPEG_MINIMO; }
    /* `toBlob` existe en todos los navegadores y es lo que usa la exportación
       a PNG. El doble no lo tenía, así que esa rama no se podía recorrer y
       el módulo entero figuraba como no ejecutado. Devuelve un Blob de
       verdad con el tipo pedido: lo único que se comprueba después es que
       llegue al enlace de descarga. */
    toBlob(cb, tipo = 'image/png') {
      later(() => cb(new Blob(['png-de-mentira'], { type: tipo })));
    }
    getScreenCTM() { return { inverse(){return this;} }; }
    createSVGPoint() { return { x:0,y:0,matrixTransform(){return {x:this.x,y:this.y};} }; }
  }
  /* `get('themeGear')` tiene que devolver el nodo que el módulo LLAMÓ así,
     aunque se creara con `createElement('button')` y el `id` se le pusiera
     después (`gear.id = 'themeGear'`). Antes creaba un nodo vacío con esa
     clave y la prueba encontraba un doble sin manejadores: el clic no hacía
     nada y el fallo se leía como un defecto de la app. */
  /* -------------------- la página --------------------
     Dos singletons de verdad, como en el navegador: `<body>` y `<html>`.
     Se crean UNA vez y se registran en `elements` bajo su id, así que
     `get('body')` devuelve el mismo nodo que `document.body`. */
  const CUERPO = new Element('body');
  const RAIZ = new Element('html');
  elements.set('body', CUERPO);
  elements.set('html', RAIZ);
  const get = id => {
    if (elements.has(id)) return elements.get(id);
    for (const el of elements.values()) if (el.id === id) { elements.set(id, el); return el; }
    elements.set(id, new Element(id));
    return elements.get(id);
  };
  /* `createElement(tag)` devuelve un nodo NUEVO cada vez, como el
     navegador. Antes devolvía el mismo por etiqueta, así que los tres
     `<div>` de un panel (el envoltorio, el panel y cada tarjeta) eran el
     MISMO objeto: escribir en uno pisaba a los otros y cualquier prueba
     que leyera `get('div').innerHTML` estaba mirando el último nodo que
     hubiera escrito, no el que creía. Salió a la luz escribiendo
     `tests/theme.test.js`, cuyas comprobaciones del panel daban verde por
     coincidencia de texto. Las búsquedas por id o por selector siguen
     devolviendo el nodo estable de `elements`. */
  let creados = 0;
  const crear = tag => {
    const el = new Element(`${String(tag || 'nodo')}#${++creados}`);
    /* La etiqueta, como el navegador: `createElement('button').tagName` es
       `'BUTTON'`. Sin esto ningún nodo creado tenía etiqueta y
       `closest('button[data-kind]')` no reconocía ni su propio botón —
       `botonHasta()` subía el árbol entero y volvía con las manos vacías,
       así que los diálogos sólo se cerraban por Escape. */
    el.tagName = String(tag || 'nodo').toUpperCase();
    /* Los nodos creados se registran también, para que una prueba pueda
       recorrerlos. Van con una clave que no colisiona con las búsquedas
       por id o por selector. */
    elements.set(el.id, el);
    return el;
  };
  const sandbox = {
    console,
    /* El navegador tiene un tamaño de ventana. Sin él, `place()` cae a su
       respaldo de 1200×800 y una prueba que compruebe «no se sale de la
       pantalla» mide contra una pantalla que no es la del doble. */
    innerWidth: 960, innerHeight: 640,
    devicePixelRatio: 1,
    setTimeout: (fn, ms, ...args) => later(() => fn(...args), ms),
    clearTimeout: cancel,
    setInterval: (fn, ms, ...args) => (REAL_TIMERS ? setInterval(fn, ms, ...args) : 1),
    clearInterval: id => { if (REAL_TIMERS) clearInterval(id); },
    requestAnimationFrame: fn => later(() => fn(Date.now())),
    cancelAnimationFrame: cancel,
    /* `document.body` es UN nodo, no uno nuevo por acceso (`get('body')`
       devolvería uno distinto en cada lectura, porque la clave no coincide
       con el `id` y el buscador lo crea al vuelo): lo que un módulo cuelga
       del cuerpo tiene que poder encontrarlo la prueba después. Con el
       `get('body')` anterior, `chooseFormat` colgaba la ventana de un
       cuerpo y la prueba miraba otro, siempre con cero hijos. */
    /* `document.addEventListener` es imprescindible: así engancha la app el
       teclado de sus ventanas (`Escape` para cerrar). Sin él, `chooseFormat`
       lanzaba «document.addEventListener is not a function» y el aviso de la
       pantalla —«No se pudo generar la exportación»— tapaba el motivo real.
       Lo que se engancha al documento se guarda en el árbol del propio
       `document`, para que `fireDoc` lo pueda disparar. */
    document: (() => {
      const doc = {
        /* Primero el árbol de verdad (lo que está colgado con
           `appendChild`), después el marcado, y sólo si no hay nada se
           inventa un nodo —que es lo que hace que `getElementById` sirva
           para una página que trae el elemento escrito en su HTML—. */
        getElementById: get,
        querySelector: s => buscarEnArbol(CUERPO, s) || buscarEn(CUERPO, s) || get(s),
        querySelectorAll: () => [],
        createElement: n => crear(n), createElementNS: (_, n) => crear(n),
        body: CUERPO, documentElement: get('html'),
        /* Una página sin hojas cargadas tiene la lista vacía, no
           `undefined`: la exportación la recorre con `Array.from` y lo que
           no puede pasar es que reviente. La prueba que necesita hojas las
           pone en esta misma lista. */
        styleSheets: [],
        _listeners: [],
        addEventListener(type, fn) { doc._listeners.push({ type, fn }); },
        removeEventListener(type, fn) {
          const i = doc._listeners.findIndex(l => l.type === type && l.fn === fn);
          if (i >= 0) doc._listeners.splice(i, 1);
        }
      };
      return doc;
    })(),
    localStorage: {getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)},
    getComputedStyle:()=>({paddingLeft:'0',paddingTop:'0'}),
    navigator: { clipboard: {writeText:()=>Promise.resolve()} },
    confirm:()=>true, Blob, URL: BrowserURL, URLSearchParams,
    location: { search: '', hash: '', href: 'http://localhost/', pathname: '/', replace() {}, assign() {} },
    history: { replaceState() {}, pushState() {} },
    FileReader: class { readAsText(file) { this.onload({target:{result:file}}); } },
    addEventListener:(...args)=>get('window').addEventListener(...args)
  };
  sandbox.window = sandbox;
  /* Lo que el navegador trae y la app usa al exportar:
     · `XMLSerializer` — `svgToCanvas` serializa el clon del SVG antes de
       convertirlo en imagen;
     · `Image` — la imagen del blob; aquí carga al instante, que es lo que
       permite que `loadSvgImage` termine;
     · `fetch` — sólo lo usa `loadSvgImage` para el logotipo. Devuelve 404
       para todo, que es el caso REAL de esta prueba (no hay red): así se
       recorre la rama en que el logotipo no está y la marca de agua se
       pinta sin él, que es justo lo que hay que comprobar que no revienta;
     · `atob`/`btoa` y `TextEncoder` — `pdf.js` convierte el JPEG de
       `toDataURL` a bytes y lo escribe con `TextEncoder`.
     `getComputedStyle` tenía sólo dos propiedades fijas y cualquier
     `getPropertyValue('--accent')` daba `undefined`: ahora es una
     `CSSStyleDeclaration` mínima como `style`, con `length` y sus
     variables. Las variables NO se rellenan a propósito —preguntar por
     una que no está tiene que devolver `''` y hacer que salga el valor de
     respaldo del módulo—. */
  sandbox.XMLSerializer = class {
    serializeToString(nodo) {
      const attrs = Object.entries((nodo && nodo.attributes) || {})
        .map(([k, v]) => k + '="' + String(v) + '"').join(' ');
      const tag = ((nodo && nodo.tagName) || 'svg').toLowerCase();
      /* Los hijos se serializan de verdad. Antes sólo se copiaba
         `innerHTML`, que en este doble está vacío para todo lo que se
         construye con `appendChild`, así que el texto de un `<style>`
         dentro del SVG no aparecía y la exportación parecía no llevar sus
         estilos. El navegador recorre el árbol; esto también. */
      const hijos = (nodo && nodo._hijos) || [];
      const interior = hijos.length
        ? hijos.map(h => this.serializeToString(h)).join('')
        : ((nodo && nodo.textContent) || (nodo && nodo._innerHTML) || '');
      return '<' + tag + (attrs ? ' ' + attrs : '') + '>' + interior + '</' + tag + '>';
    }
  };
  sandbox.Image = class {
    constructor() { this.width = 120; this.height = 40; this.onload = null; this.onerror = null; }
    set src(v) { this._src = v; later(() => { if (this.onload) this.onload(); }); }
    get src() { return this._src; }
  };
  sandbox.fetch = () => Promise.resolve({ ok: false, status: 404, text: () => Promise.resolve('') });
  sandbox.atob = s => Buffer.from(String(s), 'base64').toString('latin1');
  sandbox.btoa = s => Buffer.from(String(s), 'latin1').toString('base64');
  sandbox.TextEncoder = TextEncoder;
  sandbox.getComputedStyle = () => {
    const cs = estilo();
    cs.length = 0;
    cs.item = i => null;
    return cs;
  };
  return {context:vm.createContext(sandbox), elements,storage,events,get,
    sandbox, doc: sandbox.document, cuerpo: CUERPO};
}

module.exports = environment;
