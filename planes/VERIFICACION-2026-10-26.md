# Verificación de los planes 01–04 · 26 oct 2026

> **Informe histórico.** Se deja tal cual se escribió, porque es la prueba de lo
> que se midió ese día. El 27 oct los planes 01, 02 y 05 se borraron (no les
> quedaba nada por hacer) y los demás se recortaron a lo pendiente: **el estado
> al día está en `planes/ESTADO.md`**, y donde este informe diga «❌» o «sin
> empezar», comprobar allí antes de creérselo.

Encargo: comprobar los planes **01, 02, 03 y 04** contra el disco y la
aplicación (no contra lo que los propios planes dicen de sí mismos) antes de
ejecutar los planes 05 y 06.

Método: leer cada tarea, buscar su artefacto, y ejecutar la suite o la sonda
que la cubre. Los números de este informe se midieron hoy en este equipo.

## Resumen

| Plan | Código | Estado real | Lo que falta |
| --- | --- | --- | --- |
| 01 · Login con Google | Completo | Fases 1–4 escritas y probadas con la nube simulada | Cuentas: Client ID, proyecto de Supabase, migración, revisión legal y dominio |
| 02 · Pendientes y prioridades | Completo | P0-02/03/04 y P1-02…P1-09 verdes | P0-01 pasos 4–5 (remoto) y P1-01 (7477) bloqueados por el dueño / datasheet |
| 03 · Ideas PCBX/Tinkercad/Schematik | Casi completo | R1–R4, R6, **T2 Blockly**, T3, T6, S1, S2, S4 hechos | T1 y S3 a medias; T4/T5 dependen de la nube; R5 y AC aplazados a propósito |
| 04 · Chatbot de circuitos | Fases 0–2 | Proxy, validador, bucle, panel, aplicar y explicar | B-10 (WebLLM), B-11 (límites por usuario) y B-12 (secuenciales); banco con modelos reales |

## Evidencias medidas hoy

> **Nota del cierre (26 oct, tarde).** Estas cifras son las de la mañana, cuando
> se hizo esta revisión, y se dejan como estaban porque son el registro de lo que
> se midió entonces. Al cerrar los planes 05–09 el árbol creció: hoy son
> **71 suites · 1603 comprobaciones**, **64 sondas**, **`dist/` 226 ficheros** y
> `--fast` **69 suites**. El recuento actualizado está en
> `docs/VERIFICACION-2026-10-26.md`.

```
node tools/test.js --fast       59/59 suites · 1478 ok · 0 fallos · 63 s
node tests/blocks.test.js       15 ok  (T2 Blockly)
node tools/audit-dist.cjs       DIST: 0 fallos · 205 ficheros · 204 idénticos
                                · 1 ofuscado a propósito (translator.js)
node tools/run-probes.cjs --list 56 sondas
git remote -v                   (vacío)
js/auth/config.js               SUPABASE_URL y SUPABASE_ANON_KEY vacíos
```

## Plan 01 · Login con Google y nube

| Tarea | Comprobación | Resultado |
| --- | --- | --- |
| L-01 · Google Cloud | `js/auth/config.js` | Vacío a propósito; sin Client ID **no se descarga nada** |
| L-02 · Supabase | `supabase/migrations/0001_init.sql`, `js/auth/db-supabase.js` | Migración escrita; proyecto sin crear (del dueño) |
| L-03 · Esquema y RLS | migración + `tests/cloud.test.js` (21 ok) | Tablas, bucket y políticas escritas |
| L-04 · Cliente | `js/auth/client.js` (import dinámico) | Hecho |
| L-05…L-10 · Sesión, menú, autoguardado, conflictos | `tests/auth-session.test.js` 15, `account-data.test.js` 17, `import-local.test.js` 19, `thumb.test.js` 10 | Verdes |
| L-11 · Mis proyectos | `projects.html`, `js/auth/projects-page.js` | Hecho; funciona con la nube simulada |
| L-12…L-15 · legal y cuenta | `privacidad.html`, `condiciones.html`, páginas de cuenta | Escritas; falta revisión legal |
| L-16 · revisión legal | — | **Bloqueado**: la hacen abogados |
| L-18 · dominio y copias | — | **Bloqueado**: decisión del dueño |

**Conclusión:** el plan 01 no tiene trabajo de código pendiente. La app
funciona sin cuenta y no hace ni una petición mientras `config.js` esté vacío
(lo comprueba `t-account`). Pegar los dos valores y ejecutar la migración
enciende el login y «Mis proyectos» sin tocar código.

## Plan 02 · Pendientes y prioridades

