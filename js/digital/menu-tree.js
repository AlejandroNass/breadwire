/* ============================================================
   La barra de menús, entrada por entrada
   ------------------------------------------------------------
   Aquí está la lista COMPLETA de los cinco menús: Archivo, Edición,
   Proyecto, Simular y Ayuda. Son **58** entradas (9 + 17 + 15 + 12 + 5).

   Para cada una se dice qué es y en qué estado está aquí:

     'hecho'   la acción existe de verdad en breadwire y se puede pulsar;
     'na'      no aplica a una aplicación web, y se escribe POR QUÉ.

   Los dos estados se cuentan en `menuStats()`, y `tests/menu-tree.test.js`
   vigila que la lista no se haya quedado corta ni se haya inventado nada:
   ids únicos, atajos que no se pisan, motivos escritos para lo que no
   aplica y cada acción «hecho» cableada en el despachador de `app.js`.

   El módulo no sabe de DOM ni de estado: sólo es la tabla. Quien la
   pinta es `menubar.js`, y quien ejecuta las acciones es `app.js`.
   ============================================================ */

/* Menús, en el orden de la barra. `label` es la cadena en español (la
   clave del diccionario). */
export const MENUS = [
  {
    id: 'file', label: 'Archivo',
    items: [
      { id: 'new', label: 'Nuevo', act: 'new', key: 'Ctrl+N', st: 'hecho' },
      { id: 'open', label: 'Abrir', act: 'open', key: 'Ctrl+O', st: 'hecho' },
      { id: 'recent', label: 'Abrir reciente', dyn: 'recent', extra: true, st: 'hecho',
        note: 'Los últimos archivos que se abrieron.' },
      { id: 'save', label: 'Guardar', act: 'save', key: 'Ctrl+S', st: 'hecho' },
      { id: 'saveAs', label: 'Guardar como', act: 'saveAs', key: 'Ctrl+Mayús+S', st: 'hecho' },
      { id: 'exportProject', label: 'Exportar proyecto', act: 'exportProject', st: 'hecho' },
      { id: 'exportImage', label: 'Exportar imagen', act: 'exportImage', st: 'hecho' },
      { id: 'print', label: 'Imprimir', act: 'print', st: 'hecho' },
      { id: 'prefs', label: 'Preferencias', act: 'prefs', st: 'hecho' }
    ]
  },
  {
    id: 'edit', label: 'Edición',
    items: [
      { id: 'undo', label: 'Deshacer', act: 'undo', key: 'Ctrl+Z', st: 'hecho' },
      { id: 'undoHistory', label: 'Historial de deshacer', dyn: 'undoHistory', st: 'hecho' },
      { id: 'redo', label: 'Rehacer', act: 'redo', key: 'Ctrl+Y', st: 'hecho' },
      { id: 'redoHistory', label: 'Historial de rehacer', dyn: 'redoHistory', st: 'hecho' },
      { id: 'clearHistory', label: 'Limpiar historial', act: 'clearHistory', st: 'hecho' },
      { id: 'cut', label: 'Cortar', act: 'cut', key: 'Ctrl+X', st: 'hecho' },
      { id: 'copy', label: 'Copiar', act: 'copy', key: 'Ctrl+C', st: 'hecho' },
      { id: 'paste', label: 'Pegar', act: 'paste', key: 'Ctrl+V', st: 'hecho' },
      { id: 'delete', label: 'Borrar', act: 'delete', key: 'Supr', st: 'hecho' },
      { id: 'duplicate', label: 'Duplicar', act: 'duplicate', key: 'Ctrl+D', st: 'hecho' },
      { id: 'selectAll', label: 'Seleccionar todo', act: 'selectAll', key: 'Ctrl+A', st: 'hecho' },
      { id: 'raise', label: 'Subir un paso', act: 'raise', key: 'Ctrl+↑', st: 'hecho' },
      { id: 'lower', label: 'Bajar un paso', act: 'lower', key: 'Ctrl+↓', st: 'hecho' },
      { id: 'raiseTop', label: 'Al frente', act: 'front', key: 'Ctrl+Mayús+↑', st: 'hecho' },
      { id: 'lowerBottom', label: 'Al fondo', act: 'back', key: 'Ctrl+Mayús+↓', st: 'hecho' },
      { id: 'addControl', label: 'Añadir punto de control', act: 'addControl', st: 'hecho' },
      { id: 'remControl', label: 'Quitar punto de control', act: 'remControl', st: 'hecho' }
    ]
  },
  {
    id: 'project', label: 'Proyecto',
    items: [
      { id: 'addCircuit', label: 'Añadir hoja', act: 'addSheet', st: 'hecho' },
      { id: 'loadLibrary', label: 'Cargar biblioteca', dyn: 'loadLib', st: 'hecho' },
      { id: 'loadBuiltin', label: 'Biblioteca incorporada', dyn: 'loadLib', st: 'hecho' },
      { id: 'unload', label: 'Descargar bibliotecas', act: 'unloadLib', st: 'hecho' },
      { id: 'moveUp', label: 'Subir la hoja', act: 'sheetUp', st: 'hecho' },
      { id: 'moveDown', label: 'Bajar la hoja', act: 'sheetDown', st: 'hecho' },
      { id: 'setAsMain', label: 'Marcar como principal', act: 'setMain', st: 'hecho' },
      { id: 'removeCircuit', label: 'Quitar la hoja', act: 'removeSheet', st: 'hecho' },
      { id: 'revertAppearance', label: 'Revertir la apariencia', act: 'revertArt', st: 'hecho' },
      { id: 'layout', label: 'Editar la disposición', act: 'layout', st: 'hecho' },
      { id: 'appearance', label: 'Editar la apariencia', act: 'appearance', st: 'hecho' },
      { id: 'toggleAppearance', label: 'Alternar disposición y apariencia', act: 'toggleArt', st: 'hecho' },
      { id: 'analyze', label: 'Analizar el circuito', act: 'analyze', st: 'hecho' },
      { id: 'stats', label: 'Estadísticas del circuito', act: 'stats', st: 'hecho' },
      { id: 'options', label: 'Opciones', act: 'options', st: 'hecho' }
    ]
  },
  {
    id: 'simulate', label: 'Simular',
    items: [
      { id: 'run', label: 'Simular', act: 'run', key: 'Ctrl+R', st: 'hecho' },
      { id: 'step', label: 'Paso', act: 'step', key: 'Ctrl+T', st: 'hecho' },
      { id: 'reset', label: 'Reiniciar', act: 'reset', key: 'Ctrl+Mayús+R', st: 'hecho' },
      { id: 'genVhdl', label: 'Generar ficheros de simulación VHDL', act: 'genVhdl', st: 'hecho',
        note: 'Escribe un .vhd con la entidad y la arquitectura del plano. Traduce compuertas, multiplexores, decodificadores, sumadores, restadores, comparadores y las piezas de cableado; lo que no sabe traducir lo dice en el fichero y en el aviso, en vez de callarlo.' },
      { id: 'upState', label: 'Subir un estado', act: 'stateUp', st: 'hecho' },
      { id: 'downState', label: 'Bajar un estado', act: 'stateDown', st: 'hecho' },
      { id: 'tickHalf', label: 'Medio paso', act: 'tickHalf', st: 'hecho' },
      { id: 'tickFull', label: 'Paso completo', act: 'tickFull', st: 'hecho' },
      { id: 'tickEnable', label: 'Reloj activo', act: 'tickEnable', st: 'hecho' },
      { id: 'tickFreq', label: 'Frecuencia del reloj', dyn: 'tickFreq', st: 'hecho' },
      { id: 'log', label: 'Registro', act: 'log', st: 'hecho' },
      { id: 'test', label: 'Probar los vectores', act: 'test', st: 'hecho' }
    ]
  },
  {
    id: 'help', label: 'Ayuda',
    items: [
      { id: 'search', label: 'Buscar una acción', act: 'search', key: 'Ctrl+K', st: 'hecho' },
      { id: 'tutorial', label: 'Tutorial', act: 'tutorial', st: 'hecho' },
      { id: 'guide', label: 'Guía de uso', act: 'guide', st: 'hecho' },
      { id: 'library', label: 'Referencia de la biblioteca', act: 'library', st: 'hecho' },
      { id: 'about', label: 'Acerca de breadwire', act: 'about', st: 'hecho' }
    ]
  }
];

/* Todas las entradas, planas y en orden. */
export function allItems() {
  const out = [];
  for (const menu of MENUS) for (const item of menu.items) out.push({ ...item, menu: menu.id });
  return out;
}

/* Una entrada por su id de breadwire (`new`, `undo`…). */
export function findItem(id) {
  for (const menu of MENUS) for (const item of menu.items) if (item.id === id) return item;
  return null;
}

/* Las cuentas que se enseñan en «Acerca de» y en la documentación. */
export function menuStats() {
  const byMenu = {};
  let hecho = 0;
  let na = 0;
  for (const menu of MENUS) {
    let h = 0;
    let n = 0;
    for (const item of menu.items) {
      if (item.st === 'na') n++;
      else h++;
    }
    byMenu[menu.id] = { total: menu.items.length, hecho: h, na: n };
    hecho += h;
    na += n;
  }
  return { total: hecho + na, hecho, na, byMenu };
}

/* Buscador de acciones: el «Buscar» del menú Ayuda. Devuelve
   las entradas cuyo nombre o atajo encaja, primero las que se pueden
   pulsar. */
export function searchActions(q) {
  const s = String(q || '').trim().toLowerCase();
  const items = allItems();
  if (!s) return items.filter(i => i.st !== 'na');
  const hits = [];
  for (const item of items) {
    const hay = (item.label + ' ' + item.id + ' ' + (item.key || '') + ' ' + item.menu).toLowerCase();
    if (!hay.includes(s)) continue;
    /* La posición del hallazgo decide el orden: «pegar» antes que una
       frase que sólo lo menciona al final. */
    hits.push({ item, at: hay.indexOf(s), na: item.st === 'na' ? 1 : 0 });
  }
  hits.sort((a, b) => a.na - b.na || a.at - b.at);
  return hits.map(h => h.item);
}
