# Plan de verificación · breadwire 1.0

**Qué es.** La capa que a `planes/PLAN.md` le faltaba: **cómo se demuestra** que
cada cosa que ese plan manda construir está de verdad hecha, hasta la última
línea, y **cuándo se puede decir «terminado»**. `PLAN.md` dice qué se construye y
en qué orden; este documento dice cómo se prueba, qué se exige para cerrar y qué
huecos concretos hay hoy —medidos, no supuestos—.

**Quién manda:**

| Si discrepan en… | Manda |
| --- | --- |
| Qué se hace o en qué orden | `planes/PLAN.md` |
| Cómo se verifica o cuándo está terminado | **este documento** |
| Un dato medido (cuántas plantillas hay, cuántos botones) | **la realidad**, y se corrige el que esté mal |

**Los documentos y su papel:**

| Documento | Qué es |
| --- | --- |
| `planes/PLAN.md` | El plan de construcción (fases F0–F9): qué hace cada entorno y cómo |
| **`planes/PLAN-VERIFICACION.md`** (este) | La verificación, las puertas y la definición de terminado |
| `planes/ANALISIS-TEMARIO.md` | Los 168 temas de Circuitos 1 y 2 que Análisis tiene que cubrir |
| `planes/REGISTRO.md` | El libro mayor: una fila por unidad, con su estado |
| `planes/ESTADO.md` | La foto del día |
| `AGENTS.md` | Las reglas para tocar el código |

---

## §0 · Las reglas del juego

### 0.1 · Autonomía total: las decisiones ya están tomadas

WorkBuddy **no pide permiso**. Las decisiones que antes eran del dueño están
tomadas aquí, con su recomendación. Si aparece una que no está en esta tabla, se
aplica la regla de §0.6 y se sigue.

| # | Decisión | Tomada | Por qué |
| --- | --- | --- | --- |
| D-01 | ¿Qué plan manda? | `PLAN.md` en el qué y el orden; este en la verificación y el cierre | Son dos capas, no dos planes |
| D-02 | ¿Se puede tocar la interfaz? | Sí, toda | `COORDINACION.md` §2 desde el 30 oct |
| D-03 | ¿Se puede borrar código huérfano? | Sí, con fila en el registro | Un módulo que ninguna página carga y que el plan no reclama es deuda, no reserva |
| D-04 | ¿Se añaden dependencias? | **No** | Cero dependencias en ejecución es una promesa del producto |
| D-05 | ¿Se puede reescribir un módulo? | Sólo con su suite en verde antes y después | Sin red, no |
| D-06 | ¿Se borra una prueba que falla? | **Nunca** | Se arregla el código o se reescribe la prueba con motivo |
| D-07 | ¿Se toca `vendor/`? | No | Es de terceros; se actualiza entero o no se toca |
| D-08 | ¿Se toca `translator.js`? | Sí, con las 36 pruebas en verde antes y después | Es el producto principal |
| D-09 | ¿Se publica en Vercel? | Sí, al cerrar cada fase con su puerta en verde | Publicar es la prueba final |
| D-10 | ¿Se hacen commits? | Sí, uno por tarea, con el ID en el mensaje | Trazabilidad |
| D-11 | ¿Se crean cuentas externas? | **No** | Requiere al dueño; se marca y se sigue |
| D-12 | ¿Se gasta dinero? | **No** | Ni dominios, ni servicios, ni licencias |
| D-13 | ¿Se cambia el diseño visual? | Sólo dentro de los tokens de `css/tokens.css` | Coherencia |
| D-14 | ¿Se añaden idiomas? | No: es, en, ja | Cada idioma es una suite más |
| D-15 | ¿Qué se hace si una prueba falla por código de la otra mano? | Se arregla, y se anota en el registro | Ya no hay dos manos con zonas cerradas |
| D-16 | ¿Qué se hace con `libros/`? | Leer datos numéricos y citar; **nunca** copiar texto | Derechos de autor |
| D-17 | ¿Y si no hay hoja de datos del fabricante? | La pieza se marca **«sin verificar»** en la interfaz y se sigue | Nunca fingir una fuente |
| D-18 | ¿Y si breadwire y el libro no coinciden? | Se resuelve a mano; si el libro yerra, se apunta la errata en el fixture | El motor no se tuerce para acertar un número mal impreso |
| D-19 | ¿Cuándo se para el trabajo? | Sólo por: cuenta externa, dinero, decisión legal o riesgo de perder datos | Todo lo demás se resuelve solo |
| D-20 | ¿Qué se hace con un fallo que no se puede reproducir? | Se escribe la sonda que lo intenta; si no se reproduce en 3 intentos, se cierra con nota | No se persiguen fantasmas |

### 0.2 · El ritual de una tarea (no se salta ni un paso)

1. **Leer** la fila del registro y el código que se va a tocar. Entero.
2. **Reproducir**: escribir la prueba o la sonda que **falla** hoy. Si no falla,
   el fallo no existe y la tarea se cierra con nota.
3. **Arreglar** lo mínimo que hace pasar la prueba. Nada de paso.
4. **Verde**: la prueba nueva, su suite entera y las tres suites de humo
   (`imports`, `i18n`, `bw-check`).
5. **Mirar**: sonda de Chrome en la página tocada, a 1280 y a 375, con captura.
6. **Registrar**: fila del registro con estado, fecha, prueba y captura.
7. **Commit**: `V2.14 · pieza 1N4148 contra hoja` + qué y por qué en el cuerpo.
8. **Siguiente**.

Una tarea **no está hecha** si le falta cualquiera de los ocho. El registro lo
dice: una fila sin prueba o sin captura está en rojo y bloquea la puerta.

### 0.3 · Las puertas

Una fase no se cierra hasta que **todo** esto está en verde, en ese orden:

1. `node tools/test.js` — todas las suites, sin `--fast`.
2. `node tools/run-probes.cjs` — todas las sondas.
3. `node tools/cover-all.cjs` — los siete inventarios al 100 % (§2).
4. `node tools/build-deploy.js` y la URL publicada abierta de verdad, no sólo
   `localhost`.
5. `planes/ESTADO.md` y `CHANGELOG.md` al día.
6. El registro sin una sola fila en rojo de esa fase.

Si algo falla, no se pasa a la fase siguiente: se arregla. **No hay fases a
medias.**

### 0.4 · Prohibiciones

- Copiar texto de un libro. Se copian **datos y cifras**, con cita.
- Inventar una hoja de datos, un pinout, una dimensión o una cita.
- Silenciar un error con `catch {}` sin comentario y sin fila en el registro.
- Subir `dist/` a mano: lo genera el build.
- Tocar `backup/` o `shots/` a mano.
- Dejar una prueba en `skip` sin fecha y motivo.
- Commitear con el árbol sucio de otra tarea.

### 0.5 · Cuando algo no se puede verificar

Existe una tercera respuesta además de «bien» y «mal»: **«sin verificar»**. Se
usa cuando falta la fuente (una hoja que no existe, un dato que el libro no da).
Entonces:

1. La pieza o la función se marca `sin verificar` en el registro **y en la
   interfaz** (como hoy el 7477).
2. Se escribe qué falta exactamente y qué haría falta para cerrarlo.
3. Se sigue. Una fila «sin verificar» **no bloquea** la puerta; una fila vacía
   sí.

Lo que nunca se hace es escribir «verificado» sin la prueba que lo demuestra.

### 0.6 · Reglas de decisión para lo que este plan no prevé

En orden, se aplica la primera que decida:

1. ¿Lo prohíbe `AGENTS.md`? Se hace lo que dice.
2. ¿Lo resuelve una decisión de §0.1? Esa.
3. ¿Rompe una promesa visible del producto? No se hace.
4. ¿Se puede probar? Si no, no se hace todavía; se apunta.
5. ¿Es reversible con un commit? Se hace y se prueba.
6. Si no: se elige la opción **más conservadora** y se anota por qué.

### 0.7 · El registro

`planes/REGISTRO.md`, una fila por unidad de trabajo, generada por
`tools/cover-report.cjs` y rellenada a mano sólo en estado y notas:

```
| id | unidad | tipo | estado | prueba | captura | fecha | nota |
```

Estados: `hecho` · `sin verificar` · `roto` · `pendiente`. Una fila `pendiente`
de una fase cerrada es un fallo de la puerta.

### 0.8 · Git

- Una rama por fase: `fase-1-interfaz`.
- Un commit por tarea, con el ID delante.
- Antes de commitear: `git status` y `git diff --numstat`, siempre.
- Nunca `--no-verify`, nunca `--force` sobre `master`.
- `libros/` (11 GB), `dist/`, `backup/`, `shots/` y `.workbuddy-ai/` no entran
  nunca (ya están en `.gitignore`; comprobado).

### 0.9 · Triage: qué se arregla primero y qué no se toca

Todo fallo que aparezca entra en el registro **con un ID** antes de arreglarse.
Sin ID no existe, y lo que no existe se vuelve a encontrar dentro de un mes.

| Gravedad | Qué es | Qué hace |
| --- | --- | --- |
| **B-1 · Bloqueante** | La página no carga, un botón principal no hace nada, se pierden datos, el resultado es falso | Se para todo y se arregla **antes** de seguir. Bloquea la puerta |
| **B-2 · Grave** | Una función hace algo distinto de lo que promete, un mensaje engaña, un cálculo falla en un caso | Se arregla en la misma tarea; si no cabe, tarea propia en la misma fase |
| **B-3 · Menor** | Desalineación, texto cortado, un `title` que falta, un icono de 15 px | Se arregla en el barrido de la fase 1 |
| **B-4 · Cosmético** | Un matiz de color, un espacio de más | Se apunta y se arregla si sobra tiempo; **nunca** antes que un B-1 |
| **B-5 · Idea** | «Estaría bien que…» | No se hace. Va a `planes/ESTADO.md` como propuesta, sin tocar código |

**Regla de oro del triage**: un fallo encontrado se arregla **o** se registra.
Lo que no se hace nunca es verlo y seguir como si nada.

### 0.10 · El parte de fin de sesión

Cada vez que se para (porque toca, no porque se acabe), se escriben **cinco
líneas** en `planes/ESTADO.md` para que la sesión siguiente arranque sin
adivinar:

1. Qué tarea se estaba haciendo, por su ID.
2. En qué estado quedó: `hecho` · `sin verificar` · `roto` · `pendiente`.
3. Qué prueba o sonda lo demuestra (o qué falta para tenerla).
4. Qué se aprendió que no estaba escrito (una trampa nueva → Anexo H).
5. La siguiente tarea exacta, por su ID.

Sin esas cinco líneas, la sesión siguiente empieza leyendo código para
reconstruir el contexto: eso es el doble de lento y la mitad de fiable.

---

## §1 · La verdad: de dónde sale cada afirmación

### 1.1 · Los libros (`libros/`, 11 GB, local, fuera de git)

334 ficheros clasificados por el número del principio del nombre. **No se leen
enteros**: se consulta lo que pida la tarea, y sólo se copian **cifras**.

| Para | Categoría | Ficheros |
| --- | --- | --- |
| Leyes, nodos, mallas, teoremas, transitorios | 10, 11 | Sadiku, Hayt, Boylestad, Nilsson-Riedel, Dorf-Svoboda, Irwin, Edminister (Schaum), García-Moreno, Fraile Mora |
| Alterna, trifásica, acoplamiento | 12, 13 | Kerchner-Corcoran, Rairán, Bachiller-Cano-Moreno, Spinadel, Sobrevilla, Silva Bijit |
| Componentes, diodos, transistores | 1, 15, 20 | Componentes Básicos, Floyd, Boylestad-Nashelsky, Malvino-Bates |
| Lógica, 74xx, VHDL | 30 | Floyd, Tocci, Wakerly, Mano, Brown-Vranesic |
| Instrumentos | 50 | Cooper-Helfrick, Pallás Areny |
| Simulación | 14 | Báez López (PSpice) |

**Cita completa**: `Sadiku, Fundamentos de circuitos eléctricos, 5.ª ed., cap. 9,
ej. 9.12, p. 380`. De un problema se copian los datos y la solución, nunca el
enunciado.

### 1.2 · Las hojas de datos: sólo del fabricante

- **Vale**: PDF del fabricante (ti, onsemi, nexperia, st, vishay, microchip,
  analog, allegro, diodes, kingbright, bourns, murata, nichicon, panasonic,
  omron, ckswitches, littelfuse, yageo, tdk), la documentación oficial de las
  placas (arduino.cc, espressif, raspberrypi) y, para piezas históricas o sin
  fabricante único, la copia de un distribuidor oficial (Digi-Key, Mouser,
  Farnell) **del fabricante**.
- **No vale**: foros, blogs, Wikipedia, webs de «pinout», imágenes sueltas,
  módulos sin hoja.
- **Se apunta** en `docs/FUENTES.md`: pieza, fabricante, referencia exacta, URL,
  revisión, fecha de consulta y páginas usadas (patillaje, máximos, curvas,
  **dibujo mecánico**).
- **Se fija** en `tests/fixtures/hojas/<pieza>.json`: los datos que comprueban
  las pruebas, con la cita en el campo `fuente`.

### 1.3 · Las normas

| Qué | Norma |
| --- | --- |
| Símbolos de esquema | **IEEE 315-1975 / ANSI Y32.2** (resistencia en zigzag) |
| Designadores | IEEE 315 §22 (`R`, `C`, `L`, `D`, `Q`, `U`, `J`, `SW`, `F`) |
| Colores de resistencia | IEC 60062 |
| Unidades y prefijos | SI (IEC 80000) |
| Accesibilidad | WCAG 2.2 AA |
| Colores de tema | contraste AA en los 13 temas |

**Una sola norma en todo el proyecto**: Traductor, Simulador y Análisis dibujan
el **mismo símbolo** para la misma pieza, desde `js/parts/symbols-ieee.js`.

### 1.4 · La referencia de simulación

`ngspice` es el árbitro cuando hay duda numérica: `.op`, `.dc`, `.ac`, `.tran`,
`.step`. No entra en el producto; se usa para generar los valores esperados de
los fixtures y se apunta la versión y el netlist.

### 1.5 · La regla que lo gobierna todo

> **Nada se afirma sin fuente. Lo que no tenga fuente se marca «sin verificar»
> y se sigue.**

Esta regla vale para una resistencia, para un pinout, para una fórmula y para
una frase de la interfaz.

---

## §2 · El libro mayor de cobertura

Es la pieza que hace verdadera la frase «ni una línea sin revisar». Sin esto, el
plan es una intención; con esto, es una máquina que falla cuando algo se queda
fuera.

### 2.1 · Los siete inventarios

`tools/cover-all.cjs` genera y comprueba **siete** inventarios. Cada uno es una
lista cerrada: si aparece una unidad nueva que no está en la lista, **falla**.

| # | Inventario | Unidades | De dónde sale | Falla si |
| --- | --- | --- | --- | --- |
| I-1 | **Ficheros** | Todo el árbol versionado | `git ls-files` | Un fichero no tiene fila en el registro |
| I-2 | **Controles** | **1 036 medidos** (955 controles + 81 enlaces) | DOM real de las 12 páginas en Chrome | Un botón, campo o selector no tiene sonda que lo pulse |
| I-3 | **Piezas** | 34 del Traductor · 119 integrados · 10 de Análisis | Los catálogos del código | Una pieza no tiene hoja, símbolo, 2D, 3D, ERC y prueba |
| I-4 | **Plantillas** | 22 + los retos y lecciones | `ejemplos/index.json` | Una plantilla no abre, no simula o no traduce |
| I-5 | **Suites** | 110 | `tests/` | Una suite no está en `tools/test.js` o no se ejecuta |
| I-6 | **Sondas** | 99 | `tools/t-*.cjs` | Una página o una vista no tiene sonda |
| I-7 | **Cadenas** | Todas las visibles | DOM de las 12 páginas | Una cadena no tiene clave en `DICT.en` y en `i18n-ja.js` |

### 2.2 · La cobertura de líneas, sin dependencias

Node trae cobertura V8 de serie. No hace falta instalar nada:

```bash
NODE_V8_COVERAGE=.cov node tools/test.js
node tools/cover-lines.cjs          # lee .cov y escribe el mapa
```

`tools/cover-lines.cjs` produce, por cada uno de los 190 módulos:

- líneas ejecutadas / totales;
- **la lista de líneas que nunca se ejecutaron**, con su texto.

Cada línea no ejecutada tiene que estar en una de estas tres categorías, y la
tercera hay que justificarla en el registro:

1. **Cubierta** por una prueba (lo normal).
2. **Inalcanzable** demostrada (código muerto): se borra.
3. **Defensiva** (`if (!algo) return`, guardas de plataforma): se justifica.

La meta no es un porcentaje: es que **no quede ninguna línea sin explicar**. Un
módulo al 88 % con las 12 líneas restantes justificadas está terminado; uno al
99 % con una línea huérfana, no.

### 2.3 · Las herramientas que hay que escribir

| Herramienta | Qué hace | Falla cuando |
| --- | --- | --- |
| `tools/cover-all.cjs` | Corre los siete inventarios y resume | Cualquiera no está al 100 % |
| `tools/cover-files.cjs` | Cruza `git ls-files` con el registro | Falta una fila o sobra |
| `tools/cover-ui.cjs` | Abre las 12 páginas en Chrome y enumera controles | Un control no tiene sonda declarada |
| `tools/cover-parts.cjs` | Cruza catálogos con `docs/FUENTES.md` y fixtures | Una pieza sin hoja, sin 3D o sin prueba |
| `tools/cover-lines.cjs` | Lee `NODE_V8_COVERAGE` y lista líneas muertas | Una línea no está cubierta ni justificada |
| `tools/cover-strings.cjs` | Saca el texto visible de las 12 páginas | Una cadena no está en los tres idiomas |
| `tools/cover-report.cjs` | Regenera `planes/REGISTRO.md` | — |
| `tools/lint-rules.cjs` | Prohíbe `confirm(`, `alert(`, `prompt(`, `catch {}` vacío, `console.log` de depuración, `TODO` sin fecha | Aparece uno |

**Estado al 30 de octubre — lo que ya corre:** `lint-rules`, `cover-plan`,
`cover-report`, `cover-files`, `cover-ui` y `cover-all`. La puerta lo dice sin
adornos:

```
$ node tools/cover-all.cjs
  ok     Reglas duras   0 hallazgo(s) · 0 bloqueantes · 30 justificadas
  ok     Matriz F → V   106 tareas · 106 filas
  ok     I-1 Ficheros   649 versionados · 649 en el registro
  ok     I-2 Controles  1036 elementos · 0 controles visibles sin sonda
  ok     I-3 Piezas     162 en los tres catálogos · 0 con las 6 filas
  ok     I-7 Cadenas    2231 distintas · 690 sin clave en EN
  ok     I-4 Plantillas 22 en los dos índices · 22 abren
Inventarios: 7/7
```

**Los siete existen y corren.** Falta sólo `cover-lines` (la cobertura de líneas),
que necesita una pasada con `NODE_V8_COVERAGE` y pertenece a V7. **Las cinco están especificadas en §2.7**: qué leen,
cómo deciden, cuándo fallan y qué no hacen. Escribirlas es seguir la
especificación, no inventarla.

Lo que la primera pasada encontró, y ya está cerrado: **2 `alert()` en
`home.html`** (líneas 1405 y 1411) que bloqueaban la pestaña —ahora `askAlert()`,
con su diálogo de la página— y **41 `catch` vacíos**, de los que 30 quedaron
justificados uno a uno en `tools/lint-allow.json` y el resto eran falsos
positivos del propio linter (`.catch(function(){})` de una promesa no es un
`try/catch`).

### 2.4 · La regla del 100 %

> **Ninguna unidad de los siete inventarios puede quedar sin estado. Ninguna
> línea puede quedar sin cubrir o sin justificar. Ningún fichero puede quedar
> sin su revisión del Anexo G.**

Eso es lo que significa «verificado hasta el mínimo detalle». No es una promesa:
es un comando que devuelve 1.

### 2.5 · La matriz F → V: que no haya una tarea del plan sin verificación

`planes/PLAN.md` tiene **106 tareas numeradas** (F0.01 … F9.9) en 10 fases. Este
documento tiene **161** tareas de verificación (V0 … V9). Si una sola de las 106
no tiene al menos una V que la compruebe, entonces «nada queda fuera del plan»
es una frase, no un hecho.

La matriz vive en `planes/MATRIZ-F-V.md` y tiene dos columnas obligatorias:

```
| F de PLAN.md | V que lo verifica | Cómo se demuestra |
```

**`tools/cover-plan.cjs` la comprueba en los dos sentidos:**

| Comprueba | Falla si |
| --- | --- |
| Toda tarea F tiene su fila | Una F de `PLAN.md` no aparece en la matriz |
| Toda V tiene su F | Una V no se apoya en ninguna tarea del plan (trabajo inventado) |
| Las F citadas existen | La matriz nombra una F que ya no está en `PLAN.md` |
| Ninguna F está «verificada» sin prueba | La fila no nombra la prueba o la sonda |

**Cuando `PLAN.md` cambie** (una tarea nueva, una que se parte en dos), la matriz
se actualiza en el mismo commit. `cover-plan` forma parte de la puerta de todas
las fases: si la matriz está incompleta, **no hay fase cerrada**.

Esto es lo que cierra el círculo: el plan dice qué se hace; la matriz demuestra
que todo lo que dice el plan se comprueba; y los siete inventarios demuestran que
lo que se comprueba existe de verdad.

### 2.6 · La verificación no viaja al producto

Regla, porque es la duda razonable: **ninguna herramienta de verificación entra
en lo que se publica, ni se ejecuta en la página, ni puede hacerla más lenta.**

Comprobado hoy, no supuesto:

| Qué | Dónde vive | ¿Se publica? |
| --- | --- | --- |
| `tools/*.cjs` (25 ficheros) | raíz del repo | **No**: `dist/tools` no existe |
| `tests/` (110 suites) | raíz del repo | **No**: `dist/tests` no existe |
| `planes/`, `docs/` | raíz del repo | **No**: el build excluye `docs/` y `*.md` |
| `.workbuddy-ai/` | raíz del repo | **No**: excluido en `.gitignore` y en el build |
| Lo que sí viaja | `*.html`, `js/`, `css/`, `img/`, `ejemplos/`, `formato/`, `api/` | Sí, y nada más |

El paquete se genera con `tools/build-deploy.js`, que copia una lista cerrada y
**dice en su resumen lo que ha excluido**. La verificación vive fuera de esa
lista por construcción, no por olvido.

**Tarea que lo mantiene así** (V7.25): una comprobación en la puerta que abra
`dist/` y falle si encuentra `tools/`, `tests/`, `planes/`, `docs/` o cualquier
`.cjs`. Un `dist/` con herramientas dentro es un paquete que engorda sin dar nada
al alumno.

**Y la segunda mitad de la regla**: ninguna herramienta de verificación puede
estar en el camino de arranque de una página. Si una sonda necesita un gancho en
el producto (`window.__bwQuery`, `pw.raw`), ese gancho se justifica en el
registro y se mide: no puede añadir una petición ni un milisegundo al arranque.

---

### 2.7 · Las cinco herramientas que faltan, especificadas

Escritas aquí **antes** de escribirlas, para que quien las haga no improvise y
para que se pueda discutir el criterio antes de tener el código. Las tres que ya
corren (`lint-rules`, `cover-plan`, `cover-files`) siguen el mismo patrón: leer
una fuente de verdad, comparar, fallar con la lista de diferencias.

Ninguna de las cinco toca el producto: leen el árbol y abren el navegador.

#### 2.7.1 · `cover-ui.cjs` — los controles (I-2)

**Qué abre.** Las 12 páginas en Chrome real (Playwright del espacio de trabajo,
`channel: 'chrome'`), con la puerta sembrada
(`sessionStorage['breadwire.gate.v1'] = '1'`) y el idioma fijado, para que las
12 se pinten siempre igual.

**Qué enumera.** Cada elemento que se puede pulsar o escribir:
`button, a[href], input, select, textarea, [role="button"], [role="tab"], [tabindex]:not([tabindex="-1"])`.
De cada uno guarda: página, `id` si lo tiene, `data-*` estable, texto recortado a
40 caracteres, si está visible (`offsetWidth > 0`), si está deshabilitado y si
está dentro de un `<dialog>`.

**Cómo decide.** El manifiesto `tools/ui-manifest.json` dice, por control, **qué
sonda lo pulsa** y **qué se espera que pase**. Se cruza en los dos sentidos:

| Comprobación | Falla cuando |
| --- | --- |
| Control en el DOM y no en el manifiesto | Aparece un botón nuevo sin sonda |
| Control en el manifiesto y no en el DOM | Se borró un botón y el manifiesto miente |
| Control visible sin sonda declarada | El caso normal del trabajo pendiente |
| Control deshabilitado sin motivo escrito | Un botón muerto disfrazado |

**Qué escribe.** `planes/REGISTRO.md` sección I-2 con las filas reales, y con
`--init` crea el manifiesto vacío (todo `pendiente`) para empezar a rellenarlo.

**Cuándo falla.** Dos clases, y no pesan lo mismo:

| Clase | Qué es | ¿Bloquea? |
| --- | --- | --- |
| **Desfase** | El DOM y el manifiesto no cuentan lo mismo | **Siempre**: es un error del inventario; se arregla con `--init` |
| **Pendiente** | Controles sin sonda o deshabilitados sin motivo | Sólo con `--strict`; es trabajo de V1.02 y V1.03 |

Esa separación importa: si lo pendiente bloqueara siempre, la fase 0 no podría
cerrarse nunca por trabajo que pertenece a la fase 1.

**Coste.** ~20 s las 12 páginas (medido). Se puede limitar con `--page=digital.html`.

**Qué NO hace.** No pulsa nada: pulsar es trabajo de las sondas. No juzga si el
efecto es el correcto — sólo que exista una sonda declarada. Esa separación es
deliberada: si `cover-ui` pulsara, sería una sonda más y tardaría minutos.

**Cómo se rellenan los 216 sin inventar (V1.02, implementado el 30 oct).**
Declarar a mano «este botón lo pulsa `t-projects`» es una opinión, y 216 opiniones
no valen nada. Se hace con **evidencia**:

1. `tools/_pw.cjs` lleva un **grabador** que todo contexto y toda pestaña
   heredan: dos oyentes en captura (`click` y `change`) que suben al ancestro
   que sea control de verdad —pulsar el `<span>` de dentro de un botón cuenta
   como pulsar el botón— y calculan la clave **igual que este inventario**
   (`id` > `data-*` > texto).
