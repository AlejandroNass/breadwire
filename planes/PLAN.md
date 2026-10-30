# Plan único de breadwire

Fecha: **29 de octubre de 2026** · versión **1.0.0-beta.5** · copia de trabajo
**`D:\breadwire\breadwire`**

**Este es el único plan.** Sustituye a `00-LEEME.md`, a los planes 03
(PCBX/Tinkercad/Schematik), 04 (asistente), 06 (qué añadir), 07
(escalabilidad) y 09 (interfaces), a `RESUMEN-2026-10-27.md`,
`REPORTE-2026-10-28.md` y `VERIFICACION-2026-10-26.md`. Todo lo que les quedaba
está aquí, con el diseño que hace falta para hacerlo; los ficheros viejos están
en `backup/2026-10-29-pre-plan-unico/planes/` y en git.

Tres documentos y nada más:

| Fichero | Para qué |
| --- | --- |
| **`planes/PLAN.md`** (este) | Qué hay que hacer, en qué orden, quién y cómo se sabe que está hecho |
| **`planes/ESTADO.md`** | Qué hay hoy, medido: lo hecho con su prueba, lo escrito sin conectar y lo roto |
| **`planes/COORDINACION.md`** | Quién toca qué fichero cuando trabajan dos agentes a la vez |

## Cómo se usa

- **Se hace en orden de fases.** Dentro de una fase, en el orden de la tabla,
  salvo que una tarea esté bloqueada: entonces se salta y se apunta por qué.
- **Cada tarea tiene aceptación.** Sin la prueba o la sonda que la demuestra no
  se marca hecha. «Debería funcionar» no cierra nada.
- **Al cerrar una tarea**: se borra de aquí (o se marca ✅ con la fecha si
  conviene dejar rastro un par de días), se añade su fila en `ESTADO.md` §1 con
  la prueba, y una línea en `CHANGELOG.md`. **Nunca** se escribe el estado de
  una tarea en dos sitios.
- **Quién**: **WB** = WorkBuddy · **CC** = Claude Code · **Dueño** = Alejandro.
  El reparto fino de ficheros está en `COORDINACION.md`.
- Marcas: ❌ sin empezar · ◑ a medias (y qué falta) · ⛔ bloqueada (y por qué).
- **IDs viejos entre paréntesis** (N-08, E-01, IF-02…) para poder buscar en
  git y en `CHANGELOG.md`.

## Mapa en una pantalla

| Fase | Qué | Tareas | Quién |
| --- | --- | --- | --- |
| **0** | Proteger lo hecho: una sola copia, subir lo commiteado, commitear lo que falta | 5 | Dueño + CC + WB |
| **1** | Lo roto y lo que dice cosas falsas | 10 | WB + CC |
| **D** | Decisiones del dueño (con recomendación) | 18 | Dueño |
| **2** | Terminar lo empezado, sin depender de nadie | 7 | WB + CC |
| **3** | Rendimiento (E-01) | 4 | WB + CC |
| **4** | Con la nube: galería y clases | 2 | WB + CC |
| **5** | La interfaz grande: un esqueleto para todos los entornos | 2 | CC |
| **6** | El asistente con modelos de verdad, y más | 3 | WB |
| **7** | Lo grande y a largo plazo | 5 | — |
| **8** | Medir con personas | 2 | Dueño |

---

## Fase 0 · Proteger lo hecho (hoy)

Nada de esto es nuevo trabajo. Es que lo que ya está **no se pierda** y que el
sitio tenga lo que dicen los documentos.

| # | Tarea | Quién | Aceptación |
| --- | --- | --- | --- |
| **0.1** | **Una sola copia.** Desde el 29 se trabaja **sólo en `D:\breadwire\breadwire`**. La copia de `C:\Users\Alejandro\Documents\Algoritmos\WireBoard\breadwire\breadwire\breadwire` está en `2fe6369` (51 commits atrás) y su disco tiene **211 MB libres**: Chrome ya no arranca con 20 MB y las sondas fallan raro. Se cierra todo lo que la use, y el dueño decide si se borra (recomendado, después de 0.2) | Dueño | Ningún agente ni servidor usa `C:`; `C:` con > 5 GB libres |
| **0.2** | ✅ **29 oct** · publicado como `1.0.0-beta.5`, con el visto bueno del dueño · **Subir los commits.** `master` va **51 por delante** de `origin/master`: el sitio publicado y la única copia fuera de este disco son del 28. Es la tarea U-02 por la vía rápida | Dueño (da el visto bueno) · WB | `git status -sb` sin «ahead»; en el sitio, las URLs de `css/` y `js/` llevan `?v=bw-…` y `digital.html` tiene el desplegable de sensores |
| **0.3** | ✅ **29 oct** · `966d9ef`, referencias de `t-visual` regeneradas (16/16) · **Commitear la portada y la puerta nuevas** (`home.html`, `login.html`, `css/home.css`, `css/login.css`, `css/theme.css`, `js/home-hero.js`, `js/home-bg.js`, `js/theme.js`, `js/templates.js`, `img/home/digital-3d.jpg` y sus claves en `js/i18n*.js`) y **regenerar sus referencias visuales**: `BW_VISUAL_UPDATE=1 BW_VISUAL_ONLY=home,home-menu node tools/t-visual.cjs` | CC (commit, con permiso del dueño) · WB (referencias) | `t-visual` 16/16 · `t-home` 23 · `t-a11y` 14 |
| **0.4** | ✅ **29 oct** · **La cuota por usuario del servidor** (B-11): `api/bot.js` lee el token con `userFromRequest()` y cuenta por `u:<id>`. Siete casos nuevos en `bot-auth.test.js` con un token firmado dentro de la prueba: dos usuarios con la misma IP no comparten contador; firma mala, caducado, `role: anon` y sin secreto caen a la IP | WB | `bot-auth.test.js` **15** · `jwt.test.js` 12 |
| **0.5** | ✅ **29 oct** · **Los `@ts-check` de `js/circuitos/`** (E-07): commiteados tal cual —los tres módulos puros y el «0 dB» del Bode, que sin el arreglo se leía «-0,0000 dB»—. **No se comprobó con `tsc`**: no está instalado y `C:` tiene 65 MB libres, así que bajarlo por `npx` era el camino a que Chrome dejara de arrancar (eso es D-14, en el CI) | WB | `git status` limpio en `js/circuitos/` · `circuitos.test.js` 15 · `t-templates` 18 · el panel del Bode enseña «0 dB» |

---

## Fase 1 · Lo roto y lo que dice cosas falsas

Todo medido el 29 oct. Lo primero que se arregla es lo que **ve un usuario** o
lo que **promete algo que no es**.

