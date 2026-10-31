# Verificación · 30 de octubre de 2026

**Qué es.** El parte del día: lo que se midió, con qué, y lo que queda por medir.
No es un plan: es la foto. El plan está en `planes/PLAN-VERIFICACION.md`.

## Lo que se midió

| Qué | Comando | Resultado |
| --- | --- | --- |
| Suite **completa** | `node tools/test.js` | **110/110 suites · 2 034 ok · 0 fallos · 453 s** |
| Sondas | `node tools/run-probes.cjs` (dos tandas) | **95/95 ejecutadas · 92 ok · 3 rojas, las tres previas** |
| Puerta de cobertura | `node tools/cover-all.cjs` | **7/7 inventarios, los siete en verde** |
| Reglas duras | `node tools/lint-rules.cjs` | **0 hallazgos** · 30 justificadas · 43 defensivas |
| Matriz F → V | `node tools/cover-plan.cjs` | **106 tareas · 106 filas** |
| Ficheros | `node tools/cover-files.cjs` | **649/649** |
| Controles | `node tools/cover-ui.cjs` | **1 036** en 11 páginas · 216 sin sonda |
| Piezas | `node tools/cover-parts.cjs` | **162** · **0** con las seis filas |
| Cadenas | `node tools/cover-strings.cjs` | **2 231** · 690 sin clave EN · 69 no traducen · 21 se cortan |
| Plantillas | `node tools/cover-templates.cjs` | **22/22** abren (4 por fichero + 18 por URL) |
| Líneas | `node tools/cover-lines.cjs` | **19 160/35 333 (54,2 %)** · 16 173 sin explicar · 68 módulos sin datos |

## Las tres sondas rojas, con evidencia

| Sonda | Qué falla | ¿Es de hoy? |
| --- | --- | --- |
| `t-menu-all` | «la hoja se guarda como subcircuito y sale en la paleta» y «el subcircuito se coloca y queda seleccionado» | **No**: con el `js/ask.js` de HEAD falla igual (34 ok, 2 fallos) |
| `t-audit-features` | un `<dialog class="bw-ask">` «Subcircuit name» tapa el clic y agota el tiempo | **No**: misma función que la anterior |
| `t-bot` | `waitForNavigation` agota 30 s | **No**: no se tocó el bot |

Las dos primeras son **una sola cosa rota**: guardar una hoja como subcircuito. Está
en el registro como candidata a V3.

## Lo que se arregló

- **Dos `alert()` en `home.html`** que congelaban la pestaña: ahora `askAlert()`,
  un diálogo de la página con un solo botón. Comprobado en Chrome: 0 nativos.
- **41 `catch` vacíos**: 30 justificados uno a uno en `tools/lint-allow.json` con
  su motivo; el resto eran falsos positivos del linter (`.catch(function(){})` de
  una promesa no es un `try/catch`). La regla ya bloquea.
- **`.cov/` al `.gitignore`**: 30 MB que se regeneran en cada medida.

## Lo que se midió y no gusta

1. **La suite verde cubre el 54,2 % del código.** 16 173 líneas que ninguna
   prueba ejecuta. Los tres peores: `arduino/compiler.js` (337/1698),
   `lab/engine.js` (160/1372), `digital/lib.js` (927/1981).
2. **68 módulos sin datos de cobertura.**
3. **216 controles visibles sin sonda** y **17 deshabilitados sin motivo**.
4. **690 cadenas sin clave en inglés**: la portada y las plantillas se quedan en
   español al cambiar de idioma.
5. **Ninguna de las 162 piezas tiene las seis filas**: no existe
   `docs/FUENTES.md`, ni `tests/fixtures/hojas/`, ni `js/parts/units`… ni
   `js/parts/symbols-ieee.js`.
6. **8 módulos que ninguna página pide** (comprobado en Chrome): todos
   reclamados por `PLAN.md`, así que se quedan y cada uno tiene su tarea.

## Lo que falta por medir (y con qué)

| Qué | Comando | Por qué no está |
| --- | --- | --- |
| Las 3 sondas rojas | `node tools/run-probes.cjs t-bot t-menu-all t-audit-features` | Son **previas**, no de esta sesión: con el `js/ask.js` original `t-menu-all` falla igual (34 ok, 2 fallos). Las dos últimas son la misma función: guardar una hoja como subcircuito |
| Paquete y URL real | `node tools/build-deploy.js` + abrir la URL | Va después de las dos anteriores |

**Sin verificar a propósito**: la cobertura del 100 % (es V7.01), las hojas de
datos (F0.4) y los modelos 2D/3D (F8). No se escriben como hechos.

## Cómo se lee este parte

Un número aquí no es una opinión: sale de un comando que está escrito al lado y
que devuelve 0 o 1. Si alguien cambia el código y el número empeora, el comando
lo dice sin que nadie tenga que acordarse.
