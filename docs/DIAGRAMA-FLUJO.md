# breadwire — diagrama de flujo completo

Documento de referencia del programa **completo**: las siete páginas, el editor de
esquemático, el motor de traducción (colocación, ruteo y verificación), las dos
vistas de montaje, la guía, el **simulador de circuitos (beta)**, el **entorno de
electrónica digital (beta)**, la capa compartida (tema, idioma, cabecera, bloqueo,
ayuda) y el despliegue.

- Generado a partir del código de este repositorio (octubre de 2026). Los nombres
  de funciones y módulos son los reales; si mueves un embudo (por ejemplo
  `commit()` o `translateCircuit()`), actualiza el diagrama correspondiente.
- Los diagramas son **Mermaid**: GitHub los pinta al abrir este archivo. Para verlo
  en local hay una página visor en `docs/diagrama-flujo.html`, que se sirve por
  HTTP (este proyecto nunca se abre con `file://`).
- Leyenda de colores usada en los diagramas:

| Color | Significa |
| --- | --- |
| Azul | Página, DOM o interacción de usuario |
| Morado | Módulo compartido por varias páginas |
| Naranja | Motor / algoritmo (translator.js y compañía) |
| Verde | Datos (`localStorage`, JSON de exportación) |
| Rojo suave | Aviso, bloqueo o diagnóstico |

---

## 1. Mapa completo del programa

```mermaid
flowchart TB
  classDef page fill:#e8f4ff,stroke:#3b82f6,color:#0b2545;
  classDef share fill:#f3ecff,stroke:#8a63d2,color:#2a1a4a;
  classDef core fill:#fff4e5,stroke:#d9892b,color:#3a2408;
  classDef data fill:#e9f9ee,stroke:#3fa860,color:#0d2f1a;
  classDef dep fill:#eef1f5,stroke:#8a93a3,color:#1d2330;

  subgraph PUB["Publicación"]
    VJ["vercel.json: / redirige a /home.html"]:::dep
    ST["start.html: puerta de entrada (entryHtml) que redirige a home.html"]:::dep
  end

  subgraph PAGES["Cuatro páginas estáticas — sin backend, sin empaquetador, sin build"]
    H["home.html — Portada<br/>logo · Let's build · modales About e Info · tuerca"]:::page
    E["index.html — Editor de esquemático<br/>js/editor/*"]:::page
    B2["protoboard.html — Montaje 2D<br/>js/protoboard/*"]:::page
    B3["protoboard3d.html — Montaje 3D (Three.js)<br/>todo el motor 3D vive en la propia página"]:::page
  end

  subgraph SHARED["Capa compartida por varias páginas"]
    TH["js/theme.js — 6 temas + acento + panel de la tuerca"]:::share
    I18["js/i18n.js + js/i18n-boot.js — diccionario ES/EN"]:::share
    HP["js/help.js — ayuda paso a paso en el panel"]:::share
    TU["js/tutorial.js — tutorial de bienvenida"]:::share
    LK["js/lock.js — «Fijar» compartido"]:::share
    DD["js/dropdown.js — menús desplegables comunes"]:::share
    IN["js/inspector.js — panel de detalles"]:::share
  end

  subgraph STORE["localStorage — el estado viaja entre pestañas"]
    KSC["wireboard.v1<br/>esquema: comps + wires + uid"]:::data
    KNL["wireboard.netlist.v1<br/>netlist ya analizado"]:::data
    KCFG["wireboard.boardConfig.v1<br/>tamaño · módulos · densidad · rieles"]:::data
    KMAS["+ theme · lang · locked · tutorial · inspector<br/>+ posiciones de fuentes y barras de estado"]:::data
  end

  TR["translator.js (script clásico: window.translateCircuit)<br/>clasificar redes · colocar · compactar · equilibrar ·<br/>optimizar · rutear · verificar · colorear"]:::core

  H -->|"«Let's build»"| E
  E --> B2
  E --> B3
  B2 --> E
  B3 --> E

  E -->|"save() en cada commit()"| KSC
  E --> KNL
  KSC -.->|"load() al arrancar"| E

  KNL -->|"getStoredNetlist()"| B2
  KNL -->|"getStoredNetlist()"| B3
  KCFG <-->|"loadBoardConfig / saveBoardConfig"| B2
  KCFG <-->|"loadBoardConfig / saveBoardConfig"| B3

  B2 -->|"translateCircuit(netlist, board, opts)"| TR
  B3 -->|"translateCircuit(netlist, board, opts)"| TR

  PAGES --- SHARED
  SHARED --- STORE
```

Notas del mapa:

- El editor es la única página que **escribe** el esquema y el netlist; las dos
  vistas de montaje solo los **leen**. Los colores de los cables y la traducción
  se calculan igual en 2D y en 3D para que ambas enseñen el mismo montaje.
- `translator.js` no es un módulo ES: es un script clásico que deja
  `window.translateCircuit`, `window.WIREBOARD_NET_ROLES`, `window.WIREBOARD_RES`,
  `window.WIREBOARD_CABLE_COLORS` y `window.WIREBOARD_LED_COLORS`.
- Los ajustes de la placa (tamaño, número de placas, densidad, rieles) viven en
  `wireboard.boardConfig.v1` y se sincronizan entre pestañas con eventos
  `storage` (ver §12).

---

## 2. Recorrido del usuario

```mermaid
flowchart LR
  classDef page fill:#e8f4ff,stroke:#3b82f6,color:#0b2545;
  classDef data fill:#e9f9ee,stroke:#3fa860,color:#0d2f1a;
  classDef ui fill:#f3ecff,stroke:#8a63d2,color:#2a1a4a;

  A["home.html<br/>Portada"]:::page
  B["index.html<br/>dibujar el esquema"]:::page
  C["protoboard.html<br/>montaje 2D"]:::page
  D["protoboard3d.html<br/>montaje 3D"]:::page
  LS[("localStorage")]:::data
  G["Guía de montaje<br/>paso a paso, con material"]:::ui

  A -->|"«Let's build»"| B
  B -->|"se guarda solo en cada cambio"| LS
  B -->|"barra: Protoboard"| C
  B -->|"barra: 3D"| D
  C <-->|"mismo netlist y misma traducción"| D
  LS -.->|"netlist al abrir"| C
  LS -.->|"netlist al abrir"| D
  C -->|"▶ Guía"| G
  D -->|"▶ Guía"| G
  G -->|"revela el material paso a paso"| C
  G -->|"revela el material paso a paso"| D
```

1. En la **portada** se elige idioma y tema (tuerca) y se entra al editor.
2. En el **esquema** se colocan componentes y se dibujan cables; cada cambio se
   analiza (netlist), se dibuja y se guarda.
3. En **Protoboard** o en **3D** se ve el montaje real (colocación y puentes).
   Ambas vistas leen el mismo netlist y llaman al mismo motor.
4. La **guía** reproduce el montaje por pasos, como se armaría en la mesa.

---

## 3. Arranque de las páginas

### 3.1 Editor (`index.html` → `js/editor/main.js`)

```mermaid
flowchart TD
  classDef core fill:#fff4e5,stroke:#d9892b,color:#3a2408;
  classDef ui fill:#e8f4ff,stroke:#3b82f6,color:#0b2545;
  classDef data fill:#e9f9ee,stroke:#3fa860,color:#0d2f1a;

  A["initI18n() — idioma guardado (wireboard.lang.v1)"]:::core
  B["initHelp('schematic') — registra la vista<br/>para el grupo de ayuda del panel"]:::core
  C["initTheme() — tema + panel de la tuerca<br/>(el orden importa: la ayuda necesita la vista)"]:::core
  D["initPanel() · initPersistence() · loadLocked()"]:::core
  E["initFileMenu() · initInteraction() · initViewport()<br/>initComponentSettings() · initPalette()"]:::core
  F["renderPalette() — paleta completa"]:::ui
  G["load() — restaura el esquema de wireboard.v1"]:::data
  H["initHistory() — foto inicial para Deshacer"]:::core
  I["refresh() — analyze + render + panel de detalles + pistas"]:::core
  J["save() — reescribe wireboard.v1 y el netlist"]:::data
  K["syncHistoryUI() — botones Deshacer/Rehacer"]:::ui
  L{"¿primera visita?"}:::ui
  M["maybeStartTutorial('schematic')"]:::ui
  N["Listo: el lienzo espera"]:::ui

  A --> B --> C --> D --> E --> F --> G --> H --> I --> J --> K --> L
  L -->|"sí"| M --> N
  L -->|"no"| N
```

### 3.2 Montaje 2D (`protoboard.html` → `js/protoboard/main.js`)

```mermaid
flowchart TD
  classDef core fill:#fff4e5,stroke:#d9892b,color:#3a2408;
  classDef ui fill:#e8f4ff,stroke:#3b82f6,color:#0b2545;

  A["initI18n()"]:::core
  B["initHelp('board') → initTheme()"]:::core
  C["initPersistence() · initNotices() · initViewport()"]:::core
  D["initPointerInteraction() · initAssemblyGuide()<br/>initControls() · initConfiguration()"]:::core
  E["loadBoardConfig() — tamaño, módulos, densidad, rieles"]:::core
  F{"autoFitBoard(): ¿no cabe el circuito guardado?"}:::core
  G["amplía el tablero a las columnas mínimas y reconstruye"]:::ui
  H["build() — primera pintura"]:::ui
  I["centerView() · updateZoomLabel()"]:::ui

  A --> B --> C --> D --> E --> F
  F -->|"sí"| G --> H
  F -->|"no"| H
  H --> I
```

### 3.3 Montaje 3D (`protoboard3d.html`, bloque «Arranque»)

```mermaid
flowchart TD
  classDef core fill:#fff4e5,stroke:#d9892b,color:#3a2408;
  classDef ui fill:#e8f4ff,stroke:#3b82f6,color:#0b2545;
  classDef warn fill:#ffeef0,stroke:#e05d6f,color:#4a1018;

  A["initI18n()"]:::core
  B["initHelp('board3d') → initTheme() → onThemeChange(applySceneTheme)"]:::core
  C{"¿cargó window.translateCircuit?"}:::core
  D["showToast: «No se pudo cargar translator.js»"]:::warn
  E["loadBoardConfig() · syncModulePicker3d()"]:::core
  F{"autoFitBoard3d()"}:::core
  G["amplía y avisa por toast"]:::ui
  H["resize() · rebuildAll() — escena completa"]:::core
  I["resetView() — cámara"]:::ui
  J["aviso si el circuito no cabe ni al tamaño máximo"]:::warn
  K["bucle de render: setAnimationLoop"]:::ui

  A --> B --> C
  C -->|"no"| D
  C -->|"sí"| E --> F
  F -->|"sí"| G --> H
  F -->|"no"| H
  H --> I --> J --> K
```

### 3.4 Portada (`home.html`)

```mermaid
flowchart TD
  classDef core fill:#fff4e5,stroke:#d9892b,color:#3a2408;
  classDef ui fill:#e8f4ff,stroke:#3b82f6,color:#0b2545;

  A["Script del head: aplica el tema guardado<br/>antes de pintar (evita el destello) + html.i18n-pending"]:::core
  B["initI18n() — traduce la portada"]:::core
  C["initTheme({ help: false }) — panel de la tuerca<br/>solo con «Tema» e «Idioma» (sin grupo de ayuda)"]:::core
  D["Script de página: menú lateral de «Let's build»,<br/>modales About (recorrido por pasos) e Info"]:::ui
  E["Enlaces a index.html / protoboard.html / protoboard3d.html"]:::ui
```

---

## 4. Editor de esquemático: el bucle de edición

### 4.1 De la entrada a la mutación

```mermaid
flowchart TD
  classDef core fill:#fff4e5,stroke:#d9892b,color:#3a2408;
  classDef ui fill:#e8f4ff,stroke:#3b82f6,color:#0b2545;
  classDef wall fill:#ffeef0,stroke:#e05d6f,color:#4a1018;

  IN["svg mousedown (js/editor/interaction.js)"]:::ui
  Q1{"¿state.zoomMode?"}:::core
  Q2["Lazo de zoom a zona: paintZoomRect()<br/>al soltar → zoomToViewRect()"]:::core
  Q3{"¿state.locked?"}:::core
  Q4["No edita: sale en silencio<br/>(la barra de estado ya lo explica; sin avisos en bucle)"]:::wall
  Q5{"¿state.sPanMode?<br/>botón central o derecho"}:::core
  Q6["Desplaza la vista"]:::ui
  Q7{"¿herramienta? state.tool"}:::core
  P1["Coloca: place(x, y)<br/>clampC + DEFS[tool] + nextRef + commit()"]:::core
  P2["Cable (wiring.js): clic en pin o punto, esquinas con clic,<br/>Espacio cambia la esquina, Esc cancela, clic final cierra"]:::core
  P3["Selecciona componente o cable;<br/>lazo en vacío = marquesina (componentes y cables)"]:::core
  P4["Arrastra: mueve componente, cable o extremo de cable"]:::core

  IN --> Q1
  Q1 -->|"sí"| Q2
  Q1 -->|"no"| Q3
  Q3 -->|"sí"| Q4
  Q3 -->|"no"| Q5
  Q5 -->|"sí"| Q6
  Q5 -->|"no"| Q7
  Q7 -->|"componente"| P1
  Q7 -->|"wire"| P2
  Q7 -->|"select"| P3
  P3 --> P4
```

Otras entradas que acaban en la misma mutación:

- Barra y paleta: `toggleTool(t)` — Seleccionar **siempre** enciende selección;
  Cable y componentes se apagan al repetirlos y vuelven a Seleccionar.
- Teclado: `V` / `W`, `Supr`, `Esc`, `R`, `+` / `-` (zoom de 10 en 10 puntos),
  `Ctrl+Z`, `Ctrl+Y` y `Ctrl+Mayús+Z`.
- Menú **Archivo** (`js/editor/file-menu.js`): ejemplos precargados (`miExample`,
  `miPhaseMeter`, `miDivider`), exportar (`miExport`, ver §14) e importar
  (`miImport`).
- Paneles de componente (`js/editor/component-settings.js`): valor de la
  resistencia por texto (`parseOhms` / `bandsForOhms`), color del LED, subtipo y
  patillaje del transistor; cambiar ahí también pasa por `commit()`.

Todas las acciones que modifican el esquema empiezan con `guardLocked()`
(`js/editor/actions.js`): si el circuito está **fijado**, avisan y no tocan nada.

### 4.2 Qué pasa en cada `commit()`

```mermaid
flowchart TB
  classDef core fill:#fff4e5,stroke:#d9892b,color:#3a2408;
  classDef data fill:#e9f9ee,stroke:#3fa860,color:#0d2f1a;
  classDef ui fill:#e8f4ff,stroke:#3b82f6,color:#0b2545;

  C["commit() — ÚNICO embudo de toda mutación del esquema"]:::core
  R["record() — history.js<br/>foto ANTERIOR (comps · wires · uid)<br/>descarta fotos idénticas · tope 120 pasos"]:::core
  RF["refresh()"]:::core
  AN["analyze() → state.A<br/>pines · redes · nodos · avisos"]:::core
  RC["renderCanvas() — orden de pintado:<br/>1 cuadrícula · 2 componentes<br/>3 CABLES (después, para que manden sobre las siluetas)<br/>4 pines · 5 nodos (los puntitos) · marquesina"]:::core
  RP["renderPanel() · updateHint()<br/>syncTransPanel · syncResPanel · syncLedPanel"]:::ui
  SV["save() → wireboard.v1 + wireboard.netlist.v1"]:::data
  SH["syncHistoryUI() — se apagan y encienden<br/>Deshacer / Rehacer (también con «Fijar» activo)"]:::ui

  C --> R --> RF
  RF --> AN --> RC --> RP
  RF --> SV --> SH
```

Detalles que no conviene perder de vista:

- `undo()` / `redo()` **también** pasan por `guardLocked()`: con el circuito
  fijado, volver atrás es cambiar la estructura.
- El historial no vive en `localStorage`: empieza limpio en cada carga.
- Si un clic no cambia nada (mover y devolver, un cable vacío), `record()` no
  apila nada y el historial no se ensucia.

---

## 5. Netlist: del dibujo a la conectividad (`js/editor/netlist.js`)

```mermaid
flowchart TB
  classDef core fill:#fff4e5,stroke:#d9892b,color:#3a2408;
  classDef data fill:#e9f9ee,stroke:#3fa860,color:#0d2f1a;
  classDef warn fill:#ffeef0,stroke:#e05d6f,color:#4a1018;

  subgraph A["analyze() — union-find por punto de la cuadrícula"]
    A1["Pines: worldPin(c, pd) por cada pata de cada componente"]:::core
    A2["Pares internos: DEFS[tipo].internalPairs"]:::core
    A3["Cada cable une todos sus vértices"]:::core
    A4["Extremos que mueren sobre la malla de otro cable (T)<br/>y pines que un cable toca por el medio"]:::core
    A5["Grupos por raíz: {pins, wires}"]:::core
    A6{"¿cuántos pines tiene el grupo?"}:::core
    A7["kind = net: id N1, N2… + color NET_COLORS + papel +V / masa / señal"]:::core
    A8["kind = stub (1 pin) o floating (0 pines)"]:::warn
    A9["junction: donde confluyen MÁS DE DOS cables<br/>(interior o 2+ extremos) — un nodo por punto, sin repetir"]:::core
    A10["dangling: extremo que no toca pin ni otra malla"]:::warn
    A11["Avisos: corto en la fuente, resistencia en corto, C=E en transistor,<br/>LED en directa/inversa, LED directo sin resistencia"]:::warn
  end

  subgraph B["buildNetlist() — lo que consumen el traductor y las vistas"]
    B1["components: sin los decorativos (gnd)<br/>cada pata apunta al id de su red o a null"]:::data
    B2["nets: solo kind = net (id → lista de pines)"]:::data
    B3["save() lo guarda en wireboard.netlist.v1"]:::data
  end

  subgraph D["buildDrawing() (depuración)"]
    D1["rejilla + componentes + cables con su red"]:::data
  end

  A1 --> A2 --> A3 --> A4 --> A5 --> A6
  A6 -->|"2 o más"| A7
  A6 -->|"0 o 1"| A8
  A7 --> A9 --> A10 --> A11
  A7 --> B1
  A8 --> B1
  B1 --> B2 --> B3
  B1 --> D1
```

