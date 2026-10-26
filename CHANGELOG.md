# Cambios de breadwire

Lo que cambia en cada versión, de lo más nuevo a lo más viejo. El estado
detallado —qué hace cada entorno, qué es beta y qué queda pendiente— está en
`docs/PROYECTO.md`; las reglas para tocar el código, en `AGENTS.md`.

## 1.0.0-beta.1 — 25 de octubre de 2026 · **beta definitiva**

La primera beta que se puede enseñar entera: el traductor está cerrado y
verificado, y los otros dos entornos (simulador analógico y digitales) están
en beta declarada. Lo que queda pendiente es de cuentas y de infraestructura
—claves del asistente, remoto de git, dominio—, no de código de la aplicación.

### Traductor (el producto)

- **Traductor v10.** Rieles por placa (`railNodeId`), cableado con la
  distancia física real en dos pasadas (vuelo de pájaro y camino real, se
  queda el mejor), reparación de la pieza que no cabe, y densidad medida
  placa a placa. Medido contra v9 en 60 casos con un comprobador físico
  independiente: **nunca peor**, y 1–4 % menos cable.
- **Mando de densidad con sentido.** El 10 % es el montaje compacto (valor de
  serie) y cada paso separa más hasta llenar la placa al 95 %. Las
  configuraciones guardadas con el mando viejo migran solas (60 % → 10 %);
  por encima del 60 % el significado no cambió y se respeta.
- **El Worker ya no pierde el primer pedido** (`onmessage` antes del
  `import()`), y si falla se traduce en línea.
- **Comprobador físico independiente** (`tests/helpers/physical-check.js`):
  une los agujeros por tiras y rieles, sin mirar nada de lo que calcula el
  traductor, y comprueba huecos repetidos, cortos y patas en dos placas.

### Protoboard 3D

- **El cable entra en el hueco a plomo.** Antes el último tramo caía en
  diagonal y el tubo quedaba tangente a la cara de la placa: parecía
  atravesarla. Ahora baja en vertical hasta `PLUG_Y` y el resto del cable
  vuela a `REST_Y`.
- **Las etiquetas de referencia ya no son obstáculo.** La caja de la pieza
  se mide sólo con mallas: el `Sprite` del nombre metía 20 unidades de más y
  el cable saltaba por encima de la nada (máximo 25,3 → 17,7).

### Asistente que construye circuitos (plan 04)

- Panel de chat en las tres páginas de trabajo (`Ctrl+K`), con siete
  intenciones: `digital_table`, `digital_expr`, `analog`, `arduino`, `edit`,
  `explain`, `refuse`.
- **La IA propone; breadwire comprueba**: validador propio, ERC, traductor y
  compilador antes de enseñar nada; hasta tres intentos con los errores
  concretos de vuelta al modelo.
- **Aplicar con deshacer**: se dibuja el netlist, se comprueba con el
  `analyze()` del editor que el dibujo da exactamente esas redes y se aplica
  con `commit()`; `Ctrl+Z` revierte la aplicación entera.
- **El diff de una edición va en color**: lo que entra en verde, lo que sale
  en rojo, lo que cambia en ámbar.
- **El proxy tiene la clave, no el navegador**: `/api/bot` elige proveedor
  (Gemini, Groq de reserva, endpoint compatible con OpenAI), limita por IP,
  cachea y responde 503 sin claves en vez de fallar en silencio.
- **Banco de evaluación de 60 peticiones** con criterios verificables
  (`tools/bot-eval.mjs`): 50/60 válidas a la primera y 60/60 tras
  correcciones con el proveedor de mentira.

### Interfaz

- **Cuarta puerta en la portada: «Plantillas»**, con su CSS y sus iconos al
  tamaño de las demás (el icono suelto se estiraba a 332 px y ninguna prueba
  del DOM lo veía; ahora se mide lo que se pinta).
- **Fuera el grupo «Proyecto» del engranaje** (a petición del dueño): el
  proyecto se guarda en la nube desde «Mis proyectos». Se retiraron
  `js/project-file.js` y su sonda.

### Repositorio

- **Fuera 155 MB de material de referencia de terceros.** No formaba parte de
  la aplicación ni de `dist/`; sólo estaba ahí como consulta. Antes de borrarlo
  se reubicó lo único irreemplazable: tres esquemáticos `.circ` de ejemplo, hoy
  en `tests/circ/`, que son la entrada de `tests/circ-import.test.js` y de
  `tools/t-circ.cjs`.
- **Las pruebas que dependían de ese material se reescribieron.** Donde
  comparaban contra un volcado externo, ahora comprueban el catálogo contra sí
  mismo y contra la hoja de datos: `catalog-chips.test.js` (29), `parity` (11),
  `catalog-all` (9), `chip-symbols` (19), `clock` (5) y `datasheet` (19), todas
  en verde. La cobertura fina de patillaje sigue donde estaba.
- **La documentación describe cómo funciona, no de dónde salió.** Los
  comentarios de `catalog*.js`, `datasheet.js`, `engine.js`, `pinmap.js`,
  `logisim-import.js` y los documentos que los citaban hablan del
  comportamiento, del datasheet de la serie 74LS y del formato de Logisim, que
  es lo que hace falta para tocar el código.

### Documentación

- Cinco planes nuevos: `05-urgentes`, `06-que-anadir`, `07-escalabilidad`,
  `08-competencia` y `09-interfaces`, con su orden de ejecución en
  `planes/00-LEEME.md`.
- `docs/PROYECTO.md` al día y **sin números de sección repetidos**: el
  osciloscopio, el gizmo, las tiras y el cable del 3D pasan a §4.44–§4.47.

### Verificación de esta versión

```bash
node tools/test.js              # 62/62 suites · 1505 comprobaciones · 0 fallos
node tools/test.js --fast       # 60/60 suites · 1497 comprobaciones · 0 fallos
node tools/run-probes.cjs       # 57/57 sondas de Chrome · 724 comprobaciones
node tools/dup-report.cjs --check
```

- `translator` 36 · `translator-v10` 13 · `bot` 69 · `bot-eval` 8 · `modules`
  y `multiboard` en verde.
- `dist/` regenerado con `node tools/build-deploy.js --keep`.

### Pendiente (no es código de la aplicación)

- **Claves del asistente**: `GEMINI_API_KEY` y/o `GROQ_API_KEY` para medir el
  umbral del 90 % con un modelo de verdad.
- **Remoto de git**: el repositorio existe en local; crear el remoto y
  `git push` necesitan la cuenta del dueño.
- Plan 01: dos valores en `js/auth/config.js`, el SQL y el dominio.
- Fase 3 del asistente: WebLLM sin conexión, límites por usuario con Supabase
  y proyectos secuenciales.