2. Al salir, cada sonda escribe `planes/cobertura/<sonda>.json` con lo pulsado.
   Va en `planes/` y no en `shots/` porque **es la prueba** de lo que afirma el
   manifiesto: si se pierde, el manifiesto pasa a afirmar cosas sin respaldo.
3. `node tools/cover-ui.cjs --declarar` cruza esa evidencia con el manifiesto y
   rellena `sonda` **sólo donde hubo un clic**. Lo que ningún clic toque se queda
   en «pendiente»: ésos son los que hay que escribir a mano.

No cuesta nada a la sonda (dos oyentes y una escritura al salir) y no la puede
tumbar: todo va envuelto y se calla si falla. La alternativa —afirmar coberturas
que nadie comprobó— es peor que no tenerlas, porque convierte el inventario en
una mentira firmada.

#### 2.7.2 · `cover-parts.cjs` — las piezas (I-3)

**Qué lee.** Los tres catálogos: las **33** piezas del Traductor (medidas en
`COMPONENT_SPECS`), los 119 integrados
de `js/digital/lab/catalog*.js` (importando el módulo, para que el número no se
pueda escribir a mano) y las 10 de Análisis. Y los dos papeles que las respaldan:
`docs/FUENTES.md` y `tests/fixtures/hojas/<pieza>.json`.

**Cómo decide.** La ficha de 6 filas del Anexo B, pieza a pieza:

| Fila | Falla cuando |
| --- | --- |
| Hoja | No hay fila, o la URL no es de un fabricante o distribuidor de §1.2 |
| Patillaje | El fixture no trae los pines, o trae menos de los que declara el símbolo |
| Símbolo | La pieza no está en `js/parts/symbols-ieee.js` |
| 2D | No hay modelo, o el fixture no trae `mecanica` |
| 3D | Lo mismo |
| Prueba | Ninguna suite monta la pieza |

**Qué escribe.** Una tabla de **162** filas (33 + 119 + 10) con las seis columnas y su
estado; y la lista de las que están **sin verificar** con el motivo.

**Cuándo falla.** Salida 1 si alguna pieza no tiene las seis filas y tampoco
consta como «sin verificar» con motivo.

**Coste.** < 1 s. No abre el navegador: sólo lee ficheros.

**Qué NO hace.** No descarga hojas de datos (eso es F0.4, a mano y con criterio) y
no mide geometría (eso es `model-2d.test.js` y `model-3d.test.js`, contra el
fixture).

#### 2.7.3 · `cover-templates.cjs` — las plantillas (I-4)

**Qué lee.** `ejemplos/index.json` y cada `.breadwire.json`.

**Cómo decide.** Por cada plantilla, el mismo camino que hace el usuario: abrir la
página de su entorno, aplicar el proyecto con `applyProject`, esperar a que
termine, y comprobar tres cosas: **0 errores de consola**, el circuito tiene las
piezas que dice el fichero, y el resultado del análisis es el esperado (el que el
índice declare en `esperado`).

**Qué escribe.** Una fila por plantilla con las tres comprobaciones y una captura
por plantilla en `shots/`. **Las plantillas están en DOS índices**: `index.json`
(4, por fichero) y `entornos.json` (18, por URL). Contar sólo el primero daba 4
de 22 — pasó, y se corrigió.

**Cuándo falla.** Salida 1 si una plantilla no abre, da error de consola o no da
el resultado que promete. Hoy son **22**; con las 40 de V6.02, 40 filas.

**Coste.** ~1 s por plantilla.

**Qué NO hace.** No crea plantillas ni corrige el índice. Si una plantilla está
mal, la arregla quien la escribió.

#### 2.7.4 · `cover-strings.cjs` — las cadenas (I-7)

**Qué abre.** Las 12 páginas y, además, **los estados que sólo aparecen tras una
acción**: abrir la tuerca, seleccionar una pieza, provocar un error de análisis,
abrir un diálogo. Un texto que sólo se ve al pulsar es el que más se olvida.

**Qué recoge.** `textContent` de los nodos de texto, `placeholder`, `title`,
`aria-label`, `alt` y el texto de los `<option>`.

**Cómo decide.** Por cada cadena:

| Comprobación | Falla cuando |
| --- | --- |
| Tiene clave | La cadena no está en `DICT.en` |
| Tiene japonés | La clave no está en `js/i18n-ja.js` |
| Traduce de verdad | El valor inglés es idéntico a la clave y no está en la lista de excepciones (siglas, unidades, nombres propios) |
| No se corta | La cadena traducida no cabe en su caja (medido con `scrollWidth > clientWidth`) |

**Qué escribe.** La lista de cadenas con las cuatro columnas y las que faltan,
agrupadas por página.

**Cuándo falla.** Misma regla que I-2 e I-3: lo que falta es trabajo de V1.13 y
V9.07, no un error del inventario. Se cuenta siempre y **sólo bloquea con
`--strict`**.

**Coste.** ~45 s medidos (las 11 páginas y la tuerca).

**Qué NO hace.** No traduce ni juzga la calidad del japonés. Detecta lo mecánico;
lo demás es revisión humana (V9.07).

#### 2.7.5 · `cover-lines.cjs` — las líneas (el «ni una sin revisar»)

**Qué ejecuta.** `NODE_V8_COVERAGE=.cov node tools/test.js` una vez. Node trae la
cobertura de serie: no hay que instalar nada, y eso es lo que permite exigirla.

**Qué calcula.** Lee los JSON de `.cov`, agrega por fichero y saca los **rangos de
bytes que nunca se ejecutaron**, traducidos a número de línea.

**Cómo decide.** Cada línea no ejecutada tiene que estar en una de tres cestas:

| Cesta | Qué es | Dónde consta |
| --- | --- | --- |
| Cubierta | La ejecutó una prueba | El propio informe |
| Muerta | Inalcanzable de verdad | Se **borra** el código |
| Defensiva | Guarda de plataforma que no se puede provocar en Node | `tools/lines-allow.json`, con motivo |

**Qué escribe.** Por fichero: líneas ejecutadas, totales y la lista de las no
ejecutadas con su texto, más un resumen por carpeta.

**Cuándo falla.** Salida 1 si queda una línea que no está en ninguna de las tres
cestas. **La meta no es un porcentaje**: es que no quede ninguna sin explicar.

**Coste.** La suite rápida, ~45 s de pruebas + ~5 s de informe. La completa, una
vez por fase.

**Qué NO hace.** No mide ramas (V8 da rangos de bloque, no de condición). Para
saber si una prueba **prueba** algo está V7.19, las mutaciones.

**Estado al 30 de octubre — escrito y medido.** `node tools/cover-lines.cjs`
corrió la suite rápida con `NODE_V8_COVERAGE` y dio el número que nadie quería
ver:

```
Líneas: 19160/35333 ejecutadas (54.2 %) · 16173 sin explicar
sin datos de cobertura: 68 fichero(s)
```

**La suite está en verde y cubre poco más de la mitad del código.** Los tres
peores: `js/digital/arduino/compiler.js` (337/1698), `js/digital/lab/engine.js`
(160/1372) y `js/digital/lib.js` (927/1981). Y **68 módulos no los ejecuta ni
una prueba**: son los que ninguna página carga, más los que sólo se tocan desde
el navegador.

Ese 54 % no se arregla aquí: es el trabajo de V7.01, y ahora tiene número.

---

## §3 · Fase 0 · Saneamiento (antes de tocar nada)

Las fases **V0–V9** se corresponden una a una con las **F0–F9** de `PLAN.md`: la
V añade lo que hay que demostrar para cerrar la F. No hay fases nuevas ni
renumeradas; hay una puerta detrás de cada una.

Lo que hoy impide trabajar seguido. Se cierra en días, no en semanas.

| # | Tarea | Cómo | Hecho cuando | Prueba |
| --- | --- | --- | --- | --- |
| **V0.01** | ~~`libros/` fuera de git~~ | Ya está en `.gitignore` | `git check-ignore libros` responde | `git check-ignore -v libros` |
| **V0.02** | ~~Quitar los diálogos nativos~~ | **Hecho el 30 oct**: los dos `alert()` de `home.html` (enlace compartido) pasan a `askAlert()`, añadido a `js/ask.js` con un solo botón. Comprobado en Chrome: 1 diálogo de la página, 0 nativos, se cierra al pulsar | 0 diálogos nativos en todo el árbol | `lint-rules` + sonda |
| **V0.03** | ~~`js/ask.js` completo~~ | `askConfirm`, `askText` y **`askAlert`**; `<dialog>`, Esc, foco, tema, i18n | Las 3 funciones con prueba y sonda | sonda `.bw-ask` |
| **V0.04** | ~~Ningún `catch {}` mudo~~ | **Hecho el 30 oct**: `tools/lint-allow.cjs` deduce el motivo del `try` y `tools/lint-allow.json` guarda los 30 justificados uno a uno; la regla ya **bloquea** | 0 sin justificar | `lint-rules` |
| **V0.05** | ~~Los módulos huérfanos~~ | **Medido el 30 oct**: 8 módulos que ninguna página pide (comprobado en Chrome, no por grep): `classpack`, `pcb/board`, `digital/netlist`, `digital/sim`, `digital/translate`, `digital/schematic`, `arduino/upload`, `auth/community`. **Los ocho están reclamados por `PLAN.md`** (de 1 a 40 menciones cada uno), así que por D-03 no son deuda y **no se borra ninguno**: cada uno queda con la tarea que lo conecta | Cada módulo con su tarea de conexión | Chrome + `PLAN.md` |
| **V0.06** | ~~Inventarios I-1…I-7~~ | Escribir las 8 herramientas de §2.3 | `cover-all --strict` en verde con los 7 | `cover-all` |
| **V0.06b** | ~~Las herramientas de cobertura~~ | `lint-rules`, `cover-plan`, `cover-report`, `cover-files`, `cover-all`, `cover-ui`, `cover-parts`, `cover-strings` y `cover-templates`, escritas y corriendo | **Hecho el 30 oct**: 7/7 inventarios — 649 ficheros, 1 036 controles, 162 piezas, 2 231 cadenas, **22 plantillas** y 106 tareas en la matriz | `cover-all` |
| **V0.06c** | ~~Las que faltan~~ | **Hecho el 30 oct**: `cover-ui`, `cover-parts`, `cover-strings` y `cover-templates`. Queda `cover-lines`, que es de V7 | 7/7 en la puerta | `cover-all --strict` |
| **V0.07** | ~~`planes/REGISTRO.md`~~ | Generado, con todas las filas en `pendiente` | Existe y cuadra con I-1 | `cover-report` |
| **V0.08** | ~~Línea base~~ | **La suite completa encontró lo que la rápida esconde**: `modules.test.js` llevaba rojo desde antes — el doble de DOM (`tests/helpers/browser-stub.js`) no tenía `append`, `focus` ni `select`, y `js/ask.js` los usa. Añadidos; la suite pasa (**110/110 · 2 034 ok · 453 s**). **95/95 sondas ejecutadas · 92 en verde · 3 rojas, las tres previas** (`t-bot`, `t-menu-all` y `t-audit-features`; las dos últimas son la misma función rota: guardar una hoja como subcircuito). Comprobado con el `js/ask.js` de HEAD: fallan igual, no son de esta sesión | Suite completa + las 95 sondas | `test.js` + `run-probes.cjs` |
| **V0.09** | ~~El servidor~~ | **Hecho el 30 oct**: `GET /no-existe-jamas` → **404** (no hay comodín de otra raíz) y el `home.html` servido tiene la **misma huella** que el del disco (`171e9cc86d28`): es esta copia | Huella igual y 404 real | `curl` + `sha1sum` |
| **V0.10** | ~~Sondas que faltan~~ | **Hecho el 30 oct**: `tools/t-circuitos.cjs`, la sonda que le faltaba a Análisis — **12 comprobaciones** en 12 s: abre, resuelve, las cuatro vistas pintan, la paleta coloca, el panel da V/I/Z/S de una pieza pasiva, cambiar la frecuencia cambia la lectura, Thévenin se calcula, a 375 px no hay scroll horizontal y la consola queda limpia | **95 sondas**, ninguna pantalla sin la suya | `run-probes t-circuitos` |

**Las ocho islas, con su dueño** (V0.05, medido el 30 oct):

| Módulo | Quién lo conecta |
| --- | --- |
| `js/classpack.js` | V6.11 · el paquete de clase |
| `js/pcb/board.js` | Fase 9 · la placa de circuito impreso |
| `js/digital/netlist.js` | V3.06 · esquemático → netlist |
| `js/digital/sim.js` | V3 · simulación de compuertas |
| `js/digital/translate.js` | V3 · traducción de la tabla |
| `js/digital/schematic.js` | V3 · el editor dibuja con él |
| `js/digital/arduino/upload.js` | V3.09 · **sin verificar**: necesita una placa de verdad |
| `js/auth/community.js` | V7.15 · **sin verificar**: necesita la nube (cuenta externa) |

**Lo que V1.02 encontró, y se arregló** (31 oct): el panel de primeros pasos
(`.bw-mis`, `bottom:18px`, `z-index:70`) estaba **encima del widget de zoom**
(`#zoomWidget`, `bottom:14px`, `left:14px`, 162×34). Cuatro botones tapados: se
veían y no se podían pulsar. Corregido a `bottom:92px` en `css/editor.css`, con
la referencia visual de `index` regenerada y `t-visual` en 16/16.

**Lo que V1.03 encontró, y se arregló** (31 oct): la clase `accent` de `.sim-tool` **no tenía regla en
el CSS**. La usaban cuatro acciones principales —«Generar circuito», «Generar desde la tabla», «Añadir un
Arduino Uno a la placa» y el «Guardar» del diálogo de nombre— y las cuatro se veían como texto suelto, sin
borde ni fondo: no parecían botones. Añadida en `css/sim.css` con el mismo patrón que `.sd-btn.accent`;
referencia visual de `digital` regenerada y `t-visual` en 16/16.

**Lo que queda abierto del mismo hallazgo**: a 375 px la regla móvil
(`.bw-mis{left:10px;right:10px;bottom:10px;width:auto}`) vuelve a tapar el widget
**entero**. Ahí no vale subir la tarjeta —a 375 se comería el lienzo—: hay que
decidir si en móvil el zoom se queda (y la tarjeta se hace más baja), se pliega,
o desaparece porque se pellizca. Es una decisión de diseño y va a V1.07 (desbordes), no un
`bottom` más.

**Puerta de la fase 0**: los siete inventarios existen y corren; `lint-rules` en
verde; la línea base escrita.

**Qué significa `--strict` aquí, y qué no.** `cover-all --strict` exige que los
siete inventarios **existan y cuadren**, no que el trabajo pendiente esté hecho:
216 controles sin sonda o 690 cadenas sin clave son de V1, no de V0. Cada
herramienta tiene su propio `--strict` para cuando llegue su fase.

---

## §4 · Fase 1 · La interfaz entera

**El objetivo**: que las 12 páginas parezcan el mismo producto, que no haya un
botón muerto, un texto cortado ni una cosa desalineada. Es lo primero porque es
lo que ve todo el mundo y porque una interfaz incoherente esconde los fallos de
abajo.

**Medido hoy**: 12 páginas · 314 controles en HTML + 159 creados por JS · 13
temas · 3 idiomas.

| # | Tarea | Cómo | Hecho cuando | Prueba |
| --- | --- | --- | --- | --- |
| **V1.01** | ~~Inventario de controles~~ | `cover-ui` abre las 12 páginas y enumera cada botón, campo y selector con su `id`, su texto y su página | Lista cerrada de **1 036** | `cover-ui` |
| **V1.02** | ~~Una sonda por control~~ | **Hecho el 31 oct**: grabador en `_pw.cjs` (automático, 95 sondas, 1 106 clics grabados) → `planes/cobertura/<sonda>.json` → `cover-ui --declarar`. Quedaban 216 sin sonda; los últimos 95 los pulsa `tools/t-ui-vivo.cjs` (uno a uno, página limpia, con efecto observable). **0 controles visibles sin sonda** | 0 sin sonda **demostrada** | `cover-ui` |
| **V1.03** | ~~Botón deshabilitado, con motivo~~ | **Hecho el 31 oct**: los 5 son legítimos —`login.html` (`btnGoogle`, `btnEmail`, `lgnEmail`) porque no hay nube configurada; `digital.html` (`ideBoard`, `ideModel`, `ideExample`) porque **no hay ningún Arduino en la placa** (`js/digital/arduino/ide.js:475`), no por el menú—. Cada uno lleva ahora `title` **y** `aria-describedby` al aviso que ya se ve. El motivo **se ajusta a la verdad**: con un Arduino puesto, los de modelo y ejemplos se encienden y el de placas pasa a «solo hay un Arduino» (sigue apagado, y debe) | Cero `disabled` sin motivo, y el motivo sigue a la verdad | `cover-ui --strict` + `t-a11y` |
| **V1.04** | ~~La cabecera~~ | **Hecho el 30 oct, en el DOM**: las 12 tienen 2 o 3 hijos directos y ninguno es navegación — marca + `div.hdr-settings`; además, la insignia `beta` en 5 (simulador, digital, circuitos…) y un enlace de cerrar en las 2 legales. El panel de la tuerca vive DENTRO del `header` (40 botones): por eso un chequeo que cuente botones del header entero da 40 y no es un fallo | 0 páginas con navegación en la cabecera | Chrome, hijos directos |
| **V1.05** | ~~Tokens de diseño~~ | **Hecho el 31 oct**: los tokens ya viven en `css/theme.css` y `docs/DISENO.md` dice que es su sitio, así que no se crea un `tokens.css` que los partiría en dos. Lo que faltaba era **medirlo**: `tools/audit-style.cjs` abre las 11 páginas a 1280 y 390 y juzga el estilo calculado con Typed OM (`computedStyleMap`, que conserva `auto` y `%`). Primera pasada: 2 047 elementos «fuera» y 88 valores; **283 valores impares corregidos en 13 ficheros** y **0 fuera de la rejilla** hoy. La escala que se exige —2 px— y la deuda que queda (1 175 elementos en la media escala 6/10/14/20/22) están escritas en `DISENO.md` §3, y el auditor está en la puerta | 0 fuera de la rejilla | `audit-style` |
| **V1.06** | ~~Alineación~~ | **Hecho el 31 oct**: `tools/audit-align.cjs` mide las cajas que deberían compartir eje y no lo hacen —dos hermanos apilados cuyos bordes difieren entre 0,5 y 4 px, y las secciones de primer nivel—. **0 parejas** en las 11 páginas a 1280 y 390. Probado con una mutación: 2 px de margen en `.lnd-sub` → 14 parejas; 2 px en el `header` → 8. La «captura lado a lado» la hacen las 16 referencias de `t-visual`, que son la captura de las 12 páginas y se comparan solas en cada pasada | 0 casi-alineados | `audit-align` |
| **V1.07** | ~~Desbordes~~ | **Hecho el 31 oct**: `tools/t-anchos.cjs` barre **7 anchos × 11 páginas** (320, 375, 768, 1024, 1440, 1920 y 640×400, que es una ventana de 1280 con el zoom al 200 %: el zoom baja el viewport de maquetación). **0 desbordes, 0 scroll horizontal, 0 errores** en las 77 combinaciones. Encontró dos cosas: la cabecera de la portada no cabía a 320 (marca 127 + iconos 128 + tuerca 40 + huecos = 343, la tuerca se salía 19 px; apretado el canal por debajo de 360) y la tarjeta de primeros pasos tapaba **entero** el widget de zoom en móvil — se retira el widget por debajo de 640 y queda el pellizco, que `t-mobile` comprueba con toques de verdad | 0 desbordes | `t-anchos` + `t-mobile` |
| **V1.08** | ~~Contraste~~ | **Hecho el 31 oct**: `tools/audit-contrast.cjs` mide **todo el texto que se pinta** en los **14** `data-theme` que hay (el plan decía 13; manda la realidad) × 11 páginas. **0 por debajo de AA**; 84 cajas declaradas como hueco (`background-clip:text` y texto sobre imagen, donde el color computado no es el que se ve). Encontró cuatro causas de raíz: el `--on-accent` se decidía con un umbral de luminancia (dejaba blancos en 2,28:1), la tinta del acento no se ajustaba **nada** en los temas oscuros, el techo de luminancia de los claros era demasiado alto, y cuatro tokens de estado se quedaban en 4,47. Los cuatro arreglados en la fuente, no elemento a elemento | 0 fallos | `audit-contrast` |
| **V1.09** | ~~Foco y tabulación~~ | **Hecho el 31 oct**. `tools/audit-focus.cjs` recorre las 11 páginas con **Tab de verdad** y mide alcance, trampas, orden y señal de foco. **0 problemas · 2 notas**: las dos de `home.html`, que la otra mano está reescribiendo. Lo que quedaba en rojo eran **dos campos sin señal de foco** —`#paletteSearch` y `#caFreq`—, que ya la tienen (`:focus-visible`, 2 px). Y **seis de los ocho saltos de orden eran de la prueba, no de la app**: medía posiciones *durante* el recorrido (al tabular se desplaza la página y el panel, y el mismo control aparece más arriba), contaba capas **fijas** —barra de estado, tarjetas flotantes— como si estuvieran en el flujo, y tomaba la vuelta al principio de la página por un salto. Con las posiciones tomadas del censo, las fijas fuera y el corte en la vuelta: **cero saltos**. Entra en `cover-all` | 0 problemas | `audit-focus` |
| **V1.10** | ~~Estados~~ | **Hecho el 31 oct**: `tools/audit-states.cjs` comprueba los estados que **cada vista puede tener**, no cuatro en todas —el traductor y el digital son locales y no tienen carga ni error de red, y decirlo es parte de la prueba—. **11 comprobaciones en verde**: 4 vacíos reales (buscador de la paleta, placa sin piezas, IDE sin Arduino, «Mis proyectos» sin cuenta), los **5 estados de la nube** (`saving`, `saved`, `offline`, `error`, `conflict`, cada uno visible con icono y texto) y el **error** de «Mis proyectos» (`role="alert"` + la función que lo enciende). Encontró un hueco real: el esqueleto de carga era `aria-hidden` y **no se anunciaba**, así que quien no ve las tarjetas grises no sabía que estaba cargando — ahora hay una línea `.sr-only` con `role="status"`. Probado al revés: quitando `role="alert"` del aviso, la prueba se pone en rojo | Cada vista con los que puede tener | `audit-states` |
| **V1.11** | ~~Atajos~~ | **Hecho el 31 oct**: la lista es `docs/ATAJOS.md` (**93 filas**) y `tools/t-keys.cjs` la obliga a decir la verdad en los dos sentidos: pulsa cada tecla de la lista en su página y exige que la app la **reclame** (`preventDefault`), y pulsa el alfabeto entero más Ctrl/Mayús/Alt por las once páginas para que ninguna tecla que la app maneje quede sin documentar. **88 responden · 0 mienten · 0 secretos · 12 sin verificar** con su motivo escrito. Encontró tres cosas de verdad: `Ctrl+R`/`Ctrl+U` del IDE **sólo funcionaban con el cursor dentro del sketch** (su `title` promete que valen siempre); la `R` del digital **armaba una NOR y giraba la pieza** en la misma pulsación; y las 22 letras de componente del traductor y las 13 del digital, más `Ctrl+S/O/K`, los saltos de pestaña `1`-`4` y el z-order, **no estaban en ningún sitio**. Las tres arregladas o documentadas | Lista = realidad | `t-keys` |
| **V1.12** | ~~La tuerca~~ | **Hecho el 31 oct**: `t-gear` abre el panel en las **11 páginas a 1280 y 375** y comprueba las cuatro cosas: cada sección **abre** (`aria-expanded` y cuerpo con alto), **cierra**, **vuelve a abrir**, **recuerda** al recargar y, con todo desplegado, **cabe en la pantalla**. **322 comprobaciones en verde, 0 fallos.** La realidad no es «9 secciones × 12 páginas»: son **hasta 4 secciones plegables** por página (tema, idioma, ayuda, versiones) más el grupo del asistente, que no se despliega —es un botón que abre otra cosa—, y 11 páginas con tuerca (`start.html` sólo redirige). Tres defectos encontrados y arreglados: el panel se abría **163 px fuera de la pantalla** en «Mis proyectos» (su cabecera no tiene la tuerca pegada al borde derecho), **no recordaba** qué sección dejabas abierta, y `Escape` cerraba **sin devolver el foco** a la tuerca | Cada sección abre, cierra, recuerda y cabe | `t-gear` |
| **V1.13** | ~~Textos~~ | **Hecho el 31 oct**: `cover-strings --strict` en **verde** — «todas las cadenas tienen sus tres idiomas». El inventario pedía clave para **todo** lo que se ve y así salían **690 sin clave / 397 distintas**, que en su mayoría no eran cadenas: medidas («7.41 mA»), fórmulas («1 / (jω · 100 µF)»), referencias de pieza («74LS08»), códigos de color y nombres propios. Ahora el inventario **separa** lo que no se traduce —**440 con su motivo impreso**: nombre propio, fórmula, referencia, medida compuesta, tecla, etiqueta de patas— de lo que de verdad falta, y **se añadieron 106 claves en inglés y japonés** hasta dejar **0 sin clave, 0 sin japonés y 0 que no traducen**. Dos defectos del propio inventario, arreglados: truncaba las cadenas a 160 caracteres (una clave truncada no casa nunca) y daba por defecto una palabra que se escribe igual en los dos idiomas («Color», «Normal», «Zoom»). Queda **21 cadenas que se cortan** en su caja: eso es V1.14, y el tono y las mayúsculas piden revisión humana (V9.07) | 0 cadenas fuera | `cover-strings` |
| **V1.14** | ~~Longitud~~ | **Hecho el 31 oct**: `tools/t-i18n.cjs` abre las **11 páginas × 2 anchos × 3 idiomas = 66 combinaciones** y busca lo que no cabe en su caja (`scrollWidth > clientWidth` en elementos con caja; los `inline` no recortan, los parte el navegador). Primera pasada: **22 cortes** —11 en español, 7 en inglés, 4 en japonés— todos en la paleta del simulador y en las filas del análisis, que tenían `white-space:nowrap` + `text-overflow:ellipsis` sobre una columna de 117 px. Ahora la fila crece y el texto se lee entero: **0 cortes**. Comprueba además que el idioma **cambia el texto** (si dos lenguas pintan lo mismo, la prueba no mide nada) y deja captura por idioma en `shots/`. De paso, `cover-strings` contaba **10 falsos positivos** —etiquetas del lienzo SVG y elementos en línea—: alineado con el auditor, los dos dicen cero | 0 cortes en es/en/ja | `t-i18n` |
| **V1.15** | ~~Iconos~~ | **Hecho el 31 oct**: `tools/t-icons.cjs` recoge los **113 iconos** de las 11 páginas (los que están dentro de un control y se pintan a 32 px o menos) y comprueba lo que `docs/DISENO.md` §5 exige. **Cero iconos sin nombre desde el principio** —el criterio de la ficha— y **16 problemas de trazo**, todos arreglados: la tuerca y las flechas del login estaban a 2, las fichas de entorno a 1,75, el panel de diseño a 2,1 y la onda del zumbador a 1,6. Ahora **0 problemas** y **24 notas** declaradas: iconos rellenos (la marca, el triángulo de reproducir) y dibujos pequeños de la paleta, que no son del juego de 24×24 y no se juzgan como iconos. `home.html` queda **sin verificar** con motivo: la portada la está reescribiendo la otra mano ahora mismo (11 iconos) | 0 iconos sin nombre | `t-icons` |
| **V1.16** | ~~Doble clic y doble envío~~ | **Hecho el 31 oct**: `tools/t-double.cjs` separa las acciones que **no cuentan** de las que **sí**, que es donde está la trampa. No cuentan: dos clics en un ejemplo del menú de Archivo dejan **3 piezas, no 6**; dos en «Generar circuito» dejan **el mismo** circuito; a 375, dos en «Limpiar todo» dejan el esquema vacío. Sí cuentan: dos clics en «Añadir LED» dan **2** LED —ni 1 ni 4—, que es lo que caza un oyente enganchado dos veces. **11 comprobaciones en verde, 0 fallos.** Encontró **una cosa de verdad**: el velo de los cuadros (`.bw-cloud-dlg`, cuatro copias en el producto) cancela al pulsarlo, y el velo **tapa el botón que acaba de abrir el cuadro**, así que el segundo clic de un doble clic (`detail` 2) caía en él y **cerraba en el acto lo que se acababa de abrir**: pulsar dos veces «Proyecto nuevo» no dejaba nada —un botón que se traga el clic—. Arreglado con una línea en `js/auth/projects-page.js`; un clic suelto fuera **sigue cancelando** y la sonda lo comprueba en los dos sentidos. El mismo velo vive en `js/auth/import-local.js`, `js/auth/autosave.js` y `js/auth/account-data.js`: los dos primeros abren solos (ningún doble clic los alcanza) y el de borrar la cuenta, que sí abre un botón, se queda **sin verificar** porque llegar a él es abrir el menú de la cuenta (V1.12) y no es lo que esta fila mide. `login.html` (la entrada) queda **sin verificar** con motivo: está en vuelo de la otra mano (COORDINACION.md §3). Capturas a 1280 y 375 | 0 duplicados | `t-double` |
| **V1.17** | ~~Móvil de verdad~~ | **Hecho el 31 oct**: `t-mobile` deja la app a **375 px** —**11 páginas sin desbordes, 44 px de objetivo, nada al borde**, con gesto de pellizco y arrastre por CDP y un recorrido completo—. Nació de subir los objetivos táctiles de 40 a 44 px, y eso fue lo que movió las siete capturas de V1.18 a 390 | Recorrido completo a 375 | `t-mobile` |
| **V1.18** | ~~La puerta y la portada~~ | **Hecho el 31 oct**: `t-visual` pasa a **18 capturas** (9 pantallas × 2 tamaños) con la **puerta dentro por primera vez**: **dos pasadas idénticas, 18 ok, 0 fallos**. Los **siete rojos** que aparecieron a 390 eran el crecimiento de objetivos de V1.17 —probado sirviendo el `theme.css` anterior por intercepción: la diferencia cae a **0,00 %** en `index` y **0,03 %** en `digital`— y no de la portada en obras. La tarjeta de entrar queda **sin verificar** con motivo: sin nube `#btnEnter` sale `hidden` | `t-visual` en verde para `home` y `login` | `t-visual` |
| **V1.19** | ~~Páginas públicas~~ | **Hecho el 31 oct**: `tools/t-public.cjs` abre `privacidad.html` y `condiciones.html` en **es/en/ja × 1280/375**: **0 errores** de consola o de red, la misma estructura en los tres idiomas, títulos traducidos y **0 cortes y 0 desbordes**. **4 ok, 0 fallos.** Probada al revés (`BW_URL` a un 404 a propósito: falla 2 y sale con 1). Ninguna de las dos necesitó arreglo: estaban limpias, faltaba quien las mirara | 0 errores | `t-public` |
| **V1.20** | ~~Rutas rotas~~ | **Hecho el 31 oct**: `tests/links.test.js` recorre las **12 páginas** de la raíz y sus **222 enlaces internos**, y exige que cada destino exista en el disco **y** esté en git —las dos cosas que ya valieron el 27 oct con los módulos—: **0 enlaces muertos, 0 destinos fuera de git**. Y la página que faltaba: **`404.html`**, con la marca y un camino de vuelta, que viaja en el paquete (`tools/build-deploy.js`). Probado al revés: sin el fichero, la prueba sale en rojo | 0 enlaces muertos | `links.test.js` |
| **V1.21** | ~~PWA~~ | **Hecho el 31 oct**: las tres de la ficha, medidas en `t-pwa` (**13 ok, 0 fallos**, a 1280 y 375). **Instalar**: se le pregunta a Chrome —`getAppManifest` sin un error y `getInstallabilityErrors` limpio; sólo sale `in-incognito`, que es el perfil de Playwright y se dice—. **Abrir sin red**: las **13 páginas**, cada una vuelve **a sí misma**, no al respaldo de la portada. **Actualizar sin quedar en versión vieja**: `updateViaCache: 'none'`, `skipWaiting()` + `clients.claim()` y borrado de las cachés viejas al activar. `tests/pwa.test.js` sube a **9** (las 13 páginas enlazan el manifest). **No hubo defecto**: ya cumplía las tres; faltaba quien lo midiera | Las tres | `t-pwa` |
| **V1.22** | ~~Imprimir~~ | **Hecho el 31 oct**: el defecto no se veía —Chrome no imprime fondos y `--text` es `#eef3ff`, así que salía **blanco sobre blanco**—. Medido en las 13: contraste **1,11:1** y **3 a 5 capas `position:fixed`** imprimiéndose encima. Un solo bloque `@media print` en `css/theme.css` (que cargan las trece) lo deja en **18,88:1**, sin capas encima, sin desbordes y con el PDF de cada página. Nacido en rojo (3 fallos) | PDF de las 12 | `t-print` |
| **V1.23** | ~~Rendimiento de interfaz~~ | **Hecho el 31 oct**: en frío (contexto nuevo) `protoboard3d` tardaba **3 495 ms** con una tarea de **1 447 ms**; el perfil de CPU dijo que **~25 % del arranque eran expresiones regulares** de i18n (todos los patrones contra cada texto). Un pre-filtro por ancla antes de cada `exec` las baja al **1 %**, la tarea a **376 ms** y la página a **1 231 ms**. Las 13: congelación máxima **376 ms** y algo que pulsar. El **transporte** (1 s de red) no se verifica aquí, y se dice por qué | Medido con `performance` | `t-perf` |
| **V1.24** | ~~Auditoría de la fase~~ | **Hecho el 31 oct**: `tools/t-auditoria.cjs` saca las **24 capturas** (12 páginas × 2 temas) a 1280 y dice de cada una lo que se puede decir sin ojos —texto, controles, `data-theme` aplicado, 0 desbordes—, más que los dos temas se dibujan distintos en las doce (69,6 % a 100 % de píxeles). **3 ok, 0 fallos.** Los 3 anchos ya los cubren `t-anchos` (7 anchos × 11 páginas) y `t-mobile` (375). La **revisión humana** de las 24 queda **sin verificar**, con ese motivo | 24 capturas con su fila | manual + registro |

