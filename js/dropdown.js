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
  }

  btn.addEventListener('click', e => {
    if (e && e.stopPropagation) e.stopPropagation();
    setOpen(!isOpen());
  });
  /* Un clic dentro del panel no debe cerrarlo ni llegar al documento. */
  pop.addEventListener('click', e => { if (e && e.stopPropagation) e.stopPropagation(); });

  if (document.addEventListener) {
    document.addEventListener('click', () => setOpen(false));
    document.addEventListener('keydown', e => { if (e && e.key === 'Escape') setOpen(false); });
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
