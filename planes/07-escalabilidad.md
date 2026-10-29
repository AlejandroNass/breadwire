# Plan 07 · Escalabilidad — lo que queda

Fecha: **27 de octubre de 2026**. Cuatro de las nueve tareas se hicieron y se
quitaron de aquí (su prueba está en `ESTADO.md` §1): **E-03** (una sola
representación analógica: `js/analog/convert.js`), **E-04** (el bot con
límites: `api/_lib/store.js`), **E-08** (fuera `eval`: CSP estricta en 11 de 12
páginas) y **E-09** (documentación a dieta: `docs/PROYECTO.md` de 3 253 a 571
líneas).

Quedan cuatro: **E-01, E-05, E-06 y E-07**. **E-02 se cerró el 28 oct** (caché
de un año con las URLs versionadas) y su sección se queda porque cuenta la
excepción de `vendor/` y la trampa que se cobró la prueba.

---

## La buena noticia

La arquitectura escala casi gratis: es estática, no hay servidor propio y la
base de datos son filas de JSON pequeños. Lo que cuesta dinero no es servir
`html` y `js`, es el asistente (llamadas a un modelo) y el almacenamiento de
miniaturas.

| Usuarios activos/mes | Hosting | Base de datos | Bot | Total aprox. |
| --- | --- | --- | --- | --- |
| < 1 000 | Vercel Hobby 0 € (sólo si no es comercial) o Cloudflare 0 € | Supabase 0 € | Gemini gratis | **0 €** |
| ~10 000 | Cloudflare 0 € / Vercel Pro 20 $ | Supabase Pro 25 $ | gratis + caché, quizá 10–30 $ | **≈ 50 $/mes** |
| ~100 000 | Vercel Pro + exceso o Cloudflare 0 € | Supabase Pro + uso ≈ 50–100 $ | 100–300 $ (o WebLLM local, plan 04 · B-10) | **≈ 200–450 $/mes** |

## Lo que va a frenar

Medido hoy, no estimado:

| Problema | Medida | Riesgo |
| --- | --- | --- |
| `translator.js` monolítico | **2 981 líneas, 128 KB**, script clásico, «no se toca» | Nadie (ni humano ni IA) puede cambiarlo con confianza: la v10 llegó con tres rojos |
| `protoboard3d.html` con el JS dentro | **3 218 líneas, 164 KB** | Duplica código del 2D y no se cachea aparte |
| Diccionarios de idioma | `js/i18n.js` **188 KB** y `js/i18n-ja.js` **192 KB**, siempre | Se descargan en todas las páginas aunque el idioma sea español |
| Sin tipos | ~57 000 líneas de JS | Los renombres rompen en silencio |

Lo que está bien: **1 622 comprobaciones automáticas** y 70 sondas; módulos
pequeños por carpeta; los motores (QM, traductor, generador de Blockly, ERC)
son **puros** y se prueban en Node sin DOM; documentación viva.

---

## E-01 · Adelgazar la carga

**Estado: ◑ — empezada el 28 oct por la parte que no toca los diccionarios.**

**Hecho: Blockly ya no viaja con la página.** `digital.html` lo cargaba con un
`<script>` en el `<head>`: **1,1 MB** que se descargaban todos, también quien
nunca abría un bloque. Ahora lo pide `js/digital/arduino/ide.js` la primera vez
que se pulsa «Bloques», con la promesa guardada para no pedirlo dos veces, y el
propio IDE ya sabía decir «no se pudo cargar» si falla. Medido con las
`performance entries` en localhost (sin comprimir): `digital.html` pasa de
**≈3,3 MB a 2,2 MB**. Lo vigila `t-blocks`: comprueba que **no** está al cargar y
que **sí** está al abrir el taller.

**Hecho el 28 (noche): el paquete se minifica.** `build-deploy.js` pasa `js/`
y `css/` por `esbuild` después de copiar y antes de calcular la versión (la
versión tiene que salir de lo que se publica). **3 364 KB → 1 933 KB** en 188
módulos y 14 hojas. Es opcional, como el ofuscador: si `esbuild` no está en el
equipo, se publica sin minificar y el resumen lo dice.

- **Trampa cobrada**: `esbuild` escapa a `\uXXXX` todo lo que no sea ASCII. Sin
  `charset: 'utf8'`, `js/i18n-ja.js` pasaba de 234 KB a **327 KB** — minificar
  lo hacía más grande. Con UTF-8 baja a 219 KB.
