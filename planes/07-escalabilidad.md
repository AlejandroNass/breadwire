# Plan 07 · Escalabilidad — lo que queda

Fecha: **27 de octubre de 2026**. Cuatro de las nueve tareas se hicieron y se
quitaron de aquí (su prueba está en `ESTADO.md` §1): **E-03** (una sola
representación analógica: `js/analog/convert.js`), **E-04** (el bot con
límites: `api/_lib/store.js`), **E-08** (fuera `eval`: CSP estricta en 11 de 12
páginas) y **E-09** (documentación a dieta: `docs/PROYECTO.md` de 3 253 a 571
líneas).

Quedan cinco: **E-01, E-02, E-05, E-06 y E-07**.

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

**Estado: 🔴 sin empezar.** Es la tarea más rentable de las cinco.

- **Por idioma**: partir `js/i18n.js` en `i18n-en.js` (que ya casi existe como
  `DICT.en`) y cargar cada diccionario bajo demanda. El español es la
  identidad y no necesita fichero. **Ahorro ≈ 100 KB por página.**
- **Sacar el JS de `protoboard3d.html`** a `js/protoboard3d/*.js`: así se
  cachea, se puede minificar y deja de duplicar funciones.
- **Carga diferida**: Blockly sólo al abrir la pestaña Bloques; Three.js sólo al
  abrir 3D; el catálogo de 119 integrados sólo al abrir el laboratorio.
- **Minificar** en `build-deploy.js` (hoy sólo se ofusca `translator.js`).
  `esbuild` como dependencia de desarrollo: no cambia el modo «sin
  compilación» del desarrollo, sólo el paquete.
- **Aceptación**: Lighthouse móvil ≥ 80 en `home.html` e `index.html`; primera
  carga de `index.html` < 1 MB transferido.

**Ojo**: toca las 12 páginas. Se hace **con el árbol commiteado** para poder
volver atrás, y con `t-visual` en verde para saber si se ha movido algo.

## E-02 · Caché agresiva

**Estado: ◑.** Lo que hay en `vercel.json`: páginas `max-age=0,
must-revalidate`; `css/`, `js/`, `ejemplos/` una hora + un día sirviendo
mientras se renueva; `img/`, `icons/`, `vendor/` una semana; `/sw.js`
`no-cache` con `Service-Worker-Allowed: /`; `/api/` `no-store`.

**Falta**: `max-age=31536000, immutable` para `vendor/`, `css/` y `js/`, que
exige **nombre versionado** (hash en el nombre o `?v=<commit>` que inserte
`build-deploy.js`). Sin eso, `immutable` deja versiones viejas pegadas.

**Aceptación**: segunda visita = 0 bytes de `css/`, `js/` y `vendor/`
(comprobado en la pestaña Red).

## E-05 · Supabase en serio

**Estado: ◑ — lo que queda es del dueño.**

Hecho: los índices (`projects_owner_updated`, `projects_public` parcial),
miniaturas en WebP 480×300, y `.github/workflows/supabase-keepalive.yml` (una
consulta al día para que el plan gratuito no se pause).

**Falta**: el **plan Pro** (25 $/mes) cuando haya usuarios —quita la pausa y da
copias diarias— y comprobar que el `keepalive` tiene la cadena de conexión en
los *secrets*, porque sin ella no hace nada.

## E-06 · Partir `translator.js` sin cambiar su conducta

**Estado: ❌ sin empezar, y a propósito.** Es la deuda más grande del proyecto.

- Convertirlo en módulos ES (`js/translator/placement.js`, `routing.js`,
  `verify.js`, `ease.js`) **con una envoltura** `translator.js` que siga
  exponiendo lo mismo en `window` para las tres páginas.
- **Red de seguridad obligatoria antes de empezar**: congelar la salida de los
  60 casos de la comparación v9/v10 como *golden files*. La refactorización es
  correcta si los 60 salen **bit a bit iguales**. Sin eso, no se toca.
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
