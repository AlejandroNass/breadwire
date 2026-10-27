# Plan 09 · Interfaces mejores

Fecha: 25 oct 2026 · Leer antes `00-LEEME.md`. Respeta las reglas de la casa:
**la cabecera es de la marca y de la tuerca** (AGENTS.md §2.4) y **no se cambia
de entorno desde dentro de un entorno** (§2.5). Donde una propuesta choca con
una regla, se dice y la decisión es del dueño.

Base: recorrido en Chrome el 25 oct a 1366 × 768 y 800 × 600, en español, por
`home.html`, `index.html`, `protoboard.html`, `protoboard3d.html`,
`simulador.html` y `digital.html`.

---

## 1. Diagnóstico

**Lo bueno** (no tocar): tema oscuro cálido coherente («Arcilla»), tipografía
cuidada, el logo, el lienzo del simulador (colores por red, valores sobre cada
pieza: se entiende de un vistazo), la tabla de verdad del digital (limpia, con
la expresión mínima abajo), accesibilidad y móvil ya trabajados (P1-06, P1-07).

**Lo que falla**, por orden de impacto:

| # | Problema | Dónde | Impacto |
| --- | --- | --- | --- |
| I-1 | La portada **no enseña el producto**: logo + una frase + «Empezar», y el valor (los tres entornos, plantillas) está escondido en un cajón lateral | `home.html` | Quien llega no sabe qué hace breadwire ni por qué quedarse |
| I-2 | **Tres entornos, tres interfaces distintas**: el Traductor tiene barra arriba y paleta a la derecha; el Simulador, paleta a la izquierda e inspector a la derecha; el Digital, barra de menús con dos filas de botones | todas | Hay que aprender la app tres veces |
| I-3 | **Pantallas vacías**: el 2D y el 3D abren con una protoboard vacía y un aviso pequeño en una esquina; el esquema, con un lienzo vacío | `index`, `protoboard`, `protoboard3d` | El primer minuto decide si alguien se queda |
| I-4 | **Jerga en la barra de la protoboard**: «Tamaño», «Módulos 1×1», «Densidad 10 %», «Rieles», «Cables», «Más fácil», «Reset bandas», «Fijar» en una sola fila | `protoboard*.html` | Un principiante no sabe qué tocar |
| I-5 | Iconos sin texto arriba a la derecha de la portada (ⓘ, birrete, tuerca) | `home.html` | No se adivina qué abre el birrete |
| I-6 | La barra de estado de abajo lleva **instrucciones largas** en letra pequeña | `index.html`, `protoboard.html` | Nadie las lee; la ayuda está donde no se mira |
| I-7 | El icono de Plantillas sale de 332 px | `home.html` | Ver plan 05 U-03 |
| I-8 | El tutorial aparece como modal al entrar al esquema, antes de ver nada | `index.html` | Interrumpe; enseña la interfaz en vez de enseñar a hacer algo |

---

## 2. Propuestas

### IF-01 · Portada que vende en 5 segundos (I-1, I-5, I-7) ✅
- **Ficheros**: `home.html`, `css/home.css`.
- Encima del pliegue: titular («Dibuja un esquema. breadwire te dice dónde va
  cada cable.»), botón principal «Probar con un ejemplo» (abre el semisumador
  o el LED **ya montado en 3D**) y secundario «Empezar en blanco».
- Debajo, **las tres tarjetas de entorno visibles** (no en cajón), cada una
  con una captura real (`docs/breadboard-3d.png`, `docs/digital-2d.png`,
  `docs/schematic.png` ya existen) y una línea de qué hace.
- Fila de plantillas con su nivel y tiempo (ya existe el selector: sacarlo al
  cuerpo de la página).
- Iconos de arriba con `title` y, en escritorio, con texto («Ayuda»,
  «Aprender», ajustes).
- **Aceptación**: prueba de 5 segundos con 3 personas que no conozcan el
  proyecto: tras ver la portada 5 s, saben decir qué hace.

### IF-02 · Un esqueleto común para los tres entornos (I-2) — prioridad 2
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
- **Paleta siempre a la izquierda** con buscador arriba (el Simulador ya lo
  hace así; el Traductor la tiene a la derecha).
- **Inspector siempre a la derecha**: propiedades de la pieza elegida,
  pestañas «Revisión» (ERC), «Piezas» (BOM), «Asistente» (bot).
- **Vistas siempre arriba a la derecha** de la barra: Esquema · 2D · 3D (y
  Tabla en el digital). Hoy cada entorno las pone en otro sitio.
- El menú de dos filas del Digital se queda (lo pide la cobertura) pero
  **dentro** de la barra única, no como una fila más.
