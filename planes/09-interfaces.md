# Plan 09 · Interfaces — lo que queda

Fecha: **27 de octubre de 2026**. De las nueve propuestas, **dos se hicieron
enteras** y se quitaron de aquí (su prueba está en `ESTADO.md` §1): **IF-01**
(portada que vende: héroe que rota entre los cuatro entornos, tarjetas con
capturas, `t-home` 23 ok) e **IF-09** (`docs/DISENO.md`, sacado de los tokens
reales de `css/theme.css`).

**IF-07 (modo Aula) se retiró el 27 oct por decisión del dueño**: no aportaba y
se borró entero —módulo, estilos, claves de idioma y sonda—, no se dejó
apagado. Lo que había está contado en `ESTADO.md` §5.

**Cuatro cerradas el 27 oct** (IF-03, IF-04, IF-05 e IF-08: misiones, la barra
agrupada, barra corta y atajos, y brillo con avisos). Quedan las dos caras:
**IF-02** (el esqueleto común) **sin empezar** —y es la que toca las doce
páginas— e **IF-06** (el 3D como escaparate) **a medias desde el 28 oct**: la
captura PNG está hecha y falta la transición de cámara, que espera una decisión.

Reglas de la casa que este plan no puede romper: **la cabecera es de la marca y
de la tuerca** (`AGENTS.md` §2.4) y **no se cambia de entorno desde dentro de un
entorno** (§2.5). Donde una propuesta choca con una regla, se dice y la decisión
es del dueño.

---

## 1. Diagnóstico que sigue en pie

Del recorrido en Chrome del 25 oct a 1366 × 768 y 800 × 600. Lo bueno (tema
«Arcilla», el lienzo del simulador, la tabla de verdad, móvil y accesibilidad)
ya está y no se toca.

| # | Problema | Dónde | Estado |
| --- | --- | --- | --- |
| I-1 | La portada no enseñaba el producto | `home.html` | ✅ IF-01 |
| I-2 | **Tres entornos, tres interfaces distintas**: el Traductor tiene barra arriba y paleta a la derecha; el Simulador, paleta a la izquierda e inspector a la derecha; el Digital, barra de menús con dos filas | las 8 páginas con cabecera | ❌ **IF-02**, lo más caro |
| I-3 | Pantallas vacías al abrir | `index`, `protoboard*` | ✅ IF-03 (parte) |
| I-4 | Jerga en la barra de la protoboard: «Tamaño», «Módulos 1×1», «Densidad 10 %», «Rieles», «Cables», «Más fácil», «Reset bandas», «Fijar» | `protoboard*.html` | ◑ IF-04 |
| I-5 | Iconos sin texto arriba a la derecha | `home.html` | ✅ IF-01 |
| I-6 | La barra de estado lleva instrucciones largas en letra pequeña | `index`, `protoboard` | ◑ IF-05 |
| I-8 | El tutorial aparece como modal al entrar, antes de ver nada | `index.html` | ◑ IF-03 |

Medido hoy: hay **5 clases de cabecera distintas** en las 12 páginas
(`sim-head` ×3, `lgl-head` ×2, `pj-head`, `lnd-head`, `lgn-head`). Eso es el
punto de partida de IF-02.

---

## 2. IF-02 · Un esqueleto común para los entornos

**Estado: ❌ sin empezar. Prioridad 2. Es el trabajo más caro de todo el plan.**

Mismo esqueleto, distinto contenido:

```
┌─────────────────────────────────────────────────────────────────┐
│ marca                                                   tuerca  │  ← cabecera (regla de la casa)
├─────────────────────────────────────────────────────────────────┤
│ [Archivo] [Editar] [Ver]   herramientas del modo   | Esquema 2D 3D │  ← barra única
├──────────┬──────────────────────────────────────────┬───────────┤
│ Paleta   │                                          │ Inspector │
│ (izq.)   │                 lienzo                   │ (der.)    │
│ buscador │                                          │ pieza /   │
│          │                                          │ revisión  │
├──────────┴──────────────────────────────────────────┴───────────┤
│ estado corto · zoom · avisos                                    │
└─────────────────────────────────────────────────────────────────┘
```

- **Paleta siempre a la izquierda** con buscador arriba (el Simulador ya lo hace
  así; el Traductor la tiene a la derecha).
- **Inspector siempre a la derecha**: propiedades de la pieza elegida, con
  pestañas «Revisión» (ERC), «Piezas» (BOM) y «Asistente» (bot).