| # | Qué falla | Dónde | Arreglo | Quién | Aceptación |
| --- | --- | --- | --- | --- | --- |
| **1.1** | ✅ **29 oct** · `t-mobile` 5/6: la × del globo de misiones medía **22 × 22 px** (mínimo 40). Ahora la caja del botón mide 40 × 40 con márgenes negativos, así que el dibujo y el globo no se mueven (el área va en el botón y no en un `::before` porque la sonda mide la caja) | `.bw-mis-x` en `css/editor.css` | WB | `t-mobile` **6/6** · `t-misiones` **17** · `t-visual` index **0,00 %** |
| **1.2** | ✅ **29 oct** · `t-i18n-scan`: faltaba la clave del `aria-label` del deslizador del HC-SR04. Repasados **todos** los textos de N-08 (los cinco de la barra de sensores, los deslizadores, el LCD) y añadidas, además, las claves de **cinco títulos de página** que no estaban (el navegador traduce `document.title`) y la de la insignia «beta» | `js/i18n.js`, `js/i18n-ja.js` (bloque `PLAN 1.2`) | WB | `t-i18n-scan` **0 en `en`** · `i18n.test.js` 9. En `ja` queda **1**, y es un falso positivo de CC: el `placeholder` `you@example.com` de `login.html` (aviso en `COORDINACION` §6) |
| **1.3** | **La privacidad no cuenta lo que hace el asistente.** `privacidad.html` dice «Sin cuenta, breadwire… no recoge nada», pero al usar el asistente la pregunta y el circuito salen hacia Gemini o Groq. Tampoco los nombra entre los proveedores | `privacidad.html` | Añadir el asistente: qué se envía, a quién y que no se guarda en breadwire; quitar el «no recoge nada» absoluto. **Lo revisa quien haga la revisión legal (D-6)** | CC (texto) · Dueño (revisión) | El texto nombra el proveedor; `t-i18n-scan` 0 |
| **1.4** | ✅ **29 oct (WB)** · **«Funciona sin conexión» sin matiz**: el `description` del manifest prometía el sitio entero. Ahora dice «lo que ya abriste sigue funcionando sin conexión», que es lo que hace `sw.js` (precarga una lista corta y guarda lo que visitas; una página que nunca abriste da 503). `ai-info.md`, `llms.txt` y la portada **ya lo decían bien**: el único que prometía de más era el manifest. Era de CC, pero el fichero no es de los suyos y la portada ya estaba | `manifest.webmanifest` | WB | `pwa.test.js` 8 · `t-pwa` 6 · el `grep` de «Funciona sin conexión» no devuelve nada vivo |
| **1.5** | ✅ **29 oct** · **Documentos desfasados**: repasado `docs/PROYECTO.md` entero contra `ESTADO.md` §0 (cifras de suites y sondas, doce páginas, cuatro entornos, tres placas y seis piezas de Arduino) y quitada la referencia a los planes `03`–`09`, que ya no existen. `llms.txt`, `ai-info.md`, `knowledge.md` y `AGENTS.md` ya estaban al día. **Lo que el `grep` sigue encontrando es historia** (`CHANGELOG.md`, `docs/historia/`, `.workbuddy-ai/memory/`) o **textos de la portada de CC** (`js/i18n*.js`: «de los tres entornos»), avisados en `COORDINACION` §6 | `docs/PROYECTO.md`, `js/shell.js` | WB | `grep` sin restos en los documentos vivos · `estado.test.js` 6 |
| **1.6** | ✅ **29 oct** · **Afirmaciones sin prueba en Análisis**: el barrido de Bode no tenía prueba. Dos casos nuevos en `circuitos.test.js` que leen R, C y L **del ejemplo** y comparan con la fórmula: el corte del RC sale a **0,0023 %** de 1/(2πRC) (tolerancia 0,1 %) y el ancho de banda del RLC a **0,0040 %** de R/(2πL) (tolerancia 0,5 %). La resolución del barrido (400 y 600 puntos) sobra: no hubo que tocar ninguna tolerancia | `tests/circuitos.test.js` | WB | `circuitos.test.js` **15** |
| **1.7** | ✅ **29 oct** · **El paquete de clase emparejaba por título**: dos clases con el mismo nombre se mezclaban al corregir. El paquete lleva **`id`** (`newPackId()`: `crypto.randomUUID()` o, si no está, hora + aleatorio), el resultado del alumno copia ese `packId` y la hoja empareja por él. Un resultado **viejo** (sin `packId`) cae al título y su fila sale con `legacy: true`; un paquete viejo, sin id, empareja por título | `js/classpack.js` | WB | `classpack.test.js` **15** (antes 11) |
| **1.8** | ✅ **29 oct** · **`t-lessons` fallaba a veces** con un `pageerror` de la transición de vista al navegar. El filtro ya existía en `probe-noise.cjs`: la sonda no lo usaba y metía **todo** en `errs`. Ahora lo usa en `pageerror` y en `console`, y la propia sonda comprueba que el filtro descarta la transición y **no** una excepción real | `tools/t-lessons.cjs` | WB | `t-lessons` **14** en **tres pasadas seguidas** (13 + el control del filtro) |
| **1.9** | **Capturas de la guía en español también en inglés y japonés** | `img/home/guia/*` (portada) | Capturas por idioma (`…-en.jpg`, `…-ja.jpg`) elegidas por `lang`, o rótulos neutros. Depende de que la interfaz esté traducida al 100 % | CC | En `?lang=ja` la guía no enseña texto en español |
| **1.10** | **Duplicados vivos** que señala `dup-report` (p. ej. `updateZoomLabel` en dos sitios: la guía del módulo en `state` y la del 3D en globales) | `js/protoboard/` contra el JS en línea de `protoboard3d.html` (14 funciones, todas razonadas) | Se resuelve con 3.4, no suelto (G-2) | CC | Se cierra con 3.4 |

---

## Decisiones del dueño

Ordenadas por lo que desbloquean. Cada una dice **qué recomiendo** y qué pasa
si no se decide. Ninguna se puede hacer desde el código; las que llevan
«(técnico: …)» tienen una parte que hace un agente después.