Regla de oro del netlist: **cada pin que aparece en `nets` debe declarar esa
misma red en su componente**. `verify()` (en el traductor) lo comprueba y
informa contradicciones explícitas en vez de inventarse un error de colocación.

---

## 6. `translateCircuit()` — el motor compartido (`translator.js`)

```mermaid
flowchart TB
  classDef core fill:#fff4e5,stroke:#d9892b,color:#3a2408;
  classDef data fill:#e9f9ee,stroke:#3fa860,color:#0d2f1a;
  classDef io fill:#eef1f5,stroke:#8a93a3,color:#1d2330;
  classDef warn fill:#ffeef0,stroke:#e05d6f,color:#4a1018;

  IN["Entrada: netlist + board + options<br/>balanceDensity (0.6 de fábrica) · weights · geometric · optimizeIterations"]:::io

  subgraph F1["F1 · Clasificar redes y repartir rieles"]
    C1["classifyNets() + pinRole()<br/>papel de cada red por tipo de componente"]:::core
    C2["hubOverride: qué red va al riel + y cuál al −<br/>railBus: huecos de riel ocupados"]:::core
  end

  subgraph F2["F2 · Colocación inicial"]
    G1["buildClusters(): agrupar componentes que se conectan"]:::core
    G2["tryPlaceComponent(): candidatePositions()<br/>→ configScore() = libertad de tira + proximidad +<br/>coste de puente + alineación con rieles"]:::core
    G3["configFits() + commitConfig(): placePin() por tira<br/>máx 4 pines por tira · margen de cuerpo 1"]:::core
    G4{"¿cabe?"}:::core
    G5["problems[]: sin sitio libre — el componente se queda fuera<br/>y la insignia del montaje lo avisa"]:::warn
  end

  subgraph F3["F3 · Compactar y equilibrar"]
    H1["compact(): shiftCluster() junta el conjunto"]:::core
    H2["verticalBalance(): reparto por filas"]:::core
    H3["balanceTargetWidth(ratio, cols, compactMax)<br/>0.6 o más: fracción del ancho de la placa<br/>por debajo: interpolado desde el ancho compactado"]:::core
    H4["balanceInfo: densityAfter / applied recalculados<br/>desde final.placements (la verdad que enseña el panel)"]:::core
  end

  subgraph F4["F4 · Optimización global (1200 iteraciones)"]
    I1["optimizeAssembly(): mutaciones controladas<br/>shiftCol · shiftRow · rerow · remin · semilla fija (optRng)"]:::core
    I2["evalPlan(): rebuildPlan() → routeAssembly() → realAssess()<br/>coste = cruces + área (+ spreadTarget unilateral al ensanchar)"]:::core
    I3{"¿mejora?"}:::core
    I4["se queda el mejor plan — determinista"]:::core
  end

  subgraph F5["F5 · Rutear los cables"]
    J1["routeAssembly(): por red, árbol de conexión (MST)<br/>holeScore() · bestHolePair() · connect() → cables en L lógicos"]:::core
    J2{"¿geometric distinto de false?"}:::core
    J3["geometricReroute(): A* por huecos + rip-up y reroute<br/>(detalle en el diagrama 7) → jumper.path"]:::core
  end

  subgraph F6["F6 · Colorear y verificar"]
    K1["colorsForAssembly(): máximo 3 cables por color,<br/>reparto estable para que 2D y 3D coincidan → j.color"]:::core
    K2["verify(netlist, translation): cada pata de cada red declara su red<br/>— contradicciones explícitas, nunca errores fantasma"]:::core
  end

  OUT["Salida: placements · jumpers (color, path, longitud) · netRoles / netRails ·<br/>totalLength · cruces y solapes · balance · verify · problems"]:::data

  IN --> C1 --> C2 --> G1 --> G2 --> G3 --> G4
  G4 -->|"sí"| H1
  G4 -->|"no"| G5
  H1 --> H2 --> H3 --> H4 --> I1 --> I2 --> I3
  I3 -->|"sí"| I4 --> J1
  I3 -->|"no"| J1
  J1 --> J2
  J2 -->|"sí"| J3 --> K1
  J2 -->|"no"| K1
  K1 --> K2 --> OUT
```

Claves del motor:

- Es **el mismo camino para 2D y 3D**: mismas posiciones, mismos puentes y los
  mismos colores (`CABLE_COLOR_CAP = 3`).
- El ancla de la densidad es `BALANCE_ANCHOR = 0.6`: en 0.6 y por encima se
  comporta como siempre; por debajo interpola entre lo compactado y el ancla
  (`balanceTargetWidth`), y por encima del ancla la anchura pedida también se le
  comunica al optimizador (`opts.spreadTarget`), con penalización **unilateral**:
  empuja a ensanchar, nunca a recomprimir el 60 % de fábrica.
- El optimizador usa **semilla fija**: el mismo circuito da siempre el mismo
  montaje (las pruebas y la caché de la vista 2D dependen de ello).

---

## 7. Ruteo geométrico de cables (detalle de `geometricReroute`)

```mermaid
flowchart TB
  classDef core fill:#fff4e5,stroke:#d9892b,color:#3a2408;
  classDef data fill:#e9f9ee,stroke:#3fa860,color:#0d2f1a;
  classDef warn fill:#ffeef0,stroke:#e05d6f,color:#4a1018;

  IN["Entrada: jumpers con su ruta lógica en L + placements"]:::data
  P1["geoProjection(board): mapa de fila lógica a fila física<br/>(si es ambigua devuelve null y ese cable conserva su L)"]:::core
  P2["geoObstacles(): patas ocupadas caras, cuerpos carísimos (120),<br/>celdas de otro cable penalizadas (solape 18, cruce 12)"]:::core
  A1["A* sobre la rejilla de huecos con montículo propio (geoHeap)<br/>coste: longitud + giros (20) + desvíos (4) +<br/>cambio de placa (40) + deshacer empalmes (12 pasadas)"]:::core
  A2["expandPath(): convierte el camino en escalones limpios<br/>→ jumper.path y longitud"]:::core
  R1["rip-up y reroute (hasta 6 pasadas):<br/>involvement() elige las rutas más conflictivas,<br/>routeOne() las levanta y relanza con markUsed / markEdges"]:::core
  R2{"¿baja el conflicto total?"}:::core
  R3["se adopta la nueva ruta"]:::core
  R4["se descarta y se conserva la anterior"]:::warn
  OUT["Salida: cada cable lleva su camino en la rejilla lógica<br/>2D: routedPathD() con carriles · 3D: Jumper3D con capas y hops"]:::data

  IN --> P1 --> P2 --> A1 --> A2 --> R1 --> R2
  R2 -->|"sí"| R3 --> OUT
  R2 -->|"no"| R4 --> OUT
```

- `options.geometric = false` desactiva todo esto y los puentes se quedan con su
  forma lógica en L (lo usan, por ejemplo, los recuentos rápidos de tamaño).
- El ruteo es **determinista**: sin azar, para que dos pestañas pinten lo mismo.

---

## 8. Montaje 2D: `build()` (`js/protoboard/rendering.js`)

```mermaid
flowchart TB
  classDef core fill:#fff4e5,stroke:#d9892b,color:#3a2408;
  classDef data fill:#e9f9ee,stroke:#3fa860,color:#0d2f1a;
  classDef ui fill:#e8f4ff,stroke:#3b82f6,color:#0b2545;
  classDef warn fill:#ffeef0,stroke:#e05d6f,color:#4a1018;

  subgraph B["build() — se reejecuta con cada cambio de vista"]
    N["getStoredNetlist()"]:::data
    E{"¿circuito vacío?"}:::core
    EMPTY["traducción vacía · caché limpia · aviso de placa vacía"]:::ui
    K{"¿translationKey igual a la anterior?<br/>netlist + columnas + rieles + módulos + densidad"}:::core
    NEW["translateCircuit(..., optimize: 1200 iteraciones)<br/>+ colorsFor() → color en cada puente"]:::core
    CACHED["se reutiliza la traducción y sus colores"]:::core
    DRAW["SVG: placas y serigrafía → huecos → renderJumpers()<br/>→ renderPlacements() → splitBodyLayers()<br/>(cuerpo y patas separados: el pop anima solo el cuerpo)"]:::ui
    BADGE["#mountStatus — solo aparece si falta algo o verify falla"]:::ui
    NOTE["updateMultiBatNotice() · updateEmptyNotice()<br/>· #translationJson (canal de datos para pruebas)"]:::ui
    G{"¿guía activa?"}:::core
    GS["buildGuideSteps() + recorte del paso<br/>+ highlightGuideStep()"]:::core
  end

  subgraph I["Interacción (js/protoboard/interaction.js + highlighting.js)"]
    I1["Clic en hueco → setHi(): explica el hueco y su red"]:::ui
    I2["Clic en cable o componente → applySelection()<br/>y applyNetHighlight(); «aislar» pinta toda la red"]:::ui
    I3["Arrastrar fuente externa → saveBatteryPositions()"]:::ui
    I4["Rueda multiplicativa · botones de 10 en 10 puntos ·<br/>#zoomArea de un solo uso · pan con botón central/derecho,<br/>tecla H o doble clic (el menú contextual queda bloqueado)"]:::ui
  end

  subgraph CFG["Configuración (js/protoboard/configuration.js)"]
    CF1["setBoardSize(cols) — ÚNICO camino del tamaño<br/>(presets y «Personalizada» incluidos)"]:::core
    CF2["setModules(rows, cols) — ÚNICO camino del número de placas"]:::core
    CF3["Densidad · Rieles · «Fijar» (#btnLockBoard)"]:::core
    CF4["autoFitBoard(): si no cabe, amplía a las columnas mínimas"]:::core
  end

  N --> E
  E -->|"sí"| EMPTY
  E -->|"no"| K
  K -->|"no cambió"| CACHED --> DRAW
  K -->|"cambió"| NEW --> DRAW
  DRAW --> BADGE --> NOTE --> G
  G -->|"sí"| GS
  G -->|"no"| I1
  CF1 --> N
  CF2 --> N
  CF3 --> N
  CF4 --> N
```

- La **caché** (`trKey` / `trValue`) es lo que permite que cada paso de la guía
  no vuelva a traducir: sin ella, el medidor de desfase (75 pasos) congelaba la
  página en cada «▶».
- El tamaño y el número de placas son ortogonales: tamaño = puntos por placa;
  módulos = cuántas placas.

---

## 9. Montaje 3D: `rebuildAll()` (`protoboard3d.html`)

```mermaid
flowchart TB
  classDef core fill:#fff4e5,stroke:#d9892b,color:#3a2408;
  classDef data fill:#e9f9ee,stroke:#3fa860,color:#0d2f1a;
  classDef ui fill:#e8f4ff,stroke:#3b82f6,color:#0b2545;
  classDef warn fill:#ffeef0,stroke:#e05d6f,color:#4a1018;

  subgraph R["rebuildAll()"]
    N["netlist = getStoredNetlist()"]:::data
    B["recomputeBoardPlacements() → makeBoard({cols: placas × moduleCols, rails})<br/>→ Breadboard3D.build()"]:::core
    T["window.translateCircuit(netlist, board, {balanceDensity, optimize: 1200})<br/>+ colorsFor()"]:::core
    G{"¿guía abierta?"}:::core
    GS["buildGuideSteps() y recorte del paso visible"]:::core
    C["buildComponents(): un Component3D por tipo<br/>(BoxPart3D.buildSwitch para interruptores: carcasa, marco, tecla)<br/>→ resolveComponentCollisions(): inclinar o levantar, SOLO visual<br/>→ collectCableBoxes()"]:::core
    NE["netEngine.rebuild(): red por hueco para los resaltados"]:::core
    J["applyJumperMode(): rectos o de superficie<br/>spreadRoutes() · hopPoints() · routeHitsBox() · surfacePath()<br/>Jumper3D.build() + computeJumperLanes() (una capa por cable)<br/>+ assignCableLayers() para los cables del Arduino"]:::core
    V["applyGuideVisibility() · updateStatus() (insignia #verifyStatus)"]:::ui
  end

  subgraph IN["Interacción y bucle de render"]
    X1["Botón izquierdo gira · botón central y derecho desplazan<br/>(el menú contextual se bloquea)"]:::ui
    X2["pickHole / pickComponent / pickJumper (raycast) → halo y flujo punteado"]:::ui
    X3["Arrastrar fuentes en su plano → saveSourcePositions()"]:::ui
    X4["Zoom: rueda y botones de 10 en 10 puntos · #zoomArea3d"]:::ui
    X5["storage: netlist → autoFitBoard3d + rebuild ·<br/>boardConfig → load + rebuild · sourcePositions → colocar"]:::data
    X6["setAnimationLoop: OrbitControls.update + halo + render"]:::ui
  end

  N --> B --> T --> G
  G -->|"sí"| GS --> C
  G -->|"no"| C
  C --> NE --> J --> V --> X6
  X5 --> N
  X1 --> X6
  X2 --> X6
  X3 --> X6
  X4 --> X6
```

- **Las colisiones de cuerpos son puramente visuales** (`resolveComponentCollisions`):
  nunca mueven una pata de su hueco ni tocan el ruteo. Dos intentos —inclinar y,
  si los dos cuerpos comparten huella, levantar con las patas estiradas— y nada
  se acepta si no baja el solape real.
- Los cables 3D **no se interpenetran**: cada puente ruteado lleva su capa
  (`computeJumperLanes`, `LANE_STEP`) y los del Arduino se levantan según los
  cruces (`assignCableLayers`), comprobado contra los puentes en planta.
- El interruptor `#cables3d` elige entre cables rectos y cables de superficie;
  se guarda con la configuración de la placa.

---

## 10. Guía de montaje (2D y 3D)

```mermaid
flowchart TD
  classDef core fill:#fff4e5,stroke:#d9892b,color:#3a2408;
  classDef ui fill:#e8f4ff,stroke:#3b82f6,color:#0b2545;
  classDef warn fill:#ffeef0,stroke:#e05d6f,color:#4a1018;

  B["#btnGuide / ▶ → enterGuide()"]:::ui
  S["buildGuideSteps(translation)<br/>1. fuentes y placas externas (isSourceType / isExternalType)<br/>2. resto de componentes<br/>3. cables"]:::core
  S2["Cada paso guarda sus subconjuntos: placements, jumpers, mcuRevealed<br/>+ título y descripción montados con t()<br/>(cada frase es una entrada del diccionario)"]:::core
  U{"¿vista?"}:::core
  U2["2D: updateGuideUI() pinta la barra fija y stepCard()<br/>highlightGuideStep() ilumina huecos y atenúa el resto"]:::ui
  U3["3D: applyGuideVisibility() oculta los grupos<br/>+ stepCard() + encuadre de cámara"]:::ui
  GO["guideGo(±1) avanza y retrocede ·<br/>Esc o exitGuide() cierran la guía"]:::ui
  X["El orden de pasos es EL MISMO en 2D y 3D:<br/>cambiar uno obliga a cambiar el otro"]:::warn

  B --> S --> S2 --> U
  U -->|"2D"| U2 --> GO
  U -->|"3D"| U3 --> GO
```

- La barra de la guía tiene **ancho fijo** (la etiqueta se recorta con puntos
  suspensivos): antes el ancho lo marcaba la frase más larga y la barra saltaba
  en cada paso.
- La tarjeta flotante (`.g-card`) dice qué se añade y cómo va colocado; sale de
  `stepCard()` con datos reales del paso (tipo de pieza, huecos, orientación).

---

## 11. Capa compartida

### 11.1 Tema (`js/theme.js`)

```mermaid
flowchart TB
  classDef core fill:#fff4e5,stroke:#d9892b,color:#3a2408;
  classDef data fill:#e9f9ee,stroke:#3fa860,color:#0d2f1a;
  classDef ui fill:#e8f4ff,stroke:#3b82f6,color:#0b2545;

  H["Script del head de cada página: aplica data-theme<br/>antes de pintar (lista BASE_THEMES duplicada a propósito)"]:::core
  A["initTheme(opts): readStored() → applyThemeVars()"]:::core
  B["buildUI(opts): panel de la tuerca<br/>· interruptor Predeterminado / Claro / Oscuro<br/>· 6 tarjetas de tema · acento<br/>· grupo de ayuda si opts.help no es false<br/>· idioma (buildLangSection de i18n.js)"]:::ui
  C["setTheme / setBase / setAccent → aplicar y notificar"]:::core
  D["accentInk(): en temas claros oscurece el acento para que se lea"]:::core
  E["onThemeChange(cb): la escena 3D rehace luces y fondo<br/>(applySceneTheme + makeStageTexture)"]:::core
  F["localStorage wireboard.theme.v1 +<br/>evento storage para sincronizar pestañas"]:::data

  H --> A --> B --> C --> D --> E --> F
```

### 11.2 Idioma (`js/i18n.js` + `js/i18n-boot.js`)

```mermaid
flowchart TB
  classDef core fill:#fff4e5,stroke:#d9892b,color:#3a2408;
  classDef data fill:#e9f9ee,stroke:#3fa860,color:#0d2f1a;
  classDef ui fill:#e8f4ff,stroke:#3b82f6,color:#0b2545;

  A["Arranque: html.i18n-pending mientras no está traducido<br/>(evita el destello en español)"]:::ui
  B["initI18n(): lee wireboard.lang.v1 y traduce el DOM"]:::core
  C["DICT.en: diccionario por FRASES EXACTAS<br/>+ patrones con marcadores {marcador}"]:::core
  D["Caminante del DOM + MutationObserver:<br/>texto y atributos title / aria-label / placeholder"]:::core
  E["t('clave'): traducciones del código<br/>(guía, pistas, avisos, toasts)"]:::core
  F["buildLangSection(): selector dentro del panel de la tuerca"]:::ui
  G["setLang(id): aplica, guarda y retraduce la página"]:::core
  X["Regla: todo texto nuevo de cualquier página<br/>necesita su frase en DICT.en o se queda en español"]:::data

  A --> B --> C --> D --> E --> F --> G
  X --- C
```

### 11.3 Bloqueo («Fijar») — `js/lock.js`

```mermaid
flowchart LR
  classDef core fill:#fff4e5,stroke:#d9892b,color:#3a2408;
  classDef data fill:#e9f9ee,stroke:#3fa860,color:#0d2f1a;
  classDef ui fill:#e8f4ff,stroke:#3b82f6,color:#0b2545;
  classDef warn fill:#ffeef0,stroke:#e05d6f,color:#4a1018;

  A["writeLocked(v) → wireboard.locked.v1"]:::data
  B["Editor: guardLocked() bloquea colocar, mover, rotar,<br/>borrar, limpiar, importar y cargar ejemplos;<br/>Deshacer/Rehacer también se apagan"]:::warn
  C["2D: se desactivan Tamaño, Módulos, Densidad y Rieles;<br/>«Cables» y la guía siguen (solo dibujan)"]:::warn
  D["3D: igual (applyLockUI3d)"]:::warn
  E["storage event: la otra pestaña recoge el cambio<br/>(wireboard.locked.v1)"]:::ui

  A --> B
  A --> C
  A --> D
  A --> E
```

El botón está en las tres barras: `#btnLock` (esquema), `#btnLockBoard` (2D) y
`#btnLock3d` (3D). Con el circuito fijado la insignia del montaje lo explica y
la barra de estado no repite avisos en bucle (el `mousedown` sale en silencio).

### 11.4 Ayuda, tutorial e inspector

- **Ayuda** (`js/help.js`): es un grupo plegable del panel de la tuerca
  (`.sp-group[data-group="help"]`), construido por `buildHelpSection(view)` dentro
  de `initTheme()`. Por eso los `main.js` llaman `initHelp(view)` **antes** de
  `initTheme()`: si se cambia el orden, el panel nace con los pasos de otra vista.
  El botón «Abrir en ventana» usa `openHelp(view)`. La portada pasa
  `initTheme({ help: false })` y no construye el grupo.
- **Tutorial** (`js/tutorial.js`): `maybeStartTutorial(view)` se abre solo la
  primera vez por vista y lo recuerda en `wireboard.tutorial.v1`;
  `resetTutorial()` lo vuelve a armar.
- **Inspector** (`js/inspector.js`): `#btnInspector` (dentro del widget de zoom)
  pone `show-inspector` en el `<main>` y la preferencia vive en
  `wireboard.inspectorShown.v1`. El panel recibe contenido vivo de
  `js/editor/panel.js` (editor) y `js/protoboard/highlighting.js` (2D) aunque
  esté oculto por defecto.

---

## 12. Persistencia y sincronización entre pestañas

### 12.1 Claves de `localStorage`

| Clave | Escribe | Lee | Para qué |
| --- | --- | --- | --- |
| `wireboard.v1` | editor (`save()`) | editor (`load()`) | esquema: componentes, cables, contador |
| `wireboard.netlist.v1` | editor (`save()`) | 2D y 3D (`getStoredNetlist()`) | conectividad ya analizada |
| `wireboard.boardConfig.v1` | 2D y 3D | 2D y 3D | tamaño, módulos, densidad, rieles, modo de cable 3D |
| `wireboard.theme.v1` | panel de la tuerca | todas las páginas | tema base + acento |
| `wireboard.lang.v1` | selector de idioma | todas las páginas | idioma ES / EN |
| `wireboard.locked.v1` | «Fijar» en cualquier vista | las tres vistas | bloqueo global |
| `wireboard.tutorial.v1` | tutorial | las tres vistas | ya visto |
| `wireboard.inspectorShown.v1` | `#btnInspector` | editor y 2D | panel de detalles abierto |
| `wireboard.editorStatusbarHidden.v1` | × de la barra | editor | pista de la barra oculta |
| `wireboard.statusbarHidden.v1` | × de la barra | 2D | lo mismo en el montaje |
| `wireboard.batteryPositions.v1` | arrastrar fuentes en 2D | 2D | dónde queda cada fuente |
| `wireboard.sourcePositions.v1` | arrastrar fuentes en 3D | 3D | lo mismo en la escena |

### 12.2 Quién avisa a quién

```mermaid
sequenceDiagram
  participant ED as Editor (index.html)
  participant LS as localStorage
  participant B2 as Montaje 2D
  participant B3 as Montaje 3D

  ED->>LS: commit() → save() → wireboard.v1 + netlist.v1
  LS-->>B2: storage → autoFitBoard() o build()
  LS-->>B3: storage → autoFitBoard3d() + rebuildAll()

  B2->>LS: setBoardSize / setModules → boardConfig.v1
  LS-->>B3: storage → loadBoardConfig() + rebuildAll()
  B3->>LS: applyCols3d / setModules3d → boardConfig.v1
  LS-->>B2: storage → loadBoardConfig() + build()

  ED->>LS: setLocked → locked.v1
  LS-->>B2: storage → syncLockUI() (desactiva configuración)

  ED->>LS: setTheme → theme.v1
  LS-->>B2: storage → applyThemeVars()
  LS-->>B3: storage → applyThemeVars() + applySceneTheme()
```

Aviso: los eventos `storage` **no** se disparan en la pestaña que escribe, solo
en las demás; por eso cada página aplica su propio cambio directamente y deja el
evento para las otras.

---

## 13. Compilación, publicación y pruebas

```mermaid
flowchart LR
  classDef core fill:#fff4e5,stroke:#d9892b,color:#3a2408;
  classDef data fill:#e9f9ee,stroke:#3fa860,color:#0d2f1a;
  classDef ui fill:#e8f4ff,stroke:#3b82f6,color:#0b2545;
  classDef warn fill:#ffeef0,stroke:#e05d6f,color:#4a1018;

  SRC["Código fuente<br/>4 páginas + js/ + css/ + translator.js"]:::ui
  T1["node tests/translator.test.js<br/>motor de colocación y ruteo"]:::core
  T2["node tests/cable-surface.test.js<br/>geometría de cables en planta"]:::core
  T3["node --experimental-vm-modules tests/modules.test.js<br/>integración sobre DOM simulado"]:::core
  T4["node tests/multiboard.test.js<br/>montaje multi-placa"]:::core
  BD["tools/build-deploy.js<br/>copia los FILES a dist/ y ofusca translator.js"]:::core
  DIST["dist/ — copia publicada<br/>mismas páginas + vercel.json"]:::data
  VERCEL["Vercel: / → /home.html<br/>start.html → /home.html"]:::data
  CHECK["Pruebas manuales en navegador<br/>(el DOM simulado no sustituye a la vista real)"]:::warn

  SRC --> T1
  SRC --> T2
  SRC --> T3
  SRC --> T4
  SRC --> BD --> DIST --> VERCEL
  T1 --> CHECK
  T2 --> CHECK
  T3 --> CHECK
  T4 --> CHECK
```

- El proyecto **no tiene empaquetador**: se sirve tal cual por HTTP. Los módulos
  nativos no funcionan con `file://`.
- `tools/build-deploy.js` mantiene `dist/` a la par del repositorio; su lista
  `FILES` es la única fuente de verdad. Incluye `vercel.json` a propósito: sin
  él, arrastrar `dist/` a Vercel dejaría el editor como página de inicio.
- `javascript-obfuscator` solo hace falta para ofuscar `translator.js` en la
  copia publicada; si no está instalado, el resto del copiado funciona igual.

---

## 14. Exportación del proyecto (JSON y/o PDF)

«Archivo → Exportar esquema» **pregunta primero qué se quiere, lo genera y al
final ofrece descargarlo**:

1. **`.json`** — reimportable por «Importar esquema». Restaura el esquema, los
   cables y la configuración de la protoboard.
2. **`.pdf`** — tres hojas: el esquema institucional en blanco y negro
   **completo en una sola página**, la vista 2D del montaje **también entera en
   una página** (con las fuentes, las pilas y el Arduino) y la lista de
   componentes **agrupada**. Todas llevan la marca de agua inferior (logotipo +
   nombre).
3. **Los dos**, descargados uno tras otro (con ~450 ms de separación para que el
   navegador no descarte el segundo).

```mermaid
flowchart TB
  classDef core fill:#fff4e5,stroke:#d9892b,color:#3a2408;
  classDef data fill:#e9f9ee,stroke:#3fa860,color:#0d2f1a;
  classDef ui fill:#e8f4ff,stroke:#3b82f6,color:#0b2545;
  classDef warn fill:#ffeef0,stroke:#e05d6f,color:#4a1018;

  A["miExport → exportProject()<br/>js/editor/export-project.js"]:::ui
  B["chooseFormat()<br/>¿JSON · PDF · los dos?"]:::ui
  F["openBusy()<br/>cartel + fase, ANTES del trabajo"]:::ui
  G["projectData()<br/>comps · wires · uid · board · netlist · view"]:::data
  H["canvasMarkup({plain:true})<br/>mismo dibujo que el editor"]:::core
  I["bwSvgElement() + BW_CSS<br/>esquema institucional B/N"]:::core
  J["orientationFor() + fitScale()<br/>una hoja: la orientación que más agranda"]:::core
  K["renderBoardPreview()<br/>protoboard.html en iframe oculto<br/>→ SVG real de la vista 2D"]:::core
  L["componentGroups()<br/>cantidad × componente · detalle · referencias"]:::data
  M["Composición A4 @ 200 ppp<br/>vista completa por hoja · lista paginada"]:::ui
  N["drawWatermark()<br/>logotipo + «breadwire» en cada página"]:::ui
  O["buildPdf() — js/editor/pdf.js<br/>JPEG por página (DCTDecode) + xref"]:::core
  Q["chooseTarget()<br/>cartel de descarga (ya está todo en memoria)"]:::ui
  E["Descarga a la carpeta de descargas<br/>del navegador"]:::warn

  A --> B --> F --> G
  G --> H --> I --> J
  G --> K
  G --> L
  J --> M
  K --> M
  L --> M
  M --> N --> O --> Q
  Q -->|"Descargar / Descargar los dos"| E
```

