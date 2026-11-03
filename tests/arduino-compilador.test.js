'use strict';

/* ============================================================
   breadwire · V7.01: el compilador del sketch, rama a rama
   ------------------------------------------------------------
   Uso:  node tests/arduino-compilador.test.js

   `js/digital/arduino/compiler.js` es el módulo más grande del proyecto
   (1 698 líneas de código) y el que decide si un sketch vale. Medido con
   V8 antes de escribir esto, quedaban **1 361 líneas sin ejecutar**: no es
   que estuvieran mal, es que ninguna prueba las había pisado nunca. Esta
   suite las pisa.

   Qué entra aquí y qué no: aquí se compila y se mira el JavaScript que
   sale —o el error, con su línea—. Que el sketch **haga** lo que promete en
   el tiempo es de `arduino.test.js`, `arduino-runtime.test.js`, `lcd.test.js`,
   `servo.test.js`, `dht.test.js` y `ws2812.test.js`; que cada nombre de
   `docs/ARDUINO-COMPAT.md` compile, de `arduino-compat.test.js`.

   Cómo está escrito: un bloque por tramo del compilador —léxico,
   preprocesador, análisis, conversiones, ramas del generador— y dentro de
   cada uno, los casos que hacen falta para que una rama **no** se quede
   sin ejecutar. Los números del ATmega328P (int de 16 bits, byte de 8,
   `float` de 32) se comprueban ejecutando el JavaScript generado, no
   leyendo el generador: lo que se prueba es el resultado.
   ============================================================ */

const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const RAIZ = path.resolve(__dirname, '..');
const at = f => import(pathToFileURL(path.join(RAIZ, f)).href);

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok  - ' + name); }
  catch (e) { failed++; console.error('FAIL  - ' + name + '\n         ' + (e && e.message)); }
}