- **Vistas siempre arriba a la derecha** de la barra: Esquema · 2D · 3D (y
  Tabla en el digital). Hoy cada entorno las pone en otro sitio.
- El menú de dos filas del Digital se queda (lo pide la cobertura) pero
  **dentro** de la barra única, no como una fila más.
- **Cómo hacerlo sin romper nada**: primero unificar las **5 clases de
  cabecera** en una (`css/workspace.css` con `.ws-bar`, `.ws-palette`,
  `.ws-canvas`, `.ws-inspector`), **una página por vez** y en este orden:
  `simulador` (ya casi lo cumple) → `circuitos` → `digital` → `index` →
  `protoboard` → `protoboard3d` → `projects` → `home`. Las de texto
  (`privacidad`, `condiciones`, `start`) y `login` se quedan como están.
- **Aceptación**: en las tres páginas de trabajo la paleta, el lienzo, el
  inspector y las vistas están en el mismo sitio, comprobado midiendo
  `getBoundingClientRect` en una sonda nueva (`t-skeleton`), y `t-visual` sigue
  igual que antes del cambio.

## 3. IF-03 · Primer minuto guiado por hacer, no por mirar

**Estado: ✅ cerrado el 27 de octubre de 2026.**

Al entrar al esquema se abría el **tutorial modal** de siete pantallas, antes de
ver el lienzo. Ahora hay un globo pequeño en una esquina —`js/missions.js`— con
tres misiones:

1. **Coloca una pila** (tecla B) · 2. **Coloca un LED** (tecla L) · 3. **Únelos
   con un cable** (tecla W).

- **Se marcan solas, por hechos del modelo.** No es «el usuario pulsó el botón»:
  la primera se cumple cuando hay un componente de tipo `battery`, la segunda
  cuando hay un `led`, y la tercera cuando una pata de la pila y una del LED
  **comparten red** según `analyze()` de `js/editor/netlist.js` — o sea, cuando
  hay un cable de verdad entre las dos.
- **Se va y no vuelve**: al montarlo entero desaparece (0,9 s de cortesía para
  ver el último tic) y queda apuntado en `breadwire.missions.v1`. El aspa hace
  lo mismo. **No aparece si ya hay un circuito hecho.**
- El botón «Ver el montaje en 2D» lleva a la protoboard cuando quieras.
- El **tutorial de siempre no se borra**: sigue en la tuerca, en «Cómo usar
  breadwire», para quien lo quiera ver entero a propósito.

**Prueba**: `t-misiones.cjs` 16 — entrar limpio no abre modal y sí enseña el
globo; cada paso se marca al colocar la pieza (con las teclas y el lienzo, como
un usuario); al unirlos el globo se va solo y queda apuntado; recargar no lo
enseña; con un circuito hecho tampoco; y el aspa lo cierra y lo apunta.

## 4. IF-04 · Barra de la protoboard en lenguaje de persona

**Estado: ✅ cerrado el 27 de octubre de 2026.**

La barra tenía nueve controles seguidos y nombres que no decían nada. Ahora son
dos zonas y un desplegable de mantenimiento:

- **«Placa»** (un desplegable): dentro están el **tamaño**, el **número de
  placas** —las nueve casillas, en línea, sin su propio menú—, los **rieles de
  alimentación** y, en el 3D, también los **cables**. El botón enseña el tamaño
  elegido.
- **«Montaje»**: el deslizador «Compacto ◀──▶ Espaciado» y «Más fácil de
  montar», que ya estaban.
- **«Editar»** (desplegable): **recolocar fuentes** y **fijar**. Conservan su
  `id` y su atajo; sólo cambian de sitio.
- Los nombres dejaron de ser jerga: «Tamaño» es **Placa**, «Módulos» es **Nº de
  placas** y «Rieles» es **Rieles de alimentación**.

**Medido**: a 1366 px, **6 controles visibles** en el 2D y **5** en el 3D
(antes, 9 en los dos). `t-barra.cjs` 22 lo comprueba en las dos páginas, y
`t-a11y` sigue en verde con el panel nuevo.

**Para hacerlo hubo que tocar `module-picker.js`**: ahora acepta montarse **en
línea** (`{ grid, valEl }`) dentro del panel de otra cosa, además de con su
propio desplegable (`{ sel }`).

## 5. IF-05 · Ayuda donde se mira

**Estado: ✅ cerrado el 27 de octubre de 2026.**

