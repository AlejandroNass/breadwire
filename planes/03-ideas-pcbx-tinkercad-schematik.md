# Plan 03 · PCBX, Tinkercad y Schematik — lo que queda

Fecha: **27 de octubre de 2026**. Este plan nació como investigación de tres
productos (pcbx.com, Tinkercad Circuits, schematik.io) y de las funciones que
breadwire podía copiarles. **Casi todo se ejecutó y se quitó de aquí**: lo
hecho está en `ESTADO.md` §1 con su prueba.

**Hecho y ya no vive en este fichero**: R1 (ERC, 14 códigos), R2 (BOM y CSV),
R3 (polímetro, generador, transitorio, osciloscopio, analizador lógico), R3.5
(barrido y diagrama de Bode), R4 (SPICE y KiCad), R6 (plantillas), T2 (Blockly),
T3 (trazador serie), T6 (= R3), S1 (texto → proyecto, que es el plan 04),
S2 (proyecto guiado) y S4 (`llms.txt` y `ai-info.md`).

**Quedan cuatro tareas**: T1, T4, T5 y R5. **S3 se cerró el 27 oct** y su sección
se queda sólo porque cuenta lo que el ERC todavía **no** puede mirar (las
corrientes), que es de otra tarea.

---

## T1 · Galería pública con moderación

**Estado: ◑ a medias.** Lo que hay: `projects.html` con `is_public`, botón de
compartir y «Copiar y editar» (`remix_of`) en `js/auth/projects-page.js`. La
nube está encendida, así que **ya no está bloqueada**.

**Lo que falta**: la galería en sí y la moderación.

- `galeria.html` (o una pestaña de `projects.html`): lee
  `projects where is_public` paginado, con tarjeta de miniatura, autor y nivel.
  Abrir en solo lectura y «Copiar y editar».
- Botón «Denunciar» → tabla `reports` (ya está en
  `supabase/migrations/0002_comunidad_y_clases.sql`, **sin aplicar**: ver
  `ESTADO.md` §3.1). Tres denuncias retiran el proyecto de la galería.
- **Falta la prueba**: una sonda con la nube simulada que liste, abra y copie.

**Aceptación**: un proyecto público aparece en la galería, se abre sin sesión y
se copia a una cuenta; denunciado tres veces, desaparece.

## T4 · Clases (profesor / alumno)

**Estado: ❌ sin empezar.** Ya no depende de una decisión de producto: lo único
que la bloquea es **aplicar `0002_comunidad_y_clases.sql`** en Supabase (las
tablas `classes` y `class_members` hoy dan 404 `PGRST205`; ver `ESTADO.md`
§3.1). Las claves de la nube no son el problema: en el repo `js/auth/config.js`
va vacío y el build las inyecta en `dist/` desde `supabase/cloud.json`.

**Tablas** (escritas en `0002_comunidad_y_clases.sql`, sin aplicar):
`classes(id, owner, name, code)`, `class_members(class_id, user_id, role)`,
`assignments(id, class_id, title, starter_project, solution_project, due)`,
`submissions(assignment_id, user_id, project_id, score, checked_at)`. La función
`join_class(code)` ya está en el SQL.

**Cliente**: `js/auth/community.js` tiene `createClass`, `myClasses`, `assign`,
`submissionsOf`, `joinClass`, `myAssignments` y `submit`. **Ninguna página lo
carga y ninguna prueba lo toca** (ver `ESTADO.md` §2): lo que falta es la
interfaz y la prueba, no el acceso a datos.

**Pantallas**: la del profesor (crear clase, ver el código, poner tareas, ver
entregas) y la del alumno (entrar con el código, ver sus tareas, entregar).

**Corrección automática**: digital → comparar tablas de verdad (`labToTable` ya
existe); analógico → comparar netlist normalizado (mismas piezas y valores,
mismas conexiones salvo renombrado de redes) más ERC sin errores.

**RLS**: el profesor lee las entregas de su clase; el alumno sólo las suyas.

**Alumnos sin correo**: cuentas creadas por el profesor (usuario + PIN) por una
Edge Function. Decisión pendiente del dueño: es la única forma de que un
alumno de 12 años entre sin correo propio.

**Aceptación**: un profesor crea una clase, un alumno entra con el código,
entrega un reto y ve su nota; el profesor ve todas las entregas y ningún alumno
ve las de otro.

## T5 · Insertar en otra web

**Estado: ◑ — sólo falta la decisión del dueño.**

Hecho: `js/embed.js` da `?embed=1` en `simulador.html` y `circuitos.html` (sin
cabecera ni paleta, **no lee ni escribe el almacén del visitante**, con enlace
«Abrir en breadwire») y un botón «Insertar» que da el `<iframe>`.

