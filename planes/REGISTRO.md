# Registro de cobertura

**Generado por `node tools/cover-report.cjs --init`.** Una fila por
unidad; el estado lo pone la persona que la cierra, no el generador.
Estados: `hecho` · `sin verificar` · `roto` · `pendiente`.

Generado el 2026-11-01.

## Resumen

| Inventario | Unidades | Implementado por |
| --- | --- | --- |
| I-1 Ficheros | 892 | `cover-report` + `cover-files` |
| I-2 Controles | 997 | `cover-ui` (0 sin sonda · 765 con sonda declarada y respaldada) |
| I-3 Piezas | 129 | `cover-parts` |
| I-4 Plantillas | 4 | `cover-report` |
| I-5 Suites | 149 | `cover-report` |
| I-6 Sondas | 118 | `cover-report` |
| I-7 Cadenas | — | `cover-strings` (sin escribir) |

## I-1 · Ficheros

| Fichero | Tipo | Estado | Prueba | Nota |
| --- | --- | --- | --- | --- |
| `.gitattributes` | otro | pendiente |  |  |
| `.github/workflows/supabase-keepalive.yml` | otro | pendiente |  |  |
| `.github/workflows/test.yml` | otro | pendiente |  |  |
| `.gitignore` | otro | pendiente |  |  |
| `ayuda.html` | código | hecho | `ayuda` | F8.2 · el manual dentro de la app, generado de `docs/manual/` con `tools/make-help.cjs` |
| `css/ayuda.css` | código | hecho | `ayuda` | F8.2 · el manual dentro de la app: tablas, listas y código |
| `docs/manual/01-traductor.md` | documento | hecho | — | F8.1 · el manual de usuario: 01-traductor |
| `docs/manual/02-digitales.md` | documento | hecho | — | F8.1 · el manual de usuario: 02-digitales |
| `docs/manual/03-simulador.md` | documento | hecho | — | F8.1 · el manual de usuario: 03-simulador |
| `docs/manual/04-analisis.md` | documento | hecho | — | F8.1 · el manual de usuario: 04-analisis |
| `docs/manual/05-cuenta.md` | documento | hecho | — | F8.1 · el manual de usuario: 05-cuenta |
| `docs/manual/06-tuerca.md` | documento | hecho | — | F8.1 · el manual de usuario: 06-tuerca |
| `docs/manual/07-atajos.md` | documento | hecho | — | F8.1 · el manual de usuario: 07-atajos |
| `docs/manual/08-formatos.md` | documento | hecho | — | F8.1 · el manual de usuario: 08-formatos |
| `docs/manual/ja/README.md` | documento | hecho | — | F8.1 · el manual de usuario (japonés): índice y cómo se entra |
| `docs/manual/ja/01-traductor.md` | documento | hecho | — | F8.1 · el manual de usuario (japonés): el Traductor |
| `docs/manual/README.md` | documento | hecho | — | F8.1 · el manual de usuario: README |
| `docs/manual/en/01-translator.md` | documento | hecho | — | F8.1 · el manual de usuario (inglés): 01-translator |
| `docs/manual/en/02-digital.md` | documento | hecho | — | F8.1 · el manual de usuario (inglés): 02-digital |
| `docs/manual/en/03-simulator.md` | documento | hecho | — | F8.1 · el manual de usuario (inglés): 03-simulator |
| `docs/manual/en/04-analysis.md` | documento | hecho | — | F8.1 · el manual de usuario (inglés): 04-analysis |
| `docs/manual/en/05-account.md` | documento | hecho | — | F8.1 · el manual de usuario (inglés): 05-account |
| `docs/manual/en/06-gear.md` | documento | hecho | — | F8.1 · el manual de usuario (inglés): 06-gear |
| `docs/manual/en/07-shortcuts.md` | documento | hecho | — | F8.1 · el manual de usuario (inglés): 07-shortcuts |
| `docs/manual/en/08-formats.md` | documento | hecho | — | F8.1 · el manual de usuario (inglés): 08-formats |
| `docs/manual/en/README.md` | documento | hecho | — | F8.1 · el manual de usuario (inglés): README |
| `tests/ayuda.test.js` | prueba | hecho | — | F8.2 · la página existe, tiene los nueve capítulos en los dos idiomas y está al día |
| `tools/make-help.cjs` | herramienta | hecho | `ayuda` | F8.2 · convierte `docs/manual/` en `ayuda.html`; `--check` vigila que no se quede viejo |
| `404.html` | código | pendiente |  |  |
| `AGENTS.md` | documento | pendiente |  |  |
| `CHANGELOG.md` | documento | pendiente |  |  |
| `README.md` | documento | pendiente |  |  |
| `ai-info.md` | documento | pendiente |  |  |
| `api/_lib/core.js` | código | pendiente |  |  |
| `api/_lib/jwt.js` | código | pendiente |  |  |
| `api/_lib/prompt.js` | código | pendiente |  |  |
| `api/_lib/store.js` | código | pendiente |  |  |
| `api/bot.js` | código | pendiente |  |  |
| `breadwire-logo.svg` | dato | pendiente |  |  |
| `circuitos.html` | código | pendiente |  |  |
| `clase.html` | código | hecho | `t-clase.cjs` | V6.11 · las tres pantallas del paquete de clase, con la puerta en el `<head>` |
| `condiciones.html` | código | pendiente |  |  |
| `css/bot.css` | código | pendiente |  |  |
| `css/circuitos.css` | código | pendiente |  |  |
| `css/clase.css` | código | hecho | `t-clase.cjs` | V6.11 · tarjetas, fichas de reto y tabla de la hoja |
| `css/design.css` | código | pendiente |  |  |
| `css/digital.css` | código | pendiente |  |  |
| `css/editor.css` | código | pendiente |  |  |
| `css/fonts.css` | código | pendiente |  |  |
| `css/home.css` | código | pendiente |  |  |
| `css/legal.css` | código | pendiente |  |  |
| `css/login.css` | código | pendiente |  |  |
| `css/projects.css` | código | pendiente |  |  |
| `css/protoboard.css` | código | pendiente |  |  |
| `css/shell.css` | código | pendiente |  |  |
| `css/sim.css` | código | pendiente |  |  |
| `css/theme.css` | código | pendiente |  |  |
| `digital.html` | código | pendiente |  |  |
| `docs/ARDUINO-COMPAT.md` | documento | pendiente |  |  |
| `docs/ATAJOS.md` | documento | pendiente |  |  |
| `docs/BIBLIOTECA-DIGITAL.md` | documento | pendiente |  |  |
| `docs/CUENTA-Y-NUBE.md` | documento | pendiente |  |  |
| `docs/DIAGRAMA-FLUJO.md` | documento | pendiente |  |  |
| `docs/DISENO.md` | documento | pendiente |  |  |
| `docs/FORMATO-PROYECTO.md` | documento | pendiente |  |  |
| `docs/FUENTES.md` | documento | pendiente |  |  |
| `docs/PROYECTO.md` | documento | pendiente |  |  |
| `docs/VERIFICACION-2026-10-30.md` | documento | pendiente |  |  |
| `docs/diagrama-flujo.html` | código | pendiente |  |  |
| `docs/historia/2026-10-digital.md` | documento | pendiente |  |  |
| `docs/historia/ANALISIS-2026-10-19.md` | documento | pendiente |  |  |
| `docs/historia/AUDITORIA-DIGITAL-2026-10-21.md` | documento | pendiente |  |  |
| `docs/historia/COORDINACION-hasta-2026-10-29.md` | documento | pendiente |  |  |
| `docs/historia/ESTADO-registro-hasta-2026-10-29.md` | documento | pendiente |  |  |
| `docs/historia/PLAN-hasta-2026-10-30.md` | documento | pendiente |  |  |
| `docs/historia/REVISION-PROYECTO-2026-10-16.md` | documento | pendiente |  |  |
| `docs/historia/REVISION-PROYECTO-2026-10-17.md` | documento | pendiente |  |  |
| `docs/historia/VERIFICACION-2026-10-26.md` | documento | pendiente |  |  |
| `ejemplos/and-2.breadwire.json` | dato | pendiente |  |  |
| `ejemplos/bcd-7seg.breadwire.json` | dato | pendiente |  |  |
| `ejemplos/entornos.json` | dato | pendiente |  |  |
| `ejemplos/index.json` | dato | pendiente |  |  |
| `ejemplos/or-2.breadwire.json` | dato | pendiente |  |  |
| `ejemplos/nand-2.breadwire.json` | dato | pendiente |  |  |
| `ejemplos/nor-2.breadwire.json` | dato | pendiente |  |  |
| `ejemplos/xor-2.breadwire.json` | dato | pendiente |  |  |
| `ejemplos/xnor-2.breadwire.json` | dato | pendiente |  |  |
| `ejemplos/sumador-completo.breadwire.json` | dato | pendiente |  |  |
| `ejemplos/decodificador-2-4.breadwire.json` | dato | pendiente |  |  |
| `ejemplos/mux-2-1.breadwire.json` | dato | pendiente |  |  |
| `ejemplos/lecciones/index.json` | dato | hecho | `lessons.test.js` · `t-lessons.cjs` | V6.09 · cinco lecciones de tres pasos |
| `ejemplos/mayoria-3.breadwire.json` | dato | pendiente |  |  |
| `ejemplos/retos/index.json` | dato | hecho | `challenge.test.js` · `t-reto.cjs` | V6.07 · 20 retos, 7 · 7 · 6 por nivel |
| `ejemplos/semisumador.breadwire.json` | dato | pendiente |  |  |
| `esquema1.json` | dato | pendiente |  |  |
| `formato/proyecto.schema.json` | dato | pendiente |  |  |
| `home.html` | código | pendiente |  |  |
| `icons/icon-192.png` | otro | pendiente |  |  |
| `icons/icon-512.png` | otro | pendiente |  |  |
| `img/home/circuitos.jpg` | otro | pendiente |  |  |
| `img/home/digital-3d.jpg` | otro | pendiente |  |  |
| `img/home/digital.jpg` | otro | pendiente |  |  |
| `img/home/guia/circuitos-1.jpg` | otro | pendiente |  |  |
| `img/home/guia/circuitos-2.jpg` | otro | pendiente |  |  |
| `img/home/guia/circuitos-3.jpg` | otro | pendiente |  |  |
| `img/home/guia/digital-1.jpg` | otro | pendiente |  |  |
| `img/home/guia/digital-2.jpg` | otro | pendiente |  |  |
| `img/home/guia/digital-3.jpg` | otro | pendiente |  |  |
| `img/home/guia/simulador-1.jpg` | otro | pendiente |  |  |
| `img/home/guia/simulador-2.jpg` | otro | pendiente |  |  |
| `img/home/guia/simulador-3.jpg` | otro | pendiente |  |  |
| `img/home/guia/traductor-1.jpg` | otro | pendiente |  |  |
| `img/home/guia/traductor-2.jpg` | otro | pendiente |  |  |
| `img/home/guia/traductor-3.jpg` | otro | pendiente |  |  |
| `img/home/simulador.jpg` | otro | pendiente |  |  |
| `img/home/temas/deepseek/circuitos.jpg` | otro | pendiente |  |  |
| `img/home/temas/deepseek/digital-3d.jpg` | otro | pendiente |  |  |
| `img/home/temas/deepseek/digital.jpg` | otro | pendiente |  |  |
| `img/home/temas/deepseek/guia/circuitos-1.jpg` | otro | pendiente |  |  |
| `img/home/temas/deepseek/guia/circuitos-2.jpg` | otro | pendiente |  |  |
| `img/home/temas/deepseek/guia/circuitos-3.jpg` | otro | pendiente |  |  |
| `img/home/temas/deepseek/guia/digital-1.jpg` | otro | pendiente |  |  |
| `img/home/temas/deepseek/guia/digital-2.jpg` | otro | pendiente |  |  |
| `img/home/temas/deepseek/guia/digital-3.jpg` | otro | pendiente |  |  |
| `img/home/temas/deepseek/guia/simulador-1.jpg` | otro | pendiente |  |  |
| `img/home/temas/deepseek/guia/simulador-2.jpg` | otro | pendiente |  |  |
| `img/home/temas/deepseek/guia/simulador-3.jpg` | otro | pendiente |  |  |
| `img/home/temas/deepseek/guia/traductor-1.jpg` | otro | pendiente |  |  |
| `img/home/temas/deepseek/guia/traductor-2.jpg` | otro | pendiente |  |  |
| `img/home/temas/deepseek/guia/traductor-3.jpg` | otro | pendiente |  |  |
| `img/home/temas/deepseek/simulador.jpg` | otro | pendiente |  |  |
| `img/home/temas/deepseek/traductor.jpg` | otro | pendiente |  |  |
| `img/home/temas/ivory/circuitos.jpg` | otro | pendiente |  |  |
| `img/home/temas/ivory/digital-3d.jpg` | otro | pendiente |  |  |
| `img/home/temas/ivory/digital.jpg` | otro | pendiente |  |  |
| `img/home/temas/ivory/guia/circuitos-1.jpg` | otro | pendiente |  |  |
| `img/home/temas/ivory/guia/circuitos-2.jpg` | otro | pendiente |  |  |
| `img/home/temas/ivory/guia/circuitos-3.jpg` | otro | pendiente |  |  |
| `img/home/temas/ivory/guia/digital-1.jpg` | otro | pendiente |  |  |
| `img/home/temas/ivory/guia/digital-2.jpg` | otro | pendiente |  |  |
| `img/home/temas/ivory/guia/digital-3.jpg` | otro | pendiente |  |  |
| `img/home/temas/ivory/guia/simulador-1.jpg` | otro | pendiente |  |  |
| `img/home/temas/ivory/guia/simulador-2.jpg` | otro | pendiente |  |  |
| `img/home/temas/ivory/guia/simulador-3.jpg` | otro | pendiente |  |  |
| `img/home/temas/ivory/guia/traductor-1.jpg` | otro | pendiente |  |  |
| `img/home/temas/ivory/guia/traductor-2.jpg` | otro | pendiente |  |  |
| `img/home/temas/ivory/guia/traductor-3.jpg` | otro | pendiente |  |  |
| `img/home/temas/ivory/simulador.jpg` | otro | pendiente |  |  |
| `img/home/temas/ivory/traductor.jpg` | otro | pendiente |  |  |
| `img/home/temas/japan/circuitos.jpg` | otro | pendiente |  |  |
| `img/home/temas/japan/digital-3d.jpg` | otro | pendiente |  |  |
| `img/home/temas/japan/digital.jpg` | otro | pendiente |  |  |
| `img/home/temas/japan/guia/circuitos-1.jpg` | otro | pendiente |  |  |
| `img/home/temas/japan/guia/circuitos-2.jpg` | otro | pendiente |  |  |
| `img/home/temas/japan/guia/circuitos-3.jpg` | otro | pendiente |  |  |
| `img/home/temas/japan/guia/digital-1.jpg` | otro | pendiente |  |  |
| `img/home/temas/japan/guia/digital-2.jpg` | otro | pendiente |  |  |
| `img/home/temas/japan/guia/digital-3.jpg` | otro | pendiente |  |  |
| `img/home/temas/japan/guia/simulador-1.jpg` | otro | pendiente |  |  |
| `img/home/temas/japan/guia/simulador-2.jpg` | otro | pendiente |  |  |
| `img/home/temas/japan/guia/simulador-3.jpg` | otro | pendiente |  |  |
| `img/home/temas/japan/guia/traductor-1.jpg` | otro | pendiente |  |  |
| `img/home/temas/japan/guia/traductor-2.jpg` | otro | pendiente |  |  |
| `img/home/temas/japan/guia/traductor-3.jpg` | otro | pendiente |  |  |
| `img/home/temas/japan/simulador.jpg` | otro | pendiente |  |  |
| `img/home/temas/japan/traductor.jpg` | otro | pendiente |  |  |
| `img/home/temas/workbuddy/circuitos.jpg` | otro | pendiente |  |  |
| `img/home/temas/workbuddy/digital-3d.jpg` | otro | pendiente |  |  |
| `img/home/temas/workbuddy/digital.jpg` | otro | pendiente |  |  |
| `img/home/temas/workbuddy/guia/circuitos-1.jpg` | otro | pendiente |  |  |
| `img/home/temas/workbuddy/guia/circuitos-2.jpg` | otro | pendiente |  |  |
| `img/home/temas/workbuddy/guia/circuitos-3.jpg` | otro | pendiente |  |  |
| `img/home/temas/workbuddy/guia/digital-1.jpg` | otro | pendiente |  |  |
| `img/home/temas/workbuddy/guia/digital-2.jpg` | otro | pendiente |  |  |
| `img/home/temas/workbuddy/guia/digital-3.jpg` | otro | pendiente |  |  |
| `img/home/temas/workbuddy/guia/simulador-1.jpg` | otro | pendiente |  |  |
| `img/home/temas/workbuddy/guia/simulador-2.jpg` | otro | pendiente |  |  |
| `img/home/temas/workbuddy/guia/simulador-3.jpg` | otro | pendiente |  |  |
| `img/home/temas/workbuddy/guia/traductor-1.jpg` | otro | pendiente |  |  |
| `img/home/temas/workbuddy/guia/traductor-2.jpg` | otro | pendiente |  |  |
| `img/home/temas/workbuddy/guia/traductor-3.jpg` | otro | pendiente |  |  |
| `img/home/temas/workbuddy/simulador.jpg` | otro | pendiente |  |  |
| `img/home/temas/workbuddy/traductor.jpg` | otro | pendiente |  |  |
| `img/home/traductor.jpg` | otro | pendiente |  |  |
| `index.html` | código | pendiente |  |  |
| `js/analog/convert.js` | código | pendiente |  |  |
| `js/ask.js` | código | pendiente |  |  |
| `js/auth/account-data.js` | código | pendiente |  |  |
| `js/auth/account-menu.js` | código | pendiente |  |  |
| `js/auth/autosave.js` | código | pendiente |  |  |
| `js/auth/client.js` | código | pendiente |  |  |
| `js/auth/cloud-status.js` | código | pendiente |  |  |
| `js/auth/cloud.js` | código | pendiente |  |  |
| `js/auth/community.js` | código | pendiente |  |  |
| `js/auth/config.js` | código | pendiente |  |  |
| `js/auth/db-supabase.js` | código | pendiente |  |  |
| `js/auth/import-local.js` | código | pendiente |  |  |
| `js/auth/projects-page.js` | código | pendiente |  |  |
| `js/auth/session.js` | código | pendiente |  |  |
| `js/auth/thumb.js` | código | pendiente |  |  |
| `js/bot/apply.js` | código | pendiente |  |  |
| `js/bot/build.js` | código | pendiente |  |  |
| `js/bot/catalog-notes.json` | dato | pendiente |  |  |
| `js/bot/catalog.json` | dato | pendiente |  |  |
| `js/bot/client.js` | código | pendiente |  |  |
| `js/bot/facts.js` | código | pendiente |  |  |
| `js/bot/layout.js` | código | pendiente |  |  |
| `js/bot/mount.js` | código | pendiente |  |  |
| `js/bot/panel.js` | código | pendiente |  |  |
| `js/bot/run.js` | código | pendiente |  |  |
| `js/bot/translate-check.js` | código | pendiente |  |  |
| `js/bot/validate.js` | código | pendiente |  |  |
| `js/challenge-bar.js` | código | pendiente |  |  |
| `js/challenge.js` | código | pendiente |  |  |
| `js/clase.js` | código | hecho | `classpack.test.js` · `t-clase.cjs` | V6.11 · pinta las tres pantallas y descarga los archivos; la lógica sigue en `classpack.js` |
| `js/circuitos/analysis.js` | código | pendiente |  |  |
| `js/circuitos/app.js` | código | pendiente |  |  |
| `js/circuitos/calc.js` | código | pendiente |  |  |
| `js/circuitos/complex.js` | código | pendiente |  |  |
| `js/circuitos/cuadripolos.js` | código | pendiente |  |  |
| `js/circuitos/examples.js` | código | pendiente |  |  |
| `js/circuitos/explain.js` | código | pendiente |  |  |
| `js/circuitos/vista-nodos.js` | código | hecho | `circuitos` · `t-circuitos` | F1.17 · el «montaje» de Análisis: el esquema con el nombre y la tensión de cada nodo |
| `js/circuitos/exportar.js` | código | pendiente |  |  |
| `js/circuitos/fasores.js` | código | pendiente |  |  |
| `js/circuitos/laplace.js` | código | pendiente |  |  |
| `js/circuitos/potencia.js` | código | pendiente |  |  |
| `js/circuitos/store.js` | código | pendiente |  |  |
| `js/circuitos/superposicion.js` | código | pendiente |  |  |
| `js/circuitos/teoremas.js` | código | pendiente |  |  |
| `js/circuitos/trifasica.js` | código | pendiente |  |  |
| `js/classpack.js` | código | hecho | `classpack.test.js` · `t-clase.cjs` | V6.11 · ya no es huérfano: lo carga `clase.html` a través de `js/clase.js`; 17 comprobaciones de `classpack.test.js` |
| `js/design/bom.js` | código | pendiente |  |  |
| `js/design/diagnose.js` | código | pendiente |  |  |
| `js/design/erc.js` | código | pendiente |  |  |
| `js/design/export.js` | código | pendiente |  |  |
| `js/design/guide.js` | código | pendiente |  |  |
| `js/design/i18n-en.js` | código | pendiente |  |  |
| `js/design/i18n-ja.js` | código | pendiente |  |  |
| `js/design/i18n.js` | código | pendiente |  |  |
| `js/design/mount-digital.js` | código | pendiente |  |  |
| `js/design/mount-editor.js` | código | pendiente |  |  |
| `js/design/panel.js` | código | pendiente |  |  |
| `js/design/wokwi.js` | código | pendiente |  |  |
| `js/digital/app.js` | código | pendiente |  |  |
| `js/digital/appearance.js` | código | pendiente |  |  |
| `js/digital/arduino/attach.js` | código | pendiente |  |  |
| `js/digital/arduino/blocks.js` | código | pendiente |  |  |
| `js/digital/arduino/boards.js` | código | pendiente |  |  |
| `js/digital/arduino/compiler.js` | código | pendiente |  |  |
| `js/digital/arduino/examples.js` | código | pendiente |  |  |
| `js/digital/arduino/ide.js` | código | hecho | `t-lessons.cjs` · `t-ask.cjs` | V6.10 · el ejemplo de la URL llega al editor, y no pisa un sketch ajeno sin preguntar |
| `js/digital/arduino/ino.js` | código | pendiente |  |  |
| `js/digital/arduino/plotter.js` | código | pendiente |  |  |
| `js/digital/arduino/runtime.js` | código | pendiente |  |  |
| `js/digital/arduino/upload.js` | código | pendiente |  |  |
| `js/digital/audio.js` | código | pendiente |  |  |
| `js/digital/board.js` | código | pendiente |  |  |
| `js/digital/build.js` | código | pendiente |  |  |
| `js/digital/chip-symbols.js` | código | pendiente |  |  |
| `js/digital/circuit.js` | código | pendiente |  |  |
| `js/digital/export-files.js` | código | hecho | `export-files` | V7.15 · el SVG se lleva sus estilos y su fondo detrás del dibujo, el PNG, el CSV y la descarga |
| `js/digital/expr.js` | código | pendiente |  |  |
| `js/digital/gates.js` | código | pendiente |  |  |
| `js/digital/guide.js` | código | pendiente |  |  |
| `js/digital/history.js` | código | pendiente |  |  |
| `js/digital/lab/analysis.js` | código | pendiente |  |  |
| `js/digital/lab/catalog-extra.js` | código | pendiente |  |  |
| `js/digital/lab/catalog-extra2.js` | código | pendiente |  |  |
| `js/digital/lab/catalog-fixes.js` | código | pendiente |  |  |
| `js/digital/lab/catalog-more.js` | código | pendiente |  |  |
| `js/digital/lab/catalog.js` | código | pendiente |  |  |
| `js/digital/lab/datasheet.js` | código | pendiente |  |  |
| `js/digital/lab/engine.js` | código | pendiente |  |  |
| `js/digital/lab/links.js` | código | pendiente |  |  |
| `js/digital/lab/pinmap.js` | código | pendiente |  |  |
| `js/digital/lab/tocircuit.js` | código | pendiente |  |  |
| `js/digital/lib.js` | código | pendiente |  |  |
| `js/digital/menu-tree.js` | código | pendiente |  |  |
| `js/digital/menubar.js` | código | pendiente |  |  |
| `js/digital/netlist.js` | código | pendiente |  |  |
| `js/digital/qm.js` | código | pendiente |  |  |
| `js/digital/schematic-editor.js` | código | pendiente |  |  |
| `js/digital/schematic.js` | código | pendiente |  |  |
| `js/digital/scope.js` | código | pendiente |  |  |
| `js/digital/sim.js` | código | pendiente |  |  |
| `js/digital/table.js` | código | pendiente |  |  |
| `js/digital/translate.js` | código | pendiente |  |  |
| `js/digital/vectors.js` | código | pendiente |  |  |
| `js/digital/vhdl.js` | código | pendiente |  |  |
| `js/digital/view2d.js` | código | pendiente |  |  |
| `js/digital/view3d.js` | código | pendiente |  |  |
| `js/dropdown.js` | código | pendiente |  |  |
| `js/editor/actions.js` | código | pendiente |  |  |
| `js/editor/board-preview.js` | código | pendiente |  |  |
| `js/editor/component-settings.js` | código | pendiente |  |  |
| `js/editor/components.js` | código | pendiente |  |  |
| `js/editor/config.js` | código | pendiente |  |  |
| `js/editor/dom.js` | código | pendiente |  |  |
| `js/editor/examples.js` | código | pendiente |  |  |
| `js/editor/export-project.js` | código | pendiente |  |  |
| `js/editor/file-menu.js` | código | pendiente |  |  |
| `js/editor/history.js` | código | pendiente |  |  |
| `js/editor/interaction.js` | código | pendiente |  |  |
| `js/editor/main.js` | código | pendiente |  |  |
| `js/editor/netlist.js` | código | pendiente |  |  |
| `js/editor/palette.js` | código | pendiente |  |  |
| `js/editor/panel.js` | código | pendiente |  |  |
| `js/editor/pdf.js` | código | pendiente |  |  |
| `js/editor/persistence.js` | código | pendiente |  |  |
| `js/editor/rendering.js` | código | pendiente |  |  |
| `js/editor/state.js` | código | pendiente |  |  |
| `js/editor/svg-image.js` | código | pendiente |  |  |
| `js/editor/viewport.js` | código | pendiente |  |  |
| `js/editor/wiring.js` | código | pendiente |  |  |
| `js/embed.js` | código | pendiente |  |  |
| `js/export/svg.js` | código | hecho | `export-files` | F1.17 · el SVG autónomo, el PNG y la descarga, comunes a los cuatro entornos; salieron de `export-files.js`, que los reexporta |
| `js/export/pagina.js` | código | hecho | `export-pagina` | F1.17 · la hoja A4: título, dibujo «contain», pie y página de texto |
| `js/export/tabla-medidas.js` | código | hecho | `export-medidas` | F1.17 · las medidas por elemento (V, I, P) en el CSV de la casa |
| `js/export/tabla-traductor.js` | código | hecho | `export-tabla` | F1.17 · conexiones y lista de materiales del Traductor, en el CSV de la casa |
| `js/export/hoja.js` | código | hecho | `export-hoja` | F1.17 · lo común de la exportación: nombres estables, orden de las páginas y CSV con BOM y CRLF |
| `js/export/dialogo.js` | código | hecho | `t-sim` · `t-wokwi` · `t-circuitos` · `t-audit-features` | F1.17 · el diálogo único de exportación (tres casillas y «Todo en un PDF») y la entrega ordenada de los archivos |
| `js/export/estilos.js` | código | hecho | `t-wokwi` | F1.17 · los estilos de los diálogos, que estaban dentro de `export-project.js` y sólo veía el Traductor |
| `js/gate.js` | código | pendiente |  |  |
| `js/help.js` | código | pendiente |  |  |
| `js/home-bg.js` | código | pendiente |  |  |
| `js/home-counts.js` | código | hecho | `portada-cifras.test.js` · `dificultad.test.js` | V6.00 y V6.05 · cuenta y ordena las plantillas |
| `js/home-hero.js` | código | pendiente |  |  |
| `js/i18n-boot.js` | código | pendiente |  |  |
| `js/i18n-ja.js` | código | pendiente |  |  |
| `js/i18n.js` | código | pendiente |  |  |
| `js/lessons-ui.js` | código | pendiente |  |  |
| `js/lessons.js` | código | pendiente |  |  |
| `js/lock.js` | código | pendiente |  |  |
| `js/mcu-pins.js` | código | pendiente |  |  |
| `js/metrics.js` | código | pendiente |  |  |
| `js/missions.js` | código | pendiente |  |  |
| `js/parts/catalog.js` | código | pendiente |  |  |
| `js/parts/appearance.js` | código | hecho | `model-3d.test.js` | V8.06 · el color del plástico, uno solo para el 2D y el 3D, y el que dice la ficha |
| `js/parts/catalog.json` | dato | pendiente |  |  |
| `js/parts/ne555.js` | código | pendiente |  |  |
| `js/parts/packages.js` | código | hecho | `model-2d.test.js` | V8.02 · la tabla de cotas de los encapsulados, en mm, que usan el 2D y el 3D |
| `js/parts/symbols-ieee.js` | código | pendiente |  |  |
| `js/pcb/board.js` | código | pendiente |  |  |
| `js/project-events.js` | código | pendiente |  |  |
| `js/project-model.js` | código | pendiente |  |  |
| `js/protoboard/assembly-guide.js` | código | pendiente |  |  |
| `js/protoboard/board-size.js` | código | pendiente |  |  |
| `js/protoboard/board.js` | código | pendiente |  |  |
| `js/protoboard/cable-surface.js` | código | pendiente |  |  |
| `js/protoboard/component-shapes.js` | código | pendiente |  |  |
| `js/protoboard/config.js` | código | pendiente |  |  |
| `js/protoboard/configuration.js` | código | pendiente |  |  |
| `js/protoboard/dom.js` | código | pendiente |  |  |
| `js/protoboard/easiest-worker.js` | código | pendiente |  |  |
| `js/protoboard/easiest.js` | código | pendiente |  |  |
| `js/protoboard/external-components.js` | código | pendiente |  |  |
| `js/protoboard/flow3d.js` | código | pendiente |  |  |
| `js/protoboard/geometry.js` | código | pendiente |  |  |
| `js/protoboard/highlighting.js` | código | pendiente |  |  |
| `js/protoboard/interaction.js` | código | pendiente |  |  |
| `js/protoboard/jumper-rendering.js` | código | pendiente |  |  |
| `js/protoboard/main.js` | código | pendiente |  |  |
| `js/protoboard/mcu-rendering.js` | código | pendiente |  |  |
| `js/protoboard/module-picker.js` | código | pendiente |  |  |
| `js/protoboard/net-view.js` | código | pendiente |  |  |
| `js/protoboard/persistence.js` | código | pendiente |  |  |
| `js/protoboard/placements.js` | código | pendiente |  |  |
| `js/protoboard/rendering.js` | código | pendiente |  |  |
| `js/protoboard/routing.js` | código | pendiente |  |  |
| `js/protoboard/source-rendering.js` | código | pendiente |  |  |
| `js/protoboard/state.js` | código | pendiente |  |  |
| `js/protoboard/viewport.js` | código | pendiente |  |  |
| `js/pwa.js` | código | pendiente |  |  |
| `js/share-url.js` | código | pendiente |  |  |
| `js/shell.js` | código | pendiente |  |  |
| `js/sim/app.js` | código | pendiente |  |  |
| `js/sim/examples.js` | código | pendiente |  |  |
| `js/sim/flow.js` | código | pendiente |  |  |
| `js/sim/format.js` | código | pendiente |  |  |
| `js/sim/layout.js` | código | pendiente |  |  |
| `js/sim/limits.js` | código | pendiente |  |  |
| `js/sim/model.js` | código | pendiente |  |  |
| `js/sim/ne555-model.js` | código | pendiente |  |  |
| `js/sim/route.js` | código | pendiente |  |  |
| `js/sim/schematic.js` | código | pendiente |  |  |
| `js/sim/scope.js` | código | pendiente |  |  |
| `js/sim/solver.js` | código | pendiente |  |  |
| `js/sim/store.js` | código | pendiente |  |  |
| `js/sim/symbols.js` | código | pendiente |  |  |
| `js/sim/transient.js` | código | pendiente |  |  |
| `js/sim/view2d.js` | código | pendiente |  |  |
| `js/sim/view3d.js` | código | pendiente |  |  |
| `js/templates.js` | código | hecho | `templates.test.js` · `t-templates.cjs` | pinta la lista en el orden de `home-counts.js` (V6.05) |
| `js/theme-shots.js` | código | pendiente |  |  |
| `js/theme.js` | código | hecho | `theme` | V7.01 · 738 líneas sin ninguna prueba; `tests/theme.test.js` (45) cubre tablas, almacén, tinta del acento con el contraste medido a mano y el panel de la tuerca |
| `js/three-look.js` | código | pendiente |  |  |
| `js/tutorial.js` | código | pendiente |  |  |
| `js/versions-ui.js` | código | pendiente |  |  |
| `js/versions.js` | código | pendiente |  |  |
| `jsconfig.json` | dato | pendiente |  |  |
| `knowledge.md` | documento | pendiente |  |  |
| `llms.txt` | otro | pendiente |  |  |
| `login.html` | código | pendiente |  |  |
| `manifest.webmanifest` | dato | pendiente |  |  |
| `planes/ANALISIS-TEMARIO.md` | documento | pendiente |  |  |
| `planes/COORDINACION.md` | documento | pendiente |  |  |
| `planes/DESPUES-DE-LA-1.0.md` | documento | hecho | — | Lo grande especificado y sacado del plan: PCB, foto del montaje, galería, editor de piezas, importar, Monte Carlo, colaboración, tensión por red y asistente sin conexión |
| `planes/ESTADO.md` | documento | pendiente |  |  |
| `planes/FASES.md` | documento | hecho | — | Orden de cierre en 6 fases: veracidad con libros, V7, V9, limpieza, rendimiento medido y parte final |
| `planes/MATRIZ-F-V.md` | documento | pendiente |  |  |
| `planes/PLAN-VERIFICACION.md` | documento | pendiente |  |  |
| `planes/PLAN.md` | documento | pendiente |  |  |
| `planes/PROMPT-AUTONOMO.md` | documento | pendiente |  |  |
| `planes/REGISTRO.md` | documento | pendiente |  |  |
| `planes/cobertura/audit-focus.json` | dato | pendiente |  |  |
| `planes/cobertura/audit-states.json` | dato | pendiente |  |  |
| `planes/cobertura/cover-strings.json` | dato | pendiente |  |  |
| `planes/cobertura/cover-templates.json` | dato | pendiente |  |  |
| `planes/cobertura/diag-nodo.json` | dato | pendiente |  |  |
| `planes/cobertura/diag-nodo2.json` | dato | pendiente |  |  |
| `planes/cobertura/t-3d-edit.json` | dato | pendiente |  |  |
| `planes/cobertura/t-3d-parity.json` | dato | pendiente |  |  |
| `planes/cobertura/t-3d.json` | dato | pendiente |  |  |
| `planes/cobertura/t-555.json` | dato | pendiente |  |  |
| `planes/cobertura/t-a11y.json` | dato | pendiente |  |  |
| `planes/cobertura/t-account.json` | dato | pendiente |  |  |
| `planes/cobertura/t-analog.json` | dato | pendiente |  |  |
| `planes/cobertura/t-arduino.json` | dato | pendiente |  |  |
| `planes/cobertura/t-ask.json` | dato | pendiente |  |  |
| `planes/cobertura/t-atajos.json` | dato | pendiente |  |  |
| `planes/cobertura/t-audit-features.json` | dato | pendiente |  |  |
| `planes/cobertura/t-barra.json` | dato | pendiente |  |  |
| `planes/cobertura/t-blocks.json` | dato | pendiente |  |  |
| `planes/cobertura/t-board-views.json` | dato | pendiente |  |  |
| `planes/cobertura/t-bot.json` | dato | pendiente |  |  |
| `planes/cobertura/t-both-ways.json` | dato | pendiente |  |  |
| `planes/cobertura/t-brillo.json` | dato | pendiente |  |  |
| `planes/cobertura/t-bus.json` | dato | pendiente |  |  |
| `planes/cobertura/t-buttons-digital.json` | dato | pendiente |  |  |
| `planes/cobertura/t-buttons-digital2.json` | dato | pendiente |  |  |
| `planes/cobertura/t-buttons.json` | dato | pendiente |  |  |
| `planes/cobertura/t-captura.json` | dato | pendiente |  |  |
| `planes/cobertura/t-catalog-ui.json` | dato | pendiente |  |  |
| `planes/cobertura/t-challenge.json` | dato | pendiente |  |  |
| `planes/cobertura/t-chips.json` | dato | pendiente |  |  |
| `planes/cobertura/t-circuitos.json` | dato | pendiente |  |  |
| `planes/cobertura/t-clase.json` | dato | hecho | `cover-ui.cjs` | V6.11 · los controles de `clase.html` con su evidencia |
| `planes/cobertura/t-clock.json` | dato | pendiente |  |  |
| `planes/cobertura/t-model-dims.json` | dato | hecho | `cover-ui.cjs` | V8.02 · la evidencia de la sonda que mide el modelo contra la ficha |
| `planes/cobertura/t-model-shots.json` | dato | hecho | `cover-ui.cjs` | V8.07 · la evidencia de la sonda que captura cada pieza |
| `planes/cobertura/t-perf-3d.json` | dato | hecho | `cover-ui.cjs` | V8.10 · la evidencia de la sonda de rendimiento |
| `planes/cobertura/t-cuatro-vistas.json` | dato | pendiente |  |  |
| `planes/cobertura/t-debug.json` | dato | pendiente |  |  |
| `planes/cobertura/t-dht.json` | dato | pendiente |  |  |
| `planes/cobertura/t-digital-bands.json` | dato | pendiente |  |  |
| `planes/cobertura/t-digital-rows.json` | dato | pendiente |  |  |
| `planes/cobertura/t-digital-symbols.json` | dato | pendiente |  |  |
| `planes/cobertura/t-display.json` | dato | pendiente |  |  |
| `planes/cobertura/t-display3d-zoom.json` | dato | pendiente |  |  |
| `planes/cobertura/t-display3d.json` | dato | pendiente |  |  |
| `planes/cobertura/t-dist-extra.json` | dato | pendiente |  |  |
| `planes/cobertura/t-dist-lab.json` | dato | pendiente |  |  |
| `planes/cobertura/t-double.json` | dato | pendiente |  |  |
| `planes/cobertura/t-easiest.json` | dato | pendiente |  |  |
| `planes/cobertura/t-edit2d.json` | dato | pendiente |  |  |
| `planes/cobertura/t-empty.json` | dato | pendiente |  |  |
| `planes/cobertura/t-erc-panel.json` | dato | pendiente |  |  |
| `planes/cobertura/t-ficha.json` | dato | pendiente |  |  |
| `planes/cobertura/t-file.json` | dato | pendiente |  |  |
| `planes/cobertura/t-flow3d.json` | dato | pendiente |  |  |
| `planes/cobertura/t-gear.json` | dato | pendiente |  |  |
| `planes/cobertura/t-gizmo.json` | dato | pendiente |  |  |
| `planes/cobertura/t-guia-pdf.json` | dato | pendiente |  |  |
| `planes/cobertura/t-guide.json` | dato | pendiente |  |  |
| `planes/cobertura/t-head.json` | dato | pendiente |  |  |
| `planes/cobertura/t-home.json` | dato | pendiente |  |  |
| `planes/cobertura/t-i18n-scan.json` | dato | pendiente |  |  |
| `planes/cobertura/t-icons.json` | dato | pendiente |  |  |
| `planes/cobertura/t-keys.json` | dato | pendiente |  |  |
| `planes/cobertura/t-lab-drives.json` | dato | pendiente |  |  |
| `planes/cobertura/t-lab-save.json` | dato | pendiente |  |  |
| `planes/cobertura/t-lcd.json` | dato | pendiente |  |  |
| `planes/cobertura/t-lessons.json` | dato | pendiente |  |  |
| `planes/cobertura/t-lib-wiring.json` | dato | pendiente |  |  |
| `planes/cobertura/t-menu-all.json` | dato | pendiente |  |  |
| `planes/cobertura/t-menu-parity.json` | dato | pendiente |  |  |
| `planes/cobertura/t-menu.json` | dato | pendiente |  |  |
| `planes/cobertura/t-misiones.json` | dato | pendiente |  |  |
| `planes/cobertura/t-mobile.json` | dato | pendiente |  |  |
| `planes/cobertura/t-mount-2d.json` | dato | pendiente |  |  |
| `planes/cobertura/t-mount-3d.json` | dato | pendiente |  |  |
| `planes/cobertura/t-mute-parts.json` | dato | pendiente |  |  |
| `planes/cobertura/t-netview.json` | dato | pendiente |  |  |
| `planes/cobertura/t-note.json` | dato | pendiente |  |  |
| `planes/cobertura/t-perf.json` | dato | pendiente |  |  |
| `planes/cobertura/t-pla.json` | dato | pendiente |  |  |
| `planes/cobertura/t-placa-dibujo.json` | dato | pendiente |  |  |
| `planes/cobertura/t-placa.json` | dato | pendiente |  |  |
| `planes/cobertura/t-projects.json` | dato | pendiente |  |  |
| `planes/cobertura/t-rails-freeze.json` | dato | pendiente |  |  |
| `planes/cobertura/t-reto.json` | dato | hecho | `t-reto.cjs` | evidencia de los controles que pulsa `t-reto` |
| `planes/cobertura/t-rotate.json` | dato | pendiente |  |  |
| `planes/cobertura/t-sch-edit.json` | dato | pendiente |  |  |
| `planes/cobertura/t-scope.json` | dato | pendiente |  |  |
| `planes/cobertura/t-servo.json` | dato | pendiente |  |  |
| `planes/cobertura/t-share.json` | dato | pendiente |  |  |
| `planes/cobertura/t-shopping.json` | dato | pendiente |  |  |
| `planes/cobertura/t-sim-buttons.json` | dato | pendiente |  |  |
| `planes/cobertura/t-sim-store.json` | dato | pendiente |  |  |
| `planes/cobertura/t-sim.json` | dato | pendiente |  |  |
| `planes/cobertura/t-sonar.json` | dato | pendiente |  |  |
| `planes/cobertura/t-splitter.json` | dato | pendiente |  |  |
| `planes/cobertura/t-sync.json` | dato | pendiente |  |  |
| `planes/cobertura/t-temas.json` | dato | pendiente |  |  |
| `planes/cobertura/t-templates.json` | dato | pendiente |  |  |
| `planes/cobertura/t-traductor-botones.json` | dato | pendiente |  |  |
| `planes/cobertura/t-translator-v10.json` | dato | pendiente |  |  |
| `planes/cobertura/t-ttl.json` | dato | pendiente |  |  |
| `planes/cobertura/t-ui-vivo.json` | dato | pendiente |  |  |
| `planes/cobertura/t-versions.json` | dato | pendiente |  |  |
| `planes/cobertura/t-visual.json` | dato | pendiente |  |  |
| `planes/cobertura/t-wire-via.json` | dato | pendiente |  |  |
| `planes/cobertura/t-wokwi.json` | dato | pendiente |  |  |
| `planes/cobertura/t-ws2812.json` | dato | pendiente |  |  |
| `planes/cobertura/t-zorder.json` | dato | pendiente |  |  |
| `planes/cobertura/v4.js.json` | dato | pendiente |  |  |
| `planes/cobertura/v5.js.json` | dato | pendiente |  |  |
| `planes/cobertura/v6.js.json` | dato | pendiente |  |  |
| `planes/cobertura/v7.js.json` | dato | pendiente |  |  |
| `planes/huerfanos.json` | dato | pendiente |  |  |
| `planes/integrados.md` | documento | pendiente |  |  |
| `privacidad.html` | código | pendiente |  |  |
| `projects.html` | código | pendiente |  |  |
| `protoboard.html` | código | pendiente |  |  |
| `protoboard3d.html` | código | pendiente |  |  |
| `simulador.html` | código | pendiente |  |  |
| `start.html` | código | pendiente |  |  |
| `supabase/cloud.json` | dato | pendiente |  |  |
| `supabase/functions/delete-account/index.ts` | otro | pendiente |  |  |
| `supabase/migrations/0001_init.sql` | otro | pendiente |  |  |
| `supabase/migrations/0002_comunidad_y_clases.sql` | otro | pendiente |  |  |
| `sw.js` | código | pendiente |  |  |
| `tests/.tmp-icsp.html` | código | pendiente |  |  |
| `tests/.tmp-icsp.js` | código | pendiente |  |  |
| `tests/.tmp-icsp.png` | otro | pendiente |  |  |
| `tests/.tmp-led.js` | código | pendiente |  |  |
| `tests/account-data-ui.test.js` | código | hecho | `test.js` | V7.06 · traer y subir preferencias, exportar página a página y borrar la cuenta pidiendo el correo escrito |
| `tests/account-data.test.js` | código | pendiente |  |  |
| `tests/analog-convert.test.js` | código | pendiente |  |  |
| `tests/analog-parts.test.js` | código | pendiente |  |  |
| `tests/analysis.test.js` | código | pendiente |  |  |
| `tests/analyze.test.js` | código | pendiente |  |  |
| `tests/appearance.test.js` | código | pendiente |  |  |
| `tests/arduino-api.test.js` | código | hecho | `test.js` | V7.08 · la API del micro llamada directamente: analogWrite/analogRead, tone, shiftOut, interrupciones, arrays de bool y de String |
| `tests/arduino-compat.test.js` | código | pendiente |  |  |
| `tests/arduino-compilador.test.js` | código | hecho | `arduino-compilador` | V7.01 · 67 comprobaciones; deja `compiler.js` en 1 613/1 704 (94,7 %) con 0 líneas sin explicar |
| `tests/arduino-debug.test.js` | código | pendiente |  |  |
| `tests/arduino-errors.test.js` | código | hecho | `test.js` | V7.08 · SketchError con su línea, el sketch que se sale de un array y los mandos del depurador |
| `tests/arduino-peripherals.test.js` | código | hecho | `test.js` | V7.08 · servo con los márgenes del SG90, DHT, LCD de 40 columnas y tira WS2812 |
| `tests/arduino-placa.test.js` | código | pendiente |  |  |
| `tests/arduino-pulsein.test.js` | código | hecho | `test.js` | V7.08 · pulseIn con un sensor del montaje y el caso de que no haya eco |
| `tests/arduino-runtime.test.js` | código | pendiente |  |  |
| `tests/arduino-serial.test.js` | código | hecho | `test.js` | V7.08 · el puerto serie y los formatos de Print.cpp |
| `tests/arduino.test.js` | código | pendiente |  |  |
| `tests/asset-version.test.js` | código | pendiente |  |  |
| `tests/auth-session.test.js` | código | pendiente |  |  |
| `tests/banco-generado.test.js` | código | hecho | `banco-generado.test.js` | V5.15 · 3 200 circuitos generados con semilla fija, respuesta por fórmula cerrada |
| `tests/bench-phase-meter.js` | código | pendiente |  |  |
| `tests/bench-polarity.js` | código | pendiente |  |  |
| `tests/blocks.test.js` | código | pendiente |  |  |
| `tests/board-geometry.test.js` | código | hecho | `board-geometry.test.js` | V8.04 · la placa es una sola rejilla de 2,54 mm: paso, `e`→`f` a 7,62, rieles y canal |
| `tests/board-layout.test.js` | código | pendiente |  |  |
| `tests/board-views.test.js` | código | pendiente |  |  |
| `tests/bode.test.js` | código | pendiente |  |  |
| `tests/bot-auth.test.js` | código | pendiente |  |  |
| `tests/bot-eval.test.js` | código | pendiente |  |  |
| `tests/bot.test.js` | código | pendiente |  |  |
| `tests/bot/cases.json` | dato | pendiente |  |  |
| `tests/bridge.test.js` | código | pendiente |  |  |
| `tests/bus.test.js` | código | pendiente |  |  |
| `tests/bw-check.test.js` | código | pendiente |  |  |
| `tests/cable-surface.test.js` | código | pendiente |  |  |
| `tests/calc.test.js` | código | pendiente |  |  |
| `tests/catalog-all.test.js` | código | pendiente |  |  |
| `tests/catalog-chips.test.js` | código | pendiente |  |  |
| `tests/catalog.test.js` | código | pendiente |  |  |
| `tests/challenge.test.js` | código | hecho | `challenge.test.js` | V6.07 y V6.08 · 15 comprobaciones |
| `tests/chip-595.test.js` | código | pendiente |  |  |
| `tests/chip-symbols.test.js` | código | pendiente |  |  |
| `tests/circuitos-acoplamiento.test.js` | código | pendiente |  |  |
| `tests/circuitos-libro.test.js` | código | pendiente |  |  |
| `tests/circuitos-store.test.js` | código | pendiente |  |  |
| `tests/circuitos.test.js` | código | pendiente |  |  |
| `tests/classpack.test.js` | código | pendiente |  |  |
| `tests/clock.test.js` | código | pendiente |  |  |
| `tests/cloud.test.js` | código | pendiente |  |  |
| `tests/community.test.js` | código | pendiente |  |  |
| `tests/component-settings.test.js` | código | hecho | `test.js` | V7.13 · el panel de componentes: qué se puede cambiar de cada pieza y qué no, con el valor de vuelta |
| `tests/cuadripolos.test.js` | código | pendiente |  |  |
| `tests/datasheet.test.js` | código | pendiente |  |  |
| `tests/density.test.js` | código | pendiente |  |  |
| `tests/design-erc.test.js` | código | pendiente |  |  |
| `tests/design-i18n.test.js` | código | pendiente |  |  |
| `tests/design.test.js` | código | pendiente |  |  |
| `tests/determinism.test.js` | código | pendiente |  |  |
| `tests/dht.test.js` | código | pendiente |  |  |
| `tests/diagnose.test.js` | código | pendiente |  |  |
| `tests/differential.test.js` | código | pendiente |  |  |
| `tests/dificultad.test.js` | código | hecho | `dificultad.test.js` | V6.05 · la lista va de menos a más, sin saltos |
| `tests/digital-circuit-api.test.js` | código | hecho | `test.js` | V7.05 · geometría de cajas y patas, giro, espejo, altas y bajas, y circuitDepth |
| `tests/digital-history.test.js` | código | pendiente |  |  |
| `tests/digital-netlist.test.js` | código | pendiente |  |  |
| `tests/digital-schematic.test.js` | código | pendiente |  |  |
| `tests/digital.test.js` | código | pendiente |  |  |
| `tests/edge.test.js` | código | pendiente |  |  |
| `tests/editor-history.test.js` | código | pendiente |  |  |
| `tests/editor-persistence.test.js` | código | hecho | `test.js` | V7.02 · la importación validada, el tablero restaurado y los seis atajos |
| `tests/eeprom.test.js` | código | pendiente |  |  |
| `tests/elements.test.js` | código | pendiente |  |  |
| `tests/erc-golden.test.js` | código | pendiente |  |  |
| `tests/estado.test.js` | código | pendiente |  |  |
| `tests/explain.test.js` | código | pendiente |  |  |
| `tests/export.test.js` | código | pendiente |  |  |
| `tests/export-files.test.js` | código | hecho | `export-files` | V7.15 · el SVG autónomo, el PNG, el CSV y la descarga |
| `tests/export-pagina.test.js` | código | hecho | `export-pagina` | F1.17 · la hoja A4 con dibujo y la de texto que se parte sola |
| `tests/export-medidas.test.js` | código | hecho | `export-medidas` | F1.17 · medidas por elemento con prefijo y vacío donde no hay dato |
| `tests/export-tabla.test.js` | código | hecho | `export-tabla` | F1.17 · la tabla del Traductor: patas con red y materiales |
| `tests/export-hoja.test.js` | código | hecho | `export-hoja` | F1.17 · nombres, orden de páginas y CSV comunes a los cuatro entornos |
| `tests/export-project.test.js` | código | hecho | `export-project` | V7.01 · 15 comprobaciones; la mitad pura de `export-project.js` (configuración que viaja y lista de materiales), y sacó que `DEFS[c.type]` se indexaba sin comprobar |
| `tests/fasores.test.js` | código | pendiente |  |  |
| `tests/fixtures/banco-problemas.json` | dato | pendiente |  |  |
| `tests/fixtures/density-baseline-v9.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/1n4007.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas de su hoja |
| `tests/fixtures/hojas/1n4148.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas de su hoja |
| `tests/fixtures/hojas/2n2222.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas de su hoja |
| `tests/fixtures/hojas/7400.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/7402.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/7404.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/7408.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/7410.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74107.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74109.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/7411.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74112.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74113.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74114.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74123.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74125.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/7413.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74133.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74137.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74138.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74139.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/7414.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74147.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74148.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74151.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74153.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74155.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74157.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74158.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74160.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74161.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74162.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74163.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74164.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74165.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74166.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74168.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74169.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74170.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74173.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74174.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74175.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/7418.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74181.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74182.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/7419.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74190.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74191.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74192.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74193.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74194.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74195.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74196.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74197.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/7420.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/7421.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/7424.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74240.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74241.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74244.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74245.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74247.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74256.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74259.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74260.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74266.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/7427.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74273.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74279.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74280.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74283.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74290.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74293.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74298.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74299.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/7430.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/7432.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/7434.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74352.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/7436.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74375.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74377.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74378.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74379.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/7438.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74381.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74386.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74390.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74393.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74398.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74399.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/744060.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/7442.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/7443.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/7444.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/7447.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74490.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/7451.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/7454.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74541.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/7455.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/7458.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74595.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/7464.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74669.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74670.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/747266.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/7473.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/7474.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/7475.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/7476.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/7476A.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/7477.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/7483A.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/7485.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/7486.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/7487.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/7490.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/7492.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/7493.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/7495.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/74hc08.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas de su hoja |
| `tests/fixtures/hojas/PLA.json` | dato | hecho | `datasheet.test.js` | V8.01 · encapsulado DIP (MS-001) |
| `tests/fixtures/hojas/acs712.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas del tipo (Anexo G) |
| `tests/fixtures/hojas/arduino-uno.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas de su hoja |
| `tests/fixtures/hojas/battery.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas del tipo (Anexo G) |
| `tests/fixtures/hojas/bc547.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas de su hoja |
| `tests/fixtures/hojas/bridge.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas del tipo (Anexo G) |
| `tests/fixtures/hojas/buzzer.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas del tipo (Anexo G) |
| `tests/fixtures/hojas/capacitor.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas del tipo (Anexo G) |
| `tests/fixtures/hojas/capacitor_el.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas del tipo (Anexo G) |
| `tests/fixtures/hojas/dht11.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas de su hoja |
| `tests/fixtures/hojas/diode.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas del tipo (Anexo G) |
| `tests/fixtures/hojas/display.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas del tipo (Anexo G) |
| `tests/fixtures/hojas/esp32-devkit.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas de su hoja |
| `tests/fixtures/hojas/fuse.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas del tipo (Anexo G) |
| `tests/fixtures/hojas/ground.json` | dato | hecho | `datasheet.test.js` | V8.01 · fuente ideal: no tiene cuerpo |
| `tests/fixtures/hojas/hc-sr04.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas de su hoja |
| `tests/fixtures/hojas/iac.json` | dato | hecho | `datasheet.test.js` | V8.01 · fuente ideal: no tiene cuerpo |
| `tests/fixtures/hojas/impedance.json` | dato | hecho | `datasheet.test.js` | V8.01 · fuente ideal: no tiene cuerpo |
| `tests/fixtures/hojas/inductor.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas del tipo (Anexo G) |
| `tests/fixtures/hojas/isource.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas del tipo (Anexo G) |
| `tests/fixtures/hojas/isource_ac.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas del tipo (Anexo G) |
| `tests/fixtures/hojas/ldr.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas del tipo (Anexo G) |
| `tests/fixtures/hojas/led-5mm-red.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas de su hoja |
| `tests/fixtures/hojas/led.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas del tipo (Anexo G) |
| `tests/fixtures/hojas/lm311.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas del tipo (Anexo G) |
| `tests/fixtures/hojas/lm358.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas del tipo (Anexo G) |
| `tests/fixtures/hojas/lm7805.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas de su hoja |
| `tests/fixtures/hojas/mcu.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas del tipo (Anexo G) |
| `tests/fixtures/hojas/motor.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas del tipo (Anexo G) |
| `tests/fixtures/hojas/ne555.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas de su hoja |
| `tests/fixtures/hojas/npn.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas del tipo (Anexo G) |
| `tests/fixtures/hojas/opamp.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas del tipo (Anexo G) |
| `tests/fixtures/hojas/photodiode.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas del tipo (Anexo G) |
| `tests/fixtures/hojas/pnp.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas del tipo (Anexo G) |
| `tests/fixtures/hojas/pot-10k.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas de su hoja |
| `tests/fixtures/hojas/potentiometer.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas del tipo (Anexo G) |
| `tests/fixtures/hojas/pushbutton.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas del tipo (Anexo G) |
| `tests/fixtures/hojas/regulator.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas del tipo (Anexo G) |
| `tests/fixtures/hojas/res-1-4w.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas de su hoja |
| `tests/fixtures/hojas/resistor.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas del tipo (Anexo G) |
| `tests/fixtures/hojas/rpi-pico.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas de su hoja |
| `tests/fixtures/hojas/sg90.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas de su hoja |
| `tests/fixtures/hojas/switch.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas del tipo (Anexo G) |
| `tests/fixtures/hojas/thermistor.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas del tipo (Anexo G) |
| `tests/fixtures/hojas/transformer.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas del tipo (Anexo G) |
| `tests/fixtures/hojas/transistor.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas del tipo (Anexo G) |
| `tests/fixtures/hojas/vac.json` | dato | hecho | `datasheet.test.js` | V8.01 · fuente ideal: no tiene cuerpo |
| `tests/fixtures/hojas/vsource.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas del tipo (Anexo G) |
| `tests/fixtures/hojas/vsource_ac.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas del tipo (Anexo G) |
| `tests/fixtures/hojas/zener.json` | dato | hecho | `datasheet.test.js` | V8.01 · cotas del tipo (Anexo G) |
| `tests/fixtures/translator-circuits.json` | dato | pendiente |  |  |
| `tests/fixtures/translator-golden.json` | dato | pendiente |  |  |
| `tests/flow3d.test.js` | código | pendiente |  |  |
| `tests/guide.test.js` | código | pendiente |  |  |
| `tests/help.test.js` | código | hecho | `test.js` | V7.04 · las tres guías, la ventana de ayuda y el grupo del panel |
| `tests/helpers/browser-stub.js` | código | pendiente |  |  |
| `tests/helpers/physical-check.js` | código | pendiente |  |  |
| `tests/i18n.test.js` | código | pendiente |  |  |
| `tests/import-local.test.js` | código | pendiente |  |  |
| `tests/imports.test.js` | código | pendiente |  |  |
| `tests/ino.test.js` | código | pendiente |  |  |
| `tests/instrumentos.test.js` | código | pendiente |  |  |
| `tests/invariants.test.js` | código | pendiente |  |  |
| `tests/jwt.test.js` | código | pendiente |  |  |
| `tests/lab-engine.test.js` | código | hecho | `lab-engine` | V7.17 · el union-find con 100 circuitos aleatorios y la superficie del motor: altas, bajas, sincronización, buses y estado |
| `tests/lab-to-circuit.test.js` | código | pendiente |  |  |
| `tests/lab-to-table.test.js` | código | pendiente |  |  |
| `tests/lab.test.js` | código | pendiente |  |  |
| `tests/lcd.test.js` | código | pendiente |  |  |
| `tests/leak.test.js` | código | pendiente |  |  |
| `tests/lessons.test.js` | código | hecho | `lessons.test.js` | V6.09 · 19 comprobaciones |
| `tests/lib.test.js` | código | hecho | `lib.test.js` | V7.01 · 59 comprobaciones; `lib.js` pasa de 1 564/1 981 (417 huérfanas) a 1 874/1 991 (117), y sacó dos defectos reales |
| `tests/libro-digital.test.js` | código | hecho | `test.js` | V5.14 · el pinout del 74LS151 contra la figura del libro |
| `tests/libro-ejemplos.test.js` | código | hecho | `test.js` | V5.14 · tres ejemplos resueltos del libro, montados y comprobados contra el motor |
| `tests/limits.test.js` | código | pendiente |  |  |
| `tests/links.test.js` | código | pendiente |  |  |
| `tests/logic-proof.test.js` | código | pendiente |  |  |
| `tests/mcu-placas.test.js` | código | pendiente |  |  |
| `tests/menu-tree.test.js` | código | pendiente |  |  |
| `tests/metrics.test.js` | código | pendiente |  |  |
| `tests/mna.test.js` | código | pendiente |  |  |
| `tests/model-2d.test.js` | código | hecho | `model-2d.test.js` | V8.02 · el cuerpo de cada integrado contra su ficha, ±0,2 mm |
| `tests/model-3d.test.js` | código | hecho | `model-3d.test.js` | V8.03 · la caja del 3D contra la ficha, alto incluido, y que el 3D la saque de la tabla |
| `tests/models-source.test.js` | código | hecho | `models-source.test.js` | V8.08 y V8.09 · toda pieza que el 3D dibuja tiene ficha, y ninguna geometría se carga de fuera |
| `tests/modules.test.js` | código | pendiente |  |  |
| `tests/multiboard.test.js` | código | pendiente |  |  |
| `tests/mute-parts.test.js` | código | pendiente |  |  |
| `tests/ne555-behaviour.test.js` | código | pendiente |  |  |
| `tests/ne555-model.test.js` | código | pendiente |  |  |
| `tests/ne555-symbol.test.js` | código | pendiente |  |  |
| `tests/ne555.test.js` | código | pendiente |  |  |
| `tests/net-view.test.js` | código | pendiente |  |  |
| `tests/parity-attrs.test.js` | código | pendiente |  |  |
| `tests/parity.test.js` | código | pendiente |  |  |
| `tests/pcb-board.test.js` | código | pendiente |  |  |
| `tests/perf.test.js` | código | pendiente |  |  |
| `tests/piezas-2d.test.js` | código | hecho | `piezas-2d.test.js` | V8.13 · la tabla de cuerpos contra las 28 fichas, ±0,2 mm |
| `tests/plotter-window.test.js` | código | hecho | `test.js` | V7.07 · la ventana del trazador serie: líneas partidas, pausa, CSV y dibujo |
| `tests/plotter.test.js` | código | pendiente |  |  |
| `tests/plantillas-40.test.js` | código | hecho | `plantillas-40.test.js` | V6.04 · 41 comprobaciones, una por plantilla |
| `tests/portada-cifras.test.js` | código | hecho | `portada-cifras.test.js` | V6.00 · la frase de la portada cuenta, no escribe |
| `tests/potencia.test.js` | código | pendiente |  |  |
| `tests/project-format.test.js` | código | pendiente |  |  |
| `tests/project-model.test.js` | código | pendiente |  |  |
| `tests/pwa.test.js` | código | pendiente |  |  |
| `tests/repro-multiboard.js` | código | pendiente |  |  |
| `tests/rotate.test.js` | código | pendiente |  |  |
| `tests/rows.test.js` | código | pendiente |  |  |
| `tests/scope-sim.test.js` | código | pendiente |  |  |
| `tests/scope.test.js` | código | pendiente |  |  |
| `tests/scope-window.test.js` | código | hecho | `scope-window` | V7.01 · 43 comprobaciones; la ventana del osciloscopio entera sobre el DOM de mentira |
| `tests/sequential.test.js` | código | pendiente |  |  |
| `tests/servo.test.js` | código | pendiente |  |  |
| `tests/share-url.test.js` | código | pendiente |  |  |
| `tests/shopping.test.js` | código | pendiente |  |  |
| `tests/sim-scope.test.js` | código | hecho | `test.js` | V7.03 · la ventana del osciloscopio analógico |
| `tests/sim-store.test.js` | código | pendiente |  |  |
| `tests/sim-wires.test.js` | código | pendiente |  |  |
| `tests/sim.test.js` | código | pendiente |  |  |
| `tests/solver.test.js` | código | pendiente |  |  |
| `tests/sonar.test.js` | código | pendiente |  |  |
| `tests/status-text.test.js` | código | pendiente |  |  |
| `tests/strips.test.js` | código | pendiente |  |  |
| `tests/sub-layout.test.js` | código | pendiente |  |  |
| `tests/superposicion.test.js` | código | pendiente |  |  |
| `tests/symbology.test.js` | código | pendiente |  |  |
| `tests/symbols.test.js` | código | pendiente |  |  |
| `tests/table-to-board.test.js` | código | pendiente |  |  |
| `tests/templates.test.js` | código | pendiente |  |  |
| `tests/teoremas.test.js` | código | pendiente |  |  |
| `tests/thumb.test.js` | código | pendiente |  |  |
| `tests/theme.test.js` | código | hecho | `theme` | V7.01 · el tema compartido, con 45 comprobaciones |
| `tests/theme-api.test.js` | código | hecho | `test.js` | V7.14 · la API de tema: aplicar, leer, guardar y avisar; ocho comprobaciones |
| `tests/timing.test.js` | código | pendiente |  |  |
| `tests/trafo.test.js` | código | pendiente |  |  |
| `tests/transient.test.js` | código | pendiente |  |  |
| `tests/translator-bandas.test.js` | código | hecho | `translator-bandas` | V7.18 · las bandas de la resistencia por `window.WIREBOARD_RES` |
| `tests/translator-coverage.test.js` | código | pendiente |  |  |
| `tests/translator-golden.test.js` | código | pendiente |  |  |
| `tests/translator-quality.test.js` | código | pendiente |  |  |
| `tests/translator-v10.test.js` | código | pendiente |  |  |
| `tests/translator.test.js` | código | pendiente |  |  |
| `tests/trifasica.test.js` | código | pendiente |  |  |
| `tests/truth-blocks.test.js` | código | pendiente |  |  |
| `tests/truth-e2e.test.js` | código | pendiente |  |  |
| `tests/truth-table.test.js` | código | pendiente |  |  |
| `tests/ttl-extra.test.js` | código | pendiente |  |  |
| `tests/units.test.js` | código | pendiente |  |  |
| `tests/vectors.test.js` | código | pendiente |  |  |
| `tests/versions.test.js` | código | pendiente |  |  |
| `tests/vhdl.test.js` | código | pendiente |  |  |
| `tests/visual-baseline/digital-1366.png` | otro | pendiente |  |  |
| `tests/visual-baseline/digital-390.png` | otro | pendiente |  |  |
| `tests/visual-baseline/digital2d-1366.png` | otro | pendiente |  |  |
| `tests/visual-baseline/digital2d-390.png` | otro | pendiente |  |  |
| `tests/visual-baseline/home-1366.png` | otro | pendiente |  |  |
| `tests/visual-baseline/home-390.png` | otro | pendiente |  |  |
| `tests/visual-baseline/home-menu-1366.png` | otro | pendiente |  |  |
| `tests/visual-baseline/home-menu-390.png` | otro | pendiente |  |  |
| `tests/visual-baseline/index-1366.png` | otro | pendiente |  |  |
| `tests/visual-baseline/index-390.png` | otro | pendiente |  |  |
| `tests/visual-baseline/login-1366.png` | otro | pendiente |  |  |
| `tests/visual-baseline/login-390.png` | otro | pendiente |  |  |
| `tests/visual-baseline/protoboard-1366.png` | otro | pendiente |  |  |
| `tests/visual-baseline/protoboard-390.png` | otro | pendiente |  |  |
| `tests/visual-baseline/protoboard3d-1366.png` | otro | pendiente |  |  |
| `tests/visual-baseline/protoboard3d-390.png` | otro | pendiente |  |  |
| `tests/visual-baseline/simulador-1366.png` | otro | pendiente |  |  |
| `tests/visual-baseline/simulador-390.png` | otro | pendiente |  |  |
| `tests/wire-via.test.js` | código | pendiente |  |  |
| `tests/wokwi.test.js` | código | pendiente |  |  |
| `tests/ws2812.test.js` | código | pendiente |  |  |
| `tools/_a11y.cjs` | código | pendiente |  |  |
| `tools/_golden-cases.cjs` | código | pendiente |  |  |
| `tools/_pw.cjs` | código | pendiente |  |  |
| `tools/_tipos-traductor.cjs` | código | hecho | `t-models-all.cjs` | V8.07 · la tabla del motor y el circuito de prueba del traductor, en un solo sitio |
| `tools/asset-version.cjs` | código | pendiente |  |  |
| `tools/audit-align.cjs` | código | pendiente |  |  |
| `tools/audit-catalog.cjs` | código | pendiente |  |  |
| `tools/audit-contrast.cjs` | código | pendiente |  |  |
| `tools/audit-dist.cjs` | código | pendiente |  |  |
| `tools/audit-focus.cjs` | código | pendiente |  |  |
| `tools/audit-integrity.cjs` | código | pendiente |  |  |
| `tools/audit-pages.cjs` | código | pendiente |  |  |
| `tools/audit-states.cjs` | código | pendiente |  |  |
| `tools/audit-style.cjs` | código | pendiente |  |  |
| `tools/audit-symbols.mjs` | código | pendiente |  |  |
| `tools/bot-catalog.mjs` | código | pendiente |  |  |
| `tools/bot-eval.mjs` | código | pendiente |  |  |
| `tools/build-deploy.js` | código | pendiente |  |  |
| `tools/button-audit.cjs` | código | pendiente |  |  |
| `tools/bw-check.cjs` | código | pendiente |  |  |
| `tools/cover-all.cjs` | código | pendiente |  |  |
| `tools/cover-chips.cjs` | código | pendiente |  |  |
| `tools/cover-files.cjs` | código | pendiente |  |  |
| `tools/cover-lines.cjs` | código | hecho | `cover-lines` | V7.01 · mide línea a línea con V8; resuelve **cada proceso por separado** y une los resultados —antes juntaba los rangos de todos en una lista y el último borraba lo que halló el primero, y de ahí salía un 53,9 % que no era verdad—. Lee `tools/lines-allow.json` para las defensivas |
| `tools/cover-chrome.cjs` | código | hecho | `cover-chrome` | V7.04 · corre las sondas con BW_COV=1 y traduce URL a ruta del repositorio; los rangos los resuelve `cover-lines`, que ya sabe hacerlo |
| `tools/cover-orphans.cjs` | código | pendiente |  |  |
| `tools/cover-parts.cjs` | código | pendiente |  |  |
| `tools/cover-plan.cjs` | código | pendiente |  |  |
| `tools/cover-report.cjs` | código | pendiente |  |  |
| `tools/cover-strings.cjs` | código | pendiente |  |  |
| `tools/cover-templates.cjs` | código | pendiente |  |  |
| `tools/cover-ui.cjs` | código | pendiente |  |  |
| `tools/coverage-map.cjs` | código | pendiente |  |  |
| `tools/dup-report.cjs` | código | pendiente |  |  |
| `tools/fetch-fonts.mjs` | código | pendiente |  |  |
| `tools/fetch-vectors.mjs` | código | pendiente |  |  |
| `tools/imports.cjs` | código | pendiente |  |  |
| `tools/lint-allow.cjs` | código | pendiente |  |  |
| `tools/lint-allow.json` | dato | pendiente |  |  |
| `tools/lint-rules.cjs` | código | pendiente |  |  |
| `tools/lines-allow.json` | código | hecho | `cover-lines` | V7.01 · las **defensivas**: 91 líneas de `compiler.js` que no se pueden provocar desde una prueba —`catch` de guarda, `default:` que el parser no produce, fallbacks de un símbolo que siempre existe—, cada una con su motivo escrito. `cover-lines` la lee y las resta de las huérfanas |
| `tools/make-density-baseline.cjs` | código | pendiente |  |  |
| `tools/make-icons.cjs` | código | pendiente |  |  |
| `tools/make-translator-fixtures.cjs` | código | pendiente |  |  |
| `tools/make-translator-golden.cjs` | código | pendiente |  |  |
| `tools/probe-noise.cjs` | código | pendiente |  |  |
| `tools/render-multiboard.js` | código | pendiente |  |  |
| `tools/run-probes.cjs` | código | pendiente |  |  |
| `tools/schema-lite.cjs` | código | pendiente |  |  |
| `tools/serve.js` | código | pendiente |  |  |
| `tools/shots-3d.cjs` | código | pendiente |  |  |
| `tools/shots-home.cjs` | código | pendiente |  |  |
| `tools/shots-pasos.mjs` | código | pendiente |  |  |
| `tools/shots-simbolos.cjs` | código | pendiente |  |  |
| `tools/shots-temas.cjs` | código | pendiente |  |  |
| `tools/shots-traductor.cjs` | código | pendiente |  |  |
| `tools/shots-ui.cjs` | código | pendiente |  |  |
| `tools/sw-version.cjs` | código | pendiente |  |  |
| `tools/t-3d-edit.cjs` | código | pendiente |  |  |
| `tools/t-3d-parity.cjs` | código | pendiente |  |  |
| `tools/t-3d.cjs` | código | pendiente |  |  |
| `tools/t-555.cjs` | código | pendiente |  |  |
| `tools/t-a11y.cjs` | código | pendiente |  |  |
| `tools/t-account.cjs` | código | pendiente |  |  |
| `tools/t-all-chips.cjs` | código | pendiente |  |  |
| `tools/t-analog.cjs` | código | pendiente |  |  |
| `tools/t-anchos.cjs` | código | pendiente |  |  |
| `tools/t-arduino.cjs` | código | pendiente |  |  |
| `tools/t-ask.cjs` | código | hecho | `t-ask.cjs` | V6.10 · también pregunta antes de pisar un sketch |
| `tools/t-atajos.cjs` | código | pendiente |  |  |
| `tools/t-audit-features.cjs` | código | pendiente |  |  |
| `tools/t-auditoria.cjs` | código | pendiente |  |  |
| `tools/t-barra.cjs` | código | pendiente |  |  |
| `tools/t-blocks.cjs` | código | pendiente |  |  |
| `tools/t-board-views.cjs` | código | pendiente |  |  |
| `tools/t-bot.cjs` | código | pendiente |  |  |
| `tools/t-both-ways.cjs` | código | pendiente |  |  |
| `tools/t-brillo.cjs` | código | pendiente |  |  |
| `tools/t-bus.cjs` | código | pendiente |  |  |
| `tools/t-buttons-digital.cjs` | código | pendiente |  |  |
| `tools/t-buttons-digital2.cjs` | código | pendiente |  |  |
| `tools/t-buttons.cjs` | código | pendiente |  |  |
| `tools/t-cache.cjs` | código | pendiente |  |  |
| `tools/t-captura.cjs` | código | pendiente |  |  |
| `tools/t-catalog-ui.cjs` | código | pendiente |  |  |
| `tools/t-challenge.cjs` | código | pendiente |  |  |
| `tools/t-chips.cjs` | código | pendiente |  |  |
| `tools/t-circuitos.cjs` | código | pendiente |  |  |
| `tools/t-clase.cjs` | código | hecho | `t-clase.cjs` | V6.11 · 19 comprobaciones, de la descarga del paquete al CSV de la hoja |
| `tools/t-clock.cjs` | código | pendiente |  |  |
| `tools/t-csp.cjs` | código | pendiente |  |  |
| `tools/t-cuatro-vistas.cjs` | código | pendiente |  |  |
| `tools/t-debug.cjs` | código | pendiente |  |  |
| `tools/t-dht.cjs` | código | pendiente |  |  |
| `tools/t-digital-bands.cjs` | código | pendiente |  |  |
| `tools/t-digital-rows.cjs` | código | pendiente |  |  |
| `tools/t-digital-symbols.cjs` | código | pendiente |  |  |
| `tools/t-display.cjs` | código | pendiente |  |  |
| `tools/t-display3d-zoom.cjs` | código | pendiente |  |  |
| `tools/t-display3d.cjs` | código | pendiente |  |  |
| `tools/t-dist-extra.cjs` | código | pendiente |  |  |
| `tools/t-dist-lab.cjs` | código | pendiente |  |  |
| `tools/t-dist-pages.cjs` | código | pendiente |  |  |
| `tools/t-double.cjs` | código | pendiente |  |  |
| `tools/t-easiest.cjs` | código | pendiente |  |  |
| `tools/t-edit2d.cjs` | código | pendiente |  |  |
| `tools/t-empty.cjs` | código | pendiente |  |  |
| `tools/t-erc-panel.cjs` | código | pendiente |  |  |
| `tools/t-ficha.cjs` | código | pendiente |  |  |
| `tools/t-file.cjs` | código | pendiente |  |  |
| `tools/t-flow3d.cjs` | código | pendiente |  |  |
| `tools/t-fonts.cjs` | código | pendiente |  |  |
| `tools/t-fuentes.cjs` | código | pendiente |  |  |
| `tools/t-gate.cjs` | código | pendiente |  |  |
| `tools/t-gear.cjs` | código | pendiente |  |  |
| `tools/t-gizmo.cjs` | código | pendiente |  |  |
| `tools/t-guia-pdf.cjs` | código | pendiente |  |  |
| `tools/t-guide.cjs` | código | pendiente |  |  |
| `tools/t-head.cjs` | código | pendiente |  |  |
| `tools/t-home.cjs` | código | pendiente |  |  |
| `tools/t-i18n-scan.cjs` | código | pendiente |  |  |
| `tools/t-i18n.cjs` | código | pendiente |  |  |
| `tools/t-icons.cjs` | código | pendiente |  |  |
| `tools/t-keys.cjs` | código | pendiente |  |  |
| `tools/t-lab-drives.cjs` | código | pendiente |  |  |
| `tools/t-lab-save.cjs` | código | pendiente |  |  |
| `tools/t-lcd.cjs` | código | pendiente |  |  |
| `tools/t-lessons.cjs` | código | hecho | `t-lessons.cjs` | V6.10 · cada paso abre el ejemplo que promete |
| `tools/t-lib-wiring.cjs` | código | pendiente |  |  |
| `tools/t-menu-all.cjs` | código | pendiente |  |  |
| `tools/t-menu-parity.cjs` | código | pendiente |  |  |
| `tools/t-menu.cjs` | código | pendiente |  |  |
| `tools/t-migrate.cjs` | código | pendiente |  |  |
| `tools/t-misiones.cjs` | código | pendiente |  |  |
| `tools/t-mobile.cjs` | código | pendiente |  |  |
| `tools/t-model-dims.cjs` | código | hecho | `t-model-dims.cjs` | V8.02 y V8.03 · mide el SVG del 2D y el `Box3` del 3D contra la ficha |
| `tools/t-model-shots.cjs` | código | hecho | `t-model-shots.cjs` | V8.07 · una captura desde arriba de cada integrado, a `shots/piezas/` |
| `tools/t-model-shots-piezas.cjs` | código | hecho | `t-model-shots-piezas.cjs` | V8.07 · las 43 que faltaban: los 33 tipos del traductor montados y las 10 piezas del esquemático |
| `tools/t-editor-rotate.cjs` | código | hecho | `t-editor-rotate.cjs` | V8.12 · los 34 tipos del editor en los cuatro giros, medidos en el DOM |
| `tools/t-model-dims-piezas.cjs` | código | hecho | `t-model-dims-piezas.cjs` | V8.13 · mide el cuerpo de las 28 piezas del traductor contra su ficha y vigila que la deuda declarada sea exacta |
| `tools/t-perf-3d.cjs` | código | hecho | `t-perf-3d.cjs` | V8.10 · fotogramas pintados por segundo con 40 integrados, despierto y en reposo |
| `tools/t-models-all.cjs` | código | pendiente |  |  |
| `tools/t-canvas.cjs` | código | hecho | `t-canvas.cjs` | V8.13 · el Arduino dibujado a la izquierda de la placa cabe en el lienzo, y mide los 68,6 mm de su ficha |
| `tools/t-mount-overlap.cjs` | código | hecho | `t-mount-overlap.cjs` | V8.14 · cuenta las parejas de piezas dibujadas una encima de otra en cinco circuitos y exige 0 |
| `tools/t-mount-2d.cjs` | código | pendiente |  |  |
| `tools/t-mount-3d.cjs` | código | pendiente |  |  |
| `tools/t-mute-parts.cjs` | código | pendiente |  |  |
| `tools/t-netview.cjs` | código | pendiente |  |  |
| `tools/t-note.cjs` | código | pendiente |  |  |
| `tools/t-perf.cjs` | código | pendiente |  |  |
| `tools/t-pla.cjs` | código | pendiente |  |  |
| `tools/t-placa-dibujo.cjs` | código | pendiente |  |  |
| `tools/t-placa.cjs` | código | pendiente |  |  |
| `tools/t-print.cjs` | código | pendiente |  |  |
| `tools/t-projects.cjs` | código | pendiente |  |  |
| `tools/t-public.cjs` | código | pendiente |  |  |
| `tools/t-puerta-rota.cjs` | código | pendiente |  |  |
| `tools/t-pwa.cjs` | código | pendiente |  |  |
| `tools/t-rails-freeze.cjs` | código | pendiente |  |  |
| `tools/t-reto.cjs` | código | hecho | `t-reto.cjs` | V6.07 · corrige un reto en el navegador, de verdad |
| `tools/t-rotate.cjs` | código | pendiente |  |  |
| `tools/t-sch-edit.cjs` | código | pendiente |  |  |
| `tools/t-scope.cjs` | código | pendiente |  |  |
| `tools/t-servo.cjs` | código | pendiente |  |  |
| `tools/t-share.cjs` | código | pendiente |  |  |
| `tools/t-shopping.cjs` | código | pendiente |  |  |
| `tools/t-sim-buttons.cjs` | código | pendiente |  |  |
| `tools/t-sim-store.cjs` | código | pendiente |  |  |
| `tools/t-sim.cjs` | código | pendiente |  |  |
| `tools/t-sonar.cjs` | código | pendiente |  |  |
| `tools/t-splitter.cjs` | código | pendiente |  |  |
| `tools/t-sync.cjs` | código | pendiente |  |  |
| `tools/t-temas.cjs` | código | pendiente |  |  |
| `tools/t-templates.cjs` | código | hecho | `t-templates.cjs` | V6.06 · abre las 40 y mira el contenido, no el 200; V6.10 · las 40 por su tarjeta |
| `tools/t-traductor-botones.cjs` | código | pendiente |  |  |
| `tools/t-translator-v10.cjs` | código | pendiente |  |  |
| `tools/t-tres-pasos.cjs` | código | pendiente |  |  |
| `tools/t-ttl.cjs` | código | pendiente |  |  |
| `tools/t-ui-vivo.cjs` | código | pendiente |  |  |
| `tools/t-versions.cjs` | código | pendiente |  |  |
| `tools/t-visual.cjs` | código | pendiente |  |  |
| `tools/t-wire-via.cjs` | código | pendiente |  |  |
| `tools/t-wokwi.cjs` | código | pendiente |  |  |
| `tools/t-ws2812.cjs` | código | pendiente |  |  |
| `tools/t-zorder.cjs` | código | pendiente |  |  |
| `tools/temario-check.cjs` | código | pendiente |  |  |
| `tools/test.js` | código | pendiente |  |  |
| `tools/trace-555.cjs` | código | pendiente |  |  |
| `tools/ui-manifest.json` | dato | pendiente |  |  |
| `tools/visual-diff.cjs` | código | pendiente |  |  |
| `translator.js` | código | pendiente |  |  |
| `vendor/blockly/blockly.min.js` | código | pendiente |  |  |
| `vendor/fonts/dm-mono-400.woff2` | otro | pendiente |  |  |
| `vendor/fonts/dm-mono-500.woff2` | otro | pendiente |  |  |
| `vendor/fonts/familjen-grotesk-400.woff2` | otro | pendiente |  |  |
| `vendor/fonts/familjen-grotesk-500.woff2` | otro | pendiente |  |  |
| `vendor/fonts/familjen-grotesk-600.woff2` | otro | pendiente |  |  |
| `vendor/fonts/jetbrains-mono-400.woff2` | otro | pendiente |  |  |
| `vendor/fonts/jetbrains-mono-500.woff2` | otro | pendiente |  |  |
| `vendor/fonts/jetbrains-mono-700.woff2` | otro | pendiente |  |  |
| `vendor/supabase-js/README.md` | documento | pendiente |  |  |
| `vendor/supabase-js/supabase.mjs` | código | pendiente |  |  |
| `vendor/three/addons/controls/OrbitControls.js` | código | pendiente |  |  |
| `vendor/three/addons/environments/RoomEnvironment.js` | código | pendiente |  |  |
| `vendor/three/addons/geometries/RoundedBoxGeometry.js` | código | pendiente |  |  |
| `vendor/three/build/three.module.js` | código | pendiente |  |  |
| `vercel.json` | dato | pendiente |  |  |

## I-5 · Suites

| Suite | Estado | Comprobaciones | Nota |
| --- | --- | --- | --- |
| `tests/account-data.test.js` | pendiente |  |  |
| `tests/analog-convert.test.js` | pendiente |  |  |
| `tests/analog-parts.test.js` | pendiente |  |  |
| `tests/analysis.test.js` | pendiente |  |  |
| `tests/analyze.test.js` | pendiente |  |  |
| `tests/appearance.test.js` | pendiente |  |  |
| `tests/arduino-compat.test.js` | pendiente |  |  |
| `tests/arduino-debug.test.js` | pendiente |  |  |
| `tests/arduino-placa.test.js` | pendiente |  |  |
| `tests/arduino-runtime.test.js` | pendiente |  |  |
| `tests/arduino.test.js` | pendiente |  |  |
| `tests/arduino-compilador.test.js` | hecho | 67 | V7.01 · el compilador rama a rama: léxico, preprocesador, análisis, conversiones, String, ámbitos, núcleo, bibliotecas, placas. Deja `compiler.js` en 1 613/1 704 (94,7 %) con 0 líneas sin explicar |
| `tests/asset-version.test.js` | pendiente |  |  |
| `tests/auth-session.test.js` | pendiente |  |  |
| `tests/blocks.test.js` | pendiente |  |  |
| `tests/banco-generado.test.js` | hecho | 4 | V5.15 · 3 200 circuitos con respuesta de antemano: divisores, RC, RLC y puentes, con semilla fija |
| `tests/board-geometry.test.js` | hecho | 8 | V8.04 · paso 2,54 · `e`→`f` 7,62 · rieles en la misma rejilla |
| `tests/board-layout.test.js` | pendiente |  |  |
| `tests/board-views.test.js` | pendiente |  |  |
| `tests/bode.test.js` | pendiente |  |  |
| `tests/bot-auth.test.js` | pendiente |  |  |
| `tests/bot-eval.test.js` | pendiente |  |  |
| `tests/bot.test.js` | pendiente |  |  |
| `tests/bridge.test.js` | pendiente |  |  |
| `tests/bus.test.js` | pendiente |  |  |
| `tests/bw-check.test.js` | pendiente |  |  |
| `tests/cable-surface.test.js` | pendiente |  |  |
| `tests/calc.test.js` | pendiente |  |  |
| `tests/catalog-all.test.js` | pendiente |  |  |
| `tests/catalog-chips.test.js` | pendiente |  |  |
| `tests/catalog.test.js` | pendiente |  |  |
| `tests/challenge.test.js` | hecho | 15 | V6.07/V6.08 · 20 retos y el motor |
| `tests/chip-595.test.js` | pendiente |  |  |
| `tests/chip-symbols.test.js` | pendiente |  |  |
| `tests/circuitos-acoplamiento.test.js` | pendiente |  |  |
| `tests/circuitos-libro.test.js` | pendiente |  |  |
| `tests/circuitos-store.test.js` | pendiente |  |  |
| `tests/circuitos.test.js` | pendiente |  |  |
| `tests/classpack.test.js` | pendiente |  |  |
| `tests/clock.test.js` | pendiente |  |  |
| `tests/cloud.test.js` | pendiente |  |  |
| `tests/community.test.js` | pendiente |  |  |
| `tests/component-settings.test.js` | hecho | 15 | V7.13 · el panel de componentes: cada tipo declara qué se puede cambiar, los valores vuelven al motor y lo que no se puede tocar no se toca |
| `tests/cuadripolos.test.js` | pendiente |  |  |
| `tests/datasheet.test.js` | pendiente |  |  |
| `tests/density.test.js` | pendiente |  |  |
| `tests/design-erc.test.js` | pendiente |  |  |
| `tests/design-i18n.test.js` | pendiente |  |  |
| `tests/design.test.js` | pendiente |  |  |
| `tests/determinism.test.js` | pendiente |  |  |
| `tests/dht.test.js` | pendiente |  |  |
| `tests/diagnose.test.js` | pendiente |  |  |
| `tests/differential.test.js` | pendiente |  |  |
| `tests/dificultad.test.js` | hecho | 9 | V6.05 · orden por nivel y tiempo, sin escalones que falten |
| `tests/digital-history.test.js` | pendiente |  |  |
| `tests/digital-netlist.test.js` | pendiente |  |  |
| `tests/digital-schematic.test.js` | pendiente |  |  |
| `tests/digital.test.js` | pendiente |  |  |
| `tests/edge.test.js` | pendiente |  |  |
| `tests/editor-history.test.js` | pendiente |  |  |
| `tests/eeprom.test.js` | pendiente |  |  |
| `tests/elements.test.js` | pendiente |  |  |
| `tests/erc-golden.test.js` | pendiente |  |  |
| `tests/estado.test.js` | pendiente |  |  |
| `tests/explain.test.js` | pendiente |  |  |
| `tests/export.test.js` | pendiente |  |  |
| `tests/export-pagina.test.js` | hecho | 6 | F1.17 · A4 a 1240, título/subtítulo/pie, línea por renglón y tabla larga repartida sin perder filas |
| `tests/export-medidas.test.js` | hecho | 6 | F1.17 · una fila por elemento, unidad con prefijo, vacío donde no hay medida y CSV con cabecera |
| `tests/export-tabla.test.js` | hecho | 8 | F1.17 · una fila por pata con red, materiales por tipo con las referencias ordenadas, y el CSV de dos secciones |
| `tests/export-hoja.test.js` | hecho | 11 | F1.17 · nombres estables, páginas en orden y numeradas, CSV con BOM/CRLF y entrecomillado |
| `tests/export-files.test.js` | hecho | 11 | V7.15 · estructura del SVG (estilo delante, fondo detrás), variables de tema, CSV, descarga, SVG como archivo y el caso de que el navegador no dé PNG |
| `tests/export-project.test.js` | hecho | 15 | V7.01 · el JSON que vuelve a entrar y la lista de materiales agrupada |
| `tests/fasores.test.js` | pendiente |  |  |
| `tests/flow3d.test.js` | pendiente |  |  |
| `tests/guide.test.js` | pendiente |  |  |
| `tests/i18n.test.js` | pendiente |  |  |
| `tests/import-local.test.js` | pendiente |  |  |
| `tests/imports.test.js` | pendiente |  |  |
| `tests/ino.test.js` | pendiente |  |  |
| `tests/instrumentos.test.js` | pendiente |  |  |
| `tests/invariants.test.js` | pendiente |  |  |
| `tests/jwt.test.js` | pendiente |  |  |
| `tests/lab-engine.test.js` | hecho | 27 | V7.17 · 100 circuitos aleatorios contra la cuenta a mano, y la superficie del motor: numeración, errores, sincronización con el esquema, buses, tiras y estado eléctrico |
| `tests/lab-to-circuit.test.js` | pendiente |  |  |
| `tests/lab-to-table.test.js` | pendiente |  |  |
| `tests/lab.test.js` | pendiente |  |  |
| `tests/lcd.test.js` | pendiente |  |  |
| `tests/leak.test.js` | pendiente |  |  |
| `tests/lessons.test.js` | hecho | 19 | V6.09 · cinco lecciones y sus ejemplos |
| `tests/lib.test.js` | hecho | 59 | V7.01 · el flotante, la RAM, los visores y el osciloscopio; 417 → 117 huérfanas |
| `tests/limits.test.js` | pendiente |  |  |
| `tests/links.test.js` | hecho | 5 | V1.20 · estaba escrita y **no se ejecutaba**: registrada el 1 nov (V6.05) |
| `tests/logic-proof.test.js` | pendiente |  |  |
| `tests/mcu-placas.test.js` | pendiente |  |  |
| `tests/menu-tree.test.js` | pendiente |  |  |
| `tests/metrics.test.js` | pendiente |  |  |
| `tests/mna.test.js` | pendiente |  |  |
| `tests/modules.test.js` | pendiente |  |  |
| `tests/multiboard.test.js` | pendiente |  |  |
| `tests/mute-parts.test.js` | pendiente |  |  |
| `tests/ne555-behaviour.test.js` | pendiente |  |  |
| `tests/ne555-model.test.js` | pendiente |  |  |
| `tests/ne555-symbol.test.js` | pendiente |  |  |
| `tests/ne555.test.js` | pendiente |  |  |
| `tests/net-view.test.js` | pendiente |  |  |
| `tests/parity-attrs.test.js` | pendiente |  |  |
| `tests/parity.test.js` | pendiente |  |  |
| `tests/pcb-board.test.js` | pendiente |  |  |
| `tests/perf.test.js` | pendiente |  |  |
| `tests/piezas-2d.test.js` | hecho | 9 | V8.13 · tabla de cuerpos = ficha, y el dibujo la pide |
| `tests/plantillas-40.test.js` | hecho | 41 | V6.04 · una comprobación por plantilla |
| `tests/plotter.test.js` | pendiente |  |  |
| `tests/portada-cifras.test.js` | hecho | 9 | V6.00 · cifras contadas, no escritas |
| `tests/potencia.test.js` | pendiente |  |  |
| `tests/project-format.test.js` | pendiente |  |  |
| `tests/project-model.test.js` | pendiente |  |  |
| `tests/pwa.test.js` | pendiente |  |  |
| `tests/rotate.test.js` | pendiente |  |  |
| `tests/rows.test.js` | pendiente |  |  |
| `tests/scope-sim.test.js` | pendiente |  |  |
| `tests/scope.test.js` | pendiente |  |  |
| `tests/scope-window.test.js` | hecho | 43 | V7.01 · la ventana del osciloscopio entera (`createScope`) sobre el DOM de mentira: abrir/cerrar, canales con tope y sin duplicados, muestrear con la ventana cerrada, meterse dentro de la pantalla, plegar, preferencias y arrastre/estirado. Deja `js/digital/scope.js` sin líneas huérfanas |
| `tests/sequential.test.js` | pendiente |  |  |
| `tests/servo.test.js` | pendiente |  |  |
| `tests/share-url.test.js` | pendiente |  |  |
| `tests/shopping.test.js` | pendiente |  |  |
| `tests/sim-store.test.js` | pendiente |  |  |
| `tests/sim-wires.test.js` | pendiente |  |  |
| `tests/sim.test.js` | pendiente |  |  |
| `tests/solver.test.js` | pendiente |  |  |
| `tests/sonar.test.js` | pendiente |  |  |
| `tests/status-text.test.js` | pendiente |  |  |
| `tests/strips.test.js` | pendiente |  |  |
| `tests/sub-layout.test.js` | pendiente |  |  |
| `tests/superposicion.test.js` | pendiente |  |  |
| `tests/symbology.test.js` | pendiente |  |  |
| `tests/symbols.test.js` | pendiente |  |  |
| `tests/table-to-board.test.js` | pendiente |  |  |
| `tests/templates.test.js` | pendiente |  |  |
| `tests/teoremas.test.js` | pendiente |  |  |
| `tests/thumb.test.js` | pendiente |  |  |
| `tests/theme.test.js` | hecho | 45 | V7.01 · el tema compartido: 13 temas en tres listas disjuntas, paleta de 24, claves del almacén, basura que cae al tema por defecto, tema heredado `toast`, tinta del acento (tope en claros, suelo en oscuros, contraste recalculado a mano), fondo sólido/interactivo, y el panel de la tuerca montado (abrir, cerrar, Escape con foco, grupos de fuera en cola). Destapó que `createElement` del doble de DOM devolvía el mismo nodo por etiqueta |
| `tests/theme-api.test.js` | hecho | 8 | V7.14 · la API de tema: aplicar, leer, guardar y avisar; un tema desconocido no rompe y el aviso llega a quien escucha |
| `tests/timing.test.js` | pendiente |  |  |
| `tests/trafo.test.js` | pendiente |  |  |
| `tests/transient.test.js` | pendiente |  |  |
| `tests/translator-bandas.test.js` | hecho | 11 | V7.18 · color → ohmios, ohmios → color y texto → ohmios; el oro y la plata no son cifras, 145 se ajusta a 150 y fuera de rango es null |
| `tests/translator-coverage.test.js` | pendiente |  |  |
| `tests/translator-golden.test.js` | pendiente |  |  |
| `tests/translator-quality.test.js` | pendiente |  |  |
| `tests/translator-v10.test.js` | pendiente |  |  |
| `tests/translator.test.js` | pendiente |  |  |
| `tests/trifasica.test.js` | pendiente |  |  |
| `tests/truth-blocks.test.js` | pendiente |  |  |
| `tests/truth-e2e.test.js` | pendiente |  |  |
| `tests/truth-table.test.js` | pendiente |  |  |
| `tests/ttl-extra.test.js` | pendiente |  |  |
| `tests/units.test.js` | pendiente |  |  |
| `tests/vectors.test.js` | pendiente |  |  |
| `tests/versions.test.js` | pendiente |  |  |
| `tests/vhdl.test.js` | pendiente |  |  |
| `tests/wire-via.test.js` | pendiente |  |  |
| `tests/wokwi.test.js` | pendiente |  |  |
| `tests/ws2812.test.js` | pendiente |  |  |

## I-6 · Sondas

| Sonda | Estado | Páginas | Nota |
| --- | --- | --- | --- |
| `tools/t-3d-edit.cjs` | pendiente |  |  |
| `tools/t-3d-parity.cjs` | pendiente |  |  |
| `tools/t-3d.cjs` | pendiente |  |  |
| `tools/t-555.cjs` | pendiente |  |  |
| `tools/t-a11y.cjs` | pendiente |  |  |
| `tools/t-account.cjs` | pendiente |  |  |
| `tools/t-all-chips.cjs` | pendiente |  |  |
| `tools/t-analog.cjs` | pendiente |  |  |
| `tools/t-anchos.cjs` | pendiente |  |  |
| `tools/t-arduino.cjs` | pendiente |  |  |
| `tools/t-ask.cjs` | hecho | 24 | V6.10 · dos temas, y el sketch propio |
| `tools/t-atajos.cjs` | pendiente |  |  |
| `tools/t-audit-features.cjs` | pendiente |  |  |
| `tools/t-auditoria.cjs` | pendiente |  |  |
| `tools/t-barra.cjs` | pendiente |  |  |
| `tools/t-blocks.cjs` | pendiente |  |  |
| `tools/t-board-views.cjs` | pendiente |  |  |
| `tools/t-bot.cjs` | pendiente |  |  |
| `tools/t-both-ways.cjs` | pendiente |  |  |
| `tools/t-brillo.cjs` | pendiente |  |  |
| `tools/t-bus.cjs` | pendiente |  |  |
| `tools/t-buttons-digital.cjs` | pendiente |  |  |
| `tools/t-buttons-digital2.cjs` | pendiente |  |  |
| `tools/t-buttons.cjs` | pendiente |  |  |
| `tools/t-cache.cjs` | pendiente |  |  |
| `tools/t-captura.cjs` | pendiente |  |  |
| `tools/t-catalog-ui.cjs` | pendiente |  |  |
| `tools/t-challenge.cjs` | pendiente |  |  |
| `tools/t-chips.cjs` | pendiente |  |  |
| `tools/t-circuitos.cjs` | pendiente |  |  |
| `tools/t-clase.cjs` | hecho | 19 | V6.11 · ida y vuelta del paquete y de la hoja, en Chrome y por los archivos |
| `tools/t-clock.cjs` | pendiente |  |  |
| `tools/t-csp.cjs` | pendiente |  |  |
| `tools/t-cuatro-vistas.cjs` | pendiente |  |  |
| `tools/t-debug.cjs` | pendiente |  |  |
| `tools/t-dht.cjs` | pendiente |  |  |
| `tools/t-digital-bands.cjs` | pendiente |  |  |
| `tools/t-digital-rows.cjs` | pendiente |  |  |
| `tools/t-digital-symbols.cjs` | pendiente |  |  |
| `tools/t-display.cjs` | pendiente |  |  |
| `tools/t-display3d-zoom.cjs` | pendiente |  |  |
| `tools/t-display3d.cjs` | pendiente |  |  |
| `tools/t-dist-extra.cjs` | pendiente |  |  |
| `tools/t-dist-lab.cjs` | pendiente |  |  |
| `tools/t-dist-pages.cjs` | pendiente |  |  |
| `tools/t-double.cjs` | pendiente |  |  |
| `tools/t-easiest.cjs` | pendiente |  |  |
| `tools/t-edit2d.cjs` | pendiente |  |  |
| `tools/t-empty.cjs` | pendiente |  |  |
| `tools/t-erc-panel.cjs` | pendiente |  |  |
| `tools/t-ficha.cjs` | pendiente |  |  |
| `tools/t-file.cjs` | pendiente |  |  |
| `tools/t-flow3d.cjs` | pendiente |  |  |
| `tools/t-fonts.cjs` | pendiente |  |  |
| `tools/t-fuentes.cjs` | pendiente |  |  |
| `tools/t-gate.cjs` | pendiente |  |  |
| `tools/t-gear.cjs` | pendiente |  |  |
| `tools/t-gizmo.cjs` | pendiente |  |  |
| `tools/t-guia-pdf.cjs` | pendiente |  |  |
| `tools/t-guide.cjs` | pendiente |  |  |
| `tools/t-head.cjs` | pendiente |  |  |
| `tools/t-home.cjs` | pendiente |  |  |
| `tools/t-i18n-scan.cjs` | pendiente |  |  |
| `tools/t-i18n.cjs` | pendiente |  |  |
| `tools/t-icons.cjs` | pendiente |  |  |
| `tools/t-keys.cjs` | pendiente |  |  |
| `tools/t-lab-drives.cjs` | pendiente |  |  |
| `tools/t-lab-save.cjs` | pendiente |  |  |
| `tools/t-lcd.cjs` | pendiente |  |  |
| `tools/t-lessons.cjs` | hecho | 33 | V6.10 · además, cada paso abre su ejemplo |
| `tools/t-lib-wiring.cjs` | pendiente |  |  |
| `tools/t-menu-all.cjs` | pendiente |  |  |
| `tools/t-menu-parity.cjs` | pendiente |  |  |
| `tools/t-menu.cjs` | pendiente |  |  |
| `tools/t-migrate.cjs` | pendiente |  |  |
| `tools/t-misiones.cjs` | pendiente |  |  |
| `tools/t-mobile.cjs` | pendiente |  |  |
| `tools/t-model-dims.cjs` | hecho | 119 | V8.02 y V8.03 · mide el SVG del 2D y el `Box3` del 3D contra la ficha: cuerpo, alto, paso y punta de cada pata |
| `tools/t-model-shots.cjs` | hecho | 119 | V8.07 · captura desde arriba cada integrado del laboratorio |
| `tools/t-model-shots-piezas.cjs` | hecho | 43 | V8.07 · los 33 tipos del traductor (28 de tres en tres, 5 fuentes de una en una) y las 10 piezas del esquemático |
| `tools/t-editor-rotate.cjs` | hecho | 34 | V8.12 · 136 piezas (34 tipos × 4 giros): 90° cambia ancho por alto, 180° y 270° cuadran, y la caja gira con la pieza sin irse de su ancla |
| `tools/t-model-dims-piezas.cjs` | hecho | 28 | V8.13 · 27 de las 28 piezas del traductor dentro de ±0,2 mm; queda 1 declarada (el transformador, sin anclaje en su ficha) |
| `tools/t-perf-3d.cjs` | hecho | 40 | V8.10 · 123 fps con 40 integrados; 50,8 con 160 |
| `tools/t-models-all.cjs` | pendiente |  |  |
| `tools/t-canvas.cjs` | hecho | 1 | V8.13 · el Arduino cabe entero en el lienzo (x 93,9 … 796,1) y mide 68,6 mm de ancho; nada se dibuja fuera del `viewBox` |
| `tools/t-mount-overlap.cjs` | hecho | 5 | V8.14 · cinco circuitos (117 piezas): ninguna pieza dibujada encima de otra; 0 solapes de más de 0,3 mm |
| `tools/t-mount-2d.cjs` | pendiente |  |  |
| `tools/t-mount-3d.cjs` | pendiente |  |  |
| `tools/t-mute-parts.cjs` | pendiente |  |  |
| `tools/t-netview.cjs` | pendiente |  |  |
| `tools/t-note.cjs` | pendiente |  |  |
| `tools/t-perf.cjs` | pendiente |  |  |
| `tools/t-pla.cjs` | pendiente |  |  |
| `tools/t-placa-dibujo.cjs` | pendiente |  |  |
| `tools/t-placa.cjs` | pendiente |  |  |
| `tools/t-print.cjs` | pendiente |  |  |
| `tools/t-projects.cjs` | pendiente |  |  |
| `tools/t-public.cjs` | pendiente |  |  |
| `tools/t-puerta-rota.cjs` | pendiente |  |  |
| `tools/t-pwa.cjs` | pendiente |  |  |
| `tools/t-rails-freeze.cjs` | pendiente |  |  |
| `tools/t-reto.cjs` | hecho | 14 | V6.07 · empieza, rellena, comprueba y aprueba |
| `tools/t-rotate.cjs` | pendiente |  |  |
| `tools/t-sch-edit.cjs` | pendiente |  |  |
| `tools/t-scope.cjs` | pendiente |  |  |
| `tools/t-servo.cjs` | pendiente |  |  |
| `tools/t-share.cjs` | pendiente |  |  |
| `tools/t-shopping.cjs` | pendiente |  |  |
| `tools/t-sim-buttons.cjs` | pendiente |  |  |
| `tools/t-sim-store.cjs` | pendiente |  |  |
| `tools/t-sim.cjs` | pendiente |  |  |
| `tools/t-sonar.cjs` | pendiente |  |  |
| `tools/t-splitter.cjs` | pendiente |  |  |
| `tools/t-sync.cjs` | pendiente |  |  |
| `tools/t-temas.cjs` | pendiente |  |  |
| `tools/t-templates.cjs` | hecho | 23 | V6.10 · las 40 pulsando su tarjeta |
| `tools/t-traductor-botones.cjs` | pendiente |  |  |
| `tools/t-translator-v10.cjs` | pendiente |  |  |
| `tools/t-tres-pasos.cjs` | pendiente |  |  |
| `tools/t-ttl.cjs` | pendiente |  |  |
| `tools/t-ui-vivo.cjs` | pendiente |  |  |
| `tools/t-versions.cjs` | pendiente |  |  |
| `tools/t-visual.cjs` | pendiente |  |  |
| `tools/t-wire-via.cjs` | pendiente |  |  |
| `tools/t-wokwi.cjs` | pendiente |  |  |
| `tools/t-ws2812.cjs` | pendiente |  |  |
| `tools/t-zorder.cjs` | pendiente |  |  |

## I-4 · Plantillas (abiertas por el camino del alumno)

Generada por `tools/cover-templates.cjs`: aplica cada plantilla con
`applyProject` (el mismo camino que «abrir archivo»), abre su página y cuenta
lo que se dibuja. El resultado del análisis no se comprueba todavía: el índice
no declara un «esperado» (V6.03).

| Fichero | Título | Piezas | Dibujadas | Errores | Estado |
| --- | --- | --- | --- | --- | --- |
| `and-2.breadwire.json` | Puerta AND de 2 entradas | tabla | 0 | 0 | abre |
| `semisumador.breadwire.json` | Semisumador de 2 bits | tabla | 0 | 0 | abre |
| `mayoria-3.breadwire.json` | Detector de mayoría de 3 | tabla | 0 | 0 | abre |
| `bcd-7seg.breadwire.json` | BCD a 7 segmentos | tabla | 0 | 0 | abre |
| `or-2.breadwire.json` | Puerta OR de 2 entradas | tabla | 0 | 0 | abre |
| `nand-2.breadwire.json` | Puerta NAND de 2 entradas | tabla | 0 | 0 | abre |
| `nor-2.breadwire.json` | Puerta NOR de 2 entradas | tabla | 0 | 0 | abre |
| `xor-2.breadwire.json` | Puerta XOR de 2 entradas | tabla | 0 | 0 | abre |
| `xnor-2.breadwire.json` | Puerta XNOR de 2 entradas | tabla | 0 | 0 | abre |
| `sumador-completo.breadwire.json` | Sumador completo de 1 bit | tabla | 0 | 0 | abre |
| `decodificador-2-4.breadwire.json` | Decodificador de 2 a 4 | tabla | 0 | 0 | abre |
| `mux-2-1.breadwire.json` | Multiplexor de 2 a 1 | tabla | 0 | 0 | abre |
| `index.html?ejemplo=led&ir=3d` | LED con resistencia | tabla | 1 | 0 | abre |
| `index.html?ejemplo=divisor&ir=2d` | Divisor de tensión | tabla | 3 | 0 | abre |
| `simulador.html?ejemplo=led` | Corriente en un LED | tabla | 5 | 0 | abre |
| `simulador.html?ejemplo=divider` | Divisor de tensión con el polímetro | tabla | 5 | 0 | abre |
| `simulador.html?ejemplo=parallel` | Dos LED en paralelo | tabla | 6 | 0 | abre |
| `simulador.html?ejemplo=diode` | Diodo en directa | tabla | 5 | 0 | abre |
| `simulador.html?ejemplo=seriesParallel` | Serie y paralelo | tabla | 6 | 0 | abre |
| `simulador.html?ejemplo=rcCharge` | Carga de un condensador | tabla | 6 | 0 | abre |
| `simulador.html?ejemplo=lowPass` | Filtro RC paso bajo | tabla | 5 | 0 | abre |
| `simulador.html?ejemplo=rectifier` | Rectificador de media onda | tabla | 6 | 0 | abre |
| `circuitos.html?ejemplo=mallas` | Dos mallas, dos fuentes | tabla | 6 | 0 | abre |
| `circuitos.html?ejemplo=thevenin` | Equivalente de Thévenin | tabla | 6 | 0 | abre |
| `circuitos.html?ejemplo=divisor` | Divisor de tensión en CC | tabla | 4 | 0 | abre |
| `circuitos.html?ejemplo=corriente` | Divisor de corriente | tabla | 4 | 0 | abre |
| `circuitos.html?ejemplo=rlc` | RLC serie con fasores | tabla | 5 | 0 | abre |
| `circuitos.html?ejemplo=rc` | Filtro RC en su frecuencia de corte | tabla | 4 | 0 | abre |
| `circuitos.html?ejemplo=fp` | Corrección del factor de potencia | tabla | 4 | 0 | abre |
| `circuitos.html?ejemplo=dosfuentes` | Dos fuentes de alterna desfasadas | tabla | 6 | 0 | abre |
| `digital.html?ejemplo=blink` | Parpadeo del LED de la placa | tabla | 30 | 0 | abre |
| `digital.html?ejemplo=boton` | Pulsador que enciende un LED | tabla | 30 | 0 | abre |
| `digital.html?ejemplo=semaforo` | Semáforo de tres luces | tabla | 30 | 0 | abre |
| `digital.html?ejemplo=contador` | Contador binario de 4 bits | tabla | 30 | 0 | abre |
| `circuitos.html?ejemplo=trifasica` | Estrella trifásica equilibrada | tabla | 5 | 0 | abre |
| `circuitos.html?ejemplo=acoplamiento` | Dos bobinas acopladas en serie | tabla | 4 | 0 | abre |
| `circuitos.html?ejemplo=escalera` | Escalera de tres resistencias | tabla | 5 | 0 | abre |
| `circuitos.html?ejemplo=superposicion` | Superposición con dos fuentes | tabla | 6 | 0 | abre |
| `circuitos.html?ejemplo=maxima` | Máxima transferencia de potencia | tabla | 4 | 0 | abre |
| `circuitos.html?ejemplo=wheatstone` | Puente de Wheatstone equilibrado | tabla | 6 | 0 | abre |

## I-3 · Piezas (la ficha de 6 filas)

Generada por `tools/cover-parts.cjs` desde los tres catálogos. Una pieza
está verificada cuando las seis columnas están en «sí»; mientras tanto,
«sin verificar», y así se dice en la interfaz.

| Pieza | Entorno | Hoja | Patillaje | Símbolo | 2D | 3D | Prueba |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `battery` | traductor | **no** | **no** | **no** | sí | sí | sí |
| `vsource` | traductor | **no** | **no** | sí | **no** | **no** | sí |
| `isource` | traductor | **no** | **no** | sí | **no** | **no** | sí |
| `vsource_ac` | traductor | **no** | **no** | **no** | **no** | **no** | sí |
| `isource_ac` | traductor | **no** | **no** | **no** | **no** | **no** | sí |
| `resistor` | traductor | **no** | **no** | sí | sí | sí | sí |
| `switch` | traductor | **no** | **no** | sí | sí | sí | sí |
| `led` | traductor | sí | **no** | sí | sí | sí | sí |
| `diode` | traductor | **no** | **no** | sí | sí | sí | sí |
| `potentiometer` | traductor | **no** | **no** | **no** | sí | sí | sí |
| `capacitor` | traductor | **no** | **no** | sí | sí | sí | sí |
| `capacitor_el` | traductor | **no** | **no** | **no** | sí | sí | sí |
| `inductor` | traductor | **no** | **no** | sí | sí | sí | sí |
| `fuse` | traductor | **no** | **no** | **no** | sí | sí | sí |
| `thermistor` | traductor | **no** | **no** | **no** | sí | sí | sí |
| `photodiode` | traductor | **no** | **no** | **no** | sí | sí | sí |
| `zener` | traductor | **no** | **no** | **no** | sí | sí | sí |
| `buzzer` | traductor | **no** | **no** | **no** | sí | sí | sí |
| `ldr` | traductor | **no** | **no** | **no** | sí | sí | sí |
| `motor` | traductor | **no** | **no** | **no** | sí | sí | sí |
| `regulator` | traductor | **no** | **no** | **no** | sí | sí | sí |
| `pushbutton` | traductor | **no** | **no** | **no** | sí | sí | sí |
| `npn` | traductor | **no** | **no** | **no** | sí | sí | sí |
| `pnp` | traductor | **no** | **no** | **no** | sí | sí | sí |
| `transistor` | traductor | **no** | **no** | **no** | sí | sí | sí |
| `lm311` | traductor | **no** | **no** | **no** | sí | sí | sí |
| `lm358` | traductor | **no** | **no** | **no** | sí | sí | sí |
| `opamp` | traductor | **no** | **no** | **no** | sí | sí | sí |
| `acs712` | traductor | **no** | **no** | **no** | sí | sí | sí |
| `transformer` | traductor | **no** | **no** | **no** | sí | sí | sí |
| `bridge` | traductor | **no** | **no** | **no** | sí | sí | sí |
| `mcu` | traductor | **no** | **no** | **no** | sí | sí | sí |
| `display` | traductor | **no** | **no** | **no** | sí | sí | sí |
| `7400` | digital | **no** | **no** | **no** | sí | sí | sí |
| `7402` | digital | **no** | **no** | **no** | sí | sí | sí |
| `7404` | digital | **no** | **no** | **no** | sí | sí | sí |
| `7408` | digital | **no** | **no** | **no** | sí | sí | sí |
| `7410` | digital | **no** | **no** | **no** | sí | sí | sí |
| `7411` | digital | **no** | **no** | **no** | sí | sí | sí |
| `7413` | digital | **no** | **no** | **no** | sí | sí | sí |
| `7414` | digital | **no** | **no** | **no** | sí | sí | sí |
| `7418` | digital | **no** | **no** | **no** | sí | sí | sí |
| `7419` | digital | **no** | **no** | **no** | sí | sí | sí |
| `7420` | digital | **no** | **no** | **no** | sí | sí | sí |
| `7421` | digital | **no** | **no** | **no** | sí | sí | sí |
| `7424` | digital | **no** | **no** | **no** | sí | sí | sí |
| `7427` | digital | **no** | **no** | **no** | sí | sí | sí |
| `7430` | digital | **no** | **no** | **no** | sí | sí | sí |
| `7432` | digital | **no** | **no** | **no** | sí | sí | sí |
| `7434` | digital | **no** | **no** | **no** | sí | sí | sí |
| `7436` | digital | **no** | **no** | **no** | sí | sí | sí |
| `7438` | digital | **no** | **no** | **no** | sí | sí | sí |
| `7442` | digital | **no** | **no** | **no** | sí | sí | sí |
| `7443` | digital | **no** | **no** | **no** | sí | sí | sí |
| `7444` | digital | **no** | **no** | **no** | sí | sí | sí |
| `7447` | digital | **no** | **no** | **no** | sí | sí | sí |
| `7451` | digital | **no** | **no** | **no** | sí | sí | sí |
| `7454` | digital | **no** | **no** | **no** | sí | sí | sí |
| `7455` | digital | **no** | **no** | **no** | sí | sí | sí |
| `7458` | digital | **no** | **no** | **no** | sí | sí | sí |
| `7464` | digital | **no** | **no** | **no** | sí | sí | sí |
| `7473` | digital | **no** | **no** | **no** | sí | sí | sí |
| `7474` | digital | **no** | **no** | **no** | sí | sí | sí |
| `7475` | digital | **no** | **no** | **no** | sí | sí | sí |
| `7476` | digital | **no** | **no** | **no** | sí | sí | sí |
| `7477` | digital | **no** | **no** | **no** | sí | sí | sí |
| `7485` | digital | **no** | **no** | **no** | sí | sí | sí |
| `7486` | digital | **no** | **no** | **no** | sí | sí | sí |
| `7487` | digital | **no** | **no** | **no** | sí | sí | sí |
| `7490` | digital | **no** | **no** | **no** | sí | sí | sí |
| `7492` | digital | **no** | **no** | **no** | sí | sí | sí |
| `7493` | digital | **no** | **no** | **no** | sí | sí | sí |
| `7495` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74107` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74109` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74112` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74113` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74114` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74123` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74125` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74133` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74137` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74138` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74139` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74147` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74148` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74151` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74153` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74155` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74157` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74158` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74160` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74161` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74162` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74163` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74164` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74165` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74166` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74168` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74169` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74170` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74173` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74174` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74175` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74181` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74182` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74190` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74191` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74192` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74193` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74194` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74195` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74196` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74197` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74240` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74241` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74244` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74245` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74247` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74256` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74259` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74260` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74266` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74273` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74279` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74280` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74283` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74290` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74293` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74298` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74299` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74352` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74375` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74377` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74378` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74379` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74381` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74386` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74390` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74393` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74398` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74399` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74490` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74541` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74595` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74669` | digital | **no** | **no** | **no** | sí | sí | sí |
| `74670` | digital | **no** | **no** | **no** | sí | sí | sí |
| `744060` | digital | **no** | **no** | **no** | sí | sí | sí |
| `747266` | digital | **no** | **no** | **no** | sí | sí | sí |
| `7483A` | digital | **no** | **no** | **no** | sí | sí | sí |
| `7476A` | digital | **no** | **no** | **no** | sí | sí | sí |
| `PLA` | digital | **no** | **no** | sí | sí | sí | sí |
| `resistor` | análisis | **no** | **no** | sí | sí | sí | sí |
| `inductor` | análisis | **no** | **no** | sí | sí | sí | sí |
| `capacitor` | análisis | **no** | **no** | sí | sí | sí | sí |
| `impedance` | análisis | **no** | **no** | **no** | **no** | **no** | sí |
| `vsource` | análisis | **no** | **no** | sí | **no** | **no** | sí |
| `isource` | análisis | **no** | **no** | sí | **no** | **no** | sí |
| `vac` | análisis | **no** | **no** | **no** | **no** | **no** | sí |
| `iac` | análisis | **no** | **no** | **no** | **no** | **no** | sí |
| `switch` | análisis | **no** | **no** | sí | sí | sí | sí |
| `ground` | análisis | **no** | **no** | **no** | **no** | **no** | sí |

## I-2 · Controles (del DOM real)

Enumerados por `tools/cover-ui.cjs` abriendo las 12 páginas en Chrome,
no leyendo el HTML: la mitad los crea el JavaScript.

| Página | Control | Texto | Visible | Sonda |
| --- | --- | --- | --- | --- |
| home.html | `txt:a:breadwire beta` | breadwire beta | sí | **pendiente** |
| home.html | `id:lndEnter` | Entrar | sí | **pendiente** |
| home.html | `id:btnAbout` | Qué es | sí | t-buttons |
| home.html | `id:btnInfo` | Contacto | sí | t-buttons |
| home.html | `id:themeGear` | Configuración | sí | cover-strings |
| home.html | `txt:button:✕` | ✕ | no | **pendiente** |
| home.html | `txt:button:Tema▾` | Tema▾ | no | t-temas |
| home.html | `data:data-mode=theme` | Temas | no | t-temas |
| home.html | `data:data-mode=custom` | Color propio | no | t-temas |
| home.html | `data:data-base=default` | breadwire | no | t-temas |
| home.html | `data:data-base=dark` | Noche azul | no | t-temas |
| home.html | `data:data-base=midnight` | Medianoche | no | t-temas |
| home.html | `data:data-base=neon` | Neón | no | t-temas |
| home.html | `data:data-base=pcb` | Placa | no | t-temas |
| home.html | `data:data-base=light` | Papel | no | t-temas |
| home.html | `data:data-base=sepia` | Sepia | no | t-temas |
| home.html | `data:data-base=workbuddy` | WorkBuddy | no | **pendiente** |
| home.html | `data:data-base=deepseek` | DeepSeek | no | **pendiente** |
| home.html | `data:data-base=ivory` | Claude | no | **pendiente** |
| home.html | `data:data-base=japan` | Japón | no | **pendiente** |
| home.html | `data:data-appearance=dark` | Oscuro | no | t-temas |
| home.html | `data:data-appearance=light` | Claro | no | t-temas |
| home.html | `txt:div:Saturación y brillo` | Saturación y brillo | no | **pendiente** |
| home.html | `txt:input:187` | 187 | no | **pendiente** |
| home.html | `txt:input:#00E0FF` | #00E0FF | no | **pendiente** |
| home.html | `data:data-accent=#FFC83D` | Acento #FFC83D | no | t-temas |
| home.html | `data:data-accent=#FF6B35` | Acento #FF6B35 | no | t-temas |
| home.html | `data:data-accent=#E63946` | Acento #E63946 | no | t-temas |
| home.html | `data:data-accent=#F72585` | Acento #F72585 | no | t-temas |
| home.html | `data:data-accent=#7209B7` | Acento #7209B7 | no | t-temas |
| home.html | `data:data-accent=#4361EE` | Acento #4361EE | no | t-temas |
| home.html | `data:data-accent=#4CC9F0` | Acento #4CC9F0 | no | t-temas |
| home.html | `data:data-accent=#2A9D8F` | Acento #2A9D8F | no | t-temas |
| home.html | `data:data-accent=#52B788` | Acento #52B788 | no | t-temas |
| home.html | `data:data-accent=#94A3B8` | Acento #94A3B8 | no | t-temas |
| home.html | `data:data-bgmode=solid` | Sólido | no | t-temas |
| home.html | `data:data-bgmode=live` | Interactivo | no | t-temas |
| home.html | `data:data-bgstyle=tema` | Del tema | no | t-temas |
| home.html | `data:data-bgstyle=corriente` | Corriente | no | t-temas |
| home.html | `data:data-bgstyle=osciloscopio` | Señal | no | t-temas |
| home.html | `data:data-bgstyle=binario` | Binario | no | t-temas |
| home.html | `data:data-bgstyle=nodos` | Nodos | no | t-temas |
| home.html | `data:data-bgstyle=ondas` | Ondas | no | t-temas |
| home.html | `txt:button:Idioma▾` | Idioma▾ | no | t-temas |
| home.html | `data:data-lang=en` | English | no | t-ui-vivo |
| home.html | `data:data-lang=es` | Español | no | t-ui-vivo |
| home.html | `data:data-lang=ja` | 日本語 | no | t-ui-vivo |
| home.html | `txt:a:breadwire` | breadwire | no | **pendiente** |
| home.html | `txt:a:Entornos` | Entornos | sí | **pendiente** |
| home.html | `txt:a:Cómo funciona` | Cómo funciona | sí | **pendiente** |
| home.html | `txt:a:Especificaciones` | Especificaciones | sí | **pendiente** |
| home.html | `txt:a:Aprender` | Aprender | sí | **pendiente** |
| home.html | `txt:a:Colegios` | Colegios | sí | **pendiente** |
| home.html | `id:lndSecGo` | Empezar | no | **pendiente** |
| home.html | `id:btnPlay` | Empezar | sí | t-buttons |
| home.html | `id:lndTry` | Probar con un ejemplo | sí | t-home |
| home.html | `id:lndMascot` | 01 11 ×× −− ~~ !! zzZ ♪♫♪ V = I·R 9.00 1 | sí | t-buttons |
| home.html | `id:lndTab-traductor` | Traductor | sí | t-buttons |
| home.html | `id:lndTab-digital` | Digital | sí | t-buttons |
| home.html | `id:lndTab-simulador` | Simulador | sí | t-buttons |
| home.html | `id:lndTab-circuitos` | Análisis | sí | t-buttons |
| home.html | `id:lndPause` |  | sí | audit-focus |
| home.html | `data:data-env=traductor,data-metric=guia_vista,data-entorno=traductor` | 01 Traductor de esquemático Del esquema  | sí | **pendiente** |
| home.html | `data:data-env=digital,data-metric=guia_vista,data-entorno=digital` | 02 Electrónica digital De la tabla de ve | sí | **pendiente** |
| home.html | `data:data-env=simulador,data-metric=guia_vista,data-entorno=simulador` | 03 Simulador de circuitos Tensión y corr | sí | **pendiente** |
| home.html | `data:data-env=circuitos,data-metric=guia_vista,data-entorno=circuitos` | 04 Análisis de circuitos CC y CA con fas | sí | **pendiente** |
| home.html | `id:gtab-traductor` | Traductor | sí | t-ui-vivo |
| home.html | `id:gtab-digital` | Digital | sí | t-ui-vivo |
| home.html | `id:gtab-simulador` | Simulador | sí | t-ui-vivo |
| home.html | `id:gtab-circuitos` | Análisis | sí | t-ui-vivo |
| home.html | `data:data-g=0` | 1 Dibuja el esquemaArrastra pila, resist | sí | t-ui-vivo |
| home.html | `data:data-g=1` | 2 Míralo montadoCada pieza en su sitio d | sí | t-ui-vivo |
| home.html | `data:data-g=2` | 3 Móntalo en 3DGira la placa, sigue la g | sí | t-ui-vivo |
| home.html | `txt:a:Abrir el Traductor` | Abrir el Traductor | sí | **pendiente** |
| home.html | `txt:a:Ver el ejemplo montado en 3D` | Ver el ejemplo montado en 3D | sí | **pendiente** |
| home.html | `data:data-k=0` | Dibuja como en el cuaderno | sí | t-ui-vivo |
| home.html | `data:data-k=1` | La revisión avisa de lo que falta | sí | t-ui-vivo |
| home.html | `data:data-k=2` | Guía de montaje paso a paso | no | **pendiente** |
| home.html | `txt:a:Abrir el entorno Digital` | Abrir el entorno Digital | no | **pendiente** |
| home.html | `txt:a:Ver las plantillas digitales` | Ver las plantillas digitales | no | **pendiente** |
| home.html | `txt:a:Abrir el Simulador` | Abrir el Simulador | no | **pendiente** |
| home.html | `txt:a:Ver la carga de un condensador` | Ver la carga de un condensador | no | **pendiente** |
| home.html | `txt:a:Abrir Análisis de circuitos` | Abrir Análisis de circuitos | no | **pendiente** |
| home.html | `txt:a:Ver la corrección del factor de potencia` | Ver la corrección del factor de potencia | no | **pendiente** |
| home.html | `txt:a:Formato del proyecto (JSON Schema)` | Formato del proyecto (JSON Schema) | sí | **pendiente** |
| home.html | `txt:a:Empezar` | Empezar | sí | t-lessons |
| home.html | `data:data-env=traductor` | Traductor | sí | t-templates |
| home.html | `data:data-env=digital` | Digital | sí | t-templates |
| home.html | `data:data-env=simulador` | Simulador | sí | t-templates |
| home.html | `data:data-env=circuitos` | Análisis | sí | t-templates |
| home.html | `id:btnTemplatesMain` | Ver las plantillas | sí | t-challenge |
| home.html | `id:btnChallengesMain` | Ver los retos | sí | t-ui-vivo |
| home.html | `txt:a:Ver las lecciones guiadas` | Ver las lecciones guiadas | sí | **pendiente** |
| home.html | `id:btnSchoolContact` | Escribir para un centro | sí | t-ui-vivo |
| home.html | `txt:a:Privacidad` | Privacidad | sí | **pendiente** |
| home.html | `txt:a:Condiciones de uso` | Condiciones de uso | sí | **pendiente** |
| home.html | `data:data-openInfo=` | Contacto | sí | t-ui-vivo |
| home.html | `data:data-openMenu=` | Empezar | sí | t-ui-vivo |
| home.html | `txt:a:Ver un circuito montado en 3D` | Ver un circuito montado en 3D | sí | **pendiente** |
| home.html | `txt:a:Traductor` | Traductor | sí | **pendiente** |
| home.html | `txt:a:Digital` | Digital | sí | **pendiente** |
| home.html | `txt:a:Simulador` | Simulador | sí | **pendiente** |
| home.html | `txt:a:Análisis` | Análisis | sí | **pendiente** |
| home.html | `txt:a:Lecciones guiadas` | Lecciones guiadas | sí | **pendiente** |
| home.html | `txt:a:Plantillas` | Plantillas | sí | **pendiente** |
| home.html | `txt:a:Retos` | Retos | sí | **pendiente** |
| home.html | `txt:a:Para colegios y docentes` | Para colegios y docentes | sí | **pendiente** |
| home.html | `txt:a:Paquete de clase` | Paquete de clase | sí | **pendiente** |
| home.html | `data:data-openAbout=` | Qué es | sí | t-ui-vivo |
| home.html | `txt:a:Entrar` | Entrar | sí | **pendiente** |
| home.html | `id:btnMenuClose` | ✕ | no | **pendiente** |
| home.html | `id:lndGo` | Traductor de esquemáticoDel esquema a la | no | **pendiente** |
| home.html | `id:lndDig` | Electrónica digitalDe la tabla de verdad | no | **pendiente** |
| home.html | `id:lndSim` | Simulador de circuitosTensión y corrient | no | **pendiente** |
| home.html | `id:lndCirc` | Análisis de circuitosCC y CA con fasores | no | **pendiente** |
| home.html | `id:btnTemplates` | Plantillas y retosProyectos listos y ret | no | t-challenge |
| home.html | `txt:a:Probar con un ejemploUn LED montado en 3` | Probar con un ejemploUn LED montado en 3 | no | **pendiente** |
| home.html | `id:tplClose` | ✕ | no | **pendiente** |
| home.html | `data:data-mode=templates` | Plantillas | no | t-challenge |
| home.html | `data:data-mode=challenges` | Retos | no | t-challenge |
| home.html | `data:data-env=all` | Todos | no | t-templates |
| home.html | `data:data-level=all` | Todas | no | t-reto |
| home.html | `data:data-level=beginner` | Principiante | no | **pendiente** |
| home.html | `data:data-level=intermediate` | Intermedio | no | **pendiente** |
| home.html | `data:data-level=advanced` | Avanzado | no | t-reto |
| home.html | `data:data-open=0` | Abrir | no | t-templates |
| home.html | `data:data-open=1` | Abrir | no | t-templates |
| home.html | `data:data-open=2` | Abrir | no | t-templates |
| home.html | `data:data-open=3` | Abrir | no | t-templates |
| home.html | `data:data-open=4` | Abrir | no | t-templates |
| home.html | `data:data-open=5` | Abrir | no | t-templates |
| home.html | `data:data-open=6` | Abrir | no | t-templates |
| home.html | `data:data-open=7` | Abrir | no | t-templates |
| home.html | `data:data-open=8` | Abrir | no | t-templates |
| home.html | `data:data-open=9` | Abrir | no | t-templates |
| home.html | `data:data-open=10` | Abrir | no | t-templates |
| home.html | `data:data-open=11` | Abrir | no | t-templates |
| home.html | `data:data-open=12` | Abrir | no | t-templates |
| home.html | `data:data-open=13` | Abrir | no | t-templates |
| home.html | `data:data-open=14` | Abrir | no | t-templates |
| home.html | `data:data-open=15` | Abrir | no | t-templates |
| home.html | `data:data-open=16` | Abrir | no | t-templates |
| home.html | `data:data-open=17` | Abrir | no | t-templates |
| home.html | `data:data-open=18` | Abrir | no | t-templates |
| home.html | `data:data-open=19` | Abrir | no | t-templates |
| home.html | `data:data-open=20` | Abrir | no | t-templates |
| home.html | `data:data-open=21` | Abrir | no | t-templates |
| home.html | `data:data-open=22` | Abrir | no | t-templates |
| home.html | `data:data-open=23` | Abrir | no | t-templates |
| home.html | `data:data-open=24` | Abrir | no | t-templates |
| home.html | `data:data-open=25` | Abrir | no | t-templates |
| home.html | `data:data-open=26` | Abrir | no | t-templates |
| home.html | `data:data-open=27` | Abrir | no | t-templates |
| home.html | `data:data-open=28` | Abrir | no | t-templates |
| home.html | `data:data-open=29` | Abrir | no | t-templates |
| home.html | `data:data-open=30` | Abrir | no | t-templates |
| home.html | `data:data-open=31` | Abrir | no | t-templates |
| home.html | `data:data-open=32` | Abrir | no | t-templates |
| home.html | `data:data-open=33` | Abrir | no | t-templates |
| home.html | `data:data-open=34` | Abrir | no | t-templates |
| home.html | `data:data-open=35` | Abrir | no | t-templates |
| home.html | `data:data-open=36` | Abrir | no | t-templates |
| home.html | `data:data-open=37` | Abrir | no | t-templates |
| home.html | `data:data-open=38` | Abrir | no | t-templates |
| home.html | `data:data-open=39` | Abrir | no | t-templates |
| home.html | `data:data-close=` | ✕ | no | **pendiente** |
| home.html | `txt:a:juan.vargas43@uptc.edu.co` | juan.vargas43@uptc.edu.co | no | **pendiente** |
| home.html | `txt:a:nestor.menjuren@uptc.edu.co` | nestor.menjuren@uptc.edu.co | no | **pendiente** |
| login.html | `txt:a:breadwire beta` | breadwire beta | sí | **pendiente** |
| login.html | `id:themeGear` | Configuración | sí | cover-strings |
| login.html | `txt:button:✕` | ✕ | no | **pendiente** |
| login.html | `txt:button:Tema▾` | Tema▾ | no | t-temas |
| login.html | `data:data-mode=theme` | Temas | no | t-temas |
| login.html | `data:data-mode=custom` | Color propio | no | t-temas |
| login.html | `data:data-base=default` | breadwire | no | t-temas |
| login.html | `data:data-base=dark` | Noche azul | no | t-temas |
| login.html | `data:data-base=midnight` | Medianoche | no | t-temas |
| login.html | `data:data-base=neon` | Neón | no | t-temas |
| login.html | `data:data-base=pcb` | Placa | no | t-temas |
| login.html | `data:data-base=light` | Papel | no | t-temas |
| login.html | `data:data-base=sepia` | Sepia | no | t-temas |
| login.html | `data:data-base=workbuddy` | WorkBuddy | no | **pendiente** |
| login.html | `data:data-base=deepseek` | DeepSeek | no | **pendiente** |
| login.html | `data:data-base=ivory` | Claude | no | **pendiente** |
| login.html | `data:data-base=japan` | Japón | no | **pendiente** |
| login.html | `data:data-appearance=dark` | Oscuro | no | t-temas |
| login.html | `data:data-appearance=light` | Claro | no | t-temas |
| login.html | `txt:div:Saturación y brillo` | Saturación y brillo | no | **pendiente** |
| login.html | `txt:input:187` | 187 | no | **pendiente** |
| login.html | `txt:input:#00E0FF` | #00E0FF | no | **pendiente** |
| login.html | `data:data-accent=#FFC83D` | Acento #FFC83D | no | t-temas |
| login.html | `data:data-accent=#FF6B35` | Acento #FF6B35 | no | t-temas |
| login.html | `data:data-accent=#E63946` | Acento #E63946 | no | t-temas |
| login.html | `data:data-accent=#F72585` | Acento #F72585 | no | t-temas |
| login.html | `data:data-accent=#7209B7` | Acento #7209B7 | no | t-temas |
| login.html | `data:data-accent=#4361EE` | Acento #4361EE | no | t-temas |
| login.html | `data:data-accent=#4CC9F0` | Acento #4CC9F0 | no | t-temas |
| login.html | `data:data-accent=#2A9D8F` | Acento #2A9D8F | no | t-temas |
| login.html | `data:data-accent=#52B788` | Acento #52B788 | no | t-temas |
| login.html | `data:data-accent=#94A3B8` | Acento #94A3B8 | no | t-temas |
| login.html | `data:data-bgmode=solid` | Sólido | no | t-temas |
| login.html | `data:data-bgmode=live` | Interactivo | no | t-temas |
| login.html | `data:data-bgstyle=tema` | Del tema | no | t-temas |
| login.html | `data:data-bgstyle=corriente` | Corriente | no | t-temas |
| login.html | `data:data-bgstyle=osciloscopio` | Señal | no | t-temas |
| login.html | `data:data-bgstyle=binario` | Binario | no | t-temas |
| login.html | `data:data-bgstyle=nodos` | Nodos | no | t-temas |
| login.html | `data:data-bgstyle=ondas` | Ondas | no | t-temas |
| login.html | `txt:button:Idioma▾` | Idioma▾ | no | t-temas |
| login.html | `data:data-lang=en` | English | no | **pendiente** |
| login.html | `data:data-lang=es` | Español | no | **pendiente** |
| login.html | `data:data-lang=ja` | 日本語 | no | **pendiente** |
| login.html | `id:lgnSkip` | Empezar sin cuenta | sí | **pendiente** |
| login.html | `id:btnEnter` | Iniciar sesión | no | **pendiente** |
| login.html | `txt:a:Privacidad` | Privacidad | sí | **pendiente** |
| login.html | `txt:a:Condiciones de uso` | Condiciones de uso | sí | **pendiente** |
| login.html | `id:btnBack` | Volver | no | **pendiente** |
| login.html | `id:btnGoogle` | Continuar con Google | no | **pendiente** |
| login.html | `id:lgnEmail` |  | no | **pendiente** |
| login.html | `id:btnEmail` |  | no | **pendiente** |
| login.html | `data:data-env=traductor,data-gatePass=` | Traductor de esquemáticoDel esquema a la | sí | **pendiente** |
| login.html | `data:data-env=digital,data-gatePass=` | Electrónica digitalDe la tabla de verdad | sí | **pendiente** |
| login.html | `data:data-env=simulador,data-gatePass=` | Simulador de circuitosTensión y corrient | sí | **pendiente** |
| login.html | `data:data-env=circuitos,data-gatePass=` | Análisis de circuitosCC y CA con fasores | sí | **pendiente** |
| index.html | `txt:a:breadwire` | breadwire | sí | **pendiente** |
| index.html | `id:themeGear` | Configuración | sí | audit-focus |
| index.html | `txt:button:✕` | ✕ | no | t-gear |
| index.html | `txt:button:Tema▾` | Tema▾ | no | t-gear |
| index.html | `data:data-mode=theme` | Temas | no | t-gear |
| index.html | `data:data-mode=custom` | Color propio | no | t-gear |
| index.html | `data:data-base=default` | breadwire | no | t-temas |
| index.html | `data:data-base=dark` | Noche azul | no | t-gear |
| index.html | `data:data-base=midnight` | Medianoche | no | t-gear |
| index.html | `data:data-base=neon` | Neón | no | t-gear |
| index.html | `data:data-base=pcb` | Placa | no | t-gear |
| index.html | `data:data-base=light` | Papel | no | t-gear |
| index.html | `data:data-base=sepia` | Sepia | no | t-gear |
| index.html | `data:data-base=workbuddy` | WorkBuddy | no | **pendiente** |
| index.html | `data:data-base=deepseek` | DeepSeek | no | **pendiente** |
| index.html | `data:data-base=ivory` | Claude | no | **pendiente** |
| index.html | `data:data-base=japan` | Japón | no | **pendiente** |
| index.html | `data:data-appearance=dark` | Oscuro | no | t-temas |
| index.html | `data:data-appearance=light` | Claro | no | t-gear |
| index.html | `txt:div:Saturación y brillo` | Saturación y brillo | no | **pendiente** |
| index.html | `txt:input:187` | 187 | no | **pendiente** |
| index.html | `txt:input:#00E0FF` | #00E0FF | no | **pendiente** |
| index.html | `data:data-accent=#FFC83D` | Acento #FFC83D | no | t-gear |
| index.html | `data:data-accent=#FF6B35` | Acento #FF6B35 | no | t-gear |
| index.html | `data:data-accent=#E63946` | Acento #E63946 | no | t-gear |
| index.html | `data:data-accent=#F72585` | Acento #F72585 | no | t-gear |
| index.html | `data:data-accent=#7209B7` | Acento #7209B7 | no | t-gear |
| index.html | `data:data-accent=#4361EE` | Acento #4361EE | no | t-gear |
| index.html | `data:data-accent=#4CC9F0` | Acento #4CC9F0 | no | t-gear |
| index.html | `data:data-accent=#2A9D8F` | Acento #2A9D8F | no | t-gear |
| index.html | `data:data-accent=#52B788` | Acento #52B788 | no | t-gear |
| index.html | `data:data-accent=#94A3B8` | Acento #94A3B8 | no | t-gear |
| index.html | `data:data-bgmode=solid` | Sólido | no | t-gear |
| index.html | `data:data-bgmode=live` | Interactivo | no | t-gear |
| index.html | `data:data-bgstyle=tema` | Del tema | no | t-gear |
| index.html | `data:data-bgstyle=corriente` | Corriente | no | t-gear |
| index.html | `data:data-bgstyle=osciloscopio` | Señal | no | t-gear |
| index.html | `data:data-bgstyle=binario` | Binario | no | t-gear |
| index.html | `data:data-bgstyle=nodos` | Nodos | no | t-gear |
| index.html | `data:data-bgstyle=ondas` | Ondas | no | t-gear |
| index.html | `txt:button:Idioma▾` | Idioma▾ | no | t-gear |
| index.html | `data:data-lang=en` | English | no | t-gear |
| index.html | `data:data-lang=es` | Español | no | **pendiente** |
| index.html | `data:data-lang=ja` | 日本語 | no | t-gear |
| index.html | `txt:button:Cómo usar breadwire▾` | Cómo usar breadwire▾ | no | t-gear |
| index.html | `data:data-helpTour=` | Ver el tutorial | no | t-gear |
| index.html | `data:data-helpOpen=` | Abrir en ventana | no | t-gear |
| index.html | `txt:a:Manual completo` | Manual completo | no | **pendiente** |
| index.html | `txt:button:Versiones▾` | Versiones▾ | no | t-gear |
| index.html | `txt:button:Guardar versión` | Guardar versión | no | t-gear |
| index.html | `txt:button:AsistenteCtrl K` | AsistenteCtrl K | no | t-gear |
| index.html | `id:btnUndo` | Deshacer | sí | t-traductor-botones |
| index.html | `id:btnRedo` | Rehacer | sí | t-traductor-botones |
| index.html | `data:data-tool=select` | Seleccionar V | sí | t-buttons |
| index.html | `data:data-tool=wire` | Cable W | sí | t-buttons |
| index.html | `id:btnRotate` | Rotar R | sí | t-buttons |
| index.html | `id:btnDelete` | Borrar Supr | sí | t-buttons |
| index.html | `id:btnLock` | Fijar | sí | t-buttons |
| index.html | `id:btnFile` | Archivo ▾ | sí | t-buttons |
| index.html | `id:miExample` | Circuito básico con LED | no | t-double |
| index.html | `id:miPhaseMeter` | Medidor de desfase | no | t-easiest |
| index.html | `id:miDivider` | Divisor de tensión | no | t-wokwi |
| index.html | `id:miExport` | Exportar esquema | no | t-keys |
| index.html | `id:miProject` | Proyecto (.json) | no | t-wokwi |
| index.html | `id:miWokwi` | Wokwi (diagram.json) | no | t-wokwi |
| index.html | `id:miImport` | Importar esquema | no | **pendiente** |
| index.html | `id:btnClear` | Limpiar todo | sí | t-buttons |
| index.html | `id:fileInput` |  | no | t-keys |
| index.html | `data:data-empty=led` | Abrir el ejemplo del LED | sí | t-buttons |
| index.html | `data:data-empty=divisor` | Divisor de tensión | sí | t-empty |
| index.html | `data:data-empty=bot` | Pedírselo al asistente | sí | t-empty |
| index.html | `data:data-empty=draw` | Empezar a dibujar | sí | t-empty |
| index.html | `id:zoomIn` |  | sí | t-buttons |
| index.html | `id:zoomOut` |  | sí | t-buttons |
| index.html | `id:zoomFit` |  | sí | t-buttons |
| index.html | `id:zoomArea` |  | sí | t-buttons |
| index.html | `id:tpSubtype` | NPN PNP | no | **pendiente** |
| index.html | `id:tpPackage` | TO-92 TO-220 | no | **pendiente** |
| index.html | `id:tpPinout` | E-B-CB-C-EE-C-BC-B-EB-E-CC-E-B | no | **pendiente** |
| index.html | `id:resInput` | Valor de la resistencia | no | t-traductor-botones |
| index.html | `id:rb1` | 0 · Negro1 · Marrón2 · Rojo3 · Naranja4  | no | **pendiente** |
| index.html | `id:rb2` | 0 · Negro1 · Marrón2 · Rojo3 · Naranja4  | no | **pendiente** |
| index.html | `id:rb3` | Negro (×1)Marrón (×10)Rojo (×100)Naranja | no | **pendiente** |
| index.html | `id:rb4` | Dorado ±5%Plateado ±10%Sin banda ±20% | no | **pendiente** |
| index.html | `id:ledColor` | RojoVerdeAmarilloNaranjaAzulBlanco | no | t-traductor-botones |
| index.html | `id:bwDesignChip` | Revisión | sí | t-buttons |
| index.html | `id:statusbarClose` | × | sí | t-buttons |
| index.html | `txt:a:Esquema` | Esquema | sí | **pendiente** |
| index.html | `txt:a:2D` | 2D | sí | t-mobile |
| index.html | `txt:a:3D` | 3D | sí | **pendiente** |
| index.html | `id:paletteSearch` | Buscar componente | sí | t-mobile |
| index.html | `id:paletteSearchClear` | ✕ | sí | t-ui-vivo |
| index.html | `txt:button:Fuentes ▾` | Fuentes ▾ | sí | t-buttons |
| index.html | `data:data-tool=battery` | Batería B | sí | t-ui-vivo |
| index.html | `data:data-tool=vsource` | + − Fuente V F | sí | t-ui-vivo |
| index.html | `data:data-tool=isource` | + − Fuente A I | sí | t-ui-vivo |
| index.html | `data:data-tool=vsource_ac` | + − Fuente V senoidal X | sí | t-ui-vivo |
| index.html | `data:data-tool=isource_ac` | + − Fuente A senoidal C | sí | t-ui-vivo |
| index.html | `txt:button:Referencia ▾` | Referencia ▾ | sí | t-buttons |
| index.html | `data:data-tool=gnd` | Tierra | sí | t-ui-vivo |
| index.html | `txt:button:Básicos ▾` | Básicos ▾ | sí | t-buttons |
| index.html | `data:data-tool=resistor` | Resistencia E | sí | t-ui-vivo |
| index.html | `data:data-tool=capacitor` | Capacitor A | sí | t-ui-vivo |
| index.html | `data:data-tool=capacitor_el` | + Cap. electrolítico | sí | t-ui-vivo |
| index.html | `data:data-tool=inductor` | Inductor N | sí | t-ui-vivo |
| index.html | `data:data-tool=fuse` | Fusible | sí | t-ui-vivo |
| index.html | `data:data-tool=thermistor` | Termistor | sí | t-ui-vivo |
| index.html | `data:data-tool=potentiometer` | Potenciómetro P | sí | t-ui-vivo |
| index.html | `data:data-tool=switch` | Interruptor T | sí | t-ui-vivo |
| index.html | `data:data-tool=pushbutton` | Pulsador S | sí | t-ui-vivo |
| index.html | `data:data-tool=transformer` | Transformador | sí | t-ui-vivo |
| index.html | `data:data-tool=bridge` | + − ~ ~ Puente rectificador | sí | t-ui-vivo |
| index.html | `txt:button:Semiconductores ▾` | Semiconductores ▾ | sí | t-buttons |
| index.html | `data:data-tool=diode` | Diodo D | sí | t-ui-vivo |
| index.html | `data:data-tool=zener` | Diodo zener Y | sí | t-ui-vivo |
| index.html | `data:data-tool=led` | LED L | sí | t-ui-vivo |
| index.html | `data:data-tool=photodiode` | Fotodiodo | sí | t-ui-vivo |
| index.html | `data:data-tool=ldr` | Fotorresistencia (LDR) O | sí | t-ui-vivo |
| index.html | `txt:button:Transistores ▾` | Transistores ▾ | sí | t-buttons |
| index.html | `data:data-tool=npn` | Transistor NPN Q | sí | t-ui-vivo |
| index.html | `data:data-tool=pnp` | Transistor PNP Z | sí | t-ui-vivo |
| index.html | `data:data-tool=transistor` | Transistor configurable G | sí | t-ui-vivo |
| index.html | `txt:button:LM311 Integrados ▾` | LM311 Integrados ▾ | sí | t-buttons |
| index.html | `data:data-tool=regulator` | 7805 Regulador 7805 | sí | t-ui-vivo |
| index.html | `data:data-tool=lm311` | LM311 Comparador LM311 J | sí | t-ui-vivo |
| index.html | `data:data-tool=lm358` | LM358 Op-amp doble LM358 H | sí | t-ui-vivo |
| index.html | `data:data-tool=opamp` | + − Amplificador operacional K | sí | t-ui-vivo |
| index.html | `data:data-tool=acs712` | ACS712 Sensor de corriente ACS712 | sí | t-ui-vivo |
| index.html | `txt:button:UNO ARDUINO Digital ▾` | UNO ARDUINO Digital ▾ | sí | t-buttons |
| index.html | `data:data-tool=mcu` | UNO ARDUINO Arduino UNO | sí | t-ui-vivo |
| index.html | `data:data-tool=display` | 16×2 LCD Display LCD 16×2 | sí | t-ui-vivo |
| index.html | `txt:button:M Actuadores ▾` | M Actuadores ▾ | sí | t-buttons |
| index.html | `data:data-tool=motor` | M Motor DC M | sí | t-buttons |
| index.html | `data:data-tool=buzzer` | Buzzer U | sí | t-buttons |
| index.html | `txt:button:×` | × | sí | t-buttons |
| index.html | `txt:a:Ver el montaje en 2D →` | Ver el montaje en 2D → | sí | **pendiente** |
| protoboard.html | `txt:a:breadwire` | breadwire | sí | **pendiente** |
| protoboard.html | `id:themeGear` | Configuración | sí | cover-strings |
| protoboard.html | `txt:button:✕` | ✕ | no | t-gear |
| protoboard.html | `txt:button:Tema▾` | Tema▾ | no | t-gear |
| protoboard.html | `data:data-mode=theme` | Temas | no | t-gear |
| protoboard.html | `data:data-mode=custom` | Color propio | no | t-gear |
| protoboard.html | `data:data-base=default` | breadwire | no | t-temas |
| protoboard.html | `data:data-base=dark` | Noche azul | no | t-gear |
| protoboard.html | `data:data-base=midnight` | Medianoche | no | t-gear |
| protoboard.html | `data:data-base=neon` | Neón | no | t-gear |
| protoboard.html | `data:data-base=pcb` | Placa | no | t-gear |
| protoboard.html | `data:data-base=light` | Papel | no | t-gear |
| protoboard.html | `data:data-base=sepia` | Sepia | no | t-gear |
| protoboard.html | `data:data-base=workbuddy` | WorkBuddy | no | **pendiente** |
| protoboard.html | `data:data-base=deepseek` | DeepSeek | no | **pendiente** |
| protoboard.html | `data:data-base=ivory` | Claude | no | **pendiente** |
| protoboard.html | `data:data-base=japan` | Japón | no | **pendiente** |
| protoboard.html | `data:data-appearance=dark` | Oscuro | no | t-temas |
| protoboard.html | `data:data-appearance=light` | Claro | no | t-gear |
| protoboard.html | `txt:div:Saturación y brillo` | Saturación y brillo | no | **pendiente** |
| protoboard.html | `txt:input:187` | 187 | no | **pendiente** |
| protoboard.html | `txt:input:#00E0FF` | #00E0FF | no | **pendiente** |
| protoboard.html | `data:data-accent=#FFC83D` | Acento #FFC83D | no | t-gear |
| protoboard.html | `data:data-accent=#FF6B35` | Acento #FF6B35 | no | t-gear |
| protoboard.html | `data:data-accent=#E63946` | Acento #E63946 | no | t-gear |
| protoboard.html | `data:data-accent=#F72585` | Acento #F72585 | no | t-gear |
| protoboard.html | `data:data-accent=#7209B7` | Acento #7209B7 | no | t-gear |
| protoboard.html | `data:data-accent=#4361EE` | Acento #4361EE | no | t-gear |
| protoboard.html | `data:data-accent=#4CC9F0` | Acento #4CC9F0 | no | t-gear |
| protoboard.html | `data:data-accent=#2A9D8F` | Acento #2A9D8F | no | t-gear |
| protoboard.html | `data:data-accent=#52B788` | Acento #52B788 | no | t-gear |
| protoboard.html | `data:data-accent=#94A3B8` | Acento #94A3B8 | no | t-gear |
| protoboard.html | `data:data-bgmode=solid` | Sólido | no | t-gear |
| protoboard.html | `data:data-bgmode=live` | Interactivo | no | t-gear |
| protoboard.html | `data:data-bgstyle=tema` | Del tema | no | t-gear |
| protoboard.html | `data:data-bgstyle=corriente` | Corriente | no | t-gear |
| protoboard.html | `data:data-bgstyle=osciloscopio` | Señal | no | t-gear |
| protoboard.html | `data:data-bgstyle=binario` | Binario | no | t-gear |
| protoboard.html | `data:data-bgstyle=nodos` | Nodos | no | t-gear |
| protoboard.html | `data:data-bgstyle=ondas` | Ondas | no | t-gear |
| protoboard.html | `txt:button:Idioma▾` | Idioma▾ | no | t-gear |
| protoboard.html | `data:data-lang=en` | English | no | t-gear |
| protoboard.html | `data:data-lang=es` | Español | no | **pendiente** |
| protoboard.html | `data:data-lang=ja` | 日本語 | no | t-gear |
| protoboard.html | `txt:button:Cómo usar breadwire▾` | Cómo usar breadwire▾ | no | t-gear |
| protoboard.html | `data:data-helpTour=` | Ver el tutorial | no | t-gear |
| protoboard.html | `data:data-helpOpen=` | Abrir en ventana | no | t-gear |
| protoboard.html | `txt:a:Manual completo` | Manual completo | no | **pendiente** |
| protoboard.html | `txt:button:Versiones▾` | Versiones▾ | no | t-gear |
| protoboard.html | `txt:button:Guardar versión` | Guardar versión | no | t-gear |
| protoboard.html | `id:sizeBtn` | Placa Estándar ▾ | sí | t-a11y |
| protoboard.html | `data:data-size=mini` | Mini170 pts✓Proyectos micro y chips aisl | no | t-gear |
| protoboard.html | `data:data-size=medium` | Mediana400 pts✓30 filas (1–30) y letras  | no | t-gear |
| protoboard.html | `data:data-size=standard` | Estándar830 pts✓La placa de siempre, 63  | no | t-gear |
| protoboard.html | `data:data-size=large` | Grande1660+ pts✓Dos placas de 830 unidas | no | t-gear |
| protoboard.html | `data:data-size=custom` | Personalizada…✓Abre el submenú para escr | no | t-gear |
| protoboard.html | `data:data-sizeBack=` | ‹Tamaño | no | **pendiente** |
| protoboard.html | `data:data-sizeMinus=` | − | no | t-traductor-botones |
| protoboard.html | `data:data-sizeCols=` | 63 | no | **pendiente** |
| protoboard.html | `data:data-sizePlus=` | + | no | t-traductor-botones |
| protoboard.html | `data:data-vr=0,data-vc=0` | 1 × 3 protoboards | no | **pendiente** |
| protoboard.html | `data:data-vr=0,data-vc=1` | 2 × 3 protoboards | no | **pendiente** |
| protoboard.html | `data:data-vr=0,data-vc=2` | 3 × 3 protoboards | no | **pendiente** |
| protoboard.html | `data:data-vr=1,data-vc=0` | 1 × 2 protoboards | no | **pendiente** |
| protoboard.html | `data:data-vr=1,data-vc=1` | 2 × 2 protoboards | no | t-barra |
| protoboard.html | `data:data-vr=1,data-vc=2` | 3 × 2 protoboards | no | **pendiente** |
| protoboard.html | `data:data-vr=2,data-vc=0` | 1 × 1 protoboards | no | **pendiente** |
| protoboard.html | `data:data-vr=2,data-vc=1` | 2 × 1 protoboards | no | **pendiente** |
| protoboard.html | `data:data-vr=2,data-vc=2` | 3 × 1 protoboards | no | t-traductor-botones |
| protoboard.html | `id:rails` | on | no | t-rails-freeze |
| protoboard.html | `id:balance` | 10 | sí | t-easiest |
| protoboard.html | `id:easiest` | on | sí | t-ui-vivo |
| protoboard.html | `id:btnGuide` | Guía de montaje | sí | t-atajos |
| protoboard.html | `id:btnNetView` | Sólo conexiones | sí | t-atajos |
| protoboard.html | `id:editBtn` | Editar ▾ | sí | t-barra |
| protoboard.html | `id:resetBats` | Recolocar fuentes | no | t-keys |
| protoboard.html | `id:btnLockBoard` | Fijar | no | t-atajos |
| protoboard.html | `txt:a:Esquema` | Esquema | sí | **pendiente** |
| protoboard.html | `txt:a:2D` | 2D | sí | **pendiente** |
| protoboard.html | `txt:a:3D` | 3D | sí | **pendiente** |
| protoboard.html | `id:noticeClose` | × | no | **pendiente** |
| protoboard.html | `id:emptyNoticeClose` | × | sí | t-ui-vivo |
| protoboard.html | `txt:a:Ver un ejemplo montado` | Ver un ejemplo montado | sí | t-empty |
| protoboard.html | `txt:a:Ir al esquema` | Ir al esquema | sí | **pendiente** |
| protoboard.html | `id:zoomIn` |  | sí | t-buttons |
| protoboard.html | `id:zoomOut` |  | sí | t-buttons |
| protoboard.html | `id:zoomFit` |  | sí | t-buttons |
| protoboard.html | `id:zoomArea` |  | sí | t-buttons |
| protoboard.html | `id:guideFirst` | ⏮ | no | t-traductor-botones |
| protoboard.html | `id:guidePrev` | ◀ | no | t-traductor-botones |
| protoboard.html | `id:guideNext` | ▶ | no | t-traductor-botones |
| protoboard.html | `id:guideLast` | ⏭ | no | t-traductor-botones |
| protoboard.html | `id:guideExit` | ✕ | no | t-traductor-botones |
| protoboard.html | `id:statusbarClose` | × | sí | t-buttons |
| protoboard3d.html | `txt:a:breadwire` | breadwire | sí | **pendiente** |
| protoboard3d.html | `id:themeGear` | Configuración | sí | cover-strings |
| protoboard3d.html | `txt:button:✕` | ✕ | no | **pendiente** |
| protoboard3d.html | `txt:button:Tema▾` | Tema▾ | no | t-temas |
| protoboard3d.html | `data:data-mode=theme` | Temas | no | t-temas |
| protoboard3d.html | `data:data-mode=custom` | Color propio | no | t-temas |
| protoboard3d.html | `data:data-base=default` | breadwire | no | t-temas |
| protoboard3d.html | `data:data-base=dark` | Noche azul | no | t-temas |
| protoboard3d.html | `data:data-base=midnight` | Medianoche | no | t-temas |
| protoboard3d.html | `data:data-base=neon` | Neón | no | t-temas |
| protoboard3d.html | `data:data-base=pcb` | Placa | no | t-temas |
| protoboard3d.html | `data:data-base=light` | Papel | no | t-temas |
| protoboard3d.html | `data:data-base=sepia` | Sepia | no | t-temas |
| protoboard3d.html | `data:data-base=workbuddy` | WorkBuddy | no | **pendiente** |
| protoboard3d.html | `data:data-base=deepseek` | DeepSeek | no | **pendiente** |
| protoboard3d.html | `data:data-base=ivory` | Claude | no | **pendiente** |
| protoboard3d.html | `data:data-base=japan` | Japón | no | **pendiente** |
| protoboard3d.html | `data:data-appearance=dark` | Oscuro | no | t-temas |
| protoboard3d.html | `data:data-appearance=light` | Claro | no | t-temas |
| protoboard3d.html | `txt:div:Saturación y brillo` | Saturación y brillo | no | **pendiente** |
| protoboard3d.html | `txt:input:187` | 187 | no | **pendiente** |
| protoboard3d.html | `txt:input:#00E0FF` | #00E0FF | no | **pendiente** |
| protoboard3d.html | `data:data-accent=#FFC83D` | Acento #FFC83D | no | t-temas |
| protoboard3d.html | `data:data-accent=#FF6B35` | Acento #FF6B35 | no | t-temas |
| protoboard3d.html | `data:data-accent=#E63946` | Acento #E63946 | no | t-temas |
| protoboard3d.html | `data:data-accent=#F72585` | Acento #F72585 | no | t-temas |
| protoboard3d.html | `data:data-accent=#7209B7` | Acento #7209B7 | no | t-temas |
| protoboard3d.html | `data:data-accent=#4361EE` | Acento #4361EE | no | t-temas |
| protoboard3d.html | `data:data-accent=#4CC9F0` | Acento #4CC9F0 | no | t-temas |
| protoboard3d.html | `data:data-accent=#2A9D8F` | Acento #2A9D8F | no | t-temas |
| protoboard3d.html | `data:data-accent=#52B788` | Acento #52B788 | no | t-temas |
| protoboard3d.html | `data:data-accent=#94A3B8` | Acento #94A3B8 | no | t-temas |
| protoboard3d.html | `data:data-bgmode=solid` | Sólido | no | t-temas |
| protoboard3d.html | `data:data-bgmode=live` | Interactivo | no | t-temas |
| protoboard3d.html | `data:data-bgstyle=tema` | Del tema | no | t-temas |
| protoboard3d.html | `data:data-bgstyle=corriente` | Corriente | no | t-temas |
| protoboard3d.html | `data:data-bgstyle=osciloscopio` | Señal | no | t-temas |
| protoboard3d.html | `data:data-bgstyle=binario` | Binario | no | t-temas |
| protoboard3d.html | `data:data-bgstyle=nodos` | Nodos | no | t-temas |
| protoboard3d.html | `data:data-bgstyle=ondas` | Ondas | no | t-temas |
| protoboard3d.html | `txt:button:Idioma▾` | Idioma▾ | no | t-temas |
| protoboard3d.html | `data:data-lang=en` | English | no | **pendiente** |
| protoboard3d.html | `data:data-lang=es` | Español | no | **pendiente** |
| protoboard3d.html | `data:data-lang=ja` | 日本語 | no | **pendiente** |
| protoboard3d.html | `txt:button:Cómo usar breadwire▾` | Cómo usar breadwire▾ | no | t-temas |
| protoboard3d.html | `data:data-helpTour=` | Ver el tutorial | no | **pendiente** |
| protoboard3d.html | `data:data-helpOpen=` | Abrir en ventana | no | **pendiente** |
| protoboard3d.html | `txt:a:Manual completo` | Manual completo | no | **pendiente** |
| protoboard3d.html | `txt:button:Versiones▾` | Versiones▾ | no | t-temas |
| protoboard3d.html | `txt:button:Guardar versión` | Guardar versión | no | **pendiente** |
| protoboard3d.html | `id:sizeBtn` | Placa Estándar ▾ | sí | t-barra |
| protoboard3d.html | `data:data-size=mini` | Mini170 pts✓Proyectos micro y chips aisl | no | **pendiente** |
| protoboard3d.html | `data:data-size=medium` | Mediana400 pts✓30 filas (1–30) y letras  | no | **pendiente** |
| protoboard3d.html | `data:data-size=standard` | Estándar830 pts✓La placa de siempre, 63  | no | **pendiente** |
| protoboard3d.html | `data:data-size=large` | Grande1660+ pts✓Dos placas de 830 unidas | no | **pendiente** |
| protoboard3d.html | `data:data-size=custom` | Personalizada…✓Abre el submenú para escr | no | **pendiente** |
| protoboard3d.html | `data:data-sizeBack=` | ‹Tamaño | no | **pendiente** |
| protoboard3d.html | `data:data-sizeMinus=` | − | no | **pendiente** |
| protoboard3d.html | `data:data-sizeCols=` | 63 | no | **pendiente** |
| protoboard3d.html | `data:data-sizePlus=` | + | no | **pendiente** |
| protoboard3d.html | `data:data-vr=0,data-vc=0` | 1 × 3 protoboards | no | **pendiente** |
| protoboard3d.html | `data:data-vr=0,data-vc=1` | 2 × 3 protoboards | no | **pendiente** |
| protoboard3d.html | `data:data-vr=0,data-vc=2` | 3 × 3 protoboards | no | **pendiente** |
| protoboard3d.html | `data:data-vr=1,data-vc=0` | 1 × 2 protoboards | no | **pendiente** |
| protoboard3d.html | `data:data-vr=1,data-vc=1` | 2 × 2 protoboards | no | t-barra |
| protoboard3d.html | `data:data-vr=1,data-vc=2` | 3 × 2 protoboards | no | **pendiente** |
| protoboard3d.html | `data:data-vr=2,data-vc=0` | 1 × 1 protoboards | no | **pendiente** |
| protoboard3d.html | `data:data-vr=2,data-vc=1` | 2 × 1 protoboards | no | **pendiente** |
| protoboard3d.html | `data:data-vr=2,data-vc=2` | 3 × 1 protoboards | no | **pendiente** |
| protoboard3d.html | `id:rails` | on | no | **pendiente** |
| protoboard3d.html | `id:cables3d` | on | no | **pendiente** |
| protoboard3d.html | `id:balance` | 10 | sí | t-translator-v10 |
| protoboard3d.html | `id:easiest` | on | sí | t-ui-vivo |
| protoboard3d.html | `id:btnGuide` | Guía de montaje | sí | t-buttons |
| protoboard3d.html | `id:btnFlow3d` | Corriente | sí | t-buttons |
| protoboard3d.html | `id:editBtn` | Editar ▾ | sí | t-barra |
| protoboard3d.html | `id:resetBats` | Recolocar fuentes | no | t-keys |
| protoboard3d.html | `id:shot3d` | Capturar imagen | no | t-captura |
| protoboard3d.html | `id:btnLock3d` | Fijar | no | t-atajos |
| protoboard3d.html | `txt:a:Esquema` | Esquema | sí | **pendiente** |
| protoboard3d.html | `txt:a:2D` | 2D | sí | **pendiente** |
| protoboard3d.html | `txt:a:3D` | 3D | sí | **pendiente** |
| protoboard3d.html | `id:emptyNoticeClose` | × | sí | t-ui-vivo |
| protoboard3d.html | `txt:a:Ver un ejemplo montado` | Ver un ejemplo montado | sí | t-empty |
| protoboard3d.html | `txt:a:Ir al esquema` | Ir al esquema | sí | **pendiente** |
| protoboard3d.html | `id:zoomIn` |  | sí | t-buttons |
| protoboard3d.html | `id:zoomOut` |  | sí | t-buttons |
| protoboard3d.html | `id:zoomFit` |  | sí | t-buttons |
| protoboard3d.html | `id:zoomArea` |  | sí | t-buttons |
| protoboard3d.html | `id:guideFirst` | ⏮ | no | **pendiente** |
| protoboard3d.html | `id:guidePrev` | ◀ | no | **pendiente** |
| protoboard3d.html | `id:guideNext` | ▶ | no | t-guia-pdf |
| protoboard3d.html | `id:guideLast` | ⏭ | no | **pendiente** |
| protoboard3d.html | `id:guidePrint` | PDF | no | t-guia-pdf |
| protoboard3d.html | `id:guideExit` | ✕ | no | **pendiente** |
| simulador.html | `txt:a:breadwire` | breadwire | sí | **pendiente** |
| simulador.html | `id:themeGear` | Configuración | sí | cover-strings |
| simulador.html | `txt:button:✕` | ✕ | no | **pendiente** |
| simulador.html | `txt:button:Tema▾` | Tema▾ | no | t-temas |
| simulador.html | `data:data-mode=theme` | Temas | no | t-temas |
| simulador.html | `data:data-mode=custom` | Color propio | no | t-temas |
| simulador.html | `data:data-base=default` | breadwire | no | t-temas |
| simulador.html | `data:data-base=dark` | Noche azul | no | t-temas |
| simulador.html | `data:data-base=midnight` | Medianoche | no | t-temas |
| simulador.html | `data:data-base=neon` | Neón | no | t-temas |
| simulador.html | `data:data-base=pcb` | Placa | no | t-temas |
| simulador.html | `data:data-base=light` | Papel | no | t-temas |
| simulador.html | `data:data-base=sepia` | Sepia | no | t-temas |
| simulador.html | `data:data-base=workbuddy` | WorkBuddy | no | **pendiente** |
| simulador.html | `data:data-base=deepseek` | DeepSeek | no | **pendiente** |
| simulador.html | `data:data-base=ivory` | Claude | no | **pendiente** |
| simulador.html | `data:data-base=japan` | Japón | no | **pendiente** |
| simulador.html | `data:data-appearance=dark` | Oscuro | no | t-temas |
| simulador.html | `data:data-appearance=light` | Claro | no | t-temas |
| simulador.html | `txt:div:Saturación y brillo` | Saturación y brillo | no | **pendiente** |
| simulador.html | `txt:input:187` | 187 | no | **pendiente** |
| simulador.html | `txt:input:#00E0FF` | #00E0FF | no | **pendiente** |
| simulador.html | `data:data-accent=#FFC83D` | Acento #FFC83D | no | t-temas |
| simulador.html | `data:data-accent=#FF6B35` | Acento #FF6B35 | no | t-temas |
| simulador.html | `data:data-accent=#E63946` | Acento #E63946 | no | t-temas |
| simulador.html | `data:data-accent=#F72585` | Acento #F72585 | no | t-temas |
| simulador.html | `data:data-accent=#7209B7` | Acento #7209B7 | no | t-temas |
| simulador.html | `data:data-accent=#4361EE` | Acento #4361EE | no | t-temas |
| simulador.html | `data:data-accent=#4CC9F0` | Acento #4CC9F0 | no | t-temas |
| simulador.html | `data:data-accent=#2A9D8F` | Acento #2A9D8F | no | t-temas |
| simulador.html | `data:data-accent=#52B788` | Acento #52B788 | no | t-temas |
| simulador.html | `data:data-accent=#94A3B8` | Acento #94A3B8 | no | t-temas |
| simulador.html | `data:data-bgmode=solid` | Sólido | no | t-temas |
| simulador.html | `data:data-bgmode=live` | Interactivo | no | t-temas |
| simulador.html | `data:data-bgstyle=tema` | Del tema | no | t-temas |
| simulador.html | `data:data-bgstyle=corriente` | Corriente | no | t-temas |
| simulador.html | `data:data-bgstyle=osciloscopio` | Señal | no | t-temas |
| simulador.html | `data:data-bgstyle=binario` | Binario | no | t-temas |
| simulador.html | `data:data-bgstyle=nodos` | Nodos | no | t-temas |
| simulador.html | `data:data-bgstyle=ondas` | Ondas | no | t-temas |
| simulador.html | `txt:button:Idioma▾` | Idioma▾ | no | t-temas |
| simulador.html | `data:data-lang=en` | English | no | **pendiente** |
| simulador.html | `data:data-lang=es` | Español | no | **pendiente** |
| simulador.html | `data:data-lang=ja` | 日本語 | no | **pendiente** |
| simulador.html | `txt:button:AsistenteCtrl K` | AsistenteCtrl K | no | **pendiente** |
| simulador.html | `txt:button:Versiones▾` | Versiones▾ | no | t-temas |
| simulador.html | `txt:button:Guardar versión` | Guardar versión | no | **pendiente** |
| simulador.html | `id:tabSch` | Esquemático | sí | t-brillo |
| simulador.html | `id:tab2d` | 2D | sí | t-555 |
| simulador.html | `id:tab3d` | 3D | sí | t-555 |
| simulador.html | `id:btnSelect` | Seleccionar V | sí | t-555 |
| simulador.html | `id:btnWire` | Cable W | sí | t-555 |
| simulador.html | `id:btnRotate` | Rotar R | sí | t-buttons |
| simulador.html | `id:btnDelete` | Borrar Supr | sí | t-buttons |
| simulador.html | `id:btnClear` | Limpiar | sí | t-555 |
| simulador.html | `id:btnMeasures` | Medidas | sí | t-buttons |
| simulador.html | `id:btnFlow` | Corriente | sí | t-brillo |
| simulador.html | `id:btnSim` | Simular | sí | t-555 |
| simulador.html | `id:btnScope` | Osciloscopio | sí | t-555 |
| simulador.html | `id:btnExport` | Exportar | sí | t-buttons |
| simulador.html | `id:exampleSel` | LED con resistenciaDivisor de tensiónDos | sí | t-sim |
| simulador.html | `id:btnEmbed` | Insertar | sí | t-buttons |
| simulador.html | `data:data-type=vsource` | + − Pila / fuenteTensión continua | sí | t-buttons |
| simulador.html | `data:data-type=isource` | + − Fuente de corrienteCorriente fija | sí | t-buttons |
| simulador.html | `data:data-type=fgen` | Generador de funcionesSeno, cuadrada o t | sí | t-buttons |
| simulador.html | `data:data-type=resistor` | ResistenciaLey de Ohm | sí | t-555 |
| simulador.html | `data:data-type=capacitor` | CondensadorSe carga y se descarga | sí | t-buttons |
| simulador.html | `data:data-type=inductor` | BobinaSe opone a los cambios de corrient | sí | t-buttons |
| simulador.html | `data:data-type=diode` | Diodo0,7 V en directa | sí | t-buttons |
| simulador.html | `data:data-type=led` | LEDSe enciende con la corriente | sí | t-buttons |
| simulador.html | `data:data-type=ne555` | 555 Temporizador 555Onda cuadrada con R1 | sí | t-555 |
| simulador.html | `data:data-type=switch` | InterruptorDoble clic para abrir/cerrar | sí | t-buttons |
| simulador.html | `data:data-type=ground` | TierraNodo de referencia (0 V) | sí | t-555 |
| simulador.html | `data:data-type=meter` | V PolímetroMide tensión, corriente o res | sí | t-ui-vivo |
| simulador.html | `txt:textarea:Código del iframe` | Código del iframe | no | **pendiente** |
| simulador.html | `txt:button:Copiar` | Copiar | no | **pendiente** |
| simulador.html | `txt:button:Cerrar` | Cerrar | no | **pendiente** |
| digital.html | `txt:a:breadwire` | breadwire | sí | **pendiente** |
| digital.html | `id:themeGear` | Configuración | sí | cover-strings |
| digital.html | `txt:button:✕` | ✕ | no | **pendiente** |
| digital.html | `txt:button:Tema▾` | Tema▾ | no | t-temas |
| digital.html | `data:data-mode=theme` | Temas | no | t-temas |
| digital.html | `data:data-mode=custom` | Color propio | no | t-temas |
| digital.html | `data:data-base=default` | breadwire | no | t-temas |
| digital.html | `data:data-base=dark` | Noche azul | no | t-temas |
| digital.html | `data:data-base=midnight` | Medianoche | no | t-temas |
| digital.html | `data:data-base=neon` | Neón | no | t-temas |
| digital.html | `data:data-base=pcb` | Placa | no | t-temas |
| digital.html | `data:data-base=light` | Papel | no | t-temas |
| digital.html | `data:data-base=sepia` | Sepia | no | t-temas |
| digital.html | `data:data-base=workbuddy` | WorkBuddy | no | **pendiente** |
| digital.html | `data:data-base=deepseek` | DeepSeek | no | **pendiente** |
| digital.html | `data:data-base=ivory` | Claude | no | **pendiente** |
| digital.html | `data:data-base=japan` | Japón | no | **pendiente** |
| digital.html | `data:data-appearance=dark` | Oscuro | no | t-temas |
| digital.html | `data:data-appearance=light` | Claro | no | t-temas |
| digital.html | `txt:div:Saturación y brillo` | Saturación y brillo | no | **pendiente** |
| digital.html | `txt:input:187` | 187 | no | **pendiente** |
| digital.html | `txt:input:#00E0FF` | #00E0FF | no | **pendiente** |
| digital.html | `data:data-accent=#FFC83D` | Acento #FFC83D | no | t-temas |
| digital.html | `data:data-accent=#FF6B35` | Acento #FF6B35 | no | t-temas |
| digital.html | `data:data-accent=#E63946` | Acento #E63946 | no | t-temas |
| digital.html | `data:data-accent=#F72585` | Acento #F72585 | no | t-temas |
| digital.html | `data:data-accent=#7209B7` | Acento #7209B7 | no | t-temas |
| digital.html | `data:data-accent=#4361EE` | Acento #4361EE | no | t-temas |
| digital.html | `data:data-accent=#4CC9F0` | Acento #4CC9F0 | no | t-temas |
| digital.html | `data:data-accent=#2A9D8F` | Acento #2A9D8F | no | t-temas |
| digital.html | `data:data-accent=#52B788` | Acento #52B788 | no | t-temas |
| digital.html | `data:data-accent=#94A3B8` | Acento #94A3B8 | no | t-temas |
| digital.html | `data:data-bgmode=solid` | Sólido | no | t-temas |
| digital.html | `data:data-bgmode=live` | Interactivo | no | t-temas |
| digital.html | `data:data-bgstyle=tema` | Del tema | no | t-temas |
| digital.html | `data:data-bgstyle=corriente` | Corriente | no | t-temas |
| digital.html | `data:data-bgstyle=osciloscopio` | Señal | no | t-temas |
| digital.html | `data:data-bgstyle=binario` | Binario | no | t-temas |
| digital.html | `data:data-bgstyle=nodos` | Nodos | no | t-temas |
| digital.html | `data:data-bgstyle=ondas` | Ondas | no | t-temas |
| digital.html | `txt:button:Idioma▾` | Idioma▾ | no | t-temas |
| digital.html | `data:data-lang=en` | English | no | **pendiente** |
| digital.html | `data:data-lang=es` | Español | no | **pendiente** |
| digital.html | `data:data-lang=ja` | 日本語 | no | **pendiente** |
| digital.html | `txt:button:Cómo usar breadwire▾` | Cómo usar breadwire▾ | no | t-temas |
| digital.html | `data:data-helpTour=` | Ver el tutorial | no | **pendiente** |
| digital.html | `data:data-helpOpen=` | Abrir en ventana | no | **pendiente** |
| digital.html | `txt:a:Manual completo` | Manual completo | no | **pendiente** |
| digital.html | `txt:button:Versiones▾` | Versiones▾ | no | t-temas |
| digital.html | `txt:button:Guardar versión` | Guardar versión | no | t-versions |
| digital.html | `txt:button:AsistenteCtrl K` | AsistenteCtrl K | no | **pendiente** |
| digital.html | `txt:button:Archivo` | Archivo | sí | t-buttons-digital |
| digital.html | `txt:button:Edición` | Edición | sí | t-buttons-digital |
| digital.html | `txt:button:Proyecto` | Proyecto | sí | t-buttons-digital |
| digital.html | `txt:button:Simular` | Simular | sí | t-buttons-digital |
| digital.html | `txt:button:Ayuda` | Ayuda | sí | t-buttons-digital |
| digital.html | `id:tabTable` | Tabla de verdad | sí | t-both-ways |
| digital.html | `id:tabSch` | Esquemático | sí | cover-templates |
| digital.html | `id:tab2d` | 2D | sí | t-3d |
| digital.html | `id:tab3d` | 3D | sí | t-3d |
| digital.html | `id:tabIde` | Arduino | sí | audit-states |
| digital.html | `id:btnSaveFile` | Guardar | sí | t-arduino |
| digital.html | `id:btnOpenFile` | Abrir | sí | t-buttons-digital |
| digital.html | `id:fileOpen` |  | no | t-buttons-digital |
| digital.html | `id:btnUndo` | Deshacer | sí | t-audit-features |
| digital.html | `id:btnRedo` | Rehacer | sí | t-audit-features |
| digital.html | `id:btnLock` | Fijar | sí | t-buttons-digital |
| digital.html | `id:btnExport` | Exportar | sí | t-audit-features |
| digital.html | `id:varSel` | 2 · A B3 · A B C4 · A B C D5 · A B C D E | sí | t-both-ways |
| digital.html | `id:outSel` | 1234567 | sí | t-both-ways |
| digital.html | `id:modeTable` | Tabla | sí | t-buttons-digital |
| digital.html | `id:modeExpr` | Ecuación | sí | t-buttons-digital |
| digital.html | `id:exSel` | Mayoría de 3Paridad impar de 3Medio suma | sí | t-catalog-ui |
| digital.html | `id:btnAll0` | Todo 0 | sí | t-both-ways |
| digital.html | `id:btnAll1` | Todo 1 | sí | t-buttons-digital |
| digital.html | `id:btnInvert` | Invertir | sí | t-buttons-digital |
| digital.html | `id:btnGen` | Generar circuito | sí | t-both-ways |
| digital.html | `id:btnDelSch` | Borrar pieza | no | t-buttons-digital |
| digital.html | `id:btnDupSch` | Duplicar | no | t-buttons-digital |
| digital.html | `id:btnRotSch` | Girar | no | t-buttons-digital |
| digital.html | `id:btnFlipHSch` | Espejar H | no | t-buttons-digital |
| digital.html | `id:btnFlipVSch` | Espejar V | no | t-buttons-digital |
| digital.html | `id:btnFrontSch` | Al frente | no | t-buttons-digital |
| digital.html | `id:btnBackSch` | Al fondo | no | t-buttons-digital |
| digital.html | `id:btnStepSch` | Paso | no | t-buttons-digital |
| digital.html | `id:btnRunSch` | Simular | no | t-buttons-digital |
| digital.html | `id:btnResetSch` | Reiniciar | no | t-buttons-digital |
| digital.html | `data:data-chipFilter=chipSelSch` | Buscar integrado para el esquemático | no | **pendiente** |
| digital.html | `id:chipSelSch` | 74LS00 · Cuádruple NAND de 2 entradas74L | no | t-chips |
| digital.html | `id:btnAddChipSch` | Añadir | no | t-buttons-digital |
| digital.html | `id:btnSubSave` | Subcircuito | no | t-ask |
| digital.html | `id:btnNewSheet` | Hoja en blanco | no | t-both-ways |
| digital.html | `id:implSel` | Suma de productos Producto de sumas Sólo | no | **pendiente** |
| digital.html | `id:btnGen2` | Generar desde la tabla | no | t-buttons-digital |
| digital.html | `id:btnTableFromSch` | Tabla desde el circuito | no | t-buttons-digital |
| digital.html | `data:data-chipFilter=chipSel` | Buscar integrado para la placa | no | **pendiente** |
| digital.html | `id:chipSel` | 74LS00 · Cuádruple NAND de 2 entradas74L | no | t-bus |
| digital.html | `id:btnAddChip` | Añadir | no | t-3d-parity |
| digital.html | `id:btnAddSw` | Interruptor | no | t-buttons-digital2 |
| digital.html | `id:btnAddSwBank` | ×8 | no | t-audit-features |
| digital.html | `id:btnAddLed` | LED | no | t-arduino |
| digital.html | `id:sensorSel` | Servo Sonar Potenciómetro LDR DHT11 LCD  | no | t-analog |
| digital.html | `id:btnAddSensor` | Añadir | no | t-analog |
| digital.html | `id:sonarCm` | 30 | no | **pendiente** |
| digital.html | `id:anVal` | 50 | no | **pendiente** |
| digital.html | `id:dhtT` | 24 | no | **pendiente** |
| digital.html | `id:dhtH` | 50 | no | **pendiente** |
| digital.html | `id:btnAddLedBank` | ×8 | no | t-audit-features |
| digital.html | `id:btnAddUno` | Arduino | no | t-a11y |
| digital.html | `id:btnZoom2d` | Zoom | no | t-audit-features |
| digital.html | `id:btnLabDrives` | La placa manda | no | t-buttons-digital2 |
| digital.html | `id:btnStep` | Paso | no | t-audit-features |
| digital.html | `id:btnRun` | Simular | no | t-buttons-digital2 |
| digital.html | `txt:select:0,5 Hz 1 Hz 2 Hz 5 Hz 10 Hz` | 0,5 Hz 1 Hz 2 Hz 5 Hz 10 Hz | no | t-clock |
| digital.html | `id:btnDel2d` | Borrar | no | t-buttons-digital2 |
| digital.html | `id:btnRot2d` | Girar | no | t-audit-features |
| digital.html | `id:btnDup2d` | Duplicar | no | t-audit-features |
| digital.html | `id:btnTidy` | Ordenar | no | t-buttons-digital2 |
| digital.html | `id:btnGuide2d` | Guía | no | t-buttons-digital2 |
| digital.html | `data:data-chipFilter=chipSel3` | Buscar integrado para la placa 3D | no | **pendiente** |
| digital.html | `id:chipSel3` | 74LS00 · Cuádruple NAND de 2 entradas74L | no | t-both-ways |
| digital.html | `id:btnAddChip3` | Añadir | no | t-both-ways |
| digital.html | `id:btnAddSw3` | Interruptor | no | t-audit-features |
| digital.html | `id:btnAddSwBank3` | ×8 | no | t-buttons-digital2 |
| digital.html | `id:btnAddLed3` | LED | no | t-both-ways |
| digital.html | `id:sensorSel3` | Servo Sonar Potenciómetro LDR DHT11 LCD  | no | t-dht |
| digital.html | `id:btnAddSensor3` | Añadir | no | t-buttons-digital2 |
| digital.html | `id:btnAddLedBank3` | ×8 | no | t-buttons-digital2 |
| digital.html | `id:btnAddUno3` | Arduino | no | t-buttons-digital2 |
| digital.html | `id:btnZoom3d` | Zoom | no | t-audit-features |
| digital.html | `id:btnLabDrives3` | La placa manda | no | t-both-ways |
| digital.html | `id:btnStep3` | Paso | no | t-buttons-digital2 |
| digital.html | `id:btnRun3` | Simular | no | **pendiente** |
| digital.html | `id:btnDel3` | Borrar | no | **pendiente** |
| digital.html | `id:btnRot3` | Girar | no | t-3d-parity |
| digital.html | `id:btnDup3` | Duplicar | no | t-3d-parity |
| digital.html | `id:btnTidy3` | Ordenar | no | t-3d-parity |
| digital.html | `id:btnGuide3d` | Guía | no | **pendiente** |
| digital.html | `id:btnBoard3Png` | PNG | no | t-3d-parity |
| digital.html | `id:btnFit3` | Encuadrar | no | t-audit-features |
| digital.html | `id:view3Sel` | Diagonal Arriba Frente Lado | no | t-model-shots |
| digital.html | `id:viewMode3Sel` | Normal Voltaje Corriente | no | t-mount-3d |
| digital.html | `id:cable3Sel` | Arco Grapa | no | t-arduino |
| digital.html | `id:btnProj3` | Ortogonal | no | t-mount-3d |
| digital.html | `id:btnGrid3` | Rejilla | no | t-mount-3d |
| digital.html | `data:data-ide=verify` |  | no | t-arduino |
| digital.html | `data:data-ide=upload` |  | no | t-analog |
| digital.html | `data:data-ide=stop` |  | no | **pendiente** |
| digital.html | `data:data-ide=reset` |  | no | **pendiente** |
| digital.html | `id:ideBoard` | Arduino que se programa | no | **pendiente** |
| digital.html | `id:ideModel` | Arduino Uno · 5 VESP32 DevKit v1 · 3.3 V | no | t-placa |
| digital.html | `id:ideExample` | Ejemplos…Parpadeo (Blink)Pulsador y LEDS | no | t-arduino |
| digital.html | `id:ideSpeed` | Tiempo real×0,5×0,25×0,1 | no | **pendiente** |
| digital.html | `data:data-row=0,data-out=0` | 0 | sí | t-buttons-digital |
| digital.html | `data:data-row=1,data-out=0` | 0 | sí | t-buttons-digital |
| digital.html | `data:data-row=2,data-out=0` | 0 | sí | t-buttons-digital |
| digital.html | `data:data-row=3,data-out=0` | 1 | sí | t-both-ways |
| digital.html | `data:data-row=4,data-out=0` | 0 | sí | t-buttons-digital |
| digital.html | `data:data-row=5,data-out=0` | 1 | sí | t-buttons-digital |
| digital.html | `data:data-row=6,data-out=0` | 1 | sí | t-buttons-digital |
| digital.html | `data:data-row=7,data-out=0` | 1 | sí | t-buttons-digital |
| digital.html | `id:zoomIn` |  | no | t-buttons-digital |
| digital.html | `id:zoomOut` |  | no | t-buttons-digital |
| digital.html | `id:zoomFit` |  | no | t-buttons-digital |
| digital.html | `id:zoomArea` |  | no | t-buttons-digital |
| digital.html | `data:data-ide=add` | Añadir un Arduino Uno a la placa | no | t-ask |
| digital.html | `data:data-ide=vcode` | Texto | no | t-blocks |
| digital.html | `data:data-ide=vblocks` | Bloques | no | t-blocks |
| digital.html | `data:data-ide=ino` | Descargar .ino | no | t-arduino |
| digital.html | `data:data-ide=pause` | Pausa | no | t-debug |
| digital.html | `data:data-ide=step` | Paso | no | t-debug |
| digital.html | `data:data-ide=cont` | Continuar | no | t-debug |
| digital.html | `txt:textarea:Código del sketch` | Código del sketch | no | **pendiente** |
| digital.html | `data:data-ide=vtext` | Texto | no | **pendiente** |
| digital.html | `data:data-ide=vplot` | Gráfico | no | **pendiente** |
| digital.html | `data:data-ide=auto` | on | no | **pendiente** |
| digital.html | `data:data-ide=clear` | Limpiar | no | **pendiente** |
| digital.html | `data:data-plt=pause` | Pausa | no | **pendiente** |
| digital.html | `data:data-plt=csv` | CSV | no | **pendiente** |
| digital.html | `data:data-ide=in` | Mensaje para el Arduino | no | t-arduino |
| digital.html | `data:data-ide=eol` | Sin fin de línea Nueva línea CR + LF | no | **pendiente** |
| digital.html | `txt:button:Enviar` | Enviar | no | t-arduino |
| digital.html | `id:bwDesignChip` | Sin errores | sí | t-buttons-digital |
| digital.html | `id:btnSound` |  | sí | t-buttons-digital |
| digital.html | `txt:button:×` | × | no | **pendiente** |
| circuitos.html | `txt:a:breadwire` | breadwire | sí | **pendiente** |
| circuitos.html | `id:themeGear` | Configuración | sí | cover-strings |
| circuitos.html | `txt:button:✕` | ✕ | no | **pendiente** |
| circuitos.html | `txt:button:Tema▾` | Tema▾ | no | t-temas |
| circuitos.html | `data:data-mode=theme` | Temas | no | t-temas |
| circuitos.html | `data:data-mode=custom` | Color propio | no | t-temas |
| circuitos.html | `data:data-base=default` | breadwire | no | t-temas |
| circuitos.html | `data:data-base=dark` | Noche azul | no | t-temas |
| circuitos.html | `data:data-base=midnight` | Medianoche | no | t-temas |
| circuitos.html | `data:data-base=neon` | Neón | no | t-temas |
| circuitos.html | `data:data-base=pcb` | Placa | no | t-temas |
| circuitos.html | `data:data-base=light` | Papel | no | t-temas |
| circuitos.html | `data:data-base=sepia` | Sepia | no | t-temas |
| circuitos.html | `data:data-base=workbuddy` | WorkBuddy | no | **pendiente** |
| circuitos.html | `data:data-base=deepseek` | DeepSeek | no | **pendiente** |
| circuitos.html | `data:data-base=ivory` | Claude | no | **pendiente** |
| circuitos.html | `data:data-base=japan` | Japón | no | **pendiente** |
| circuitos.html | `data:data-appearance=dark` | Oscuro | no | t-temas |
| circuitos.html | `data:data-appearance=light` | Claro | no | t-temas |
| circuitos.html | `txt:div:Saturación y brillo` | Saturación y brillo | no | **pendiente** |
| circuitos.html | `txt:input:187` | 187 | no | **pendiente** |
| circuitos.html | `txt:input:#00E0FF` | #00E0FF | no | **pendiente** |
| circuitos.html | `data:data-accent=#FFC83D` | Acento #FFC83D | no | t-temas |
| circuitos.html | `data:data-accent=#FF6B35` | Acento #FF6B35 | no | t-temas |
| circuitos.html | `data:data-accent=#E63946` | Acento #E63946 | no | t-temas |
| circuitos.html | `data:data-accent=#F72585` | Acento #F72585 | no | t-temas |
| circuitos.html | `data:data-accent=#7209B7` | Acento #7209B7 | no | t-temas |
| circuitos.html | `data:data-accent=#4361EE` | Acento #4361EE | no | t-temas |
| circuitos.html | `data:data-accent=#4CC9F0` | Acento #4CC9F0 | no | t-temas |
| circuitos.html | `data:data-accent=#2A9D8F` | Acento #2A9D8F | no | t-temas |
| circuitos.html | `data:data-accent=#52B788` | Acento #52B788 | no | t-temas |
| circuitos.html | `data:data-accent=#94A3B8` | Acento #94A3B8 | no | t-temas |
| circuitos.html | `data:data-bgmode=solid` | Sólido | no | t-temas |
| circuitos.html | `data:data-bgmode=live` | Interactivo | no | t-temas |
| circuitos.html | `data:data-bgstyle=tema` | Del tema | no | t-temas |
| circuitos.html | `data:data-bgstyle=corriente` | Corriente | no | t-temas |
| circuitos.html | `data:data-bgstyle=osciloscopio` | Señal | no | t-temas |
| circuitos.html | `data:data-bgstyle=binario` | Binario | no | t-temas |
| circuitos.html | `data:data-bgstyle=nodos` | Nodos | no | t-temas |
| circuitos.html | `data:data-bgstyle=ondas` | Ondas | no | t-temas |
| circuitos.html | `txt:button:Idioma▾` | Idioma▾ | no | t-temas |
| circuitos.html | `data:data-lang=en` | English | no | **pendiente** |
| circuitos.html | `data:data-lang=es` | Español | no | **pendiente** |
| circuitos.html | `data:data-lang=ja` | 日本語 | no | **pendiente** |
| circuitos.html | `data:data-view=sch` | Esquemático | sí | t-circuitos |
| circuitos.html | `data:data-view=fas` | Fasores | sí | t-circuitos |
| circuitos.html | `data:data-view=bode` | Bode | sí | t-circuitos |
| circuitos.html | `data:data-view=calc` | Calculadora | sí | t-circuitos |
| circuitos.html | `data:data-mode=dc` | CC | sí | t-circuitos |
| circuitos.html | `data:data-mode=ac` | CA · fasores | sí | t-circuitos |
| circuitos.html | `id:caFreq` | 60 | sí | t-circuitos |
| circuitos.html | `id:caPeak` | Eficaces (RMS) De pico | sí | t-ui-vivo |
| circuitos.html | `id:btnSelect` | Seleccionar V | sí | t-ui-vivo |
| circuitos.html | `id:btnWire` | Cable W | sí | t-ui-vivo |
| circuitos.html | `id:btnRotate` | Rotar R | sí | t-ui-vivo |
| circuitos.html | `id:btnDelete` | Borrar Supr | sí | t-ui-vivo |
| circuitos.html | `id:btnClear` | Limpiar | sí | t-ui-vivo |
| circuitos.html | `id:btnMeasures` | Medidas | sí | t-ui-vivo |
| circuitos.html | `id:exampleSel` | Elige…CC · Divisor de tensiónCC · Dos ma | sí | t-ui-vivo |
| circuitos.html | `id:btnEmbed` | Insertar | sí | t-ui-vivo |
| circuitos.html | `data:data-type=vac` | Fuente de tensión CAFasor: magnitud y fa | sí | t-ui-vivo |
| circuitos.html | `data:data-type=iac` | Fuente de corriente CAFasor de corriente | sí | t-ui-vivo |
| circuitos.html | `data:data-type=trifasica` | 3~ A B C N Fuente trifásicaTres fases a  | sí | t-circuitos |
| circuitos.html | `data:data-type=vsource` | + − Fuente de tensión CCTensión fija | sí | t-ui-vivo |
| circuitos.html | `data:data-type=isource` | + − Fuente de corriente CCCorriente fija | sí | t-ui-vivo |
| circuitos.html | `data:data-type=resistor` | ResistenciaZ = R | sí | t-circuitos |
| circuitos.html | `data:data-type=inductor` | BobinaZ = jωL | sí | t-ui-vivo |
| circuitos.html | `data:data-type=capacitor` | CondensadorZ = 1 / jωC | sí | t-ui-vivo |
| circuitos.html | `data:data-type=impedance` | Z ImpedanciaZ = R + jX | sí | t-ui-vivo |
| circuitos.html | `data:data-type=admittance` | Y AdmitanciaY en siemens: Z = 1 / Y | sí | t-circuitos |
| circuitos.html | `data:data-type=vcvs` | E Tensión controlada por tensiónE: v = μ | sí | t-circuitos |
| circuitos.html | `data:data-type=vccs` | G Corriente controlada por tensiónG: i = | sí | t-circuitos |
| circuitos.html | `data:data-type=ccvs` | H Tensión controlada por corrienteH: v = | sí | t-circuitos |
| circuitos.html | `data:data-type=cccs` | F Corriente controlada por corrienteF: i | sí | t-circuitos |
| circuitos.html | `data:data-type=opamp` | + − Amplificador operacionalIdeal: v(+)  | sí | t-circuitos |
| circuitos.html | `data:data-type=meter` | V PolímetroVoltímetro, amperímetro o vat | sí | t-circuitos |
| circuitos.html | `data:data-type=transformer` | Transformador idealn = N₁/N₂; el punto c | sí | t-circuitos |
| circuitos.html | `data:data-type=switch` | InterruptorDoble clic para abrir/cerrar | sí | t-ui-vivo |
| circuitos.html | `data:data-type=ground` | TierraNodo de referencia (0 V) | sí | t-ui-vivo |
| circuitos.html | `data:data-kind=v` | Tensiones | no | **pendiente** |
| circuitos.html | `data:data-kind=i` | Corrientes | no | **pendiente** |
| circuitos.html | `id:bodeOut` | Qué se mide a la salida | no | **pendiente** |
| circuitos.html | `id:bodeFrom` | 1 | no | **pendiente** |
| circuitos.html | `id:bodeTo` | 1M | no | **pendiente** |
| circuitos.html | `id:bodeCur` | 500 | no | **pendiente** |
| circuitos.html | `id:calcIn` | Expresión | no | t-circuitos |
| circuitos.html | `id:calcGo` | = | no | t-circuitos |
| circuitos.html | `data:data-ins=∠` | ∠ | no | **pendiente** |
| circuitos.html | `data:data-ins=j` | j | no | **pendiente** |
| circuitos.html | `data:data-ins=par(` | par( ) | no | **pendiente** |
| circuitos.html | `data:data-ins=conj(` | conj( ) | no | **pendiente** |
| circuitos.html | `data:data-ins=abs(` | abs( ) | no | **pendiente** |
| circuitos.html | `data:data-ins=ang(` | ang( ) | no | **pendiente** |
| circuitos.html | `data:data-ins=ω` | ω | no | **pendiente** |
| circuitos.html | `data:data-ins=ans` | ans | no | **pendiente** |
| circuitos.html | `data:data-ex=120∠0 / (8 + j6)` | 120∠0 / (8 + j6) | no | **pendiente** |
| circuitos.html | `data:data-ex=par(10, -j20, 5+5j)` | par(10, −j20, 5+5j) | no | **pendiente** |
| circuitos.html | `data:data-ex=10∠30 + 5∠-45` | 10∠30 + 5∠−45 | no | **pendiente** |
| circuitos.html | `data:data-ex=1/(j*ω*100u)` | 1 / (jω · 100 µF) | no | **pendiente** |
| circuitos.html | `data:data-ex=(120∠0)*conj(10∠-36.87)` | S = V · I* | no | **pendiente** |
| circuitos.html | `id:zKind` | Resistencia (Ω)Bobina (H)Condensador (F) | no | **pendiente** |
| circuitos.html | `id:zVal` | 50m | no | **pendiente** |
| circuitos.html | `id:zFreq` | 60 | no | **pendiente** |
| circuitos.html | `id:qpA` | 4/3 | no | **pendiente** |
| circuitos.html | `id:qpB` | 110/3 | no | **pendiente** |
| circuitos.html | `id:qpC` | 1/30 | no | **pendiente** |
| circuitos.html | `id:qpD` | 5/3 | no | **pendiente** |
| circuitos.html | `id:qpZL` | 50 | no | **pendiente** |
| circuitos.html | `id:qpGo` | Calcular los parámetros | no | t-circuitos |
| circuitos.html | `id:lapPlantilla` | —Paso bajo RCPaso alto RCPaso bajo RLPas | no | t-circuitos |
| circuitos.html | `id:lapNum` | 1 | no | **pendiente** |
| circuitos.html | `id:lapDen` | 1e-3, 1 | no | **pendiente** |
| circuitos.html | `id:lapGo` | Polos, ceros y estabilidad | no | t-circuitos |
| circuitos.html | `id:explGo` | Ver los cinco pasos | no | t-circuitos |
| circuitos.html | `id:btnExport` | Exportar | no | t-circuitos |
| circuitos.html | `id:expAc` | Netlist .ac | no | t-circuitos |
| circuitos.html | `id:btnThevClose` | ✕ | no | **pendiente** |
| circuitos.html | `data:data-node=1` | N1 120 V ∠ 0° | sí | t-circuitos |
| circuitos.html | `data:data-node=2` | N2 58.53 V ∠ 60.81° | sí | diag-nodo2 |
| circuitos.html | `data:data-node=3` | N3 138.9 V ∠ −119.2° | sí | t-circuitos |
| circuitos.html | `txt:textarea:Código del iframe` | Código del iframe | no | **pendiente** |
| circuitos.html | `txt:button:Copiar` | Copiar | no | **pendiente** |
| circuitos.html | `txt:button:Cerrar` | Cerrar | no | **pendiente** |
| projects.html | `txt:a:breadwire` | breadwire | sí | **pendiente** |
| projects.html | `id:themeGear` | Configuración | sí | cover-strings |
| projects.html | `txt:button:✕` | ✕ | no | **pendiente** |
| projects.html | `txt:button:Tema▾` | Tema▾ | no | t-temas |
| projects.html | `data:data-mode=theme` | Temas | no | t-temas |
| projects.html | `data:data-mode=custom` | Color propio | no | t-temas |
| projects.html | `data:data-base=default` | breadwire | no | t-temas |
| projects.html | `data:data-base=dark` | Noche azul | no | t-temas |
| projects.html | `data:data-base=midnight` | Medianoche | no | t-temas |
| projects.html | `data:data-base=neon` | Neón | no | t-temas |
| projects.html | `data:data-base=pcb` | Placa | no | t-temas |
| projects.html | `data:data-base=light` | Papel | no | t-temas |
| projects.html | `data:data-base=sepia` | Sepia | no | t-temas |
| projects.html | `data:data-base=workbuddy` | WorkBuddy | no | **pendiente** |
| projects.html | `data:data-base=deepseek` | DeepSeek | no | **pendiente** |
| projects.html | `data:data-base=ivory` | Claude | no | **pendiente** |
| projects.html | `data:data-base=japan` | Japón | no | **pendiente** |
| projects.html | `data:data-appearance=dark` | Oscuro | no | t-temas |
| projects.html | `data:data-appearance=light` | Claro | no | t-temas |
| projects.html | `txt:div:Saturación y brillo` | Saturación y brillo | no | **pendiente** |
| projects.html | `txt:input:187` | 187 | no | **pendiente** |
| projects.html | `txt:input:#00E0FF` | #00E0FF | no | **pendiente** |
| projects.html | `data:data-accent=#FFC83D` | Acento #FFC83D | no | t-temas |
| projects.html | `data:data-accent=#FF6B35` | Acento #FF6B35 | no | t-temas |
| projects.html | `data:data-accent=#E63946` | Acento #E63946 | no | t-temas |
| projects.html | `data:data-accent=#F72585` | Acento #F72585 | no | t-temas |
| projects.html | `data:data-accent=#7209B7` | Acento #7209B7 | no | t-temas |
| projects.html | `data:data-accent=#4361EE` | Acento #4361EE | no | t-temas |
| projects.html | `data:data-accent=#4CC9F0` | Acento #4CC9F0 | no | t-temas |
| projects.html | `data:data-accent=#2A9D8F` | Acento #2A9D8F | no | t-temas |
| projects.html | `data:data-accent=#52B788` | Acento #52B788 | no | t-temas |
| projects.html | `data:data-accent=#94A3B8` | Acento #94A3B8 | no | t-temas |
| projects.html | `data:data-bgmode=solid` | Sólido | no | t-temas |
| projects.html | `data:data-bgmode=live` | Interactivo | no | t-temas |
| projects.html | `data:data-bgstyle=tema` | Del tema | no | t-temas |
| projects.html | `data:data-bgstyle=corriente` | Corriente | no | t-temas |
| projects.html | `data:data-bgstyle=osciloscopio` | Señal | no | t-temas |
| projects.html | `data:data-bgstyle=binario` | Binario | no | t-temas |
| projects.html | `data:data-bgstyle=nodos` | Nodos | no | t-temas |
| projects.html | `data:data-bgstyle=ondas` | Ondas | no | t-temas |
| projects.html | `txt:button:Idioma▾` | Idioma▾ | no | t-temas |
| projects.html | `data:data-lang=en` | English | no | **pendiente** |
| projects.html | `data:data-lang=es` | Español | no | **pendiente** |
| projects.html | `data:data-lang=ja` | 日本語 | no | **pendiente** |
| projects.html | `id:pjGateBtn` | Volver a breadwire | sí | **pendiente** |
| projects.html | `id:pjNewAnalog` | Circuito | no | t-double |
| projects.html | `id:pjNewDigital` | Digital | no | **pendiente** |
| projects.html | `id:pjSearch` | Buscar por nombre | no | **pendiente** |
| projects.html | `id:pjFilter` | Todos Analógico Digital | no | t-projects |
| projects.html | `id:pjSort` | Más recientes Nombre | no | **pendiente** |
| projects.html | `id:pjMore` | Ver más | no | **pendiente** |
| privacidad.html | `txt:a:breadwire` | breadwire | sí | **pendiente** |
| privacidad.html | `id:lglClose` |  | sí | **pendiente** |
| privacidad.html | `id:themeGear` | Configuración | sí | cover-strings |
| privacidad.html | `txt:button:✕` | ✕ | no | **pendiente** |
| privacidad.html | `txt:button:Tema▾` | Tema▾ | no | t-temas |
| privacidad.html | `data:data-mode=theme` | Temas | no | t-temas |
| privacidad.html | `data:data-mode=custom` | Color propio | no | t-temas |
| privacidad.html | `data:data-base=default` | breadwire | no | t-temas |
| privacidad.html | `data:data-base=dark` | Noche azul | no | t-temas |
| privacidad.html | `data:data-base=midnight` | Medianoche | no | t-temas |
| privacidad.html | `data:data-base=neon` | Neón | no | t-temas |
| privacidad.html | `data:data-base=pcb` | Placa | no | t-temas |
| privacidad.html | `data:data-base=light` | Papel | no | t-temas |
| privacidad.html | `data:data-base=sepia` | Sepia | no | t-temas |
| privacidad.html | `data:data-base=workbuddy` | WorkBuddy | no | **pendiente** |
| privacidad.html | `data:data-base=deepseek` | DeepSeek | no | **pendiente** |
| privacidad.html | `data:data-base=ivory` | Claude | no | **pendiente** |
| privacidad.html | `data:data-base=japan` | Japón | no | **pendiente** |
| privacidad.html | `data:data-appearance=dark` | Oscuro | no | t-temas |
| privacidad.html | `data:data-appearance=light` | Claro | no | t-temas |
| privacidad.html | `txt:div:Saturación y brillo` | Saturación y brillo | no | **pendiente** |
| privacidad.html | `txt:input:187` | 187 | no | **pendiente** |
| privacidad.html | `txt:input:#00E0FF` | #00E0FF | no | **pendiente** |
| privacidad.html | `data:data-accent=#FFC83D` | Acento #FFC83D | no | t-temas |
| privacidad.html | `data:data-accent=#FF6B35` | Acento #FF6B35 | no | t-temas |
| privacidad.html | `data:data-accent=#E63946` | Acento #E63946 | no | t-temas |
| privacidad.html | `data:data-accent=#F72585` | Acento #F72585 | no | t-temas |
| privacidad.html | `data:data-accent=#7209B7` | Acento #7209B7 | no | t-temas |
| privacidad.html | `data:data-accent=#4361EE` | Acento #4361EE | no | t-temas |
| privacidad.html | `data:data-accent=#4CC9F0` | Acento #4CC9F0 | no | t-temas |
| privacidad.html | `data:data-accent=#2A9D8F` | Acento #2A9D8F | no | t-temas |
| privacidad.html | `data:data-accent=#52B788` | Acento #52B788 | no | t-temas |
| privacidad.html | `data:data-accent=#94A3B8` | Acento #94A3B8 | no | t-temas |
| privacidad.html | `data:data-bgmode=solid` | Sólido | no | t-temas |
| privacidad.html | `data:data-bgmode=live` | Interactivo | no | t-temas |
| privacidad.html | `data:data-bgstyle=tema` | Del tema | no | t-temas |
| privacidad.html | `data:data-bgstyle=corriente` | Corriente | no | t-temas |
| privacidad.html | `data:data-bgstyle=osciloscopio` | Señal | no | t-temas |
| privacidad.html | `data:data-bgstyle=binario` | Binario | no | t-temas |
| privacidad.html | `data:data-bgstyle=nodos` | Nodos | no | t-temas |
| privacidad.html | `data:data-bgstyle=ondas` | Ondas | no | t-temas |
| privacidad.html | `txt:button:Idioma▾` | Idioma▾ | no | t-temas |
| privacidad.html | `data:data-lang=en` | English | no | **pendiente** |
| privacidad.html | `data:data-lang=es` | Español | no | **pendiente** |
| privacidad.html | `data:data-lang=ja` | 日本語 | no | **pendiente** |
| privacidad.html | `txt:a:Condiciones de uso` | Condiciones de uso | sí | **pendiente** |
| privacidad.html | `txt:a:Volver a breadwire` | Volver a breadwire | sí | **pendiente** |
| condiciones.html | `txt:a:breadwire` | breadwire | sí | **pendiente** |
| condiciones.html | `id:lglClose` |  | sí | **pendiente** |
| condiciones.html | `id:themeGear` | Configuración | sí | cover-strings |
| condiciones.html | `txt:button:✕` | ✕ | no | **pendiente** |
| condiciones.html | `txt:button:Tema▾` | Tema▾ | no | t-temas |
| condiciones.html | `data:data-mode=theme` | Temas | no | t-temas |
| condiciones.html | `data:data-mode=custom` | Color propio | no | t-temas |
| condiciones.html | `data:data-base=default` | breadwire | no | t-temas |
| condiciones.html | `data:data-base=dark` | Noche azul | no | t-temas |
| condiciones.html | `data:data-base=midnight` | Medianoche | no | t-temas |
| condiciones.html | `data:data-base=neon` | Neón | no | t-temas |
| condiciones.html | `data:data-base=pcb` | Placa | no | t-temas |
| condiciones.html | `data:data-base=light` | Papel | no | t-temas |
| condiciones.html | `data:data-base=sepia` | Sepia | no | t-temas |
| condiciones.html | `data:data-base=workbuddy` | WorkBuddy | no | **pendiente** |
| condiciones.html | `data:data-base=deepseek` | DeepSeek | no | **pendiente** |
| condiciones.html | `data:data-base=ivory` | Claude | no | **pendiente** |
| condiciones.html | `data:data-base=japan` | Japón | no | **pendiente** |
| condiciones.html | `data:data-appearance=dark` | Oscuro | no | t-temas |
| condiciones.html | `data:data-appearance=light` | Claro | no | t-temas |
| condiciones.html | `txt:div:Saturación y brillo` | Saturación y brillo | no | **pendiente** |
| condiciones.html | `txt:input:187` | 187 | no | **pendiente** |
| condiciones.html | `txt:input:#00E0FF` | #00E0FF | no | **pendiente** |
| condiciones.html | `data:data-accent=#FFC83D` | Acento #FFC83D | no | t-temas |
| condiciones.html | `data:data-accent=#FF6B35` | Acento #FF6B35 | no | t-temas |
| condiciones.html | `data:data-accent=#E63946` | Acento #E63946 | no | t-temas |
| condiciones.html | `data:data-accent=#F72585` | Acento #F72585 | no | t-temas |
| condiciones.html | `data:data-accent=#7209B7` | Acento #7209B7 | no | t-temas |
| condiciones.html | `data:data-accent=#4361EE` | Acento #4361EE | no | t-temas |
| condiciones.html | `data:data-accent=#4CC9F0` | Acento #4CC9F0 | no | t-temas |
| condiciones.html | `data:data-accent=#2A9D8F` | Acento #2A9D8F | no | t-temas |
| condiciones.html | `data:data-accent=#52B788` | Acento #52B788 | no | t-temas |
| condiciones.html | `data:data-accent=#94A3B8` | Acento #94A3B8 | no | t-temas |
| condiciones.html | `data:data-bgmode=solid` | Sólido | no | t-temas |
| condiciones.html | `data:data-bgmode=live` | Interactivo | no | t-temas |
| condiciones.html | `data:data-bgstyle=tema` | Del tema | no | t-temas |
| condiciones.html | `data:data-bgstyle=corriente` | Corriente | no | t-temas |
| condiciones.html | `data:data-bgstyle=osciloscopio` | Señal | no | t-temas |
| condiciones.html | `data:data-bgstyle=binario` | Binario | no | t-temas |
| condiciones.html | `data:data-bgstyle=nodos` | Nodos | no | t-temas |
| condiciones.html | `data:data-bgstyle=ondas` | Ondas | no | t-temas |
| condiciones.html | `txt:button:Idioma▾` | Idioma▾ | no | t-temas |
| condiciones.html | `data:data-lang=en` | English | no | **pendiente** |
| condiciones.html | `data:data-lang=es` | Español | no | **pendiente** |
| condiciones.html | `data:data-lang=ja` | 日本語 | no | **pendiente** |
| condiciones.html | `txt:a:Privacidad` | Privacidad | sí | **pendiente** |
| condiciones.html | `txt:a:Volver a breadwire` | Volver a breadwire | sí | **pendiente** |
| clase.html | `txt:a:breadwire` | breadwire | sí | t-clase |
| clase.html | `id:themeGear` | Configuración | sí | cover-strings |
| clase.html | `txt:button:✕` | ✕ | no | **pendiente** |
| clase.html | `txt:button:Tema▾` | Tema▾ | no | t-temas |
| clase.html | `data:data-mode=theme` | Temas | no | t-temas |
| clase.html | `data:data-mode=custom` | Color propio | no | t-temas |
| clase.html | `data:data-base=default` | breadwire | no | t-temas |
| clase.html | `data:data-base=dark` | Noche azul | no | t-temas |
| clase.html | `data:data-base=midnight` | Medianoche | no | t-temas |
| clase.html | `data:data-base=neon` | Neón | no | t-temas |
| clase.html | `data:data-base=pcb` | Placa | no | t-temas |
| clase.html | `data:data-base=light` | Papel | no | t-temas |
| clase.html | `data:data-base=sepia` | Sepia | no | t-temas |
| clase.html | `data:data-base=workbuddy` | WorkBuddy | no | **pendiente** |
| clase.html | `data:data-base=deepseek` | DeepSeek | no | **pendiente** |
| clase.html | `data:data-base=ivory` | Claude | no | **pendiente** |
| clase.html | `data:data-base=japan` | Japón | no | **pendiente** |
| clase.html | `data:data-appearance=dark` | Oscuro | no | t-temas |
| clase.html | `data:data-appearance=light` | Claro | no | t-temas |
| clase.html | `txt:div:Saturación y brillo` | Saturación y brillo | no | **pendiente** |
| clase.html | `txt:input:187` | 187 | no | **pendiente** |
| clase.html | `txt:input:#00E0FF` | #00E0FF | no | **pendiente** |
| clase.html | `data:data-accent=#FFC83D` | Acento #FFC83D | no | t-temas |
| clase.html | `data:data-accent=#FF6B35` | Acento #FF6B35 | no | t-temas |
| clase.html | `data:data-accent=#E63946` | Acento #E63946 | no | t-temas |
| clase.html | `data:data-accent=#F72585` | Acento #F72585 | no | t-temas |
| clase.html | `data:data-accent=#7209B7` | Acento #7209B7 | no | t-temas |
| clase.html | `data:data-accent=#4361EE` | Acento #4361EE | no | t-temas |
| clase.html | `data:data-accent=#4CC9F0` | Acento #4CC9F0 | no | t-temas |
| clase.html | `data:data-accent=#2A9D8F` | Acento #2A9D8F | no | t-temas |
| clase.html | `data:data-accent=#52B788` | Acento #52B788 | no | t-temas |
| clase.html | `data:data-accent=#94A3B8` | Acento #94A3B8 | no | t-temas |
| clase.html | `data:data-bgmode=solid` | Sólido | no | t-temas |
| clase.html | `data:data-bgmode=live` | Interactivo | no | t-temas |
| clase.html | `data:data-bgstyle=tema` | Del tema | no | t-temas |
| clase.html | `data:data-bgstyle=corriente` | Corriente | no | t-temas |
| clase.html | `data:data-bgstyle=osciloscopio` | Señal | no | t-temas |
| clase.html | `data:data-bgstyle=binario` | Binario | no | t-temas |
| clase.html | `data:data-bgstyle=nodos` | Nodos | no | t-temas |
| clase.html | `data:data-bgstyle=ondas` | Ondas | no | t-temas |
| clase.html | `txt:button:Idioma▾` | Idioma▾ | no | t-temas |
| clase.html | `data:data-lang=en` | English | no | **pendiente** |
| clase.html | `data:data-lang=es` | Español | no | **pendiente** |
| clase.html | `data:data-lang=ja` | 日本語 | no | **pendiente** |
| clase.html | `id:clTitle` |  | sí | t-clase |
| clase.html | `id:clTeacher` |  | sí | t-clase |
| clase.html | `id:clNotes` |  | sí | t-clase |
| clase.html | `data:data-id=and-2,data-level=beginner` | Puerta AND de 2 entradas | sí | t-clase |
| clase.html | `data:data-id=and-3,data-level=beginner` | Puerta AND de 3 entradas | sí | t-clase |
| clase.html | `data:data-id=or-2,data-level=beginner` | Puerta OR de 2 entradas | sí | t-clase |
| clase.html | `data:data-id=or-3,data-level=beginner` | Puerta OR de 3 entradas | sí | t-clase |
| clase.html | `data:data-id=nand-2,data-level=beginner` | Puerta NAND de 2 entradas | sí | t-clase |
| clase.html | `data:data-id=nor-2,data-level=beginner` | Puerta NOR de 2 entradas | sí | t-clase |
| clase.html | `data:data-id=xor-2,data-level=beginner` | Puerta XOR de 2 entradas | sí | t-clase |
| clase.html | `data:data-id=mayoria-3,data-level=intermediate` | Detector de mayoría de 3 | sí | t-clase |
| clase.html | `data:data-id=xnor-2,data-level=intermediate` | Puerta XNOR de 2 entradas | sí | t-clase |
| clase.html | `data:data-id=decoder-2a4,data-level=intermediate` | Decodificador de 2 a 4 | sí | t-clase |
| clase.html | `data:data-id=mux-2a1,data-level=intermediate` | Multiplexor de 2 a 1 | sí | t-clase |
| clase.html | `data:data-id=paridad-4,data-level=intermediate` | Paridad par de 4 bits | sí | t-clase |
| clase.html | `data:data-id=semisumador,data-level=intermediate` | Semisumador de 2 bits | sí | t-clase |
| clase.html | `data:data-id=iguales-2bits,data-level=intermediate` | Comparador de igualdad de 2 bits | sí | t-clase |
| clase.html | `data:data-id=bcd-invalido,data-level=advanced` | Detector de BCD inválido | sí | t-clase |
| clase.html | `data:data-id=paridad-3,data-level=advanced` | Paridad impar de 3 bits | sí | t-clase |
| clase.html | `data:data-id=mayoria-5,data-level=advanced` | Detector de mayoría de 5 | sí | t-clase |
| clase.html | `data:data-id=sumador-completo,data-level=advanced` | Sumador completo de 1 bit | sí | t-clase |
| clase.html | `data:data-id=comparador-2bits,data-level=advanced` | Comparador de dos números de 2 bits | sí | t-clase |
| clase.html | `data:data-id=bcd-7seg,data-level=advanced` | BCD a 7 segmentos | sí | t-clase |
| clase.html | `id:clBuild` | Descargar el paquete | sí | t-clase |
| clase.html | `id:clFile` |  | sí | t-clase |
| clase.html | `id:clName` |  | sí | t-clase |
| clase.html | `id:clResult` | Descargar mi resultado | sí | t-clase |
| clase.html | `id:clResults` |  | no | t-clase |
| clase.html | `id:clCsv` | Descargar el CSV | no | t-clase |

## I-7 · Cadenas (del DOM real, en español)

Recogidas por `tools/cover-strings.cjs` abriendo las 12 páginas y la tuerca.
Cada fila es una cadena que se ve; las columnas dicen qué le falta.

| Página | Cadena | EN | JA | Traduce | Cabe |
| --- | --- | --- | --- | --- | --- |
| home.html | Entrar | sí | sí | sí | sí |
| home.html | Qué es | sí | sí | sí | sí |
| home.html | Contacto | sí | sí | sí | sí |
| home.html | Configuración | sí | sí | sí | sí |
| home.html | Tema | sí | sí | sí | sí |
| home.html | Temas | sí | sí | sí | sí |
| home.html | Color propio | sí | sí | sí | sí |
| home.html | Noche azul | sí | sí | sí | sí |
| home.html | Medianoche | sí | sí | sí | sí |
| home.html | Neón | sí | sí | sí | sí |
| home.html | Placa | sí | sí | sí | sí |
| home.html | Papel | sí | sí | sí | sí |
| home.html | Sepia | sí | sí | **no** | sí |
| home.html | Cada tema trae su color. Para elegir el tuyo, «Color propio». | sí | sí | sí | sí |
| home.html | Temas secretos | sí | sí | sí | sí |
| home.html | WorkBuddy | **no** | **no** | — | sí |
| home.html | DeepSeek | **no** | **no** | — | sí |
| home.html | Claude | **no** | **no** | — | sí |
| home.html | Japón | sí | sí | sí | sí |
| home.html | Fondo | sí | sí | sí | sí |
| home.html | Oscuro | sí | sí | sí | sí |
| home.html | Claro | sí | sí | sí | sí |
| home.html | Color | sí | sí | **no** | sí |
| home.html | Un fondo neutro con el color que elijas. Al elegir un tema, se usa el del tema. | sí | sí | sí | sí |
| home.html | Animación del fondo | sí | sí | sí | sí |
| home.html | Sólido | sí | sí | sí | sí |
| home.html | Interactivo | sí | sí | sí | sí |
| home.html | Del tema | sí | sí | sí | sí |
| home.html | Corriente | sí | sí | sí | sí |
| home.html | Señal | sí | sí | sí | sí |
| home.html | Binario | sí | sí | sí | sí |
| home.html | Nodos | sí | sí | sí | sí |
| home.html | Ondas | sí | sí | sí | sí |
| home.html | Idioma | sí | sí | sí | sí |
| home.html | English | **no** | **no** | — | sí |
| home.html | Español | **no** | **no** | — | sí |
| home.html | 日本語 | **no** | **no** | — | sí |
| home.html | Entornos | sí | sí | sí | sí |
| home.html | Cómo funciona | sí | sí | sí | sí |
| home.html | Especificaciones | sí | sí | sí | sí |
| home.html | Aprender | sí | sí | sí | sí |
| home.html | Colegios | sí | sí | sí | sí |
| home.html | Empezar | sí | sí | sí | sí |
| home.html | Banco de trabajo de electrónica | sí | sí | sí | sí |
| home.html | Diseña, simula y monta circuitos en el navegador. | sí | sí | sí | sí |
| home.html | Cuatro entornos en una sola web para el esquema, la lógica digital, la simulación y el análisis en alterna. | sí | sí | sí | sí |
| home.html | Probar con un ejemplo | sí | sí | sí | sí |
| home.html | V = I·R | **no** | **no** | — | sí |
| home.html | AI | **no** | **no** | — | sí |
| home.html | Traductor | sí | sí | sí | sí |
| home.html | Digital | sí | sí | **no** | sí |
| home.html | Simulador | sí | sí | sí | sí |
| home.html | Análisis | sí | sí | sí | sí |
| home.html | 74LS08 | **no** | **no** | — | sí |
| home.html | 120 V ∠ 0° | **no** | **no** | — | sí |
| home.html | Re | **no** | **no** | — | sí |
| home.html | Im | **no** | **no** | — | sí |
| home.html | = 10 | **no** | **no** | — | sí |
| home.html | = j18,8 | **no** | **no** | — | sí |
| home.html | = −j13,3 | **no** | **no** | — | sí |
| home.html | Z = 11,5∠29° | **no** | **no** | — | sí |
| home.html | fp 0,87 | **no** | **no** | — | sí |
| home.html | Captura real | sí | sí | sí | sí |
| home.html | Esquema | sí | sí | sí | sí |
| home.html | Tabla | sí | sí | sí | sí |
| home.html | Circuito | sí | sí | sí | sí |
| home.html | Montaje | sí | sí | sí | sí |
| home.html | Integrados | sí | sí | sí | sí |
| home.html | Osciloscopio | sí | sí | sí | sí |
| home.html | Impedancias | sí | sí | sí | sí |
| home.html | Cableado | sí | sí | sí | sí |
| home.html | Curva | sí | sí | sí | sí |
| home.html | Fasores | sí | sí | sí | sí |
| home.html | Verificado | sí | sí | sí | sí |
| home.html | Medido | sí | sí | sí | sí |
| home.html | Resuelto | sí | sí | sí | sí |
| home.html | Dibuja un esquema. breadwire te dice dónde va cada cable. | sí | sí | sí | sí |
| home.html | Escribe una tabla de verdad. breadwire la monta con chips reales. | sí | sí | sí | sí |
| home.html | Dibuja un circuito. breadwire te dice cuánta corriente pasa. | sí | sí | sí | sí |
| home.html | Dibuja un circuito de alterna. breadwire lo resuelve con fasores. | sí | sí | sí | sí |
| home.html | Los entornos | sí | sí | sí | sí |
| home.html | Cuatro entornos, un solo banco de trabajo. | sí | sí | sí | sí |
| home.html | Elige por dónde empezar: montar un esquema, diseñar desde la lógica, medir un circuito o resolverlo en alterna. | sí | sí | sí | sí |
| home.html | Traductor de esquemático | sí | sí | sí | sí |
| home.html | Del esquema a la protoboard real, con guía de montaje en 2D y 3D. | sí | sí | sí | sí |
| home.html | Ver cómo funciona | sí | sí | sí | sí |
| home.html | Electrónica digital | sí | sí | sí | sí |
| home.html | De la tabla de verdad a integrados 74xx en la protoboard, con Arduino Uno. | sí | sí | sí | sí |
| home.html | Simulador de circuitos | sí | sí | sí | sí |
| home.html | Tensión y corriente de cada pieza, polímetro y osciloscopio. | sí | sí | sí | sí |
| home.html | Análisis de circuitos | sí | sí | sí | sí |
| home.html | CC y CA con fasores, potencia compleja, Thévenin y Bode. | sí | sí | sí | sí |
| home.html | Del circuito al resultado, en tres pasos. | sí | sí | sí | sí |
| home.html | Capturas reales de cada entorno, en el orden en que se usa. | sí | sí | sí | sí |
| home.html | Dibujas el esquema; breadwire lo monta en la protoboard. | sí | sí | sí | sí |
| home.html | Dibujas el esquema como en un cuaderno y breadwire decide dónde va cada pieza en la protoboard, qué riel lleva cada red y por dónde corren los cables. Después te guía para montarlo, paso a paso. | sí | sí | sí | sí |
| home.html | Cómo se usa | sí | sí | sí | sí |
| home.html | Dibuja el esquema | sí | sí | sí | sí |
| home.html | Arrastra pila, resistencia y LED y únelos; la revisión avisa de lo que falta. | sí | sí | sí | sí |
| home.html | Míralo montado | sí | sí | sí | sí |
| home.html | Cada pieza en su sitio de la protoboard y los cables tendidos, sin cruces raros. | sí | sí | sí | sí |
| home.html | Móntalo en 3D | sí | sí | sí | sí |
| home.html | Gira la placa, sigue la guía paso a paso y monta el circuito de verdad. | sí | sí | sí | sí |
| home.html | Revisión eléctrica del esquema mientras dibujas, por ejemplo un LED sin resistencia que lo limite. | sí | sí | sí | sí |
| home.html | Comprueba cada red del montaje, en una o varias protoboards. | sí | sí | sí | sí |
| home.html | Guía de montaje paso a paso con la polaridad marcada, también en PDF. | sí | sí | sí | sí |
| home.html | Exporta a SPICE, KiCad y Wokwi, con lista de materiales. | sí | sí | sí | sí |
| home.html | Abrir el Traductor | sí | sí | sí | sí |
| home.html | Ver el ejemplo montado en 3D | sí | sí | sí | sí |
| home.html | Dibuja como en el cuaderno | sí | sí | sí | sí |
| home.html | La revisión avisa de lo que falta | sí | sí | sí | sí |
| home.html | Cada pieza en su agujero | sí | sí | sí | sí |
| home.html | Rieles y cables sin cruces | sí | sí | sí | sí |
| home.html | Guía de montaje paso a paso | sí | sí | sí | sí |
| home.html | Gira la placa en 3D | sí | sí | sí | sí |
| home.html | La polaridad, marcada | sí | sí | sí | sí |
| home.html | De la tabla de verdad a integrados 74xx reales. | sí | sí | sí | sí |
| home.html | Escribes una tabla de verdad o una expresión y breadwire saca la expresión mínima, dibuja el circuito de compuertas y lo monta con integrados 74xx reales en la protoboard. También puedes dibujar a mano, simular y programar un Arduino. | sí | sí | sí | sí |
| home.html | Escribe la tabla | sí | sí | sí | sí |
| home.html | Marca las salidas de cada fila o escribe la expresión; la mínima sale al momento. | sí | sí | sí | sí |
| home.html | Mira las compuertas | sí | sí | sí | sí |
| home.html | El esquema se dibuja solo; puedes simularlo y retocarlo a mano. | sí | sí | sí | sí |
| home.html | Con chips reales | sí | sí | sí | sí |
| home.html | Lo monta con integrados 74xx en la protoboard 2D y 3D, con su patillaje. | sí | sí | sí | sí |
| home.html | Expresión mínima exacta con Quine–McCluskey; avisa cuando la forma es aproximada. | sí | sí | sí | sí |
| home.html | Cuatro implementaciones: suma de productos, producto de sumas, sólo 2 entradas y sólo NAND. | sí | sí | sí | sí |
| home.html | Monta con integrados de la serie 74 y comprueba el montaje fila por fila contra la tabla. | sí | sí | sí | sí |
| home.html | Arduino Uno con IDE en C++, bloques y depurador paso a paso; exporta a VHDL. | sí | sí | sí | sí |
| home.html | Abrir el entorno Digital | sí | sí | sí | sí |
| home.html | Ver las plantillas digitales | sí | sí | sí | sí |
| home.html | Mide el circuito como en el laboratorio. | sí | sí | sí | sí |
| home.html | Dibujas un circuito y breadwire calcula la tensión y la corriente de cada pieza. Puedes ver la corriente moviéndose por los cables, medir con el polímetro y seguir las señales en el osciloscopio. | sí | sí | sí | sí |
| home.html | Dibuja el circuito | sí | sí | sí | sí |
| home.html | Piezas de la paleta o uno de los ejemplos; la corriente se ve moverse. | sí | sí | sí | sí |
| home.html | Velo en la placa | sí | sí | sí | sí |
| home.html | La vista 2D enseña el mismo circuito montado, con sus tensiones y corrientes. | sí | sí | sí | sí |
| home.html | Mide y observa | sí | sí | sí | sí |
| home.html | Polímetro y osciloscopio: la carga de un condensador, filtros y rectificadores. | sí | sí | sí | sí |
| home.html | Resuelve en continua y en transitorio: tensión y corriente de cada pieza. | sí | sí | sí | sí |
| home.html | Polímetro, generador de funciones y osciloscopio de dos canales. | sí | sí | sí | sí |
| home.html | La corriente se ve moverse por cada cable. | sí | sí | sí | sí |
| home.html | Avisa cuando una pieza supera su hoja de datos. | sí | sí | sí | sí |
| home.html | Abrir el Simulador | sí | sí | sí | sí |
| home.html | Ver la carga de un condensador | sí | sí | sí | sí |
| home.html | Resuelve en continua y en alterna, con fasores. | sí | sí | sí | sí |
| home.html | El entorno de Circuitos 1 y 2. Dibujas el circuito y breadwire lo resuelve en continua o en alterna con fasores: la tensión, la corriente, la impedancia y la potencia de cada pieza, en forma rectangular y polar, con el diagrama fasorial y el equivalente de Thévenin. | sí | sí | sí | sí |
| home.html | Dibuja y elige CC o CA | sí | sí | sí | sí |
| home.html | Fuentes de alterna con su fasor, R, L, C o una impedancia Z = R + jX; la frecuencia, arriba. | sí | sí | sí | sí |
| home.html | Mira los fasores | sí | sí | sí | sí |
| home.html | El diagrama fasorial de tensiones y corrientes, y las ondas en el tiempo de cada pieza. | sí | sí | sí | sí |
| home.html | Calcula con ayuda | sí | sí | sí | sí |
| home.html | Calculadora de fasores, impedancia de cada elemento y Thévenin desde cualquier pieza. | sí | sí | sí | sí |
| home.html | Fasores en forma rectangular y polar: V, I, Z y S de cada pieza. | sí | sí | sí | sí |
| home.html | Potencia compleja, factor de potencia y balance de potencias. | sí | sí | sí | sí |
| home.html | Thévenin y Norton desde cualquier pieza. | sí | sí | sí | sí |
| home.html | Diagrama fasorial, diagrama de Bode y calculadora de fasores. | sí | sí | sí | sí |
| home.html | Abrir Análisis de circuitos | sí | sí | sí | sí |
| home.html | Ver la corrección del factor de potencia | sí | sí | sí | sí |
| home.html | Lo que hace, con cifras que se pueden comprobar. | sí | sí | sí | sí |
| home.html | Cada dato de esta ficha sale del código de breadwire y de sus pruebas automáticas. | sí | sí | sí | sí |
| home.html | Formato del proyecto (JSON Schema) | sí | sí | sí | sí |
| home.html | El patillaje del 7477 todavía no está verificado contra su hoja de datos. | sí | sí | sí | sí |
| home.html | Cifras medidas el 27 de octubre de 2026; se vuelven a medir en cada versión. | sí | sí | sí | sí |
| home.html | Diseño y montaje | sí | sí | sí | sí |
| home.html | Montaje en protoboard | sí | sí | sí | sí |
| home.html | 2D y 3D, en una o varias placas, con guía paso a paso y la polaridad marcada. La guía también sale en PDF A4, una página por paso. | sí | sí | sí | sí |
| home.html | Verificación física | sí | sí | sí | sí |
| home.html | Cada montaje se comprueba red por red: cortos, huecos repetidos y patas repartidas entre dos placas. | sí | sí | sí | sí |
| home.html | Árbol mínimo con distancias reales: en el medidor de desfase (2×2 placas) pasó de 64 a 56 cables. | sí | sí | sí | sí |
| home.html | Lógica digital | sí | sí | sí | sí |
| home.html | Minimización exacta (Quine–McCluskey y Petrick) hasta 9 variables y 7 salidas; por encima de 6 variables, si la función es densa, se marca como forma aproximada. Cuatro implementaciones: suma de productos, producto de sumas, sólo 2 entradas y sólo NAND. | sí | sí | sí | sí |
| home.html | 119 piezas: 118 integrados de la serie 74, del 7400 al 747266 (con el 74HC595), y una PLA. Patillaje y símbolo contrastados con la hoja de datos. | sí | sí | sí | sí |
| home.html | Microcontrolador | sí | sí | sí | sí |
| home.html | Arduino Uno (ATmega328P) en la placa: compilador propio de C++ con errores por línea, monitor serie, trazador, bloques (Blockly) y depurador con pausa, paso a paso y puntos de ruptura. | sí | sí | sí | sí |
| home.html | Simulación y análisis | sí | sí | sí | sí |
| home.html | Simulación | sí | sí | sí | sí |
| home.html | Punto de operación en continua y análisis transitorio. Fuentes de tensión y de corriente, generador de funciones, resistencia, condensador, bobina, diodo (modelo de Shockley), LED e interruptor. | sí | sí | sí | sí |
| home.html | Instrumentos | sí | sí | sí | sí |
| home.html | Polímetro y osciloscopio de dos canales. La corriente se ve moverse por cada cable. | sí | sí | sí | sí |
| home.html | Límites de la hoja de datos | sí | sí | sí | sí |
| home.html | Ámbar al pasar el valor recomendado; anillo rojo y humo al pasar el máximo absoluto. | sí | sí | sí | sí |
| home.html | CC y CA con fasores en forma rectangular y polar, impedancias, Thévenin y Norton, potencia compleja, factor de potencia y diagrama de Bode. | sí | sí | sí | sí |
| home.html | Plataforma y formatos | sí | sí | sí | sí |
| home.html | Exportación | sí | sí | sí | sí |
| home.html | SPICE (.cir), KiCad (.net), Wokwi (diagram.json) y VHDL (.vhd); PDF A4, PNG, SVG y CSV de la tabla de verdad y de la lista de materiales. | sí | sí | sí | sí |
| home.html | Revisión de diseño | sí | sí | sí | sí |
| home.html | Revisión eléctrica (ERC): LED sin resistencia, patas sueltas, polaridad, integrados sin alimentación y más; lista de materiales y lista de la compra. | sí | sí | sí | sí |
| home.html | Proyecto | sí | sí | sí | sí |
| home.html | En el Traductor y en Electrónica digital: archivo .breadwire.json con su JSON Schema publicado, versiones guardadas y enlace para compartir sin nube. | sí | sí | sí | sí |
| home.html | Plataforma | sí | sí | sí | sí |
| home.html | Aplicación web instalable (PWA). three.js, Blockly y las tipografías se sirven desde el propio sitio, sin CDN. | sí | sí | sí | sí |
| home.html | Idiomas | sí | sí | sí | sí |
| home.html | Español, inglés y japonés. | sí | sí | sí | sí |
| home.html | Calidad | sí | sí | sí | sí |
| home.html | Más de 2 000 comprobaciones automáticas, en integración continua (GitHub Actions). | sí | sí | sí | sí |
| home.html | Versión | sí | sí | sí | sí |
| home.html | 1.0.0-beta.5. Es una beta: puede tener errores. | sí | sí | sí | sí |
| home.html | Aprender y enseñar | sí | sí | sí | sí |
| home.html | Empieza con algo que ya funciona. | sí | sí | sí | sí |
| home.html | Lecciones guiadas, 40 plantillas ordenadas por nivel y 20 retos que se corrigen solos. | **no** | **no** | — | sí |
| home.html | Empieza aquí | sí | sí | sí | sí |
| home.html | Lecciones guiadas | sí | sí | sí | sí |
| home.html | Un circuito, varios entornos y un paso a paso. Se guarda por dónde vas. | sí | sí | sí | sí |
| home.html | La ley de Ohm, de la teoría a la placa | sí | sí | sí | sí |
| home.html | 3 pasos · 25 min | **no** | **no** | — | sí |
| home.html | Sin empezar | sí | sí | sí | sí |
| home.html | Del esquema a la protoboard | sí | sí | sí | sí |
| home.html | 3 pasos · 20 min | **no** | **no** | — | sí |
| home.html | El condensador: carga, descarga y filtro | **no** | **no** | — | sí |
| home.html | El Arduino: del sketch al pin | **no** | **no** | — | sí |
| home.html | 3 pasos · 30 min | **no** | **no** | — | sí |
| home.html | Corriente alterna: fasores y desfase | **no** | **no** | — | sí |
| home.html | 3 pasos · 35 min | **no** | **no** | — | sí |
| home.html | 01 · Calcula | sí | sí | sí | sí |
| home.html | V = I·R en cada resistencia del divisor. | sí | sí | sí | sí |
| home.html | 02 · Mide | sí | sí | sí | sí |
| home.html | El polímetro en el punto medio marca la mitad de la pila. | sí | sí | sí | sí |
| home.html | 03 · Monta | sí | sí | sí | sí |
| home.html | La protoboard y su guía, para hacerlo de verdad. | sí | sí | sí | sí |
| home.html | Plantillas | sí | sí | sí | sí |
| home.html | Proyectos listos de los cuatro entornos, ordenados por nivel. | sí | sí | sí | sí |
| home.html | 2 del Traductor · 4 digitales · 8 del Simulador · 8 de Análisis | sí | sí | sí | sí |
| home.html | Ver las plantillas | sí | sí | sí | sí |
| home.html | Retos | sí | sí | sí | sí |
| home.html | Retos con corrección | sí | sí | sí | sí |
| home.html | Diez ejercicios que se corrigen solos, para practicar en clase o en casa. | sí | sí | sí | sí |
| home.html | Ver los retos | sí | sí | sí | sí |
| home.html | Para colegios y docentes | sí | sí | sí | sí |
| home.html | Lista para el aula. | sí | sí | sí | sí |
| home.html | Lo que un centro suele preguntar antes de usarlo en clase. | sí | sí | sí | sí |
| home.html | Sin cuenta | sí | sí | sí | sí |
| home.html | Se usa entero sin registrarse. La cuenta es opcional y sólo para guardar en la nube (a partir de 13 años). | sí | sí | sí | sí |
| home.html | Sin datos personales | sí | sí | sí | sí |
| home.html | Sin cuenta, los circuitos se guardan en el propio navegador. Si usas el asistente, tu pregunta y el circuito se envían a un proveedor de IA para responder. Sin anuncios. | sí | sí | sí | sí |
| home.html | Sin conexión | sí | sí | sí | sí |
| home.html | Los entornos que ya hayas abierto siguen funcionando sin internet, y se puede instalar como aplicación. | sí | sí | sí | sí |
| home.html | Analítica sin cookies | sí | sí | sí | sí |
| home.html | La analítica es opcional, no usa cookies y nunca envía datos personales. | sí | sí | sí | sí |
| home.html | Ver las lecciones guiadas | sí | sí | sí | sí |
| home.html | Escribir para un centro | sí | sí | sí | sí |
| home.html | Privacidad | sí | sí | sí | sí |
| home.html | Condiciones de uso | sí | sí | sí | sí |
| home.html | Qué entorno usar en cada asignatura | sí | sí | sí | sí |
| home.html | Circuitos eléctricos | sí | sí | sí | sí |
| home.html | Análisis de circuitos · CC y CA, fasores, potencia y Thévenin | sí | sí | sí | sí |
| home.html | Sistemas digitales | sí | sí | sí | sí |
| home.html | Electrónica digital · lógica combinacional, integrados 74xx y Arduino | sí | sí | sí | sí |
| home.html | Laboratorio de electrónica | sí | sí | sí | sí |
| home.html | Simulador de circuitos · polímetro, osciloscopio y transitorios | sí | sí | sí | sí |
| home.html | Taller y montaje | sí | sí | sí | sí |
| home.html | Traductor de esquemático · del esquema a la protoboard, con guía | sí | sí | sí | sí |
| home.html | ¿Listo para montar tu primer circuito? | sí | sí | sí | sí |
| home.html | breadwire está en beta: si algo falla, cuéntanoslo. | sí | sí | sí | sí |
| home.html | Ver un circuito montado en 3D | sí | sí | sí | sí |
| home.html | Electrónica, del esquema a la protoboard. | sí | sí | sí | sí |
| home.html | Paquete de clase | sí | sí | sí | sí |
| home.html | Legal | sí | sí | **no** | sí |
| home.html | © 2026 breadwire · versión beta | sí | sí | sí | sí |
| home.html | Elige un entorno | sí | sí | sí | sí |
| home.html | Plantillas y retos | sí | sí | sí | sí |
| home.html | Proyectos listos y retos con corrección | sí | sí | sí | sí |
| home.html | Un LED montado en 3D | sí | sí | sí | sí |
| home.html | Abrir | sí | sí | sí | sí |
| home.html | Proyectos hechos de los cuatro entornos. Abrir uno sustituye lo que tengas en ese entorno. | sí | sí | sí | sí |
| home.html | Todos | sí | sí | sí | sí |
| home.html | Todas | sí | sí | sí | sí |
| home.html | Principiante | sí | sí | sí | sí |
| home.html | Intermedio | sí | sí | sí | sí |
| home.html | Avanzado | sí | sí | sí | sí |
| home.html | 5 min | **no** | **no** | — | sí |
| home.html | LED con resistencia | sí | sí | sí | sí |
| home.html | El primer circuito: pila, resistencia y LED, montado en la protoboard 3D con su guía. | sí | sí | sí | sí |
| home.html | Que un LED necesita una resistencia que limite la corriente. | **no** | **no** | — | sí |
| home.html | Pieza clave | sí | sí | sí | sí |
| home.html | Resistencia | sí | sí | sí | sí |
| home.html | Corriente en un LED | sí | sí | sí | sí |
| home.html | Mide la corriente y la tensión del LED y mira cómo corre la corriente por los cables. | sí | sí | sí | sí |
| home.html | Que la corriente de un LED sale de (V − Vf) / R. | **no** | **no** | — | sí |
| home.html | LED | sí | sí | **no** | sí |
| home.html | Divisor de tensión con el polímetro | sí | sí | sí | sí |
| home.html | Dos resistencias iguales y la mitad de la tensión en el punto medio. | sí | sí | sí | sí |
| home.html | Que un divisor se mide sin cargarlo: el polímetro tiene impedancia. | **no** | **no** | — | sí |
| home.html | Polímetro | sí | sí | sí | sí |
| home.html | Circuitos | sí | sí | sí | sí |
| home.html | Divisor de tensión en CC | sí | sí | sí | sí |
| home.html | Tensiones de nodo, corrientes y potencias de cada pieza, con el balance. | sí | sí | sí | sí |
| home.html | Que un divisor en continua es la misma cuenta que en alterna. | **no** | **no** | — | sí |
| home.html | 10 min | **no** | **no** | — | sí |
| home.html | Divisor de tensión | sí | sí | sí | sí |
| home.html | Dos resistencias en serie y la tensión del medio, cableadas en la protoboard 2D. | sí | sí | sí | sí |
| home.html | Que dos resistencias reparten la tensión en proporción a su valor. | **no** | **no** | — | sí |
| home.html | Parpadeo del LED de la placa | **no** | **no** | — | sí |
| home.html | El «hola mundo» del Arduino: D13 enciende y apaga, un segundo cada vez. | **no** | **no** | — | sí |
| home.html | Que un pin se pone alto y bajo con delay. | **no** | **no** | — | sí |
| home.html | Arduino Uno | sí | sí | **no** | sí |
| home.html | Puerta AND de 2 entradas | sí | sí | sí | sí |
| home.html | La más corta: una 7408, dos interruptores y un LED. | sí | sí | sí | sí |
| home.html | Que una AND sólo da 1 con las dos entradas altas. | **no** | **no** | — | sí |
| home.html | Puerta NAND de 2 entradas | **no** | **no** | — | sí |
| home.html | La AND negada: sólo da 0 con las dos entradas en 1. | **no** | **no** | — | sí |
| home.html | Que la NAND sola ya sabe construir cualquier función lógica. | **no** | **no** | — | sí |
| home.html | Puerta NOR de 2 entradas | **no** | **no** | — | sí |
| home.html | La OR negada: sólo da 1 con las dos entradas en 0. | **no** | **no** | — | sí |
| home.html | Que la NOR es la OR al revés y también es universal. | **no** | **no** | — | sí |
| home.html | Puerta OR de 2 entradas | **no** | **no** | — | sí |
| home.html | Salida 1 si alguna entrada está en 1. | **no** | **no** | — | sí |
| home.html | Que basta una entrada alta para que la salida esté alta. | **no** | **no** | — | sí |
| home.html | Diodo en directa | sí | sí | sí | sí |
| home.html | La caída de unos 0,7 V del diodo y la corriente que deja pasar. | sí | sí | sí | sí |
| home.html | Que un diodo conduce en un sentido y no en el otro. | **no** | **no** | — | sí |
| home.html | Diodo | sí | sí | sí | sí |
| home.html | Dos LED en paralelo | sí | sí | sí | sí |
| home.html | Cada LED con su resistencia: la corriente se reparte entre las dos ramas. | sí | sí | sí | sí |
| home.html | Que dos LED en paralelo se reparten la corriente. | **no** | **no** | — | sí |
| home.html | Divisor de corriente | sí | sí | sí | sí |
| home.html | Una fuente de corriente y dos resistencias en paralelo: cómo se reparte. | sí | sí | sí | sí |
| home.html | Que la corriente se reparte al revés que la resistencia. | **no** | **no** | — | sí |
| home.html | Fuente de corriente | sí | sí | sí | sí |
| home.html | Dos mallas, dos fuentes | sí | sí | sí | sí |
| home.html | Corrientes de malla y tensiones de nodo en continua, con el balance de potencias. | sí | sí | sí | sí |
| home.html | Que dos mallas se resuelven con dos ecuaciones. | **no** | **no** | — | sí |
| home.html | Fuente de tensión | sí | sí | sí | sí |
| home.html | Equivalente de Thévenin | sí | sí | sí | sí |
| home.html | Vth y Rth vistos desde la carga, y la resistencia de máxima potencia. | sí | sí | sí | sí |
| home.html | Que cualquier red de dos terminales es una fuente y una resistencia. | **no** | **no** | — | sí |
| home.html | Escalera de tres resistencias | **no** | **no** | — | sí |
| home.html | 12 V con 1k, 1k y 2k: el último nudo queda en 4,8 V. | **no** | **no** | — | sí |
| home.html | Que una escalera de resistencias se resuelve de atrás hacia delante. | **no** | **no** | — | sí |
| home.html | 15 min | **no** | **no** | — | sí |
| home.html | Pulsador que enciende un LED | **no** | **no** | — | sí |
| home.html | Una entrada digital leída con INPUT_PULLUP y una salida que la copia. | **no** | **no** | — | sí |
| home.html | Que una entrada se lee con pull-up y hay que esperar al flanco. | **no** | **no** | — | sí |
| home.html | 20 min | **no** | **no** | — | sí |
| home.html | Semáforo de tres luces | **no** | **no** | — | sí |
| home.html | Tres salidas y una máquina de estados con tiempos: rojo, ámbar, verde. | **no** | **no** | — | sí |
| home.html | Que una máquina de estados con tiempos ordena tres salidas. | **no** | **no** | — | sí |
| home.html | Semisumador de 2 bits | sí | sí | sí | sí |
| home.html | Suma y acarreo: media 7486 y media 7408 en el mismo integrado. | sí | sí | sí | sí |
| home.html | Que sumar dos bits es un XOR para la suma y un AND para el acarreo. | **no** | **no** | — | sí |
| home.html | Puerta XNOR de 2 entradas | **no** | **no** | — | sí |
| home.html | Da 1 cuando las entradas son iguales: un comparador de 1 bit. | **no** | **no** | — | sí |
| home.html | Que la XNOR compara: da 1 cuando las entradas son iguales. | **no** | **no** | — | sí |
| home.html | Puerta XOR de 2 entradas | **no** | **no** | — | sí |
| home.html | Da 1 cuando las entradas son distintas: la base del semisumador. | **no** | **no** | — | sí |
| home.html | Que la XOR detecta cuándo las dos entradas no coinciden. | **no** | **no** | — | sí |
| home.html | Carga de un condensador | sí | sí | sí | sí |
| home.html | La curva de carga RC en el osciloscopio y la constante de tiempo. | sí | sí | sí | sí |
| home.html | Que un condensador no se carga de golpe: hay constante de tiempo. | **no** | **no** | — | sí |
| home.html | Condensador | sí | sí | sí | sí |
| home.html | Filtro RC paso bajo | sí | sí | sí | sí |
| home.html | La señal del generador antes y después del filtro, en los dos canales del osciloscopio. | sí | sí | sí | sí |
| home.html | Que un RC deja pasar lo lento y frena lo rápido. | **no** | **no** | — | sí |
| home.html | Serie y paralelo | sí | sí | sí | sí |
| home.html | Cómo se reparten la tensión y la corriente; compruébalo con el polímetro. | sí | sí | sí | sí |
| home.html | Que serie y paralelo cambian la resistencia que ve la fuente. | **no** | **no** | — | sí |
| home.html | Filtro RC en su frecuencia de corte | sí | sí | sí | sí |
| home.html | La salida vale 0,707 de la entrada y va 45° atrasada; con el diagrama de Bode. | sí | sí | sí | sí |
| home.html | Que en el corte la salida vale 0,707 y va 45° atrasada. | **no** | **no** | — | sí |
| home.html | Máxima transferencia de potencia | **no** | **no** | — | sí |
| home.html | 12 V con 2k internos y carga de 2k: 18 mW en la carga. | **no** | **no** | — | sí |
| home.html | Que la carga se lleva el máximo cuando iguala a la resistencia interna. | **no** | **no** | — | sí |
| home.html | RLC serie con fasores | sí | sí | sí | sí |
| home.html | Impedancia, desfase entre tensión y corriente y triángulo de potencias a 60 Hz. | sí | sí | sí | sí |
| home.html | Que en alterna la impedancia tiene módulo y fase. | **no** | **no** | — | sí |
| home.html | Bobina | sí | sí | sí | sí |
| home.html | Puente de Wheatstone equilibrado | **no** | **no** | — | sí |
| home.html | 1k/2k en los dos brazos: los nudos medios quedan a la misma tensión. | **no** | **no** | — | sí |
| home.html | Que un puente equilibrado no da diferencia entre sus nudos. | **no** | **no** | — | sí |
| home.html | Superposición con dos fuentes | **no** | **no** | — | sí |
| home.html | 10 V y 5 V por 1k cada una sobre una carga de 1k: el nudo da 5 V. | **no** | **no** | — | sí |
| home.html | Que con dos fuentes se puede resolver una cada vez y sumar. | **no** | **no** | — | sí |
| home.html | 25 min | **no** | **no** | — | sí |
| home.html | Decodificador de 2 a 4 | **no** | **no** | — | sí |
| home.html | Una salida encendida por cada combinación de las dos entradas. | **no** | **no** | — | sí |
| home.html | Que dos bits eligen una de cuatro salidas. | **no** | **no** | — | sí |
| home.html | Multiplexor de 2 a 1 | **no** | **no** | — | sí |
| home.html | Un selector elige cuál de las dos entradas pasa a la salida. | **no** | **no** | — | sí |
| home.html | Que un selector deja pasar una de dos señales. | **no** | **no** | — | sí |
| home.html | 30 min | **no** | **no** | — | sí |
| home.html | Contador binario de 4 bits | sí | sí | sí | sí |
| home.html | Cuenta de 0 a 15 en cuatro LED, un paso por segundo. | **no** | **no** | — | sí |
| home.html | Que un contador es una variable que se enseña en binario. | **no** | **no** | — | sí |
| home.html | Detector de mayoría de 3 | sí | sí | sí | sí |
| home.html | Vale 1 cuando al menos dos entradas están a 1. Un 7408 y un 7432. | sí | sí | sí | sí |
| home.html | Que una decisión por mayoría se escribe como suma de productos. | **no** | **no** | — | sí |
| home.html | Sumador completo de 1 bit | **no** | **no** | — | sí |
| home.html | Tres entradas (A, B y acarreo) y dos salidas: suma y acarreo. | **no** | **no** | — | sí |
| home.html | Que sumar con acarreo encadena sumadores de un bit. | **no** | **no** | — | sí |
| home.html | Rectificador de media onda | sí | sí | sí | sí |
| home.html | Del generador de funciones a la señal rectificada, con los dos canales del osciloscopio. | sí | sí | sí | sí |
| home.html | Que un diodo convierte alterna en continua a media onda. | **no** | **no** | — | sí |
| home.html | Corrección del factor de potencia | sí | sí | sí | sí |
| home.html | Un motor de fp 0,8 y el condensador que lo acerca a 1. | sí | sí | sí | sí |
| home.html | Que un condensador en paralelo sube el factor de potencia. | **no** | **no** | — | sí |
| home.html | Dos bobinas acopladas en serie | **no** | **no** | — | sí |
| home.html | k = 0,5 con 100 y 400 mH: M = 100 mH y la fuente ve 0,7 H. | **no** | **no** | — | sí |
| home.html | Que dos bobinas acopladas suman 2M a la inductancia. | **no** | **no** | — | sí |
| home.html | Dos fuentes de alterna desfasadas | sí | sí | sí | sí |
| home.html | Análisis nodal con fasores cuando las fuentes no están en fase. | sí | sí | sí | sí |
| home.html | Que dos fuentes desfasadas se suman como fasores. | **no** | **no** | — | sí |
| home.html | Fuente de tensión alterna | sí | sí | sí | sí |
| home.html | Estrella trifásica equilibrada | **no** | **no** | — | sí |
| home.html | 220 V de fase y 100 Ω por fase: 2,2 A por fase y 1 452 W en total. | **no** | **no** | — | sí |
| home.html | Que en estrella equilibrada la línea vale √3 veces la fase. | **no** | **no** | — | sí |
| home.html | Fuente trifásica | sí | sí | sí | sí |
| home.html | 60 min | **no** | **no** | — | sí |
| home.html | BCD a 7 segmentos | sí | sí | sí | sí |
| home.html | De 0 a 9 en siete salidas (a…g); de 10 a 15, apagado. | sí | sí | sí | sí |
| home.html | Que un número se convierte en siete segmentos con una tabla de verdad. | **no** | **no** | — | sí |
| home.html | ¿Qué es breadwire? | sí | sí | sí | sí |
| home.html | breadwire es un banco de trabajo de electrónica que funciona en el navegador. Reúne cuatro entornos: el Traductor de esquemático, Electrónica digital, el Simulador de circuitos y Análisis de circuitos. | sí | sí | sí | sí |
| home.html | Es una versión beta, en desarrollo activo: puede tener errores. | sí | sí | sí | sí |
| home.html | Dónde se guarda tu trabajo | sí | sí | sí | sí |
| home.html | En este navegador. La cuenta en la nube es opcional. | sí | sí | sí | sí |
| home.html | Formato | sí | sí | sí | sí |
| home.html | Proyecto .breadwire.json con su JSON Schema publicado. | sí | sí | sí | sí |
| home.html | ¿Una duda, una idea o un fallo? Escríbenos: | sí | sí | sí | sí |
| home.html | juan.vargas43@uptc.edu.co | **no** | **no** | — | sí |
| home.html | nestor.menjuren@uptc.edu.co | **no** | **no** | — | sí |
| home.html | breadwire · versión beta. Si es un fallo, cuéntanos qué hiciste y en qué entorno. | sí | sí | sí | sí |
| home.html | breadwire, portada | sí | sí | sí | sí |
| home.html | Cerrar | sí | sí | sí | sí |
| home.html | Cómo elegir | sí | sí | sí | sí |
| home.html | Azul plano y amarillo | sí | sí | sí | sí |
| home.html | Noche profunda y azul hielo | sí | sí | sí | sí |
| home.html | Negro total y violeta | sí | sí | sí | sí |
| home.html | Alto contraste, verde eléctrico | sí | sí | sí | sí |
| home.html | Máscara verde y cobre dorado | sí | sí | sí | sí |
| home.html | Papel blanco y tinta roja | sí | sí | sí | sí |
| home.html | Papel viejo y cobre | sí | sí | sí | sí |
| home.html | Blanco limpio y verde menta | sí | sí | sí | sí |
| home.html | Azul ballena sobre blanco | sí | sí | sí | sí |
| home.html | Marfil y arcilla, con serifa | sí | sí | sí | sí |
| home.html | Tinta sumi, bermellón y sakura | sí | sí | sí | sí |
| home.html | Saturación y brillo | sí | sí | sí | sí |
| home.html | Tono | sí | sí | sí | sí |
| home.html | Código de color | sí | sí | sí | sí |
| home.html | Colores rápidos | sí | sí | sí | sí |
| home.html | #FFC83D | **no** | **no** | — | sí |
| home.html | Acento #FFC83D | sí | sí | sí | sí |
| home.html | #FF6B35 | **no** | **no** | — | sí |
| home.html | Acento #FF6B35 | sí | sí | sí | sí |
| home.html | #E63946 | **no** | **no** | — | sí |
| home.html | Acento #E63946 | sí | sí | sí | sí |
| home.html | #F72585 | **no** | **no** | — | sí |
| home.html | Acento #F72585 | sí | sí | sí | sí |
| home.html | #7209B7 | **no** | **no** | — | sí |
| home.html | Acento #7209B7 | sí | sí | sí | sí |
| home.html | #4361EE | **no** | **no** | — | sí |
| home.html | Acento #4361EE | sí | sí | sí | sí |
| home.html | #4CC9F0 | **no** | **no** | — | sí |
| home.html | Acento #4CC9F0 | sí | sí | sí | sí |
| home.html | #2A9D8F | **no** | **no** | — | sí |
| home.html | Acento #2A9D8F | sí | sí | sí | sí |
| home.html | #52B788 | **no** | **no** | — | sí |
| home.html | Acento #52B788 | sí | sí | sí | sí |
| home.html | #94A3B8 | **no** | **no** | — | sí |
| home.html | Acento #94A3B8 | sí | sí | sí | sí |
| home.html | Estilo del fondo | sí | sí | sí | sí |
| home.html | Secciones de la portada | sí | sí | sí | sí |
| home.html | breadwire, arriba | sí | sí | sí | sí |
| home.html | Empezar a construir | sí | sí | sí | sí |
| home.html | La mascota de breadwire | sí | sí | sí | sí |
| home.html | Demostración del producto | sí | sí | sí | sí |
| home.html | Pausar el recorrido | sí | sí | sí | sí |
| home.html | Montaje 3D de una pila, una resistencia y un LED, generado a partir del esquema. | sí | sí | sí | sí |
| home.html | Protoboard 3D con los integrados 74LS08 y 74LS32 y un Arduino Uno, junto al esquema sincronizado y la comprobación fila por fila. | sí | sí | sí | sí |
| home.html | Osciloscopio de dos canales con la curva de carga de un condensador. | sí | sí | sí | sí |
| home.html | Diagrama fasorial de un RLC serie a 60 Hz con tensiones, corrientes, impedancia y potencia. | sí | sí | sí | sí |
| home.html | Plantillas por entorno | sí | sí | sí | sí |
| home.html | Pie de página | sí | sí | sí | sí |
| home.html | Menú principal | sí | sí | sí | sí |
| home.html | Cerrar el menú | sí | sí | sí | sí |
| home.html | Filtrar por entorno | sí | sí | sí | sí |
| home.html | Filtrar por nivel | sí | sí | sí | sí |
| login.html | Configuración | sí | sí | sí | sí |
| login.html | Tema | sí | sí | sí | sí |
| login.html | Temas | sí | sí | sí | sí |
| login.html | Color propio | sí | sí | sí | sí |
| login.html | Noche azul | sí | sí | sí | sí |
| login.html | Medianoche | sí | sí | sí | sí |
| login.html | Neón | sí | sí | sí | sí |
| login.html | Placa | sí | sí | sí | sí |
| login.html | Papel | sí | sí | sí | sí |
| login.html | Sepia | sí | sí | **no** | sí |
| login.html | Cada tema trae su color. Para elegir el tuyo, «Color propio». | sí | sí | sí | sí |
| login.html | Temas secretos | sí | sí | sí | sí |
| login.html | WorkBuddy | **no** | **no** | — | sí |
| login.html | DeepSeek | **no** | **no** | — | sí |
| login.html | Claude | **no** | **no** | — | sí |
| login.html | Japón | sí | sí | sí | sí |
| login.html | Fondo | sí | sí | sí | sí |
| login.html | Oscuro | sí | sí | sí | sí |
| login.html | Claro | sí | sí | sí | sí |
| login.html | Color | sí | sí | **no** | sí |
| login.html | Un fondo neutro con el color que elijas. Al elegir un tema, se usa el del tema. | sí | sí | sí | sí |
| login.html | Animación del fondo | sí | sí | sí | sí |
| login.html | Sólido | sí | sí | sí | sí |
| login.html | Interactivo | sí | sí | sí | sí |
| login.html | Del tema | sí | sí | sí | sí |
| login.html | Corriente | sí | sí | sí | sí |
| login.html | Señal | sí | sí | sí | sí |
| login.html | Binario | sí | sí | sí | sí |
| login.html | Nodos | sí | sí | sí | sí |
| login.html | Ondas | sí | sí | sí | sí |
| login.html | Idioma | sí | sí | sí | sí |
| login.html | English | **no** | **no** | — | sí |
| login.html | Español | **no** | **no** | — | sí |
| login.html | 日本語 | **no** | **no** | — | sí |
| login.html | El banco de trabajo de electrónica en tu navegador. | sí | sí | sí | sí |
| login.html | Dibuja un esquema y míralo montado en una protoboard real. Simula, analiza en alterna y pasa de la tabla de verdad a integrados 74xx. | sí | sí | sí | sí |
| login.html | Empieza ahora | sí | sí | sí | sí |
| login.html | Empezar sin cuenta | sí | sí | sí | sí |
| login.html | Iniciar sesión | sí | sí | sí | sí |
| login.html | Sin cuenta, tu trabajo se guarda en este navegador. | sí | sí | sí | sí |
| login.html | Guarda tus circuitos en tu cuenta y ábrelos en cualquier equipo. | sí | sí | sí | sí |
| login.html | Privacidad | sí | sí | sí | sí |
| login.html | Condiciones de uso | sí | sí | sí | sí |
| login.html | Volver | sí | sí | sí | sí |
| login.html | Entrar en breadwire | sí | sí | sí | sí |
| login.html | Continuar con Google | sí | sí | sí | sí |
| login.html | Tu correo electrónico | sí | sí | sí | sí |
| login.html | La cuenta no está disponible en este equipo. | sí | sí | sí | sí |
| login.html | Al entrar aceptas que guardemos tu nombre, correo y foto solo para identificarte. Puedes borrar tu cuenta cuando quieras. | sí | sí | sí | sí |
| login.html | Electrónica digital | sí | sí | sí | sí |
| login.html | · Captura real | sí | sí | sí | sí |
| login.html | Traductor de esquemático | sí | sí | sí | sí |
| login.html | Del esquema a la protoboard real, con guía de montaje en 2D y 3D. | sí | sí | sí | sí |
| login.html | De la tabla de verdad a integrados 74xx en la protoboard, con Arduino Uno. | sí | sí | sí | sí |
| login.html | Simulador de circuitos | sí | sí | sí | sí |
| login.html | Tensión y corriente de cada pieza, polímetro y osciloscopio. | sí | sí | sí | sí |
| login.html | Análisis de circuitos | sí | sí | sí | sí |
| login.html | CC y CA con fasores, potencia compleja, Thévenin y Bode. | sí | sí | sí | sí |
| login.html | breadwire, portada | sí | sí | sí | sí |
| login.html | Cerrar | sí | sí | sí | sí |
| login.html | Cómo elegir | sí | sí | sí | sí |
| login.html | Azul plano y amarillo | sí | sí | sí | sí |
| login.html | Noche profunda y azul hielo | sí | sí | sí | sí |
| login.html | Negro total y violeta | sí | sí | sí | sí |
| login.html | Alto contraste, verde eléctrico | sí | sí | sí | sí |
| login.html | Máscara verde y cobre dorado | sí | sí | sí | sí |
| login.html | Papel blanco y tinta roja | sí | sí | sí | sí |
| login.html | Papel viejo y cobre | sí | sí | sí | sí |
| login.html | Blanco limpio y verde menta | sí | sí | sí | sí |
| login.html | Azul ballena sobre blanco | sí | sí | sí | sí |
| login.html | Marfil y arcilla, con serifa | sí | sí | sí | sí |
| login.html | Tinta sumi, bermellón y sakura | sí | sí | sí | sí |
| login.html | Saturación y brillo | sí | sí | sí | sí |
| login.html | Tono | sí | sí | sí | sí |
| login.html | Código de color | sí | sí | sí | sí |
| login.html | Colores rápidos | sí | sí | sí | sí |
| login.html | #FFC83D | **no** | **no** | — | sí |
| login.html | Acento #FFC83D | sí | sí | sí | sí |
| login.html | #FF6B35 | **no** | **no** | — | sí |
| login.html | Acento #FF6B35 | sí | sí | sí | sí |
| login.html | #E63946 | **no** | **no** | — | sí |
| login.html | Acento #E63946 | sí | sí | sí | sí |
| login.html | #F72585 | **no** | **no** | — | sí |
| login.html | Acento #F72585 | sí | sí | sí | sí |
| login.html | #7209B7 | **no** | **no** | — | sí |
| login.html | Acento #7209B7 | sí | sí | sí | sí |
| login.html | #4361EE | **no** | **no** | — | sí |
| login.html | Acento #4361EE | sí | sí | sí | sí |
| login.html | #4CC9F0 | **no** | **no** | — | sí |
| login.html | Acento #4CC9F0 | sí | sí | sí | sí |
| login.html | #2A9D8F | **no** | **no** | — | sí |
| login.html | Acento #2A9D8F | sí | sí | sí | sí |
| login.html | #52B788 | **no** | **no** | — | sí |
| login.html | Acento #52B788 | sí | sí | sí | sí |
| login.html | #94A3B8 | **no** | **no** | — | sí |
| login.html | Acento #94A3B8 | sí | sí | sí | sí |
| login.html | Estilo del fondo | sí | sí | sí | sí |
| login.html | tu@correo.com | sí | sí | sí | sí |
| login.html | Enviar enlace de acceso | sí | sí | sí | sí |
| login.html | Protoboard 3D con los integrados 74LS08 y 74LS32 y un Arduino Uno, junto al esquema sincronizado y la comprobación fila por fila. | sí | sí | sí | sí |
| login.html | Los cuatro entornos | sí | sí | sí | sí |
| index.html | Configuración | sí | sí | sí | sí |
| index.html | Tema | sí | sí | sí | sí |
| index.html | Temas | sí | sí | sí | sí |
| index.html | Color propio | sí | sí | sí | sí |
| index.html | Noche azul | sí | sí | sí | sí |
| index.html | Medianoche | sí | sí | sí | sí |
| index.html | Neón | sí | sí | sí | sí |
| index.html | Placa | sí | sí | sí | sí |
| index.html | Papel | sí | sí | sí | sí |
| index.html | Sepia | sí | sí | **no** | sí |
| index.html | Cada tema trae su color. Para elegir el tuyo, «Color propio». | sí | sí | sí | sí |
| index.html | Temas secretos | sí | sí | sí | sí |
| index.html | WorkBuddy | **no** | **no** | — | sí |
| index.html | DeepSeek | **no** | **no** | — | sí |
| index.html | Claude | **no** | **no** | — | sí |
| index.html | Japón | sí | sí | sí | sí |
| index.html | Fondo | sí | sí | sí | sí |
| index.html | Oscuro | sí | sí | sí | sí |
| index.html | Claro | sí | sí | sí | sí |
| index.html | Color | sí | sí | **no** | sí |
| index.html | Un fondo neutro con el color que elijas. Al elegir un tema, se usa el del tema. | sí | sí | sí | sí |
| index.html | Animación del fondo | sí | sí | sí | sí |
| index.html | Sólido | sí | sí | sí | sí |
| index.html | Interactivo | sí | sí | sí | sí |
| index.html | Del tema | sí | sí | sí | sí |
| index.html | Corriente | sí | sí | sí | sí |
| index.html | Señal | sí | sí | sí | sí |
| index.html | Binario | sí | sí | sí | sí |
| index.html | Nodos | sí | sí | sí | sí |
| index.html | Ondas | sí | sí | sí | sí |
| index.html | Idioma | sí | sí | sí | sí |
| index.html | English | **no** | **no** | — | sí |
| index.html | Español | **no** | **no** | — | sí |
| index.html | 日本語 | **no** | **no** | — | sí |
| index.html | Cómo usar breadwire | sí | sí | sí | sí |
| index.html | Abre un ejemplo o dibuja el tuyo | sí | sí | sí | sí |
| index.html | En el esquema, usa el menú Archivo para cargar un ejemplo (LED, medidor de desfase, divisor) o coloca componentes desde la paleta de la derecha. | sí | sí | sí | sí |
| index.html | Dibuja las conexiones | sí | sí | sí | sí |
| index.html | Pulsa «Cable» (o W) y haz clic en un pin y luego en otro para unirlos. «Seleccionar» (V) mueve y selecciona; arrastra en vacío para seleccionar en bloque y Supr para borrar. | sí | sí | sí | sí |
| index.html | Busca cualquier componente | sí | sí | sí | sí |
| index.html | El buscador de la paleta filtra por nombre: escribe «led», «resistor» o «arduino» y aparece al instante, con su categoría abierta. | sí | sí | sí | sí |
| index.html | Mueve la vista sin perderte | sí | sí | sí | sí |
| index.html | Botón central, botón derecho, la tecla H o doble clic en el fondo para desplazarte. Rueda del ratón o las lupas para el zoom, y el recuadro para acercarte a una zona. | sí | sí | sí | sí |
| index.html | Guarda o comparte | sí | sí | sí | sí |
| index.html | Exporta el esquema en JSON desde el menú Archivo e impórtalo en otro equipo. Todo se guarda en el navegador y las vistas 2D y 3D se sincronizan solas. | sí | sí | sí | sí |
| index.html | Ver el tutorial | sí | sí | sí | sí |
| index.html | Abrir en ventana | sí | sí | sí | sí |
| index.html | Manual completo | sí | sí | sí | sí |
| index.html | Versiones | sí | sí | sí | sí |
| index.html | Guardar versión | sí | sí | sí | sí |
| index.html | Una foto del proyecto, en este navegador. No necesita cuenta. | sí | sí | sí | sí |
| index.html | Todavía no hay ninguna versión guardada. | sí | sí | sí | sí |
| index.html | Asistente | sí | sí | sí | sí |
| index.html | Ctrl K | **no** | **no** | — | sí |
| index.html | Deshacer | sí | sí | sí | sí |
| index.html | Rehacer | sí | sí | sí | sí |
| index.html | Seleccionar | sí | sí | sí | sí |
| index.html | Cable | sí | sí | sí | sí |
| index.html | Rotar | sí | sí | sí | sí |
| index.html | Borrar | sí | sí | sí | sí |
| index.html | Supr | sí | sí | sí | sí |
| index.html | Fijar | sí | sí | sí | sí |
| index.html | Archivo | sí | sí | sí | sí |
| index.html | Esquema | sí | sí | sí | sí |
| index.html | ejemplos y archivo | sí | sí | sí | sí |
| index.html | Circuito básico con LED | sí | sí | sí | sí |
| index.html | Medidor de desfase | sí | sí | sí | sí |
| index.html | Divisor de tensión | sí | sí | sí | sí |
| index.html | Exportar esquema | sí | sí | sí | sí |
| index.html | Proyecto (.json) | sí | sí | sí | sí |
| index.html | Wokwi (diagram.json) | sí | sí | **no** | sí |
| index.html | Importar esquema | sí | sí | sí | sí |
| index.html | Limpiar todo | sí | sí | sí | sí |
| index.html | Empieza por aquí | sí | sí | sí | sí |
| index.html | Dibuja un circuito y breadwire lo monta en la protoboard. | sí | sí | sí | sí |
| index.html | Abrir el ejemplo del LED | sí | sí | sí | sí |
| index.html | Pedírselo al asistente | sí | sí | sí | sí |
| index.html | Empezar a dibujar | sí | sí | sí | sí |
| index.html | Transistor configurable | sí | sí | sí | sí |
| index.html | Tipo | sí | sí | sí | sí |
| index.html | NPN | **no** | **no** | — | sí |
| index.html | PNP | **no** | **no** | — | sí |
| index.html | Encapsulado | sí | sí | sí | sí |
| index.html | TO-92 | **no** | **no** | — | sí |
| index.html | TO-220 | **no** | **no** | — | sí |
| index.html | Pinout | sí | sí | **no** | sí |
| index.html | E-B-C | **no** | **no** | — | sí |
| index.html | B-C-E | **no** | **no** | — | sí |
| index.html | E-C-B | **no** | **no** | — | sí |
| index.html | C-B-E | **no** | **no** | — | sí |
| index.html | B-E-C | **no** | **no** | — | sí |
| index.html | C-E-B | **no** | **no** | — | sí |
| index.html | Resistencia | sí | sí | sí | sí |
| index.html | Valor | sí | sí | sí | sí |
| index.html | Banda 1 | sí | sí | sí | sí |
| index.html | 0 · Negro | **no** | **no** | — | sí |
| index.html | 1 · Marrón | **no** | **no** | — | sí |
| index.html | 2 · Rojo | **no** | **no** | — | sí |
| index.html | 3 · Naranja | **no** | **no** | — | sí |
| index.html | 4 · Amarillo | **no** | **no** | — | sí |
| index.html | 5 · Verde | **no** | **no** | — | sí |
| index.html | 6 · Azul | **no** | **no** | — | sí |
| index.html | 7 · Violeta | **no** | **no** | — | sí |
| index.html | 8 · Gris | **no** | **no** | — | sí |
| index.html | 9 · Blanco | **no** | **no** | — | sí |
| index.html | Banda 2 | sí | sí | sí | sí |
| index.html | Multiplicador | sí | sí | sí | sí |
| index.html | Negro (×1) | sí | sí | sí | sí |
| index.html | Marrón (×10) | sí | sí | sí | sí |
| index.html | Rojo (×100) | sí | sí | sí | sí |
| index.html | Naranja (×1k) | sí | sí | sí | sí |
| index.html | Amarillo (×10k) | sí | sí | sí | sí |
| index.html | Verde (×100k) | sí | sí | sí | sí |
| index.html | Azul (×1M) | sí | sí | sí | sí |
| index.html | Violeta (×10M) | sí | sí | sí | sí |
| index.html | Gris (×100M) | sí | sí | sí | sí |
| index.html | Blanco (×1G) | sí | sí | sí | sí |
| index.html | Dorado (×0.1) | sí | sí | sí | sí |
| index.html | Plateado (×0.01) | sí | sí | sí | sí |
| index.html | Tolerancia | sí | sí | sí | sí |
| index.html | Dorado ±5% | sí | sí | sí | sí |
| index.html | Plateado ±10% | sí | sí | sí | sí |
| index.html | Sin banda ±20% | sí | sí | sí | sí |
| index.html | LED | sí | sí | **no** | sí |
| index.html | Rojo | sí | sí | sí | sí |
| index.html | Verde | sí | sí | sí | sí |
| index.html | Amarillo | sí | sí | sí | sí |
| index.html | Naranja | sí | sí | sí | sí |
| index.html | Azul | sí | sí | sí | sí |
| index.html | Blanco | sí | sí | sí | sí |
| index.html | Revisión | sí | sí | sí | sí |
| index.html | Arrastra para mover · Supr borra | sí | sí | sí | sí |
| index.html | 2D | sí | sí | **no** | sí |
| index.html | 3D | sí | sí | **no** | sí |
| index.html | Componentes | sí | sí | sí | sí |
| index.html | Despliega una categoría y haz clic en un componente para colocarlo en la cuadrícula. | sí | sí | sí | sí |
| index.html | Fuentes | sí | sí | sí | sí |
| index.html | Batería | sí | sí | sí | sí |
| index.html | Fuente V | sí | sí | sí | sí |
| index.html | Fuente A | sí | sí | sí | sí |
| index.html | Fuente V senoidal | sí | sí | sí | sí |
| index.html | Fuente A senoidal | sí | sí | sí | sí |
| index.html | Referencia | sí | sí | sí | sí |
| index.html | Tierra | sí | sí | sí | sí |
| index.html | Básicos | sí | sí | sí | sí |
| index.html | Capacitor | sí | sí | **no** | sí |
| index.html | Cap. electrolítico | sí | sí | sí | sí |
| index.html | Inductor | sí | sí | **no** | sí |
| index.html | Fusible | sí | sí | sí | sí |
| index.html | Termistor | sí | sí | sí | sí |
| index.html | Potenciómetro | sí | sí | sí | sí |
| index.html | Interruptor | sí | sí | sí | sí |
| index.html | Pulsador | sí | sí | sí | sí |
| index.html | Transformador | sí | sí | sí | sí |
| index.html | Puente rectificador | sí | sí | sí | sí |
| index.html | Semiconductores | sí | sí | sí | sí |
| index.html | Diodo | sí | sí | sí | sí |
| index.html | Diodo zener | sí | sí | sí | sí |
| index.html | Fotodiodo | sí | sí | sí | sí |
| index.html | Fotorresistencia (LDR) | sí | sí | sí | sí |
| index.html | Transistores | sí | sí | sí | sí |
| index.html | Transistor NPN | sí | sí | sí | sí |
| index.html | Transistor PNP | sí | sí | sí | sí |
| index.html | Integrados | sí | sí | sí | sí |
| index.html | Regulador 7805 | sí | sí | sí | sí |
| index.html | Comparador LM311 | sí | sí | sí | sí |
| index.html | Op-amp doble LM358 | sí | sí | sí | sí |
| index.html | Amplificador operacional | sí | sí | sí | sí |
| index.html | Sensor de corriente ACS712 | sí | sí | sí | sí |
| index.html | UNO | **no** | **no** | — | sí |
| index.html | ARDUINO | **no** | **no** | — | sí |
| index.html | Digital | sí | sí | **no** | sí |
| index.html | Arduino UNO | sí | sí | **no** | sí |
| index.html | LCD | **no** | **no** | — | sí |
| index.html | Display LCD 16×2 | sí | sí | sí | sí |
| index.html | Actuadores | sí | sí | sí | sí |
| index.html | Motor DC | sí | sí | sí | sí |
| index.html | Buzzer | sí | sí | **no** | sí |
| index.html | Ningún componente coincide con la búsqueda. | sí | sí | sí | sí |
| index.html | Primeros pasos | sí | sí | sí | sí |
| index.html | Coloca una pila (tecla B) | sí | sí | sí | sí |
| index.html | Coloca un LED (tecla L) | sí | sí | sí | sí |
| index.html | Únelos con un cable (tecla W) | sí | sí | sí | sí |
| index.html | Ver el montaje en 2D → | sí | sí | sí | sí |
| index.html | Ir a la pantalla de inicio | sí | sí | sí | sí |
| index.html | Cerrar | sí | sí | sí | sí |
| index.html | Cómo elegir | sí | sí | sí | sí |
| index.html | Azul plano y amarillo | sí | sí | sí | sí |
| index.html | Noche profunda y azul hielo | sí | sí | sí | sí |
| index.html | Negro total y violeta | sí | sí | sí | sí |
| index.html | Alto contraste, verde eléctrico | sí | sí | sí | sí |
| index.html | Máscara verde y cobre dorado | sí | sí | sí | sí |
| index.html | Papel blanco y tinta roja | sí | sí | sí | sí |
| index.html | Papel viejo y cobre | sí | sí | sí | sí |
| index.html | Blanco limpio y verde menta | sí | sí | sí | sí |
| index.html | Azul ballena sobre blanco | sí | sí | sí | sí |
| index.html | Marfil y arcilla, con serifa | sí | sí | sí | sí |
| index.html | Tinta sumi, bermellón y sakura | sí | sí | sí | sí |
| index.html | Saturación y brillo | sí | sí | sí | sí |
| index.html | Tono | sí | sí | sí | sí |
| index.html | Código de color | sí | sí | sí | sí |
| index.html | Colores rápidos | sí | sí | sí | sí |
| index.html | #FFC83D | **no** | **no** | — | sí |
| index.html | Acento #FFC83D | sí | sí | sí | sí |
| index.html | #FF6B35 | **no** | **no** | — | sí |
| index.html | Acento #FF6B35 | sí | sí | sí | sí |
| index.html | #E63946 | **no** | **no** | — | sí |
| index.html | Acento #E63946 | sí | sí | sí | sí |
| index.html | #F72585 | **no** | **no** | — | sí |
| index.html | Acento #F72585 | sí | sí | sí | sí |
| index.html | #7209B7 | **no** | **no** | — | sí |
| index.html | Acento #7209B7 | sí | sí | sí | sí |
| index.html | #4361EE | **no** | **no** | — | sí |
| index.html | Acento #4361EE | sí | sí | sí | sí |
| index.html | #4CC9F0 | **no** | **no** | — | sí |
| index.html | Acento #4CC9F0 | sí | sí | sí | sí |
| index.html | #2A9D8F | **no** | **no** | — | sí |
| index.html | Acento #2A9D8F | sí | sí | sí | sí |
| index.html | #52B788 | **no** | **no** | — | sí |
| index.html | Acento #52B788 | sí | sí | sí | sí |
| index.html | #94A3B8 | **no** | **no** | — | sí |
| index.html | Acento #94A3B8 | sí | sí | sí | sí |
| index.html | Estilo del fondo | sí | sí | sí | sí |
| index.html | Describe un circuito y breadwire lo construye y lo comprueba | **no** | **no** | — | sí |
| index.html | Editor de esquema | sí | sí | sí | sí |
| index.html | Herramientas | sí | sí | sí | sí |
| index.html | Deshacer el último cambio (Ctrl+Z) | sí | sí | sí | sí |
| index.html | Rehacer el cambio deshecho (Ctrl+Y) | sí | sí | sí | sí |
| index.html | Fijar el circuito: bloquea el esquema y el montaje 2D y 3D hasta volver a pulsarlo | sí | sí | sí | sí |
| index.html | Archivo: cargar un ejemplo, exportar o importar el esquema | sí | sí | sí | sí |
| index.html | Lienzo del esquema | sí | sí | sí | sí |
| index.html | Zoom | sí | sí | **no** | sí |
| index.html | Acercar (rueda del ratón arriba) | sí | sí | sí | sí |
| index.html | Acercar | sí | sí | sí | sí |
| index.html | Alejar (rueda del ratón abajo) | sí | sí | sí | sí |
| index.html | Alejar | sí | sí | sí | sí |
| index.html | Ajustar y centrar el circuito (Ctrl+0) | sí | sí | sí | sí |
| index.html | Ajustar y centrar el circuito | sí | sí | sí | sí |
| index.html | Zoom a una zona: pulsa y arrastra un recuadro sobre el esquema | sí | sí | sí | sí |
| index.html | Zoom a una zona | sí | sí | sí | sí |
| index.html | p. ej. 220, 4k7, 14k, 1M | sí | sí | sí | sí |
| index.html | Valor de la resistencia | sí | sí | sí | sí |
| index.html | Revisión del diseño, materiales y exportar | sí | sí | sí | sí |
| index.html | Diseño | sí | sí | sí | sí |
| index.html | Arrastra componentes o cables. Un cable con sus dos extremos sobre pines se estira; sin anclas se mueve entero. Arrastra en vacío para seleccionar en bloque (los cables también) y Supr para borrar. | sí | sí | sí | sí |
| index.html | Ocultar esta ayuda | sí | sí | sí | sí |
| index.html | Paleta de componentes | sí | sí | sí | sí |
| index.html | Pasos | sí | sí | sí | sí |
| index.html | Protoboard | sí | sí | sí | sí |
| index.html | Protoboard 3D | sí | sí | sí | sí |
| index.html | Buscar componente… | sí | sí | sí | sí |
| index.html | Buscar componente | sí | sí | sí | sí |
| index.html | Borrar la búsqueda | sí | sí | sí | sí |
| protoboard.html | Configuración | sí | sí | sí | sí |
| protoboard.html | Tema | sí | sí | sí | sí |
| protoboard.html | Temas | sí | sí | sí | sí |
| protoboard.html | Color propio | sí | sí | sí | sí |
| protoboard.html | Noche azul | sí | sí | sí | sí |
| protoboard.html | Medianoche | sí | sí | sí | sí |
| protoboard.html | Neón | sí | sí | sí | sí |
| protoboard.html | Placa | sí | sí | sí | sí |
| protoboard.html | Papel | sí | sí | sí | sí |
| protoboard.html | Sepia | sí | sí | **no** | sí |
| protoboard.html | Cada tema trae su color. Para elegir el tuyo, «Color propio». | sí | sí | sí | sí |
| protoboard.html | Temas secretos | sí | sí | sí | sí |
| protoboard.html | WorkBuddy | **no** | **no** | — | sí |
| protoboard.html | DeepSeek | **no** | **no** | — | sí |
| protoboard.html | Claude | **no** | **no** | — | sí |
| protoboard.html | Japón | sí | sí | sí | sí |
| protoboard.html | Fondo | sí | sí | sí | sí |
| protoboard.html | Oscuro | sí | sí | sí | sí |
| protoboard.html | Claro | sí | sí | sí | sí |
| protoboard.html | Color | sí | sí | **no** | sí |
| protoboard.html | Un fondo neutro con el color que elijas. Al elegir un tema, se usa el del tema. | sí | sí | sí | sí |
| protoboard.html | Animación del fondo | sí | sí | sí | sí |
| protoboard.html | Sólido | sí | sí | sí | sí |
| protoboard.html | Interactivo | sí | sí | sí | sí |
| protoboard.html | Del tema | sí | sí | sí | sí |
| protoboard.html | Corriente | sí | sí | sí | sí |
| protoboard.html | Señal | sí | sí | sí | sí |
| protoboard.html | Binario | sí | sí | sí | sí |
| protoboard.html | Nodos | sí | sí | sí | sí |
| protoboard.html | Ondas | sí | sí | sí | sí |
| protoboard.html | Idioma | sí | sí | sí | sí |
| protoboard.html | English | **no** | **no** | — | sí |
| protoboard.html | Español | **no** | **no** | — | sí |
| protoboard.html | 日本語 | **no** | **no** | — | sí |
| protoboard.html | Cómo usar breadwire | sí | sí | sí | sí |
| protoboard.html | Abre un ejemplo o dibuja el tuyo | sí | sí | sí | sí |
| protoboard.html | En el esquema, usa el menú Archivo para cargar un ejemplo (LED, medidor de desfase, divisor) o coloca componentes desde la paleta de la derecha. | sí | sí | sí | sí |
| protoboard.html | Lee el montaje | sí | sí | sí | sí |
| protoboard.html | El traductor coloca y cablea solo: la placa muestra los componentes, los rieles y los cables. Arrastra las fuentes para reubicarlas y pulsa un cable o un componente para aislar su red. | sí | sí | sí | sí |
| protoboard.html | Sigue la guía de montaje | sí | sí | sí | sí |
| protoboard.html | La barra inferior te lleva paso a paso, componente a componente y cable a cable, revelando solo lo que ya está montado. Usa ← y → para avanzar. | sí | sí | sí | sí |
| protoboard.html | Ajusta el tablero | sí | sí | sí | sí |
| protoboard.html | Elige cuántas placas y de qué tamaño con los menús de la barra, y regula la densidad y los rieles. «Fijar» congela el circuito para que no se toque por accidente. | sí | sí | sí | sí |
| protoboard.html | Mueve la vista sin perderte | sí | sí | sí | sí |
| protoboard.html | Botón central, botón derecho, la tecla H o doble clic en el fondo para desplazarte. Rueda del ratón o las lupas para el zoom, y el recuadro para acercarte a una zona. | sí | sí | sí | sí |
| protoboard.html | Guarda o comparte | sí | sí | sí | sí |
| protoboard.html | Exporta el esquema en JSON desde el menú Archivo e impórtalo en otro equipo. Todo se guarda en el navegador y las vistas 2D y 3D se sincronizan solas. | sí | sí | sí | sí |
| protoboard.html | Ver el tutorial | sí | sí | sí | sí |
| protoboard.html | Abrir en ventana | sí | sí | sí | sí |
| protoboard.html | Manual completo | sí | sí | sí | sí |
| protoboard.html | Versiones | sí | sí | sí | sí |
| protoboard.html | Guardar versión | sí | sí | sí | sí |
| protoboard.html | Una foto del proyecto, en este navegador. No necesita cuenta. | sí | sí | sí | sí |
| protoboard.html | Todavía no hay ninguna versión guardada. | sí | sí | sí | sí |
| protoboard.html | Estándar | sí | sí | sí | sí |
| protoboard.html | 830 pts | **no** | **no** | — | sí |
| protoboard.html | Mini | sí | sí | **no** | sí |
| protoboard.html | 170 pts | **no** | **no** | — | sí |
| protoboard.html | Proyectos micro y chips aislados | sí | sí | sí | sí |
| protoboard.html | Mediana | sí | sí | sí | sí |
| protoboard.html | 400 pts | **no** | **no** | — | sí |
| protoboard.html | 30 filas (1–30) y letras a–j | sí | sí | sí | sí |
| protoboard.html | La placa de siempre, 63 columnas | sí | sí | sí | sí |
| protoboard.html | Grande | sí | sí | sí | sí |
| protoboard.html | 1660+ pts | **no** | **no** | — | sí |
| protoboard.html | Dos placas de 830 unidas | sí | sí | sí | sí |
| protoboard.html | Personalizada | sí | sí | sí | sí |
| protoboard.html | Abre el submenú para escribir las columnas | sí | sí | sí | sí |
| protoboard.html | Tamaño | sí | sí | sí | sí |
| protoboard.html | Cols | **no** | **no** | — | sí |
| protoboard.html | 63 columnas · entre 5 y 150 | **no** | **no** | — | sí |
| protoboard.html | Nº de placas | sí | sí | sí | sí |
| protoboard.html | Rieles de alimentación | sí | sí | sí | sí |
| protoboard.html | Montaje | sí | sí | sí | sí |
| protoboard.html | Compacto | sí | sí | sí | sí |
| protoboard.html | Espaciado | sí | sí | sí | sí |
| protoboard.html | Más fácil de montar | sí | sí | sí | sí |
| protoboard.html | Guía de montaje | sí | sí | sí | sí |
| protoboard.html | Sólo conexiones | sí | sí | sí | sí |
| protoboard.html | Editar | sí | sí | sí | sí |
| protoboard.html | Recolocar fuentes | sí | sí | sí | sí |
| protoboard.html | Fijar | sí | sí | sí | sí |
| protoboard.html | Esquema | sí | sí | sí | sí |
| protoboard.html | 2D | sí | sí | **no** | sí |
| protoboard.html | 3D | sí | sí | **no** | sí |
| protoboard.html | La protoboard está vacía | sí | sí | sí | sí |
| protoboard.html | Dibuja algo en el | sí | sí | sí | sí |
| protoboard.html | para ver la traducción | sí | sí | sí | sí |
| protoboard.html | Ver un ejemplo montado | sí | sí | sí | sí |
| protoboard.html | Ir al esquema | sí | sí | sí | sí |
| protoboard.html | Paso 0 de 0 | sí | sí | sí | sí |
| protoboard.html | columnas · tablero vacío. | sí | sí | sí | sí |
| protoboard.html | Clic aísla · H mueve · Rueda acerca | sí | sí | sí | sí |
| protoboard.html | Ir a la pantalla de inicio | sí | sí | sí | sí |
| protoboard.html | Cerrar | sí | sí | sí | sí |
| protoboard.html | Cómo elegir | sí | sí | sí | sí |
| protoboard.html | Azul plano y amarillo | sí | sí | sí | sí |
| protoboard.html | Noche profunda y azul hielo | sí | sí | sí | sí |
| protoboard.html | Negro total y violeta | sí | sí | sí | sí |
| protoboard.html | Alto contraste, verde eléctrico | sí | sí | sí | sí |
| protoboard.html | Máscara verde y cobre dorado | sí | sí | sí | sí |
| protoboard.html | Papel blanco y tinta roja | sí | sí | sí | sí |
| protoboard.html | Papel viejo y cobre | sí | sí | sí | sí |
| protoboard.html | Blanco limpio y verde menta | sí | sí | sí | sí |
| protoboard.html | Azul ballena sobre blanco | sí | sí | sí | sí |
| protoboard.html | Marfil y arcilla, con serifa | sí | sí | sí | sí |
| protoboard.html | Tinta sumi, bermellón y sakura | sí | sí | sí | sí |
| protoboard.html | Saturación y brillo | sí | sí | sí | sí |
| protoboard.html | Tono | sí | sí | sí | sí |
| protoboard.html | Código de color | sí | sí | sí | sí |
| protoboard.html | Colores rápidos | sí | sí | sí | sí |
| protoboard.html | #FFC83D | **no** | **no** | — | sí |
| protoboard.html | Acento #FFC83D | sí | sí | sí | sí |
| protoboard.html | #FF6B35 | **no** | **no** | — | sí |
| protoboard.html | Acento #FF6B35 | sí | sí | sí | sí |
| protoboard.html | #E63946 | **no** | **no** | — | sí |
| protoboard.html | Acento #E63946 | sí | sí | sí | sí |
| protoboard.html | #F72585 | **no** | **no** | — | sí |
| protoboard.html | Acento #F72585 | sí | sí | sí | sí |
| protoboard.html | #7209B7 | **no** | **no** | — | sí |
| protoboard.html | Acento #7209B7 | sí | sí | sí | sí |
| protoboard.html | #4361EE | **no** | **no** | — | sí |
| protoboard.html | Acento #4361EE | sí | sí | sí | sí |
| protoboard.html | #4CC9F0 | **no** | **no** | — | sí |
| protoboard.html | Acento #4CC9F0 | sí | sí | sí | sí |
| protoboard.html | #2A9D8F | **no** | **no** | — | sí |
| protoboard.html | Acento #2A9D8F | sí | sí | sí | sí |
| protoboard.html | #52B788 | **no** | **no** | — | sí |
| protoboard.html | Acento #52B788 | sí | sí | sí | sí |
| protoboard.html | #94A3B8 | **no** | **no** | — | sí |
| protoboard.html | Acento #94A3B8 | sí | sí | sí | sí |
| protoboard.html | Estilo del fondo | sí | sí | sí | sí |
| protoboard.html | Protoboard | sí | sí | sí | sí |
| protoboard.html | Elegir el tamaño de la protoboard (puntos disponibles). «Personalizada» te deja escribir las columnas a mano. | sí | sí | sí | sí |
| protoboard.html | Tamaño de la protoboard | sí | sí | sí | sí |
| protoboard.html | Una columna menos | sí | sí | sí | sí |
| protoboard.html | Columnas de la protoboard personalizada | sí | sí | sí | sí |
| protoboard.html | Una columna más | sí | sí | sí | sí |
| protoboard.html | Número de protoboards (filas × columnas) | sí | sí | sí | sí |
| protoboard.html | 1 × 3 protoboards | **no** | **no** | — | sí |
| protoboard.html | 2 × 3 protoboards | **no** | **no** | — | sí |
| protoboard.html | 3 × 3 protoboards | **no** | **no** | — | sí |
| protoboard.html | 1 × 2 protoboards | **no** | **no** | — | sí |
| protoboard.html | 2 × 2 protoboards | **no** | **no** | — | sí |
| protoboard.html | 3 × 2 protoboards | **no** | **no** | — | sí |
| protoboard.html | 1 × 1 protoboards | **no** | **no** | — | sí |
| protoboard.html | 2 × 1 protoboards | **no** | **no** | — | sí |
| protoboard.html | 3 × 1 protoboards | **no** | **no** | — | sí |
| protoboard.html | Mostrar las dos regletas de alimentación (＋ y −) arriba y abajo de cada placa | sí | sí | sí | sí |
| protoboard.html | Cuánto se separan las piezas en la placa | sí | sí | sí | sí |
| protoboard.html | Compacto: menos placa · Espaciado: más aire entre piezas | sí | sí | sí | sí |
| protoboard.html | Compacto o espaciado | sí | sí | sí | sí |
| protoboard.html | Montaje más fácil: prueba varias formas de colocar las piezas y se queda con la de menos cables, más cortos y sin solapes. Desmarcado, el montaje clásico. | sí | sí | sí | sí |
| protoboard.html | Ver el montaje paso a paso (G) | sí | sí | sí | sí |
| protoboard.html | Ocultar la placa y ver cada red como una línea de un color con sus patas (C) | sí | sí | sí | sí |
| protoboard.html | Recolocar las fuentes y fijar el circuito | sí | sí | sí | sí |
| protoboard.html | Volver a la posición automática de las fuentes (F) | sí | sí | sí | sí |
| protoboard.html | Fijar el circuito: bloquea el esquema y el montaje hasta volver a pulsarlo (L) | sí | sí | sí | sí |
| protoboard.html | Pasos | sí | sí | sí | sí |
| protoboard.html | Protoboard 3D | sí | sí | sí | sí |
| protoboard.html | Cerrar aviso | sí | sí | sí | sí |
| protoboard.html | Protoboard vista desde arriba | sí | sí | sí | sí |
| protoboard.html | Zoom | sí | sí | **no** | sí |
| protoboard.html | Acercar (rueda del ratón arriba) | sí | sí | sí | sí |
| protoboard.html | Acercar | sí | sí | sí | sí |
| protoboard.html | Alejar (rueda del ratón abajo) | sí | sí | sí | sí |
| protoboard.html | Alejar | sí | sí | sí | sí |
| protoboard.html | Ajustar la protoboard a la ventana (Ctrl+0) | sí | sí | sí | sí |
| protoboard.html | Ajustar la protoboard a la ventana | sí | sí | sí | sí |
| protoboard.html | Zoom a una zona: pulsa y arrastra un recuadro sobre la protoboard | sí | sí | sí | sí |
| protoboard.html | Zoom a una zona | sí | sí | sí | sí |
| protoboard.html | Guía de montaje paso a paso | sí | sí | sí | sí |
| protoboard.html | Primer paso | sí | sí | sí | sí |
| protoboard.html | Paso anterior | sí | sí | sí | sí |
| protoboard.html | Paso siguiente | sí | sí | sí | sí |
| protoboard.html | Último paso | sí | sí | sí | sí |
| protoboard.html | Salir de la guía | sí | sí | sí | sí |
| protoboard.html | Clic en un cable, una fuente o un componente para aislarlo · H, botón central o doble clic en el fondo para mover la vista · Rueda para zoom · Arrastra las fuentes (sin límite) | sí | sí | sí | sí |
| protoboard.html | Ocultar esta barra de información | sí | sí | sí | sí |
| protoboard3d.html | Configuración | sí | sí | sí | sí |
| protoboard3d.html | Tema | sí | sí | sí | sí |
| protoboard3d.html | Temas | sí | sí | sí | sí |
| protoboard3d.html | Color propio | sí | sí | sí | sí |
| protoboard3d.html | Noche azul | sí | sí | sí | sí |
| protoboard3d.html | Medianoche | sí | sí | sí | sí |
| protoboard3d.html | Neón | sí | sí | sí | sí |
| protoboard3d.html | Placa | sí | sí | sí | sí |
| protoboard3d.html | Papel | sí | sí | sí | sí |
| protoboard3d.html | Sepia | sí | sí | **no** | sí |
| protoboard3d.html | Cada tema trae su color. Para elegir el tuyo, «Color propio». | sí | sí | sí | sí |
| protoboard3d.html | Temas secretos | sí | sí | sí | sí |
| protoboard3d.html | WorkBuddy | **no** | **no** | — | sí |
| protoboard3d.html | DeepSeek | **no** | **no** | — | sí |
| protoboard3d.html | Claude | **no** | **no** | — | sí |
| protoboard3d.html | Japón | sí | sí | sí | sí |
| protoboard3d.html | Fondo | sí | sí | sí | sí |
| protoboard3d.html | Oscuro | sí | sí | sí | sí |
| protoboard3d.html | Claro | sí | sí | sí | sí |
| protoboard3d.html | Color | sí | sí | **no** | sí |
| protoboard3d.html | Un fondo neutro con el color que elijas. Al elegir un tema, se usa el del tema. | sí | sí | sí | sí |
| protoboard3d.html | Animación del fondo | sí | sí | sí | sí |
| protoboard3d.html | Sólido | sí | sí | sí | sí |
| protoboard3d.html | Interactivo | sí | sí | sí | sí |
| protoboard3d.html | Del tema | sí | sí | sí | sí |
| protoboard3d.html | Corriente | sí | sí | sí | sí |
| protoboard3d.html | Señal | sí | sí | sí | sí |
| protoboard3d.html | Binario | sí | sí | sí | sí |
| protoboard3d.html | Nodos | sí | sí | sí | sí |
| protoboard3d.html | Ondas | sí | sí | sí | sí |
| protoboard3d.html | Idioma | sí | sí | sí | sí |
| protoboard3d.html | English | **no** | **no** | — | sí |
| protoboard3d.html | Español | **no** | **no** | — | sí |
| protoboard3d.html | 日本語 | **no** | **no** | — | sí |
| protoboard3d.html | Cómo usar breadwire | sí | sí | sí | sí |
| protoboard3d.html | Abre un ejemplo o dibuja el tuyo | sí | sí | sí | sí |
| protoboard3d.html | En el esquema, usa el menú Archivo para cargar un ejemplo (LED, medidor de desfase, divisor) o coloca componentes desde la paleta de la derecha. | sí | sí | sí | sí |
| protoboard3d.html | Lee el montaje | sí | sí | sí | sí |
| protoboard3d.html | El traductor coloca y cablea solo: la placa muestra los componentes, los rieles y los cables. Arrastra las fuentes para reubicarlas y pulsa un cable o un componente para aislar su red. | sí | sí | sí | sí |
| protoboard3d.html | Sigue la guía de montaje | sí | sí | sí | sí |
| protoboard3d.html | La barra inferior te lleva paso a paso, componente a componente y cable a cable, revelando solo lo que ya está montado. Usa ← y → para avanzar. | sí | sí | sí | sí |
| protoboard3d.html | Ajusta el tablero | sí | sí | sí | sí |
| protoboard3d.html | Elige cuántas placas y de qué tamaño con los menús de la barra, y regula la densidad y los rieles. «Fijar» congela el circuito para que no se toque por accidente. | sí | sí | sí | sí |
| protoboard3d.html | Mueve la vista sin perderte | sí | sí | sí | sí |
| protoboard3d.html | Botón central, botón derecho, la tecla H o doble clic en el fondo para desplazarte. Rueda del ratón o las lupas para el zoom, y el recuadro para acercarte a una zona. | sí | sí | sí | sí |
| protoboard3d.html | Guarda o comparte | sí | sí | sí | sí |
| protoboard3d.html | Exporta el esquema en JSON desde el menú Archivo e impórtalo en otro equipo. Todo se guarda en el navegador y las vistas 2D y 3D se sincronizan solas. | sí | sí | sí | sí |
| protoboard3d.html | Ver el tutorial | sí | sí | sí | sí |
| protoboard3d.html | Abrir en ventana | sí | sí | sí | sí |
| protoboard3d.html | Manual completo | sí | sí | sí | sí |
| protoboard3d.html | Versiones | sí | sí | sí | sí |
| protoboard3d.html | Guardar versión | sí | sí | sí | sí |
| protoboard3d.html | Una foto del proyecto, en este navegador. No necesita cuenta. | sí | sí | sí | sí |
| protoboard3d.html | Todavía no hay ninguna versión guardada. | sí | sí | sí | sí |
| protoboard3d.html | Estándar | sí | sí | sí | sí |
| protoboard3d.html | 830 pts | **no** | **no** | — | sí |
| protoboard3d.html | Mini | sí | sí | **no** | sí |
| protoboard3d.html | 170 pts | **no** | **no** | — | sí |
| protoboard3d.html | Proyectos micro y chips aislados | sí | sí | sí | sí |
| protoboard3d.html | Mediana | sí | sí | sí | sí |
| protoboard3d.html | 400 pts | **no** | **no** | — | sí |
| protoboard3d.html | 30 filas (1–30) y letras a–j | sí | sí | sí | sí |
| protoboard3d.html | La placa de siempre, 63 columnas | sí | sí | sí | sí |
| protoboard3d.html | Grande | sí | sí | sí | sí |
| protoboard3d.html | 1660+ pts | **no** | **no** | — | sí |
| protoboard3d.html | Dos placas de 830 unidas | sí | sí | sí | sí |
| protoboard3d.html | Personalizada | sí | sí | sí | sí |
| protoboard3d.html | Abre el submenú para escribir las columnas | sí | sí | sí | sí |
| protoboard3d.html | Tamaño | sí | sí | sí | sí |
| protoboard3d.html | Cols | **no** | **no** | — | sí |
| protoboard3d.html | 63 columnas · entre 5 y 150 | **no** | **no** | — | sí |
| protoboard3d.html | Nº de placas | sí | sí | sí | sí |
| protoboard3d.html | Rieles de alimentación | sí | sí | sí | sí |
| protoboard3d.html | Cables | sí | sí | **no** | sí |
| protoboard3d.html | Montaje | sí | sí | sí | sí |
| protoboard3d.html | Compacto | sí | sí | sí | sí |
| protoboard3d.html | Espaciado | sí | sí | sí | sí |
| protoboard3d.html | Más fácil de montar | sí | sí | sí | sí |
| protoboard3d.html | Guía de montaje | sí | sí | sí | sí |
| protoboard3d.html | Editar | sí | sí | sí | sí |
| protoboard3d.html | Recolocar fuentes | sí | sí | sí | sí |
| protoboard3d.html | Capturar imagen | sí | sí | sí | sí |
| protoboard3d.html | Fijar | sí | sí | sí | sí |
| protoboard3d.html | Esquema | sí | sí | sí | sí |
| protoboard3d.html | 2D | sí | sí | **no** | sí |
| protoboard3d.html | 3D | sí | sí | **no** | sí |
| protoboard3d.html | La protoboard 3D está vacía | sí | sí | sí | sí |
| protoboard3d.html | Dibuja algo en el | sí | sí | sí | sí |
| protoboard3d.html | para ver la traducción en 3D | sí | sí | sí | sí |
| protoboard3d.html | Ver un ejemplo montado | sí | sí | sí | sí |
| protoboard3d.html | Ir al esquema | sí | sí | sí | sí |
| protoboard3d.html | Paso 0 de 0 | sí | sí | sí | sí |
| protoboard3d.html | PDF | **no** | **no** | — | sí |
| protoboard3d.html | Ir a la pantalla de inicio | sí | sí | sí | sí |
| protoboard3d.html | Cerrar | sí | sí | sí | sí |
| protoboard3d.html | Cómo elegir | sí | sí | sí | sí |
| protoboard3d.html | Azul plano y amarillo | sí | sí | sí | sí |
| protoboard3d.html | Noche profunda y azul hielo | sí | sí | sí | sí |
| protoboard3d.html | Negro total y violeta | sí | sí | sí | sí |
| protoboard3d.html | Alto contraste, verde eléctrico | sí | sí | sí | sí |
| protoboard3d.html | Máscara verde y cobre dorado | sí | sí | sí | sí |
| protoboard3d.html | Papel blanco y tinta roja | sí | sí | sí | sí |
| protoboard3d.html | Papel viejo y cobre | sí | sí | sí | sí |
| protoboard3d.html | Blanco limpio y verde menta | sí | sí | sí | sí |
| protoboard3d.html | Azul ballena sobre blanco | sí | sí | sí | sí |
| protoboard3d.html | Marfil y arcilla, con serifa | sí | sí | sí | sí |
| protoboard3d.html | Tinta sumi, bermellón y sakura | sí | sí | sí | sí |
| protoboard3d.html | Saturación y brillo | sí | sí | sí | sí |
| protoboard3d.html | Tono | sí | sí | sí | sí |
| protoboard3d.html | Código de color | sí | sí | sí | sí |
| protoboard3d.html | Colores rápidos | sí | sí | sí | sí |
| protoboard3d.html | #FFC83D | **no** | **no** | — | sí |
| protoboard3d.html | Acento #FFC83D | sí | sí | sí | sí |
| protoboard3d.html | #FF6B35 | **no** | **no** | — | sí |
| protoboard3d.html | Acento #FF6B35 | sí | sí | sí | sí |
| protoboard3d.html | #E63946 | **no** | **no** | — | sí |
| protoboard3d.html | Acento #E63946 | sí | sí | sí | sí |
| protoboard3d.html | #F72585 | **no** | **no** | — | sí |
| protoboard3d.html | Acento #F72585 | sí | sí | sí | sí |
| protoboard3d.html | #7209B7 | **no** | **no** | — | sí |
| protoboard3d.html | Acento #7209B7 | sí | sí | sí | sí |
| protoboard3d.html | #4361EE | **no** | **no** | — | sí |
| protoboard3d.html | Acento #4361EE | sí | sí | sí | sí |
| protoboard3d.html | #4CC9F0 | **no** | **no** | — | sí |
| protoboard3d.html | Acento #4CC9F0 | sí | sí | sí | sí |
| protoboard3d.html | #2A9D8F | **no** | **no** | — | sí |
| protoboard3d.html | Acento #2A9D8F | sí | sí | sí | sí |
| protoboard3d.html | #52B788 | **no** | **no** | — | sí |
| protoboard3d.html | Acento #52B788 | sí | sí | sí | sí |
| protoboard3d.html | #94A3B8 | **no** | **no** | — | sí |
| protoboard3d.html | Acento #94A3B8 | sí | sí | sí | sí |
| protoboard3d.html | Estilo del fondo | sí | sí | sí | sí |
| protoboard3d.html | Elegir el tamaño de la protoboard (puntos disponibles). «Personalizada» te deja escribir las columnas a mano. | sí | sí | sí | sí |
| protoboard3d.html | Tamaño de la protoboard | sí | sí | sí | sí |
| protoboard3d.html | Una columna menos | sí | sí | sí | sí |
| protoboard3d.html | Columnas de la protoboard personalizada | sí | sí | sí | sí |
| protoboard3d.html | Una columna más | sí | sí | sí | sí |
| protoboard3d.html | Número de protoboards (filas × columnas) | sí | sí | sí | sí |
| protoboard3d.html | 1 × 3 protoboards | **no** | **no** | — | sí |
| protoboard3d.html | 2 × 3 protoboards | **no** | **no** | — | sí |
| protoboard3d.html | 3 × 3 protoboards | **no** | **no** | — | sí |
| protoboard3d.html | 1 × 2 protoboards | **no** | **no** | — | sí |
| protoboard3d.html | 2 × 2 protoboards | **no** | **no** | — | sí |
| protoboard3d.html | 3 × 2 protoboards | **no** | **no** | — | sí |
| protoboard3d.html | 1 × 1 protoboards | **no** | **no** | — | sí |
| protoboard3d.html | 2 × 1 protoboards | **no** | **no** | — | sí |
| protoboard3d.html | 3 × 1 protoboards | **no** | **no** | — | sí |
| protoboard3d.html | Mostrar las dos regletas de alimentación (＋ y −) arriba y abajo de cada placa | sí | sí | sí | sí |
| protoboard3d.html | Dibujar los cables del montaje en 3D. Apagado se ven las piezas y la placa, sin cables | sí | sí | sí | sí |
| protoboard3d.html | Cuánto se separan las piezas en la placa | sí | sí | sí | sí |
| protoboard3d.html | Compacto: menos placa · Espaciado: más aire entre piezas | sí | sí | sí | sí |
| protoboard3d.html | Compacto o espaciado | sí | sí | sí | sí |
| protoboard3d.html | Montaje más fácil: prueba varias formas de colocar las piezas y se queda con la de menos cables, más cortos y sin solapes. Desmarcado, el montaje clásico. | sí | sí | sí | sí |
| protoboard3d.html | Ver el montaje paso a paso (G) | sí | sí | sí | sí |
| protoboard3d.html | Ver por dónde va la corriente: los puntos corren con la corriente de cada cable (C) | sí | sí | sí | sí |
| protoboard3d.html | Recolocar las fuentes y fijar el circuito | sí | sí | sí | sí |
| protoboard3d.html | Volver a la posición automática de las fuentes (F) | sí | sí | sí | sí |
| protoboard3d.html | Guardar una imagen del montaje en 3D, sin fondo ni barras | sí | sí | sí | sí |
| protoboard3d.html | Fijar el circuito: bloquea el esquema y el montaje hasta volver a pulsarlo (L) | sí | sí | sí | sí |
| protoboard3d.html | Pasos | sí | sí | sí | sí |
| protoboard3d.html | Protoboard | sí | sí | sí | sí |
| protoboard3d.html | Protoboard 3D | sí | sí | sí | sí |
| protoboard3d.html | Cerrar aviso | sí | sí | sí | sí |
| protoboard3d.html | Zoom | sí | sí | **no** | sí |
| protoboard3d.html | Acercar (rueda del ratón arriba) | sí | sí | sí | sí |
| protoboard3d.html | Acercar | sí | sí | sí | sí |
| protoboard3d.html | Alejar (rueda del ratón abajo) | sí | sí | sí | sí |
| protoboard3d.html | Alejar | sí | sí | sí | sí |
| protoboard3d.html | Ajustar y centrar la vista | sí | sí | sí | sí |
| protoboard3d.html | Zoom a una zona: pulsa y arrastra un recuadro sobre la protoboard | sí | sí | sí | sí |
| protoboard3d.html | Zoom a una zona | sí | sí | sí | sí |
| protoboard3d.html | Guía de montaje paso a paso | sí | sí | sí | sí |
| protoboard3d.html | Primer paso | sí | sí | sí | sí |
| protoboard3d.html | Paso anterior | sí | sí | sí | sí |
| protoboard3d.html | Paso siguiente | sí | sí | sí | sí |
| protoboard3d.html | Último paso | sí | sí | sí | sí |
| protoboard3d.html | Guardar la guía en PDF, una página por paso | sí | sí | sí | sí |
| protoboard3d.html | Salir de la guía | sí | sí | sí | sí |
| simulador.html | Configuración | sí | sí | sí | sí |
| simulador.html | Tema | sí | sí | sí | sí |
| simulador.html | Temas | sí | sí | sí | sí |
| simulador.html | Color propio | sí | sí | sí | sí |
| simulador.html | Noche azul | sí | sí | sí | sí |
| simulador.html | Medianoche | sí | sí | sí | sí |
| simulador.html | Neón | sí | sí | sí | sí |
| simulador.html | Placa | sí | sí | sí | sí |
| simulador.html | Papel | sí | sí | sí | sí |
| simulador.html | Sepia | sí | sí | **no** | sí |
| simulador.html | Cada tema trae su color. Para elegir el tuyo, «Color propio». | sí | sí | sí | sí |
| simulador.html | Temas secretos | sí | sí | sí | sí |
| simulador.html | WorkBuddy | **no** | **no** | — | sí |
| simulador.html | DeepSeek | **no** | **no** | — | sí |
| simulador.html | Claude | **no** | **no** | — | sí |
| simulador.html | Japón | sí | sí | sí | sí |
| simulador.html | Fondo | sí | sí | sí | sí |
| simulador.html | Oscuro | sí | sí | sí | sí |
| simulador.html | Claro | sí | sí | sí | sí |
| simulador.html | Color | sí | sí | **no** | sí |
| simulador.html | Un fondo neutro con el color que elijas. Al elegir un tema, se usa el del tema. | sí | sí | sí | sí |
| simulador.html | Animación del fondo | sí | sí | sí | sí |
| simulador.html | Sólido | sí | sí | sí | sí |
| simulador.html | Interactivo | sí | sí | sí | sí |
| simulador.html | Del tema | sí | sí | sí | sí |
| simulador.html | Corriente | sí | sí | sí | sí |
| simulador.html | Señal | sí | sí | sí | sí |
| simulador.html | Binario | sí | sí | sí | sí |
| simulador.html | Nodos | sí | sí | sí | sí |
| simulador.html | Ondas | sí | sí | sí | sí |
| simulador.html | Idioma | sí | sí | sí | sí |
| simulador.html | English | **no** | **no** | — | sí |
| simulador.html | Español | **no** | **no** | — | sí |
| simulador.html | 日本語 | **no** | **no** | — | sí |
| simulador.html | Asistente | sí | sí | sí | sí |
| simulador.html | Ctrl K | **no** | **no** | — | sí |
| simulador.html | Versiones | sí | sí | sí | sí |
| simulador.html | Guardar versión | sí | sí | sí | sí |
| simulador.html | Una foto del proyecto, en este navegador. No necesita cuenta. | sí | sí | sí | sí |
| simulador.html | Todavía no hay ninguna versión guardada. | sí | sí | sí | sí |
| simulador.html | Esquemático | sí | sí | sí | sí |
| simulador.html | 2D | sí | sí | **no** | sí |
| simulador.html | 3D | sí | sí | **no** | sí |
| simulador.html | Seleccionar | sí | sí | sí | sí |
| simulador.html | Cable | sí | sí | sí | sí |
| simulador.html | Rotar | sí | sí | sí | sí |
| simulador.html | Borrar | sí | sí | sí | sí |
| simulador.html | Supr | sí | sí | sí | sí |
| simulador.html | Limpiar | sí | sí | sí | sí |
| simulador.html | Medidas | sí | sí | sí | sí |
| simulador.html | Simular | sí | sí | sí | sí |
| simulador.html | Osciloscopio | sí | sí | sí | sí |
| simulador.html | Exportar | sí | sí | sí | sí |
| simulador.html | Ejemplo | sí | sí | sí | sí |
| simulador.html | LED con resistencia | sí | sí | sí | sí |
| simulador.html | Divisor de tensión | sí | sí | sí | sí |
| simulador.html | Dos LED en paralelo | sí | sí | sí | sí |
| simulador.html | Diodo en directa | sí | sí | sí | sí |
| simulador.html | Serie y paralelo | sí | sí | sí | sí |
| simulador.html | Carga de un condensador (RC) | sí | sí | sí | sí |
| simulador.html | Filtro RC paso bajo | sí | sí | sí | sí |
| simulador.html | Rectificador de media onda | sí | sí | sí | sí |
| simulador.html | Insertar | sí | sí | sí | sí |
| simulador.html | Fuentes | sí | sí | sí | sí |
| simulador.html | Pila / fuente | sí | sí | sí | sí |
| simulador.html | Tensión continua | sí | sí | sí | sí |
| simulador.html | Fuente de corriente | sí | sí | sí | sí |
| simulador.html | Corriente fija | sí | sí | sí | sí |
| simulador.html | Generador de funciones | sí | sí | sí | sí |
| simulador.html | Seno, cuadrada o triangular | sí | sí | sí | sí |
| simulador.html | Pasivos | sí | sí | sí | sí |
| simulador.html | Resistencia | sí | sí | sí | sí |
| simulador.html | Ley de Ohm | sí | sí | sí | sí |
| simulador.html | Condensador | sí | sí | sí | sí |
| simulador.html | Se carga y se descarga | sí | sí | sí | sí |
| simulador.html | Bobina | sí | sí | sí | sí |
| simulador.html | Se opone a los cambios de corriente | sí | sí | sí | sí |
| simulador.html | Semiconductores | sí | sí | sí | sí |
| simulador.html | Diodo | sí | sí | sí | sí |
| simulador.html | 0,7 V en directa | sí | sí | sí | sí |
| simulador.html | LED | sí | sí | **no** | sí |
| simulador.html | Se enciende con la corriente | sí | sí | sí | sí |
| simulador.html | Integrados | sí | sí | sí | sí |
| simulador.html | Temporizador 555 | sí | sí | sí | sí |
| simulador.html | Onda cuadrada con R1, R2 y C | sí | sí | sí | sí |
| simulador.html | Conexión | sí | sí | sí | sí |
| simulador.html | Interruptor | sí | sí | sí | sí |
| simulador.html | Doble clic para abrir/cerrar | sí | sí | sí | sí |
| simulador.html | Tierra | sí | sí | sí | sí |
| simulador.html | Nodo de referencia (0 V) | sí | sí | sí | sí |
| simulador.html | Instrumentos | sí | sí | sí | sí |
| simulador.html | Polímetro | sí | sí | sí | sí |
| simulador.html | Mide tensión, corriente o resistencia | sí | sí | sí | sí |
| simulador.html | GND | sí | sí | **no** | sí |
| simulador.html | -7.41 mA | **no** | **no** | — | sí |
| simulador.html | 7.41 V · 7.41 mA | **no** | **no** | — | sí |
| simulador.html | 1.59 V · 7.41 mA | **no** | **no** | — | sí |
| simulador.html | Componente | sí | sí | sí | sí |
| simulador.html | Selecciona un componente para ver y cambiar sus valores. | sí | sí | sí | sí |
| simulador.html | Resuelto en 6 iteraciones · 3 nodos | sí | sí | sí | sí |
| simulador.html | Insertar en otra web | sí | sí | sí | sí |
| simulador.html | Pega este código en tu blog, aula virtual o presentación. Quien lo vea puede moverlo y medir, pero nada se guarda en su navegador. | sí | sí | sí | sí |
| simulador.html | Copiar | sí | sí | sí | sí |
| simulador.html | Cerrar | sí | sí | sí | sí |
| simulador.html | Ir a la pantalla de inicio | sí | sí | sí | sí |
| simulador.html | Cómo elegir | sí | sí | sí | sí |
| simulador.html | Azul plano y amarillo | sí | sí | sí | sí |
| simulador.html | Noche profunda y azul hielo | sí | sí | sí | sí |
| simulador.html | Negro total y violeta | sí | sí | sí | sí |
| simulador.html | Alto contraste, verde eléctrico | sí | sí | sí | sí |
| simulador.html | Máscara verde y cobre dorado | sí | sí | sí | sí |
| simulador.html | Papel blanco y tinta roja | sí | sí | sí | sí |
| simulador.html | Papel viejo y cobre | sí | sí | sí | sí |
| simulador.html | Blanco limpio y verde menta | sí | sí | sí | sí |
| simulador.html | Azul ballena sobre blanco | sí | sí | sí | sí |
| simulador.html | Marfil y arcilla, con serifa | sí | sí | sí | sí |
| simulador.html | Tinta sumi, bermellón y sakura | sí | sí | sí | sí |
| simulador.html | Saturación y brillo | sí | sí | sí | sí |
| simulador.html | Tono | sí | sí | sí | sí |
| simulador.html | Código de color | sí | sí | sí | sí |
| simulador.html | Colores rápidos | sí | sí | sí | sí |
| simulador.html | #FFC83D | **no** | **no** | — | sí |
| simulador.html | Acento #FFC83D | sí | sí | sí | sí |
| simulador.html | #FF6B35 | **no** | **no** | — | sí |
| simulador.html | Acento #FF6B35 | sí | sí | sí | sí |
| simulador.html | #E63946 | **no** | **no** | — | sí |
| simulador.html | Acento #E63946 | sí | sí | sí | sí |
| simulador.html | #F72585 | **no** | **no** | — | sí |
| simulador.html | Acento #F72585 | sí | sí | sí | sí |
| simulador.html | #7209B7 | **no** | **no** | — | sí |
| simulador.html | Acento #7209B7 | sí | sí | sí | sí |
| simulador.html | #4361EE | **no** | **no** | — | sí |
| simulador.html | Acento #4361EE | sí | sí | sí | sí |
| simulador.html | #4CC9F0 | **no** | **no** | — | sí |
| simulador.html | Acento #4CC9F0 | sí | sí | sí | sí |
| simulador.html | #2A9D8F | **no** | **no** | — | sí |
| simulador.html | Acento #2A9D8F | sí | sí | sí | sí |
| simulador.html | #52B788 | **no** | **no** | — | sí |
| simulador.html | Acento #52B788 | sí | sí | sí | sí |
| simulador.html | #94A3B8 | **no** | **no** | — | sí |
| simulador.html | Acento #94A3B8 | sí | sí | sí | sí |
| simulador.html | Estilo del fondo | sí | sí | sí | sí |
| simulador.html | Describe un circuito y breadwire lo construye y lo comprueba | **no** | **no** | — | sí |
| simulador.html | Vista del circuito | sí | sí | sí | sí |
| simulador.html | Seleccionar y mover componentes | sí | sí | sí | sí |
| simulador.html | Tender un cable entre dos patas | sí | sí | sí | sí |
| simulador.html | Girar el componente seleccionado | sí | sí | sí | sí |
| simulador.html | Borrar lo seleccionado | sí | sí | sí | sí |
| simulador.html | Empezar un circuito vacío | sí | sí | sí | sí |
| simulador.html | Mostrar u ocultar las medidas sobre el dibujo | sí | sí | sí | sí |
| simulador.html | Ver la corriente moviéndose por los cables | sí | sí | sí | sí |
| simulador.html | Volver a resolver el circuito | sí | sí | sí | sí |
| simulador.html | Ver las tensiones en el tiempo con dos canales | sí | sí | sí | sí |
| simulador.html | Esquema, montaje y medidas, por separado o en una hoja | sí | sí | sí | sí |
| simulador.html | Circuito de ejemplo | sí | sí | sí | sí |
| simulador.html | Código para insertar este ejemplo en otra web | sí | sí | sí | sí |
| simulador.html | Paleta de componentes | sí | sí | sí | sí |
| simulador.html | Esquemático del circuito | sí | sí | sí | sí |
| simulador.html | Vista 2D del montaje | sí | sí | sí | sí |
| simulador.html | Código del iframe | sí | sí | sí | sí |
| digital.html | Configuración | sí | sí | sí | sí |
| digital.html | Tema | sí | sí | sí | sí |
| digital.html | Temas | sí | sí | sí | sí |
| digital.html | Color propio | sí | sí | sí | sí |
| digital.html | Noche azul | sí | sí | sí | sí |
| digital.html | Medianoche | sí | sí | sí | sí |
| digital.html | Neón | sí | sí | sí | sí |
| digital.html | Placa | sí | sí | sí | sí |
| digital.html | Papel | sí | sí | sí | sí |
| digital.html | Sepia | sí | sí | **no** | sí |
| digital.html | Cada tema trae su color. Para elegir el tuyo, «Color propio». | sí | sí | sí | sí |
| digital.html | Temas secretos | sí | sí | sí | sí |
| digital.html | WorkBuddy | **no** | **no** | — | sí |
| digital.html | DeepSeek | **no** | **no** | — | sí |
| digital.html | Claude | **no** | **no** | — | sí |
| digital.html | Japón | sí | sí | sí | sí |
| digital.html | Fondo | sí | sí | sí | sí |
| digital.html | Oscuro | sí | sí | sí | sí |
| digital.html | Claro | sí | sí | sí | sí |
| digital.html | Color | sí | sí | **no** | sí |
| digital.html | Un fondo neutro con el color que elijas. Al elegir un tema, se usa el del tema. | sí | sí | sí | sí |
| digital.html | Animación del fondo | sí | sí | sí | sí |
| digital.html | Sólido | sí | sí | sí | sí |
| digital.html | Interactivo | sí | sí | sí | sí |
| digital.html | Del tema | sí | sí | sí | sí |
| digital.html | Corriente | sí | sí | sí | sí |
| digital.html | Señal | sí | sí | sí | sí |
| digital.html | Binario | sí | sí | sí | sí |
| digital.html | Nodos | sí | sí | sí | sí |
| digital.html | Ondas | sí | sí | sí | sí |
| digital.html | Idioma | sí | sí | sí | sí |
| digital.html | English | **no** | **no** | — | sí |
| digital.html | Español | **no** | **no** | — | sí |
| digital.html | 日本語 | **no** | **no** | — | sí |
| digital.html | Cómo usar breadwire | sí | sí | sí | sí |
| digital.html | Empieza por la tabla de verdad | sí | sí | sí | sí |
| digital.html | Marca las salidas de cada fila y el circuito se genera solo. «Generar desde la tabla» lo rehace cuando cambies algo; el esquemático, el 2D y el 3D se actualizan a la vez. | sí | sí | sí | sí |
| digital.html | Elige cómo se construye | sí | sí | sí | sí |
| digital.html | «Implementación» rehace el esquemático de cuatro maneras: suma de productos, producto de sumas, sólo compuertas de dos entradas o sólo NAND. El panel de la derecha cuenta compuertas y cables, y la comprobación avisa si el circuito deja de coincidir con la tabla fila por fila. | sí | sí | sí | sí |
| digital.html | Elige el integrado | sí | sí | sí | sí |
| digital.html | La paleta agrupa los 88 integrados por familias, más los complementos (búferes, compuertas conmutadas y XNOR) y la PLA. Pulsa uno y se coloca en la placa; también puedes añadirlo desde el desplegable de la barra. | sí | sí | sí | sí |
| digital.html | Cablea pata con pata | sí | sí | sí | sí |
| digital.html | Pulsa una pata y luego otra para tender el cable. Pulsa un cable para seleccionarlo y Supr para quitarlo. Los cables se colorean por red, así que dos patas unidas comparten color. | sí | sí | sí | sí |
| digital.html | Mueve y ordena | sí | sí | sí | sí |
| digital.html | Arrastra un integrado para cambiarle la columna. «Ordenar» los reparte sin solaparse y, si no caben en una fila, la placa crece hacia abajo en matrices. | sí | sí | sí | sí |
| digital.html | Programa la PLA | sí | sí | sí | sí |
| digital.html | La PLA 4×8×4 se programa desde el panel: pulsa una celda de entrada para pasar de «no importa» a la letra y a la letra negada, y marca las salidas de cada término. Debajo verás la función que has escrito como suma de mintermos. | sí | sí | sí | sí |
| digital.html | Hazlo correr | sí | sí | sí | sí |
| digital.html | «Paso» conmuta los relojes una vez. «Simular» los hace correr y «Velocidad» marca el ritmo. Cada reloj tiene además su propia frecuencia en el panel, así que dos pueden ir a distinta velocidad. | sí | sí | sí | sí |
| digital.html | Guarda o comparte | sí | sí | sí | sí |
| digital.html | «Guardar» baja el circuito y el montaje a un archivo, y «Abrir» lo devuelve. Además se guarda solo en el navegador: al recargar sigue donde lo dejaste. | sí | sí | sí | sí |
| digital.html | Ver el tutorial | sí | sí | sí | sí |
| digital.html | Abrir en ventana | sí | sí | sí | sí |
| digital.html | Manual completo | sí | sí | sí | sí |
| digital.html | Versiones | sí | sí | sí | sí |
| digital.html | Guardar versión | sí | sí | sí | sí |
| digital.html | Una foto del proyecto, en este navegador. No necesita cuenta. | sí | sí | sí | sí |
| digital.html | Todavía no hay ninguna versión guardada. | sí | sí | sí | sí |
| digital.html | Asistente | sí | sí | sí | sí |
| digital.html | Ctrl K | **no** | **no** | — | sí |
| digital.html | Archivo | sí | sí | sí | sí |
| digital.html | Edición | sí | sí | sí | sí |
| digital.html | Proyecto | sí | sí | sí | sí |
| digital.html | Simular | sí | sí | sí | sí |
| digital.html | Ayuda | sí | sí | sí | sí |
| digital.html | Tabla de verdad | sí | sí | sí | sí |
| digital.html | Esquemático | sí | sí | sí | sí |
| digital.html | 2D | sí | sí | **no** | sí |
| digital.html | 3D | sí | sí | **no** | sí |
| digital.html | Arduino | sí | sí | **no** | sí |
| digital.html | Guardar | sí | sí | sí | sí |
| digital.html | Abrir | sí | sí | sí | sí |
| digital.html | Deshacer | sí | sí | sí | sí |
| digital.html | Rehacer | sí | sí | sí | sí |
| digital.html | Fijar | sí | sí | sí | sí |
| digital.html | Exportar | sí | sí | sí | sí |
| digital.html | Variables | sí | sí | **no** | sí |
| digital.html | 2 · A B | **no** | **no** | — | sí |
| digital.html | 3 · A B C | **no** | **no** | — | sí |
| digital.html | 4 · A B C D | **no** | **no** | — | sí |
| digital.html | 5 · A B C D E | **no** | **no** | — | sí |
| digital.html | 6 · A B C D E F | **no** | **no** | — | sí |
| digital.html | 7 · A B C D E F G | **no** | **no** | — | sí |
| digital.html | 8 · A B C D E F G H | **no** | **no** | — | sí |
| digital.html | 9 · A B C D E F G H I | **no** | **no** | — | sí |
| digital.html | Salidas | sí | sí | sí | sí |
| digital.html | Tabla | sí | sí | sí | sí |
| digital.html | Ecuación | sí | sí | sí | sí |
| digital.html | Ejemplo | sí | sí | sí | sí |
| digital.html | Mayoría de 3 | sí | sí | sí | sí |
| digital.html | Paridad impar de 3 | sí | sí | sí | sí |
| digital.html | Medio sumador (S y Cout) | sí | sí | sí | sí |
| digital.html | Número primo de 4 bits | sí | sí | sí | sí |
| digital.html | 7 segmentos · segmento a | sí | sí | sí | sí |
| digital.html | Empezar en blanco | sí | sí | sí | sí |
| digital.html | Todo 0 | sí | sí | sí | sí |
| digital.html | Todo 1 | sí | sí | sí | sí |
| digital.html | Invertir | sí | sí | sí | sí |
| digital.html | Generar circuito | sí | sí | sí | sí |
| digital.html | Borrar pieza | sí | sí | sí | sí |
| digital.html | Duplicar | sí | sí | sí | sí |
| digital.html | Girar | sí | sí | sí | sí |
| digital.html | Espejar H | sí | sí | sí | sí |
| digital.html | Espejar V | sí | sí | sí | sí |
| digital.html | Al frente | sí | sí | sí | sí |
| digital.html | Al fondo | sí | sí | sí | sí |
| digital.html | Paso | sí | sí | sí | sí |
| digital.html | Reiniciar | sí | sí | sí | sí |
| digital.html | Integrado | sí | sí | sí | sí |
| digital.html | 74LS00 · Cuádruple NAND de 2 entradas | **no** | **no** | — | sí |
| digital.html | 74LS02 · Cuádruple NOR de 2 entradas | **no** | **no** | — | sí |
| digital.html | 74LS04 · Séxtuple inversora | **no** | **no** | — | sí |
| digital.html | 74LS08 · Cuádruple AND de 2 entradas | **no** | **no** | — | sí |
| digital.html | 74LS10 · Triple NAND de 3 entradas | **no** | **no** | — | sí |
| digital.html | 74LS11 · Triple AND de 3 entradas | **no** | **no** | — | sí |
| digital.html | 74LS20 · Doble NAND de 4 entradas | **no** | **no** | — | sí |
| digital.html | 74LS21 · Doble AND de 4 entradas | **no** | **no** | — | sí |
| digital.html | 74LS27 · Triple NOR de 3 entradas | **no** | **no** | — | sí |
| digital.html | 74LS30 · NAND de 8 entradas | **no** | **no** | — | sí |
| digital.html | 74LS32 · Cuádruple OR de 2 entradas | **no** | **no** | — | sí |
| digital.html | 74LS51 · Doble AND-OR-Invert (2 y 3 entradas) | **no** | **no** | — | sí |
| digital.html | 74LS54 · AND-OR-Invert de 3-2-2-3 entradas | **no** | **no** | — | sí |
| digital.html | 74LS55 · AND-OR-Invert de 4-4 entradas | **no** | **no** | — | sí |
| digital.html | 74LS86 · Cuádruple XOR de 2 entradas | **no** | **no** | — | sí |
| digital.html | 74LS386 · Cuádruple XOR de 2 entradas | **no** | **no** | — | sí |
| digital.html | 74LS133 · NAND de 13 entradas | **no** | **no** | — | sí |
| digital.html | 74LS260 · Doble NOR de 5 entradas | **no** | **no** | — | sí |
| digital.html | 74LS137 · Decodificador 3 a 8 con latches de dirección | **no** | **no** | — | sí |
| digital.html | 74LS138 · Decodificador 3 a 8 (salidas activas a 0) | **no** | **no** | — | sí |
| digital.html | 74LS139 · Doble decodificador 2 a 4 (activas a 0) | **no** | **no** | — | sí |
| digital.html | 74LS147 · Codificador de prioridad 10 a 4 (activo a 0) | **no** | **no** | — | sí |
| digital.html | 74LS148 · Codificador de prioridad 8 a 3 (activo a 0) | **no** | **no** | — | sí |
| digital.html | 74LS155 · Doble decodificador/demultiplexor 2 a 4 | **no** | **no** | — | sí |
| digital.html | 74LS42 · Decodificador BCD a decimal (activo a 0) | **no** | **no** | — | sí |
| digital.html | 74LS151 · Multiplexor 8 a 1 | **no** | **no** | — | sí |
| digital.html | 74LS153 · Doble multiplexor 4 a 1 | **no** | **no** | — | sí |
| digital.html | 74LS157 · Cuádruple multiplexor 2 a 1 | **no** | **no** | — | sí |
| digital.html | 74LS158 · Cuádruple multiplexor 2 a 1 (inversor) | **no** | **no** | — | sí |
| digital.html | 74LS352 · Doble multiplexor 4 a 1 (inversor) | **no** | **no** | — | sí |
| digital.html | 74LS256 · Doble latch direccionable de 4 bits | **no** | **no** | — | sí |
| digital.html | 74LS259 · Latch direccionable de 8 bits | **no** | **no** | — | sí |
| digital.html | 74LS298 · Cuádruple multiplexor 2 a 1 con registro | **no** | **no** | — | sí |
| digital.html | 74LS398 · Cuádruple multiplexor 2 a 1 con registro (Q y Q negada) | **no** | **no** | — | sí |
| digital.html | 74LS399 · Cuádruple multiplexor 2 a 1 con registro | **no** | **no** | — | sí |
| digital.html | 74LS181 · ALU de 4 bits | **no** | **no** | — | sí |
| digital.html | 74LS280 · Paridad par/impar de 9 bits | **no** | **no** | — | sí |
| digital.html | 74LS283 · Sumador binario de 4 bits con acarreo | **no** | **no** | — | sí |
| digital.html | 74LS83A · Sumador binario de 4 bits con acarreo | **no** | **no** | — | sí |
| digital.html | 74LS85 · Comparador de magnitud de 4 bits | **no** | **no** | — | sí |
| digital.html | 74LS73 · Doble JK (flanco de bajada) con CLR | **no** | **no** | — | sí |
| digital.html | 74LS74 · Doble flip-flop D (flanco de subida) | **no** | **no** | — | sí |
| digital.html | 74LS75 · Cuádruple latch D (Q y Q negada) | **no** | **no** | — | sí |
| digital.html | 74LS76A · Doble JK (flanco de bajada) con CLR y PRE | **no** | **no** | — | sí |
| digital.html | 74LS77 · Cuádruple latch D | **no** | **no** | — | sí |
| digital.html | 74LS107 · Doble JK (flanco de bajada) | **no** | **no** | — | sí |
| digital.html | 74LS109 · Doble J-K̄ (flanco de subida) con CLR y PRE | **no** | **no** | — | sí |
| digital.html | 74LS112 · Doble JK (flanco de bajada) con CLR y PRE | **no** | **no** | — | sí |
| digital.html | 74LS113 · Doble JK (flanco de bajada) con PRE | **no** | **no** | — | sí |
| digital.html | 74LS114 · Doble JK (flanco de bajada) con PRE, CLR y reloj comunes | **no** | **no** | — | sí |
| digital.html | 74LS174 · Séxtuple flip-flop D con borrado | **no** | **no** | — | sí |
| digital.html | 74LS175 · Cuádruple flip-flop D con Q y Q negada | **no** | **no** | — | sí |
| digital.html | 74LS273 · Octal flip-flop D con borrado | **no** | **no** | — | sí |
| digital.html | 74LS279 · Cuádruple latch S-R | **no** | **no** | — | sí |
| digital.html | 74LS375 · Cuádruple latch D (Q y Q negada) | **no** | **no** | — | sí |
| digital.html | 74LS377 · Octal flip-flop D con habilitación | **no** | **no** | — | sí |
| digital.html | 74LS378 · Séxtuple flip-flop D con habilitación | **no** | **no** | — | sí |
| digital.html | 74LS379 · Cuádruple flip-flop D con habilitación (Q y Q negada) | **no** | **no** | — | sí |
| digital.html | 74LS160 · Contador de décadas (reset asíncrono) | **no** | **no** | — | sí |
| digital.html | 74LS161 · Contador binario de 4 bits (reset asíncrono) | **no** | **no** | — | sí |
| digital.html | 74LS162 · Contador de décadas (reset síncrono) | **no** | **no** | — | sí |
| digital.html | 74LS163 · Contador binario de 4 bits (reset síncrono) | **no** | **no** | — | sí |
| digital.html | 74LS164 · Registro de desplazamiento serie → paralelo | **no** | **no** | — | sí |
| digital.html | 74LS165 · Registro 8 bits paralelo → serie | **no** | **no** | — | sí |
| digital.html | 74LS166 · Registro 8 bits serie → paralelo | **no** | **no** | — | sí |
| digital.html | 74LS168 · Contador arriba/abajo de décadas | **no** | **no** | — | sí |
| digital.html | 74LS169 · Contador arriba/abajo de 4 bits | **no** | **no** | — | sí |
| digital.html | 74LS170 · Fichero de registros 4 × 4 | **no** | **no** | — | sí |
| digital.html | 74LS190 · Contador arriba/abajo de décadas con carga | **no** | **no** | — | sí |
| digital.html | 74LS191 · Contador arriba/abajo de 4 bits con carga | **no** | **no** | — | sí |
| digital.html | 74LS192 · Contador décadas arriba/abajo con carga | **no** | **no** | — | sí |
| digital.html | 74LS193 · Contador binario de 4 bits arriba/abajo | **no** | **no** | — | sí |
| digital.html | 74LS194 · Registro universal de 4 bits | **no** | **no** | — | sí |
| digital.html | 74LS195 · Registro de desplazamiento de 4 bits | **no** | **no** | — | sí |
| digital.html | 74LS196 · Contador programable de décadas | **no** | **no** | — | sí |
| digital.html | 74LS197 · Contador programable de 4 bits | **no** | **no** | — | sí |
| digital.html | 74HC595 · Registro de desplazamiento con latch de 8 bits | **no** | **no** | — | sí |
| digital.html | 74LS95 · Registro de 4 bits con carga en paralelo | **no** | **no** | — | sí |
| digital.html | 74LS669 · Contador arriba/abajo de 4 bits | **no** | **no** | — | sí |
| digital.html | 74LS90 · Contador de décadas (÷2 y ÷5) | **no** | **no** | — | sí |
| digital.html | 74LS92 · Contador ÷2 y ÷6 | **no** | **no** | — | sí |
| digital.html | 74LS93 · Contador binario ÷2 y ÷8 | **no** | **no** | — | sí |
| digital.html | 74LS290 · Contador de décadas (÷2 y ÷5) | **no** | **no** | — | sí |
| digital.html | 74LS293 · Contador binario ÷2 y ÷8 | **no** | **no** | — | sí |
| digital.html | 74LS390 · Doble contador de décadas (÷2 y ÷5) | **no** | **no** | — | sí |
| digital.html | 74LS393 · Doble contador binario de 4 bits | **no** | **no** | — | sí |
| digital.html | 74LS490 · Doble contador de décadas (÷2 y ÷5) | **no** | **no** | — | sí |
| digital.html | 74LS47 · BCD a 7 segmentos (activo a 0) | **no** | **no** | — | sí |
| digital.html | 74LS247 · BCD a 7 segmentos (activo a 0) | **no** | **no** | — | sí |
| digital.html | 74LS13 · Doble NAND de 4 entradas (Schmitt) | **no** | **no** | — | sí |
| digital.html | 74LS14 · Hex inversor (Schmitt) | **no** | **no** | — | sí |
| digital.html | 74LS18 · Doble NAND de 4 entradas (Schmitt) | **no** | **no** | — | sí |
| digital.html | 74LS19 · Hex inversor (Schmitt) | **no** | **no** | — | sí |
| digital.html | 74LS24 · Cuádruple NAND de 2 entradas (Schmitt) | **no** | **no** | — | sí |
| digital.html | 74LS34 · Hex búfer | **no** | **no** | — | sí |
| digital.html | 74LS36 · Cuádruple NOR de 2 entradas | **no** | **no** | — | sí |
| digital.html | 74LS38 · Cuádruple NAND de 2 entradas (colector abierto) | **no** | **no** | — | sí |
| digital.html | 74LS266 · Cuádruple XNOR (colector abierto) | **no** | **no** | — | sí |
| digital.html | 74LS7266 · Cuádruple XNOR | **no** | **no** | — | sí |
| digital.html | 74LS240 · Búfer octal inversor de 3 estados | **no** | **no** | — | sí |
| digital.html | 74LS241 · Búfer octal de 3 estados | **no** | **no** | — | sí |
| digital.html | 74LS244 · Búfer octal de 3 estados | **no** | **no** | — | sí |
| digital.html | 74LS245 · Transceptor octal de 3 estados | **no** | **no** | — | sí |
| digital.html | 74LS541 · Búfer octal de 3 estados | **no** | **no** | — | sí |
| digital.html | 74LS125 · Cuádruple búfer de 3 estados | **no** | **no** | — | sí |
| digital.html | 74LS43 · Decodificador exceso-3 a decimal (activo a 0) | **no** | **no** | — | sí |
| digital.html | 74LS44 · Decodificador exceso-3 Gray a decimal (activo a 0) | **no** | **no** | — | sí |
| digital.html | 74LS58 · Doble AND-OR (3+3 y 2+2) | **no** | **no** | — | sí |
| digital.html | 74LS64 · AND-OR-Invert de 4-2-3-2 | **no** | **no** | — | sí |
| digital.html | 74LS76 · Doble JK con preajuste y borrado (patillaje alternativo) | **no** | **no** | — | sí |
| digital.html | 74LS87 · Verdadero/complemento, cero/uno de 4 bits | **no** | **no** | — | sí |
| digital.html | 74LS173 · Registro D de 4 bits con salida de 3 estados | **no** | **no** | — | sí |
| digital.html | 74LS182 · Generador de acarreo anticipado | **no** | **no** | — | sí |
| digital.html | 74LS299 · Registro universal de 8 bits | **no** | **no** | — | sí |
| digital.html | 74LS381 · ALU de 4 bits | **no** | **no** | — | sí |
| digital.html | 74LS4060 · Contador de rizado de 14 etapas | **no** | **no** | — | sí |
| digital.html | 74LS670 · Fichero de registros de 4 × 4 | **no** | **no** | — | sí |
| digital.html | 74LS123 · Monoestable doble redisparable (RC en ticks) | **no** | **no** | — | sí |
| digital.html | PLA 4x8x4 · Matriz lógica programable de 4 entradas, 8 términos y 4 salidas | sí | sí | sí | sí |
| digital.html | Añadir | sí | sí | sí | sí |
| digital.html | Subcircuito | sí | sí | sí | sí |
| digital.html | Hoja en blanco | sí | sí | sí | sí |
| digital.html | Implementación | sí | sí | sí | sí |
| digital.html | Suma de productos | sí | sí | sí | sí |
| digital.html | Producto de sumas | sí | sí | sí | sí |
| digital.html | Sólo dos entradas | sí | sí | sí | sí |
| digital.html | Sólo NAND | sí | sí | sí | sí |
| digital.html | Generar desde la tabla | sí | sí | sí | sí |
| digital.html | Tabla desde el circuito | sí | sí | sí | sí |
| digital.html | Interruptor | sí | sí | sí | sí |
| digital.html | LED | sí | sí | **no** | sí |
| digital.html | Sensor | sí | sí | **no** | sí |
| digital.html | Servo | sí | sí | **no** | sí |
| digital.html | Sonar | sí | sí | **no** | sí |
| digital.html | Potenciómetro | sí | sí | sí | sí |
| digital.html | LDR | sí | sí | **no** | sí |
| digital.html | LCD 16×2 | sí | sí | **no** | sí |
| digital.html | Tira de LED | sí | sí | sí | sí |
| digital.html | Distancia | sí | sí | sí | sí |
| digital.html | 30 cm | **no** | **no** | — | sí |
| digital.html | Posición | sí | sí | sí | sí |
| digital.html | Temperatura | sí | sí | sí | sí |
| digital.html | Humedad | sí | sí | sí | sí |
| digital.html | 24 °C · 50 % | **no** | **no** | — | sí |
| digital.html | Zoom | sí | sí | **no** | sí |
| digital.html | La placa manda | sí | sí | sí | sí |
| digital.html | Velocidad | sí | sí | sí | sí |
| digital.html | Borrar | sí | sí | sí | sí |
| digital.html | Ordenar | sí | sí | sí | sí |
| digital.html | Guía | sí | sí | sí | sí |
| digital.html | PNG | sí | sí | **no** | sí |
| digital.html | Encuadrar | sí | sí | sí | sí |
| digital.html | Vista | sí | sí | sí | sí |
| digital.html | Diagonal | sí | sí | **no** | sí |
| digital.html | Arriba | sí | sí | sí | sí |
| digital.html | Frente | sí | sí | sí | sí |
| digital.html | Lado | sí | sí | sí | sí |
| digital.html | Análisis | sí | sí | sí | sí |
| digital.html | Normal | sí | sí | **no** | sí |
| digital.html | Voltaje | sí | sí | sí | sí |
| digital.html | Cables | sí | sí | **no** | sí |
| digital.html | Arco | sí | sí | sí | sí |
| digital.html | Grapa | sí | sí | sí | sí |
| digital.html | Ortogonal | sí | sí | sí | sí |
| digital.html | Rejilla | sí | sí | sí | sí |
| digital.html | Pulsa una pata y luego otra para cablear · arrastra un integrado para moverlo · flechas mueven la vista | sí | sí | sí | sí |
| digital.html | Arduino Uno · 5 V | **no** | **no** | — | sí |
| digital.html | ESP32 DevKit v1 · 3.3 V | **no** | **no** | — | sí |
| digital.html | Raspberry Pi Pico · 3.3 V | **no** | **no** | — | sí |
| digital.html | Ejemplos | sí | sí | sí | sí |
| digital.html | Ejemplos… | sí | sí | sí | sí |
| digital.html | Parpadeo (Blink) | sí | sí | sí | sí |
| digital.html | Pulsador y LED | sí | sí | sí | sí |
| digital.html | Semáforo | sí | sí | sí | sí |
| digital.html | Contador binario de 4 bits | sí | sí | sí | sí |
| digital.html | 74HC595 con shiftOut | sí | sí | sí | sí |
| digital.html | Melodía con tone() | sí | sí | sí | sí |
| digital.html | Interrupción en D2 | sí | sí | sí | sí |
| digital.html | Monitor serie: órdenes | sí | sí | sí | sí |
| digital.html | Arduino + 74LS08 (AND) | sí | sí | **no** | sí |
| digital.html | Tiempo real | sí | sí | sí | sí |
| digital.html | El sketch va dentro de la pieza: se guarda con el montaje · Ctrl+R verifica, Ctrl+U sube | sí | sí | sí | sí |
| digital.html | 3 variables · 1 salida · 8 filas | **no** | **no** | — | sí |
| digital.html | El circuito coincide con la tabla | sí | sí | sí | sí |
| digital.html | m0 | **no** | **no** | — | sí |
| digital.html | m1 | **no** | **no** | — | sí |
| digital.html | m2 | **no** | **no** | — | sí |
| digital.html | m3 | **no** | **no** | — | sí |
| digital.html | m4 | **no** | **no** | — | sí |
| digital.html | m5 | **no** | **no** | — | sí |
| digital.html | m6 | **no** | **no** | — | sí |
| digital.html | m7 | **no** | **no** | — | sí |
| digital.html | Y0 = | **no** | **no** | — | sí |
| digital.html | B·C + A·C + A·B | **no** | **no** | — | sí |
| digital.html | Σm(3, 5, 6, 7) | **no** | **no** | — | sí |
| digital.html | AND | **no** | **no** | — | sí |
| digital.html | 74LS08 | **no** | **no** | — | sí |
| digital.html | 74LS32 | **no** | **no** | — | sí |
| digital.html | Esquemático sincronizado | sí | sí | sí | sí |
| digital.html | Tensión | sí | sí | sí | sí |
| digital.html | No hay ningún Arduino en la placa. | sí | sí | sí | sí |
| digital.html | Añadir un Arduino Uno a la placa | sí | sí | sí | sí |
| digital.html | Después, cablea sus patas en el 2D o en el 3D como las de cualquier integrado. | sí | sí | sí | sí |
| digital.html | sketch.ino | **no** | **no** | — | sí |
| digital.html | Sin cargar | sí | sí | sí | sí |
| digital.html | Texto | sí | sí | sí | sí |
| digital.html | Bloques | sí | sí | sí | sí |
| digital.html | Descargar .ino | sí | sí | sí | sí |
| digital.html | Pausa | sí | sí | sí | sí |
| digital.html | Continuar | sí | sí | sí | sí |
| digital.html | Monitor serie | sí | sí | sí | sí |
| digital.html | Gráfico | sí | sí | sí | sí |
| digital.html | Autodesplazar | sí | sí | sí | sí |
| digital.html | Limpiar | sí | sí | sí | sí |
| digital.html | CSV | sí | sí | **no** | sí |
| digital.html | Imprime números separados por comas (Serial.println(a + String(",") + b)) y aparecerán aquí como gráfica. | sí | sí | sí | sí |
| digital.html | Sin fin de línea | sí | sí | sí | sí |
| digital.html | Nueva línea | sí | sí | sí | sí |
| digital.html | CR + LF | **no** | **no** | — | sí |
| digital.html | Enviar | sí | sí | sí | sí |
| digital.html | Sin errores | sí | sí | sí | sí |
| digital.html | A=0 B=0 C=0 → Y0=0 | **no** | **no** | — | sí |
| digital.html | Esquema | sí | sí | sí | sí |
| digital.html | Supr | sí | sí | sí | sí |
| digital.html | Ir a la pantalla de inicio | sí | sí | sí | sí |
| digital.html | Cerrar | sí | sí | sí | sí |
| digital.html | Cómo elegir | sí | sí | sí | sí |
| digital.html | Azul plano y amarillo | sí | sí | sí | sí |
| digital.html | Noche profunda y azul hielo | sí | sí | sí | sí |
| digital.html | Negro total y violeta | sí | sí | sí | sí |
| digital.html | Alto contraste, verde eléctrico | sí | sí | sí | sí |
| digital.html | Máscara verde y cobre dorado | sí | sí | sí | sí |
| digital.html | Papel blanco y tinta roja | sí | sí | sí | sí |
| digital.html | Papel viejo y cobre | sí | sí | sí | sí |
| digital.html | Blanco limpio y verde menta | sí | sí | sí | sí |
| digital.html | Azul ballena sobre blanco | sí | sí | sí | sí |
| digital.html | Marfil y arcilla, con serifa | sí | sí | sí | sí |
| digital.html | Tinta sumi, bermellón y sakura | sí | sí | sí | sí |
| digital.html | Saturación y brillo | sí | sí | sí | sí |
| digital.html | Tono | sí | sí | sí | sí |
| digital.html | Código de color | sí | sí | sí | sí |
| digital.html | Colores rápidos | sí | sí | sí | sí |
| digital.html | #FFC83D | **no** | **no** | — | sí |
| digital.html | Acento #FFC83D | sí | sí | sí | sí |
| digital.html | #FF6B35 | **no** | **no** | — | sí |
| digital.html | Acento #FF6B35 | sí | sí | sí | sí |
| digital.html | #E63946 | **no** | **no** | — | sí |
| digital.html | Acento #E63946 | sí | sí | sí | sí |
| digital.html | #F72585 | **no** | **no** | — | sí |
| digital.html | Acento #F72585 | sí | sí | sí | sí |
| digital.html | #7209B7 | **no** | **no** | — | sí |
| digital.html | Acento #7209B7 | sí | sí | sí | sí |
| digital.html | #4361EE | **no** | **no** | — | sí |
| digital.html | Acento #4361EE | sí | sí | sí | sí |
| digital.html | #4CC9F0 | **no** | **no** | — | sí |
| digital.html | Acento #4CC9F0 | sí | sí | sí | sí |
| digital.html | #2A9D8F | **no** | **no** | — | sí |
| digital.html | Acento #2A9D8F | sí | sí | sí | sí |
| digital.html | #52B788 | **no** | **no** | — | sí |
| digital.html | Acento #52B788 | sí | sí | sí | sí |
| digital.html | #94A3B8 | **no** | **no** | — | sí |
| digital.html | Acento #94A3B8 | sí | sí | sí | sí |
| digital.html | Estilo del fondo | sí | sí | sí | sí |
| digital.html | Describe un circuito y breadwire lo construye y lo comprueba | **no** | **no** | — | sí |
| digital.html | Menú | sí | sí | sí | sí |
| digital.html | Espacio de trabajo | sí | sí | sí | sí |
| digital.html | Guardar el circuito y el montaje en un archivo | sí | sí | sí | sí |
| digital.html | Abrir un circuito guardado | sí | sí | sí | sí |
| digital.html | Deshacer (Ctrl+Z) | sí | sí | sí | sí |
| digital.html | Rehacer (Ctrl+Y) | sí | sí | sí | sí |
| digital.html | Fijar el circuito: bloquea la edición hasta volver a pulsarlo | sí | sí | sí | sí |
| digital.html | Esquema, placa y tabla de verdad: por separado o en una hoja | **no** | **no** | — | sí |
| digital.html | Número de variables | sí | sí | sí | sí |
| digital.html | Número de salidas | sí | sí | sí | sí |
| digital.html | Entrada de la tabla | sí | sí | sí | sí |
| digital.html | Circuito de ejemplo | sí | sí | sí | sí |
| digital.html | Poner toda la salida a 0 | sí | sí | sí | sí |
| digital.html | Poner toda la salida a 1 | sí | sí | sí | sí |
| digital.html | Invertir la salida | sí | sí | sí | sí |
| digital.html | Construir el circuito a partir de la tabla | sí | sí | sí | sí |
| digital.html | Duplicar la pieza seleccionada (Ctrl+D) | sí | sí | sí | sí |
| digital.html | Girar 90° la pieza seleccionada (R; Mayús+R al revés) | sí | sí | sí | sí |
| digital.html | Espejar en horizontal la pieza seleccionada (H) | sí | sí | sí | sí |
| digital.html | Espejar en vertical la pieza seleccionada (V) | sí | sí | sí | sí |
| digital.html | Traer la pieza al frente (Ctrl+Mayús+Arriba) | sí | sí | sí | sí |
| digital.html | Mandar la pieza al fondo (Ctrl+Mayús+Abajo) | sí | sí | sí | sí |
| digital.html | Un paso del reloj del esquemático | sí | sí | sí | sí |
| digital.html | Simular en continuo: el reloj del plano avanza solo | sí | sí | sí | sí |
| digital.html | Borrar biestables y memorias | sí | sí | sí | sí |
| digital.html | Buscar… | sí | sí | sí | sí |
| digital.html | Buscar integrado para el esquemático | sí | sí | sí | sí |
| digital.html | Integrado para dibujar en el esquemático | sí | sí | sí | sí |
| digital.html | Dibujar el símbolo del integrado en el plano | sí | sí | sí | sí |
| digital.html | Guardar esta hoja como subcircuito reutilizable | sí | sí | sí | sí |
| digital.html | Empezar una hoja en blanco (se puede deshacer) | sí | sí | sí | sí |
| digital.html | Forma de implementar el circuito | sí | sí | sí | sí |
| digital.html | Reconstruir la tabla evaluando el circuito dibujado | sí | sí | sí | sí |
| digital.html | Buscar integrado para la placa | sí | sí | sí | sí |
| digital.html | Integrado para añadir | sí | sí | sí | sí |
| digital.html | Añadir ocho interruptores de una vez (el banco de un contador de 4 bits) | sí | sí | sí | sí |
| digital.html | Pieza que se añade al lado de la placa | sí | sí | sí | sí |
| digital.html | Añadir al lado de la placa la pieza elegida | sí | sí | sí | sí |
| digital.html | Distancia que mide el sensor, en centímetros | sí | sí | sí | sí |
| digital.html | Valor que entrega el módulo analógico, en porcentaje | sí | sí | sí | sí |
| digital.html | Temperatura que mide el sensor, en grados centígrados | sí | sí | sí | sí |
| digital.html | Humedad que mide el sensor, en porcentaje | sí | sí | sí | sí |
| digital.html | Añadir ocho LED de una vez | sí | sí | sí | sí |
| digital.html | Añadir un Arduino Uno debajo de la protoboard | sí | sí | sí | sí |
| digital.html | Zoom a una zona: pulsa y arrastra un recuadro sobre la protoboard | sí | sí | sí | sí |
| digital.html | La placa manda: cada cable que tiendas aquí se dibuja en el esquemático y rehace la tabla de verdad | sí | sí | sí | sí |
| digital.html | Un paso de reloj | sí | sí | sí | sí |
| digital.html | Simular en continuo | sí | sí | sí | sí |
| digital.html | Velocidad de simulación | sí | sí | sí | sí |
| digital.html | Borrar lo seleccionado | sí | sí | sí | sí |
| digital.html | Girar 180° el integrado seleccionado (R) | sí | sí | sí | sí |
| digital.html | Montar otra copia del integrado seleccionado | sí | sí | sí | sí |
| digital.html | Repartir los integrados en la placa | sí | sí | sí | sí |
| digital.html | Ver el montaje paso a paso | sí | sí | sí | sí |
| digital.html | Buscar integrado para la placa 3D | sí | sí | sí | sí |
| digital.html | Pieza que se añade al lado de la placa, en 3D | sí | sí | sí | sí |
| digital.html | Descargar una foto del montaje 3D en PNG | sí | sí | sí | sí |
| digital.html | Volver a encuadrar el montaje | sí | sí | sí | sí |
| digital.html | Punto de vista del montaje 3D | sí | sí | sí | sí |
| digital.html | Qué se pinta sobre el montaje 3D | sí | sí | sí | sí |
| digital.html | Forma de los cables en el 3D | sí | sí | sí | sí |
| digital.html | Alternar perspectiva y proyección ortogonal (sin escorzo, para contar columnas) | sí | sí | sí | sí |
| digital.html | Rejilla del suelo: línea fina cada paso, gruesa cada cinco | sí | sí | sí | sí |
| digital.html | Verificar: compila el sketch y dice si tiene errores (Ctrl+R) | sí | sí | sí | sí |
| digital.html | Verificar | sí | sí | sí | sí |
| digital.html | Subir: compila y carga el sketch en el Arduino (Ctrl+U) | sí | sí | sí | sí |
| digital.html | Subir | sí | sí | sí | sí |
| digital.html | Detener el Arduino | sí | sí | sí | sí |
| digital.html | Detener | sí | sí | sí | sí |
| digital.html | Reiniciar: el sketch vuelve a empezar por setup() | sí | sí | sí | sí |
| digital.html | Arduino que se programa | sí | sí | sí | sí |
| digital.html | Modelo de placa | sí | sí | sí | sí |
| digital.html | Sketch de ejemplo | sí | sí | sí | sí |
| digital.html | Velocidad del reloj del Arduino | sí | sí | sí | sí |
| digital.html | Componentes | sí | sí | sí | sí |
| digital.html | Salida de la fila 0 | sí | sí | sí | sí |
| digital.html | Salida de la fila 1 | sí | sí | sí | sí |
| digital.html | Salida de la fila 2 | sí | sí | sí | sí |
| digital.html | Salida de la fila 3 | sí | sí | sí | sí |
| digital.html | Salida de la fila 4 | sí | sí | sí | sí |
| digital.html | Salida de la fila 5 | sí | sí | sí | sí |
| digital.html | Salida de la fila 6 | sí | sí | sí | sí |
| digital.html | Salida de la fila 7 | sí | sí | sí | sí |
| digital.html | Editor de esquemático lógico | sí | sí | sí | sí |
| digital.html | Acercar (rueda del ratón arriba) | sí | sí | sí | sí |
| digital.html | Acercar | sí | sí | sí | sí |
| digital.html | Alejar (rueda del ratón abajo) | sí | sí | sí | sí |
| digital.html | Alejar | sí | sí | sí | sí |
| digital.html | Encuadrar el circuito en la ventana (Ctrl+0) | sí | sí | sí | sí |
| digital.html | Encuadrar el circuito | sí | sí | sí | sí |
| digital.html | Zoom a una zona: pulsa y arrastra un recuadro sobre el esquemático | sí | sí | sí | sí |
| digital.html | Zoom a una zona | sí | sí | sí | sí |
| digital.html | Protoboard en 2D con los integrados | sí | sí | sí | sí |
| digital.html | Esquemático del circuito, sincronizado | sí | sí | sí | sí |
| digital.html | IDE de Arduino | sí | sí | sí | sí |
| digital.html | Vista del sketch | sí | sí | sí | sí |
| digital.html | Descargar el sketch en .ino para abrirlo en el IDE de Arduino | **no** | **no** | — | sí |
| digital.html | Parar el sketch en la sentencia que está ejecutando | sí | sí | sí | sí |
| digital.html | Ejecutar una sola sentencia y volver a parar | sí | sí | sí | sí |
| digital.html | Seguir ejecutando hasta el próximo punto de ruptura | sí | sí | sí | sí |
| digital.html | Código del sketch | sí | sí | sí | sí |
| digital.html | Vista del monitor | sí | sí | sí | sí |
| digital.html | Gráfica del monitor serie | sí | sí | sí | sí |
| digital.html | Mensaje para el Arduino | sí | sí | sí | sí |
| digital.html | Fin de línea | sí | sí | sí | sí |
| digital.html | Revisión del diseño, materiales y exportar | sí | sí | sí | sí |
| digital.html | Diseño | sí | sí | sí | sí |
| digital.html | Panel del circuito | sí | sí | sí | sí |
| digital.html | Sonido del zumbador | sí | sí | sí | sí |
| circuitos.html | Configuración | sí | sí | sí | sí |
| circuitos.html | Tema | sí | sí | sí | sí |
| circuitos.html | Temas | sí | sí | sí | sí |
| circuitos.html | Color propio | sí | sí | sí | sí |
| circuitos.html | Noche azul | sí | sí | sí | sí |
| circuitos.html | Medianoche | sí | sí | sí | sí |
| circuitos.html | Neón | sí | sí | sí | sí |
| circuitos.html | Placa | sí | sí | sí | sí |
| circuitos.html | Papel | sí | sí | sí | sí |
| circuitos.html | Sepia | sí | sí | **no** | sí |
| circuitos.html | Cada tema trae su color. Para elegir el tuyo, «Color propio». | sí | sí | sí | sí |
| circuitos.html | Temas secretos | sí | sí | sí | sí |
| circuitos.html | WorkBuddy | **no** | **no** | — | sí |
| circuitos.html | DeepSeek | **no** | **no** | — | sí |
| circuitos.html | Claude | **no** | **no** | — | sí |
| circuitos.html | Japón | sí | sí | sí | sí |
| circuitos.html | Fondo | sí | sí | sí | sí |
| circuitos.html | Oscuro | sí | sí | sí | sí |
| circuitos.html | Claro | sí | sí | sí | sí |
| circuitos.html | Color | sí | sí | **no** | sí |
| circuitos.html | Un fondo neutro con el color que elijas. Al elegir un tema, se usa el del tema. | sí | sí | sí | sí |
| circuitos.html | Animación del fondo | sí | sí | sí | sí |
| circuitos.html | Sólido | sí | sí | sí | sí |
| circuitos.html | Interactivo | sí | sí | sí | sí |
| circuitos.html | Del tema | sí | sí | sí | sí |
| circuitos.html | Corriente | sí | sí | sí | sí |
| circuitos.html | Señal | sí | sí | sí | sí |
| circuitos.html | Binario | sí | sí | sí | sí |
| circuitos.html | Nodos | sí | sí | sí | sí |
| circuitos.html | Ondas | sí | sí | sí | sí |
| circuitos.html | Idioma | sí | sí | sí | sí |
| circuitos.html | English | **no** | **no** | — | sí |
| circuitos.html | Español | **no** | **no** | — | sí |
| circuitos.html | 日本語 | **no** | **no** | — | sí |
| circuitos.html | Esquemático | sí | sí | sí | sí |
| circuitos.html | Fasores | sí | sí | sí | sí |
| circuitos.html | Bode | sí | sí | **no** | sí |
| circuitos.html | Calculadora | sí | sí | sí | sí |
| circuitos.html | CC | sí | sí | sí | sí |
| circuitos.html | CA · fasores | sí | sí | sí | sí |
| circuitos.html | ω = 377 rad/s | **no** | **no** | — | sí |
| circuitos.html | Valores | sí | sí | sí | sí |
| circuitos.html | Eficaces (RMS) | sí | sí | sí | sí |
| circuitos.html | De pico | sí | sí | sí | sí |
| circuitos.html | Seleccionar | sí | sí | sí | sí |
| circuitos.html | Cable | sí | sí | sí | sí |
| circuitos.html | Rotar | sí | sí | sí | sí |
| circuitos.html | Borrar | sí | sí | sí | sí |
| circuitos.html | Supr | sí | sí | sí | sí |
| circuitos.html | Limpiar | sí | sí | sí | sí |
| circuitos.html | Medidas | sí | sí | sí | sí |
| circuitos.html | Ejemplo | sí | sí | sí | sí |
| circuitos.html | Elige… | sí | sí | sí | sí |
| circuitos.html | CC · Divisor de tensión | sí | sí | sí | sí |
| circuitos.html | CC · Dos mallas, dos fuentes | sí | sí | sí | sí |
| circuitos.html | CC · Equivalente de Thévenin | sí | sí | sí | sí |
| circuitos.html | CC · Divisor de corriente | sí | sí | sí | sí |
| circuitos.html | CA · RLC serie a 60 Hz | sí | sí | sí | sí |
| circuitos.html | CA · Filtro RC a su frecuencia de corte | sí | sí | sí | sí |
| circuitos.html | CA · Corrección del factor de potencia | sí | sí | sí | sí |
| circuitos.html | CA · Dos fuentes de alterna desfasadas | sí | sí | sí | sí |
| circuitos.html | CA · Estrella trifásica equilibrada | **no** | **no** | — | sí |
| circuitos.html | CA · Dos bobinas acopladas en serie | **no** | **no** | — | sí |
| circuitos.html | CC · Escalera de tres resistencias | **no** | **no** | — | sí |
| circuitos.html | CC · Superposición con dos fuentes | **no** | **no** | — | sí |
| circuitos.html | CC · Máxima transferencia de potencia | **no** | **no** | — | sí |
| circuitos.html | CC · Puente de Wheatstone equilibrado | **no** | **no** | — | sí |
| circuitos.html | Insertar | sí | sí | sí | sí |
| circuitos.html | Fuentes de alterna | sí | sí | sí | sí |
| circuitos.html | Fuente de tensión CA | sí | sí | sí | sí |
| circuitos.html | Fasor: magnitud y fase | sí | sí | sí | sí |
| circuitos.html | Fuente de corriente CA | sí | sí | sí | sí |
| circuitos.html | Fasor de corriente | sí | sí | sí | sí |
| circuitos.html | 3~ | **no** | **no** | — | sí |
| circuitos.html | Fuente trifásica | sí | sí | sí | sí |
| circuitos.html | Tres fases a 120° y el neutro | sí | sí | sí | sí |
| circuitos.html | Fuentes de continua | sí | sí | sí | sí |
| circuitos.html | Fuente de tensión CC | sí | sí | sí | sí |
| circuitos.html | Tensión fija | sí | sí | sí | sí |
| circuitos.html | Fuente de corriente CC | sí | sí | sí | sí |
| circuitos.html | Corriente fija | sí | sí | sí | sí |
| circuitos.html | Elementos | sí | sí | sí | sí |
| circuitos.html | Resistencia | sí | sí | sí | sí |
| circuitos.html | Z = R | sí | sí | **no** | sí |
| circuitos.html | Bobina | sí | sí | sí | sí |
| circuitos.html | Z = jωL | sí | sí | **no** | sí |
| circuitos.html | Condensador | sí | sí | sí | sí |
| circuitos.html | Z = 1 / jωC | sí | sí | **no** | sí |
| circuitos.html | Impedancia | sí | sí | sí | sí |
| circuitos.html | Z = R + jX | sí | sí | **no** | sí |
| circuitos.html | Admitancia | sí | sí | sí | sí |
| circuitos.html | Y en siemens: Z = 1 / Y | sí | sí | sí | sí |
| circuitos.html | Controladas | sí | sí | sí | sí |
| circuitos.html | Tensión controlada por tensión | sí | sí | sí | sí |
| circuitos.html | E: v = μ · v_mando | sí | sí | sí | sí |
| circuitos.html | Corriente controlada por tensión | sí | sí | sí | sí |
| circuitos.html | G: i = g · v_mando | sí | sí | sí | sí |
| circuitos.html | Tensión controlada por corriente | sí | sí | sí | sí |
| circuitos.html | H: v = r · i_mando (mando en serie, patas 2–3) | sí | sí | sí | sí |
| circuitos.html | Corriente controlada por corriente | sí | sí | sí | sí |
| circuitos.html | F: i = β · i_mando (mando en serie, patas 2–3) | sí | sí | sí | sí |
| circuitos.html | Amplificador operacional | sí | sí | sí | sí |
| circuitos.html | Ideal: v(+) = v(−) | sí | sí | **no** | sí |
| circuitos.html | Instrumentos | sí | sí | sí | sí |
| circuitos.html | Polímetro | sí | sí | sí | sí |
| circuitos.html | Voltímetro, amperímetro o vatímetro | sí | sí | sí | sí |
| circuitos.html | Magnético | sí | sí | sí | sí |
| circuitos.html | Transformador ideal | sí | sí | sí | sí |
| circuitos.html | n = N₁/N₂; el punto cambia el signo | sí | sí | sí | sí |
| circuitos.html | Conexión | sí | sí | sí | sí |
| circuitos.html | Interruptor | sí | sí | sí | sí |
| circuitos.html | Doble clic para abrir/cerrar | sí | sí | sí | sí |
| circuitos.html | Tierra | sí | sí | sí | sí |
| circuitos.html | Nodo de referencia (0 V) | sí | sí | sí | sí |
| circuitos.html | 120 V ∠ 0° | **no** | **no** | — | sí |
| circuitos.html | 10.5 A ∠ −29.2° | **no** | **no** | — | sí |
| circuitos.html | 105 V ∠ −29.2° | **no** | **no** | — | sí |
| circuitos.html | 197 V ∠ 60.8° | **no** | **no** | — | sí |
| circuitos.html | 139 V ∠ −119° | **no** | **no** | — | sí |
| circuitos.html | GND | sí | sí | **no** | sí |
| circuitos.html | Tensiones | sí | sí | sí | sí |
| circuitos.html | Corrientes | sí | sí | sí | sí |
| circuitos.html | Cada flecha es un fasor: su largo es la magnitud y su giro, la fase. Pulsa una pieza en el esquemático para ver sus ondas. | sí | sí | sí | sí |
| circuitos.html | Salida | sí | sí | sí | sí |
| circuitos.html | Desde (Hz) | sí | sí | sí | sí |
| circuitos.html | Hasta (Hz) | sí | sí | sí | sí |
| circuitos.html | Cursor (Hz) | sí | sí | **no** | sí |
| circuitos.html | H(f) = salida / fuente de alterna. Las frecuencias de corte son donde \|H\| cae 3 dB. | sí | sí | sí | sí |
| circuitos.html | \|H\| (dB) | **no** | **no** | — | sí |
| circuitos.html | Fase (°) | sí | sí | sí | sí |
| circuitos.html | Calculadora de fasores | sí | sí | sí | sí |
| circuitos.html | Escribe en forma rectangular (3+4j) o polar (10∠30, 10<30 o 10@30, en grados). Valen + − × ÷ ^, paréntesis y sufijos k, m, u, n, también en medio como en un esquema (4k7, 2M2). | sí | sí | sí | sí |
| circuitos.html | par( ) | **no** | **no** | — | sí |
| circuitos.html | conj( ) | **no** | **no** | — | sí |
| circuitos.html | abs( ) | **no** | **no** | — | sí |
| circuitos.html | ang( ) | **no** | **no** | — | sí |
| circuitos.html | ans | **no** | **no** | — | sí |
| circuitos.html | Ejemplos: | sí | sí | sí | sí |
| circuitos.html | 120∠0 / (8 + j6) | **no** | **no** | — | sí |
| circuitos.html | par(10, −j20, 5+5j) | **no** | **no** | — | sí |
| circuitos.html | 10∠30 + 5∠−45 | **no** | **no** | — | sí |
| circuitos.html | 1 / (jω · 100 µF) | **no** | **no** | — | sí |
| circuitos.html | S = V · I* | **no** | **no** | — | sí |
| circuitos.html | Impedancia de un elemento | sí | sí | sí | sí |
| circuitos.html | Elemento | sí | sí | sí | sí |
| circuitos.html | Resistencia (Ω) | sí | sí | sí | sí |
| circuitos.html | Bobina (H) | sí | sí | sí | sí |
| circuitos.html | Condensador (F) | sí | sí | sí | sí |
| circuitos.html | Valor | sí | sí | sí | sí |
| circuitos.html | Frecuencia (Hz) | sí | sí | sí | sí |
| circuitos.html | j18.85 Ω | **no** | **no** | — | sí |
| circuitos.html | 18.85 Ω ∠ 90° | **no** | **no** | — | sí |
| circuitos.html | = R · Z | **no** | **no** | — | sí |
| circuitos.html | = jωL · Z | **no** | **no** | — | sí |
| circuitos.html | = 1 / (jωC) = −j / (ωC), con ω = 2πf. | **no** | **no** | — | sí |
| circuitos.html | Cuadripolo | sí | sí | sí | sí |
| circuitos.html | Los cuatro parámetros ABCD de una red de dos puertas y lo que se deduce: Z, Y, h, si es recíproca y su impedancia de entrada con una carga. En cada casilla vale cualquier expresión de la calculadora (4/3, 10, j10). | sí | sí | sí | sí |
| circuitos.html | (Ω) | **no** | **no** | — | sí |
| circuitos.html | Calcular los parámetros | sí | sí | sí | sí |
| circuitos.html | 45.45 m · −27.27 m · −27.27 m · 36.36 m | **no** | **no** | — | sí |
| circuitos.html | 22 · 600 m · −600 m · 20 m | **no** | **no** | — | sí |
| circuitos.html | Recíproca | sí | sí | sí | sí |
| circuitos.html | sí | sí | sí | sí | sí |
| circuitos.html | Simétrica | sí | sí | sí | sí |
| circuitos.html | no | sí | sí | **no** | sí |
| circuitos.html | Zin con la carga | sí | sí | sí | sí |
| circuitos.html | Polos y ceros | sí | sí | sí | sí |
| circuitos.html | Coeficientes de mayor a menor grado, como en MATLAB: 1, 3, 2 es s² + 3s + 2. Se dice dónde caen los polos, si el sistema es estable y cuánto vale H(jω) a la frecuencia del análisis. | sí | sí | sí | sí |
| circuitos.html | Plantilla | sí | sí | sí | sí |
| circuitos.html | Paso bajo RC | sí | sí | sí | sí |
| circuitos.html | Paso alto RC | sí | sí | sí | sí |
| circuitos.html | Paso bajo RL | sí | sí | sí | sí |
| circuitos.html | Paso alto RL | sí | sí | sí | sí |
| circuitos.html | Paso banda RLC serie | sí | sí | sí | sí |
| circuitos.html | Rechazo RLC serie | sí | sí | sí | sí |
| circuitos.html | Paso bajo RC doble | sí | sí | sí | sí |
| circuitos.html | Paso alto RC doble | sí | sí | sí | sí |
| circuitos.html | N(s) | **no** | **no** | — | sí |
| circuitos.html | D(s) | **no** | **no** | — | sí |
| circuitos.html | Polos, ceros y estabilidad | sí | sí | sí | sí |
| circuitos.html | Polos | sí | sí | sí | sí |
| circuitos.html | −1 k | **no** | **no** | — | sí |
| circuitos.html | Ceros | sí | sí | sí | sí |
| circuitos.html | Estable | sí | sí | sí | sí |
| circuitos.html | sí · margen 1 k | **no** | **no** | — | sí |
| circuitos.html | H(jω) a 60 Hz | **no** | **no** | — | sí |
| circuitos.html | 875.6 − j330.1 m | **no** | **no** | — | sí |
| circuitos.html | Cómo se resuelve | sí | sí | sí | sí |
| circuitos.html | Los cinco pasos del circuito que hay en la hoja, con sus números: impedancias, ecuaciones de nudo, matriz, solución y balance. | sí | sí | sí | sí |
| circuitos.html | Ver los cinco pasos | sí | sí | sí | sí |
| circuitos.html | Exportar | sí | sí | sí | sí |
| circuitos.html | El esquema, la vista con sus nodos y la tabla de V, I, Z y fase, por separado o en una hoja. El circuito en netlist para ngspice va aparte. | **no** | **no** | — | sí |
| circuitos.html | Netlist .ac | sí | sí | sí | sí |
| circuitos.html | Componente | sí | sí | sí | sí |
| circuitos.html | Selecciona una pieza para ver su tensión, su corriente, su impedancia y su potencia. | sí | sí | sí | sí |
| circuitos.html | Thévenin | sí | sí | sí | sí |
| circuitos.html | Potencias | sí | sí | sí | sí |
| circuitos.html | Entregada | sí | sí | sí | sí |
| circuitos.html | 1.097 + j0.6131 kVA | **no** | **no** | — | sí |
| circuitos.html | 1.257 kVA ∠ 29.19° | **no** | **no** | — | sí |
| circuitos.html | Absorbida | sí | sí | sí | sí |
| circuitos.html | \|S\| | **no** | **no** | — | sí |
| circuitos.html | 1.257 kVA | **no** | **no** | — | sí |
| circuitos.html | fp total | sí | sí | sí | sí |
| circuitos.html | 0.873 en atraso (inductivo) | **no** | **no** | — | sí |
| circuitos.html | ✓ Se cumple el balance: lo que entregan las fuentes es lo que absorben los demás. | sí | sí | sí | sí |
| circuitos.html | pulsa uno: Thévenin | sí | sí | sí | sí |
| circuitos.html | 58.53 V ∠ 60.81° | **no** | **no** | — | sí |
| circuitos.html | 138.9 V ∠ −119.2° | **no** | **no** | — | sí |
| circuitos.html | Resuelto en CA a 60 Hz · ω = 377 rad/s · 4 nodos · fp total 0.873 (en atraso (inductivo)) · un condensador de 46.49 µF lo lleva a 0,95 | **no** | **no** | — | sí |
| circuitos.html | Insertar en otra web | sí | sí | sí | sí |
| circuitos.html | Pega este código en tu blog, aula virtual o presentación. Quien lo vea puede moverlo y medir, pero nada se guarda en su navegador. | sí | sí | sí | sí |
| circuitos.html | Copiar | sí | sí | sí | sí |
| circuitos.html | Cerrar | sí | sí | sí | sí |
| circuitos.html | Ir a la pantalla de inicio | sí | sí | sí | sí |
| circuitos.html | Cómo elegir | sí | sí | sí | sí |
| circuitos.html | Azul plano y amarillo | sí | sí | sí | sí |
| circuitos.html | Noche profunda y azul hielo | sí | sí | sí | sí |
| circuitos.html | Negro total y violeta | sí | sí | sí | sí |
| circuitos.html | Alto contraste, verde eléctrico | sí | sí | sí | sí |
| circuitos.html | Máscara verde y cobre dorado | sí | sí | sí | sí |
| circuitos.html | Papel blanco y tinta roja | sí | sí | sí | sí |
| circuitos.html | Papel viejo y cobre | sí | sí | sí | sí |
| circuitos.html | Blanco limpio y verde menta | sí | sí | sí | sí |
| circuitos.html | Azul ballena sobre blanco | sí | sí | sí | sí |
| circuitos.html | Marfil y arcilla, con serifa | sí | sí | sí | sí |
| circuitos.html | Tinta sumi, bermellón y sakura | sí | sí | sí | sí |
| circuitos.html | Saturación y brillo | sí | sí | sí | sí |
| circuitos.html | Tono | sí | sí | sí | sí |
| circuitos.html | Código de color | sí | sí | sí | sí |
| circuitos.html | Colores rápidos | sí | sí | sí | sí |
| circuitos.html | #FFC83D | **no** | **no** | — | sí |
| circuitos.html | Acento #FFC83D | sí | sí | sí | sí |
| circuitos.html | #FF6B35 | **no** | **no** | — | sí |
| circuitos.html | Acento #FF6B35 | sí | sí | sí | sí |
| circuitos.html | #E63946 | **no** | **no** | — | sí |
| circuitos.html | Acento #E63946 | sí | sí | sí | sí |
| circuitos.html | #F72585 | **no** | **no** | — | sí |
| circuitos.html | Acento #F72585 | sí | sí | sí | sí |
| circuitos.html | #7209B7 | **no** | **no** | — | sí |
| circuitos.html | Acento #7209B7 | sí | sí | sí | sí |
| circuitos.html | #4361EE | **no** | **no** | — | sí |
| circuitos.html | Acento #4361EE | sí | sí | sí | sí |
| circuitos.html | #4CC9F0 | **no** | **no** | — | sí |
| circuitos.html | Acento #4CC9F0 | sí | sí | sí | sí |
| circuitos.html | #2A9D8F | **no** | **no** | — | sí |
| circuitos.html | Acento #2A9D8F | sí | sí | sí | sí |
| circuitos.html | #52B788 | **no** | **no** | — | sí |
| circuitos.html | Acento #52B788 | sí | sí | sí | sí |
| circuitos.html | #94A3B8 | **no** | **no** | — | sí |
| circuitos.html | Acento #94A3B8 | sí | sí | sí | sí |
| circuitos.html | Estilo del fondo | sí | sí | sí | sí |
| circuitos.html | Vista | sí | sí | sí | sí |
| circuitos.html | Análisis | sí | sí | sí | sí |
| circuitos.html | Circuitos 1: continua | sí | sí | sí | sí |
| circuitos.html | Circuitos 2: alterna con fasores | sí | sí | sí | sí |
| circuitos.html | Frecuencia del análisis en alterna (admite 60, 1k, 1.5k…) | sí | sí | sí | sí |
| circuitos.html | Frecuencia en hercios | sí | sí | sí | sí |
| circuitos.html | Las magnitudes de las fuentes y de los resultados | sí | sí | sí | sí |
| circuitos.html | Eficaces o de pico | sí | sí | sí | sí |
| circuitos.html | Seleccionar y mover componentes | sí | sí | sí | sí |
| circuitos.html | Tender un cable entre dos patas | sí | sí | sí | sí |
| circuitos.html | Girar el componente seleccionado | sí | sí | sí | sí |
| circuitos.html | Borrar lo seleccionado | sí | sí | sí | sí |
| circuitos.html | Empezar un circuito vacío | sí | sí | sí | sí |
| circuitos.html | Mostrar u ocultar las medidas sobre el dibujo | sí | sí | sí | sí |
| circuitos.html | Circuito de ejemplo | sí | sí | sí | sí |
| circuitos.html | Código para insertar este ejemplo en otra web | sí | sí | sí | sí |
| circuitos.html | Paleta de componentes | sí | sí | sí | sí |
| circuitos.html | Esquemático del circuito | sí | sí | sí | sí |
| circuitos.html | Diagrama fasorial | sí | sí | sí | sí |
| circuitos.html | Qué fasores | sí | sí | sí | sí |
| circuitos.html | Tensión y corriente en el tiempo | sí | sí | sí | sí |
| circuitos.html | Diagrama de Bode | sí | sí | sí | sí |
| circuitos.html | Qué se mide a la salida | sí | sí | sí | sí |
| circuitos.html | Frecuencia del cursor | **no** | **no** | — | sí |
| circuitos.html | Magnitud en decibelios | sí | sí | sí | sí |
| circuitos.html | Fase en grados | sí | sí | sí | sí |
| circuitos.html | Expresión | sí | sí | sí | sí |
| circuitos.html | Calcular | sí | sí | sí | sí |
| circuitos.html | Insertar símbolo | sí | sí | sí | sí |
| circuitos.html | Historial | sí | sí | sí | sí |
| circuitos.html | Esquema, vista con sus nodos y tabla: por separado o en una hoja | **no** | **no** | — | sí |
| circuitos.html | Thévenin de este nodo respecto a tierra | sí | sí | sí | sí |
| circuitos.html | Código del iframe | sí | sí | sí | sí |
| projects.html | Configuración | sí | sí | sí | sí |
| projects.html | Tema | sí | sí | sí | sí |
| projects.html | Temas | sí | sí | sí | sí |
| projects.html | Color propio | sí | sí | sí | sí |
| projects.html | Noche azul | sí | sí | sí | sí |
| projects.html | Medianoche | sí | sí | sí | sí |
| projects.html | Neón | sí | sí | sí | sí |
| projects.html | Placa | sí | sí | sí | sí |
| projects.html | Papel | sí | sí | sí | sí |
| projects.html | Sepia | sí | sí | **no** | sí |
| projects.html | Cada tema trae su color. Para elegir el tuyo, «Color propio». | sí | sí | sí | sí |
| projects.html | Temas secretos | sí | sí | sí | sí |
| projects.html | WorkBuddy | **no** | **no** | — | sí |
| projects.html | DeepSeek | **no** | **no** | — | sí |
| projects.html | Claude | **no** | **no** | — | sí |
| projects.html | Japón | sí | sí | sí | sí |
| projects.html | Fondo | sí | sí | sí | sí |
| projects.html | Oscuro | sí | sí | sí | sí |
| projects.html | Claro | sí | sí | sí | sí |
| projects.html | Color | sí | sí | **no** | sí |
| projects.html | Un fondo neutro con el color que elijas. Al elegir un tema, se usa el del tema. | sí | sí | sí | sí |
| projects.html | Animación del fondo | sí | sí | sí | sí |
| projects.html | Sólido | sí | sí | sí | sí |
| projects.html | Interactivo | sí | sí | sí | sí |
| projects.html | Del tema | sí | sí | sí | sí |
| projects.html | Corriente | sí | sí | sí | sí |
| projects.html | Señal | sí | sí | sí | sí |
| projects.html | Binario | sí | sí | sí | sí |
| projects.html | Nodos | sí | sí | sí | sí |
| projects.html | Ondas | sí | sí | sí | sí |
| projects.html | Idioma | sí | sí | sí | sí |
| projects.html | English | **no** | **no** | — | sí |
| projects.html | Español | **no** | **no** | — | sí |
| projects.html | 日本語 | **no** | **no** | — | sí |
| projects.html | Mis proyectos | sí | sí | sí | sí |
| projects.html | La cuenta no está disponible en este equipo. | sí | sí | sí | sí |
| projects.html | Volver a breadwire | sí | sí | sí | sí |
| projects.html | Circuito | sí | sí | sí | sí |
| projects.html | Digital | sí | sí | **no** | sí |
| projects.html | Tipo de proyecto | sí | sí | sí | sí |
| projects.html | Todos | sí | sí | sí | sí |
| projects.html | Analógico | sí | sí | sí | sí |
| projects.html | Ordenar por | sí | sí | sí | sí |
| projects.html | Más recientes | sí | sí | sí | sí |
| projects.html | Nombre | sí | sí | sí | sí |
| projects.html | Cargando los proyectos… | sí | sí | sí | sí |
| projects.html | Aún no hay proyectos en tu cuenta. | sí | sí | sí | sí |
| projects.html | Crea uno nuevo o sube los circuitos que tengas guardados en este equipo. | sí | sí | sí | sí |
| projects.html | Ver más | sí | sí | sí | sí |
| projects.html | Cerrar | sí | sí | sí | sí |
| projects.html | Cómo elegir | sí | sí | sí | sí |
| projects.html | Azul plano y amarillo | sí | sí | sí | sí |
| projects.html | Noche profunda y azul hielo | sí | sí | sí | sí |
| projects.html | Negro total y violeta | sí | sí | sí | sí |
| projects.html | Alto contraste, verde eléctrico | sí | sí | sí | sí |
| projects.html | Máscara verde y cobre dorado | sí | sí | sí | sí |
| projects.html | Papel blanco y tinta roja | sí | sí | sí | sí |
| projects.html | Papel viejo y cobre | sí | sí | sí | sí |
| projects.html | Blanco limpio y verde menta | sí | sí | sí | sí |
| projects.html | Azul ballena sobre blanco | sí | sí | sí | sí |
| projects.html | Marfil y arcilla, con serifa | sí | sí | sí | sí |
| projects.html | Tinta sumi, bermellón y sakura | sí | sí | sí | sí |
| projects.html | Saturación y brillo | sí | sí | sí | sí |
| projects.html | Tono | sí | sí | sí | sí |
| projects.html | Código de color | sí | sí | sí | sí |
| projects.html | Colores rápidos | sí | sí | sí | sí |
| projects.html | #FFC83D | **no** | **no** | — | sí |
| projects.html | Acento #FFC83D | sí | sí | sí | sí |
| projects.html | #FF6B35 | **no** | **no** | — | sí |
| projects.html | Acento #FF6B35 | sí | sí | sí | sí |
| projects.html | #E63946 | **no** | **no** | — | sí |
| projects.html | Acento #E63946 | sí | sí | sí | sí |
| projects.html | #F72585 | **no** | **no** | — | sí |
| projects.html | Acento #F72585 | sí | sí | sí | sí |
| projects.html | #7209B7 | **no** | **no** | — | sí |
| projects.html | Acento #7209B7 | sí | sí | sí | sí |
| projects.html | #4361EE | **no** | **no** | — | sí |
| projects.html | Acento #4361EE | sí | sí | sí | sí |
| projects.html | #4CC9F0 | **no** | **no** | — | sí |
| projects.html | Acento #4CC9F0 | sí | sí | sí | sí |
| projects.html | #2A9D8F | **no** | **no** | — | sí |
| projects.html | Acento #2A9D8F | sí | sí | sí | sí |
| projects.html | #52B788 | **no** | **no** | — | sí |
| projects.html | Acento #52B788 | sí | sí | sí | sí |
| projects.html | #94A3B8 | **no** | **no** | — | sí |
| projects.html | Acento #94A3B8 | sí | sí | sí | sí |
| projects.html | Estilo del fondo | sí | sí | sí | sí |
| projects.html | Buscar por nombre | sí | sí | sí | sí |
| privacidad.html | Configuración | sí | sí | sí | sí |
| privacidad.html | Tema | sí | sí | sí | sí |
| privacidad.html | Temas | sí | sí | sí | sí |
| privacidad.html | Color propio | sí | sí | sí | sí |
| privacidad.html | Noche azul | sí | sí | sí | sí |
| privacidad.html | Medianoche | sí | sí | sí | sí |
| privacidad.html | Neón | sí | sí | sí | sí |
| privacidad.html | Placa | sí | sí | sí | sí |
| privacidad.html | Papel | sí | sí | sí | sí |
| privacidad.html | Sepia | sí | sí | **no** | sí |
| privacidad.html | Cada tema trae su color. Para elegir el tuyo, «Color propio». | sí | sí | sí | sí |
| privacidad.html | Temas secretos | sí | sí | sí | sí |
| privacidad.html | WorkBuddy | **no** | **no** | — | sí |
| privacidad.html | DeepSeek | **no** | **no** | — | sí |
| privacidad.html | Claude | **no** | **no** | — | sí |
| privacidad.html | Japón | sí | sí | sí | sí |
| privacidad.html | Fondo | sí | sí | sí | sí |
| privacidad.html | Oscuro | sí | sí | sí | sí |
| privacidad.html | Claro | sí | sí | sí | sí |
| privacidad.html | Color | sí | sí | **no** | sí |
| privacidad.html | Un fondo neutro con el color que elijas. Al elegir un tema, se usa el del tema. | sí | sí | sí | sí |
| privacidad.html | Animación del fondo | sí | sí | sí | sí |
| privacidad.html | Sólido | sí | sí | sí | sí |
| privacidad.html | Interactivo | sí | sí | sí | sí |
| privacidad.html | Del tema | sí | sí | sí | sí |
| privacidad.html | Corriente | sí | sí | sí | sí |
| privacidad.html | Señal | sí | sí | sí | sí |
| privacidad.html | Binario | sí | sí | sí | sí |
| privacidad.html | Nodos | sí | sí | sí | sí |
| privacidad.html | Ondas | sí | sí | sí | sí |
| privacidad.html | Idioma | sí | sí | sí | sí |
| privacidad.html | English | **no** | **no** | — | sí |
| privacidad.html | Español | **no** | **no** | — | sí |
| privacidad.html | 日本語 | **no** | **no** | — | sí |
| privacidad.html | Privacidad | sí | sí | sí | sí |
| privacidad.html | Qué datos guarda breadwire, para qué y cómo puedes llevártelos o borrarlos. Última actualización: 26 de octubre de 2026. | sí | sí | sí | sí |
| privacidad.html | Quién responde de tus datos | sí | sí | sí | sí |
| privacidad.html | breadwire es un proyecto de la Universidad Pedagógica y Tecnológica de Colombia (UPTC). Puedes escribir a los desarrolladores en juan.vargas43@uptc.edu.co o en nestor.menjuren@uptc.edu.co. | sí | sí | sí | sí |
| privacidad.html | Qué datos se recogen | sí | sí | sí | sí |
| privacidad.html | Al entrar con Google se guardan tu correo, tu nombre y tu foto de perfil, tal como los da Google. Se guardan también los circuitos que subas, tu idioma y tu tema. El proveedor de alojamiento registra la dirección IP y la fecha de cada petición, como cualquier servidor web. | sí | sí | sí | sí |
| privacidad.html | Para qué se usan | sí | sí | sí | sí |
| privacidad.html | Solo para identificarte, guardar tus circuitos y abrirlos en otro equipo. Si marcas un proyecto como público, cualquiera con el enlace puede verlo. No se usan para publicidad ni se perfilan. | sí | sí | sí | sí |
| privacidad.html | Con qué base legal | sí | sí | sí | sí |
| privacidad.html | Con tu consentimiento al entrar y con la necesidad de prestar el servicio que pides: guardar y sincronizar tus circuitos. | sí | sí | sí | sí |
| privacidad.html | Dónde se guardan | sí | sí | sí | sí |
| privacidad.html | En Supabase (base de datos y ficheros) y en Vercel (el sitio). Son los dos proveedores de alojamiento y no reciben tus datos para nada más. La base de datos y los ficheros están en la región que eligió el responsable del proyecto. | sí | sí | sí | sí |
| privacidad.html | Cuánto tiempo | sí | sí | sí | sí |
| privacidad.html | Mientras tu cuenta exista. Si la borras, se borran la cuenta, el perfil, todos tus proyectos y las miniaturas, sin copia posterior. | sí | sí | sí | sí |
| privacidad.html | Con quién se comparte | sí | sí | sí | sí |
| privacidad.html | Con nadie. No se venden ni se ceden datos. Los proyectos que marques como públicos los puede ver cualquier persona que tenga el enlace, y eso incluye su título y su contenido. | sí | sí | sí | sí |
| privacidad.html | Tus derechos | sí | sí | sí | sí |
| privacidad.html | Puedes acceder a tus datos, corregirlos, llevártelos y borrarlos. Los dos últimos están en el engranaje, en «Tu cuenta»: «Exportar mis datos» descarga un archivo con todo y «Eliminar mi cuenta» lo borra. Para cualquier otra cosa, escribe a los correos de arriba. | sí | sí | sí | sí |
| privacidad.html | Cookies y almacenamiento | sí | sí | sí | sí |
| privacidad.html | No hay cookies de publicidad ni de analítica. El navegador guarda tu trabajo en el almacenamiento local y una entrada para mantener la sesión abierta; nada de eso sale de tu equipo salvo los circuitos que decidas subir. | sí | sí | sí | sí |
| privacidad.html | La medición de uso está | sí | sí | sí | sí |
| privacidad.html | apagada por defecto | sí | sí | sí | sí |
| privacidad.html | . Si el responsable del sitio la activa, se hace sin cookies y sin identificarte: sólo cuenta que se abrió un entorno, que se hizo una traducción, que se abrió una plantilla o un reto, que se usó el asistente y que se exportó un proyecto. No se envía el contenido de tus circuitos. | sí | sí | sí | sí |
| privacidad.html | Menores | sí | sí | sí | sí |
| privacidad.html | Para usar una cuenta hay que tener al menos 13 años, o la edad mínima que marque la ley de tu país. Sin cuenta, breadwire funciona igual y no recoge nada. | sí | sí | sí | sí |
| privacidad.html | Cambios | sí | sí | sí | sí |
| privacidad.html | Si esta política cambia, se avisa aquí con la fecha nueva. El uso del servicio después del aviso significa que estás de acuerdo. | sí | sí | sí | sí |
| privacidad.html | Condiciones de uso | sí | sí | sí | sí |
| privacidad.html | Volver a breadwire | sí | sí | sí | sí |
| privacidad.html | Cerrar | sí | sí | sí | sí |
| privacidad.html | Cómo elegir | sí | sí | sí | sí |
| privacidad.html | Azul plano y amarillo | sí | sí | sí | sí |
| privacidad.html | Noche profunda y azul hielo | sí | sí | sí | sí |
| privacidad.html | Negro total y violeta | sí | sí | sí | sí |
| privacidad.html | Alto contraste, verde eléctrico | sí | sí | sí | sí |
| privacidad.html | Máscara verde y cobre dorado | sí | sí | sí | sí |
| privacidad.html | Papel blanco y tinta roja | sí | sí | sí | sí |
| privacidad.html | Papel viejo y cobre | sí | sí | sí | sí |
| privacidad.html | Blanco limpio y verde menta | sí | sí | sí | sí |
| privacidad.html | Azul ballena sobre blanco | sí | sí | sí | sí |
| privacidad.html | Marfil y arcilla, con serifa | sí | sí | sí | sí |
| privacidad.html | Tinta sumi, bermellón y sakura | sí | sí | sí | sí |
| privacidad.html | Saturación y brillo | sí | sí | sí | sí |
| privacidad.html | Tono | sí | sí | sí | sí |
| privacidad.html | Código de color | sí | sí | sí | sí |
| privacidad.html | Colores rápidos | sí | sí | sí | sí |
| privacidad.html | #FFC83D | **no** | **no** | — | sí |
| privacidad.html | Acento #FFC83D | sí | sí | sí | sí |
| privacidad.html | #FF6B35 | **no** | **no** | — | sí |
| privacidad.html | Acento #FF6B35 | sí | sí | sí | sí |
| privacidad.html | #E63946 | **no** | **no** | — | sí |
| privacidad.html | Acento #E63946 | sí | sí | sí | sí |
| privacidad.html | #F72585 | **no** | **no** | — | sí |
| privacidad.html | Acento #F72585 | sí | sí | sí | sí |
| privacidad.html | #7209B7 | **no** | **no** | — | sí |
| privacidad.html | Acento #7209B7 | sí | sí | sí | sí |
| privacidad.html | #4361EE | **no** | **no** | — | sí |
| privacidad.html | Acento #4361EE | sí | sí | sí | sí |
| privacidad.html | #4CC9F0 | **no** | **no** | — | sí |
| privacidad.html | Acento #4CC9F0 | sí | sí | sí | sí |
| privacidad.html | #2A9D8F | **no** | **no** | — | sí |
| privacidad.html | Acento #2A9D8F | sí | sí | sí | sí |
| privacidad.html | #52B788 | **no** | **no** | — | sí |
| privacidad.html | Acento #52B788 | sí | sí | sí | sí |
| privacidad.html | #94A3B8 | **no** | **no** | — | sí |
| privacidad.html | Acento #94A3B8 | sí | sí | sí | sí |
| privacidad.html | Estilo del fondo | sí | sí | sí | sí |
| condiciones.html | Configuración | sí | sí | sí | sí |
| condiciones.html | Tema | sí | sí | sí | sí |
| condiciones.html | Temas | sí | sí | sí | sí |
| condiciones.html | Color propio | sí | sí | sí | sí |
| condiciones.html | Noche azul | sí | sí | sí | sí |
| condiciones.html | Medianoche | sí | sí | sí | sí |
| condiciones.html | Neón | sí | sí | sí | sí |
| condiciones.html | Placa | sí | sí | sí | sí |
| condiciones.html | Papel | sí | sí | sí | sí |
| condiciones.html | Sepia | sí | sí | **no** | sí |
| condiciones.html | Cada tema trae su color. Para elegir el tuyo, «Color propio». | sí | sí | sí | sí |
| condiciones.html | Temas secretos | sí | sí | sí | sí |
| condiciones.html | WorkBuddy | **no** | **no** | — | sí |
| condiciones.html | DeepSeek | **no** | **no** | — | sí |
| condiciones.html | Claude | **no** | **no** | — | sí |
| condiciones.html | Japón | sí | sí | sí | sí |
| condiciones.html | Fondo | sí | sí | sí | sí |
| condiciones.html | Oscuro | sí | sí | sí | sí |
| condiciones.html | Claro | sí | sí | sí | sí |
| condiciones.html | Color | sí | sí | **no** | sí |
| condiciones.html | Un fondo neutro con el color que elijas. Al elegir un tema, se usa el del tema. | sí | sí | sí | sí |
| condiciones.html | Animación del fondo | sí | sí | sí | sí |
| condiciones.html | Sólido | sí | sí | sí | sí |
| condiciones.html | Interactivo | sí | sí | sí | sí |
| condiciones.html | Del tema | sí | sí | sí | sí |
| condiciones.html | Corriente | sí | sí | sí | sí |
| condiciones.html | Señal | sí | sí | sí | sí |
| condiciones.html | Binario | sí | sí | sí | sí |
| condiciones.html | Nodos | sí | sí | sí | sí |
| condiciones.html | Ondas | sí | sí | sí | sí |
| condiciones.html | Idioma | sí | sí | sí | sí |
| condiciones.html | English | **no** | **no** | — | sí |
| condiciones.html | Español | **no** | **no** | — | sí |
| condiciones.html | 日本語 | **no** | **no** | — | sí |
| condiciones.html | Condiciones de uso | sí | sí | sí | sí |
| condiciones.html | Las reglas del trato entre tú y breadwire, en corto. Última actualización: 25 de octubre de 2026. | sí | sí | sí | sí |
| condiciones.html | Qué es breadwire | sí | sí | sí | sí |
| condiciones.html | Una herramienta para dibujar un esquema eléctrico y obtener su montaje en protoboard, con vista 2D, vista 3D y guía de montaje. Es un proyecto educativo de la Universidad Pedagógica y Tecnológica de Colombia (UPTC). | sí | sí | sí | sí |
| condiciones.html | Tu cuenta | sí | sí | sí | sí |
| condiciones.html | Puedes usar breadwire sin cuenta. Si entras, eres responsable de que lo que hagas con ella cumpla la ley y estas condiciones. La cuenta es personal: no la compartas. | sí | sí | sí | sí |
| condiciones.html | Tus circuitos son tuyos | sí | sí | sí | sí |
| condiciones.html | No reclamamos ningún derecho sobre lo que dibujas. Puedes exportarlo, llevártelo y borrarlo cuando quieras. | sí | sí | sí | sí |
| condiciones.html | Lo que nos permites hacer con ellos | sí | sí | sí | sí |
| condiciones.html | Solo alojarlos y hacer copias de seguridad para que no los pierdas. Si marcas un proyecto como público, nos permites además mostrarlo a quien tenga el enlace. Ese permiso termina cuando dejas de compartirlo o lo borras. | sí | sí | sí | sí |
| condiciones.html | Uso aceptable | sí | sí | sí | sí |
| condiciones.html | No uses breadwire para nada ilícito, para intentar tumbar el servicio ni para subir contenido que no sea tuyo o que vulnere derechos de otros. | sí | sí | sí | sí |
| condiciones.html | Sin garantía | sí | sí | sí | sí |
| condiciones.html | El montaje que propone breadwire es una ayuda para estudiar y montar, no una verificación eléctrica. Comprueba siempre el circuito antes de conectarlo a nada que pueda estropearse o hacer daño. El servicio se ofrece tal como está, sin garantía de disponibilidad ni de que esté libre de errores. | sí | sí | sí | sí |
| condiciones.html | Límite de responsabilidad | sí | sí | sí | sí |
| condiciones.html | En la medida en que la ley lo permita, no respondemos de daños indirectos ni de pérdidas de datos derivadas del uso de la herramienta. Lleva copia de lo que te importe: «Exportar mis datos» está para eso. | sí | sí | sí | sí |
| condiciones.html | Baja | sí | sí | sí | sí |
| condiciones.html | Puedes borrar tu cuenta cuando quieras desde el engranaje, en «Tu cuenta». Se borra todo y no se puede deshacer. | sí | sí | sí | sí |
| condiciones.html | Cambios | sí | sí | sí | sí |
| condiciones.html | Si estas condiciones cambian, se avisa aquí con la fecha nueva. Si no estás de acuerdo con el cambio, puedes borrar tu cuenta. | sí | sí | sí | sí |
| condiciones.html | Ley aplicable | sí | sí | sí | sí |
| condiciones.html | Estas condiciones se rigen por la ley colombiana. Para cualquier duda, escribe a juan.vargas43@uptc.edu.co o a nestor.menjuren@uptc.edu.co. | sí | sí | sí | sí |
| condiciones.html | Privacidad | sí | sí | sí | sí |
| condiciones.html | Volver a breadwire | sí | sí | sí | sí |
| condiciones.html | Cerrar | sí | sí | sí | sí |
| condiciones.html | Cómo elegir | sí | sí | sí | sí |
| condiciones.html | Azul plano y amarillo | sí | sí | sí | sí |
| condiciones.html | Noche profunda y azul hielo | sí | sí | sí | sí |
| condiciones.html | Negro total y violeta | sí | sí | sí | sí |
| condiciones.html | Alto contraste, verde eléctrico | sí | sí | sí | sí |
| condiciones.html | Máscara verde y cobre dorado | sí | sí | sí | sí |
| condiciones.html | Papel blanco y tinta roja | sí | sí | sí | sí |
| condiciones.html | Papel viejo y cobre | sí | sí | sí | sí |
| condiciones.html | Blanco limpio y verde menta | sí | sí | sí | sí |
| condiciones.html | Azul ballena sobre blanco | sí | sí | sí | sí |
| condiciones.html | Marfil y arcilla, con serifa | sí | sí | sí | sí |
| condiciones.html | Tinta sumi, bermellón y sakura | sí | sí | sí | sí |
| condiciones.html | Saturación y brillo | sí | sí | sí | sí |
| condiciones.html | Tono | sí | sí | sí | sí |
| condiciones.html | Código de color | sí | sí | sí | sí |
| condiciones.html | Colores rápidos | sí | sí | sí | sí |
| condiciones.html | #FFC83D | **no** | **no** | — | sí |
| condiciones.html | Acento #FFC83D | sí | sí | sí | sí |
| condiciones.html | #FF6B35 | **no** | **no** | — | sí |
| condiciones.html | Acento #FF6B35 | sí | sí | sí | sí |
| condiciones.html | #E63946 | **no** | **no** | — | sí |
| condiciones.html | Acento #E63946 | sí | sí | sí | sí |
| condiciones.html | #F72585 | **no** | **no** | — | sí |
| condiciones.html | Acento #F72585 | sí | sí | sí | sí |
| condiciones.html | #7209B7 | **no** | **no** | — | sí |
| condiciones.html | Acento #7209B7 | sí | sí | sí | sí |
| condiciones.html | #4361EE | **no** | **no** | — | sí |
| condiciones.html | Acento #4361EE | sí | sí | sí | sí |
| condiciones.html | #4CC9F0 | **no** | **no** | — | sí |
| condiciones.html | Acento #4CC9F0 | sí | sí | sí | sí |
| condiciones.html | #2A9D8F | **no** | **no** | — | sí |
| condiciones.html | Acento #2A9D8F | sí | sí | sí | sí |
| condiciones.html | #52B788 | **no** | **no** | — | sí |
| condiciones.html | Acento #52B788 | sí | sí | sí | sí |
| condiciones.html | #94A3B8 | **no** | **no** | — | sí |
| condiciones.html | Acento #94A3B8 | sí | sí | sí | sí |
| condiciones.html | Estilo del fondo | sí | sí | sí | sí |
| clase.html | Configuración | sí | sí | sí | sí |
| clase.html | Tema | sí | sí | sí | sí |
| clase.html | Temas | sí | sí | sí | sí |
| clase.html | Color propio | sí | sí | sí | sí |
| clase.html | Noche azul | sí | sí | sí | sí |
| clase.html | Medianoche | sí | sí | sí | sí |
| clase.html | Neón | sí | sí | sí | sí |
| clase.html | Placa | sí | sí | sí | sí |
| clase.html | Papel | sí | sí | sí | sí |
| clase.html | Sepia | sí | sí | **no** | sí |
| clase.html | Cada tema trae su color. Para elegir el tuyo, «Color propio». | sí | sí | sí | sí |
| clase.html | Temas secretos | sí | sí | sí | sí |
| clase.html | WorkBuddy | **no** | **no** | — | sí |
| clase.html | DeepSeek | **no** | **no** | — | sí |
| clase.html | Claude | **no** | **no** | — | sí |
| clase.html | Japón | sí | sí | sí | sí |
| clase.html | Fondo | sí | sí | sí | sí |
| clase.html | Oscuro | sí | sí | sí | sí |
| clase.html | Claro | sí | sí | sí | sí |
| clase.html | Color | sí | sí | **no** | sí |
| clase.html | Un fondo neutro con el color que elijas. Al elegir un tema, se usa el del tema. | sí | sí | sí | sí |
| clase.html | Animación del fondo | sí | sí | sí | sí |
| clase.html | Sólido | sí | sí | sí | sí |
| clase.html | Interactivo | sí | sí | sí | sí |
| clase.html | Del tema | sí | sí | sí | sí |
| clase.html | Corriente | sí | sí | sí | sí |
| clase.html | Señal | sí | sí | sí | sí |
| clase.html | Binario | sí | sí | sí | sí |
| clase.html | Nodos | sí | sí | sí | sí |
| clase.html | Ondas | sí | sí | sí | sí |
| clase.html | Idioma | sí | sí | sí | sí |
| clase.html | English | **no** | **no** | — | sí |
| clase.html | Español | **no** | **no** | — | sí |
| clase.html | 日本語 | **no** | **no** | — | sí |
| clase.html | Crear un paquete de clase | sí | sí | sí | sí |
| clase.html | Elige los retos y escribe lo que tienen que hacer. Se descarga un archivo que tus alumnos abren; no hace falta cuenta ni conexión. | sí | sí | sí | sí |
| clase.html | Título de la clase | sí | sí | sí | sí |
| clase.html | Profesor | sí | sí | sí | sí |
| clase.html | Instrucciones | sí | sí | sí | sí |
| clase.html | Retos | sí | sí | sí | sí |
| clase.html | Puerta AND de 2 entradas | sí | sí | sí | sí |
| clase.html | Puerta AND de 3 entradas | **no** | **no** | — | sí |
| clase.html | Puerta OR de 2 entradas | **no** | **no** | — | sí |
| clase.html | Puerta OR de 3 entradas | **no** | **no** | — | sí |
| clase.html | Puerta NAND de 2 entradas | **no** | **no** | — | sí |
| clase.html | Puerta NOR de 2 entradas | **no** | **no** | — | sí |
| clase.html | Puerta XOR de 2 entradas | **no** | **no** | — | sí |
| clase.html | Detector de mayoría de 3 | sí | sí | sí | sí |
| clase.html | Puerta XNOR de 2 entradas | **no** | **no** | — | sí |
| clase.html | Decodificador de 2 a 4 | **no** | **no** | — | sí |
| clase.html | Multiplexor de 2 a 1 | **no** | **no** | — | sí |
| clase.html | Paridad par de 4 bits | **no** | **no** | — | sí |
| clase.html | Semisumador de 2 bits | sí | sí | sí | sí |
| clase.html | Comparador de igualdad de 2 bits | **no** | **no** | — | sí |
| clase.html | Detector de BCD inválido | **no** | **no** | — | sí |
| clase.html | Paridad impar de 3 bits | **no** | **no** | — | sí |
| clase.html | Detector de mayoría de 5 | **no** | **no** | — | sí |
| clase.html | Sumador completo de 1 bit | **no** | **no** | — | sí |
| clase.html | Comparador de dos números de 2 bits | **no** | **no** | — | sí |
| clase.html | BCD a 7 segmentos | sí | sí | sí | sí |
| clase.html | Ningún reto elegido | sí | sí | sí | sí |
| clase.html | Descargar el paquete | sí | sí | sí | sí |
| clase.html | Abrir un paquete | sí | sí | sí | sí |
| clase.html | Abre el archivo que te ha dado tu profesor. Verás las tareas y podrás entregar lo que lleves hecho. | sí | sí | sí | sí |
| clase.html | El archivo de la clase | sí | sí | sí | sí |
| clase.html | Tu nombre | sí | sí | sí | sí |
| clase.html | Descargar mi resultado | sí | sí | sí | sí |
| clase.html | La hoja del profesor | sí | sí | sí | sí |
| clase.html | Suelta aquí los resultados que te han entregado. Se corrigen solos y se descargan en un CSV. | sí | sí | sí | sí |
| clase.html | Los resultados | sí | sí | sí | sí |
| clase.html | Descargar el CSV | sí | sí | sí | sí |
| clase.html | Volver a breadwire | sí | sí | sí | sí |
| clase.html | Cerrar | sí | sí | sí | sí |
| clase.html | Cómo elegir | sí | sí | sí | sí |
| clase.html | Azul plano y amarillo | sí | sí | sí | sí |
| clase.html | Noche profunda y azul hielo | sí | sí | sí | sí |
| clase.html | Negro total y violeta | sí | sí | sí | sí |
| clase.html | Alto contraste, verde eléctrico | sí | sí | sí | sí |
| clase.html | Máscara verde y cobre dorado | sí | sí | sí | sí |
| clase.html | Papel blanco y tinta roja | sí | sí | sí | sí |
| clase.html | Papel viejo y cobre | sí | sí | sí | sí |
| clase.html | Blanco limpio y verde menta | sí | sí | sí | sí |
| clase.html | Azul ballena sobre blanco | sí | sí | sí | sí |
| clase.html | Marfil y arcilla, con serifa | sí | sí | sí | sí |
| clase.html | Tinta sumi, bermellón y sakura | sí | sí | sí | sí |
| clase.html | Saturación y brillo | sí | sí | sí | sí |
| clase.html | Tono | sí | sí | sí | sí |
| clase.html | Código de color | sí | sí | sí | sí |
| clase.html | Colores rápidos | sí | sí | sí | sí |
| clase.html | #FFC83D | **no** | **no** | — | sí |
| clase.html | Acento #FFC83D | sí | sí | sí | sí |
| clase.html | #FF6B35 | **no** | **no** | — | sí |
| clase.html | Acento #FF6B35 | sí | sí | sí | sí |
| clase.html | #E63946 | **no** | **no** | — | sí |
| clase.html | Acento #E63946 | sí | sí | sí | sí |
| clase.html | #F72585 | **no** | **no** | — | sí |
| clase.html | Acento #F72585 | sí | sí | sí | sí |
| clase.html | #7209B7 | **no** | **no** | — | sí |
| clase.html | Acento #7209B7 | sí | sí | sí | sí |
| clase.html | #4361EE | **no** | **no** | — | sí |
| clase.html | Acento #4361EE | sí | sí | sí | sí |
| clase.html | #4CC9F0 | **no** | **no** | — | sí |
| clase.html | Acento #4CC9F0 | sí | sí | sí | sí |
| clase.html | #2A9D8F | **no** | **no** | — | sí |
| clase.html | Acento #2A9D8F | sí | sí | sí | sí |
| clase.html | #52B788 | **no** | **no** | — | sí |
| clase.html | Acento #52B788 | sí | sí | sí | sí |
| clase.html | #94A3B8 | **no** | **no** | — | sí |
| clase.html | Acento #94A3B8 | sí | sí | sí | sí |
| clase.html | Estilo del fondo | sí | sí | sí | sí |
| clase.html | 3.º B · Electrónica | sí | sí | sí | sí |