| # | Decisión | Recomiendo | Desbloquea |
| --- | --- | --- | --- |
| **D-1** | **Aplicar `supabase/migrations/0002_comunidad_y_clases.sql`** (Supabase → SQL Editor → Run). Hoy `classes`, `class_members` y `reports` dan 404 | Sí, ya | Fase 4 (galería con denuncias y clases) |
| **D-2** | **`SUPABASE_JWT_SECRET` en Vercel** | Sí, ya (una variable) | La cuota por usuario del asistente (0.4) |
| **D-3** | **`GEMINI_API_KEY` y `GROQ_API_KEY` en Vercel** (nunca en el repo) | Sí | 6.1: saber si el asistente sirve con modelos de verdad |
| **D-4** | **Publicar la pantalla de consentimiento de Google** (Google Auth Platform → Audience). En modo Prueba sólo entran las cuentas añadidas a mano | Sí, después de D-6 | Que cualquier alumno entre con Google |
| **D-5** | **El dominio `breadwire.vercel.app`**: lo tiene un proyecto viejo de un amigo (su `/` da 308 a `/home.html`). Él tiene que borrarlo; después se asigna aquí y se actualizan las *Redirect URLs* de Supabase y Google | Pedírselo | Un enlace definitivo sin comprar dominio |
| **D-6** | **Revisión legal** de `privacidad.html` y `condiciones.html` (L-16), con el texto del asistente de 1.3 | Antes de abrir a menores | D-4, colegios |
| **D-7** | **Copia fuera del disco** (U-02): además de GitHub (0.2), que OneDrive suba de verdad `C:\Users\Alejandro\OneDrive\breadwire-respaldo\` —o moverla a `D:`— y una copia semanal de `backup/` | Sí | Dormir tranquilo |
| **D-8** | **N-03 · un botón Esquema ↔ Simulador.** Choca con la regla «no se cambia de entorno desde dentro de un entorno». Los adaptadores ya están (`js/analog/convert.js`, `analog-convert.test.js` 15) | Que la regla ceda **sólo** para «Simular este circuito» (Traductor → Simulador). La vuelta pide un colocador automático de esquema que no existe: dejarla para después | 2.6 |
| **D-9** | **Borrar las cuatro islas de `js/digital/`** (`netlist.js`, `translate.js`, `sim.js`, `schematic.js`: 713 líneas que ninguna página carga, de una versión vieja del entorno digital) | **Borrar**, con sus suites (`analyze`, `digital-netlist`, `digital-schematic` y la parte de `digital` que usa `sim.js`) | −713 líneas en el paquete |
| **D-10** | **`js/digital/arduino/upload.js`** (Web Serial): no puede flashear porque el compilador de breadwire produce JavaScript, no código máquina | Sacarlo del paquete publicado y dejarlo en el repo; el `.ino` descargable ya cubre «llevarlo a la placa» | — |
| **D-11** | **Idioma por defecto.** Hoy `DEFAULT_LANG = 'en'`: un alumno con el navegador limpio ve «Welcome to breadwire» | **`es`**, o mejor: el del navegador si es `es`, `en` o `ja`, y `es` si no (técnico: `js/i18n.js` y el guion del `<head>` de las 12 páginas) | Primera impresión en colegios |
| **D-12** | **T5 · dejar insertar breadwire en otras webs** (`frame-ancestors` y `X-Frame-Options` sólo para `simulador.html` y `circuitos.html`). `?embed=1` ya funciona y no toca el almacén del visitante | Sí, sólo esas dos rutas, si se quiere que los profesores lo pongan en su aula virtual. Contra: cualquiera puede ponerlo en un sitio con publicidad | 2.7 |
| **D-13** | **IF-06 · ¿al terminar de traducir se va solo al 3D?** La captura PNG ya está | Ofrecerlo (un botón «Verlo en 3D» que vuela la cámara), no llevar al usuario sin preguntar | 2.5 |
| **D-14** | **E-07 · `typescript` como dependencia de desarrollo** para comprobar los `@ts-check` en CI (hoy sin `package.json` a propósito) | Sí, sólo en el CI (`npx -p typescript tsc -p jsconfig.json`), sin `package.json` | Que los tipos sirvan de algo |
| **D-15** | **E-05 · Supabase**: poner en GitHub (Settings → Secrets) `SUPABASE_URL` y `SUPABASE_ANON_KEY`, que es lo que lee `supabase-keepalive.yml` (sin ellos no hace nada y el plan gratuito se pausa); el plan Pro (25 $/mes) cuando haya usuarios | Secreto ya; Pro después | Que la nube no se duerma |
| **D-16** | **Ofuscar `translator.js` en producción** (añadir `javascript-obfuscator` al `installCommand`) | No por ahora: cambia lo que reciben todos con una versión que no se probó aquí | — |
| **D-17** | **Patillajes sin verificar**: el **7477** (P1-01) y las patas del **ESP32 DevKit v1** y la **Pico** (escritas de las hojas de datos, nunca comprobadas pata a pata) | Conseguir las hojas o una placa y un polímetro; mientras, el 7477 sigue marcado como no verificado | Que no haya una pata inventada |
| **D-18** | **¿Modelo de tensión por red?** Para avisar de 5 V en una pata de 3,3 V (lo último de N-07) el motor digital tendría que saber tensiones, no sólo 1 y 0. Es un modelo nuevo | No ahora | El aviso de 3,3 V |

**Alumnos sin correo** (de T4): cuentas creadas por el profesor con usuario y
PIN, por una Edge Function. Es la única forma de que un alumno de 12 años entre
sin correo propio. **Se decide al llegar a 4.2.**

---

## Fase 2 · Terminar lo empezado

| # | Tarea | Estado | Quién | Diseño y aceptación |
| --- | --- | --- | --- | --- |
| **2.1** | ✅ **29 oct** · **La tira WS2812** (N-08, la séptima y última pieza de Arduino): `Adafruit_NeoPixel tira(8, 6, NEO_GRB + NEO_KHZ800)` con su librería, búfer y pestillo (`show()`), pieza de tres patas con sus píxeles en el 2D y en el 3D. **De paso**: la columna de piezas empieza más abajo (`PIECES_TOP`), porque la chapa de estado del lienzo tapaba la primera y con la tira se comía media | WB | `ws2812.test.js` **12** · `t-ws2812` **13**: antes de `show()` no hay color y después sí |
| **2.2** | **Paquete de clase: las tres pantallas** (N-12, «aula sin servidor»): crear el paquete (elegir retos + instrucciones), abrir uno como alumno, y la hoja del profesor que corrige **30 `.breadwire.json` arrastrados** y saca un CSV. Es T4 **sin** Supabase | ❌ (el módulo `js/classpack.js` está y tiene prueba; antes, 1.7) | CC (pantallas) · WB (pruebas) | 30 ficheros arrastrados dan una tabla con la nota de cada uno; sonda nueva `t-classpack` |
| **2.3** | ✅ **29 oct** · **El ERC mira corrientes y potencias** (lo que quedó de S3): `checkAnalog(netlist, { measured })` con dos reglas nuevas, **`I_OVER`** y **`P_OVER`** (error por encima del máximo absoluto, aviso por encima del recomendado), juzgadas con el **mismo `checkLimits` que el Simulador** para que no digan cosas distintas. `measuredOf(circuit, result)` en `js/sim/limits.js` arma el mapa `id → { i, v, p }` desde el solver. **Sin `measured` no hay reglas nuevas**: el ERC hace exactamente lo de antes. **Lo que no se pudo hacer**: «el panel de Revisión lo enseña en el Simulador» — el Simulador **no tiene** panel de Revisión (sólo lo tienen el Traductor y el Digital, y ninguno tiene solver); montarlo es una pantalla, y queda avisado en `COORDINACION` §6 | `js/design/erc.js`, `js/sim/limits.js` | WB | `design.test.js` **43** (4 casos nuevos: sin medidas, 35 mA error, 25 mA aviso, 1,1 W error) · `limits.test.js` **13** |
| **2.4** | **Cerrar B-11 del todo**: tras 0.4 y D-2, comprobar en producción que dos sesiones detrás de la misma IP no se comen la cuota entre ellas | ◑ | WB | Prueba manual apuntada en `ESTADO.md` §1 con la fecha |
| **2.5** | **IF-06 · el 3D como escaparate**: tras traducir, botón «Verlo en 3D» que lleva al 3D y hace una vuelta de cámara de 2–3 s (una vez por sesión, desactivable en la tuerca, respetando `prefers-reduced-motion`) | ◑ (la captura PNG, hecha) · espera D-13 | CC | Sonda: traducir → botón → el 3D abre y la cámara se mueve; con movimiento reducido, no |
| **2.6** | **N-03 · «Simular este circuito»** en el Traductor, con `netlistToSim()`; lo que no tiene equivalente (`skipped`) se enseña, no se calla | ⛔ espera D-8 | CC | En `index.html` el botón abre `simulador.html` con el mismo circuito midiendo igual que `analog-convert.test.js` |
| **2.7** | **T5 · insertar**: las dos rutas en `vercel.json` y una página de prueba local con el `<iframe>` | ⛔ espera D-12 | WB | `t-csp` con el caso nuevo: `simulador.html?embed=1` se deja enmarcar desde otro origen y el resto no; el almacén del visitante queda intacto |

### 2.1 · Cómo se hace la WS2812 (del plan 06, para que sea media hora)

1. **El mando**: `Adafruit_NeoPixel tira(8, 6, NEO_GRB + NEO_KHZ800)` con tres
   argumentos; el tercero son banderas opacas. Definir `NEO_RGB`, `NEO_GRB`,
   `NEO_RGBW`, `NEO_KHZ800` y `NEO_KHZ400` para que compile; el color se guarda
   siempre como `r, g, b` (decirlo en la ayuda).
2. **El búfer y el pestillo**: `setPixelColor` y `fill` escriben en el búfer
   del mando; **`show()` lo copia a la pieza** y pide repintado (`touch()`).
   Hasta que no hay `show()`, no se enciende nada: es el error que más se
   comete y la prueba que vale.
3. **La pieza** (`kind: 'strip'`, patas VCC, DIN, GND) con `pixels` (un
   `[r,g,b]` por píxel) y `brightness`, que se aplica **al enseñar**, no al
   guardar. En el 2D, N cuadrados de su color; en el 3D, una regleta de N cubos
   emisivos.
4. **La sonda**: montar, cablear DIN, encender el píxel 3 en rojo y comprobar
   antes y después de `show()`. **Trampa conocida** (la del LCD): el 3D se
   captura antes del primer fotograma y sale negro; comprobar con `stats()`.

---

## Fase 3 · Rendimiento (E-01)

Objetivo: **primera carga de `index.html` < 1 MB** y Lighthouse móvil ≥ 80 en
`home.html` e `index.html`. Hoy `index.html` pesa **1 299 KB** en el paquete
minificado; los diccionarios son 405 KB y el SDK de Supabase 218 KB. **Se hace
con el árbol commiteado** (0.2, 0.3) y `t-visual` en verde.

| # | Tarea | Quién | Diseño y aceptación |
| --- | --- | --- | --- |
| **3.1** | **Diccionarios por idioma.** `js/i18n-ja.js` (230 KB) y `js/i18n.js` (224 KB) viajan en **todas** las páginas, también en español. Ya **no está bloqueado**: la portada nueva está terminada | WB | Cargar sólo el diccionario del idioma activo (`import()` al elegir idioma; el español no necesita ninguno). `i18n.test.js` y `t-i18n-scan` en los tres idiomas; en español, 0 bytes de diccionario |
| **3.2** | **Sacar del paquete lo que nadie carga**: las islas (si D-9 dice borrar), `upload.js` (D-10) | WB | `audit-dist` sin esos ficheros; `t-dist-pages` 24 |
| **3.3** | **El SDK de Supabase sólo cuando hace falta** (218 KB por visita también sin cuenta). Dos pasos: `hasStoredSession()` en `js/auth/client.js` (busca la clave `sb-…-auth-token` en `localStorage` sin crear el cliente) y cargar de verdad al abrir el panel, al pulsar «Entrar» y **al volver de Google**. **La trampa**: al volver de Google la URL trae `?code=` y **todavía no hay sesión guardada** (la canjea el propio SDK): hay que cargarlo siempre que la URL traiga `code`/`error` o el `hash` traiga `access_token`. Si el SDK cambia el nombre de su clave, el fallo sería silencioso: la prueba tiene que fijarlo | CC (es `js/auth/`) · WB (sonda) | Sin sesión guardada: 0 peticiones a `vendor/supabase-js/`; con sesión: sí; volviendo de Google: sí; `t-account` 35. **Probarlo contra el Supabase de verdad antes de publicar** |
| **3.4** | **`protoboard3d.html` (2,4 MB, la más pesada)**: su JS en línea a `js/protoboard3d/*.js` y `three.js` (1,2 MB) pedido después del primer pintado | CC | `t-mount-3d` 29 · `t-3d-parity` · `t-flow3d` 15 · `t-captura` 8 iguales; la página pinta antes de bajar `three.js` |

---

## Fase 4 · Con la nube (después de D-1)

| # | Tarea | Quién | Diseño y aceptación |
| --- | --- | --- | --- |
| **4.1** | **T1 · Galería pública con moderación.** Ya hay `is_public`, compartir y «Copiar y editar» (`remix_of`) en `projects.html`. Falta: la galería (`galeria.html` o una pestaña de `projects.html`) que lee `projects where is_public` paginado, con miniatura, autor y nivel; abrir en solo lectura; y **«Denunciar»** → tabla `reports`: tres denuncias la retiran | CC (pantalla) · WB (sonda con la nube simulada) | Un proyecto público aparece, se abre sin sesión y se copia a una cuenta; denunciado tres veces, desaparece |
| **4.2** | **T4 · Clases profesor/alumno.** Tablas en `0002` (`classes`, `class_members`, `assignments`, `submissions`, función `join_class(code)`); cliente ya escrito en `js/auth/community.js` (`createClass`, `myClasses`, `assign`, `submissionsOf`, `joinClass`, `myAssignments`, `submit`; `community.test.js` 8). Falta: pantalla del profesor (crear clase, ver código, poner tareas, ver entregas) y del alumno (entrar con el código, ver tareas, entregar). **Corrección automática**: digital → comparar tablas de verdad (`labToTable`); analógico → netlist normalizado (mismas piezas y valores, mismas conexiones salvo nombres de red) + ERC sin errores. **RLS**: el profesor lee las de su clase; el alumno, sólo las suyas | CC · WB | Un profesor crea una clase, un alumno entra con el código, entrega un reto y ve su nota; el profesor ve todas; ningún alumno ve las de otro (probado con dos usuarios de verdad) |

---

## Fase 5 · Un esqueleto para todos los entornos (IF-02)

**El trabajo más caro de todo el plan.** Hoy hay **5 clases de cabecera**
distintas en las 12 páginas y tres entornos con tres disposiciones: el
Traductor con paleta a la derecha, el Simulador con paleta a la izquierda e
inspector a la derecha, el Digital con una barra de menús de dos filas.

```
┌─────────────────────────────────────────────────────────────────┐
│ marca                                                   tuerca  │  ← cabecera (regla de la casa)
├─────────────────────────────────────────────────────────────────┤
│ [Archivo] [Editar] [Ver]   herramientas del modo   | Esquema 2D 3D │  ← barra única
├──────────┬──────────────────────────────────────────┬───────────┤
│ Paleta   │                 lienzo                   │ Inspector │
│ (izq.)   │                                          │ (der.)    │
├──────────┴──────────────────────────────────────────┴───────────┤
│ estado corto · zoom · avisos                                    │
└─────────────────────────────────────────────────────────────────┘
```

| # | Tarea | Quién | Aceptación |
| --- | --- | --- | --- |
| **5.1** | **`css/workspace.css`** con `.ws-bar`, `.ws-palette`, `.ws-canvas`, `.ws-inspector`, y la sonda **`t-skeleton`** que mide con `getBoundingClientRect` que paleta, lienzo, inspector y vistas están en el mismo sitio | CC (CSS) · WB (sonda) | `t-skeleton` en verde sobre `simulador.html` antes de tocar nada más |
| **5.2** | **Una página por vez**, con `t-visual` delante: `simulador` → `circuitos` → `digital` → `index` → `protoboard` → `protoboard3d` → `projects`. Paleta siempre a la izquierda con buscador; inspector a la derecha con pestañas Revisión (ERC) · Piezas (BOM) · Asistente; vistas arriba a la derecha (Esquema · 2D · 3D, y Tabla en el digital). El menú de dos filas del Digital entra **dentro** de la barra única. `home`, `login` y las de texto se quedan como están | CC | `t-skeleton` en las tres páginas de trabajo; `t-visual` sin cambios fuera de lo que se movió a propósito; las sondas de cada página verdes |

---

## Fase 6 · El asistente

Lo que **no** se toca sin motivo: `api/bot.js` y `api/_lib/`, `js/bot/validate.js`,
`prompt.js`, `run.js`, `facts.js`, y el esquema JSON y los *few-shot*: son el
contrato con el modelo. **La salida del modelo es un dato**: se valida y nunca
se ejecuta.

| # | Tarea | Quién | Aceptación |
| --- | --- | --- | --- |
| **6.1** | **El banco con modelos de verdad** (tras D-3): `node tools/bot-eval.mjs --provider gemini` y `--provider groq`. Hoy da 60/60 **con el proveedor de mentira**: eso prueba la fontanería, no el modelo | WB | ≥ 90 % de circuitos válidos en los 60 casos con los dos; si baja, se ajusta el prompt antes de seguir |
| **6.2** | **B-12 · más tipos de proyecto**: secuenciales (el modelo elige `74161`, `74193`…, se valida contra `LAB_CHIPS` y se simula con `settle`; hay que ampliar el esquema con estado y reloj) y **sensores de Arduino**, que ya existen (N-08) | WB | «un contador de 0 a 9 con 74161» simula y cuenta; «un detector de distancia con HC-SR04» da un sketch que compila |
| **6.3** | **B-10 · el asistente sin conexión** con WebLLM: `vendor/web-llm/` fijado (sin CDN), modelo ≈3–4 B q4 con gramática JSON del esquema, descarga bajo demanda con aviso del tamaño, sólo si existe `navigator.gpu`. Hoy el asistente es lo único que necesita red | WB | En un portátil con GPU responde sin red y el circuito pasa el validador igual que con la nube |

Y, aparte, **historial de conversaciones** (`bot_threads` con RLS, migración
`0003`): sólo si alguien lo pide.

---

## Fase 7 · Lo grande y a largo plazo

| # | Tarea | Nota |
| --- | --- | --- |
| **7.1** | **E-06 · partir `translator.js`** en `js/translator/placement.js`, `routing.js`, `verify.js`, `ease.js`, con una envoltura que siga exponiendo lo mismo en `window`. **La red ya está**: 60 casos congelados (`translator-golden.test.js`, `node tools/test.js golden`, 61 s) | Aceptación: `translator.test.js` 36 y los 60 *golden* idénticos. Es la deuda técnica más grande; se hace con calma, no junto a otra cosa |
| **7.2** | **R5 · PCB de una cara**: base en `js/pcb/board.js` (huellas THT, rejilla, ratsnest, cruces = puentes, vista SVG; `pcb-board.test.js` 12). Falta enrutador (el A* de `translator.js` sobre 1,27 mm), DRC, contorno, **Gerber RS-274X** y **Excellon**, y la pantalla | **No recomendado antes de tener usuarios**: es el terreno de KiCad y compañía; breadwire gana en protoboard y enseñanza |
| **7.3** | **N-02 · foto del montaje real**: comparar la foto de la protoboard con la traducción («el cable rojo de la fila 12 debería ir a la 14») | La función que nadie tiene. Empezar por un prototipo que sólo detecte la rejilla y los LEDs |
| **7.4** | **N-14 · colaboración en tiempo real** (Supabase Realtime) | Sólo si los usuarios lo piden |
| **7.5** | **N-16 · biblioteca de piezas de la comunidad** | Necesita moderación (4.1) y un formato de pieza estable |

**Lo que no hay que añadir**: más cobertura de la serie 74xx (ya está al 74/74
y 69/69: cada hora ahí no diferencia al producto).

---

## Fase 8 · Medir con personas

| # | Tarea | Aceptación |
| --- | --- | --- |
| **8.1** | **Cinco usuarios reales** (compañeros, un profesor): «monta un LED con resistencia» sin explicar nada, y apuntar dónde se atascan. Vale más que cualquier fila de este plan | Las notas, en `docs/` con la fecha; lo que salga entra aquí como tareas |
| **8.2** | **Tiempo hasta el primer montaje** (de abrir la portada a ver un circuito en 3D, con el evento `traduccion_hecha`) y abandono por página (`js/metrics.js`, si el dueño activa la medición) | Objetivo < 60 s para alguien nuevo |

---

## Lo que no sirve (y qué se hace con ello)

| Qué | Por qué no sirve | Qué se hace |
| --- | --- | --- |
| Las cuatro islas de `js/digital/` (713 líneas) | Versión anterior del entorno digital; ninguna página las carga | D-9 → borrar |
| `js/digital/arduino/upload.js` (50) | No puede flashear sin compilador nativo | D-10 → fuera del paquete |
| `js/pcb/board.js` (138) | Base de R5, que no se recomienda hacer aún | Se queda en el repo; fuera del paquete con 3.2 |
| Los informes fechados de `docs/` | Fotos de un día que se leían como si fueran el estado | Movidos a `docs/historia/` el 29 oct |
| El registro largo de `ESTADO.md` y el diario de `COORDINACION.md` | Ochenta y tantos KB de historia mezclados con la referencia | Movidos a `docs/historia/` el 29 oct |

## Mejoras que no son tarea todavía

Ideas medidas que no tienen fase; entran en una cuando haya hueco.

- **`home.html` pesa 111 KB** con los dibujos y el guion en línea: pasar el
  guion a `js/` y las escenas a un SVG aparte.
- **Cobertura**: 147 de 188 módulos de `js/` los toca alguna suite; los 41 que
  quedan son casi todos DOM y los cubren las sondas (`tools/coverage-map.cjs`).
- **Vectores de minipro** (`tests/fixtures/minipro-vectors.json`) no están
  bajados y `datasheet.test.js` se salta el cotejo: bajarlos una vez
  (`node tools/fetch-vectors.mjs`) y versionarlos si la licencia lo permite.
- **`t-visual` en el CI**: hoy sólo corre aquí; con las referencias al día
  (0.3) se podría correr en el CI con el mismo Chrome fijado.

---

## Guía de ejecución para WorkBuddy (paso a paso)

**Para WorkBuddy, escrita el 29 oct después de leer el código.** Las tablas de
arriba dicen **qué** y **cuándo está hecho**; esta guía dice **cómo**: ficheros
exactos, órdenes, comprobaciones y trampas conocidas. Si algo de aquí no cuadra
con el código, **gana el código**: se corrige esta guía y se sigue.

Las tareas marcadas **CC** también puedes hacerlas tú **si el dueño te lo
pide**; en ese caso, sigue esta guía igual y apúntate en `COORDINACION.md` §3
antes de empezar.

### G-0 · El ritual de cada tarea (siempre, sin saltarse pasos)

1. **Antes de tocar nada**
   - `cd D:\breadwire\breadwire` y **nunca** otra carpeta.
   - `git status -sb` → qué hay sin commit. Si un fichero que necesitas está en
     `COORDINACION.md` §3 a nombre de CC, **no lo toques**: salta a la siguiente
     tarea y apúntalo en §6 (Avisos).
   - `df -h` → con menos de 2 GB libres, para y avísalo: Chrome no arranca y las
     sondas mienten.
   - El servidor: `PORT=3000 node tools/serve.js` desde esta carpeta.
     Compruébalo con `curl -s http://127.0.0.1:3000/no-existe` → tiene que
     decir `D:\breadwire\breadwire`.
2. **Apúntate** en `COORDINACION.md` §3 (fichero, WB, tarea, fecha).
3. **Lee** la fila de la tarea en este plan y **los ficheros que nombra**,
   enteros, antes de editar.
4. **Copia** en `backup/<fecha>-<motivo>/` si el cambio es estructural (mueve
   código entre ficheros, toca varias páginas o borra algo).
5. **Implementa** el cambio mínimo que cumple la aceptación. Sin
   reformatear lo que no tocas, sin dependencias nuevas, sin CDN.
6. **Textos**: todo texto visible nuevo —también `aria-label`, `title` y
   `placeholder`— con su clave en `DICT.en` (`js/i18n.js`) y en `JA`
   (`js/i18n-ja.js`), en un bloque propio con comentario `/* --- PLAN x.y · … --- */`.
7. **Prueba**:
   - la suite de la tarea: `node tests/<suite>.test.js`;
   - la sonda: `BW_URL=http://127.0.0.1:3000 node tools/t-<sonda>.cjs`;
   - y siempre `node tools/test.js --fast` (hoy 104/104 · 1 972 ok). Si tocaste
     una página, también `t-i18n-scan` y `t-a11y`.
   - Una suite o sonda **nueva** se añade a `SUITES` de `tools/test.js` o a
     `PROBES` de `tools/run-probes.cjs`; si no, `estado.test.js` falla (y con
     razón: una prueba que no se ejecuta no protege nada).
