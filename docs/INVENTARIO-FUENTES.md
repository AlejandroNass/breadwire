# Inventario de las fuentes: ¿tenemos los dos programas enteros?

**23 oct 2026.** Respuesta comprobada, no de memoria: cada número de esta hoja
sale de contar los ficheros y de abrir los `.jar` y el `.exe` con un script. Al
final están los comandos para repetirlo.

> **Ampliación del 23 oct (noche).** El único hueco que quedaba —el pseudocódigo
> C del 097— ya no está: se descompiló el `.exe` entero con **Ghidra 12.2**.
> 2.016 funciones, 75.367 líneas de C legible, en
> `SimuladorDigital_097/desencriptado/codigo/descompilado/`. Con eso se pudo
> **leer la tabla de pines de los 88 integrados** en el propio binario: 45 filas
> del JSON anterior estaban mal y **dos del catálogo de breadwire también**
> (74196 y 74197 son DIP-14, no 16). Detalle en §2 y §6.

Los dos programas de terceros viven en `SimuladorDigital_097/`; el tercero (la
versión moderna de Logisim, que es la que se usa como referencia en
`docs/FALTA-PARA-LOGISIM.md`) en `logimsim evolution/`.

---

## 1. La respuesta corta

| Programa | ¿Código completo? | ¿Qué tenemos exactamente? | Lo que no puede existir |
| --- | --- | --- | --- |
| **Constructor Virtual 0.9.7** (`ConstructorVirtualDeCircuitos.exe`, C++/MinGW 2011) | **Sí, todo el binario** | El `.exe` intacto + **todo** su `.text` desensamblado (1.128 cuerpos de función, 131.483 instrucciones, 425.076 bytes), las 123 clases con su interfaz reconstruida, todos los datos, recursos, cadenas, menús y los 88 integrados cruzados | El **fuente C++**: nunca se publicó y de un binario no se recupera (ni con decompilador: sale pseudocódigo aproximado). Tampoco tipos de retorno, variables locales ni la herencia exacta: el mangleado de Itanium no los guarda |
| **Logisim 2.7.2** (`logisim.jar`, Java/GPL) | **Sí, el fuente original** | El `.jar` entero (3.757 entradas) **con sus 622 `.java` propios** (619 de `com/cburch` + 3 ayudantes de CheerpJ), las 1.459 clases desensambladas, recursos, ayuda en 6 idiomas y el sitio tal como se sirve | Nada de Logisim. Las **231 clases sin fuente** son bibliotecas de terceros (`javax.help` 120, `com.bric`/`com.sun`/`com.connectina` 80, `net.roydesign` 31) |
| **Logisim Evolution 5.x** (Java/GPL) | **Sí, el repositorio original** | El **repo git completo** (229 MB, 1.363 `.java`, Gradle, 761 pruebas en verde, compila y arranca), el `.jar` 5.0.0 (18.072 entradas) y su **descompilado íntegro**: 5.514 clases de nivel superior → 5.527 `.java`, **0 sin descompilar** | Nada: hay fuente, binario y descompilado |

Traducido: **de los tres programas tenemos toda la lógica que existe**. En dos de
ellos es el código fuente original; en el 097 es el binario entero desensamblado
más las interfaces, que es el máximo que permite un ejecutable compilado.

---

## 2. El 097, pieza por pieza

`SimuladorDigital_097/desencriptado/` (36 MB) — informe propio en
`QUE-ES-ESTO.txt`, certificado en `informes/cotejo.txt` (6.914 comprobaciones).

| Qué | Cuánto |
| --- | --- |
| Binario original | `ConstructorVirtualDeCircuitos.exe`, 2.541.180 B, SHA-256 `ea56cc14…`, PE de 6 secciones, enlazado 2011-05-25 con GNU ld 2.56 |
| Código | **Todo el `.text`** (425.076 B) en `codigo/ensamblador/` — 79 ficheros, uno por unidad de traducción |
| Código en C | **2.016 funciones** descompiladas con Ghidra 12.2 → `codigo/descompilado/todas-las-funciones.c` (2,3 MB, 75.367 líneas) + `indice.tsv` |
| Funciones | 1.339 cabeceras impresas, **1.128 cuerpos distintos** por dirección, 131.483 instrucciones |
| Clases | **123** con su `.h` reconstruido (campos, métodos y firmas demangleadas) en `codigo/clases/` |
| Integrados | **88** modelos 74xx, cada uno con su clase `ChipNNNN`, su tabla `_ciNNNN` de pines y su entrada de menú (`codigo/inventario-de-componentes.md`) |
| Pines verificados | **88 integrados** leídos de los constructores: `codigo/pines-097-verificado.json` (45 filas del JSON anterior estaban mal) |
| Datos | `.data`, `.rdata`, `.idata` byte a byte (310 símbolos), 497 globales de `.bss`, tablas de salto y virtuales |
| Textos | 8.152 cadenas ASCII, 21.082 Latin-1 (con acentos) y 138 UTF-16; los mensajes que ve el usuario en `informes/textos-de-la-aplicacion.txt` |
| Interfaz | Menú con **102 comandos**, diálogo de ayuda, 44 bitmaps (PNG + BMP), icono |
| Frontera con Windows | 132 funciones de 7 DLL (`informes/importaciones.txt`) |

