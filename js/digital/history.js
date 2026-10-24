/* ============================================================
   Electrónica digital · deshacer y rehacer
   ------------------------------------------------------------
   El traductor ya tenía historial; el entorno digital no tenía nada:
   se tendían veinte cables, se fallaba en el diecinueve y no había
   vuelta atrás. Esto es la vuelta atrás.

   El modelo es el mismo que el del traductor (`js/editor/history.js`):
   una pila de estados, no de acciones. Cada entrada guarda una foto de
   lo que había ANTES del cambio, así que deshacer es restaurar la foto
   y no invertir una operación que puede no tener inversa (borrar un
   cable no dice cómo volver a tenderlo).

   La foto la pone quien conoce el estado —la aplicación— con
   `capture()`; aquí sólo se apilan, se comparan y se devuelven.

   Cada entrada lleva además su ETIQUETA, que es el nombre de la acción
   que la dejó ahí («cable», «place», «param»…). Con eso se puede hacer
   lo que hace Logisim en Edición: un desplegable con los pasos y
   saltar directamente a uno (`undoSteps` / `redoSteps`), en vez de
   pulsar deshacer nueve veces.
   ============================================================ */

/* `limit` es cuántos pasos se recuerdan. Con ochenta, una sesión de
   trabajo entera cabe; más allá, el primero se cae y el navegador no
   se queda sin memoria por dibujar. */
export function createHistory({ capture, apply, limit = 80 }) {
  let undoStack = [];
  let redoStack = [];
  let current = null;
  let lastLabel = '';
  let lastAt = 0;
  let suspended = 0;

  const now = () => Date.now();

  /* Un cambio nuevo invalida lo que había para rehacer, como en
     cualquier editor. */
  function push(entry) {
    if (!entry) return;
    undoStack.push(entry);
    while (undoStack.length > limit) undoStack.shift();
    redoStack.length = 0;
  }

  /* Primer estado: se toma sin apilar nada. */
  function reset() {
    undoStack = [];
    redoStack = [];
    current = capture();
    if (current && !current.label) current.label = '';
    lastLabel = '';
    lastAt = 0;
  }

  /* Se llama DESPUÉS de cada cambio. Si el estado no ha cambiado de
     verdad (un clic que no movió nada), no se apila nada.
     `label` sirve para fundir los cambios seguidos de la misma clase:
     arrastrar un integrado genera decenas de estados y deshacerlos uno
     a uno sería una tortura. La etiqueta viaja con la entrada porque
     es lo que se enseña en el desplegable del historial. */
  function commit(label = '') {
    if (suspended) return false;
    const next = capture();
    if (!next) return false;
    if (current && next.sig === current.sig) return false;
    next.label = label;
    const t = now();
    const coalesce = label && label === lastLabel && (t - lastAt) < 700 && undoStack.length;
    if (coalesce) {
      /* Se actualiza la foto actual sin apilar otra: la pila sigue
         teniendo el estado de antes de empezar el gesto. */
      current = next;
      redoStack.length = 0;
    } else {
      /* La entrada que se apila es el estado ANTERIOR, y su etiqueta es
         la de la acción que se acaba de aplicar: es la frase que tiene
         que salir en «Deshacer …». */
      push({ ...current, label });
      current = next;
    }
    lastLabel = label;
    lastAt = t;
    return true;
  }

  function undo() {
    if (!undoStack.length) return false;
    const prev = undoStack.pop();
    redoStack.push({ ...current, label: prev.label });
    current = prev;
    lastLabel = '';
    apply(prev.data);
    return true;
  }

  function redo() {
    if (!redoStack.length) return false;
    const next = redoStack.pop();
    undoStack.push({ ...current, label: next.label });
    current = next;
    lastLabel = '';
    apply(next.data);
    return true;
  }

  /* Deshacer `n` pasos de golpe: es lo que hace el desplegable del
     historial al elegir un paso antiguo. Va uno a uno a propósito, para
     que cada foto se aplique igual que con Ctrl+Z y no haya un segundo
     camino que pueda desincronizarse. */
  function undoSteps(n) {
    let done = 0;
    const times = Math.max(0, Math.min(Number(n) || 0, undoStack.length));
    for (let i = 0; i < times; i++) if (undo()) done++;
    return done;
  }

  function redoSteps(n) {
    let done = 0;
    const times = Math.max(0, Math.min(Number(n) || 0, redoStack.length));
    for (let i = 0; i < times; i++) if (redo()) done++;
    return done;
  }

  /* Tirar el historial sin tocar el circuito: lo que hay ahora pasa a ser
     el primer estado y no se puede volver atrás. */
  function clear() {
    undoStack = [];
    redoStack = [];
    current = capture();
    if (current && !current.label) current.label = '';
    lastLabel = '';
    lastAt = 0;
    return true;
  }

  /* Las etiquetas, de la más antigua a la más reciente. `undo` es lo que
     se puede deshacer (la última es la más cercana) y `redo` lo que se
     puede rehacer. Se devuelve una copia: quien la lea para pintar un
     menú no puede quedarse con la pila viva. */
  function entries() {
    return {
      undo: undoStack.map(e => e.label || ''),
      redo: redoStack.map(e => e.label || ''),
      current: current ? (current.label || '') : ''
    };
  }

  /* Ejecuta algo sin que se apunte (cargar al arrancar, por ejemplo). */
  function silently(fn) {
    suspended++;
    try { return fn(); } finally { suspended--; }
  }

  return {
    reset,
    commit,
    undo,
    redo,
    undoSteps,
    redoSteps,
    clear,
    entries,
    silently,
    canUndo: () => undoStack.length > 0,
    canRedo: () => redoStack.length > 0,
    depth: () => ({ undo: undoStack.length, redo: redoStack.length })
  };
}
