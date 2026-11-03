# Registro de cobertura

**Generado por `node tools/cover-report.cjs --init`.** Una fila por
unidad; el estado lo pone la persona que la cierra, no el generador.
Estados: `hecho` · `sin verificar` · `roto` · `pendiente`.

Generado el 2026-11-03.

## Resumen

| Inventario | Unidades | Implementado por |
| --- | --- | --- |
| I-1 Ficheros | 1090 | `cover-report` + `cover-files` |
| I-2 Controles | 338 | `cover-ui` (hoy: sólo HTML) |
| I-3 Piezas | 129 | `cover-parts` |
| I-4 Plantillas | 12 | `cover-report` |
| I-5 Suites | 171 | `cover-report` |
| I-6 Sondas | 127 | `cover-report` |
| I-7 Cadenas | — | `cover-strings` (sin escribir) |

## I-1 · Ficheros

| Fichero | Tipo | Estado | Prueba | Nota |
| --- | --- | --- | --- | --- |
| `.gitattributes` | otro | pendiente |  |  |
| `.github/workflows/supabase-keepalive.yml` | otro | pendiente |  |  |
| `.github/workflows/test.yml` | otro | pendiente |  |  |
| `.gitignore` | otro | pendiente |  |  |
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
| `clase.html` | código | pendiente |  |  |
| `condiciones.html` | código | pendiente |  |  |
| `css/bot.css` | código | pendiente |  |  |
| `css/circuitos.css` | código | pendiente |  |  |
| `css/clase.css` | código | pendiente |  |  |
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
| `ejemplos/decodificador-2-4.breadwire.json` | dato | pendiente |  |  |
| `ejemplos/entornos.json` | dato | pendiente |  |  |
| `ejemplos/index.json` | dato | pendiente |  |  |
| `ejemplos/lecciones/index.json` | dato | pendiente |  |  |
| `ejemplos/mayoria-3.breadwire.json` | dato | pendiente |  |  |
| `ejemplos/mux-2-1.breadwire.json` | dato | pendiente |  |  |
| `ejemplos/nand-2.breadwire.json` | dato | pendiente |  |  |
| `ejemplos/nor-2.breadwire.json` | dato | pendiente |  |  |
| `ejemplos/or-2.breadwire.json` | dato | pendiente |  |  |
| `ejemplos/retos/index.json` | dato | pendiente |  |  |
| `ejemplos/semisumador.breadwire.json` | dato | pendiente |  |  |
| `ejemplos/sumador-completo.breadwire.json` | dato | pendiente |  |  |
| `ejemplos/xnor-2.breadwire.json` | dato | pendiente |  |  |
| `ejemplos/xor-2.breadwire.json` | dato | pendiente |  |  |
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
| `js/circuitos/analysis.js` | código | pendiente |  |  |
| `js/circuitos/app.js` | código | pendiente |  |  |
| `js/circuitos/calc.js` | código | pendiente |  |  |
| `js/circuitos/complex.js` | código | pendiente |  |  |
| `js/circuitos/cuadripolos.js` | código | pendiente |  |  |
| `js/circuitos/examples.js` | código | pendiente |  |  |
| `js/circuitos/explain.js` | código | pendiente |  |  |
| `js/circuitos/exportar.js` | código | pendiente |  |  |
| `js/circuitos/fasores.js` | código | pendiente |  |  |
| `js/circuitos/laplace.js` | código | pendiente |  |  |
| `js/circuitos/potencia.js` | código | pendiente |  |  |
| `js/circuitos/store.js` | código | pendiente |  |  |
| `js/circuitos/superposicion.js` | código | pendiente |  |  |
| `js/circuitos/teoremas.js` | código | pendiente |  |  |
| `js/circuitos/trifasica.js` | código | pendiente |  |  |
| `js/clase.js` | código | pendiente |  |  |
| `js/classpack.js` | código | pendiente |  |  |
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
| `js/digital/arduino/ide.js` | código | pendiente |  |  |
| `js/digital/arduino/ino.js` | código | pendiente |  |  |
| `js/digital/arduino/plotter.js` | código | pendiente |  |  |
| `js/digital/arduino/runtime.js` | código | pendiente |  |  |
| `js/digital/arduino/upload.js` | código | pendiente |  |  |
| `js/digital/audio.js` | código | pendiente |  |  |
| `js/digital/board.js` | código | pendiente |  |  |
| `js/digital/build.js` | código | pendiente |  |  |
| `js/digital/chip-symbols.js` | código | pendiente |  |  |
| `js/digital/circuit.js` | código | pendiente |  |  |
| `js/digital/export-files.js` | código | pendiente |  |  |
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
| `js/gate.js` | código | pendiente |  |  |
| `js/help.js` | código | pendiente |  |  |
| `js/home-bg.js` | código | pendiente |  |  |
| `js/home-counts.js` | código | pendiente |  |  |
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
| `js/parts/appearance.js` | código | pendiente |  |  |
| `js/parts/catalog.js` | código | pendiente |  |  |
| `js/parts/catalog.json` | dato | pendiente |  |  |
| `js/parts/ne555.js` | código | pendiente |  |  |
| `js/parts/packages.js` | código | pendiente |  |  |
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
| `js/templates.js` | código | pendiente |  |  |
| `js/theme-shots.js` | código | pendiente |  |  |
| `js/theme.js` | código | pendiente |  |  |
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
| `planes/ESTADO.md` | documento | pendiente |  |  |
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
| `planes/cobertura/t-clase.json` | dato | pendiente |  |  |
| `planes/cobertura/t-clock.json` | dato | pendiente |  |  |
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
| `planes/cobertura/t-model-dims.json` | dato | pendiente |  |  |
| `planes/cobertura/t-model-shots.json` | dato | pendiente |  |  |
| `planes/cobertura/t-mount-2d.json` | dato | pendiente |  |  |
| `planes/cobertura/t-mount-3d.json` | dato | pendiente |  |  |
| `planes/cobertura/t-mute-parts.json` | dato | pendiente |  |  |
| `planes/cobertura/t-netview.json` | dato | pendiente |  |  |
| `planes/cobertura/t-note.json` | dato | pendiente |  |  |
| `planes/cobertura/t-perf-3d.json` | dato | pendiente |  |  |
| `planes/cobertura/t-perf.json` | dato | pendiente |  |  |
| `planes/cobertura/t-pla.json` | dato | pendiente |  |  |
| `planes/cobertura/t-placa-dibujo.json` | dato | pendiente |  |  |
| `planes/cobertura/t-placa.json` | dato | pendiente |  |  |
| `planes/cobertura/t-projects.json` | dato | pendiente |  |  |
| `planes/cobertura/t-rails-freeze.json` | dato | pendiente |  |  |
| `planes/cobertura/t-reto.json` | dato | pendiente |  |  |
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
| `tests/account-data-ui.test.js` | código | pendiente |  |  |
| `tests/account-data.test.js` | código | pendiente |  |  |
| `tests/analog-convert.test.js` | código | pendiente |  |  |
| `tests/analog-parts.test.js` | código | pendiente |  |  |
| `tests/analysis.test.js` | código | pendiente |  |  |
| `tests/analyze.test.js` | código | pendiente |  |  |
| `tests/appearance.test.js` | código | pendiente |  |  |
| `tests/arduino-api.test.js` | código | pendiente |  |  |
| `tests/arduino-compat.test.js` | código | pendiente |  |  |
| `tests/arduino-compilador.test.js` | código | pendiente |  |  |
| `tests/arduino-debug.test.js` | código | pendiente |  |  |
| `tests/arduino-errors.test.js` | código | pendiente |  |  |
| `tests/arduino-peripherals.test.js` | código | pendiente |  |  |
| `tests/arduino-placa.test.js` | código | pendiente |  |  |
| `tests/arduino-pulsein.test.js` | código | pendiente |  |  |
| `tests/arduino-runtime.test.js` | código | pendiente |  |  |
| `tests/arduino-serial.test.js` | código | pendiente |  |  |
| `tests/arduino.test.js` | código | pendiente |  |  |
| `tests/asset-version.test.js` | código | pendiente |  |  |
| `tests/auth-session.test.js` | código | pendiente |  |  |
| `tests/bench-phase-meter.js` | código | pendiente |  |  |
| `tests/bench-polarity.js` | código | pendiente |  |  |
| `tests/blocks.test.js` | código | pendiente |  |  |
| `tests/board-geometry.test.js` | código | pendiente |  |  |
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
| `tests/challenge.test.js` | código | pendiente |  |  |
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
| `tests/dificultad.test.js` | código | pendiente |  |  |
| `tests/digital-circuit-api.test.js` | código | pendiente |  |  |
| `tests/digital-history.test.js` | código | pendiente |  |  |
| `tests/digital-netlist.test.js` | código | pendiente |  |  |
| `tests/digital-schematic.test.js` | código | pendiente |  |  |
| `tests/digital.test.js` | código | pendiente |  |  |
| `tests/edge.test.js` | código | pendiente |  |  |
| `tests/editor-history.test.js` | código | pendiente |  |  |
| `tests/editor-persistence.test.js` | código | pendiente |  |  |
| `tests/eeprom.test.js` | código | pendiente |  |  |
| `tests/elements.test.js` | código | pendiente |  |  |
| `tests/erc-golden.test.js` | código | pendiente |  |  |
| `tests/estado.test.js` | código | pendiente |  |  |
| `tests/explain.test.js` | código | pendiente |  |  |
| `tests/export-project.test.js` | código | pendiente |  |  |
| `tests/export.test.js` | código | pendiente |  |  |
| `tests/fasores.test.js` | código | pendiente |  |  |
| `tests/fixtures/banco-problemas.json` | dato | pendiente |  |  |
| `tests/fixtures/density-baseline-v9.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/1n4007.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/1n4148.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/2n2222.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/7400.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/7402.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/7404.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/7408.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/7410.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74107.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74109.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/7411.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74112.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74113.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74114.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74123.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74125.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/7413.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74133.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74137.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74138.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74139.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/7414.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74147.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74148.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74151.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74153.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74155.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74157.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74158.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74160.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74161.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74162.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74163.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74164.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74165.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74166.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74168.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74169.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74170.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74173.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74174.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74175.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/7418.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74181.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74182.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/7419.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74190.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74191.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74192.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74193.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74194.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74195.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74196.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74197.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/7420.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/7421.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/7424.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74240.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74241.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74244.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74245.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74247.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74256.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74259.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74260.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74266.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/7427.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74273.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74279.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74280.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74283.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74290.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74293.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74298.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74299.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/7430.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/7432.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/7434.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74352.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/7436.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74375.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74377.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74378.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74379.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/7438.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74381.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74386.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74390.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74393.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74398.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74399.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/744060.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/7442.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/7443.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/7444.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/7447.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74490.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/7451.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/7454.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74541.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/7455.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/7458.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74595.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/7464.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74669.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74670.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/747266.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/7473.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/7474.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/7475.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/7476.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/7476A.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/7477.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/7483A.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/7485.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/7486.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/7487.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/7490.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/7492.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/7493.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/7495.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/74hc08.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/PLA.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/acs712.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/arduino-uno.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/battery.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/bc547.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/bridge.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/buzzer.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/capacitor.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/capacitor_el.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/dht11.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/diode.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/display.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/esp32-devkit.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/fuse.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/ground.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/hc-sr04.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/iac.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/impedance.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/inductor.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/isource.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/isource_ac.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/ldr.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/led-5mm-red.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/led.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/lm311.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/lm358.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/lm7805.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/mcu.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/motor.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/ne555.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/npn.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/opamp.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/photodiode.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/pnp.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/pot-10k.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/potentiometer.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/pushbutton.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/regulator.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/res-1-4w.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/resistor.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/rpi-pico.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/sg90.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/switch.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/thermistor.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/transformer.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/transistor.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/vac.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/vsource.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/vsource_ac.json` | dato | pendiente |  |  |
| `tests/fixtures/hojas/zener.json` | dato | pendiente |  |  |
| `tests/fixtures/translator-circuits.json` | dato | pendiente |  |  |
| `tests/fixtures/translator-golden.json` | dato | pendiente |  |  |
| `tests/flow3d.test.js` | código | pendiente |  |  |
| `tests/guide.test.js` | código | pendiente |  |  |
| `tests/help.test.js` | código | pendiente |  |  |
| `tests/helpers/browser-stub.js` | código | pendiente |  |  |
| `tests/helpers/physical-check.js` | código | pendiente |  |  |
| `tests/i18n.test.js` | código | pendiente |  |  |
| `tests/import-local.test.js` | código | pendiente |  |  |
| `tests/imports.test.js` | código | pendiente |  |  |
| `tests/ino.test.js` | código | pendiente |  |  |
| `tests/instrumentos.test.js` | código | pendiente |  |  |
| `tests/invariants.test.js` | código | pendiente |  |  |
| `tests/jwt.test.js` | código | pendiente |  |  |
| `tests/lab-engine.test.js` | código | pendiente |  |  |
| `tests/lab-to-circuit.test.js` | código | pendiente |  |  |
| `tests/lab-to-table.test.js` | código | pendiente |  |  |
| `tests/lab.test.js` | código | pendiente |  |  |
| `tests/lcd.test.js` | código | pendiente |  |  |
| `tests/leak.test.js` | código | pendiente |  |  |
| `tests/lessons.test.js` | código | pendiente |  |  |
| `tests/lib.test.js` | código | pendiente |  |  |
| `tests/libro-digital.test.js` | código | pendiente |  |  |
| `tests/libro-ejemplos.test.js` | código | pendiente |  |  |
| `tests/limits.test.js` | código | pendiente |  |  |
| `tests/links.test.js` | código | pendiente |  |  |
| `tests/logic-proof.test.js` | código | pendiente |  |  |
| `tests/mcu-placas.test.js` | código | pendiente |  |  |
| `tests/menu-tree.test.js` | código | pendiente |  |  |
| `tests/metrics.test.js` | código | pendiente |  |  |
| `tests/mna.test.js` | código | pendiente |  |  |
| `tests/model-2d.test.js` | código | pendiente |  |  |
| `tests/model-3d.test.js` | código | pendiente |  |  |
| `tests/models-source.test.js` | código | pendiente |  |  |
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
| `tests/piezas-2d.test.js` | código | pendiente |  |  |
| `tests/plantillas-40.test.js` | código | pendiente |  |  |
| `tests/plotter-window.test.js` | código | pendiente |  |  |
| `tests/plotter.test.js` | código | pendiente |  |  |
| `tests/portada-cifras.test.js` | código | pendiente |  |  |
| `tests/potencia.test.js` | código | pendiente |  |  |
| `tests/project-format.test.js` | código | pendiente |  |  |
| `tests/project-model.test.js` | código | pendiente |  |  |
| `tests/pwa.test.js` | código | pendiente |  |  |
| `tests/repro-multiboard.js` | código | pendiente |  |  |
| `tests/rotate.test.js` | código | pendiente |  |  |
| `tests/rows.test.js` | código | pendiente |  |  |
| `tests/scope-sim.test.js` | código | pendiente |  |  |
| `tests/scope-window.test.js` | código | pendiente |  |  |
| `tests/scope.test.js` | código | pendiente |  |  |
| `tests/sequential.test.js` | código | pendiente |  |  |
| `tests/servo.test.js` | código | pendiente |  |  |
| `tests/share-url.test.js` | código | pendiente |  |  |
| `tests/shopping.test.js` | código | pendiente |  |  |
| `tests/sim-scope.test.js` | código | pendiente |  |  |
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
| `tests/theme.test.js` | código | pendiente |  |  |
| `tests/thumb.test.js` | código | pendiente |  |  |
| `tests/timing.test.js` | código | pendiente |  |  |
| `tests/trafo.test.js` | código | pendiente |  |  |
| `tests/transient.test.js` | código | pendiente |  |  |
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
| `tools/_tipos-traductor.cjs` | código | pendiente |  |  |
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
| `tools/cover-lines.cjs` | código | pendiente |  |  |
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
| `tools/lines-allow.json` | dato | pendiente |  |  |
| `tools/lint-allow.cjs` | código | pendiente |  |  |
| `tools/lint-allow.json` | dato | pendiente |  |  |
| `tools/lint-rules.cjs` | código | pendiente |  |  |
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
| `tools/t-ask.cjs` | código | pendiente |  |  |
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
| `tools/t-canvas.cjs` | código | pendiente |  |  |
| `tools/t-captura.cjs` | código | pendiente |  |  |
| `tools/t-catalog-ui.cjs` | código | pendiente |  |  |
| `tools/t-challenge.cjs` | código | pendiente |  |  |
| `tools/t-chips.cjs` | código | pendiente |  |  |
| `tools/t-circuitos.cjs` | código | pendiente |  |  |
| `tools/t-clase.cjs` | código | pendiente |  |  |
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
| `tools/t-editor-rotate.cjs` | código | pendiente |  |  |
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
| `tools/t-lessons.cjs` | código | pendiente |  |  |
| `tools/t-lib-wiring.cjs` | código | pendiente |  |  |
| `tools/t-menu-all.cjs` | código | pendiente |  |  |
| `tools/t-menu-parity.cjs` | código | pendiente |  |  |
| `tools/t-menu.cjs` | código | pendiente |  |  |
| `tools/t-migrate.cjs` | código | pendiente |  |  |
| `tools/t-misiones.cjs` | código | pendiente |  |  |
| `tools/t-mobile.cjs` | código | pendiente |  |  |
| `tools/t-model-dims-piezas.cjs` | código | pendiente |  |  |
| `tools/t-model-dims.cjs` | código | pendiente |  |  |
| `tools/t-model-shots-piezas.cjs` | código | pendiente |  |  |
| `tools/t-model-shots.cjs` | código | pendiente |  |  |
| `tools/t-models-all.cjs` | código | pendiente |  |  |
| `tools/t-mount-2d.cjs` | código | pendiente |  |  |
| `tools/t-mount-3d.cjs` | código | pendiente |  |  |
| `tools/t-mount-overlap.cjs` | código | pendiente |  |  |
| `tools/t-mute-parts.cjs` | código | pendiente |  |  |
| `tools/t-netview.cjs` | código | pendiente |  |  |
| `tools/t-note.cjs` | código | pendiente |  |  |
| `tools/t-perf-3d.cjs` | código | pendiente |  |  |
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
| `tools/t-reto.cjs` | código | pendiente |  |  |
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
| `tools/t-templates.cjs` | código | pendiente |  |  |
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
| `tests/account-data-ui.test.js` | pendiente |  |  |
| `tests/account-data.test.js` | pendiente |  |  |
| `tests/analog-convert.test.js` | pendiente |  |  |
| `tests/analog-parts.test.js` | pendiente |  |  |
| `tests/analysis.test.js` | pendiente |  |  |
| `tests/analyze.test.js` | pendiente |  |  |
| `tests/appearance.test.js` | pendiente |  |  |
| `tests/arduino-api.test.js` | pendiente |  |  |
| `tests/arduino-compat.test.js` | pendiente |  |  |
| `tests/arduino-compilador.test.js` | pendiente |  |  |
| `tests/arduino-debug.test.js` | pendiente |  |  |
| `tests/arduino-errors.test.js` | pendiente |  |  |
| `tests/arduino-peripherals.test.js` | pendiente |  |  |
| `tests/arduino-placa.test.js` | pendiente |  |  |
| `tests/arduino-pulsein.test.js` | pendiente |  |  |
| `tests/arduino-runtime.test.js` | pendiente |  |  |
| `tests/arduino-serial.test.js` | pendiente |  |  |
| `tests/arduino.test.js` | pendiente |  |  |
| `tests/asset-version.test.js` | pendiente |  |  |
| `tests/auth-session.test.js` | pendiente |  |  |
| `tests/blocks.test.js` | pendiente |  |  |
| `tests/board-geometry.test.js` | pendiente |  |  |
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
| `tests/challenge.test.js` | pendiente |  |  |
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
| `tests/dificultad.test.js` | pendiente |  |  |
| `tests/digital-circuit-api.test.js` | pendiente |  |  |
| `tests/digital-history.test.js` | pendiente |  |  |
| `tests/digital-netlist.test.js` | pendiente |  |  |
| `tests/digital-schematic.test.js` | pendiente |  |  |
| `tests/digital.test.js` | pendiente |  |  |
| `tests/edge.test.js` | pendiente |  |  |
| `tests/editor-history.test.js` | pendiente |  |  |
| `tests/editor-persistence.test.js` | pendiente |  |  |
| `tests/eeprom.test.js` | pendiente |  |  |
| `tests/elements.test.js` | pendiente |  |  |
| `tests/erc-golden.test.js` | pendiente |  |  |
| `tests/estado.test.js` | pendiente |  |  |
| `tests/explain.test.js` | pendiente |  |  |
| `tests/export-project.test.js` | pendiente |  |  |
| `tests/export.test.js` | pendiente |  |  |
| `tests/fasores.test.js` | pendiente |  |  |
| `tests/flow3d.test.js` | pendiente |  |  |
| `tests/guide.test.js` | pendiente |  |  |
| `tests/help.test.js` | pendiente |  |  |
| `tests/i18n.test.js` | pendiente |  |  |
| `tests/import-local.test.js` | pendiente |  |  |
| `tests/imports.test.js` | pendiente |  |  |
| `tests/ino.test.js` | pendiente |  |  |
| `tests/instrumentos.test.js` | pendiente |  |  |
| `tests/invariants.test.js` | pendiente |  |  |
| `tests/jwt.test.js` | pendiente |  |  |
| `tests/lab-engine.test.js` | pendiente |  |  |
| `tests/lab-to-circuit.test.js` | pendiente |  |  |
| `tests/lab-to-table.test.js` | pendiente |  |  |
| `tests/lab.test.js` | pendiente |  |  |
| `tests/lcd.test.js` | pendiente |  |  |
| `tests/leak.test.js` | pendiente |  |  |
| `tests/lessons.test.js` | pendiente |  |  |
| `tests/lib.test.js` | pendiente |  |  |
| `tests/libro-digital.test.js` | pendiente |  |  |
| `tests/libro-ejemplos.test.js` | pendiente |  |  |
| `tests/limits.test.js` | pendiente |  |  |
| `tests/links.test.js` | pendiente |  |  |
| `tests/logic-proof.test.js` | pendiente |  |  |
| `tests/mcu-placas.test.js` | pendiente |  |  |
| `tests/menu-tree.test.js` | pendiente |  |  |
| `tests/metrics.test.js` | pendiente |  |  |
| `tests/mna.test.js` | pendiente |  |  |
| `tests/model-2d.test.js` | pendiente |  |  |
| `tests/model-3d.test.js` | pendiente |  |  |
| `tests/models-source.test.js` | pendiente |  |  |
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
| `tests/piezas-2d.test.js` | pendiente |  |  |
| `tests/plantillas-40.test.js` | pendiente |  |  |
| `tests/plotter-window.test.js` | pendiente |  |  |
| `tests/plotter.test.js` | pendiente |  |  |
| `tests/portada-cifras.test.js` | pendiente |  |  |
| `tests/potencia.test.js` | pendiente |  |  |
| `tests/project-format.test.js` | pendiente |  |  |
| `tests/project-model.test.js` | pendiente |  |  |
| `tests/pwa.test.js` | pendiente |  |  |
| `tests/rotate.test.js` | pendiente |  |  |
| `tests/rows.test.js` | pendiente |  |  |
| `tests/scope-sim.test.js` | pendiente |  |  |
| `tests/scope-window.test.js` | pendiente |  |  |
| `tests/scope.test.js` | pendiente |  |  |
| `tests/sequential.test.js` | pendiente |  |  |
| `tests/servo.test.js` | pendiente |  |  |
| `tests/share-url.test.js` | pendiente |  |  |
| `tests/shopping.test.js` | pendiente |  |  |
| `tests/sim-scope.test.js` | pendiente |  |  |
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
| `tests/theme.test.js` | pendiente |  |  |
| `tests/thumb.test.js` | pendiente |  |  |
| `tests/timing.test.js` | pendiente |  |  |
| `tests/trafo.test.js` | pendiente |  |  |
| `tests/transient.test.js` | pendiente |  |  |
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
| `tools/t-ask.cjs` | pendiente |  |  |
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
| `tools/t-canvas.cjs` | pendiente |  |  |
| `tools/t-captura.cjs` | pendiente |  |  |
| `tools/t-catalog-ui.cjs` | pendiente |  |  |
| `tools/t-challenge.cjs` | pendiente |  |  |
| `tools/t-chips.cjs` | pendiente |  |  |
| `tools/t-circuitos.cjs` | pendiente |  |  |
| `tools/t-clase.cjs` | pendiente |  |  |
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
| `tools/t-editor-rotate.cjs` | pendiente |  |  |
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
| `tools/t-lessons.cjs` | pendiente |  |  |
| `tools/t-lib-wiring.cjs` | pendiente |  |  |
| `tools/t-menu-all.cjs` | pendiente |  |  |
| `tools/t-menu-parity.cjs` | pendiente |  |  |
| `tools/t-menu.cjs` | pendiente |  |  |
| `tools/t-migrate.cjs` | pendiente |  |  |
| `tools/t-misiones.cjs` | pendiente |  |  |
| `tools/t-mobile.cjs` | pendiente |  |  |
| `tools/t-model-dims-piezas.cjs` | pendiente |  |  |
| `tools/t-model-dims.cjs` | pendiente |  |  |
| `tools/t-model-shots-piezas.cjs` | pendiente |  |  |
| `tools/t-model-shots.cjs` | pendiente |  |  |
| `tools/t-models-all.cjs` | pendiente |  |  |
| `tools/t-mount-2d.cjs` | pendiente |  |  |
| `tools/t-mount-3d.cjs` | pendiente |  |  |
| `tools/t-mount-overlap.cjs` | pendiente |  |  |
| `tools/t-mute-parts.cjs` | pendiente |  |  |
| `tools/t-netview.cjs` | pendiente |  |  |
| `tools/t-note.cjs` | pendiente |  |  |
| `tools/t-perf-3d.cjs` | pendiente |  |  |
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
| `tools/t-reto.cjs` | pendiente |  |  |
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
| `tools/t-templates.cjs` | pendiente |  |  |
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

