# Planes de breadwire · cómo usarlos (léelo primero)

Fecha: 26 oct 2026. Escrito para **una IA (o una persona) que vaya a ejecutar los
planes** sin haber participado en su redacción.

## Qué hay aquí

| Fichero | Contenido | Depende de |
| --- | --- | --- |
| `01-login-con-google.md` | Cuentas con Google + proyectos en la nube (Supabase) | 02 · tareas P0 |
| `02-pendientes-y-prioridades.md` | Lista priorizada: urgente / importante / opcional, cada una como tarea ejecutable | — |
| `03-ideas-pcbx-tinkercad-schematik.md` | Investigación de PCBX, Tinkercad y Schematik + funciones a copiar en breadwire, con su diseño | 01 para las que necesitan cuenta |
| `04-chatbot-circuitos.md` | Chatbot gratuito que crea circuitos (texto → circuito verificado) | 01 (opcional), 03 §R1 (reglas de diseño) |
| `05-urgentes.md` | Lo que va **antes** que cualquier función: commit + remoto, copia, icono roto de la portada, publicar, medir | — |
| `06-que-anadir.md` | Funciones nuevas que no están en 01–04 (retos con corrección, diagnóstico, compartir por URL, más placas…) | 05 |
| `07-escalabilidad.md` | Usuarios y coste, deuda de código que frena, un solo modelo analógico | 05 |
| `08-competencia.md` | Tinkercad, Wokwi, Cirkit, Schematik, Flux, Falstad, CircuitVerse, Fritzing…: qué tienen que falta aquí | 03 parte A |
| `09-interfaces.md` | Portada, esqueleto común de los entornos, primer minuto, barra de la protoboard | 05 U-03, U-07 |
| `COORDINACION.md` | Reparto de ficheros entre los agentes que trabajan a la vez y la revisión de los planes 05 y 06 | — |

## Orden de ejecución recomendado

**Desde el 25 oct (noche), primero el plan 05** y después:

```
05 (U-01…U-06) → 09 IF-01/IF-03 → 07 E-03 (decidir) → 06 N-01/N-10/N-15
   → 07 E-01/E-02 → 08 C-02/C-10 → 06 resto → 09 IF-02
```

Orden original de los planes 01–04 (casi todo hecho):

```
02/P0 (git, CI)  →  02/P1-08 (modelo Project)  →  03/R1 (reglas de diseño)
   →  01 fases 1–4 (login)  →  04 fase 1 (bot digital)  →  03/resto  →  04 fases 2–5
```

## Contexto obligatorio del proyecto (verificado el 26 oct 2026)

- Ruta: `WireBoard/breadwire/breadwire/breadwire/` (la raíz de la app).
- **Web estática con módulos ES, sin paso de compilación.** Se sirve con
  `PORT=3000 node tools/serve.js`. Nunca con `file://`.
- Despliegue en **Vercel**; `vercel.json` hoy solo tiene un *redirect* `/ → /home.html`.
  `node tools/build-deploy.js` genera `dist/` (excluye `*.md`, `tests/`, `docs/`…).
- Páginas (12): `home.html`, `start.html`, `index.html` (esquemático analógico),
  `protoboard.html` (2D), `protoboard3d.html` (3D), `simulador.html`, `digital.html`,
  `circuitos.html` (entorno 4, Análisis de circuitos: CC y CA con fasores, desde
  el 26 oct), y las de cuenta y legales: `login.html`, `projects.html`,
  `privacidad.html`, `condiciones.html`. `node tools/audit-pages.cjs` abre las
  once de siempre y exige consola limpia y ningún 404 (falta añadirle
  `circuitos.html`, ver `COORDINACION.md` §7.2).
- `translator.js` es un **script clásico** (no módulo) que expone en `window`:
  `translateCircuit`, `verifyTranslation`, `WIREBOARD_EASE`, `WIREBOARD_DIP_PINS`,
  `WIREBOARD_CABLE_COLORS`, `WIREBOARD_NET_ROLES`, `WIREBOARD_RES`, `WIREBOARD_LED_COLORS`.
  No se convierte en módulo y solo se toca con `node tests/translator.test.js` (36 ok) en verde.
- Formato de netlist analógico (lo que entiende el traductor):
  `{ components: [{ ref, type, pins: { <pata>: <red> }, value? }], nets: { <red>: ['REF.pata', …] } }`.
  Tipos y patas en `COMPONENT_SPECS` de `translator.js`.
