# Revisión profunda de breadwire — 17 de octubre de 2026

**Alcance:** repositorio completo (7 páginas, 74 módulos JS, 6 hojas de estilo,
4 suites de prueba, motor de traducción, 3 entornos beta, despliegue).
**Método:** lectura del código, ejecución de las suites, arranque del servidor,
carga real de las 7 páginas en Chrome con Playwright, y pruebas numéricas propias
sobre los dos simuladores.

---

## 1. Resumen ejecutivo

El proyecto está **funcionalmente sano y numéricamente correcto**. Hoy no hay
ningún fallo de comportamiento conocido: las 4 suites pasan, las 7 páginas
cargan sin un solo error de consola y los dos simuladores dan los resultados que
predice la teoría.

Lo que ha cambiado desde la revisión del 16 es el **tamaño**: se añadieron dos
entornos completos (simulador analógico y electrónica digital) que suman
**5 445 líneas sin una sola prueba automática** y que todavía no guardan estado
ni exportan. Y sigue sin resolverse lo que entonces ya era prioritario:
**no hay git, ni `package.json`, ni README, ni `AGENTS.md`**.

| Área | Estado |
| --- | --- |
| Suites de prueba (4) | ✅ Todas pasan |
| Las 7 páginas en Chrome | ✅ 200 y 0 errores de consola |
| `dist/` vs fuente | ✅ Idéntico (7 html, `css/`, `js/`); `translator.js` ofuscado |
| Motor digital (544 traducciones + 2 112 filas) | ✅ 0 discrepancias |
| Solucionador analógico (MNA) | ✅ Física correcta en 5 circuitos de control |
| Cobertura de pruebas de los entornos beta | ❌ 0 de 5 445 líneas |
| Persistencia en los entornos beta | ❌ Se pierde al recargar |
| Control de versiones | ❌ Sin `.git` (y 11 GB de consulta en la raíz) |
| Gestión de dependencias | ❌ Sin `package.json` |
| Onboarding (README / AGENTS.md) | ❌ No existen |

**Nota sobre «proyecto agente»:** no existe ningún `AGENTS.md`, `CLAUDE.md`,
`.editorconfig`, `.gitignore` ni `package.json`. La capa que necesita un agente
(o un colaborador nuevo) para trabajar sin adivinar **no está escrita**; hoy vive
solo en la cabeza de quien programó y en `docs/DIAGRAMA-FLUJO.md`.

---

## 2. Qué se ha verificado hoy (evidencia)

### 2.1 Suites

| Suite | Comando | Resultado |
| --- | --- | --- |
| `translator.test.js` | `node tests/translator.test.js` | ✅ 32 ok, 0 fallidos |
| `cable-surface.test.js` | `node tests/cable-surface.test.js` | ✅ Pasa |
| `modules.test.js` | `node --experimental-vm-modules tests/modules.test.js` | ✅ 3 ok |
| `multiboard.test.js` | `node --experimental-vm-modules tests/multiboard.test.js` | ✅ 5 ok |

### 2.2 Servidor y páginas

`node tools/serve.js` → puerto 3000. Comprobadas por HTTP y luego en Chrome real
(Playwright, `channel: chrome`, 1440×900):

| Página | HTTP | Errores de consola | Nodos |
| --- | --- | --- | --- |
| `home.html` | 200 | 0 | 322 |
| `index.html` | 200 | 0 | 872 |
| `protoboard.html` | 200 | 0 | 1 233 |
| `protoboard3d.html` | 200 | 0 | 341 |
| `simulador.html` | 200 | 0 | 279 |
| `digital.html` | 200 | 0 | 320 |
| `start.html` | 200 | — | redirige a `home.html` |

También responden 200 `translator.js`, `js/digital/app.js`, `js/sim/app.js`,
`css/digital.css`, `css/sim.css` y `dist/digital.html`.

### 2.3 Motor digital — verificación exhaustiva propia

Se importaron los módulos puros (`expr`, `qm`, `netlist`, `sim`, `translate`,
`board`, `gates`) en Node y se recorrieron **todas** las funciones booleanas:

- **544 traducciones** (todas las funciones de 2 y 3 variables × SOP y NAND-only)
  → `verified === true` en las 544, **0 fallos**.
- **2 112 filas simuladas** (cada función × cada combinación de entradas)
  comparadas contra la tabla de partida → **0 discrepancias, 0 oscilaciones**.
- Montaje de la función mayoría de 3: 2 integrados (7408 + 7432), 11 cables,
  sin desbordamiento de placa.

