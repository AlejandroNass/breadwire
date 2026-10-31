/* ============================================================
   El proyecto, como UN solo objeto
   ============================================================
   Hasta ahora un proyecto eran catorce claves sueltas de
   `localStorage`, cada una escrita por un módulo distinto. Eso vale
   mientras todo vive en el mismo navegador, pero en cuanto el
   proyecto tiene que viajar —a la nube (plan 01), a un archivo, a un
   chatbot que lo genera (plan 04)— hace falta una sola pieza con
   nombre y apellidos.

   Este módulo NO guarda nada por su cuenta ni pinta nada: lee y
   escribe las claves de siempre. Es la traducción entre «las claves
   de localStorage» y «el proyecto».

   Reglas que se respetan aquí:
   - Las claves locales siguen mandando. La nube sincroniza ENCIMA;
     si no hay cuenta, esto no se usa y la app funciona igual.
   - `format` es la versión del formato del proyecto (no la de cada
     clave, que llevan la suya en `v`). Sube cuando cambia la forma
     del envoltorio; `migrateProject()` se encarga de lo viejo.
   - `applyProject()` deja el navegador EXACTAMENTE como estaba si el
     proyecto se sacó de aquí: escribe lo que trae y, **dentro de su
     propio entorno**, borra lo que no, porque un montaje viejo que
     sobrevive a la apertura de otro proyecto es peor que no abrir
     nada. Lo del OTRO entorno no se toca: abrir un esquema analógico
     no puede borrar el montaje digital que el usuario tenía a medias.
   ============================================================ */

/* «Y esto es lo que hay ahora mismo». El entorno digital no guarda en
   `localStorage` el montaje ni el circuito mientras son la traducción
   automática de la tabla, así que un proyecto recién abierto no tiene
   ni una clave escrita: está entero en memoria y solo el propio
   entorno sabe leerlo. `js/project-events.js` es el registro donde
   cada entorno deja su lector; no importa nada, así que no hay ciclo. */
import { liveProject } from './project-events.js';

export const PROJECT_FORMAT = 1;
export const PROJECT_APP = 'breadwire';
export const PROJECT_EXT = '.breadwire.json';

/* Título y tipo del proyecto abierto. Es lo único que no cabe en las
   claves de contenido: las catorce claves no saben cómo se llama. */
export const LS_PROJECT_META = 'wireboard.project.meta.v1';

/* Las claves de contenido, por entorno. El nombre de la izquierda es
   el que viaja en el JSON (corto, legible); el de la derecha, la
   clave real de localStorage. */
export const ANALOG_KEYS = {
  editor: 'wireboard.v1',
  netlist: 'wireboard.netlist.v1',
  boardConfig: 'wireboard.boardConfig.v1',
  batteryPositions: 'wireboard.batteryPositions.v1',
  sourcePositions: 'wireboard.sourcePositions.v1'
};

export const DIGITAL_KEYS = {
  table: 'wireboard.digital.table.v1',
  circuit: 'wireboard.digital.circuit.v1',
  lab: 'wireboard.digital.lab.v1',
  sheets: 'wireboard.digital.sheets.v1',
  subs: 'wireboard.digital.subs.v1'
};

/* El simulador analógico es de los dos entornos (el 2D lo usa para
   los LEDs y el osciloscopio), así que va fuera de `analog`. */
export const SIM_KEY = 'wireboard.sim.v1';

/* Preferencias que NO son del proyecto: tema, idioma, sonido, tutorial,
   candado, barra de estado. Nunca viajan en el proyecto. */
export const PREFERENCE_KEYS = [
  'wireboard.theme.v1', 'wireboard.lang.v1', 'wireboard.sound.v1',
  'wireboard.tutorial.v1', 'wireboard.locked.v1', 'wireboard.digital.lock.v1',
  'wireboard.statusbarHidden.v1', 'wireboard.editorStatusbarHidden.v1',
  'wireboard.digital.recent.v1',
  /* Las dos que faltaban: la pestaña del panel de diseño y la caja de la
     ventana del osciloscopio. `applyProject` no las toca (sólo escribe las
     claves de contenido), pero esta lista es la que usan las pruebas para
     comprobar que abrir un proyecto no cambia las preferencias: si no
     están, esa comprobación no las mira. */
  'wireboard.design.tab.v1', 'wireboard.digital.scope.v1'
];

