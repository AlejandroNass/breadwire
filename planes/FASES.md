# Fases de cierre de breadwire

Este documento **no sustituye** a `PLAN.md` ni a `PLAN-VERIFICACION.md`: esos
mandan en qué se construye y en cómo se demuestra. Aquí sólo está el **orden de
trabajo** con el que se cierran, para que ninguna sesión empiece sin saber cuál
es la siguiente tarea y cuál es la puerta que tiene que cruzar.

## Regla que no se toca

Ninguna fase se abre hasta que la anterior tiene **su puerta verde**, y ninguna
optimización se hace antes de que lo optimizado esté verificado. Optimizar
código que aún no está probado es la forma más rápida de romper lo que
funciona; borrar el mapa antes de llegar deja el trabajo sin comprobante.

## Fase 1 · Veracidad contra los libros (en curso)

**Qué.** Cada algoritmo se comprueba contra ejercicios resueltos reales, no
contra la cuenta que hicimos nosotros.

**Cómo se hace** (el procedimiento ya está montado y funciona):

1. `python` + PyMuPDF sobre el PDF de `libros/` (el CLI del equipo no arranca).
2. Se extrae el texto y **se rasteriza la página**, porque la topología está en
   la figura y el texto no la da.
3. Se mira la figura, se monta el circuito en el motor y se comparan los
   números **uno a uno**: magnitud, fase y signo.
4. La prueba queda con el libro, el ejemplo y la página; **nunca** con prosa del
   libro.

**Hecho hoy:** 5 casos — 2.1, 4.11, 4.16, 9.9 y 14.7 de Sadiku 5ª — más el
pinout del 74LS151 contra Floyd.

**Lo que falta:** trifásica (cap. 12), desfase en RLC en serie, y en digitales
tablas de función de integrados además del 74LS151. Después, **muchos más**:
el objetivo es que cualquier circuito que el usuario dibuje pueda medirse y
verificarse, y eso se refuerza con ejercicios resueltos, no con opiniones.

**Puerta.** Cada caso nuevo muerde (se comprueba cambiando un valor) y la
batería sigue en verde.

## Fase 2 · Terminar V7 (líneas sin cubrir)

**Qué.** Los 190 módulos, línea a línea: cubierta, borrada por muerta o
justificada en `tools/lines-allow.json`.

**Estado.** `runtime.js` 175→117, `circuit.js` 177→115, `sim/scope.js` 218→40,
`help.js` 198→17, `account-data.js` 175→36, `persistence.js` 172→16,
`plotter.js` 107→5. Quedan decenas de ficheros y 66 sin datos de cobertura.

**Puerta.** `cover-lines` sin líneas sin explicar y la batería completa en
verde.

## Fase 3 · V9: documentación y 1.0

**Qué.** El parte final, `CHANGELOG`, `ESTADO` y los documentos de `docs/` al
día; versión 1.0.

**Puerta.** Anexo N entero.

## Fase 4 · Limpieza

**Qué.** Borrar los planes ya cumplidos, los documentos de fases cerradas y lo
que quedó verificado y ya no hace falta. **Antes no**: son el mapa.

## Fase 5 · Rendimiento, con medida

**Qué.** Fluidez de las vistas 3D y de la interfaz, sin quitar nada.

**Cómo.** Siempre igual: **medir** (`perf.test.js`: 100 piezas < 2 000 ms,
20 < 300 ms; `density.test.js`), **un** cambio, **volver a medir**. Nunca dos
cambios a la vez, porque entonces no se sabe cuál movió el número.

**Puerta.** Los umbrales se cumplen **con la máquina en reposo**, y ninguna
prueba se relaja para que pase.

## Fase 6 · El parte final

**Qué.** Qué está verificado, qué no y por qué. Ese día no se abre ninguna
tarea nueva.