- Digital: `js/digital/` (QM en `qm.js`, `translate.js` con `translateTable` y
  `translateExpr`, `board.js` con `buildBoard`, laboratorio en `js/digital/lab/`,
  119 integrados en `LAB_CHIPS`, Arduino en `js/digital/arduino/`).
- **Persistencia actual = `localStorage`**, claves:
  `wireboard.v1` (editor), `wireboard.netlist.v1`, `wireboard.boardConfig.v1`,
  `wireboard.batteryPositions.v1`, `wireboard.sourcePositions.v1`,
  `wireboard.digital.circuit.v1`, `wireboard.digital.lab.v1`,
  `wireboard.digital.sheets.v1`, `wireboard.digital.subs.v1`,
  `wireboard.digital.recent.v1`, `wireboard.digital.lock.v1`, `wireboard.sim.v1`,
  `wireboard.theme.v1`, `wireboard.lang.v1`, `wireboard.sound.v1`,
  `wireboard.tutorial.v1`, `wireboard.locked.v1`, `wireboard.*StatusbarHidden.v1`.
- **Menú del engranaje**: lo construye `js/theme.js` (botón `#themeGear`,
  panel `#settingsPop`, contenedor `.hdr-settings`). La cabecera solo lleva
  **marca + engranaje**: nada de botones nuevos en la cabecera.
- i18n: todo texto visible nuevo necesita clave en `DICT.en` (`js/i18n.js`) y en
  `js/i18n-ja.js`. La clave es la cadena española exacta. `tools/t-i18n-scan.cjs` lo vigila.
- Pruebas: `node tools/test.js` (71 suites, ~13 min) y `--fast` (69, 62 s).
  Sondas de navegador: `BW_URL=http://127.0.0.1:3000 node tools/t-*.cjs`
  (excepción: `t-menu-all` quiere `BW_URL=…/digital.html`).
- Reglas de la casa (`AGENTS.md`): copia de seguridad en `backup/<fecha>-<motivo>/`
  antes de cambios estructurales; no borrar `.workbuddy-ai/`; commit solo si el
  dueño lo pide.

## Formato de las tareas en estos planes

Cada tarea tiene:

- **ID** (p. ej. `L-07`), **depende de**, **ficheros**.
- **Pasos** numerados, en el orden en que se hacen.
- **Aceptación**: condiciones comprobables; la tarea no está hecha si falla una.
- **Prueba**: comando o comprobación manual concreta.

Reglas para quien ejecute:
1. Una tarea a la vez; al acabarla, correr `node tools/test.js --fast`.
2. Si un paso contradice el código real (un nombre cambió), **gana el código**:
   ajustar el plan y anotarlo al final del fichero en «Registro de cambios».
3. No inventar APIs de servicios externos: consultar su documentación oficial
   (enlaces en cada plan) en el momento de implementar; los límites gratuitos
   cambian a menudo.
4. Nunca subir claves secretas al repositorio.

---

## Estado de los planes 05–09 (26 oct 2026)

Cada plan tiene al final su tabla «Estado verificado» con lo hecho, lo que
falta y la prueba que lo mide. En resumen:

| Plan | Hecho | A medias | Sin empezar | Bloqueado (es del dueño) |
| --- | --- | --- | --- | --- |
| 05 · urgentes | U-03, U-05, U-06, U-07, U-08, U-09, U-10 (decidido), U-11 | — | — | U-01 (remoto y `push`), U-02 (copia fuera del disco), U-04 (publicar) |
| 06 · qué añadir | N-01, N-04, N-05, N-10, N-15 | N-03 (choca con la regla §2.5: decide el dueño), N-06 | N-07…N-18 | — |
| 07 · escalabilidad | E-03, E-04, E-08, E-09 | E-02, E-05 | E-01, E-06 | E-07 (necesita `package.json`) |
| 08 · competencia | C-02, C-04, C-05, C-07, C-08 | C-09 (14 plantillas de 20), C-10 (sólo el esquemático) | C-03, C-06 | — |
| 09 · interfaces | IF-01, IF-09 | IF-03, IF-04, IF-05, IF-08 | IF-02, IF-06, IF-07 | — |

## Estado de los tres planes (25 oct 2026, noche)