- **Lo que se gana, medido en el paquete servido** (bytes decodificados de la
  página y todos sus recursos): `index` 1 430 → **1 299 KB** · `home` 2 048 →
  1 933 · `digital` 1 742 → 1 619 · `protoboard3d` 2 908 → 2 793 · `simulador`
  1 176 → **1 055**.
- **Lo que no se gana**: los diccionarios apenas se reducen (son cadenas, no
  huecos) y `vendor/` no se toca. Siguen siendo el 30 % de cada página.
- **La red que lo vigila**: `t-dist-pages.cjs` (24 ok) carga **las doce
  páginas** del paquete y falla si alguna no responde 200, se queda sin título
  o escribe un error en consola. Es lo que caza un minificador que rompe una
  sola línea; las demás sondas de `dist/` miran una página a fondo y no verían
  a las otras once.

**En producción**: `vercel.json` tiene ya un `installCommand`
(`npm i --no-save esbuild`) para que la minificación llegue al sitio publicado
y no se quede en el equipo de quien construye. El **ofuscador no** se instala:
`translator.js` sigue saliendo en claro, como hasta ahora, y meterlo es una
decisión aparte —cambia lo que reciben todos y la versión que instalaría
Vercel no es la que se probó aquí—.

**Y si el `installCommand` fallara, el despliegue no se rompe**: se probó el
build sin `esbuild` y sin el ofuscador, y publica igual (avisa en el resumen y
`t-dist-pages` sigue en 24 ok). Se pierde el ahorro, no el sitio.

**El SDK que no hace falta (medido, diseñado y NO hecho a propósito).** Con la
nube configurada, `initAccountMenu()` llama a `session.ready()` al arrancar en
**todas** las páginas (`js/auth/account-menu.js`, última línea), y `ready()`
resuelve el cliente, que es `import()` del SDK: **218 KB por visita, también
para quien no tiene cuenta**. El bloque de cuenta vive **dentro** del panel de
la tuerca, así que nadie lo ve sin abrirlo.

Cómo se arregla, en dos pasos:

1. **`hasStoredSession()` en `js/auth/client.js`**: mirar `localStorage` por una
   clave `sb-…-auth-token` (la que escribe el SDK) sin crear el cliente. Si no
   hay ninguna, `ready()` no se llama al arrancar y el bloque se pinta en
   «sin sesión».
2. **Cargar de verdad** cuando toca: al abrir el panel, al pulsar «Entrar» y
   **al volver de Google**.

**La trampa, y por eso no está hecho**: al volver de Google la URL trae
`?code=` y **no hay sesión guardada todavía** — el SDK es justo el que canjea
ese código dentro de `getSession()`. Un corte hecho a la ligera deja el login
a medias: entras, vuelves, y la app te sigue viendo como anónimo. Hay que
excluir ese caso (`location.search` con `code`/`error`, o el `hash` con
`access_token`), y si el SDK cambiara el nombre de su clave, el fallo sería
**silencioso** —usuarios con cuenta a los que se les ignora la sesión y se les
apaga el autoguardado—. Eso no se hace sin poder probarlo contra Supabase de
verdad, y esta noche no se puede.

**Aceptación**: `index.html` sin sesión guardada no pide el SDK (0 peticiones a
`vendor/supabase-js/`); con sesión guardada, sí; volviendo de Google, sí; y
`t-account` 35 sigue en verde.

**Un hallazgo, y no es mío**: con la nube configurada, **todas** las páginas
se descargan `vendor/supabase-js/supabase.mjs` (**218 KB**) al arrancar, porque
`initTheme()` monta el bloque de cuenta y eso restaura la sesión. El propio
`js/auth/client.js` dice en su cabecera que el SDK se pide «la primera vez que
alguien pulsa Iniciar sesión», y con `config.js` vacío no se pide nunca — pero
en producción las claves están puestas. Es el mayor ahorro suelto que queda en
la portada y en el esquema: 218 KB para quien no tiene cuenta. Se arregla
mostrando la cuenta desde lo guardado y pidiendo el SDK sólo al abrir el panel;
es decisión de quien lleva `js/auth/`, así que aquí sólo queda medido.

**Lo que queda, y por qué no se ha hecho hoy:**

- **Por idioma** (lo más rentable): `js/i18n-ja.js` son **230 KB en todas las
  páginas**, también con la interfaz en español, y `js/i18n.js` otros 224. La
  página más ligera hoy pesa 1,1 MB y 454 KB son diccionarios. **Está bloqueado
  por coordinación, no por dificultad**: `js/i18n.js` y `js/i18n-ja.js` los tiene
  la otra mano en vuelo (la portada nueva). Se hace cuando los suelte.