function store(opts) {
  const st = (opts && opts.storage) || (typeof localStorage !== 'undefined' ? localStorage : null);
  if (!st || typeof st.getItem !== 'function') {
    throw new Error('project-model necesita un almacén con getItem/setItem');
  }
  return st;
}

function readJson(st, key) {
  let raw;
  try { raw = st.getItem(key); } catch (_) { return undefined; }
  if (raw == null || raw === '') return undefined;
  try { return JSON.parse(raw); } catch (_) { return undefined; }
}

function writeJson(st, key, value) {
  try { st.setItem(key, JSON.stringify(value)); return true; } catch (_) { return false; }
}

function removeKey(st, key) {
  try { st.removeItem(key); return true; } catch (_) { return false; }
}

/* Cuenta lo que hay, sin construir el proyecto: sirve para decidir si
   merece la pena ofrecer «subir lo de este equipo» al entrar. */
export function hasLocalProject(kind, opts) {
  const st = store(opts);
  const keys = kind === 'analog' ? ANALOG_KEYS : DIGITAL_KEYS;
  for (const k of Object.keys(keys)) if (readJson(st, keys[k]) !== undefined) return true;
  return false;
}

export function projectMeta(opts) {
  const st = store(opts);
  const m = readJson(st, LS_PROJECT_META);
  if (!m || typeof m !== 'object') return { title: '', kind: null };
  return {
    title: typeof m.title === 'string' ? m.title : '',
    kind: m.kind === 'analog' || m.kind === 'digital' ? m.kind : null
  };
}

export function setProjectMeta(meta, opts) {
  const st = store(opts);
  const clean = {
    title: String((meta && meta.title) || '').slice(0, 120),
    kind: meta && meta.kind === 'analog' ? 'analog' : 'digital'
  };
  return writeJson(st, LS_PROJECT_META, clean);
}

/* ------------------------------------------------------------
   Sacar el proyecto
   ------------------------------------------------------------
   `kind` dice qué entorno se está mirando. Un proyecto analógico NO
   arrastra el laboratorio digital ni al revés: si se subiera todo
   junto, abrir un esquema analógico en otro equipo traería consigo un
   montaje digital que el usuario no ha pedido.
   ------------------------------------------------------------ */
export function collectProject(kind, opts) {
  const st = store(opts);
  const k = kind === 'analog' ? 'analog' : 'digital';
  const keys = k === 'analog' ? ANALOG_KEYS : DIGITAL_KEYS;
  const meta = projectMeta(opts);

  const project = {
    app: PROJECT_APP,
    format: PROJECT_FORMAT,
    kind: k,
    title: meta.kind === k ? meta.title : '',
    savedAt: new Date().toISOString()
  };

  const body = {};
  let found = 0;
  for (const name of Object.keys(keys)) {
    const v = readJson(st, keys[name]);
    if (v !== undefined) { body[name] = v; found += 1; }
  }

  /* Lo que el entorno tenga SOLO en memoria rellena lo que falte en el
     almacén; lo escrito manda. Pasa sobre todo en digital: allí el
     montaje y el circuito no se guardan mientras son la traducción
     automática de la tabla, así que sin esto un proyecto digital recién
     abierto se exportaría (y se subiría) vacío. */
  const vivo = liveProject(k);
  if (vivo) {
    const w = migrateProject(vivo);
    const extra = (w && w[k]) || {};
    for (const name of Object.keys(keys)) {
      if (body[name] === undefined && extra[name] !== undefined) {
        body[name] = extra[name];
        found += 1;
      }
    }
  }

  project[k] = body;

  /* La versión del patillaje la manda el propio montaje: al abrirlo en
     otro equipo, `readSavedLab()` la compara con la suya y migra. */
  if (k === 'digital') {
    const pinmap = (body.lab && body.lab.pinmap) || (body.circuit && body.circuit.pinmap)
      || (vivo && vivo.pinmap);
    project.digital.pinmap = Number(pinmap) || null;
  }

  const sim = readJson(st, SIM_KEY);
  if (sim !== undefined) project.sim = sim;

  project.empty = found === 0;
  return project;
}

/* ¿Hay algo que merezca la pena llamar proyecto? No es lo mismo que
   `empty`. El editor guarda `{comps: [], wires: []}` en cuanto arranca,
   así que una clave escrita con la lista vacía hace `empty === false`
   aunque no haya nada dibujado. Para decidir si se ofrece «guardar en
   un archivo» o si hay que avisar de que se va a pisar lo abierto, lo
   que cuenta es el contenido. */
