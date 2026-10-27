# Plan 05 · Urgentes: lo que hay que hacer antes que cualquier función nueva

Fecha: 25 oct 2026 · Leer antes `00-LEEME.md` · Mismo formato de tareas (ID,
depende de, ficheros, pasos, aceptación, prueba).

Estado medido al escribir este plan (no copiado de otros planes):

> **Actualización del 26 oct 2026 (tarde).** Las cifras de abajo son las del 25.
> Hoy, con los planes 05–09 cerrados: `node tools/test.js --fast` → **69 suites ·
> 1595 comprobaciones · 0 fallos** (completa: **71 · 1603**) y las **64
> sondas de Chrome en verde**; `dist/` con 226 ficheros y 0 fallos. `git status`
> tiene
> **más de cien ficheros** sin commitear, que es la limpieza del árbol y la
> verificación del 26 oct (van en su propio commit, antes del remoto). Sigue sin
> haber remoto. La versión de trabajo es **`1.0.0-beta.3`**; las etiquetas
> `v1.0.0-beta.1` y `beta.2` se quedan donde están, porque son historia.

- `node tools/test.js --fast` → **60/60 suites · 1500 comprobaciones · 0 fallos**.
- `git status` → **24 ficheros modificados o borrados sin commitear** y dos
  nuevos sin rastrear (`tests/translator-v10.test.js`, `tools/t-translator-v10.cjs`).
  Entre ellos `translator.js`, `protoboard3d.html` y `docs/PROYECTO.md`: el
  trabajo de toda la tarde del 25 oct.
- `git remote -v` → **vacío**. El único sitio donde existe breadwire es este disco.
- Ni el repo ni los planes registran **ninguna URL publicada** (P0-04 dejó el
  *preview* de Vercel pendiente del dominio): por lo que consta, nadie la ha
  usado fuera de este PC. Si sí está publicada, anotar aquí la URL.

Regla de este plan: **nada de U-xx es una función**. Son cosas que, si fallan,
hacen perder trabajo, dinero o credibilidad. Se hacen en orden y en días, no en
semanas.

---

## U-01 · Commit de lo que hay y repositorio remoto privado ✅
- **Hecho el 26 oct (noche)**: pasos 4 y 5. Repositorio privado
  `https://github.com/AlejandroNass/breadwire` creado por el dueño; `origin`
  configurado; `master` subido con `git push -u origin master` y la etiqueta con
  `git push --tags`. 18 commits + `v1.0.0-beta.1` en el remoto.
  **La prueba de aceptación pasó y encontró un fallo**: el primer clon limpio
  daba `70/71 suites · 1613 ok · 1 fallo` porque no había `.gitattributes` y
  `core.autocrlf=true` reescribía `js/bot/catalog.json` a CRLF mientras la
  prueba lo comparaba con el catálogo regenerado en LF. Cerrado en `dcc562c`
  (`.gitattributes` con `* text=auto eol=lf` + la prueba normaliza `\r\n`), y
  el clon limpio queda en **71/71 · 1614 ok · 0 fallos**.
- **Hecho el 25 oct (noche)**: pasos 1–3. Todo lo que había está en commits
  separados por tema (traductor v10, cable del 3D, engranaje, asistente,
  portada, planes), `git status` limpio y `per.json`, `.tmp-check/` y los
  `tmp-*` de la raíz borrados. Etiqueta `v1.0.0-beta.1`.
- **Por qué**: un disco que muere, un `rm` equivocado o un agente que reescribe
  `translator.js` y se pierde la versión v10. `backup/` no es copia: está en el
  mismo disco.
- **Depende de**: nada. **Lo hace el dueño** (necesita su cuenta de GitHub).
- **Pasos**:
  1. `git status` y revisar que no entra nada prohibido:
     `git status --short` y comprobar que no aparece ninguna carpeta pesada
     (`tmp-*`, `.tmp-check/`).
  2. Añadir a `.gitignore`: `tmp-*.png`, `tmp-*.cjs`, `.tmp-check/`,
     `.wbapp_*.genie`, `per.json` (si no es del proyecto), `.claude/`.
  3. `git add -A && git commit -m "Estado del 25 oct noche: traductor v10, cable 3D a plomo, Blockly"`.
  4. Crear repositorio **privado** en GitHub (`gh repo create breadwire --private --source . --push`).
  5. Comprobar que la acción de CI arranca y sale en verde.
