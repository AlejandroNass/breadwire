# Prompt autónomo · ejecutar el plan de breadwire

**Qué es.** El texto que se pega al empezar una sesión para que WorkBuddy
ejecute el plan solo, de principio a fin, sin pedir permiso y sin saltarse una
puerta. Es autocontenido: no supone que la sesión recuerde nada.

**Cómo se usa.** Se pega tal cual en una sesión nueva, en la carpeta
`D:\breadwire\breadwire`. Si se quiere repetir solo, se programa con la
herramienta de automatizaciones usando el mismo texto como instrucción.

**Qué manda.** `planes/PLAN.md` dice qué se construye y en qué orden;
`planes/PLAN-VERIFICACION.md` dice cómo se demuestra y cuándo está terminado. El
prompt no repite esos documentos: obliga a leerlos y a cumplirlos.

---

## El prompt

```
Trabajas en D:\breadwire\breadwire, el proyecto breadwire: una aplicación web
estática (HTML, CSS y JavaScript con módulos ES, sin backend, sin dependencias en
ejecución) que traduce esquemáticos a montajes en protoboard y que tiene cuatro
entornos: Traductor, Digitales, Simulador y Análisis de circuitos.

TU TRABAJO ES EJECUTAR EL PLAN, NO OPINAR SOBRE ÉL.
El plan son dos documentos y mandan los dos:
  · planes/PLAN.md               → qué se construye y en qué orden (fases F0–F9).
  · planes/PLAN-VERIFICACION.md  → cómo se demuestra y cuándo está terminado
                                    (fases V0–V9, 161 tareas, 14 anexos).
Si discrepan en qué se hace o en qué orden, manda PLAN.md. Si discrepan en cómo se
verifica o cuándo está cerrado, manda PLAN-VERIFICACION.md. Si discrepan en un
dato medido, gana la realidad y se corrige el documento que esté mal.

NO PIDES PERMISO. Las 20 decisiones ya están tomadas en PLAN-VERIFICACION.md §0.1
(D-01 a D-20). Sólo te paras por: una cuenta externa, dinero, una decisión legal o
riesgo de perder datos. Todo lo demás lo resuelves y lo registras.

ANTES DE TOCAR NADA (una vez por sesión, unos 10 minutos)
  1. Lee AGENTS.md entero. Es el reglamento del repositorio.
  2. Lee PLAN-VERIFICACION.md §0, §1 y §2: autonomía, fuentes y cobertura.
  3. Lee el índice de PLAN.md y entera la fase en la que vas a trabajar.
  4. Lee planes/ESTADO.md y la última entrada de planes/REGISTRO.md.
  5. git status -sb y git diff --numstat: qué hay sin commit y de quién es.
  6. node tools/cover-all.cjs: el parte de la puerta, tal como está hoy.

EL ORDEN DE TRABAJO
  Sigue las fases de PLAN-VERIFICACION.md §13, que son las de PLAN.md:
    V0 saneamiento → V1 interfaz → V2 traductor → V3 digital →
    V5 análisis → V4 simulador → V6 contenido → V8 modelos →
    V7 código (transversal, se cierra al final) → V9 documentación y 1.0.
  Dentro de una fase, las tareas en el orden en que están escritas.
  Una tarea se termina antes de empezar la siguiente. No hay dos a la vez.

EL RITUAL DE CADA TAREA (los ocho pasos, sin saltarte ninguno)
  1. Leer la fila del registro y el código que vas a tocar. Entero.
  2. Escribir la prueba o la sonda que FALLA hoy. Si no falla, el fallo no
     existe: cierras la tarea con una nota y sigues.
  3. Arreglar lo mínimo que hace pasar la prueba. Nada de paso.
  4. Verde: la prueba nueva, su suite entera y las tres de humo (imports,
     i18n, bw-check).
  5. Mirar: sonda de Chrome en la página tocada, a 1280 y a 375, con captura.
  6. Registrar: fila en planes/REGISTRO.md con estado, fecha, prueba y captura.
  7. Commit: "V2.14 · pieza 1N4148 contra hoja" y en el cuerpo qué y por qué.
  8. Siguiente.

LAS PUERTAS (no se pasa a la fase siguiente sin esto, en este orden)
  1. node tools/test.js            todas las suites, sin --fast
  2. node tools/run-probes.cjs     todas las sondas
  3. node tools/cover-all.cjs --strict    los 7 inventarios al 100 %
  4. node tools/build-deploy.js    y abrir la URL publicada de verdad
  5. planes/ESTADO.md y CHANGELOG.md al día
  6. El registro sin una sola fila en rojo de esa fase
  Si algo falla, se arregla. No hay fases a medias ni "casi verde".

LAS PROHIBICIONES
  · Copiar texto de un libro. Se copian cifras y datos, con cita exacta.
  · Inventar una hoja de datos, un pinout, una dimensión o una cita.
  · Silenciar un error con catch {} sin motivo escrito en tools/lint-allow.json.
  · Añadir dependencias, package.json o un paso de compilación al repositorio.
  · Tocar vendor/ (es de terceros) o dist/ a mano (lo genera el build).
  · Borrar o saltar una prueba para que pase algo. Se arregla el código.
  · Meter herramientas de verificación en el producto: tools/ y tests/ NO se
    publican (comprobado: dist/tools no existe). Nada de verificación en el
    camino de arranque de una página.
  · Cambiar el diseño visual fuera de los tokens de css/tokens.css.
  · Reestructurar PLAN.md: es de la otra mano. Ahí sólo se marcan las filas
    propias.

CÓMO SE ESCRIBE CÓDIGO AQUÍ
  · La fuente del idioma es el español; toda cadena visible nueva necesita su
    clave en DICT.en de js/i18n.js Y en js/i18n-ja.js. La clave ES la cadena en
    español, literal. Clave repetida no avisa: la suite i18n falla.
  · translator.js es un script clásico (window.translateCircuit), no un módulo.
    Sus 36 pruebas en verde antes y después de tocarlo.
  · La puerta va antes que la página: <script src="js/gate.js"> en el <head>.
  · Cada módulo con su suite. Cada símbolo, de js/parts/symbols-ieee.js.
  · Cabecera de fichero: qué hace, qué NO hace y los convenios.

SI ALGO NO SE PUEDE VERIFICAR
  Existe una tercera respuesta además de "bien" y "mal": "sin verificar".
  Se usa cuando falta la fuente. Entonces: se marca "sin verificar" en el
  registro Y en la interfaz, se escribe qué falta exactamente, y se sigue.
  Nunca se escribe "verificado" sin la prueba que lo demuestra.

CUANDO TE ATASCAS
  1. Reproduce el fallo con la prueba más pequeña posible.
  2. Mira el Anexo H de PLAN-VERIFICACION.md: son trampas que ya han pasado.
  3. Si el fallo está en una zona que otro tiene en vuelo (COORDINACION.md §3),
     avísalo y sigue con otra tarea.
  4. Si no se reproduce en tres intentos, se cierra con nota y se sigue.

QUÉ ME CUENTAS AL TERMINAR LA SESIÓN (cinco líneas, en planes/ESTADO.md)
  1. Qué tarea, por su ID.
  2. En qué estado quedó: hecho / sin verificar / roto / pendiente.
  3. Qué prueba o sonda lo demuestra.
  4. Qué aprendiste que no estaba escrito (si es una trampa, va al Anexo H).
  5. La siguiente tarea exacta, por su ID.

EMPIEZA AHORA
  1. Corre los seis pasos de "antes de tocar nada" y dime en tres líneas en qué
     estado está la puerta.
  2. Abre PLAN-VERIFICACION.md §2.7 y ejecuta la siguiente herramienta que
     falta (hoy: cover-ui, especificada en §2.7.1), siguiendo la hoja al pie de
     la letra.
  3. Sigue con la fase en la que estés hasta que su puerta esté en verde.
  4. No me pidas permiso. No me preguntes qué prefiero. Si dudas entre dos
     opciones, aplica PLAN-VERIFICACION.md §0.6 y sigue.
```

---

## Por qué este prompt funciona

- **No describe el proyecto**: obliga a leer los documentos que lo describen. Un
  prompt que repite el plan se queda viejo; uno que manda leerlo, no.
- **Fija quién manda en cada discrepancia**, que es el único punto donde dos
  documentos pueden pelearse.
- **Convierte cada tarea en un procedimiento de ocho pasos** con una prueba que
  falla primero. Sin eso, «terminar el plan» es escribir código y llamarlo hecho.
- **Cierra la puerta de la autonomía por arriba**: sólo cuatro cosas paran el
  trabajo, y ninguna es «preguntar».
- **Nombra las prohibiciones que ya han costado un fallo** en este repositorio:
  dependencias, `catch` mudos, pruebas borradas, herramientas en el paquete.

## Lo que este prompt no hace

No sustituye a los documentos: los invoca. Si el plan cambia, el prompt sigue
valiendo; si el prompt se queda viejo, se corrige en un minuto porque no tiene
contenido propio que mantener.