8. **Documenta, en este orden**:
   - borra la fila de la tarea en `PLAN.md` (o márcala ✅ con fecha si otra la
     cita);
   - añade su fila en `ESTADO.md` §1 con dónde vive y su prueba (`x.test.js` N ·
     `t-x` N);
   - si cambió una cifra de `ESTADO.md` §0 o una fila de §4, actualízala;
   - una línea en `CHANGELOG.md` y una en `ESTADO.md` §7.
   - `node tests/estado.test.js` → 6 ok.
9. **Commit** nombrando los ficheros: `git add <ficheros>` y
   `git commit -m "PLAN x.y: <qué cambió, en castellano>"`. **Nunca**
   `git add -A`, `git add .` ni `git commit -a`. **Sin push** salvo que el dueño
   lo diga.
10. **Desapúntate** de `COORDINACION.md` §3.

**Cuándo parar y preguntar**: si la tarea espera una decisión (D-x), si una
prueba que no es tuya se pone roja y no sabes por qué, si hay que cambiar
`translator.js`, o si la aceptación no se puede cumplir sin cambiar lo que pide
la tarea. Se apunta en `COORDINACION.md` §6 y se sigue con otra.

### G-1 · Fase 0

**0.2 · Push** (sólo con el «sí» del dueño escrito en el chat)
1. `git status -sb` y `git log --oneline origin/master..HEAD | wc -l`.
2. Comprueba que **ningún** fichero en vuelo de §3 va en esos commits
   (`git log --stat origin/master..HEAD`).
