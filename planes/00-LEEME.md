# Planes de breadwire · cómo usarlos

Fecha: **27 de octubre de 2026** · Versión **1.0.0-beta.4**

Escrito para **una IA (o una persona) que llegue nueva** y tenga que trabajar
sin haber participado en nada de lo anterior. Léelo entero: son dos minutos y
ahorra media hora de buscar.

## Si sólo tienes un minuto

Lee **`REPORTE-2026-10-28.md`**: una página con las 22 tareas que quedan, cuáles
esperan al dueño, cuáles a la otra mano y cuáles se pueden hacer ya. Es una foto
fechada; la referencia viva sigue siendo `ESTADO.md`.

## Empieza por `ESTADO.md`

`ESTADO.md` es **el documento de referencia**: qué está hecho y con qué prueba,
qué código hay escrito pero sin conectar, qué falta, qué depende del dueño y
qué está roto. Este fichero sólo explica **cómo se trabaja aquí**.

Si algo de `ESTADO.md` no cuadra con el código, **gana el código**: corregir el
documento es parte del trabajo, no un extra.

## Qué hay en esta carpeta

| Fichero | Contenido | Estado |
| --- | --- | --- |
| **`ESTADO.md`** | La referencia: hecho, bases, pendiente, errores | **vivo** |
| `03-ideas-pcbx-tinkercad-schematik.md` | Lo que falta de la investigación de PCBX, Tinkercad y Schematik: **T1, T4, T5, R5** (S3, cerrada, se queda como nota del ERC) | vivo |
| `04-chatbot-circuitos.md` | El asistente texto → circuito: **fase 3** (B-10, B-11, B-12) y el banco con claves reales | vivo |
| `06-que-anadir.md` | Funciones nuevas: **N-02, N-03, N-07, N-08, N-12, N-14, N-16** | vivo |
| `07-escalabilidad.md` | **E-01, E-02, E-05, E-06, E-07** | vivo |
| `09-interfaces.md` | **IF-02 e IF-06** (lo que queda); IF-03/04/05/08 cerradas, su diseño sigue ahí | vivo |
| `RESUMEN-2026-10-27.md` | Foto del 27 oct: lo cerrado, los cinco planes vivos y lo que depende del dueño | **histórico** |
| `REPORTE-2026-10-28.md` | Foto del 28 oct: las 22 tareas, quién las bloquea y qué se corrigió al contrastarlas | **histórico** |
| `COORDINACION.md` | Reparto de ficheros entre agentes que trabajan a la vez. Sus §4–§9 son el diario del 26 oct | **histórico** |
| `VERIFICACION-2026-10-26.md` | Informe fechado de la verificación de seis capas | **histórico** |

**Los planes 01 (login), 02 (prioridades), 05 (urgentes) y 08 (competencia) se
borraron**: no les quedaba nada por hacer. Lo que contenían y lo que sigue
abierto de cada uno está en `ESTADO.md` §5.

## Contexto del proyecto (verificado el 27 oct 2026)

- Ruta: `D:\breadwire\breadwire\` (la raíz de la app; el repo es
  `github.com/AlejandroNass/breadwire`, rama `master`).
- **Web estática con módulos ES, sin paso de compilación y sin
  `package.json`.** Se sirve con `PORT=3000 node tools/serve.js`. **Nunca con
  `file://`**: los módulos no cargan.
- Despliegue en **Vercel**, que ejecuta `node tools/build-deploy.js` y publica
  `dist/`. `vercel.json` lleva el *redirect* `/ → /login.html` (temporal), las
  cabeceras de seguridad por página y la caché. El paquete **no** incluye
  `planes/`, `docs/`, `tests/` ni `tools/`.
- **12 páginas**: `login.html` (la puerta), `home.html` (portada),
  `index.html` (esquemático), `protoboard.html` (2D), `protoboard3d.html` (3D),
  `simulador.html`, `digital.html`, `circuitos.html` (Análisis de circuitos),
  `projects.html` (Mis proyectos), `start.html`, `privacidad.html` y
  `condiciones.html`.
