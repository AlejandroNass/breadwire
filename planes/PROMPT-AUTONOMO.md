# Prompt autónomo · cerrar breadwire 1.0 (versión 3, 3 nov 2026)

**Qué es.** El texto que se pega al empezar una sesión para que WorkBuddy
termine breadwire sin pedir permiso y sin saltarse una puerta. Está escrito
para **repetirse**: no supone que la sesión recuerde nada.

**Qué cambia en la v3.** El prompt **incluye terminar los planes** —no queda
una tarea suya abierta— y añade dos decisiones del dueño:

1. **La exportación en los cuatro entornos** entra como requisito de cierre:
   esquema, montaje y tabla desde Traductor, Digitales, Simulador y Análisis.
   Hoy está a medias (ver la tabla del prompt).
2. **V7 cambia de criterio (D-21).** No se persigue el 100 % de líneas en la
   interfaz: los **motores** se cubren línea a línea y la **interfaz** se
   justifica por fichero con motivo escrito. Lo demás era perseguir un número.

**Qué manda.** `planes/PLAN.md` (qué y en qué orden) y
`planes/PLAN-VERIFICACION.md` (cómo se demuestra). Este prompt no los repite:
obliga a leerlos y añade lo que la v2 no tenía.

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
  · planes/PLAN-VERIFICACION.md  → cómo se demuestra y cuándo está terminado.
  Si discrepan con la realidad medida, gana la realidad: se anota y se corrige
  el documento.

NO PIDES PERMISO. Las decisiones están tomadas (D-01…D-21). Sólo paras por:
cuenta externa, dinero, decisión legal o riesgo de perder datos.

ARRANQUE (una vez por sesión, unos 10 minutos)
  1. AGENTS.md entero.
  2. PLAN-VERIFICACION.md §0 completo, §1 y §2.
  3. planes/FASES.md (el orden de cierre) y este documento.
  4. planes/ESTADO.md (las últimas tres entradas) y las últimas filas de
     planes/REGISTRO.md.
  5. git status -sb, git diff --numstat, git log -3. Si hay trabajo sin
     commitear, averigua de qué tarea es y termínalo o commiteálo; no se tira y
     no se mezcla con lo tuyo en el mismo commit.
  6. node tools/cover-all.cjs --strict y node tools/test.js --fast: el parte.
  7. Tres líneas de estado y a trabajar.