export function hasContent(project) {
  if (!project || typeof project !== 'object' || project.empty) return false;
  const kind = project.kind === 'analog' ? 'analog' : 'digital';
  const body = project[kind] || {};
  if (kind === 'analog') {
    const e = body.editor || {};
    return (e.comps || []).length > 0 || (e.wires || []).length > 0;
  }
  const lab = body.lab || {};
  const cir = body.circuit || {};
  const sheets = body.sheets;
  /* Una tabla de verdad ES el proyecto: las plantillas y los retos se
     guardan así, sin montaje ni circuito. Sin esta rama, abrir una
     plantilla de tabla no avisaba de que iba a pisar lo abierto. */
  const table = body.table;
  if (table && Array.isArray(table.cells) && table.cells.length) return true;
  if ((lab.comps || []).length > 0 || (cir.comps || []).length > 0) return true;
  return !!(sheets && typeof sheets === 'object' && Object.keys(sheets).length);
}

/* ------------------------------------------------------------
   Meter el proyecto
   ------------------------------------------------------------
   Devuelve qué claves se escribieron y cuáles se borraron, que es lo
   que necesitan las pruebas y el aviso de la barra de estado.
   ------------------------------------------------------------ */
export function applyProject(project, opts) {
  const st = store(opts);
  const out = { ok: false, error: null, written: [], removed: [] };
  const p = migrateProject(project);
  if (!isProject(p)) {
    out.error = 'El archivo no es un proyecto de breadwire.';
    return out;
  }

  const k = p.kind;
  const keys = k === 'analog' ? ANALOG_KEYS : DIGITAL_KEYS;
  const body = (p[k] && typeof p[k] === 'object') ? p[k] : {};

  for (const name of Object.keys(keys)) {
    const lsKey = keys[name];
    if (body[name] === undefined || body[name] === null) {
      if (removeKey(st, lsKey)) out.removed.push(lsKey);
      continue;
    }
    if (writeJson(st, lsKey, body[name])) out.written.push(lsKey);
  }

  if (p.sim !== undefined && p.sim !== null) {
    /* El simulador es estado compartido con el otro entorno: se escribe
       si el proyecto lo trae, pero no se borra si no lo trae. Abrir un
       proyecto no puede apagar los LEDs de un montaje ajeno. */
    if (writeJson(st, SIM_KEY, p.sim)) out.written.push(SIM_KEY);
  }

  setProjectMeta({ title: p.title, kind: k }, opts);
  out.ok = true;
  return out;
}

/* ------------------------------------------------------------
   Validar y migrar
   ------------------------------------------------------------ */
export function isProject(p) {
  if (!p || typeof p !== 'object') return false;
  if (p.kind !== 'analog' && p.kind !== 'digital') return false;
  const body = p[p.kind];
  if (!body || typeof body !== 'object' || Array.isArray(body)) return false;
  const keys = p.kind === 'analog' ? ANALOG_KEYS : DIGITAL_KEYS;
  /* Al menos una clave conocida: un proyecto vacío no es un proyecto. */
  return Object.keys(keys).some(n => body[n] && typeof body[n] === 'object');
}

/* Los archivos viejos no traían `format` (se guardaban como un volcado
   de las claves). Se reconoce por la forma y se sube al formato 1.

   CUIDADO CON `format`: hay dos cosas distintas con el mismo nombre.
   Aquí es la VERSIÓN del envoltorio y es un número. En el archivo que
   exporta el esquema analógico (`js/editor/export-project.js`) es una
   ETIQUETA de texto, `'wireboard-project'`. Si solo se mirara
   `format === undefined`, un archivo exportado por la propia aplicación
   se colaría como «ya es un proyecto» y después `isProject()` lo
   rechazaría: el usuario vería «esto no es un proyecto de breadwire»
   delante de un archivo suyo. Por eso también cuenta como volcado
   plano cuando `format` es una cadena. */
function esVolcadoPlano(p) {
  return p.format === undefined || typeof p.format === 'string';
}