**Puerta de la fase 1**: `cover-ui` al 100 %, `t-visual` verde en las 12,
`audit-style` y `audit-contrast` en verde, 24 capturas revisadas.

---

## §5 · Fase 2 · El Traductor

**El objetivo**: que cada una de las 33 piezas esté dibujada como dice su hoja,
que el algoritmo no tenga un solo caso raro sin cubrir y que la revisión
eléctrica sea la de un profesional.

**Medido hoy**: `translator.js` 2 981 líneas, script clásico, 36 pruebas.

### 5.1 · Las piezas, una a una (34 × 6 comprobaciones = 204 filas)

Para **cada** pieza, seis comprobaciones. Ninguna se salta:

| # | Qué se comprueba | Cómo | Hecho cuando |
| --- | --- | --- | --- |
| V2.01 | ~~La hoja existe y es del fabricante~~ | **Hecho el 31 oct**: `docs/FUENTES.md` con las **16 piezas** del catálogo (el plan decía 33; manda la realidad) y `tools/t-fuentes.cjs` comparando lista y catálogo. **12 con hoja del fabricante** —Kingbright, Vishay, onsemi, TI, Bourns, Arduino, Espressif, Raspberry Pi— y **4 sin hoja declaradas con su motivo**: la resistencia genérica no tiene fabricante único, y SG90, HC-SR04 y DHT11 no tienen PDF del fabricante. Con `--red` se piden las 12 URLs: **10 responden 200** y 2 dan **403 al robot** (onsemi), que abren en un navegador y así se anota. La **revisión** de cada documento queda `sin leer`: en este equipo no hay extractor de PDF y no se rellena a ojo | La URL abre y es del fabricante | `t-fuentes` |
| V2.02 | ~~El patillaje es el de la hoja~~ | **Hecho el 31 oct**: **16 fichas** en `tests/fixtures/hojas/<pieza>.json` (patas, nombre y tipo de cada una, y la hoja que las respalda) y una sección nueva en `datasheet.test.js` que las compara con la tabla `COMPONENT_SPECS` de `translator.js` —la que usan el editor y el montaje 2D y 3D—. **8 piezas comparadas** (LED, resistencia, dos diodos, dos NPN, regulador, potenciómetro) y **8 sin modelo pata a pata**, contadas como deuda: NE555, 74HC08, las tres placas y los tres módulos. La comparación es por **juego de nombres** (el orden de la app es el del dibujo y el de la hoja el del encapsulado): los dos transistores coinciden en patas y no en orden —TO-92 E-B-C y C-B-E— y se anota. El potenciómetro numera 1-2-3 en la hoja y A-W-B en la app: la ficha trae la equivalencia. **43 comprobaciones** | `datasheet.test.js` compara pieza a pieza | `datasheet.test.js` |
| V2.03 | ~~El símbolo es IEEE 315~~ | **Hecho el 31 oct**: `js/parts/symbols-ieee.js` con los **seis símbolos comunes** (fuente de tensión y de corriente, diodo, resistencia, condensador, bobina). El **editor los usa tal cual** y el **simulador los envuelve en `scale(0.75)`** —dibuja de −30 a 30 y el editor de −40 a 40—: una forma, dos escalas. La **resistencia pasa de rectángulo (IEC 60617) a zigzag (IEEE 315)**, que es lo que manda `PLAN.md` §1.4 y que el plan daba por hecho que ya se dibujaba así. Antes las dos tablas dibujaban distinto: el editor ponía el círculo y los signos + y − en la fuente y el simulador no; el inductor tenía tres arcos en uno y dos en el otro. **24 comprobaciones** en `symbology.test.js`. Queda **sin verificar** lo demás: el módulo tiene 6 símbolos y el editor 34, así que 28 tipos siguen sólo en su tabla | Los tres entornos dibujan el mismo símbolo, y es el de la norma | `symbology.test.js` |
| V2.04 | **El 2D es el de la hoja** | **Sin verificar (31 oct), con motivo.** Pide **medidas en mm** contra el fixture, y las medidas están en el **plano mecánico de la hoja**: en este equipo no hay extractor de PDF (`pdftotext`, `pypdf`) y añadir uno es una dependencia nueva, así que no se pueden leer. Lo que **sí** se midió: la app trabaja en **agujeros** (`P = 26 px` = 2,54 mm en `js/protoboard/config.js`), y `COMPONENT_SPECS` lleva `step` por tipo (16 tipos) — la separación de patas en agujeros—; el 2D dibuja sobre esa rejilla, así que la separación es múltiplo del paso de la protoboard **por construcción**. Falta la otra mitad: que ese múltiplo sea el de la hoja (una resistencia axial a 4 agujeros son 10,16 mm, y la hoja del fabricante dice otra cosa según el montaje). **No se escribe «verificado»** sin haber leído el plano | Medidas en mm contra el fixture | `model-2d.test.js` |
| V2.05 | **El 3D es el de la hoja** | **Sin verificar (31 oct), con motivo.** Pide **caja envolvente, altura y separación de patas en mm ±0,2** contra la hoja, y esos números están en el **plano mecánico del PDF**: en este equipo no hay extractor (`pdftotext`, `pypdf`) y añadir uno es dependencia nueva. Es el mismo muro que V2.04. Lo que sí se puede afirmar: el 3D dibuja sobre la misma rejilla de 2,54 mm que el 2D (`P = 26 px` en el 2D; el 3D usa las mismas coordenadas de agujero), así que la separación es múltiplo del paso por construcción | ±0,2 mm contra la hoja | `model-3d.test.js` |
| V2.06 | ~~La revisión eléctrica la conoce~~ | **Hecho el 31 oct**: `tests/design-erc.test.js` con **11 comprobaciones** sobre **siete reglas** (sin fuente, corto, LED sin resistencia, LED al revés, pata suelta, integrado sin alimentación, regulador sin condensadores), cada una con su caso que la dispara y su caso que no. **El archivo que la cabecera de `erc.js` prometía no existía**: decía «cada regla con prueba positiva y negativa en `tests/design-erc.test.js`» y ese archivo no estaba. Quedan **diez reglas sin probar**, listadas en la salida para que no se olviden | Reglas por tipo de pata, con caso bueno y malo | `design-erc.test.js` |

### 5.2 · El algoritmo

| # | Tarea | Cómo | Hecho cuando | Prueba |
| --- | --- | --- | --- | --- |
| **V2.07** | ~~Invariantes~~ | **Hecho el 31 oct**: `tests/invariants.test.js` con **cuatro circuitos** de formas distintas (dos, tres y cuatro patas) y **18 comprobaciones**. No se fía de `verify()`: mira el resultado **por su cuenta** —ninguna pieza sin sitio, ningún agujero con dos patas, ninguna tira con dos redes— y además exige que **la traducción traiga su propio `verify()` dentro** (`result.verify = verify(...)` en `translator.js`), que es lo que hace que se compruebe **en cada traducción y no en algunas**. Y se prueba **al revés**: moviendo una pata al agujero de otra, la prueba lo ve **y** `verify()` lo canta | Se comprueban en cada traducción | `invariants.test.js` |
| **V2.08** | ~~Golden files~~ | **Verificado el 31 oct**: ya estaba hecho (plan 07 · E-06) y esta ficha lo da por bueno **con la prueba delante**. `tests/translator-golden.test.js`: **60 casos** —los cuatro circuitos de ejemplo × las cinco disposiciones de placa × las opciones de la app— con la huella de lo que el traductor devolvió el día que se congeló. Comprueba que el golden tiene **los 60, ni uno menos** (un caso que desaparece deja de vigilar) y que cada uno sale **bit a bit** igual. **Probado al revés**: cambiar `step` de la resistencia de 4 a 3 pone el golden en rojo y el mensaje dice **cuál y qué se movió** —«phaseMeter 2x2 0.95 — puentes 54 → 57 · longitud 615 → 765»—. Regenerar sin mirar el diff es apagar la alarma, y está escrito en la cabecera de la prueba | Cambiar el algoritmo cambia el golden y hay que aprobarlo | `translator-golden.test.js` |
| **V2.09** | ~~Diferencial~~ | **Hecho el 31 oct**: `tests/differential.test.js` con un **segundo traductor, lento y tonto** (coloca cada pieza en un carril y tiende un cable por red) contra el real en **500 esquemas** generados con semilla `20261031` y **50 más con rieles**; **3 313 comprobaciones, 0 fallos**. Se exige, por este orden: el bruto monta (`verify()` + `tests/helpers/physical-check.js`), el real monta en los 550, el real no falla donde el bruto monta, el real **no usa más cables** (0 casos con más; 498 mejor, 0 igual) y la cifra de `WIREBOARD_EASE.easeOf` no empeora. **Dos excepciones declaradas y medidas**, no escondidas: hashes `1736917593` (delta 2) y `1282698196` (delta 27), donde el real usa **4 cables frente a 6** pero su cable ruteado por la rejilla mide más que la línea recta del bruto; la prueba falla si aparece otra, si una crece o si una deja de aparecer. En la tanda con rieles **no se compara la facilidad** —el real usa el riel como bus y su ruteo es más largo—, pero sí validez y número de cables. La alarma se prueba al revés: una pata movida y un cable quitado los ven **los dos** comprobadores. Límites dichos: 2–5 piezas, placa de 30 columnas, sin DIP ni micro | Mismo resultado o mejor | `differential.test.js` |
| **V2.10** | ~~Casos límite~~ | **Hecho el 31 oct**: `tests/edge.test.js` con **los siete bordes** —0 piezas, 1 pieza, 100 piezas, sólo cables, sin tierra, 2 placas y pieza girada— y **29 comprobaciones**. Para cada uno se exige que el traductor **no se cuelgue** (tope de 8 s), **no lance** y **diga algo**: un montaje que `verify()` acepta o un error con texto. Encontró **un defecto real**: un esquema **sin piezas** devolvía un resultado vacío **sin decir nada** —quien llamaba no podía distinguir «no había nada» de «algo falló»—; ahora devuelve «El esquema no tiene piezas: no hay nada que montar». Y dos cosas que el formato no tiene y se dicen: **no se puede pedir la orientación** de una pieza (la elige el traductor, con tres valores: `horizontal`, `vertical` y `vertical-to-rail`), así que el caso comprueba que la elige y que usa más de una | Cada uno con su prueba | `edge.test.js` |
| **V2.11** | ~~Determinismo~~ | **Hecho el 31 oct**: `tests/determinism.test.js` con **100 esquemas × 2 ejecuciones** y **201 comprobaciones**. Cada esquema se traduce **dos veces** y se comparan las fotos canónicas (claves ordenadas, para que el orden de un objeto no se confunda con un cambio de montaje); y una **tercera vez después de traducir otro circuito en medio**, que es donde aparecen las fugas de estado entre llamadas. Los 100 esquemas se generan con un **generador con semilla** (`mulberry32`): si falla el caso 37, se puede volver a él — un generador aleatorio de verdad daría un fallo que no se repite, que es justo lo que no sirve. Y se comprueba que **los 100 montan algo** (100/100 con colocaciones): comparar dos vacíos habría sido un aprobado que no prueba nada | 100 esquemas × 2 | `determinism.test.js` |
| **V2.12** | ~~Densidad y cable~~ | **Hecho el 31 oct**: `tests/density.test.js`, los **60 casos** de la matriz medidos contra v9. **17 de los 18 grupos** (circuito × disposición) separan: de 5–7 columnas al 10 % a 29–30 al 95 %, sin un solo paso atrás. El que no separa —el medidor de desfase en 2 × 1— está **ya lleno al 10 %** (30 + 30 de 30 columnas) y se comprueba contra `balance.targets` y `colsPerModule`: no es una excepción apuntada. Se mide la **suma** de los anchos de todas las placas y no el máximo, porque el máximo daba «quieto» al medidor en 1 × 2 cuando su segunda placa pasaba de 13 a 30 columnas: el máximo lo tapaba la primera, ya llena. **Cable: 11 366 → 11 318 (−0,42 %)**, 9 casos mejoran, 46 igual y **5 empeoran +11 (1,9 %)** —el medidor en 2 × 1, donde el optimizador cambió 11 de cable por 6 solapes menos (puntuación 968 frente a 969)—; los cinco están declarados con su tope y la prueba falla si aparece otro o si el declarado crece, y también si uno declarado deja de empeorar (la tabla mentiría). v9 se congela con `tools/make-density-baseline.cjs` desde `3ea10b8`, sin depender de git en cada pasada. Probado al revés: con el mando a 0, **0 de 18** grupos separan y 15 casos empeoran | 60 casos medidos | `density.test.js` |
| **V2.13** | ~~Rendimiento~~ | **Hecho el 31 oct**: `tests/perf.test.js`, con las **opciones de la aplicación** (densidad 10 %, optimizador de 1 200 pasos, ruteo geométrico), una pasada de calentamiento que no cuenta y **mediana de tres**. **20 piezas 207 ms** (tope 300), **80 piezas 1 091 ms** y **100 piezas 1 552 ms** (tope 2 000), en el tablero más pequeño donde caben. Y se comprueba que el montaje está hecho —todas las piezas, sin problemas, verificando—: medir un traductor que se rinde rápido sería un récord de nada. **De dónde salió**: 100 piezas tardaban **4 209 ms**. El perfil decía que el 80 % era la colocación, que recalculaba la caja de cada pieza ya puesta —recorriendo sus patas con `for…in`— por cada candidato, y buscaba cada hueco construyendo la cadena `${col}${row}`. Tres cambios: las cajas y el índice de redes se calculan **una vez por pieza** (no por candidato), caché numérica de huecos y nodos, y claves numéricas en el ruteo (celdas, aristas y el campo exacto). **El golden de los 60 casos sigue bit a bit igual**: se hizo 2,7 veces más rápido sin cambiar un solo montaje. **Segunda pasada el 31 oct por la tarde**: el caso de 100 piezas volvió a medir 2 105–2 249 ms en este equipo y puso la puerta en rojo. Se quitó el `Map` del A* (ahora `Float64Array`/`Int32Array` reutilizados), se dejaron de recalcular las posiciones físicas dentro de los bucles dobles y `holeScore` usa vecinos precalculados: **1 809 ms** de mediana y el golden de los 60 casos otra vez bit a bit igual | Medido | `perf.test.js` |

### 5.3 · La revisión eléctrica (ERC)

| # | Tarea | Hecho cuando |
| --- | --- | --- |
| **V2.14** | ~~Las siete reglas de la ficha~~ | **Hecho el 31 oct**: las **siete** con caso bueno y caso malo, y **cuatro más** que ya sabían hacerlo sin prueba. `design-erc.test.js` pasa de **11 a 19 comprobaciones** sobre **once reglas**. Las tres que faltaban de la ficha no eran analógicas: **salida contra salida** (`D_CONFLICT`), **entrada flotante** (`D_INPUT_FLOAT`) y **salida a un riel** (`D_OUTPUT_RAIL`) las decide el motor del laboratorio —quién es salida y quién entrada lo sabe él, no un netlist escrito a mano—, así que se montan con `createLab` y se comprueban contra el mismo `checkDigital` que usa el panel: un 7404 con sus dos salidas unidas, un 7400 con una entrada al aire y su puerta en uso, y una salida clavada a GND, cada uno con su pareja que no dispara. Se añade **polaridad del electrolítico** (`CAP_POLARITY`), que la ficha pedía bajo «polaridad invertida» y sólo estaba el LED. **La cabecera de `erc.js` se corrige**: decía que cada regla tenía prueba y no era verdad; ahora lista las once probadas y nombra las cuatro que faltan (`BJT_BASE_NO_R`, `OPAMP_HALF`, `D_FANOUT`, `D_SPARE_GATES`), que también salen en la salida de la prueba | Cada regla con su caso bueno y su caso malo |
| **V2.15** | ~~Cada aviso dice dónde y por qué~~ | **Hecho el 31 oct**: `tools/t-erc-panel.cjs`, **12 comprobaciones** a 1280 y a 375. El aviso nombra la pieza (**D1**) y el motivo (**«va directo a la fuente, sin resistencia: se quema»**), sale como error y no como nota, y **pulsar su referencia selecciona la pieza en el dibujo** (`g.comp.sel` = `c3`); el **doble clic sobre el aviso entero** hace el mismo viaje, que es el gesto de quien no ve el botón pequeño. **Encontró un defecto real a 375**: la pastilla «Diseño» quedaba **detrás de la paleta** —medido: pastilla en y=621, paleta desde y=396— y el panel, al ser `fixed` dentro de un lienzo con `transform` y `overflow:hidden`, se resolvía contra el lienzo y también quedaba tapado. Ahora a ≤640 la pastilla sube al borde superior del lienzo y el panel se abre **como hoja sobre la ventana** (se cuelga de `body` al abrirlo). La prueba lo exige: la referencia tiene que estar **a la vista** antes de pulsarla | Pulsar el aviso lleva a la pieza | `t-erc-panel` |
| **V2.16** | ~~Ningún falso positivo en los 60 golden~~ | **Hecho el 31 oct**: `tests/erc-golden.test.js`, **4 comprobaciones**. Los 60 casos del golden son circuitos correctos —los cuatro ejemplos del editor, que llevan meses montándose sin una queja—, así que **cualquier error o aviso que la revisión les saque es un falso positivo**. Salen **0**, y no «pocos»: un aviso que se ignora enseña a ignorar también el que importa. Se comprueba además que cada aviso apunte a **piezas que existen** en su netlist —un aviso sobre `D9` cuando no hay `D9` se ve igual de roto desde la interfaz— y que las **notas** (`info`, que no acusan) sean sólo la conocida: el 7805 del medidor de desfase sin condensadores. Una nota nueva pone la prueba en rojo para que se mire, no para que se ignore | 0 falsos positivos | `erc-golden.test.js` |

### 5.4 · Los botones y el flujo

