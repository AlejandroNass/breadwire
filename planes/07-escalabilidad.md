# Plan 07 · Escalabilidad de breadwire

Fecha: 25 oct 2026 · Leer antes `00-LEEME.md`.

«Escalar» aquí son **tres cosas distintas** y conviene no mezclarlas:

1. **Usuarios**: ¿aguanta 100, 10 000, 1 000 000 de personas? ¿Cuánto cuesta?
2. **Código**: ¿se puede seguir añadiendo funciones sin que cada una rompa dos?
3. **Proyecto/negocio**: ¿puede crecer más allá de una persona con agentes de IA?

---

## Parte 1 · Usuarios y coste

### La buena noticia: la arquitectura escala casi gratis

breadwire es **web estática**: todo el cálculo (traductor, QM, simulador,
compilador Arduino, 3D) corre **en el navegador del usuario**. El servidor sólo
entrega ficheros. Eso significa que un millón de usuarios cuestan casi lo mismo
que mil. Es la mayor ventaja estructural del proyecto frente a Wokwi (que
compila en sus servidores y por eso cobra «build minutes») o Flux (IA en la nube
por créditos).

### Dónde cuesta dinero o se rompe, por orden de llegada

| Pieza | Límite actual | Cuándo se nota | Qué hacer |
| --- | --- | --- | --- |
| **Peso de la primera carga** | `dist/` = 6,3 MB; `js/i18n.js` = 161 KB cargado entero en cada página; `protoboard3d.html` = 165 KB con el JS dentro; Blockly 1,07 MB; Three.js | Ya: en móvil con 4G el 3D tarda | E-01 |
| **Ancho de banda de Vercel (Hobby)** | 100 GB/mes en el plan gratis; **Hobby no permite uso comercial** | ≈ 15 000–30 000 visitas/mes con la carga actual sin caché | E-01 + E-02; pasar a Pro (20 $/mes) o Cloudflare Pages (ancho de banda sin tope en estáticos) |
| **El bot** (`api/bot.js`) | Contador diario **en memoria de cada instancia** (`BOT_DAILY_LIMIT`, 30 por defecto): cada instancia nueva de Vercel lo reinicia, así que el límite real no existe | En cuanto alguien abuse | E-04 |
| **Cuotas gratuitas de Gemini/Groq** | Cambian a menudo; por minuto y por día | Con unos cientos de usuarios activos del bot | E-04 |
| **Supabase gratis** | 500 MB de base, 1 GB de ficheros, 50 000 usuarios activos/mes; **se pausa tras 7 días sin actividad** | La pausa, en cuanto se active y nadie entre una semana | E-05 |
| **Miniaturas en Storage** | Una por proyecto guardado | Miles de proyectos | E-05 |

### E-01 · Adelgazar la carga 🔴
- **Por idioma**: partir `js/i18n.js` en `i18n-en.js` y `i18n-ja.js` cargados
  bajo demanda (el español es identidad y no necesita fichero). Ahorro ≈ 100 KB
  por página.
- **Sacar el JS de `protoboard3d.html`** a `js/protoboard3d/*.js` (son ~150 KB
  inline): así se cachea, se puede minificar y deja de duplicar funciones (los
  13 duplicados de `dup-report` viven ahí).
- **Carga diferida**: Blockly sólo al abrir la pestaña Bloques; Three.js sólo al
  abrir 3D; el catálogo de 119 integrados sólo al abrir el laboratorio.
- **Minificar** todo en `build-deploy.js` (hoy sólo se ofusca `translator.js`).
  `esbuild` como dependencia de desarrollo: 1 línea por fichero, sin cambiar el
  modo «sin compilación» del desarrollo.
- **Aceptación**: Lighthouse móvil ≥ 80 en `home.html` e `index.html`; primera
  carga de `index.html` < 1 MB transferido.

### E-02 · Caché agresiva 🟠
- `vercel.json`: `Cache-Control: public, max-age=31536000, immutable` para
  `vendor/`, `css/`, `js/` **con nombre versionado** (hash en el nombre o
  `?v=<commit>` que inserte `build-deploy.js`); `no-cache` para los `.html`.
- Service worker (N-15 / P2-13): segunda visita = 0 bytes.

### E-03 · Una sola representación del circuito analógico 🔴 (decisión)
- **Problema**: tres modelos para lo mismo — el netlist del traductor
  (`{components, nets}`), el modelo del editor (`js/editor/components.js`) y el
  del simulador (`js/sim/model.js`). Ya ha costado: plantillas analógicas
  retiradas, bot sin tensiones (B-09), y no hay botón «simular lo que dibujé».
- **Propuesta**: el **netlist del traductor es la verdad** (es el que más se ha
  probado y el que entiende el bot). Escribir dos adaptadores puros y probados:
  `editorToNetlist`/`netlistToEditor` (ya existe la ida en `js/editor/netlist.js`)
  y `simToNetlist`/`netlistToSim`. Una prueba de ida y vuelta por cada ejemplo.
- No fusionar los editores todavía: primero los adaptadores; la fusión, si hace
  falta, después.
- **Aceptación**: N-03 del plan 06 funciona y el bot recibe tensiones reales.

### E-04 · El bot con límites de verdad 🟠
- Contador en un almacén compartido: **Upstash Redis** (gratis 10 000
  órdenes/día) o la tabla `bot_usage` de Supabase con `upsert` atómico.
- Clave de límite = usuario si hay sesión (B-11), si no IP con hash.
- Caché de respuestas por *hash* del prompt normalizado (las peticiones de
  principiantes se repiten mucho: «semáforo con Arduino»).
