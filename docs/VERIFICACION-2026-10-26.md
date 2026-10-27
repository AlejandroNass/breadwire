# Verificación funcional — 26 de octubre de 2026

Prueba de que el programa entero —los tres entornos, hasta la función más
pequeña— sigue funcionando después de la limpieza del árbol. No es una
declaración de intenciones: cada línea de aquí abajo es una comprobación que se
ejecutó y salió en verde.

---

## 1 · Lo que se midió, en seis capas

| Capa | Qué comprueba | Herramienta | Resultado |
| --- | --- | --- | --- |
| **1 · Integridad estática** | Que cada `import` del árbol apunta a un fichero que existe y a un símbolo que ese fichero exporta de verdad | `tools/audit-integrity.cjs` | **0 fallos** en 162 módulos, 438 `import`, 1016 símbolos, 106 referencias de HTML y 122 rutas citadas |
| **2 · Alcanzabilidad** | Que cada módulo de `js/` lo carga alguna página, siguiendo el grafo de `import` desde los `<script>` (incluidos los `import()` dinámicos) | `tools/audit-integrity.cjs` | **157 de 162** alcanzables · 5 en dos islas cerradas (§5.1) |
| **3 · Cobertura de funciones** | Que ningún export queda sin usar | `tools/audit-integrity.cjs` | **30** sin uso en ningún sitio · **390** usados sólo dentro de su módulo o por las pruebas |
| **4 · Comportamiento (Node)** | La lógica, sin navegador | `node tools/test.js` | **71/71 suites · 1603 comprobaciones · 0 fallos · 800 s** |
| **5 · Comportamiento (Chrome)** | La interfaz real, con clics y descargas | `node tools/run-probes.cjs` | **64/64 sondas · 802 comprobaciones · 0 rojos · 1128 s** |
| **6 · Paquete publicado** | Que `dist/` es el árbol, byte a byte | `tools/audit-dist.cjs` | **226 ficheros · 224 idénticos · 1 ofuscado a propósito · 1 sellado por el build · 0 huérfanos** |

## 2 · Auditorías nuevas de esta pasada

Las suites ya cubrían la lógica. Estas cuatro comprueban lo que ninguna miraba:
que **todo lo declarado se puede usar de verdad**.

### 2.1 · Las 119 piezas del catálogo, colocadas y simuladas

No basta con que el catálogo declare una pieza: se crea una placa limpia, se
coloca la pieza, se ejecuta el motor y se mira que no lance.

```
catálogo: 119 piezas declaradas · 119 colocadas · 119 simuladas
paleta:   9 grupos · 119 piezas referenciadas (ninguna fuera de grupo)
```

Cada pieza tiene además metadatos de dibujo (`chipMeta`) y patas declaradas. Si
alguna faltara, la auditoría lo dice por su nombre.

### 2.2 · Las 58 entradas de menú

```
menús: 5 menús · 58 entradas · 0 en «no aplica» · 58 con acción
```

Y además: ningún id repetido, `findItem()` encuentra las 58 y devuelve `null`
para un id inventado, y `searchActions()` no revienta ni con cadena vacía ni con
basura.

### 2.3 · Los dos diccionarios

```
i18n: 1870 claves en inglés · 1870 en japonés · 3 idiomas declarados
```

Mismas claves exactamente en los dos, **0 traducciones vacías**, y `t()`
responde en los tres idiomas. La única clave que no pide ningún literal
—`secuencia de escape desconocida: \{a}`— se construye en tiempo de ejecución en
`arduino/compiler.js`, así que es un falso positivo del buscador.

### 2.4 · Las 11 páginas, en Chrome de verdad

```
home.html            507 nodos        digital.html        2384 nodos
index.html           948 nodos        projects.html        231 nodos
protoboard.html     1276 nodos        login.html           206 nodos
protoboard3d.html    383 nodos        privacidad.html      195 nodos
simulador.html       464 nodos        condiciones.html     191 nodos
                                      start.html           507 nodos

PÁGINAS: 11/11 en verde · 0 errores de consola · 0 peticiones 404
```

Se escuchan `console.error`, excepciones no capturadas, peticiones fallidas y
respuestas con código ≥ 400. **Cero de las cuatro cosas en las once páginas.**

### 2.5 · El paquete de publicación

```
ficheros publicados     226
idénticos a la fuente   224
ofuscados a propósito     1  (translator.js)
sellados por el build     1  (sw.js: la VERSION la deriva el build del contenido)
páginas comprobadas      11
DIST: 0 fallos · el paquete es el árbol
```

