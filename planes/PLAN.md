# Plan definitivo de verificación y acabado de breadwire

Fecha: **30 de octubre de 2026** · parte de la versión **1.0.0-beta.5** y termina
en la **1.0.0** · copia de trabajo **`D:\breadwire\breadwire`** · lo ejecuta
**WorkBuddy (WB)**, solo, de principio a fin, con esta guía escrita por Claude
Code (CC).

**Este es el único plan.** Sustituye al del 29 oct (archivado en
`docs/historia/PLAN-hasta-2026-10-30.md`): todo lo que aquel tenía pendiente
está dentro de este, en su fase. Lo que se mide va a `planes/ESTADO.md`; lo
que se hace, al registro del final de este fichero y al `CHANGELOG.md`.

**El objetivo**: que cada pantalla, cada botón, cada símbolo, cada conexión,
cada cálculo y cada línea de código de breadwire estén **comprobados contra
una fuente de verdad** —las leyes de la electrónica de los libros, las hojas
de datos de los fabricantes y las normas de simbología— y que lo estén **con
una prueba que lo vigile para siempre**, no con una revisión a ojo que se
olvida. Y que el entorno de Análisis de circuitos quede construido de verdad:
un simulador de fasores e impedancias para circuitos de cualquier tamaño.

---

## Índice

