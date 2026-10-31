# Sistema de diseño de breadwire

Plan 09 · IF-09 · 26 oct 2026. **Léelo antes de añadir un botón, un panel
o un color.** Sin esto, cada persona (o cada agente de IA) inventa su propio
botón y la app acaba con cinco estilos distintos.

Todo sale de `css/theme.css`. Si un valor no está aquí ni allí, no se usa.

---

## 1. Color: sólo tokens

Nunca un color escrito a mano en una regla nueva: siempre la variable. Así
funciona en los ocho temas (`default` «Arcilla», `ivory` «Marfil»,
`dark`, `light`, `midnight`, `neon`, `sepia`, `toast`) sin tocar nada.

| Uso | Token | Notas |
| --- | --- | --- |
| Fondo de página | `--bg`, `--bg2` | `body` siempre con `background:var(--bg)` |
| Superficie, tarjeta | `--surface`, `--glass-1…3`, `--glass-solid` | Las de cristal van con `backdrop-filter:blur(var(--blur-2))` |
| Borde | `--border`, `--border-hi`, `--glass-border` | 1 px |
| Texto | `--text` (principal), `--text-dim` (secundario), `--text-mute` (pistas, rótulos) | `--text-mute` nunca para texto que haya que leer para usar la app |
| Acento | `--accent`, `--accent-rgb`, `--accent-ink` | `--accent-ink` para **texto** en color de acento: es la versión que pasa AA en los temas claros |
| Estados | `--ok`, `--warn`, `--err`, `--info` y sus `-rgb` | verde = bien/digital, ámbar = beta/aviso, rojo = error |
| Lienzos | `--canvas-bg`, `--canvas-grid`, `--canvas-ink`, `--canvas-ink2`, `--wire-ink` | Dentro de los SVG del esquema |
| Protoboard | `--bread-miga`, `--bread-crust`, `--metal-copper`, `--metal-solder` | Las piezas físicas del logo y de las ilustraciones |

Transparencias: `rgba(var(--accent-rgb),.14)` para fondos de botón de acento,
`.5`–`.6` para su borde. Es el patrón de toda la app.

**Contraste**: texto ≥ 4,5:1 e iconos ≥ 3:1 en `light`, `ivory` y `sepia`
(lo mide `tools/t-a11y.cjs`). Si un texto nuevo sale en un tema claro, pásala.

**La escala se comprueba sola**: `node tools/audit-style.cjs` abre las once
páginas a 1280 y 390 y mira el estilo calculado de todo lo que se pinta. Está en
la puerta (`cover-all`), así que un valor impar nuevo la pone en rojo.

## 2. Tipografía

| Token | Para |
| --- | --- |
| `--sans` (Familjen Grotesk) | Todo el texto de la interfaz |
| `--mono` (JetBrains Mono) | Cifras, valores, atajos (`kbd`), rótulos en versalitas de las barras |
| `--serif` | Sólo títulos grandes en los temas «Arcilla» y «Marfil» (lo pone `theme.css`, no se pide a mano) |

Tamaños de uso: 11–12 px rótulos en versalitas (`letter-spacing:.08–.16em`),
13–14 px texto de panel, 15–16 px texto de lectura, `clamp()` para títulos de
portada. Pesos: 400, 500, 600. Nada de 700+ salvo cifras grandes.

## 3. Espaciado y radios

- Escala ideal: **4 · 8 · 12 · 16 · 24 · 32** px. Un número fuera de la escala
  necesita una razón (y normalmente es un 14 que debería ser 12 o 16).
- **Lo que se exige es la rejilla de 2 px** (valores pares). No es una rebaja: es
  lo que la app usa de verdad y lo que `tools/audit-style.cjs` mide sobre las
  once páginas. Medido el 31 de octubre: con la escala ideal salían **2 047
  elementos «fuera»**, y casi todos eran pares coherentes (6, 10, 14, 20, 22)
  que llevan ahí desde el principio; lo que no se sostenía eran los impares —
  un 5 al lado de un 6— y ésos sí se arreglaron (283 valores en 13 ficheros).
  Los **1 175 elementos** que quedan en la media escala son deuda medida, no un
  aprobado: migrarlos al 4 es trabajo pendiente, y el auditor los cuenta cada
  vez para que la distancia no se olvide.
- Radios: 8 px controles pequeños, 12 px botones de cabecera y tarjetas de
  menú, 14–16 px tarjetas grandes y diálogos, `999px` pastillas. En la rejilla,
  cualquier par de 2 a 20.
- **Tamaños de letra**: entre 11 y 16 px, o 18 o más para títulos. Un 17 no es
  ni una cosa ni la otra y el auditor lo rechaza.