| # | Tarea | Hecho cuando |
| --- | --- | --- |
| **V2.17** | ~~Cada botón del Traductor con su sonda~~ | **Hecho el 31 oct**: `cover-ui --strict` da **0 controles visibles sin sonda** y **0 deshabilitados sin motivo** en las tres páginas —**index 133 · protoboard 93 · protoboard3d 94 = 320 controles**—. Pero «visible» dejaba fuera los que sólo salen tras una acción, que son justo los que nadie prueba: se añade `tools/t-traductor-botones.cjs` con **25 comprobaciones** sobre los del paso 1 y el paso 2. Paso 1: el menú Archivo carga el ejemplo (0 → 3 piezas), **Deshacer** y **Rehacer** con su botón, el panel de la resistencia (escribir `1k` cambia el valor leído) y el del LED (el color elegido se guarda en el esquema). Paso 2: el desplegable de tamaño por su camino real —«Personalizada» y luego **−/+/columnas**—, la rejilla de placas (2 × 2 cambia el tablero), el aviso que se cierra con su **×** y los **cinco botones de la guía**, incluidos sus estados apagados en el primer y el último paso. `cover-ui --declarar` sube el manifiesto de **309 a 350** filas con evidencia. **Queda dicho lo que falta**: 123 filas del Traductor siguen sin evidencia, y 75 de ellas son el **engranaje de temas**, que es compartido con las otras ocho páginas y pide su propia sonda | `cover-ui` |
| **V2.18** | ~~Deshacer y rehacer de verdad~~ | **Hecho el 31 oct**: `tests/editor-history.test.js`, **6 comprobaciones**. **50 acciones** de las cinco clases que ocurren de verdad —colocar, mover, girar, tender un cable y cambiar las bandas de una resistencia—, **50 deshacer** y el estado **idéntico al inicial**, comparado como JSON completo (piezas, cables y `uid`); y **50 rehacer** devuelven el estado final. Los dos bordes que hacen que un historial sirva: **deshacer de más devuelve `false` y no toca el esquema** —un historial que se come el trabajo al llegar al fondo es peor que no tenerlo— y **una acción que no cambia nada no se apila**, porque si no hay que pulsar Deshacer dos veces para ver algo y eso enseña a no fiarse. Se prueba el módulo (`history.js` no toca el DOM ni el almacenamiento); el cableado con la interfaz —los botones, el refresco, el guardado— lo prueba `t-traductor-botones` en Chrome | 50 acciones, 50 deshacer, estado idéntico | `editor-history.test.js` |
| **V2.19** | ~~Guardar, abrir, exportar PDF y JSON~~ | **Hecho el 31 oct**: `tests/project-format.test.js`, **6 comprobaciones**. **El esquema manda**: los cuatro `.breadwire.json` del árbol y un proyecto analógico de prueba pasan `formato/proyecto.schema.json` con `schema-lite` —un archivo que el producto escribe y su propio esquema rechaza es un archivo que nadie más puede leer—. **Ida y vuelta sin pérdida**: `projectToJson` → `projectFromJson` devuelve el objeto **igual, campo a campo**, comparado entero y no por cuatro claves, y un campo que no conocemos **sobrevive**. **Los archivos viejos migran**: un volcado plano `{comps, wires, uid, board, netlist}` se sube al formato 1 conservando tablero y netlist. **El PDF está bien formado**: cabecera, tabla `xref` con una entrada por objeto y `startxref` apuntando a ella —se comprueba objeto por objeto que su desplazamiento cae donde debe—, que es lo que hace que un PDF abra o no. **Encontró un defecto real**: `migrateProject` ponía `savedAt: null` y dejaba `sim: undefined`, y el esquema pide una cadena y un objeto: **un archivo viejo migrado no pasaba la validación**. Ahora las claves opcionales se omiten cuando no hay dato en vez de ponerse a null | `schema-lite` en verde | `project-format.test.js` |
| **V2.20** | ~~Los tres pasos hacia atrás~~ | **Hecho el 31 oct**: `tools/t-tres-pasos.cjs`, **20 esquemas × ida y vuelta** (esquema → 2D → 3D → 2D → esquema, cinco cargas por caso, **110 s**). Cada esquema sale de un **generador con semilla** (`mulberry32`): si falla el 13 se puede volver a él. Se compara el **JSON entero** de lo guardado con lo sembrado —piezas, cables y `uid`, **byte a byte**: un id que cambia o un cable que pierde un punto también es pérdida— y además se exige que el 2D haya montado algo y que el 3D haya dibujado su lienzo, porque «no se rompió nada» sería cierto si no hubiera pasado nada. **Cero errores de JavaScript** en las 100 cargas. Un tropiezo real por el camino: sembrar con `addInitScript` borraba en cada navegación el netlist que el editor acababa de guardar y el 2D se quedaba con el tablero vacío; se siembra desde la propia página | Ida y vuelta × 20 esquemas | `t-tres-pasos` |

**Puerta de la fase 2**: 33 piezas × 6 = 198 filas hechas o «sin verificar» con
motivo; invariantes en verde en las 60 golden; 0 falsos positivos de ERC; las 36
pruebas del traductor más las nuevas.

---

## §6 · Fase 3 · Electrónica digital

**Medido hoy**: 119 integrados, 33 118 líneas en `js/digital/`.

| # | Tarea | Cómo | Hecho cuando | Prueba |
| --- | --- | --- | --- | --- |
| **V3.01** | **Los 119 integrados, uno a uno** — **a medias, y se dice qué mitad** | **Función: 119 de 119** tienen una prueba de comportamiento que los nombra (medido el 1 nov sobre `tests/*.test.js` sin contar comentarios; antes decía 55 y luego 75: las dos veces estaba medido sobre una lista incompleta de archivos). Las **25 puertas** en `truth-table.test.js` (todas las combinaciones, 8 936), **16 bloques** en `truth-blocks.test.js`, los secuenciales de `sequential.test.js`, los **13** de `ttl-extra.test.js` y los **19** de `catalog-chips.test.js`, más el fuzz de los **119** con semilla (64 vectores: ninguno lanza, ninguno se sale de sus patas). **Ninguno queda fuera**: los cinco últimos (7495, 74137, 74195, 74196 y 74197) entraron el 1 nov con su prueba de comportamiento, y ya no hay ninguno que sólo aparezca en la tabla de patas. La **tabla por integrado con las 5 comprobaciones está hecha** (1 nov) y se regenera con `node tools/cover-chips.cjs` en `planes/integrados.md`: **119 filas**, función y símbolo **119 de 119**, y **90 con el patillaje `sin verificar`** con su motivo escrito (en este equipo no hay extractor de PDF y no se rellena a ojo); la puerta la corre y sale con 1 si un integrado se queda sin función probada. De los 119, el 74181 sólo está en las dos funciones que no admiten duda. **Hoja del fabricante y patillaje: `sin verificar` con motivo** — en este equipo no hay extractor de PDF y no se rellena a ojo; el símbolo IEEE sí está (V3.04, 119 de 119) | 119 filas con las 5 comprobaciones | `datasheet.test.js` + `catalog.test.js` + `truth-table.test.js` + `truth-blocks.test.js` |
| **V3.02** | ~~Función lógica contra la tabla de verdad~~ | **Hecho el 31 oct (puertas)**: `tests/truth-table.test.js`, **4 comprobaciones**. Las **25 puertas** del catálogo —NAND, NOR, NOT, AND, OR, XOR, XNOR y búfer, de 1 a 13 entradas— contra su función **en todas las combinaciones**: **8 936**, incluida la de 8 192 del 74133. La función esperada está escrita a mano desde el nombre del chip; si el catálogo y esa tabla discrepan, uno de los dos miente. Las **5 de tres estados** se prueban con el enable apagado: la salida **no se conduce**. Y los **119 integrados** pasan un fuzz con semilla (64 vectores cada uno): ninguno lanza, ninguno devuelve algo que no sea 0 o 1 y ninguno escribe en una pata que no sea de salida. **Dos patas bidireccionales declaradas**, no ignoradas: el BI/RBO del 7447 y del 74247, y el lado A del transceptor 74245. Probado al revés: poner AND en el 7400 pone la prueba en rojo y dice la combinación exacta («patas 1,2=00 → 1, se esperaba 0»). **Ampliado el 31 oct** con `tests/truth-blocks.test.js`: **16 bloques combinacionales** con su tabla completa —**74138** (una salida baja por dirección y ninguna con el enable apagado), **74139** (dos decodificadores independientes, cada mitad con su dirección), **7442** (0–9 una salida; 10–15 ninguna), **74151** (la entrada que dice la dirección, y W su contraria; deshabilitado Y=0 y W=1), **74153** (dos de 4 a 1 con dirección común), **74157** (cuatro canales entre A y B), **74147** (gana la tecla más alta; sin teclas no hay número), **74283** (**las 256 sumas** con su acarreo) **7485** (comparación de 4 bits con cascada), **7447 y 74247** (los dígitos que no admiten duda, el 15 que apaga, `BI`, `LT` y el borrado del cero con su RBO) **74280** (las **512** combinaciones de 9 bits, paridad par e impar) y las cuatro **AND-OR-Invert / AND-OR** (7454, 7455, 7464 y 7458, grupo a grupo)—. Dos correcciones que salieron de aquí: el 74139 **no** comparte dirección entre mitades y el enable del 74157 se llama **E**, no G. **Ningún integrado queda sin prueba propia** (1 nov: los cinco últimos, 7495, 74137, 74195, 74196 y 74197) y, de los 119, el 74181 está sólo en las dos funciones que no admiten duda: su función y su secuencia son la misma prueba con otra tabla, pero el patillaje contra la hoja sigue **sin verificar** | 2^n casos por chip | `truth-table.test.js` · `truth-blocks.test.js` |
| **V3.03** | ~~Secuenciales~~ | **Hecho el 31 oct (biestables y contadores)**: `tests/sequential.test.js`, **17 comprobaciones**. **8 biestables** —el D 7474 y los JK 7473, 7476A, 74107, 74109, 74112, 74113 y 74114—, cada uno **en su flanco y sólo en su flanco**: el estado cambia en el flanco que dice su hoja, aguantar el nivel no cambia nada y el flanco contrario tampoco. **JK** mantener, conmutar (dos veces), poner y borrar; **D** copia en el flanco y no antes; **reset y preset mandan sin reloj**. **Dos contadores** recorren su secuencia completa y vuelven a empezar —**74160 (0–9)** y **74163 (0–15)**— y su CLR los devuelve a 0, con la diferencia que separa a los dos: el 74160 borra **asíncrono** y el 74163 **en el flanco**, como dice su hoja. Probado al revés: cambiar el flanco del 7473 a subida pone la prueba en rojo. **Ampliado el 31 oct con los latches**: **7475 y 7477** (transparentes con G, mantienen con G a 0, y su negada), **74279** (S-R con las entradas activas a 0: S pone, R borra, las dos a 1 mantiene) y **74259** (direccionable: CLR borra los ocho y sólo escribe la dirección que le toca). **Y los registros de desplazamiento**: **74164** (serie→paralelo por A·B, un bit por flanco, CLR que vacía), **74165** (carga en paralelo con SH/LD y suelta por QH), **74194** (universal: mantiene con S=00, desplaza a los dos lados y carga con S=11) y **74595** (**el latch de salida no cambia hasta que llega RCLK**). **Y dos contadores más**: **74161** (binario con borrado asíncrono, la secuencia 0–15 en la misma tabla que el 74160 y el 74163) y **7490** (las **dos etapas por separado**: `CKA` divide por 2 en QA y `CKB` cuenta 1, 2, 3, 4 y vuelve a 0 en QB..QD — no es un contador de 4 bits con un reloj, y eso es lo que se enseña). **Y los arriba/abajo 74192 y 74193**: dos relojes (`UP` y `DOWN`), carga asíncrona y borrado; se prueba subir, bajar, cargar y **dar la vuelta al módulo** (9→0 en el 74192, 15→0 en el 74193). **Y las ALU**: **74381** con **sus ocho funciones** de la hoja (borrar, B−A, A−B, A+B, XOR, OR, AND y todo a 1, con su acarreo de entrada —una resta limpia se hace con Ci=1, como en el integrado—) y **74181** sólo en las dos que no admiten duda (con M=1, S=1111 deja pasar A y S=0000 lo niega): **su tabla tiene 32 filas** y los códigos de AND y OR usan el complemento de B, así que inventarlos sería peor que dejarlo dicho. **Y los cuatro latches que faltaban** (1 nov): **74256** —dos latches de 4 bits que comparten A0/A1: escribe **sólo** la dirección que le toca (escribir en la 1 no pisa la 0), cada mitad con su dato y CLR̄ que borra las dos— y **74298**, **74398** y **74399** —multiplexor 2 a 1 con registro: S elige D0 o D1, el flanco lo guarda y entre flancos **no sigue a D**; el 398 saca además la negada—. Aquí hay una trampa que costó un rato: **no las tres cargan en el mismo flanco**. El 298 de ON Semiconductor carga en la transición de ALTO a BAJO y el 398/399 de Motorola son «fully positive edge triggered»; además el 399 lleva el reloj en la **pata 9**, no en la 11. La prueba fija las tres cosas y se comprobó al revés: cambiar el flanco del 298 o mover el reloj del 399 la pone en rojo. **Y los arriba/abajo 74190 y 74191** (1 nov): una sola pata manda el sentido (D/U alto = abajo), CTEN̄ a 0 habilita, LOAD̄ carga A–D **sin reloj** y mientras está a 0 la salida sigue a las entradas, no es una carga de un flanco; se recorre la cuenta entera en los dos sentidos (0–9 y 0–15). **Aquí salió un defecto de verdad**: MAX/MIN estaba escrito «alto en el máximo» y en bajada el integrado avisa al llegar a **cero** —la mitad de las veces acertaba—; ahora los dos avisos (RCŌ y MAX/MIN) miran el sentido, y la prueba recorre valor a valor para no volver a dejarlo pasar. El ancho del pulso de RCŌ y su condición de CTEN̄ quedan `sin verificar` con motivo: no hay hoja a mano que lo fije y no se rellena a ojo. **Quedan** los contadores de las otras familias y las 30 funciones del 74181: la misma prueba con otra tabla, y van con V3.01 | Cada uno con su cronograma | `sequential.test.js` |
| **V3.04** | ~~El símbolo~~ | **Verificado el 31 oct con la prueba delante** (ya estaba hecho y la ficha lo da por bueno). `tests/symbology.test.js`, **24 comprobaciones**: el símbolo del plano marca como alimentación **exactamente VCC y GND del datasheet** en los **119**; el 2D numera cada pata con su número y su nombre; en la placa **un agujero por pata, la 1 junto a la muesca y las dos filas a caballo del canal**; 2D y 3D tiran VCC y GND de las patas del datasheet y no de las esquinas; y los seis símbolos comunes salen del **módulo compartido** (`js/parts/symbols-ieee.js`), que es lo que usan editor y simulador. `tests/chip-symbols.test.js`, **19** más, miden familia, geometría y patas de los 119 en Node. **Las cuatro salidas son la misma por construcción**: SVG, PNG y PDF serializan el **nodo SVG vivo** (`exportDrawing(el.svgSch, …)`), así que no pueden dibujar otro símbolo; y `t-digital-symbols` comprueba en Chrome, integrante a integrante, que aparece su grupo con su nombre, que dibuja algo dentro, que cada pata de señal tiene su rabito y que se monta en la placa | Mismo módulo que los otros entornos; patas en su sitio | `symbology.test.js` · `chip-symbols.test.js` · `t-digital-symbols` |
| **V3.05** | ~~Tabla → esquemático~~ | **Hecho el 31 oct**: `logic-proof.test.js` ampliado con **200 tablas al azar de 5 y 6 variables** (semilla fija), en SOP y en POS: **385 minimizaciones exactas y 15 declaradas aproximadas**, todas **equivalentes a la tabla** (se evalúa cada fila) y **mínimas cuando el resultado dice ser exacto** (contra una fuerza bruta independiente). Ya estaban: **13 302** funciones de 1–3 variables con «no importa» y **las 65 536 de 4 variables**, mínimas en SOP y POS, y la cadena tabla → esquemático → placa → patas en 40 tablas × 4 modos. **Dos defectos encontrados y arreglados**: la fuerza bruta de la prueba usaba máscaras de 32 bits y con 6 variables (64 minterms) **se desbordaba a partir del 32**, con lo que «demostraba» mínimos falsos (decía 15 donde el mínimo es 16); y el **Petrick con reducción de filas no terminaba** con 6 variables y funciones de muchos primos — la prueba de 200 tablas se quedaba colgada. La cobertura se elige ahora por **ramificación y poda** con presupuesto de nodos: acotada en tiempo, exacta cuando termina, y `exact: false` cuando no | 200 tablas aleatorias | `logic-proof.test.js` |
| **V3.06** | ~~Esquemático → 2D → 3D~~ | **Verificado el 31 oct con la prueba delante**, en los dos sentidos y con más de lo que pide la ficha. **Ida**: `logic-proof.test.js` hace tabla → esquemático → placa → **simulación pata a pata** → tabla en **40 tablas al azar × 4 modos** (SOP, POS, sólo NAND, dos niveles): **160 vueltas completas**. **Vuelta**: `lab-to-table.test.js` monta **los 105 integrados** en la placa, los pasa al esquemático y compara la tabla del plano fila a fila con lo que hace el motor —**541 comprobaciones**—, y `lab-to-circuit.test.js` (8) cubre el caso pequeño (7408, dos interruptores, un LED). `digital-netlist.test.js` (12) prueba el módulo del netlist por su cuenta. **Lo que esto demuestra y lo que no**: la comparación es de **comportamiento en cada pata y en cada fila**, no de objetos de red uno a uno; y como una red mal unida cambia la tabla en las filas donde las variables difieren, el comportamiento cubre la estructura para todo lo que el usuario ve. Nadie compara los `net` como datos: queda dicho | Ida y vuelta | `logic-proof.test.js` · `lab-to-table.test.js` · `lab-to-circuit.test.js` |
| **V3.07** | ~~Cableado pata a pata~~ | **Hecho el 31 oct**: `tests/lab-engine.test.js`, **5 comprobaciones**. Un cable une **sus dos patas y nada más** —las otras dos piezas del circuito se quedan fuera, y hay exactamente tres redes—; **VCC y GND son fijas** (la pata de alimentación de un 7400 cae en ellas sin cablear, y una entrada no); los cables **encadenados** (a—b, b—c) dejan a los tres juntos; y un cable **de una pata a sí misma** no inventa redes. El union-find se contrasta en **100 circuitos aleatorios** (semilla fija) con una cuenta hecha aquí a mano: **807 cables, 4 261 pares de patas**, y **cero discrepancias**. Y se comprueba que la comparación **no sea la de «todo unido con todo»**: **79 de los 100** acaban con más de una red, que es lo que hace que comparar la partición diga algo | 100 circuitos | `lab-engine.test.js` |
| **V3.08** | ~~Arduino: compilador~~ | **Hecho el 31 oct**: `tests/arduino-compat.test.js`, **3 comprobaciones** y **88 construcciones**. **Un caso por construcción**, cada uno un sketch mínimo que la usa, compilado con el compilador de verdad: pines, tiempo, sonido, registros de desplazamiento, pulsos, interrupciones, las 17 funciones de números, bits y bytes, caracteres, las 10 del puerto serie, las **24 constantes** y las **6 bibliotecas** (Servo, DHT, LCD I²C, NeoPixel, pitches). Y se comprueba **en los dos sentidos**: cada nombre que el documento promete tiene su caso y el documento no puede quedarse corto ni largo —**132 nombres en el documento, 169 en la prueba**—, de modo que la lista y el compilador no se pueden separar sin que la puerta lo diga. Además, lo que el documento dice que **no** está (`Wire.h`) tampoco compila: el aviso nombra la biblioteca. **Dos trampas que salieron**: los errores del compilador traen `msg` y no `message` —filtrar por `message` descartaba todos y la prueba daba verde sin mirar nada— y el bloque de constantes del documento va **partido en tres líneas** | 1 caso por construcción | `arduino-compat.test.js` |
| **V3.09** | ~~Arduino: tiempo virtual~~ | **Hecho el 31 oct**: `tests/arduino-runtime.test.js`, **3 comprobaciones** y **22 casos**. **16 sketches por el puerto serie** con el valor exacto: `delay(500)` deja `millis` en 500, `delay(0)` no avanza, `delayMicroseconds(400)` son 400 µs, diez `delay(10)` son 100, `micros()` va **de 4 en 4**, `millis()` no retrocede, `while(millis()<50)` sale a los 50, dos `delay` se suman, `delay(2000)` no se queda corto y un bucle sin `delay` no cuelga. **Un `while(1)` sin `delay` no congela el fotograma** (termina en menos de 2 s y el micro sigue en `running`). Y **5 casos de interrupción** por el camino de verdad —botón cableado, motor asentando y `sense()`—: **D2 y D3** disparan en FALLING (2), RISING (2) y CHANGE (4) sobre dos pulsaciones, y con `noInterrupts()` no dispara ninguna. Probado al revés: esperar 501 ms pone la prueba en rojo con su número | 20 sketches | `arduino-runtime.test.js` |
| **V3.10** | ~~Arduino: piezas con modelo~~ | **Verificado el 31 oct con la prueba delante: 7 de 7.** Cada pieza tiene su suite y no una: **servo** (11), **HC-SR04** (6), **potenciómetro y LDR** (13, en `analog-parts.test.js`), **DHT11** (11), **LCD I²C** (15) y **tira WS2812** (12) — **68 comprobaciones** en total, todas en verde. La tira, que era la que faltaba, prueba lo que más se falla en la placa: `setPixelColor` y `fill` escriben en el **búfer** y **sin `show()` no se enciende nada**. El LCD guarda la memoria del HD44780 (40 columnas por fila, 16 a la vista) y el DHT avisa y devuelve 0 sin sensor, como se decidió. **Lo que estas suites no son**: no son hojas de datos —el modelo de cada pieza está escrito a mano y su patillaje contra el PDF sigue «sin verificar» con motivo (V2.01)—; lo que demuestran es que la pieza **contesta lo que promete** en el compilador, en el motor y en el montaje | 7 de 7 | `servo` · `sonar` · `analog-parts` · `dht` · `lcd` · `ws2812` |
| **V3.11** | ~~Blockly → C++~~ | **Hecho el 31 oct**: `blocks.test.js` sube a **17 comprobaciones**. **Los 12 bloques del taller**, uno a uno, generan C++ que **compila el compilador de verdad** —los de sentencia dentro de `loop`, las expresiones dentro de un `println`, y los dos de placa solos—, así que un bloque nuevo que genere código roto se cae aquí. Y **30 programas al azar** (semilla fija) encadenando de 2 a 6 sentencias: los 30 compilan. Ya estaban: el taller de arranque, el vacío, `if`/`else`, dos bucles anidados sin compartir contador, variables con acentos, `Serial`, `tone`, un bloque desconocido y un hueco vacío. Probado al revés: cambiar el `MODE` por defecto por `NOPE` pone en rojo el bloque exacto | 30 programas | `blocks.test.js` |
| **V3.12** | ~~Cronograma~~ | **Hecho el 31 oct**: `tests/timing.test.js`, **4 comprobaciones**. **10 circuitos × 8 muestras**, paso a paso, contra lo que dice la teoría: el reloj solo (10101010), por una **7404** (01010101), por una **NAND con A=B** (01010101), por una **AND** (10101010), por una **NOR** (01010101), por una **OR con la otra entrada a 1** (siempre 1), por el **7490** que divide por 2 en QA (01100110), por el **74160** en QA (÷2, 11001100) y en QB (÷4, 00111100), y por el **7474** con D=1 (11111111). Y la ventana **mide lo que hay**: `channelStats` saca periodo 2, ciclo 50 %, 7 flancos y 3 subidas del reloj, el periodo 4 del 7490 y 0 flancos de la señal fija. Se prueba además que el anillo **guarda las últimas 64** y que el CSV alinea por el final. **Dos tropiezos que quedan escritos**: sin un `settle` antes de empezar el primer flanco no se ve (el motor compara con el paso anterior), y el CSV del cronograma usa `,` y `\n` mientras el de la tabla usa `;`, BOM y `\r\n` — **apuntado como deuda B-3**: un Excel en español abriría el primero en una sola columna | 10 casos | `timing.test.js` |
| **V3.13** | ~~Cada botón del entorno~~ | **Hecho el 31 oct**: `cover-ui --strict` da **0 controles visibles sin sonda** y 0 deshabilitados sin motivo en las 11 páginas; el entorno digital tiene **190 controles**, **142 con evidencia** de un clic grabado. Los menús ya los pulsaban `t-menu-all` (45) y `t-menu-parity` (21). Lo que faltaba era el **engranaje**: once temas, dos apariencias, diez acentos, seis fondos y dos deslizadores, escondidos en las once páginas a la vez. `tools/t-temas.cjs` los abre y los pulsa en cada una: **55 comprobaciones**, con los **7 temas a la vista aplicándose** (`data-theme`), las **2 apariencias** cambiando `<html>`, los acentos y fondos respondiendo y la vuelta al tema de siempre. **Los 4 temas secretos** (`workbuddy`, `deepseek`, `ivory`, `japan`) no se pulsan: están ocultos a propósito y se declaran. El manifiesto pasa de **344 a 714** filas con evidencia. **Queda dicho**: 322 filas sin evidencia, casi todas de menús y paneles que se abren con un clic previo, y el **idioma** sin sonda propia —`setLang()` recarga la página y con once seguidas el navegador se queda sin recursos— | `cover-ui` |
| **V3.14** | ~~Las 4 vistas~~ | **Hecho el 31 oct**: `tools/t-cuatro-vistas.cjs`, **5 comprobaciones**, **10 circuitos** —los **6 ejemplos** del selector más **4 generados** desde la tabla (uno tal cual y tres cambiando la tabla antes de generar: todo 1, invertir y todo 0)—. Por cada uno, el camino del usuario: mirar la tabla, pasar por esquemático, 2D y 3D, y **volver a la tabla**. Se exige que la tabla **no cambie** en la vuelta (se compara su texto entero), que el esquemático dibuje sus compuertas, que el **2D tenga los mismos integrados que el laboratorio** (`__bwlab()`), que el **3D tenga su lienzo** y que no haya un error de consola. **Lo que se aprendió midiendo**: el esquemático pinta **compuertas** (`dg-gate`), no integrados, y el 2D pinta **integrados** (`.d2-chip`) — comparar los dos números directamente daba un rojo falso (34 contra 25) —, y el selector de ejemplos vive en la barra de la tabla, así que hay que volver a ella antes de elegir el siguiente | 10 circuitos × 4 vistas | `t-cuatro-vistas` |
| **V3.15** | ~~Rendimiento~~ | **Hecho el 31 oct**: `tools/t-perf.cjs`, **5 comprobaciones** a 1280 y a 375. Los **119 integrados están listos en 634 ms** de mediana en escritorio (637 / 549 / 634) y **576 ms** a 375 (1653 / 555 / 576), con el presupuesto de **1 s**. El **buscador** deja «74LS1» en **47 integrados en 44 ms** y borrarlo devuelve los 119 en 57 ms, con un tope de 150 ms —lo que tarda en notarse una tecla—. Se mide **dentro de la página** (`performance.now()`), no desde la sonda: el ida y vuelta de cada `waitForFunction` mete 100–200 ms que no espera nadie. Y se repite **tres veces y se queda la mediana**: una sola muestra dio 1653 ms en un pico de la máquina, y un tope que se decide por un pico no mide nada | < 1 s | `t-perf` |
| **V3.16** | ~~Los 8 módulos que ninguna página carga~~ | **Hecho el 31 oct**: `tools/cover-orphans.cjs` y `planes/huerfanos.json`. Medido con un rastreo de verdad —`<script src>` **y los scripts en línea**, `import`, `import()` y `new Worker(new URL(…))`— salen **8**, no más: los cuatro primeros intentos daban 17, 16, 15 y 11 porque el rastreador no veía `./js/…`, ni los `import` de dentro de un `<script>` suelto, ni el `import 'x'` de efecto secundario. **Cuatro están fuera del paquete por decisión escrita del plan** (`community` F9.3, `classpack` F6.6, `arduino/upload` D-10, `pcb/board` F9.1). **Cuatro son las islas del digital** (`netlist`, `schematic`, `sim`, `translate`): implementaciones coherentes y probadas que ninguna página carga porque `app.js` lleva las suyas dentro. **No se borran**: son el destino natural de F3.15 («partir `app.js` por responsabilidad») y 700 líneas con prueba no son basura por no estar conectadas. La puerta las exige declaradas: un huérfano nuevo pone `cover-all` en rojo, y una fila que deje de ser huérfana también | I-1 sin huérfanos | `cover-orphans` |

