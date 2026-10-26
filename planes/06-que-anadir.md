# Plan 06 · Qué más añadir a breadwire (funciones nuevas)

Fecha: 25 oct 2026 · Leer antes `00-LEEME.md` y `05-urgentes.md` (U-01 a U-04
van **antes** que cualquier cosa de aquí).

Criterio para entrar en esta lista: **no está ya en los planes 01–04** (lo que
falta de ellos —Blockly hecho, T4 clases, T5 embed, R5 PCB, AC/Bode, S3 fichas,
B-10 WebLLM— sigue en su plan) y **aprovecha algo que breadwire ya tiene**. Las
ideas que exigen empezar de cero van al final.

Prioridad: **A** = alto valor y poco esfuerzo · **B** = alto valor, esfuerzo
medio · **C** = apuesta a largo plazo.

---

## Resumen

| ID | Función | Prioridad | Esfuerzo | Se apoya en |
| --- | --- | --- | --- | --- |
| N-01 | Modo «Reto»: ejercicios con corrección automática sin cuenta | A | 3–4 días | `labToTable`, ERC, plantillas |
| N-02 | Foto del montaje real → comprobar contra la traducción | C | semanas | traducción, guía |
| N-03 | Puente Esquema ↔ Simulador (un solo botón) | A | 2–3 días | ver plan 07 §E-03 |
| N-04 | Fallos simulados: «el LED no enciende, ¿por qué?» | A | 3 días | solver, ERC |
| N-05 | Lista de la compra con enlaces y precio estimado | A | 2 días | `bom.js` |
| N-06 | Guía de montaje imprimible por pasos con miniaturas 3D | A | 2–3 días | `assembly-guide.js`, 3D, `pdf.js` |
| N-07 | Más placas: Arduino Nano, ESP32, Pico (sin WiFi real) | B | 2–3 semanas | runtime Arduino |
| N-08 | Piezas Arduino con modelo: servo, HC-SR04, DHT11, LCD I²C, NeoPixel | B | 1–2 semanas | runtime, S3 |
| N-09 | Subir el sketch a una placa real (WebSerial + avrdude-js) | B | 1 semana | compilador |
| N-10 | Compartir por enlace **sin nube** (proyecto comprimido en la URL) | A | 1 día | `project-model.js` |
| N-11 | Historial de versiones y «comparar» dos montajes | B | 1 semana | `project-model`, nube |
| N-12 | Modo aula sin servidor: enlace de reto + entrega por archivo | B | 1 semana | N-01, N-10 |
| N-13 | Lecciones interactivas (ley de Ohm, puertas, 555…) | B | continuo | plantillas, simulador |
| N-14 | Colaboración en tiempo real | C | semanas | Supabase Realtime |
| N-15 | Aplicación de escritorio / PWA instalable | A | 1–2 días | P2-13 del plan 02 |
| N-16 | Biblioteca de piezas de la comunidad | C | semanas | S3, nube, moderación |
| N-17 | Integrado 555 y circuitos temporizados en el traductor | B | 1 semana | transitorio |
| N-18 | Exportar a Fritzing (`.fzz`) y a Wokwi (`diagram.json`) | B | 3–4 días | `export.js` |

---

## A · Alto valor, poco esfuerzo

### N-01 · Modo «Reto» con corrección automática (sin cuenta)
- **Por qué**: es lo que convierte breadwire en algo que un profesor **manda**
  hacer. Tinkercad tiene clases pero no corrige; nadie corrige un montaje en
  protoboard. breadwire **sí puede**, porque ya sabe comparar tablas
  (`labToTable`) y pasar el ERC.
- **Ficheros**: `ejemplos/retos/*.breadwire.json` (enunciado + solución
  escondida como tabla o netlist normalizado), `js/challenge.js` (nuevo),
  pestaña «Reto» en `digital.html` e `index.html`.
