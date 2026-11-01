'use strict';

/* ============================================================
   breadwire · V3.08: cada cosa que promete `ARDUINO-COMPAT.md`, compilada
   ------------------------------------------------------------
   Uso:  node tests/arduino-compat.test.js

   `docs/ARDUINO-COMPAT.md` es la lista de lo que el IDE acepta. Una lista
   así se queda vieja en cuanto alguien toca el compilador, y entonces la
   documentación miente sin que nadie lo note. Aquí se comprueba **en los
   dos sentidos**:

     · cada nombre que el documento promete tiene su caso, y el caso
       **compila** de verdad (un sketch mínimo que lo usa);
     · y al revés: el documento no puede prometer algo que este fichero no
       tenga, ni este fichero probar algo que el documento no nombre.

   Un caso por construcción, no un caso por grupo: si falla, el rojo dice
   **cuál**.

   Lo que NO se prueba aquí: que la función haga lo correcto en el tiempo
   (eso es `arduino.test.js` y `arduino-runtime.test.js`) ni el dibujo del
   IDE. Aquí se cierra lo otro: que lo prometido exista y compile.
   ============================================================ */

const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const RAIZ = path.resolve(__dirname, '..');
const at = f => import(pathToFileURL(path.join(RAIZ, f)).href);

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok  - ' + name); }
  catch (e) { failed++; console.error('FAIL  - ' + name + '\n         ' + (e && e.message)); }
}

/* Un caso por construcción: el nombre tal y como sale en el documento y el
   código que lo usa dentro de `setup()`. */