- **Aceptación**: `git status` limpio; `git remote -v` con `origin`; la pestaña
  Actions muestra el job `rapido` en verde.
- **Prueba**: clonar el repo en otra carpeta y correr `node tools/test.js --fast` ahí.

## U-02 · Copia fuera del disco de lo que git no guarda ◑ (hecha, falta que suba)
- **Hecho el 26 oct (noche)**: `C:\Users\Alejandro\OneDrive\breadwire-respaldo\`
  con `.workbuddy-ai/` y `backup/` (**460 ficheros, 12 MB**) y un `LEEME.txt` que
  explica qué es y cómo se restaura. **Falta lo que no se puede comprobar desde
  aquí**: OneDrive no estaba corriendo (ni proceso ni carpeta `Documents` con
  contenido), así que la copia todavía **no ha salido del disco**. Se da por
  buena cuando aparezca en `onedrive.live.com`.
- **Por qué**: `.workbuddy-ai/memory/`, `planes/` (sí entra en git) y, sobre
  todo, `.workbuddy-ai/` y `backup/` **no** entran en git a propósito. La memoria
  de trabajo del proyecto es tan valiosa como el código para retomar.
- **Pasos**: copia semanal de `.workbuddy-ai/` a una nube personal (OneDrive,
  Google Drive) o a un USB. Un `robocopy` en el Programador de tareas basta.
- **Aceptación**: existe una copia fechada fuera de `C:`.

## U-03 · Arreglar el icono gigante de «Plantillas» en la portada ✅
- **Por qué**: es **lo primero que ve un usuario** al pulsar «Empezar» en
  `home.html`: un icono de 332 × 332 px que ocupa medio menú. Da sensación de
  proyecto roto.
- **Causa medida**: el botón `#btnTemplates` lleva la clase `lnd-item-tpl`
  (`home.html:109`) y `css/home.css` sólo tiene reglas para `.lnd-item-main`,
  `.lnd-item-beta` y `.lnd-item-digital` (líneas 144–186). El `<svg>` no tiene
  tamaño y se estira.
- **Ficheros**: `css/home.css`.
- **Pasos**: añadir el bloque `.lnd-item-tpl .lnd-ico{…}` y
  `.lnd-item-tpl .lnd-ico svg{width:20px;height:20px;display:block}` copiando
  el patrón de los otros tres (con un color propio, p. ej. el de acento).
  Mejor aún: una regla genérica `.lnd-ico svg{width:20px;height:20px}` para
  que una quinta tarjeta no repita el fallo.
- **Aceptación**: los cuatro iconos del menú miden 20 × 20 px.
- **Prueba**: nueva comprobación en `tools/t-templates.cjs`:
  `getBoundingClientRect()` de cada `.lnd-ico svg` ≤ 24 px. **Ninguna de las 55
  sondas lo vio**, ver U-07.
- **Hecho (25 oct)**: bloque `.lnd-item-tpl` en `css/home.css` (fila, reseteo
  de `<button>`, icono neutro de 34 px) y red de seguridad genérica
  `.lnd-ico svg{width:20px;height:20px}`. El botón tampoco tenía la forma de
  fila: medía 423 px de alto con la flecha abajo. `tools/t-templates.cjs` gana
  3 comprobaciones (11 → 14): iconos ≤ 24 px y «Plantillas» con el alto y el
  ancho de las otras puertas. **Comprobado que la sonda caza el fallo**:
  con el `home.css` del último commit da 2 fallos (332 px, 423 px de alto);
  con el arreglo, 14 ok. **Falta regenerar `dist/`** antes de publicar.