(async () => {
  const C = await at('js/digital/arduino/compiler.js');
  const { compile, supportedApi, CONSTANTS } = C;
  const { createMcu } = await at('js/digital/arduino/runtime.js');

  console.log('El compilador del sketch, rama a rama (V7.01)');

  /* ---------- herramientas ---------- */
  /* Compila y exige que salga bien. Devuelve todo lo que da el compilador. */
  const bien = (src, opts) => {
    const r = compile(src, opts);
    assert.ok(r.ok, 'no compila: ' + JSON.stringify((r.errors || []).slice(0, 2)));
    return r;
  };
  const sketch = cuerpo => `void setup() { ${cuerpo} }\nvoid loop() {}`;

    /* Compila y devuelve el primer error ya rellenado, o falla. Si sale bien,
     es que la prueba no prueba lo que dice: se dice cuál faltó. */
  const mal = (src, opts) => {
    const r = compile(src, opts);
    assert.ok(!r.ok, 'compiló algo que tenía que rechazar');
    const e = (r.errors || [])[0];
    assert.ok(e && (e.msg || e.message), 'el error no trae mensaje: ' + JSON.stringify(r.errors));
    return { ...e, texto: e.msg || e.message };
  };
  /* El error, además, dice la línea que toca. */
  const malEn = (src, linea, opts) => {
    const e = mal(src, opts);
    assert.equal(e.line, linea, `el error salió en la línea ${e.line} y es de la ${linea}: ${e.texto}`);
    return e;
  };
  /* Ejecuta el sketch **aunque tenga un error**: es la única manera de ver
     lo que pasa al correr con un índice fuera del array, que se compila a la
     llamada que lo comprueba. */
  const genera = (src, opts) => bien(src, opts);
  const ejecuta = (js) => {
    const c = { ok: true, js, board: 'uno', warnings: [], errors: [], functions: [] };
    let out = '';
    const m = createMcu(c, { serial: s => { out += s; }, read: () => 0 });
    m.reset();
    m.run(20);
    return { m, out };
  };

  /* Ejecuta el sketch con el micro de verdad y devuelve la última línea que
     imprimió. Es la manera de comprobar la aritmética sin creerse el
     generador. */
  const corre = (cuerpo, ms = 30) => {
    const c = bien(sketch('Serial.begin(9600); ' + cuerpo));
    let out = '';
    const m = createMcu(c, { serial: s => { out += s; }, read: () => 0 });
    m.reset();
    m.run(ms);
    assert.equal(m.state === 'error' ? JSON.stringify(m.error) : 'ok', 'ok');
    const l = out.split('\r\n').filter(Boolean);
    return l[l.length - 1];
  };

  /* Igual que `corre`, pero recibiendo el programa entero con su `setup()`
     ya escrito: lo que sólo vale a nivel de programa —un `enum`, un `const`
     con el tamaño de un array— no puede meterse dentro de una función. */
  const corre_global = (programa, ms = 30) => {
    const c = bien(programa);
    let out = '';
    const m = createMcu(c, { serial: s => { out += s; }, read: () => 0 });
    m.reset();
    m.run(ms);
    assert.equal(m.state === 'error' ? JSON.stringify(m.error) : 'ok', 'ok');
    const l = out.split('\r\n').filter(Boolean);
    return l[l.length - 1];
  };

  /* ---------- 1 · léxico ---------- */
  await test('el léxico: números en sus tres bases, comillas y escapes', () => {
    /* 0x / 0b / decimal / octal / float con y sin exponente, y los sufijos
       que la gente escribe (U, L, UL, F). Se comprueban ejecutándolos. */
    assert.equal(corre('Serial.println(0xFF); Serial.println(0b1010); Serial.println(052);'), '42');
    assert.equal(corre('Serial.println(1.5e3); Serial.println(.5); Serial.println(1.);'), '1.00');
    assert.equal(corre('long a = 70000UL; Serial.println(a);'), '70000');
    assert.equal(corre('Serial.println(3.0F, 1);'), '3.0');
    assert.equal(corre('Serial.println(65); Serial.println(0x41, HEX);'), '41');
  });

  await test('el léxico: los comentarios y las directivas con «\\» de continuación', () => {
    /* Un comentario de línea, uno de bloque y una directiva partida en dos
       líneas: los tres tienen que desaparecer sin tocar el programa. */
    const src = [
      '// una línea',
      '/* y',
      '   dos líneas */',
      '#define \
LARGO 7',
      'void setup() { Serial.begin(9600); Serial.println(LARGO); }',
      'void loop() { }'
    ].join('\n');
    const c = bien(src);
    let out = '';
    const m = createMcu(c, { serial: s => { out += s; } });
    m.reset(); m.run(20);
    assert.equal(out.trim(), '7', 'la macro partida en dos líneas no valió');
  });

  await test('el léxico: lo que no se puede escribir se dice en su línea', () => {
    malEn('void setup() { }\nvoid loop() { "sin cerrar } }', 2);
    malEn("void setup() { }\nvoid loop() { 'x } }", 2);
    malEn("void setup() { char c = 'ab'; }\nvoid loop() { }", 1);
    malEn('void setup() { }\nvoid loop() { /* abierto }', 2);
    malEn('void setup() { int a = 1 @ 2; }\nvoid loop() { }', 1);
    /* Una secuencia de escape que C no tiene: se dice cuál. */
    const e = malEn('void setup() { Serial.print("a\\qb"); }\nvoid loop() { }', 1);
    assert.ok(/\\q/.test(e.texto), 'el aviso no nombra la secuencia: ' + e.texto);
  });

  await test('el léxico: los escapes válidos valen lo que dice C', () => {
    /* Un carácter de control se comprueba como número: imprimirlo tal cual
       es justo lo que hace la placa —el monitor en serie enseña un salto o
       un tabulador— y así queda a la vista. */
    assert.equal(corre("Serial.println('\\n' + 0);"), '10');
    assert.equal(corre("Serial.println('\\t' + 0);"), '9');
    assert.equal(corre("Serial.println('\\x41' + 0);"), '65');
    assert.equal(corre("Serial.println('\\101' + 0);"), '65');
    assert.equal(corre('char s[] = "a\\"b"; Serial.print(s);'), 'a"b');
    /* Y el carácter impreso, que es lo que ve el alumno. */
    assert.equal(corre("Serial.println('\\t');").trim(), '');
  });

  /* ---------- 2 · preprocesador ---------- */
  await test('#if 0 apaga el bloque y #else lo vuelve a encender', () => {
    const src = `#define CON 1
#if 0
  esto no es C y no tiene que importar
#else
  int elegido = 1;
#endif
#ifdef CON
  int definido = 2;
#endif
#ifndef NADA
  int sinDefinir = 3;
#endif
void setup() { Serial.begin(9600); Serial.println(elegido + definido + sinDefinir); }
void loop() { }`;
    const c = bien(src);
    let out = '';
    const m = createMcu(c, { serial: s => { out += s; } });
    m.reset(); m.run(20);
    assert.equal(out.trim(), '6');
  });

  await test('#undef deshace la macro y #pragma se ignora', () => {
    const src = `#define X 5
#undef X
#pragma once
void setup() { Serial.begin(9600); Serial.println(1); }
void loop() { }`;
    bien(src);
    /* Y lo que queda apagado por un `#if 0` tampoco se expande. */
    const src2 = `#if 0
#define MALO 1
#endif
void setup() { }
void loop() { }`;
    bien(src2);
  });

  await test('las directivas mal puestas se dicen', () => {
    malEn('#else\nvoid setup() { }\nvoid loop() { }', 1);
    malEn('#endif\nvoid setup() { }\nvoid loop() { }', 1);
    malEn('#if 1\nvoid setup() { }\nvoid loop() { }', 3);
    malEn('#define\nvoid setup() { }\nvoid loop() { }', 1);
    malEn('#basura\nvoid setup() { }\nvoid loop() { }', 1);
    /* Una macro de función a la que le falta el paréntesis de cierre. */
    malIncluye('llamada a la macro');
  });
  function malIncluye(trozo) {
    const r = compile('#define DOBLE(x) ((x)*2)\nvoid setup() { int a = DOBLE(1; }\nvoid loop() { }', { board: 'uno' });
    assert.ok(!r.ok, 'compiló una macro sin cerrar');
    assert.ok(JSON.stringify(r.errors).includes(trozo), 'no lo dijo con claridad: ' + JSON.stringify(r.errors[0]));
  }

  await test('una biblioteca que no está avisa, y una macro esconde a la de dentro', () => {
    const r = bien('#include <Rara.h>\nvoid setup() { }\nvoid loop() { }');
    assert.equal(r.warnings.length, 1, 'no avisó de la biblioteca');
    assert.ok(/Rara\.h/.test(r.warnings[0].msg), 'el aviso no nombra la biblioteca');
    /* Una macro no se expande dentro de sí misma: si no, esto sería una
       recursión infinita al compilar. */
    bien('#define A A\nvoid setup() { }\nvoid loop() { }');
  });

  /* ---------- 3 · análisis sintáctico ---------- */
  await test('los tipos: unsigned, long, short, punteros y const', () => {
    /* `unsigned` a secas es unsigned int (16 bits) y `long` con unsigned es
       de 32. Se comprueban por lo que valen al dar la vuelta. */
    assert.equal(corre('unsigned u = 0; u--; Serial.println(u);'), '65535');
    assert.equal(corre('unsigned long u = 0; u--; Serial.println(u);'), '4294967295');
    assert.equal(corre('short s = 32767; s++; Serial.println(s);'), '-32768');
    assert.equal(corre('char *p = "hola"; Serial.println(p);'), 'hola');
    assert.equal(corre('const int K = 4; int a[K]; Serial.println(sizeof(a));'), '8');
    malEn('void setup() { long long x = 1; }\nvoid loop() { }', 1);
    /* Dos tipos en la misma declaración no se adivinan. */
    malEn('void setup() { int float x = 1; }\nvoid loop() { }', 1);
  });

  await test('un array: su tamaño sale del texto o se dice que falta', () => {
    assert.equal(corre('char s[] = "hola"; Serial.println(sizeof(s));'), '5');
    assert.equal(corre('int v[] = {1,2,3}; Serial.println(sizeof(v));'), '6');
    /* 2D: los tamaños se multiplican. */
    assert.equal(corre('int m[2][3] = {{1,2,3},{4,5,6}}; Serial.println(sizeof(m));'), '12');
    /* Lo que no vale, se dice. */
    const e1 = mal('void setup() { int v[]; }\nvoid loop() { }');
    assert.ok(/tamaño/.test(e1.texto), e1.texto);
    const e2 = mal('void setup() { int v[2][]; }\nvoid loop() { }');
    assert.ok(/primera dimensión/.test(e2.texto), e2.texto);
    const e3 = mal('void setup() { int v[0]; }\nvoid loop() { }');
    assert.ok(/positivo/.test(e3.texto), e3.texto);
    const e4 = mal('void setup() { int v[2] = {1,2,3}; }\nvoid loop() { }');
    assert.ok(/más valores/.test(e4.texto), e4.texto);
    const e5 = mal('void setup() { int v[2] = {{1},{2}}; }\nvoid loop() { }');
    assert.ok(/sobran llaves/.test(e5.texto), e5.texto);
    const e5b = mal('void setup() { int v[2] = {1,2,3,4}; }\nvoid loop() { }');
    assert.ok(/más valores/.test(e5b.texto), e5b.texto);
    /* Una lista plana para un array de dos dimensiones no se rellena sola:
       se cuentan los valores que caben y el resto sobran. */
    const e6 = mal('void setup() { int v[2][2] = {1,2,3,4}; }\nvoid loop() { }');
    assert.ok(/más valores/.test(e6.texto), e6.texto);
    const e7 = mal('void setup() { char s[3] = "hola"; }\nvoid loop() { }');
    assert.ok(/no cabe/.test(e7.texto), e7.texto);
    const e8 = mal('void setup() { int v[2] = 5; }\nvoid loop() { }');
    assert.ok(/se inicializa con \{/.test(e8.texto), e8.texto);
    const e9 = mal('void setup() { int a = {1}; }\nvoid loop() { }');
    assert.ok(/sólo vale para arrays/.test(e9.texto), e9.texto);
    const e10 = mal('void setup() { int x = 1; int y = {x}; }\nvoid loop() { }');
    assert.ok(/sólo vale para arrays/.test(e10.texto), e10.texto);
  });

  await test('lo que el simulador no tiene se dice con su nombre, no como error de sintaxis', () => {
    /* `struct`, `class`, `union`, `typedef`, `template` y `namespace` se
       reconocen arriba del todo del programa y se rechazan nombrando la
       palabra: el alumno sabe qué no hay, no que «falta un ;». */
    for (const palabra of ['struct', 'class', 'union', 'typedef', 'template', 'namespace']) {
      const e = mal(`${palabra} cosa { };\nvoid setup() { }\nvoid loop() { }`);
      assert.ok(e.texto.includes(palabra), `«${palabra}» no dice su nombre: ${e.texto}`);
    }
    const g = mal('void setup() { goto fin; fin: ; }\nvoid loop() { }');
    assert.ok(/goto/.test(g.texto), g.texto);
    /* Una variable void no existe. */
    const v = mal('void setup() { void x; }\nvoid loop() { }');
    assert.ok(/void/.test(v.texto), v.texto);
    /* Y una declaración que no lo es, tampoco: arriba del todo se espera
       una declaración, y eso se dice. */
    const d = mal('1 + 1;\nvoid setup() { }\nvoid loop() { }', { board: 'uno' });
    assert.ok(/declaración/.test(d.texto), d.texto);
  });

  await test('las funciones: prototipo, sobrecarga, parámetros y return', () => {
    /* El prototipo se puede usar antes de definir, y la definición puede ir
       después del que la llama. La sobrecarga no está admitida. */
    const pro = bien('int doble(int x);\nvoid setup() { Serial.begin(9600); Serial.println(doble(3)); }\nvoid loop() { }\nint doble(int x) { return x * 2; }');
    let out = '';
    const m = createMcu(pro, { serial: s => { out += s; } });
    m.reset(); m.run(20);
    assert.equal(out.trim(), '6');
    const s1 = mal('int f(int a) { return a; }\nint f(int a, int b) { return a; }\nvoid setup() { }\nvoid loop() { }');
    assert.ok(/sobrecarga/.test(s1.texto), s1.texto);
    const s2 = mal('int f(int a) { return a; }\nint f(int a) { return a; }\nvoid setup() { }\nvoid loop() { }');
    assert.ok(/dos veces/.test(s2.texto), s2.texto);
    /* Un prototipo del que nadie se acuerda de escribir el cuerpo no es un
       error si no se llama; en cuanto se llama, sí, y el mensaje lo dice. */
    bien('void setup() { }\nvoid loop() { }\nint f(int a);');
    const s3 = mal('void setup() { Serial.println(f(1)); }\nvoid loop() { }\nint f(int a);');
    assert.ok(/no se define/.test(s3.texto), s3.texto);
    /* Una función void que devuelve algo, y una que devuelve sin valor. */
    const v = mal('void f() { return 1; }\nvoid setup() { }\nvoid loop() { }');
    assert.ok(/void/.test(v.texto), v.texto);
    const r = bien('int f() { return; }\nvoid setup() { }\nvoid loop() { }');
    assert.equal(r.warnings.length, 1, 'no avisó del return sin valor');
    /* Parámetro sin nombre: es `_p0` por dentro. */
    bien('int f(int) { return 1; }\nvoid setup() { }\nvoid loop() { }');
    /* Un array como parámetro, un puntero y una referencia. */
    bien('void f(int v[]) { }\nvoid f2(int *p) { }\nvoid f3(int &r) { }\nvoid setup() { }\nvoid loop() { }');
    /* `void` como único parámetro. */
    bien('void f(void) { }\nvoid setup() { }\nvoid loop() { }');
    /* Un parámetro que no es un tipo reconocible se dice. El mensaje nombra
       la coma de parámetros, porque es donde el analizador se queda: un
       `cosa` delante de un nombre no es un tipo declarable, así que lo que
       sobra es el nombre. */
    const pt = mal('void f(cosa x) { }\nvoid setup() { }\nvoid loop() { }');
    assert.ok(/parámetros/.test(pt.texto), pt.texto);
    assert.ok(pt.texto.includes('x'), 'el mensaje no señala lo que sobra: ' + pt.texto);
  });

  await test('las instrucciones: for de tres formas, do, switch con default y etiquetas', () => {
    assert.equal(corre('int s = 0; for (int i = 0; i < 3; i++) s += i; Serial.println(s);'), '3');
    assert.equal(corre('int i = 0; for (; i < 2; ) i++; Serial.println(i);'), '2');
    assert.equal(corre('int i = 0; for (;;) { i++; if (i > 4) break; } Serial.println(i);'), '5');
    assert.equal(corre('int i = 0; do { i++; } while (i < 3); Serial.println(i);'), '3');
    assert.equal(corre('int n = 2; int r = 0; switch (n) { case 1: r = 1; break; case 2: r = 2; default: r += 10; } Serial.println(r);'), '12');
    /* `break` y `continue` fuera de su sitio se dicen. */
    const b1 = mal('void setup() { break; }\nvoid loop() { }');
    assert.ok(/break/.test(b1.texto), b1.texto);
    const b2 = mal('void setup() { continue; }\nvoid loop() { }');
    assert.ok(/continue/.test(b2.texto), b2.texto);
    /* Dos `case` con el mismo valor. */
    const sw = mal('void setup() { switch (1) { case 1: break; case 1: break; } }\nvoid loop() { }');
    assert.ok(/repetido/.test(sw.texto), sw.texto);
    /* Un switch sobre algo que no es entero. */
    const sf = mal('void setup() { switch (1.5) { default: break; } }\nvoid loop() { }');
    assert.ok(/entero/.test(sf.texto), sf.texto);
    /* Código suelto dentro del switch, fuera de un case. */
    const so = mal('void setup() { switch (1) { int x = 2; } }\nvoid loop() { }');
    assert.ok(/fuera de un «case»/.test(so.texto), so.texto);
    /* Y un `{}` vacío dentro del switch, que es legal. */
    bien('void setup() { switch (1) { case 1: { } break; } }\nvoid loop() { }');
  });

  await test('las declaraciones a media función y las que no cierran', () => {
    /* Una declaración dentro de un if sin llaves abre su propio ámbito. */
    assert.equal(corre('if (true) { int x = 3; } int x = 4; Serial.println(x);'), '4');
    /* Una instrucción sin «;» y un bloque sin cerrar. */
    malEn('void setup() { int a = 1 }\nvoid loop() { }', 1);
    const b = mal('void setup() {\n  int a = 1;\n');
    assert.ok(/«}»/.test(b.texto), b.texto);
    /* `else` sin `if`. */
    mal('void setup() { int a = 0; else { a = 1; } }\nvoid loop() { }');
  });

  /* ---------- 4 · constantes y conversiones ---------- */
  await test('constEval: todo lo que se puede calcular antes de correr', () => {
    /* Los operadores, en una expresión constante de verdad: el tamaño de un
       array. Si el compilador no los supiera calcular, no compilaría. Se lee
       el tamaño con el que se declaró el array en el código generado. */
    const casos = [
      ['1 + 2', 3], ['5 - 2', 3], ['3 * 4', 12], ['7 / 2', 3], ['7 % 4', 3],
      ['1 << 3', 8], ['8 >> 2', 2], ['6 & 3', 2], ['6 | 3', 7], ['6 ^ 3', 5],
      ['(1 + 2)', 3],
      /* Los literales, en sus tres bases, valen lo que valen: `0xFF` son
         255, no 0. */
      ['0xFF', 255], ['0b1010', 10], ['052', 42], ['255', 255],
      ['HIGH', 1], ['A0', 14], ['sizeof(int)', 2], ['sizeof(long)', 4]
    ];
    const fallos = [];
    for (const [expr, n] of casos) {
      const r = compile(`void setup() { int v[${expr}]; }\nvoid loop() { }`, { board: 'uno' });
      const m = r.ok ? /let v_v = \$arr\("int", \[(\d+)\]/.exec(r.js) : null;
      const got = m ? Number(m[1]) : null;
      if (got !== n) fallos.push(`${expr} → ${got}, se esperaba ${n}`);
    }
    assert.deepEqual(fallos, [], fallos.join('\n         '));
  });

  await test('constEval: los operadores de un solo lado y el «?:»', () => {
    /* Sin índices negativos: un tamaño tiene que ser positivo, así que cada
       caso se usa dentro de su condición, que también se calcula antes de
       correr. Si estuviera mal, el array no tendría el tamaño de la cuenta. */
    const casos = [['-3', -3], ['+3', 3], ['!0', 1], ['~0', -1], ['(1 == 1)', 1],
      ['(1 != 1)', 0], ['(1 < 2)', 1], ['(1 <= 1)', 1], ['(1 && 1)', 1], ['(1 ? 3 : 4)', 3]];
    const fallos = [];
    for (const [expr, n] of casos) {
      const esperado = n > 0 ? n : 1;
      const src = `void setup() { int v[(${expr}) > 0 ? (${expr}) : 1]; }\nvoid loop() { }`;
      const r = compile(src, { board: 'uno' });
      const m = r.ok ? /let v_v = \$arr\("int", \[(\d+)\]/.exec(r.js) : null;
      const got = m ? Number(m[1]) : null;
      if (got !== esperado) fallos.push(`${expr} → ${got}, se esperaba ${esperado}`);
    }
    assert.deepEqual(fallos, [], fallos.join('\n         '));
  });

  await test('constEval: lo que no es constante a compilar se dice', () => {
    /* Una variable global no es una constante al compilar, aunque tenga
       número: el tamaño de un array no puede depender de lo que valga al
       correr. */
    const e1 = mal('void setup() { int x = 3; int v[x]; }\nvoid loop() { }');
    assert.ok(/constante conocida/.test(e1.texto), e1.texto);
    /* Un cero no declara nada. */
    const e0 = mal('void setup() { int v[0]; }\nvoid loop() { }');
    assert.ok(/positivo/.test(e0.texto), e0.texto);
    /* Y la llamada a una función no es constante de ninguna manera: si va
       como tamaño se dice en el sitio, y si el tamaño sale de una variable
       que se acaba de rellenar con una llamada, se dice de la variable. */
    const e3 = mal('int dos() { return 2; }\nvoid setup() { int v[dos()]; }\nvoid loop() { }');
    assert.ok(/constante/.test(e3.texto), e3.texto);
    const e4 = mal('int dos() { return 2; }\nvoid setup() { int n = dos(); int v[n]; }\nvoid loop() { }');
    assert.ok(/«n» no es una constante/.test(e4.texto), e4.texto);
    /* Un enum sí, y el que sigue al anterior también. `D` vale 10 —`C = 9`
       y el siguiente suma uno—, así que el array es de 10 `int` = 20 bytes.
       Va a nivel de programa, que es donde un enum tiene sentido. */
    assert.equal(corre_global('enum { A, B, C = 9, D };\nvoid setup() { Serial.begin(9600); int v[D]; Serial.println(sizeof(v)); }\nvoid loop() { }'), '20');
    /* Un `const int` global vale como tamaño. */
    assert.equal(corre_global('const int N = 3;\nvoid setup() { Serial.begin(9600); int v[N]; Serial.println(sizeof(v)); }\nvoid loop() { }'), '6');
  });

  await test('las conversiones del AVR: cada tipo envuelve donde tiene que envolver', () => {
    /* Un valor que no cabe se envuelve, no se recorta a cero: es lo que
       hace avr-gcc y lo que un alumno ve en la placa. */
    assert.equal(corre('byte b = 300; Serial.println(b);'), '44');
    assert.equal(corre('int i = 70000; Serial.println(i);'), '4464');
    assert.equal(corre('char c = 200; Serial.println(c + 0);'), '-56');
    assert.equal(corre('bool f = 5; Serial.println(f);'), '1');
    assert.equal(corre('uint16_t u = -1; Serial.println(u);'), '65535');
    assert.equal(corre('int8_t s = 200; Serial.println(s + 0);'), '-56');
    /* float es de 32 bits de verdad: 0.1 + 0.2 no da 0.3. */
    assert.equal(corre('float f = 0.1; Serial.println(f, 7);'), '0.1000000');
    assert.equal(corre('float f = 1.0 / 3.0; Serial.println(f, 7);'), '0.3333333');
    /* El tipo de una asignación la manda la izquierda, no la derecha. */
    assert.equal(corre('byte b = 1; b = b + 255; Serial.println(b);'), '0');
    assert.equal(corre('int a = 7, b = 2; float f = a / b; Serial.println(f, 2);'), '3.00');
    assert.equal(corre('int a = 7, b = 2; float f = (float)a / b; Serial.println(f, 2);'), '3.50');
  });

  await test('la aritmética mezcla tipos como C (usual arithmetic conversions)', () => {
    /* int con unsigned int compara como unsigned: −1 es el mayor. */
    assert.equal(corre('int a = -1; unsigned int b = 0; Serial.println(a > b ? 1 : 0);'), '1');
    /* long con float es float; int con long es long. */
    assert.equal(corre('long a = 300000; int b = 2; Serial.println(a * b);'), '600000');
    assert.equal(corre('int a = 3; float b = 1.5; Serial.println(a + b, 2);'), '4.50');
    /* La división entera trunca hacia cero también con negativos. */
    assert.equal(corre('Serial.println(-7 / 2); Serial.println(-7 % 2);'), '-1');
    /* El desplazamiento conserva el signo si es con signo. */
    assert.equal(corre('int a = -8; Serial.println(a >> 1);'), '-4');
    assert.equal(corre('unsigned long a = 0x80000000UL; Serial.println(a >> 31);'), '1');
    /* Y con float no se admite ni `%` ni `<<` ni `~`. */
    const m1 = mal('void setup() { float f = 1.0; int x = f % 2; }\nvoid loop() { }');
    assert.ok(/%/.test(m1.texto), m1.texto);
    const m2 = mal('void setup() { float f = 1.0; int x = f << 2; }\nvoid loop() { }');
    assert.ok(/<<|«/.test(m2.texto), m2.texto);
    const m3 = mal('void setup() { float f = 1.0; int x = ~f; }\nvoid loop() { }');
    assert.ok(/~/.test(m3.texto), m3.texto);
  });

  await test('los operadores que no valen para un tipo se dicen', () => {
    const e1 = mal('void setup() { int a = 1; int *p = a; int b = *p; }\nvoid loop() { }');
    assert.ok(/punteros/.test(e1.texto), e1.texto);
    /* Una función void no da valor. */
    const e2 = mal('void f() { }\nvoid setup() { int x = f(); }\nvoid loop() { }');
    assert.ok(/void/.test(e2.texto), e2.texto);
    const e3 = mal('void f() { }\nvoid setup() { if (f()) { } }\nvoid loop() { }');
    assert.ok(/void/.test(e3.texto), e3.texto);
    /* El nombre de una función no es un valor… salvo para pasarlo a
       `attachInterrupt`, que es donde Arduino lo usa. Suelto, no vale. */
    const e4 = mal('int f() { return 1; }\nvoid setup() { Serial.begin(9600); Serial.println(f); }\nvoid loop() { }');
    assert.ok(/función/.test(e4.texto), e4.texto);
    /* Una cadena no se asigna a un int ni suma con `+`. */
    const e5 = mal('void setup() { String s = "a"; int x = 1 + s; }\nvoid loop() { }');
    assert.ok(/String/.test(e5.texto), e5.texto);
    /* `char*` no se convierte a int. */
    const e6 = mal('void setup() { char *p = "a"; int x = p + 1; }\nvoid loop() { }');
    assert.ok(/cadenas/.test(e6.texto), e6.texto);
  });

  /* ---------- 5 · String ---------- */
  await test('String: cada método, y lo que no tiene se dice', () => {
    assert.equal(corre('String s = "hola"; Serial.println(s.length());'), '4');
    assert.equal(corre('String s = "42"; Serial.println(s.toInt());'), '42');
    assert.equal(corre('String s = "3.5"; Serial.println(s.toFloat(), 1);'), '3.5');
    assert.equal(corre('String s = "hola"; Serial.println(s.charAt(1) + 0);'), '111');
    assert.equal(corre('String s = "hola"; Serial.println(s.indexOf("la"));'), '2');
    assert.equal(corre('String s = "hola mundo"; Serial.println(s.substring(5));'), 'mundo');
    assert.equal(corre('String s = "a"; Serial.println(s.equals("a"));'), '1');
    assert.equal(corre('String s = "hola"; Serial.println(s.startsWith("ho"));'), '1');
    assert.equal(corre('String s = "hola"; Serial.println(s.endsWith("la"));'), '1');
    assert.equal(corre('String s = "hola"; s.toUpperCase(); Serial.println(s);'), 'HOLA');
    assert.equal(corre('String s = "hola"; s.toLowerCase(); Serial.println(s);'), 'hola');
    assert.equal(corre('String s = "  h  "; s.trim(); Serial.println(s.length());'), '1');
    assert.equal(corre('String s = "a"; s.concat("b"); Serial.println(s);'), 'ab');
    /* Comparar Strings con == compara el contenido, como la clase. */
    assert.equal(corre('String a = "x"; String b = "x"; Serial.println(a == b);'), '1');
    /* Un método que no existe, y uno que necesita que el String sea una
       variable. */
    const m1 = mal('void setup() { String s = "a"; s.inventado(); }\nvoid loop() { }');
    assert.ok(/inventado/.test(m1.texto), m1.texto);
    const m2 = mal('void setup() { "a".trim(); }\nvoid loop() { }');
    assert.ok(/método|String/.test(m2.texto), m2.texto);
    /* Y algo que no es un String no tiene métodos. */
    const m3 = mal('void setup() { int x = 1; x.length(); }\nvoid loop() { }');
    assert.ok(/método/.test(m3.texto), m3.texto);
  });

  await test('String(…): del número, del carácter y en su base', () => {
    assert.equal(corre('Serial.println(String(42).length());'), '2');
    assert.equal(corre('Serial.println(String(42, HEX));'), '2A');
    assert.equal(corre('Serial.println(String(\'A\'));'), 'A');
    assert.equal(corre('Serial.println(String().length());'), '0');
    const e = mal('void setup() { String s = String(1, 2, 3); }\nvoid loop() { }');
    assert.ok(/String/.test(e.texto), e.texto);
  });

  /* ---------- 6 · declaración de variables y ámbitos ---------- */
  await test('un nombre reservado no se puede declarar, y uno local repetido tampoco', () => {
    const e1 = mal('int pinMode = 1;\nvoid setup() { }\nvoid loop() { }');
    assert.ok(/reservado/.test(e1.texto), e1.texto);
    const e2 = mal('int HIGH = 1;\nvoid setup() { }\nvoid loop() { }');
    assert.ok(/reservado/.test(e2.texto), e2.texto);
    /* Una función con el nombre de una del núcleo tampoco. */
    const e4 = mal('void pinMode() { }\nvoid setup() { }\nvoid loop() { }');
    assert.ok(/núcleo/.test(e4.texto), e4.texto);
    /* Dos variables con el mismo nombre en el mismo ámbito, no. Se mira en
       el ámbito de una función, que es donde ocurre de verdad (una global y
       una local con el mismo nombre es legal en C y se sombrea, como abajo). */
    const e3 = mal('void setup() { int a = 1; int a = 2; }\nvoid loop() { }');
    assert.ok(/ya está declarado/.test(e3.texto), e3.texto);
    /* Pero en un ámbito de dentro sí se puede sombrear, y sólo en el de
       dentro: fuera vuelve a valer la de fuera. */
    const sh = bien('int a = 1;\nvoid setup() { Serial.begin(9600); { int a = 2; Serial.print(a); } Serial.println(a); }\nvoid loop() { }');
    let shOut = '';
    const shM = createMcu(sh, { serial: s => { shOut += s; } });
    shM.reset(); shM.run(20);
    /* `print` no separa, así que lo que sale pegado es `2` seguido de `1`:
       el de dentro del bloque y el de fuera. Si el sombreado no se respetara,
       saldría `11` o `22`, y el `2` sin el `1` delataría un ámbito mal
       cerrado. */
    assert.equal(shOut.replace(/\r\n/g, ' ').trim(), '21', 'el sombreado no respetó los dos ámbitos: ' + JSON.stringify(shOut));
  });

  await test('static local: vive entre llamadas, y una global ocupa RAM', () => {
    /* `static` dentro de una función: el valor sigue ahí a la vuelta, que es
       lo que un contador de llamadas espera. Se llama dos veces y el segundo
       valor es el doble del primero, no otra vez 1. */
    const c = bien('int n = 0;\nint f() { static int k = 0; k++; return k; }\nvoid setup() { Serial.begin(9600); Serial.print(f()); n = f(); Serial.println(n); }\nvoid loop() { }');
    let out = '';
    const m = createMcu(c, { serial: s => { out += s; } });
    m.reset(); m.run(20);
    /* La primera llamada imprime sin salto y la segunda con él: el flujo
       entero es `12`, que es justo lo que se quiere ver. */
    assert.equal(out.replace(/\r\n/g, ' ').trim(), '12', 'el static no se acordó de su valor');
    const r = bien('int g[10];\nlong h;\nvoid setup() { }\nvoid loop() { }');
    /* La RAM que se declara es la de las globales: 20 + 4. */
    assert.equal(r.ram, 24, 'la RAM dicha es ' + r.ram);
  });

  await test('un array sin tamaño declarado por lista, y un char con cadena', () => {
    assert.equal(corre('char m[] = "abc"; Serial.println(m);'), 'abc');
    assert.equal(corre('int v[] = {1,2}; Serial.println(sizeof(v));'), '4');
    /* Un array no se copia entero: se dice que hay que ir elemento a
       elemento, en vez de dejar que alguien crea que ha copiado. */
    const e = mal('void setup() { int a[2] = {1,2}; int b[2]; b = a; }\nvoid loop() { }');
    assert.ok(/copia elemento a elemento/.test(e.texto), e.texto);
    /* Una declaración con un array a la derecha tampoco: se inicializa con
       llaves, que es lo único que dice de dónde sale cada sitio. */
    const eb = mal('void setup() { int a[2] = {1,2}; int b[2] = a; }\nvoid loop() { }');
    assert.ok(/se inicializa con \{/.test(eb.texto), eb.texto);
    /* Y una cadena sólo inicializa un array de char. */
    const e2 = mal('void setup() { int v[3] = "ab"; }\nvoid loop() { }');
    assert.ok(/char/.test(e2.texto), e2.texto);
  });

  /* ---------- 7 · el micro sin Arduino: las funciones del núcleo ---------- */
  await test('las funciones del núcleo que no tocan patas dan lo que da el núcleo', () => {
    assert.equal(corre('Serial.println(constrain(300, 0, 255));'), '255');
    assert.equal(corre('Serial.println(map(512, 0, 1023, 0, 255));'), '127');
    assert.equal(corre('Serial.println(sq(300));'), '24464');
    assert.equal(corre('Serial.println(min(3L, 5)); Serial.println(max(3.5, 2));'), '3.50');
    assert.equal(corre('Serial.println(abs(-7)); Serial.println(abs(-7L));'), '7');
    assert.equal(corre('Serial.println(sqrt(16.0), 1);'), '4.0');
    assert.equal(corre('Serial.println(pow(2.0, 10.0), 0);'), '1024');
    assert.equal(corre('Serial.println(sin(0.0), 3); Serial.println(cos(0.0), 3);'), '1.000');
    assert.equal(corre('Serial.println(tan(0.0), 3); Serial.println(floor(1.9), 1); Serial.println(ceil(1.1), 1);'), '2.0');
    assert.equal(corre('Serial.println(round(1.5), 1); Serial.println(fabs(-2.5), 1);'), '2.5');
    assert.equal(corre('byte b = bit(3); Serial.println(b);'), '8');
    assert.equal(corre('Serial.println(lowByte(0x1234)); Serial.println(highByte(0x1234));'), '18');
    assert.equal(corre('Serial.println(isDigit(\'7\')); Serial.println(isAlpha(\'a\'));'), '1');
    assert.equal(corre('Serial.println(isSpace(\' \')); Serial.println(isUpperCase(\'A\'));'), '1');
    assert.equal(corre("Serial.println(isLowerCase('a')); Serial.println(isAlphaNumeric('!'));"), '0');
    assert.equal(corre('float f = PI; Serial.println(f, 2);'), '3.14');
    assert.equal(corre('float f = HALF_PI; Serial.println(f, 2);'), '1.57');
    assert.equal(corre('float f = TWO_PI; Serial.println(f, 2);'), '6.28');
    assert.equal(corre('float f = DEG_TO_RAD; Serial.println(f, 5);'), '0.01745');
    assert.equal(corre('float f = RAD_TO_DEG; Serial.println(f, 2);'), '57.30');
  });

  await test('lo que una función del núcleo no admite se dice', () => {
    /* Una función que necesita número y recibe una cadena. */
    const e1 = mal('void setup() { int x = sq("a"); }\nvoid loop() { }');
    assert.ok(/números/.test(e1.texto), e1.texto);
    const e2 = mal('void setup() { int x = sqrt("a"); }\nvoid loop() { }');
    assert.ok(/número/.test(e2.texto), e2.texto);
    /* Un número de argumentos que no es: dos casos, el fijo y el que lleva
       un mínimo. */
    const e3 = mal('void setup() { int x = abs(1, 2); }\nvoid loop() { }');
    assert.ok(/argumento/.test(e3.texto), e3.texto);
    const e4 = mal('void setup() { Serial.begin(9600); Serial.print(); }\nvoid loop() { }');
    assert.ok(/argumento/.test(e4.texto), e4.texto);
    const e5 = mal('void setup() { Serial.begin(9600); Serial.print(1, 2, 3); }\nvoid loop() { }');
    assert.ok(/argumento/.test(e5.texto), e5.texto);
    /* Un nombre que no existe no es una función ni un valor: se dice que no
       está declarado. */
    const e6 = mal('void setup() { Serial.begin(9600); Serial.print(inventada); }\nvoid loop() { }');
    assert.ok(/declarado/.test(e6.texto), e6.texto);
    /* Un nombre de función que se imprime tampoco vale. */
    const e6b = mal('void f() { }\nvoid setup() { Serial.begin(9600); Serial.print(f); }\nvoid loop() { }');
    assert.ok(/imprimir|función/.test(e6b.texto), e6b.texto);
    /* Una constante usada como función. */
    const e7 = mal('void setup() { int x = HIGH(); }\nvoid loop() { }');
    assert.ok(/declarado|no está/.test(e7.texto), e7.texto);
    /* Y `Serial` con un método que no tiene. */
    const e8 = mal('void setup() { Serial.inventado(); }\nvoid loop() { }');
    assert.ok(/inventado/.test(e8.texto), e8.texto);
  });

  await test('bitSet, bitClear y bitWrite modifican su variable, no una copia', () => {
    assert.equal(corre('byte v = 0; bitSet(v, 3); Serial.println(v);'), '8');
    assert.equal(corre('byte v = 0xFF; bitClear(v, 0); Serial.println(v);'), '254');
    assert.equal(corre('byte v = 0; bitWrite(v, 2, 1); Serial.println(v);'), '4');
    assert.equal(corre('byte v = 0xFF; bitWrite(v, 2, 0); Serial.println(v);'), '251');
    /* Con un array, la modificación va al elemento. */
    assert.equal(corre('byte v[2] = {0,0}; bitSet(v[1], 1); Serial.println(v[1]);'), '2');
    /* Y lo que no es una variable entera se dice. */
    const e1 = mal('void setup() { float f = 1.0; bitSet(f, 3); }\nvoid loop() { }');
    assert.ok(/entera/.test(e1.texto), e1.texto);
    /* Un literal como destino tampoco es una variable. */
    const e2 = mal('void setup() { byte v = 1; bitSet(v + 1, 3); }\nvoid loop() { }');
    assert.ok(/variable/.test(e2.texto), e2.texto);
  });

  await test('attachInterrupt quiere una función sin parámetros', () => {
    const e1 = mal('void setup() { attachInterrupt(0, 5, RISING); }\nvoid loop() { }');
    assert.ok(/función/.test(e1.texto), e1.texto);
    const e2 = mal('void f(int x) { }\nvoid setup() { attachInterrupt(0, f, RISING); }\nvoid loop() { }');
    assert.ok(/parámetros/.test(e2.texto), e2.texto);
    /* Y una interrupción no se puede declarar con el nombre de una
       constante del núcleo. */
    bien('void isr() { }\nvoid setup() { attachInterrupt(0, isr, RISING); }\nvoid loop() { }');
  });

  await test('un índice fuera del array se dice con su línea, y con la longitud si es abierta', () => {
    /* El índice fuera de rango NO se rechaza al compilar: el compilador no
       compara el literal con la talla declarada, y hace bien en no hacerlo,
       porque el índice casi siempre es una variable. Se dice al correr, con
       el índice y con el tamaño, que es lo que el alumno necesita para
       arreglarlo. Se comprueban los dos casos, con talla escrita y abierta. */
    const cf = bien('void setup() {\n  int v[2] = {1,2};\n  Serial.println(v[5]);\n}\nvoid loop() { }');
    const mf = createMcu(cf, { serial: () => {} });
    mf.reset(); mf.run(20);
    assert.equal(mf.state, 'error', 'el índice 5 de un array de 2 no dio error');
    assert.equal(mf.error.msg, 'índice 5 fuera del array (tamaño 2)');
    assert.equal(mf.error.line, 3, 'el error no apunta a la línea del índice');
    /* Con la primera dimensión abierta, la longitud sólo se sabe al correr:
       el índice 9 de un array de dos sigue siendo un error, y el mensaje lo
       dice con el número. Se compila y se ejecuta de verdad. */
    const c = bien('int v[] = {1,2};\nvoid setup() { Serial.begin(9600); Serial.println(v[9]); }\nvoid loop() { }');
    const m = createMcu(c, { serial: () => {}, read: () => 0 });
    m.reset(); m.run(20);
    assert.equal(m.state, 'error', 'el índice 9 de un array de 2 no dio error');
    assert.ok(/9/.test(JSON.stringify(m.error)), 'el error no dice el índice: ' + JSON.stringify(m.error));
    /* Un float como índice. */
    const e3 = mal('void setup() { int v[2]; int x = v[1.5]; }\nvoid loop() { }');
    assert.ok(/entero/.test(e3.texto), e3.texto);
    /* Demasiados índices para el array, y que la cosa no sea un array. */
    const e4 = mal('void setup() { int v[2]; int x = v[0][0]; }\nvoid loop() { }');
    assert.ok(/índices/.test(e4.texto), e4.texto);
    const e5 = mal('void setup() { int v = 1; int x = v[0]; }\nvoid loop() { }');
    assert.ok(/array/.test(e5.texto), e5.texto);
    /* Un String sí se puede indexar, y da el carácter. */
    /* Indexar un String y un `char *` da un `char`, y un `char` impreso es
       la letra, no su número: para ver el 65 hay que sumar 0, que es lo que
       hace la prueba del léxico. */
    assert.equal(corre('String s = "A"; Serial.println(s[0]);'), 'A');
    assert.equal(corre('char *p = "A"; Serial.println(p[0]);'), 'A');
    assert.equal(corre('String s = "A"; Serial.println(s[0] + 0);'), '65');
  });

  await test('un const no se modifica, y un valor temporal tampoco', () => {
    const e1 = mal('const int K = 1;\nvoid setup() { K = 2; }\nvoid loop() { }');
    assert.ok(/const/.test(e1.texto), e1.texto);
    const e2 = mal('void setup() { 1 = 2; }\nvoid loop() { }');
    assert.ok(/variable/.test(e2.texto), e2.texto);
    /* Ni se incrementa. */
    const e3 = mal('const int K = 1;\nvoid setup() { K++; }\nvoid loop() { }');
    assert.ok(/const/.test(e3.texto), e3.texto);
    /* Un char no se incrementa como número. */
    const e4 = mal('void setup() { String s = "a"; s++; }\nvoid loop() { }');
    assert.ok(/String|\+\+/.test(e4.texto), e4.texto);
  });

  await test('los operadores compuestos convierten al tipo de la izquierda', () => {
    assert.equal(corre('byte b = 250; b += 10; Serial.println(b);'), '4');
    assert.equal(corre('int i = 7; i %= 4; Serial.println(i);'), '3');
    assert.equal(corre('int i = 1; i <<= 4; Serial.println(i);'), '16');
    assert.equal(corre('int i = 5; i &= 3; Serial.println(i);'), '1');
    assert.equal(corre('int i = 5; i |= 2; Serial.println(i);'), '7');
    assert.equal(corre('int i = 5; i ^= 1; Serial.println(i);'), '4');
    assert.equal(corre('long i = 10; i -= 3; Serial.println(i);'), '7');
    assert.equal(corre('int i = 3; i *= 4; Serial.println(i);'), '12');
    assert.equal(corre('int i = 9; i /= 2; Serial.println(i);'), '4');
    /* Pre y post: los dos dejan la variable en 2; lo que cambia es lo que dan
       como valor. `print(++i)` suma antes y ya imprime el 2, y el `println`
       siguiente imprime otro 2 sin separador: `22`. `corre` devuelve la
       ÚLTIMA línea impresa, así que ese caso se lee entero abajo con un
       flujo propio. */
    assert.equal(corre('int i = 1; Serial.print(++i); Serial.println(i);'), '22');
    assert.equal(corre('int i = 1; Serial.println(i++);'), '1');
    assert.equal(corre('int i = 3; Serial.println(i--);'), '3');
    /* Con un separador explícito se ve el valor que da el post: `1` antes de
       sumar y `2` al imprimir después. Es la prueba de que `i++` devuelve el
       valor viejo y `++i` el nuevo. */
    assert.equal(corre('int i = 1; Serial.print(i++); Serial.print(" "); Serial.println(i);'), '1 2');
    assert.equal(corre('int i = 1; Serial.println(--i);'), '0');
  });

  await test('el operador coma y el condicional, en su sitio', () => {
    assert.equal(corre('int a = 0; a = (1, 2); Serial.println(a);'), '2');
    assert.equal(corre('int a = 1, b = 2; Serial.println(a < b ? a : b);'), '1');
    /* Un condicional de dos tipos numéricos se promociona al común. */
    assert.equal(corre('int a = 1; float f = a > 0 ? 1 : 2.5; Serial.println(f, 2);'), '1.00');
    /* Y uno con una función void dentro no vale como condición. */
    const e = mal('void f() { }\nvoid setup() { int x = f() ? 1 : 2; }\nvoid loop() { }');
    assert.ok(/void/.test(e.texto), e.texto);
  });

  /* ---------- 8 · las bibliotecas: lo que se dice cuando se usan mal ---------- */
  await test('Servo: aridad, métodos y declaración', () => {
    const e1 = mal('#include <Servo.h>\nServo s;\nvoid setup() { s.attach(); }\nvoid loop() { }');
    assert.ok(/argumento/.test(e1.texto), e1.texto);
    const e2 = mal('#include <Servo.h>\nServo s;\nvoid setup() { s.inventado(); }\nvoid loop() { }');
    assert.ok(/inventado/.test(e2.texto), e2.texto);
    const e3 = mal('#include <Servo.h>\nServo s[2];\nvoid setup() { }\nvoid loop() { }');
    assert.ok(/array/.test(e3.texto), e3.texto);
    const e4 = mal('#include <Servo.h>\nServo s = 3;\nvoid setup() { }\nvoid loop() { }');
    assert.ok(/attach|valor/.test(e4.texto), e4.texto);
    /* Con todos sus métodos compila, y `read()` da int. */
    bien('#include <Servo.h>\nServo s;\nint a;\nvoid setup() { s.attach(9); s.write(90); s.writeMicroseconds(1500); a = s.read(); s.detach(); }\nvoid loop() { }');
  });

  await test('DHT: aridad, métodos y el constructor de dos argumentos', () => {
    const e1 = mal('#include <DHT.h>\nDHT d(2);\nvoid setup() { }\nvoid loop() { }');
    assert.ok(/pata/.test(e1.texto), e1.texto);
    const e2 = mal('#include <DHT.h>\nDHT d(2, DHT11);\nvoid setup() { d.inventado(); }\nvoid loop() { }');
    assert.ok(/inventado/.test(e2.texto), e2.texto);
    const e3 = mal('#include <DHT.h>\nDHT d(2, DHT11);\nvoid setup() { d.begin(1); }\nvoid loop() { }');
    assert.ok(/argumento/.test(e3.texto), e3.texto);
    const e4 = mal('#include <DHT.h>\nDHT d[2];\nvoid setup() { }\nvoid loop() { }');
    assert.ok(/array/.test(e4.texto), e4.texto);
    /* Un DHT local también se crea al correr, no en `$init()`. */
    bien('#include <DHT.h>\nvoid setup() { DHT d(2, DHT11); d.begin(); }\nvoid loop() { }');
  });

  await test('LiquidCrystal_I2C: aridad de cada método y un LCD sin dirección', () => {
    const e1 = mal('#include <LiquidCrystal_I2C.h>\nLiquidCrystal_I2C l(0x27);\nvoid setup() { }\nvoid loop() { }');
    assert.ok(/dirección|tamaño/.test(e1.texto), e1.texto);
    const e2 = mal('#include <LiquidCrystal_I2C.h>\nLiquidCrystal_I2C l(0x27, 16, 2);\nvoid setup() { l.inventado(); }\nvoid loop() { }');
    assert.ok(/inventado/.test(e2.texto), e2.texto);
    const e3 = mal('#include <LiquidCrystal_I2C.h>\nLiquidCrystal_I2C l(0x27, 16, 2);\nvoid setup() { l.setCursor(0); }\nvoid loop() { }');
    assert.ok(/argumento/.test(e3.texto), e3.texto);
    const e4 = mal('#include <LiquidCrystal_I2C.h>\nLiquidCrystal_I2C l(0x27, 16, 2);\nvoid setup() { l.print(); }\nvoid loop() { }');
    assert.ok(/argumento/.test(e4.texto), e4.texto);
    const e5 = mal('#include <LiquidCrystal_I2C.h>\nLiquidCrystal_I2C l(0x27, 16, 2);\nvoid setup() { l.write(); }\nvoid loop() { }');
    assert.ok(/argumento/.test(e5.texto), e5.texto);
    const e6 = mal('#include <LiquidCrystal_I2C.h>\nLiquidCrystal_I2C l(0x27, 16, 2);\nvoid setup() { int v[2]; l.print(v); }\nvoid loop() { }');
    assert.ok(/imprimir/.test(e6.texto), e6.texto);
    const e7 = mal('#include <LiquidCrystal_I2C.h>\nLiquidCrystal_I2C l[2];\nvoid setup() { }\nvoid loop() { }');
    assert.ok(/array/.test(e7.texto), e7.texto);
    /* `println()` sin argumentos sí vale: baja de línea. */
    bien('#include <LiquidCrystal_I2C.h>\nLiquidCrystal_I2C l(0x27, 16, 2);\nvoid setup() { l.println(); }\nvoid loop() { }');
    /* Un LCD local también se crea al correr. */
    bien('#include <LiquidCrystal_I2C.h>\nvoid setup() { LiquidCrystal_I2C l(0x27, 16, 2); l.init(); }\nvoid loop() { }');
  });

  await test('Adafruit_NeoPixel: aridad, las dos formas de pintar y los píxeles', () => {
    const e1 = mal('#include <Adafruit_NeoPixel.h>\nAdafruit_NeoPixel t(6);\nvoid setup() { }\nvoid loop() { }');
    assert.ok(/píxeles|pata/.test(e1.texto), e1.texto);
    const e2 = mal('#include <Adafruit_NeoPixel.h>\nAdafruit_NeoPixel t(8, 6);\nvoid setup() { t.setPixelColor(0); }\nvoid loop() { }');
    assert.ok(/argumentos/.test(e2.texto), e2.texto);
    const e3 = mal('#include <Adafruit_NeoPixel.h>\nAdafruit_NeoPixel t(8, 6);\nvoid setup() { t.fill(); }\nvoid loop() { }');
    assert.ok(/argumentos/.test(e3.texto), e3.texto);
    const e4 = mal('#include <Adafruit_NeoPixel.h>\nAdafruit_NeoPixel t(8, 6);\nvoid setup() { t.inventado(); }\nvoid loop() { }');
    assert.ok(/inventado/.test(e4.texto), e4.texto);
    const e5 = mal('#include <Adafruit_NeoPixel.h>\nAdafruit_NeoPixel t(8, 6);\nvoid setup() { t.show(1); }\nvoid loop() { }');
    assert.ok(/argumento/.test(e5.texto), e5.texto);
    const e6 = mal('#include <Adafruit_NeoPixel.h>\nAdafruit_NeoPixel t[2];\nvoid setup() { }\nvoid loop() { }');
    assert.ok(/array/.test(e6.texto), e6.texto);
    /* `fill` con tres argumentos, y una tira local. */
    bien('#include <Adafruit_NeoPixel.h>\nAdafruit_NeoPixel t(8, 6);\nvoid setup() { t.fill(0, 1, 4); t.setPixelColor(1, 1, 2, 3); }\nvoid loop() { }');
    bien('#include <Adafruit_NeoPixel.h>\nvoid setup() { Adafruit_NeoPixel t(8, 6); t.begin(); t.show(); }\nvoid loop() { }');
  });

  await test('sin setup o sin loop no hay programa', () => {
    const e1 = mal('void loop() { }');
    assert.ok(/setup/.test(e1.texto), e1.texto);
    const e2 = mal('void setup() { }');
    assert.ok(/loop/.test(e2.texto), e2.texto);
    /* Un prototipo suelto no cuenta como definición. */
    const e3 = mal('void setup();\nvoid loop() { }');
    assert.ok(/setup/.test(e3.texto), e3.texto);
  });

  /* ---------- 9 · la lista pública y las placas ---------- */
  await test('supportedApi() dice lo que el compilador sabe, y las constantes son las del Uno', () => {
    const api = supportedApi();
    assert.ok(api.functions.includes('pinMode'), 'la lista no trae pinMode');
    assert.ok(api.functions.includes('Serial.println'), 'la lista no trae Serial.println');
    assert.ok(api.libraries.includes('Servo.h'), 'la lista no trae Servo.h');
    assert.equal(CONSTANTS.HIGH, 1);
    assert.equal(CONSTANTS.A0, 14, 'A0 tiene que ser la 14 en el Uno');
    assert.equal(CONSTANTS.LED_BUILTIN, 13);
  });

  await test('en otra placa, las constantes del Uno se cambian por las suyas', () => {
    /* En el ESP32 no hay A0: la constante del Uno no puede sobrevivir. */
    const r = compile('void setup() { int p = 2; }\nvoid loop() { }', { board: 'esp32' });
    assert.ok(r.ok, JSON.stringify(r.errors));
    assert.equal(r.board, 'esp32');
    /* Y las del Uno vuelven puestas cuando termina: el siguiente sketch
       compila igual. */
    const r2 = compile('void setup() { int v = analogRead(A0); (void)v; }\nvoid loop() { }', { board: 'uno' });
    assert.ok(r2.ok, JSON.stringify(r2.errors));
  });

  await test('el modo `debug` mete la línea en el código que sale', () => {
    /* Con `debug`, cada sentencia avisa de su línea antes de correr, que es
       lo que el depurador necesita para pararse en ella. */
    const r = bien(sketch('int a = 1; a = 2;'), { debug: true });
    assert.ok(/\$ln\(1\)/.test(r.js), 'el código generado no avisa de la línea');
    /* Y sin él no: el sketch normal no paga el aviso. */
    const r2 = bien(sketch('int a = 1; a = 2;'));
    assert.ok(!/\$ln\(1\)/.test(r2.js), 'sin debug también avisa de la línea');
  });

  await test('las funciones del sketch salen en la lista, con su nombre', () => {
    const r = bien('int sumar(int a, int b) { return a + b; }\nvoid setup() { }\nvoid loop() { }');
    assert.ok(r.functions.includes('sumar'), 'la función no está en la lista: ' + r.functions.join(','));
    assert.ok(r.functions.includes('setup') && r.functions.includes('loop'));
  });

  await test('los nombres raros de C salen bien en JavaScript', () => {
    /* `class`, `new` y `delete` son palabras de JavaScript y nombres válidos
       de C. El generador les pone de prefijo `v_`, así que el código sale
       válido y el sketch hace lo que dice. */
    assert.equal(corre('int class = 1; Serial.println(class);'), '1');
    assert.equal(corre('int new = 2; int delete_ = 3; Serial.println(new + delete_);'), '5');
    /* `arguments` y `eval` sí chocan de verdad dentro de una función: el
       generador les ata un `_` detrás. */
    const r = bien('void setup() { int arguments = 1; int eval = 2; Serial.println(arguments + eval); }\nvoid loop() { }');
    assert.ok(/v_arguments_/.test(r.js), 'no escapó «arguments»: ' + r.js.split('\n').filter(l => l.includes('arguments')).join(' | '));
    assert.ok(/v_eval_/.test(r.js), 'no escapó «eval»');
  });

  /* ---------- 10 · las ramas que quedaron y lo que las pisa ---------- */
  /* Medido con V8 sobre esta misma suite: después de las nueve secciones
     quedaban 166 líneas de `compiler.js` sin ejecutar. Están agrupadas por
     la rama que las activa y se pisan de una en una, sin inventar nada que
     el compilador no haga ya. */

  await test('lo que hace el preprocesador con una macro de varios argumentos y su nombre una vez', () => {
    /* Una macro con dos argumentos se reparte por nombre, y el nombre escrito
       dos veces en el cuerpo sale dos veces con el valor de la llamada: es lo
       que hace que `CUAD(1 + 2)` valga 9 y no 5, que es la trampa clásica.
       Una macro que llame a otra NO se expande —`DOBLE(DOBLE(x))` deja un
       nombre sin declarar—, y esto se deja escrito como lo que es, no como lo
       que uno esperaría. */
    assert.equal(corre_global('#define SUMA(a, b) ((a) + (b))\nvoid setup() { Serial.begin(9600); Serial.println(SUMA(4, 5)); }\nvoid loop() { }'), '9');
    assert.equal(corre_global('#define CUAD(x) ((x) * (x))\nvoid setup() { Serial.begin(9600); Serial.println(CUAD(1 + 2)); }\nvoid loop() { }'), '9');
    /* Dos llamadas seguidas no se contaminan. */
    assert.equal(corre_global('#define D(x) (x + 1)\nvoid setup() { Serial.begin(9600); Serial.println(D(1)); Serial.println(D(5)); }\nvoid loop() { }'), '6');
    const anidada = mal('#define DOBLE(x) ((x) * 2)\n#define CUATRO(x) DOBLE(DOBLE(x))\nvoid setup() { Serial.println(CUATRO(3)); }\nvoid loop() { }');
    assert.ok(/DOBLE/.test(anidada.texto), 'la macro anidada hizo algo distinto: ' + anidada.texto);
  });

  await test('una cadena partida con «\\» de línea no se junta, y un comentario acaba donde debe', () => {
    /* Medido: la barra al final de una línea **dentro de una cadena** no une
       las dos líneas —en C el preprocesador sí lo hace—; aquí el texto sale
       con la barra y el salto dentro. Se deja escrito tal como es, que es lo
       que el alumno va a ver en el monitor serie si lo escribe así.
       La continuación con `\` sí funciona en una **directiva**, y eso se
       prueba en la sección del preprocesador. */
    assert.equal(corre('Serial.println("a\\\nb");'), 'a\\\nb');
    /* Un comentario de línea que acaba antes del salto no se come lo de
       detrás. */
    assert.equal(corre('int a = 1; // uno\nSerial.println(a + 1);'), '2');
    /* Y una cadena sin cerrar se dice, en vez de tragarse el resto. */
    const e = mal('void setup() { Serial.println("sin cerrar); }\nvoid loop() { }');
    assert.ok(/cadena/.test(e.texto), e.texto);
    /* Como un carácter sin cerrar. */
    const e2 = mal("void setup() { char c = 'x; }\nvoid loop() { }");
    assert.ok(/carácter/.test(e2.texto), e2.texto);
  });

  await test('las palabras sueltas del tipo: signed, unsigned y un calificador que se ignora', () => {
    /* `signed` y `unsigned` sin nombre de tipo dejan el `int` de por medio, y
       `volatile` se acepta y no cambia el tipo. */
    assert.equal(corre('signed a = -1; Serial.println(a);'), '-1');
    assert.equal(corre('unsigned b = 0; b--; Serial.println(b);'), '65535');
    assert.equal(corre('volatile int v = 7; Serial.println(v);'), '7');
    assert.equal(corre('unsigned long u = 4294967295UL; Serial.println(u);'), '4294967295');
  });

  await test('los operadores que se calculan antes de correr, y el cast dentro de un tamaño', () => {
    /* `constEval` tiene que saber hacer las comparaciones, los dos
       conectores y el `sizeof`, o un tamaño de array con eso dentro no
       compila. */
    assert.equal(corre_global('const int N = (2 < 3) && (4 >= 4);\nvoid setup() { Serial.begin(9600); int v[N]; Serial.println(sizeof(v)); }\nvoid loop() { }'), '2');
    assert.equal(corre_global('const int N = sizeof(long);\nvoid setup() { Serial.begin(9600); int v[N]; Serial.println(sizeof(v)); }\nvoid loop() { }'), '8');
    /* `sizeof` de un array, que multiplica las dimensiones. */
    assert.equal(corre_global('int m[2][3];\nconst int N = sizeof(m);\nvoid setup() { Serial.begin(9600); Serial.println(N); }\nvoid loop() { }'), '12');
    /* Un cast dentro de un tamaño. */
    assert.equal(corre_global('const int N = (int)2.0;\nvoid setup() { Serial.begin(9600); int v[N]; Serial.println(sizeof(v)); }\nvoid loop() { }'), '4');
  });

  await test('una función que se declara con otros parámetros, y una que no devuelve punteros', () => {
    /* El prototipo con un número de parámetros y la definición con otro: se
       dice, porque el sketch de Arduino se escribe con prototipos delante. */
    const e = mal('int f(int a);\nint f(int a, int b) { return a; }\nvoid setup() { }\nvoid loop() { }');
    assert.ok(/parámetros/.test(e.texto), e.texto);
    /* Devolver un puntero no está admitido, y se dice al declarar. */
    const e2 = mal('int *f() { return 0; }\nvoid setup() { }\nvoid loop() { }');
    assert.ok(/puntero/.test(e2.texto), e2.texto);
  });

  await test('el bucle while, el break y el continue dentro y fuera', () => {
    assert.equal(corre('int i = 0; while (i < 3) i++; Serial.println(i);'), '3');
    /* `continue` dentro de un bucle pasa a la vuelta siguiente. */
    assert.equal(corre('int s = 0; for (int i = 0; i < 5; i++) { if (i == 2) continue; s += i; } Serial.println(s);'), '8');
    /* Fuera de un bucle no vale, y se dice. */
    const e = mal('void setup() { continue; }\nvoid loop() { }');
    assert.ok(/bucle/.test(e.texto), e.texto);
    /* `break` fuera de un bucle o de un switch tampoco. */
    const e2 = mal('void setup() { break; }\nvoid loop() { }');
    assert.ok(/break|bucle|switch/i.test(e2.texto), e2.texto);
  });

  await test('el ternario con float, el sizeof de un tipo, y un String que no vale de condición', () => {
    assert.equal(corre('int a = 1; Serial.println(a ? 7 : 8);'), '7');
    assert.equal(corre('float f = 1.5; Serial.println(f ? 1 : 2);'), '1');
    assert.equal(corre('Serial.println(sizeof(int)); Serial.println(sizeof(float));'), '4');
    /* Un String no es una condición: preguntar por «si hay texto» no tiene
       una respuesta que el sketch espere, así que se dice en vez de
       inventarse una. */
    const e = mal('void setup() { String s = "x"; int x = s ? 1 : 2; }\nvoid loop() { }');
    assert.ok(/condición/.test(e.texto), e.texto);
  });

  await test('lo que no se puede negar, ni completar, ni comparar', () => {
    /* `!` sobre una función void: no da valor que negar. */
    const e = mal('void f() { }\nvoid setup() { int x = !f(); }\nvoid loop() { }');
    assert.ok(/void|valor/.test(e.texto), e.texto);
    /* `!` sobre un String sí compila: un String existe, y negarlo es falso.
       Se deja escrito porque es lo que hace, y lo que cuenta es que el
       compilador no se invente un error donde no lo hay. */
    bien('void setup() { String s = "a"; int x = !s; }\nvoid loop() { }');
    /* `~` sobre float. */
    const e3 = mal('void setup() { float f = 1.0; int x = ~f; }\nvoid loop() { }');
    assert.ok(/float/.test(e3.texto), e3.texto);
    /* Comparar String con `<` sí, y con `&` no. */
    assert.equal(corre('String a = "a"; String b = "b"; Serial.println(a < b);'), '1');
    assert.equal(corre('String a = "a"; Serial.println(a == "a");'), '1');
    const e4 = mal('void setup() { String a = "a"; String b = "b"; int x = a & b; }\nvoid loop() { }');
    assert.ok(/String/.test(e4.texto), e4.texto);
  });

  await test('un atributo de un objeto sin llamada, y una llamada a algo que no existe', () => {
    /* `s.length` sin paréntesis no es nada: el punto sólo vale para llamar. */
    const e = mal('void setup() { String s = "a"; int n = s.length; }\nvoid loop() { }');
    assert.ok(/sólo se admite en llamadas|llamadas/.test(e.texto), e.texto);
    /* Una función que no existe se dice, en vez de generar código que
       revienta al correr. */
    const e2 = mal('void setup() { noExiste(1); }\nvoid loop() { }');
    assert.ok(/noExiste|no está|desconocid/i.test(e2.texto), e2.texto);
  });

  await test('un método de biblioteca que pide un número de argumentos, y una variable String', () => {
    /* `lcd.write` quiere un argumento, no dos. */
    const e = mal('LiquidCrystal_I2C lcd(0x27, 16, 2);\nvoid setup() { lcd.write(1, 2); }\nvoid loop() { }');
    assert.ok(/argumento/.test(e.texto), e.texto);
    /* `Color` del NeoPixel quiere tres: rojo, verde y azul. */
    const e2 = mal('Adafruit_NeoPixel tira(1, 2, NEO_GRB + NEO_KHZ800);\nvoid setup() { tira.Color(1, 2); }\nvoid loop() { }');
    assert.ok(/argumento/.test(e2.texto), e2.texto);
    /* Y un método de String que necesita una variable, con un temporal, se
       dice: no hay dónde escribir el resultado. */
    const e3 = mal('void setup() { String("a").toUpperCase(); }\nvoid loop() { }');
    assert.ok(/variable String|String/.test(e3.texto), e3.texto);
    /* `substring` con dos argumentos y con uno. */
    assert.equal(corre('String s = "hola"; Serial.println(s.substring(1, 3));'), 'ol');
    assert.equal(corre('String s = "hola"; Serial.println(s.substring(2));'), 'la');
  });

  await test('una función propia que recibe un array, y un parámetro con la talla vacía', () => {
    /* Un array como parámetro se pasa tal cual, y dentro se puede leer. */
    assert.equal(corre_global('int suma(int v[], int n) { int s = 0; for (int i = 0; i < n; i++) s += v[i]; return s; }\nint datos[3] = {1,2,3};\nvoid setup() { Serial.begin(9600); Serial.println(suma(datos, 3)); }\nvoid loop() { }'), '6');
    /* Pasar algo que no es un array donde se espera uno se dice. */
    const e = mal('void f(int v[]) { }\nvoid setup() { int x = 1; f(x); }\nvoid loop() { }');
    assert.ok(/array/.test(e.texto), e.texto);
    /* Y pasar una cadena literal donde se espera un `char[]` tampoco: el
       compilador pide un array de verdad, no un texto. Se deja medido. */
    const e1 = mal('int largo(char s[]) { int n = 0; while (s[n]) n++; return n; }\nvoid setup() { Serial.println(largo("hola")); }\nvoid loop() { }');
    assert.ok(/array/.test(e1.texto), e1.texto);
    /* Pero con un `char v[]` de verdad sí, y cuenta bien. */
    assert.equal(corre_global('int largo(char s[]) { int n = 0; while (s[n]) n++; return n; }\nchar saludo[] = "hola";\nvoid setup() { Serial.begin(9600); Serial.println(largo(saludo)); }\nvoid loop() { }'), '4');
    /* Una talla vacía en la primera dimensión vale; en la segunda no. */
    const e2 = mal('void f(int v[][]) { }\nvoid setup() { }\nvoid loop() { }');
    assert.ok(/dimensión|vacía/.test(e2.texto), e2.texto);
  });

  await test('Serial.write de un byte, de un array y de una cadena', () => {
    /* `Serial.write` no formatea: manda el byte, el array entero o la
       cadena tal cual. Se comprueba por lo que llega al puerto. */
    const bytes = (cuerpo) => {
      const c = bien(sketch('Serial.begin(9600); ' + cuerpo));
      let out = '';
      const m = createMcu(c, { serial: s => { out += s; }, read: () => 0 });
      m.reset(); m.run(30);
      return out;
    };
    assert.equal(bytes('Serial.write(65);'), 'A');
    const arr = bytes('char v[] = "hola"; Serial.write(v);');
    assert.ok(arr.includes('hola'), 'el array no salió entero: ' + JSON.stringify(arr));
    const cad = bytes('Serial.write("hola");');
    assert.ok(cad.includes('hola'), 'la cadena no salió: ' + JSON.stringify(cad));
  });

  await test('Serial.print pide un argumento, y el número sale en su base', () => {
    /* `Serial.print()` sin nada no vale, y el mensaje dice cuántos quiere:
       es mejor que generar una llamada con un hueco. */
    const e = mal(sketch('Serial.print();'));
    assert.ok(/argumento/.test(e.texto), e.texto);
    /* La base se elige con el segundo argumento, y un número en hexadecimal
       con letras mayúsculas. */
    assert.equal(corre('Serial.println(255, HEX);'), 'FF');
    assert.equal(corre('Serial.println(255, BIN);'), '11111111');
    assert.equal(corre('Serial.println(255, OCT);'), '377');
  });

  await test('una biblioteca que el simulador no tiene se nombra, no se culpa al alumno', () => {
    /* `#include <Wire.h>` y luego `Wire.begin()`: el error de verdad no es
       «se esperaba una declaración», es que esa biblioteca no está. Lo que
       se prueba es que el mensaje nombra la biblioteca y el nombre que viene
       de ella, que es lo que hay que decirle a quien empieza. */
    const e = mal('#include <Wire.h>\nvoid setup() { Wire.begin(); }\nvoid loop() { }');
    assert.ok(/biblioteca/.test(e.texto), e.texto);
    assert.ok(e.texto.includes('Wire'), e.texto);
    assert.ok(/simulador/.test(e.texto), e.texto);
    /* Una biblioteca que sí está no da ese error: se compila. */
    bien('#include <Servo.h>\nServo s;\nvoid setup() { }\nvoid loop() { }');
    /* Y una ruta con carpeta se reconoce por la última parte del nombre. */
    bien('#include <util/delay.h>\nvoid setup() { delay(1); }\nvoid loop() { }');
  });

  await test('un puntero no entra en el simulador, y se dice al coger una dirección', () => {
    /* Ni declarándolo, ni con `&`, ni con `*`: el simulador no tiene memoria
       que direccionar, así que se dice en el sitio en vez de generar código
       que devuelve basura. Se prueban las tres formas, que dan el mismo
       mensaje. */
    for (const cuerpo of [
      'int a = 1; int *p = &a;',
      'int a = 1; int b = *&a;',
      'int a = 1; int *p; p = &a;',
    ]) {
      const e = mal(`void setup() { ${cuerpo} }\nvoid loop() { }`);
      assert.ok(/puntero/.test(e.texto), cuerpo + ' → ' + e.texto);
    }
  });

  await test('un struct no se admite, y lo dice con la palabra', () => {
    /* `struct` se reconoce y se rechaza nombrando lo que es: el simulador no
       tiene objetos con memoria propia. Es lo mismo que se hace con
       `class`, `union` y `typedef`, y aquí se deja escrito para que quede
       claro que el `->` de después no llega a existir. */
    const e = mal('struct Punto { int x; };\nvoid setup() { }\nvoid loop() { }');
    assert.ok(/struct/.test(e.texto), e.texto);
  });

  await test('el for con la variable declarada fuera, y el String construido con paréntesis', () => {
    /* Un `for` sin declaración dentro: el init es una expresión, no una
       declaración, y el contador vive fuera. */
    assert.equal(corre('int i; for (i = 0; i < 2; i++); Serial.println(i);'), '2');
    /* Un `String` con el constructor entre paréntesis, y sin argumentos. */
    assert.equal(corre('String s("hola"); Serial.println(s);'), 'hola');
    assert.equal(corre('String s; Serial.println(s.length());'), '0');
    /* Dos literales pegados son una sola cadena, como en C. */
    assert.equal(corre('Serial.println("a" "b");'), 'ab');
  });

  await test('el LCD: lo que sabe imprimir, lo que no, y el método que no existe', () => {
    const LCD = 'LiquidCrystal_I2C lcd(0x27, 16, 2);\nvoid sinValor() { }\n';
    const lcd = (cuerpo) => mal(LCD + `void setup() { ${cuerpo} }\nvoid loop() { }`);
    const lcdOk = (cuerpo) => bien(LCD + `void setup() { ${cuerpo} }\nvoid loop() { }`);
    /* Lo que sabe imprimir: número, float, char y un array de char. Lo que
       no —un array de int, o lo que devuelve una función void— se dice, en
       vez de mandar al motor un tipo que no entiende. */
    for (const cuerpo of ['lcd.print(1);', 'lcd.print(1.5);', 'lcd.print("a");', 'char v[] = "a"; lcd.print(v);']) {
      lcdOk(cuerpo);
    }
    for (const cuerpo of ['int v[2]; lcd.print(v);', 'lcd.print(sinValor());']) {
      const e = lcd(cuerpo);
      assert.ok(/print no sabe imprimir/.test(e.texto), cuerpo + ' → ' + e.texto);
    }
    /* La aridad de cada uno. */
    assert.ok(/espera 1–2/.test(lcd('lcd.print();').texto));
    assert.ok(/espera 1–2/.test(lcd('lcd.print(1,2,3);').texto));
    assert.ok(/espera 1 argumento/.test(lcd('lcd.write(1,2);').texto));
    assert.ok(/espera 2 argumento/.test(lcd('lcd.setCursor(1);').texto));
    /* Un método que la librería no tiene se nombra, no se genera una llamada
       a la nada. */
    const e = lcd('lcd.noExiste();');
    assert.ok(/no tiene/.test(e.texto), e.texto);
    /* Los de cero argumentos pasan. */
    for (const cuerpo of ['lcd.clear();', 'lcd.home();', 'lcd.backlight();', 'lcd.display();', 'lcd.noDisplay();']) lcdOk(cuerpo);
  });

  await test('la aridad de cada biblioteca, dicha con el nombre del método', () => {
    /* Se prueban los mensajes de aridad de Servo, DHT, LCD y NeoPixel, y los
       de las funciones del núcleo que llevan un número fijo de argumentos:
       lo que importa no es que salte, es que diga **cuál** y **cuántos**. */
    const aridad = (src, re) => {
      const e = mal(src);
      assert.ok(re.test(e.texto), e.texto);
      return e;
    };
    aridad('Servo s;\nvoid setup() { s.attach(2,3); }\nvoid loop() { }', /«attach» espera 1 argumento/);
    aridad('void setup() { Serial.begin(); }\nvoid loop() { }', /«Serial.begin» espera 1 argumento/);
    aridad('void setup() { String s = String(1,2,3); }\nvoid loop() { }', /admite uno o dos argumentos/);
    /* Un `DHT` que lee temperatura y humedad, y una tira que se pinta de las
       tres formas: con color, con `fill` y volcando el búfer. */
    bien('DHT d(2, DHT11);\nvoid setup() { d.begin(); float h = d.readHumidity(); float t = d.readTemperature(); }\nvoid loop() { }');
    bien('Adafruit_NeoPixel t(1,2,NEO_GRB + NEO_KHZ800);\nvoid setup() { t.begin(); t.setPixelColor(1, 2); t.fill(1,2,3); t.show(); }\nvoid loop() { }');
  });

  await test('constEval: cada operador que se calcula antes de correr, dicho por su resultado', () => {
    /* Todos los operadores del tramo constante, uno por uno, con el valor
       que da el compilador. Se imprimen en vez de mirar el JavaScript
       generado: lo que cuenta es que el número sea el de C. */
    const N = (expr) => {
      const c = bien(`const int N = (${expr});\nvoid setup() { Serial.begin(9600); Serial.println(N); }\nvoid loop() { }`);
      let out = '';
      const m = createMcu(c, { serial: s => { out += s; }, read: () => 0 });
      m.reset(); m.run(30);
      return out.split('\r\n').filter(Boolean).pop();
    };
    const casos = [
      ['1 + 2', '3'], ['5 - 2', '3'], ['2 * 3', '6'],
      /* División entera truncando hacia cero, y el resto. */
      ['7 / 2', '3'], ['-7 / 2', '-3'], ['7 % 2', '1'],
      ['1 << 4', '16'], ['16 >> 2', '4'], ['5 & 3', '1'], ['5 | 2', '7'], ['5 ^ 1', '4'],
      ['3 == 3', '1'], ['3 != 3', '0'],
      ['2 < 3', '1'], ['3 > 2', '1'], ['2 <= 2', '1'], ['3 >= 4', '0'],
      ['1 && 0', '0'], ['1 || 0', '1'],
      ['~5', '-6'], ['-3', '-3'], ['+3', '3'], ['!0', '1'], ['!1', '0'],
      ['1 ? 7 : 8', '7'], ['(int)3.9', '3'],
    ];
    const fallos = [];
    for (const [expr, esperado] of casos) {
      const got = N(expr);
      if (got !== esperado) fallos.push(`${expr} → ${got}, se esperaba ${esperado}`);
    }
    assert.deepEqual(fallos, [], fallos.join('\n         '));
    /* Dividir entre cero al compilar se dice **donde el número hace falta**:
       un tamaño de array o una etiqueta de `case`. Un `const` que vale
       `1 / 0` se acepta y se guarda tal cual, porque el valor se guarda, no
       se pliega. Las dos caras, medidas. */
    const e = mal('void setup() { int v[1 / 0]; }\nvoid loop() { }');
    assert.ok(/división entre cero/.test(e.texto), e.texto);
    const e2 = mal('void setup() { switch (1) { case 1 / 0: break; } }\nvoid loop() { }');
    assert.ok(/división entre cero/.test(e2.texto), e2.texto);
    bien('const int N = (1 / 0);\nvoid setup() { }\nvoid loop() { }');
  });

  await test('el else que sí se toma, y el sizeof de cada tipo y de un array de dos dimensiones', () => {
    /* El `else` sólo se ejecuta si la condición es falsa, y V8 apunta la
       rama, no la instrucción: sin este caso la línea queda huérfana aunque
       la prueba del `if` esté en verde. */
    assert.equal(corre('int a = 0; if (a) a = 1; else a = 2; Serial.println(a);'), '2');
    /* `sizeof` de un tipo vale lo que mide en el ATmega328P, que no es lo que
       mide en un PC: 2 el `int`, 1 el `char`, 4 el `long` y 4 el `float`.
       Sumados, 7; en C de escritorio serían 9 y el sketch reservaría de más. */
    assert.equal(corre('Serial.println(sizeof(int) + sizeof(char) + sizeof(long));'), '7');
    assert.equal(corre('Serial.println(sizeof(float) + sizeof(byte));'), '5');
    assert.equal(corre('int m[2][3]; Serial.println(sizeof(m));'), '12');
    assert.equal(corre('int m[] = {1,2,3}; Serial.println(sizeof(m));'), '6');
    /* Un `case` con un `char` constante se calcula, y el `default` también
       se puede tomar. */
    assert.equal(corre("char c = 'a'; switch (c) { case 'a': Serial.println(1); break; default: Serial.println(0); }"), '1');
    assert.equal(corre("char c = 'z'; switch (c) { case 'a': Serial.println(1); break; default: Serial.println(0); }"), '0');
  });

  await test('el tipo que se deduce de un número, por su sufijo y por lo que vale', () => {
    /* El compilador deduce el tipo del literal como lo hace C: `L` lo hace
       `long` o `ulong` según lo que valga, `U` lo hace `uint` o `ulong`, y
       un hexadecimal sin sufijo es `int` si cabe y `uint`/`long` si no. Se
       comprueba por lo que vale el número, no por el tipo que diga el
       generador: un `long` mal deducido daría un número envuelto. */
    assert.equal(corre('Serial.println(70000L);'), '70000');
    assert.equal(corre('Serial.println(2000000000L);'), '2000000000');
    assert.equal(corre('unsigned int u = 70000U; Serial.println(u);'), '4464');
    assert.equal(corre('Serial.println(0xFFFF); Serial.println(0x1FFFF);'), '131071');
    /* Un número que no cabe en 32 bits se dice: no hay tipo donde ponerlo. */
    const e = mal('void setup() { Serial.println(5000000000UL); }\nvoid loop() { }');
    assert.ok(/no cabe en 32 bits/.test(e.texto), e.texto);
  });

  await test('sizeof de un valor, no sólo de un tipo o de un array', () => {
    /* `sizeof(4)` mide el tipo de la expresión: un `int` del AVR, 2. */
    assert.equal(corre('Serial.println(sizeof(4));'), '2');
    assert.equal(corre('Serial.println(sizeof(4L));'), '4');
  });

  await test('lo que no se puede convertir, ni tomar como valor, ni indexar', () => {
    /* Cada uno dice qué es lo que no vale, y de qué tipo, porque `no se puede
       convertir` a secas no ayuda a arreglarlo. */
    const dice = (src, re) => {
      const e = mal(src);
      assert.ok(re.test(e.texto), e.texto);
    };
    dice('void setup() { String s = "a"; int x = (int)s; }\nvoid loop() { }', /convertir String a int/);
    dice('void setup() { char v[] = "a"; int x = (int)v; }\nvoid loop() { }', /convertir char\[2\] a int/);
    dice('void setup() { int v[2]; float f = (float)v; }\nvoid loop() { }', /convertir int\[2\] a float/);
    /* Una función sin paréntesis no es un valor, y una del núcleo tampoco. */
    dice('int f() { return 1; }\nvoid setup() { int x = f; }\nvoid loop() { }', /nombre de una función no es un valor/);
    dice('void setup() { int x = millis; }\nvoid loop() { }', /falta «\(…\)»/);
    /* Indexar algo que no es un array. */
    dice('void setup() { int x = 1; int y = x[0]; }\nvoid loop() { }', /no es un array/);
    /* `concat` necesita una variable donde escribir. */
    dice('void setup() { String("a").concat("b"); }\nvoid loop() { }', /necesita una variable String/);
    /* Y una función propia con menos argumentos de los que pide. */
    dice('int f(int a) { return a; }\nvoid setup() { f(); }\nvoid loop() { }', /espera 1 argumento/);
    /* Un parámetro array con talla en la segunda dimensión se acepta, y con
       un puntero también: el sketch se compila aunque el simulador no vaya a
       direccionar memoria. Se deja escrito para no confundirlo con un fallo. */
    bien('void f(int v[][2]) { }\nvoid setup() { }\nvoid loop() { }');
    bien('void f(int *p) { }\nvoid setup() { }\nvoid loop() { }');
  });

  console.log('');
  console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });
