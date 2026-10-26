# Auditoría del entorno digital — 21 oct 2026

Revisión de las diez ausencias señaladas, comprobadas **en el código** y no de
oídas, más la pregunta de fondo: ¿está de verdad todo lo de Logisim y del
constructor digital implementado? Todas las cifras de este documento salen de
ejecutar el código o de leer la línea que se cita.

---

## 1. Veredicto de las diez

| # | Lo que se decía | Veredicto | Dónde se ve |
| --- | --- | --- | --- |
| 1 | No hay deshacer ni rehacer | **Cierto** | `js/digital/` no tiene ni una llamada. El traductor sí: `js/editor/history.js`, `actions.js:95` (`undo`), `actions.js:101` (`redo`), botón `#btnRedo` |
| 2 | La placa no dice el nivel de las patas ni resalta la red | **Cierto** | `view2d.js:56` recibe `values` y `netColors` y **no usa ninguno de los dos** en todo el cuerpo (56-126) |
| 3 | No hay copiar, pegar ni duplicar | **Cierto** | Cero apariciones. Tampoco hay multiselección: el editor sólo escucha `Delete`, `Backspace` y `Escape` (`schematic-editor.js:562-564`) |
| 4 | No se puede rotar un integrado | **Cierto** | Cero `rotate`/`flip`/`mirror` en `js/digital/`. El traductor sí: `js/editor/actions.js:154`, tecla `R` |
| 5 | Sólo se exporta JSON | **Cierto** | Único `download` del entorno: `app.js:1620`, `circuito-digital.json`. No hay `toDataURL`, `toBlob` ni `csv` en todo `js/` |
| 6 | 105 piezas en un `<select>` sin filtro | **Cierto** | `app.js:1732-1736`: un `<option>` por pieza, plano, sin `optgroup` ni caja de búsqueda. `LAB_CHIPS` = **105** en ejecución |
| 7 | El osciloscopio es una pieza muda | **Cierto, y hay tres mudas más** | `lib.js:1152-1162`: `eval: () => []`, sin `init`/`next`, y `libMarkup` no tiene rama de dibujo para él |
| 8 | Sin internet el 3D muere | **Cierto** | `digital.html:27-28`, `protoboard3d.html:36-37`, `simulador.html:28-29` → `cdn.jsdelivr.net` |
| 9 | La tabla se queda en 6 variables y 4 salidas | **Cierto** | `table.js:28-29`; además `qm.js:33` y `translate.js:23` topan también la minimización y la importación |
| 10 | No hay subcircuitos | **Cierto en el efecto, falso en la letra** | El substrato **está entero**; lo que falta es la puerta de entrada (§3) |

Las únicas apariciones de las palabras prohibidas son texto, no función:
`app.js:1051` («Vuelve a la traducción para rehacerlo»), `board.js:478`
(«deshacer el camino») y `catalog.js:99` («copiarlos a mano»).

---

## 2. Las cinco que duelen a diario, con la evidencia exacta

### 2.1 Deshacer (nº 1)

No existe, y es la ausencia más grave porque **todas las mutaciones pasan por
sitios distintos**: el editor del plano (`schematic-editor.js`), la placa 2D
(`app.js:1277` y siguientes), los parámetros del panel, la tabla y los cuatro
botones de archivo. No hay un `commit()` único donde engancharse.

Lo bueno: la instantánea ya está escrita. `digitalSnapshot()` (`app.js:1589`)
devuelve `{table, circuit:{custom, comps, wires}, lab:{custom, comps, wires,
counters, seq}}`, que es exactamente el estado que hay que apilar. Y
`js/editor/history.js` ya tiene el patrón bueno del traductor: **guardar el
«antes»** de cada paso, no el «después».

### 2.2 Nivel lógico y resaltado de red (nº 2)

Es la más barata de las cinco y la que más se nota al depurar. Todo está
calculado y nada se pinta:

- `drawChip(chip, values, netColors, selected)` — `view2d.js:56`. El cuerpo
  dibuja cuerpo, muesca, patas, números, nombre y zonas sensibles. Ni una
  lectura de `values`. Los cables sí se encienden (`view2d.js:417`:
  `const on = val(w.net)`), y por eso la placa parece medio viva.
- `comp.pinNet[pata] = red` y `comp.pinSide[pata] = 'in'|'out'` se rellenan en
  `engine.js:765-772`, recorriendo `board.points` (el mapa **red → lista de
  puntos**, que es justo el índice inverso que pide el resaltado).
- El panel lateral sí enseña las patas del integrado seleccionado
  (`app.js:880-905`), y el 3D sólo enciende cables, interruptores y LEDs
  (`view3d.js:579, 640, 646`).
- Los agujeros no se pueden ni tocar: `css/digital.css:476`
  `.d2-hole{pointer-events:none}` y no llevan `data-net`.

Coste real: poner `data-net` en cada agujero, quitar `pointer-events:none`,
pintar el estado de cada pata dentro de `drawChip` (una línea por pata) y, al
pulsar, iluminar los agujeros de `board.points.get(net)`. Horas, no días.

### 2.3 Copiar, pegar, duplicar (nº 3)

Cero. Y sin multiselección, «copiar» sólo puede copiar una pieza. La versión
útil son dos cosas: `Ctrl+D` sobre la pieza seleccionada (duplicar con
desplazamiento) y después selección por lazo + `Ctrl+C`/`Ctrl+V`. La segunda
mitad es la cara, porque hay que tocar el editor de selección, que hoy es de
una sola pieza (`S.selComp`, `S.selChip`, `S.selWire`).

### 2.4 Rotar (nº 4)

Cero apariciones, y ojo: **no es rotar el dibujo**. El modelo asume que todo
DIP va vertical en dos filas:

- `pinHole(chip, pin)` (`board.js:288`) deriva la fila de `pin <= pins/2`;
- `chipCols(chip)` (`board.js:247`) mide el ancho **en columnas**;
- `placeChips()` (`board.js:265`) reserva ese ancho con un cursor;
- `bandsOf(chips)` (`board.js:259`) cuenta matrices por dónde cayó cada pieza.

Girar 90° obliga a añadir `orient` al integrado y a que esos cuatro respeten
el giro, más los tres dibujos (2D, 3D y el símbolo del plano). Es la más cara
de las cinco, no la más barata. Además el ahorro que se busca —6 bandas de 7
DIP-14— ya está mitigado porque el ancho real no es 7 para todos: ocho piezas
son DIP-20 y el 74181 es DIP-24 (`chipCols`, `docs/PROYECTO.md`).

### 2.5 Osciloscopio (nº 7)

```js
oscilloscope: {                       // lib.js:1152
  params: [{ key:'nIns', ... def:4 }, { key:'bits', ... def:8 }],
  pins: c => pinsOfWidth('E', c.nIns, c.bits),
  eval: () => []                      // ← ni estado, ni traza, ni dibujo
}
```

En el plano se dibuja como caja genérica: `libMarkup` sólo tiene indicador
propio para `led`, `ledbar`, `sevenseg`, `hexdigit`, `probe` y `rgbled`
(`schematic-editor.js:180-194`), y **las entradas no muestran su valor**, sólo
las salidas (`:169-175`). Como el osciloscopio es todo entradas, no enseña ni
un número. Baja a la placa como módulo (no está en `PLANO_ONLY`,
`engine.js:78`) y allí es otra caja.

**Hallazgo añadido**: el mismo patrón afecta a tres piezas más. Contadas por
código (sin salidas y sin rama de dibujo): `buzzer`, `oscilloscope`, `matrix`
y `twopinled`. `donotconnect` y `sub` son falsos positivos del conteo, y `ttl`
dibuja sus patas del catálogo. Y el zumbador no suena: **no hay un solo
`AudioContext` en todo `js/`**.

---

## 3. El nº 10 no es lo que parece: está construido y desconectado

El usuario dice «es un proyecto, no una tarde». Es verdad para la jerarquía de
hojas anidadas. Pero la versión plana —guardar una hoja y colocarla como
pieza— **ya está escrita entera**:

| Pieza del rompecabezas | Dónde |
| --- | --- |
| La pieza de biblioteca | `lib.js:1024` (`sub`, con `pins: c => c.pins`) |
| Instanciar copiando la definición | `circuit.js:237` (`addSub`, «cada instancia tiene su propia memoria») |
| Evaluar la instancia | `circuit.js:442` (`evalSubComp` → `evaluate(comp.sub, …)`) |
| Armarla desde la paleta | `app.js:1891-1894` (`editor.arm({kind:'sub', def})`) |
| Colocarla en el lienzo | `schematic-editor.js:393-394` (`addSub`) |
| El grupo en la paleta | `app.js:687-697`, sólo si `S.subs` tiene claves |

Falta **una sola cosa**: nadie escribe en `S.subs`. En todo el repo aparece en
tres sitios —la declaración (`app.js:105`), el pintado de la paleta
(`app.js:689`) y la lectura al pulsar (`app.js:1894`)— y **ninguno lo llena**.
Tampoco viaja en el guardado: `digitalSnapshot()` (`app.js:1589`) no lo
incluye. Consecuencia: el grupo «Subcircuitos» no se pinta nunca, el botón no
existe y las seis piezas de arriba son código inalcanzable.

Por eso el primer escalón de la jerarquía no es un proyecto: es un botón
«Guardar selección como subcircuito» que rellene `S.subs`, más una clave `subs`
en la instantánea. Lo que sí es un proyecto es el árbol de hojas dentro de
hojas.

---

## 4. ¿Está todo lo de Logisim? Verificado, no creído

### 4.1 La biblioteca «Builtin»: completa

`js/digital/lib.js` declara **88 piezas**. Comprobado con un script, no a ojo:
**todas tienen `eval` o `next`**, salvo dos que están resueltas fuera del
catálogo —`tunnel` (unión por etiqueta, en `circuit.js`) y `sub` (recursión,
`circuit.js:442`)—. Están las once familias: cableado, compuertas, plexores,
aritmética, memoria, E/S, PLA, TTL, coma flotante y los modelos de TTY,
terminal, teclado, matriz, joystick, 555 y generador.

### 4.2 Los integrados: 105, todos con lógica

`LAB_CHIPS` tiene **105** entradas en ejecución (44 + 44 + 16 + la PLA).
Ninguna está vacía: 53 usan `eval(v, s, ctx)` y **52 secuenciales usan
`outputs(v, st)` + `update`** (por eso un `grep eval` a ciegas da la impresión
falsa de que faltan 52). Cero piezas sin lógica.

### 4.3 Lo que queda fuera, y está escrito que queda fuera

Los doce de `PENDIENTES` en `tests/parity.test.js` (74123 por RC; 74173,
74182, 74299, 74381, 744060, 7443, 7444, 74670 por pinout contradictorio en el
descompilado; 7458, 7464, 7487 por el desfase de un índice en Logisim). Y lo
estructural: `.circ`, tercer estado real, simulación por eventos, FPGA/VHDL,
E/S reales de teclado y vídeo.

### 4.4 Las pruebas, hoy

Once suites en verde, 196 comprobaciones:

```
lib 25 · digital 27 · lab 23 · parity 14 · catalog-chips 37 · i18n 6
chip-symbols 19 · bridge 14 · rows 6 · clock 5 · analyze 20
```

### 4.5 Donde el documento miente

`docs/LOGISIM.md` se presenta como «cada “sí” tiene su prueba». Tres “sí” no
la tienen:

| Línea | Dice | Realidad |
| --- | --- | --- |
| `:123` | «el osciloscopio guarda la traza de la red que se le conecta» | `eval: () => []`, sin estado, sin ventana |
| `:123` | «el zumbador suena con su entrada» | no hay `AudioContext` en `js/` |
| `:190-194` y `§5.2` | «Subcircuitos: sí, pero planos» | no hay forma de crear uno (§3) |
| `:118` | la matriz «se refresca por flanco» | el estado es real (`lib.js:1178-1185`) pero no se dibuja: modelo sin ventana |

Y la deuda que el usuario daba por falsa, **es falsa y ya está corregida**:
`docs/PROYECTO.md` §8 lo dice bien. Verificado en código:
`digitalSnapshot()` guarda `circuit.custom` + comps + cables (`app.js:1598-1603`)
y `applySnapshot()` los remonta (`app.js:1665-1670`); lo mismo con
`lab.custom`. El comentario de la memoria del proyecto («el archivo no lleva el
esquemático a mano») era el que estaba viejo.

---

## 5. Huecos del constructor que no estaban en la lista

Verificados por ausencia de código, no por intuición:

- **Sin multiselección ni lazo.** Una pieza, un cable o un integrado a la vez.
- **Sin etiquetas de texto libres** (Logisim tiene la herramienta de texto). El
  plano sólo pinta el arte del símbolo; no hay forma de anotar «reloj de 1 Hz».
- **Sin voltear ni espejar** (`Flip Horizontal/Vertical` de Logisim).
- **Sin distribuir cableado** ni auto-routing.
- **La tabla**: el tope de 6 variables y 4 salidas no es sólo de la rejilla —
  `qm.js:33` y `translate.js:23` lo repiten, y `MAX_PETRICK = 4000` puede
  quedarse corto con 8 variables. Subirlo no es cambiar una constante.
- **Exportar**: sólo JSON. El traductor tiene `export-project.js`, `pdf.js` y
  `svg-image.js`; hay patrón que copiar, no hay que inventarlo.
- **El portapapeles del sistema** sólo se usa en el traductor
  (`js/editor/panel.js:124`).

---

## 6. Orden recomendado (y por qué cambio el del usuario)

El usuario propone `1 → 2 → 3 → 4 → 7`. Estoy de acuerdo en el conjunto, no en
el orden: **el 2 va primero** porque es el más barato y el que más se usa al
depurar, y el 4 va último porque es el más caro de los cinco, no el cuarto.

| Orden | Qué | Coste | Por qué |
| --- | --- | --- | --- |
| **1.º** | Nivel en las patas + resaltado de red (nº 2) | Bajo | `values` ya llega a `drawChip`, `pinNet`/`board.points` ya existen, los agujeros ya se pintan. Sólo falta `data-net`, quitar `pointer-events:none` y colorear |
| **2.º** | Deshacer / rehacer (nº 1) | Medio | Hay que enganchar ~15 puntos de mutación, pero `digitalSnapshot()` y el patrón de `js/editor/history.js` ya están |
| **3.º** | Osciloscopio (nº 7) | Bajo-medio | Traza muestreada en cada **Paso** (no en tiempo real, que el motor no lo da): estado `init`/`next` + una ventana en el panel |
| **4.º** | Duplicar, y después copiar/pegar (nº 3) | Medio-bajo / medio | `Ctrl+D` sobre lo seleccionado es una tarde; el pegar múltiple pide antes multiselección |
| **5.º** | Rotar DIP (nº 4) | Alto | Toca modelo, `pinHole`, `chipCols`, `placeChips`, `bandsOf` y tres dibujos |
| Después | Exportar PNG/SVG/CSV (nº 5), buscador con filtro (nº 6), three.js local (nº 8) | Bajo cada uno | Independientes entre sí |
| Aparte | Tabla a 8 variables (nº 9) | Medio | Revisar Petrick y la rejilla a la vez |
| Aparte | Subcircuitos (nº 10) | **Bajo** el primer escalón, alto el árbol | Ver §3: el substrato está hecho |

Dos avisos de mantenimiento para cuando se toque esto:

1. Cualquier texto nuevo necesita su clave en `DICT.en` (`js/i18n.js`), o se
   queda en español sin avisar (`tests/i18n.test.js` lo vigila).
2. El resaltado de red del 2D y el del 3D tienen que compartir el mismo
   `S.selNet` si se quiere que la selección viaje de una vista a otra, como ya
   pasa con `S.selChip` y `S.selWire`.