## I-4 · Plantillas

| Fichero | Título | Nivel | Estado | Nota |
| --- | --- | --- | --- | --- |
| and-2.breadwire.json | Puerta AND de 2 entradas | beginner | pendiente |  |
| semisumador.breadwire.json | Semisumador de 2 bits | beginner | pendiente |  |
| mayoria-3.breadwire.json | Detector de mayoría de 3 | intermediate | pendiente |  |
| bcd-7seg.breadwire.json | BCD a 7 segmentos | advanced | pendiente |  |
| or-2.breadwire.json | Puerta OR de 2 entradas | beginner | pendiente |  |
| nand-2.breadwire.json | Puerta NAND de 2 entradas | beginner | pendiente |  |
| nor-2.breadwire.json | Puerta NOR de 2 entradas | beginner | pendiente |  |
| xor-2.breadwire.json | Puerta XOR de 2 entradas | intermediate | pendiente |  |
| xnor-2.breadwire.json | Puerta XNOR de 2 entradas | intermediate | pendiente |  |
| sumador-completo.breadwire.json | Sumador completo de 1 bit | intermediate | pendiente |  |
| decodificador-2-4.breadwire.json | Decodificador de 2 a 4 | intermediate | pendiente |  |
| mux-2-1.breadwire.json | Multiplexor de 2 a 1 | intermediate | pendiente |  |