**Puerta de la fase 3**: 119 × 5 filas; tablas de verdad completas; el
compilador de Arduino con un caso por construcción; 0 chips «sin verificar» sin
motivo.

---

## §7 · Fase 4 · Simulador analógico

**El objetivo**: que los botones funcionen, que los números sean los de SPICE y
que el código no haga trabajo de más.

| # | Tarea | Cómo | Hecho cuando | Prueba |
| --- | --- | --- | --- | --- |
| **V4.01** | ~~Cada botón y cada control~~ | **Hecho el 1 nov con la herramienta delante**: `node tools/cover-ui.cjs --strict` → **1 036 elementos** en las once páginas, **0 controles visibles sin sonda** y **0 deshabilitados sin motivo**. Del simulador son **76** (`simulador.html`), y los pulsa `t-sim-buttons` (480 s de tope: recarga la página por cada botón) más `t-sim`, `t-sim-store`, `t-scope` y `t-analog`. El manifiesto no se rellena a mano: sale de la **evidencia** del grabador de `_pw.cjs`, que apunta lo que cada sonda pulsó de verdad (I-2 de §2.7.1). Es la misma herramienta y el mismo criterio que cerró V3.13 en el entorno digital | `cover-ui` | `cover-ui --strict` |
| **V4.02** | ~~Exactitud CC~~ | **Hecho el 1 nov la mitad de solución cerrada; ngspice `sin verificar` con motivo.** `tests/solver.test.js`, **7 comprobaciones**, con la cuenta escrita a mano al lado: **divisor** (9 V, 1k/2k → 6 V y 3 mA), **paralelo** (13,5 mA por la fuente), **superposición** (9 V y 3 V que se oponen → 3 mA), **fuente de corriente** (1 mA en 1k → 1 V), **puente equilibrado** (los dos puntos medios a 8 V), **escalera de tres tramos** (1 625 Ω, 6,1538 mA) y **Thévenin con carga** (6 V en vacío, 666,67 Ω, con 1k baja a 3,6 V). Todas con **error relativo ≤ 1e-9**; probado al revés, metiendo un **0,01 %** de error en las resistencias, la prueba lo caza («error 1,00e-4»). **Contra ngspice `.op`: `sin verificar`** — en este equipo no hay ngspice (`which ngspice` no devuelve nada el 1 nov) y no se inventa una comparación | Error relativo ≤ 1e-9 | `solver.test.js` |
| **V4.03** | ~~Diodos y LED~~ | **Hecho el 1 nov**: `tests/solver.test.js`, **1 comprobación con 22 casos**, todos convergen (el criterio pedía 20). Barrido por la rodilla (0,2 → 12 V), tres resistencias muy distintas (100 Ω → 1 MΩ), los **tres LED**, **reversa** de −5 y −20 V (ni un microamperio), el **régimen extremo** (1 000 V con 1 Ω y 50 V con 0,1 Ω), **dos en serie**, **dos opuestos**, **diodo con paralelo** y **puente rectificador** con carga. Se exige lo físico, no sólo que no reviente: 0 < V_d < 1,2 V en silicio, los LED entre 1,5 y 3,5 V, la reversa por debajo de 1 µA y la carga del puente con corriente. **Dos cosas medidas que se dicen**: quitar el **límite de paso** de Newton (`limitJunction`) **no cambia nada** en estos 22 casos —convergen igual en 4–5 iteraciones—, así que el límite está para casos peores pero aquí no se nota; y en los extremos manda el **1 Ω en serie** del diodo, no la rodilla: con 500 A el dispositivo cae 500 V aunque la unión siga a 0,7, y por eso esos casos se juzgan con V = I·R + V_d | 20/20 convergen | `solver.test.js` |
| **V4.04** | ~~Transitorio~~ | **Hecho el 1 nov**: `tests/transient.test.js`, **14 comprobaciones**, todas contra la curva analítica escrita al lado. Ya estaban **RC** (V(1−e^(−t/RC)) con menos del 1 % de error) y **RL** ((V/R)(1−e^(−tR/L))); lo que faltaba era el **RLC en los tres amortiguamientos** y se añadió hoy: serie de 10 mH y 1 µF (ω0 = 10 000 rad/s) con **20 Ω (ζ = 0,1, subamortiguado)**, **200 Ω (ζ = 1, crítico)** y **2 000 Ω (ζ = 10, sobreamortiguado)**, cada uno contra su solución cerrada —las tres formas, no una— con desviación máxima por debajo de 0,1 V sobre 5 V. **Dos cosas que salieron midiendo**: el sobreamortiguado «fallaba» acabando en 4,59 V, y no era el motor sino **mi tiempo**: su constante lenta es 2 ms y 5 ms son sólo 2,5 τ —ahora cada caso corre el suyo, 20 ms para ése—; y metiendo un **1 %** de error en el condensador del modelo compañero, la prueba lo caza en RC y en RLC | Curva contra la analítica | `transient.test.js` |
| **V4.05** | ~~El 555~~ | **Hecho el 1 nov en modo comportamiento: 19 comprobaciones.** El **astable** está simulado de punta a punta —oscila a la frecuencia de las fórmulas, el condensador se queda entre Vcc/3 y 2·Vcc/3, el modo lo dice el montaje y no un ajuste, el paso de tiempo no se salta ciclos y en continua da su nivel medio—. El **monoastable** se verifica **como fórmula**, que es lo que hay: `monostable(r,c)` contra el **1,1·R·C** de la hoja en tres parejas, doblando R y doblando C, y con R o C a 0 devolviendo `null`; el astable, además, contra **f = 1,44/((R1+2R2)·C)** y su ciclo, con tolerancia del 0,3 % **por el redondeo de la constante** (1/ln2 = 1,4427 frente al 1,44 impreso). **Lo que no hay, y se dice**: el monoastable **no está simulado** —`js/sim/` no usa `monostable` en ningún sitio—, así que no se escribe «simulado»; la simulación del pulso va con V4.06, que es el condensador del montaje | Frecuencia y ciclo | `ne555-behaviour.test.js` |
| **V4.06** | ~~El condensador del 555 (N-19)~~ | **Verificado el 1 nov con el instrumento delante: ya estaba hecho.** `tools/trace-555.cjs` (28 oct) monta el astable con las R y C **en el cableado** y imprime la traza: el condensador **sube y baja de verdad**, entre **2,997 y 6,004 V** con los umbrales en **3,00 y 6,00** (Vcc/3 y 2·Vcc/3 de 9 V), y la salida da **13,82 Hz** frente a **13,87** de la fórmula (**−0,4 %**). En el motor es el 555 **cableado** —comparadores y biestable, `createNe555`/`advanceNe555`, con el transistor de descarga como resistencia que cambia de valor—, no la caja negra de las fórmulas; el modo lo decide el montaje. Lo vigilan dos pruebas de `ne555-behaviour.test.js` («el condensador se queda entre Vcc/3 y 2·Vcc/3» y «oscila a la frecuencia de las fórmulas»). **El exceso de 3–4 mV es del paso discreto**, no del modelo: el comparador ve el cruce en el paso siguiente, y se dice para que nadie lo lea como error | La traza muestra la carga | `tools/trace-555.cjs` · `ne555-behaviour.test.js` | `trace-555` |
| **V4.07** | ~~Osciloscopio~~ | **Hecho el 1 nov para las piezas puras**: `tests/scope-sim.test.js`, **4 comprobaciones**. **Las diez medidas** sobre una cuadrada de 1 kHz generada en la prueba —mínimo, máximo, pico a pico, media, valor eficaz, frecuencia, periodo, ciclo de trabajo, flancos y disparo—, todas contra la cuenta escrita al lado. **Dos canales**: el desfase de 90° entre dos senos sale del primer cruce de cada uno (270° por el lado del seno adelantado). **Base de tiempo**: con un oscilador de 1 kHz el mando redondea al paso de la escala **1-2-5** y deja **5 periodos** en pantalla con 0,5 ms/div —entre 2 y 6, que es lo que un osciloscopio puede hacer—. **Sin oscilador** no inventa disparo. La ventana (DOM) la prueba `tools/t-scope.cjs` en Chrome, que ya existía; **los cursores** son de la ventana y no se prueban aquí, y se dice | 10 medidas contra la analítica | `scope-sim.test.js` · `t-scope` |
| **V4.08** | ~~Optimización~~ | **Hecho el 1 nov**: `tests/solver.test.js` mide la **firma** de factorizar una vez, no un cronómetro suelto. Una red de **200 nodos** con 500 pasos tarda **92 ms** y con **2 000 pasos 185 ms**: el coste por paso **baja a la mitad** (0,184 → 0,092 ms) porque el trozo fijo se reparte. Si se refactorizara en cada paso serían ~200³/3 operaciones por paso —minutos—, así que la amortización es la prueba de que se factoriza una vez. Y el techo de la ficha (200 nodos < 50 ms) ya estaba medido en V5.02: **1,5 ms** para el punto de trabajo. Se rehace la factorización **sólo** cuando la matriz cambia: el transistor de descarga del 555 cableado y los diodos (linealización), que es lo que dice el código y lo que mide `transient.test.js` | 200 nodos < 50 ms | `solver.test.js` · `perf` |
| **V4.09** | ~~Memoria~~ | **Hecho el 1 nov**: `tests/leak.test.js`, **3 comprobaciones**. **1 000 puntos de trabajo** seguidos no mueven el heap (**−0,9 MB**, el recolector devuelve más de lo que se pide) y **500 transitorios** tampoco (**+0,4 MB** con el recolector forzado). El margen de la prueba es **8 MB**, veinte veces lo medido: se busca una tendencia, no un byte, porque el GC no es determinista. Y la otra forma de fuga, que no se ve en el heap: **que el motor acumule estado entre pasadas** —se compara el tamaño del resultado 1 000 con el del primero: mismas piezas, mismas tensiones, mismas redes—. Se mide con `global.gc()` cuando el proceso lleva `--expose-gc` y sin él cuando no, que es el caso normal | Heap estable | `leak.test.js` |
| **V4.10** | ~~Estados imposibles~~ | **Hecho el 1 nov**: `tests/solver.test.js`, **1 comprobación con los cuatro casos**, y cada uno con **tope de 100 ms** —colgarse es la mitad de la ficha que no se ve en un mensaje—. **Sin tierra**: el motor **auto-conecta** una y **avisa** (`autoGround`), y la fuente sigue dando sus 9 V entre sus dos nodos; no es un fallo silencioso. **Vacío**: `empty` con su mensaje («Añade componentes para simular»). **Lazo de fuentes**: `singular` y **las dos fuentes señaladas** en `culpables`. **Matriz singular**: `singular` con mensaje. El nodo flotante y el detalle de los culpables están en `mna.test.js` (V5.03). Y se comprueba que los **cinco mensajes** existen y **no se repiten**: un panel que diga lo mismo para todo no ayuda a nadie | 4 casos | `solver.test.js` |
| **V4.11** | ~~Guardar y abrir~~ | **Hecho el 1 nov, y con un defecto arreglado**: `tests/sim-store.test.js`, **12 comprobaciones** —ida y vuelta sin pérdida, valores que sobreviven, cables a piezas que no existen que se descartan, piezas de tipo desconocido, JSON roto, sin almacén, «olvidar» y renumeración de referencias—. **El defecto**: `load()` tiraba cualquier guardado cuya versión no fuera exactamente la actual, **en silencio**; un circuito guardado antes de que existiera el campo `v` desaparecía al recargar. Ahora se **migra** por `sane()` —que rellena lo que falta— y sólo se rechaza lo del **futuro**, que no se sabe qué significa. **Cambié una prueba existente y lo digo**: la que decía «una versión vieja se ignora en vez de leerse a medias» afirmaba justo la conducta contraria a esta ficha; se reescribió con el motivo escrito y ahora comprueba las tres cosas (v0 migra, sin `v` migra, v+1 se rechaza) | `schema-lite` | `sim-store.test.js` |
| **V4.12** | ~~Las 4 vistas~~ | **Hecho el 1 nov**: `tools/t-sim.cjs` (nuevo, en la tabla de sondas con 400 s), **9 comprobaciones** sobre **diez circuitos** —los **ocho ejemplos** que carga la aplicación y **dos montados a mano** con la paleta—. En cada uno: el esquemático dibuja sus piezas, el **2D dibuja las mismas** (ni una menos: quedarse con el circuito anterior es el fallo clásico de una vista), el **3D** tiene lienzo con tamaño y la **traza** (osciloscopio) se abre con su pantalla. Y las tres pestañas cambian de vista de verdad (`aria-selected`). **A 375** también: el esquemático dibuja, el 2D cuenta lo mismo y tiene alto de verdad. **0 errores de consola.** **Se monta por la interfaz, no sembrando el almacén**: la primera versión escribía el `localStorage` a mano y daba 4 piezas para los diez circuitos —probaba el formato y no la aplicación—, que es justo lo que avisa `t-sim-store` | 10 circuitos | `t-sim` |

**Puerta de la fase 4**: exactitud contra ngspice en los 30 casos del banco;
presupuestos de rendimiento cumplidos; 0 botones sin sonda.

---

## §8 · Fase 5 · Análisis de circuitos

**El objetivo**: un simulador de fasores e impedancias en el que sea **muy
fácil** montar un circuito de cualquier tamaño con la lógica real de la teoría,
que además **enseñe** cómo se resuelve, y que cubra los **168 temas** de
`planes/ANALISIS-TEMARIO.md`.

**Estado hoy (30 oct)**: 6 módulos, ~1 800 líneas; R, L, C, Z, V, I y tierra;
CC, CA, Thévenin, potencia y Bode. Bobinas acopladas hechas (16 pruebas). Nada de
trifásica ni de cuadripolos.