| Tarea | Comprobación | Resultado |
| --- | --- | --- |
| P0-01 · git | `git log`, `git status`, `git remote -v` | Repo e historial sí; **remoto no** (pasos 4–5 del dueño) |
| P0-02 · CI | `.github/workflows/test.yml` rastreado | Hecho; el job `rapido` existe |
| P0-03 · fichero suelto | `C:/ALEJAN~1/nope` | No existe |
| P0-04 · despliegue | `audit-dist.cjs` | `dist/` es el árbol hoy: 204 idénticos + translator ofuscado |
| P1-01 · 7477 | `tests/fixtures/`, catálogo | **Bloqueado**: sigue sin datasheet público; inventar el pinout sería peor |
| P1-02 · `t-3d-parity` | sonda | Verde (los 2 px cian son anteriores al Arduino) |
| P1-03 · lanzador de sondas | `tools/run-probes.cjs --list` | 56 sondas |
| P1-04 · `modules` | suite lenta | Verde (~2 min) |
| P1-05 · «Más fácil» | `js/protoboard/easiest*.js` | Hecho |
| P1-06 · accesibilidad | `tools/t-a11y.cjs` | 13 ok |
| P1-07 · móvil | `tools/t-mobile.cjs` | 6 ok |
| P1-08 · modelo de proyecto | `js/project-model.js`, 17 pruebas | Hecho |
| P1-09 · claves documentadas | `docs/FORMATO-PROYECTO.md` | Hecho (incluidas las 5 que faltaban) |

**Conclusión:** el plan 02 está cerrado salvo lo que no puede hacer un
programa: el remoto privado, el datasheet del 7477 y el `git push`.

## Plan 03 · Ideas de PCBX, Tinkercad y Schematik

| ID | Estado | Evidencia |
| --- | --- | --- |
| R1 · ERC | ✅ | `js/design/erc.js`; `design.test.js` 39 ok |
| R2 · BOM | ✅ | `js/design/bom.js`; CSV genérico y de montaje |
| R3 · instrumentos | ✅ | `js/sim/model.js`, `transient.js`, `scope.js` |
| R3 · AC/Bode | ❌ | Marcado opcional en el plan; no empezado |
| R4 · SPICE + KiCad | ✅ | `js/design/export.js`; pruebas en `design.test.js` |
| R5 · PCB | ❌ | Aplazado a propósito tras R4 |
| R6 · plantillas | ✅ | `ejemplos/` (4), `js/templates.js`, `templates.test.js` 9 |
| T1 · galería | ◑ | `projects.html` + `is_public`/`remix`; falta moderación y nube |
| T2 · Blockly | ✅ **corregido hoy** | `vendor/blockly/`, `js/digital/arduino/blocks.js`, `blocks.test.js` 15 ok, `t-blocks.cjs` |
| T3 · trazador | ✅ | `plotter.test.js` |
| T4 · clases | ❌ | Necesita backend del plan 01 |
| T5 · embed | ❌ | Necesita nube para `&p=<id>` |
| T6 · instrumentos | ✅ | = R3 |
| S1 · texto → proyecto | ✅ | `js/bot/` + `api/bot.js`; 69 + 8 |
| S2 · proyecto guiado | ✅ | `js/design/guide.js` |
| S3 · catálogo con fichas | ◑ | `js/bot/catalog.json`; falta catálogo de piezas con `vmin/vmax` y panel |
| S4 · `llms.txt` | ✅ | `llms.txt`, `ai-info.md`; entran en `dist/` |

**Corrección de documentación:** el plan 03 decía que T2 no existía y que no
había `vendor/blockly/`; las dos cosas son falsas hoy (15 pruebas lo cubren).
También lo decía el resumen del plan 00. Queda anotado en ambos.

## Plan 04 · Chatbot de circuitos

| Fase | Tareas | Estado |
| --- | --- | --- |
| 0 | B-01 catálogo generado, B-02 banco de 60 casos | Hecho (`tools/bot-catalog.mjs`, `tests/bot/cases.json`) |
| 1 | B-03 proxy, B-04 validador, B-05 prompt, B-06 bucle | Hecho (`api/bot.js`, `js/bot/validate.js`, `js/bot/run.js`) |
| 2 | B-07 panel, B-08 aplicar, B-09 explicar | Hecho (`js/bot/panel.js`, `apply.js`, `facts.js`) |
| 3 | B-10 WebLLM, B-11 login, B-12 secuenciales | **Pendiente** |

Evidencia: `bot.test.js` 69 ok, `bot-eval.test.js` 8 ok, `t-bot` 28
comprobaciones, banco 60/60 tras correcciones con el proveedor de referencia.
El banco con Gemini/Groq reales sigue pendiente porque no hay claves en este
entorno.

## Documentación que estaba desfasada

- `AGENTS.md` decía «sin backend, sin cuentas», Three.js por CDN y 62 suites ·
  1505 · 51 sondas. Hoy hay `api/bot.js`, Supabase (código), Three.js en
  `vendor/`, **59 suites rápidas · 1478** y **56 sondas**. Se corrige en la
  tarea U-06 del plan 05.
- `planes/00-LEEME.md` y `planes/03-…md` daban T2 (Blockly) por hacer.
- `planes/05-urgentes.md` arrastraba cifras del 25 oct (60 suites · 1497).

## Lo que no se puede cerrar desde el código

1. Crear el repositorio privado y hacer `git push` (cuenta del dueño).
2. Crear el proyecto de Supabase, pegar URL/clave y ejecutar la migración.
3. Rellenar las claves de Gemini/Groq y pasar el banco real del bot.
4. Publicar en Vercel y activar analítica (cuenta del dueño).
5. Revisión legal y dominio propio.
6. Datasheet público del 7477.