Notas que importan si se toca esto:

- **El selector de carpeta se quitó (decisión de producto).** La exportación
  usaba `showDirectoryPicker()` para escribir los archivos en la carpeta que
  eligiera el usuario. En la práctica no era fiable: la ventana nativa del
  sistema se abre **detrás** del navegador, Chrome rechaza carpetas del sistema
  («Esta carpeta no se puede abrir… contiene archivos del sistema»), el permiso
  de escritura puede llegar denegado y, cuando el diálogo tapaba la pestaña,
  rAF dejaba de pedir cuadros y la exportación parecía colgada en «Preparando
  el esquema…». Se eliminaron `showDirectoryPicker`, `canWriteInto`,
  `writeInto` y `PICKER_PATIENCE`: ahora se genera primero (con su cartel de
  progreso) y al final se ofrece **una descarga normal**. Menos piezas, ningún
  callejón sin salida y el archivo acaba donde el usuario tenga configuradas
  sus descargas.
- **`yieldFrame()` no espera solo a `requestAnimationFrame`**: el navegador deja
  de pedir cuadros cuando la pestaña no pinta (minimizada, en segundo plano o
  tapada por un diálogo nativo) y ahí rAF no vuelve nunca. Compite contra un
  temporizador de 200 ms, que sí sigue corriendo.
- **La vista 2D no se duplica**: se abre `protoboard.html` en un iframe oculto y
  se recoge su `<svg>` ya montado. Así el PDF enseña exactamente lo que ve el
  usuario. Como esa página se viste con `css/protoboard.css` y el editor no la
  carga, `svgToCanvas()` recibe el CSS **del iframe**; si se inlinear las dos
  hojas, las clases que comparten nombre se pisan. La vista se cachea por
  netlist, así que exportar dos veces seguidas no vuelve a montarla.
- **La página de la protoboard va en horizontal**: la placa es una tira muy
  ancha y en vertical quedaría diminuta. `buildPdf()` acepta un tamaño por
  página por eso mismo. El recorte incluye `#batteryLayer`, que es donde viven
  las **fuentes**, las pilas y el Arduino; si solo se midiera `#staticLayer`,
  el PDF se las comería.
- **El esquema va en blanco y negro** y sale de `canvasMarkup({plain:true})`, el
  mismo código que pinta el lienzo: la geometría no puede desviarse del editor.
  `BW_CSS` lo viste con `!important` porque los símbolos llevan sus rellenos en
  línea (el cuerpo verde del Arduino, los triángulos del diodo).
- **Vista general: una hoja por vista**. El esquema y la protoboard salen
  ENTEROS, cada uno en su página, sin trocearlos: es lo que se imprime y lo que
  se archiva. `orientationFor()` calcula la escala que se consigue en vertical y
  en horizontal y se queda la mayor, de modo que la hoja se aprovecha al máximo
  y no queda nada del circuito fuera de la foto (un circuito apaisado usa la
  hoja de lado). La escala de rasterizado se sube hasta el doble —con tope de
  4000 px por lado— y luego se vuelve a encajar, así las líneas salen limpias a
  200 ppp. Antes se partía en varias hojas (`planViewPages`/`snapCut`) para
  ganar tamaño; se quitó porque lo pedido es la visión de conjunto.
- **La lista agrupa**: `componentGroups()` junta los componentes por tipo +
  detalle (dos resistencias de 1 kΩ sí; una de 1 kΩ y otra de 10 kΩ no) y
  escribe «5 × Resistencia · 10 kΩ ±5% · R3, R8, R9, R10, R11».
- **El PDF sigue el tema y el idioma de la aplicación**. El acento del tema se
  aclara en la banda de la marca de agua si es oscuro (`accentOnDark`): con el
  tema Claro el acento es azul marino y sobre la banda negra desaparecía.
- **Sin bloqueos**: el cartel de progreso se pinta antes de empezar y se
  actualiza entre fases (`yieldFrame()`), el cerrojo `exporting` impide dos
  exportaciones a la vez (se toma antes de abrir el diálogo), y si solo se pide
  el JSON no se monta la protoboard (la exportación pasa de ~2,7 s a ~0,8 s).
  Medido en Chrome: LED + JSON + PDF ≈ 1,2 s hasta tener los archivos listos;
  medidor de desfase (solo PDF) ≈ 2,7 s.
- **`vercel.json` vive en la raíz** y `build-deploy.js` lo copia. Antes solo
  existía dentro de `dist/`, así que el build lo borraba y fallaba al copiarlo.
- El JSON lleva `comps`/`wires`/`uid` en la raíz (compatibilidad con los
  archivos antiguos) y añade `board`, `netlist` y `view` (posiciones de las
  fuentes externas).

---

## 15. Simulador de circuitos (beta)

Segundo entorno del programa, **independiente del traductor**: se entra desde el
menú de la portada («Simulador de circuitos · beta», justo debajo de «Traductor
de esquemático») y vive en `simulador.html`. No comparte estado ni código con
`js/editor/` ni con `js/protoboard/`: si el simulador se rompe, el traductor
sigue funcionando igual. Lo único que reutiliza es `css/theme.css` (tema y
acento), `js/i18n.js` (idioma) y el logotipo.

La teoría son las leyes y los modelos de siempre, sin más fuente que la
formulación:

| Tema | Formulación | Uso en el código |
| --- | --- | --- |
| Ley de Ohm, serie y paralelo | V = I·R; en serie se suman las R, en paralelo las G | resistencias y medidas de `solver.js` |
| Análisis de nodos | MNA: A·x = z, Gauss con pivoteo parcial | planteamiento MNA |
| Diodo | Shockley: I = Is·(e^(V/(n·Vt)) − 1) | `diodeI` / `diodeG` |
| Circuitos con diodos y LED | tensión directa nominal por color | tensión directa por color y `Rs` |
| Código de colores | IEC 60062: bandas de valor y tolerancia | bandas reales en la vista 2D |

```mermaid
flowchart TB
  classDef core fill:#fff4e5,stroke:#d9892b,color:#3a2408;
  classDef data fill:#e9f9ee,stroke:#3fa860,color:#0d2f1a;
  classDef ui fill:#e8f4ff,stroke:#3b82f6,color:#0b2545;
  classDef warn fill:#ffeef0,stroke:#e05d6f,color:#4a1018;

  A["simulador.html<br/>cabecera · barra · paleta · lienzo · panel"]:::ui
  B["app.js<br/>estado S, paleta, panel, pestañas"]:::ui
  C["model.js<br/>DEVICES · comps · cables · buildNets()"]:::data
  D["solver.js<br/>MNA + Newton"]:::core
  E["format.js<br/>V · I · P · bandas"]:::data
  F["schematic.js<br/>SVG + ratón"]:::ui
  G["layout.js<br/>colocación 2D y 3D"]:::core
  H["view2d.js<br/>placa y piezas"]:::ui
  I["view3d.js<br/>three.js"]:::ui
  J["examples.js<br/>5 montajes de libro"]:::data

  A --> B
  B --> C --> D
  B --> F
  B --> G --> H
  B --> G --> I
  D --> E
  F --> E
  H --> E
  J --> C
  D -.->|"resultado<br/>v · el · leds · nets"| F
  D -.->|"resultado"| H
  D -.->|"resultado"| I
```

### 15.1 Modelo (`js/sim/model.js`)

- **Piezas**: `vsource`, `isource`, `resistor`, `diode`, `led`, `switch`,
  `ground`. Cada una con `pins`, `prefix`, `unit`, `def` y `label` (la etiqueta
  que se traduce).
- **Nodos**: `buildNets()` agrupa terminales con un *union-find*. Un cable une
  sus dos terminales; un interruptor **cerrado** también (es un cable de 0 Ω);
  todas las tierras son el mismo nodo 0. Si no hay tierra explícita se toma el
  nodo con más terminales y se avisa (`autoGrounded`), porque sin referencia el
  sistema no tiene solución única.
- El modelo no toca el DOM: se puede probar suelto con Node.

### 15.2 Solucionador (`js/sim/solver.js`)

Análisis nodal modificado (MNA) resuelto por **Newton-Raphson**, con eliminación
de Gauss y pivoteo parcial.

1. **Incógnitas** = tensiones de los nodos (menos la tierra) + corriente de cada
   fuente de tensión + tensión de unión de cada diodo (nodo interno del modelo
   compañero).