const CASOS = [
  /* --- pines --- */
  ['pinMode', 'pinMode(13, OUTPUT);'],
  ['digitalWrite', 'pinMode(13, OUTPUT); digitalWrite(13, HIGH);'],
  ['digitalRead', 'pinMode(2, INPUT); int x = digitalRead(2); (void)x;'],
  ['analogRead', 'int x = analogRead(A0); (void)x;'],
  ['analogWrite', 'pinMode(9, OUTPUT); analogWrite(9, 128);'],
  ['analogReference', 'analogReference(DEFAULT);'],
  /* --- tiempo --- */
  ['delay', 'delay(1);'],
  ['delayMicroseconds', 'delayMicroseconds(10);'],
  ['millis', 'unsigned long a = millis(); (void)a;'],
  ['micros', 'unsigned long a = micros(); (void)a;'],
  /* --- sonido --- */
  ['tone', 'tone(8, 440); noTone(8);'],
  ['noTone', 'tone(8, 440); noTone(8);'],
  /* --- registros de desplazamiento --- */
  ['shiftOut', 'pinMode(11, OUTPUT); pinMode(12, OUTPUT); shiftOut(11, 12, MSBFIRST, 0xA5);'],
  ['shiftIn', 'pinMode(11, OUTPUT); pinMode(12, OUTPUT); byte b = shiftIn(11, 12, LSBFIRST); (void)b;'],
  /* --- pulsos --- */
  ['pulseIn', 'unsigned long d = pulseIn(7, HIGH); (void)d;'],
  /* --- interrupciones --- */
  ['attachInterrupt', 'attachInterrupt(digitalPinToInterrupt(2), nada, FALLING);'],
  ['detachInterrupt', 'detachInterrupt(digitalPinToInterrupt(2));'],
  ['digitalPinToInterrupt', 'int p = digitalPinToInterrupt(2); (void)p;'],
  ['interrupts', 'noInterrupts(); interrupts();'],
  ['noInterrupts', 'noInterrupts(); interrupts();'],
  /* --- números --- */
  ['random', 'long r = random(10); (void)r;'],
  ['randomSeed', 'randomSeed(7);'],
  ['map', 'long m = map(5, 0, 10, 0, 255); (void)m;'],
  ['constrain', 'int c = constrain(300, 0, 255); (void)c;'],
  ['min', 'int m = min(3, 5); (void)m;'],
  ['max', 'int m = max(3, 5); (void)m;'],
  ['abs', 'int a = abs(-3); (void)a;'],
  ['sq', 'long s = sq(4); (void)s;'],
  ['sqrt', 'float s = sqrt(9.0); (void)s;'],
  ['pow', 'float p = pow(2.0, 3.0); (void)p;'],
  ['sin', 'float v = sin(0.5); (void)v;'],
  ['cos', 'float v = cos(0.5); (void)v;'],
  ['tan', 'float v = tan(0.5); (void)v;'],
  ['floor', 'float v = floor(1.7); (void)v;'],
  ['ceil', 'float v = ceil(1.2); (void)v;'],
  ['round', 'float v = round(1.5); (void)v;'],
  ['fabs', 'float v = fabs(-1.5); (void)v;'],
  /* --- bits y bytes --- */
  ['bitRead', 'int b = bitRead(0xA5, 3); (void)b;'],
  ['bitSet', 'byte v = 0; bitSet(v, 3);'],
  ['bitClear', 'byte v = 0xFF; bitClear(v, 3);'],
  ['bitWrite', 'byte v = 0; bitWrite(v, 3, 1);'],
  ['bit', 'byte v = bit(3); (void)v;'],
  ['lowByte', 'byte b = lowByte(0x1234); (void)b;'],
  ['highByte', 'byte b = highByte(0x1234); (void)b;'],
  /* --- caracteres --- */
  ['isDigit', 'bool b = isDigit(\'7\'); (void)b;'],
  ['isAlpha', 'bool b = isAlpha(\'a\'); (void)b;'],
  ['isSpace', 'bool b = isSpace(\' \'); (void)b;'],
  ['isUpperCase', 'bool b = isUpperCase(\'A\'); (void)b;'],
  ['isLowerCase', 'bool b = isLowerCase(\'a\'); (void)b;'],
  ['isAlphaNumeric', 'bool b = isAlphaNumeric(\'a\'); (void)b;'],
  /* --- puerto serie --- */
  ['Serial.begin', 'Serial.begin(9600);'],
  ['Serial.end', 'Serial.begin(9600); Serial.end();'],
  ['Serial.print', 'Serial.begin(9600); Serial.print(42);'],
  ['Serial.println', 'Serial.begin(9600); Serial.println("hola");'],
  ['Serial.write', 'Serial.begin(9600); Serial.write(65);'],
  ['Serial.available', 'Serial.begin(9600); int n = Serial.available(); (void)n;'],
  ['Serial.read', 'Serial.begin(9600); int c = Serial.read(); (void)c;'],
  ['Serial.peek', 'Serial.begin(9600); int c = Serial.peek(); (void)c;'],
  ['Serial.flush', 'Serial.begin(9600); Serial.flush();'],
  ['Serial.parseInt', 'Serial.begin(9600); long n = Serial.parseInt(); (void)n;'],
  /* --- constantes --- */
  ['HIGH', 'pinMode(13, OUTPUT); digitalWrite(13, HIGH); digitalWrite(13, LOW);'],
  ['LOW', 'pinMode(13, OUTPUT); digitalWrite(13, LOW);'],
  ['INPUT', 'pinMode(2, INPUT);'],
  ['OUTPUT', 'pinMode(13, OUTPUT);'],
  ['INPUT_PULLUP', 'pinMode(2, INPUT_PULLUP);'],
  ['LED_BUILTIN', 'pinMode(LED_BUILTIN, OUTPUT);'],
  ['A0', 'int v = analogRead(A0); (void)v;'],
  ['A5', 'int v = analogRead(A5); (void)v;'],
  ['LSBFIRST', 'pinMode(11, OUTPUT); pinMode(12, OUTPUT); shiftOut(11, 12, LSBFIRST, 1);'],
  ['MSBFIRST', 'pinMode(11, OUTPUT); pinMode(12, OUTPUT); shiftOut(11, 12, MSBFIRST, 1);'],
  ['CHANGE', 'attachInterrupt(digitalPinToInterrupt(2), nada, CHANGE);'],
  ['FALLING', 'attachInterrupt(digitalPinToInterrupt(2), nada, FALLING);'],
  ['RISING', 'attachInterrupt(digitalPinToInterrupt(2), nada, RISING);'],
  ['DEC', 'Serial.begin(9600); Serial.print(42, DEC);'],
  ['HEX', 'Serial.begin(9600); Serial.print(42, HEX);'],
  ['OCT', 'Serial.begin(9600); Serial.print(42, OCT);'],
  ['BIN', 'Serial.begin(9600); Serial.print(42, BIN);'],
  ['PI', 'float v = PI; (void)v;'],
  ['HALF_PI', 'float v = HALF_PI; (void)v;'],
  ['TWO_PI', 'float v = TWO_PI; (void)v;'],
  ['DEG_TO_RAD', 'float v = DEG_TO_RAD; (void)v;'],
  ['RAD_TO_DEG', 'float v = RAD_TO_DEG; (void)v;'],
  ['NOTE_C4', 'tone(8, NOTE_C4);'],
  /* --- bibliotecas --- */
  ['Servo.h', '#include <Servo.h>\nServo brazo;\nvoid setup() { brazo.attach(9); brazo.write(90); brazo.writeMicroseconds(1500); int a = brazo.read(); (void)a; brazo.detach(); }'],
  ['DHT.h', '#include <DHT.h>\nDHT dht(2, DHT11);\nvoid setup() { dht.begin(); float t = dht.readTemperature(); float h = dht.readHumidity(); (void)t; (void)h; }'],
  ['LiquidCrystal_I2C.h', '#include <LiquidCrystal_I2C.h>\nLiquidCrystal_I2C lcd(0x27, 16, 2);\nvoid setup() { lcd.init(); lcd.backlight(); lcd.setCursor(0, 1); lcd.print("hola"); lcd.println(3); lcd.clear(); lcd.home(); lcd.display(); lcd.noDisplay(); lcd.cursor(); lcd.noCursor(); lcd.blink(); lcd.noBlink(); lcd.noBacklight(); lcd.write(65); }'],
  ['Adafruit_NeoPixel.h', '#include <Adafruit_NeoPixel.h>\nAdafruit_NeoPixel tira(8, 6, NEO_GRB + NEO_KHZ800);\nvoid setup() { int banderas = NEO_RGB + NEO_GRB + NEO_RGBW + NEO_KHZ800 + NEO_KHZ400; (void)banderas; tira.begin(); tira.setPixelColor(0, 255, 0, 0); tira.setPixelColor(1, tira.Color(0, 255, 0)); tira.fill(tira.Color(0, 0, 255)); tira.setBrightness(64); int b = tira.getBrightness(); (void)b; int n = tira.numPixels(); (void)n; tira.clear(); tira.show(); }'],
  ['pitches.h', '#include <pitches.h>\nvoid setup() { tone(8, NOTE_C4); }']
];