**Un matiz de conteo, para que no engañe:** el índice
(`codigo/desensamblado.md`) dice «2.347 funciones y 141.499 instrucciones», y es
cierto **por fichero fuente**: la misma función aparece en varias unidades de
traducción (plantillas, `fake`, `locale-inst.cc`), así que suma duplicados. Lo
que hay impreso son 1.128 cuerpos distintos y 131.483 instrucciones, que es lo
que cuadra con los 425.076 bytes del `.text` (≈3,2 B por instrucción). El código
está entero; el total del índice cuenta aliases.

**Lo que el propio informe declara no recuperado** (y es imposible):
tipos de retorno y variables locales (el mangleado no los lleva), jerarquía de
herencia exacta y modificadores de acceso reales, y los valores iniciales de
`.bss` (el binario los reserva a cero; los pone el programa al arrancar).

## 3. Logisim 2.7.2, pieza por pieza

`SimuladorDigital_097/LogisimApp_desencriptado/` (89 MB) — certificado
`informes/cotejo.txt`: **3.757/3.757 entradas del `.jar`** y 15/15 rutas del
sitio, «sin sobras».

| Qué | Cuánto |
| --- | --- |
| Paquete | `logisim.jar`, 6.771.526 B, GPL v2+, entrada `com.cburch.logisim.Main` |
| Fuente propio | **622 `.java`** dentro del `.jar` (`src/com/cburch/…`), volcados a `codigo/fuente/` |
| Bytecode | **1.459 clases** desensambladas una por una en `codigo/desensamblado/` |
| Recursos | Todo el `.jar` copiado tal cual en `recursos/jar/` |
| Idiomas | de, el, en, es, pt, ru |
| Sitio | El `logisim.app` real: 46 líneas de HTML + CheerpJ (JVM a WebAssembly) |

**Comprobado por mí**: de las 853 clases de nivel superior, **0 de `com/cburch`
están sin fuente** (619 fuentes propias). Las 231 restantes son JavaHelp, la
integración con macOS de Roydesign, los widgets de Bric y Connectina y los
ayudantes de CheerpJ: no son lógica de Logisim.

## 4. Logisim Evolution 5.x, pieza por pieza

`logimsim evolution/logisim-evolution/` — informe propio en
`docs/ESTADO_VERIFICACION.md` y `LEEME.md`.

| Qué | Cuánto |
| --- | --- |
| Repositorio | `repo/` es el **clon git completo** (229 MB, con `.git`): 1.363 `.java`, Gradle, `artwork/`, `docs/`, `boards_model/` |
| Compila y pasa | `BUILD SUCCESSFUL` (4m 16s) y **761 pruebas, 0 fallos**; arranca en `v5.1.0dev`, commit `8085f3db` |
| Binario de referencia | `logisim-evolution-5.0.0-all.jar`: 18.072 entradas — 9.986 `.class`, 3.688 `.res` (plantillas HDL), 1.226 PNG, 1.098 HTML, 497 `.properties` |
| Descompilado | `artifacts/descompilado/`: **5.527 `.java`** de las 5.514 clases de nivel superior → **0 sin descompilar** (CFR 0.152) |
| Documentación | 8.847 tipos y 73.898 funciones documentadas, 254.011 enlaces comprobados sin roturas |

**Comprobado por mí** (comparando el `.jar` con el árbol descompilado): 5.514
clases de nivel superior, 5.527 ficheros, ninguna clase se quedó sin `.java`.
Los recursos (`.res`, iconos, traducciones) no están extraídos junto al fuente,
pero están en el `.jar` y —mejor— en `repo/src/main/resources`, que es su sitio
original.

---

## 5. Cómo lo he comprobado (repetible)