`dist/` no tiene ni un fichero que ya no exista en el árbol, y las 11 páginas
están todas.

## 3 · Los tres entornos, función por función

| Entorno | Función | Qué la verifica |
| --- | --- | --- |
| **Traductor** | Traducir esquemático → placa 2D y 3D | `translator`, `translator-v10` (4 circuitos, cada uno comprobado dos veces: por el traductor y por un verificador físico independiente), sonda `t-translator-v10` |
| | Reparto en varias placas | `multiboard` (5) |
| | Revisión de diseño (ERC): 15 reglas, cada una con un caso que la dispara y otro que no | `design` (39) |
| | Lista de materiales, CSV genérico y de montaje | `design` (39) |
| | Hoja de proyecto, tabla de patas, pasos | `guide` |
| | Exportar SPICE, KiCad, PDF, PNG, SVG | `export`, sondas `t-file` |
| | Guardar, abrir, recuperar | `modules`, `t-sync` |
| | Ruteo «más fácil» con worker | `multiboard`, `t-easiest` |
| | Bus de cables, cable por superficie, vía | `bus`, `cable-surface`, `wire-via` |
| | Girar, mover, duplicar, borrar | `rotate`, `t-edit2d` |
| | Plantillas y ejemplos | `templates`, `t-templates` |
| | Arduino Uno como pieza de la placa | `table-to-board`, `bridge` |
| **Simulador** | Punto de trabajo en continua (MNA + Newton) | `sim`, `transient` |
| | Transitorio con modelos compañeros | `transient` (13) |
| | Osciloscopio de dos canales | `scope`, `t-scope` |
| | Generador de funciones y multímetro | `t-audit-features`, `t-gizmo` |
| | Guardado del circuito | `sim-store` (12), `t-sim-store` |
| | Código de colores, formato de lectura | `sim`, `plotter` |
| **Digitales** | Tabla de verdad ⇄ expresión ⇄ circuito | `truth-e2e`, `vectors`, `t-both-ways` |
| | Minimización exacta (Quine–McCluskey + Petrick) | `logic-proof` (todas las funciones de 4 variables) |
| | Las 119 piezas del catálogo | `catalog-chips` (29), `catalog-all` (9), y las **119 colocadas y simuladas** de §2.1 |
| | Patillaje contra hoja de datos | `datasheet` (18), `symbology` (5), `parity` |
| | Comportamiento por familia (JK, contadores, registros, 74181…) | `catalog-chips` (29), `ttl-extra` (34), `lib` |
| | Placa 2D y 3D, mismo montaje | `lab`, `board-views`, `t-3d-parity`, `t-mount-2d`, `t-mount-3d` |
| | Osciloscopio y audio | `scope`, `t-scope`, `t-mute-parts` |
| | Importar `.circ` | `circ-import` (19), `t-circ` |
| | Exportar VHDL | `vhdl` (14) |
| | Arduino: compilador, runtime, IDE, plotter | `arduino` (27), `plotter` (5), `t-arduino` |
| | Bloques (Blockly) | `blocks`, `t-blocks` |
| | Menús completos | `menu-tree` (17), `t-menu-all`, y las **58 entradas** de §2.2 |
| **Transversal** | Traducción a inglés y japonés | `i18n`, `design-i18n` (7), y las **1870 claves** de §2.3 |
| | Cuenta y nube | `auth-session` (15), `account-data` (17), `cloud` (21), `thumb` (10) |
| | Asistente | `bot` (69), `bot-eval` (8), `t-bot` |

## 4 · Cómo se reproduce

```bash
node tools/test.js                       # 71 suites, ~13 min
node tools/test.js --fast                # 69 suites, ~75 s
node tools/run-probes.cjs                # 64 sondas de Chrome, ~19 min
node tools/run-probes.cjs --dist         # + 2 sondas contra dist/

node tools/audit-integrity.cjs           # capas 1, 2 y 3 de §1
node tools/audit-catalog.cjs             # catálogo, menús e idiomas (§2.1–2.3)
node tools/audit-pages.cjs               # las 11 páginas en Chrome (§2.4)
node tools/audit-dist.cjs                # el paquete contra el árbol (§2.5)
```

Las cuatro auditorías son nuevas de esta pasada y devuelven 1 si algo falla, así
que sirven en CI tal cual. `audit-pages.cjs` arranca su propio servidor en el
3210 y lo apaga al terminar; no hace falta tener nada levantado.

