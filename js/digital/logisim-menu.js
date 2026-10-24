/* ============================================================
   Paridad con los menús de Logisim, entrada por entrada
   ------------------------------------------------------------
   Aquí está la lista COMPLETA de los menús de Logisim-evolution
   (jar 5.0.0 del repo), leída de `gui/menu/Menu{File,Edit,Project,
   Simulate,Help}.java`: cada `S.get("…")` de esos ficheros es una
   entrada, y ninguna se deja fuera. Son **69** (13 + 17 + 19 + 14 + 6);
   el «68» que decían los papeles era una suma mal hecha.

   Para cada una se dice qué es y en qué estado está aquí:

     'hecho'   la acción existe de verdad en breadwire y se puede pulsar;
     'na'      no aplica a una aplicación web, y se escribe POR QUÉ.

   Los dos estados se cuentan en `menuStats()`, y `tests/logisim-menus.test.js`
   vuelve a leer el Java —el del repo y el descompilado— para comprobar
   que esta lista no se ha quedado corta ni se ha inventado nada: si
   Logisim añade una entrada, el test falla hasta que se cuente aquí.

   Hay `S.get` que NO son entradas de menú y el test los conoce por su
   nombre, con el motivo: los textos de los diálogos, los renglones
   deshabilitados de los historiales y las dos formas de escribir una
   frecuencia (Hz y kHz), que son el formato de la fila del submenú, no
   dos acciones.

   El módulo no sabe de DOM ni de estado: sólo es la tabla. Quien la
   pinta es `menubar.js`, y quien ejecuta las acciones es `app.js`.
   ============================================================ */

/* Menús, en el orden de la barra de Logisim. `label` es la cadena en
   español (la clave del diccionario); `logisim` es la clave del `.java`
   de la que sale, para poder cotejarla. */
export const MENUS = [
  {
    id: 'file', label: 'Archivo', logisim: 'fileMenu',
    items: [
      { id: 'new', logisim: 'fileNewItem', label: 'Nuevo', act: 'new', key: 'Ctrl+N', st: 'hecho' },
      { id: 'merge', logisim: 'fileMergeItem', label: 'Fusionar dos .circ', act: 'merge', key: 'Ctrl+M', st: 'hecho' },
      { id: 'open', logisim: 'fileOpenItem', label: 'Abrir', act: 'open', key: 'Ctrl+O', st: 'hecho' },
      { id: 'recent', logisim: 'fileOpenRecentItem', label: 'Abrir reciente', dyn: 'recent', extra: true, st: 'hecho',
        note: 'En Logisim es la clase OpenRecent, con su clave en OpenRecent.java; aquí, los últimos archivos que se abrieron.' },
      { id: 'close', logisim: 'fileCloseItem', label: 'Cerrar', key: 'Ctrl+Mayús+W', st: 'na',
        why: 'No hay ventanas que cerrar: la pestaña la cierra el navegador.' },
      { id: 'save', logisim: 'fileSaveItem', label: 'Guardar', act: 'save', key: 'Ctrl+S', st: 'hecho' },
      { id: 'saveAs', logisim: 'fileSaveAsItem', label: 'Guardar como', act: 'saveAs', key: 'Ctrl+Mayús+S', st: 'hecho' },
      { id: 'exportProject', logisim: 'fileExportProject', label: 'Exportar proyecto', act: 'exportProject', st: 'hecho' },
      { id: 'extractRun', logisim: 'fileExtractRunProject', label: 'Extraer y ejecutar el proyecto', st: 'na',
        why: 'Extraer un proyecto ejecutable produce un .jar de Java: no hay nada que ejecutar en el navegador.' },
      { id: 'exportImage', logisim: 'fileExportImageItem', label: 'Exportar imagen', act: 'exportImage', st: 'hecho' },
      { id: 'print', logisim: 'filePrintItem', label: 'Imprimir', act: 'print', st: 'hecho' },
      { id: 'prefs', logisim: 'filePreferencesItem', label: 'Preferencias', act: 'prefs', st: 'hecho' },
      { id: 'quit', logisim: 'fileQuitItem', label: 'Salir', key: 'Ctrl+Q', st: 'na',
        why: 'Una página web no se cierra desde dentro.' }
    ]
  },
  {
    id: 'edit', label: 'Edición', logisim: 'editMenu',
    items: [
      { id: 'undo', logisim: 'editUndoItem', label: 'Deshacer', act: 'undo', key: 'Ctrl+Z', st: 'hecho' },
      { id: 'undoHistory', logisim: 'editUndoHistoryMenu', label: 'Historial de deshacer', dyn: 'undoHistory', st: 'hecho' },
      { id: 'redo', logisim: 'editRedoItem', label: 'Rehacer', act: 'redo', key: 'Ctrl+Y', st: 'hecho' },
      { id: 'redoHistory', logisim: 'editRedoHistoryMenu', label: 'Historial de rehacer', dyn: 'redoHistory', st: 'hecho' },
      { id: 'clearHistory', logisim: 'editClearHistoryAction', label: 'Limpiar historial', act: 'clearHistory', st: 'hecho' },
      { id: 'cut', logisim: 'editCutItem', label: 'Cortar', act: 'cut', key: 'Ctrl+X', st: 'hecho' },
      { id: 'copy', logisim: 'editCopyItem', label: 'Copiar', act: 'copy', key: 'Ctrl+C', st: 'hecho' },
      { id: 'paste', logisim: 'editPasteItem', label: 'Pegar', act: 'paste', key: 'Ctrl+V', st: 'hecho' },
      { id: 'delete', logisim: 'editClearItem', label: 'Borrar', act: 'delete', key: 'Supr', st: 'hecho' },
      { id: 'duplicate', logisim: 'editDuplicateItem', label: 'Duplicar', act: 'duplicate', key: 'Ctrl+D', st: 'hecho' },
      { id: 'selectAll', logisim: 'editSelectAllItem', label: 'Seleccionar todo', act: 'selectAll', key: 'Ctrl+A', st: 'hecho' },
      { id: 'raise', logisim: 'editRaiseItem', label: 'Subir un paso', act: 'raise', key: 'Ctrl+↑', st: 'hecho' },
      { id: 'lower', logisim: 'editLowerItem', label: 'Bajar un paso', act: 'lower', key: 'Ctrl+↓', st: 'hecho' },
      { id: 'raiseTop', logisim: 'editRaiseTopItem', label: 'Al frente', act: 'front', key: 'Ctrl+Mayús+↑', st: 'hecho' },
      { id: 'lowerBottom', logisim: 'editLowerBottomItem', label: 'Al fondo', act: 'back', key: 'Ctrl+Mayús+↓', st: 'hecho' },
      { id: 'addControl', logisim: 'editAddControlItem', label: 'Añadir punto de control', act: 'addControl', st: 'hecho' },
      { id: 'remControl', logisim: 'editRemoveControlItem', label: 'Quitar punto de control', act: 'remControl', st: 'hecho' }
    ]
  },
  {
    id: 'project', label: 'Proyecto', logisim: 'projectMenu',
    items: [
      { id: 'addCircuit', logisim: 'projectAddCircuitItem', label: 'Añadir hoja', act: 'addSheet', st: 'hecho' },
      { id: 'addVhdl', logisim: 'projectAddVhdlItem', label: 'Añadir VHDL', st: 'na',
        why: 'VHDL es para programar una FPGA; breadwire monta en una protoboard.' },
      { id: 'importVhdl', logisim: 'projectImportVhdlItem', label: 'Importar VHDL', st: 'na',
        why: 'Ídem: no hay FPGA ni simulación VHDL.' },
      { id: 'loadLibrary', logisim: 'projectLoadLibraryItem', label: 'Cargar biblioteca', dyn: 'loadLib', st: 'hecho' },
      { id: 'loadBuiltin', logisim: 'projectLoadBuiltinItem', label: 'Biblioteca incorporada', dyn: 'loadLib', st: 'hecho' },
      { id: 'loadLogisim', logisim: 'projectLoadLogisimItem', label: 'Biblioteca de Logisim', st: 'na',
        why: 'Cargar una biblioteca de Logisim es leer su .jar con clases Java compiladas.' },
      { id: 'loadJar', logisim: 'projectLoadJarItem', label: 'Biblioteca .jar', st: 'na',
        why: 'Un .jar de Java no se puede ejecutar en el navegador.' },
      { id: 'unload', logisim: 'projectUnloadLibrariesItem', label: 'Descargar bibliotecas', act: 'unloadLib', st: 'hecho' },
      { id: 'moveUp', logisim: 'projectMoveCircuitUpItem', label: 'Subir la hoja', act: 'sheetUp', st: 'hecho' },
      { id: 'moveDown', logisim: 'projectMoveCircuitDownItem', label: 'Bajar la hoja', act: 'sheetDown', st: 'hecho' },
      { id: 'setAsMain', logisim: 'projectSetAsMainItem', label: 'Marcar como principal', act: 'setMain', st: 'hecho' },
      { id: 'removeCircuit', logisim: 'projectRemoveCircuitItem', label: 'Quitar la hoja', act: 'removeSheet', st: 'hecho' },
      { id: 'revertAppearance', logisim: 'projectRevertAppearanceItem', label: 'Revertir la apariencia', act: 'revertArt', st: 'hecho' },
      { id: 'layout', logisim: 'projectEditCircuitLayoutItem', label: 'Editar la disposición', act: 'layout', st: 'hecho' },
      { id: 'appearance', logisim: 'projectEditCircuitAppearanceItem', label: 'Editar la apariencia', act: 'appearance', st: 'hecho' },
      { id: 'toggleAppearance', logisim: 'projectToggleCircuitAppearanceItem', label: 'Alternar disposición y apariencia', act: 'toggleArt', st: 'hecho' },
      { id: 'analyze', logisim: 'projectAnalyzeCircuitItem', label: 'Analizar el circuito', act: 'analyze', st: 'hecho' },
      { id: 'stats', logisim: 'projectGetCircuitStatisticsItem', label: 'Estadísticas del circuito', act: 'stats', st: 'hecho' },
      { id: 'options', logisim: 'projectOptionsItem', label: 'Opciones', act: 'options', st: 'hecho' }
    ]
  },
  {
    id: 'simulate', label: 'Simular', logisim: 'simulateMenu',
    items: [
      { id: 'run', logisim: 'simulateRunItem', label: 'Simular', act: 'run', key: 'Ctrl+R', st: 'hecho' },
      { id: 'step', logisim: 'simulateStepItem', label: 'Paso', act: 'step', key: 'Ctrl+T', st: 'hecho' },
      { id: 'reset', logisim: 'simulateResetItem', label: 'Reiniciar', act: 'reset', key: 'Ctrl+Mayús+R', st: 'hecho' },
      { id: 'vhdlEnable', logisim: 'simulateVhdlEnableItem', label: 'Habilitar la simulación VHDL', st: 'na',
        why: 'No hay VHDL que simular.' },
      { id: 'genVhdl', logisim: 'simulateGenVhdlFilesItem', label: 'Generar ficheros de simulación VHDL', act: 'genVhdl', st: 'hecho',
        note: 'Escribe un .vhd con la entidad y la arquitectura del plano. Traduce compuertas, multiplexores, decodificadores, sumadores, restadores, comparadores y las piezas de cableado; lo que no sabe traducir lo dice en el fichero y en el aviso, en vez de callarlo.' },
      { id: 'upState', logisim: 'simulateUpStateMenu', label: 'Subir un estado', act: 'stateUp', st: 'hecho' },
      { id: 'downState', logisim: 'simulateDownStateMenu', label: 'Bajar un estado', act: 'stateDown', st: 'hecho' },
      { id: 'tickHalf', logisim: 'simulateTickHalfItem', label: 'Medio paso', act: 'tickHalf', st: 'hecho' },
      { id: 'tickFull', logisim: 'simulateTickFullItem', label: 'Paso completo', act: 'tickFull', st: 'hecho' },
      { id: 'tickEnable', logisim: 'simulateTickItem', label: 'Reloj activo', act: 'tickEnable', st: 'hecho' },
      { id: 'tickFreq', logisim: 'simulateTickFreqMenu', label: 'Frecuencia del reloj', dyn: 'tickFreq', st: 'hecho' },
      { id: 'log', logisim: 'simulateLogItem', label: 'Registro', act: 'log', st: 'hecho' },
      { id: 'test', logisim: 'simulateTestItem', label: 'Probar los vectores', act: 'test', st: 'hecho' },
      { id: 'assembly', logisim: 'simulateAssemblyViewer', label: 'Visor de ensamblador', st: 'na',
        why: 'El visor de ensamblador es del procesador que se carga en la FPGA de Logisim.' }
    ]
  },
  {
    id: 'help', label: 'Ayuda', logisim: 'helpMenu',
    items: [
      { id: 'search', logisim: 'helpSearchItem', label: 'Buscar una acción', act: 'search', key: 'Ctrl+K', st: 'hecho' },
      { id: 'tutorial', logisim: 'helpTutorialItem', label: 'Tutorial', act: 'tutorial', st: 'hecho' },
      { id: 'guide', logisim: 'helpGuideItem', label: 'Guía de uso', act: 'guide', st: 'hecho' },
      { id: 'library', logisim: 'helpLibraryItem', label: 'Referencia de la biblioteca', act: 'library', st: 'hecho' },
      { id: 'about', logisim: 'helpAboutItem', label: 'Acerca de breadwire', act: 'about', st: 'hecho' },
      { id: 'www', logisim: 'helpProjectWebsite', label: 'Sitio del proyecto', st: 'na',
        why: 'breadwire no tiene sitio publicado: se abre con `node tools/serve.js` desde la carpeta.' }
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

/* Buscador de acciones: el «Buscar» del menú Ayuda de Logisim. Devuelve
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