| # | Tarea | Cómo | Hecho cuando | Prueba |
| --- | --- | --- | --- | --- |
| **V5.01** | ~~El motor MNA complejo~~ | **Hecho el 1 nov**: `tests/mna.test.js`, **3 comprobaciones**. **Una incógnita por nodo y una por fuente de tensión**: se cuentan en los **8 ejemplos** —`(nodos vivos − tierra) + fuentes + diodos`— y cuadran los ocho. **LU con pivoteo**: `gauss()` resuelve un 3×3 con un **cero en la diagonal** (sin cambio de filas dividiría entre cero) y el residuo queda por debajo de 1e-12; probado al revés, quitando el pivoteo, la prueba se cae. **Residuo < 1e-10**: en cada ejemplo se mide la **ley de corrientes de Kirchhoff nodo a nodo** con las corrientes que el motor ya devuelve —`A·x − b` en las filas de nodo *es* esa suma—, y sale **4,5e-17 … 5,0e-12** (el peor, el RC cargándose). **No se tocó `solver.js`**: la prueba usa lo que ya devuelve (`v`, `el`, `unknowns`, `liveCount`) y `gauss`, que ya estaba exportada | Cada ejemplo con su residuo | `mna.test.js` |
| **V5.02** | Dispersa | **Criterio cumplido el 1 nov, y el CSR no está escrito — se dice con la medida delante.** `tests/mna.test.js` monta una **cadena de 200 resistencias** (201 incógnitas) y la resuelve en **1,5 ms** (mínimo de tres pasadas), **30 veces por debajo** del presupuesto de 50 ms, con el camino **denso** que ya había; y no vale resolver rápido mal: se comprueba que las 200 corrientes son iguales (45 µA) y que cada resistencia cumple V = I·R. **El CSR que pide la columna «Qué» no se ha escrito**: con 1,5 ms medidos no compra nada y sería reescribir el motor (D-05) por cero ganancia; queda como optimización con su disparador escrito —si el presupuesto se pasa o si los barridos largos lo piden—. **Reutilizar la factorización en los barridos**: tampoco, por lo mismo; el barrido de Bode hoy no está entre las tareas de esta fase | 200 nodos < 50 ms | `mna.test.js` |
| **V5.03** | ~~Circuitos imposibles~~ | **Hecho el 1 nov en el motor; el panel aún no las pinta.** `tests/mna.test.js`, **1 comprobación con los cuatro casos**. El motor devuelve ahora **`culpables`**: en el **lazo de tensión** señala las **dos fuentes** que se pelean; en el **corte de corriente**, la fuente con un extremo al aire; en la **matriz singular**, la fuente que no tiene por dónde volver; y en el **nodo flotante** no tumba el circuito —resuelve el resto— pero la pieza queda marcada `floating` y con **0 A**, sin inventarle una tensión. Sólo se calcula cuando `gauss` ya ha fallado, así que no cuesta nada en los circuitos que se resuelven. Probado al revés: quitando la rama de la fuente de corriente, la prueba dice «señaló [] y era …». **Lo que falta y se dice**: el panel de estado sigue enseñando sólo el mensaje (`errorText`); pintar las piezas señaladas es trabajo de interfaz y va con V5.23 | 4 casos | `mna.test.js` |
| **V5.04** | **Los elementos que faltan** | **Hecho el 1 nov para seis de los diez**: admitancia, VCVS, VCCS, CCVS, CCCS y operacional ideal. `tests/elements.test.js`, **11 comprobaciones** con la cuenta a mano al lado —9 V sobre 1 mS dan 9 mA; dos admitancias en serie reparten como resistencias invertidas; μ = 2 sobre 4,5 V da 9 V y **en CA multiplica el fasor** (3·10/√2 y −45°); g = 1 mS con 4,5 V mete 4,5 mA; r = 1 kΩ con 3 mA da 3 V; β = 2 con 3 mA mete 6 mA; el seguidor copia 2,5 V y el no inversor da 1 + R2/R1 = 10—. Las controladas tienen **cuatro patas** (0 y 1 salida, 2 y 3 mando) y en las de corriente **el mando es un corto de 0 V que se cablea en serie** con la rama medida, como se dibuja en la teoría: no hay campo que rellenar. **Dos convenios fijados midiendo**: la fuente de corriente controlada **entra por la pata 0** como una `isource` (con el otro signo la carga veía −4,5 V), y la tensión del operacional es la de su **nodo de salida**, no la del puerto. Los seis están en `DEVICES`, `symbols.js`, la paleta (grupo «Controladas»), el panel con su unidad, y **sobreviven al guardado**. **El interruptor ya estaba** (une sus dos patas en `buildNets`). **Los otros tres no se tocan aquí y se dice**: instrumentos es **V5.18**, trifásica **V5.07** y cuadripolo **V5.08**, cada una con su suite | Símbolo, patas, unidad, stamp y prueba | `elements.test.js` |
| **V5.05** | ~~**Bobinas acopladas: el resto**~~ | **Cerrada el 1 nov, verificando lo que ya estaba escrito y sin commitear.** `tests/circuitos-acoplamiento.test.js`, **16 comprobaciones**: M = k·√(L1·L2) con el convenio de puntos (en serie aditiva L = L1 + L2 + 2M, y con un punto cambiado resta), **secundario abierto** (v₂ = (M/L1)·v₁), **impedancia reflejada** (Zin = jωL1 + (ωM)²/(R + jωL2)) —que es el tema A8.09—, en continua las dos son cortos, k > 1 **se limita al máximo físico y avisa**, el par acoplado informa de su M, **la potencia cuadra (Tellegen)** —A8.06—, medir Thévenin desde una de las dos no deja la matriz singular, el acoplamiento **sobrevive al guardado** y una pareja borrada deja la bobina suelta sin romper el fichero. El motor (`coupledPairs`, `mutualOf`), el panel (`coupleEditor`, con k y el punto) y el saneado llevaban en el árbol desde el 30–31 oct **sin commitear**; se han verificado y entran con su fila. **Lo que no hay, y se dice**: el **equivalente en T** no es una pantalla, es una identidad matemática —la cumple el modelo, no se dibuja—; y la impedancia reflejada se prueba en la suite, no se enseña como número en el panel | A8.06, A8.09, A8.10 | `circuitos-acoplamiento.test.js` |
| **V5.06** | ~~**Transformador**~~ | **Hecha el 1 nov, y con una pieza nueva y ninguna más.** `tests/trafo.test.js`, **12 comprobaciones**. **Ideal** (`transformer`, cuatro patas: 0-1 primario, 2-3 secundario): v₁ = σ·n·v₂ y v₁i₁ + v₂i₂ = 0 con **una sola incógnita** —la corriente del secundario— y una ecuación de restricción; no es una bobina enorme con k = 1, es exacto. Se mide: n = 2 con 10 V da **5 V** y el primario chupa **25 mA** mientras la carga lleva 50; n = 0,5 eleva al doble y pide **cuatro veces** la corriente; la impedancia vista por el primario es **n²·Z_L** (400 Ω con 100 Ω y n = 2); el balance de potencia cierra por debajo de 1e-9 con n = 0,5, 1, 2 y 10; en CA el fasor sale **con el mismo ángulo**; el punto invertido cambia el signo de v₂ y de i₂ **y deja igual el del primario**, que es lo correcto (sigue entregando la misma potencia); y un n ≤ 0 no rompe: se toma 1. **Real**: no es una pieza nueva — es un par de bobinas acopladas con su **resistencia de devanado `r`**, que ahora entra en `impedanceOf` y en la diagonal del par acoplado (Z = r + jωL). Medido: con dos devanados de 1 Ω y 100 Ω de carga, v₂ = **9,8039 V** frente a los 10·100/102 = 9,80392 de la cuenta sencilla, y la diferencia de 1,2·10⁻⁵ **es la corriente de magnetización** —se dice en vez de taparla—. **Autotransformador**: esas dos bobinas cableadas en serie parten la tensión por la mitad con k = 1 y N₁ = N₂. Y sobrevive al guardado con su `dot` y su `r` | A8.11–A8.14 | `trafo.test.js` |
| **V5.07** | ~~**Trifásica**~~ | **Hecha el 1 nov en dos capas: la teoría y el motor.** `js/circuitos/trifasica.js` (puro: `fases`, `tensionesLinea`, `potencias`, `dosVatimetros`, `lecturasVatimetros`, Y↔Δ, `corrienteDeNeutro`) y una **fuente trifásica** de cuatro patas (A, B, C, N) que son **tres fuentes de tensión que comparten el neutro**. `tests/trifasica.test.js`, **14 comprobaciones**. Teoría: las tres fases suman **cero** (por eso el neutro no lleva nada en equilibrio); en **acb** b y c se intercambian; **V_L = √3·V_F y 30° por delante**; 220 V y 22 A por fase con fp 0,866 dan **14 520 VA**; **dos vatímetros** con φ = 30° dan W1 = V·I y W2 = V·I·cos 60°, y con φ = 90° **uno marca negativo** y P sigue siendo 0; `Z_Δ = 3·Z_Y` y la impedancia vista desde la línea coincide. Motor: estrella equilibrada **22 A por fase** con −30° y **neutro a cero**; **sin el neutro cableado da lo mismo**; desequilibrada (10, 20 y 40 Ω) da 22, 11 y 5,5 A y el neutro **14,55 A**, que es menos la suma; en **triángulo** la corriente de línea es **√3** la de fase y vale los mismos 22 A que la estrella equivalente; **acb gira al revés**; y en continua la fuente **se apaga** con su mensaje, no inventa 0 V. El panel del entorno pinta **V de línea, I de neutro y S total** de la fuente elegida. **Una prueba mía estaba mal**: pedía −150° para la corriente de b en acb; en acb b va 120° **por delante**, así que son 90° —el motor tenía razón—. Se corrigió la expectativa, con el motivo escrito | A9.01–A9.14 | `trifasica.test.js` |
| **V5.08** | ~~**Cuadripolos**~~ | **Hecha el 1 nov, con su sitio en la pantalla.** `js/circuitos/cuadripolos.js` (puro) y `tests/cuadripolos.test.js`, **11 comprobaciones**. La red de referencia es una **T de 10/30/20 Ω**, cuyos Z se leen del dibujo (z₁₁ = 40, z₁₂ = z₂₁ = 30, z₂₂ = 50), y de ahí salen las otras tres familias: **ABCD** (A = 4/3, B = 110/3, C = 1/30, D = 5/3, con **AD − BC = 1** comprobado a mano), **Y** (la inversa, con **Z·Y = I** hecho a mano) y **h** (22 · 0,6 · −0,6 · 0,02). Se comprueba la **ida y vuelta** entre las cuatro (por ABCD, por Y y por h se vuelve a la misma Z), **recíproca** y **simétrica** (la T equilibrada es las dos; la desequilibrada no), **con carga** (Zin = (A·Z_L + B)/(C·Z_L + D) → **31 Ω** con 50 Ω), los dos casos de una pieza (**serie** [1, Z, 0, 1] y **derivación** [1, 0, Y, 1], y con C = 0 los Z **no existen** y se dice en vez de inventar un número), la **cascada** (serie de 10 Ω y luego 0,1 S dan [[2, 10], [0,1, 1]]) y una red **compleja** con bobina y condensador. **En la pantalla** hay una tarjeta «Cuadripolo» en la vista de calculadora: cuatro casillas que aceptan **cualquier expresión** de la calculadora (`4/3`, `j10`), una carga, y de salida Z, Y, h, si es recíproca y simétrica y su Zin. Es lo que impide que el módulo sea una isla —el inventario de huérfanos lo caza— y lo pulsa `t-circuitos` (25) | A10.01–A10.12 | `cuadripolos.test.js` |
| **V5.09** | ~~Superposición y varias ω~~ | **Hecha el 1 nov.** El motor gana dos cosas pequeñas y necesarias: cada fuente de alterna puede llevar **su propia** `freq` (si no la lleva, vale la del análisis) y `analyze` acepta **`soloFreq`**, que apaga las que no son de esa frecuencia. Encima, `js/circuitos/superposicion.js` (puro): `frecuencias`, `resolver` (una resolución por frecuencia), `enElTiempo` (la suma **en el tiempo**, con √2 si los fasores son eficaces) y `fasorDe`. `tests/superposicion.test.js`, **8 comprobaciones** sobre **dos fuentes en serie con una resistencia** (10 V a 60 Hz y 5 V a 180 Hz): cada frecuencia se resuelve **sola** (10 V y 5 V, no 15); la suma es en el tiempo y da **v(0) = √2·15 = 21,21 V**; en **t = 1/240 s las dos valen cero a la vez** (ω₁t = π/2 y ω₂t = 3π/2), que es justo lo que una suma de módulos no acertaría; con fasores de pico no se multiplica por √2; y el máximo de la suma **no es el de ninguna de las dos** (se barre un periodo y se comprueba contra la fórmula cerrada). En la pantalla, la barra de estado **avisa** cuando hay varias frecuencias («esto es sólo la de X») y el panel de la pieza añade **v(t) en un instante** que se puede escribir, con la aportación de cada frecuencia debajo. `t-circuitos` sube a **26** | El caso de dos frecuencias | `superposicion.test.js` |
| **V5.10** | ~~Teoremas menores~~ | **Hecha el 1 nov.** `js/circuitos/teoremas.js` (puro) y `tests/teoremas.test.js`, **7 comprobaciones**, cada teorema contra el motor y contra la cuenta a mano. **Millman**: tres ramas en paralelo (10 V/1 k, 5 V/2 k y 0 V/1 k) dan **5 V** y **400 Ω**, y el motor resuelve el mismo circuito con **5 V** en el nodo común. **Reciprocidad**: en una T de tres 1 kΩ, la corriente que entra por la puerta es **3,333 mA** con la fuente en la 1 y lo mismo con la fuente en la 2 —medida en la puerta cortocircuitada con una fuente de 0 V, que es la formulación correcta—. **Sustitución**: cambiar la rama de 3,333 V por una fuente de 3,333 V deja el resto **idéntico**. **Compensación**: +100 Ω en una rama de 1 kΩ cambia su corriente en **0,4167 mA**, y la fórmula −I·ΔZ/(Z_th+Z+ΔZ) con **Z_th = 500 Ω** medida aparte da lo mismo que el motor con la resistencia cambiada. **Dualidad**: la admitancia del dual (G = R, C′ = L, L′ = C) es la impedancia del original —10 − j990 a ω = 1000— en cuatro frecuencias y en resonancia. En la pantalla, el panel de una pieza pasiva añade **ΔI si su impedancia cambia un 10 %**, que es la compensación con la Z de Thévenin de esa pieza | 5 pruebas | `teoremas.test.js` |
| **V5.11** | ~~Corrección del factor de potencia~~ | **Hecha el 1 nov; contra el libro, `sin verificar` con motivo.** `js/circuitos/potencia.js` (puro) y `tests/potencia.test.js`, **8 comprobaciones**. El caso de trabajo es el de clase: **10 kW con fp 0,6 en atraso, 220 V y 60 Hz**, que se quiere llevar a **0,9**; Q₁ = **13 333 var**, Q_C = **8 490 var**, **C = 465,3 µF**, la corriente baja de **75,76 A a 50,51 A** (un **33,3 %** menos) y la potencia activa **no cambia**. Se prueba además que una carga **resistiva** no necesita condensador, que si ya está por encima del objetivo **no se añade nada**, que una carga **capacitiva** tampoco —y aquí hubo un defecto de verdad, ver abajo—, que sin tensión o sin frecuencia no se inventa un condensador, que C **se dobla con la potencia** y **baja a la cuarta parte** al doblar la tensión, y que los ángulos son **53,13° y 25,84°**. En la barra de estado, la carga dice su **fp total** y, si es inductiva, **el condensador que la lleva a 0,95**. **Contra el libro: `sin verificar`** — no hay extractor de PDF en este equipo y no se copia un enunciado a ojo; los números son los de la aritmética escrita arriba, que es la que se examina | Caso del libro | `potencia.test.js` |
| **V5.12** | ~~Laplace, polos y ceros~~ | **Hecha el 1 nov.** `js/circuitos/laplace.js` (puro: `raices` por **Durand-Kerner**, `polosYCeros`, `esEstable`, `margen`, `respuestaEnFrecuencia`, `amortiguamiento`) y `tests/bode.test.js`, **9 comprobaciones** con los **tres casos** de la ficha. **Primer orden**: un RC de 1 kΩ y 1 µF tiene su polo en **−1000**, sin ceros, estable y con margen **1000**; en ω = 1/RC el módulo es **1/√2** y la fase **−45°**. **Segundo orden**: el RLC de 10 mH, 1 µF y 20 Ω da dos polos **−1000 ± j·√99e6** (conjugados, en el semiplano izquierdo, **subamortiguado**), y en ω₀ el módulo vale **Q = 5** exacto; al subir R a 2 kΩ pasa a **sobreamortiguado** y los polos se vuelven reales. **Inestable**: un polo en **+1** da margen **−1** y `esEstable` dice que no; un polo **en el eje** (oscilador sin pérdidas) tampoco cuenta como estable; y un **cero cancela un polo** —(s+2)/((s+1)(s+2)) deja los polos en −2 y −1—. Y la relación con el fasor, que es lo que ata esto al resto: **H(jω) coincide con lo que resuelve el motor** en el mismo RC a la misma frecuencia, parte real e imaginaria, con 1e-9. En la vista de calculadora hay una tarjeta **«Polos y ceros»**: coeficientes separados por comas, y de salida polos, ceros, estabilidad con su margen, amortiguamiento y **H(jω) a la frecuencia del análisis**. `t-circuitos` sube a **28** | 3 casos | `bode.test.js` |
| **V5.13** | ~~Filtros~~ | **Hecha el 1 nov.** Ocho plantillas en `js/circuitos/laplace.js` (**paso bajo RC**, **alto RC**, **bajo RL**, **alto RL**, **banda RLC serie**, **rechazo RLC serie** y los **dobles RC** de paso bajo y alto), con su función de transferencia en coeficientes. El corte de **−3 dB** se busca **numéricamente** —barrido logarítmico de 6 000 puntos y bisección de 60 pasos— y se compara con la **fórmula cerrada** de cada una: eso es lo que hace que la búsqueda valga algo, porque acierta en seis formas distintas. `tests/bode.test.js` sube a **14 comprobaciones**: los seis filtros de primer y segundo orden cortan donde dicen sus fórmulas con error **< 0,05 %**; el **paso banda** da f₀ = **1 591,5 Hz**, ancho **R/(2πL) = 318,3 Hz**, la media geométrica de los cortes es f₀ y **Q = 5**; el **rechazo** cae a −3 dB en las **mismas** frecuencias que el paso banda —porque |H_pb|² + |H_rechazo|² = 1— y anula en f₀; y los paso bajo dejan pasar en continua mientras los paso alto la bloquean. **Una cuenta mía estaba mal y la cazó la prueba**: el paso alto doble **no** corta en 0,6436/(2πRC) como el bajo doble, sino en **1,5538/(2πRC)** —los dos factores son inversos—. En la pantalla, la tarjeta «Polos y ceros» gana un **selector de plantilla** que rellena N(s) y D(s); `t-circuitos` sube a **29** | 8 plantillas | `bode.test.js` |
| **V5.14** | ~~**El banco de 60 problemas**~~ | **Hecha el 1 nov; la cita va `sin verificar` con motivo en los 60, y se dice por qué.** `tests/fixtures/banco-problemas.json` (los 60 con datos, respuesta y fuente) y `tests/circuitos-libro.test.js`, **60/60 en verde**. Reparto exacto: **20 de continua** (divisor, paralelo, escalera, fuente de corriente, Thévenin, máxima transferencia y superposición), **25 de alterna** (impedancias RL y RC, divisor, resonancia, factor de potencia, corte RC, factor Q, corriente y potencia media), **10 trifásicos** (estrella, triángulo y potencias) y **5 de acoplamiento** (M, serie aditiva e impedancia reflejada). Cada respuesta está calculada **a mano** con su fórmula —en el generador del banco, en Python, para que sea una implementación distinta de la del motor— y el test **monta el circuito y la comprueba contra el motor** con 1e-5. **La fuente: los 60 dicen `sin verificar` y su motivo** —en este equipo no hay extractor de PDF, y §0.4 prohíbe inventar una cita—; el test **falla si alguien pone «sin verificar» sin decir por qué**. Cuando haya forma de leer los libros, se sustituye fuente y número uno a uno. **Cuatro montajes míos estaban mal y los cazó el banco**: dos fuentes en paralelo en la superposición (un corto entre dos tensiones), el desfase del inductor en vez del de la impedancia total en la resonancia, el fp de la resistencia en vez del del conjunto, y un secundario cortocircuitado que dejaba el par acoplado sin M. Los cuatro se corrigieron en el montaje; el motor no se tocó | 60/60 en verde | `circuitos-libro.test.js` |
| **V5.15** | ~~**«Cómo se resuelve»**~~ | **Hecha el 1 nov.** `js/circuitos/explain.js` (puro) y `tests/explain.test.js`, **9 comprobaciones** sobre **ocho circuitos** que entre todos usan todos los tipos de pieza (continua, alterna, RLC, trifásica, acoplado, fuente controlada, operacional y transformador). Los cinco pasos, con los números puestos: **1 impedancias** (las del motor, comparadas una a una), **2 ecuaciones de nudo** (una por incógnita, con la ley de corrientes), **3 matriz A·x = b** (cuadrada, del tamaño de las incógnitas, y con sus filas escritas), **4 solución** (nodo a nodo y pieza a pieza **igual** que `analyze`, a 1e-12: no es una segunda implementación) y **5 balance** (que cierra). Además se exige que **A·x − b = 0** en todas las filas —la ley de corrientes que se está enseñando—, con residuo **< 1e-9** en los ocho. El motor gana `trace` (la matriz y el vector, sólo si se piden) y **dos defectos de verdad salieron aquí**: la fuente trifásica registraba sólo la potencia de la fase a —el balance salía con un tercio de lo entregado— y el transformador ideal contaba su potencia dos veces; ahora la trifásica suma sus tres fases y el transformador registra **cero**, porque transmite y no absorbe. En la vista de calculadora hay una tarjeta **«Cómo se resuelve»** con los cinco pasos del circuito de la hoja; `t-circuitos` sube a **30**. **Lo que no se puede afirmar**: «coincide con el libro en los 60», porque no hay extractor de PDF; lo que sí está probado es que **lo que se enseña es lo que el motor hace**, y que el motor coincide con las 60 respuestas del banco (V5.14) | Coincide con el libro en los 60 | `explain.test.js` |
| **V5.16** | ~~Diagrama fasorial~~ | **Hecha el 1 nov.** La geometría sale del dibujo a `js/circuitos/fasores.js` (puro) y se prueba con números en `tests/fasores.test.js`, **8 comprobaciones**: `escalonRedondo` (**escalera 1-2-5**, y nunca se queda corta ni se pasa de una década), `escalaDe` (el fasor más largo cabe en el radio útil), `proyectar` (el eje imaginario va **hacia arriba**, como en la pizarra), `anguloDe` (los cuatro cuadrantes, de −180 a 180), `etiqueta` («10 V ∠ 0°», y 120∠−30 vuelve a leerse igual), `dibujable` (un fasor nulo no se pinta) y `arcoDeAngulo` (no hay arco a 0°, y el sentido positivo es **antihorario**). En la vista de fasores, cada vector lleva ahora **su ángulo escrito**, la circunferencia exterior marca una **escala redonda** en vez del máximo, y el fasor de la **pieza elegida** se destaca y lleva su **arco de ángulo**. La sonda `t-circuitos` lo mira en Chrome: **32 comprobaciones**, dos de ellas nuevas —cada fasor dice su ángulo y la escala es 1, 2 o 5 por década— | Sonda visual | `t-circuitos` · `fasores.test.js` |
| **V5.17** | ~~Bode completo~~ | **Hecha el 1 nov.** La magnitud en dB y la fase ya se dibujaban; lo que faltaba era poder **leer** en cualquier sitio. `analysis.js` gana `lecturaEn(res, f)`: interpola en **log(f)** entre los dos puntos del barrido que rodean a `f`, devuelve dB, fase y módulo, y marca `exacto` cuando el cursor cae **justo** encima de un punto muestreado (si no, diría «interpolado» sobre un dato). `tests/bode.test.js` sube a **17**: lee exacto donde se muestreó, interpola la media en la media geométrica, **no se sale por los extremos** (devuelve el primero o el último, no un número inventado) y **en el corte de −3 dB lee 3,01 dB por debajo del máximo**. En la vista hay un **deslizador de cursor** que mueve una vertical punteada por los dos gráficos y escribe **frecuencia, dB y fase**; mover el cursor **no vuelve a barrer** (260 resoluciones por cada píxel sería absurdo): usa el último barrido guardado. `t-circuitos` sube a **33**, con la comprobación de que el cursor da las tres cosas y **se mueve** | Sonda visual | `t-circuitos` · `bode.test.js` |
| **V5.18** | ~~Instrumentos~~ | **Hecha el 1 nov.** El **polímetro** entra en Análisis con sus **tres modos** —voltímetro, amperímetro y vatímetro—, que es como es un instrumento de verdad: una pieza, tres conexiones. Y con su **impedancia interna**, que es toda la lección: **Rv = 10 MΩ** y **Ra = 0,1 Ω**. `tests/instrumentos.test.js`, **7 comprobaciones**, cada desviación contra su cuenta: el voltímetro en un divisor de 9 V con dos 10 kΩ lee **4,4978 V** en vez de 4,5 —el error es exactamente **Rth/(Rv+Rth) = 0,05 %**—; el amperímetro en 9 V y 1 kΩ lee **8,9991 mA** en vez de 9; el vatímetro mide la potencia del ramal (**P = Re(V·I\)** con la tensión del nudo de alimentación, no la caída de su bobina) y su lectura incluye lo que disipa su propia bobina de 0,1 Ω, que es la diferencia con I²R y **se dice**; en una carga puramente reactiva lo único que marca es eso, **Ra/|Z| = 1,6·10⁻³** de la aparente. Se comprueba además que los tres modos dan las impedancias del modelo y que el modo **sobrevive al guardado** (y un modo inventado cae a V). En la paleta hay un grupo **Instrumentos** y el panel deja elegir qué mide, con la lectura en **«Marca»**. `t-circuitos` sube a **34** | 3 piezas | `instrumentos.test.js` |
| **V5.19** | ~~Unidades~~ | **Hecha el 1 nov**: `tests/units.test.js`, **310 entradas** (la ficha pedía 300) en cinco familias —notación **RKM** (`4k7`, `2M2`, `1n5`, 160), sufijo al final (`2.2k`, `47n`, 40), **coma decimal** (`4,7k`, `0,5µ`, 30), **polar** con `∠` (30) y **rectangular** (`3+4j`, `j5`, `4-2j`, 50)—, todas con su valor calculado por la cuenta del propio test y no copiadas del evaluador. **Lo que faltaba de verdad era la RKM**: el analizador leía `10µ` y `2.2k`, pero `4k7` lo partía en 4·k·7 y no había ninguna `k` que multiplicar. Ahora el multiplicador puede ir **en medio** y los dígitos que le siguen son los decimales. Se prueban además los pares que se confunden (`1M` = 1 000 000 frente a `1m` = 0,001, y `4K7` con K mayúscula), que `10max` **no** se lea como 0,01 (el sufijo sólo vale si no empieza palabra), que `par(4k7, 4k7)` dé 2 350 y que `∠` ate más que `×` (`2 * 10∠90` = 20j) | 300 entradas | `units.test.js` |
| **V5.20** | ~~Calculadora~~ | **Hecha el 1 nov**: `tests/calc.test.js`, **100 expresiones** —40 de aritmética y precedencia, 20 de polar a rectangular (con `∠` y con `<`), 20 de rectangular y su conjugado, 10 de paralelo, 10 de funciones— más 8 comprobaciones de contrato: rectangular ↔ polar **ida y vuelta sin pérdida** (1e-12), el módulo y el ángulo de 3+4j (5 y 53,13°), `ans` como resultado anterior y `ω` atada a la frecuencia, y **ocho errores que tienen que dar mensaje** en vez de un número (vacío, incompleto, paréntesis sin cerrar, división por cero, nombre desconocido, `10max`, `2^^3`, `par(1)`). El **historial** ya estaba en la página (12 entradas, se pincha una y vuelve al campo) y la sonda `t-circuitos` lo pulsa | 100 expresiones | `calc.test.js` |
| **V5.21** | ~~Exportar~~ | **Hecha el 1 nov, los tres formatos.** `js/circuitos/exportar.js` (puro) y seis comprobaciones nuevas en `tests/export.test.js` (que pasa a **12**). **CSV**: una fila por pieza con V, I, |V|, |I|, P y Q, con **BOM, `;` y CRLF** —el mismo convenio que las hojas del entorno digital, que es lo que hace que Excel en español abra columnas y no una sola—; se comprueba que R1 da **4,5 V**. **Netlist `.ac`**: cabecera `* breadwire`, una línea por pieza con sus **dos nodos y su valor**, `V... dc` / `V... ac mag fase`, `.ac dec n desde hasta` **sólo si hay fuente de alterna** (y si no la hay, lo dice en un comentario en vez de escribir un barrido que no barrería nada) y `.end`. La impedancia genérica se parte en R más L o C **a la frecuencia del análisis**, con su comentario, y el polímetro se sustituye por su impedancia interna. **PDF**: se escribe a mano, sin dependencias, un **PDF 1.4** con fuente, texto y trazos; la prueba comprueba cabecera, `/Type /Catalog`, `/Type /Page`, que el texto está en el flujo, que **cada entrada de la tabla de referencias apunta a la posición exacta de su objeto** (que es lo que hace que un visor lo abra) y que **las tildes y el grado sobreviven** en cp1252 (y que el ohmio se sustituye por `ohm`, porque no existe en esa codificación). En la vista hay una tarjeta **Exportar** con los tres botones, y la página **dice qué ha descargado** o que el navegador no deja. `t-circuitos` sube a **35** | 3 formatos | `export.test.js` |
| **V5.22** | Validación contra ngspice | Los 60 problemas y 20 circuitos generados | Error ≤ 1e-9 | `spice-diff` |
| **V5.23** | ~~Cada botón~~ | **Hecha el 1 nov, y encontró una mentira firmada.** `cover-ui` gana **`--auditar`**: cruza cada fila del manifiesto que dice tener sonda con la **evidencia** que esa sonda dejó en `planes/cobertura/<sonda>.json`, y falla si la clave no está. Al correrlo salieron **76 filas** que decían «lo pulsa `t-ui-vivo`» y que esa sonda **no había pulsado nunca**: el manifiesto las había heredado de una tanda anterior. Se limpiaron (volvieron a `pendiente`), `t-ui-vivo` pulsó **74** de ellas —todas responden— y `--declarar` las rellenó con su evidencia. Ahora: **727 controles con sonda declarada, 0 sin respaldo**, y el aviso sale también en la pasada normal. **Dos defectos de la propia sonda, arreglados**: pulsar el botón de japonés dejaba la aplicación en japonés para el resto de la tanda y las claves pasaban a estar en japonés —ahora se fija el idioma en español en cada carga, con la clave de verdad (`wireboard.lang.v1`)—; y medía el centro del control sin centrarlo antes, así que uno pegado al borde de su columna salía «tapado por la barra de estado» sin que nadie lo tapara —ahora se hace `scrollIntoView` antes de medir— | `cover-ui --auditar` |  |
| **V5.24** | ~~Cobertura del temario~~ | **Hecha el 1 nov: 168 de 168 con estado.** `temario-check` gana la comprobación que le faltaba: **que la prueba que cita cada tema exista de verdad** —una suite nombrada tiene que estar en `tests/` **y registrada en `tools/test.js`**, y una sonda `t-…` en `tools/`—. Y encontró tres cosas: **9 temas citaban `acoplamiento.test.js`** cuando la suite se llama `circuitos-acoplamiento.test.js` (escrito antes de que la suite tuviera nombre definitivo); **A12.02 citaba `complex.test.js`**, que no existe —la aritmética compleja la prueba `mna.test.js`—; y el comprobador **no miraba los bloques 12-14**, que tienen tres columnas y la prueba en otro sitio, porque leía dos posiciones fijas. Los tres arreglados. **Dos trampas del propio comprobador**: en Windows `fs.existsSync('tests/TRAFO.test.js')` devuelve cierto porque el sistema no distingue mayúsculas —se exige el nombre exacto en el registro— y contar cada línea de una lista como un fallo hacía que dijera «12 fallos» cuando era uno. Resultado: **159 con prueba que existe · 9 fuera del motor con decisión escrita · 0 sin estado**, y el tema sin prueba y sin motivo **sí falla**. `temario-check` entra en `cover-all` como una comprobación más de la puerta | 168/168 con estado | `temario-check` |

**Puerta de la fase 5**: 60/60 del banco; 168 temas con estado; `temario-check`
en verde; Bode con fase; trifásica y cuadripolos con sus suites.

---

## §9 · Fase 6 · Contenido: plantillas, retos y lecciones

**Lo que hoy está flojo, medido**: la portada promete «22 plantillas y 10 retos»,
y en `ejemplos/` hay **4 plantillas de verdad** (las cuatro digitales: AND de 2,
semisumador, BCD a 7 segmentos y mayoría de 3). No hay ni una de Circuitos 1 ni
de Circuitos 2. Esto no es sólo contenido que falta: es una **promesa falsa en la
pantalla de entrada**, y se arregla en esta fase.

| # | Tarea | Cómo | Hecho cuando |
| --- | --- | --- | --- |
| **V6.00** | ~~La portada dice la verdad~~ | **Hecho el 1 nov**: la frase lleva huecos `{n}` y `{m}` y los cuenta `js/home-counts.js` con el mismo filtro que el selector (`portada-cifras.test.js`, 9) | El número de la portada = el de `ejemplos/index.json`, comprobado por una prueba |
| **V6.01** | ~~Auditar las 4 que hay~~ | **Hecho el 1 nov**: las cuatro abren y simulan; las cuatro quedan `sin verificar` con motivo escrito, porque no hay hoja del 7447 en `docs/FUENTES.md` (§1.5) | 4/4 |
| **V6.02** | ~~Subir a 40~~ | **Hecho el 1 nov**: 8 C1 · 6 C2 · 12 digitales · 4 Arduino · 8 Simulador · 2 Traductor = 40; el IDE entiende `?ejemplo=` | 40 en `ejemplos/index.json` |
| **V6.03** | ~~Cada plantilla con ficha~~ | **Hecho el 1 nov**: las 40 con qué se aprende (es/en/ja) y pieza clave, validada contra los catálogos | 40 fichas |
| **V6.04** | ~~Cada plantilla con su prueba~~ | **Hecho el 1 nov**: `plantillas-40.test.js`, **41 comprobaciones** contra el motor y la cuenta a mano | 40 pruebas |
| **V6.05** | ~~Dificultad ordenada~~ | **Hecho el 1 nov**: manda el nivel y luego el tiempo; `dificultad.test.js` (9) y `t-templates` (22) miran el orden del DOM, y se miró a 1 280 y 375 | Revisión |
| **V6.06** | ~~Ninguna plantilla rota~~ | **Hecho el 1 nov**: `t-templates` abre **las 40** por el camino del alumno (URL o tarjeta), cada una en contexto nuevo, y exige cero errores y que llegue el contenido: **23 ok** | `t-templates` |

### 9.2 · Los retos y las lecciones

| # | Tarea | Hecho cuando |
| --- | --- | --- |
| **V6.07** | ~~10 retos → 20, con corrección automática~~ | **Hecho el 1 nov**: 20 retos (7 · 7 · 6), la solución de los 20 pasa con 1.0 y 40 tablas malas fallan con su celda; sonda `t-reto` (14 ok) corrige de verdad en el navegador | 20/20 se corrigen solos |
| **V6.08** | ~~Cada reto tiene una solución que el motor acepta~~ | **Hecho el 1 nov**: expresión mínima de cada salida en SOP y en POS, y la expresión vuelve a dar la misma tabla; los términos cubren los unos justos | 20/20 |
| **V6.09** | ~~Lecciones: de 1 a 5, con progreso guardado~~ | **Hecho el 1 nov**: cinco lecciones de tres pasos que cruzan entornos, cada paso con un ejemplo que existe (`lessons.test.js` 19) y `t-lessons` 20 empezando la del Arduino | 5/5 |
| **V6.10** | ~~Ninguna lección promete algo que la app no hace~~ | **Hecho el 1 nov**: los 15 pasos de las 5 lecciones abren el ejemplo que prometen —los tres del Arduino, su sketch, comparado con el fichero— (`t-lessons` 33); `?ejemplo=` se aplicaba antes de que el arranque montara su ejemplo y se perdía, y ahora pregunta antes de pisar un sketch ajeno (`t-ask` 24) | 15/15 pasos |
| **V6.11** | ~~El paquete de clase exporta e importa~~ | **Hecho el 2 nov**: el paquete de una clase sale entero —alumnos, progreso, retos y los sketches de cada uno— y vuelve a entrar sin perder ningún campo; una hoja de cálculo con las mismas columnas también entra; la sonda `t-clase` (19 ok) exporta e importa en el navegador con la ida y vuelta (`classpack.test.js` 17 cruza campo a campo) | Ida y vuelta |