### 2.4 Solucionador analógico — control contra la teoría

| Circuito | Esperado | Obtenido |
| --- | --- | --- |
| Divisor 9 V, 1 k + 1 k | 4,5 V · 4,5 mA | 4,5000 V · 0,004500 A ✅ |
| Serie 100 + 220 + 330 Ω a 9 V | 13,846 mA | 0,013846 A en las tres ✅ |
| Fuente de 1 mA sobre 1 kΩ | 1 V | 1,0000 V ✅ |
| LED rojo + 1 k a 9 V | Vf ≈ 1,6-1,8 V, I ≈ 7,4 mA | 1,5924 V · 7,408 mA ✅ |
| Resistencia suelta (isla) | no debe romper el resto | `ok`, `floating: 1`, resto resuelto ✅ |

El LED a 1,59 V en vez de 1,8 V **no es un error**: el modelo de Shockley con
`Vf` nominal a 20 mA da menos tensión a 7,4 mA. Es el comportamiento correcto.

### 2.5 Flujo real del entorno digital

Ejecutado en Chrome: cargar ejemplo «mayoría de 3» → expresión `B·C + A·C + A·B`,
8 filas, «the circuit table matches row by row» → clic en fila 7 (pasa a `X`,
don't-care) → esquemático (58 nodos SVG) → protoboard 2D (446 nodos) → 3D
(canvas 910×761) → escribir `A·B + ~C` → tabla `Σm(0,2,4,6,7)`, expresión
mínima `A·B + C'`, verificación correcta. **0 errores de consola** en todo el
recorrido.

### 2.6 Despliegue

`dist/` está sincronizado **byte a byte**: los 7 `.html`, todo `css/` y todo
`js/` coinciden con la fuente. `dist/translator.js` está ofuscado
(110 906 B → 114 572 B). `vercel.json` redirige `/` → `/home.html`.

---

## 3. Inventario y arquitectura

### 3.1 Tamaño real

| Capa | Líneas | Notas |
| --- | ---: | --- |
| `translator.js` | 2 618 | Script clásico, `window.translateCircuit` |
| `js/editor/` (24 módulos) | 4 409 | Editor de esquemático + exportación |
| `js/protoboard/` (23 módulos) | 4 185 | Montaje 2D |
| `protoboard3d.html` (inline) | 2 867 | **Todo el motor 3D dentro de la página** |
| `js/sim/` (10 módulos) | 2 383 | Simulador analógico (beta) |
| `js/digital/` (11 módulos) | 3 062 | Electrónica digital (beta) |
| `js/` compartido (9 módulos) | 2 369 | tema, i18n, ayuda, tutorial, bloqueo |
| CSS | 2 958 | 6 hojas |
| Pruebas | 2 353 | 4 suites |
| Documentación | 1 273 | `DIAGRAMA-FLUJO.md` + revisión anterior |

Total de aplicación ≈ **21 900 líneas de JS** y **7,6 MB** sin contar el
material de consulta.

### 3.2 Mapa de dependencias (verificado leyendo los `import`)

```
                      ┌─────────────────────────────┐
                      │  translator.js (clásico)    │
                      │  window.translateCircuit    │
                      └──────────▲──────────────────┘
                                 │ <script src> (global)
   index.html ──► js/editor/* ───┘
        │                │
        │                └──► export-project.js ──► pdf.js, svg-image.js,
        │                                            board-preview.js (iframe)
        │
        └──► localStorage (wireboard.netlist.v1)
                                 │
   protoboard.html ──► js/protoboard/* ◄──┘
   protoboard3d.html ──► motor inline (duplica boardLayout/makeBoard/guía)

   simulador.html ──► js/sim/*      (aislado; solo comparte i18n y theme.css)
   digital.html  ──► js/digital/*   (aislado; solo comparte i18n y theme.css)
```

Los dos entornos beta están **bien aislados**: no tocan el traductor ni entre sí.
Es la decisión correcta y se nota en que no hay efectos colaterales.

### 3.3 Persistencia

12 claves `wireboard.*` en `localStorage`:

```
wireboard.v1 · wireboard.netlist.v1 · wireboard.boardConfig.v1
wireboard.locked.v1 · wireboard.theme.v1 · wireboard.lang.v1
wireboard.tutorial.v1 · wireboard.inspectorShown.v1
wireboard.batteryPositions.v1 · wireboard.sourcePositions.v1
wireboard.statusbarHidden.v1 · wireboard.editorStatusbarHidden.v1
```

Ninguna pertenece a `sim` ni a `digital` → **ambos entornos pierden el trabajo al
recargar**.

---

## 4. Estado por subsistema

### 4.1 Traductor (`translator.js`) — sólido

Clasifica redes → coloca → compacta → equilibra → optimiza (1 200 iteraciones,
semilla fija, determinista) → rutea (MST + A* con rip-up) → colorea (máx. 3
cables por color) → verifica. 32 pruebas, todas verdes, incluidas propiedades
(determinismo, ausencia de cruces nuevos, reparto estable de colores).

**Deuda:** es un script clásico de 2 618 líneas sin módulos. Funciona y está
probado; migrarlo no aporta valor hoy.

### 4.2 Editor de esquemático — completo

Edición, historial, bloqueo, panel de componentes, ajustes, exportación doble
(JSON + PDF) con diálogo de formato, cartel de progreso y descarga tolerante a
fallos. Es la parte más madura del proyecto.

**Deuda:** `export-project.js` son 1 060 líneas en un solo módulo; `pdf.js` es un
generador PDF propio (JPEG por página + `DCTDecode` + xref) sin ninguna prueba
automática: solo se ha validado a mano.

### 4.3 Montaje 2D — completo

23 módulos con responsabilidades claras (geometría, ruteo, colocación, cables,
resaltado, guía, viewport). `cable-surface.js` (384 líneas) tiene suite propia.

**Deuda:** ninguna funcional detectada.

### 4.4 Montaje 3D — el punto débil estructural

`protoboard3d.html`: 3 029 líneas, de las que **2 867 son el motor inline**.

Comparando nombres de función con `js/protoboard/`, hay **15 funciones
duplicadas**:

```
boardLayout · boardPad · makeBoard · colorsFor · getStoredNetlist
loadBoardConfig · saveBoardConfig · buildGuideSteps · stepCard
updateGuideUI · guideGo · enterGuide · exitGuide · showToast · updateZoomLabel
```

Es decir: la vista 3D **reimplementa** la geometría de la placa, la configuración
del tablero, la guía de montaje y los avisos. Cualquier cambio en la guía o en el
tamaño de placa hay que hacerlo dos veces, y hoy no hay ninguna prueba que
detecte si se desincronizan.

### 4.5 Simulador analógico (`js/sim`) — correcto, inmaduro como producto

MNA + Newton-Raphson, diodo con `Rs` serie y `pNJLIM`, nodos vivos por BFS
(las islas flotantes no rompen el circuito). Numéricamente impecable (ver §2.4).
Separación modelo / solucionador / formato / símbolos / layout / vistas: ejemplar.

**Falta:** guardar entre sesiones, exportar, y pruebas automáticas.

### 4.6 Electrónica digital (`js/digital`) — el más nuevo, el más completo

Tabla de verdad editable (0/1/X) → Quine-McCluskey (hasta 6 variables, con
don't-cares) → netlist (SOP o NAND-only) → simulación por punto fijo →
esquemático IEEE con layout por niveles y baricentro → asignación de chips
74LS (7400/02/04/08/10/20/30/32/86) → protoboard 2D y 3D.

Es el entorno **mejor verificado numéricamente** del proyecto (§2.3), pero:

- límite de 4 variables en la interfaz (`app.js:30`) cuando `qm.js` soporta 6;
- sin persistencia, sin exportación, sin pruebas en `tests/`;
- 2 cadenas sin traducir (§5.3).

---

## 5. Hallazgos por prioridad

### 5.1 P0 — higiene de proyecto (bloquea trabajar en equipo)

1. **No hay `.git`.** Es la carencia más grave y ya se señaló el 16. Sin
   historial no hay vuelta atrás ni trabajo en paralelo.
2. **El material de consulta pesa 11 GB** (334 archivos) y está en la raíz del
   repositorio. Un `git init` ingenuo intentaría versionarlo. Hace falta
   `.gitignore` antes que nada: esa carpeta, `dist/`, `node_modules/`,
   `tests/.tmp-*`.
3. **No hay `package.json`.** Consecuencias concretas hoy:
   - `multiboard.test.js` y `modules.test.js` **fallan** sin
     `--experimental-vm-modules` (nadie lo recuerda);
   - `tools/build-deploy.js` necesita `javascript-obfuscator` sin declararlo;
   - los scripts de `tools/t-digital*.cjs` importan Playwright por **ruta
     absoluta** (`C:/Users/Alejandro/.workbuddy-ai/...`) y apuntan al puerto
     4123: no son reproducibles fuera de esta máquina.
4. **No hay README ni AGENTS.md.** `docs/DIAGRAMA-FLUJO.md` explica el programa
   mejor que muchos README, pero no dice *cómo se arranca, cómo se prueba y qué
   reglas hay que respetar al tocar el código*.

### 5.2 P1 — arquitectura

5. **`protoboard3d.html` monolítico** (2 867 líneas inline) con 15 funciones
   duplicadas de `js/protoboard/` (§4.4). Es el mayor coste de mantenimiento.
6. **Constantes de pines del Arduino duplicadas**: `MCU_DIGITAL`, `MCU_POWER`,
   `MCU_ANALOG` están en `js/editor/components.js:3-9` y otra vez en
   `js/protoboard/mcu-rendering.js:5-11`. Si se añade un pin, hay que tocar dos
   sitios.
7. **Código muerto**: `js/inspector.js` (53 líneas) no lo importa nadie y su
   botón (`#btnInspector`) ya no existe en `index.html`. Sus ~30 claves de i18n
   siguen en el diccionario.

### 5.3 P2 — cobertura

8. **`js/sim` y `js/digital` no tienen ni una prueba automática**: 5 445 líneas,
   el 25 % del código. Lo único que los ejercita son los `tools/t-*.cjs`, que son
   scripts de usar y tirar (Playwright con ruta absoluta, puerto fijo).
9. **No hay prueba de i18n.** El diccionario tiene **598 entradas** y la regla es
   que toda cadena nueva necesita su frase o se queda en español. Dos huecos
   reales detectados hoy:
   - `js/digital/app.js:113` → `aria-label="Salida de la fila ${i}"` (lector de
     pantalla en español con la interfaz en inglés);
   - `js/digital/app.js` → `t('Sin integrados: el circuito no tiene compuertas.')`
     sin entrada en `DICT.en`.
10. **No hay prueba de exportación.** `pdf.js` y `export-project.js` (1 060
    líneas) solo se han validado a mano.

### 5.4 P3 — producto (entornos beta)

11. **Sin persistencia en `sim` y `digital`**: recargar borra la práctica entera.
12. **Sin exportación en `sim` y `digital`**: el editor exporta JSON + PDF; los
    entornos nuevos no exportan nada (una tabla de verdad o un esquemático de
    compuertas es justo lo que un estudiante quiere entregar).
13. **Sin tuerca de tema/idioma** en `simulador.html` ni en `digital.html`: no
    llaman a `initTheme`. Para cambiar de tema hay que volver a la portada.
14. **Límite de 4 variables** en la interfaz digital cuando el motor soporta 6.

### 5.5 P4 — documentación desincronizada

15. `docs/DIAGRAMA-FLUJO.md` **no menciona el entorno digital ni una sola vez**
    (0 apariciones de «digital»), y es el subsistema más nuevo y el más grande de
    los beta.
16. Mismo documento §13: dice «4 páginas» (hay 7) y muestra
    `node tests/multiboard.test.js` **sin** `--experimental-vm-modules`; así
    ejecutado, falla.
17. `tools/build-deploy.js:11` dice «los seis .html»; `FILES` copia **siete**.
18. `tools/serve.js` imprime solo 4 rutas (no lista `simulador.html` ni
    `digital.html`).
19. `docs/REVISION-PROYECTO-2026-10-16.md` describe un proyecto de 5 páginas y
    4 suites que ya no existe.
20. `home.html` carga `js/i18n-boot.js` **dos veces** (líneas 22 y 299). El
    registro de módulos lo cachea, así que no rompe nada, pero es ruido.

### 5.6 P5 — limpieza

21. `tests/.tmp-icsp.html` (108 KB), `.tmp-icsp.png` (469 KB), `.tmp-icsp.js`,
    `.tmp-led.js`: ~580 KB de restos que ninguna prueba lee.
22. `esquema1.json` suelto en la raíz (export del 25 de septiembre).
23. `bench/` (632 KB) y `tests/bench-phase-meter.js`, `bench-polarity.js`,
    `repro-multiboard.js`, `tools/render-multiboard.js`: scripts de un solo uso
    sin documentar.
24. Sin `.editorconfig` ni prettier/eslint: el estilo es consistente, pero a mano.

---

## 6. Plan propuesto (tres tandas)

### Tanda 1 — suelo firme (medio día, sin tocar lógica)

1. `.gitignore` + `git init` + primer commit. Excluir el material de consulta,
   `dist/`,
   `node_modules/`, `tests/.tmp-*`.
2. `package.json` con scripts y dependencias reales:
   ```json
   {
     "scripts": {
       "serve": "node tools/serve.js",
       "test": "node tests/translator.test.js && node tests/cable-surface.test.js && node --experimental-vm-modules tests/modules.test.js && node --experimental-vm-modules tests/multiboard.test.js",
       "build": "node tools/build-deploy.js"
     },
     "devDependencies": { "javascript-obfuscator": "^4", "playwright": "^1" }
   }
   ```
3. `README.md` de 30 líneas y **`AGENTS.md`** con las reglas que hoy solo se
   saben por tradición (ver §7).
4. Borrar `tests/.tmp-*`; mover `esquema1.json` a `tests/fixtures/` o borrarlo.
5. Alinear los cuatro desajustes de documentación (§5.5, puntos 16-19).

### Tanda 2 — cobertura de lo nuevo (1-2 días)

6. `tests/digital.test.js`: las 544 traducciones y las 2 112 filas que hoy solo
   existen en este informe, más el montaje (chips, cables, desbordamiento).
7. `tests/sim.test.js`: los cinco circuitos de control de §2.4 como aserciones.
8. `tests/i18n.test.js`: recorrer los `.js` y las 7 páginas, fallar si una cadena
   visible o un `aria-label` no está en `DICT.en`.
9. Mover los `tools/t-*.cjs` a `tests/e2e/` con puerto y Playwright resueltos por
   `package.json`.

### Tanda 3 — deuda estructural y producto (3-5 días)

10. Sacar el motor 3D a `js/protoboard3d/*` y hacer que consuma
    `js/protoboard/board.js` en vez de reimplementarlo (elimina 15 duplicados).
11. Unificar las constantes del Arduino en un solo módulo.
12. Persistencia de `sim` y `digital` (`wireboard.sim.v1`, `wireboard.digital.v1`).
13. Exportación JSON/PDF para `sim` y `digital` reutilizando `pdf.js`.
14. Tuerca de tema/idioma en las dos páginas beta.
15. Borrar `js/inspector.js` y sus claves de i18n.

---

## 7. Qué debería decir `AGENTS.md` (propuesta)

El proyecto no tiene hoy ninguna instrucción para agentes. Estas son las reglas
que se deducen del código y que conviene escribir antes de que alguien (humano o
agente) rompa algo:

```markdown
# AGENTS.md — breadwire

## Qué es
App web estática, sin backend, sin empaquetador y sin build. Módulos ES nativos:
se sirve por HTTP (`node tools/serve.js`), nunca con `file://`.

## Reglas que no se negocian
1. `translator.js` es un SCRIPT CLÁSICO y expone globals
   (`translateCircuit`, `verifyTranslation`, `WIREBOARD_*`). No convertirlo a
   módulo: cinco páginas lo cargan con <script src>.
2. El idioma fuente es el ESPAÑOL. Toda cadena visible nueva necesita su entrada
   en `DICT.en` de `js/i18n.js`, o se queda en español para siempre.
3. `js/sim` y `js/digital` están aislados a propósito: no importan nada del
   editor ni del traductor. Mantenerlo así.
4. Lo que se dibuja es lo que devuelve el simulador. No hay estados «de adorno».
5. `tools/build-deploy.js` es la única fuente de verdad de `dist/`. Si añades una
   página, añádela a `FILES` y regenera `dist/`.
6. No versionar el material de consulta (11 GB), `dist/` ni `tests/.tmp-*`.

## Antes de dar algo por terminado
node tests/translator.test.js
node tests/cable-surface.test.js
node --experimental-vm-modules tests/modules.test.js
node --experimental-vm-modules tests/multiboard.test.js
# y comprobar las 7 páginas en el navegador (0 errores de consola)
```

---

## 8. Veredicto

**El código está mejor que el proyecto.** La ingeniería —separación de módulos,
determinismo del traductor, modelo físico del solucionador, verificación fila por
fila del traductor digital— está por encima de la media y se sostiene con pruebas
reales.

Lo que falta es **envoltorio de proyecto**: versionado, dependencias declaradas,
punto de entrada para humanos y para agentes, y pruebas para los dos entornos
nuevos. Nada de eso es un bug; todo eso es lo que hace que el trabajo de las
últimas dos semanas no se pueda perder, repetir ni heredar.