## 5 · Los hallazgos

### 5.1 · Cinco módulos que no los carga ninguna página (dos islas)

| Módulo | Líneas | Quién lo importa |
| --- | --- | --- |
| `js/digital/netlist.js` | 232 | `translate.js` |
| `js/digital/translate.js` | 148 | nadie (sólo `tests/analyze.test.js`) |
| `js/digital/sim.js` | 73 | `translate.js`, `tests/digital.test.js` |
| `js/digital/schematic.js` | 260 | nadie |
| `js/analog/convert.js` | 260 | nadie (sólo `tests/analog-convert.test.js`) |

Las cuatro primeras forman una **isla cerrada de 713 líneas**: `translate.js`
importa a `netlist.js` y a `sim.js`, y a `translate.js` no lo importa nadie del
programa. El entorno digital que se ejecuta hoy usa `circuit.js` (la red),
`schematic-editor.js` (el dibujo) y `lab/engine.js` (la simulación) en su lugar.

La quinta es otra isla de una pieza: `convert.js` traduce el circuito del
Simulador al netlist del Traductor y vuelta (plan 07 · E-03), está probado en
`tests/analog-convert.test.js` y todavía **no lo llama ninguna página** — le
falta el botón que lo use, que es trabajo de interfaz, no de este módulo.

No están rotos: sus suites pasan. Pero **no forman parte de ningún entorno**, y
por eso no los he tocado: borrarlos es una decisión de producto (se irían también
`tests/analyze.test.js`, `tests/analog-convert.test.js` y parte de
`tests/digital.test.js`, y con ellos cobertura). Queda anotado para que lo
decidas tú.

### 5.2 · La sonda `t-account` fallaba por un aviso del navegador — corregido

En tres tandas completas seguidas, `t-account` daba 34 ok y 1 mal. El fallo era
siempre el mismo y la salida del lanzador lo escondía (sólo enseña las diez
últimas líneas). Con `-v` y un bucle de repetición salió a la primera:

```
FALLA sin errores de consola  · Transition was aborted because of invalid
state. ViewTransition opt-in disabled
```

**No era un fallo de la aplicación.** `css/theme.css` activa
`@view-transition{navigation:auto}` —las páginas se encadenan con una animación
de verdad, es una función— y Chrome emite ese aviso cuando una navegación pilla
a la anterior a medias. La sonda encadena once páginas en un contexto, así que de
vez en cuando lo provocaba, y como el `pageerror` se contaba como error de
consola, saltaba la comprobación.

Arreglado filtrando **ese mensaje exacto**. Al principio se hizo con un regex
suelto dentro de `t-account.cjs`; al cerrar los planes 05–09 el mismo aviso
apareció en `t-empty.cjs` (encadena tres páginas), así que ahora hay un solo
sitio: `tools/probe-noise.cjs` (`esRuidoDeNavegacion`), que exige las **dos**
frases del mensaje y lo comparten `t-account`, `t-bot`, `t-translator-v10` y
`t-empty`. No se filtra «cualquier cosa con Transition»: si la aplicación
lanzara una excepción de verdad, seguiría contando.

De paso se quitaron dos esperas fijas de la misma sonda (900 ms antes de mirar
el engranaje, 200 ms antes de medir el ancho a 360 px) y se cambiaron por
esperas al elemento y sondeo del reflujo. Eran la misma clase de fragilidad,
aunque no fueran la causa de este rojo.

**Antes del arreglo: 1 fallo de cada 7 vueltas. Después: 0 de 12.**

## 6 · Veredicto

El programa está entero y funciona: **0 fallos** en las seis capas, los tres
entornos hacen lo que prometen y las once páginas cargan limpias. Lo único que
queda fuera son las dos islas de §5.1, que no son un fallo sino código que
todavía no llama ninguna página. Y la última roja que quedaba en las sondas era
un reloj de la propia sonda, ya corregido (§5.2).

## 7 · Con esto, la beta queda declarada

La verificación no es un trámite aparte: es lo que convierte «creo que
funciona» en **`1.0.0-beta.3` (26 de octubre de 2026)**. A partir de aquí, la
regla es la de siempre — si se toca código, se vuelven a pasar los cuatro
auditores y `tools/test.js` antes de decir que está bien; si sale un rojo, se
arregla o se escribe aquí por qué no.

Lo que esta beta **no** incluye, y está en `docs/PROYECTO.md` §8: el 7477 (no
hay con qué comprobarlo), las cuentas del dueño (`js/auth/config.js` vacío no
descarga nada), el remoto de git y las islas de §5.1, que siguen ahí porque
borrarlas cambia el recuento de pruebas y es decisión del dueño.