- **Sacar el JS de `protoboard3d.html`** a `js/protoboard3d/*.js`.
- **`protoboard3d.html` es la más pesada: 2,4 MB**, y 1,2 son `three.js` cargado
  de entrada. Se puede pedir después del primer pintado.
- **Aceptación** (sigue pendiente): Lighthouse móvil ≥ 80 en `home.html` e
  `index.html`; primera carga de `index.html` < 1 MB. Con la minificación,
  `index.html` está en **1 299 KB**: los 300 que faltan son, casi enteros, los
  diccionarios (405 KB) y el SDK de Supabase que se pide al arrancar (218 KB).
  Sin tocar esas dos cosas, el objetivo no se alcanza.

**Ojo**: toca las 12 páginas. Se hace **con el árbol commiteado** para poder
volver atrás, y con `t-visual` en verde para saber si se ha movido algo.

## E-02 · Caché agresiva

**Estado: ✅ cerrado el 28 de octubre de 2026** (con una excepción razonada:
`vendor/`, abajo).

Lo que ya había en `vercel.json`: páginas `max-age=0, must-revalidate`;
`img/`, `icons/`, `vendor/` una semana; `/sw.js` `no-cache` con
`Service-Worker-Allowed: /`; `/api/` `no-store`.

**Lo que se hizo.** `css/` y `js/` pasan a `max-age=31536000, immutable`, y para
que eso sea seguro —sin eso, `immutable` deja la versión vieja pegada un año—
`tools/build-deploy.js` escribe la versión del despliegue en las URLs:

- **Una sola versión para todo** (`?v=bw-…`, la misma que ya llevaba el service
  worker, sacada del contenido publicado), **no un hash por archivo**. Con hash
  por archivo hay que subir el del padre cada vez que cambia un hijo, o el padre
  cacheado sigue pidiendo el hijo viejo: eso es un grafo de hashes y aquí no
  hace falta.
- Se versionan **610 referencias**: el HTML (`src=`/`href=`), los módulos
  (`from './x.js'`, `import('./x.js')` y `new URL('./x.js', import.meta.url)`,
  que es como se piden el Worker de «más fácil» y los catálogos JSON) y la lista
  `CORE` del service worker, para que su precarga pida lo mismo que las páginas.
- **El build aborta** si alguna referencia versionada apunta a un archivo que no
  está: un `?v=` mal puesto no da error al construir, da un 404 en el navegador
  y deja la página sin JavaScript.
- **`vendor/` se queda como estaba** (una semana). Su `importmap` mapea un
  **prefijo** (`three/addons/` → `./vendor/three/addons/`) y un prefijo no
  admite `?v=`: se versionaría la mitad y quedaría peor. Además su versión está
  fijada y no cambia entre despliegues.

**Prueba**: `tools/t-cache.cjs` (7 ok, 11 s, sonda de `dist/`). Sirve `dist/`
**con las cabeceras de `vercel.json`** —el servidor de desarrollo no las pone y
la prueba no mediría nada— y cuenta las peticiones en el servidor, no en el
navegador: la segunda visita pide **0 archivos** de `css/` y `js/` y sí revalida
el HTML. Ojo, trampa cobrada: bloquear el service worker con `context.route`
apaga la caché HTTP del contexto entero y la sonda mediría cero siempre; se
anula el registro del worker en la página.

**Aceptación**: cumplida para `css/` y `js/` (0 peticiones en la segunda
visita); `vendor/` sigue en una semana, que es lo que permite su importmap.

## E-05 · Supabase en serio

**Estado: ◑ — lo que queda es del dueño.**

Hecho: los índices (`projects_owner_updated`, `projects_public` parcial),
miniaturas en WebP 480×300, y `.github/workflows/supabase-keepalive.yml` (una
consulta al día para que el plan gratuito no se pause).

**Falta**: el **plan Pro** (25 $/mes) cuando haya usuarios —quita la pausa y da
copias diarias— y comprobar que el `keepalive` tiene la cadena de conexión en
los *secrets*, porque sin ella no hace nada.

## E-06 · Partir `translator.js` sin cambiar su conducta

**Estado: ◑ — la red de seguridad está puesta (28 oct); el corte no ha
empezado.** Es la deuda más grande del proyecto.

- Convertirlo en módulos ES (`js/translator/placement.js`, `routing.js`,
  `verify.js`, `ease.js`) **con una envoltura** `translator.js` que siga
  exponiendo lo mismo en `window` para las tres páginas.

**Hecho el 28 oct: el traductor está congelado.**

