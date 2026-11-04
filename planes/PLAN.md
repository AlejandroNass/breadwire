# Plan definitivo de breadwire: verificado, profesional y documentado

Fecha: **30 de octubre de 2026** · parte de **1.0.0-beta.5** y termina en
**1.0.0** · copia de trabajo **`D:\breadwire\breadwire`** · lo ejecuta
**WorkBuddy (WB), solo, de principio a fin**, siguiendo esta guía escrita por
Claude Code (CC). Nadie confirma nada: el plan ya trae las decisiones.

**Este es el único plan.** Sustituye al del 29 oct (archivado en
`docs/historia/PLAN-hasta-2026-10-30.md`): todo lo que aquel dejaba pendiente
está aquí, en su fase (la equivalencia está en el registro, al final). Lo que se
mide va a `planes/ESTADO.md`; lo que se hace, al registro de este fichero y a
`CHANGELOG.md`.

**Cómo se cierra.** La verificación —los siete inventarios, la cobertura línea a
línea, las puertas y la definición de terminado— está en
**`planes/PLAN-VERIFICACION.md`**. Ninguna fase de este plan se da por cerrada
hasta que esa puerta esté en verde: lo construido sin prueba no cuenta como
hecho.

### El objetivo

Llevar breadwire al nivel de los programas de electrónica serios —KiCad,
OrCAD, LTspice, Multisim, Proteus, Logisim—, **siendo lo que ellos no son**: la
herramienta en la que un estudiante dibuja un esquema y lo ve montado en una
protoboard real, hueco por hueco, verificado. Para eso:

1. **Cada pantalla, botón, símbolo, pieza en 2D y en 3D, conexión, cálculo y
   línea de código queda comprobado contra una fuente de verdad**: las leyes de
   la electrónica de los libros, la hoja de datos del fabricante, el dibujo
   mecánico de la pieza y las normas de simbología.
2. **Cada comprobación queda como una prueba automática** que falla si algún
   día se rompe. Una revisión a ojo que no deja prueba no cuenta.
3. **Lo que falta para ser profesional se construye**: el simulador de fasores e
   impedancias de Análisis, la revisión eléctrica por tipo de pata, la
   comparación del simulador con SPICE, el cronograma del entorno digital, el
   cajetín y la impresión, la paleta de comandos y la documentación completa.
4. **Cada función —la que ya existe y la nueva— cumple la «definición de
   terminado» de §2.**

### El tamaño (medido el 30 oct)

≈ 69 000 líneas de JavaScript en `js/` (Anexo H: por carpeta), 2 981 en
`translator.js`, ≈ 3 400 de JavaScript en línea en `protoboard3d.html`,
≈ 8 500 de CSS, 12 páginas, 4 entornos, 34 piezas en el Traductor, 12 en el
Simulador, 10 en Análisis, 119 integrados y 3 placas en el entorno digital,
13 temas, 3 idiomas, 109 suites, 94 sondas. Es mucho: por eso el plan va en
fases, con puertas, y cada fase deja todo lo suyo terminado antes de seguir.

---

## Índice

