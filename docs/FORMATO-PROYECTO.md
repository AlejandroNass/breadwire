# Formato del proyecto de breadwire

**25 oct 2026** (retocado el 27). Lo que hay guardado en el navegador, quién lo
escribe y cómo viaja cuando el proyecto sale de aquí (a un archivo
`.breadwire.json`, a la nube de Supabase o a lo que genere el asistente).

Lo implementa **`js/project-model.js`**; lo comprueban
`tests/project-model.test.js` (13) y `tools/t-account.cjs`.

---

## 1 · Dos capas

```
localStorage  ──collectProject()──▶  proyecto  ──▶  JSON / fila en Postgres
     ▲                                   │
     └──────────applyProject()───────────┘
```

- **Las claves de `localStorage` son la verdad local.** La app nunca
  necesita la nube: si no hay cuenta, esto ni se usa.
- **El proyecto es un envoltorio** con nombre, tipo y versión. Nombra las
  claves por su nombre corto (`circuit`, `lab`, `editor`…), no por la clave
  real de `localStorage`: así renombrar una clave no rompe archivos viejos.

## 2 · El envoltorio (formato 1)

```json
{
  "app": "breadwire",
  "format": 1,
  "kind": "digital",
  "title": "Contador de 4 bits",
  "savedAt": "2026-10-25T15:04:05.123Z",
  "digital": {
    "table":    { "v": 1, "nVars": 3, "nOuts": 1, "impl": "sop",
                  "cells": [[0], [1], [0], [1], [0], [1], [1], [1]],
                  "exprs": ["B·C + A·C + A·B"] },
    "circuit":  { "v": 1, "pinmap": 2, "seq": 7, "comps": [], "wires": [] },
    "lab":      { "v": 1, "pinmap": 2, "comps": [], "wires": [], "buses": [],
                  "counters": {}, "seq": 3 },
    "sheets":   { "hoja1": { "circuit": { "comps": [], "wires": [] } } },
    "subs":     { "suma":  { "circuit": { "comps": [], "wires": [] } } },
    "pinmap": 2
  },
  "sim": { "v": 1, "leds": {}, "el": {} }
}
```

Para un proyecto analógico, en vez de `digital` va `analog`:

```json
{
  "format": 1, "kind": "analog", "title": "Divisor de tensión",
  "analog": {
    "editor":            { "comps": [], "wires": [], "uid": 12 },
    "netlist":           { "components": [], "nets": {} },
    "boardConfig":       { "cols": 63, "rails": true },
    "batteryPositions":  { "bat1": { "x": 10, "y": 20 } },
    "sourcePositions":   { "src1": { "x": 1, "y": 2 } }
  },
  "sim": { "v": 1 }
}
```

Reglas del envoltorio:

| Campo | Qué es |
| --- | --- |
| `app` | Siempre `breadwire`. Sirve para rechazar un JSON de otra cosa |
| `format` | Versión del **envoltorio**. Hoy `1`. Sube cuando cambia la forma, no cuando cambia una clave |
| `kind` | `analog` o `digital`. Decide qué bloque se lee |
| `title` | Hasta 120 caracteres. Vive en `wireboard.project.meta.v1` |
| `savedAt` | ISO 8601 del momento de sacarlo |
| `empty` | Sólo en memoria: `true` si no había nada que sacar. **No se guarda** |

`isProject(p)` exige `kind` válido y **al menos una clave conocida** en su
bloque: un envoltorio sin contenido no es un proyecto y se rechaza sin
tocar nada.

## 3 · Qué viaja y qué no

**Viaja** (contenido del proyecto):

