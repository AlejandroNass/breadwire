# Plan 09 · Interfaces — lo que queda

Fecha: **27 de octubre de 2026**. De las nueve propuestas, **dos se hicieron
enteras** y se quitaron de aquí (su prueba está en `ESTADO.md` §1): **IF-01**
(portada que vende: héroe que rota entre los cuatro entornos, tarjetas con
capturas, `t-home` 23 ok) e **IF-09** (`docs/DISENO.md`, sacado de los tokens
reales de `css/theme.css`).

**Cuatro están a medias** y aquí queda sólo lo que les falta: **IF-03, IF-04,
IF-05 e IF-08**. **IF-02** e **IF-06** no han empezado. **IF-07** (modo Aula)
**quedó cerrado el 27 oct**: tecla `F`, interruptor en el engranaje, rótulos de
las patas un 40 % más grandes, asistente escondido y `t-aula` 23 ok.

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

**Estado: ◑.** Hecho: las pantallas vacías ya tienen acciones (tarjeta «Empieza
por aquí» en el esquema y tarjeta central en 2D/3D con «Ver un ejemplo
montado»); `t-empty` 10 ok, y es también el C-02 del plan 08.

**Falta**: sustituir el **tutorial modal** que aparece al entrar al esquema por
**misiones** en un globo pequeño que se marca solo:

1. Coloca una pila (B) · 2. Coloca un LED (L) · 3. Únelos · 4. Pulsa 2D

- Se puede cerrar, se recuerda que se cerró (`localStorage`, como
  `breadwire.welcome.v1`) y **no** aparece si ya hay un circuito.
- Cada misión se cumple por un hecho del modelo (hay una pieza de tipo pila, hay
  un cable entre dos patas), no por «el usuario pulsó el botón».
- **Aceptación**: entrar al esquema con el lienzo vacío no abre ningún modal;
  el globo desaparece solo al montar el LED; recargar no lo vuelve a enseñar.

## 4. IF-04 · Barra de la protoboard en lenguaje de persona

**Estado: ◑.** Hecho, en 2D y 3D y sin cambiar ningún `id`: «Montaje: Compacto
◀ ▶ Espaciado» (antes «Densidad»), «Más fácil de montar», «Recolocar fuentes» y
la guía destacada como «Guía paso a paso».

**Falta** agrupar en dos zonas:

- **«Placa»** (desplegable): tamaño, número de placas, rieles.
- **«Montaje»**: el deslizador «Compacto ◀──▶ Espaciado» y el interruptor «Más
  fácil de montar» con su explicación al pasar el ratón («Menos cables cruzados;
  tarda unos segundos»).
- «Reset bandas» y «Fijar» al menú contextual o a «Editar».
- **Aceptación**: en una fila de 1366 px caben, como mucho, **6 controles
  visibles** y ninguno se llama «Densidad», «Módulos» ni «Rieles» sin
  explicación al lado.

## 5. IF-05 · Ayuda donde se mira

**Estado: ◑.** Hecho: la barra del esquema dice **una frase corta** y el texto
largo se fue al `title`, en los tres idiomas.

**Falta**:

- Lo mismo en la **barra de la protoboard** (2D y 3D), que es donde más jerga
  queda (I-4).
- **Atajos de teclado visibles** en el *tooltip* de cada botón de la barra. En
  la paleta ya están («B», «L»); en la barra no.
- **Aceptación**: ninguna frase de la barra de estado pasa de **8 palabras** en
  español, inglés y japonés; `tests/i18n.test.js` sigue en verde (toda clave
  nueva, en los dos diccionarios).

## 6. IF-06 · El 3D como escaparate

**Estado: ❌ sin empezar.**

- Al terminar una traducción, **transición automática de cámara** del esquema al
  montaje 3D. Una vez por sesión y se puede desactivar. Es el momento «guau» del
  producto y hoy hay que ir a buscarlo.
- Botón **«Capturar imagen»**: PNG del 3D con fondo limpio, para compartir o
  pegar en un trabajo. (El 3D ya dibuja en WebGL: `canvas.toBlob()` con
  `preserveDrawingBuffer` o un render a un fotograma limpio.)
- **Aceptación**: traducir el ejemplo del LED acaba en 3D sin pulsar nada, y la
  imagen descargada se abre en un visor sin fondo ni barra de estado dentro.

## 7. IF-07 · Modo Aula (pantalla grande)

**Estado: ✅.** Cerrado el 27 oct, con `t-aula` **26 ok**:

- **Tres puertas, un solo estado**: la tecla `F`, `?aula=1` / `?aula=0` y el
  **interruptor del engranaje**. Da igual por dónde se entre: la clase
  `bw-aula`, lo guardado en `wireboard.aula.v1` y la píldora del panel dicen
  siempre lo mismo, porque `setAula()` avisa al interruptor y no al revés.