3. `node tools/test.js --fast` en verde.
4. `git push origin master`.
5. Espera el despliegue de Vercel y comprueba en
   `https://breadwire-beta.vercel.app/index.html` que las URLs llevan `?v=bw-`
   y que `digital.html` tiene `id="sensorSel"`. Si no, mira los registros del
   build en Vercel (el `installCommand` de `esbuild` es lo nuevo).
6. Apunta la fecha del push en `ESTADO.md` §0 y borra el «51 commits» de
   `ESTADO.md` y de este plan.

**0.3 · Referencias visuales de la portada** (después del commit de CC)
1. Comprueba que `home.html` ya no está en `COORDINACION.md` §3.
2. `BW_VISUAL_UPDATE=1 BW_VISUAL_ONLY=home,home-menu BW_URL=http://127.0.0.1:3000 node tools/t-visual.cjs`.
3. Pásala otra vez **sin** `BW_VISUAL_UPDATE`: 16/16. Si una sale por encima de
   0,00 %, la portada se mueve (la mascota y el recorrido están animados):
   mira cómo congela `t-visual` las animaciones antes de subir tolerancias.
4. Commit sólo de `tests/visual-baseline/home*.png`.

**0.4 · La cuota por usuario en el servidor**
1. Lee `api/bot.js` (el cambio sin commit: `userFromRequest(req)` y
   `handleBot(payload, { ip, user: 'u:' + user })`), `api/_lib/jwt.js` y
   `api/_lib/core.js` (línea `const who = hash((opts.user || opts.ip || 'anon') + '|' + day)`).