- Hacerlo con un `css/workspace.css` común y clases (`.ws-palette`,
  `.ws-canvas`, `.ws-inspector`, `.ws-bar`) aplicadas página a página, una por
  semana, con la sonda visual (U-07) para no romper nada.
- **Aceptación**: en las tres páginas la paleta, el lienzo, el inspector y las
  vistas están en el mismo sitio (comprobado midiendo `getBoundingClientRect`
  en una sonda).

### IF-03 · Primer minuto guiado por hacer, no por mirar (I-3, I-8) ◑
- Sustituir el tutorial modal por **misiones**: «1. Coloca una pila (B)»,
  «2. Coloca un LED (L)», «3. Únelos», «4. Pulsa 2D» — en un globo pequeño que
  se marca solo al cumplirse y que se puede cerrar.
- Pantalla vacía con acción: en el centro del lienzo vacío, tres botones
  grandes: «Abrir un ejemplo», «Pedírselo al asistente», «Empezar a dibujar».
- 2D/3D sin esquema: lo mismo, no un aviso en la esquina (plan 08 C-02).

### IF-04 · Barra de la protoboard en lenguaje de persona (I-4) ◑
- Agrupar en dos zonas:
  - **«Placa»** (desplegable): tamaño, número de placas, rieles.
  - **«Montaje»**: un único deslizador «Compacto ◀──▶ Espaciado» (hoy
    «Densidad») y un interruptor «Más fácil de montar» con descripción al pasar
    el ratón («Menos cables cruzados; tarda unos segundos»).
- Botón destacado: **«Guía paso a paso»** (es la función estrella y hoy está
  como un botón más).
- «Reset bandas» y «Fijar» al menú contextual o a «Editar».

### IF-05 · Ayuda donde se mira (I-6) ◑
- Barra de estado: **una frase** de ≤ 8 palabras que cambia con la herramienta
  («Cable: pulsa una pata y luego otra»). El texto largo pasa a la ayuda (`?`).
- Atajos de teclado visibles en el *tooltip* de cada botón (ya están en la
  paleta, como «B», «L»: extender a la barra).

### IF-06 · El 3D como escaparate
- Al terminar una traducción, transición automática de cámara del esquema al
  montaje 3D (una vez; se puede desactivar). Es el momento «guau» del producto
  y hoy hay que ir a buscarlo.
- Botón «Capturar imagen» (PNG del 3D con fondo limpio) para compartir.

### IF-07 · Modo «Aula» (pantalla grande)
- Tecla `F` o botón: oculta paleta e inspector, agranda textos y patas, y
  alto contraste. Para proyectar en clase.

### IF-08 · Corriente animada y feedback visual (enlaza con plan 08 C-10)
- LED que «brilla» de verdad (halo proporcional a la corriente) en 2D y 3D;
  pieza en rojo si el ERC la marca; humo pequeño si se pasa de corriente
  (Tinkercad lo hace con la resistencia y es lo que más recuerdan los alumnos).

### IF-09 · Sistema de diseño escrito ✅
- `docs/DISENO.md`: colores (tokens de `css/theme.css`), tamaños de botón,
  iconos (un solo juego, trazo 1,8 como los de la portada), espaciado (4/8/12/16/24),
  estados (hover, activo, deshabilitado), cuándo usar modal y cuándo no.
  Sin esto, cada agente de IA inventa su propio botón.

---

## 3. Orden

```
U-03 (plan 05) → IF-01 → IF-03 → IF-04 → IF-05 → IF-09 → IF-02 (por páginas) → IF-06 → IF-08 → IF-07
```

IF-02 es el más caro y el que más riesgo tiene de romper sondas: hacerlo
**después** de tener la sonda visual (plan 05 U-07) y una página por vez.

## 4. Cómo medir que una interfaz es mejor

- **Tiempo hasta el primer montaje**: desde abrir `home.html` hasta ver un
  circuito en 3D. Objetivo < 60 s para alguien nuevo. Medir con el evento
  `traduccion_hecha` de U-05.
- **Abandono por página**: con la analítica de U-05.
- **5 usuarios reales** (compañeros, un profesor): pedirles «monta un LED con
  resistencia» sin explicar nada y anotar dónde se atascan. Vale más que
  cualquier lista de este plan.

## Estado verificado · 26 oct 2026 (tarde)