- Cadena de proveedores: Gemini → Groq → «no disponible ahora», sin errores feos.
- Presupuesto: alerta cuando el uso pase del 80 % de la cuota gratuita.

### E-05 · Supabase en serio
- Plan Pro (25 $/mes) cuando haya usuarios: quita la pausa y da copias diarias.
  Hasta entonces, un *cron* gratuito (GitHub Actions) que haga una consulta al
  día para que no se pause.
- Miniaturas a 320 px WebP (≈ 15 KB): 1 GB son ~65 000 proyectos.
- Índices: `projects(owner, updated_at desc)` y `projects(is_public, updated_at desc)`
  (comprobar que `0001_init.sql` los tiene).

### Coste estimado por escala

| Usuarios activos/mes | Hosting | Base de datos | Bot | Total aprox. |
| --- | --- | --- | --- | --- |
| < 1 000 | Vercel Hobby 0 € (sólo si no es comercial) o Cloudflare 0 € | Supabase 0 € | Gemini gratis | **0 €** |
| ~10 000 | Cloudflare 0 € / Vercel Pro 20 $ | Supabase Pro 25 $ | gratis + caché, quizá 10–30 $ | **≈ 50 $/mes** |
| ~100 000 | Vercel Pro + exceso o Cloudflare 0 € | Supabase Pro + uso ≈ 50–100 $ | 100–300 $ (o WebLLM local, B-10) | **≈ 200–450 $/mes** |

Cifras orientativas: **comprobar precios en la web oficial al decidir**; cambian.

---

## Parte 2 · Escalabilidad del código

### Lo que está bien
- **1 500 comprobaciones automáticas en 45 s** y 55 sondas de navegador. Pocos
  proyectos personales tienen esto; es lo que permite que agentes de IA toquen
  el código sin romperlo todo.
- Módulos ES pequeños por carpeta, motores **puros** (QM, traductor, generador de
  Blockly, ERC) probables en Node sin DOM.
- Documentación viva (`PROYECTO.md`, `AGENTS.md`, planes con registro de cambios).

### Lo que va a frenar

| Problema | Medida | Riesgo |
| --- | --- | --- |
| `translator.js` monolítico | 130 KB, script clásico, «no se toca» | Nadie (ni humano ni IA) puede cambiarlo con confianza; v10 llegó con 3 rojos |
| `protoboard3d.html` con el JS dentro | 165 KB | Duplica código del 2D (13 duplicados explicados) |
| `docs/PROYECTO.md` | 3 186 líneas, dos secciones «4.40» | Ya es demasiado largo para que un agente lo lea entero; se contradice con `AGENTS.md` |
| Tres modelos de circuito analógico | ver E-03 | Cada función analógica se hace dos veces |
| `new Function`/`eval` en 10 módulos | obliga a `'unsafe-eval'` en la CSP | Seguridad: con proyectos públicos de otros (galería), un proyecto malicioso es un riesgo real |
| Sin tipos | 57 000 líneas de JS | Los renombres rompen en silencio |

### E-06 · Partir `translator.js` sin cambiar su conducta
- Convertirlo en módulos ES (`js/translator/placement.js`, `routing.js`,
  `verify.js`, `ease.js`) **con una envoltura** `translator.js` que siga
  exponiendo lo mismo en `window` para las tres páginas.
- Red de seguridad: antes de empezar, congelar la salida de los 60 casos de la
  comparación v9/v10 como *golden files*; la refactorización es correcta si los
  60 salen **bit a bit iguales**.

### E-07 · Tipos sin compilar: JSDoc + `// @ts-check`
- `tsc --noEmit --allowJs --checkJs` en CI sobre los módulos puros (`qm.js`,
  `project-model.js`, `erc.js`, `bot/validate.js`). Sigue sin paso de
  compilación para servir.

### E-08 · Sacar `eval` del camino de los datos ajenos
- Revisar por qué cada uno de los 10 módulos usa `new Function`. El compilador
  Arduino lo necesita (genera JS): ejecutarlo en un **Worker** sin acceso al DOM
  ni a `localStorage`. Los catálogos probablemente no lo necesitan.
- Objetivo: quitar `'unsafe-eval'` de la CSP de las páginas que no ejecutan
  sketches, **antes** de abrir la galería pública.

### E-09 · Documentación a dieta
- `PROYECTO.md` → archivar §4.1–4.30 en `docs/historia/2026-10.md` y dejar
  un `PROYECTO.md` de < 500 líneas con el **estado actual**. `AGENTS.md` ≤ 250
  líneas y que no repita lo de `PROYECTO.md`.

---

## Parte 3 · Escalar el proyecto (más allá de una persona)

- **Licencia**: decidir ya. Opciones: código abierto (AGPL protege de que
  otro lo monte como servicio cerrado; MIT atrae contribuciones) o cerrado
  con versión gratuita. Sin licencia, legalmente nadie puede contribuir.
- **Contribuciones**: si se abre, `CONTRIBUTING.md` en español e inglés, y los
  retos (N-01) y las piezas (N-08) como forma fácil de contribuir sin tocar el
  motor.
- **Contenido**: el valor que más escala no es el código, son **plantillas,
  retos y lecciones**. Un formato estable (`.breadwire.json` ya lo es) permite
  que profesores creen contenido sin programar.
- **Idiomas**: ya hay es/en/ja. Portugués (Brasil) es el siguiente mercado
  natural de educación en electrónica en Latinoamérica.

## Orden recomendado

```
E-03 (decidir) → E-01 → E-02 → E-04 → E-09 → E-08 → E-06 → E-07 → E-05 (cuando haya cuenta)
```

## Registro de cambios
- 2026-10-25: versión inicial. Tamaños medidos con `du`/`wc` el mismo día.