2. **Diodo**: resistencia serie `Rs` entre ánodo y codo, y unión no lineal entre
   codo y cátodo con `I = Is·(e^(V/(n·Vt)) − 1)`. Los parámetros salen de la
   tensión directa nominal: `Is = If / expm1(vj/nVt)` con
   `vj = Vf − If·Rs`, `nVt = n·25,852 mV` a 300 K.
3. **Linealización por iteración**: conductancia `gd` y fuente `Ieq = I(V) − gd·V`.
4. **Límite de unión** (`limitJunction`, el `pnjlim` de SPICE): sin él Newton se
   dispara, porque la exponencial crece un factor e⁶ por cada 0,35 V. Se limita
   el punto de linealización, no la solución.
5. **Nodos «vivos»**: se recorre el grafo desde la tierra y solo se resuelve lo
   que cuelga de ella. Una resistencia suelta en mitad del lienzo **no** puede
   dejar sin solución al circuito entero (antes pasaba: la matriz salía
   singular). Las piezas de una isla suelta se marcan `floating`, no se miden y
   el panel las cuenta aparte.
6. **Sin fuentes conectadas** no se resuelve nada: se avisa
   («No hay nada que resolver») en vez de enseñar un «resuelto» con todo a 0 V.

Devuelve `{ ok, error, warnings, iterations, v, el, leds, nets, pTotal,
floating, liveNodes, liveCount }`. Los errores se traducen con `errorText()`.

### 15.3 Vistas

- **Esquemático** (`schematic.js`): SVG que se redibuja entero en cada cambio
  (con decenas de piezas es instantáneo y evita actualizar nodos sueltos). El
  `viewBox` se **autoencuadra** al contenido: se recalcula cuando cambia el
  juego de piezas o el tamaño del hueco y al soltar un arrastre — nunca durante
  el arrastre, porque mover el marco bajo el cursor hace que la pieza se escape.
  Los cables se pintan del color de su red y las etiquetas llevan halo
  (`paint-order: stroke`) para que se lean aunque pase un cable por debajo.
- **2D** (`view2d.js`) y **3D** (`view3d.js`) comparten **una sola** colocación,
  `layout.js`: rejilla lo más cuadrada posible, orden por función (fuentes y
  tierra primero) y serpentina para que el cableado entre filas sea corto. La
  vista 2D dibuja la placa con agujeros, las bandas reales de cada resistencia y
  el LED que se enciende con la corriente; la 3D monta las mismas piezas en
  three.js (importmap desde el CDN, igual que `protoboard3d.html`) con cámara
  OrbitControls y encuadre calculado proyectando las cuatro esquinas de la placa.
- **Un solo resultado manda**: `app.js` llama a `simulate()` y las tres vistas
  leen el mismo objeto, así que las medidas del esquema, de la placa y del panel
  no pueden discrepar.

### 15.4 Verificación

`js/sim/*` se prueba **sin navegador** copiando los módulos a `.mjs` y
ejecutándolos con Node. La batería cubre 31 comprobaciones contra resultados de
libro: divisor de tensión (4,5 V · 4,5 mA · 20,25 mW y balance de potencia a
1e-17), LED con 1 kΩ (7,4 mA, KVL exacta), diodo en inversa, dos LED en
paralelo, fuente de corriente, serie-paralelo, interruptor abierto/cerrado,
circuito sin tierra, pieza suelta (`floating`) y circuito sin fuentes.

### 15.5 Límites conocidos de la beta

- Solo **continua** (no hay condensadores, bobinas ni alterna).
- El **ruteo de cables** de 2D/3D es decorativo: une las patas en Z y puede
  cruzar por encima de una pieza. No busca el camino más corto.
- El esquemático **no guarda** entre sesiones: al recargar se vuelve al ejemplo
  inicial.
- La exportación a PDF/JSON del simulador todavía no existe (es la del
  traductor, en §14).

---

## 16. Entorno de electrónica digital (beta)

Tercer entorno, también **independiente** del traductor y del simulador
analógico. Vive en `digital.html` y en `js/digital/`. Comparte con los otros dos
solo lo que es «chasis»: `css/theme.css` (tema y acento), `css/sim.css` (barra,
pestañas, botones, barra de estado), `js/i18n.js` (idioma) y la cabecera común
`js/shell.js`, que arranca el idioma y la tuerca.

**Para cambiar de entorno se pulsa el pan** (la marca, que lleva a
`home.html`), y allí se elige Traductor, Simulador o Digitales. No hay
conmutador de entorno en la cabecera de ninguna de las tres pantallas: cada una
se queda con sus propios controles.

La parte superior queda **reservada a la marca y a la tuerca**: `<header>` sólo
tiene esos dos hijos (`js/shell.js` añade `div.hdr-settings` como último hijo, y
`css/shell.css` lo empuja con `margin-left:auto`). Los pasos del traductor
salieron de ahí y viven en su propia caja destacada, `.step-box`, con el número
del paso en un disco que se enciende en el paso actual:

| Página | Colocación de `.step-box` | Medido a 1440×900 |
| --- | --- | --- |
| `index.html` | vertical, dentro de `#palette` y encima de «Componentes» (sticky) | x=1213, y=66, 215×134 |
| `protoboard.html` | horizontal (`.step-box--bar`), entre `</header>` y la barra de controles | x=521, y=64, 397×50 |
| `protoboard3d.html` | igual que el 2D | x=521, y=64, 397×50 |

Por debajo de 980 px la paleta deja de ser columna (regla de `css/editor.css`) y
la caja pasa a fila para no comerse el lienzo. El tutorial (`js/tutorial.js`)
apunta su paso 6 a `.step-box`.

### 16.1 Los cuatro espacios y el sentido de los datos

```mermaid
flowchart LR
  classDef core fill:#fff4e5,stroke:#d9892b,color:#3a2408;
  classDef data fill:#e9f9ee,stroke:#3fa860,color:#0d2f1a;
  classDef ui fill:#e8f4ff,stroke:#3b82f6,color:#0b2545;
  classDef warn fill:#ffeef0,stroke:#e05d6f,color:#4a1018;

  T["1 · Tabla de verdad<br/>o ecuación"]:::ui
  Q["table.js<br/>makeCells · expressionOf<br/>Quine-McCluskey"]:::core
  C["circuit.js<br/>fromTable()"]:::core
  E["2 · Esquemático<br/>schematic-editor.js"]:::ui
  N["circuit.js<br/>toNetlist()"]:::data
  B["board.js<br/>buildBoard()"]:::core
  V2["3 · Protoboard 2D<br/>view2d.js"]:::ui
  V3["4 · Protoboard 3D<br/>view3d.js"]:::ui
  S["sim.js<br/>simulate()"]:::core

  T --> Q --> C --> E
  E -->|"edición a mano"| N
  C --> N
  N --> B
  B --> V2
  B --> V3
  N --> S
  S -.->|"cables y LED encendidos"| E
  S -.-> V2
  S -.-> V3
  S -.->|"compareWithTable()"| T
```

La tabla es la fuente de verdad **mientras el usuario no toque el dibujo**. En
cuanto se mueve una pieza en el esquemático, el circuito pasa a ser suyo
(`S.custom = true`) y la tabla deja de reconstruirlo: solo avisa de las filas
que no coinciden (`dtCheck`, panel de comprobación).

### 16.2 Tabla de verdad (`js/digital/table.js`)

- `MAX_VARS = 6`, `MAX_OUTS = 4`; el tamaño lo elige el usuario en la barra
  (`varSel`, `outSel`) y **la tabla se conserva** al cambiar de tamaño
  (`makeCells(nVars, nOuts, prev)`).
- Cada celda de salida es un botón que cicla **0 → 1 → X → 0** (X = «no
  importa»).
- La minimización es Quine-McCluskey (`qm.js`) con los X como no importa; el
  pie de la tabla enseña la expresión mínima y el `Σm(...)` de cada salida.
- El modo **Ecuación** (`modeExpr`) cambia la tabla por una línea por salida; al
  pulsar Intro se rellena la tabla y se vuelve a minimizar
  (`fillFromExpression`). El analizador entiende `A·B + ~C`, `AB`, `A'B` y
  `AND/OR/NOT`.
- En esta vista **no hay paleta ni panel lateral**: solo la tabla (§16.6).

### 16.3 Esquemático (`js/digital/schematic-editor.js`)

Espacio de construcción libre, con las mismas reglas que el del traductor:

| Acción | Cómo |
| --- | --- |
| Colocar una pieza | clic en la paleta y luego clic en el lienzo |
| Mover | arrastrar la pieza (rejilla de 10 px) |
| Cablear | arrastrar de un pin de salida a uno de entrada (o clic y clic) |
| Borrar | seleccionar y `Supr` |
| Vista | rueda para acercar, arrastrar el fondo para desplazar, «Encuadrar» |

`addWire()` solo admite **salida → entrada**: dos salidas juntas serían un
cortocircuito y dos entradas juntas no hacen nada. `analyze()` devuelve los
pines al aire, las salidas sin conectar y las redes con dos salidas.

### 16.4 Del esquemático a los integrados (`board.js`)

1. `normalizeForBoard()` deja el circuito en compuertas que existen en un 74LS:
   las de más de dos entradas se hacen con un árbol de dos (`tree()`), y las NAND
   de 3 y 4 se marcan como `nand3`/`nand4` para que el dibujo sepa cuántas patas
   tienen (la función lógica se resuelve por familia en `gateEval`).