- **Pesos**: 400, 500 y 600. `b` y `strong` se fijan a 600 en `theme.css`
  porque el navegador los pone en 700 por su cuenta.

## 4. Botones

| Tipo | Aspecto | Cuándo |
| --- | --- | --- |
| **Principal** | Relleno de acento, texto oscuro (o blanco en Arcilla/Marfil) | Una sola acción por pantalla: la que se espera que se pulse |
| **Secundario** | Cristal (`--glass-2`) + borde `--glass-border`, texto `--text` | Alternativas a la principal |
| **De acento suave** | `rgba(var(--accent-rgb),.14)` + borde de acento, texto `--accent-ink` | Acciones de un panel (Abrir, Ver las plantillas) |
| **Herramienta** | Transparente, texto `--text-dim`; activo con fondo de acento suave | Barras de herramientas |

- **Alto mínimo 40 px en pantallas táctiles** (`@media (pointer:coarse)` en
  `theme.css`). En escritorio, 32–36 px en barras densas.
- Foco visible siempre: `outline:2px solid var(--accent-ink);outline-offset:2–4px`.
- Deshabilitado: `opacity:.45` y `cursor:not-allowed`; nunca esconder lo que
  existe (si no aplica, se dice por qué en el `title`).
- Un botón con sólo icono lleva `aria-label` **y** `title`.

## 5. Iconos

- Un solo juego: trazo, `viewBox="0 0 24 24"`, `fill="none"`,
  `stroke="currentColor"`, **`stroke-width="1.8"`** (1,9 en barras muy densas),
  `stroke-linecap="round"` y `stroke-linejoin="round"`.
- Tamaño de pintado 18–22 px, siempre con `width`/`height` en el CSS (un
  `<svg>` sin tamaño se estira a todo su contenedor: pasó en la portada).
- Decorativos con `aria-hidden="true"`.

## 6. Movimiento

- Duraciones `--dur-1…3` (≈ 120 / 200 / 320 ms) y curvas `--ease-out`,
  `--ease-in-out`. Más de 400 ms sólo en la portada y en transiciones de cámara.
- **Todo bajo `@media (prefers-reduced-motion:no-preference)`**, o con su
  versión quieta en `reduce`.
- **Nada que haya que leer entra desde `opacity:0`.** Una pestaña en segundo
  plano congela las animaciones y el texto se quedaría invisible (pasó en la
  portada, 25 oct). La animación de entrada mueve (`transform`), no aparece.
- Lo que se mueve en bucle (la escena de la portada, el fondo) se para con la
  pestaña oculta.

## 7. Cuándo usar qué contenedor

| Necesito… | Uso | No uso |
| --- | --- | --- |
| Confirmar algo que borra trabajo | `window.confirm` con texto traducido, o `<dialog>` nativo | Un aviso que se cierra solo |
| Un selector o formulario corto | `<dialog>` nativo (foco y Escape gratis) | Un modal hecho a mano |
| Decir que algo salió bien | Una línea en la barra de estado o un *toast* de 3 s | Un modal |
| Un panel con datos de la pieza | El inspector de la derecha | Un emergente sobre el lienzo |
| Enseñar a usar algo | Una misión pequeña que se marca sola al hacerla | Un tutorial a pantalla completa que tapa la app |

## 8. Texto

- Fuente en español; cada texto visible nuevo con su clave en `js/i18n.js` y
  `js/i18n-ja.js` (la clave es el texto exacto). `tools/t-i18n-scan.cjs` lo vigila.
- Frases cortas, en segunda persona, sin jerga: «Más fácil de montar», no
  «Optimizar heurística».
- Barra de estado: **una frase** de ≤ 8 palabras. Lo largo, a la ayuda.

## 9. Cabecera y navegación (reglas de la casa)

- La cabecera es de la **marca y la tuerca**; nada más (`AGENTS.md` §2.4).
- No se cambia de entorno desde dentro de un entorno: se vuelve por el pan
  (la marca) a la portada (§2.5).

## 10. Antes de dar por buena una pantalla

1. Se ve bien en `default`, `ivory` y `light` (los tres temas más distintos).
2. A 390 × 844 no hay desplazamiento lateral (`tools/t-mobile.cjs`).
3. 0 textos sin traducir (`tools/t-i18n-scan.cjs`).
4. Accesibilidad en verde (`tools/t-a11y.cjs`).
5. Si es una pantalla nueva: una sonda propia que mire lo que se **ve**, no
   sólo que el elemento exista (como `tools/t-home.cjs`).