- **Pasos**:
  1. Formato: `{ kind:'challenge', title, statement:{es,en,ja}, check:{type:'table'|'netlist', expected}, hints:[…] }`.
  2. Comprobador puro `checkChallenge(project, challenge)` →
     `{ ok, score, faults:[…] }`. Digital: tabla del alumno vs tabla esperada
     fila a fila. Analógico: netlist normalizado (mismas piezas y valores,
     redes iguales salvo renombrado) + ERC sin errores.
  3. Botón «Comprobar» con resultado y una pista por intento fallido.
  4. Diez retos de arranque: AND/OR/XOR, semisumador, mayoría, decodificador
     2→4, LED con resistencia, divisor de tensión, LED con pulsador, LED con
     transistor, semáforo con Arduino.
- **Aceptación**: cada reto tiene una solución que pasa y dos erróneas que
  fallan (`tests/challenge.test.js`).

### N-03 · Un solo botón entre Esquema (Traductor) y Simulador
- **Por qué**: hoy un usuario dibuja en el Traductor y **no puede** ver
  tensiones; dibuja en el Simulador y **no puede** montarlo en protoboard. Son
  dos mitades del mismo producto separadas. Ver plan 07 §E-03 para la
  conversión de modelos.
- **Aceptación**: «Simular este circuito» en `index.html` abre `simulador.html`
  con el mismo circuito; «Montar en protoboard» en el simulador abre el paso 2.

### N-04 · «¿Por qué no funciona?» — diagnóstico guiado
- **Por qué**: la pregunta número uno del principiante. breadwire tiene solver y
  ERC: puede **responderla con datos**, no con IA.
- **Pasos**: botón en el simulador y en el 2D. Recorre: ¿hay fuente? → ¿la red
  del LED llega a tierra? → ¿corriente del LED < 1 mA o > 20 mA? → ¿LED al
  revés? → ¿pata de una pieza en la misma tira que la otra (cortocircuitada)?
  Cada paso señala la pieza en la vista. Opcional: el bot lo explica en
  lenguaje natural con estos datos (B-09).
- **Aceptación**: los 5 fallos típicos sembrados en `tests/diagnose.test.js`
  se encuentran con su causa exacta.

### N-05 · Lista de la compra
- **Ficheros**: `js/design/bom.js` (+ `shopping.js`).
- Sobre la BOM: agrupar en «kit» (protoboard + cables + piezas), cantidad con
  margen (+2 resistencias, +1 LED), precio aproximado de una tabla local
  `js/design/prices.json` (sin API: los precios de API cambian y piden claves),
  y enlaces de búsqueda genéricos a tiendas (búsqueda por texto, no afiliados
  hasta decidir el modelo de negocio).
- **Aceptación**: el ejemplo del semáforo da una lista con total estimado.

### N-06 · Guía imprimible con miniaturas 3D
- La guía de montaje ya existe en pantalla. Generar un PDF de una página por
  paso con la captura del 3D (renderizar a `canvas.toDataURL()` con la pieza del
  paso resaltada) y el texto. Es el material que un profesor imprime.
- **Aceptación**: el PDF del semisumador tiene tantas páginas como pasos y cada
  una muestra la pieza nueva resaltada.

### N-10 · Compartir por enlace sin nube
- **Por qué**: el plan 01 está bloqueado por cuentas; compartir no tiene por
  qué estarlo. Un proyecto pequeño cabe en la URL.
- **Pasos**: `collectProject()` → JSON → `CompressionStream('deflate-raw')` →
  base64url → `home.html#p=…`. Al abrir, `applyProject`. Límite práctico ~8 KB
  de URL; si no cabe, avisar y ofrecer el archivo.
- **Aceptación**: las cuatro plantillas viajan por enlace e ida y vuelta es
  idéntica (`tests/share-url.test.js`).

### N-15 · PWA instalable
- Es P2-13 del plan 02, sin hacer. Lo subo de prioridad: con `vendor/` y sin
  backend, breadwire es de las pocas herramientas del sector que **puede
  funcionar sin internet**, y en aulas con mala red eso decide.

---

## B · Alto valor, esfuerzo medio

### N-07 · Más placas
- Nano (mismo ATmega328P, otra huella: casi gratis), Pico (RP2040) y ESP32
  (sin WiFi real, con `Serial`, GPIO, PWM, ADC). Se necesita una tabla de pines
  por placa en `js/mcu-pins.js` y huella en 2D/3D. Wokwi y Schematik tienen las
  tres: hoy breadwire **sólo tiene Uno**.

### N-08 · Piezas Arduino con modelo
- Servo SG90 (`Servo.write` → ángulo visible en 3D), HC-SR04 (`pulseIn`
  devuelve distancia × 58 µs, distancia con un deslizador), DHT11 (lectura
  directa con deslizadores), LCD 16×2 I²C (`LiquidCrystal_I2C`), WS2812
  (`Adafruit_NeoPixel`, colores en 3D), LDR y potenciómetro con deslizador.
  Estas siete cubren la mayoría de los proyectos de iniciación.

### N-09 · Subir a una placa real
- WebSerial (Chrome/Edge) + compilar con `arduino-cli` en un servidor **o**
  ofrecer descargar el `.ino`. Lo honesto: empezar por «Descargar `.ino` +
  instrucciones», y sólo después WebSerial con un compilador AVR en WASM.

### N-11 · Versiones y comparar
- Guardar instantáneas (`project_versions` en Supabase o en `localStorage` con
  tope de 20) y una vista «diferencias» que pinte en verde/rojo piezas y
  cables añadidos o quitados (el bot ya pinta un diff de ediciones: reutilizar).

### N-12 · Aula sin servidor
- El profesor genera un enlace de reto (N-01 + N-10); el alumno resuelve y
  descarga un `.breadwire.json` firmado con un hash del resultado; el
  profesor arrastra 30 archivos a una página que corrige todos y saca un CSV.
  Es T4 (clases) **sin** esperar al backend.

### N-13 · Lecciones
- Pequeñas lecciones de 5 minutos encadenadas a plantillas: texto + circuito
  vivo + pregunta. Ley de Ohm, divisor, LED, transistor como interruptor,
  puertas, mapas de Karnaugh (breadwire ya hace QM: mostrar el mapa es un
  plus didáctico que **ningún competidor directo tiene**).

### N-17 · El 555
- El integrado más usado en electrónica de iniciación, y el traductor no lo
  tiene. Necesita el transitorio (ya existe, `js/sim/transient.js`) para que
  parpadee de verdad.

### N-18 · Exportar a Fritzing y Wokwi
- Wokwi `diagram.json` es JSON simple (partes + conexiones): permite a quien
  quiera seguir en Wokwi llevarse el montaje. Fritzing `.fzz` es XML zip.
  Exportar a la competencia **atrae** usuarios: no tienen miedo de quedarse
  atrapados.

---

## C · Apuestas a largo plazo

### N-02 · Foto del montaje real
- El alumno hace una foto de su protoboard; se detectan agujeros ocupados y
  colores de cable y se compara con la traducción: «el cable rojo de la fila 12
  debería ir a la 14». Es la función que **nadie** tiene y la que más encaja con
  el nombre del producto. Riesgo técnico alto (visión por computador): empezar
  por un prototipo que sólo detecte la rejilla y los LEDs.

### N-14 · Colaboración en tiempo real
- Supabase Realtime con presencia y cambios por pieza. Sólo cuando haya
  usuarios que lo pidan.

### N-16 · Biblioteca de la comunidad
- Que la gente suba piezas (símbolo + patas + modelo 3D simple). Necesita
  moderación y un formato de pieza estable (S3). Cirkit Designer basa su
  catálogo de ~30 000 piezas en esto.

---

## Lo que **no** recomiendo añadir

- **PCB completo con autorrutado y Gerber** (R5) antes de tener usuarios: es
  el terreno de EasyEDA, KiCad y Flux, con años y millones de ventaja.
  breadwire gana en **protoboard y enseñanza**, no en PCB.
- **Más paridad con Logisim**: ya está al 74/74 y 69/69. Cada hora más ahí es
  una hora que no va a lo que diferencia al producto.
- **Más fidelidad a CRUMB**: CRUMB es un juego; breadwire es una herramienta.

## Registro de cambios
- 2026-10-25: versión inicial.