## 8 · La pasada del cierre (26 oct, tarde)

Después de esta verificación se cerraron los planes 05–09. Lo que cambió, y
cómo se comprobó:

| Cambio | Qué arregla | Cómo queda comprobado |
| --- | --- | --- |
| Reto del multiplexor corregido | La tabla decía lo contrario que su propio enunciado (copiaba B con S=0) | `challenge.test.js` recalcula ahora las 10 tablas con una definición por reto, sin copiar la tabla del JSON (12 ok) |
| «Sólo conexiones» (C-08) | Ver el cableado sin la placa de fondo: una red, un color, con sus patas | `net-view.test.js` (7) + sonda `t-netview` (12): placa oculta, 0 puentes a la vista, un radio por pata, y vuelta a la vista normal |
| Compartir por enlace pregunta antes | Abrir un enlace pisaba el proyecto guardado sin avisar | `share-url.test.js` (11): cancelar no toca `localStorage`, aceptar sí, y sin nada guardado no pregunta; sonda `t-share` (8) con un tercer contexto |
| La `VERSION` del worker la pone el build | Un `sw.js` con la versión a mano dejaba a los clientes con el código viejo | `pwa.test.js` (8) + `tools/sw-version.cjs`: hash del contenido publicado; `audit-dist` lo tolera y lo cuenta como «sellado» |
| Lista de la compra en pesos y en euros | Estaba clavada en euros y en tiendas de España | `shopping.test.js` (8): pesos colombianos por defecto, cambio de moneda guardado, URL de MercadoLibre sin `%20` |
| `privacidad.html` traducida | El párrafo de medición se quedaba en español | `t-i18n-scan`: **0 textos sin traducir** en las 11 páginas |
| Capturas de las sondas a `shots/` | Las sondas dejaban PNG sueltos en la raíz del árbol | `t-3d`, `t-bus`, `t-netview` escriben en `shots/`; la raíz queda limpia |

Recuento final de esta pasada, con los cuatro auditores y las dos tandas
completas: **71/71 suites · 1603 comprobaciones · 0 fallos**,
**64/64 sondas**, **11/11 páginas**, **`dist/` 226 ficheros · 0 fallos** y
**16/16 capturas visuales** idénticas a la referencia.

## 9 · El traductor de esquemático, pieza por pieza (26 oct, noche)

Encargo del dueño: que el traductor esté bien **hasta el último detalle**
—cada componente, cada botón, los modelos 2D y 3D y el algoritmo—, sin
tocar la interfaz mientras Claude Code trabaja en ella (§6 de
`planes/COORDINACION.md`).

Hasta hoy, las suites probaban circuitos de verdad (el LED, el divisor, el
medidor de desfase, el amplificador) y las sondas usaban uno o dos
montajes. **Ninguna recorría el catálogo entero.** Un tipo podía traducirse
mal, o traducirse bien y no dibujarse en 2D, y nadie se enteraba hasta que
un usuario lo dibujaba. Eso es lo que se cerró.

### 9.1 · Los 33 tipos, uno por uno

`tests/translator-coverage.test.js` (9 comprobaciones) coge **cada tipo
declarado en `COMPONENT_SPECS`** —33 tipos, 142 patas, 5 fuentes—, le
monta un circuito mínimo válido y exige que se coloque, que **cada pata**
acabe en su hueco con su red y que `verify()` no encuentre nada. Además:

| Comprobación | Resultado |
| --- | --- |
| Cada tipo se traduce, se coloca y pasa la verificación física | 33/33 |
| Un DIP a medio cablear reserva su huella entera (8 patas, 4 columnas × 2 filas) | ok |
| Una pieza sin cablear se coloca igual y no ensucia `verify()` | ok |
| Los 33 tipos caben juntos en una placa Grande, sin problemas | ok |
| Lo que se puede dibujar en el plano es lo que se puede montar (`DEFS` ↔ motor) | ok |
| Cada pata que dibuja el plano existe en la tabla del motor | ok |

Los netlists de prueba se escriben **como los escribe el editor** (todas
las patas del símbolo, `null` en las sueltas). Un netlist que omita las
patas sin conectar da falsos positivos: el motor parecía colocar 5 patas
de un DIP-8 cuando coloca las 8.

### 9.2 · ¿El algoritmo es bueno, o sólo correcto?