2. Prueba nueva en `tests/bot-auth.test.js` (o `tests/bot-quota.test.js`,
   registrada en `SUITES`): con `SUPABASE_JWT_SECRET` de prueba en
   `process.env`, firma un HS256 con `sub` y `role: 'authenticated'`; dos
   llamadas a `api/bot.js` con **la misma IP** y tokens de **dos usuarios
   distintos** no comparten contador; sin token, cuentan por IP. Usa el
   proveedor de mentira, nunca red.
3. **Trampa**: no pongas ningún secreto real en el test ni en el repo; el
   secreto de la prueba se genera dentro de la prueba.
4. Commit: `api/bot.js` + la prueba.

**0.5 · `@ts-check` de `js/circuitos/`**
1. `git diff js/circuitos/`: son tres `// @ts-check` y un cambio en `app.js`
   (el «0 dB» del Bode: `Math.abs(top) < 1e-3 ? 0 : top`).
2. Si tienes `npx`: `npx -p typescript tsc -p jsconfig.json` y arregla lo que
   salga **sólo con JSDoc**, sin cambiar conducta. Si no, déjalo así.
3. `node tests/circuitos.test.js` (13) y `t-templates` (abre Análisis).
4. Commit de los cuatro ficheros.

### G-2 · Fase 1