| Tarea | Estado | Evidencia |
| --- | --- | --- |
| IF-01 · portada que vende | ✅ | Héroe que rota entre los cuatro entornos (titular, resumen, escena y pasos), mascota animada, cuatro tarjetas con capturas en el tema breadwire y guía interactiva de cada entorno; `t-home` 23 ok (también en móvil) |
| IF-02 · esqueleto común | — | Pendiente (prioridad 2) |
| IF-03 · primer minuto | ◑ | Pantalla vacía con acciones hechas (`t-empty` 10 ok); las «misiones» del tutorial siguen pendientes |
| IF-04 · barra en lenguaje de persona | ◑ | «Compacto ◀ ▶ Espaciado», «Más fácil de montar», «Recolocar fuentes», «Guía paso a paso» destacada; falta agrupar en «Placa» / «Montaje» |
| IF-05 · ayuda donde se mira | ◑ | La barra del esquema ya dice una frase corta y el texto largo va al `title`; faltan los atajos en todos los *tooltips* |
| IF-06 · el 3D como escaparate | — | Pendiente |
| IF-07 · modo Aula | — | Pendiente |
| IF-08 · corriente y feedback | ◑ | Corriente animada en el Simulador (C-10); el halo del LED en 2D/3D sigue pendiente |
| IF-09 · sistema de diseño | ✅ | `docs/DISENO.md` sacado de los tokens reales de `css/theme.css` |
| (nuevo) entorno 4 · Análisis de circuitos | ✅ | `circuitos.html` + `js/circuitos/`: CC y CA con fasores, Thévenin, diagrama fasorial y calculadora; en la portada, el menú y las plantillas. Detalle en `COORDINACION.md` §7.2 |
| (nuevo) temas | ✅ | Siete temas base distintos, «Color propio» con selector de gama completa, cuatro secretos (Neón → Medianoche → Noche azul) y contraste automático del texto sobre el acento; `t-a11y` 13 ok |

## Estado verificado · 26 oct 2026

| Tarea | Estado | Qué se hizo y cómo se comprobó |
| --- | --- | --- |
| IF-01 · portada | ✅ | Héroe a dos columnas (titular, «Empezar» con borde de corriente, ondas, brillo e imán; «Probar con un ejemplo» que abre el LED **montado en 3D**), escena animada esquema → protoboard → LED encendido, fondo de huecos con pulsos, las tres tarjetas de entorno con capturas reales (`tools/shots-home.cjs`, 62 KB las tres), fila de plantillas y pie. Rótulos en los iconos de cabecera. Nada que se lea depende de una animación (lección del primer intento). `tools/t-home.cjs` 23 en Chrome: texto visible en los ocho temas, la escena recorre sus pasos, el LED brilla de verdad, movimiento reducido, móvil sin desbordar |
| IF-02 · esqueleto común | ❌ | Sin empezar: es el más caro y necesita la sonda visual (ya existe, U-07) y el árbol commiteado |
| IF-03 · primer minuto | ◑ | Tarjetas de estado vacío hechas (ver C-02, `t-empty` 10). Falta sustituir el tutorial modal por misiones |
| IF-04 · barra de la protoboard | ◑ | Versión prudente: «Montaje: Compacto ◀ ▶ Espaciado», «Más fácil de montar», «Recolocar fuentes» y la guía destacada como «Guía paso a paso», en 2D y 3D sin cambiar ningún `id`. Falta agrupar en desplegables «Placa» / «Montaje» |
| IF-05 · ayuda donde se mira | ◑ | Barra del esquema con una frase corta y la explicación entera en el `title`, en los tres idiomas. Falta la barra de la protoboard |
| IF-06 · el 3D como escaparate | ❌ | Sin empezar |
| IF-07 · modo aula | ❌ | Sin empezar |
| IF-08 · brillo y avisos visuales | ◑ | La corriente animada del Simulador (plan 08 · C-10) cubre parte; falta el brillo del LED y el rojo del ERC en 2D/3D |
| IF-09 · sistema de diseño | ✅ | `docs/DISENO.md`: tokens de color, tipografía, espaciado, botones, iconos, movimiento («nada que se lea entra desde opacidad 0»), contenedores y la lista de comprobación de una pantalla |
| I-7 · icono de Plantillas | ✅ | Plan 05 · U-03 |
| (nuevo) cables del Simulador encima de otros | ✅ | Ver plan 08 · C-10 |


## Registro de cambios
- 2026-10-25: versión inicial tras recorrer las seis páginas en Chrome.
- 2026-10-26 (tarde): IF-01 e IF-09 cerrados; IF-03, IF-04, IF-05 e IF-08 a medias con lo que falta anotado.
- 2026-10-26: IF-01 e IF-09 hechos; IF-03, IF-04, IF-05 e IF-08 a medias; IF-02, IF-06 e IF-07 sin empezar.
- 2026-10-26 (noche, verificación): IF-01 al día (cuatro entornos); dos filas nuevas: entorno 4 y temas.