Resumen para no volver a leerlos enteros: **lo que falta no es código, son
cuentas y semanas de trabajo.** Verificado contra el disco, no contra los
propios planes.

### Plan 01 · Login con Google y nube

**Código: completo.** No queda ni una tarea de código. Lo que falta no se puede
hacer desde aquí:

| Qué | Por qué no está |
| --- | --- |
| L-01 · Proyecto en Google Cloud | Necesita tu cuenta de Google (Client ID y secreto) |
| L-02 · Proyecto en Supabase | Necesita tu cuenta de Supabase: dos valores en `js/auth/config.js` y correr `supabase/migrations/0001_init.sql` |
| L-16 · Revisión legal | La hacen abogados, no un programa |
| L-18 · Dominio, consentimiento y copias | Necesita el dominio y tu decisión |

Con `config.js` vacío la app **no descarga nada** y funciona sin cuenta: está
probado (`t-account`, 35 ok). En cuanto pegues los dos valores, el login y «Mis
proyectos» se encienden solos.

### Plan 02 · Pendientes y prioridades

**Código: completo.** Quedan dos cosas y ninguna es programar:

- **P0-01 paso 5**: crear el repositorio **privado** en GitHub y `git push`.
  Los pasos 1–4 están hechos (`git status` limpio, 200 ficheros commiteados).
  Necesita tu cuenta.
- **P1-01 (el 7477)**: bloqueado por falta de datasheet público. Inventar el
  pinout sería peor que dejarlo sin verificar.

Los tres rojos del traductor v10 los cerró Claude Code el mismo día.

### Plan 03 · Ideas de PCBX, Tinkercad y Schematik

Aquí sí queda trabajo, y es el único sitio donde queda:

| Qué falta | Por qué | Tamaño |
| --- | --- | --- |
| ~~T2 · Blockly~~ | **Hecho** (26 oct): `vendor/blockly/` + `blocks.test.js` (15) | — |
| **T4 · Clases** | Necesita el backend del plan 01 | 1–2 semanas |
| **T5 · Embed** | Su forma útil (`&p=<id>`) necesita la nube | 1–2 días |
| **R5 · PCB** | El propio plan lo pone a largo plazo, tras R4 | semanas |
| **AC / Bode (R3.5)** | ◑ El análisis en alterna con fasores a una frecuencia ya está (entorno 4, `js/circuitos/analysis.js`); falta el barrido en frecuencia y el diagrama de Bode | 2–3 días |
| **S3 · Catálogo con fichas** | Media pieza: falta el catálogo y las piezas nuevas con su modelo | días |
| **T1 · Galería pública** | Media pieza: falta moderación y depende del plan 01 | 2–3 días |

**Lo demás está hecho y verificado**: R1 ERC, R2 BOM, R3 instrumentos
(polímetro, generador, transitorio, osciloscopio, analizador lógico), R4
SPICE+KiCad, R6 plantillas, S1 bot, S2 guía, S4 `llms.txt`, T3 trazador.

**Plantillas (actualizado el 26 oct, noche).** Las cuatro de `ejemplos/index.json`
siguen siendo digitales a propósito: el circuito del Simulador (`js/sim/model.js`)
y el del editor de esquemas (`js/editor/components.js`) son dos modelos
distintos, y un fichero de proyecto analógico hecho con el primero rompe el
segundo. Las de los otros entornos van aparte, en `ejemplos/entornos.json`, y
**no son ficheros de proyecto**: abren su entorno con un ejemplo que ya trae
la propia página (`index.html?ejemplo=…`, `simulador.html?ejemplo=…`,
`circuitos.html?ejemplo=…`). Hoy son 14: 2 del Traductor, 4 de Digital, 4
del Simulador y 4 de Análisis de circuitos.

### Orden que yo seguiría

1. **T2 Blockly** — es lo único grande, desbloqueado y de valor para enseñar.
   El motor ya está: los bloques sólo tienen que generar el C++ que ya compila
   `js/digital/arduino/compiler.js`.
2. **T5 Embed** y **S3 fichas** — cortos, y se lucen en cuanto haya nube.
3. **T4 Clases** — cuando el plan 01 tenga las claves.
4. **R5 PCB** y **AC** — al final, y el AC sólo si alguien lo pide.
- 2026-10-26 (noche, verificación): estados de los planes contrastados con el código; ver «Verificación de los estados» en `COORDINACION.md` §7.4.