**1.1 · La × del globo de misiones** — `css/editor.css` (regla `.bw-mis-x`,
línea ~386) y `js/missions.js` (línea ~80, el botón).
- Agranda **el área**, no el dibujo: `position:relative` y un `::before` con
  `inset:-9px` (22 + 18 = 40 px), o `min-width/min-height:40px` con márgenes
  negativos para que el globo no crezca.
- Comprueba: `t-mobile` 6/6, `t-misiones` 16, `t-visual` (la pantalla `index`
  no debe moverse), `t-a11y`.

**1.2 · Textos de N-08 sin traducir**
1. `BW_URL=http://127.0.0.1:3000 node tools/t-i18n-scan.cjs` con la interfaz en
   inglés: hoy sale `#sonarCm` («Distancia que mide el sensor, en
   centímetros»).
2. Repasa a mano en `digital.html` y en `js/digital/app.js`,
   `js/digital/lab/engine.js`, `view2d.js` y `view3d.js` todos los textos que
   entraron con N-08: `#sensorSel` y sus opciones (Servo, Sonar,
   Potenciómetro, LDR, DHT11), `#btnAddSensor` («Añadir», su `title`), el
   rótulo y el `aria-label` de cada deslizador («Distancia», «Posición», «Luz»,
   temperatura y humedad del DHT11), y los avisos del motor (p. ej. «`print()`:
   no hay ningún LCD en la dirección 0x27»).
3. Una clave por frase entera (con su marcado dentro si lo tiene), en inglés y
   en japonés natural, no palabra a palabra.
4. Comprueba: `t-i18n-scan` 0 en `en` y en `ja`, `i18n.test.js`.

**1.5 · Documentos** — repasa el cuerpo de `docs/PROYECTO.md` contra
`ESTADO.md` §0 (suites, sondas, «cuatro entornos», piezas de Arduino, placas).
Aceptación: el `grep` de la fila 1.5 no devuelve nada.

**1.6 · Pruebas del Bode** — `tests/circuitos.test.js` ya importa
`js/circuitos/analysis.js` (`AN`) y `examples.js` (`EX.EXAMPLES`).
1. Busca en `EXAMPLES` el filtro RC y el RLC serie. Saca R, C y L de sus
   componentes (no los copies a mano: si cambia el ejemplo, la prueba lo sigue).
2. `const res = AN.sweep(circuito, {…})` (mira la firma en `analysis.js:328`) y
   `AN.cutoffs(res)` (`:367`).
3. RC: un corte, a < 0,1 % de `1/(2πRC)`. RLC: dos cortes y
   `fc2 − fc1` a < 0,5 % de `R/(2πL)`.
4. Si no se cumple, **no ajustes la tolerancia**: mira la resolución del
   barrido (puntos por década) y apunta lo que salga.
5. `circuitos.test.js` 15.

**1.7 · Paquete de clase por id** — `js/classpack.js`: `buildClassPack`
(línea 18) crea el paquete; los resultados se emparejan en la línea ~60 con
`r.pack === pack.title`.
1. Añade `id` al paquete (`crypto.randomUUID()` si existe; si no, un id de
   tiempo + aleatorio) y `packId` al resultado.
2. Empareja por `packId`; si un resultado viejo no lo trae, cae al título
   (compatibilidad) y **dilo** en un campo `legacy: true`.
3. En `tests/classpack.test.js`: la prueba que hoy **fija** la mezcla por
   título pasa a probar que dos clases con el mismo título **no** se mezclan.
4. `classpack.test.js` 12+.

**1.8 · `t-lessons` intermitente** — corregido el diagnóstico: el filtro **ya
existe** en `tools/probe-noise.cjs` (`RUIDO`, la `ViewTransition` abortada);
lo que pasa es que `tools/t-lessons.cjs` (línea ~27) mete **todo**
`pageerror` en `errs` sin pasarlo por ese filtro. Haz que lo use como las
demás sondas. Aceptación: tres pasadas seguidas en verde.

**1.10 · Duplicados** — `dup-report` lista 14 funciones repetidas entre
`js/protoboard/` y el JS en línea de `protoboard3d.html`, **todas razonadas**
(el módulo vive en `state`, el 3D en globales). No se arreglan sueltas: se van
solas con la tarea **3.4**. Esta fila se cierra con 3.4.

### G-3 · Fase 2

**2.1 · WS2812** — el diseño está arriba (§2.1). Ficheros, por el mismo camino
que el LCD (commit `984b0e2`, léelo entero con `git show 984b0e2`):
`js/digital/arduino/compiler.js` (la clase `Adafruit_NeoPixel` y las
constantes `NEO_*`), `runtime.js`, `attach.js`, `js/digital/lab/engine.js`
(la pieza `kind: 'strip'`), `view2d.js`, `view3d.js`, `app.js` (añadirla a
`#sensorSel`) y `css/digital.css`. Pruebas: `tests/ws2812.test.js` y
`tools/t-ws2812.cjs`, registradas. **Trampa del 3D**: no compares píxeles de
la captura; comprueba con `stats()` (añade `strips`) que la escena tiene la
tira.

**2.2 · Pantallas del paquete de clase** (CC salvo que el dueño te la dé)
- Primero 1.7. Una página nueva `aula.html` **no**: el modo aula se borró por
  decisión del dueño. Va como pestaña o diálogo dentro del selector de
  plantillas y retos (el que abre «Retos» en la portada), con tres modos:
  «Crear paquete» (elegir retos de `ejemplos/retos/index.json` + notas →
  descarga `.breadwire-class.json`), «Abrir paquete» (alumno) y «Corregir»
  (arrastrar N `.breadwire.json` → tabla + CSV con `classResultsCsv` o lo que
  exporte `classpack.js`).
- Sonda `t-classpack`: crear, abrir, y corregir 30 ficheros generados en la
  propia sonda.

**2.3 · ERC con corrientes**
1. `js/sim/limits.js` ya da `id → 'warn' | 'error'` a partir del resultado del
   solver; `js/design/erc.js` trabaja sin solver.