- **La barra de la protoboard dice una frase corta**: «Clic aísla · H mueve ·
  Rueda acerca» (6 palabras), y el texto largo de cuatro instrucciones se fue al
  `title` del propio elemento. Los avisos de «cable aislado» y compañía también
  se acortaron: antes eran dos líneas explicando qué se ilumina, que es algo que
  se ve.
- **Atajos, y a la vista**: **G** guía, **C** sólo conexiones, **F** recolocar
  fuentes, **L** fijar —en el 2D; en el 3D, G, F y L, que es lo que tiene—. Cada
  tecla va en el *tooltip* de su botón, en los tres idiomas. El atajo **pulsa el
  botón** en vez de llamar a su función, para que la lógica siga en un solo
  sitio; no cuenta escribiendo en un campo, ni con Ctrl/Alt/Meta, ni con un
  desplegable abierto.
- **Pruebas**: `status-text.test.js` 7 (ninguna frase visible pasa de 8
  palabras en español, inglés y japonés; el texto largo sigue en los dos
  diccionarios; cada atajo lleva su tecla) y `t-atajos.cjs` 15 (la barra, los
  tooltips, y las teclas en 2D y 3D, incluido que no se disparen donde no
  deben).

**Nota**: el 3D no tiene barra de estado con frases —sólo la chapa de
verificación—, así que ahí lo que faltaba eran los atajos.

## 6. IF-06 · El 3D como escaparate

**Estado: ◑.** Hecho el 28 oct: **«Capturar imagen»**.

- **«Capturar imagen»**, en el desplegable «Editar» del 3D: guarda
  `montaje-3d.png` con la escena y nada más —ni fondo de página ni barras, porque
  el canvas no las tiene dentro—. Funciona gracias a `preserveDrawingBuffer`,
  que se puso para la guía en PDF; sin eso, la imagen sale vacía.
  `t-captura.cjs` 8 (local y producción): descarga, cabecera PNG, 745 KB (no una
  imagen en blanco) y el aviso de que se guardó.
- **Falta la otra mitad**: la **transición automática de cámara** al terminar una
  traducción, una vez por sesión y desactivable.
- **Por qué no está hecha todavía**: no es sólo mover la cámara — cambia a dónde
  te lleva la app después de traducir, y eso hay que decidirlo con el dueño
  (¿se va solo al 3D, o se ofrece?). Además pide un ajuste nuevo en la tuerca
  para poder desactivarlo, y la tuerca ya tiene nueve grupos.
- **Aceptación**: la mitad de la imagen está cumplida; la de «traducir acaba en
  3D sin pulsar nada» sigue pendiente de esa decisión.

## 7. IF-08 · Brillo del LED y avisos visuales

**Estado: ✅ cerrado el 27 de octubre de 2026.**

**Una corrección al plan**: daba por hecho que el halo era fijo y que había que
hacerlo proporcional a la corriente. **Ya lo era**: `js/sim/solver.js` calcula
`glow = i / 0,02` (con tope en 1,35) y el esquemático, el 2D y el 3D lo usan
desde el principio. Lo que se ha hecho es **comprobarlo**, no rehacerlo:
`t-brillo` mide el radio del halo con tres resistencias (4,7 kΩ → 15,4 · 1 kΩ →
20,7 · 100 Ω → 32) y falla si deja de depender de la corriente.

**Lo que sí faltaba, y está hecho**: la pieza que **se pasa de su hoja de
datos** se pinta marcada, sin tener que seleccionarla y leer el panel.

- `js/sim/limits.js` (nuevo) reduce el juicio a un mapa `id → 'warn' | 'error'`
  con las mismas comparaciones que ya usaba el panel (`checkLimits`). Es puro y
  lo prueba `limits.test.js` 12: sin resultado no marca nada, la resistencia a
  1,1 W es `error`, a media potencia `warn`, los medidores y las piezas al aire
  se saltan, y la corriente negativa cuenta igual.
- Las **dos vistas** leen ese mismo mapa, así que no pueden contradecirse:
  anillo **rojo** y **humo** (tres bocanadas que suben) si se pasa del máximo
  absoluto, anillo **ámbar** de trazos si sólo pasa de lo recomendado. El humo
  se queda quieto y visible con `prefers-reduced-motion`.
- **Matiz honesto**: marca por la **hoja de datos**, que es lo que el Simulador
  puede medir. El ERC (`js/design/erc.js`) trabaja sobre el esquema del
  Traductor y sigue igual; llevarle los valores medidos es otra tarea.