`tests/translator-quality.test.js` (10 comprobaciones) traduce el mismo
circuito con cuatro ajustes y mide cable y puentes. **El largo sólo se
compara dentro del mismo ruteo**: el geométrico mide distancia real y el
de rejilla cuenta pasos, así que sus cifras no son comparables entre sí.

| Circuito | Piezas | Base | Optimizado | Geom. | Optimizado + geom. | Puentes |
| --- | --- | --- | --- | --- | --- | --- |
| led | 3/3 | 9 | 9 | 9 | 9 | 1 |
| divider | 3/3 | 21 | 19 | 47 | 31 | 3 |
| phaseMeter | 42/42 | 468 | 466 | 696 | 656 | 55 |
| esquema1 | 12/12 | 44 | 39 | 92 | 57 | 11 |
| interruptor | 5/5 | 31 | 17 | 51 | 17 | 5 |
| display | 3/3 | 13 | 13 | 41 | 41 | 4 |
| puente | 5/5 | 19 | 18 | 28 | 23 | 6 |

- El optimizador **no empeora ningún circuito** en ninguno de los dos
  ruteos, y gasta menos en **5 de 7** (empata en los dos más pequeños).
- El mismo circuito da **siempre el mismo montaje** (semilla fija): sin
  eso, el 2D y el 3D no coincidirían ni una captura valdría dos veces.

### 9.3 · Los modelos 2D y 3D

`tools/t-models-all.cjs` monta los 27 tipos no-fuente a la vez y mira las
dos vistas:

- **2D**: 27/27 con cuerpo dibujado (nodos y caja con área), sin avisos de
  montaje; la placa se auto-ajusta a 100 columnas para que quepan las 57
  piezas.
- **3D**: 27/27 montados en cuatro tandas — todas las patas que declara el
  motor con su hueco y al menos una malla dentro del grupo. El Arduino va
  aparte porque es un módulo sobre sus propios terminales, no una pieza
  clavada en los huecos.
- **28 tipos** tienen preferencia de montaje propia (`stretch`, `flex`,
  `tilt`, `fixed`); **ninguno** cae en la de por defecto.

### 9.4 · Cada botón

| Sonda | Qué cubre | Resultado |
| --- | --- | --- |
| `t-buttons` | Portada, editor, las dos placas, simulador, entrada y proyectos | **78 vivos · 0 sin efecto · 0 errores** |
| `t-buttons-digital` | El entorno digital entero | **44 · 0 · 0** |
| `t-gear` | La tuerca (temas, idiomas, color propio, guía, asistente) y los desplegables de tamaño y módulos | **index 4/4 · protoboard 6/6** |
| `t-empty` | Las cuatro salidas de la tarjeta del editor vacío | **12/12** |

La primera pasada marcaba 23 botones «sin efecto». Ninguno estaba muerto:
todos viven en paneles que nacen cerrados. `t-buttons` ya no los toca y
`t-gear` los abre y los prueba con su estado correcto. Las cuatro trampas
que hubo que enseñar a las sondas están en `planes/COORDINACION.md` §8.1.

### 9.5 · Lo que queda abierto

- **`dist/` está atrasado a propósito**: la interfaz está a medias en la
  otra mano (§6.3 de `planes/COORDINACION.md`). `audit-dist` lo dice con
  nombres y apellidos —las 11 páginas, los 13 CSS, `js/theme.js`,
  `js/i18n*.js`, `js/home-hero.js`, `js/sim/app.js`— y se regenera cuando el
  árbol esté terminado.
- Un `THREE.WebGLProgram: Shader Error` que salió **una vez** en una tanda
  de 3D y no se repitió ni en esa tanda ni cargando esos cuatro
  componentes solos. Anotado en §8.2 de `planes/COORDINACION.md`.

### 9.6 · Recuento de la pasada

**73/73 suites · 1613 comprobaciones · 0 fallos · 571 s** (las dos lentas:
`modules` 414,7 s y `multiboard` 85,4 s); `--fast` **71 · 1605 · 58 s**.
Auditores: integridad **0 fallos**, catálogo **0 fallos** (119 piezas, 58
menús, **1977 claves** en inglés y japonés), páginas **11/11**. Sondas de
esta pasada: `t-buttons` **78 · 0 · 0**, `t-buttons-digital` **44 · 0 · 0**,
`t-gear` **10/10**, `t-empty` **12/12**, `t-models-all` **27/27 en las dos
vistas**. `audit-dist` en rojo **sólo** por el `dist/` atrasado.