```bash
# 1 · ¿alguna clase del jar se quedó sin descompilar? (Evolution)
python - <<'PY'
import zipfile, re, os
z = zipfile.ZipFile('logimsim evolution/logisim-evolution-5.0.0-all.jar')
tops = set(re.sub(r'\$.*$', '', n[:-6]) for n in z.namelist() if n.endswith('.class'))
root = 'logimsim evolution/logisim-evolution/artifacts/descompilado'
have = {os.path.relpath(os.path.join(b, f), root)[:-5].replace('\\', '/')
        for b, _, fs in os.walk(root) for f in fs if f.endswith('.java')}
print(len(tops), 'clases ·', len(have), 'fuentes ·', len(tops - have), 'sin fuente')
PY

# 2 · ¿los .java de Logisim 2.7.2 cubren todo lo suyo? (0 en com/cburch)
python - <<'PY'
import zipfile, re
z = zipfile.ZipFile('SimuladorDigital_097/_recon/logisim.jar')
srcs = {n[4:-5] for n in z.namelist() if n.startswith('src/') and n.endswith('.java')}
cls = {re.sub(r'\$.*$', '', n[:-6]) for n in z.namelist() if n.endswith('.class')}
print('propias sin fuente:', len([c for c in cls if c.startswith('com/cburch') and c not in srcs]))
PY

# 3 · ¿está todo el código del 097? (cuerpos e instrucciones)
python - <<'PY'
import glob, re
bodies = {}; cur = None
for f in sorted(glob.glob('SimuladorDigital_097/desencriptado/codigo/ensamblador/*.asm')):
    for line in open(f, encoding='utf-8', errors='replace'):
        if line.startswith('; función'):
            m = re.search(r'0x([0-9a-fA-F]+)', line); cur = m.group(1).lower() if m else None
            bodies.setdefault(cur, 0)
        elif re.match(r'^\s+0x[0-9a-fA-F]+\s+[0-9A-F]{2}', line) and cur:
            bodies[cur] += 1
print(len(bodies), 'cuerpos ·', sum(bodies.values()), 'instrucciones')
PY

# 4 · el cotejo del 097 se repite con su propio script
cd SimuladorDigital_097/desencriptado && node herramientas/_cotejar.js
```

## 6. El 097 en C: Ghidra, y lo que apareció al leerlo

El volcado de octubre tenía el `.text` en ensamblador. Exacto, pero hay que saber
x86 para leerlo. Se pasó el `.exe` entero por **Ghidra 12.2** (modo headless, con
un script propio que descompila todas las funciones de una pasada):

| Qué | Cuánto |
| --- | --- |
| Funciones descompiladas | **2.016** (todas las que encuentra el analizador) |
| Salida | `codigo/descompilado/todas-las-funciones.c` — 2,3 MB, 75.367 líneas |
| Índice | `codigo/descompilado/indice.tsv` — dirección, tamaño, nombre y línea |
| Script | `herramientas/DecompileAll.java` (queda en el repo, se puede repetir) |
| Tiempo | ~4 min de análisis + ~2 min de descompilación |

Los nombres son los del binario (`Chip7400::Funcion`, `Tablero::Define`,
`CircuitoElectronico::Dibuja`), porque la tabla COFF venía sin `strip`.

**Lo que se pudo cerrar con eso.** Cada constructor de integrado llama a la base
con su código y su número de patas:

```c
CircuitoElectronico::CircuitoElectronico(
    (CircuitoElectronico *)this, (long)in_stack_00000004, 0x1ce8, 0xe, (char *)0x0);
/*                                                      7400     14 patas    */
```

De ahí sale `codigo/pines-097-verificado.json` (88 integrados, 0 discrepancias
entre los dos constructores de cada clase), y de ahí salieron dos cosas:

1. **`pines-097.json` estaba mal en 45 filas.** Decía 16 patas para el 7490, el
   7474, el 7473, el 74107, el 74393… y hasta 25 para el 74165. Se dedujo del
   comportamiento de las clases, no del binario. La tabla buena es la nueva.
2. **El catálogo de breadwire tenía dos integrados con el paquete mal**: el
   **74196** y el **74197** estaban como DIP-16 copiando el 74161 (con ENT y
   RCO), y son **DIP-14** (CLR 1, QA..QD 2..5, A 6, GND 7, LOAD 8, B..D 9..11,
   CP 12, CEP 13, VCC 14). Corregido en `js/digital/lab/catalog-more.js`, y
   `tests/catalog-097.test.js` comprueba ahora **los 88** contra el binario.

También se completaron las secciones que faltaban en `codigo/datos/`: `.text.hex`
y `.rsrc.hex` (1,7 MB de recursos), con sus SHA-256 en `secciones.md`. El cotejo
del volcado sigue pasando: `node herramientas/_cotejar.js` → 6.914
comprobaciones, «todo lo que hay en el .exe está en el volcado».

## 7. Si se quisiera «aún más detalle»

- **097 → nombres y tipos.** El C ya está; lo que Ghidra no puede dar son los
  nombres de las variables locales (`local_8`), los tipos que infiere
  (`undefined4`) y la herencia exacta. Se puede mejorar a mano en las clases que
  interesen (las 88 de integrado, `Tablero`, `Cable`), renombrando campos. Es
  trabajo de lectura, no de herramienta.
- **Evolution → extraer los `.res`/iconos** junto al descompilado. Innecesario:
  `repo/src/main/resources` los tiene en su sitio y el `.jar` los lleva.
- **2.7.2 → el fuente de las bibliotecas de terceros.** No hace falta: JavaHelp,
  Roydesign, Bric y Connectina no son Logisim, y su código está publicado aparte.

Con esto, lo único que no está —y no puede estar— es el **fuente C++ del 097**,
que nunca existió fuera del disco de quien lo compiló.