**Pruebas**: `limits.test.js` 12 y `t-brillo` 12 (el ejemplo de serie no marca
nada, el halo baja al subir la resistencia, con 10 Ω la resistencia y el LED se
marcan en rojo y echan humo en el esquemático **y** en el 2D, y al volver a
1 kΩ se desmarca todo).

---

## 8. Orden

```
IF-02, página por página y con `t-skeleton` delante  →  IF-06 (transición de cámara)
IF-03, IF-04, IF-05 e IF-08: hechas el 27 oct.
```

IF-02 va **después** de IF-03/04/05 a propósito: si se unifica el esqueleto
antes, se unifica también la jerga y hay que rehacerlo. Y va página por página
con `t-visual` delante, porque es lo único que puede romper 16 referencias de
golpe.

## 9. Cómo medir que una interfaz es mejor

- **Tiempo hasta el primer montaje**: desde abrir `home.html` hasta ver un
  circuito en 3D. Objetivo < 60 s para alguien nuevo, con el evento
  `traduccion_hecha`.
- **Abandono por página**: con la analítica del plan 06.
- **5 usuarios reales** (compañeros, un profesor): pedirles «monta un LED con
  resistencia» sin explicar nada y anotar dónde se atascan. Vale más que
  cualquier lista de este plan.

## Registro de cambios
- **2026-10-27 (tarde, 5)**: **IF-07 retirado y borrado**, por decisión del
  dueño: «no hace absolutamente nada productivo». Se quitó el módulo
  (`js/aula.js`), sus dos bloques de `css/shell.css`, las cuatro claves de
  idioma, la sonda `t-aula` y la sección 7 de este plan; la numeración pasa a
  7/8/9. No queda código muerto: `grep` de `bw-aula`, `initAula`, `sp-aula` o
  `wireboard.aula` no devuelve nada. El plan vuelve a tener **seis** propuestas.
- **2026-10-27 (tarde, 4)**: **IF-07 vuelve a ◑, y con razón.** Se había marcado
  ✅ el mismo día, pero el plan original pedía seis cosas: están el interruptor,
  la tecla y los rótulos; falta ocultar el inspector, falta el contraste y la
  aceptación de los 3 m nunca se midió. La paleta sigue fuera a propósito. Ahora
  la sección lleva la tabla de las seis, para no volver a contarlas de memoria.
- **2026-10-27 (tarde, 3)**: **el modo aula no llegaba a tres páginas.**
  `home.html`, `protoboard3d.html` y `projects.html` montan la tuerca con
  `initTheme()` directo, sin pasar por `js/shell.js`, y allí estaba el arranque.
  Ahora `initAula()` se llama desde `initTheme()` y `js/aula.js` no importa
  nada. `t-aula` sube a **26** con una sección que recorre las ocho páginas.
- **2026-10-27 (tarde)**: **IF-07 cerrado**, con el interruptor del engranaje
  (`registerSettingsSection`; la cabecera del grupo es el interruptor) y
  `t-aula` en **23 ok**. De paso se arregló un fallo de despliegue que no se veía
  en local: el commit llevaba `js/aula.js` pero no la línea de `js/shell.js` que
  lo arranca, así que en Vercel el modo no hacía nada.
- 2026-10-25: versión inicial tras recorrer las seis páginas en Chrome.
- 2026-10-26: IF-01 e IF-09 hechos; IF-03, IF-04, IF-05 e IF-08 a medias;
  IF-02, IF-06 e IF-07 sin empezar.
- 2026-10-26 (noche, tanda de cierre): IF-08 con la corriente en la vista 2D.
- **2026-10-27 (mañana)**: **IF-07 implementado** salvo el interruptor visible:
  tecla `F` en `js/aula.js`, rótulos del lienzo agrandados en `css/shell.css`,
  y `t-aula` (14 ok). Dos desvíos del plan, razonados en su sección: no se sale
  con `Esc` (ya hace otras tres cosas) y no se esconde la paleta (sin ella no
  se monta nada delante de la clase).
- **2026-10-27**: recortado a lo que queda. IF-01 e IF-09 salen del plan (están
  en `ESTADO.md` §1). **IF-07 pasa de ❌ a ◑**: la base existe (`js/aula.js`,
  `zoom: 1.12` y el asistente escondido); lo que falta es el interruptor, la
  tecla, las patas y el contraste. Añadido el dato de las **5 clases de
  cabecera** que hay que unificar antes de IF-02.