## I-3 · Piezas

| Pieza | Entorno | Hoja | Símbolo | 2D | 3D | Prueba |
| --- | --- | --- | --- | --- | --- | --- |
| 7400 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 7402 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 7404 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 7408 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 7410 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 7411 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 7413 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 7414 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 7418 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 7419 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 7420 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 7421 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 7424 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 7427 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 7430 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 7432 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 7434 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 7436 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 7438 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 7442 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 7443 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 7444 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 7447 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 7451 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 7454 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 7455 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 7458 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 7464 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 7473 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 7474 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 7475 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 7476 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 7477 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 7485 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 7486 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 7487 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 7490 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 7492 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 7493 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 7495 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74107 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74109 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74112 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74113 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74114 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74123 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74125 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74133 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74137 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74138 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74139 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74147 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74148 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74151 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74153 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74155 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74157 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74158 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74160 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74161 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74162 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74163 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74164 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74165 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74166 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74168 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74169 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74170 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74173 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74174 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74175 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74181 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74182 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74190 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74191 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74192 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74193 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74194 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74195 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74196 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74197 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74240 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74241 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74244 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74245 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74247 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74256 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74259 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74260 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74266 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74273 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74279 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74280 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74283 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74290 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74293 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74298 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74299 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74352 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74375 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74377 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74378 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74379 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74381 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74386 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74390 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74393 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74398 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74399 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74490 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74541 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74595 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74669 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 74670 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 744060 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 747266 | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 7483A | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| 7476A | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| PLA | digital | pendiente | pendiente | pendiente | pendiente | pendiente |
| resistor | análisis | pendiente | pendiente | pendiente | pendiente | pendiente |
| inductor | análisis | pendiente | pendiente | pendiente | pendiente | pendiente |
| capacitor | análisis | pendiente | pendiente | pendiente | pendiente | pendiente |
| impedance | análisis | pendiente | pendiente | pendiente | pendiente | pendiente |
| vsource | análisis | pendiente | pendiente | pendiente | pendiente | pendiente |
| isource | análisis | pendiente | pendiente | pendiente | pendiente | pendiente |
| vac | análisis | pendiente | pendiente | pendiente | pendiente | pendiente |
| iac | análisis | pendiente | pendiente | pendiente | pendiente | pendiente |
| switch | análisis | pendiente | pendiente | pendiente | pendiente | pendiente |
| ground | análisis | pendiente | pendiente | pendiente | pendiente | pendiente |