- [§0 · Cómo se trabaja este plan (léelo entero antes de empezar)](#0)
- [§1 · Las fuentes de verdad](#1)
- [Fase 0 · Arranque y base de verificación](#fase-0)
- [Fase 1 · La interfaz entera: coherente, profesional, sin un botón muerto](#fase-1)
- [Fase 2 · Traductor de esquemático (esquema → protoboard 2D/3D)](#fase-2)
- [Fase 3 · Electrónica digital (tabla, compuertas, 74xx, Arduino)](#fase-3)
- [Fase 4 · Simulador analógico (botones, optimización, lo que falta)](#fase-4)
- [Fase 5 · Análisis de circuitos: el simulador de fasores e impedancias](#fase-5)
- [Fase 6 · Plantillas, retos y lecciones](#fase-6)
- [Fase 7 · El código entero, línea a línea](#fase-7)
- [Fase 8 · Cierre: la 1.0.0](#fase-8)
- [Anexos A–F](#anexos) · [Registro](#registro)

---

<a id="0"></a>
## §0 · Cómo se trabaja este plan (léelo entero antes de empezar)

### 0.1 · Autonomía: no se pregunta a nadie

- **WB trabaja solo.** No pide confirmación ni visto bueno al dueño ni a CC
  para ninguna tarea de este plan. Las decisiones que antes eran del dueño ya
  están tomadas (§0.7). Lo que el plan no prevé se decide con las reglas de
  §0.6 y se apunta en el registro con una línea: *qué se decidió y por qué*.
- **WB puede tocar cualquier fichero** que pida una tarea —páginas, CSS, JS
  de la interfaz, `translator.js`, herramientas, pruebas, documentos—
  (`AGENTS.md` regla 8 y `COORDINACION.md` §2, cambiados el 30 oct para esto).
  Sólo se respeta lo que otro agente tenga **en vuelo** (`COORDINACION.md` §3).
- **Nada se queda parado.** Si una tarea se atasca (§0.5), se documenta y se
  pasa a la siguiente. El plan no se detiene nunca a esperar a nadie.
- **Publicar también es automático**: al cerrar en verde la puerta de una
  fase (§0.4) se hace `git push` a `origin/master`, Vercel publica, y se
  comprueba el sitio publicado. Si la puerta no está en verde, no se publica.

### 0.2 · El entorno de trabajo (cada sesión)

1. `cd D:\breadwire\breadwire` · `git status` limpio o con lo tuyo · `git pull`
   (si `origin` va por delante).
2. **Disco**: `df -h /c /d`. Las sondas se lanzan **siempre** con
   `TEMP=D:\tmp TMP=D:\tmp` (el perfil de Chrome va a `os.tmpdir()`; con `C:`
   justo, Chrome falla con errores que parecen de la aplicación).
3. **Servidor**: `node tools/serve.js` en el 3000 (o deja que lo levante
   `tools/run-probes.cjs`). Para probar lo publicado con la nube puesta:
   `NODE_PATH=D:/tmp/bwbuild/node_modules node tools/build-deploy.js --keep` y
   `node tools/serve.js 3110 --root=dist` (la sección «Tu cuenta» de la tuerca
   **sólo existe** con la nube configurada: hay cosas que en el 3000 no se ven).
4. **Chrome**: si **ninguna** página carga (ni `https://example.com`), es el
   Chrome del equipo, no breadwire (pasó el 30 oct tras actualizarse a la 156):
   cierra todos los `chrome.exe`, vuelve a probar con un script mínimo y, si
   sigue, apúntalo como bloqueo de entorno y sigue con tareas que no necesiten
   navegador (suites, revisión de código, documentación).
5. **Herramientas de desarrollo fuera del repo** (nunca `package.json` ni
   `node_modules` en el árbol): `npm i --no-save --prefix D:/tmp/bwbuild esbuild`
   y, para los tipos, `npm i --no-save --prefix D:/tmp/bwtools typescript`.

### 0.3 · El ritual de cada tarea (siempre, sin saltarse pasos)

1. **Lee** la fila entera y los ficheros que nombra. Lee el código antes de
   cambiarlo; no supongas.
2. **Mide primero** (regla de `AGENTS.md`: «cifras: medir primero, escribir
   después»). Apunta el número de partida.
3. **Escribe la prueba que falla** (suite en `tests/` si no necesita
   navegador; sonda `tools/t-*.cjs` si lo necesita, registrada en la tabla de
   `tools/run-probes.cjs`; auditoría `tools/audit-*.cjs` si es una regla para
   todo el árbol). **Compruébala en rojo** contra el código actual: una prueba
   que nunca falló no demuestra nada.
4. **Arregla.** El cambio más pequeño que hace verde la prueba sin romper
   ninguna otra.
5. **Verde**: la prueba nueva, `node tools/test.js --fast` entero y las
   sondas de la zona tocada (tabla de §0.4).
6. **Textos**: todo texto visible nuevo con su clave en `DICT.en` **y** en
   `DICT.ja` (`tests/i18n.test.js` lo exige). Sin `confirm()`, `alert()` ni
   `prompt()`: se usa `js/ask.js` (`askConfirm`, `askText`).
7. **Commit** con los ficheros **nombrados** (`git add a b c`, nunca
   `git add -A` ni `git add .`: el árbol tiene `libros/`, `backup/`, `dist/`…).
   Mensaje: `F<fase>.<tarea>: qué y por qué`, y la línea
   `Co-Authored-By` que use WB.
8. **Registra**: fila marcada ✅ con fecha y commit en este plan, cifra nueva
   en `ESTADO.md` §0 si cambió, entrada en `CHANGELOG.md` si lo nota el usuario.

### 0.4 · Las puertas de fase (lo que tiene que estar en verde para publicar)

Al terminar las tareas de una fase:

```bash
TEMP=D:\tmp TMP=D:\tmp node tools/test.js                 # la completa (~11 min)
node tools/audit-integrity.cjs && node tools/audit-catalog.cjs && node tools/audit-pages.cjs
NODE_PATH=D:/tmp/bwbuild/node_modules node tools/build-deploy.js --keep
NODE_PATH=D:/tmp/bwbuild/node_modules node tools/audit-dist.cjs
TEMP=D:\tmp TMP=D:\tmp node tools/run-probes.cjs          # las ~94 sondas (~45 min)
TEMP=D:\tmp TMP=D:\tmp node tools/run-probes.cjs --dist dist
```

Todo en verde → `git push origin master` → esperar el despliegue (el
`sw.js` publicado cambia de `VERSION`) → `BW_URL=https://breadwire-beta.vercel.app
node tools/t-dist-pages.cjs` y `t-dist-lab`, `t-dist-extra` contra el sitio →
apuntar en el registro «Fase N publicada, versión bw-…». Si algo está en rojo:
se arregla dentro de la fase; no se pasa a la siguiente con la puerta en rojo
(salvo un bloqueo de entorno documentado, §0.5).

### 0.5 · Cuando algo se atasca

- **Tres intentos** distintos y sigue fallando → para esa tarea: deja una
  prueba marcada `skip` **con el motivo y la fecha** (nunca borrada), apunta el
  bloqueo en `ESTADO.md` §«Bloqueos» (qué, por qué, qué se probó, qué haría
  falta) y pasa a la siguiente tarea. Vuelve a los bloqueos al final de la fase.
- **Una sonda en rojo que no es de la aplicación** (disco, Chrome, servidor
  viejo en el 3000): `AGENTS.md` §7 tiene las trampas conocidas. Se arregla el
  entorno, no se «arregla» la sonda para que pase.
- **Nunca** se baja un umbral, se borra una comprobación o se cambia un valor
  esperado para que una prueba pase sin demostrar con una fuente (§1) que el
  valor viejo estaba mal.

### 0.6 · Reglas de decisión (para lo que el plan no prevé)

En este orden, la primera que aplique gana:

1. **La física manda**: lo que digan las leyes (libros, §1.1) y la hoja de
   datos del fabricante (§1.2) gana a lo que hace hoy el código, a la costumbre
   y a la comodidad.
2. **No se pierde nada que funcione**: ninguna función visible se quita sin
   una que la sustituya y haga lo mismo o más.
3. **Lo más pequeño que resuelve**: entre dos arreglos correctos, el que toca
   menos ficheros.
4. **Coherencia antes que novedad**: si dos pantallas hacen lo mismo de forma
   distinta, se unifican a la mejor de las dos antes de añadir nada.
5. **El alumno primero**: ante la duda de diseño, lo que entiende a la primera
   un estudiante de 15 años sin leer instrucciones.
6. **Sin dependencias en ejecución, sin CDN**: lo que haga falta se escribe o se
   vendoriza en `vendor/` con su versión fijada y su licencia.

### 0.7 · Decisiones ya tomadas (antes eran «del dueño»)

| Antes | Decisión | Dónde se hace |
| --- | --- | --- |
| D-8 · botón Esquema ↔ Simulador | **Sí**, sólo «Simular este circuito» en el Traductor (la regla «no se cambia de entorno desde dentro» cede sólo ahí) | F2.10 |
| D-9 · las cuatro islas de `js/digital/` | **Borrar** (`netlist.js`, `translate.js`, `sim.js`, `schematic.js`) con sus suites, después de comprobar que nada vivo las importa | F7.3 |
| D-10 · `upload.js` (Web Serial) | **Fuera del paquete publicado**; se queda en el repo | F7.3 |
| D-11 · idioma por defecto | **El del navegador si es `es`, `en` o `ja`; si no, `es`** | F1.5 |
| D-12 · insertar breadwire en otras webs | **Sí**, sólo `simulador.html` y `circuitos.html` con `?embed=1` | F4.8 |
| D-13 · ir solo al 3D al traducir | **No**: un botón «Verlo en 3D» con vuelta de cámara (IF-06) | F2.9 |
| D-14 · comprobar los `@ts-check` | **Sí**, con `typescript` fuera del repo (§0.2) y en el CI con `npx` | F7.2 |
| D-16 · ofuscar `translator.js` | **No** | — |
| D-17 · patillajes sin verificar (7477, ESP32, Pico) | Se verifican con la hoja oficial (§1.2) | F3.1 |
| D-18 · modelo de tensión por red en el digital | **No** en esta versión | — |

### 0.8 · Fuera del alcance de WB (nada del plan espera por esto)

Necesitan cuentas o personas que WB no tiene. Se apuntan en `ESTADO.md` y no
bloquean ninguna tarea: aplicar la migración `supabase/migrations/0002` (D-1),
`SUPABASE_JWT_SECRET` y las claves del asistente en Vercel (D-2, D-3),
publicar la pantalla de consentimiento de Google (D-4), el dominio
`breadwire.vercel.app` (D-5), la revisión legal de `privacidad.html` y
`condiciones.html` por un abogado (D-6: WB sí deja el texto **exacto** de lo que
hace la aplicación, F1.9), la copia fuera del disco (D-7) y los secretos de
GitHub para `supabase-keepalive.yml` (D-15). También quedan fuera, por grandes,
la galería pública con moderación, las clases con Supabase, la PCB de una cara,
la foto del montaje real, la colaboración en tiempo real y el asistente sin
conexión (fases 4, 6.3 y 7 del plan anterior).

### 0.9 · Lo que no se hace nunca

- Versionar, subir, publicar o copiar en el repo **nada de `libros/`** (11 GB,
  con derechos de autor; está en `.gitignore`). De los libros se toman
  **datos y fórmulas**, se citan (libro, edición, capítulo, página) y no se
  copian párrafos, figuras ni enunciados.
- Copiar al repo hojas de datos en PDF. Se guarda la **URL oficial, la revisión
  y la página** (`docs/FUENTES.md`, §1.2).
- Secretos en el repo, `git push --force`, reescribir historia, `git add -A`.
- Convertir `translator.js` en módulo o cambiar su lógica sin los 60 casos
  congelados (`translator-golden.test.js`) en verde antes y después.
- `confirm()`, `alert()`, `prompt()` del navegador (F1.8 lo vigila).
- Dependencias en ejecución o recursos de un CDN.

---

<a id="1"></a>
## §1 · Las fuentes de verdad

Todo lo que este plan llama «verificado» lo está **contra una de estas
fuentes, citada**. Lo que no tiene fuente no está verificado.

### 1.1 · Las leyes de la electrónica: `libros/` (local, no se versiona)

La biblioteca del dueño está en `D:\breadwire\breadwire\libros\`, clasificada
por el número del principio del nombre (`libros/0 Sistema libros.txt`). **No
hace falta leerla entera**: se consulta lo que pida cada tarea. Qué usar para qué:

| Para | Categoría | Ejemplos (nombre del fichero) |
| --- | --- | --- |
| Leyes de Ohm y Kirchhoff, nodos, mallas, Thévenin/Norton, superposición, máxima transferencia | 10, 11 | `10-A … Sadiku` (Fundamentos de circuitos eléctricos 5ta), `10-A … Hayt-Kemmerly-Durbin`, `10-A … Boylestad` (Introducción al Análisis), `10-A … Nilsson-Riedel`, `10-A … Dorf-Svoboda`, `10-B … Irwin`, `11 … Edminister` (Schaum, con problemas resueltos), `11 … Garcia-Moreno` (problemas resueltos) |
| Corriente alterna: fasores, impedancia, potencia compleja, factor de potencia, resonancia, trifásicos | 12, 13 | `12 Circuitos de corriente alterna 4ta - Kerchner-Corcoran`, `12 Solucion de problemas Circuitos CA - Rairán-Ortiz-Guevara`, `12 Circuitos Trifásicos Problemas Resueltos - Bachiller-Cano-Moreno`, `13 … Spinadel` (magnéticos, acoplamiento) |
| Componentes y su comportamiento (diodo, LED, zener, BJT, condensadores) | 1, 14, 15, 20 | `1 B Componentes Basicos de electronica`, `20-A … Floyd` (Dispositivos 8va), `20-A … Boylestad-Nashelsky`, `20-A … Malvino-Bates` |
| Amplificadores operacionales y comparadores | 22 | `22-A … Coughlin-Driscoll`, `22-A … Sergio Franco` |
| Lógica, álgebra de Boole, mapas de Karnaugh, combinacional y secuencial, 74xx | 30 | `30-A … Floyd` (Fundamentos de Sistemas Digitales 9na), `30-A … Tocci-Widmer-Moss`, `30-B … Wakerly`, `30-A … Morris Mano` |
| Microcontroladores y Arduino | 31, 32, 91 | `91 Arduino …`, `32 … ESP32 …` (y la documentación oficial, §1.2, que manda) |
| Instrumentos: polímetro, osciloscopio, generador | 50 | `50-B … Cooper y Helfrick`, `50-A … Pallas Areny` |
| **Simbología** | 1A | `1A Simbologia electronica.jpg` |

**Cómo se cita** (en las pruebas y en `docs/REGLAS-ELECTRONICA.md`):
`Sadiku, Fundamentos de circuitos eléctricos, 5.ª ed., cap. 9, ej. 9.12, p. 380`.
Se copian **los datos numéricos** del enunciado y **la solución**, nunca el texto.

**Tarea transversal**: `docs/REGLAS-ELECTRONICA.md` (F0.3) es el reglamento de
breadwire —cada regla en una línea, con su fórmula y su cita— y toda prueba
de comportamiento eléctrico nombra la regla que comprueba.

### 1.2 · Las hojas de datos: sólo del fabricante

- **Válido**: el PDF de la web del **fabricante** (ti.com, onsemi.com,
  nexperia.com, st.com, vishay.com, microchip.com, analog.com, allegromicro.com,
  diodes.com, kingbrightusa.com, bourns.com, murata.com, nichicon.co.jp,
  panasonic, omron, C&K) y la documentación oficial de placas (docs.arduino.cc,
  espressif.com, raspberrypi.com). Para las hojas históricas (Hitachi HD44780),
  la copia que el fabricante sucesor o un distribuidor oficial (Digi-Key,
  Mouser) sirva **del fabricante**.
- **No válido**: foros, blogs, Wikipedia, «pinout» de webs de terceros,
  imágenes sueltas, módulos chinos sin hoja. Si sólo hay eso, la pieza queda
  marcada **«sin verificar»** en la interfaz (como hoy el 7477) hasta tenerla.
- **Dónde se apunta**: `docs/FUENTES.md` (F0.4), una fila por pieza:
  pieza · fabricante · referencia exacta · URL · revisión de la hoja · fecha de
  consulta · páginas usadas (patillaje, valores máximos, curva). Y en
  `tests/fixtures/hojas/<pieza>.json` los datos que comprueban las pruebas
  (patas, funciones, máximos), con la misma cita en un campo `fuente`.

### 1.3 · Las normas de los símbolos

- **Esquemas analógicos**: **IEEE Std 315-1975 / ANSI Y32.2** (resistencia en
  zigzag, que es lo que breadwire dibuja hoy). Una sola norma en todo el
  proyecto: Traductor, Simulador y Análisis dibujan **el mismo símbolo** para la
  misma pieza: los tres entornos dibujan hoy cada uno sus símbolos con su
  propio código, así que F1.2 y F2.1 comparan los tres dibujos de cada pieza
  común (fuente, tierra, resistencia, condensador, bobina, diodo, LED,
  interruptor) y los unifican donde difieran.
- **Puertas lógicas**: **IEEE Std 91-1984 / ANSI Y32.14, formas distintivas**
  (AND en «D», OR curvada, círculo de negación). Los integrados, como
  rectángulo con las patas numeradas **como en la hoja** (vista superior,
  muesca a la izquierda, pata 1 abajo a la izquierda en el dibujo de placa).
- **Polaridades y marcas obligatorias**: ánodo/cátodo (barra = cátodo), `+` en
  electrolíticos y fuentes, flecha del emisor (NPN hacia fuera, PNP hacia
  dentro), flechas de luz (LED hacia fuera, fotodiodo y LDR hacia dentro),
  punto de polaridad en transformadores, rayo del zener.
- Lo que no esté en IEEE 315 (ACS712, módulos, LCD) se dibuja como bloque con
  los nombres de pata **de su hoja**.

---

<a id="fase-0"></a>
## Fase 0 · Arranque y base de verificación

Lo que el resto del plan necesita para poder decir «verificado».

| # | Qué | Cómo, paso a paso | Hecho cuando |
| --- | --- | --- | --- |
| **F0.1** | **Publicar lo que está sin subir** | `git log origin/master..HEAD`: hay commits del 30 oct (mascota, la tuerca, `js/ask.js`). Puerta corta: `--fast`, `audit-integrity`, `audit-pages`, `t-ask`, `t-gear`, `t-home`, `t-visual`; push; comprobar el sitio | `origin/master` = `HEAD`; en el sitio la tuerca abre con «Tu cuenta» a 14 px |
| **F0.2** | **La carpeta de trabajo de la verificación** | Crea `docs/verificacion/` con un `LEEME.md` que explique sus ficheros: `inventario-ui.json` (F1.1), `revision-codigo.md` (F7.1), `piezas/<entorno>.md` (fichas de F2–F5) | Existe y está enlazado desde `README.md` |
| **F0.3** | **`docs/REGLAS-ELECTRONICA.md`**: el reglamento | Con §1.1, escribe las reglas que usa breadwire, agrupadas: CC (Ohm, KCL, KVL, divisor, serie/paralelo, potencia, Thévenin/Norton, superposición, máxima transferencia), transitorio (RC, RL, RLC: τ, amortiguamiento), semiconductores (Shockley, Vf de los LED por color, zener, BJT corte/saturación, β), CA (fasor, Z de R/L/C, potencia compleja S = V·I*, fp, resonancia, Bode, trifásicos), digital (Boole, De Morgan, QM, TTL: niveles VIL/VIH/VOL/VOH, entradas al aire = 1 en TTL LS, fan-out), instrumentos (resistencia interna del voltímetro ideal = ∞, amperímetro = 0). **Una regla por línea, con fórmula y cita** | Cada regla con cita; ninguna sin fuente |
| **F0.4** | **`docs/FUENTES.md`** y `tests/fixtures/hojas/` | Tabla vacía con las columnas de §1.2 y una fila por **cada pieza de los cuatro entornos** (Anexo A). Se rellena en F2–F5 | Todas las piezas con su fila (aunque esté «pendiente») |
| **F0.5** | **El inventario de interfaz** (`tools/ui-inventory.cjs`) | Sonda que abre las 12 páginas (y cada pestaña o vista que cambie la barra: Traductor 3 pasos; Digital Tabla/Esquemático/2D/3D/Arduino; Simulador Esquemático/2D/3D; Análisis Esquemático/Fasores/Bode/Calculadora) y lista **todo** lo interactivo: `button`, `a[href]`, `input`, `select`, `textarea`, `[role=button]`, `[role=menuitem]`, `[tabindex]`, entradas de menús desplegables y del menú contextual. Por cada uno: página, vista, selector estable, texto visible, `aria-label`, tamaño, si está visible. Escribe `docs/verificacion/inventario-ui.json` | El JSON existe; el número total queda en `ESTADO.md` §0 |
| **F0.6** | **Disco y entorno estables** | Comprueba §0.2 de punta a punta y apunta en `AGENTS.md` §5 cualquier paso que falte | Una puerta de fase completa sin un rojo de entorno |

---

<a id="fase-1"></a>
## Fase 1 · La interfaz entera: coherente, profesional, sin un botón muerto

**Primero esto**, antes que los entornos. Las 12 páginas: `start`, `login`,
`home`, `index`, `protoboard`, `protoboard3d`, `simulador`, `digital`,
`circuitos`, `projects`, `privacidad`, `condiciones`. Sí, **también las legales**.

| # | Qué | Cómo, paso a paso | Hecho cuando |
| --- | --- | --- | --- |
| **F1.1** | **Cada botón sirve** (`tools/t-every-control.cjs`) | Con `inventario-ui.json`: para cada control, en una página recién cargada (o en el estado que necesite, que la sonda prepara), púlsalo y comprueba **un efecto observable**: cambia el DOM, se abre un panel o diálogo, cambia la URL, sale una descarga (`page.waitForEvent('download')`), cambia `localStorage`, o el lienzo pinta otra cosa (hash de un `toDataURL`). Si un control **no debe** hacer nada en ese estado, tiene que estar `disabled` o `aria-disabled="true"` **y** con `title` que diga por qué. Nada de «no hace nada y no lo dice». Los que ya cubren `t-buttons*`, `t-menu-all`, `t-sim-buttons` se reutilizan, no se duplican | 0 controles sin efecto ni explicación en las 12 páginas; cero errores de consola durante el barrido |
| **F1.2** | **Coherencia visual** (`tools/audit-style.cjs`) | En cada página y vista, con `getComputedStyle`: lista los valores **distintos** de tamaño de letra, peso, alto de botón, radio, separación entre botones y color de texto. Define la escala en `docs/DISENO.md` (tipos: 12/13/14/16/20/28/40; alto de botón 32 en barras y 40 en táctil; radios 6/8/12; separaciones 4/8/12/16/24) y la auditoría falla si una página usa un valor fuera de escala. Arregla cada desvío en el CSS de esa página. **Los símbolos** compartidos (fuente, tierra, condensador, resistencia…) se dibujan igual en Traductor, Simulador y Análisis (§1.3): un solo origen de verdad para el dibujo, `js/parts/symbols-ieee.js` (nuevo) que importen los tres | La auditoría en verde en las 12 páginas; `symbology.test.js` ampliado: el mismo símbolo en los tres entornos |
| **F1.3** | **Nada desajustado** (`tools/t-layout.cjs`) | En 1920×1080, 1366×768, 1024×768, 768×1024 y 390×844, en las 12 páginas y sus vistas: (a) **nada se sale**: ningún elemento visible con `scrollWidth > clientWidth` en texto, ningún scroll horizontal de página; (b) **nada se pisa**: los rectángulos de dos controles interactivos visibles no se cortan; (c) **nada fuera de pantalla**: menús, desplegables, globos y diálogos dentro del viewport; (d) **los táctiles**: en 390 px, todo control ≥ 40 × 40 (la regla de `t-mobile`, ahora en todo). Captura de cada caso en `shots/layout/` para revisarlo | 0 fallos en las 5 medidas × 12 páginas |
| **F1.4** | **Los 13 temas, en todas partes** (`tools/t-themes-all.cjs`) | Los 13 temas (`default`, `dark`, `midnight`, `neon`, `pcb`, `light`, `sepia`, `workbuddy`, `deepseek`, `ivory`, `japan`, `custom`, `custom-light`) × las 12 páginas: (a) **contraste WCAG AA** calculado de verdad (texto ≥ 4,5:1, texto grande y controles ≥ 3:1) sobre cada texto visible y su fondo efectivo; (b) ningún color fijo que desaparezca en un tema claro u oscuro (blanco sobre blanco, negro sobre negro); (c) la tuerca abierta con **todas** las secciones desplegadas —«Tu cuenta» incluida, contra `dist/` con nube— sin un icono > 24 px (el fallo del 30 oct); (d) `t-visual` con referencia por tema para `home`, `index`, `digital`, `simulador`, `circuitos` (5 × 13 imágenes, en `tests/visual-baseline/temas/`). Revisa además que **los temas secretos** conserven su homenaje (`docs/DISENO.md` §temas: mascota, fondo, tipografía y capturas de `img/home/temas/`) y que **los normales** conserven su pieza de electrónica | 0 fallos de contraste; las 65 referencias creadas y en verde |
| **F1.5** | **Tres idiomas sin una frase suelta** | (a) `DEFAULT_LANG`: el del navegador si es `es`/`en`/`ja`, si no `es` (D-11) en `js/i18n.js` y en el guion del `<head>` de las 12 páginas; (b) `t-i18n-scan` con `BW_LANG=en`, `es` y `ja` en **todas** las vistas (no sólo al cargar: también con menús abiertos, diálogos, tuerca, asistente, guía de montaje) → 0; (c) textos que vienen de datos (nombres de piezas, ejemplos, retos, mensajes del ERC) también traducidos; (d) en `ja` y `en`, ningún texto cortado (F1.3 con los tres idiomas); (e) PLAN viejo 1.9: las capturas de la guía de la portada por idioma (`img/home/guia/*-en.jpg`, `*-ja.jpg`, y las de cada tema secreto) con `tools/shots-temas.cjs` ampliado a `--lang` | `t-i18n-scan` 0 en los 3 idiomas en todas las vistas |
| **F1.6** | **Accesible** (`t-a11y` ampliada) | En las 12 páginas: todo control con nombre accesible; toda imagen con `alt` (vacío si es decorativa); todo `input` con `label`; un solo `h1`; encabezados sin saltos; foco visible en todo; orden de tabulación lógico; los diálogos (`js/ask.js`, menús, tuerca) atrapan el foco y lo devuelven; Esc cierra; `prefers-reduced-motion` para **toda** animación (portada, mascota, fondos, 3D) | `t-a11y` en verde con las reglas nuevas en las 12 páginas |
| **F1.7** | **La portada, al detalle** | Cada enlace del menú «Empezar», de la barra de secciones, del pie, de las tarjetas y de la guía; la escena animada de los 4 entornos; la mascota: cada aventura (`zap`, `burn`, `crazy`, `think`, `walk`, `jet` —va al esquema, falla y se estrella—, `dive` —la ola de ceros y unos—, `dance`, `count`, `charge`, `solder`, `scope`, `short`, `meter`, `phasor`, `panic`, `party`, `juggle`), el modo secreto de 7 toques y su vestuario, la mirada al ratón y **la luz que sigue al ratón** (`.lnd-spot`). Para poder probarlas: `?mascota=<fx>` en la URL de la portada lanza esa aventura (sólo eso; sin `?`, nada cambia) y `tools/t-mascota.cjs` las recorre todas en los 13 temas comprobando que no hay error, que vuelve a su sitio y que nada queda fuera de la pantalla | `t-mascota` en verde: 18 aventuras × 13 temas |
| **F1.8** | **Ni un diálogo del navegador** | `tools/audit-integrity.cjs` falla si encuentra `confirm(`, `alert(` o `prompt(` en `js/` o en el JS en línea de las páginas (salvo comentarios). Ya se cambiaron los 9 que había por `js/ask.js` (30 oct; `t-ask` 18) | La auditoría lo vigila; 0 |
| **F1.9** | **Las páginas legales dicen la verdad** | `privacidad.html` y `condiciones.html` contra lo que **hace** el código: qué se guarda en `localStorage` (lista de claves `wireboard.*`/`breadwire.*`), qué sale del navegador y a quién (Supabase si hay cuenta; Gemini o Groq si se usa el asistente —PLAN viejo 1.3—; la analítica de `js/metrics.js` si está activa; Google al entrar con Google; Vercel como alojamiento), qué no se recoge, cómo se borra la cuenta (existe en la tuerca) y la edad mínima. Una prueba (`tests/legal.test.js`) cruza la lista de claves de `localStorage` del código con la de la página | El texto describe exactamente el código; la prueba lo mantiene |
| **F1.10** | **Puerta, cuenta y proyectos** | `login.html` (bienvenida, «Entrar», Google), la puerta (`js/gate.js`), `projects.html` (lista, abrir, renombrar con `askText`, compartir, «Copiar y editar», borrar con deshacer), la sección «Tu cuenta» (entrar, salir, exportar, borrar) con la nube simulada de `tests/` y contra `dist/` | `t-gate`, `t-account`, `t-projects`, `t-share` en verde; cada botón de F1.1 en estas páginas |
| **F1.11** | **Rendimiento de cada página** (`tools/t-perf.cjs`) | Por página, en frío (sin caché) y en caliente: bytes de JS y CSS transferidos, LCP, CLS, tiempo hasta interactivo, memoria tras 60 s. Presupuestos: LCP < 2,5 s y CLS < 0,1 en todas; JS de la portada < 600 KB; ninguna página > 1,5 MB de JS salvo el 3D. Lo que no cumpla va a F7.4 con su número | La tabla de cifras en `ESTADO.md` §0; las que fallan, con tarea en F7.4 |
| **F1.12** | **Consola limpia en uso real** | `audit-pages` sólo mira la carga. Ahora: un recorrido de 2 min por página haciendo lo habitual (colocar piezas, cablear, simular, cambiar de vista, abrir la tuerca, cambiar tema e idioma) sin un error ni un aviso propio en consola | 0 errores en el recorrido de las 12 páginas |

**Puerta de la fase 1**: §0.4 + `t-every-control`, `audit-style`, `t-layout`,
`t-themes-all`, `t-mascota`, `t-perf` en verde. Publica.

---

<a id="fase-2"></a>
## Fase 2 · Traductor de esquemático (esquema → protoboard 2D/3D)

Páginas `index.html` (esquema), `protoboard.html` (2D), `protoboard3d.html`
(3D); código `translator.js`, `js/editor/` (22 módulos), `js/protoboard/`
(25), `js/design/` (ERC, BOM, guía, exportar), `js/parts/`.

### F2.1 · Las 34 piezas, una a una, contra su hoja

Para **cada** pieza de la paleta (Anexo A.1) se rellena una ficha en
`docs/verificacion/piezas/traductor.md` con la plantilla del Anexo B, y la
pieza **no está verificada** hasta que su ficha tiene todos los «sí»:

1. **Pieza real de referencia**: qué componente concreto dibuja breadwire
   (p. ej. «LED rojo de 5 mm, Kingbright L-53SRD») y su hoja (§1.2), apuntada
   en `docs/FUENTES.md`.
2. **Símbolo** (`js/editor/components.js` y lo que lo dibuja): forma según
   IEEE 315 (§1.3), marcas de polaridad, rótulos de pata; igual en esquema,
   en la paleta, en el PDF y en el SVG exportado.
3. **Patas**: nombres y numeración **iguales a la hoja** (las patas de
   `components.js`: hoy `npn`/`pnp`/`transistor` son `B, C, E`; `lm358` `OUT1,
   IN1-…`; `lm311` `GND, IN+…`; `display` `VSS, VDD…`). Comprueba el orden
   físico: **el patillaje del encapsulado** (TO-92 del 2N2222A es E-B-C y del
   BC547 es C-B-E: breadwire tiene que decir **cuál** dibuja y dibujarlo así en
   2D y 3D).
4. **Huella en la placa (2D y 3D)**: separación de patas en múltiplos de
   2,54 mm como la pieza real (resistencia ¼ W axial a 10,16 mm; LED 5 mm a
   2,54 mm; TO-92 a 2,54 mm; DIP-8 a 2,54 × 7,62 mm **sobre el canal**; TO-220
   del 7805 a 2,54 mm), orientación de polaridad visible (pata larga/franja/
   muesca/bisel), colores y bandas (código IEC 60062 para resistencias, con la
   tolerancia).
5. **Pulsador de 4 patas** (6 × 6 mm, p. ej. Omron B3F): qué pares están unidos
   por dentro según la hoja, y que el Traductor lo coloque **cruzando el canal**
   para que el contacto sea el que dice el esquema (error clásico de alumno).
6. **Valores por defecto y límites** (para el ERC y la ficha de la pieza):
   tensión/corriente/potencia máximas de la hoja, Vf del LED por color, Vz del
   zener, β típica, caída del 7805 y sus condensadores recomendados (la hoja de
   ST pide 0,33 µF a la entrada y 0,1 µF a la salida).
7. **Exportaciones**: modelo SPICE que se escribe (`.model` coherente con la
   hoja o el modelo del fabricante citado), huella KiCad (nombre real de la
   librería oficial de KiCad, p. ej. `Resistor_THT:R_Axial_DIN0207_L6.3mm_D2.5mm_P10.16mm_Horizontal`),
   pieza Wokwi equivalente o motivo de que no la haya.
8. **Prueba**: `tests/fixtures/hojas/<pieza>.json` con patas, encapsulado y
   máximos (y su `fuente`), y `tests/parts-datasheet.test.js` (nueva) que
   compara `components.js`, el dibujo 2D, el modelo 3D y el exportador contra el
   fixture. Amplía `symbology.test.js` (plano = 2D = 3D = hoja).

### F2.2 · El algoritmo de traducción

| # | Qué | Cómo | Hecho cuando |
| --- | --- | --- | --- |
| **F2.2a** | **Invariantes físicos** | `tests/helpers/physical-check.js` ya comprueba huecos repetidos, cortos y patas partidas. Añade: (1) cada red del esquema = un conjunto conexo en la placa (por tiras, rieles y puentes) y **ninguna** fusión de dos redes; (2) los DIP **siempre** sobre el canal; (3) polaridad: la orientación física coincide con la del esquema (ánodo/cátodo, `+`/`−`, E/B/C); (4) rieles: `+` y `−` nunca unidos por la colocación; con varias placas, cada una con sus rieles (`railNodeId`); (5) ninguna pata fuera de la placa ni en un hueco inexistente | `physical-check` con las 5 reglas; los 60 casos `translator-golden` y los de `translator-circuits.json` las cumplen |
| **F2.2b** | **Fuzzing** (`tests/translator-fuzz.test.js`) | Generador con semilla fija de 1 000 circuitos aleatorios **eléctricamente válidos** (2–40 piezas de la paleta, redes conexas, sin cortos de fuente): traducir, `verifyTranslation`, `physical-check`. Cualquier fallo se congela como caso nuevo en `translator-circuits.json` con su semilla | 1 000/1 000 o cada fallo arreglado y congelado |
| **F2.2c** | **Determinismo y estabilidad** | El mismo esquema da **exactamente** el mismo montaje (dos veces, en Worker y en línea, en 2D y en 3D); mover una pieza del esquema sin cambiar redes no cambia el montaje | Prueba nueva; 0 diferencias |
| **F2.2d** | **Calidad del montaje** | Métricas por caso (cables, longitud total, rodeo máximo, cruces, puentes sobre piezas): `node tools/make-translator-golden.cjs` las congela. Objetivo: ninguna empeora; donde «Más fácil de montar» dé más cables que el modo normal, revisar por qué | Tabla de métricas en `ESTADO.md`; ninguna regresión |
| **F2.2e** | **Rendimiento** | Tiempo de traducir 5, 20, 40 y 80 piezas, y el mando de densidad (el que hace tardar 14 min a `modules.test.js`): perfilar con `--cpu-prof`, quitar trabajo repetido. Presupuesto: < 300 ms para 20 piezas, < 2 s para 80 | Presupuestos cumplidos o tarea en F7.4 con el perfil |
| **F2.2f** | **`translator.js` línea a línea** | 127 KB, script clásico. Revisión completa con la lista de F7.1 (no se toca la lógica sin la red de F2.2a–c en verde antes y después). Partir en `js/translator/*.js` (E-06, PLAN viejo 7.1) **sólo** si la revisión lo pide, con la envoltura que siga exponiendo lo mismo en `window` | `docs/verificacion/revision-codigo.md` con `translator.js` revisado entero |

### F2.3 · Cada botón del Traductor

Con F1.1 y, además, comprobando **el resultado** y no sólo «algo cambia»:
barra del esquema (Deshacer, Rehacer, Seleccionar `V`, Cable `W`, Rotar `R`,
Borrar `Supr`, Fijar, Archivo, Limpiar todo, el buscador de la paleta, cada
categoría y cada pieza), barra del 2D (Placa: tamaño, módulos y rieles; Montaje
compacto ↔ espaciado; «Más fácil de montar»; Guía de montaje; Sólo conexiones;
Recolocar fuentes; Fijar), barra del 3D (las mismas más Corriente, Editar, vista,
captura PNG), el menú contextual del 2D y del 3D, los atajos de teclado
(`t-atajos`), el zoom, «Exportar esquema» (SPICE, KiCad, Wokwi, PDF, PNG, SVG,
`.breadwire.json`), lista de materiales y de la compra (CSV), revisión (ERC),
versiones guardadas, compartir por URL.

**Deshacer/Rehacer**: cada acción que cambia el esquema es deshacible y, tras
deshacer todo, el esquema es **idéntico** al de partida (prueba: secuencia
aleatoria de 200 acciones y vuelta atrás; `history.js`).

### F2.4 · Revisión eléctrica (ERC), materiales y guía

| # | Qué | Hecho cuando |
| --- | --- | --- |
| **F2.4a** | Cada una de las **18 reglas** del ERC (`js/design/erc.js`) con su regla en `REGLAS-ELECTRONICA.md`, su umbral sacado de la hoja (F2.1.6) y un caso positivo y uno negativo (ya existen: comprobar que el umbral es el de la hoja, no uno inventado) | 18 reglas con cita y umbral de la hoja |
| **F2.4b** | Reglas que faltan, cada una con su prueba: LED sin resistencia **calculando** la corriente con la fuente real (no sólo «no hay resistencia»), resistencia que se pasa de su potencia (`P = I²R` con lo que mide el solver: la 2.3 del plan viejo quedó en el motor **sin pantalla**: ponerla en el panel de revisión del Traductor con «Simular este circuito», F2.10), 7805 sin sus condensadores, zener sin resistencia, base de transistor sin resistencia, condensador electrolítico al revés, entrada de comparador/operacional al aire, transformador con la tensión de primario fuera de rango | Cada regla nueva con su caso positivo y negativo |
| **F2.4c** | La **guía de montaje** (pasos en lenguaje llano, PDF): los pasos llevan a **este** montaje y en un orden que un alumno puede seguir (primero alimentación, luego piezas, luego puentes), sin pasos repetidos ni que falte una pata | Prueba que reconstruye el montaje siguiendo sólo los pasos y lo compara con la traducción |
| **F2.4d** | **Lista de materiales**: cantidades, valores normalizados (series E12/E24 para resistencias, E6 para condensadores), CSV genérico y de montaje (Comment/Designator/Footprint) | Prueba con los ejemplos; los valores fuera de serie salen avisados |

### F2.5 · Las vistas 2D y 3D

`t-3d-parity` dice «REVISAR» por 2 px cian desde el 24 oct: encontrar qué
pinta esos 2 px y dejarla en verde limpio. Paridad completa: misma pieza,
mismo hueco, mismo color de cable, misma orientación en 2D y 3D para los 60
casos congelados. Rendimiento del 3D: FPS ≥ 50 con 40 piezas en un portátil
medio (medir con `performance.now` en `requestAnimationFrame`), memoria
estable al cambiar 20 veces de montaje (sin fugas de geometrías/texturas:
`renderer.info.memory`).

### F2.6–F2.10

| # | Qué | Hecho cuando |
| --- | --- | --- |
| **F2.6** | **Exportaciones válidas de verdad**: el `.cir` se analiza con un parser SPICE propio (`tests/helpers/spice-parse.js`: cada línea de elemento válida, nodos coherentes, `.model` presentes, `.end`); si `ngspice` está disponible en `D:/tmp/bwtools`, además se simula y se compara con el Simulador de breadwire; el `.net` de KiCad con un parser de S-expresiones; `diagram.json` de Wokwi contra su esquema; el PDF con su número de páginas y texto | Prueba por formato con los 60 casos |
| **F2.7** | **Formato de proyecto**: `formato/proyecto.schema.json` contra cada `.breadwire.json` que breadwire escribe (Traductor, Digital, ejemplos, plantillas); ida y vuelta sin pérdida | `schema-lite` en verde para todos |
| **F2.8** | **Fugas**: `js/editor` y `js/protoboard` sin escuchadores ni temporizadores que sobrevivan a cambiar de vista 50 veces (contar con `getEventListeners` vía CDP y `performance.memory`) | Memoria estable (±5 %) |
| **F2.9** | **IF-06 · «Verlo en 3D»** (D-13): tras traducir, botón que lleva al 3D y hace una vuelta de cámara de 2–3 s (una vez por sesión, desactivable en la tuerca, sin movimiento con `prefers-reduced-motion`) | Sonda nueva en verde |
| **F2.10** | **«Simular este circuito»** (D-8, N-03): en el Traductor, con `netlistToSim()` (`js/analog/convert.js`, 15 pruebas); lo que no tiene equivalente se **enseña** (lista de piezas que el Simulador aún no tiene), no se calla. Y el resultado del solver vuelve al panel de revisión del Traductor (reglas `I_OVER`/`P_OVER`) | En `index.html` el botón abre `simulador.html` con el mismo circuito midiendo igual; la revisión muestra corrientes |

**Puerta de la fase 2**: §0.4 + `parts-datasheet.test.js`, `translator-fuzz`,
`t-3d-parity` limpia, las 34 fichas con todos los «sí». Publica.

---

<a id="fase-3"></a>
## Fase 3 · Electrónica digital (tabla, compuertas, 74xx, Arduino)

Página `digital.html`; código `js/digital/` (28 módulos; `app.js` tiene
≈ 6 200 líneas), `js/digital/lab/` (catálogo de **119 integrados** y la PLA,
`engine.js`), `js/digital/arduino/` (compilador, micro, IDE, Blockly, placas).

| # | Qué | Cómo | Hecho cuando |
| --- | --- | --- | --- |
| **F3.1** | **Los 119 integrados contra su hoja** | Para cada chip de `js/digital/lab/catalog.js` y `catalog-more.js`: hoja del fabricante (TI `SN74LSxx`/`SN74HCxx` primero; si TI no lo fabrica, onsemi o Nexperia), y en `tests/fixtures/hojas/74xx/<chip>.json`: patillaje completo (VCC y GND incluidas: 14/16/20 patas), **tabla de funciones** de la hoja, tipo de salida (tótem, colector abierto, tres estados), y para los secuenciales el flanco activo, las entradas asíncronas (clear/preset y su prioridad) y la secuencia de cuenta. `tests/catalog-datasheet.test.js` (nueva) compara patas y **simula la tabla de funciones entera** contra el motor (`engine.js`). Incluye D-17: el **7477** (hoy «sin verificar») y las patas del **ESP32 DevKit** y la **Pico** contra Espressif y Raspberry Pi | 119/119 con fixture y tabla de funciones en verde; el 7477 deja de estar marcado o queda marcado con motivo citado |
| **F3.2** | **Símbolos de puertas e integrados** | Formas distintivas IEEE 91 (§1.3) para NOT/AND/OR/NAND/NOR/XOR/XNOR de 2–4 entradas; integrados como rectángulo con patas numeradas como la hoja; los mismos en el esquemático, el 2D, el 3D, el SVG/PNG/PDF exportados (`chip-symbols.test.js`, `t-digital-symbols`) | Prueba de igualdad de símbolos entre las cuatro salidas |
| **F3.3** | **Álgebra correcta** | QM + Petrick: hoy exhaustivo hasta 4 variables (`logic-proof.test.js`). Amplía a 5 y 6 variables con 2 000 funciones aleatorias (semilla fija) y **con indiferencias**; comprueba que SOP, POS, sólo-NAND y sólo-NOR son equivalentes a la tabla por fuerza bruta y que la SOP es **mínima** (comparar con Petrick exhaustivo en 4 variables); expresiones escritas a mano (precedencia, `'`, `¬`, `!`, `·`, `+`, `⊕`, paréntesis) con un parser probado contra 200 expresiones | Todo en verde |
| **F3.4** | **Tabla ↔ circuito ↔ placa** | La cadena entera: tabla → esquema de puertas → integrados reales → placa → simulación da **la misma tabla** (`logic-proof` ya lo hace con ejemplos: hacerlo con 300 tablas aleatorias de 2–5 entradas y 1–3 salidas); «Tabla desde el circuito» al revés | 300/300 |
| **F3.5** | **El laboratorio (placa digital)** | Reglas eléctricas con cita (§1.1 cat. 30 y las hojas): entrada TTL LS al aire = 1 (y aviso del ERC), salidas unidas = conflicto, fan-out ≤ 10 LS, VCC y GND de cada chip obligatorias (sin ellas el chip no funciona y se dice), reloj (frecuencias, flancos), interruptores con rebote opcional, displays de 7 segmentos de ánodo y cátodo común con su patillaje, LED con resistencia. `t-lab-drives`, `t-lab-save`, `t-lib-wiring`, `t-pla`, `t-bus`, `t-clock`, `t-display*` | Cada regla con prueba |
| **F3.6** | **Biblioteca de componentes del esquemático** | Buses 1–32 bits, plexores, aritmética, memoria, biestables, contadores, RAM/ROM, E/S (`docs/BIBLIOTECA-DIGITAL.md`): cada componente con prueba de comportamiento contra su definición del libro (cat. 30) y su límite documentado; subcircuitos anidados (3 niveles, ida y vuelta por JSON); hojas múltiples; editor de apariencia; exportar **VHDL**: cada `.vhd` se analiza con un parser propio y, si hay GHDL en `D:/tmp/bwtools`, se compila y se simula contra la tabla | Todo con prueba |
| **F3.7** | **Arduino: el lenguaje** | Contra la referencia oficial (docs.arduino.cc/language-reference): cada función de `docs/ARDUINO-COMPAT.md` con prueba de comportamiento (tipos del ATmega328P: `int` 16 bits con desbordamiento real, `long` 32, `float` 32; `millis`/`micros`/`delay` con el reloj virtual; `digitalWrite`/`Read`, `pinMode` con `INPUT_PULLUP`; `analogRead` 10 bits en el Uno y 12 en el ESP32; `analogWrite` sólo en las patas PWM de cada placa —Uno: 3, 5, 6, 9, 10, 11—; `tone`; interrupciones `attachInterrupt` en las patas que permite cada placa; `Serial`); lo no soportado da **error con línea** y no un fallo silencioso | `arduino.test.js` y familia ampliados; cada fila de `ARDUINO-COMPAT.md` enlaza su prueba |
| **F3.8** | **Arduino: placas y piezas** | Uno, ESP32 y Pico dibujados y mapeados según su documentación oficial (patas, LED_BUILTIN, PWM, ADC, 3,3 V vs 5 V con aviso); las 7 piezas (servo SG90, HC-SR04, potenciómetro, LDR, DHT11, LCD 16×2 I²C, WS2812) con su hoja: ángulo/pulso del SG90 (544–2400 µs), `pulseIn` del HC-SR04 (58 µs/cm), rango del DHT11 (0–50 °C, 20–90 %), memoria del HD44780 (40 columnas), orden de color GRB de la WS2812; sus librerías contra su documentación (Servo, DHT de Adafruit, LiquidCrystal_I2C, Adafruit_NeoPixel) | Cada pieza con fixture y prueba |
| **F3.9** | **Blockly, depurador, trazador** | Los bloques generan **el mismo C++** que se escribiría a mano y compila (`blocks.test.js`); pausa, paso a paso, puntos de ruptura, variables globales (`t-debug`); el trazador serie | Todo en verde |
| **F3.10** | **Cada botón del entorno digital** | Con F1.1: las cinco pestañas, la barra de cada una, los menús Archivo/Edición/Proyecto/Simular/Ayuda **entrada por entrada** (`t-menu-all`, `t-menu-parity`), el selector de integrados con buscador, «Generar circuito», «Tabla desde el circuito», CSV, Guardar/Abrir, Deshacer/Rehacer, Fijar, retos (barra del reto) | 0 entradas sin efecto |
| **F3.11** | **El código** | `js/digital/app.js` (≈ 6 200 líneas) se parte por responsabilidades (tabla, esquemático, laboratorio, menús, persistencia) **sin cambiar comportamiento** (todas las pruebas de F3 en verde antes y después); revisión F7.1 de todo `js/digital/` | `app.js` < 1 500 líneas; revisión registrada |

**Puerta de la fase 3**: §0.4 + `catalog-datasheet` 119/119 + F3.3–F3.4.
Publica.

---

<a id="fase-4"></a>
## Fase 4 · Simulador analógico (botones, optimización, lo que falta)

Página `simulador.html`; código `js/sim/` (17 módulos). **Aquí falta mucho
trabajo**: esta fase deja los botones y el código impecables y, además, la
lista ordenada de lo que falta, empezando por lo más útil.

| # | Qué | Cómo | Hecho cuando |
| --- | --- | --- | --- |
| **F4.1** | **Cada botón** | Esquemático/2D/3D, Seleccionar, Cable, Rotar, Borrar, Limpiar, Medidas, Corriente, Simular, Osciloscopio, Ejemplo, Insertar, la paleta entera, el panel de cada pieza (cada campo con sus unidades y límites), los nodos, el polímetro (V, A, Ω; en serie y en paralelo), el generador (seno, cuadrada, triangular; amplitud, frecuencia, offset), el osciloscopio (2 canales, V/div, tiempo/div, disparo, medidas Vpp/media/f) | F1.1 en verde aquí; `t-sim-buttons`, `t-scope`, `t-gizmo`, `t-555`, `t-ficha`, `t-brillo` |
| **F4.2** | **Correcto contra los libros** | Cada ejemplo y cada pieza con su caso analítico citado (§1.1): divisor, serie/paralelo, LED (Shockley con Is y n del modelo), diodo, carga RC (τ, 63,2 % en τ), RL, filtro RC en fc (−3 dB, −45°), rectificador de media onda (pico menos Vf, rizado con C), 555 astable (f = 1,44/((R1+2R2)C), ciclo de trabajo) y monoestable (T = 1,1RC). Tolerancia ≤ 1 % frente a la fórmula salvo lo que la fórmula aproxima (citar) | `transient.test.js` y familia con la regla citada en cada caso |
| **F4.3** | **Instrumentos como los de verdad** | Polímetro ideal (V: resistencia ∞; A: 0) y la opción realista con resistencia interna de la hoja de un polímetro común; osciloscopio con disparo por flanco y nivel, acoplamiento CC/CA; coherente con §1.1 cat. 50 | Pruebas por instrumento |
| **F4.4** | **Optimización del motor** | Perfilar `solver.js` y `transient.js` con circuitos de 10, 50 y 200 nodos: (a) factorizar una vez lo que no cambia (ya se hace) y reutilizar la estructura; (b) matriz dispersa (CSR) cuando n > 30; (c) paso de tiempo adaptativo con control de error (LTE) en lugar de paso fijo; (d) Newton con limitación de paso para diodos (la trampa de Shockley de `AGENTS.md`); (e) nada de redibujar el lienzo entero por paso. Presupuestos: 200 nodos en CC < 30 ms; transitorio de 1 000 pasos de 50 nodos < 200 ms; la página fluida (≥ 50 FPS) con la corriente animada | Cifras antes/después en `ESTADO.md`; presupuestos cumplidos |
| **F4.5** | **El código** | Revisión F7.1 de todo `js/sim/`; `app.js` partido si > 1 500 líneas; sin fugas al cambiar de vista; `store.js` (la trampa de los dos filtros: tipo y campo) con prueba para cada tipo | Revisión registrada |
| **F4.6** | **Lo que falta, en orden** (cada uno con símbolo IEEE 315, hoja, modelo citado, prueba analítica y plantilla): 1) **transistor NPN/PNP** (Ebers-Moll, con β de la hoja del 2N2222A/2N2907A); 2) **zener**; 3) **potenciómetro**; 4) **operacional** (ideal y con saturación a los raíles; LM358 de la hoja); 5) **comparador** (LM311); 6) **interruptor y pulsador** con rebote opcional; 7) **transformador** (relación de espiras, ideal); 8) **puente rectificador** y **regulador 7805**; 9) **LDR y termistor** (con su curva); 10) **zumbador y motor** como cargas. Las piezas que ya existen en el Traductor (F2.1) reutilizan su ficha | Cada pieza añadida con su prueba y su plantilla (F6) |
| **F4.7** | **Guardar, abrir, compartir** | `store.js`, `.breadwire.json` del Simulador con el esquema de `formato/` (hoy sólo el Traductor y el Digital lo usan: unificar), compartir por URL, versiones | Ida y vuelta sin pérdida para todas las piezas |
| **F4.8** | **Insertar en otras webs** (D-12, T5): `simulador.html?embed=1` y `circuitos.html?embed=1` se dejan enmarcar (`frame-ancestors` y `X-Frame-Options` sólo para esas dos rutas en `vercel.json`), sin tocar el almacén del visitante; página de prueba local con el `<iframe>` | `t-csp` con el caso nuevo |

**Puerta de la fase 4**: §0.4 + F4.2 con citas + presupuestos de F4.4.
Publica.

---

<a id="fase-5"></a>
## Fase 5 · Análisis de circuitos: el simulador de fasores e impedancias

Página `circuitos.html`; código `js/circuitos/` (6 módulos, ≈ 1 800 líneas:
`complex.js`, `analysis.js`, `calc.js`, `examples.js`, `store.js`, `app.js`).
Hoy resuelve CC y CA con fasores, Thévenin, potencia compleja y Bode con 10
tipos de pieza (`resistor`, `capacitor`, `inductor`, `impedance`, `vsource`,
`isource`, `vac`, `iac`, `switch`, `ground`).

**La idea**: un simulador en el que sea **muy fácil** montar y resolver un
circuito de **cualquier tamaño** con impedancias y fasores, **con la lógica
real** de la teoría de circuitos —la de los libros de la categoría 10–13—, y
que además **enseñe** cómo se resuelve. Esta fase lo define entero.

### F5.1 · Las reglas (estrictas)

Este entorno se basa **sólo** en las reglas de `REGLAS-ELECTRONICA.md` §CA y
§CC, con cita. En concreto:

- **Fasores**: `v(t) = Vm·cos(ωt + φ)` ↔ `V = Vm∠φ` (pico) o `V = (Vm/√2)∠φ`
  (eficaz). breadwire trabaja en **eficaz por defecto** y lo dice en la
  pantalla (hoy hay un selector «Eficaces (RMS)»: se mantiene y todo resultado
  dice en qué está). Convención del **coseno** (Sadiku, Hayt): documentarlo.
- **Impedancias**: `Z_R = R`, `Z_L = jωL`, `Z_C = 1/(jωC) = −j/(ωC)`; admitancias
  `Y = 1/Z`; asociación serie y paralelo; ω = 2πf.
- **Leyes**: KCL y KVL en fasores; Ohm fasorial `V = Z·I`.
- **Potencia**: `S = V·I*` (eficaces) = P + jQ; `|S|` aparente; fp = cos(θv − θi)
  con «en atraso/adelanto»; **balance de Tellegen**: la suma de S entregada =
  la suma de S absorbida (hoy ya se comprueba: mantenerlo en pantalla).
- **Teoremas**: Thévenin y Norton entre **dos nodos cualesquiera** (no sólo
  respecto a tierra), superposición (también con fuentes de **frecuencias
  distintas**, sumando en el tiempo, nunca fasores de ω distintas), máxima
  transferencia de potencia (`Z_L = Z_th*`).
- **Resonancia**: serie y paralelo, ω0 = 1/√(LC), Q, ancho de banda.
- **Trifásicos**: secuencia positiva, Y y Δ, equilibrados y desequilibrados,
  tensiones de línea y de fase (`V_L = √3·V_F∠30°` en Y), potencia trifásica,
  neutro con y sin impedancia.
- **Acoplamiento magnético**: inductancia mutua `M`, convención de puntos,
  transformador ideal (relación n, reflexión de impedancias `Z' = Z/n²`).

### F5.2 · El motor: análisis nodal modificado en complejos

| # | Qué | Cómo | Hecho cuando |
| --- | --- | --- | --- |
| **F5.2a** | **`js/circuitos/mna.js`** (nuevo) | Ensambla la matriz MNA compleja por *stamps* (uno por tipo de elemento, en `elements.js`, F5.3): nodos + una incógnita por fuente de tensión, fuente dependiente con tensión, inductor acoplado y transformador ideal. Resuelve con **LU con pivoteo parcial** en complejos (`complex.js`); dispersa (CSR) por encima de 40 incógnitas. Detecta y **explica** los circuitos imposibles: nodo flotante (sin camino a tierra), lazo de fuentes de tensión, corte de fuentes de corriente, matriz singular por valores cero (L o C = 0 a ω ≠ 0), y señala las piezas implicadas | Pruebas de cada caso imposible con su mensaje |
| **F5.2b** | **Varias frecuencias** | Si hay fuentes de ω distintas: se resuelve una vez por frecuencia (más la CC) con las demás anuladas (tensión → corto, corriente → abierto) y se suma **en el tiempo**; la pantalla lo dice («hay 2 frecuencias: los fasores se dan por frecuencia y la forma de onda total es la suma») | Caso del libro con dos frecuencias en verde |
| **F5.2c** | **Exactitud** | Error relativo ≤ 1e-9 frente a la solución exacta en circuitos construidos con solución cerrada; residuo `‖A·x − b‖ / ‖b‖` < 1e-10 comprobado tras cada resolución (si no, aviso de mal condicionamiento) | Prueba de residuo en todos los ejemplos |
| **F5.2d** | **Tamaño y velocidad** | Generador de redes en escalera y malla de 10, 50, 100, 200 y 500 nodos: 200 nodos < 50 ms; barrido de 200 frecuencias de un circuito de 50 nodos < 1 s (reutilizando la estructura simbólica de la matriz) | Presupuestos cumplidos |

### F5.3 · Los elementos (con su símbolo, sus patas y su stamp)

Cada uno: símbolo IEEE 315 (§1.3, el mismo que en el Traductor y el
Simulador), patas con nombre, unidades y prefijos, stamp MNA citado, prueba.

| Elemento | Estado | Parámetros |
| --- | --- | --- |
| Resistencia | hay | R (Ω) |
| Bobina | hay | L (H); opcional resistencia serie |
| Condensador | hay | C (F) |
| Impedancia | hay | Z como `a+bj` o `m∠θ` |
| **Admitancia** | nueva | Y (S) |
| Fuente de tensión CC / CA | hay | V, (CA: magnitud, fase, f; eficaz/pico) |
| Fuente de corriente CC / CA | hay | I, (CA: igual) |
| **Fuentes dependientes** VCVS, VCCS, CCVS, CCCS | nuevas | ganancia (μ, g, r, β); la variable que las controla se elige pulsando la pieza o el par de nodos |
| **Bobinas acopladas** | nueva | L1, L2, M (o k), puntos |
| **Transformador ideal** | nuevo | n = N1/N2, puntos |
| **Operacional ideal** | nuevo | cortocircuito virtual (V+ = V−, corriente de entrada 0) |
| Interruptor | hay | abierto/cerrado |
| Tierra | hay | — |
| **Voltímetro, amperímetro y vatímetro ideales** | nuevos | se colocan en el circuito y leen (el vatímetro: P media) |
| **Fuente trifásica** | nueva | V de fase o de línea, secuencia, Y o Δ, f |
| **Carga trifásica** | nueva | Z por fase, Y o Δ |

### F5.4 · Que sea **muy fácil** (interfaz)

| # | Qué | Hecho cuando |
| --- | --- | --- |
| **F5.4a** | **Valores como se escriben en clase**: `4k7`, `4.7k`, `10µ`, `10u`, `2m`, `1M` (mega) vs `1m` (mili) bien distinguidos, `2+3j`, `2+j3`, `10∠30`, `10<30`, `10@30°`, con la unidad opcional; el campo muestra lo entendido («4,7 kΩ») y rechaza lo ambiguo con un mensaje | Parser con 200 entradas de prueba |
| **F5.4b** | **Circuitos grandes cómodos**: seleccionar varios (rectángulo), copiar/pegar, duplicar, girar, alinear, mover en grupo, zoom a la selección, buscar una pieza por nombre, nombres automáticos (R1, R2…), etiquetas de nodo editables, un nodo con nombre = todos los puntos con ese nombre unidos (para no tirar cables largos) | Sonda con un circuito de 60 piezas montado por script |
| **F5.4c** | **Resultados donde se miran**: al pulsar una pieza, su V, I, Z, S (rectangular y polar, eficaz, con unidades y prefijos); al pulsar un nodo, su tensión y «Thévenin visto desde aquí»; tabla de todos los resultados exportable a CSV; diagrama fasorial de las tensiones y corrientes elegidas; Bode (magnitud en dB y fase) del cociente que se elija (tensión de un nodo / fuente) | Cada vista con su sonda |
| **F5.4d** | **Que enseñe**: botón «Cómo se resuelve» que muestra el método paso a paso con **los números de este circuito**: impedancias de cada pieza a esta ω, las ecuaciones de nodos (o de mallas, a elegir) escritas, la matriz, la solución y la comprobación del balance de potencias. Es lo que convierte breadwire en una herramienta de clase | Para los 8 ejemplos, la explicación coincide con la resolución hecha a mano del libro citado |
| **F5.4e** | **Calculadora compleja** (`calc.js`): operaciones con fasores, conversión rectangular ↔ polar, paralelo `∥`, historial; entiende lo mismo que F5.4a | Pruebas de la calculadora con 100 expresiones |
| **F5.4f** | **Símbolos y rótulos de clase**: polaridad de cada fasor (`+`/`−` y flecha de corriente) dibujada en el esquema, sentido de referencia elegible | Revisión visual con `t-visual` |

### F5.5 · El banco de problemas de los libros (la validación)

Lo que demuestra que el entorno sigue «la lógica real»:

1. WB elige **al menos 60 problemas resueltos** de los libros de §1.1 —20 de
   CC (cat. 10–11), 25 de CA monofásica (cat. 11–12: Sadiku, Hayt, Boylestad,
   Edminister Schaum, Rairán), 10 de trifásicos (Bachiller-Cano-Moreno) y 5 de
   acoplamiento/transformador (Hayt, Spinadel)—, **variados** en tamaño (de 2 a
   ≥ 15 elementos) y en lo que piden (tensiones, corrientes, potencias,
   Thévenin, fp, resonancia).
2. Por cada uno, en `tests/fixtures/circuitos/libro/<id>.json`: la **cita**
   exacta, el circuito (piezas, valores, nodos) y **las respuestas del libro**
   con las cifras que da el libro. **Nada del enunciado en texto.**
3. `tests/circuitos-libro.test.js` monta cada circuito con el motor y compara
   con la respuesta del libro con la tolerancia del redondeo del libro (si el
   libro da 3 cifras significativas, ±0,5 en la última). Si breadwire y el
   libro no coinciden: (a) revisar el montaje del fixture; (b) resolver a mano;
   (c) si el error es del libro (las erratas existen), apuntarlo con la
   corrección y la demostración en el fixture (`erratum`), nunca cambiar el
   motor para «acertar» un número mal impreso.
4. Los 8 ejemplos actuales entran en el banco con su cita.

### F5.6 · El código y las pruebas

`js/circuitos/` reorganizado en `complex.js`, `parse.js` (F5.4a), `elements.js`
(stamps), `mna.js`, `analysis.js` (resultados, potencias, Thévenin/Norton),
`sweep.js` (Bode), `threephase.js`, `explain.js` (F5.4d), `app.js` (sólo la
interfaz), `store.js`. Cada módulo puro con su suite. `circuitos.test.js` (15)
se conserva y crece. Revisión F7.1.

**Puerta de la fase 5**: §0.4 + `circuitos-libro.test.js` 60/60 + presupuestos
de F5.2d + F5.4 con sus sondas. Publica.

---

<a id="fase-6"></a>
## Fase 6 · Plantillas, retos y lecciones

Hoy: **22 plantillas** (4 digitales en `ejemplos/index.json`; 2 del
Traductor, 8 del Simulador y 8 de Análisis en `ejemplos/entornos.json`),
**10 retos** (todos digitales, `ejemplos/retos/index.json`) y **1 lección**
(ley de Ohm, `ejemplos/lecciones/index.json`). Les falta trabajo.

### F6.1 · Cada plantilla, comprobada

Una plantilla está terminada cuando: abre sin error en su entorno; el ERC da 0
errores; simula; **sus valores coinciden con la regla citada** (p. ej. «Divisor
de tensión: Vout = Vin·R2/(R1+R2) = 4,5 V», Boylestad cap. 5); tiene nivel,
tiempo estimado, objetivo de aprendizaje en una frase, miniatura actualizada y
sus textos en `en` y `ja`. `tests/templates-all.test.js` (nueva) abre y comprueba
**todas** con su valor esperado; `t-templates` las recorre en la interfaz.

### F6.2 · Las que faltan (con lo que ya hay en cada entorno)

| Entorno | Nuevas | Qué demuestra cada una (valor esperado con su regla) |
| --- | --- | --- |
| **Traductor** (+8) | LED con pulsador · potenciómetro como divisor · transistor NPN como interruptor de un LED · regulador 7805 con sus condensadores · puente rectificador con condensador de filtro · zener como regulador · LM358 amplificador no inversor (G = 1 + Rf/Ri) · LM311 comparador con LDR (luz nocturna) · Arduino Uno con LED en D13 y su resistencia · termistor en divisor | Que el montaje respeta la hoja (patillaje, polaridad, condensadores del 7805, pulsador cruzando el canal) y la corriente del LED ≤ la de su hoja |
| **Simulador** (+6, y las de F4.6 al añadir piezas) | 555 astable con LED · 555 monoestable · RL transitorio · RLC subamortiguado (con el osciloscopio) · puente de Wheatstone equilibrado · fuente de corriente con resistencia | f y ciclo del 555; τ = L/R; ωd y sobreoscilación del RLC; puente equilibrado: 0 V |
| **Análisis** (+10) | Superposición · Norton · máxima transferencia de potencia · resonancia serie · resonancia paralelo · trifásico equilibrado Y–Y · trifásico desequilibrado con neutro · transformador ideal y reflexión de impedancias · fuente dependiente · dos frecuencias (F5.2b) | Cada uno con el problema resuelto del libro que lo respalda (F5.5) |
| **Digital** (+8) | Contador 74161 con display de 7 segmentos · decodificador 74138 · sumador de 4 bits 7483 · comparador 7485 · multiplexor 74151 · divisor de frecuencia con biestables JK · semáforo con Arduino · servo con potenciómetro y Arduino | Tabla de funciones de la hoja (F3.1) y comportamiento del Arduino (F3.7–F3.8) |

### F6.3 · Retos en los cuatro entornos

Hoy sólo el digital corrige (`js/challenge.js`). Hay que hacer un corrector por
entorno, con el mismo formato de reto (`ejemplos/retos/index.json`, campo
`env`):

- **Traductor**: «monta un LED que no se queme con una pila de 9 V» → se
  corrige con el ERC **y** la corriente simulada (≤ If de la hoja).
- **Simulador**: «consigue 3,3 V a partir de 5 V con dos resistencias de la
  serie E12» → se mide el nodo.
- **Análisis**: «halla el equivalente de Thévenin entre A y B» → el alumno
  escribe Vth y Zth y se compara con el motor (tolerancia 1 %).
- **Digital**: los 10 actuales, revisados, más 6 (decodificador 3 a 8, contador
  módulo 6, detector de secuencia, comparador de 2 bits, sumador completo, mux
  4 a 1).

Al menos **5 retos por entorno**, cada uno con su solución de referencia
comprobada por la prueba y su pista.

### F6.4 · Lecciones

De 1 a **12 lecciones**, cada una en los entornos que toque, con 3–5 pasos y
una pregunta de comprobación por paso: ley de Ohm (existe) · leyes de Kirchhoff ·
divisor de tensión y de corriente · serie y paralelo · el condensador (RC) ·
el diodo y el LED · el transistor como interruptor · lógica booleana y puertas ·
mapas de Karnaugh · biestables y contadores · fasores e impedancia · potencia en
alterna y factor de potencia. Cada pregunta con su respuesta comprobada por
prueba y su cita.

**Puerta de la fase 6**: §0.4 + `templates-all.test.js` + los correctores de
retos con sus soluciones. Publica.

---

<a id="fase-7"></a>
## Fase 7 · El código entero, línea a línea

### F7.1 · La revisión (todos los ficheros de `js/`, `api/`, `translator.js`, `sw.js`, `tools/`)

`docs/verificacion/revision-codigo.md`: una fila por fichero (fichero, líneas,
fecha, hallazgos, commit del arreglo). Se lee **cada línea** buscando:

1. **Lógica**: ramas inalcanzables, condiciones invertidas, `==` donde va
   `===`, comparaciones con `NaN`, división por cero, `parseInt` sin base,
   coma flotante comparada con `===`, bucles que pueden no terminar,
   recursión sin tope, `Array.sort` sin comparador sobre números, mutación de
   argumentos o de constantes compartidas, estados imposibles que no se
   rechazan, `try/catch` que se tragan un error sin decirlo.
2. **Fugas**: `addEventListener` sin quitar, `setInterval`/`setTimeout` sin
   parar (la trampa de `AGENTS.md`), `requestAnimationFrame` que sigue con la
   pestaña oculta, `MutationObserver`/`IntersectionObserver` sin desconectar,
   geometrías y texturas de three.js sin `dispose()`, cachés que crecen sin
   tope, `URL.createObjectURL` sin `revokeObjectURL`.
3. **Seguridad**: `innerHTML` con datos del usuario sin escapar (nombres de
   proyecto, de piezas, de subcircuitos, texto del asistente, contenido de un
   `.breadwire.json` o de una URL compartida); `eval`/`new Function` (el
   compilador de Arduino genera JS: comprobar que el código del alumno no
   puede salir de su caja); validación de todo lo que entra por archivo o URL
   (`schema-lite`); `api/bot.js` (tamaño de entrada, cuota, cabeceras);
   políticas RLS de `supabase/`; CSP de `vercel.json` (`t-csp`).
4. **Muerto y repetido**: los 35 *exports* sin uso de `audit-integrity` (usar o
   quitar), duplicados de `tools/dup-report.cjs` (PLAN viejo 1.10:
   `updateZoomLabel` y las 14 funciones de `protoboard3d.html`).
5. **Legibilidad**: nombres que digan lo que hacen, funciones de una sola
   cosa, comentarios que expliquen el porqué (el estilo de la casa), sin código
   comentado, sin `console.log` olvidados.

Cada hallazgo: prueba que lo demuestra → arreglo → commit (§0.3).

### F7.2 · Tipos

`@ts-check` en todos los módulos puros (motores: `translator.js` vía JSDoc,
`js/sim/solver.js`, `transient.js`, `js/circuitos/*`, `js/digital/qm.js`,
`lab/engine.js`, `arduino/compiler.js`, `js/design/erc.js`…) y
`npx -p typescript tsc -p jsconfig.json --noEmit` limpio (D-14), también en el
CI (`.github/workflows/test.yml`, paso nuevo).

### F7.3 · Limpieza

Borrar las cuatro islas de `js/digital/` y sus suites (D-9) tras confirmar con
`audit-integrity` que nada vivo las importa; `upload.js` fuera del paquete
(D-10); `classpack.js`, `pcb/board.js` y `auth/community.js` se quedan (tienen
prueba y plan), pero fuera del paquete publicado mientras ninguna página los
cargue; `ESTADO.md` §2 al día.

### F7.4 · Rendimiento (lo que dejó F1.11 y el plan viejo)

1. **Diccionarios por idioma** (PLAN viejo 3.1): `js/i18n.js` y `js/i18n-ja.js`
   (≈ 450 KB juntos) viajan en todas las páginas. Cargar sólo el del idioma
   activo; `DICT.es` sigue siendo la identidad. Ojo: 2 575 claves × 2 ficheros;
   un fallo deja claves duplicadas y gana la última en silencio — prueba que
   compare el conjunto de claves antes y después.
2. **Supabase sólo cuando hace falta** (3.3): `hasStoredSession()` sin crear el
   cliente; el SDK (218 KB) se carga al abrir la cuenta o al haber sesión.
3. **`protoboard3d.html`** (3.4): su JS en línea a `js/protoboard3d/*.js` y
   three.js pedido después del primer pintado.
4. Lo que F1.11 haya dejado fuera de presupuesto.

Cada uno con cifras antes/después en `ESTADO.md`.

### F7.5 · Cobertura

`tools/coverage-map.cjs`: toda función exportada tiene al menos una prueba que
la ejecuta; las que no, se prueban o se quitan.

**Puerta de la fase 7**: §0.4 + `tsc` limpio + revisión de **todos** los
ficheros registrada. Publica.

---

<a id="fase-8"></a>
## Fase 8 · Cierre: la 1.0.0

| # | Qué | Hecho cuando |
| --- | --- | --- |
| **F8.1** | **Documentación al día**: `README.md`, `AGENTS.md` (cifras, trampas nuevas aprendidas en este plan), `docs/PROYECTO.md`, `DISENO.md`, `REGLAS-ELECTRONICA.md`, `FUENTES.md`, `ARDUINO-COMPAT.md`, `BIBLIOTECA-DIGITAL.md`, `ESTADO.md` (medido), `CHANGELOG.md` | Ningún número sin medir |
| **F8.2** | **Versión 1.0.0** en `js/digital/app.js`, la portada (y sus claves `en`/`ja`), `docs/PROYECTO.md`, `ESTADO.md`; la etiqueta «beta» de la portada se quita **sólo** si todas las puertas de las fases 1–7 están en verde | La versión dice lo que es |
| **F8.3** | **La puerta final**: §0.4 entera, **dos veces seguidas** sin un rojo (para descartar sondas inestables); publicar; comprobar el sitio con todas las sondas `--dist` contra la URL publicada | Dos pasadas limpias y el sitio comprobado |
| **F8.4** | **Informe final** en `docs/verificacion/INFORME-1.0.0.md`: qué se verificó, contra qué fuente, con qué prueba, qué quedó bloqueado (§0.5) y por qué, y la lista de §0.8 | Existe y está enlazado desde `README.md` |

---

<a id="anexos"></a>
## Anexos

### Anexo A · Inventario de piezas

**A.1 · Traductor (34, `js/editor/components.js`)** — y la pieza real de
referencia **propuesta** (F2.1 la confirma con la hoja o la cambia):

| Tipo | Pieza de referencia propuesta | Hoja de |
| --- | --- | --- |
| `battery` | pila de 9 V (6LR61) con broche | fabricante de la pila (Energizer/Duracell) |
| `vsource`, `isource`, `vsource_ac`, `isource_ac` | fuentes ideales | — (símbolo IEEE 315) |
| `gnd` | tierra | — |
| `resistor` | película de carbón ¼ W axial | Yageo CFR-25 / Vishay |
| `potentiometer` | 10 kΩ, patas 1-W-3 | Bourns (PTV09 o 3386) |
| `pushbutton` | táctil 6 × 6 mm, 4 patas | Omron B3F |
| `switch` | deslizante SPDT o SPST (decidir y dibujar) | C&K OS102011MS2Q |
| `diode` | 1N4148 / 1N4007 | Vishay / onsemi |
| `led` | 5 mm por color | Kingbright L-53 |
| `zener` | 1N4733A (5,1 V) | Vishay / onsemi |
| `photodiode` | BPW34 | Vishay |
| `npn`, `transistor` | 2N2222A o BC547 (decidir; TO-92) | onsemi |
| `pnp` | 2N2907A o BC557 | onsemi |
| `capacitor` | cerámico | Vishay / Murata |
| `capacitor_el` | electrolítico radial | Nichicon / Panasonic |
| `inductor` | bobina axial | Bourns |
| `fuse` | fusible de vidrio 5 × 20 mm | Littelfuse |
| `thermistor` | NTC 10 kΩ (B = 3977) | Vishay NTCLE100E3 |
| `ldr` | GL5528 | fabricante de la LDR (si no hay hoja del fabricante: «sin verificar») |
| `buzzer` | zumbador activo/pasivo (decidir; polaridad) | TDK / CUI |
| `motor` | motor CC pequeño | fabricante |
| `regulator` | L7805 (TO-220: IN, GND, OUT) | STMicroelectronics |
| `lm311` | LM311 (DIP-8) | Texas Instruments |
| `lm358` | LM358 (DIP-8) | Texas Instruments |
| `opamp` | operacional genérico (símbolo) y uA741 si se coloca en placa | Texas Instruments |
| `acs712` | ACS712 (SOIC-8 o módulo: decidir qué se dibuja) | Allegro MicroSystems |
| `transformer` | transformador con toma de primario y secundario, puntos | fabricante |
| `bridge` | puente DB107 o W04G | Vishay / Diodes |
| `mcu` | Arduino Uno R3 (A000066) | docs.arduino.cc |
| `display` | LCD 16×2 HD44780, 16 patas | Hitachi (vía distribuidor oficial) |

**A.2 · Simulador (12, `js/sim/store.js` `TIPOS`)**: `vsource`, `isource`,
`resistor`, `diode`, `led`, `switch`, `ground`, `capacitor`, `inductor`,
`fgen`, `meter`, `ne555` (+ los de F4.6).

**A.3 · Análisis (10 hoy)**: `resistor`, `capacitor`, `inductor`, `impedance`,
`vsource`, `isource`, `vac`, `iac`, `switch`, `ground` (+ los de F5.3).

**A.4 · Digital**: 119 integrados (`js/digital/lab/catalog*.js`), la biblioteca
del esquemático (`js/digital/lib.js`), las 3 placas (`boards.js`) y las 7 piezas
de Arduino.

### Anexo B · Ficha de verificación de una pieza

```markdown
### <tipo> — <pieza de referencia>
- Hoja: <fabricante>, <referencia>, rev. <x>, <URL>, consultada <fecha>, págs. <n>
- Símbolo IEEE 315 correcto (forma, polaridad, rótulos): sí/no — <nota>
- Patas = hoja (nombres y numeración): sí/no
- Encapsulado y patillaje físico = hoja (2D y 3D): sí/no
- Huella: paso de 2,54 mm y separación real: sí/no
- Polaridad visible en 2D y 3D: sí/no
- Valores por defecto y máximos de la hoja en ERC y ficha: sí/no
- Exportación SPICE / KiCad / Wokwi coherente: sí/no
- Fixture `tests/fixtures/hojas/<pieza>.json`: sí/no
- Prueba: <suite o sonda> en verde: sí/no
```

### Anexo C · Órdenes

```bash
TEMP=D:\tmp TMP=D:\tmp node tools/test.js [--fast]
node tools/audit-integrity.cjs ; node tools/audit-catalog.cjs ; node tools/audit-pages.cjs
NODE_PATH=D:/tmp/bwbuild/node_modules node tools/build-deploy.js --keep
NODE_PATH=D:/tmp/bwbuild/node_modules node tools/audit-dist.cjs
TEMP=D:\tmp TMP=D:\tmp node tools/run-probes.cjs [filtro…] [--dist dist]
node tools/serve.js 3110 --root=dist          # el paquete, con la nube
BW_URL=https://breadwire-beta.vercel.app node tools/t-dist-pages.cjs
node tools/shots-temas.cjs [tema…]            # capturas de la portada por tema
```

### Anexo D · Las trampas que ya han pasado

Están en `AGENTS.md` §7: léelas antes de la fase 1. Las del 30 oct: el icono de
«Tu cuenta» sin clase (sólo se ve con la nube: probar contra `dist/`), los
`import` en línea sin `?v=` (`tests/asset-version.test.js`), la versión que no
cambiaba al cambiar el versionado (`deriveVersion` con `salt`), el foco del
ratón que nadie movía, Chrome 156 que dejó de abrir páginas.

### Anexo E · Las sondas que ya hay, por entorno

- **Global**: `t-home`, `t-gate`, `t-gear`, `t-a11y`, `t-mobile`,
  `t-i18n-scan`, `t-visual`, `t-csp`, `t-pwa`, `t-cache`, `t-fonts`, `t-head`,
  `t-account`, `t-projects`, `t-share`, `t-versions`, `t-lessons`,
  `t-misiones`, `t-ask`, `t-audit-features`, `t-empty`, `t-note`, `t-atajos`,
  `t-barra`, `t-splitter`, `t-catalog-ui`, `t-dist-*`.
- **Traductor**: `t-mount-2d`, `t-mount-3d`, `t-3d`, `t-3d-parity`,
  `t-3d-edit`, `t-easiest`, `t-translator-v10`, `t-edit2d`, `t-sch-edit`,
  `t-wire-via`, `t-rotate`, `t-guide`, `t-guia-pdf`, `t-captura`, `t-netview`,
  `t-flow3d`, `t-file`, `t-shopping`, `t-wokwi`, `t-rails-freeze`,
  `t-both-ways`, `t-sync`, `t-board-views`, `t-buttons`.
- **Digital**: `t-buttons-digital`, `t-buttons-digital2`, `t-menu`,
  `t-menu-all`, `t-menu-parity`, `t-chips`, `t-all-chips`, `t-ttl`,
  `t-digital-symbols`, `t-digital-rows`, `t-digital-bands`, `t-lab-drives`,
  `t-lab-save`, `t-lib-wiring`, `t-pla`, `t-bus`, `t-clock`, `t-display`,
  `t-display3d`, `t-display3d-zoom`, `t-models-all`, `t-mute-parts`,
  `t-zorder`, `t-arduino`, `t-blocks`, `t-debug`, `t-placa`,
  `t-placa-dibujo`, `t-servo`, `t-sonar`, `t-analog`, `t-dht`, `t-lcd`,
  `t-ws2812`, `t-challenge`, `t-migrate`, `t-puerta-rota`.
- **Simulador**: `t-sim-buttons`, `t-sim-store`, `t-scope`, `t-gizmo`,
  `t-555`, `t-ficha`, `t-brillo`.
- **Análisis**: `t-templates` (parte). **Le faltan sondas propias**: F5.4.

### Anexo F · Formato de las filas del registro

`- **AAAA-MM-DD** · F<n>.<m> ✅ · <commit> · <qué, en una frase> · <cifra antes → después>`

---

<a id="registro"></a>
## Registro de cambios

- **2026-10-30**: plan definitivo escrito por CC para que WB lo ejecute solo.
  Sustituye al del 29 oct (`docs/historia/PLAN-hasta-2026-10-30.md`): sus
  pendientes están en F1.5 (1.9), F1.9 (1.3), F2.9 (2.5), F2.10 (2.3 y 2.6),
  F4.8 (2.7), F7.1 (1.10), F7.3 (D-9, D-10), F7.4 (3.1, 3.3, 3.4); lo que
  necesita cuentas externas o es demasiado grande para esta versión, en §0.8.
  Antes de entregarlo, CC dejó hecho lo que cortaba el trabajo autónomo: los 9
  `confirm()`/`prompt()` del navegador pasan a `js/ask.js` (sonda `t-ask` 18),
  `libros/` (11 GB) fuera de git, y `AGENTS.md`, `COORDINACION.md` y
  `knowledge.md` sin pasos de «pedir permiso».