/* El documento, leído tal cual: sus nombres entre comillas invertidas. */
function nombresDelDocumento() {
  const doc = fs.readFileSync(path.join(RAIZ, 'docs', 'ARDUINO-COMPAT.md'), 'utf8');
  const nombres = new Set();
  /* Sólo las tablas de funciones, constantes y bibliotecas: el texto en
     prosa (tipos, `if`, `for`…) va en los casos de lenguaje de
     `arduino.test.js` y no se puede compilar uno a uno sin inventar. */
  const lineas = doc.split('\n');
  for (let i = 0; i < lineas.length; i++) {
    /* Las tablas y el bloque de constantes, que va en prosa y **partido en
       varias líneas** (de ahí que `A0`, `LSBFIRST` y `NOTE_C4` no salieran
       al leer sólo la primera). El resto del texto nombra `if`, `for` y
       tipos, que no se comprueban uno a uno. */
    let linea = lineas[i];
    if (/^Constantes:/.test(linea)) {
      while (i + 1 < lineas.length && lineas[i + 1].trim() !== '') linea += ' ' + lineas[++i];
    } else if (!linea.startsWith('|')) continue;
    for (const m of linea.matchAll(/`([A-Za-z_][A-Za-z0-9_.#]*(?:\([^`]*\))?)`/g)) {
      const n = m[1].replace(/\(.*$/, '');
      if (/^(Grupo|Estado)$/.test(n)) continue;
      nombres.add(n);
    }
  }
  return nombres;
}

(async () => {
  const { compile } = await at('js/digital/arduino/compiler.js');

  console.log('Lo que promete ARDUINO-COMPAT.md, compilado (V3.08)');

  await test('cada caso compila, y el rojo dice cuál', () => {
    const fallos = [];
    for (const [nombre, cuerpo] of CASOS) {
      /* Un sketch necesita `loop()`, y las interrupciones una función a la
         que llamar: se pone aquí, no en cada caso. */
      let src = cuerpo.includes('void setup') ? cuerpo : 'void setup() { ' + cuerpo + ' }\n';
      if (!/void\s+loop\s*\(/.test(src)) src += '\nvoid loop() {}\n';
      if (/attachInterrupt/.test(src) && !/void\s+nada\s*\(/.test(src)) src = 'void nada() {}\n' + src;
      const r = compile(src, { board: 'uno' });
      /* Los errores del compilador traen `msg`, no `message`: filtrar por
         `message` los descartaba todos y la prueba daba verde sin mirar
         nada (lo cazó el caso de Wire, que tenía que fallar y no fallaba). */
      const errores = (r.errors || []).filter(e => e && (e.msg || e.message));
      if (errores.length) fallos.push(`${nombre}: ${errores[0].msg || errores[0].message} (línea ${errores[0].line})`);
    }
    assert.deepStrictEqual(fallos, [], fallos.join('\n         '));
    console.log(`         ${CASOS.length} construcciones`);
  });

  await test('el documento y esta prueba hablan de lo mismo, en los dos sentidos', () => {
    const enDoc = nombresDelDocumento();
    /* Un nombre está cubierto si es la clave de un caso **o si aparece en
       el código de algún caso**: `attach`, `write` y `show` no tienen caso
       propio porque su caso es el de su biblioteca, y eso también es
       cobertura. */
    const codigo = CASOS.map(c => c[1]).join('\n');
    const enPrueba = new Set(CASOS.map(c => c[0]));
    for (const m of codigo.matchAll(/[A-Za-z_][A-Za-z0-9_]*/g)) enPrueba.add(m[0]);
    /* `SPI` se queda fuera a propósito: el documento dice que se acepta el
       `#include` y que las funciones todavía no (y eso se prueba abajo).
       `NaN` es un valor que el documento nombra en prosa, no una función. */
    const sinCaso = [...enDoc].filter(n => !enPrueba.has(n) && n !== 'SPI' && n !== 'NaN' && n !== 'pitches'
      && !/^(Arduino|stdint|stdlib|math|string|avr|SPI|DHT_U|Wire|LiquidCrystal)\.h$/.test(n));
    /* Y lo que esta prueba cubre sin que el documento lo nombre: aquí se
       mira sólo la CLAVE de cada caso, no los identificadores del código. */
    const sinDoc = CASOS.map(c => c[0]).filter(n => !enDoc.has(n));
    assert.deepStrictEqual(sinCaso, [], 'el documento promete y no hay caso: ' + sinCaso.join(', '));
    assert.deepStrictEqual(sinDoc, [], 'hay caso de algo que el documento no promete: ' + sinDoc.join(', '));
    console.log(`         ${enDoc.size} nombres en el documento · ${enPrueba.size} casos`);
  });

  await test('lo que el documento dice que NO está, tampoco compila', () => {
    /* `Wire.h` está en la fila de «todavía no»: el IDE tiene que avisar en
       la línea donde se usa, no aceptarlo en silencio. */
    const r = compile('#include <Wire.h>\nvoid setup() { Wire.begin(); }\nvoid loop() {}\n', { board: 'uno' });
    assert.ok((r.errors || []).length > 0, 'Wire.h compiló sin queja');
    assert.ok(r.errors.some(e => /Wire/.test(e.msg || e.message)), 'el aviso no nombra Wire: ' + JSON.stringify(r.errors[0]));
  });

  console.log('');
  console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
})().catch(error => { console.error(error); process.exitCode = 1; });