**Puerta de la fase 6**: 40 plantillas, 20 retos y 5 lecciones, todas con prueba
y todas abriendo desde la portada.

---

## §10 · Fase 7 · El código, línea a línea

Aquí se cumple «ni una línea sin revisar». Son **190 módulos y 69 180 líneas**.

### 10.1 · La revisión de cada fichero (Anexo G)

Cada uno de los 190 ficheros pasa por la misma lista, y se firma en el registro:

| # | Se comprueba | Falla si |
| --- | --- | --- |
| 1 | Cabecera: qué hace, qué NO hace, convenios | No la tiene |
| 2 | Sin dependencias nuevas | Aparece un `import` externo |
| 3 | Sin `console.log` de depuración | Queda uno |
| 4 | Sin `catch {}` mudo | Hay uno sin comentario |
| 5 | Sin `TODO` sin fecha y dueño | Hay uno |
| 6 | Sin código muerto | `cover-lines` marca líneas inalcanzables |
| 7 | Funciones ≤ 40 líneas o justificadas | Hay una monstruo sin motivo |
| 8 | Nombres en el idioma del proyecto | Hay nombres crípticos |
| 9 | Estado no global escondido | Hay variables de módulo mutables sin dueño |
| 10 | Errores con mensaje para el usuario y clave i18n | Faltan |
| 11 | Sin números mágicos: constantes con nombre | Hay uno |
| 12 | Cada rama con su prueba | `cover-lines` marca una rama sin ejecutar |
| 13 | Rendimiento: sin O(n²) en caliente | Hay uno |
| 14 | Accesibilidad si toca DOM | Falta `aria` o foco |
| 15 | Documentado en `docs/PROYECTO.md` si es un motor | No está |

### 10.2 · Las tareas transversales

| # | Tarea | Cómo | Hecho cuando |
| --- | --- | --- | --- |
| **V7.01** | `cover-lines` al 100 % explicado | V8 coverage sobre toda la suite | 0 líneas huérfanas. **En curso (3 nov)**: el inventario estaba mal medido —la herramienta juntaba los rangos de todos los procesos en una lista y el último borraba lo que había encontrado el primero—; arreglado, el proyecto pasa del 53,9 % al **81,3 %** sin tocar una prueba. `js/digital/arduino/compiler.js` estaba a 337/1 704 (19,8 %): con `tests/arduino-compilador.test.js` (67 comprobaciones, registrada en `tools/test.js`, que es lo que la hacía invisible) sube a **1 613/1 704 (94,7 %) con 0 líneas sin explicar**, y sus 91 defensivas están justificadas en `tools/lines-allow.json` (el fichero que la herramienta leía y no existía). `js/theme.js` (738 líneas, 182 cubiertas, ninguna prueba) estrena `tests/theme.test.js` (45 comprobaciones) y sube a 551/738; `js/digital/scope.js` estrena `tests/scope-window.test.js` (43) y pasa de 101/354 a casi todo. Escribirlas **destapó cuatro defectos del doble de DOM** (`tests/helpers/browser-stub.js`): `createElement` devolvía el mismo nodo por etiqueta; `querySelector` sobre un nodo devolvía siempre `null`; `style` no era una `CSSStyleDeclaration` (sin `setProperty`); y `get(id)` no encontraba un nodo creado con `createElement` al que luego se le pusiera el `id`. **Un quinto apareció en cuanto se arregló el segundo y la suite completa lo cobró**: el doble no tenía árbol —`children`, `parentNode`, `insertBefore`, `firstChild`— y `appendChild` era un no-op. `splitBodyLayers` (`js/protoboard/dom.js`) reestructura cada `[data-comp]` en cuerpo + patas **moviendo nodos**, y con el doble mentiroso daba `TypeError: undefined is not iterable` en `modules.test.js` y `multiboard.test.js`. Ahora el doble tiene árbol real (`appendChild` desengancha antes de enganchar, como el navegador), `:scope >` resuelve hijos directos y `remove()` desengancha. Las 147 suites se reejecutaron sin regresión. **La pintura también estaba mintiendo**: las 15 referencias de `tests/visual-baseline/` eran de V1.18 y no cubrían lo que cambió V8.13/V8.14 —el zoom de 390 px leía 25 % contra el 23 % de hoy—; refrescadas con `BW_VISUAL_UPDATE=1`, `t-visual` da 18/18 a 0,00 %. **Y `js/digital/lib.js`** (417 huérfanas, el peor fichero del proyecto) baja a **39** con `tests/lib.test.js` de 37 a **62 comprobaciones**: 1 564/1 981 → **1 958/1 997 (98,0 %)**. Escribirlo sacó **dos defectos reales** que ninguna prueba veía: `floatToBits` hacía `Number(x) || 0`, y como `NaN` es falsy, **0/0, √−1, log(−1) e ∞−∞ salían 0,0** (una división por cero se leía como un resultado bueno); y `segmentsOf` hacía `Math.max(0, …)`, así que **un −1 se pintaba como un «0»** en el visor de siete segmentos, cuando su propio llamador ya sabía qué hacer con un valor que no es dígito. Y una tercera al comprobar `dualram`: `ramIndex` no miraba `addrBits`, así que una dirección de 9 en una RAM de 2 bits escribía en `mem[9]` —nueve huecos vacíos y un byte fuera de la memoria—. La medida del proyecto entero **también estaba corta**: con la suite completa son 43 637 líneas, no 37 897, porque `cover-lines --full | head` mata el proceso por SIGPIPE antes de escribir el JSON y el informe se lee viejo. Nota de método: **una guarda `|| 0` o `Math.max(0, …)` sobre un dato que el usuario puede hacer negativo o NaN no protege: borra el caso.** |
| **V7.02** | Sin código muerto | Lo que no se ejecuta y no es defensivo, se borra | 0 |
| **V7.03** | Tipado | `// @ts-check` donde el módulo es puro; `jsconfig` sin errores | 0 errores |
| **V7.04** | Reglas de lint propias | `lint-rules.cjs`: diálogos nativos, `catch` mudo, `TODO`, `console` | 0 |
| **V7.05** | Duplicados | `dup-report.cjs --check` | 0 duplicados nuevos |
| **V7.06** | Tamaño | Ningún módulo > 600 líneas sin partir | 0 |
| **V7.07** | Arranque | Ninguna página carga un módulo que no usa | 0 |
| **V7.08** | Seguridad | Sin `innerHTML` con datos del usuario sin escapar; sin `eval` | 0 |
| **V7.09** | Datos del usuario | Nada personal en `localStorage` sin decir qué y para qué | Revisado |
| **V7.10** | El paquete | `build-deploy` sin errores; `dist/` idéntico salvo ofuscación | `dist-diff` |
| **V7.11** | Arranque en frío | 12 páginas < 1 s usables | `perf` |
| **V7.12** | Memoria | 1 000 ciclos sin crecer | `leak` |
| **V7.13** | **CSP de verdad** | Hoy la cabecera publicada permite `'unsafe-inline'` en `script-src`: quitarlo exige nonce o hash en los `<script type="module">` de las 12 páginas | `script-src` sin `'unsafe-inline'` y las 12 cargando | `csp.test.js` |
| **V7.14** | **XSS en ficheros de proyecto** | Un `.breadwire.json` con `<img onerror>` en el nombre de una pieza no puede ejecutar nada: todo lo que entra por archivo se escapa | 20 ficheros maliciosos de prueba | `xss.test.js` |
| **V7.15** | **Supabase y RLS** | Sin nube no hace una sola petición (ya se cumple); con nube, cada tabla con su política y ningún `select` abierto | Las 4 tablas con política y prueba de aislamiento | `rls.test.js` |
| **V7.16** | **El proxy de IA** | La clave vive en el servidor; el cliente no la ve ni en el bundle ni en `dist/` | `grep` de la clave en `dist/` = 0 | `secrets.test.js` |
| **V7.17** | **Enlaces para compartir** | Qué viaja en la URL: el circuito comprimido y nada más. Sin datos de la persona | Inspección de 20 enlaces | `share.test.js` |
| **V7.18** | **Modo incrustado** | Un iframe ajeno no puede leer el almacén ni navegar fuera de su caja | 6 intentos | `embed.test.js` |
| **V7.19** | **Las pruebas de las pruebas** | Mutaciones: se rompe el código a propósito (cambiar un `<` por `<=`, un `+` por `-`, borrar una línea) y la suite **tiene** que ponerse roja. Una prueba que no mata su mutación no prueba nada | 200 mutaciones, ≥ 95 % muertas | `mutation.cjs` |
| **V7.20** | **Cuota y corrupción del almacén** | Llenar `localStorage`, guardar cuando está lleno, y abrir con el JSON a medias: nunca se pierde el trabajo anterior | 5 escenarios | `store-quota.test.js` |
| **V7.21** | **Migraciones de formato** | Un proyecto de la v1 abre en la v3 sin pérdida, y uno del futuro se rechaza con mensaje | 3 versiones × ida y vuelta | `t-migrate` |
| **V7.22** | **Privacidad: lo que dice = lo que hace** | `privacidad.html` dice «sin cookies». `js/metrics.js` no usa cookies, pero **sí** puede enviar eventos si hay endpoint. La página tiene que contar eso, con la lista exacta de lo que sale | Frase por frase contra el código | `privacy.test.js` |
| **V7.23** | **Navegadores** | Chrome, Edge, Firefox y Safari actuales, y Safari de iOS. Los módulos ES y `?.` dejan fuera a los navegadores viejos: se dice cuáles | Matriz del Anexo L en verde | `t-browsers` |
| **V7.24** | **Fugas en el editor** | El historial de deshacer no crece sin freno: 500 acciones y el estado sigue pesando lo mismo | Medido | `leak` |
| **V7.25** | **`dist/` sin herramientas** | Abrir el paquete publicado y fallar si contiene `tools/`, `tests/`, `planes/`, `docs/` o cualquier `.cjs` | 0 ficheros de verificación en `dist/` | `cover-ship` |

**Puerta de la fase 7**: los 190 ficheros firmados; `cover-lines` sin huérfanas;
`lint-rules`, `dup-report`, `dist-diff` y `perf` en verde.

---

## §11 · Fase 8 · Los modelos 2D y 3D contra la hoja

**La pregunta que responde esta fase**: ¿el dibujo que ve el alumno es el
componente de verdad, o un parecido?

### 11.1 · La regla de la verdad del modelo

> **Un modelo no es válido por parecer bonito: es válido si sus medidas
> coinciden con el dibujo mecánico de la hoja del fabricante, dentro de la
> tolerancia, y si su orientación y sus marcas son las de la pieza real.**

### 11.2 · Las tareas

| # | Tarea | Cómo | Hecho cuando | Prueba |
| --- | --- | --- | --- | --- |
| **V8.01** | ~~Fixture mecánico por pieza~~ | **Hecho el 2 nov**: bloque `mecanica` en las **172** fichas de `tests/fixtures/hojas/` —cuerpo, paso, patas, esquina, marca y color, con su `origen` dicho (`hoja`, `anexo-g`, `norma` o `estimado`)—; **164** con cotas y **8** declaradas sin cuerpo (fuentes ideales). El universo real es **172** piezas distintas, no 162: `cover-parts` cuenta 162 (Traductor + digital + análisis) y hay **16** fichas de pieza concreta del catálogo que no se llaman como su tipo (`led-5mm-red` ≠ `led`). Quedan **7 estimadas** y **1 duda** (el 74181 de 24 patas), dichas en la ficha | 34 + 119 filas | `datasheet.test.js` (46) |
| **V8.02** | ~~El 2D contra el fixture~~ | **Hecho el 2 nov**: el cuerpo del integrado en el 2D medía **16,97 × 9,35 mm** —se estiraba de fila a fila, 3 mm de más de fondo— y las patas le cruzaban el cuerpo por dentro. Ahora hay **una sola tabla de encapsulados** (`js/parts/packages.js`, DIP-8…DIP-40 con sus cotas JEDEC) de la que leen las dos vistas, el cuerpo va centrado en su tira con el largo y el ancho de la ficha, y cada pata sale del canto largo hasta su agujero. **119** integrados medidos en el SVG de verdad (`tools/t-model-dims.cjs`): 19,30 × 6,35 mm los de 14 y 16 patas, 25,40 los de 20, 31,75 el de 24; paso 2,540 exacto; todas las puntas en el centro de su agujero. El **74181** se declara fuera de la placa (viene en DIP-24 de 0,6 in y la placa es de 0,3) en vez de dibujarse mal y callarlo | ±0,2 mm | `model-2d.test.js` (5) |
| **V8.03** | ~~El 3D contra el fixture~~ | **Hecho el 2 nov**: el cuerpo del 3D se dibujaba con **`H = 16` unidades** —2,71 mm, y el comentario decía «unos 3 mm»— y de largo `(patas/2 − 1) × 15 + 10,8` = 17,07 mm. Ahora usa `chipBody3d`, la misma tabla que el 2D, y el alto sale de la ficha: **3,30 mm**. Medido **sobre el `Box3` de la malla de verdad** (`__bw3d.chipSizeMm`, no sobre la tabla) en los **119** integrados: largo, ancho y alto dentro de ±0,2 mm. La huella del arrastre (`showGhost`) también dejó de estirarse de fila a fila | ±0,2 mm | `model-3d.test.js` (5) |
| **V8.04** | ~~La protoboard~~ | **Hecho el 2 nov**: el canal medía **14 unidades = 2,37 mm**, así que las filas `e` y `f` quedaban a **4,91 mm** — y un DIP de 0,3 in tiene sus patas a **7,62 mm**. Consecuencia: el cuerpo del integrado (6,35 mm) era **más ancho que sus propias filas de patas** y tapaba los agujeros; las patas salían de dentro del plástico. Canal a **30 unidades**: `e`→`f` = 7,62 mm = tres pasos, el cuerpo queda dentro con 0,635 mm de pata a la vista por lado, como un DIP de verdad. Los rieles estaban fuera de la rejilla (1,70 pasos): `railGap` de 12 a **15**, y ahora toda la placa —matriz y rieles— es una sola rejilla de 2,54 mm. Las 123 fichas con paso 2,54 y filas a 7,62 cruzan la placa en `e`/`f` sin excepción (el 74181, de 0,6 in, sigue declarado fuera) | ±0,05 mm | `board-geometry.test.js` (8) |
| **V8.05** | ~~Orientación~~ | **Hecho el 2 nov**: la muesca del 2D se dibujaba con el arco al revés y salía **5 unidades por fuera del cuerpo** —un saliente pegado al canto, que no marca nada— y el 2D no tenía el punto de la pata 1 que el 3D sí pintaba. Ahora `chipMark2d` devuelve la marca —muesca recortada hacia dentro, punto en la esquina del pin 1— y el giro de 180° se la lleva al otro extremo **y a la otra fila**, como `pinHole`. Comprobado pieza a pieza en las dos vistas: en el SVG, la muesca está dentro del cuerpo y a la altura de la pata 1 (119 integrados); en el 3D, se lee el píxel de la muesca en la textura de la cara y tiene que estar del mismo lado que la pata 1 medida en el 2D. **Uno de cada cinco integrados se monta girado** en la sonda, así que el giro también se mide | Revisión pieza a pieza | `model-2d.test.js` (9) · `t-model-dims.cjs` |
| **V8.06** | ~~Colores~~ | **Hecho el 2 nov**: el mismo plástico se pintaba de **tres negros distintos** —`#1a1a1a` en la paleta del 2D, `#211f1c` en la hoja de estilos, `#1b1b1b` en la textura de la cara del 3D— y el rótulo del 2D iba en `#e9eef2` contra el `#cfc9bd` de la ficha. Ahora hay una sola tabla, `js/parts/appearance.js`, que leen las dos vistas, y la hoja de estilos ya no pone el relleno del cuerpo. Comprobado: el relleno que resuelve el navegador es el `color.cuerpo` de la ficha en los 119 integrados, y ni el CSS ni la escena tienen otro negro escrito a mano | Tabla por pieza | `model-3d.test.js` (7) · `t-model-dims.cjs` |
| **V8.07** | Captura por pieza | **162 de 162 hechas el 2 nov**, en dos sondas. `tools/t-model-shots.cjs`: los **119** integrados del laboratorio, vista **desde arriba** —la única en la que se ven la muesca, el punto y los números de pata—, recorte a 3× por lado, paso en pantalla siempre 9 px = 2,54 mm, 12–20 kB cada uno. `tools/t-model-shots-piezas.cjs`: las **43** que faltaban —los **33** tipos del traductor montados en `protoboard3d.html` (la caja se saca proyectando las ocho esquinas del grupo con la cámara de `window.__wb`; los 28 que no son fuente de tres en tres, las 5 fuentes de una en una porque son cajas altas y se tapan) y las **10** piezas del esquemático en `circuitos.html` (`g.comp[data-id]`, que sí es DOM)—. Comprobado: 43 capturas, ninguna vacía (2,5–96,5 kB), ninguna pieza fuera de su recorte y **cero errores de consola** en las 15 cargas. **Lo que el plan decía y no era verdad**: que hacía falta un asa nueva en `protoboard.html`. No hace falta: el 2D se busca por `g[data-comp]` y el esquemático por `g.comp[data-id]`, y las dos son DOM. Lo que faltaba era montar el circuito, y eso lo da `tools/_tipos-traductor.cjs`. Y las fotos de las hojas no están en el árbol ni pueden estar, así que la revisión a ojo es sobre muestra y se dice cuál (7400, 74181, 74244, led, mcu, ground) | **162** capturas | `t-model-shots.cjs` · `t-model-shots-piezas.cjs` |
| **V8.08** | ~~Sin modelo inventado~~ | **Hecho el 2 nov**: el 3D no decide qué piezas existen —las saca de tres tablas: el catálogo del laboratorio (119), el traductor (33) y el análisis (10)—, y las **162** tienen ficha; ninguna se dibuja con medidas que no estén escritas. Además, toda ficha o tiene cotas o dice por qué no tiene cuerpo (las 8 fuentes ideales): no queda ninguna en blanco. Se vio en rojo quitando una ficha y vaciando otra | 0 | `models-source.test.js` (6) |
| **V8.09** | ~~Sin modelo prestado~~ | **Hecho el 2 nov**: ninguna geometría se carga de un archivo —ni `.glb`, `.gltf`, `.obj`, `.stl`, `.fbx`, `.dae` ni `.ply`—, no hay ningún cargador de mallas (`GLTFLoader`, `OBJLoader`…), nada del 3D importa de `vendor/`, y los únicos módulos que hablan con three.js son tres y están nombrados. Todo lo que se ve está construido con cajas, cilindros y arcos en el propio árbol. Se vio en rojo con un archivo de prueba que traía las cuatro cosas | 0 | `models-source.test.js` (6) |
| **V8.10** | ~~Rendimiento 3D~~ | **Medido el 2 nov**: **40 integrados a 123 fps** despiertos (el puntero moviéndose) y **9,6 fps en reposo**, en una **Intel UHD Graphics** por ANGLE/D3D11 — no en software. La medida es de fotogramas **pintados** por segundo, no de `requestAnimationFrame`: el rAF corre a 144 Hz aunque la escena no se repinte, y en reposo no se repinta a propósito (10 fps, para no gastar GPU en el mismo fotograma). La sonda sirve: con 160 piezas baja a **50,8 fps** y lo dice. Para poder medir se le puso a `stats()` un contador `paints` | Medido | `t-perf-3d.cjs` |
| **V8.11** | El 2D del Traductor y el del Simulador son el mismo | **8 de 8 símbolos unificados**: `js/parts/symbols-ieee.js` es el módulo único y **el editor y el simulador lo usan** —no tienen copia— para resistencia, condensador, bobina, diodo, fuente de tensión, fuente de corriente, **LED e interruptor**; `symbology.test.js` (**32**) comprueba que cada uno dibuja el rasgo de la norma (zigzag IEEE 315, dos placas, arcos, triángulo y barra, círculo con + y −, círculo con flecha, triángulo con barra y **dos flechas de luz**, dos bornes con palanca). **Lo que faltaba y cómo se cerró**: el LED y el interruptor son **dependientes del estado**, y el módulo era estático. Ahora el módulo acepta estado: `simbolo(tipo, estado)` devuelve las dos formas del interruptor (`interruptor(cerrado)`), y la tabla guarda la abierta, que es la que dibuja el editor al colocar la pieza. El LED no necesitaba estado en la **forma** —solo el halo, que es del simulador y depende del color y la corriente—, así que su forma es una cadena fija con sus dos flechas. Y la flecha de luz (`lightArrow`) se mudó también al módulo: el editor la usaba tres veces y el LED la necesitaba dentro de la forma canónica. Comprobado a ojo en el Simulador: D1 con sus dos flechas, D2 sin ellas, S1 abierto y S2 cerrado, y los cuatro en la misma escala | 8 símbolos | `symbology.test.js` (32) |
| **V8.12** | La pieza girada | **Cerrada en los tres sitios**: modelo y placa con `rotate.test.js` (**16**) —girar 90° cambia ancho por alto y conserva el centro, cuatro giros vuelven al punto de partida, espejar dos veces deshace el espejo, y el mismo circuito girado da la misma tabla en las 119 piezas—; el giro de 180° en la placa lo mide además `t-model-dims` (uno de cada cinco integrados se monta girado y la marca y la pata 1 se van al otro extremo); y **los 34 tipos del editor** los mide `tools/t-editor-rotate.cjs` en el DOM, que es donde ocurre el giro: monta **136 piezas** (34 × 4 giros) en una sola carga y exige que 90° cambie ancho por alto, que 180° y 270° cuadren con 0° y 90°, y que la caja **gire con la pieza alrededor de su ancla** sin irse —el vector del ancla al centro, rotado, tiene que dar el mismo—. 34/34, cero errores de consola. Visto en rojo: con `rotate(rot * 45)` en `rendering.js`, los 34 fallan con su medida al lado | 4 giros × 34 | `rotate.test.js` (16) · `t-editor-rotate.cjs` (34) |
| **V8.13** | Las piezas del traductor miden lo que dice su ficha | **23 de 28 cerradas el 3 nov, y la medida de partida estaba mal**. Lo primero que apareció: `t-model-dims-piezas.cjs` medía el montaje del Traductor con el paso del **tablero digital** (15 unidades) cuando esa vista va a **26** (`js/protoboard/config.js`, `P`); el desvío real era casi el doble del apuntado —la resistencia, **2,93 mm** donde la ficha dice 6,30, no 5,08—. Ahora el paso **se mide en la página** (la distancia entre los agujeros `1a` y `2a`) y no se escribe en la sonda. La causa del desvío era una sola en las 28: el cuerpo se dibujaba con números a mano (`bodyW = 30`, `r = 8`) que nunca se compararon con la ficha. Ahora el dibujo pide la caja a **`CUERPO_PIEZA`** (`js/parts/packages.js`, en milímetros, la misma tabla que ya usaban los 119 integrados), y **`tests/piezas-2d.test.js` (9)** comprueba que la tabla y las fichas dicen lo mismo, que el montaje y el ruteo preguntan a un solo sitio y que sin paso no hay caja (una escala supuesta es una medida falsa). **23 de 28 dan 0,00 mm** —resistencia, LED, condensador, diodo, zener, bobina, fusible, NTC, LDR, fotodiodo, zumbador, motor, potenciómetro, táctil, deslizante, los tres TO-92, el TO-220 y los tres DIP-8—. Quedan **5 declaradas, una a una**, y no por descuido: son módulos enchufados (LCD 80×36, Arduino 68,6×53,4, ACS712, transformador, puente) cuyo cuerpo es mucho mayor que la huella de sus patas y cuya ficha **no dice dónde caen las patas dentro del cuerpo**; sin ese dato, dibujar el cuerpo entero sería dibujar una caja centrada en las patas, que no es la pieza. Las **10 del entorno de Análisis** no se miden así y se dice por qué: allí se dibuja un **símbolo esquemático**, no un cuerpo. **Cerrada el 3 nov**: de las 5, salieron **4** —`display`, `mcu`, `acs712`, `bridge`— al encontrar el dato que faltaba, `mecanica.anclaje` (dónde cae el centro del cuerpo respecto del de la huella, en mm y con signo). El LCD dibuja su cuerpo de 80 × 36 mm **18 mm hacia dentro** de su hilera de patas, con rama propia en `placements.js` y CSS nuevo; el Arduino y el ACS712 van entre dos hileras (anclaje 0) y el puente 5 mm sobre su fila. Al ponerle al Arduino su caja de ficha —`mcu-rendering.js` lo dibujaba con `BW = 210, BH = 140` a mano, **20,52 × 13,68 mm** contra los 68,6 × 53,4— apareció que **`LEFT_SPACE = 250` era el ancho del dibujo viejo**: se salía **232 unidades** por la izquierda y se recortaba media placa. Franja, alto y centro se miden ahora con `mcuBox()`, y **`t-canvas.cjs`** es la sonda que faltaba (todo lo dibujado dentro del `viewBox`). Queda **1 declarada**, el transformador: su nota no dice dónde caen las patas y eso es un dato, no código | 27 de 28 · 1 declarada | `t-model-dims-piezas.cjs` (28) · `piezas-2d.test.js` (14) · `t-canvas.cjs` (1) |
| **V8.14** | El montaje reserva el cuerpo de cada pieza | **Cerrada el 3 nov, y la abrió V8.13**: al crecer los cuerpos a su tamaño de ficha, el traductor dejó de tapar que juntaba piezas. Medido con la sonda nueva (`t-mount-overlap.cjs`, cinco circuitos de verdad, **117 piezas**): **15 parejas dibujadas una encima de otra**, la peor **113,64 mm², el 79 %** del cuerpo pequeño (el zumbador sobre el motor). Tres causas, y las tres hacían falta: **(1)** el reparto y el validador medían el **rectángulo de patas** (`getBodyFromObj` y el bloque de `structOk`), no el cuerpo; **(2)** una pieza que va al **riel** no se dibuja sobre su pata sino **entre la pata y el riel**, y el motor la creía en la pata (el LED de `led` colgaba hasta la fila `a` y el resistor le pasaba por debajo); **(3)** el **desplazamiento de los rótulos** (`assignOffsets`, ±20 unidades) mueve el cuerpo *después* del reparto, que no lo sabe. Ahora `CUERPO_MM` (23 piezas, los mismos números que `CUERPO_PIEZA`, vigilados por `piezas-2d.test.js`) crece la caja por igual a los dos lados del centro, con su rama para el riel; `structOk` mide con **la misma función** que el reparto; y `assignOffsets` prueba el ciclo en orden y toma el primero que no meta un cuerpo dentro de otro, con vuelta a cero para lo que aún se pise. **Resultado: 0 solapes en 117 piezas.** Lo que costó, medido y no escondido: el golden del traductor cambia en **45 de sus 60 casos** (41 más largos, 4 más cortos, el peor **+122 %** en el circuito de 3 piezas, que ya no puede poner el LED encima del resistor); el ancho compacto de `esquema1` pasa de **8 a 10** columnas; y el caso «batería + resistencia + LED con rieles» pasa de **1 a 2 puentes**. Un dibujo que no se pisa cuesta cable: es el precio, y está en el golden. **Y el mando de densidad dice ahora lo que cuesta** (`V8.14b`, `density.test.js` reescrita para decir la verdad y no para pasar): el cable de los 60 casos sube de **11 366 a 12 209 (+7,42 %)** frente a v9, con **41 casos peores y 9 mejores** declarados uno a uno en `EXCESOS` —cada uno con su exceso medido y un motivo por circuito— y el coste global en `COSTE_CUERPO = 7.42`, que se pone rojo tanto si sube como si baja sin decirlo; `phaseMeter 2x1` **arranca lleno** (60 de 60 columnas con 42 piezas), así que el mando no puede separarlo y el optimizador lo mueve 3 columnas, declarado en `LLENOS_QUE_SE_MUEVEN`; «lleno» se mide contra `R·C·colsPerModule` en vez de mirar el objetivo del balance, que es un deseo. Las cinco guardas se vieron **en rojo** una a una (hueco de menos, coste de menos, quitar un caso que empeora, declarar uno que ya mejora, no reconocer el grupo lleno) | 0 solapes en 117 piezas | `t-mount-overlap.cjs` (5 circuitos) · `piezas-2d.test.js` (10) · `translator.test.js` (36) · `translator-v10.test.js` (13) · `translator-golden.test.js` (2) · `density.test.js` (5) |