2. `assignChips()` reparte esas compuertas en integrados según `chipForGate()`.
3. `placeChips()` los coloca en la placa: un DIP-14 ocupa 7 columnas a caballo
   del canal, con los pines 1-7 en la fila `e` y los 8-14 en la `f`.
4. `buildBoard()` devuelve chips, interruptores, LED, cables, alimentación y
   `overflow`.

La placa admite **montaje manual**: `buildBoard(netlist, { chipCols,
extraChips, extraSwitches, extraLeds })` respeta las columnas que el usuario ha
fijado y añade integrados y componentes que no pertenecen al circuito.

### 16.5 Las dos vistas del montaje

`view2d.js` y `view3d.js` dibujan **el mismo objeto** que devuelve
`buildBoard()`, así que enseñan el mismo montaje. Las dos dejan construir:

| | 2D | 3D |
| --- | --- | --- |
| Mover un integrado | arrastrar en horizontal | arrastrar sobre el plano |
| Cambiar una entrada | clic en el interruptor | clic en el interruptor |
| Tender un cable | botón «Cable» y dos agujeros | — |
| Añadir piezas | paleta o barra | paleta o barra |

Los valores que se pintan salen de `simulate(board.netlist, inputs)` sobre el
netlist **normalizado**, no sobre el circuito original: así un cambio de
compuerta en la traducción a integrados no descuadra el dibujo.

### 16.6 Reparto de la pantalla

`main.dig-body` es una rejilla que cambia según `data-view`:

| Vista | Columnas |
| --- | --- |
| Tabla | una sola: la tabla, centrada y sin paleta ni panel |
| Esquemático · 2D · 3D | paleta (214 px) · lienzo · panel (274 px) |

En pantallas estrechas la paleta y el panel pasan debajo del lienzo.

### 16.7 Verificación

`tests/digital.test.js` (23 comprobaciones, sin navegador) cubre la ida y vuelta
completa:

```
tabla → fromTable() → toNetlist() → buildBoard() → simulate() → ¿la tabla?
```

para los seis ejemplos, en **suma de productos y en sólo NAND**, más las 256
tablas de 3 variables y un circuito dibujado a mano. Es la prueba que garantiza
que esquemático, 2D y 3D enseñan el mismo circuito.

### 16.8 Límites conocidos de la beta

- Máximo **6 variables y 4 salidas** (la tabla de 6 variables ya son 64 filas).
- El circuito **no se guarda** entre sesiones: al recargar se vuelve al ejemplo
  inicial.
- El cableado manual de la placa es **decorativo**: no entra en la simulación
  (los cables que simulan son los que calcula `buildBoard()`).
- No hay reloj, ni biestables, ni contadores: solo lógica combinacional.

---

## 17. Apéndices

### 17.1 Ficheros por responsabilidad (mapa rápido)

| Zona | Ficheros | Responsabilidad |
| --- | --- | --- |
| Esquema | `js/editor/main.js`, `state.js`, `interaction.js`, `actions.js` | arranque, estado y edición |
| Esquema | `netlist.js`, `wiring.js` | conectividad y geometría de cables |
| Esquema | `rendering.js`, `viewport.js`, `palette.js`, `panel.js` | dibujo, vista, paleta, detalles |
| Esquema | `persistence.js`, `history.js`, `file-menu.js`, `examples.js`, `component-settings.js` | guardado, deshacer, archivos, ejemplos, ajustes de pieza |
| Montaje | `js/protoboard/main.js`, `state.js`, `configuration.js`, `interaction.js`, `persistence.js` | arranque, configuración e interacción 2D |
| Montaje | `rendering.js`, `placements.js`, `jumper-rendering.js`, `highlighting.js`, `assembly-guide.js` | pintado 2D, puentes, resaltados, guía |
| Montaje | `board.js`, `geometry.js`, `routing.js`, `config.js`, `board-size.js`, `module-picker.js` | geometría, rutas de dibujo, selectores |
| Montaje | `mcu-rendering.js`, `source-rendering.js`, `external-components.js`, `component-shapes.js` | Arduino, fuentes, formas |
| Montaje | `cable-surface.js` | proyección en planta, hops y capas de cables |
| Motor | `translator.js` | colocar, compactar, equilibrar, optimizar, rutear, verificar, colorear |
| Compartido | `js/theme.js`, `i18n.js`, `i18n-boot.js`, `lock.js`, `dropdown.js`, `help.js`, `tutorial.js`, `inspector.js` | capa común a las páginas |
| 3D | `protoboard3d.html` | escena Three.js, piezas, colisiones, puentes, cámara y guía |
| Exportación | `js/editor/export-project.js`, `pdf.js`, `svg-image.js`, `board-preview.js` | elección de archivos, proyecto reimportable (JSON) y PDF con esquema B/N por hojas, montaje 2D y lista agrupada |
| Simulador | `simulador.html`, `js/sim/app.js` | página, paleta, panel de medidas y pestañas de vista |
| Simulador | `js/sim/model.js`, `solver.js`, `format.js` | piezas y nodos, MNA + Newton, formato de V/I/P |
| Simulador | `js/sim/schematic.js`, `symbols.js` | editor SVG y geometría de los símbolos |
| Simulador | `js/sim/layout.js`, `view2d.js`, `view3d.js`, `examples.js` | colocación compartida, vistas 2D/3D y ejemplos |
| Digital | `digital.html`, `js/digital/app.js` | página, pestañas de los cuatro espacios, paleta y panel |
| Digital | `js/digital/table.js`, `qm.js`, `expr.js` | tabla de verdad, Quine-McCluskey y analizador de ecuaciones |
| Digital | `js/digital/circuit.js`, `schematic-editor.js` | circuito de compuertas, redes y editor del esquemático |
| Digital | `js/digital/gates.js`, `board.js`, `sim.js` | catálogo 74LS, montaje en la placa y simulación |
| Digital | `js/digital/view2d.js`, `view3d.js` | protoboard 2D y 3D, las dos construibles |
| Compartido | `js/shell.js`, `css/shell.css` | cabecera común: idioma, tuerca y colocación de la tuerca; caja de pasos `.step-box` (sin conmutador de entorno) |
| Publicación | `tools/build-deploy.js`, `vercel.json`, `start.html` | copia publicada y puerta de entrada |

### 17.2 Constantes que gobiernan el comportamiento

| Constante | Valor | Dónde | Qué controla |
| --- | --- | --- | --- |
| `MAX_PER_STRIP` | 4 | translator.js | pines por tira de la placa |
| `BODY_MARGIN` | 1 | translator.js | margen entre cuerpos de componentes |
| `DEFAULT_BALANCE` / `BALANCE_ANCHOR` | 0.6 | translator.js | ancla de la densidad |
| `CABLE_COLOR_CAP` | 3 | translator.js | cables por color |
| `GEO_*` | 12/20/4/120/18/40 | translator.js | costes del ruteo geométrico |
| `GEO_RIPUP_PASSES` | 6 | translator.js | pasadas de rip-up y reroute |
| `ERROR_PENALTY` | 1000 | translator.js | coste de un plan con contradicciones |
| `ZOOM_PCT_STEP` | 10 puntos | config.js / viewport.js | paso de los botones de zoom |
| `MAX` (historial) | 120 | history.js | pasos recordados |
| `LANE_STEP` | 1.15 | protoboard3d.html | altura de cada capa de cable 3D |
| `COLLISION_TOUCH` / `COLLISION_DEEP` | 0.2 / 0.45 | protoboard3d.html | roce frente a penetración real |
| `NET_COLORS` | 20 colores | config.js | paleta de redes del esquema |
| `VT` | 25,852 mV | solver.js | tensión térmica a 300 K |
| `MAX_ITER` / `V_STEP` / `TOL` | 120 / 0,35 V / 1e-9 | solver.js | convergencia de Newton |
| `CELL_W` / `CELL_H` | 180 / 152 | layout.js | rejilla del montaje 2D y 3D |
| `FIT_MARGIN` | 64 | schematic.js | aire alrededor del dibujo al autoencuadrar |

### 17.3 Glosario

- **Netlist**: lista de componentes con el id de red de cada pata, más las redes
  (id → pines). Es la frontera entre el esquema y el montaje.
- **Red (net)**: grupo de pines unidos por cables.
- **Nodo (puntito)**: punto del esquema donde confluyen más de dos cables.
- **Puente / jumper**: cable del montaje. Lleva `path` cuando el ruteo
  geométrico le dio forma.
- **Hueco**: agujero de la protoboard (columna, fila `a`–`j`, riel `+`/`−`).
- **Tira**: fila de cinco huecos unidos internamente.
- **Módulo / placa**: cada protoboard de la rejilla `rows × cols`.
- **Balance / densidad**: cuánto se reparte el circuito por el ancho de la placa.
- **Capa (lane)**: altura a la que vuela un cable 3D para no atravesar a otro.
- **Hop**: pequeña comba de un cable de superficie para saltar una caja.

---

*Visor local: `docs/diagrama-flujo.html` (se abre por HTTP, como el resto del
proyecto). Fuente de los diagramas: este mismo archivo.*