## U-04 · Publicar una versión pública (aunque sea beta) ✅
- **Publicado el 27 oct (00:10)**: **`https://breadwire-beta.vercel.app`**.
  Verificado desde fuera: `/` → 308 → `/home.html`, **12/12 páginas 200**
  (`circuitos.html` incluida), `sw.js` y `manifest.webmanifest` 200, `vendor/`,
  `css/`, `js/`, `icons/` y `ejemplos/` 200, CSP presente, y **0 fugas**:
  `planes/`, `docs/`, `tests/`, `tools/` y `AGENTS.md` dan **404**.
  `home.html` publicado es byte a byte igual al local.
- **Un defecto menor, ya arreglado sin commitear**: los cuatro enlaces del pie
  miden 17 px de alto y la regla pide 40 (`t-home` en producción: 22 ok, 1
  fallo). El `min-height:40px` de `.lnd-school-foot a` está en el `css/home.css`
  local del otro agente y saldrá con su próximo commit.
- **Dominio**: el bonito, `breadwire.vercel.app`, lo tiene un despliegue **viejo
  y público** del mismo proyecto (home de 18 KB, sin `digital.html`). Decidir si
  se borra para liberarlo.
- **Preparado el 26 oct (noche), antes de publicar**: se midió lo que la
  primera publicación habría roto y se cerró (`5034892`).
  - `tools/build-deploy.js` **no copiaba `circuitos.html`** y `home.html` la
    enlaza cuatro veces: 404 en el sitio publicado. Añadida a `FILES`; `dist/`
    pasa a 252 ficheros con `css/circuitos.css` y `js/circuitos/` dentro.
  - `vercel.json` servía la **raíz del repositorio**, así que habría publicado
    `planes/` y `docs/` (las notas internas). Ahora `buildCommand:
    node tools/build-deploy.js` + `outputDirectory: dist`.
  - `tools/audit-pages.cjs` no abría `circuitos.html`: **12/12 páginas en
    verde**, 0 errores de consola, 0 peticiones 404.
  - Build sin `javascript-obfuscator` comprobado (avisa y publica sin ofuscar,
    que es lo que hará Vercel) y sondas del paquete **2/2 en verde**.
  - El panel del asistente ya dice «El asistente aún no está configurado en
    este servidor» sin claves: el paso 4 se cumple solo.
- **Por qué**: el proyecto tiene 57 000 líneas de JS, 60 suites y ningún usuario.
  Cada semana sin usuarios es una semana de decisiones tomadas a ciegas.
- **Depende de**: U-01.
- **Pasos**:
  1. Conectar el repo a Vercel (plan gratuito). El subdominio `*.vercel.app`
     vale para empezar; el dominio propio (L-18) puede esperar.
  2. Decidir qué se publica: recomiendo **Traductor + Digitales**; el Simulador
     analógico con la chapa «beta» que ya lleva.
  3. Sin `js/auth/config.js` relleno la app funciona sin cuenta (probado en
     `t-account`): se puede publicar ya sin esperar al plan 01.
  4. Sin claves del bot, el panel del asistente debe **esconderse** o decir
     claramente «no disponible»; comprobarlo antes de publicar.
  5. `node tools/build-deploy.js` y `node tools/run-probes.cjs --dist dist`.
- **Aceptación**: una URL pública que abre `home.html` y las 7 páginas con 0
  errores de consola.

## U-05 · Medir algo desde el primer día ✅
- **Por qué**: sin datos no se sabe qué entorno se usa ni dónde abandona la gente.
- **Pasos**: Vercel Web Analytics (sin cookies, no necesita banner) o Plausible.
  Eventos mínimos: `entorno_abierto` (cuál), `traduccion_hecha`,
  `plantilla_abierta`, `bot_usado`, `proyecto_exportado`.
- **Ficheros**: un `js/metrics.js` de 30 líneas con `track(nombre)` que no hace
  nada si no hay proveedor configurado (mismo patrón que `js/auth/config.js`).
- **Aceptación**: el panel de analítica muestra visitas y los cinco eventos.
- **Legal**: añadir una línea a `privacidad.html`.