**Puerta de la fase 8**: 164 fichas con `mecanica` (8 declaradas sin cuerpo);
**0 desviaciones > 0,2 mm en los 119 integrados** —medidos en el 2D y en el 3D—; **162 capturas** (119 + 43, `t-model-shots` y `t-model-shots-piezas`); **0 modelos
sin fuente** (`models-source.test.js`). **Lo que la puerta NO cumple todavía**: **23
de las 28 piezas del traductor ya miden lo que dice su ficha** y quedan **5
declaradas** por falta del anclaje de sus patas en el cuerpo (**V8.13**); las 10 del
esquemático no se miden así porque son símbolos, no cuerpos. El reparto **ya
reserva el cuerpo dibujado** y ningún montaje pisa una pieza con otra
(**V8.14**: 0 solapes en 117 piezas de cinco circuitos). La puerta se cierra
cuando `DECLARADAS` esté vacía.

---

## §12 · Fase 9 · Documentación, idiomas y la 1.0

| # | Tarea | Hecho cuando |
| --- | --- | --- |
| **V9.01** | `docs/PROYECTO.md` cuenta **cada** motor y cada decisión | Sin huecos |
| **V9.02** | `docs/FUENTES.md` con una fila por pieza | 162 + placas |
| **V9.03** | `docs/ARDUINO-COMPAT.md` con el subconjunto exacto | Coincide con el compilador |
| **V9.04** | `docs/BIBLIOTECA-DIGITAL.md` con los 119 | 119 |
| **V9.05** | `README.md` que explica qué es y cómo se arranca | Un desconocido lo consigue |
| **V9.06** | `CHANGELOG.md` con todo lo de la 1.0 | Completo |
| **V9.07** | Los 3 idiomas completos y revisados por un nativo | 0 cadenas fuera |
| **V9.08** | Accesibilidad AA verificada en las 12 | 0 fallos |
| **V9.09** | La 1.0 publicada y abierta de verdad | URL real, no `localhost` |
| **V9.10** | El parte final: qué está verificado, qué «sin verificar» y por qué | Un documento, sin ambigüedad |

**Puerta de la 1.0**: todas las anteriores en verde, el parte final escrito y la
URL publicada comprobada desde fuera.

---

## §13 · El orden, y por qué

1. **Fase 0** (saneamiento): sin inventarios no hay garantía; sin quitar los
   diálogos nativos no hay sondas.
2. **Fase 1** (interfaz): es lo que se ve; y una interfaz rota esconde lo demás.
3. **Fase 2** (Traductor): es el producto principal y el más maduro: sirve de
   patrón para las demás fases.
4. **Fase 3** (Digital): el más grande; se hace con el patrón ya probado.
5. **Fase 5** (Análisis): el que más tiene que crecer, y el que tiene temario
   cerrado. Va antes que el Simulador porque su motor es más simple y ya está
   probado.
6. **Fase 4** (Simulador): botones y optimización; depende de que la interfaz
   esté estable.
7. **Fase 6** (Contenido): cuando los motores son fiables, el contenido se puede
   probar solo.
8. **Fase 8** (Modelos): en paralelo con 2, 3 y 5, porque cada pieza nueva pide
   su modelo.
9. **Fase 7** (Código): transversal; se cierra al final, cuando ya no se mueve
   nada.
10. **Fase 9** (Documentación y 1.0): al final, porque documenta lo que ya no
    cambia.

---

## Anexo A · Inventario real medido hoy (30 oct 2026)

| Cosa | Cuánto |
| --- | --- |
| Páginas | 12 (`start`, `home`, `login`, `index`, `protoboard`, `protoboard3d`, `simulador`, `digital`, `circuitos`, `projects`, `privacidad`, `condiciones`) |
| Módulos JS | 190 · 69 180 líneas |
| Suites | 110 |
| Sondas | 99 |
| Controles | **1 036** en el DOM (314 escritos en el HTML) |
| Piezas del Traductor | **33** (medidas en `COMPONENT_SPECS`) |
| Integrados digitales | 119 |
| Piezas de Análisis | 10 |
| **Total de piezas** | **162** · **0** con las seis filas |
| Plantillas | **4** de verdad en `ejemplos/` (la portada promete 22) |
| Retos | Los que haya: se cuentan en V6.00 y se igualan al texto |
| Lecciones | 1 |
| Temas del temario de Análisis | 168 |
| Diálogos nativos que quedan | 4 |
| `libros/` | 11 GB, ignorado en git |

## Anexo B · Lo que se exige a cada pieza (la ficha de 6 filas)

Toda pieza, en cualquier entorno, tiene **seis** filas y ninguna se salta:

1. **Hoja**: fabricante, referencia, URL, revisión, fecha, páginas.
2. **Patillaje**: número, nombre, tipo (entrada, salida, alimentación, pasiva).
3. **Símbolo**: IEEE 315, en `js/parts/symbols-ieee.js`.
4. **2D**: medidas contra el fixture mecánico.
5. **3D**: medidas contra el fixture mecánico.
6. **Prueba**: una suite que la monta, la simula y comprueba un resultado.

Una pieza sin las seis está **sin verificar**, y así se dice en la interfaz.

## Anexo C · Los 119 integrados

Se recorren en orden numérico (7400 → 747266). Para cada uno: hoja del
fabricante, patillaje, tabla de verdad **completa** (2^n casos), símbolo,
comportamiento secuencial si lo tiene, y prueba. Los que no tengan hoja del
fabricante se marcan «sin verificar» y se listan al final del parte.

## Anexo D · Las plantillas: qué falta y cómo se añade

| Bloque | Hoy | Meta | Qué se añade |
| --- | --- | --- | --- |
| Circuitos 1 (CC) | **0** | 8 | Divisor, mallas, Thévenin, Norton, máxima transferencia, superposición, RLC en CC, Y-Δ |
| Circuitos 2 (CA) | **0** | 6 | Fasores, impedancia, resonancia, filtro RC, corrección de fp, acoplamiento y transformador, trifásica |
| Digital | 4 | 12 | Sumador, comparador, registro, contador, multiplexor, decodificador, display, ALU |
| Arduino | 0 | 4 | Parpadeo, lectura de potenciómetro, servo, LCD |
| Simulador | 0 | 4 | RC, RL, RLC, rectificador |
| Análisis | 0 | 6 | Thévenin, fasores, resonancia, trifásica, acoplamiento, cuadripolo |

Cada plantilla nueva: ficha (título, nivel, tiempo, qué se aprende), `.breadwire.json`
en `ejemplos/`, fila en `index.json`, prueba que la abre y comprueba el
resultado, y su cita si sale de un libro.

## Anexo E · Formato de los fixtures

```json
{
  "id": "1N4148",
  "fuente": "Vishay, 1N4148, rev. 1.0, p. 1 (dimensiones) y p. 2 (V-I)",
  "consulta": "2026-10-30",
  "mecanica": { "largo": 4.0, "ancho": 1.85, "alto": 1.85, "pitch": 2.54, "pata": 0.5 },
  "pines": [{ "n": 1, "nombre": "A", "tipo": "pasiva" }],
  "electrico": { "vf": 0.72, "if": 0.005 },
  "erratum": null
}
```

## Anexo F · Presupuestos

| Qué | Tope |
| --- | --- |
| Página usable en frío | < 1 s |
| Traducción de 100 piezas | < 2 s |
| Análisis de 200 nodos | < 50 ms |
| Barrido de 200 frecuencias, 50 nodos | < 1 s |
| 3D con 40 piezas | 60 fps |
| Suite completa | < 20 min |
| Suite rápida | < 2 min |
| Peso de la página de trabajo | < 1,5 MB |

## Anexo G · La lista de revisión de un fichero

Las 15 comprobaciones de §10.1, aplicadas a los 190. Se firma en el registro con
fecha. Un fichero sin firma es una fila en rojo.

## Anexo H · Trampas ya pagadas (no repetirlas)

1. **Un `import` con 404 deja la página entera muerta.** El HTML llega, el
   módulo no, y no hay un error visible. Lo vigila `imports.test.js`.
2. **`pagehide` no es «terminado».** Parar temporizadores y cerrar son dos cosas.
3. **`hidden` no basta si la clase trae `display`.** Hace falta
   `[hidden]{display:none}` y mirar `offsetWidth`.
4. **Un `catch` mudo es un fallo que se esconde.** Se prohíbe.
5. **Los diálogos nativos bloquean las sondas.** Se prohíben.
6. **`localStorage` se reescribe en cada render.** Sembrarlo mal hace creer que
   no persiste.
7. **Un `addInitScript` corre en cada navegación.** No es «una vez».
8. **`libros/` son 11 GB.** Nunca a git.
9. **El sitio publicado compila desde el repositorio.** Lo que no esté
   versionado no existe en producción.
10. **Una prueba que se borra para pasar deja el fallo vivo.** Se prohíbe.
11. **`tools/_pw.cjs` graba la evidencia con el nombre del script que lo usa.**
    Un script suelto de captura deja `planes/cobertura/<nombre>.json` y la
    puerta I-1 lo caza como fichero versionado sin fila. Los scripts a mano se
    borran al terminar, o se usa una sonda de verdad.
12. **`--accent-ink` vale el propio acento en los temas claros.** Para texto
    **encima** de un relleno de acento se usa `--on-accent`, o el rótulo queda
    amarillo sobre amarillo (pasó en `clase.html`; lo caza `audit-contrast`).
13. **`html input[type=text]:focus` apaga el `outline`** y deja un halo con
    transición: una página que pinte sus campos con esa regla se queda sin
    anillo de foco (`audit-focus` lo dice). Se repone con la misma
    especificidad en el CSS de la página, que va después.
14. **La cobertura cuenta ficheros de git, no del paquete.** Una página nueva
    puede pasar los siete inventarios y **no viajar en `dist/`**: `FILES` de
    `tools/build-deploy.js` es una lista escrita a mano y el build dice «listo»
    igual. Pasó con `clase.html` el 2 nov. Ahora el build aborta si hay una
    `.html` en la raíz fuera de `FILES`, y la URL se comprueba con la sonda de
    verdad (`BW_URL=… node tools/t-clase.cjs`), no con códigos 200.
15. **`node tools/cover-report.cjs` regenera el registro desde cero** y borra
    lo que escriben `cover-ui`, `cover-strings`, `cover-templates` y
    `cover-parts`. Lo que se corre es `cover-all`, que las vuelve a escribir.
16. **El universo de piezas no es el número que dice el plan.** `cover-parts`
    cuenta **162** (33 del Traductor + 119 integrados + 10 de análisis, con seis
    repetidas), y el plan escribe «34 + 119». Pero las **16** fichas de pieza
    concreta del catálogo (`led-5mm-red`, `res-1-4w`, `1n4007`…) **no** se
    llaman como su tipo (`led`, `resistor`, `diode`) y suman filas propias: el
    universo real es **172**. Cualquier tarea que diga «162» hay que contarla
    con la máquina antes de creérsela.
17. **Una ficha no se copia del código que va a comprobar.** Si el `pines` del
    fixture sale de `LAB_CHIPS`, la prueba compara el código consigo mismo y
    pasa siempre. Los 119 integrados llevan sólo la `mecanica`; su patillaje se
    sigue probando con los vectores del chip real (`minipro-vectors.json`).
18. **Una nota también es una afirmación, y también se equivoca.** La primera
    versión del `sinCuerpo` de las fuentes ideales decía que se dibujan «con el
    símbolo IEEE 315»; `ground`, `vac`, `iac` e `impedance` no tienen símbolo en
    `js/parts/symbols-ieee.js`. Se corrigió el texto. Lo que va escrito en una
    ficha se lee como un dato, así que o es verdad o no va.
19. **Un `getBBox()` de un elemento oculto devuelve ceros, y los ceros pasan la
    prueba.** La pestaña 2D del digital está con `display:none` mientras se mide,
    así que la muesca salía «0,0 … 0,0» y la comparación «cabe dentro del
    cuerpo» era cierta por vacío. La medida se saca del atributo `d` del path
    (`M x y a r r 0 0 s 0 2r`), no del árbol de render.
20. **`requestAnimationFrame` mide el navegador, no lo que la escena pinta.** Con
    la escena congelada daba **144 fps**: está contando vsync. Lo que vale es
    contar los `renderer.render(...)` de verdad (`stats().paints`) y sacar el
    delta.
21. **Una prueba que sólo ejercita la tabla compartida no muerde al dibujo.** Si
    el 2D y el 3D leen la misma tabla, la prueba puede pasar con los dos
    dibujando mal. Hace falta, además, una comprobación de **fuente**: que el
    módulo importe la tabla, que exporte su medida, y que no queden las
    constantes viejas (`H = 16`, `P * 0.72`).
22. **Un `node -e` entre comillas dobles se come las comillas invertidas.** Un
    mensaje de commit o una fila de plan escrita así pierde los nombres de las
    funciones sin avisar (pasó con `stats()`, `paints` y
    `requestAnimationFrame`). Los textos con comillas invertidas se escriben con
    la herramienta de edición, y los mensajes de commit van con `-F` desde un
    fichero.
23. **Un gancho que el plan da por hecho puede no existir, y uno que el plan
    dice que falta puede no hacer falta.** F2.2 pedía
    `window.__bw.proto.placeAlone(tipo, valor)`; en el árbol no hay ni
    `placeAlone` ni `__bw.proto`. Y al revés: V8.07 se quedó «a medias»
    porque «`protoboard.html` no tiene asa de sonda», cuando las piezas del
    2D se buscan por `g[data-comp]` y las del esquemático por
    `g.comp[data-id]`, que son DOM y no necesitan asa ninguna. **Antes de
    escribir que algo está bloqueado, se prueba a hacerlo por el DOM.**
24. **Medir el cuerpo de una pieza no es mirarla.** La puerta de la fase 8
    pedía «162 piezas con 0 desviaciones»; sólo se habían medido los 119
    integrados, y al medir las 28 piezas del traductor salió que **todas**
    estaban fuera de ±0,2 mm, hasta **58,7 mm** en el display. Una puerta que
    cuenta piezas y sólo mide una parte es una puerta abierta. Y la deuda no
    se apunta en prosa: se declara **en la sonda**, pieza a pieza, para que no
    pueda crecer ni olvidarse.
25. **Cada vista tiene su escala, y la escala de una no mide la otra.** El
    tablero del entorno digital va a **15** unidades por paso y el montaje del
    Traductor a **26**. La sonda de V8.13 midió el montaje con el 15 del
    tablero y durante una sesión entera dio desvíos falsos —más pequeños de lo
    que son—: la resistencia «medía» 5,08 mm cuando medía 2,93. Un número de
    escala escrito en la sonda es una medida supuesta; ahora el paso **se mide
    en la página** (dos agujeros contiguos) y la sonda lo imprime en cada
    pasada. Y lo mismo en el código: `cuerpoPieza(tipo, paso)` devuelve `null`
    sin paso, en vez de tener uno por defecto.
26. **Lo que la prueba no carga, no lo prueba nadie.** `translator.js` es un
    script clásico y las pruebas de nodo lo cargan con `eval` y un tablero
    simulado: **nunca cargan `main.js`**, así que lo que `main.js` deje en
    `window` no existe en el banco. Al intentar cerrar V8.14 pasándole la
    tabla de cuerpos por `window.WIREBOARD_CUERPOS`, el motor cambió en la
    página —de 7 solapes a 2 en un circuito de 39 piezas— y **no cambió nada
    en las pruebas**: se habría servido un traductor distinto del que se
    prueba, con las 36 pruebas en verde. Se revirtió, y la tabla acabó dentro
    del motor con una prueba que la cruza con la del dibujo. Antes de inyectar
    algo por `window` en un script clásico, hay que inyectarlo también en el
    banco de pruebas, o el verde no significa nada.
27. **Una tabla nueva en medio de otra que se lee por texto la deja muda.**
    `tools/_tipos-traductor.cjs` saca la tabla del motor recortando el texto
    entre `COMPONENT_SPECS` y `SOURCE_TYPES`. La tabla de cuerpos de V8.14 se
    colgó justo en medio: el recorte la incluyó, sus entradas se leyeron como
    tipos del motor **sin patas**, y el banco de pruebas pasó de **57 piezas a
    34** sin que nada se pusiera rojo — la sonda midió un circuito que no era
    y dio «0 solapes» sobre 11 piezas de 57. Ahora la herramienta **rompe** con
    el nombre de los tipos mudos. Un recorte por texto es frágil: si algo
    tiene que ir dentro, que lo diga una prueba, no la indiferencia.
28. **Un validador anidado no ve lo de fuera.** `structOk` —el validador del
    plan— está dentro de `optimizeAssembly`, y `getBodyFromObj` estaba dentro
    de `translateCircuit`. Llamarlo desde `structOk` daba «getBodyFromObj is
    not defined» **sólo por el camino del optimizador**: el reparto normal
    funcionaba y cuatro pruebas caían. El fichero no tiene ni una indentación,
    así que la forma de saber quién encierra a quién es contar llaves, no
    mirar márgenes. Lo que necesiten los dos va al ámbito del fichero.
29. **Una pieza girada no es una pieza mal medida.** La sonda de V8.13
    comparaba el ancho dibujado con el largo de la ficha. Al reservar los
    cuerpos, el reparto colocó el diodo a lo largo (1,85 × 3,80) y la sonda lo
    declaró fuera de tolerancia: el mismo diodo, medido al revés. Ahora se
    compara con la ficha en las dos posturas y se dice «ok (girada)».

## Anexo I · Lo que NO se hace

- Backend propio, base de datos obligatoria, cuenta obligatoria.
- Dependencias en ejecución, `package.json` en el repo.
- MNA no lineal genérico (transistores): eso es el Simulador y sólo con diodo/LED.
- Emulación de AVR a nivel de instrucción.
- Líneas de transmisión distribuidas, campos, máquinas eléctricas.
- Idiomas nuevos.
- Cuentas, dominios o servicios de pago.

## Anexo J · Los controles, página a página (medido con `cover-ui`)

Dos números, y el que manda es el segundo: lo que hay **escrito en el HTML** y lo
que aparece **en el DOM de verdad** al abrir la página en Chrome. La diferencia es
lo que crea el JavaScript, que es donde se esconden los botones muertos.

| Página | En el HTML | En el DOM | Nota |
| --- | --- | --- | --- |
| `digital.html` | 109 | **190** | La más grande: barra, menú, paleta, laboratorio y panel |
| `home.html` | 56 | **149** | Portada y sus tarjetas |
| `index.html` | 35 | **133** | Traductor paso 1 |
| `circuitos.html` | 39 | **100** | Análisis: paleta, panel, vistas y calculadora |
| `protoboard3d.html` | 26 | **94** | Traductor paso 3 |
| `protoboard.html` | 25 | **93** | Traductor paso 2 |
| `simulador.html` | 13 | **76** | 5,8× lo que dice el HTML: casi todo lo crea el JS |
| `login.html` | 5 | **56** | La puerta |
| `projects.html` | 6 | **51** | Lista de proyectos |
| `privacidad.html` | 0 | **47** | Pública, pero con la tuerca y sus secciones |
| `condiciones.html` | 0 | **47** | Igual |
| `start.html` | 0 | 0 | Sólo redirige: `cover-ui` lo anota y no cuenta |
| **Total** | **314** | **1 036** | 955 controles + 81 enlaces |

**Lo que este número cambia**: la estimación de ~473 se quedó corta por más del
doble. El inventario real son **1 036 elementos**, de los que **216 controles
visibles no tienen sonda** y **17 están deshabilitados sin motivo escrito**
(Google sin configurar, deshacer sin historial). Eso es trabajo de V1.02 y V1.03,
y ahora está contado, no supuesto.

**La regla**: cada fila de `planes/REGISTRO.md` sección I-2 es un control con su
sonda. Un control sin sonda es una fila en rojo.

## Anexo K · La matriz F → V, fase a fase (medido hoy)

Las **106** tareas únicas de `PLAN.md`, contadas en el fichero. La columna «V»
dice qué fase de este documento las comprueba. `cover-plan` exige una fila por
tarea, no una por fase: esta tabla es el resumen, no la matriz.

| Fase de `PLAN.md` | Tareas F | La comprueba | Nota |
| --- | --- | --- | --- |
| F0 · Arranque | 10 | V0 | Inventarios, fuentes, reglamento |
| F1 · Interfaz | 16 | V1 | Coherencia, botones, tokens |
| F2 · Traductor | 15 | V2 + V8 | Algoritmo y modelos |
| F3 · Digital | 15 | V3 + V8 | 119 integrados |
| F4 · Simulador | 11 | V4 | Exactitud y rendimiento |
| F5 · Análisis | 7 | V5 + V8 | 168 temas del temario |
| F6 · Contenido | 7 | V6 | Plantillas, retos, lecciones |
| F7 · Código | 9 | V7 | Línea a línea |
| F8 · Documentación | 7 | V9 | `docs/`, idiomas |
| F9 · Después de la 1.0 | 9 | — | **Fuera de la 1.0**: se verifica cuando se haga |
| **Total** | **106** | | |

**Lo que esta tabla ya está diciendo**: la fase 9 del plan (lo que viene después
de la 1.0) **no se verifica en este plan**, y eso es correcto: no se puede
verificar lo que no se ha construido. Se marca así, explícitamente, para que
nadie crea que está cubierta.

## Anexo L · Navegadores y dispositivos

| Navegador | Versión mínima | Por qué esa |
| --- | --- | --- |
| Chrome / Edge | 111 | Módulos ES, `?.`, `??`, `structuredClone` |
| Firefox | 111 | Lo mismo |
| Safari (macOS) | 16.4 | Módulos ES y `structuredClone` |
| Safari (iOS) | 16.4 | El más restrictivo en memoria y en `dialog` |
| Chrome Android | 111 | El que usa el alumno en clase |

**Fuera, y se dice en la portada**: Internet Explorer y cualquier navegador
anterior a 2023. La app no los detecta ni los avisa: no arranca, y eso hay que
decirlo en vez de dejar una pantalla en blanco.

**Dispositivos de la matriz de pruebas**: 360×640 (móvil pequeño), 390×844
(móvil actual), 768×1024 (tableta), 1280×800 (portátil), 1920×1080 (escritorio),
y zoom al 200 % en el portátil.

## Anexo M · Lo que hay hoy: suites y sondas

Cuatro cifras contadas en el árbol, y una que es la que importa:

| Lo que hay | Cuánto | Cómo se cuenta |
| --- | --- | --- |
| Suites de prueba | **110** | `ls tests/*.test.js` |
| Sondas de navegador | **99** | `ls tools/t-*.cjs` |
| Páginas | **12** | `ls *.html` |
| Módulos | **190** | `find js -name '*.js'` |
| **Sondas propias de Análisis** | **0** | no existe `t-circuitos.cjs` |

La última fila es la que manda: **el entorno que más tiene que crecer es el
único sin una sola prueba de navegador**. Tiene 3 suites puras
(`circuitos`, `circuitos-acoplamiento`, `circuitos-store`) y ni una sonda que
abra la página y pulse algo. Escribirlas es la primera tarea de su fase (V5.23),
no la última.

El reparto fino —qué suite y qué sonda cubre qué— no se escribe aquí a mano: lo
genera `cover-report` en `planes/REGISTRO.md` a partir del árbol. Una tabla
escrita a mano se queda vieja el día que alguien añade una suite; la generada,
no.

## Anexo N · La definición de terminado de la 1.0

breadwire es 1.0 cuando, **a la vez**:

1. Los siete inventarios están al 100 % y `cover-all` devuelve 0.
2. No hay una línea sin cubrir o sin justificar en los 190 módulos.
3. Los 190 ficheros tienen su firma del Anexo G.
4. Las 12 páginas pasan `t-visual` en 3 anchos y 2 temas.
5. Las 162 piezas tienen sus seis filas, o «sin verificar» con motivo escrito.
6. Los 60 problemas del banco dan lo que dice el libro.
7. Los 168 temas del temario tienen estado.
8. Las 40 plantillas, 20 retos y 5 lecciones abren y funcionan.
9. La URL publicada se abre desde fuera y hace lo que promete.
10. El parte final dice, sin adornos, qué está verificado y qué no.

---

**Última regla**: si en algún momento este plan y la realidad no coinciden, gana
la realidad. Se anota la diferencia, se actualiza el plan y se sigue.
