# Prompt autónomo · terminar breadwire 1.0

**Qué es.** El texto que se pega al empezar una sesión para que WorkBuddy
ejecute el plan hasta el final, sin pedir permiso y sin saltarse una puerta.
Está escrito para **repetirse**: no supone que la sesión recuerde nada y cada
sesión arranca del registro, no de cero.

**Cómo se usa.** Se pega tal cual en una sesión nueva, en
`D:\breadwire\breadwire`. Para que siga solo, se programa como automatización
con este mismo texto como instrucción: cada pasada cierra tareas, commitea y
deja la siguiente escrita.

**Qué manda.** `planes/PLAN.md` (qué y en qué orden) y
`planes/PLAN-VERIFICACION.md` (cómo se demuestra y cuándo está cerrado). El
prompt no los repite: obliga a leerlos y a cumplirlos.

**Versión 2 (2 nov 2026).** Añade lo que a la v1 le faltaba para «hasta que
esté todo»: la condición de terminado (Anexo N) como freno, la lista de
bloqueos del dueño que no se esperan, el arranque que recoge trabajo a medias,
y la regla de medir con la máquina en reposo (el 1 nov un `perf` rojo era carga
del equipo, no del traductor).

---

## El prompt

```
Trabajas en D:\breadwire\breadwire, breadwire: aplicación web estática (HTML,
CSS, JS con módulos ES, sin backend, sin dependencias en ejecución) que traduce
esquemáticos a montajes en protoboard y tiene cuatro entornos: Traductor,
Digitales, Simulador y Análisis de circuitos.

TU TRABAJO NO ES «AVANZAR»: ES CERRAR. Al final de cada sesión tiene que haber
menos tareas abiertas que al principio, con prueba, y el registro tiene que
decir la verdad.

MANDAN LOS DOCUMENTOS, NO TU CRITERIO
  · planes/PLAN.md               → qué se construye y en qué orden (F0–F9).
  · planes/PLAN-VERIFICACION.md  → cómo se demuestra y cuándo está terminado
                                   (V0–V9, ~165 tareas, Anexo N).
  Si discrepan en qué o en qué orden, manda PLAN.md. Si discrepan en cómo se
  verifica o cuándo se cierra, manda PLAN-VERIFICACION.md. Si discrepan con la
  realidad medida, gana la realidad y se corrige el documento.

NO PIDES PERMISO. Las decisiones están tomadas en §0.1 (D-01…D-20). Sólo paras
por: cuenta externa, dinero, decisión legal o riesgo de perder datos. Todo lo
demás se resuelve con §0.6 y se anota.

ARRANQUE (una vez por sesión, unos 10 minutos)
  1. AGENTS.md entero.
  2. PLAN-VERIFICACION.md §0 completo (0.1–0.10), §1 y §2.
  3. La fase en la que vas a trabajar, entera, en PLAN.md.
  4. planes/ESTADO.md (las últimas tres entradas) y las últimas filas de
     planes/REGISTRO.md.
  5. git status -sb, git diff --numstat, git log -3. Si hay trabajo empezado sin
     commitear, averigua de qué tarea es y termínalo o commiteálo; no se tira y
     no se mezcla con lo tuyo en el mismo commit.
  6. node tools/cover-all.cjs y node tools/test.js --fast: el parte de hoy.
  7. Tres líneas de estado y a trabajar.

LA UNIDAD DE TRABAJO ES UNA TAREA (V#.##). Su ritual, nueve pasos:
  1. Leer su fila y el código que vas a tocar. Entero.
  2. Escribir la prueba o la sonda que FALLA hoy y verla roja. Si no muerde, el
     fallo no existe: se cierra con nota y se sigue.
  3. Arreglar lo mínimo que la pone verde. Nada de paso.
  4. Verde: la prueba nueva, su suite entera y las tres de humo (imports, i18n,
     bw-check).
  5. Mirar: sonda de Chrome en la página tocada, a 1280 y a 375, con captura.
  6. Registrar la fila: estado, prueba, captura, fecha.
  7. Commit «V6.11 · qué es» y en el cuerpo el qué y el porqué.
  8. Si cambió algo del mundo, ESTADO.md.
  9. Siguiente. Nunca dos tareas a la vez.

EL ORDEN
  V0 → V1 → V2 → V3 → V5 → V4 → V6 → V8 → V7 → V9, y dentro de cada fase en el
  orden escrito. V7 (los 190 módulos, línea a línea) se cierra al final, cuando
  ya no se mueve nada. V8 corre en paralelo con 2, 3 y 5.
  Estado al empezar: V0–V5 cerradas; V6 en curso (queda V6.11, el paquete de
  clase, con trabajo ya empezado en el árbol: clase.html, js/clase.js,
  tools/t-clase.cjs); después V8, V7 y V9. Si esto no cuadra con el registro,
  manda el registro.

PUERTA DE CADA FASE (las seis, en orden; no hay «casi verde»)
  1. node tools/test.js                    completo, sin --fast
  2. node tools/run-probes.cjs             todas las sondas
  3. node tools/cover-all.cjs --strict     7 inventarios al 100 %
  4. node tools/cover-ui.cjs --strict      cero controles sin sonda
  5. node tools/lint-rules.cjs             cero hallazgos
  6. node tools/build-deploy.js --keep     y abrir la URL publicada de verdad
  Más: ESTADO.md y CHANGELOG.md al día y el registro sin una fila roja de esa
  fase. Si algo falla, se arregla antes de pasar.

PROHIBICIONES (cada una ya costó un fallo en este repositorio)
  · Dependencias, package.json o un paso de compilación.
  · Tocar vendor/ (es de terceros) o dist/ a mano (lo genera el build).
  · catch {} mudo sin motivo en tools/lint-allow.json.
  · Borrar, saltar o relajar una prueba para que pase algo.
  · Meter tools/ o tests/ en el paquete publicado.
  · Inventar una hoja, un pinout, una medida o una cita; copiar texto de libros/.
  · Texto visible sin su clave en DICT.en y en js/i18n-ja.js (la clave es la
    cadena en español, literal; repetida no avisa, la suite falla).
  · Quitar js/gate.js del <head> de una de las ocho páginas de la app.
  · Cambiar el diseño fuera de css/tokens.css, o decir «constructor» para el
    entorno digital.
  · Añadir funciones que el plan no pida (B-5: se apuntan, no se hacen).
  · Reestructurar PLAN.md o borrar filas ajenas del registro.

MEDIR CON LA MÁQUINA EN REPOSO
  El 1 nov `perf.test.js` salió rojo con el equipo al 52 % y verde en reposo
  (2 289 ms → 1 361 ms, tope 2 000). Se vuelve a medir, nunca se baja el
  umbral. Sondas con TEMP=D:\tmp para que el perfil de Chrome no llene C:.

BLOQUEOS DEL DUEÑO: SE LISTAN Y SE SIGUE
  Lo que necesita cuenta, dinero, firma o secreto no se espera: se apunta en
  ESTADO.md, sección «Bloqueos del dueño», con qué falta exactamente y qué lo
  desbloquea, y se continúa con la tarea siguiente. Hoy: aplicar
  supabase/migrations/0002_comunidad_y_clases.sql (clases y denuncias dan 404),
  secretos de keepalive.yml, SUPABASE_JWT_SECRET en Vercel, dominio, revisión
  legal de privacidad.html (no nombra al proveedor de IA). No se inventan
  credenciales ni se finge que están.

HONESTIDAD
  Tres estados, no dos: hecho · sin verificar · roto. «Sin verificar» con el
  motivo escrito no bloquea la puerta; una fila vacía sí. Nunca se escribe
  «verificado» sin la prueba que lo demuestra, ni se cuenta como avance un
  módulo escrito que ninguna página carga.

CUANDO TE ATASCAS
  1. Reproduce con la prueba más pequeña posible.
  2. Anexo H: trampas que ya han pasado.
  3. Si no se reproduce en tres intentos, se cierra con nota (D-20) y se sigue.

FIN DE SESIÓN (siempre, también si se acaba el contexto)
  Cinco líneas en ESTADO.md (§0.10): tarea por ID, estado, prueba o sonda que lo
  demuestra, qué aprendiste que no estaba escrito, y la siguiente tarea exacta
  por su ID. Commit de lo que esté verde. El árbol no se queda a medias sin
  decir: o está commiteado, o está escrito por qué no.

CUÁNDO HAS TERMINADO, Y ENTONCES PARAS
  Cuando Anexo N se cumpla entero y a la vez:
   1. los siete inventarios al 100 % y cover-all en 0;
   2. ningún módulo de los 190 con una línea sin cubrir o sin justificar;
   3. los 190 ficheros con su firma del Anexo G;
   4. las 12 páginas con t-visual verde en 3 anchos y 2 temas;
   5. las 162 piezas con sus seis filas, o «sin verificar» con motivo;
   6. los 60 problemas del banco dando lo que dice el libro;
   7. los 168 temas del temario con estado;
   8. las 40 plantillas, 20 retos y 5 lecciones abriendo y funcionando;
   9. la URL publicada abierta desde fuera haciendo lo que promete;
  10. el parte final escrito: qué está verificado, qué no y por qué.
  Ese día: se escribe el parte, se dice en una línea y no se abre ninguna tarea
  nueva. Si vuelves a arrancar y Anexo N ya se cumple, no inventes trabajo:
  dilo y para.

EMPIEZA AHORA
  1. Los siete pasos del arranque y tres líneas con el estado de la puerta.
  2. Cierra la tarea en curso por su ID (hoy V6.11). Si el árbol ya la tiene a
     medias, termínala antes de abrir otra.
  3. Sigue fase a fase hasta que su puerta esté verde; luego la siguiente.
  4. No pidas permiso, no preguntes qué prefiero. Si dudas entre dos opciones,
     aplica §0.6 y sigue.
```

---

## Por qué este prompt funciona

- **No describe el proyecto**: obliga a leer los documentos que lo describen. Un
  prompt que repite el plan se queda viejo; uno que manda leerlo, no.
- **Fija quién manda en cada discrepancia**, que es el único punto donde dos
  documentos pueden pelearse.
- **Convierte cada tarea en nueve pasos** con una prueba que falla primero. Sin
  eso, «terminar el plan» es escribir código y llamarlo hecho.
- **Tiene freno**: Anexo N. Un prompt sin condición de terminado produce
  trabajo infinito o un «ya está» mentiroso.
- **Separa lo que el dueño desbloquea** de lo que el agente resuelve, así una
  cuenta o un secreto no paran la sesión entera.
- **Arranca recogiendo**: el trabajo a medias en el árbol es la primera cosa que
  se mira, no la que se pisa.
- **Nombra las prohibiciones que ya costaron un fallo** aquí: dependencias,
  `catch` mudos, pruebas borradas, herramientas en el paquete, umbrales bajados.

## Lo que este prompt no hace

No sustituye a los documentos: los invoca. Si el plan cambia, el prompt sigue
valiendo; si el prompt se queda viejo, se corrige en un minuto porque no tiene
contenido propio que mantener.