| Nombre | Clave real | Lo escribe | Lo lee |
| --- | --- | --- | --- |
| `editor` | `wireboard.v1` | `js/editor/persistence.js` (`save()`) | `load()` al arrancar |
| `netlist` | `wireboard.netlist.v1` | el mismo `save()` | `protoboard.html`, `protoboard3d.html` |
| `boardConfig` | `wireboard.boardConfig.v1` | `js/protoboard/configuration.js` | `persistence.js` (restaurar), `export-project.js` |
| `batteryPositions` | `wireboard.batteryPositions.v1` | `js/protoboard/persistence.js` | 2D, 3D y `export-project.js` |
| `sourcePositions` | `wireboard.sourcePositions.v1` | vista 3D | 3D y `export-project.js` |
| `table` | `wireboard.digital.table.v1` | `js/digital/app.js` (`saveTable`, desde `recalc()`) | `readSavedTable()` al arrancar |
| `circuit` | `wireboard.digital.circuit.v1` | `js/digital/app.js` (`saveCircuit`) | `readSavedCircuit()` |
| `lab` | `wireboard.digital.lab.v1` | `saveLab()` | `readSavedLab()` |
| `sheets` | `wireboard.digital.sheets.v1` | `saveSheets()` | al abrir hojas |
| `subs` | `wireboard.digital.subs.v1` | guardado de subcircuitos | al abrir subcircuitos |
| `sim` | `wireboard.sim.v1` | `js/sim/store.js` | simulador analógico y 2D |

**No viaja nunca** (preferencias del equipo, en `PREFERENCE_KEYS`):

`wireboard.theme.v1`, `wireboard.lang.v1`, `wireboard.sound.v1`,
`wireboard.tutorial.v1`, `wireboard.locked.v1`,
`wireboard.digital.lock.v1`, `wireboard.statusbarHidden.v1`,
`wireboard.editorStatusbarHidden.v1`, `wireboard.digital.recent.v1`.

Motivo: abrir un proyecto en otro equipo no puede cambiarle el tema ni el
idioma a quien lo abre, y el «reciente» es una lista de archivos de *este*
disco.

## 4 · Abrir un proyecto: qué se escribe y qué se borra

`applyProject(p)` escribe las claves del bloque que trae el proyecto y
**borra las del mismo entorno que el proyecto no trae**: si un proyecto
digital lleva `lab` pero no `sheets`, las hojas viejas se van. Un montaje
viejo sobreviviendo a la apertura de otro proyecto es peor que no abrir
nada.

Lo que **no** se toca:

- **El otro entorno.** Abrir un esquema analógico no borra el montaje
  digital a medias: son dos trabajos distintos del mismo usuario.
- **El simulador (`wireboard.sim.v1`)**, si el proyecto no lo trae. Se
  escribe cuando viene; no se borra cuando falta.
- **Las preferencias.**

## 5 · Versiones y migraciones

Hay dos numeraciones y no hay que confundirlas:

| Nivel | Dónde | Quién migra |
| --- | --- | --- |
| Envoltorio | `format` | `migrateProject(p)` en `js/project-model.js` |
| Cada clave | `v` (dentro de la clave) | `migrateLabData` / `migrateCircuitData` (`js/digital/lab/pinmap.js`) al cargar |

`migrateProject()` reconoce los volcados anteriores al formato 1:

- `{ circuit, lab, sheets, subs }` → proyecto `digital`;
- `{ comps, wires, uid }` → proyecto `analog`.

**Cuidado con `format`, que significa dos cosas.** En este envoltorio es la
versión (un número). En el archivo que exporta el esquema analógico
(`projectData()` de `js/editor/export-project.js`) es una **etiqueta de
texto**, `'wireboard-project'`. Por eso un `format` que sea cadena también
cuenta como volcado plano: si no, un archivo exportado por la propia
aplicación se rechazaba como «no es un proyecto».

**Y cuidado con la forma de cada clave.** Los archivos que escribe la
aplicación no llevan `v` en el montaje ni en la tabla, y el `pinmap` del
montaje viaja **arriba**, no dentro; las claves del almacén sí lo exigen
(`readSavedLab()` rechaza lo que no traiga `v === 1`). `migrateProject()` lo
normaliza (`labParaLaClave`, `tablaParaLaClave`): sin eso, abrir un archivo
digital perdía el montaje y el patillaje en silencio.

## 5 bis · Los tres archivos que la aplicación sabe escribir

`projectFromJson(texto)` acepta los tres, así que quien abre un archivo no
tiene que saber de qué tipo es:

| Archivo | Lo escribe | `kind` | Particularidad |
| --- | --- | --- | --- |
| `.breadwire.json` | el engranaje (grupo «Proyecto») y la nube | el del entorno | `format: 1` |
| `breadwire-<fecha>.json` | Archivo → Exportar del esquema | `analog` | `format: 'wireboard-project'`, trae `board` y `netlist` |
| `circuito-digital.json` | Guardar / Abrir del entorno digital | `digital` | sin `format`, con `table`, `sheets`, `project: true` |