TERMINAR LOS PLANES (esto es el trabajo; no hay otro)
  El plan no está terminado mientras quede una tarea suya abierta. No se
  inventan tareas nuevas ni se cierran por cansancio: se cierran con prueba.
  Hoy quedan cuatro cosas, en este orden:

  1 · F1.17 · EXPORTAR ESQUEMA, MONTAJE Y TABLA EN LOS CUATRO ENTORNOS (D-19)
      Es la única tarea del plan que hoy no existe en el producto, y por eso
      va primero. Un solo botón «Exportar» con tres casillas y «Todo en un
      PDF», igual en los cuatro:

        entorno      esquema            montaje                  tabla
        Traductor    el circuito       la placa 2D y la 3D      conexiones + BOM
        Digitales    el esquema        la placa del laboratorio tabla de verdad
        Simulador    el esquema        la vista 3D del circuito medidas por elemento
        Análisis     el esquema        la vista con sus nodos   V, I, Z y fase

      En Simulador y Análisis NO hay protoboard: el «montaje» es la vista del
      circuito, y así se dice en la ayuda.

      Criterios (los mismos en los cuatro):
        · SVG autónomo: se abre igual en el navegador y en Inkscape; reglas y
          variables de tema dentro; el fondo DETRÁS del dibujo. Ya resuelto en
          js/digital/export-files.js (serializeSvg): se reutiliza, no se copia.
        · PNG a escala 2.
        · CSV con BOM y CRLF, sin «undefined» en las casillas vacías.
        · PDF de tres páginas (esquema, montaje, tabla) con el generador que ya
          hay (js/editor/pdf.js, js/circuitos/exportar.js). Sin dependencias.
        · Nombres estables: breadwire-<entorno>-esquema.svg, -montaje.png,
          -tabla.csv, -hoja.pdf.
        · Texto visible con clave en DICT.en y en js/i18n-ja.js.
        · Una sonda por entorno que PULSE el botón, capture la descarga y
          compruebe que el archivo abre y lleva dentro lo que dice.
      Código: lo común en js/export/hoja.js (puro, probado en Node); cada
      entorno aporta svgEsquema(), pngMontaje() y csvTabla(). No se duplica lo
      que ya está en export-files.js ni en circuitos/exportar.js.

  2 · V7 · F7.2 · CADA LÍNEA REVISADA, CUBIERTA O JUSTIFICADA (D-21)
      Los MOTORES, línea a línea: translator.js, js/sim/solver.js,
      transient.js, js/circuitos/*, js/digital/qm.js, lab/engine.js,
      arduino/{compiler,runtime}.js, js/design/erc.js. Ahí un fallo no se ve:
      se sufre.
      La INTERFAZ, justificada por fichero en tools/lines-allow.json con su
      motivo real (rama de navegador sin la API, hardware ausente, dibujo que
      ya recorren las sondas). Justificar no es barrer: si no se puede
      justificar, se escribe la prueba; si no se puede probar ni justificar,
      es que sobra código y se borra.
      Estado medido (3 nov, suite completa + 119 sondas): 50 721/67 151
      (75,5 %) · 16 376 sin explicar. Cifra oficial: cover-lines --full.

  3 · V9 · F8.1, F8.2, F8.3 Y LA 1.0
      Manual de usuario (un capítulo por entorno), ayuda dentro de la app
      generada desde el manual, documentación técnica, CHANGELOG, y la versión
      1.0.0 en js/digital/app.js + docs/PROYECTO.md + CHANGELOG.md.

  4 · L · LIMPIEZA FINAL
      Borrar los planes cumplidos de planes/ (los de fases cerradas); dejar
      ESTADO.md, FASES.md y este documento; escribir el parte final con lo
      verificado y lo que no.

  LO QUE NO SE REABRE: planes/DESPUES-DE-LA-1.0.md (lo grande, ya especificado
  y fuera del plan desde el 3 nov), D-18 (tensión por red) y lo de la lista de
  «declarado fuera» de más abajo. El plan tiene 98 tareas y las 98 tienen su
  fila de verificación: no queda ninguna «pendiente de comprobar».

LA UNIDAD DE TRABAJO ES UNA TAREA. Su ritual, nueve pasos:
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

PUERTA DE CADA FASE (no hay «casi verde»)
  1. node tools/test.js                    completo, sin --fast
  2. node tools/run-probes.cjs             todas las sondas
  3. node tools/cover-all.cjs --strict     7 inventarios al 100 %
  4. node tools/cover-ui.cjs --strict      cero controles sin sonda
  5. node tools/lint-rules.cjs             cero hallazgos
  6. node tools/cover-lines.cjs --full     la cifra de V7 es ésta
  7. node tools/build-deploy.js --keep     y abrir la URL publicada de verdad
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

DECLARADO FUERA (no se vuelve a abrir)
  · La rama PDF de js/digital/export-files.js: hace import() dinámico y un
    módulo de vm no lo resuelve. Se cubre con js/export/hoja.js, que es puro.
  · Los ayudantes de bandas del traductor: NO están fuera. El traductor los
    publica en `window.WIREBOARD_RES` y ya tienen suite
    (`translator-bandas.test.js`, V7.18). Una sesión anterior dijo que eran
    privados y que había que probarlos por el panel: era falso, y la prueba
    que se borró por eso se volvió a escribir.
  · Subir digital/app.js línea a línea: es pegamento de interfaz; se justifica.
  · Optimizar el 3D: medido a 124 fps con 40 integrados (presupuesto 60) y
    9,6 fps en reposo. No se toca sin una medida que lo justifique.
  · Dependencias nuevas, build, package.json.

MEDIR CON LA MÁQUINA EN REPOSO
  El 1 nov perf.test.js salió rojo con el equipo al 52 % y verde en reposo
  (2 289 ms → 1 361 ms, tope 2 000). Se vuelve a medir, nunca se baja el
  umbral. Sondas con TEMP=D:\tmp. Y nunca `cover-lines | head`: SIGPIPE mata el
  proceso antes de escribir y deja un informe falso (52,6 % en vez de 75,5 %).

BLOQUEOS DEL DUEÑO: SE LISTAN Y SE SIGUE
  Aplicar supabase/migrations/0002_comunidad_y_clases.sql (clases y denuncias
  dan 404), secretos de keepalive.yml, SUPABASE_JWT_SECRET en Vercel, dominio,
  revisión legal de privacidad.html. No se inventan credenciales.

HONESTIDAD
  Tres estados, no dos: hecho · sin verificar · roto. «Sin verificar» con el
  motivo escrito no bloquea la puerta; una fila vacía sí. Nunca se escribe
  «verificado» sin la prueba que lo demuestra.

CUANDO TE ATASCAS
  1. Reproduce con la prueba más pequeña posible.
  2. Anexo H del plan: trampas que ya han pasado.
  3. Si no se reproduce en tres intentos, se cierra con nota (D-20) y se sigue.

FIN DE SESIÓN (siempre, también si se acaba el contexto)
  Cinco líneas en ESTADO.md: tarea por ID, estado, prueba o sonda que lo
  demuestra, qué aprendiste que no estaba escrito, y la siguiente tarea exacta
  por su ID. Commit de lo que esté verde. El árbol no se queda a medias sin
  decir.

CUÁNDO HAS TERMINADO, Y ENTONCES PARAS
  Cuando se cumplan las DOS cosas a la vez:
   A. F1.17 cerrada: los cuatro entornos exportan esquema, montaje y tabla,
      con la sonda de cada uno en verde y el PDF de tres páginas abriendo.
   B. Anexo N revisado con D-21: siete inventarios al 100 %; los motores sin
      una línea sin cubrir; la interfaz justificada por fichero con motivo; las
      162 piezas con sus seis filas o «sin verificar» con motivo; el banco de 60
      problemas dando lo que dice el libro; la URL publicada abierta desde
      fuera; y el parte final escrito sin adornos.
  Ese día: versión 1.0.0, CHANGELOG cerrado, planes viejos borrados. Después no
  se abre nada nuevo sin una petición explícita del dueño. Si vuelves a arrancar
  y esto ya se cumple, no inventes trabajo: dilo y para.

EMPIEZA AHORA
  1. Los siete pasos del arranque y tres líneas con el estado de la puerta.
  2. Abre F1.17: mirar qué exporta hoy cada entorno y escribir la primera
     prueba que falle (la tabla del Traductor es la que no existe; el
     Simulador no exporta nada).
  3. Sigue la lista cerrada hasta que su puerta esté verde; luego la siguiente.
  4. No pidas permiso y no preguntes qué prefiero. Si dudas entre dos opciones,
     elige la que se pueda probar hoy y anota la otra.
```

---

## Por qué este prompt funciona

- **Cierra la puerta a lo que no se va a hacer.** La v2 dejaba abierto «hasta
  que esté todo», y eso invita a perseguir cobertura de interfaz para siempre.
  La v3 dice qué es necesario, qué se justifica y qué queda fuera con nombre y
  apellidos.
- **Convierte el deseo del dueño en criterio comprobable.** «Que se pueda
  exportar en los cuatro» no es una idea: son cuatro filas de tabla, siete
  criterios de aceptación y una sonda por entorno.
- **No baja el listón a escondidas.** D-21 está escrito y con motivo; el parte
  final tendrá que decir que la interfaz se justifica, no que se cubrió.
- **Sigue midiendo.** La cifra de V7 es `--full`, y las trampas que ya costaron
  un informe falso (SIGPIPE, medir con la máquina cargada) están escritas.

## Lo que este prompt no hace

No sustituye a `PLAN.md` ni a `PLAN-VERIFICACION.md`, no reescribe el registro
y no decide por ti cuando la realidad contradice al documento: para eso está la
regla de arriba, que la realidad gana.