**Lo que falta**: `vercel.json` sirve `frame-ancestors 'self'` y
`X-Frame-Options: SAMEORIGIN`, así que otra web no puede mostrarlo. Abrirlo
para esas dos rutas son dos líneas… o tres, contando `X-Frame-Options`, que
también habría que quitar sólo ahí.

**Decisión del dueño**: abrir `frame-ancestors` permite que cualquier web
inserte breadwire. Es lo que se quiere para que un profesor lo ponga en su
plataforma, y también lo que permite que alguien lo meta en un sitio con
publicidad.

**Aceptación**: una página local con `<iframe src="…/simulador.html?embed=1">`
muestra el circuito y el almacén del visitante queda intacto.

## R5 · PCB de una cara

**Estado: ❌ sin empezar, y a propósito.** Es la tarea más grande de las que
quedan y el propio plan la ponía a largo plazo, después de R4 (que ya está).

Hay base escrita en `js/pcb/board.js` (138 líneas, **sin conectar** y **ya con
prueba** desde el 29 oct: `pcb-board.test.js` 12, ver `ESTADO.md` §2): huellas THT (axial, LED, TO-92, DIP-8/14/16, pulsador),
colocación en rejilla, ratsnest por árbol mínimo de cada red, cruces contados
como puentes necesarios a una cara y una vista SVG.

**Lo que falta**: el enrutador de pistas (se puede reutilizar el A* con
*rip-up & reroute* de `translator.js` sobre rejilla de 1,27 mm), las reglas de
separación (DRC), el contorno de la placa, la exportación **Gerber RS-274X**
(F.Cu, B.Cu, Edge.Cuts) y **Excellon** para los taladros, y la pantalla.

**Aceptación**: el circuito del LED y el del divisor salen en una placa de una
cara sin cruces, y los Gerber abren en un visor.

## S3 · Catálogo de piezas con ficha

**Estado: ✅ hecho el 27 oct.** `js/parts/catalog.json` tiene **16 piezas** con
`vmin`, `vmax`, notas de compatibilidad y enlace a la hoja de datos, y
`js/parts/catalog.js` (42 líneas) las carga. Ahora se usa en los dos sitios que
pedía el plan:

- **El panel de la pieza** (`js/sim/app.js`): al seleccionar algo en el
  Simulador sale su ficha —nombre, límites en corto y la nota de para qué
  sirve—, y debajo el aviso cuando lo que se mide se pasa de lo que la pieza
  aguanta: «disipa 1,1 W, más que los 250 mW que aguanta». Aviso al pasar lo
  recomendado y error al pasar el absoluto.
- **El ERC** (`js/design/erc.js`): código `V_SUPPLY`, que compara la tensión de
  la fuente con el `vccmax` de la pieza. El caso típico que caza: un 74HC
  alimentado con 9 V, que aguanta 6. El catálogo llega por `fetch` y
  `checkAnalog` es síncrono, así que se guarda con `setCatalog()` cuando está
  (`js/design/panel.js` lo pide al cargar); sin catálogo, el ERC funciona igual
  y sólo se pierde ese aviso.

**Lo que el ERC todavía no puede mirar son las corrientes** —«un LED con 20 mA»,
que decía el plan— porque el ERC no resuelve el circuito: trabaja sobre el
netlist, sin solver. Para eso hay que llevarle los valores medidos, y eso es
otra tarea.

**Pruebas**: `tests/catalog.test.js` (17 ok: los datos, los ids, la carga, y
`checkLimits` más los tres casos del `V_SUPPLY`) y `tools/t-ficha.cjs` (9 ok en
Chrome: la ficha del LED, sin avisos de serie y error al bajar la resistencia).

**Las piezas nuevas con modelo de Arduino** (HC-SR04, DHT11, servo, LCD…) no
son de esta tarea: son el **N-08 del plan 06** y siguen pendientes.

---

## Orden

```
T5 (decisión del dueño, 5 minutos)
   →  T1 (2–3 días, necesita 0002)  →  T4 (1–2 semanas)
   →  R5 (semanas, lo último)
```

## Registro de cambios

- 2026-10-25: versión con investigación web y diseños ejecutables.
- 2026-10-26 (noche): R3.5 ✅ (Bode), T5 ◑ (`?embed=1`).
- **2026-10-27**: recortado a lo pendiente. Fuera las doce tareas hechas (están
  en `ESTADO.md` §1) y las dos tablas de estado duplicadas. Corregido: T1 y T4
  **ya no están bloqueadas** por las claves de la nube (el plan 01 se cerró el
  27 oct); las plantillas son **22**, no 14; `js/parts/catalog.json` existe con
  16 piezas pero **sin conectar**; `js/auth/community.js` y `js/pcb/board.js`
  existen **sin conectar y sin prueba**.