## 5 ter · Lo que el entorno tiene solo en memoria

`collectProject()` lee `localStorage`, pero el entorno digital **no guarda**
el circuito ni el montaje mientras son la traducción automática de la tabla
(`saveCircuit`/`saveLab` borran sus claves a propósito). Por eso
`js/project-events.js` tiene un registro: cada entorno deja una función que
devuelve su proyecto con la forma de arriba (`registerProjectSnapshot`) y
`collectProject()` la usa para rellenar lo que falte. Lo escrito siempre
manda. Hoy hay un solo proveedor, el digital (`projectSnapshot()`).

En el sentido contrario, al arrancar el entorno digital se aplica primero la
tabla y después el circuito y el montaje guardados, **solo si no llevan
`custom: false`**: un circuito o un montaje derivados no se restauran, porque
`applyCircuitData` pondría `S.custom = true` y `syncTableFromCircuit()` se
llevaría por delante la tabla.

Si el patillaje de una clave es viejo (`pinmap` distinto de
`PINMAP_VERSION`), la migración la hace el módulo que la lee, no este:
así el aviso de «N cables movidos a su pata real» sale donde el usuario
lo ve.

## 6 · Nombre de archivo

`projectFileName(title, kind)` → `<título>.breadwire.json`, con los
caracteres prohibidos por Windows sustituidos por `-`, espacios
colapsados y 60 caracteres de tope. Sin título: `circuito.breadwire.json`
(analógico) o `circuito-digital.breadwire.json` (digital).

## 7 · En la nube

La fila de `public.projects` guarda el envoltorio entero en `data` (jsonb),
y saca a columnas solo lo que se consulta: `kind`, `title`, `format`,
`pinmap` (desde `digital.pinmap`), `thumb_path`, `is_public`, `remix_of`.
El tope de la columna es 2 MB; un circuito real ocupa decenas de KB.

Esquema y políticas RLS: `supabase/migrations/0001_init.sql`.

## 8 · Todas las claves, una por una

Lo que pide el inventario de claves (P1-09, ya cerrado). Las claves se reparten
en **tres familias**, y la familia decide si viajan con el proyecto:

| Familia | Viaja | Quién manda |
| --- | --- | --- |
| **Contenido** | sí, dentro del bloque del entorno | el proyecto abierto |
| **Preferencia** | no (`PREFERENCE_KEYS`) | el equipo, y sólo el equipo |
| **Estado de la máquina** | no | el navegador de este equipo |

`v` es la versión **de la clave** (no la del envoltorio, que es `format`). Una
clave sin `v` no está versionada: si cambia de forma hay que añadirla.

### 8.1 · Contenido

| Clave | Tipo | `v` | Escribe | Lee | Migración |
| --- | --- | --- | --- | --- | --- |
| `wireboard.v1` | `{comps, wires, uid}` | — | `js/editor/persistence.js` (`save()`) | `load()` al arrancar | ninguna |
| `wireboard.netlist.v1` | `{components, nets}` | — | el mismo `save()` | `protoboard.html`, `protoboard3d.html` | ninguna |
| `wireboard.boardConfig.v1` | `{cols, rails, layoutRows, layoutCols}` | — | `js/protoboard/configuration.js` | `persistence.js`, `export-project.js` | ninguna |
| `wireboard.batteryPositions.v1` | `{id: {x, y}}` | — | `js/protoboard/persistence.js` | 2D, 3D, `export-project.js` | ninguna |
| `wireboard.sourcePositions.v1` | `{id: {x, y}}` | — | vista 3D | 3D, `export-project.js` | ninguna |
| `wireboard.digital.table.v1` | `{v, nVars, nOuts, impl, cells, exprs}` | `1` | `app.js` (`saveTable`, desde `recalc()`) | `readSavedTable()` | dimensiones saneadas al leer |
| `wireboard.digital.circuit.v1` | `{v, pinmap, seq, comps, wires, custom}` | `1` | `saveCircuit()` | `readSavedCircuit()` | `migrateCircuitData` (pinmap) |
| `wireboard.digital.lab.v1` | `{v, pinmap, comps, wires, buses, counters, seq}` | `1` | `saveLab()` | `readSavedLab()` | `migrateLabData` (pinmap) |
| `wireboard.digital.sheets.v1` | `{v, sheets, names, main}` | `1` | `saveSheets()` | al abrir hojas | ninguna |
| `wireboard.digital.subs.v1` | `{v, subs}` | `1` | guardado de subcircuitos | al abrir subcircuitos | ninguna |
| `wireboard.sim.v1` | `{v, leds, el}` | `1` | `js/sim/store.js` | simulador analógico y 2D | `store` descarta lo que no reconoce |

