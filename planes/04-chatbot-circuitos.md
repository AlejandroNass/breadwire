# Plan 04 · Asistente texto → circuito — lo que queda

Fecha: **27 de octubre de 2026**. El asistente (panel de chat que convierte una
frase en un circuito verificado) está **terminado en sus fases 0, 1 y 2**:
proxy propio, validador, prompt de sistema, bucle de corrección, panel en las
tres páginas de trabajo, aplicación al lienzo con deshacer y explicación con
datos reales del circuito.

Lo hecho está en `ESTADO.md` §1 con su prueba (`bot.test.js` 76,
`bot-eval.test.js` 8, `t-bot` 28). Aquí sólo queda la **fase 3** y cerrar el
banco con modelos de verdad.

---

## Lo primero: cerrar el banco con claves reales

**Estado: pendiente del dueño.** `node tools/bot-eval.mjs` corre 60 casos y da
**60/60** con el proveedor de mentira (`--provider proxy` y `webllm-mock`).
Falta pasarlo con **Gemini** y con **Groq** de verdad.

- Poner `GEMINI_API_KEY` y `GROQ_API_KEY` en Vercel (o en el `.env` local de la
  herramienta; **nunca en el repo**).
- `node tools/bot-eval.mjs --provider gemini` y `--provider groq`.
- **Aceptación**: ≥ 90 % de circuitos válidos en los 60 casos con los dos
  proveedores. Si un proveedor baja del 90 %, se ajusta el prompt antes de
  seguir.

Esto no es un extra: es la única forma de saber si el asistente sirve con
modelos reales. Con el proveedor de mentira se prueba la fontanería, no el
modelo.

## B-11 · Cuota por usuario

**Estado: ◑ el servidor está hecho, el cliente no lo usa.**

Hecho: `api/_lib/jwt.js` verifica el token de Supabase (HS256, caducidad, rol
`authenticated`; rechaza `alg: none`, firmas ajenas y tokens anónimos) y
`api/bot.js` cuenta por usuario si llega un token válido y por IP si no.

**Hecho el 27 oct: el cliente ya manda el token.**

- `session.token()` (`js/auth/session.js`) es ahora API pública: devuelve el
  `access_token` de Supabase o `null`.
- `createProxyCall({ getToken })` (`js/bot/client.js`) añade
  `Authorization: Bearer …` cuando hay token, y **pide el token en cada
  llamada** (no una vez al crear el proxy), así que un token renovado se usa.
  Si pedirlo falla, la llamada sigue sin cabecera y el servidor cuenta por IP,
  como antes.
- El panel lo enchufa: `createProxyCall({ context, getToken: () => session.token() })`.

**Lo que falta**:

1. **`SUPABASE_JWT_SECRET` en Vercel** (del dueño). Sin esa variable
   `jwt.js` no cree ningún token y todo sigue contando por IP. **Hasta que se
   ponga, la cuota por usuario está escrita y probada pero no se ejerce.**
2. Historial de conversaciones en `bot_threads(user, project_id, messages
   jsonb)`, con RLS por dueño. Requiere una migración nueva (`0003`). Es una
   función aparte, no la cuota.

**Pruebas**: `tests/jwt.test.js` 12 (token válido, caducado, `alg: none`, firma
ajena, anónimo, basura, sin secreto, y la cabecera con o sin `Bearer`) y
`tests/bot-auth.test.js` 8 (con sesión sale la cabecera; sin sesión, no; si
falla, la llamada sigue; y el token se pide en cada llamada).

**Aceptación**: con sesión, el límite es por usuario y dos personas detrás de la
misma IP no se lo comen entre ellas; sin sesión, se sigue contando por IP. La
mitad del cliente está hecha y probada; la del servidor ya lo estaba.

## B-10 · Modo sin conexión (WebLLM)

**Estado: ❌ sin empezar.** El banco ya tiene `webllm-mock` para probar la
fontanería sin modelo.

- `vendor/web-llm/` con la versión fijada (nada de CDN, como Blockly).
- Modelo pequeño (≈3–4 B, cuantizado q4) con **gramática JSON** del esquema de
  §3.2, para que la salida sea válida por construcción.
- Descarga bajo demanda, con barra de progreso y **aviso del tamaño** antes de
  empezar. Caché del navegador.
- Sólo se ofrece si `navigator.gpu` existe; si no, el panel sigue con la nube.
- **Aceptación**: en un portátil con GPU, el asistente responde sin red y el
  circuito pasa el validador igual que con la nube.

**Por qué importa aquí más que en otros proyectos**: la portada promete «sin
cuenta y sin conexión» a los colegios (C-03). Hoy el asistente es lo único que
necesita red.

## B-12 · Más tipos de proyecto

**Estado: ❌ sin empezar.**

- **Secuenciales** (contadores, registros): el modelo elige el integrado del
  catálogo (`74161`, `74193`…) y sus conexiones; se valida contra `LAB_CHIPS` y
  se simula con `settle`. El esquema de §3.2 hoy sólo describe circuitos
  combinacionales, así que hay que ampliarlo con estado y reloj.
- **Sensores de Arduino** según el catálogo ampliado (plan 03 · S3): necesita
  que existan los modelos de HC-SR04 y DHT11 en el runtime.
- **Aceptación**: «un contador de 0 a 9 con 74161» produce un circuito que
  simula y cuenta; «un detector de distancia con HC-SR04» produce un sketch que
  compila.

---

## Lo que no hay que rehacer

Para quien llegue nuevo, estas piezas ya están y **no** se tocan sin motivo:

- `api/bot.js` (proxy, caché, límite, CORS) y `api/_lib/` (store, core, jwt).
- `js/bot/validate.js` (validador puro, sin DOM), `prompt.js`, `run.js`
  (bucle de corrección) y `facts.js` (datos reales del circuito).
- El esquema JSON de §3.2 y los ejemplos *few-shot* de §3.3: son el contrato
  con el modelo. Cambiarlos cambia el banco entero.
- La regla de oro: **la salida del modelo es un dato**, se valida y nunca se
  ejecuta; el sketch sólo se compila en el simulador interno.

## Registro de cambios

- 2026-10-25: versión inicial ejecutable; fases 0–2 implementadas.
- **2026-10-27**: recortado a la fase 3. Fuera el diseño de las fases 0–2 (hecho,
  en `ESTADO.md` §1). Añadido lo primero de la lista —cerrar el banco con
  Gemini y Groq— y el detalle de que **la cuota por usuario no se ejerce**
  porque el cliente no manda el token.
