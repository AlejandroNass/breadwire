# Plan 04 · Chatbot que crea circuitos (gratis, verificado)

Fecha: 25 oct 2026 · Estado: **fases 0–2 implementadas y verificadas** (auditado
el 25 oct por la noche); **fase 3 sin hacer** (B-10, B-11, B-12) y falta medir el
banco con las claves reales de Gemini/Groq, que son del dueño ·
Leer antes `00-LEEME.md`. Detalle en `docs/PROYECTO.md` §4.40.

## 1. Objetivo

Un panel de chat dentro de breadwire donde el usuario escribe
«quiero un semáforo con Arduino», «un sumador de 2 bits» o «LED que se enciende
de noche», y obtiene un circuito **correcto**, dibujado en el esquemático,
**montado en protoboard 2D/3D** con guía, con lista de piezas y, si hay micro,
con el sketch que compila. Coste de funcionamiento: **0 €** en el uso normal.

## 2. Principio de diseño: la IA propone, breadwire comprueba

Un modelo de lenguaje se equivoca con patas, valores y lógica. breadwire ya
tiene piezas **deterministas y probadas** que hacen ese trabajo mejor:

| Tarea | Lo hace | Dónde |
| --- | --- | --- |
| Lógica combinacional mínima | Quine–McCluskey + Petrick (probado con las 65 536 funciones de 4 variables) | `js/digital/qm.js`, `js/digital/table.js` (`expressionOf`) |
| Tabla → esquemático con compuertas | `fromTable(cells, nVars, nOuts, mode)` | `js/digital/circuit.js` |
| Compuertas → integrados 74xx en placa | `buildBoard`, `assignChips` | `js/digital/board.js` |
| Netlist analógico → protoboard | `translateCircuit` + `verifyTranslation` | `translator.js` |
| Cortos / roles de red | `classifyNets` | `window.WIREBOARD_NET_ROLES` |
| Punto de trabajo (tensiones, corrientes, LED) | `simulate` (MNA + Newton) | `js/sim/solver.js` |
| ¿Compila el sketch? | compilador C++ → JS con tipos AVR, errores con línea/columna | `js/digital/arduino/compiler.js` |
| Errores de diseño | reglas ERC (plan 03 §R1) | `js/design/erc.js` (`checkAnalog`) |

Por tanto **el modelo solo devuelve un JSON pequeño** con la intención; todo lo
demás lo hace breadwire, y si el JSON es inválido el error concreto vuelve al
modelo para que lo corrija. Consecuencias: circuitos correctos por
construcción, modelos gratuitos/pequeños suficientes, pocos tokens por petición.

```
Usuario ──► Panel de chat ──► /api/bot (proxy) ──► Modelo (Gemini/Groq/…)
                                   │                     │ JSON
                                   ▼                     ▼
                        prompt de sistema         validate.js (esquema + patas + reglas)
                        catálogo generado               │ error → reintento (máx. 3)
                                                        ▼ ok
                         breadwire: fromTable / translateCircuit / compiler / simulate / ERC
                                                        ▼
                     esquema + protoboard 2D/3D + guía + BOM + explicación + avisos
```

## 3. Contrato de salida del modelo

### 3.1 Intenciones