/* El montaje digital se guarda en `localStorage` con `v` y con la
   versión del patillaje DENTRO (`saveLab()` de `js/digital/app.js`),
   pero el archivo que exporta ese entorno lleva `pinmap` ARRIBA y no
   pone `v`. `applyProject()` escribe esto tal cual en la clave del
   laboratorio, así que hay que devolverlo con la forma que espera
   `readSavedLab()`; si no, al recargar la página el montaje se
   descartaría en silencio (parece que el archivo venía vacío). */
function labParaLaClave(lab, pinmap) {
  if (!lab || typeof lab !== 'object' || Array.isArray(lab)) return lab;
  if (lab.v === 1 && (pinmap == null || lab.pinmap != null)) return lab;
  const out = { ...lab, v: 1 };
  if (out.pinmap == null && pinmap != null) out.pinmap = pinmap;
  return out;
}

function num(v) {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/* Mismo caso con la tabla de verdad: el archivo digital la lleva sin `v`
   (`digitalSnapshot()`), y la clave del almacén la necesita
   (`readSavedTable()` la exige). */
function tablaParaLaClave(tabla) {
  if (!tabla || typeof tabla !== 'object' || Array.isArray(tabla)) return tabla;
  if (tabla.v === 1) return tabla;
  return { ...tabla, v: 1 };
}

/* Un proyecto migrado no puede llevar `savedAt: null` ni un `sim`
   `undefined`: el esquema pide una cadena y un objeto, y un validador
   estricto —el nuestro, sin ir más lejos— rechaza el archivo. Un volcado
   viejo no tiene fecha: se omite la clave, no se pone a null. */
function conOpcionales(base, raw) {
  const out = { ...base };
  if (typeof raw.savedAt === 'string' && raw.savedAt) out.savedAt = raw.savedAt;
  if (raw.sim && typeof raw.sim === 'object') out.sim = raw.sim;
  return out;
}

export function migrateProject(raw) {
  if (!raw || typeof raw !== 'object') return raw;
  const p = raw;
  if (esVolcadoPlano(p)) {
    /* Volcado plano: `{ circuit, lab, sheets… }` o `{ comps, wires }`. */
    if (p.circuit || p.lab || p.sheets || p.subs) {
      const pinmap = num(p.pinmap) || num(p.lab && p.lab.pinmap)
        || num(p.circuit && p.circuit.pinmap) || null;
      return conOpcionales({
        app: PROJECT_APP, format: PROJECT_FORMAT, kind: 'digital',
        title: typeof p.title === 'string' ? p.title : '',
        digital: {
          circuit: p.circuit, lab: labParaLaClave(p.lab, pinmap),
          sheets: p.sheets, subs: p.subs, table: tablaParaLaClave(p.table), pinmap
        }
      }, p);
    }
    if (Array.isArray(p.comps) && Array.isArray(p.wires)) {
      /* El exportador analógico mete además la configuración de la
         protoboard (`board`) y la lista de conexiones (`netlist`), y
         cada una tiene su clave: si se quedaran aquí, abrir el archivo
         cambiaría el tamaño del tablero. `view` (el zoom y el
         desplazamiento) no tiene clave propia: es de la sesión, no del
         proyecto. */
      const analog = { editor: { comps: p.comps, wires: p.wires, uid: p.uid } };
      if (p.netlist && typeof p.netlist === 'object') analog.netlist = p.netlist;
      if (p.board && typeof p.board === 'object') analog.boardConfig = p.board;
      return conOpcionales({
        app: PROJECT_APP, format: PROJECT_FORMAT, kind: 'analog',
        title: typeof p.title === 'string' ? p.title : '',
        analog
      }, p);
    }
  }
  return p;
}

/* ------------------------------------------------------------
   Archivo
   ------------------------------------------------------------ */
export function projectToJson(project, pretty = true) {
  return JSON.stringify(project, null, pretty ? 1 : 0);
}

export function projectFromJson(text) {
  let data;
  try { data = JSON.parse(text); } catch (_) { return { project: null, error: 'El archivo no es JSON válido.' }; }
  const p = migrateProject(data);
  if (!isProject(p)) return { project: null, error: 'El archivo no es un proyecto de breadwire.' };
  return { project: p, error: null };
}

/* Nombre de archivo seguro a partir del título. */
export function projectFileName(title, kind) {
  const base = String(title || '').trim()
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, ' ')
    .slice(0, 60) || (kind === 'analog' ? 'circuito' : 'circuito-digital');
  return base + PROJECT_EXT;
}