- `tests/fixtures/translator-golden.json` guarda **60 casos** (los cuatro
  circuitos de los ejemplos × las cinco disposiciones de placa × tres o cinco
  densidades; el medidor de desfase sólo en las de dos o más placas, porque no
  cabe en una). Son **las opciones de la aplicación**
  (`optimize: true, optimizeIterations: 1200` y el ruteo geométrico), no las de
  la prueba: congelar una ruta que el usuario no recorre no protege nada.
- De cada caso se guarda la **huella SHA-256 del volcado canónico** —que es la
  igualdad bit a bit que pedía este plan— más cuatro invariantes (piezas,
  puentes, longitud, problemas). El volcado entero son 2 MB y no se revisa; la
  huella son **8 KB** y el rojo dice *qué* se movió: «`phaseMeter 2x2 0.1` —
  longitud 659 → 415».
- `tools/make-translator-golden.cjs` lo regenera (`--dump "caso"` vuelca uno
  entero para depurar) y `tools/_golden-cases.cjs` tiene la matriz, compartida
  con la prueba para que no se separen.
- **La red se probó en rojo a propósito**: se desactivó el ruteo geométrico en
  una copia y la prueba se puso en rojo nombrando los casos afectados con su
  delta («longitud 600 → 405»); después se restauró `translator.js` bit a bit
  (md5 comprobado).
- `translator-golden.test.js` 2 · tarda **61 s**, así que va marcada `slow` y
  `--fast` no la corre. Durante el corte: `node tools/test.js golden`.

**Lo que falta**: el corte en módulos. Sigue siendo del dueño y de la otra mano
(`translator.js` es suyo): aquí sólo se ha puesto el arnés.

- **Aceptación**: `translator.test.js` 36 en verde y los 60 *golden* idénticos,
  con las tres páginas montando igual que antes.

## E-07 · Tipos sin compilar

**Estado: ◑ base hecha, falta la decisión.**

Hecho: `jsconfig.json` con `checkJs` por fichero y `// @ts-check` en 6 módulos
puros.

**Falta**: ir añadiendo módulos y un paso de CI con
`npx -p typescript tsc -p jsconfig.json`. Eso exige aceptar `typescript` como
dependencia de desarrollo, y el proyecto no tiene `package.json` **a
propósito**. **Decisión del dueño.**

**Aceptación**: el CI falla si un módulo marcado con `@ts-check` deja de
tipar bien.

---

## Registro de cambios

- 2026-10-25: versión inicial; tamaños medidos con `du`/`wc`.
- 2026-10-26: E-03, E-04, E-08 y E-09 hechos y medidos; E-02 y E-05 a medias.
- **2026-10-27**: recortado a lo pendiente; fuera las dos tablas de estado que se
  contradecían (una daba E-01 como 🔴 y otra como ❌). Medidas actualizadas:
  `translator.js` 2 981 líneas / 128 KB, `protoboard3d.html` 3 218 / 164 KB,
  diccionarios 188 + 192 KB, `docs/PROYECTO.md` 571 líneas.
- **2026-10-28 (noche, 3)**: **el paquete se minifica** (3 364 → 1 933 KB en
  `js/` y `css/`), con `t-dist-pages` vigilando las doce páginas. Queda medido
  el mayor ahorro suelto: 218 KB del SDK de Supabase en todas las páginas.
- **2026-10-28 (noche, 2)**: **E-02 cerrada.** `css/` y `js/` a un año
  `immutable` con la versión del despliegue en la URL (610 referencias: HTML,
  módulos y la lista del service worker), y `t-cache` mide la segunda visita:
  0 peticiones. `vendor/` se queda en una semana porque su importmap es un
  prefijo y no admite `?v=`.
- **2026-10-28 (noche)**: **E-06 deja de estar bloqueada.** El traductor está
  congelado en 60 casos (`translator-golden.test.js`, 61 s, marcada `slow`) con
  las opciones de la app, y la red se probó **en rojo a propósito** desactivando
  el ruteo geométrico. Falta el corte en módulos, que es de la otra mano.
- **2026-10-28**: E-01 empezada por la parte segura — **Blockly fuera de la
  primera carga** de `digital.html` (−1,1 MB, de ≈3,3 a 2,2 MB medidos). Pesos
  reales de hoy: `digital` 2 235 KB · `index` 1 430 · `simulador` 1 116 ·
  `protoboard3d` 2 439 (1 243 de `three.js`) · `home` 1 632. Los diccionarios
  (224 + 230 KB) son el siguiente bocado y esperan a que la otra mano suelte
  `js/i18n.js`.