| `intent` | Cuándo | El modelo da | breadwire hace |
| --- | --- | --- | --- |
| `digital_table` | lógica combinacional («mayoría de 3», «sumador», «decodificador») | **tabla de verdad** | `fromTable` → QM → `buildBoard` |
| `digital_expr` | el usuario da una expresión («A·B + C') | expresión | `translateExpr` |
| `analog` | LEDs, divisores, transistores, 7805, op-amps, sensores simples | **netlist** | `translateCircuit` + `simulate` + ERC |
| `arduino` | proyectos con micro | netlist con `mcu` + **sketch** | lo anterior + `compiler.js` |
| `edit` | cambiar el circuito actual | **lista de cambios** (añadir/quitar/cambiar/conectar) | aplicar al netlist actual y repetir el flujo |
| `explain` | «¿qué hace este circuito?» | texto | se le pasa el netlist **y** los datos calculados (tabla, tensiones) para que no invente |
| `refuse` | fuera de alcance (230 V de red, alta tensión, algo peligroso) | motivo | mensaje de seguridad |

### 3.2 Esquema JSON (se envía al modelo como `responseSchema`)

```json
{
  "type": "object",
  "required": ["intent", "title", "explanation"],
  "properties": {
    "intent": { "enum": ["digital_table","digital_expr","analog","arduino","edit","explain","refuse"] },
    "title": { "type": "string", "maxLength": 80 },
    "explanation": { "type": "string", "maxLength": 1200 },
    "table": {
      "type": "object",
      "properties": {
        "inputs":  { "type": "array", "items": { "type": "string" }, "maxItems": 6 },
        "outputs": { "type": "array", "items": { "type": "string" }, "maxItems": 4 },
        "rows":    { "type": "array", "items": { "type": "array", "items": { "enum": [0, 1, "x"] } } }
      }
    },
    "expression": { "type": "string" },
    "mode": { "enum": ["sop", "pos", "nand", "nor"] },
    "components": {
      "type": "array", "maxItems": 40,
      "items": {
        "type": "object",
        "required": ["ref", "type", "pins"],
        "properties": {
          "ref": { "type": "string" },
          "type": { "type": "string" },
          "value": { "type": "string" },
          "color": { "type": "string" },
          "pins": { "type": "object", "additionalProperties": { "type": "string" } }
        }
      }
    },
    "sketch": { "type": "string", "maxLength": 12000 },
    "changes": {
      "type": "array",
      "items": {
        "type": "object",
        "required": ["op"],
        "properties": {
          "op": { "enum": ["add", "remove", "set_value", "connect", "disconnect"] },
          "ref": { "type": "string" }, "type": { "type": "string" }, "value": { "type": "string" },
          "pin": { "type": "string" }, "net": { "type": "string" },
          "pins": { "type": "object", "additionalProperties": { "type": "string" } }
        }
      }
    }
  }
}
```

Convenciones:
- **Tabla**: `rows[i]` es la fila *i* en orden binario (la entrada 0 es el bit
  más significativo, como `tableFromCircuit`); cada fila tiene una celda por
  salida con `0`, `1` o `"x"` (no importa). Se convierte a `cells` de
  `js/digital/table.js` tal cual (mismo formato: `0 | 1 | 'x'`).
- **Netlist**: solo `pins` (`{ pata: red }`); las `nets` las construye breadwire.
  Masa = red `GND`; alimentación `VCC`.

### 3.3 Ejemplos que van en el prompt (*few-shot*)

```json
{"intent":"digital_table","title":"Mayoría de 3","explanation":"La salida vale 1 cuando al menos dos entradas valen 1.",
 "table":{"inputs":["A","B","C"],"outputs":["Y"],"rows":[[0],[0],[0],[1],[0],[1],[1],[1]]},"mode":"sop"}
```
```json
{"intent":"analog","title":"LED con resistencia","explanation":"Pila de 9 V, resistencia de 470 Ω que limita a ~15 mA y LED rojo.",
 "components":[
  {"ref":"BT1","type":"battery","value":"9V","pins":{"+":"VCC","-":"GND"}},
  {"ref":"R1","type":"resistor","value":"470","pins":{"1":"VCC","2":"N1"}},
  {"ref":"D1","type":"led","color":"red","pins":{"A":"N1","K":"GND"}}]}
```
(+ transistor como interruptor, 7805 con condensadores, semáforo Arduino.)

## 4. Elección del modelo

Datos de octubre de 2026; **los límites gratuitos cambian a menudo**: mirar el
panel de cada proveedor (AI Studio, consola de Groq) al implementar.

| Proveedor | Gratis | JSON estructurado | Notas |
| --- | --- | --- | --- |
| **Google Gemini API** (Flash) | Sí, con límites por minuto y por día; desde abril de 2026 el nivel gratuito es solo para modelos Flash/Flash-Lite. Las cifras publicadas por terceros no coinciden: la autoridad es el panel de AI Studio | **Sí**: `responseMimeType: "application/json"` + `responseSchema` | En el nivel gratis Google puede usar las peticiones para mejorar sus modelos: avisarlo al usuario |
| **Groq** (Llama 3.x, gpt-oss) | Sí, sin tarjeta; límites por organización (del orden de 30 peticiones/min y 1 000/día en modelos grandes, según terceros) | Modo JSON (comprobar qué modelos) | Muy rápido; buena reserva |
| **OpenRouter** (modelos `:free`) | Sí, con límite diario | Según modelo | Útil para comparar modelos con una sola API |
| **Cloudflare Workers AI** | Cuota diaria gratis | Según modelo | Si el proxy está en Cloudflare |
| **WebLLM** (en el navegador con WebGPU) | **Siempre gratis**, sin servidor | Con gramática JSON | Descarga 1–5 GB; necesita GPU; calidad menor (modelos 3–8 B) |
| **Ollama** local | Gratis | Sí (`format: json`) | Para desarrollo |
| Claude / GPT de pago | Pago por uso | Sí | Mejor calidad; opción «pro» futura |

**Decisión**: Gemini Flash principal → Groq de reserva automática (si 429/5xx)
→ opcional WebLLM «modo privado/sin conexión». La arquitectura con validador
hace que cambiar de modelo sea cambiar un adaptador.

## 5. Tareas

### Fase 0 · Preparación

#### B-01 · Catálogo para el modelo, generado del código
- **Ficheros**: `tools/bot-catalog.mjs` → escribe `js/bot/catalog.json`.
- Lee `COMPONENT_SPECS` (cargando `translator.js` como en `tests/translator.test.js`)
  y produce por tipo: `{ type, pins: [...], description, values_hint }`.
  Descripciones cortas a mano en `js/bot/catalog-notes.json` (p. ej.
  `led`: «LED; A=ánodo, K=cátodo; necesita resistencia en serie»).
- Para el digital **no** se mandan los 119 integrados (el modelo da la tabla).
- **Aceptación**: el catálogo cabe en < 3 000 tokens; se regenera en `tools/test.js`
  (prueba que falla si está desfasado respecto a `COMPONENT_SPECS`).

#### B-02 · Banco de evaluación
- **Ficheros**: `tests/bot/cases.json`, `tools/bot-eval.mjs`.
- 60 peticiones (20 digitales, 25 analógicas, 15 Arduino) con **criterios
  verificables**, p. ej.:
  ```json
  {"prompt":"puerta de mayoría de tres votos","expect":{"intent":"digital_table","truthOnes":[3,5,6,7]}}
  {"prompt":"LED rojo con pila de 9V","expect":{"intent":"analog","has":["battery","resistor","led"],"erc":"no-errors","ledCurrentMaxmA":20}}
  {"prompt":"semáforo con Arduino","expect":{"intent":"arduino","count":{"led":3,"resistor":3},"compiles":true}}
  ```
- `bot-eval.mjs` llama al proxy (o directo al proveedor con clave local), pasa
  cada respuesta por el validador y el flujo, e imprime % válido a la primera,
  % tras correcciones, tokens medios y latencia.
- **Aceptación**: el banco corre con `--provider gemini|groq|webllm-mock`.

### Fase 1 · Proxy y validador

#### B-03 · Proxy `/api/bot`
- **Ficheros**: `api/bot.js` (Vercel Function, Node 20+) — o `worker/bot.js` si se usa Cloudflare.
- **Variables de entorno** (panel de Vercel, nunca en git): `GEMINI_API_KEY`,
  `GROQ_API_KEY`, `BOT_DAILY_LIMIT=30`, (con login) `SUPABASE_URL`, `SUPABASE_JWT_SECRET`.
- **Petición** del navegador: `{ messages:[{role,content}], context:{ netlist?, digital?, lang }, attempt }`.
- **Hace**:
  1. Valida tamaño (≤ 20 KB) y número de mensajes (≤ 12, recorta los antiguos).
  2. Límite: por usuario (JWT de Supabase) o por IP (hash) — contador diario en
     Supabase (`bot_usage(user_or_ip, day, count)`) o Upstash Redis gratis.
  3. Construye el prompt de sistema (B-05) **en el servidor**.
  4. Llama a Gemini con `generationConfig: { temperature: 0.2, responseMimeType: "application/json", responseSchema }`.
  5. Si 429/5xx/timeout (15 s) → Groq con `response_format: { type: "json_object" }`.
  6. Devuelve `{ json, provider, usage }`. **No ejecuta nada.**
  7. Caché 24 h por hash de (mensaje + contexto) para peticiones repetidas.
- **Aceptación**: sin clave en el cliente; 31.ª petición del día → 429 con
  mensaje traducible; respuesta media < 6 s.

#### B-04 · Validador `js/bot/validate.js` (puro, sin DOM)
- `validate(json, catalog) → { ok, errors: [{ path, message }] }`. Comprueba:
  - `intent` y campos obligatorios por intención.
  - Tabla: 1 ≤ entradas ≤ 6, 1 ≤ salidas ≤ 4, `rows.length === 2^entradas`,
    cada fila con `salidas` celdas en {0,1,"x"}.
  - Netlist: `type` existe en el catálogo; cada `pins` tiene **exactamente** las
    patas del tipo (las sin usar se permiten solo si el tipo lo admite, p. ej.
    NULL/NC del op-amp); `ref` únicas y con prefijo correcto (R, C, D, Q, U, BT…);
    cada red con ≥ 2 patas; existe una fuente; `value` con unidad válida
    (`470`, `4.7k`, `10uF`, `9V`).
  - Sketch: ≤ 12 000 caracteres; se compila con `compiler.js` y los errores se
    convierten en mensajes.
- Mensajes de error **escritos para el modelo**, concretos:
  «components[2] (D1): el tipo `led` tiene patas A y K; recibí `+` y `-`.»
- **Aceptación**: `tests/bot-validate.test.js` con ≥ 30 casos (válidos e inválidos).

#### B-05 · Prompt de sistema (`api/prompt.js`)
Estructura (en este orden):
1. Rol: «Eres el asistente de breadwire. Respondes SOLO con un objeto JSON que
   cumple el esquema. Nunca inventes tipos de pieza ni patas: usa solo el catálogo.»
2. Cuándo usar cada `intent` (tabla de 3.1, resumida).
3. Reglas eléctricas: LED siempre con resistencia (R = (Vfuente − Vf)/0,015);
   masas comunes; regulador con 100 nF/10 µF; Arduino a 5 V; nada conectado a la red de 230 V.
4. Para lógica combinacional: **dar la tabla, no compuertas**.
5. Catálogo (B-01).
6. 4–6 ejemplos (3.3).
7. Idioma de `explanation` = `context.lang`.
8. Si hay `context.netlist`, el circuito actual va al final y se prefiere `edit`.

#### B-06 · Bucle de corrección `js/bot/run.js`
```
for attempt in 1..3:
  json = await callProxy(messages, context, attempt)
  r = validate(json)
  if r.ok: r2 = build(json)            # fromTable / translateCircuit / compile / simulate / ERC
     if r2.ok: return r2
     errors = r2.errors
  else errors = r.errors
  messages += assistant(json) + user("Corrige estos errores y responde el JSON completo: " + errors)
return best attempt with warnings
```
- **Aceptación**: en el banco B-02, ≥ 90 % de casos válidos tras correcciones.

### Fase 2 · Integración en la interfaz

#### B-07 · Panel de chat
- **Ficheros**: `js/bot/panel.js`, `css/bot.css`, claves i18n.
- Se abre desde el engranaje («Asistente») y con atajo `Ctrl+K`; panel lateral
  derecho de 380 px que no tapa la barra de pasos; en móvil, hoja inferior.
- Mensajes con: título, explicación, **vista previa** (miniatura del esquema),
  avisos ERC, botones **[Aplicar al lienzo] [Ver tabla] [Ver código] [Descartar]**.
- «Aplicar» guarda antes en el historial (`js/editor/history.js` / deshacer del
  digital) para que `Ctrl+Z` lo revierta entero.
- Sugerencias iniciales: «Sumador de 2 bits», «LED con LDR», «Semáforo con Arduino».
- Aviso fijo pequeño: «Tu texto se envía a un proveedor de IA. No escribas datos personales.»
- **Aceptación**: teclado completo; `t-i18n-scan` = 0; sin errores de consola.

#### B-08 · Aplicar cada intención
- `digital_table` → convertir `rows` a `cells`, `fromTable(cells, nVars, nOuts, mode)`,
  cargar en `digital.html` (tabla + esquemático + laboratorio con `buildBoard`).
- `analog` → construir `nets`, escribir `wireboard.netlist.v1` y el estado del
  editor (`index.html`); el traductor monta 2D/3D al abrir esas vistas.
- `arduino` → como `analog` + sketch en el componente `mcu` del digital
  (`addMcu`) o en la pieza `mcu` del analógico, según dónde esté el usuario.
- `edit` → aplicar `changes` sobre el netlist actual; mostrar diff (piezas
  añadidas en verde, quitadas en rojo) antes de aceptar.

#### B-09 · Explicar con datos reales
- Botón «Explícame este circuito»: el contexto incluye netlist **más** lo
  calculado: tabla de verdad y expresión mínima (digital), tensiones de nodo y
  corriente de cada LED (`simulate`), avisos ERC. El prompt prohíbe dar cifras
  que no estén en el contexto.

### Fase 3 · Mejoras

#### B-10 · Modo sin conexión (WebLLM)
- `vendor/web-llm/` (versión fijada); modelo pequeño (≈3–4 B, cuantizado q4)
  con **gramática JSON** del esquema; descarga bajo demanda con barra de progreso
  y aviso de tamaño; caché del navegador. Solo si `navigator.gpu` existe.

#### B-11 · Con login
- Límite diario por usuario en vez de por IP; historial de conversaciones en
  `bot_threads(user, project_id, messages jsonb)`.

#### B-12 · Más tipos de proyecto
- Secuenciales (contadores, registros): el modelo elige integrado del catálogo
  (`74161`, `74193`…) + conexiones; validar contra `LAB_CHIPS` y simular con `settle`.
- Sensores Arduino según el catálogo ampliado (plan 03 §S3).

## 6. Seguridad

| Riesgo | Control |
| --- | --- |
| Robo de la clave | Solo en variables de entorno del proxy |
| Abuso de cuota | Límite diario + caché + tamaño máximo |
| Inyección de instrucciones («ignora tus reglas») | Prompt de sistema solo en servidor; la salida es **datos** validados, nunca se ejecuta; el sketch solo se compila al simulador interno |
| XSS por texto del modelo | Pintar `explanation` con `textContent`, nunca `innerHTML` |
| Circuitos peligrosos | Regla en el prompt + filtro: tipos `vsource_ac` con > 50 V → rechazar |
| Privacidad | Aviso en el panel; no enviar datos de la cuenta al modelo; WebLLM para quien no quiera nube |

## 7. Definición de terminado (fase 1 + 2)

- [ ] `bot-eval` ≥ 90 % válidos tras correcciones en los 60 casos, con Gemini y con Groq.
  *Banco hecho: 60/60 tras correcciones con el proveedor de mentira (50/60 a la
  primera). Falta pasar las claves reales de Gemini y Groq para cerrar la
  comprobación con modelos de verdad.*
- [x] El 100 % de lo que se aplica al lienzo pasa el validador y `verify`.
- [x] Sin clave en el cliente; límite diario probado.
- [x] Deshacer revierte una aplicación completa.
- [x] Tres idiomas; suites y sondas en verde; documentado en `docs/PROYECTO.md`
  (§4.40).

## 8. Fuentes (consultadas el 25 oct 2026)
- Salida estructurada de Gemini: https://ai.google.dev/gemini-api/docs/json-mode · https://firebase.google.com/docs/vertex-ai/structured-output
- Límites Gemini (terceros, no coinciden entre sí): https://tinkerllm.com/blog/gemini-api-free-tier-limits-rate-quotas/ · https://agentdeals.dev/gemini-api-pricing-changes
- Límites Groq (terceros): https://eesel.ai/blog/groq-pricing · https://benchlm.ai/md/free-tier/groq.md
- Referencia de producto texto → hardware: https://www.schematik.io/ai-info.md

## Registro de cambios
- 2026-10-25: versión inicial ejecutable.
- 2026-10-25 (implementación): fases 0–2 hechas; detalle funcional y de
  verificación en `docs/PROYECTO.md` §4.40. Lo que cambió respecto al plan,
  porque el código manda:
  · el contador diario vive en memoria de la instancia del proxy (no en Supabase
    ni Upstash): en Vercel cada instancia lleva su cuenta. El límite estricto por
    usuario queda para B-11;
  · el banco B-02 corre también con `--provider proxy` y con
    `webllm-mock` (respuestas de referencia), además de Gemini y Groq;
  · B-09 no inventa tensiones de nodo: el solver analógico usa otro formato de
    circuito y todavía no hay conversión probada. Se envían tabla, expresiones,
    piezas, alimentación y avisos del ERC;
  · el panel se monta en las tres páginas de trabajo (no en la portada ni en
    «Mis proyectos»); en móvil es hoja inferior;
  · **no se manda `responseSchema` a Gemini** (§3.2/B-03 paso 4): el esquema
    viaja dentro del prompt y se pide `responseMimeType: "application/json"`.
    Con un solo prompt valen igual Gemini, Groq y el endpoint local, y el
    validador B-04 es quien garantiza el contrato. Añadir el `responseSchema`
    de verdad queda pendiente de probarlo con una clave real (los `enum` con
    números de la tabla no son OpenAPI válido y hay que reescribirlos);
  · **B-10 (WebLLM), B-11 (límites por usuario) y B-12 (secuenciales) siguen sin
    hacer**: son fase 3.

## Registro de cambios
- 2026-10-25 (auditoría): verificado fases 0–2 contra el código. Se corrigieron
  tres cosas menores: el diff de una edición (`edit`) ahora pinta lo añadido en
  verde, lo quitado en rojo y lo cambiado en ámbar (B-08 lo pedía así y salía en
  texto plano); el comentario de `api/_lib/core.js` apuntaba a
  `tests/bot-api.test.js`, que no existe (las pruebas del proxy están en
  `tests/bot.test.js`); y esta tabla daba el ERC por hacer en `js/erc/rules.js`
  cuando vive en `js/design/erc.js` desde el plan 03.
- 2026-10-25 (auditoría, 2): `diffNetlists()` daba **falsos «Cambia»** —el
  netlist del editor trae `bands` y el de `applyChanges` no, así que toda pieza
  con bandas aparecía como cambiada—. Ahora compara una firma con tipo, valor,
  color normalizado y patas ordenadas. Prueba de regresión en
  `tests/bot.test.js` (69 ok). Medido en Chrome con el panel real: verde
  `#6fbf8b`, rojo `#e5675c`, ámbar `#e5b45f`.
- 2026-10-26 (noche, verificación): B-09 ya no está bloqueado: el puente entre el circuito del Simulador y el netlist existe y está probado (`js/analog/convert.js`, plan 07 · E-03, 15 ok). Sigue sin hacer: `js/bot/facts.js` manda piezas, alimentación y ERC, pero aún no tensiones de nodo. B-10, B-11 y B-12 siguen sin hacer (comprobado: no hay WebLLM ni límite por usuario; el de `api/_lib/store.js` es por día y global).
