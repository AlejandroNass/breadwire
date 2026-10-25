/* ============================================================
   Menú desplegable compartido (Esquema y Protoboard)
   ------------------------------------------------------------
   Solo se ocupa del armazón: abrir y cerrar con el botón, cerrar al
   hacer clic fuera y con Escape, y mantener al día `aria-expanded` y
   la clase `.open` (que gira el chevron). No sabe nada del contenido:
   cada menú pinta el suyo y puede reaccionar en `onOpen`.

   Marcado esperado, con el contenedor identificable por un selector:
     <div class="dd" id="modPick">
       <button class="tool dd-btn" data-dd-btn aria-expanded="false">…</button>
       <div class="dd-pop" data-dd-pop hidden>…</div>
     </div>

   Lo usan el menú Archivo del esquema (js/editor/file-menu.js) y el
   selector de módulos de las protoboards
   (js/protoboard/module-picker.js), para que los dos se desplieguen
   exactamente igual.
   ============================================================ */

/* Busca una parte del menú con un selector compuesto sobre el
   documento (`"#modPick [data-dd-btn]"`) en vez de con
   `root.querySelector`. Es a propósito: el DOM simulado de los tests
   no resuelve búsquedas con ámbito dentro de un elemento, y así el
   mismo código vale en el navegador y en los tests. */
export function dropdownPart(sel, part) {
  if (typeof document === 'undefined' || typeof document.querySelector !== 'function') return null;
  return document.querySelector(sel + ' ' + part);
}

export function initDropdown(opts) {
  const o = opts || {};
  const sel = o.sel;
  if (!sel) return null;
  const root = (typeof document !== 'undefined' && typeof document.querySelector === 'function')
    ? document.querySelector(sel) : null;
  const btn = dropdownPart(sel, '[data-dd-btn]');
  const pop = dropdownPart(sel, '[data-dd-pop]');
  if (!root || !btn || !pop) return null;

  const isOpen = () => !pop.hidden;

  /* Items del menú que se pueden enfocar ahora mismo. Los de la segunda
     página del menú de tamaño («Personalizada») viven bajo `[hidden]` y no
     cuentan hasta que se despliegan. */
  function itemsMenu() {
    if (typeof pop.querySelectorAll !== 'function') return [];
    return Array.prototype.slice.call(pop.querySelectorAll('[role^="menuitem"]'))
      .filter(e => !e.closest('[hidden]'));
  }

  /* Al abrir, el foco entra en el menú: en la opción marcada si hay una, y
     si no en la primera. Sin esto el botón se queda con el foco y quien usa
     el teclado tiene que tabular a ciegas por dentro de un panel que
     acaba de aparecer. Se llama **después** de `onOpen` porque ese gancho
     es el que construye o repinta los items. */
  function enfocarDentro() {
    const lista = itemsMenu();
    if (!lista.length) return;
    const marcado = lista.filter(e => e.getAttribute('aria-checked') === 'true')[0];
    const destino = marcado || lista[0];
    if (destino && typeof destino.focus === 'function') destino.focus();
  }

  function setOpen(on) {
    const next = !!on;
    pop.hidden = !next;
    root.classList.toggle('open', next);
    /* Aparición animada: se retira y se vuelve a poner la clase para que
       cada apertura reinicie la animación (si se deja puesta, solo se
       anima la primera vez). Ver `bwPopIn` en css/theme.css. */
    if (next && pop.classList) {
      pop.classList.remove('bw-pop-in');
      void pop.offsetWidth;
      pop.classList.add('bw-pop-in');
    }
    if (typeof btn.setAttribute === 'function') btn.setAttribute('aria-expanded', String(next));
    if (next && typeof o.onOpen === 'function') o.onOpen();
    if (next) enfocarDentro();
  }

  btn.addEventListener('click', e => {
    if (e && e.stopPropagation) e.stopPropagation();
    setOpen(!isOpen());
  });
  /* Un clic dentro del panel no debe cerrarlo ni llegar al documento. */
  pop.addEventListener('click', e => { if (e && e.stopPropagation) e.stopPropagation(); });

  /* Teclado del patrón «menú» (WAI-ARIA). Los tres desplegables declaran
     `aria-haspopup` y sus opciones son `menuitem`/`menuitemradio`, así que
     las flechas tienen que recorrerlas. Ojo: si el foco está en un control
     que **no** es una opción (las columnas, −, +, «‹» del submenú), las
     flechas no se tocan, porque ahí ↑/↓ son del propio control. */
  pop.addEventListener('keydown', e => {
    if (!e || !e.key) return;
    if (e.key === 'Tab') { setOpen(false); if (typeof btn.focus === 'function') btn.focus(); return; }
    const lista = itemsMenu();
    if (!lista.length) return;
    const i = lista.indexOf(document.activeElement);
    if (i < 0) return;
    let destino = null;
    if (e.key === 'ArrowDown') destino = lista[(i + 1) % lista.length];
    else if (e.key === 'ArrowUp') destino = lista[(i - 1 + lista.length) % lista.length];
    else if (e.key === 'Home') destino = lista[0];
    else if (e.key === 'End') destino = lista[lista.length - 1];
    if (!destino) return;
    if (e.preventDefault) e.preventDefault();
    destino.focus();
  });

  if (document.addEventListener) {
    document.addEventListener('click', () => setOpen(false));
    /* Escape cierra **y devuelve el foco al botón**. Si no, al cerrarse el
       panel el foco se queda en un nodo que acaba de desaparecer y el
       siguiente Tab vuelve al principio del documento. */
    document.addEventListener('keydown', e => {
      if (e && e.key === 'Escape' && isOpen()) {
        setOpen(false);
        if (typeof btn.focus === 'function') btn.focus();
      }
    });
  }

  setOpen(false);
  return {
    sel, root, btn, pop,
    isOpen,
    open: () => setOpen(true),
    close: () => setOpen(false),
    setOpen
  };
}