- §0 · [Cómo se trabaja este plan](#s0) — autonomía, entorno, ritual, puertas, bloqueos, decisiones
- §1 · [Las fuentes de verdad](#s1) — libros, hojas de datos, dibujo mecánico, normas, SPICE
- §2 · [La definición de terminado](#s2) — lo que tiene que cumplir cada función
- §3 · [Cómo se verifica «cada línea»](#s3) — cobertura, revisión registrada, pruebas de las pruebas
- [Fase 0](#f0) · Arranque: sondas al día, inventarios, reglamento, fuentes y la base de medida
- [Fase 1](#f1) · La interfaz entera: coherente, profesional, sin un botón muerto
- [Fase 2](#f2) · Traductor: piezas, 2D y 3D contra la hoja, algoritmo, revisión eléctrica
- [Fase 3](#f3) · Electrónica digital: 119 integrados, álgebra, Arduino, cronograma
- [Fase 4](#f4) · Simulador: botones, exactitud contra SPICE, optimización, lo que falta
- [Fase 5](#f5) · Análisis de circuitos: el simulador de fasores e impedancias
- [Fase 6](#f6) · Contenidos: plantillas, retos, lecciones, paquete de clase y asistente
- [Fase 7](#f7) · El código: cada línea revisada, cubierta, tipada, optimizada y segura
- [Fase 8](#f8) · Documentación completa y la 1.0.0
- [Fase 9](#f9) · Después de la 1.0: lo grande, ya especificado
- [Anexos A–J](#anexos) · [Registro](#registro)

---

<a id="s0"></a>
## §0 · Cómo se trabaja este plan (léelo entero antes de empezar)

### 0.1 · Autonomía total

- **WB no pregunta.** No pide confirmación ni visto bueno al dueño ni a CC para
  nada de este plan. Las decisiones que antes eran «del dueño» están tomadas
  (§0.7). Lo que el plan no prevea se decide con las reglas de §0.6 y se apunta
  en el registro en una línea: *qué se decidió y por qué*.
- **WB puede tocar cualquier fichero** que pida una tarea: páginas, CSS, JS de
  la interfaz, `translator.js`, herramientas, pruebas y documentos.
  `AGENTS.md` (regla 8) y `planes/COORDINACION.md` (§2) se cambiaron el 30 oct
  para esto. Sólo se respeta lo que otro agente tenga **en vuelo**
  (`COORDINACION.md` §3).
- **Nada se queda parado.** Si una tarea se atasca, se sigue el protocolo de
  §0.5 y se pasa a la siguiente. El plan no espera a nadie.
- **Publicar también es automático**: al cerrar en verde la puerta de una fase
  (§0.4) se hace `git push origin master`, Vercel publica, y se comprueba el
  sitio publicado. Con la puerta en rojo no se publica.
- **El código ya no interrumpe**: desde el 30 oct no queda ni un `confirm()`,
  `alert()` o `prompt()` del navegador; las preguntas son diálogos de la página
  (`js/ask.js`) que una sonda contesta pulsando `.bw-ask [value="ok"]` o
  `[value="cancel"]`. La puerta (`js/gate.js`) la siembra `tools/_pw.cjs`; el
  tutorial, `localStorage['wireboard.tutorial.v1']`.

### 0.2 · El entorno de trabajo (al empezar cada sesión)

1. `cd D:\breadwire\breadwire` · `git status` (limpio o con lo tuyo) ·
   `git pull` si `origin` va por delante.
2. **Disco**: `df -h /c /d`. Todas las sondas, **siempre** con
   `TEMP=D:\tmp TMP=D:\tmp`. El perfil de Chrome va a `os.tmpdir()` y, con `C:`
   justo, Chrome falla con errores que parecen de la aplicación.
3. **Servidor**: `node tools/serve.js` en el 3000, o deja que lo levante
   `tools/run-probes.cjs`. **Para lo publicado con la nube**:
   `NODE_PATH=D:/tmp/bwbuild/node_modules node tools/build-deploy.js --keep` y
   `node tools/serve.js 3110 --root=dist`. Hay cosas que sólo existen con la
   nube configurada (la sección «Tu cuenta» de la tuerca): se prueban ahí.
4. **Chrome**: si no carga **ninguna** página, ni `https://example.com`, el
   problema es el Chrome del equipo, no breadwire. Pasó el 30 oct, tras
   actualizarse a la 156. Cierra todos los `chrome.exe` y prueba con un script
   mínimo. Si sigue igual, apunta el bloqueo de entorno y sigue con lo que no
   necesita navegador.
5. **Herramientas de desarrollo, siempre fuera del repo** (nunca
   `package.json` ni `node_modules` en el árbol), en `D:/tmp/`:
   `npm i --no-save --prefix D:/tmp/bwbuild esbuild`,
   `npm i --no-save --prefix D:/tmp/bwtools typescript`, y **ngspice** (F4.3) y
   **GHDL** (F3.7) desde sus webs oficiales, en `D:/tmp/bwtools/`.

### 0.3 · El ritual de cada tarea (siempre, sin saltarse pasos)

1. **Lee** la fila entera y los ficheros que nombra. Lee el código antes de
   cambiarlo; no supongas lo que hace.
2. **Mide primero** («cifras: medir primero, escribir después», `AGENTS.md`).
   Apunta el número de partida.
3. **Escribe la prueba que falla**: una suite en `tests/` si no necesita
   navegador; una sonda `tools/t-*.cjs`, registrada en la tabla de
   `tools/run-probes.cjs`, si lo necesita; una auditoría `tools/audit-*.cjs` si
   es una regla para todo el árbol. **Comprueba que sale en rojo** contra el
   código actual: una prueba que nunca falló no demuestra nada.
4. **Arregla o construye**, con el cambio más pequeño que hace verde la prueba
   sin romper otra.
5. **Verde**: la prueba nueva, `node tools/test.js --fast` entero y las sondas
   de la zona tocada (Anexo E).
6. **Termina según §2**: textos en los tres idiomas, temas, accesibilidad,
   documentación, cobertura de sus líneas.
7. **Commit** con los ficheros **nombrados**: `git add a b c`, nunca
   `git add -A` ni `git add .` (en el árbol están `libros/`, `backup/` y
   `dist/`). Mensaje: `F<fase>.<tarea>: qué y por qué`. Al editar por script,
   **respeta el fin de línea** del fichero (varios están en CRLF).
8. **Registra**: la fila con ✅, fecha y commit en este plan; la cifra nueva en
   `ESTADO.md` §0 si cambió; la línea en `docs/verificacion/funciones.md` (F0.6);
   y en `CHANGELOG.md` si el usuario lo nota.

### 0.4 · Las puertas de fase (sin esto en verde no se publica)

```bash
TEMP=D:\tmp TMP=D:\tmp node tools/test.js                    # la completa (~11 min)
node tools/audit-integrity.cjs && node tools/audit-catalog.cjs && node tools/audit-pages.cjs
node tools/audit-style.cjs && node tools/audit-docs.cjs       # cuando existan (F1.2, F7.9)
NODE_PATH=D:/tmp/bwbuild/node_modules node tools/build-deploy.js --keep
NODE_PATH=D:/tmp/bwbuild/node_modules node tools/audit-dist.cjs
TEMP=D:\tmp TMP=D:\tmp node tools/run-probes.cjs             # todas (~45–60 min)
TEMP=D:\tmp TMP=D:\tmp node tools/run-probes.cjs --dist dist
node tools/coverage.cjs                                      # F0.7: no puede bajar
```

Con todo en verde:
1. `git push origin master` y espera a que el `sw.js` publicado cambie de
   `VERSION`.
2. Pasa `t-dist-pages`, `t-dist-lab` y `t-dist-extra` con
   `BW_URL=https://breadwire-beta.vercel.app`.
3. Apunta en el registro: «Fase N publicada · bw-… · cobertura x %».

Con algo en rojo, se arregla dentro de la fase. No se pasa a la siguiente con
la puerta en rojo, salvo un bloqueo de entorno documentado (§0.5).

### 0.5 · Cuando algo se atasca

- **Tres intentos distintos** y sigue fallando:
  1. Deja la prueba marcada `skip`, **con el motivo y la fecha**. Nunca se
     borra.
  2. Apunta el bloqueo en `ESTADO.md` §«Bloqueos»: qué, por qué, qué se probó y
     qué haría falta.
  3. Sigue con la siguiente tarea. Vuelve a los bloqueos al cerrar la fase.
- **Una sonda en rojo que no es de la aplicación** (disco, Chrome, un servidor
  viejo en el 3000, el ruido de las transiciones de vista): las trampas
  conocidas están en `AGENTS.md` §7 y en el Anexo D. Se arregla el entorno, no
  se «arregla» la sonda para que pase.
- **Nunca** se baja un umbral, se borra una comprobación o se cambia un valor
  esperado para que una prueba pase. Sólo se cambia si se demuestra con una
  fuente (§1) que el valor viejo estaba mal, y la cita queda en la prueba.

### 0.6 · Reglas de decisión (para lo que el plan no prevé)

En este orden; gana la primera que aplique:

1. **La física manda**: las leyes (§1.1), la hoja del fabricante (§1.2) y la
   norma (§1.4) ganan a lo que hace hoy el código, a la costumbre y a la
   comodidad.
2. **No se pierde nada que funcione**: ninguna función visible se quita sin
   otra que haga lo mismo o más.
3. **Lo más pequeño que resuelve**: entre dos arreglos correctos, el que toca
   menos.
4. **Coherencia antes que novedad**: si dos pantallas hacen lo mismo de forma
   distinta, se unifican en la mejor de las dos antes de añadir nada.
5. **El alumno primero**: ante una duda de diseño, gana lo que entiende a la
   primera un estudiante de 15 años sin leer instrucciones.
6. **Profesional por dentro**: ante una duda técnica, gana lo que haría KiCad o
   LTspice (convención de nombres, unidades, notación, formatos).
7. **Sin dependencias en ejecución ni CDN**: lo que haga falta se escribe, o se
   vendoriza en `vendor/` con su versión fijada y su licencia (F7.6).

### 0.7 · Decisiones ya tomadas (antes eran del dueño)

| Antes | Decisión | Tarea |
| --- | --- | --- |
| D-8 · botón Esquema ↔ Simulador | **Sí**, sólo «Simular este circuito» en el Traductor | F2.14 |
| D-9 · las cuatro islas de `js/digital/` | **Borrar** (`netlist.js`, `translate.js`, `sim.js`, `schematic.js`) con sus suites, tras comprobar que nada vivo las importa | F7.4 |
| D-10 · `upload.js` (Web Serial) | Fuera del paquete publicado; se queda en el repo | F7.4 |
| D-11 · idioma por defecto | **El del navegador si es `es`, `en` o `ja`; si no, `es`** | F1.5 |
| D-12 · insertar breadwire en otras webs | **Sí**, sólo `simulador.html` y `circuitos.html` con `?embed=1` | F4.11 |
| D-13 · ir solo al 3D al traducir | **No**: botón «Verlo en 3D» con vuelta de cámara | F2.13 |
| D-14 · comprobar los `@ts-check` | **Sí**, con `typescript` fuera del repo y en el CI | F7.3 |
| D-16 · ofuscar `translator.js` | **No** | — |
| D-17 · 7477, ESP32 y Pico sin verificar | Se verifican con la hoja oficial | F3.1, F3.9 |
| D-18 · tensión por red en el digital | **No** en la 1.0; especificado para después | F9.8 |
| D-19 · qué se exporta | **Esquema, montaje y tabla desde los CUATRO entornos**, con un solo botón y los mismos criterios (SVG autónomo, PNG ×2, CSV con BOM, PDF de tres páginas). En Simulador y Análisis el «montaje» es la vista del circuito: no hay placa | F1.17 |
| D-21 · qué significa cerrar V7 | **Los motores, línea a línea**; **la interfaz, justificada por fichero** con motivo escrito en `tools/lines-allow.json`. No se escriben pruebas de pegamento de interfaz para subir un porcentaje. La cifra oficial es la de `cover-lines --full` | F7.2 |

### 0.8 · Fuera del alcance de WB (nada del plan espera por esto)

Hacen falta cuentas o personas que WB no tiene. Se apuntan en `ESTADO.md` y no
bloquean ninguna tarea:

- **Supabase:** aplicar la migración `supabase/migrations/0002` (D-1).
- **Vercel:** `SUPABASE_JWT_SECRET` y las claves del asistente (D-2, D-3).
- **Google:** publicar la pantalla de consentimiento (D-4).
- **Dominio:** `breadwire.vercel.app` (D-5).
- **Revisión legal** de `privacidad.html` y `condiciones.html` por un abogado
  (D-6). WB sí deja el texto **exacto** de lo que hace la aplicación (F1.9).
- **La copia fuera del disco** (D-7).
- **GitHub:** los secretos para `supabase-keepalive.yml` (D-15).
- **Asistente:** la evaluación con modelos de verdad (plan viejo 6.1, tras D-3).
- **Personas:** las pruebas con usuarios reales (plan viejo 8.1). WB sí deja
  medido el tiempo hasta el primer montaje (F1.11).

### 0.9 · Lo que no se hace nunca

- Versionar, subir, publicar o copiar al repo **nada de `libros/`**: son 11 GB
  con derechos de autor y está en `.gitignore`. De los libros se toman **datos
  y fórmulas**, citados (libro, edición, capítulo, página), nunca párrafos,
  figuras ni enunciados.
- Copiar al repo hojas de datos en PDF o modelos SPICE con licencia que no lo
  permita. Se guarda la **URL oficial, la revisión y la página** (§1.2) y los
  **parámetros** que hagan falta, citados.
- Secretos en el repo, `git push --force`, reescribir la historia,
  `git add -A`.
- Convertir `translator.js` en módulo o cambiar su lógica sin los casos
  congelados (`translator-golden.test.js`) en verde antes y después.
- `confirm()`, `alert()` o `prompt()` del navegador (lo vigila F1.8).
- Dependencias en ejecución o recursos de un CDN.

---

<a id="s1"></a>
## §1 · Las fuentes de verdad

Lo que no tiene fuente no está verificado. Toda prueba de comportamiento
eléctrico, de patillaje, de símbolo o de geometría lleva su cita en un campo
`fuente` del fixture, o en un comentario encima del `assert`.

### 1.1 · Las leyes de la electrónica: `libros/` (local, no se versiona)

La biblioteca del dueño está en `D:\breadwire\breadwire\libros\`, clasificada
por el número del principio del nombre (`libros/0 Sistema libros.txt`). **No se
lee entera**: se consulta lo que pida cada tarea.

| Para | Categoría | Ficheros a usar (empiezan por) |
| --- | --- | --- |
| Ohm, Kirchhoff, nodos, mallas, Thévenin/Norton, superposición, máxima transferencia | 10, 11 | `10-A … Sadiku` (Fundamentos de circuitos eléctricos 5ta), `10-A … Hayt-Kemmerly-Durbin`, `10-A … Boylestad` (Introducción al Análisis 10ma), `10-A … Nilsson-Riedel`, `10-A … Dorf-Svoboda`, `10-B … Irwin`, `11 … Edminister` (Schaum, problemas resueltos), `11 … Garcia-Moreno` (problemas resueltos) |
| Alterna: fasores, impedancia, potencia compleja, fp, resonancia, trifásicos | 12, 13 | `12 … Kerchner-Corcoran`, `12 Solucion de problemas Circuitos CA - Rairán-Ortiz-Guevara`, `12 Circuitos Trifásicos Problemas Resueltos - Bachiller-Cano-Moreno`, `13 … Spinadel` (acoplamiento magnético) |
| Transitorios y simulación de circuitos | 10, 14 | `14 Analisis de circuitos con PSpice - David Baez Lopez`, los de la cat. 10 (capítulos de RC, RL, RLC) |
| Componentes: diodo, LED, zener, BJT, condensadores, código de colores | 1, 15, 20 | `1 B Componentes Basicos de electronica`, `20-A … Floyd` (Dispositivos 8va), `20-A … Boylestad-Nashelsky`, `20-A … Malvino-Bates` |
| Operacionales y comparadores | 22 | `22-A … Coughlin-Driscoll`, `22-A … Sergio Franco` |
| Lógica, Boole, Karnaugh, combinacional, secuencial, 74xx, VHDL | 30 | `30-A … Floyd` (Fundamentos de Sistemas Digitales 9na), `30-A … Tocci-Widmer-Moss`, `30-B … Wakerly`, `30-A … Morris Mano`, `30-B … Brown, Vranesic` (VHDL) |
| Microcontroladores, Arduino, ESP32 | 31, 32, 91 | `91 Arduino …`, `32 … ESP32 …` (la documentación oficial de §1.2 manda sobre ellos) |
| Instrumentos: polímetro, osciloscopio, generador | 50 | `50-B … Cooper y Helfrick`, `50-A … Pallas Areny` |
| Simbología | 1A | `1A Simbologia electronica.jpg` |

**Cita**: `Sadiku, Fundamentos de circuitos eléctricos, 5.ª ed., cap. 9, ej.
9.12, p. 380`. De un problema se copian **los datos numéricos y la solución**,
nunca el texto.

### 1.2 · Las hojas de datos: sólo del fabricante

- **Válido**:
  - El PDF de la web del **fabricante**: ti.com, onsemi.com, nexperia.com,
    st.com, vishay.com, microchip.com, analog.com, allegromicro.com,
    diodes.com, kingbrightusa.com, bourns.com, murata.com, nichicon.co.jp,
    industrial.panasonic.com, omron.com, ckswitches.com, littelfuse.com,
    yageo.com, tdk.com.
  - La documentación oficial de las placas: docs.arduino.cc, espressif.com,
    raspberrypi.com.
  - Para hojas históricas (Hitachi HD44780) o piezas genéricas sin fabricante
    único, la copia que sirva **un distribuidor oficial** (Digi-Key, Mouser,
    Farnell) **del fabricante**.
- **No válido**: foros, blogs, Wikipedia, webs de «pinout», imágenes sueltas o
  módulos sin hoja. Si sólo hay eso, la pieza queda marcada **«sin verificar»**
  en la interfaz, como hoy el 7477, hasta tener la hoja.
- **Dónde se apunta**:
  - `docs/FUENTES.md` (F0.4), una fila por pieza: pieza, fabricante,
    referencia exacta, URL, revisión de la hoja, fecha de consulta y páginas
    usadas (patillaje, máximos, curvas, **dibujo mecánico**).
  - `tests/fixtures/hojas/<pieza>.json`: los datos que comprueban las pruebas,
    con la misma cita en `fuente` (formato en el Anexo J).

### 1.3 · El dibujo mecánico (para el 2D y el 3D)

Cada hoja tiene una página de **encapsulado y dimensiones** («Package outline»,
«Mechanical data», «Dimensions»). Es la fuente de verdad del modelo 2D y 3D de
cada pieza: cotas del cuerpo, paso de patas, sección y largo de las patas,
marcas de polaridad y de pata 1, colores y rotulado. Para los encapsulados
normalizados manda además la norma **JEDEC**:

| Encapsulado | Norma |
| --- | --- |
| DIP | MS-001 |
| TO-92 | TO-226 |
| TO-220 | TO-220AB |
| DO-35 | DO-204AH |
| DO-41 | DO-204AL |

El Anexo G da **cotas orientativas** para empezar, pero **manda la hoja de la
pieza concreta**.

### 1.4 · Las normas

| Qué | Norma |
| --- | --- |
| Símbolos de esquemas analógicos | **IEEE Std 315-1975 / ANSI Y32.2** (resistencia en zigzag, la que breadwire dibuja hoy). Una sola norma en todo el proyecto: Traductor, Simulador y Análisis dibujan **el mismo símbolo** para la misma pieza. |
| Puertas lógicas | **IEEE Std 91-1984 / ANSI Y32.14**, formas distintivas (AND en «D», OR curvada, círculo de negación). Integrados como rectángulo con las patas numeradas como la hoja. |
| Código de colores de resistencias | **IEC 60062** |
| Series de valores normalizados | **IEC 60063** (E6, E12, E24, E96) |
| Prefijos y unidades | **SI / ISO 80000** (mili «m», mega «M», micro «µ» o «u», ohmio «Ω») |
| Accesibilidad | **WCAG 2.2, nivel AA** |
| Polaridades y marcas obligatorias en el símbolo | barra = cátodo; `+` en electrolíticos y fuentes; flecha del emisor (NPN hacia fuera, PNP hacia dentro); flechas de luz (LED hacia fuera; fotodiodo y LDR hacia dentro); punto de polaridad en transformadores y bobinas acopladas; codo del zener |
| Piezas que no están en IEEE 315 (ACS712, módulos, LCD, placas) | bloque rectangular con los nombres de pata **de su hoja** |

### 1.5 · La referencia de simulación: SPICE

Para el Simulador (F4.3) y los transitorios, la referencia es **ngspice**
(libre), con los **modelos SPICE del fabricante** cuando existen (onsemi, TI,
Vishay y Diodes publican los de sus diodos, transistores y operacionales). Si
el Simulador de breadwire y ngspice no coinciden, se averigua quién tiene razón
con el libro (§1.1). No se ajusta breadwire para «coincidir» sin entender por
qué.

---

<a id="s2"></a>
## §2 · La definición de terminado

Una función de breadwire —**existente o nueva**— está terminada cuando cumple
las diez cosas. El inventario de funciones (F0.6) lleva una columna por cada
una.

1. **Correcta según su fuente** (§1), con la cita escrita.
2. **Con prueba automática** que falla si se rompe, comprobada en rojo alguna
   vez (§0.3.3).
3. **Cada línea de su código ejecutada por alguna prueba**, o justificada en la
   revisión (§3).
4. **Documentada en tres sitios**: JSDoc en el código (F7.9), el manual de
   usuario (F8.1) y la ayuda dentro de la aplicación (F8.2).
5. **En los tres idiomas**: `es`, `en` y `ja`.
6. **Bien en los 13 temas y en los 5 tamaños de pantalla** (F1.3, F1.4).
7. **Accesible** según WCAG 2.2 AA (F1.6).
8. **Dentro de su presupuesto** de rendimiento (F1.11 y Anexo I).
9. **Sin fugas** de memoria, escuchadores ni temporizadores (F7.1, punto 2).
10. **Sin errores en consola** y con **mensajes de error que se entienden**
    (F1.12).

---

<a id="s3"></a>
## §3 · Cómo se verifica «cada línea»

Hay cuatro herramientas, y se usan las cuatro.

1. **Cobertura medida, no supuesta** (`tools/coverage.cjs`, F0.7):
   - Las suites de node, con `NODE_V8_COVERAGE=D:/tmp/cov/node`.
   - Las sondas de Chrome, con `page.coverage.startJSCoverage()` y
     `startCSSCoverage()` de Playwright, guardando el resultado por sonda en
     `D:/tmp/cov/chrome/`.
   - La herramienta junta las dos y saca, **por fichero y por línea**, qué
     líneas no ejecuta ninguna prueba (`docs/verificacion/cobertura.md` y
     `cobertura.json`).
   - **Objetivo**: ≥ 95 % de líneas en los motores (`translator.js`,
     `js/sim/solver.js`, `transient.js`, `js/circuitos/*`, `js/digital/qm.js`,
     `lab/engine.js`, `arduino/compiler.js`, `arduino/runtime.js`,
     `js/design/erc.js`); ≥ 85 % en la interfaz.
   - Cada línea sin cubrir acaba de una de tres formas: **con prueba**,
     **borrada** (era código muerto) o **justificada** en la revisión (p. ej.,
     una rama para un navegador sin `showModal`).
2. **Revisión línea a línea registrada** (F7.1): cada fichero se lee entero
   con la lista de comprobación del Anexo I. Se apunta en
   `docs/verificacion/revision-codigo.md` el fichero, las líneas, la fecha, los
   hallazgos y el commit de cada arreglo. Un fichero no está revisado hasta que
   tiene su fila.
3. **Las pruebas de las pruebas** (F7.7):
   - Cada auditoría y cada sonda tiene un **autotest**: se le cuela el fallo que
     vigila y tiene que salir en rojo. Es el `BW_SELFTEST=1` que ya tiene
     `t-i18n-scan`, aplicado a todas.
   - En los motores, **mutaciones** (`tools/mutate.cjs`): se cambia un operador
     (`<` por `<=`, `+` por `-`, una constante ±1) y las pruebas tienen que
     cazarlo.
   - Objetivo: ≥ 90 % de mutantes cazados en los motores.
4. **Tipos** (F7.3): `@ts-check` en todos los módulos y `tsc` limpio. Caza a
   máquina los errores que una revisión a ojo se salta.

---

<a id="f0"></a>
## Fase 0 · Arranque: sondas al día, inventarios, reglamento, fuentes y la base de medida

| # | Qué | Cómo | Hecho cuando |
| --- | --- | --- | --- |
| **F0.1** | **Las sondas, al día con los diálogos de la página** | Ver el detalle debajo de la tabla | Las 94 sondas en verde, dos pasadas seguidas |
| **F0.2** | **Publicar lo que está sin subir** | `git log origin/master..HEAD` (commits del 30 oct: mascota, la tuerca, `js/ask.js`, este plan). Puerta de §0.4, push y comprobar el sitio | `origin/master` = `HEAD`; en el sitio, la tuerca abre con «Tu cuenta» a 14 px y no queda ni un diálogo del navegador |
| **F0.3** | **La carpeta de la verificación** | Crea `docs/verificacion/` y su `LEEME.md`, que dice qué guarda cada fichero: `inventario-ui.json` (F0.6), `funciones.md` (F0.7), `cobertura.md` (F0.8), `revision-codigo.md` (F7.1), `piezas/<entorno>.md` (las fichas de F2–F5), `modelos/` (las láminas 2D/3D de F2.2) e `INFORME-1.0.0.md` (F8.7) | Existe y `README.md` la enlaza |
| **F0.4** | **`docs/REGLAS-ELECTRONICA.md`**: el reglamento | Con §1.1, las reglas que usa breadwire, **una por línea, con fórmula y cita**, agrupadas en: CC · transitorios · semiconductores · CA · digital · instrumentos (detalle debajo de la tabla). Cada regla lleva un id (`R-CC-01`…) que citan las pruebas | Todas las reglas con cita; las pruebas de comportamiento eléctrico nombran su id |
| **F0.5** | **`docs/FUENTES.md`** y `tests/fixtures/hojas/` | Tabla con las columnas de §1.2 y una fila por **cada pieza de los cuatro entornos**, más las placas y la propia protoboard (Anexo A). Se rellena en F2–F5. Formato de los fixtures, en el Anexo J | Todas las piezas con su fila, aunque esté «pendiente» |
| **F0.6** | **Inventario de interfaz** (`tools/ui-inventory.cjs`) | Ver el detalle debajo de la tabla. Escribe `docs/verificacion/inventario-ui.json` | El JSON existe; su total queda en `ESTADO.md` §0 |
| **F0.7** | **Inventario de funciones** (`tools/feature-inventory.cjs` → `docs/verificacion/funciones.md`) | Ver el detalle debajo de la tabla | Existe; **cada fila con las diez casillas**; en F8 no queda ninguna en ❌ |
| **F0.8** | **La base de cobertura** (`tools/coverage.cjs`, §3.1) | La primera medida de líneas cubiertas, por fichero, con suites y sondas juntas. Desde aquí, la cobertura **no puede bajar** en ninguna puerta | `cobertura.md` con la base; la puerta de §0.4 la compara |
| **F0.9** | **Ganchos de prueba ordenados** | Hoy cada entorno expone sus sondas a su manera (`window.__bwide`, `__bw3d`…). Se reúnen en un solo espacio, `window.__bw.<entorno>`, que se activa con `?prueba=1` o con `localStorage['breadwire.prueba']`, y que `_pw.cjs` siembra. Sin la marca, no existe. Documentado en `AGENTS.md` §5 | Todas las sondas usan `window.__bw`; sin la marca no hay ganchos |
| **F0.10** | **Entorno estable** | Recorre §0.2 de punta a punta y añade a `AGENTS.md` §5 cualquier paso que falte | Una puerta de fase completa sin un rojo de entorno |

**Detalle de F0.1 · por qué fallan cinco sondas y cómo se arreglan**

La pasada completa del 30 oct, justo después de cambiar los 9 diálogos del
navegador por `js/ask.js`, dio **89/94**.

- **`t-templates`**: era el ruido de las transiciones de vista. Ya filtrado con
  `probe-noise.cjs`; hay que confirmarlo.
- **`t-bot`, `t-menu-all`, `t-audit-features` y `t-misiones`**: lo más
  probable es que fallen por el cambio de diálogos. Antes, Playwright contestaba
  solo un `confirm()` o `prompt()` (lo rechaza por defecto, o lo acepta si la
  sonda tiene `page.on('dialog', d => d.accept())`). Ahora hay un `<dialog>` de
  la página que **se queda abierto y tapa los clics** siguientes.

Para cada una:
1. Localiza el paso que dispara la pregunta:
   - En el digital, «Aplicar al lienzo» del asistente.
   - En los menús, «Guardar como subcircuito».
   - Abrir una plantilla o un reto con trabajo pendiente.
   - Entrar al editor con `?ejemplo=` teniendo un esquema guardado (las
     misiones).
2. Contesta el diálogo **como lo hacía la sonda antes**: `.bw-ask
   [value="ok"]` si aceptaba y `[value="cancel"]` si rechazaba. Para el nombre,
   escribe en `.bw-ask input` y pulsa Enter.
3. Quita los `page.on('dialog')` que ya no hacen nada.

Si alguna falla por otra cosa, arregla la causa (§0.3). `t-ask` (18) es el
ejemplo de cómo contestar estos diálogos.

**Detalle de F0.4 · las reglas por grupo**

- **CC**: Ohm, KCL, KVL, divisores, serie/paralelo, potencia,
  Thévenin/Norton, superposición, máxima transferencia.
- **Transitorios**: RC, RL y RLC (τ, ω0, ζ, sobreoscilación).
- **Semiconductores**: Shockley, Vf de los LED por color, zener, BJT en corte,
  activa y saturación, β.
- **CA**: fasor, Z de R, L y C, potencia compleja S = V·I*, fp, resonancia,
  Bode, trifásicos, acoplamiento.
- **Digital**: Boole, De Morgan, QM; niveles TTL (VIL, VIH, VOL, VOH); en LS,
  una entrada al aire es un 1; fan-out.
- **Instrumentos**: voltímetro ideal = ∞ Ω, amperímetro ideal = 0 Ω.

**Detalle de F0.6 · qué recorre el inventario de interfaz**

La sonda abre las 12 páginas y cada vista que cambie la barra:
- **Traductor**: sus 3 pasos.
- **Digital**: Tabla, Esquemático, 2D, 3D y Arduino.
- **Simulador**: Esquemático, 2D y 3D.
- **Análisis**: Esquemático, Fasores, Bode y Calculadora.

Lista **todo** lo interactivo: `button`, `a[href]`, `input`, `select`,
`textarea`, `[role=button]`, `[role=menuitem]`, `[tabindex]`, las entradas de
cada menú desplegable y del menú contextual, y los atajos de teclado. Por cada
uno guarda: página, vista, un selector estable, el texto, el `aria-label`, el
tamaño, si se ve y si está deshabilitado.

**Detalle de F0.7 · las filas del inventario de funciones**

Una fila por **cada función que el usuario puede usar o que el código exporta**:
- Los controles de F0.6.
- Las entradas de los menús y los atajos.
- Los parámetros de URL: `?ejemplo`, `?ir`, `?embed`, `?lang`, el proyecto
  compartido y `?gate`.
- Las claves de `localStorage`.
- Los formatos de archivo que lee y escribe.
- Las exportaciones.
- Los `export` de `js/`, a partir del grafo de `tools/imports.cjs`.

Por fila: id, qué hace, dónde está (fichero:línea), las 10 casillas de §2 y el
estado (✅, ⚠️ o ❌). Lo que exista sin prueba nace en ❌.

---

<a id="f1"></a>
## Fase 1 · La interfaz entera: coherente, profesional, sin un botón muerto

**Primero esto, antes que los entornos.** Las 12 páginas: `start`, `login`,
`home`, `index`, `protoboard`, `protoboard3d`, `simulador`, `digital`,
`circuitos`, `projects`, `privacidad` y `condiciones`. Sí, también las legales,
hasta el último enlace de `condiciones.html`.

| # | Qué | Cómo, paso a paso | Hecho cuando |
| --- | --- | --- | --- |
| **F1.1** | **Cada botón sirve** (`tools/t-every-control.cjs`) | Con `inventario-ui.json`, para cada control, en el estado que necesite (la sonda lo prepara): púlsalo y comprueba **un efecto observable**. Valen: cambia el DOM, se abre un panel o diálogo, cambia la URL, sale una descarga (`waitForEvent('download')`), cambia `localStorage` o el lienzo pinta otra cosa (hash de `toDataURL`). Si un control no debe hacer nada en ese estado, va `disabled` o `aria-disabled="true"` **con `title` que diga por qué**. Se reutilizan `t-buttons*`, `t-menu-all` y `t-sim-buttons` | 0 controles sin efecto ni explicación en las 12 páginas; 0 errores en consola durante el barrido |
| **F1.2** | **Sistema de diseño único** (`css/tokens.css`, `css/components.css`, `tools/audit-style.cjs`) | (a) Las escalas de `docs/DISENO.md` como variables: letra, peso, alto de control, radio, separación, sombra, duración de animación. (b) Un componente por cosa, igual en las 12 páginas: botón (primario, secundario, fantasma, peligro, icono), campo, selector, interruptor, pestañas, menú, diálogo (`.bw-ask`), aviso, globo de ayuda, tarjeta, tabla. (c) La auditoría lista, con `getComputedStyle`, los valores **distintos** de cada propiedad por página y falla si alguno se sale de la escala. (d) Los símbolos comunes (fuente, tierra, resistencia, condensador, bobina, diodo, LED, interruptor) salen de **un solo módulo**, `js/parts/symbols-ieee.js`, que importan Traductor, Simulador y Análisis; antes, F2.1 compara los tres dibujos de hoy | La auditoría en verde en las 12 páginas; `symbology.test.js` comprueba que los tres entornos dibujan igual |
| **F1.3** | **Nada desajustado** (`tools/t-layout.cjs`) | En 1920×1080, 1366×768, 1024×768, 768×1024 y 390×844, en cada página y vista: (a) **nada se sale**: ningún texto con `scrollWidth > clientWidth` y ningún scroll horizontal de página. (b) **Nada se pisa**: no se cortan los rectángulos de dos controles visibles. (c) **Nada fuera de pantalla**: menús, desplegables, globos y diálogos dentro del viewport. (d) **Táctil**: en 390 px, todo control mide ≥ 40×40. (e) **Espacios coherentes**: márgenes y separaciones de la escala, alineados a la rejilla de 4 px. Una captura de cada caso en `shots/layout/` | 0 fallos en 5 medidas × 12 páginas × vistas |
| **F1.4** | **Los 13 temas, en todas partes** (`tools/t-themes-all.cjs`) | Ver el detalle debajo de la tabla | 0 fallos de contraste; 65 referencias en verde; homenajes y piezas intactos |
| **F1.5** | **Tres idiomas sin una frase suelta** | (a) D-11: idioma por defecto en `js/i18n.js` y en el guion del `<head>` de las 12 páginas. (b) `t-i18n-scan` con `BW_LANG=en`, `es` y `ja` **en todas las vistas**: con menús, diálogos, tuerca, asistente, guía de montaje, ERC y errores abiertos. (c) Traducidos también los textos que vienen de datos: piezas, ejemplos, retos, lecciones y mensajes del ERC. (d) F1.3 en `en` y `ja`: nada cortado. (e) Plan viejo 1.9: capturas de la guía por idioma (`img/home/guia/*-en.jpg`, `*-ja.jpg` y las de cada tema secreto), con `tools/shots-temas.cjs --lang`. (f) Formato de números por idioma (coma decimal en `es`, punto en `en`) **en lo que se muestra**, nunca en lo que se guarda | `t-i18n-scan` a 0 en 3 idiomas y en todas las vistas |
| **F1.6** | **Accesible: WCAG 2.2 AA** (`t-a11y` ampliada) | Todo control con nombre accesible; toda imagen con `alt` (vacío si es decorativa); todo campo con `label`; un `h1` por página; encabezados sin saltos; foco visible; tabulación en orden lógico; los diálogos atrapan el foco y lo devuelven; Esc cierra; `prefers-reduced-motion` en **toda** animación (portada, mascota, fondos, 3D, corriente); los lienzos (esquema, placa, 3D) con una alternativa de texto (lista de piezas y conexiones que lee un lector de pantalla); objetivos táctiles ≥ 24×24 en escritorio (criterio 2.5.8) | `t-a11y` en verde con todas las reglas, en las 12 páginas |
| **F1.7** | **La portada, al detalle** | Cada enlace del menú «Empezar», de la barra de secciones, del pie, de las tarjetas y de la guía; la escena de los 4 entornos; la mascota con todas sus aventuras (lista debajo de la tabla), el modo secreto de 7 toques, la mirada al ratón, la **luz que sigue al ratón** (`.lnd-spot`) y la fuente de la barriga (3 pistas a sus nodos). Para probarlas, `?mascota=<fx>` (con `?prueba=1`) lanza esa aventura; `tools/t-mascota.cjs` las recorre en los 13 temas y comprueba que no hay error, que vuelve a su sitio y que nada se sale de la pantalla | `t-mascota` en verde: 18 aventuras × 13 temas |
| **F1.8** | **Ni un diálogo del navegador** | `tools/audit-integrity.cjs` falla si encuentra `confirm(`, `alert(` o `prompt(` en `js/` o en el JS en línea de las páginas (salvo en comentarios). Desde el 30 oct son `js/ask.js` (`t-ask` 18). Los diálogos propios de `projects-page.js` (`askText` local) pasan a `js/ask.js` | La auditoría lo vigila; 0 |
| **F1.9** | **Las páginas legales dicen la verdad** | Ver el detalle debajo de la tabla. `tests/legal.test.js` cruza la lista de claves del código con la de la página | El texto describe exactamente el código; la prueba lo mantiene así |
| **F1.10** | **Puerta, cuenta y proyectos** | `login.html` (bienvenida, «Entrar», Google); `js/gate.js`; `projects.html` (lista, abrir, renombrar con `askText`, compartir, «Copiar y editar», borrar con deshacer); la sección «Tu cuenta» (entrar, salir, exportar, borrar), con la nube simulada de `tests/` y contra `dist/` | `t-gate`, `t-account`, `t-projects` y `t-share` en verde; F1.1 en estas páginas |
| **F1.11** | **Rendimiento de cada página** (`tools/t-perf.cjs`) | Ver el detalle debajo de la tabla | Las cifras en `ESTADO.md` §0; lo que no cumpla, con tarea en F7.5 |
| **F1.12** | **Consola limpia y errores bien contados** | (a) Un recorrido de 2 minutos por página haciendo lo habitual (colocar, cablear, simular, cambiar de vista, tuerca, tema e idioma) sin un error ni un aviso propio en consola. (b) **Un capturador global** (`js/errors.js`, cargado por `initTheme()`): un error no previsto enseña un aviso entendible en los 3 idiomas («Algo ha fallado al…; tu trabajo está guardado; recarga») y no deja la página muerta. (c) Cada `catch` del código dice algo al usuario o deja constancia de por qué calla (F7.1). (d) Cada mensaje de error dice **qué pasó y qué hacer** | 0 errores en el recorrido; un fallo provocado en cada entorno sale como aviso, no como página muerta |
| **F1.13** | **Un esqueleto para todos los entornos** (plan viejo 5.1–5.2, IF-02) | `css/workspace.css` con `.ws-bar` (barra arriba), `.ws-palette` (paleta a la izquierda, con buscador), `.ws-canvas` (lienzo), `.ws-inspector` (inspector a la derecha, con pestañas Propiedades / Revisión / Resultados) y `.ws-status` (barra de estado abajo). Se pasa **una página cada vez**, con `t-visual` delante: `simulador` → `circuitos` → `digital` → `index` → `protoboard` → `protoboard3d` → `projects`. La sonda `t-skeleton` mide con `getBoundingClientRect` que paleta, lienzo, inspector y estado están en el mismo sitio en todas | `t-skeleton` en verde en los entornos; las sondas de cada página, iguales |
| **F1.14** | **Las mismas interacciones en todos los entornos** | Ver el detalle debajo de la tabla | Una sonda por cada comportamiento, pasada en los 4 entornos |
| **F1.15** | **El sitio, terminado** | Por página: `meta description`, Open Graph y Twitter con imagen propia; `<title>` con el patrón «breadwire · <página>»; iconos de 16 a 512; `manifest` correcto; página 404 propia (la de Vercel, cambiada por `404.html` con la marca); `start.html` redirige bien; la PWA se instala y dice la verdad sin conexión (plan viejo 1.4); `robots.txt` y `sitemap.xml` con las páginas públicas | `t-head`, `t-pwa` y `t-fonts` ampliadas en verde |
| **F1.16** | **Ayuda en cada control** | Todo control con `title` (y `aria-label` si es sólo un icono) que diga qué hace y su atajo («Rotar (R)»); un globo de ayuda al primer uso de cada herramienta (una vez, desactivable en la tuerca); el panel de ayuda de cada entorno (`js/help.js`) con atajos, conceptos y enlace a su capítulo del manual (F8.1) | F1.1 comprueba que todo control tiene `title` o `aria-label` |
| **F1.17** | **Exportar esquema, montaje y tabla en los cuatro entornos** (D-19) | Un solo botón «Exportar» con tres casillas y «Todo en un PDF», igual en los cuatro. Qué es cada cosa: Traductor → el circuito, la placa 2D y 3D, y las conexiones con la lista de materiales; Digitales → el esquema, la placa del laboratorio y la tabla de verdad; Simulador → el esquema, la vista 3D y las medidas por elemento; Análisis → el esquema, la vista con sus nodos y V/I/Z/fase por elemento. En Simulador y Análisis el «montaje» es la vista del circuito y así se dice en la ayuda. Criterios: SVG autónomo (estilos y variables dentro, fondo detrás del dibujo), PNG ×2, CSV con BOM y CRLF sin casillas vacías, PDF de tres páginas con el generador que ya hay, nombres estables breadwire-<entorno>-esquema.svg / -montaje.png / -tabla.csv / -hoja.pdf, los tres idiomas. Lo común en js/export/hoja.js, puro; cada entorno aporta svgEsquema(), pngMontaje() y csvTabla(). Sin dependencias nuevas | Una sonda por entorno que **pulse el botón**, capture la descarga y compruebe que el archivo abre y lleva dentro lo que dice |

**Detalle de F1.4 · qué comprueba la sonda de temas**

En los 13 temas (`default`, `dark`, `midnight`, `neon`, `pcb`, `light`,
`sepia`, `workbuddy`, `deepseek`, `ivory`, `japan`, `custom`, `custom-light`)
× las 12 páginas:
- **(a) Contraste WCAG AA calculado de verdad**: texto ≥ 4,5:1; texto grande y
  controles ≥ 3:1.
- **(b) Ningún color fijo que desaparezca** en un tema claro u oscuro.
- **(c) La tuerca, con todo desplegado**: abierta con todas las secciones
  —«Tu cuenta» incluida, contra `dist/` con nube—, ningún icono pasa de 24 px
  (el fallo del 30 oct).
- **(d) Referencias visuales por tema**: `t-visual` para `home`, `index`,
  `digital`, `simulador` y `circuitos` (5 × 13 imágenes, en
  `tests/visual-baseline/temas/`).
- **(e) Los homenajes de los temas secretos** siguen en su sitio (mascota,
  fondo «Del tema», tipografía, capturas de `img/home/temas/`).
- **(f) La pieza de electrónica de cada tema normal** (LED de la gorra,
  linterna, lupas, matriz de LED, NE555, resistencia, válvula) y su fondo.
- Documentado en `docs/DISENO.md` §Temas.

**Detalle de F1.7 · las aventuras de la mascota**

`zap`, `burn`, `crazy`, `think`, `walk`, `jet` (va al esquema, falla y se
estrella), `dive` (la ola de ceros y unos), `dance`, `count`, `charge`,
`solder`, `scope`, `short`, `meter`, `phasor`, `panic`, `party` y `juggle`.

**Detalle de F1.9 · qué tiene que contar cada página legal**

`privacidad.html` y `condiciones.html`, contra lo que **hace** el código:
- Qué se guarda en el navegador: la lista exacta de claves `wireboard.*` y
  `breadwire.*`.
- Qué sale del navegador y a quién:
  - Supabase, si hay cuenta.
  - Gemini o Groq, si se usa el asistente (plan viejo 1.3).
  - La analítica de `js/metrics.js`, si está activa.
  - Google, al entrar con Google.
  - Vercel, como alojamiento.
- Qué no se recoge.
- Cómo se exporta y se borra la cuenta.
- La edad mínima.
- Los **avisos de terceros**: licencias de `vendor/` (three.js, Blockly, el
  cliente de Supabase) y de las fuentes de `vendor/fonts/` (F7.6).

**Detalle de F1.11 · qué mide la sonda de rendimiento**

Por página, en frío (sin caché) y en caliente: bytes de JS y CSS, número de
peticiones, LCP, CLS, INP de las acciones principales, memoria tras 60 s de
uso y el **tiempo hasta el primer montaje** (de abrir la portada a ver un
circuito en 3D, con el evento `traduccion_hecha`; objetivo < 60 s para alguien
nuevo, plan viejo 8.2). Los presupuestos, en el Anexo I.

**Detalle de F1.14 · las interacciones que tienen que ser iguales**

- **Selección**: clic; Mayús+clic suma; rectángulo.
- **Edición**: copiar, cortar, pegar y duplicar (`Ctrl+C/X/V/D`); deshacer y
  rehacer (`Ctrl+Z`, `Ctrl+Y`, `Ctrl+Mayús+Z`); borrar (`Supr`, `Retroceso`);
  rotar (`R`); espejo (`X`, `Y`); seleccionar (`Esc`, `V`); cable (`W`);
  alinear y repartir.
- **Vista**: zoom con rueda y `Ctrl +`/`-`/`0`; desplazar con espacio + arrastrar
  o con el botón central; encuadrar (`F`).
- **Valores**: un solo intérprete de valores con prefijos para los cuatro
  entornos (`js/units.js`, el de F5.4a).
- **Avisos**: el mismo componente y las mismas posiciones.
- **Estados vacíos**: mismo estilo, con su acción principal.
- **Paleta de comandos** (`Ctrl+K`): busca **cualquier** acción de la página por
  su nombre, en los 3 idiomas, y muestra su atajo. Es lo que da sensación de
  programa profesional.

**Puerta de la fase 1**: §0.4, más `t-every-control`, `audit-style`,
`t-layout`, `t-themes-all`, `t-mascota`, `t-perf` y `t-skeleton` en verde.
Publica.

---

<a id="f2"></a>
## Fase 2 · Traductor: piezas, 2D y 3D contra la hoja, algoritmo, revisión eléctrica

Páginas: `index.html` (esquema), `protoboard.html` (2D) y `protoboard3d.html`
(3D). Código: `translator.js`, `js/editor/` (22 módulos), `js/protoboard/`
(27), `js/design/` (ERC, BOM, guía, exportar) y `js/parts/`.

### F2.1 · Las 34 piezas, una a una, contra su hoja

Para **cada** pieza de la paleta (Anexo A.1) se rellena su ficha en
`docs/verificacion/piezas/traductor.md` con la plantilla del Anexo B. La pieza
**no está verificada** hasta que su ficha tiene todos los «sí».

1. **La pieza real de referencia**: qué componente concreto dibuja breadwire
   (p. ej. «LED rojo de 5 mm, Kingbright L-53SRD»), con su hoja en
   `docs/FUENTES.md`.
2. **El símbolo**, según IEEE 315 (§1.4): forma, marcas de polaridad y rótulos
   de pata. Tiene que ser el mismo en el esquema, en la paleta, en el PDF y en el
   SVG exportado, y (F1.2) el mismo que en el Simulador y en Análisis.
3. **Las patas**: nombres y numeración **iguales a la hoja**. Las de
   `js/editor/components.js` hoy son: `npn`/`pnp`/`transistor` → `B, C, E`;
   `lm358` → `OUT1, IN1-, …`; `lm311` → `GND, IN+, …`; `display` → `VSS, VDD,
   …`. Y el **orden físico del encapsulado**: el TO-92 del 2N2222A es E-B-C y
   el del BC547 es C-B-E. breadwire tiene que decir **cuál** dibuja y
   dibujarlo así en 2D y en 3D.
4. **El tipo eléctrico de cada pata**, sacado de la hoja: entrada, salida,
   bidireccional, tres estados, pasiva, entrada de alimentación, salida de
   alimentación, colector abierto o sin conexión. Es lo que necesita la
   revisión eléctrica profesional (F2.7b).
5. **Valores por defecto y límites**, para el ERC y la ficha de la pieza:
   - Tensión, corriente y potencia máximas de la hoja.
   - Vf del LED por color.
   - Vz y potencia del zener.
   - hFE del transistor.
   - La caída del 7805 y sus condensadores: la hoja de ST pide 0,33 µF a la
     entrada y 0,1 µF a la salida.
   - La tensión de alimentación de los integrados.
6. **El pulsador de 4 patas** (táctil de 6×6 mm, p. ej. Omron B3F): qué pares
   están unidos por dentro según la hoja, y que el Traductor lo coloque
   **cruzando el canal** de modo que el contacto sea el que dice el esquema.
   Es un error clásico de alumno; breadwire tiene que enseñarlo bien.
7. **Exportaciones**:
   - El modelo SPICE que se escribe (`.model` del fabricante o de la hoja,
     citado).
   - La huella KiCad, con el nombre real de la librería oficial (p. ej.
     `Resistor_THT:R_Axial_DIN0207_L6.3mm_D2.5mm_P10.16mm_Horizontal`,
     `LED_THT:LED_D5.0mm`, `Package_TO_SOT_THT:TO-92_Inline`,
     `Package_DIP:DIP-8_W7.62mm`).
   - La pieza equivalente de Wokwi, o el motivo de que no la haya.
8. **Pruebas**:
   - El fixture `tests/fixtures/hojas/<pieza>.json` (Anexo J), con patas, tipo
     eléctrico, máximos, típicos, **mecánica** (F2.2) y `fuente`.
   - `tests/parts-datasheet.test.js` (nueva), que compara `components.js`, el
     exportador SPICE/KiCad y el ERC contra el fixture.
   - `symbology.test.js` ampliada: esquema = 2D = 3D = hoja.

### F2.2 · Cada pieza en 2D y en 3D, contra el dibujo mecánico de su hoja

Es lo que separa un juguete de una herramienta: la pieza dibujada **mide** lo
que la real, tiene las patas donde las tiene la real y sus marcas en el lado
correcto. El método se usa para **todas** las piezas de los cuatro entornos:
Traductor, las del Simulador en 2D y 3D, los 119 integrados, las placas y los
módulos del digital (F3.2, F3.9, F4.9).

**Paso 1 · Las cotas de la hoja.** Del dibujo mecánico (§1.3) se pasan al
bloque `mecanica` del fixture (Anexo J):
- Encapsulado.
- Cuerpo: largo, ancho y alto, o diámetro.
- Paso entre patas, y separación entre filas en los DIP.
- Patas: número, sección o diámetro, largo y forma (recta, doblada, formada a
  2,54 mm).
- Marca de polaridad o de pata 1 y en qué lado está: banda del cátodo, plano
  del LED, muesca o punto del DIP, franja del negativo, pata larga, cara plana
  del TO-92 o aleta del TO-220.
- Colores y rotulado del cuerpo (referencia impresa, bandas).
- La separación con la que se pincha en una protoboard. Para piezas axiales,
  el doblado habitual: ¼ W a 10,16 mm (4 huecos), o a 7,62 mm si la hoja lo
  permite.

El Anexo G da valores **orientativos** para empezar. Mandan los de la hoja de
la pieza de referencia.

**Paso 2 · La escala de breadwire.** Encuentra en el código las constantes que
pasan del hueco de la placa a píxeles (2D) y a unidades de three.js (3D). Un
paso de la protoboard son **2,54 mm**. Apunta la conversión en
`docs/verificacion/escala.md`. Desde ahí, cada medida del dibujo se pasa a mm.

**Paso 3 · Medir lo dibujado** (`tools/t-model-dims.cjs`, nueva). Coloca cada
pieza **sola** en una placa (con el gancho de F0.9,
`window.__bw.proto.placeAlone(tipo, valor)`). Después:
- **En 3D**: el `THREE.Box3` del grupo de la pieza (cuerpo sin patas, y
  patas), en mm; la posición de la punta de cada pata; y la posición de la
  malla de la marca de polaridad respecto a las patas (A/K, `+`/`−`, pata 1).
- **En 2D**: el rectángulo del dibujo de la pieza y la posición de cada pata,
  en pasos.
- **Compara con el fixture**:
  - Cuerpo: ±10 % o ±0,3 mm, lo que sea mayor (un modelo puede simplificar,
    no deformar).
  - Paso entre patas: exacto (±0,05 pasos).
  - La punta de cada pata, en el centro de su hueco (±0,1 pasos).
  - La marca de polaridad, **del lado correcto**.
  - La pata 1, donde dice la hoja.
  - La altura sobre la placa, plausible (ni flotando ni hundida).
  - El rótulo impreso (`LM358`, `NE555`, `74LS08`…) en la cara superior y
    legible.

**Paso 4 · Ver lo medido** (`tools/shots-modelos.cjs`, nueva). Por pieza, una
lámina con tres vistas ortográficas del 3D (planta, alzado y perfil), con una
rejilla de 1 mm y las cotas del fixture superpuestas, y el dibujo 2D a la
misma escala. Va a `docs/verificacion/modelos/<pieza>.png`. WB revisa cada
lámina junto al dibujo de la hoja y apunta en la ficha lo que no case.

**Paso 5 · Corregir con generadores paramétricos.** Igual que las librerías 3D
de KiCad, que se generan con scripts: **una función por familia de
encapsulado**, y las cotas del fixture como parámetros. Todas las piezas de una
familia salen bien a la vez. Las familias:
- `axial(L, D, dPata, paso, bandas)`: resistencias, diodos DO-35/DO-41, bobinas
  axiales, fusibles.
- `radial(D, H, paso, franja)`: electrolíticos, LED de 3 y 5 mm, bobinas
  radiales.
- `disco(D, e, paso)`: cerámicos.
- `to92(cara, orden)`.
- `to220(aleta, orden)`.
- `dip(n, ancho, rotulo)`: DIP-8 a DIP-40.
- `tactil6x6()`.
- `trimmer(variante)`.
- Los módulos y las placas, cada uno con su generador.

Viven en `js/parts/models3d/` y `js/parts/models2d/`, y los usan **todos** los
entornos. Un solo origen de verdad; hoy cada vista tiene los suyos.

**Paso 6 · Materiales y colores verdaderos:**
- **Resistencias**: cuerpo beige de película de carbón (o azul si son de
  película metálica, 5 bandas), con las bandas de F2.4.
- **LED**: difuso o transparente, del color de su longitud de onda.
- **Diodos**: vidrio naranja con banda negra (DO-35), o negro con banda gris
  (DO-41).
- **Electrolíticos**: con la franja del negativo y los signos «−».
- **Integrados**: negros, con la referencia en blanco o gris y el punto o la
  muesca.
- **Metal y patas**: estañados, con un color uniforme en todo el proyecto.

**Paso 7 · Rendimiento de los modelos** (con F2.9):
- Geometrías y materiales **compartidos** entre piezas iguales.
- `InstancedMesh` para lo que se repite: los huecos de la placa, las patas y
  los rieles.
- Pocos triángulos por pieza (presupuesto en el Anexo I).
- `dispose()` al quitar una pieza.

**Hecho cuando**: `t-model-dims` en verde para **todas** las piezas de los
cuatro entornos, sus láminas en `docs/verificacion/modelos/`, cada ficha con
«2D y 3D = hoja: sí», y los generadores paramétricos usados en todos los
entornos.

### F2.3 · La propia protoboard

La placa también es una pieza, con su hoja: la BusBoard BB830 (830 puntos) y la
BB400, si breadwire dibuja la de 400.

- **Cotas**: medidas totales y paso de 2,54 mm.
- **Canal central**: 7,62 mm, para que un DIP lo cruce.
- **Rejilla**: 63 columnas numeradas cada 5 y filas a–j.
- **Rieles**: `+` y `−` con su raya roja y azul, en grupos de 5.
- **Continuidad interna**: cada columna de 5 está unida por dentro; los
  rieles, a lo largo, y **si están partidos por la mitad, decir cuál dibuja
  breadwire**.

Lo comprueba `t-model-dims` contra su fixture, junto con la numeración y la
continuidad interna que usa el Traductor (`railNodeId`, una placa por módulo).

### F2.4 · Rotulado de los valores

- **Resistencias**: el código de colores de **IEC 60062** para todos los valores
  de las series E12 y E24 de 1 Ω a 10 MΩ:
  - 4 bandas para ±5 %, y 5 bandas para ±1 % (E96).
  - Multiplicador oro (×0,1) y plata (×0,01) para valores por debajo de 10 Ω.
  - La banda de tolerancia separada de las demás.
  - `tests/color-code.test.js` comprueba los 2 × 145 valores en las dos
    direcciones (valor → bandas → valor).
- **Condensadores cerámicos**: el código de 3 cifras (`104` = 100 nF), si se
  rotula.
- **Integrados**: la referencia impresa.

### F2.5 · El algoritmo de traducción

| # | Qué | Cómo | Hecho cuando |
| --- | --- | --- | --- |
| **F2.5a** | **Invariantes físicos** | `tests/helpers/physical-check.js` ya comprueba huecos repetidos, cortos y patas partidas. Añade cinco reglas (detalle debajo de la tabla) | `physical-check` con todas las reglas; los casos de `translator-golden` y de `translator-circuits.json` las cumplen |
| **F2.5b** | **Fuzzing** (`tests/translator-fuzz.test.js`) | Generador con semilla fija de **1 000 circuitos aleatorios eléctricamente válidos** (2–40 piezas de la paleta, redes conexas, sin cortos de fuente). Cada uno: traducir, `verifyTranslation` y `physical-check`. Cada fallo se congela como caso nuevo en `translator-circuits.json`, con su semilla | 1 000/1 000, o cada fallo arreglado y congelado |
| **F2.5c** | **Determinismo** | El mismo esquema da **exactamente** el mismo montaje: dos veces seguidas, en el Worker y en línea, y en 2D y 3D. Mover una pieza del esquema sin cambiar sus redes no cambia el montaje | Prueba nueva; 0 diferencias |
| **F2.5d** | **Calidad del montaje** | Métricas por caso (cables, longitud total, rodeo máximo, cruces, puentes que pasan sobre piezas), congeladas con `tools/make-translator-golden.cjs`. Ninguna puede empeorar. Si «Más fácil de montar» da más cables que el modo normal, se averigua por qué | Tabla de métricas en `ESTADO.md`; ninguna regresión |
| **F2.5e** | **Rendimiento** | Tiempo de traducir 5, 20, 40 y 80 piezas, y del mando de densidad (el que hace tardar 14 min a `modules.test.js`). Perfil con `--cpu-prof` y la guía de F7.5. Presupuesto: < 300 ms para 20 piezas y < 2 s para 80 | Presupuestos cumplidos |
| **F2.5f** | **`translator.js` línea a línea** | 2 981 líneas, script clásico. Revisión completa con el Anexo I. No se toca su lógica sin F2.5a–c en verde antes y después. Se parte en `js/translator/*.js` (E-06, plan viejo 7.1) **si la revisión lo pide**, con una envoltura que siga exponiendo lo mismo en `window` | Su fila en `revision-codigo.md`; cobertura ≥ 95 % |

**Detalle de F2.5a · las cinco reglas nuevas**

1. Cada red del esquema es **un** conjunto conexo en la placa (tiras, rieles y
   puentes), y **ninguna** se fusiona con otra.
2. Los DIP, siempre sobre el canal.
3. La orientación física coincide con el esquema: ánodo y cátodo, `+` y `−`,
   E/B/C y pata 1.
4. Los rieles `+` y `−` nunca quedan unidos por la colocación; con varias
   placas, cada una tiene los suyos.
5. Ninguna pata queda fuera de la placa ni en un hueco que no existe.

### F2.6 · Cada botón del Traductor, y deshacer de verdad

Con F1.1, y comprobando **el resultado**, no sólo que algo cambie:

- **Esquema**: Deshacer, Rehacer, Seleccionar (`V`), Cable (`W`), Rotar (`R`),
  Borrar (`Supr`), Fijar, Archivo, Limpiar todo, el buscador de la paleta,
  cada categoría y cada pieza.
- **2D**: Placa (tamaño, módulos, rieles), Montaje (compacto ↔ espaciado),
  «Más fácil de montar», Guía de montaje, Sólo conexiones, Recolocar fuentes y
  Fijar.
- **3D**: lo mismo del 2D, más Corriente, Editar, vista y captura PNG.
- **Menús contextuales** del 2D y del 3D.
- **Atajos** (`t-atajos`) y **zoom**.
- **Exportar**: SPICE, KiCad, Wokwi, PDF, PNG, SVG y `.breadwire.json`.
- **Listas**: materiales y compra (CSV).
- **Revisión eléctrica**, **versiones** y **compartir por URL**.

**Deshacer y rehacer**: cada acción que cambia el esquema se puede deshacer, y
tras deshacerlo todo el esquema queda **idéntico** al de partida. La prueba
encadena 200 acciones aleatorias y las deshace (`history.js`).

### F2.7 · Revisión eléctrica (ERC) de nivel profesional

| # | Qué | Hecho cuando |
| --- | --- | --- |
| **F2.7a** | Cada una de las **18 reglas** de `js/design/erc.js` con su id en `REGLAS-ELECTRONICA.md`, **su umbral sacado de la hoja** (F2.1.5, no inventado) y su caso positivo y negativo | 18 reglas con cita y umbral de la hoja |
| **F2.7b** | **ERC por tipo de pata**, como KiCad (detalle debajo de la tabla) | La matriz, sus pruebas y la pantalla de configuración |
| **F2.7c** | **Reglas que faltan** (detalle debajo de la tabla) | Cada regla con caso positivo y negativo y su cita |
| **F2.7d** | Cada aviso del ERC **señala** las piezas y la red en el esquema y en la placa, dice **por qué** y propone **cómo arreglarlo** («Pon una resistencia de al menos 330 Ω en serie con D1»), en 3 idiomas | Sonda que pulsa cada aviso y comprueba el resaltado |

**Detalle de F2.7b · la matriz de tipos de pata**

Con el tipo de cada pata (F2.1.4), una matriz de conflictos editable en la
tuerca y con valores por defecto razonables. Tiene que detectar:
- Dos salidas en la misma red.
- Una entrada de alimentación sin nada que la alimente (por ejemplo, un
  integrado sin VCC).
- Una entrada al aire.
- Un colector abierto sin resistencia de pull-up.
- Una pata «sin conexión» conectada a algo.
- Dos salidas de alimentación distintas unidas.

**Detalle de F2.7c · las reglas que faltan**

- **LED**: sin resistencia, **calculando** la corriente con la fuente real.
- **Resistencia**: que se pasa de su potencia (P = I²R con lo que mide el
  solver). El motor ya lo hace desde el 29 oct (2.3 del plan viejo), pero
  **sin pantalla**: se pone en el panel de revisión con «Simular este
  circuito» (F2.14).
- **Regulador**: un 7805 sin sus condensadores, o con Vin < Vout + la caída.
- **Zener**: sin resistencia.
- **Transistor**: la base sin resistencia; un BJT con Vce por encima del
  máximo.
- **Electrolítico**: al revés.
- **Operacional o comparador**: una entrada al aire o la alimentación al revés.
- **Transformador**: con el primario fuera de rango.
- **Fusible**: uno que salta con la corriente de régimen.
- **Motor y zumbador**: sin diodo de protección, si la hoja lo pide.

### F2.8 · Materiales y guía de montaje

| # | Qué | Hecho cuando |
| --- | --- | --- |
| **F2.8a** | **Guía de montaje** (pasos en lenguaje llano y PDF): los pasos llevan a **este** montaje y en un orden que un alumno puede seguir (alimentación, piezas, puentes), sin pasos repetidos ni patas olvidadas, con el dibujo de cada paso | Prueba que reconstruye el montaje siguiendo sólo los pasos y lo compara con la traducción |
| **F2.8b** | **Lista de materiales**: cantidades, valores de las series IEC 60063 (lo que se salga de serie, avisado), CSV genérico y de montaje (Comment, Designator, Footprint) con las huellas de F2.1.7; la lista de la compra con la referencia de la pieza de referencia | Prueba con los ejemplos y las plantillas |

### F2.9 · Las vistas 2D y 3D

- **Paridad 2D–3D**: misma pieza, mismo hueco, mismo color de cable y misma
  orientación en todos los casos congelados. `t-3d-parity` dice «REVISAR» por
  2 px cian desde el 24 oct: encontrar qué pinta esos 2 px y dejarla en verde
  limpio.
- **Rendimiento del 3D**:
  - **Pintar sólo cuando cambia algo** (render a demanda, no un bucle
    continuo).
  - `InstancedMesh` para los huecos y las patas (F2.2, paso 7).
  - Relación de píxeles limitada a 2.
  - Sombras de tamaño razonable.
  - ≥ 50 FPS al girar con 40 piezas en un portátil medio (medido con
    `performance.now` dentro de `requestAnimationFrame`).
- **Memoria estable** al cambiar 20 veces de montaje (`renderer.info.memory`:
  geometrías y texturas no crecen).
- **El JS en línea de `protoboard3d.html`** (≈ 3 400 líneas) pasa a
  `js/protoboard3d/*.js` (plan viejo 3.4), con three.js pedido después del
  primer pintado.
- **Los duplicados** con `js/protoboard/` (plan viejo 1.10, `dup-report`:
  `updateZoomLabel` y 14 funciones más), resueltos.

### F2.10–F2.15

| # | Qué | Hecho cuando |
| --- | --- | --- |
| **F2.10** | **Exportaciones válidas de verdad** (detalle debajo de la tabla) | Una prueba por formato con todos los casos congelados |
| **F2.11** | **Formato de proyecto**: `formato/proyecto.schema.json` contra cada `.breadwire.json` que escribe breadwire (Traductor, Digital, Simulador, Análisis, ejemplos, plantillas); ida y vuelta sin pérdida; migraciones de versiones viejas probadas (`t-migrate`) | `schema-lite` en verde para todos |
| **F2.12** | **Sin fugas**: en `js/editor` y `js/protoboard`, ningún escuchador ni temporizador sobrevive a cambiar de vista 50 veces (contados por CDP con `getEventListeners`, más `performance.memory`) | Memoria estable (±5 %) |
| **F2.13** | **«Verlo en 3D»** (D-13, IF-06): tras traducir, botón que lleva al 3D y hace una vuelta de cámara de 2–3 s; una vez por sesión, desactivable en la tuerca y sin movimiento con `prefers-reduced-motion` | Sonda en verde |
| **F2.14** | **«Simular este circuito»** (D-8, N-03), con `netlistToSim()` (`js/analog/convert.js`, 15 pruebas). Lo que no tiene equivalente se **enseña**: la lista de piezas que el Simulador aún no tiene (F4.6). Y lo que mide el solver vuelve al panel de revisión del Traductor (`I_OVER`, `P_OVER`, F2.7c) | El botón abre `simulador.html` con el mismo circuito midiendo igual; la revisión enseña las corrientes |
| **F2.15** | **Funciones de programa profesional** (detalle debajo de la tabla) | Una sonda por cada función |

**Detalle de F2.10 · cómo se valida cada formato**

- **`.cir`**: un parser SPICE propio (`tests/helpers/spice-parse.js`) comprueba
  que cada línea de elemento es válida, que los nodos son coherentes, que están
  los `.model` y que acaba en `.end`. Además, **se simula con ngspice** (§1.5)
  y se compara con el Simulador de breadwire.
- **`.net` de KiCad**: con un parser de S-expresiones, y las huellas existen
  en las librerías oficiales.
- **`diagram.json` de Wokwi**: contra su esquema.
- **PDF, PNG y SVG**: número de páginas, texto y tamaño.

**Detalle de F2.15 · las funciones que faltan para ser profesional**

- **(a) Anotación automática**: R1, R2…; renumerar por posición.
- **(b) Etiquetas de red y símbolos de alimentación**: VCC, +5V, GND. Dos
  etiquetas iguales son la misma red, sin cable.
- **(c) Resaltar una red** al pasar el ratón o al pulsarla, en el esquema y en
  la placa a la vez.
- **(d) Buscar** una pieza o una red por su nombre.
- **(e) Cajetín e impresión**: impresión a PDF en A4 y A3 con cajetín (título,
  autor, fecha, revisión, hoja n de m) y referencias de rejilla en el borde.
- **(f) Rejilla y ajuste** configurables.
- **(g) Copiar, pegar y alinear** (de F1.14).

**Puerta de la fase 2**: §0.4, más `parts-datasheet`, `t-model-dims` y
`translator-fuzz`; `t-3d-parity` limpia; las 34 fichas con todos los «sí»; y
cobertura de `translator.js` ≥ 95 %. Publica.

---

<a id="f3"></a>
## Fase 3 · Electrónica digital: 119 integrados, álgebra, Arduino, cronograma

Página: `digital.html`. Código:
- `js/digital/` (27 módulos, ≈ 22 700 líneas; `app.js` sólo tiene ≈ 6 200).
- `js/digital/lab/` (11 módulos, ≈ 5 600 líneas): el catálogo de 119
  integrados y la PLA, y `engine.js`.
- `js/digital/arduino/` (10 módulos, ≈ 4 800 líneas): compilador, micro, IDE,
  Blockly y placas.

| # | Qué | Cómo | Hecho cuando |
| --- | --- | --- | --- |
| **F3.1** | **Los 119 integrados contra su hoja** | Ver el detalle debajo de la tabla | 119/119 con fixture y tabla de funciones en verde |
| **F3.2** | **Los integrados en 2D y 3D contra JEDEC y su hoja** (método de F2.2) | DIP de 14, 16, 20 y 24 patas con las cotas de MS-001, la muesca y el punto de la pata 1, **la referencia impresa** en la cara de arriba, cruzando el canal. En el 2D, la vista superior con la muesca a la izquierda y la pata 1 abajo a la izquierda, numeración antihoraria (como en la hoja) | `t-model-dims` para los 119 |
| **F3.3** | **Símbolos de puertas e integrados** | Formas distintivas de IEEE 91 (§1.4) para NOT, AND, OR, NAND, NOR, XOR y XNOR de 2 a 4 entradas. Los integrados, como rectángulo con las patas numeradas como la hoja. Los mismos en el esquemático, el 2D, el 3D y el SVG, PNG y PDF exportados (`chip-symbols.test.js`, `t-digital-symbols`) | Prueba de igualdad entre las cuatro salidas |
| **F3.4** | **Álgebra correcta** | QM + Petrick: hoy, exhaustivo hasta 4 variables (`logic-proof.test.js`). Se amplía a 5 y 6 variables con 2 000 funciones aleatorias (semilla fija) **con indiferencias**. Se comprueba por fuerza bruta que SOP, POS, sólo-NAND y sólo-NOR equivalen a la tabla, y que la SOP es **mínima** (contra Petrick exhaustivo en 4 variables). Un intérprete de expresiones probado con 200 casos (precedencia, `'`, `¬`, `!`, `·`, `+`, `⊕`, paréntesis). QM de 5–6 variables en un Worker si pasa de 100 ms | Todo en verde |
| **F3.5** | **Tabla ↔ circuito ↔ placa** | La cadena entera (tabla → puertas → integrados reales → placa → simulación) da **la misma tabla**, con 300 tablas aleatorias de 2–5 entradas y 1–3 salidas. «Tabla desde el circuito», al revés | 300/300 |
| **F3.6** | **El laboratorio: reglas eléctricas con cita** | Ver el detalle debajo de la tabla | Cada regla con su prueba |
| **F3.7** | **Biblioteca del esquemático, subcircuitos y VHDL** | Cada componente de `js/digital/lib.js` (buses de 1–32 bits, plexores, aritmética, memoria, biestables, contadores, RAM/ROM y E/S; `docs/BIBLIOTECA-DIGITAL.md`) con prueba de comportamiento contra su definición del libro (cat. 30). Subcircuitos anidados en 3 niveles, con ida y vuelta por JSON. Hojas múltiples. Editor de apariencia. **VHDL**: cada `.vhd` exportado se analiza con un parser propio y **se compila y simula con GHDL** (§0.2.5) contra la tabla | Todo con prueba |
| **F3.8** | **Arduino: el lenguaje** | Ver el detalle debajo de la tabla | Cada fila de `ARDUINO-COMPAT.md` enlaza su prueba |
| **F3.9** | **Arduino: placas, piezas y librerías** | Ver el detalle debajo de la tabla | Cada placa y cada pieza con fixture, prueba de comportamiento y `t-model-dims` |
| **F3.10** | **Blockly, depurador, trazador y monitor serie** | Los bloques generan **el mismo C++** que se escribiría a mano, y compila (`blocks.test.js`). Pausa, paso a paso, puntos de ruptura y variables globales (`t-debug`). El trazador serie. El monitor serie **con entrada**: el alumno escribe y el sketch lo lee con `Serial.read`/`available` | Todo en verde |
| **F3.11** | **Cronograma / analizador lógico** (nuevo, de programa profesional) | Una pestaña o panel que dibuja las señales elegidas (entradas, salidas, reloj y patas del Arduino) **en el tiempo**, con cursores, medida de periodo y de frecuencia, disparo por flanco y exportación a CSV y VCD (el formato que abren GTKWave y los analizadores). Es lo que enseña de verdad un circuito secuencial | Sonda con un contador 74161 que comprueba la secuencia en el cronograma |
| **F3.12** | **Retardos de la hoja** (opcional, desactivado por defecto) | Un modo que usa el tpd típico de cada integrado (de su fixture) para ver azares y carreras. Se comprueba con un circuito de azar clásico del libro (cat. 30) | Prueba con el caso del libro |
| **F3.13** | **Cada botón del entorno** | Con F1.1: las cinco pestañas; la barra de cada una; los menús Archivo, Edición, Proyecto, Simular y Ayuda **entrada por entrada** (`t-menu-all`, `t-menu-parity`); el selector de integrados con buscador; «Generar circuito»; «Tabla desde el circuito»; CSV; Guardar y Abrir; Deshacer y Rehacer; Fijar; la barra del reto | 0 entradas sin efecto |
| **F3.14** | **Motor por eventos** (optimización) | `lab/engine.js` y la simulación del esquemático: reevaluar **sólo** las puertas cuyas entradas cambiaron (cola de eventos), valores de red en arrays tipados, y en pantalla sólo lo que cambió. Presupuesto: un contador de 8 integrados a 1 kHz de reloj virtual sin bajar de 50 FPS | Cifras antes y después en `ESTADO.md` |
| **F3.15** | **El código** | `js/digital/app.js` se parte por responsabilidad (tabla, esquemático, laboratorio, menús, persistencia) **sin cambiar comportamiento**: todas las pruebas de la fase en verde antes y después. Revisión con el Anexo I de todo `js/digital/` | `app.js` < 1 500 líneas; todo `js/digital/` en `revision-codigo.md`; cobertura ≥ 85 % (≥ 95 % en los motores) |

**Detalle de F3.1 · cada integrado contra su hoja**

Para cada chip de `catalog.js` y `catalog-more.js`, su hoja del fabricante: TI
primero (`SN74LSxx`, `SN74HCxx`); si TI no lo fabrica, onsemi o Nexperia. En
`tests/fixtures/hojas/74xx/<chip>.json` (Anexo J):
- El patillaje completo, con VCC y GND.
- El tipo de salida: tótem, colector abierto o tres estados.
- La **tabla de funciones** de la hoja.
- Los tiempos típicos (tpd).
- En los secuenciales: el flanco activo, las entradas asíncronas (clear y
  preset) **con su prioridad** y la secuencia de cuenta.

`tests/catalog-datasheet.test.js` (nueva) compara las patas y **simula la tabla
de funciones entera** contra `engine.js`.

Incluye D-17: el **7477**, hoy «sin verificar», se verifica con la hoja o queda
marcado con el motivo citado.

**Detalle de F3.6 · las reglas del laboratorio**

Cada regla con su cita (§1.1, cat. 30, y las hojas) y su prueba:
- En TTL LS, una entrada al aire es un 1, y el ERC avisa.
- Dos salidas unidas son un conflicto (con la matriz de F2.7b).
- Fan-out ≤ 10 en LS.
- VCC y GND de cada chip son obligatorias: sin ellas el chip no funciona, y
  se dice.
- Reloj: frecuencias y flancos.
- Interruptores con rebote opcional.
- Displays de 7 segmentos de ánodo común y de cátodo común, con su patillaje.
- Cada LED con su resistencia.

Las sondas de la zona: `t-lab-drives`, `t-lab-save`, `t-lib-wiring`, `t-pla`,
`t-bus`, `t-clock` y `t-display*`.

**Detalle de F3.8 · el lenguaje de Arduino**

Contra la referencia oficial (docs.arduino.cc/language-reference), cada
función de `docs/ARDUINO-COMPAT.md` con su prueba de comportamiento:
- **Tipos del ATmega328P**: `int` de 16 bits con desbordamiento real, `long`
  de 32 y `float` de 32.
- **Tiempo**: `millis`, `micros` y `delay` sobre el reloj virtual.
- **E/S digital**: `digitalWrite`, `digitalRead` y `pinMode`, con
  `INPUT_PULLUP`.
- **E/S analógica**: `analogRead` de 10 bits en el Uno y de 12 en el ESP32;
  `analogWrite` sólo en las patas PWM de cada placa (Uno: 3, 5, 6, 9, 10 y 11).
- **Otras**: `tone`, `attachInterrupt` en las patas que permite cada placa,
  `Serial`, `map`, `constrain`, `random` y `bitRead`.

Lo que no esté soportado da un **error con su línea**, nunca un fallo
silencioso.

**Detalle de F3.9 · placas, piezas y librerías**

- **Placas**: Uno, ESP32 y Pico, dibujados y mapeados según su documentación
  oficial: patas, `LED_BUILTIN`, PWM, ADC, y aviso de 3,3 V frente a 5 V.
  **Sus modelos 2D y 3D**, con las cotas oficiales (F2.2). En el Uno, los
  cabezales en las coordenadas del diseño de referencia, **con el hueco de
  0,16 in entre D7 y D8**.
- **Las 7 piezas, con su hoja**:
  - SG90: pulso de 544–2 400 µs.
  - HC-SR04: 58 µs/cm.
  - Potenciómetro y LDR: con su curva.
  - DHT11: 0–50 °C y 20–90 %.
  - LCD HD44780: 40 columnas en memoria.
  - WS2812: orden GRB.
- **Sus librerías**, contra su documentación oficial: Servo, DHT de Adafruit,
  LiquidCrystal_I2C y Adafruit_NeoPixel.

**Puerta de la fase 3**: §0.4, más `catalog-datasheet` 119/119, `t-model-dims`
de los integrados, F3.4 y F3.5, y el cronograma (F3.11). Publica.

---

<a id="f4"></a>
## Fase 4 · Simulador: botones, exactitud contra SPICE, optimización, lo que falta

Página: `simulador.html`. Código: `js/sim/` (17 módulos, ≈ 5 000 líneas).
**Aquí falta mucho trabajo**: esta fase deja impecables los botones, la
exactitud y el código, y añade en orden lo que falta.

| # | Qué | Cómo | Hecho cuando |
| --- | --- | --- | --- |
| **F4.1** | **Cada botón** | Ver el detalle debajo de la tabla | F1.1 en verde aquí; `t-sim-buttons`, `t-scope`, `t-gizmo`, `t-555`, `t-ficha` y `t-brillo` |
| **F4.2** | **Correcto contra los libros** | Cada ejemplo y cada pieza con su caso analítico citado (lista debajo de la tabla). Tolerancia ≤ 1 % frente a la fórmula, salvo donde la fórmula aproxima (citado) | `transient.test.js` y familia, con el id de regla en cada caso |
| **F4.3** | **Exactitud contra SPICE** (§1.5) | Un banco de **50 circuitos** (`tests/fixtures/spice/*.cir`): los ejemplos, las plantillas y casos que cubren cada pieza. Se simulan en ngspice (punto de trabajo y transitorio) y en breadwire. `tests/spice-golden.test.js` compara tensiones de nodo y corrientes: ≤ 0,5 % en CC, y en transitorio ≤ 1 % de la escala en cada muestra común. Las salidas de ngspice se congelan como `*.ref.json` para que la prueba no necesite ngspice; `tools/spice-ref.cjs` las regenera | 50/50 o cada diferencia explicada con el libro |
| **F4.4** | **Instrumentos como los de verdad** | Ver el detalle debajo de la tabla | Una prueba por instrumento |
| **F4.5** | **El motor: robusto y rápido** | Ver el detalle debajo de la tabla. Presupuestos: 200 nodos en CC < 30 ms; transitorio de 1 000 pasos de 50 nodos < 200 ms; la página fluida (≥ 50 FPS) con la corriente animada | Cifras antes y después en `ESTADO.md`; presupuestos cumplidos; F4.3 sigue en verde |
| **F4.6** | **Las piezas que faltan, en orden** | Ver la lista debajo de la tabla. Cada una con símbolo IEEE 315, hoja, **parámetros del modelo del fabricante citados**, prueba analítica, entrada en el banco de ngspice (F4.3), modelo 2D/3D (F2.2) y plantilla (F6) | Cada pieza añadida cumple §2 |
| **F4.7** | **Análisis nuevos** | Barrido de CC (una fuente de mínimo a máximo, con la curva); barrido paramétrico (el mismo análisis para varios valores de una pieza, con las curvas superpuestas); barrido en frecuencia de pequeña señal (Bode) del circuito linealizado; todos con la gráfica, cursores y exportación a CSV. Validados contra ngspice (`.dc`, `.step`, `.ac`) | Cada análisis con su caso en el banco de F4.3 |
| **F4.8** | **Store y formato** | `store.js` (la trampa de los dos filtros, por tipo y por campo: una prueba por tipo, nuevos incluidos); `.breadwire.json` del Simulador con el esquema de `formato/` (hoy sólo lo usan el Traductor y el Digital: unificar); compartir por URL; versiones | Ida y vuelta sin pérdida para todas las piezas |
| **F4.9** | **Vistas 2D y 3D del Simulador** | Las piezas del Simulador en 2D y 3D salen de los generadores de F2.2: mismas cotas y mismas marcas que en el Traductor. La corriente animada, proporcional y en el sentido convencional | `t-model-dims` también aquí |
| **F4.10** | **El código** | Revisión con el Anexo I de todo `js/sim/`; `app.js` partido si pasa de 1 500 líneas; sin fugas al cambiar de vista; cobertura ≥ 95 % en `solver.js` y `transient.js` | Todo en `revision-codigo.md` |
| **F4.11** | **Insertar en otras webs** (D-12, T5) | `simulador.html?embed=1` y `circuitos.html?embed=1` se dejan enmarcar: `frame-ancestors` y `X-Frame-Options` sólo para esas dos rutas en `vercel.json`. No tocan el almacén del visitante. Página de prueba local con el `<iframe>` | `t-csp` con el caso nuevo |

**Detalle de F4.1 · los botones del Simulador**

- **Vistas**: Esquemático, 2D y 3D.
- **Barra**: Seleccionar, Cable, Rotar, Borrar, Limpiar, Medidas, Corriente,
  Simular, Osciloscopio, Ejemplo e Insertar.
- **La paleta** entera.
- **El panel de cada pieza**: cada campo con sus unidades y sus límites (con
  `js/units.js`).
- **Los nodos.**
- **El polímetro**: V, A y Ω, en serie y en paralelo.
- **El generador**: seno, cuadrada y triangular; amplitud, frecuencia y offset.
- **El osciloscopio**: 2 canales, V/div, tiempo/div, disparo y medidas (Vpp,
  media, frecuencia).

**Detalle de F4.2 · los casos analíticos**

- Divisor y serie/paralelo.
- LED: Shockley, con Is y n del modelo.
- Diodo.
- Carga RC: τ, y el 63,2 % en τ.
- RL.
- Filtro RC en fc: −3 dB y −45°.
- Rectificador de media onda: el pico menos Vf, y el rizado con C.
- 555 astable: f = 1,44/((R1+2R2)C) y su ciclo de trabajo.
- 555 monoestable: T = 1,1RC.

**Detalle de F4.4 · los instrumentos**

- **Polímetro**: ideal (V: ∞ Ω; A: 0 Ω) o realista, con la resistencia
  interna de un polímetro común según su hoja.
- **Osciloscopio**:
  - Disparo por flanco y nivel, y acoplamiento CC o CA.
  - **Cursores** de tiempo y de tensión, con ΔT, 1/ΔT y ΔV.
  - **Medidas automáticas**: Vpp, Vrms, media, f, periodo, ciclo de trabajo,
    subida y bajada.
  - **FFT** (espectro) de un canal.
  - Exportar la forma de onda a CSV.
- **Generador**: con offset y ciclo de trabajo.

Todo coherente con §1.1, cat. 50.

**Detalle de F4.5 · el motor**

Perfila `solver.js` y `transient.js` con circuitos de 10, 50 y 200 nodos (guía
en F7.5) y:
- **(a)** Factoriza una vez lo que no cambia (ya se hace) y **reutiliza la
  estructura simbólica**.
- **(b)** Matriz dispersa (CSR) por encima de 30 incógnitas.
- **(c)** Paso de tiempo **adaptativo**, con control del error de truncamiento
  local, y paso en los flancos de las fuentes.
- **(d)** Newton con limitación de paso para los diodos (la trampa de
  Shockley de `AGENTS.md`).
- **(e)** Si no converge: **gmin stepping** y **source stepping**, como SPICE,
  y un mensaje claro que señale dónde.
- **(f)** No repintar el lienzo entero en cada paso.

**Detalle de F4.6 · las piezas que faltan, por orden**

1. Transistor NPN y PNP: Ebers-Moll o Gummel-Poon con los parámetros SPICE de
   onsemi del 2N2222A y el 2N2907A.
2. Zener.
3. Potenciómetro.
4. Operacional: ideal, y con saturación a los raíles (el LM358 de TI).
5. Comparador LM311.
6. Pulsador, con rebote opcional.
7. Transformador ideal (relación de espiras).
8. Puente rectificador y regulador 7805.
9. LDR y termistor, con su curva.
10. Zumbador y motor, como cargas.
11. MOSFET (2N7000), si cabe.

Las que ya existen en el Traductor reutilizan su ficha (F2.1).

**Puerta de la fase 4**: §0.4, más F4.2 con citas, F4.3 50/50 y los
presupuestos de F4.5. Publica.

---

<a id="f5"></a>
## Fase 5 · Análisis de circuitos: el simulador de fasores e impedancias

Página: `circuitos.html`. Código: `js/circuitos/` (6 módulos, ≈ 1 800 líneas:
`complex.js`, `analysis.js`, `calc.js`, `examples.js`, `store.js` y `app.js`).
Hoy resuelve CC y CA con fasores, Thévenin, potencia compleja y Bode, con 10
tipos de pieza.

**La idea**: un simulador en el que sea **muy fácil** montar y resolver un
circuito de **cualquier tamaño** con impedancias y fasores, **con la lógica
real** de la teoría de circuitos (la de los libros de las categorías 10–13), y
que además **enseñe** cómo se resuelve. Es el entorno que más tiene que crecer,
y esta fase lo define entero.

### F5.1 · Las reglas: este entorno se basa sólo en ellas

Sólo las de `REGLAS-ELECTRONICA.md` §CC y §CA, cada una con su cita.

- **Fasores**: `v(t) = Vm·cos(ωt + φ)` ↔ `V = Vm∠φ` (pico) o
  `V = (Vm/√2)∠φ` (eficaz).
  - Por defecto, **eficaz**, y lo dice la pantalla: el selector «Eficaces
    (RMS)» se queda, y cada resultado dice en qué está.
  - Convención del **coseno** (Sadiku, Hayt), documentada.
- **Impedancias**: `Z_R = R`, `Z_L = jωL`, `Z_C = 1/(jωC) = −j/(ωC)`;
  `Y = 1/Z`; serie y paralelo; ω = 2πf.
- **Leyes**: KCL y KVL en fasores; Ohm fasorial, `V = Z·I`.
- **Potencia**:
  - `S = V·I*` (eficaces) = P + jQ, y `|S|`.
  - fp = cos(θv − θi), con «en atraso» o «en adelanto».
  - **Balance de Tellegen**: la S entregada suma lo mismo que la S absorbida.
    Sigue en pantalla.
- **Teoremas**:
  - Thévenin y Norton entre **dos nodos cualesquiera**.
  - Superposición, también con fuentes de **frecuencias distintas**: se suma
    en el tiempo, nunca fasores de ω distintas.
  - Máxima transferencia: `Z_L = Z_th*`.
- **Resonancia**: serie y paralelo; ω0 = 1/√(LC), Q y ancho de banda.
- **Trifásicos**:
  - Secuencia positiva y negativa; Y y Δ; equilibrados y desequilibrados.
  - Tensiones de línea y de fase: `V_L = √3·V_F∠30°` en Y.
  - Potencia trifásica.
  - Neutro con y sin impedancia, y desplazamiento del neutro.
- **Acoplamiento**: inductancia mutua `M` con la convención de puntos;
  transformador ideal (n y reflexión de impedancias `Z' = Z/n²`).

### F5.2 · El motor: análisis nodal modificado en complejos

| # | Qué | Cómo | Hecho cuando |
| --- | --- | --- | --- |
| **F5.2a** | **`js/circuitos/mna.js`** (nuevo) | Ensambla la matriz MNA compleja con *stamps*, uno por tipo de elemento (en `elements.js`, F5.3): una incógnita por nodo, más una por cada fuente de tensión, fuente dependiente con salida de tensión, inductor acoplado y transformador ideal. Resuelve con **LU con pivoteo parcial** en complejos (`complex.js`), y en dispersa (CSR) por encima de 40 incógnitas. **Detecta y explica** los circuitos imposibles (lista debajo de la tabla) y **señala las piezas implicadas** | Una prueba por cada caso imposible, con su mensaje en 3 idiomas |
| **F5.2b** | **Varias frecuencias** | Si hay fuentes de ω distintas: una resolución por frecuencia (y la de CC), con las demás anuladas (tensión → corto; corriente → abierto), y la suma **en el tiempo**. La pantalla lo dice: «Hay 2 frecuencias: los fasores se dan por frecuencia y la forma de onda total es la suma» | El caso del libro con dos frecuencias, en verde |
| **F5.2c** | **Exactitud** | Error relativo ≤ 1e-9 frente a la solución exacta en circuitos con solución cerrada. Residuo `‖A·x − b‖ / ‖b‖` < 1e-10 tras cada resolución; si no, aviso de mal condicionamiento | Prueba del residuo en todos los ejemplos |
| **F5.2d** | **Tamaño y velocidad** | Generador de redes en escalera y en malla de 10, 50, 100, 200 y 500 nodos. 200 nodos < 50 ms. Barrido de 200 frecuencias de un circuito de 50 nodos < 1 s, reutilizando la estructura simbólica | Presupuestos cumplidos |

**Detalle de F5.2a · los circuitos imposibles que se explican**

- Un nodo flotante (sin camino a tierra).
- Un lazo de fuentes de tensión.
- Un corte de fuentes de corriente.
- Una matriz singular por un valor cero (L o C = 0 a ω ≠ 0).

### F5.3 · Los elementos (cada uno con símbolo, patas, unidades, stamp y prueba)

El símbolo es el de IEEE 315 (§1.4), el mismo que en el Traductor y el
Simulador (F1.2). Cada stamp, citado.

| Elemento | Estado | Parámetros |
| --- | --- | --- |
| Resistencia | hay | R (Ω) |
| Bobina | hay | L (H); resistencia serie opcional |
| Condensador | hay | C (F) |
| Impedancia | hay | Z como `a+bj` o `m∠θ` |
| **Admitancia** | nueva | Y (S) |
| Fuente de tensión, CC y CA | hay | V; en CA, magnitud, fase y f, en eficaz o pico |
| Fuente de corriente, CC y CA | hay | lo mismo |
| **Fuentes dependientes** (VCVS, VCCS, CCVS, CCCS) | nuevas | μ, g, r y β; la variable que las controla se elige pulsando la pieza o el par de nodos (símbolo de rombo) |
| **Bobinas acopladas** | nueva | L1, L2, M (o k) y los puntos |
| **Transformador ideal** | nuevo | n = N1/N2 y los puntos |
| **Operacional ideal** | nuevo | cortocircuito virtual (V+ = V−) y corriente de entrada 0 |
| Interruptor | hay | abierto o cerrado |
| Tierra | hay | — |
| **Voltímetro, amperímetro y vatímetro ideales** | nuevos | se colocan en el circuito y leen; el vatímetro da la P media |
| **Fuente trifásica** | nueva | V de fase o de línea, secuencia, Y o Δ, y f |
| **Carga trifásica** | nueva | Z por fase, Y o Δ |

### F5.4 · Que sea **muy fácil** (la interfaz)

| # | Qué | Hecho cuando |
| --- | --- | --- |
| **F5.4a** | **Valores como se escriben en clase** (`js/units.js`, que comparten los cuatro entornos, F1.14). Ver el detalle debajo de la tabla | 300 entradas de prueba |
| **F5.4b** | **Circuitos grandes, cómodos**: seleccionar por rectángulo, copiar y pegar, duplicar, girar, alinear, mover en grupo, zoom a la selección, buscar por nombre, nombres automáticos y **etiquetas de nodo** (dos etiquetas iguales son el mismo nodo, para no tirar cables largos) | Sonda que monta por script un circuito de 60 piezas |
| **F5.4c** | **Resultados donde se miran**: al pulsar una pieza, su V, I, Z y S (rectangular y polar, eficaz, con unidades); al pulsar un nodo, su tensión y «Thévenin y Norton vistos desde aquí»; tabla de todo exportable a CSV; diagrama fasorial de lo que se elija; Bode (magnitud en dB y fase) del cociente que se elija; formas de onda en el tiempo de cualquier V o I | Cada vista con su sonda |
| **F5.4d** | **Que enseñe**: «Cómo se resuelve» explica el método paso a paso **con los números de este circuito** (detalle debajo de la tabla). Es lo que convierte breadwire en herramienta de clase | Para cada problema del banco (F5.5), la explicación coincide con la resolución del libro |
| **F5.4e** | **Calculadora compleja** (`calc.js`): operaciones con fasores, rectangular ↔ polar, paralelo (`∥`), historial; entiende lo mismo que F5.4a | 100 expresiones de prueba |
| **F5.4f** | **Rótulos de clase**: la polaridad de cada fasor (`+`/`−`) y la flecha de la corriente dibujadas en el esquema, con el sentido de referencia elegible | `t-visual` |
| **F5.4g** | **Exportar el trabajo**: el esquema, los resultados y la explicación de F5.4d a PDF; los resultados a CSV; el circuito a SPICE (`.ac`) para comprobarlo en ngspice | Una prueba por formato |

**Detalle de F5.4a · cómo se escriben los valores**

- `4k7`, `4.7k`, `10µ` y `10u`, `2m`.
- `1M` (mega) frente a `1m` (mili), bien distinguidos.
- `2+3j`, `2+j3`, `10∠30`, `10<30` y `10@30°`.
- La unidad, opcional.
- Coma o punto decimal, según el idioma.
- El campo muestra lo que ha entendido («4,7 kΩ») y rechaza lo ambiguo con un
  mensaje que lo explica.

**Detalle de F5.4d · los pasos de «Cómo se resuelve»**

1. La impedancia de cada pieza a esta ω.
2. Las ecuaciones de **nodos** o de **mallas** (a elegir), escritas.
3. La matriz.
4. La solución.
5. La comprobación del balance de potencias.

### F5.5 · El banco de problemas de los libros: la validación

Es lo que demuestra que el entorno sigue «la lógica real».

1. WB elige **al menos 60 problemas resueltos** de los libros de §1.1,
   **variados** en tamaño (de 2 a ≥ 15 elementos) y en lo que piden
   (tensiones, corrientes, potencias, Thévenin, fp, resonancia):

   | Tipo | Cuántos | De dónde |
   | --- | --- | --- |
   | CC | 20 | cat. 10–11 |
   | CA monofásica | 25 | cat. 11–12: Sadiku, Hayt, Boylestad, Edminister y Rairán |
   | Trifásicos | 10 | Bachiller-Cano-Moreno |
   | Acoplamiento y transformador | 5 | Hayt, Spinadel |

2. Por cada uno, `tests/fixtures/circuitos/libro/<id>.json` (Anexo J), con la
   **cita exacta**, el circuito (piezas, valores y nodos) y **las respuestas del
   libro** con sus cifras. **Nada del enunciado en texto.**
3. `tests/circuitos-libro.test.js` monta cada circuito con el motor y lo compara
   con el libro, con la tolerancia del redondeo del libro: si el libro da 3
   cifras significativas, ±0,5 en la última.
4. Si breadwire y el libro no coinciden:
   1. Revisa el montaje del fixture.
   2. Resuélvelo a mano.
   3. Si el error es del libro (las erratas existen), apúntalo en el fixture
      (`erratum`, con la corrección y la demostración). Nunca se cambia el
      motor para «acertar» un número mal impreso.
5. Los 8 ejemplos actuales entran en el banco con su cita.

### F5.6 · El código

`js/circuitos/` se reorganiza en:
- `complex.js`
- `units.js` (compartido, en `js/`)
- `elements.js` (los stamps)
- `mna.js`
- `analysis.js` (resultados, potencias, Thévenin y Norton)
- `sweep.js` (Bode)
- `threephase.js`
- `explain.js` (F5.4d)
- `store.js`
- `app.js` (sólo la interfaz)

Cada módulo puro, con su suite. `circuitos.test.js` (15) se conserva y crece.
Revisión con el Anexo I y cobertura ≥ 95 % en los módulos puros.

### F5.7 · La cobertura de la teoría: `planes/ANALISIS-TEMARIO.md`

Esta fase dice **cómo** se construye el entorno; el temario dice **qué temas**
tiene que tocar, uno a uno, para que «todo lo de Circuitos 2» signifique algo.
Son 168 temas en 14 bloques —138 de teoría y 30 de método— sacados de los libros
de §1.1: cada uno con lo que el alumno tiene que poder hacer, cómo se resuelve
(pieza, *stamp*, análisis o vista), qué prueba lo demuestra y en qué libro se
estudia.

No cambia nada de F5.1–F5.6: añade la capa que faltaba. Los bloques 8
(acoplamiento magnético), 9 (trifásica) y 10 (cuadripolos) son hoy **nada** en
el código, y son justo lo que separa un simulador de continua de un curso de
alterna.

`node tools/temario-check.cjs` comprueba que el temario no se queda viejo:
numeración sin saltos, cinco columnas por tema, huecos declarados en cada bloque,
totales que cuadran y **todo tema marcado «Nuevo» recogido en el §3**, que es la
lista de lo que hay que añadir a esta fase. Sin ese comando en verde, la fase 5
no está cerrada.

**Puerta de la fase 5**: §0.4, más `circuitos-libro` 60/60, los presupuestos de
F5.2d, las sondas de F5.4 y `temario-check` en verde. Publica.

---

<a id="f6"></a>
## Fase 6 · Contenidos: plantillas, retos, lecciones, paquete de clase y asistente

Hoy hay:
- **22 plantillas**: 4 digitales en `ejemplos/index.json` (ficheros
  `ejemplos/*.breadwire.json`), y en `ejemplos/entornos.json` 2 del Traductor,
  8 del Simulador y 8 de Análisis.
- **10 retos**, todos digitales (`ejemplos/retos/index.json`).
- **1 lección**, la ley de Ohm (`ejemplos/lecciones/index.json`).

Les falta trabajo.

### F6.1 · Cómo se añade cada cosa (para no perderse)

- **Traductor**: el ejemplo, en `js/editor/examples.js`, y su id en el mapa de
  `js/editor/main.js` (`{ led: loadExample, divisor: loadDivider }`, que leen
  `?ejemplo=` e `?ir=2d|3d`). Después, la entrada en `ejemplos/entornos.json`
  con su `href`.
- **Simulador**: el ejemplo, en `js/sim/examples.js` (array `EXAMPLES`, con
  `id`), y su entrada en `entornos.json` (`simulador.html?ejemplo=<id>`).
- **Análisis**: igual, en `js/circuitos/examples.js` y `entornos.json`
  (`circuitos.html?ejemplo=<id>`).
- **Digital**: un `ejemplos/<nombre>.breadwire.json` válido contra
  `formato/proyecto.schema.json`, y su entrada en `ejemplos/index.json`.
- **Retos**: en `ejemplos/retos/index.json`, con `env`, `level`, el arranque, la
  **solución de referencia** y la pista.
- **Lecciones**: en `ejemplos/lecciones/index.json` (lo leen `js/lessons.js` y
  `js/lessons-ui.js`).
- **Cada texto**, con su clave en `en` y `ja`. **Cada miniatura**, generada con
  la herramienta de capturas, en cada tema secreto.

### F6.2 · Cada plantilla, comprobada

Una plantilla está terminada cuando:
- Abre sin error en su entorno.
- El ERC da 0 errores.
- Simula.
- **Sus valores coinciden con la regla citada** (p. ej. «Divisor de tensión:
  Vout = Vin·R2/(R1+R2) = 4,5 V», Boylestad, cap. 5).
- Tiene nivel, tiempo estimado, objetivo de aprendizaje en una frase,
  miniatura al día y sus textos en `en` y `ja`.

`tests/templates-all.test.js` (nueva) abre y comprueba **todas**, con su valor
esperado; `t-templates` las recorre en la interfaz.

### F6.3 · Las que faltan

| Entorno | Nuevas | Valor esperado (con su regla) |
| --- | --- | --- |
| **Traductor** (+10) | LED con pulsador · potenciómetro como divisor · transistor NPN como interruptor de un LED · regulador 7805 con sus condensadores · puente rectificador con condensador de filtro · zener como regulador · LM358 amplificador no inversor (G = 1 + Rf/Ri) · LM311 comparador con LDR (luz nocturna) · Arduino Uno con LED en D13 y su resistencia · termistor en divisor | El montaje respeta la hoja (patillaje, polaridad, condensadores del 7805, pulsador cruzando el canal); la corriente del LED no pasa de la de su hoja; la ganancia y los umbrales, los de la fórmula |
| **Simulador** (+6, y las de F4.6 al añadir piezas) | 555 astable con LED · 555 monoestable · RL transitorio · RLC subamortiguado (con el osciloscopio) · puente de Wheatstone equilibrado · fuente de corriente con resistencia | f y ciclo del 555; τ = L/R; ωd y sobreoscilación del RLC; puente equilibrado: 0 V |
| **Análisis** (+10) | Superposición · Norton · máxima transferencia de potencia · resonancia serie · resonancia paralelo · trifásico equilibrado Y–Y · trifásico desequilibrado con neutro · transformador ideal y reflexión de impedancias · fuente dependiente · dos frecuencias (F5.2b) | Cada una con el problema resuelto del libro que la respalda (F5.5) |
| **Digital** (+8) | Contador 74161 con display de 7 segmentos · decodificador 74138 · sumador de 4 bits 7483 · comparador 7485 · multiplexor 74151 · divisor de frecuencia con biestables JK · semáforo con Arduino · servo con potenciómetro y Arduino | La tabla de funciones de la hoja (F3.1) y el comportamiento del Arduino (F3.8–F3.9), vistos en el cronograma (F3.11) |

### F6.4 · Retos en los cuatro entornos

Hoy sólo corrige el digital (`js/challenge.js`). Se hace **un corrector por
entorno**, con el mismo formato de reto (campo `env`):

- **Traductor**: «monta un LED que no se queme con una pila de 9 V». Se corrige
  con el ERC **y** con la corriente simulada (≤ If de la hoja).
- **Simulador**: «consigue 3,3 V a partir de 5 V con dos resistencias de la
  serie E12». Se mide el nodo.
- **Análisis**: «halla el equivalente de Thévenin entre A y B». El alumno
  escribe Vth y Zth y se comparan con el motor (tolerancia 1 %).
- **Digital**: los 10 de hoy, revisados, más 6 nuevos: decodificador de 3 a 8,
  contador módulo 6, detector de secuencia, comparador de 2 bits, sumador
  completo y multiplexor de 4 a 1.

Al menos **6 retos por entorno**, cada uno con su solución de referencia
comprobada por una prueba y su pista.

### F6.5 · Doce lecciones

De 1 a **12**, cada una en los entornos que toque, con 3–5 pasos y una
pregunta de comprobación por paso:

1. Ley de Ohm (existe).
2. Leyes de Kirchhoff.
3. Divisor de tensión y de corriente.
4. Serie y paralelo.
5. El condensador (RC).
6. El diodo y el LED.
7. El transistor como interruptor.
8. Lógica booleana y puertas.
9. Mapas de Karnaugh.
10. Biestables y contadores.
11. Fasores e impedancia.
12. Potencia en alterna y factor de potencia.

Cada respuesta, comprobada por una prueba y con su cita.

### F6.6 · El paquete de clase (plan viejo 2.2, N-12: «aula sin servidor»)

Tres pantallas sobre `js/classpack.js`, que ya está escrito y probado
(`classpack.test.js`, 15):
1. **Crear el paquete**: elegir retos y escribir las instrucciones.
2. **Abrirlo como alumno.**
3. **La hoja del profesor**: corrige **30 `.breadwire.json` arrastrados** y saca
   un CSV.

Sin Supabase. Una sonda por pantalla.

### F6.7 · El asistente (`api/bot.js`, `js/bot/`)

- Cada botón del panel (F1.1).
- Lo que propone el modelo **se valida siempre** (`js/bot/validate.js`) y pasa
  por el ERC antes de enseñarse.
- El banco `tools/bot-eval.mjs` con el proveedor de mentira, en 60/60.
- B-12 (plan viejo 6.2): **más tipos de proyecto**:
  - **Secuenciales**: el modelo elige `74161`, `74193`…; se valida contra
    `LAB_CHIPS` y se simula con `settle`; el esquema de la propuesta se amplía
    con estado y reloj.
  - **Sensores de Arduino**, que ya existen (N-08).
  - Cada uno con casos en el banco.
- La evaluación con modelos de verdad, en §0.8.

**Puerta de la fase 6**: §0.4, más `templates-all`, los correctores de retos
con sus soluciones, las 12 lecciones y el paquete de clase. Publica.

---

<a id="f7"></a>
## Fase 7 · El código: cada línea revisada, cubierta, tipada, optimizada y segura

### F7.1 · La revisión, fichero a fichero

Todos los ficheros de `js/`, `api/`, `translator.js`, `sw.js`, el JS en línea
de las páginas y `tools/`, en el orden del Anexo H. Cada uno se lee **entero**
con la lista del Anexo I y se registra en `docs/verificacion/revision-codigo.md`.
Cada hallazgo sigue el ritual de §0.3: prueba que lo demuestra, arreglo y
commit. Lo que ya se revisó en F2–F5 no se repite: se enlaza su fila.

### F7.2 · Cobertura de cada línea (§3.1)

Con `tools/coverage.cjs`:
- **Objetivos**: ≥ 95 % en los motores y ≥ 85 % en la interfaz.
- **Cada línea sin cubrir** acaba con prueba, borrada o justificada.
- **CSS**: las reglas que no usa ninguna página (con la cobertura de CSS de
  Chrome en todas las sondas y los 13 temas) **se borran**.

### F7.3 · Tipos (D-14)

- **`@ts-check`** en todos los módulos.
- **JSDoc** con los tipos de cada `export`.
- **`tsc` limpio**: `npx -p typescript tsc -p jsconfig.json --noEmit`, con
  `typescript` en `D:/tmp/bwtools`.
- **En el CI**: un paso nuevo en `.github/workflows/test.yml`, también con
  `npx`.

### F7.4 · Limpieza

- Las cuatro islas de `js/digital/`, con sus suites (D-9), tras comprobar con
  `audit-integrity` que nada vivo las importa.
- `upload.js`, fuera del paquete (D-10).
- `classpack.js` (que ya tiene pantalla en F6.6), `pcb/board.js` (F9.1) y
  `auth/community.js` (F9.3) se quedan en el repo, pero fuera del paquete
  publicado mientras ninguna página los cargue.
- Los 35 `export` sin uso real de `audit-integrity`: se usan o se quitan.
- Las 19 claves de idioma duplicadas heredadas: se quitan.
- Ni un `console.log` olvidado.

### F7.5 · Optimización (guía)

**Método**, siempre igual:
1. **Medir**: `--cpu-prof` en node, y en Chrome el *tracing* por CDP desde
   Playwright, o el panel Performance.
2. **Encontrar el 20 % que cuesta el 80 %.**
3. **Optimizar.**
4. **Volver a medir.**
5. **Dejar la cifra** en `ESTADO.md`.
6. **Dejar el presupuesto** en una prueba (Anexo I).

**Dónde mirar primero:**
1. **El mando de densidad del Traductor** (los 14 min de `modules.test.js`):
   memorizar por (circuito, densidad, placa); recalcular sólo lo que cambia;
   el trabajo pesado, en el Worker.
2. **El 3D**: pintar a demanda; `InstancedMesh`; geometrías y materiales
   compartidos; `dispose()`; relación de píxeles ≤ 2 (F2.9).
3. **Los diccionarios** (plan viejo 3.1): `js/i18n.js` y `js/i18n-ja.js` (≈ 450
   KB) viajan en todas las páginas. Se carga sólo el del idioma activo (`DICT.es`
   sigue siendo la identidad). Una prueba compara el conjunto de claves antes y
   después: con 2 575 claves en cada fichero, un fallo deja duplicados y gana la
   última, en silencio.
4. **Supabase sólo cuando hace falta** (plan viejo 3.3): `hasStoredSession()`
   sin crear el cliente; el SDK (218 KB) se carga al abrir la cuenta o al haber
   sesión.
5. **Carga perezosa**:
   - Blockly, sólo en la pestaña Arduino.
   - three.js, sólo en las vistas 3D.
   - El generador de PDF, sólo al exportar.
   - El asistente, sólo al abrirlo.
   - En cada caso, con `modulepreload` para lo crítico.
6. **Paquete por página** en `dist/`: con esbuild (`bundle`, `splitting` y
   `format=esm`), un fichero por página más los trozos compartidos, en lugar de
   ~200 módulos sueltos. Hay que cuidar los Workers y los `import()`. Las
   sondas `--dist` lo vigilan.
7. **El DOM**:
   - Agrupar las lecturas y las escrituras (sin *layout thrashing*).
   - `content-visibility:auto` en las secciones largas de la portada.
   - Escuchadores pasivos.
   - `resize` con retardo.
8. **Los motores**: F4.5 (Simulador), F3.14 (digital) y F5.2d (Análisis).
9. **CSS**: lo que no se usa (F7.2), menos `!important` y `theme.css` partido
   si hace falta.
10. **Imágenes**: tamaño justo, `loading="lazy"`, y `srcset` para las capturas
    de la portada.

### F7.6 · Seguridad y licencias

- **`innerHTML`**: ninguno con datos del usuario sin escapar (nombres de
  proyecto, de piezas o de subcircuitos, texto del asistente, el contenido de un
  `.breadwire.json` o de una URL compartida). Una auditoría en `audit-integrity`
  señala cada `innerHTML` con una variable, para revisarlo.
- **El compilador de Arduino genera JS**: el código del alumno **no puede salir
  de su caja**. Sin acceso a `window`, `document`, `fetch` ni `localStorage`;
  lo comprueban pruebas de intentos de escape.
- **Todo lo que entra por archivo o por URL**, validado (`schema-lite`).
- **`api/bot.js`**: tamaño de entrada, cuota y cabeceras.
- **Supabase**: las políticas RLS de `supabase/`, revisadas.
- **CSP** de `vercel.json` (`t-csp`).
- **`vendor/`**: versión fijada, sin vulnerabilidades conocidas en esa
  versión, y licencia apuntada en `vendor/LICENCIAS.md`, que también recogen
  los avisos de terceros de `condiciones.html` (F1.9).

### F7.7 · Las pruebas de las pruebas (§3.3)

- **Autotest en cada auditoría y sonda**: con `BW_SELFTEST=1`, se le cuela el
  fallo que vigila y tiene que salir en rojo.
- **Mutaciones en los motores** (`tools/mutate.cjs`): ≥ 90 % de mutantes
  cazados. Los que sobreviven piden una prueba nueva.
- **Sondas estables**: se pasan **3 veces seguidas**; una que falle a veces se
  arregla (esperas por condición, no por tiempo) antes de cerrar la fase.

### F7.8 · El CI de un programa profesional

`.github/workflows/test.yml`:
- **En cada push**: `--fast`, las auditorías, `tsc`, la cobertura (no puede
  bajar) y los presupuestos de rendimiento de los motores.
- **Cada noche**: la batería completa y **las sondas**, con Chrome en el CI:
  `npm i --no-save playwright` y `npx playwright install chromium` (sin
  `package.json`; `_pw.cjs` ya busca el paquete).
- **Si falla**, un issue automático con lo que falló.

### F7.9 · Documentación en el código

`tools/audit-docs.cjs`:
- Todo `export` con JSDoc: qué hace, parámetros, qué devuelve y ejemplo si no
  es obvio.
- Cada módulo con su cabecera, al estilo de la casa: qué es, por qué existe y
  las trampas.
- Los comentarios dicen **el porqué**; nada de código comentado.

La auditoría falla si un `export` no tiene JSDoc.

**Puerta de la fase 7**: §0.4, más `tsc` limpio, la cobertura en los objetivos,
`audit-docs`, las mutaciones ≥ 90 % y **todos** los ficheros con su fila en
`revision-codigo.md`. Publica.

---

<a id="f8"></a>
## Fase 8 · Documentación completa y la 1.0.0

| # | Qué | Hecho cuando |
| --- | --- | --- |
| **F8.1** | **Manual de usuario** en `docs/manual/` (`es` y `en`; `ja` en los capítulos de inicio). Un capítulo por entorno, más la cuenta, la tuerca (temas, idioma, fondo), los atajos y los formatos. Cada función del inventario (F0.7) explicada, con capturas generadas por herramienta (que se rehacen solas al cambiar la interfaz) | Cada fila del inventario enlaza su sección del manual |
| **F8.2** | **Ayuda dentro de la aplicación**: `ayuda.html` se genera desde el manual con `tools/make-help.cjs`; el HTML generado se commitea y `audit-integrity` comprueba que está al día. Cada panel de ayuda (`js/help.js`) y cada globo (F1.16) enlaza a su sección. Es una página pública, sin puerta, y entra en el paquete | Existe, se enlaza desde la tuerca y desde cada entorno, y está en el paquete |
| **F8.3** | **Documentación técnica** (detalle debajo de la tabla) | Todo enlazado desde `README.md` |
| **F8.4** | **Cifras y estado**: `ESTADO.md` medido entero, `CHANGELOG.md` y `knowledge.md` | Ningún número sin medir |
| **F8.5** | **La 1.0.0**: la versión en `js/digital/app.js`, en la portada (con sus claves `en` y `ja`), en `docs/PROYECTO.md` y en `ESTADO.md`. La etiqueta «beta» se quita **sólo** si están en verde todas las puertas de las fases 1–7 | La versión dice lo que es |
| **F8.6** | **La puerta final**: §0.4 entera **dos veces seguidas** sin un rojo, publicar, y todas las sondas `--dist` contra la URL publicada | Dos pasadas limpias y el sitio comprobado |
| **F8.7** | **Informe final** en `docs/verificacion/INFORME-1.0.0.md` (detalle debajo de la tabla) | Existe y `README.md` lo enlaza |

**Detalle de F8.3 · la documentación técnica**

- `README.md`.
- `AGENTS.md`, con las cifras y las trampas nuevas de este plan.
- `docs/PROYECTO.md`.
- `docs/DIAGRAMA-FLUJO.md`, con el mapa de módulos **generado** por
  `tools/imports.cjs`.
- `docs/DISENO.md` (tokens, componentes y temas).
- `docs/REGLAS-ELECTRONICA.md` y `docs/FUENTES.md`.
- `docs/FORMATO-PROYECTO.md` (con el esquema y las migraciones).
- `docs/ARDUINO-COMPAT.md` y `docs/BIBLIOTECA-DIGITAL.md`.
- `docs/CUENTA-Y-NUBE.md`.
- `docs/verificacion/*`.

**Detalle de F8.7 · qué cuenta el informe final**

- Qué se verificó, contra qué fuente y con qué prueba.
- La cobertura final.
- Las mutaciones.
- Los presupuestos.
- Lo que quedó bloqueado (§0.5), con el porqué.
- La lista de §0.8.

---

<a id="f9"></a>
## Fase 9 · Después de la 1.0: lo grande, ya especificado

No entra en la 1.0, pero queda **especificado** para que no se pierda. Se
empieza sólo con la 1.0 publicada, en este orden, y con las mismas reglas
(§0–§3).

| # | Qué | Especificación mínima | Hecho cuando |
| --- | --- | --- | --- |
| **F9.1** | **PCB de una cara** (R5) | Sobre `js/pcb/board.js` (huellas THT, rejilla, ratsnest, cruces = puentes, vista SVG; `pcb-board.test.js` 12): enrutador (el A* de `translator.js` sobre 1,27 mm), DRC (anchura y separación de pista, anillo), contorno, **Gerber RS-274X** y **Excellon**, validados con un visor Gerber libre | Una PCB del ejemplo LED que abre bien en un visor y pasa el DRC |
| **F9.2** | **Foto del montaje real** (N-02) | Comparar la foto de una protoboard con la traducción («el cable rojo de la fila 12 debería ir a la 14»). Primero un prototipo que sólo detecte la rejilla y los LED | Prototipo con 20 fotos de prueba |
| **F9.3** | **Galería pública con moderación y clases** (T1 y T4; necesitan D-1) | Galería sobre `is_public` con denuncias; clases profesor/alumno con `0002` y `js/auth/community.js` | Con la migración aplicada |
| **F9.4** | **Editor de piezas y biblioteca de la comunidad** (N-16) | Crear una pieza nueva (símbolo, patas con tipo, huella paramétrica de F2.2, modelo SPICE) y compartirla con moderación | — |
| **F9.5** | **Importar**: SPICE (`.cir` → circuito colocado automáticamente), netlist de KiCad y LTspice (`.asc`) | Cada formato con 10 ficheros de prueba | — |
| **F9.6** | **Tolerancias y Monte Carlo** en el Simulador | Barrido estadístico con la tolerancia de cada pieza, validado con `.mc` de ngspice | — |
| **F9.7** | **Colaboración en tiempo real** (N-14) | Supabase Realtime; sólo si los usuarios lo piden | — |
| **F9.8** | **Tensión por red en el digital** (D-18) | Para avisar de 5 V en una pata de 3,3 V: un modelo de tensión, no sólo 1 y 0 | — |
| **F9.9** | **El asistente sin conexión** (B-10) | WebLLM en `vendor/web-llm/`, con versión fijada; modelo de 3–4 B q4 con la gramática JSON del esquema; descarga bajo demanda avisando del tamaño; sólo con `navigator.gpu` | — |

---

<a id="anexos"></a>
## Anexos

### Anexo A · Inventario de piezas, con la pieza real de referencia propuesta

F2.1 confirma cada referencia con su hoja o la cambia, y lo apunta en
`docs/FUENTES.md`.

**A.1 · Traductor** (34, en `js/editor/components.js`)

| Tipo | Pieza de referencia propuesta | Hoja de |
| --- | --- | --- |
| `battery` | pila de 9 V (6LR61) con broche | fabricante de la pila |
| `vsource`, `isource`, `vsource_ac`, `isource_ac` | fuentes ideales | — (símbolo IEEE 315) |
| `gnd` | tierra | — |
| `resistor` | película de carbón ¼ W, axial | Yageo CFR-25 |
| `potentiometer` | 10 kΩ, patas 1-W-3 | Bourns (PTV09 o 3386) |
| `pushbutton` | táctil de 6×6 mm, 4 patas | Omron B3F |
| `switch` | deslizante (SPDT o SPST: decidir y dibujar lo que se decida) | C&K OS102011MS2Q |
| `diode` | 1N4148 (DO-35) o 1N4007 (DO-41): decidir | Vishay / onsemi |
| `led` | 5 mm, por color | Kingbright L-53 |
| `zener` | 1N4733A (5,1 V) | Vishay / onsemi |
| `photodiode` | BPW34 | Vishay |
| `npn`, `transistor` | 2N2222A o BC547 (decidir; TO-92) | onsemi |
| `pnp` | 2N2907A o BC557 | onsemi |
| `capacitor` | cerámico de disco | Vishay / Murata |
| `capacitor_el` | electrolítico radial | Nichicon / Panasonic |
| `inductor` | bobina axial | Bourns |
| `fuse` | fusible de vidrio de 5×20 mm | Littelfuse |
| `thermistor` | NTC de 10 kΩ | Vishay NTCLE100E3 |
| `ldr` | GL5528 | su fabricante (si no hay hoja del fabricante: «sin verificar») |
| `buzzer` | zumbador activo o pasivo (decidir; polaridad) | TDK / CUI |
| `motor` | motor de CC pequeño | su fabricante |
| `regulator` | L7805 (TO-220: IN, GND, OUT) | STMicroelectronics |
| `lm311` | LM311 (DIP-8) | Texas Instruments |
| `lm358` | LM358 (DIP-8) | Texas Instruments |
| `opamp` | operacional genérico (símbolo) y uA741 en la placa | Texas Instruments |
| `acs712` | ACS712 (decidir: SOIC-8 o módulo) | Allegro MicroSystems |
| `transformer` | con primario y secundario, y puntos | su fabricante |
| `bridge` | DB107 o W04G | Vishay / Diodes |
| `mcu` | Arduino Uno R3 (A000066) | docs.arduino.cc |
| `display` | LCD 16×2 HD44780, 16 patas | Hitachi (vía distribuidor oficial) |

**A.2 · Simulador** (12, `TIPOS` de `js/sim/store.js`): `vsource`, `isource`,
`resistor`, `diode`, `led`, `switch`, `ground`, `capacitor`, `inductor`,
`fgen`, `meter` y `ne555`. Más las de F4.6.

**A.3 · Análisis** (10 hoy): `resistor`, `capacitor`, `inductor`, `impedance`,
`vsource`, `isource`, `vac`, `iac`, `switch` y `ground`. Más las de F5.3.

**A.4 · Digital**:
- Los 119 integrados (`js/digital/lab/catalog*.js`).
- La biblioteca del esquemático (`js/digital/lib.js`).
- Las 3 placas (`boards.js`).
- Las 7 piezas de Arduino.

**A.5 · La propia protoboard**: BB830 (y BB400, si se dibuja).

### Anexo B · Ficha de verificación de una pieza

```markdown
### <tipo> — <pieza de referencia>
- Hoja: <fabricante>, <referencia>, rev. <x>, <URL>, consultada <fecha>, págs. <n>
- Símbolo IEEE 315 correcto (forma, polaridad, rótulos), igual en los entornos: sí/no
- Patas = hoja (nombres, numeración y tipo eléctrico): sí/no
- Encapsulado y orden físico de patas = hoja: sí/no
- 2D = dibujo mecánico (cotas, paso, marcas): sí/no — t-model-dims
- 3D = dibujo mecánico (cotas, paso, marcas, rótulo, color): sí/no — t-model-dims
- Lámina en docs/verificacion/modelos/<pieza>.png revisada: sí/no
- Valores por defecto y máximos de la hoja en ERC y ficha: sí/no
- Exportación SPICE / KiCad / Wokwi coherente: sí/no
- Fixture tests/fixtures/hojas/<pieza>.json: sí/no
- Pruebas en verde (parts-datasheet, symbology, t-model-dims): sí/no
```

### Anexo C · Órdenes

```bash
TEMP=D:\tmp TMP=D:\tmp node tools/test.js [--fast]
node tools/audit-integrity.cjs ; node tools/audit-catalog.cjs ; node tools/audit-pages.cjs
NODE_PATH=D:/tmp/bwbuild/node_modules node tools/build-deploy.js --keep
NODE_PATH=D:/tmp/bwbuild/node_modules node tools/audit-dist.cjs
TEMP=D:\tmp TMP=D:\tmp node tools/run-probes.cjs [filtro…] [--dist dist]
node tools/serve.js 3110 --root=dist            # el paquete, con la nube
BW_URL=https://breadwire-beta.vercel.app node tools/t-dist-pages.cjs
node tools/shots-temas.cjs [tema…]              # capturas de la portada por tema
node tools/coverage.cjs                         # F0.8 (cuando exista)
```

### Anexo D · Trampas que ya han pasado

Están en `AGENTS.md` §7: léelas antes de la fase 1. Las del 30 oct:
- El icono de «Tu cuenta» sin clase. Sólo se ve con la nube: se prueba contra
  `dist/`.
- Los `import` en línea sin `?v=` (`tests/asset-version.test.js`).
- La versión que no cambiaba al cambiar el versionado (`deriveVersion` con
  `salt`).
- El foco del ratón, que nada movía.
- Chrome 156, que dejó de abrir páginas.
- Las sondas que no filtraban el ruido de las transiciones de vista
  (`t-templates`).
- Las sondas que esperaban un `confirm()` del navegador y ahora encuentran un
  diálogo de la página (F0.1).
- `persistence.js` y otros ficheros en CRLF: al editar por script, se respeta el
  fin de línea.

### Anexo E · Las sondas que ya hay, por entorno

- **Global**: `t-home`, `t-gate`, `t-gear`, `t-a11y`, `t-mobile`,
  `t-i18n-scan`, `t-visual`, `t-csp`, `t-pwa`, `t-cache`, `t-fonts`, `t-head`,
  `t-account`, `t-projects`, `t-share`, `t-versions`, `t-lessons`,
  `t-misiones`, `t-ask`, `t-audit-features`, `t-empty`, `t-note`, `t-atajos`,
  `t-barra`, `t-splitter`, `t-catalog-ui` y `t-dist-*`.
- **Traductor**: `t-mount-2d`, `t-mount-3d`, `t-3d`, `t-3d-parity`,
  `t-3d-edit`, `t-easiest`, `t-translator-v10`, `t-edit2d`, `t-sch-edit`,
  `t-wire-via`, `t-rotate`, `t-guide`, `t-guia-pdf`, `t-captura`, `t-netview`,
  `t-flow3d`, `t-file`, `t-shopping`, `t-wokwi`, `t-rails-freeze`,
  `t-both-ways`, `t-sync`, `t-board-views` y `t-buttons`.
- **Digital**: `t-buttons-digital`, `t-buttons-digital2`, `t-menu`,
  `t-menu-all`, `t-menu-parity`, `t-chips`, `t-all-chips`, `t-ttl`,
  `t-digital-symbols`, `t-digital-rows`, `t-digital-bands`, `t-lab-drives`,
  `t-lab-save`, `t-lib-wiring`, `t-pla`, `t-bus`, `t-clock`, `t-display`,
  `t-display3d`, `t-display3d-zoom`, `t-models-all`, `t-mute-parts`,
  `t-zorder`, `t-arduino`, `t-blocks`, `t-debug`, `t-placa`,
  `t-placa-dibujo`, `t-servo`, `t-sonar`, `t-analog`, `t-dht`, `t-lcd`,
  `t-ws2812`, `t-challenge`, `t-migrate` y `t-puerta-rota`.
- **Simulador**: `t-sim-buttons`, `t-sim-store`, `t-scope`, `t-gizmo`,
  `t-555`, `t-ficha` y `t-brillo`.
- **Análisis**: `t-templates` (en parte). **Le faltan sondas propias**: las de
  F5.4.

### Anexo F · Formato de las filas del registro

`- **AAAA-MM-DD** · F<n>.<m> ✅ · <commit> · <qué, en una frase> · <cifra antes → después>`

### Anexo G · Cotas orientativas de encapsulados (para empezar F2.2)

**Orientativas.** Mandan las del dibujo mecánico de la hoja de la pieza
concreta (§1.3); apúntalas en su fixture con la página.

| Encapsulado / pieza | Cuerpo (aprox.) | Patas y paso | Marca |
| --- | --- | --- | --- |
| Resistencia ¼ W, axial (película de carbón) | ≈ 6–6,5 mm de largo × Ø 2,3–2,5 mm | Ø ≈ 0,5–0,6 mm; en placa, dobladas a 10,16 mm (4 pasos) | bandas IEC 60062 |
| DO-35 (1N4148) | ≈ 3–4,2 mm × Ø 1,5–2 mm, vidrio | Ø ≈ 0,5 mm | banda del cátodo |
| DO-41 (1N4007) | ≈ 4,1–5,2 mm × Ø 2–2,7 mm, negro | Ø ≈ 0,7–0,9 mm | banda gris del cátodo |
| LED de 5 mm (T-1¾) | Ø 5 mm; ala ≈ Ø 5,8 mm; alto ≈ 8,6 mm | paso 2,54 mm | ánodo, pata larga; plano del ala, del lado del cátodo |
| TO-92 | ≈ 4,5–5,2 de ancho × 3,2–4,2 de fondo × 4,3–5,3 de alto (mm) | 3 patas a 1,27 (rectas) o 2,54 mm (formadas) | cara plana con la referencia |
| TO-220 (L7805) | ≈ 10 mm de ancho; plástico ≈ 9 mm de alto + aleta con agujero Ø ≈ 3,7 mm; ≈ 4,5 mm de grueso | 3 patas a 2,54 mm | aleta metálica detrás |
| DIP-8, 14 y 16 (JEDEC MS-001) | ancho ≈ 6,35 mm; largo ≈ 9,3 (8) y ≈ 19,3 mm (14 y 16) | paso 2,54 mm; **filas a 7,62 mm**; cruza el canal | muesca o punto en la pata 1; referencia impresa |
| Electrolítico radial | Ø × alto según su valor (p. ej. 5×11 mm) | paso 2–2,5 mm (en placa, 2,54) | franja del negativo; pata larga = + |
| Cerámico de disco | Ø ≈ 4–6 mm | paso 2,54 o 5,08 mm | código de 3 cifras |
| Pulsador táctil de 6×6 mm | 6×6 mm | patas en un rectángulo de ≈ 6,5×4,5 mm (no múltiplo exacto de 2,54: cruza el canal) | pares unidos por dentro según la hoja |
| Trimmer (Bourns 3386) | ≈ 9,5×10×4,8 mm | 3 patas a 2,54 mm (en línea o en triángulo, según la variante) | tornillo de ajuste |
| Pila de 9 V (6LR61) | ≈ 48,5×26,5×17,5 mm | broche con cables | `+` y `−` |
| Arduino Uno R3 | 68,6×53,4 mm | cabezales a 2,54 mm, **con el hueco de 0,16 in entre D7 y D8** | serigrafía oficial |
| Raspberry Pi Pico | 51×21 mm | 40 patas a 2,54 mm | — |
| LCD 16×2 (HD44780) | módulo ≈ 80×36 mm; ventana ≈ 64,5×16 mm | 16 patas a 2,54 mm | pata 1 = VSS |
| HC-SR04 | ≈ 45×20×15 mm | 4 patas a 2,54 mm | VCC, Trig, Echo, GND |
| SG90 | ≈ 22×12×29 mm (sin el eje) | cable de 3 hilos | marrón GND, rojo V+, naranja señal |
| Protoboard BB830 | ≈ 165×55×8,5 mm | 2,54 mm; canal central de 7,62 mm; 63 columnas; rieles | rayas roja (+) y azul (−) |

### Anexo H · Mapa del código, por orden de revisión (medido el 30 oct)

| Orden | Zona | Ficheros | Líneas | Revisión en |
| --- | --- | --- | --- | --- |
| 1 | `js/` (raíz: tema, i18n, puerta, portada, plantillas, ask…) | 31 | ≈ 12 300 | F1 / F7.1 |
| 2 | `translator.js` | 1 | 2 981 | F2.5f |
| 3 | `js/editor/` | 22 | ≈ 4 500 | F2 / F7.1 |
| 4 | `js/protoboard/` y el JS en línea de `protoboard3d.html` | 27 + 1 | ≈ 4 900 + 3 400 | F2.9 / F7.1 |
| 5 | `js/design/` (ERC, BOM, guía, exportar) | 12 | ≈ 2 900 | F2.7–F2.10 |
| 6 | `js/parts/` y `js/analog/` | 3 | ≈ 400 | F2.1 / F2.14 |
| 7 | `js/digital/` | 27 | ≈ 22 700 | F3 / F3.15 |
| 8 | `js/digital/lab/` | 11 | ≈ 5 600 | F3.1 / F3.14 |
| 9 | `js/digital/arduino/` | 10 | ≈ 4 800 | F3.8–F3.10 |
| 10 | `js/sim/` | 17 | ≈ 5 000 | F4 |
| 11 | `js/circuitos/` | 6 | ≈ 1 800 | F5 |
| 12 | `js/bot/` y `api/` | 10 + 4 | ≈ 1 400 + 400 | F6.7 / F7.6 |
| 13 | `js/auth/` y `supabase/` | 13 | ≈ 2 500 | F1.10 / F7.6 |
| 14 | `css/` | 14 | ≈ 8 500 | F1.2 / F7.2 |
| 15 | `sw.js`, `tools/` y `tests/` | — | — | F7.1 / F7.7 |

### Anexo I · Lista de revisión de un fichero y presupuestos

**Al leer cada fichero, buscar:**

1. **Lógica**:
   - Ramas inalcanzables y condiciones invertidas.
   - `==` donde va `===`; comparaciones con `NaN`; `parseInt` sin base; coma
     flotante comparada con `===`.
   - División por cero.
   - Bucles que pueden no terminar y recursión sin tope.
   - `sort` de números sin comparador.
   - Mutación de argumentos o de constantes compartidas.
   - Estados imposibles que no se rechazan.
   - `catch` que se traga un error sin decirlo.
   - Unidades mezcladas (mA y A; grados y radianes).
2. **Fugas**:
   - `addEventListener` sin quitar.
   - `setInterval` o `setTimeout` sin parar (la trampa de `AGENTS.md`).
   - `requestAnimationFrame` que sigue con la pestaña oculta.
   - `MutationObserver` o `IntersectionObserver` sin desconectar.
   - Geometrías y texturas de three.js sin `dispose()`.
   - Cachés que crecen sin tope.
   - `createObjectURL` sin `revokeObjectURL`.
3. **Seguridad**: lo de F7.6.
4. **Muerto y repetido**: exports sin uso y duplicados (`tools/dup-report.cjs`).
5. **Rendimiento**: trabajo repetido dentro de bucles; lecturas del DOM
   mezcladas con escrituras; reasignaciones grandes; JSON innecesario.
6. **Legibilidad**:
   - Nombres que digan lo que hacen.
   - Funciones que hacen una sola cosa (≤ 60 líneas salvo motivo).
   - Ficheros ≤ 1 500 líneas salvo motivo.
   - Comentarios con el porqué.
   - Sin código comentado y sin `console.log`.
7. **i18n**: ni un texto visible sin pasar por `t()`.
8. **Accesibilidad**: lo que el fichero pinta, con F1.6.

**Presupuestos de rendimiento:**

| Qué | Presupuesto |
| --- | --- |
| LCP de cualquier página (frío, portátil medio) | < 2,5 s |
| CLS | < 0,1 |
| INP de las acciones principales | < 200 ms |
| JS de la portada, transferido | < 600 KB |
| JS de cualquier página salvo el 3D | < 1,5 MB |
| Traducir 20 piezas / 80 piezas | < 300 ms / < 2 s |
| 3D con 40 piezas, al girar | ≥ 50 FPS |
| Triángulos por pieza en el 3D | ≤ 2 000 (salvo placas: ≤ 20 000) |
| Simulador: 200 nodos en CC | < 30 ms |
| Simulador: transitorio de 1 000 pasos con 50 nodos | < 200 ms |
| Análisis: 200 nodos / barrido de 200 frecuencias con 50 nodos | < 50 ms / < 1 s |
| Digital: contador de 8 integrados a 1 kHz | ≥ 50 FPS |
| Memoria tras 20 ciclos de uso | estable (±5 %) |
| Tiempo hasta el primer montaje (alguien nuevo) | < 60 s |

### Anexo J · Formato de los fixtures (ejemplos de forma; los `<…>` se rellenan de la hoja)

**Pieza** (`tests/fixtures/hojas/led.json`):

```json
{
  "pieza": "led",
  "referencia": "<fabricante y referencia exacta, p. ej. Kingbright L-53SRD>",
  "fuente": { "fabricante": "<…>", "url": "<URL oficial>", "revision": "<…>", "consultada": "AAAA-MM-DD", "paginas": { "patas": 1, "maximos": 2, "mecanica": 4 } },
  "patas": [
    { "nombre": "A", "numero": 1, "tipo": "pasiva", "marca": "pata larga" },
    { "nombre": "K", "numero": 2, "tipo": "pasiva", "marca": "plano del ala" }
  ],
  "maximos": { "If_mA": "<…>", "Vr_V": "<…>", "Pd_mW": "<…>" },
  "tipicos": { "Vf_V": "<…>", "If_mA": "<…>" },
  "mecanica": {
    "encapsulado": "T-1¾ (5 mm)",
    "origen": "hoja | anexo-g | norma | estimado",
    "cuerpo": { "forma": "cilindro", "largo_mm": 5.8, "ancho_mm": 5.8, "alto_mm": 8.6 },
    "paso_mm": 2.54,
    "conexion": "pata | cable | broche",
    "pata": { "diametro_mm": 0.5, "largo_mm": 25 },
    "esquina_mm": null,
    "polaridad": { "tipo": "pata-larga-y-plano", "lado": "catodo" },
    "color": { "cuerpo": "#d0021b", "encendido": "#ff3b30", "apagado": "#7a1414" },
    "nota": "<por qué estas cotas y de dónde salen>"
  }
}
```

Lo que exige `tests/datasheet.test.js` (V8.01, hecho el 2 nov en las 172
fichas): `cuerpo` es la **caja envolvente** en mm —largo, ancho y alto, siempre
las tres, con `forma` `caja` o `cilindro`—, porque es lo que se mide luego con
un `Box3`; `paso_mm` es la separación entre patas contiguas y va con `null`
cuando la pieza no se pincha (`conexion` `cable` o `broche`); `filas_mm` sólo
en los DIP (la separación entre las dos filas); `esquina_mm` es un número en las
cajas y `null` en los cilindros; `lado` de `polaridad` es uno de `catodo`,
`anodo`, `pata-1`, `positivo`, `negativo` o `ninguno`; y `color.cuerpo` va en
hexadecimal. **`origen` no es decoración**: `hoja` es la hoja del fabricante,
`anexo-g` las cotas orientativas del Anexo G, `norma` el dibujo del encapsulado
(JEDEC MS-001) y `estimado` una cota que todavía no tiene papel — y entonces la
nota es obligatoria. Hoy: 12 `hoja`, 26 `anexo-g`, 119 `norma` y 7 `estimado`
(164 con cotas; 8 fuentes ideales declaradas sin cuerpo).

**Integrado** (`tests/fixtures/hojas/74xx/74LS00.json`):

```json
{
  "chip": "74LS00",
  "fuente": { "fabricante": "Texas Instruments", "url": "<URL oficial de SN74LS00>", "revision": "<…>", "consultada": "AAAA-MM-DD", "paginas": { "patas": 1, "funcion": 1, "mecanica": "<…>" } },
  "encapsulado": "DIP-14",
  "salida": "totem",
  "patas": { "1": "1A", "2": "1B", "3": "1Y", "4": "2A", "5": "2B", "6": "2Y", "7": "GND",
             "8": "3Y", "9": "3A", "10": "3B", "11": "4Y", "12": "4A", "13": "4B", "14": "VCC" },
  "funcion": [ { "A": 0, "B": 0, "Y": 1 }, { "A": 0, "B": 1, "Y": 1 }, { "A": 1, "B": 0, "Y": 1 }, { "A": 1, "B": 1, "Y": 0 } ],
  "tpd_ns": { "tipico": "<…>" }
}
```

**Problema de libro** (`tests/fixtures/circuitos/libro/<id>.json`; los números
de este ejemplo son ilustrativos):

```json
{
  "id": "sadiku-9-12",
  "cita": "Sadiku, Fundamentos de circuitos eléctricos, 5.ª ed., cap. 9, ejemplo 9.12, p. <n>",
  "tipo": "CA",
  "f_Hz": 60,
  "valores": "eficaces",
  "elementos": [
    { "tipo": "vac", "ref": "V1", "n+": "1", "n-": "0", "mag": 120, "fase_deg": 0 },
    { "tipo": "resistor", "ref": "R1", "a": "1", "b": "2", "R": 10 },
    { "tipo": "inductor", "ref": "L1", "a": "2", "b": "3", "L": 0.05 },
    { "tipo": "capacitor", "ref": "C1", "a": "3", "b": "0", "C": 0.0002 }
  ],
  "respuestas": [ { "que": "I(R1)", "mag": "<del libro>", "fase_deg": "<del libro>", "cifras": 3 } ],
  "erratum": null
}
```

---

<a id="registro"></a>
## Registro de cambios

- **2026-10-30**: plan definitivo, escrito por CC para que WB lo ejecute solo.
  - **Sustituye** al del 29 oct (`docs/historia/PLAN-hasta-2026-10-30.md`).
  - **Dónde quedan sus pendientes**:

    | Del plan viejo | En este |
    | --- | --- |
    | 1.3 | F1.9 |
    | 1.9 | F1.5e |
    | 1.10 | F2.9 |
    | 2.2 | F6.6 |
    | 2.3 (la pantalla) | F2.7c y F2.14 |
    | 2.5 | F2.13 |
    | 2.6 | F2.14 |
    | 2.7 | F4.11 |
    | 3.1 y 3.3 | F7.5 |
    | 3.4 | F2.9 |
    | 5.1–5.2 | F1.13 |
    | 6.2 | F6.7 |
    | 7.1 | F2.5f |
    | 7.2 | F9.1 |
    | 7.3 | F9.2 |
    | 7.4 | F9.7 |
    | 7.5 | F9.4 |
    | 8.2 | F1.11 |
    | D-9 y D-10 | F7.4 |
    | D-17 | F3.1 y F3.9 |
    | D-18 | F9.8 |

  - **Fuera del alcance de WB**: las decisiones externas y las que necesitan
    personas, en §0.8.
  - **Hecho antes de entregarlo** (commit `2c00b9c`), para que nada corte el
    trabajo autónomo:
    - Los 9 `confirm()`/`prompt()` del navegador pasan a `js/ask.js` (sonda
      `t-ask`, 18).
    - `libros/` (11 GB) queda fuera de git.
    - `AGENTS.md`, `COORDINACION.md` y `knowledge.md` ya no tienen pasos de
      «pedir permiso».
    - `t-templates` filtra el ruido de navegación.
  - **Sin terminar**: la pasada completa de sondas posterior a ese cambio dio
    **89/94**. Arreglarlo es la primera tarea, F0.1.