- **La nube está encendida en producción**: Supabase `rmiucqnqducjzfeooywg`
  con `0001_init.sql` aplicado y login con Google funcionando. Las claves viven
  en `supabase/cloud.json` (que no se publica) y el build las inyecta en
  `dist/js/auth/config.js`. **En el repo, `js/auth/config.js` va vacío**: con
  los dos valores vacíos la app no descarga el SDK y funciona en local, y hay
  una sonda que lo comprueba.
- `translator.js` es un **script clásico** (no módulo) que expone en `window`:
  `translateCircuit`, `verifyTranslation`, `WIREBOARD_EASE`,
  `WIREBOARD_DIP_PINS`, `WIREBOARD_CABLE_COLORS`, `WIREBOARD_NET_ROLES`,
  `WIREBOARD_RES`, `WIREBOARD_LED_COLORS`. No se convierte en módulo y sólo se
  toca con `node tests/translator.test.js` (36 ok) en verde.
- Formato de netlist analógico: `{ components: [{ ref, type, pins: { <pata>:
  <red> }, value? }], nets: { <red>: ['REF.pata', …] } }`. Tipos y patas en
  `COMPONENT_SPECS` de `translator.js`.
- **Persistencia = `localStorage`** (`wireboard.v1`, `wireboard.netlist.v1`,
  `wireboard.boardConfig.v1`, `wireboard.digital.*`, `wireboard.sim.v1`,
  `wireboard.theme.v1`, `wireboard.lang.v1`…) y, con sesión, Supabase. La
  lista completa de claves está en `docs/FORMATO-PROYECTO.md` §8.
- **Cabecera = marca + tuerca.** El panel del engranaje lo construye
  `js/theme.js` (botón `#themeGear`, panel `#settingsPop`) y admite grupos de
  fuera con `registerSettingsSection()`; ahí vive «Tu cuenta». **No se añaden
  botones nuevos a la cabecera** salvo los informativos que ya tiene la
  portada.
- i18n: **todo texto visible nuevo necesita clave** en `DICT.en`
  (`js/i18n.js`) **y** en `js/i18n-ja.js`. La clave es la cadena española
  exacta, literal. `DEFAULT_LANG = 'en'`. Lo vigila `tools/t-i18n-scan.cjs`.
- Pruebas: `node tools/test.js` (**103 suites · 1 937 ok · 0 fallos · 1 204 s**) y
  `--fast` (**100 · 1 927 · 108 s**). Sondas: `node tools/run-probes.cjs` (88
  activas; `--dist` añade las 5 del paquete). Una sonda suelta se lanza con
  `node tools/t-algo.cjs`, con el servidor en el 3000.
- Reglas de la casa en `AGENTS.md`: copia en `backup/<fecha>-<motivo>/` antes
  de algo estructural; no borrar `.workbuddy-ai/`; **el árbol no lleva
  material de consulta ni capturas**; no se dice de dónde salió nada; la
  palabra «constructor» no se usa para el entorno digital.

## Formato de las tareas

Cada tarea que queda tiene:

- **ID** (p. ej. `N-07`), **depende de**, **ficheros**.
- **Pasos** numerados, en el orden en que se hacen.
- **Aceptación**: condiciones comprobables; la tarea no está hecha si falla una.
- **Prueba**: comando o comprobación manual concreta.

Reglas para quien ejecute:

1. **Una tarea a la vez**; al acabarla, `node tools/test.js --fast`.
2. Si un paso contradice el código real (un nombre cambió), **gana el código**:
   ajustar el plan y anotarlo en su «Registro de cambios».
3. **No inventar APIs de servicios externos**: consultar la documentación
   oficial en el momento de implementar; los límites gratuitos cambian.
4. **Nunca subir claves secretas.** Las dos de Supabase son públicas por
   diseño (las protege RLS); la `service_role` y las de los modelos, no.
5. **Toda base nueva necesita su prueba.** Si escribes un módulo que ninguna
   página carga y ninguna prueba toca, no está hecho: está en §2 de
   `ESTADO.md` como deuda.

## Orden recomendado

```
lo del dueño (OneDrive, 0002, JWT, consentimiento de Google)
  → regenerar las referencias de t-visual
  → conectar las bases (versiones, lecciones, 555)
  → interfaces cortas (placa, depurador, Wokwi)
  → galería y clases (necesitan 0002)
  → lo grande: IF-02, E-06, R5, E-01
```

El detalle de por qué ese orden está en `ESTADO.md` §6.