## U-06 · Actualizar `AGENTS.md` (está desfasado y lo leen los agentes) ✅
- **Por qué**: dice cosas que ya no son verdad y un agente las obedece:
  - «Sin backend, sin base de datos, sin cuentas» → hay `api/bot.js`, Supabase y login.
  - «Three.js entra por `importmap` desde CDN» → está en `vendor/three/`.
  - «44 suites · 1192 ok» → son **60 suites · 1500**.
  - «`dist/` ofusca con un paquete que no está en el repo» → sigue siendo
    verdad y es un riesgo (ver U-08).
  - «Estado actual (24 oct)» → hay que fecharlo el 25 y resumir v10, Blockly, bot.
- **Aceptación**: cada cifra de `AGENTS.md` coincide con una orden que la mide.

## U-07 · Sondas visuales: comparar capturas, no sólo el DOM ✅
- **Por qué**: U-03 pasó **todas** las pruebas. Las sondas comprueban que el
  botón existe y responde, no que se vea bien. Un CSS roto no lo caza nadie.
- **Ficheros**: `tools/t-visual.cjs` (nuevo), `tests/visual-baseline/` (PNG).
- **Pasos**: capturar 8 pantallas fijas (portada con menú abierto, esquema con
  ejemplo, 2D, 3D, digital tabla, digital 2D, simulador, Mis proyectos) a
  1366 × 768 y 390 × 844; comparar contra la referencia con `pixelmatch`
  (umbral 0,5 %); guardar el diff en `shots/diff/` cuando falle.
- **Aceptación**: romper adrede un CSS hace fallar la sonda.

## U-08 · El paquete de publicación depende de algo que sólo está en este PC ✅
- **Por qué**: `tools/build-deploy.js` necesita `javascript-obfuscator` desde
  `C:/Users/Alejandro/.workbuddy-ai/binaries/node/workspace/node_modules`. En
  otro PC o en CI, **no se puede publicar**.
- **Pasos** (elegir uno): a) `package.json` **sólo de desarrollo** con
  `javascript-obfuscator` fijado y `npm ci` en CI; b) si el build no encuentra el
  ofuscador, publicar sin ofuscar con un aviso (la ofuscación protege poco: el
  algoritmo se puede leer igual con paciencia).
- **Aceptación**: `dist/` se construye en el job de CI.

## U-09 · Limpiar la raíz del repo ✅
- **Hecho el 25 oct (noche)**: borrados los 15 `tmp-*` de la raíz, `per.json`
  (una lista de números que no usaba nadie), `.tmp-check/` y los cuatro
  `tools/tmp-*.mjs`; `js/home-hero.js`, que no importaba nadie (el experimento
  entero está en `backup/2026-10-25-portada-animada-borrador/`). `esquema1.json`
  **se queda**: lo leen `tests/modules.test.js` y
  `tools/make-translator-fixtures.cjs`. El material de consulta y
  `medidor-desfase/` ya salieron de la raíz el 25 oct (U-11), y `shots/`
  (59 MB de capturas generadas) también: las sondas las rehacen cuando corren.
  **La raíz tiene hoy sólo páginas, carpetas de código y documentos.**
- **Por qué**: 13 `tmp-*.png` / `tmp-*.cjs`, `esquema1.json`, `per.json`,
  `.tmp-check/` y carpetas de investigación (`medidor-desfase/`) en la raíz de
  la app.
  Ensucian, confunden a los agentes y un `git add -A` despistado se lleva gigas.
- **Pasos**: mover lo de investigación **fuera** de la raíz de la app, a
  `WireBoard/investigacion/` (al lado, no dentro); borrar los `tmp-*` tras mirar
  que no los usa ninguna sonda (`grep -r "tmp-" tools tests`).
- **Aceptación**: la raíz tiene sólo páginas, carpetas de código y documentos.

## U-10 · Las dos versiones analógicas del circuito ✅ (decidido: plan 07 E-03)
- **Por qué**: `js/sim/model.js` (Simulador) y `js/editor/components.js`
  (Traductor) son **dos modelos de circuito distintos** para lo mismo. Ya costó
  retirar tres plantillas (plan 00) y que el bot no pueda dar tensiones (plan 04,
  B-09). Cada función nueva analógica pagará este peaje dos veces.