## I-2 · Controles (provisional, sólo HTML)

Los que crea el JavaScript no están aquí: los sacará `cover-ui` del
DOM de las 12 páginas. Mientras tanto, esto es el suelo, no el techo.

| Página | Control | Estado | Sonda |
| --- | --- | --- | --- |
| circuitos.html | `button#1` | pendiente |  |
| circuitos.html | `button#2` | pendiente |  |
| circuitos.html | `button#3` | pendiente |  |
| circuitos.html | `button#4` | pendiente |  |
| circuitos.html | `button#5` | pendiente |  |
| circuitos.html | `button#6` | pendiente |  |
| circuitos.html | `input#7` | pendiente |  |
| circuitos.html | `select#8` | pendiente |  |
| circuitos.html | `button#9` | pendiente |  |
| circuitos.html | `button#10` | pendiente |  |
| circuitos.html | `button#11` | pendiente |  |
| circuitos.html | `button#12` | pendiente |  |
| circuitos.html | `button#13` | pendiente |  |
| circuitos.html | `button#14` | pendiente |  |
| circuitos.html | `select#15` | pendiente |  |
| circuitos.html | `button#16` | pendiente |  |
| circuitos.html | `button#17` | pendiente |  |
| circuitos.html | `select#18` | pendiente |  |
| circuitos.html | `input#19` | pendiente |  |
| circuitos.html | `input#20` | pendiente |  |
| circuitos.html | `input#21` | pendiente |  |
| circuitos.html | `input#22` | pendiente |  |
| circuitos.html | `button#23` | pendiente |  |
| circuitos.html | `button#24` | pendiente |  |
| circuitos.html | `button#25` | pendiente |  |
| circuitos.html | `button#26` | pendiente |  |
| circuitos.html | `button#27` | pendiente |  |
| circuitos.html | `button#28` | pendiente |  |
| circuitos.html | `button#29` | pendiente |  |
| circuitos.html | `button#30` | pendiente |  |
| circuitos.html | `button#31` | pendiente |  |
| circuitos.html | `button#32` | pendiente |  |
| circuitos.html | `button#33` | pendiente |  |
| circuitos.html | `button#34` | pendiente |  |
| circuitos.html | `button#35` | pendiente |  |
| circuitos.html | `button#36` | pendiente |  |
| circuitos.html | `select#37` | pendiente |  |
| circuitos.html | `input#38` | pendiente |  |
| circuitos.html | `input#39` | pendiente |  |
| circuitos.html | `input#40` | pendiente |  |
| circuitos.html | `input#41` | pendiente |  |
| circuitos.html | `input#42` | pendiente |  |
| circuitos.html | `input#43` | pendiente |  |
| circuitos.html | `input#44` | pendiente |  |
| circuitos.html | `button#45` | pendiente |  |
| circuitos.html | `select#46` | pendiente |  |
| circuitos.html | `input#47` | pendiente |  |
| circuitos.html | `input#48` | pendiente |  |
| circuitos.html | `button#49` | pendiente |  |
| circuitos.html | `button#50` | pendiente |  |
| circuitos.html | `button#51` | pendiente |  |
| circuitos.html | `button#52` | pendiente |  |
| circuitos.html | `button#53` | pendiente |  |
| circuitos.html | `button#54` | pendiente |  |
| clase.html | `input#1` | pendiente |  |
| clase.html | `input#2` | pendiente |  |
| clase.html | `textarea#3` | pendiente |  |
| clase.html | `button#4` | pendiente |  |
| clase.html | `input#5` | pendiente |  |
| clase.html | `input#6` | pendiente |  |
| clase.html | `button#7` | pendiente |  |
| clase.html | `input#8` | pendiente |  |
| clase.html | `button#9` | pendiente |  |
| digital.html | `button#1` | pendiente |  |
| digital.html | `button#2` | pendiente |  |
| digital.html | `button#3` | pendiente |  |
| digital.html | `button#4` | pendiente |  |
| digital.html | `button#5` | pendiente |  |
| digital.html | `button#6` | pendiente |  |
| digital.html | `button#7` | pendiente |  |
| digital.html | `input#8` | pendiente |  |
| digital.html | `button#9` | pendiente |  |
| digital.html | `button#10` | pendiente |  |
| digital.html | `button#11` | pendiente |  |
| digital.html | `select#12` | pendiente |  |
| digital.html | `select#13` | pendiente |  |
| digital.html | `button#14` | pendiente |  |
| digital.html | `button#15` | pendiente |  |
| digital.html | `select#16` | pendiente |  |
| digital.html | `button#17` | pendiente |  |
| digital.html | `button#18` | pendiente |  |
| digital.html | `button#19` | pendiente |  |
| digital.html | `button#20` | pendiente |  |
| digital.html | `button#21` | pendiente |  |
| digital.html | `button#22` | pendiente |  |
| digital.html | `button#23` | pendiente |  |
| digital.html | `button#24` | pendiente |  |
| digital.html | `button#25` | pendiente |  |
| digital.html | `button#26` | pendiente |  |
| digital.html | `button#27` | pendiente |  |
| digital.html | `button#28` | pendiente |  |
| digital.html | `button#29` | pendiente |  |
| digital.html | `button#30` | pendiente |  |
| digital.html | `button#31` | pendiente |  |
| digital.html | `input#32` | pendiente |  |
| digital.html | `select#33` | pendiente |  |
| digital.html | `button#34` | pendiente |  |
| digital.html | `button#35` | pendiente |  |
| digital.html | `button#36` | pendiente |  |
| digital.html | `button#37` | pendiente |  |
| digital.html | `button#38` | pendiente |  |
| digital.html | `button#39` | pendiente |  |
| digital.html | `select#40` | pendiente |  |
| digital.html | `button#41` | pendiente |  |
| digital.html | `button#42` | pendiente |  |
| digital.html | `input#43` | pendiente |  |
| digital.html | `select#44` | pendiente |  |
| digital.html | `button#45` | pendiente |  |
| digital.html | `button#46` | pendiente |  |
| digital.html | `button#47` | pendiente |  |
| digital.html | `button#48` | pendiente |  |
| digital.html | `select#49` | pendiente |  |
| digital.html | `button#50` | pendiente |  |
| digital.html | `input#51` | pendiente |  |
| digital.html | `input#52` | pendiente |  |
| digital.html | `input#53` | pendiente |  |
| digital.html | `input#54` | pendiente |  |
| digital.html | `button#55` | pendiente |  |
| digital.html | `button#56` | pendiente |  |
| digital.html | `button#57` | pendiente |  |
| digital.html | `button#58` | pendiente |  |
| digital.html | `button#59` | pendiente |  |
| digital.html | `button#60` | pendiente |  |
| digital.html | `select#61` | pendiente |  |
| digital.html | `button#62` | pendiente |  |
| digital.html | `button#63` | pendiente |  |
| digital.html | `button#64` | pendiente |  |
| digital.html | `button#65` | pendiente |  |
| digital.html | `button#66` | pendiente |  |
| digital.html | `button#67` | pendiente |  |
| digital.html | `button#68` | pendiente |  |
| digital.html | `button#69` | pendiente |  |
| digital.html | `input#70` | pendiente |  |
| digital.html | `select#71` | pendiente |  |
| digital.html | `button#72` | pendiente |  |
| digital.html | `button#73` | pendiente |  |
| digital.html | `button#74` | pendiente |  |
| digital.html | `button#75` | pendiente |  |
| digital.html | `select#76` | pendiente |  |
| digital.html | `button#77` | pendiente |  |
| digital.html | `button#78` | pendiente |  |
| digital.html | `button#79` | pendiente |  |
| digital.html | `button#80` | pendiente |  |
| digital.html | `button#81` | pendiente |  |
| digital.html | `button#82` | pendiente |  |
| digital.html | `button#83` | pendiente |  |
| digital.html | `select#84` | pendiente |  |
| digital.html | `button#85` | pendiente |  |
| digital.html | `button#86` | pendiente |  |
| digital.html | `button#87` | pendiente |  |
| digital.html | `button#88` | pendiente |  |
| digital.html | `button#89` | pendiente |  |
| digital.html | `button#90` | pendiente |  |
| digital.html | `button#91` | pendiente |  |
| digital.html | `select#92` | pendiente |  |
| digital.html | `select#93` | pendiente |  |
| digital.html | `select#94` | pendiente |  |
| digital.html | `button#95` | pendiente |  |
| digital.html | `button#96` | pendiente |  |
| digital.html | `button#97` | pendiente |  |
| digital.html | `button#98` | pendiente |  |
| digital.html | `button#99` | pendiente |  |
| digital.html | `button#100` | pendiente |  |
| digital.html | `select#101` | pendiente |  |
| digital.html | `select#102` | pendiente |  |
| digital.html | `select#103` | pendiente |  |
| digital.html | `select#104` | pendiente |  |
| digital.html | `button#105` | pendiente |  |
| digital.html | `button#106` | pendiente |  |
| digital.html | `button#107` | pendiente |  |
| digital.html | `button#108` | pendiente |  |
| digital.html | `button#109` | pendiente |  |
| home.html | `button#1` | pendiente |  |
| home.html | `button#2` | pendiente |  |
| home.html | `button#3` | pendiente |  |
| home.html | `button#4` | pendiente |  |
| home.html | `button#5` | pendiente |  |
| home.html | `button#6` | pendiente |  |
| home.html | `button#7` | pendiente |  |
| home.html | `button#8` | pendiente |  |
| home.html | `button#9` | pendiente |  |
| home.html | `button#10` | pendiente |  |
| home.html | `button#11` | pendiente |  |
| home.html | `button#12` | pendiente |  |
| home.html | `button#13` | pendiente |  |
| home.html | `button#14` | pendiente |  |
| home.html | `button#15` | pendiente |  |
| home.html | `button#16` | pendiente |  |
| home.html | `button#17` | pendiente |  |
| home.html | `button#18` | pendiente |  |
| home.html | `button#19` | pendiente |  |
| home.html | `button#20` | pendiente |  |
| home.html | `button#21` | pendiente |  |
| home.html | `button#22` | pendiente |  |
| home.html | `button#23` | pendiente |  |
| home.html | `button#24` | pendiente |  |
| home.html | `button#25` | pendiente |  |
| home.html | `button#26` | pendiente |  |
| home.html | `button#27` | pendiente |  |
| home.html | `button#28` | pendiente |  |
| home.html | `button#29` | pendiente |  |
| home.html | `button#30` | pendiente |  |
| home.html | `button#31` | pendiente |  |
| home.html | `button#32` | pendiente |  |
| home.html | `button#33` | pendiente |  |
| home.html | `button#34` | pendiente |  |
| home.html | `button#35` | pendiente |  |
| home.html | `button#36` | pendiente |  |
| home.html | `button#37` | pendiente |  |
| home.html | `button#38` | pendiente |  |
| home.html | `button#39` | pendiente |  |
| home.html | `button#40` | pendiente |  |
| home.html | `button#41` | pendiente |  |
| home.html | `button#42` | pendiente |  |
| home.html | `button#43` | pendiente |  |
| home.html | `button#44` | pendiente |  |
| home.html | `button#45` | pendiente |  |
| home.html | `button#46` | pendiente |  |
| home.html | `button#47` | pendiente |  |
| home.html | `button#48` | pendiente |  |
| home.html | `button#49` | pendiente |  |
| home.html | `button#50` | pendiente |  |
| home.html | `button#51` | pendiente |  |
| home.html | `button#52` | pendiente |  |
| home.html | `button#53` | pendiente |  |
| home.html | `button#54` | pendiente |  |
| home.html | `button#55` | pendiente |  |
| home.html | `button#56` | pendiente |  |
| index.html | `button#1` | pendiente |  |
| index.html | `button#2` | pendiente |  |
| index.html | `button#3` | pendiente |  |
| index.html | `button#4` | pendiente |  |
| index.html | `button#5` | pendiente |  |
| index.html | `button#6` | pendiente |  |
| index.html | `button#7` | pendiente |  |
| index.html | `button#8` | pendiente |  |
| index.html | `button#9` | pendiente |  |
| index.html | `button#10` | pendiente |  |
| index.html | `button#11` | pendiente |  |
| index.html | `button#12` | pendiente |  |
| index.html | `button#13` | pendiente |  |
| index.html | `button#14` | pendiente |  |
| index.html | `input#15` | pendiente |  |
| index.html | `button#16` | pendiente |  |
| index.html | `button#17` | pendiente |  |
| index.html | `button#18` | pendiente |  |
| index.html | `button#19` | pendiente |  |
| index.html | `button#20` | pendiente |  |
| index.html | `button#21` | pendiente |  |
| index.html | `button#22` | pendiente |  |
| index.html | `button#23` | pendiente |  |
| index.html | `select#24` | pendiente |  |
| index.html | `select#25` | pendiente |  |
| index.html | `select#26` | pendiente |  |
| index.html | `input#27` | pendiente |  |
| index.html | `select#28` | pendiente |  |
| index.html | `select#29` | pendiente |  |
| index.html | `select#30` | pendiente |  |
| index.html | `select#31` | pendiente |  |
| index.html | `select#32` | pendiente |  |
| index.html | `button#33` | pendiente |  |
| index.html | `input#34` | pendiente |  |
| index.html | `button#35` | pendiente |  |
| login.html | `button#1` | pendiente |  |
| login.html | `button#2` | pendiente |  |
| login.html | `button#3` | pendiente |  |
| login.html | `input#4` | pendiente |  |
| login.html | `button#5` | pendiente |  |
| projects.html | `button#1` | pendiente |  |
| projects.html | `button#2` | pendiente |  |
| projects.html | `input#3` | pendiente |  |
| projects.html | `select#4` | pendiente |  |
| projects.html | `select#5` | pendiente |  |
| projects.html | `button#6` | pendiente |  |
| protoboard.html | `button#1` | pendiente |  |
| protoboard.html | `button#2` | pendiente |  |
| protoboard.html | `button#3` | pendiente |  |
| protoboard.html | `input#4` | pendiente |  |
| protoboard.html | `button#5` | pendiente |  |
| protoboard.html | `input#6` | pendiente |  |
| protoboard.html | `input#7` | pendiente |  |
| protoboard.html | `input#8` | pendiente |  |
| protoboard.html | `button#9` | pendiente |  |
| protoboard.html | `button#10` | pendiente |  |
| protoboard.html | `button#11` | pendiente |  |
| protoboard.html | `button#12` | pendiente |  |
| protoboard.html | `button#13` | pendiente |  |
| protoboard.html | `button#14` | pendiente |  |
| protoboard.html | `button#15` | pendiente |  |
| protoboard.html | `button#16` | pendiente |  |
| protoboard.html | `button#17` | pendiente |  |
| protoboard.html | `button#18` | pendiente |  |
| protoboard.html | `button#19` | pendiente |  |
| protoboard.html | `button#20` | pendiente |  |
| protoboard.html | `button#21` | pendiente |  |
| protoboard.html | `button#22` | pendiente |  |
| protoboard.html | `button#23` | pendiente |  |
| protoboard.html | `button#24` | pendiente |  |
| protoboard.html | `button#25` | pendiente |  |
| protoboard3d.html | `button#1` | pendiente |  |
| protoboard3d.html | `button#2` | pendiente |  |
| protoboard3d.html | `button#3` | pendiente |  |
| protoboard3d.html | `input#4` | pendiente |  |
| protoboard3d.html | `button#5` | pendiente |  |
| protoboard3d.html | `input#6` | pendiente |  |
| protoboard3d.html | `input#7` | pendiente |  |
| protoboard3d.html | `input#8` | pendiente |  |
| protoboard3d.html | `input#9` | pendiente |  |
| protoboard3d.html | `button#10` | pendiente |  |
| protoboard3d.html | `button#11` | pendiente |  |
| protoboard3d.html | `button#12` | pendiente |  |
| protoboard3d.html | `button#13` | pendiente |  |
| protoboard3d.html | `button#14` | pendiente |  |
| protoboard3d.html | `button#15` | pendiente |  |
| protoboard3d.html | `button#16` | pendiente |  |
| protoboard3d.html | `button#17` | pendiente |  |
| protoboard3d.html | `button#18` | pendiente |  |
| protoboard3d.html | `button#19` | pendiente |  |
| protoboard3d.html | `button#20` | pendiente |  |
| protoboard3d.html | `button#21` | pendiente |  |
| protoboard3d.html | `button#22` | pendiente |  |
| protoboard3d.html | `button#23` | pendiente |  |
| protoboard3d.html | `button#24` | pendiente |  |
| protoboard3d.html | `button#25` | pendiente |  |
| protoboard3d.html | `button#26` | pendiente |  |
| simulador.html | `button#1` | pendiente |  |
| simulador.html | `button#2` | pendiente |  |
| simulador.html | `button#3` | pendiente |  |
| simulador.html | `button#4` | pendiente |  |
| simulador.html | `button#5` | pendiente |  |
| simulador.html | `button#6` | pendiente |  |
| simulador.html | `button#7` | pendiente |  |
| simulador.html | `button#8` | pendiente |  |
| simulador.html | `button#9` | pendiente |  |
| simulador.html | `button#10` | pendiente |  |
| simulador.html | `button#11` | pendiente |  |
| simulador.html | `button#12` | pendiente |  |
| simulador.html | `select#13` | pendiente |  |