2. Añade a `erc.js` una entrada opcional `checkAnalog(netlist, { measured })`
   donde `measured` es ese mapa más los valores (I, P). Sin `measured`, el ERC
   hace exactamente lo de hoy (las 16 reglas no cambian).
3. Dos reglas nuevas con su código: `I_OVER` (corriente por encima del máximo
   de la ficha) y `P_OVER` (potencia), con un caso positivo y uno negativo
   cada una en `design.test.js`.
4. En el Simulador, el panel de Revisión pasa `measured` cuando hay resultado.
   Sonda: `t-ficha` o una nueva.

**2.4 · B-11 en producción** — tras 0.2, 0.4 y D-2: dos cuentas de prueba en
dos navegadores detrás de la misma red, el mismo número de preguntas; la cuota
de una no baja la de la otra. Apunta fecha y resultado en `ESTADO.md` §1.

**2.7 · Insertar** (tras D-12) — en `vercel.json`, dos bloques nuevos para
`/simulador.html` y `/circuitos.html` **antes** del general, con
`frame-ancestors *` y **sin** `X-Frame-Options`; el resto de páginas sigue
igual. Amplía `t-csp` (hoy 67) con: esas dos se dejan enmarcar y `index.html`
no. **El resto de la CSP no se toca.**

### G-4 · Fase 3 (rendimiento)

**3.1 · Diccionarios por idioma** — hoy `js/i18n.js` hace
`import { JA } from './i18n-ja.js'` (línea 45) y `DICT` (línea 56) lleva el
inglés dentro: los dos viajan siempre.
1. Copia de seguridad: `backup/<fecha>-pre-i18n-por-idioma/` con los dos
   ficheros y las 12 páginas.
2. Saca el inglés a `js/i18n-en.js` (`export const EN = {…}`), igual que `JA`.
3. En `js/i18n.js`: `async function loadDict(lang)` con `import()` del fichero
   del idioma; el español no carga nada. `setLang()` espera al diccionario
   antes de traducir el DOM.
4. **Trampa 1**: hoy `t()` es síncrona y se llama en todas partes al arrancar.
   Hasta que llegue el diccionario devuelve el español; al llegar, se repinta
   con el mismo mecanismo que usa hoy el cambio de idioma. Comprueba que
   ninguna página escribe un texto **una sola vez** al cargar sin escuchar el
   cambio de idioma (búscalas con `t-i18n-scan` en `en` y `ja`).
5. **Trampa 2**: el guion del `<head>` de cada página fija `lang` antes de
   pintar; que siga funcionando sin el diccionario.
6. **Trampa 3**: el `sw.js` precachea ficheros: añade `js/i18n-en.js`.
7. Comprueba: `i18n.test.js` (adáptalo a los tres ficheros), `t-i18n-scan` en
   `en` y en `ja`, `t-visual` 16/16, `t-pwa`, `t-dist-pages` 24 y, en el
   paquete, que en español no se pide ningún diccionario
   (`read_network_requests` o `performance.getEntries()` en una sonda).
8. `ESTADO.md` §0: el peso de `index.html` antes y después.

**3.2 · Fuera del paquete** — en `tools/build-deploy.js`, una lista
`NO_PUBLICAR` con `js/digital/arduino/upload.js`, `js/pcb/board.js` y, si D-9
dice borrar, nada más (se borran del repo). `audit-dist` y `t-dist-pages`.

**3.3 · SDK de Supabase bajo demanda** (CC por defecto: `js/auth/`). El diseño
y la trampa están en la fila. Para probarlo hace falta la nube de verdad: no
se publica sin probar el login con Google contra producción, de ida y vuelta.

**3.4 · `protoboard3d.html`** (CC por defecto). Al sacar su JS a módulos, cada
función de las 14 repetidas de `dup-report` se cambia por la de
`js/protoboard/` **sólo si** la conducta es la misma; si no, se queda con un
nombre distinto y su motivo.

### G-5 · Fases 4 a 7

- **4.1 y 4.2** empiezan **sólo** cuando el dueño confirme D-1 (aplicado
  `0002`). Antes, comprueba tú que `GET …/rest/v1/classes?limit=1` con la clave
  anónima ya no da 404 `PGRST205`. Las RLS se prueban con **dos usuarios de
  verdad**, no con la nube simulada.
- **6.1** necesita las claves de D-3 en el entorno de la herramienta (nunca en
  el repo): `node tools/bot-eval.mjs --provider gemini` y `--provider groq`.
  Apunta el porcentaje de cada uno en `ESTADO.md` §1.3.
- **6.2** va después de 2.1: los sensores ya existen y el asistente tiene que
  generar sketches que **compilen** con `compiler.js`.
- **7.1 (partir el traductor)**: sólo con el dueño delante. Antes y después de
  cada paso, `node tools/test.js golden` y `translator.test.js` 36.

### G-6 · Lo que no hay que hacer

- No crear ficheros de plan nuevos (`06-…`, `REPORTE-…`, `RESUMEN-…`): todo va
  aquí o en `ESTADO.md`.
- No marcar ✅ sin la prueba en verde y su cifra apuntada.
- No tocar los ficheros en vuelo del otro, ni `translator.js` sin los *golden*.
- No subir claves, no hacer `push` sin permiso y no regenerar `dist/` para
  commitearlo (está en `.gitignore`).
- No empezar R5, N-02, N-14 ni N-16 aunque haya tiempo: primero la fase 8
  (cinco usuarios reales).

---

## Registro de cambios

- **2026-10-29 (noche)**: **publicada la `1.0.0-beta.5`**. Cerradas 0.2 y 0.3. Verificado antes de subir: batería completa 108/108 · 2 012 ok, 93/93 sondas · 1 189 ok, las cuatro auditorías en verde y `dist/` minificado como en Vercel (4/4 sondas). Repositorio ordenado: `README.md` nuevo, capturas viejas de `docs/` y tres sondas sueltas fuera.

- **2026-10-29 (tarde)**: añadida la **guía de ejecución para WorkBuddy** (G-0 a G-6): el ritual de cada tarea y, tarea por tarea, ficheros, órdenes, pruebas y trampas. Corregidas al leer el código: 1.8 (el filtro ya existía; la sonda no lo usaba), 1.10 (los duplicados se van con 3.4) y D-15 (los secretos exactos del keepalive).

- **2026-10-29**: plan único. Se fundieron los planes 03, 04, 06, 07 y 09 y los
  informes del 26, 27 y 28 después de medir todo en `D:` (104/104 suites
  rápidas, 1 972 ok; sondas de la portada, cuenta, puerta, Arduino, 555, CSP y
  accesibilidad en verde; `t-visual` 12/16, `t-mobile` 5/6, `t-i18n-scan` 1) y
  contrastar cada afirmación con el código. Nuevo: la fase 0 (dos copias del
  proyecto, 51 commits sin subir, la portada sin commit) y las tareas 1.1–1.10
  de lo roto.