- **No es urgente de hacer, es urgente de decidir**: ver plan 07 §E-03.

## U-11 · Retirar el material de consulta ajeno a la app ✅
- **Hecho el 25 oct (noche)**: fuera del árbol los 155 MB de material de
  consulta que no formaban parte de la app (1 700 archivos). El 26 oct se
  retiró también lo poco que se había conservado (ver `docs/PROYECTO.md`
  §4.49). Las cuatro rutas de código que los leían se reescribieron,
  las comparaciones que dependían de ese material se sustituyeron por
  comprobaciones contra el propio catálogo, y las siete suites del entorno
  digital quedaron en verde (`catalog-chips 29`, `catalog-all 9`, `parity 11`,
  `chip-symbols 19`, `clock 5`, `datasheet 19`).
- **Qué queda**: nada de ese material. La documentación que lo citaba está
  reescrita para describir el comportamiento y la hoja de datos, que es de donde
  sale el patillaje de verdad.

---

## Orden

```
U-01 → U-02 → U-03 → U-06  (un día)
U-04 → U-05                (un día, con la cuenta de Vercel)
U-07 → U-08 → U-09         (una semana, en huecos)
U-10                       (decisión, ver plan 07)
```

## Estado verificado · 26 oct 2026 (tarde)

| Tarea | Estado | Evidencia |
| --- | --- | --- |
| U-01 · commit + remoto | ✅ | `git remote -v` con `origin`; `master` y `v1.0.0-beta.1` en el remoto; clon limpio en `%TEMP%` → 71/71 · 1614 ok (tras `dcc562c`) |
| U-02 · copia fuera del disco | ◑ hecha, sin subir | `OneDrive\breadwire-respaldo\` con `.workbuddy-ai/` + `backup/` (460 ficheros, 12 MB) y `LEEME.txt`; OneDrive no estaba corriendo, así que aún no ha salido de `C:` |
| U-03 · icono de Plantillas | ✅ | `t-home` 23 ok |
| U-04 · publicar | ✅ | `https://breadwire-beta.vercel.app`: 12/12 páginas 200, `planes/` y `docs/` 404, CSP puesto. Queda un defecto de 17 px en los enlaces del pie, ya arreglado en el CSS local sin commitear |
| U-05 · medir | ✅ código | `js/metrics.js` con los cinco eventos (`entorno_abierto`, `traduccion_hecha`, `plantilla_abierta`, `bot_usado`, `proyecto_exportado`) y la línea legal en `privacidad.html`. Sin proveedor configurado no hace ni una petición; el panel de analítica es del dueño |
| U-06 · `AGENTS.md` | ✅ | reescrito (backend opcional, `vendor/`, cifras medidas al cierre) |
| U-07 · sondas visuales | ✅ | `t-visual`: 16/16 (8 pantallas × 2 tamaños); con `BW_VISUAL_BREAK=1` fallan las 16 |
| U-08 · build sin este PC | ✅ | sin `javascript-obfuscator` publica sin ofuscar y avisa; `--no-obfuscate` lo fuerza |
| U-09 · raíz limpia | ✅ | sin `tmp-*`; las sondas escriben sus capturas en `shots/` |
| U-10 · dos modelos analógicos | 🟡 decidido | el netlist es la verdad y `js/analog/convert.js` hace de puente (E-03). Los editores no se fusionan ahora |
| U-11 · material ajeno | ✅ | ver §4.49 de `docs/PROYECTO.md` |

## Registro de cambios
- 2026-10-25: versión inicial. U-03 encontrado al abrir la portada en Chrome
  a 1366 × 768 y 800 × 600.
- 2026-10-25 (noche): U-11 cerrado; U-01 y U-09 actualizados.
- 2026-10-26 (tarde): U-05, U-06, U-07, U-08 y U-09 cerrados y medidos; U-10 decidido (netlist + adaptadores); U-01/U-02/U-04 siguen en manos del dueño.