- **La tecla `F`** funciona en cualquier página y no se dispara mientras se
  escribe (buscador de la paleta, cajetín del asistente) ni con modificadores
  (para no pisar Ctrl+F).
- **Los rótulos crecen de verdad**: `.ref` 13→17 px, `.ref.pinout` 10.5→15 px,
  `.lbl` 11→14, `.pin-lbl` 7→11, `.netview-lbl` 11→15 y sin transparencia. El
  `zoom: 1.12` solo no bastaba: el SVG se dibuja a escala fija.
- **El asistente desaparece**, también si se abre con Ctrl+K estando encendido.
- **El interruptor** es la cabecera del grupo «Modo aula», al final del
  engranaje, con el estado en palabras («Encendido» / «Apagado») en vez de un
  punto de color: esto se mira desde el fondo de un aula. **La cabecera es el
  interruptor, sin acordeón**: `js/theme.js` cuelga el grupo *después* de
  enganchar el acordeón a las cabeceras, así que la nuestra no lo tiene, y una
  cabecera que parece desplegable y no despliega nada sería peor que ninguna.

**Dónde se arranca, y el fallo que costó descubrirlo.** `initAula()` se llama
desde **`initTheme()`**, no desde `js/shell.js`. El primer intento fue al revés
y estaba mal: `home.html`, `protoboard3d.html` y `projects.html` montan la tuerca
por su cuenta (llaman a `initTheme()` directamente) y **no pasan por la cabecera
compartida**, así que en esas tres no había ni interruptor ni tecla. Por eso
`js/aula.js` no importa nada: el que sabe dónde va el grupo es el panel. `t-aula`
§E recorre las ocho páginas para que no vuelva a pasar al añadir una vista.

**Lo que se dejó fuera, y por qué** (las dos primeras son desvíos del plan, no
olvidos):

- **Salir con `Esc`** — en esta aplicación `Esc` ya cierra menús, cancela el
  cable a medias y quita la selección; colgarle además la salida del modo aula
  sacaría al profesor de la proyección cada vez que deselecciona algo. `F`
  enciende y apaga.
- **Ocultar la paleta** — sin la paleta no se puede montar nada delante de la
  clase, que es justo lo que se hace en modo aula. Se esconde lo que no enseña
  (el asistente), no lo que se usa.
- **El contraste con mucha luz y el «modo examen» de los retos**: no son parte
  de «proyectar» y siguen abiertos en `ESTADO.md` §3.2.

**Aceptación**: `t-aula` (26) comprueba que la tecla enciende y apaga, que
guarda, que los rótulos crecen, que el asistente se esconde, que escribir una
«f» en el buscador no lo enciende, que el interruptor del engranaje enciende,
apaga, se anuncia con `aria-pressed` y **no cierra el panel**, y que **las ocho
páginas** traen el interruptor y la tecla. `t-a11y` sigue en verde con la clase
puesta porque sólo cambian tamaños y opacidades, ningún color.

## 8. IF-08 · Brillo del LED y avisos visuales

**Estado: ◑.** Hecho: la **corriente animada** en el esquemático y en la vista
2D del Simulador (es el C-10 del plan 08; `sim-wires.test.js` 21 ok).

**Falta**:

- **LED que brilla de verdad** en 2D y 3D: halo proporcional a la corriente (no
  un `filter: brightness()` fijo).
- **Pieza en rojo** si el ERC la marca, y un humo pequeño si se pasa de
  corriente. Tinkercad lo hace con la resistencia y es lo que más recuerdan los
  alumnos.
- **Cuidado**: esto toca el motor de montaje (`translator.js`, `js/protoboard/`),
  que `AGENTS.md` §2.2 pide no tocar sin una razón medida. Se entra con las 36
  pruebas de `translator.test.js` delante y una medición antes/después.
- **Aceptación**: subir la resistencia del ejemplo del LED apaga el halo de
  forma visible y medible (el halo depende de `wireCurrents`, no de una clase
  CSS).

---

## 9. Orden

```
IF-03 (misiones) → IF-05 (barra 2D/3D) → IF-04 (agrupar) → IF-08 (brillo)
      → IF-02 (por páginas, con t-skeleton) → IF-06 → IF-07
```

IF-02 va **después** de IF-03/04/05 a propósito: si se unifica el esqueleto
antes, se unifica también la jerga y hay que rehacerlo. Y va página por página
con `t-visual` delante, porque es lo único que puede romper 16 referencias de
golpe.

## 10. Cómo medir que una interfaz es mejor

- **Tiempo hasta el primer montaje**: desde abrir `home.html` hasta ver un
  circuito en 3D. Objetivo < 60 s para alguien nuevo, con el evento
  `traduccion_hecha`.
- **Abandono por página**: con la analítica del plan 06.
- **5 usuarios reales** (compañeros, un profesor): pedirles «monta un LED con
  resistencia» sin explicar nada y anotar dónde se atascan. Vale más que
  cualquier lista de este plan.

## Registro de cambios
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