`circuit` y `lab` llevan además `custom`. **`custom: false` significa «esto es
la traducción automática de la tabla»**, no trabajo del usuario: al arrancar no
se restaura, porque `applyCircuitData`/`applySavedLab` pondrían `custom: true` y
`syncTableFromCircuit()` se llevaría por delante la tabla recién cargada.

### 8.2 · Preferencias (`PREFERENCE_KEYS`, no viajan)

| Clave | Tipo | Escribe | Lee |
| --- | --- | --- | --- |
| `wireboard.theme.v1` | `string` (tema) | `js/theme.js` | el mismo |
| `wireboard.lang.v1` | `'en' \| 'es' \| 'ja'` | `js/i18n.js` | `js/i18n-boot.js` |
| `wireboard.sound.v1` | `'0' \| '1'` | `js/digital/audio.js` | el mismo |
| `wireboard.tutorial.v1` | `'1'` cuando ya se vio | `js/tutorial.js` | el mismo |
| `wireboard.locked.v1` | `'0' \| '1'` | `js/lock.js` | el mismo |
| `wireboard.digital.lock.v1` | `'0' \| '1'` | `js/digital/app.js` | el mismo |
| `wireboard.statusbarHidden.v1` | `'0' \| '1'` | barra de estado | la misma |
| `wireboard.editorStatusbarHidden.v1` | `'0' \| '1'` | barra del editor | la misma |
| `wireboard.digital.recent.v1` | `string[]` (archivos de *este* disco) | `app.js` | `app.js` |
| `wireboard.design.tab.v1` | `'review' \| 'bom' \| 'guide' \| 'export'` | `js/design/panel.js` al cambiar de pestaña | `panel.js` al montar |
| `wireboard.digital.scope.v1` | `{x, y, w, h, collapsed}` | `js/digital/scope.js` | el mismo al abrir la ventana |

`design.tab` se valida contra la lista de pestañas al leer: una pestaña que ya
no existe (o un valor basura) cae en `'review'` en vez de dejar el panel en
blanco. `digital.scope` es la caja de la ventana del osciloscopio (§4.44): si
guarda números fuera de la pantalla, `place()` la recorta al abrir.

### 8.3 · Estado de la máquina (no viaja)

| Clave | Tipo | Escribe | Lee | Regla |
| --- | --- | --- | --- | --- |
| `wireboard.cloud.current.v1` | `{id, updated_at, title, kind}` | `js/auth/cloud.js` | `cloud.js`, `js/design/mount-editor.js` (el título) | sin `id` se borra sola |
| `wireboard.cloud.queue.v1` | `[{...}]`, tope **20** | `cloud.js` (`enqueue`) | `cloud.js` al volver la conexión | se recorta con `slice(-20)` |
| `wireboard.cloud.imported.v1` | `{at, dismissed, uploaded[]}`, tope **10** | `js/auth/import-local.js` (`markImported`) | `import-local.js` (`readImported`) | sin ella se pregunta una vez más |

Estas tres **no son contenido**: `current` es «qué proyecto de la nube está
abierto en este equipo», `queue` son escrituras pendientes y `imported` es el
registro de la última importación de proyectos locales. Borrarlas no pierde
trabajo; a lo sumo se vuelve a preguntar o se reintenta una subida.

### 8.4 · Al añadir una clave nueva

1. Si es **contenido**, va en el bloque del entorno dentro de
   `collectProject`/`applyProject` (`js/project-model.js`) y **en esta tabla**.
2. Si es **preferencia**, va en `PREFERENCE_KEYS`, o `applyProject` la borraría
   al abrir otro proyecto.
3. Toda clave de contenido con forma propia lleva `v` y su migración en el
   módulo que la lee, no en `project-model.js`: así el aviso sale donde el
   usuario lo ve.
