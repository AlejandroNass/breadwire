/* Ayudas de accesibilidad que se inyectan en la página.
   ------------------------------------------------------------
   Viven aquí y no dentro de una sonda porque ahora las usan dos: `t-a11y`
   (nombres, foco, regiones vivas) y `audit-contrast` (el contraste de los
   trece temas). Copiarlas en cada una era garantizar que un día midieran
   distinto.

   Todo lo que hay dentro corre **en el navegador**: no puede cerrar sobre
   nada de Node, y se serializa tal cual al inyectarse. */

module.exports = function AYUDAS() {
  /* Oculto por ESTILO, sin mirar la caja. Es la distinción que importa: los
   * controles del panel de configuración viven en un `dialog` cerrado
   * (`hidden`), así que su caja mide 0×0, pero **tienen nombre** y hay que
   * medirlo. Mirar la caja los daba todos por anónimos. */
  const ocultoPorEstilo = e => {
    for (let n = e; n && n.nodeType === 1; n = n.parentElement) {
      if (n.getAttribute && n.getAttribute('aria-hidden') === 'true') return true;
      const s = getComputedStyle(n);
      if (s.display === 'none' || s.visibility === 'hidden') return true;
    }
    return false;
  };

  /* Para el NOMBRE sólo cuenta lo que se oculta **en el propio nodo**, no en
   * un ancestro. Un panel cerrado no borra el rótulo de sus botones; en
   * cambio `.sb-t{display:none}` de las pestañas inactivas sí quita ese
   * rótulo, que es justo lo que hay que detectar. */
  const ocultoPropio = n => {
    if (n.getAttribute && n.getAttribute('aria-hidden') === 'true') return true;
    const s = getComputedStyle(n);
    return s.display === 'none' || s.visibility === 'hidden';
  };

  const visible = e => {
    if (ocultoPorEstilo(e)) return false;
    const r = e.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };

  const textoVisible = e => {
    const hijos = [...e.querySelectorAll('*')];
    const c = e.cloneNode(true);
    const todos = [c, ...c.querySelectorAll('*')];
    /* El clon conserva el orden de `querySelectorAll`, así que el índice del
     * original vale en el clon (desplazado uno por la raíz). */
    hijos.forEach((n, i) => { if (ocultoPropio(n) && todos[i + 1]) todos[i + 1].remove(); });
    return (c.textContent || '').replace(/\s+/g, ' ').trim();
  };

  const nombre = e => {
    const lb = e.getAttribute('aria-labelledby');
    if (lb) {
      const t = lb.split(/\s+/).map(id => document.getElementById(id))
        .filter(Boolean).map(n => n.textContent.trim()).join(' ');
      if (t) return t;
    }
    const al = e.getAttribute('aria-label');
    if (al && al.trim()) return al.trim();
    if (e.tagName === 'INPUT' || e.tagName === 'SELECT' || e.tagName === 'TEXTAREA') {
      if (e.id) {
        const l = document.querySelector('label[for="' + CSS.escape(e.id) + '"]');
        if (l && l.textContent.trim()) return l.textContent.trim();
      }
      const env = e.closest('label');
      if (env && env.textContent.trim()) return env.textContent.trim();
      if (e.tagName === 'INPUT' && (e.type === 'button' || e.type === 'submit') && e.value) return e.value;
      if (e.placeholder && e.placeholder.trim()) return e.placeholder.trim();
    }
    if (e.tagName === 'IMG' && e.alt && e.alt.trim()) return e.alt.trim();
    const t = textoVisible(e);
    if (t) return t;
    const ti = e.getAttribute('title');
    if (ti && ti.trim()) return ti.trim();
    return '';
  };

  const interactivos = () => [...document.querySelectorAll(
    'a[href],button,input:not([type=hidden]),select,textarea,[tabindex]:not([tabindex="-1"]),[role=button],[role=tab],[role=link]'
  )].filter(e => !e.closest('[aria-hidden="true"]') && e.tabIndex >= 0
    /* Los `<input type=file>` de los botones «Abrir» están ocultos con
     * `display:none`/`hidden` **en el propio nodo**: no se alcanzan con el
     * tabulador, así que no necesitan nombre. Los del panel de ajustes están
     * ocultos por un ancestro y sí lo necesitan: por eso se mira sólo el
     * nodo. */
    && !ocultoPropio(e));

  const rgb = c => {
    const m = /rgba?\(([^)]+)\)/.exec(c);
    if (!m) return null;
    const p = m[1].split(',').map(x => parseFloat(x));
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };

  /* Fondo REAL detrás del texto: se apilan las capas de fuera a dentro
   * componiendo el alfa. Hacerlo al revés (quedarse con el primer ancestro
   * opaco) da por fondo el blanco de la página en la pastilla oscura del
   * engranaje, que es `rgba(12,10,9,.84)`, y hunde un icono que se lee
   * perfectamente. */
  const fondo = e => {
    const capas = [];
    for (let n = e; n && n.nodeType === 1; n = n.parentElement) {
      const c = rgb(getComputedStyle(n).backgroundColor);
      if (c && c.a > 0) capas.push(c);
      if (c && c.a >= 1) break;
    }
    capas.reverse();
    let acc = { r: 255, g: 255, b: 255 };
    for (const c of capas) {
      acc = { r: c.r * c.a + acc.r * (1 - c.a),
              g: c.g * c.a + acc.g * (1 - c.a),
              b: c.b * c.a + acc.b * (1 - c.a) };
    }
    return { r: Math.round(acc.r), g: Math.round(acc.g), b: Math.round(acc.b), a: 1 };
  };

  const lum = c => {
    const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  };

  const contraste = (a, b) => {
    const l1 = lum(a), l2 = lum(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };

  window.__a11y = { visible, nombre, interactivos, fondo, contraste, rgb };
};
