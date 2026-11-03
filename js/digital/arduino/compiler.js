/* ============================================================
   Arduino · compilador del sketch
   ------------------------------------------------------------
   Traduce el subconjunto de C++ que se escribe en un sketch de Arduino
   a funciones generadoras de JavaScript. Es el botón «Verificar» del
   IDE: si el sketch tiene un error, se dice en qué línea y por qué,
   como `avr-gcc`, antes de cargar nada en la placa.

   Por qué generadores: `delay()` tiene que poder PARAR el programa sin
   parar la página. Cada función del sketch se vuelve un `function*` y
   cada llamada un `yield*`, así que `delay(500)` cede el turno y la
   placa sigue simulando mientras tanto. La idea es la de una corrutina,
   pero con el reloj del microcontrolador (virtual y determinista) en vez
   del reloj de pared.

   Lo que importa de verdad es la ARITMÉTICA. En un Uno (ATmega328P):

     · `int` es de 16 bits: 32767 + 1 = −32768;
     · `long` es de 32 y `unsigned long` también (millis() da la vuelta);
     · `float` y `double` son el MISMO tipo de 32 bits;
     · `byte`/`char` son de 8 bits y se promueven a `int` al operar;
     · la división entre enteros trunca hacia cero.

   Cada expresión lleva su tipo y cada asignación lo convierte, así que
   un sketch da en el simulador lo mismo que en la placa. Un intérprete
   suelto no lo hace: no comprueba tipos ni aridad.

   No hay punteros, ni estructuras, ni clases propias, ni plantillas:
   se avisa con un error claro en vez de hacer como que funciona.
   ============================================================ */

import { getBoard, BOARDS } from './boards.js';

/* ---------- tipos ---------- */
/* Tipos base. `str` es el de un literal "…" (o `const char*`), `String`
   el de la clase de Arduino; `fn` es el nombre de una función usado como
   valor (attachInterrupt). */
const TYPE_WORDS = {
  void: 'void', bool: 'bool', boolean: 'bool',
  char: 'char', byte: 'uchar', uint8_t: 'uchar', int8_t: 'char',
  int: 'int', short: 'int', int16_t: 'int', word: 'uint', uint16_t: 'uint',
  long: 'long', int32_t: 'long', uint32_t: 'ulong', size_t: 'uint',
  float: 'float', double: 'float', String: 'String', Servo: 'servo', DHT: 'dht',
  LiquidCrystal_I2C: 'lcd', Adafruit_NeoPixel: 'neo'
};
const QUALIFIERS = new Set(['const', 'volatile', 'static', 'unsigned', 'signed', 'PROGMEM', 'inline', 'register', 'extern']);
const INTS = new Set(['bool', 'char', 'uchar', 'int', 'uint', 'long', 'ulong']);
const RANK = { int: 1, uint: 2, long: 3, ulong: 4, float: 5 };
const SIZE = { bool: 1, char: 1, uchar: 1, int: 2, uint: 2, long: 4, ulong: 4, float: 4, String: 6, str: 2 };
const TYPE_NAME = {
  void: 'void', bool: 'bool', char: 'char', uchar: 'byte', int: 'int', uint: 'unsigned int',
  long: 'long', ulong: 'unsigned long', float: 'float', String: 'String', str: 'const char*', fn: 'función',
  servo: 'Servo', dht: 'DHT', lcd: 'LiquidCrystal_I2C', neo: 'Adafruit_NeoPixel'
};

const T = base => ({ base });
const isArr = t => !!(t && t.dims && t.dims.length);
const isNum = t => t && !isArr(t) && (INTS.has(t.base) || t.base === 'float');
const isInt = t => t && !isArr(t) && INTS.has(t.base);
function typeText(t) {
  if (!t) return '?';
  return TYPE_NAME[t.base] + (isArr(t) ? t.dims.map(d => '[' + (d || '') + ']').join('') : '');
}
/* Promoción entera: lo que es más pequeño que `int` opera como `int`. */
function promote(t) {
  if (t.base === 'bool' || t.base === 'char' || t.base === 'uchar') return T('int');
  return T(t.base);
}
function common(a, b) {
  const pa = promote(a), pb = promote(b);
  return RANK[pa.base] >= RANK[pb.base] ? pa : pb;
}

/* Conversión al guardar en una variable de tipo `t`. Los desplazamientos
   de JavaScript truncan hacia cero y se quedan con 32 bits, que es
   justo lo que hace falta para envolver en 8 y 16. */
function conv(t, code, from) {
  if (from && from.base === t.base && !isArr(from)) return code;
  switch (t.base) {
    case 'bool': return `((${code})?1:0)`;
    case 'char': return `((${code})<<24>>24)`;
    case 'uchar': return `((${code})&255)`;
    case 'int': return `((${code})<<16>>16)`;
    case 'uint': return `((${code})&65535)`;
    case 'long': return `((${code})|0)`;
    case 'ulong': return `((${code})>>>0)`;
    case 'float': return `$fr(${code})`;
    case 'String': return from && from.base === 'char' ? `$chr(${code})` : `$str(${code})`;
    default: return code;
  }
}

/* ---------- errores ---------- */
/* El mensaje es una CLAVE con huecos ({a}, {b}…) y sus valores: el IDE
   lo pinta con `t(clave, huecos)`, así que los errores salen en el idioma
   de la página. `message` queda ya rellenado en español para node. */
export const fill = (key, params) => String(key).replace(/\{(\w+)\}/g, (m, k) => (params && params[k] !== undefined ? String(params[k]) : m));
class CompileError extends Error {
  constructor(key, tok, params) {
    super(fill(key, params));
    this.key = key;
    this.params = params || null;
    this.line = tok ? tok.line : 0;
    this.col = tok ? tok.col : 0;
  }
}

const warnOf = (line, key, params) => ({ line, key, params, msg: fill(key, params) });

/* ---------- 1. léxico ---------- */
const PUNCT = ['>>=', '<<=', '...', '->', '++', '--', '<<', '>>', '<=', '>=', '==', '!=', '&&', '||',
  '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '::',
  '{', '}', '(', ')', '[', ']', ';', ',', '.', '?', ':', '+', '-', '*', '/', '%', '&', '|', '^', '!', '~', '<', '>', '=', '#'];

function unescape(s, tok) {
  return s.replace(/\\(x[0-9a-fA-F]{1,2}|[0-7]{1,3}|.)/g, (_, e) => {
    if (e[0] === 'x') return String.fromCharCode(parseInt(e.slice(1), 16));
    if (/^[0-7]/.test(e)) return String.fromCharCode(parseInt(e, 8) & 255);
    const m = { n: '\n', t: '\t', r: '\r', 0: '\0', '\\': '\\', "'": "'", '"': '"', a: '\x07', b: '\b', f: '\f', v: '\v' };
    if (m[e] === undefined) throw new CompileError('secuencia de escape desconocida: \\{a}', tok, { a: e });
    return m[e];
  });
}

export function lex(src) {
  const toks = [];
  let i = 0, line = 1, col = 1, lineStart = true;
  const adv = n => {
    for (let k = 0; k < n; k++) {
      if (src[i] === '\n') { line++; col = 1; lineStart = true; } else col++;
      i++;
    }
  };
  while (i < src.length) {
    const ch = src[i];
    if (ch === '\n') { adv(1); continue; }
    if (/\s/.test(ch)) { adv(1); continue; }
    if (src.startsWith('//', i)) { while (i < src.length && src[i] !== '\n') adv(1); continue; }
    if (src.startsWith('/*', i)) {
      const tok = { line, col };
      const end = src.indexOf('*/', i + 2);
      if (end < 0) throw new CompileError('comentario /* sin cerrar', tok);
      adv(end + 2 - i);
      continue;
    }
    const tok = { line, col };
    /* Directiva: toda la línea lógica (con las continuaciones «\»). */
    if (ch === '#' && lineStart) {
      let text = '';
      while (i < src.length && src[i] !== '\n') {
        if (src[i] === '\\' && src[i + 1] === '\n') { adv(2); text += ' '; continue; }
        if (src.startsWith('//', i)) { while (i < src.length && src[i] !== '\n') adv(1); break; }
        text += src[i]; adv(1);
      }
      toks.push({ ...tok, k: 'dir', v: text.slice(1).trim() });
      continue;
    }
    lineStart = false;
    if (/[A-Za-z_]/.test(ch)) {
      const m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(src.slice(i, i + 64));
      toks.push({ ...tok, k: 'id', v: m[0] });
      adv(m[0].length);
      continue;
    }
    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(src[i + 1]))) {
      const rest = src.slice(i, i + 80);
      let m = /^0[xX][0-9a-fA-F]+[uUlL]*/.exec(rest) || /^0[bB][01]+[uUlL]*/.exec(rest);
      let isFloat = false;
      if (!m) {
        m = /^(\d+\.\d*|\.\d+|\d+)([eE][+-]?\d+)?[fFuUlL]*/.exec(rest);
        isFloat = /[.eE]/.test(m[0].replace(/[fFuUlL]+$/, '')) || /[fF]$/.test(m[0]);
      }
      toks.push({ ...tok, k: 'num', v: m[0], f: isFloat });
      adv(m[0].length);
      continue;
    }
    if (ch === '"') {
      let j = i + 1, s = '';
      while (j < src.length && src[j] !== '"') {
        if (src[j] === '\n') throw new CompileError('cadena sin cerrar', tok);
        if (src[j] === '\\') { s += src[j] + src[j + 1]; j += 2; continue; }
        s += src[j++];
      }
      if (j >= src.length) throw new CompileError('cadena sin cerrar', tok);
      toks.push({ ...tok, k: 'str', v: unescape(s, tok) });
      adv(j + 1 - i);
      continue;
    }
    if (ch === "'") {
      let j = i + 1, s = '';
      while (j < src.length && src[j] !== "'") {
        if (src[j] === '\n') throw new CompileError('carácter sin cerrar', tok);
        if (src[j] === '\\') { s += src[j] + src[j + 1]; j += 2; continue; }
        s += src[j++];
      }
      const v = unescape(s, tok);
      if (v.length !== 1) throw new CompileError("un literal de carácter lleva un solo carácter: '{a}'", tok, { a: s });
      toks.push({ ...tok, k: 'chr', v: v.charCodeAt(0) });
      adv(j + 1 - i);
      continue;
    }
    const p = PUNCT.find(q => src.startsWith(q, i));
    if (!p) throw new CompileError('carácter inesperado «{a}»', tok, { a: ch });
    toks.push({ ...tok, k: 'p', v: p });
    adv(p.length);
  }
  toks.push({ line, col, k: 'eof', v: '' });
  return toks;
}

/* ---------- 2. preprocesador ---------- */
/* Lo que se usa en un sketch: #include (se acepta y se ignora: el núcleo
   de Arduino ya está dentro), #define de objeto y de función, #undef, y
   los condicionales #if 0/1, #ifdef, #ifndef, #else, #endif. */
/* Las que el simulador entiende. `Servo.h` está desde el 29 oct: un `Servo`
   se declara como una variable más y `attach/write/read/detach` van al motor
   (ver `runtime.js`), que es quien sabe a qué pata mira y cuánto gira.
   `DHT.h` desde el mismo día: `begin`, `readTemperature` y `readHumidity`
   preguntan al sensor del montaje, si lo hay. */
const KNOWN_INCLUDES = new Set(['Arduino.h', 'stdint.h', 'stdlib.h', 'math.h', 'string.h', 'avr/pgmspace.h', 'pitches.h', 'SPI.h', 'Servo.h', 'DHT.h', 'DHT_U.h', 'LiquidCrystal_I2C.h',
  'Adafruit_NeoPixel.h']);

function preprocess(toks, warnings) {
  const macros = new Map();
  const out = [];
  const cond = [];              /* pila de { on, done } */
  const active = () => cond.every(c => c.on);

  for (let i = 0; i < toks.length; i++) {
    const tk = toks[i];
    if (tk.k === 'dir') {
      const m = /^(\w+)\s*(.*)$/.exec(tk.v) || ['', '', ''];
      const name = m[1], rest = m[2];
      if (name === 'ifdef' || name === 'ifndef') {
        const def = macros.has(rest.trim());
        cond.push({ on: name === 'ifdef' ? def : !def });
      } else if (name === 'if') {
        const v = rest.trim();
        cond.push({ on: !(v === '0' || v === 'false') });
      } else if (name === 'else') {
        if (!cond.length) throw new CompileError('#else sin #if', tk);
        cond[cond.length - 1].on = !cond[cond.length - 1].on;
      } else if (name === 'endif') {
        if (!cond.length) throw new CompileError('#endif sin #if', tk);
        cond.pop();
      } else if (!active()) {
        /* dentro de un bloque apagado no se mira nada */
      } else if (name === 'include') {
        const inc = (/[<"]([^>"]+)[>"]/.exec(rest) || [])[1] || rest;
        if (!KNOWN_INCLUDES.has(inc)) {
          warnings.push(warnOf(tk.line, 'la biblioteca «{a}» no existe en el simulador; se ignora', { a: inc }));
        }
      } else if (name === 'define') {
        const dm = /^([A-Za-z_]\w*)(\(([^)]*)\))?\s*(.*)$/.exec(rest);
        if (!dm) throw new CompileError('#define mal escrito', tk);
        /* «#define F(x)» lleva el paréntesis pegado; «#define F (x)» es
           una macro de objeto que vale «(x)». */
        const fnLike = dm[2] && rest.charAt(dm[1].length) === '(';
        const body = lex(fnLike ? dm[4] : rest.slice(dm[1].length)).slice(0, -1)
          .map(b => ({ ...b, line: tk.line, col: tk.col }));
        macros.set(dm[1], fnLike
          ? { params: dm[3].split(',').map(s => s.trim()).filter(Boolean), body }
          : { body });
      } else if (name === 'undef') {
        macros.delete(rest.trim());
      } else if (name === 'pragma') {
        /* nada */
      } else {
        throw new CompileError('directiva #{a} no admitida', tk, { a: name });
      }
      continue;
    }
    if (!active() && tk.k !== 'eof') continue;
    out.push(tk);
  }
  if (cond.length) throw new CompileError('falta un #endif', toks[toks.length - 1]);

  /* Expansión. Una macro no se expande dentro de sí misma (`hide`). */
  const expand = (list, hide) => {
    const res = [];
    for (let i = 0; i < list.length; i++) {
      const tk = list[i];
      const mac = tk.k === 'id' && !hide.has(tk.v) ? macros.get(tk.v) : null;
      if (!mac) { res.push(tk); continue; }
      const h2 = new Set(hide); h2.add(tk.v);
      if (!mac.params) {
        res.push(...expand(mac.body.map(b => ({ ...b, line: tk.line, col: tk.col })), h2));
        continue;
      }
      if (!(list[i + 1] && list[i + 1].v === '(')) { res.push(tk); continue; }
      const args = [[]];
      let depth = 0, j = i + 2;
      for (; j < list.length; j++) {
        const a = list[j];
        if (a.v === '(' ) depth++;
        if (a.v === ')') { if (depth === 0) break; depth--; }
        if (a.v === ',' && depth === 0) { args.push([]); continue; }
        args[args.length - 1].push(a);
      }
      if (j >= list.length) throw new CompileError('llamada a la macro {a} sin cerrar', tk, { a: tk.v });
      const body = [];
      for (const b of mac.body) {
        const k = b.k === 'id' ? mac.params.indexOf(b.v) : -1;
        if (k >= 0) body.push(...(args[k] || []));
        else body.push({ ...b, line: tk.line, col: tk.col });
      }
      res.push(...expand(body, h2));
      i = j;
    }
    return res;
  };
  return expand(out, new Set());
}

/* ---------- 3. análisis sintáctico ---------- */
const ASSIGN_OPS = new Set(['=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<=', '>>=']);
const BIN_PREC = {
  '||': 1, '&&': 2, '|': 3, '^': 4, '&': 5, '==': 6, '!=': 6,
  '<': 7, '>': 7, '<=': 7, '>=': 7, '<<': 8, '>>': 8, '+': 9, '-': 9, '*': 10, '/': 10, '%': 10
};

function parse(toks) {
  let p = 0;
  const peek = (o = 0) => toks[Math.min(p + o, toks.length - 1)];
  const next = () => toks[p++];
  const is = (v, o = 0) => { const t = peek(o); return (t.k === 'p' || t.k === 'id') && t.v === v; };
  const eat = v => { if (is(v)) { p++; return true; } return false; };
  const expect = (v, what) => {
    if (is(v)) return next();
    const t = peek();
    throw new CompileError('se esperaba «{a}»{b} antes de «{c}»', t, { a: v, b: what ? ' ' + what : '', c: t.v || 'fin del archivo' });
  };
  const ident = what => {
    const t = peek();
    if (t.k !== 'id') throw new CompileError('se esperaba {a} antes de «{b}»', t, { a: what || 'un nombre', b: t.v || 'fin del archivo' });
    return next();
  };

  /* ¿Empieza aquí un tipo? */
  const isTypeStart = (o = 0) => {
    const t = peek(o);
    return t.k === 'id' && (TYPE_WORDS[t.v] !== undefined || QUALIFIERS.has(t.v));
  };

  function parseType() {
    const start = peek();
    let unsigned = false, signed = false, isConst = false, isStatic = false, base = null, longs = 0, shorts = 0;
    while (peek().k === 'id' && (TYPE_WORDS[peek().v] !== undefined || QUALIFIERS.has(peek().v))) {
      const w = next().v;
      if (w === 'unsigned') unsigned = true;
      else if (w === 'signed') signed = true;
      else if (w === 'const') isConst = true;
      else if (w === 'static') isStatic = true;
      else if (QUALIFIERS.has(w)) { /* volatile, PROGMEM… */ }
      else if (w === 'long') longs++;
      else if (w === 'short') shorts++;
      else {
        if (base) throw new CompileError('dos tipos en la misma declaración', start);
        base = TYPE_WORDS[w];
      }
    }
    if (longs > 1) throw new CompileError('«long long» (64 bits) no está admitido en el simulador', start);
    if (longs) base = base && base !== 'int' ? base : 'long';
    if (shorts && (!base || base === 'int')) base = 'int';
    if (!base) base = 'int';
    if (unsigned) {
      if (base === 'char') base = 'uchar';
      else if (base === 'int') base = 'uint';
      else if (base === 'long') base = 'ulong';
    }
    if (signed && base === 'char') base = 'char';
    let ptr = 0;
    while (eat('*')) ptr++;
    if (eat('&')) { /* referencia: se trata como paso por valor salvo en arrays */ }
    if (ptr) {
      if (base === 'char' || base === 'uchar') base = 'str';
      else return { base, ptr, isConst, isStatic, tok: start };
    }
    return { base, isConst, isStatic, tok: start };
  }

  function program() {
    const items = [];
    while (peek().k !== 'eof') {
      if (eat(';')) continue;
      if (is('struct') || is('class') || is('union') || is('typedef') || is('template') || is('namespace')) {
        throw new CompileError('«{a}» no está admitido en el simulador', peek(), { a: peek().v });
      }
      if (is('enum')) { items.push(enumDecl()); continue; }
      if (!isTypeStart()) throw new CompileError('se esperaba una declaración antes de «{a}»', peek(), { a: peek().v });
      const type = parseType();
      const name = ident('el nombre');
      /* `DHT dht(2, DHT11);` se parece a una función —tipo, nombre y
         paréntesis— pero es una variable con constructor: el DHT no tiene
         funciones que devuelvan un DHT, así que no hay ambigüedad. */
      if (is('(') && type.base !== 'dht' && type.base !== 'lcd' && type.base !== 'neo') items.push(funcDecl(type, name));
      else { items.push(varDecl(type, name)); expect(';', 'al final de la declaración'); }
    }
    return items;
  }

  function enumDecl() {
    const tok = next();
    if (peek().k === 'id') next();
    expect('{');
    const vals = [];
    let k = 0;
    while (!is('}')) {
      const n = ident('el nombre de la constante');
      let value = null;
      if (eat('=')) value = assignExpr();
      vals.push({ name: n.v, value, tok: n, auto: k++ });
      if (!eat(',')) break;
    }
    expect('}');
    expect(';');
    return { k: 'enum', vals, tok };
  }

  function funcDecl(type, name) {
    expect('(');
    const params = [];
    if (!is(')')) {
      if (is('void') && is(')', 1)) next();
      else {
        do {
          const pt = parseType();
          const pn = peek().k === 'id' ? next() : { v: '_p' + params.length, line: pt.tok.line, col: pt.tok.col };
          let dims = null;
          while (eat('[')) {
            dims = dims || [];
            dims.push(is(']') ? null : assignExpr());
            expect(']');
          }
          if (pt.ptr) dims = [null];
          params.push({ type: pt, name: pn, dims });
        } while (eat(','));
      }
    }
    expect(')', 'al cerrar los parámetros');
    if (eat(';')) return { k: 'proto', type, name, params };
    const body = block();
    return { k: 'func', type, name, params, body };
  }

  function varDecl(type, name) {
    const decls = [];
    let n = name;
    for (;;) {
      const dims = [];
      while (eat('[')) {
        dims.push(is(']') ? null : assignExpr());
        expect(']');
      }
      let init = null;
      if (eat('=')) init = is('{') ? initList() : assignExpr();
      else if (is('(') && type.base === 'String') { next(); init = is(')') ? null : assignExpr(); expect(')'); }
      else if (is('(') && (type.base === 'dht' || type.base === 'lcd' || type.base === 'neo')) {
        /* `DHT dht(2, DHT11)` y `LiquidCrystal_I2C lcd(0x27, 16, 2)`:
           constructor con argumentos. Se guardan tal cual y los lee
           `declVar`. */
        next();
        const args = [];
        if (!is(')')) { do { args.push(assignExpr()); } while (eat(',')); }
        expect(')', 'al cerrar los argumentos');
        init = { k: 'args', items: args, tok: type.tok };
      }
      decls.push({ name: n, dims, init });
      if (!eat(',')) break;
      while (eat('*')) { /* int *a, *b — no hay punteros */ }
      n = ident('el nombre');
    }
    return { k: 'var', type, decls, tok: type.tok };
  }

  function initList() {
    const tok = expect('{');
    const items = [];
    while (!is('}')) {
      items.push(is('{') ? initList() : assignExpr());
      if (!eat(',')) break;
    }
    expect('}', 'al cerrar la lista de valores');
    return { k: 'list', items, tok };
  }

  function block() {
    const tok = expect('{');
    const body = [];
    while (!is('}')) {
      if (peek().k === 'eof') throw new CompileError('falta una «}» para cerrar el bloque que empieza en la línea {a}', peek(), { a: tok.line });
      body.push(stmt());
    }
    next();
    return { k: 'block', body, tok };
  }

  function stmt() {
    const t = peek();
    if (is('{')) return block();
    if (eat(';')) return { k: 'empty', tok: t };
    if (t.k === 'id') {
      switch (t.v) {
        case 'if': {
          next(); expect('('); const c = expr(); expect(')', 'al cerrar la condición');
          const th = stmt();
          const el = eat('else') ? stmt() : null;
          return { k: 'if', c, th, el, tok: t };
        }
        case 'while': {
          next(); expect('('); const c = expr(); expect(')', 'al cerrar la condición');
          return { k: 'while', c, body: stmt(), tok: t };
        }
        case 'do': {
          next(); const body = stmt(); expect('while'); expect('('); const c = expr(); expect(')'); expect(';');
          return { k: 'do', c, body, tok: t };
        }
        case 'for': {
          next(); expect('(');
          let init = null;
          if (!is(';')) {
            if (isTypeStart()) { const ty = parseType(); init = varDecl(ty, ident('el nombre')); }
            else init = { k: 'expr', e: expr(), tok: peek() };
          }
          expect(';');
          const c = is(';') ? null : expr();
          expect(';');
          const step = is(')') ? null : expr();
          expect(')', 'al cerrar el for');
          return { k: 'for', init, c, step, body: stmt(), tok: t };
        }
        case 'switch': {
          next(); expect('('); const c = expr(); expect(')'); expect('{');
          const cases = [];
          let cur = null;
          while (!is('}')) {
            if (eat('case')) {
              const v = condExpr(); expect(':');
              cur = { v, body: [], tok: t }; cases.push(cur);
            } else if (eat('default')) {
              expect(':');
              cur = { v: null, body: [], tok: t }; cases.push(cur);
            } else {
              if (!cur) throw new CompileError('código fuera de un «case» en el switch', peek());
              cur.body.push(stmt());
            }
          }
          next();
          return { k: 'switch', c, cases, tok: t };
        }
        case 'break': next(); expect(';'); return { k: 'break', tok: t };
        case 'continue': next(); expect(';'); return { k: 'continue', tok: t };
        case 'return': {
          next();
          const e = is(';') ? null : expr();
          expect(';', 'después del return');
          return { k: 'return', e, tok: t };
        }
        case 'goto': throw new CompileError('«goto» no está admitido en el simulador', t);
        default: break;
      }
      if (isTypeStart() && !(t.v === 'String' && is('(', 1))) {
        const ty = parseType();
        const d = varDecl(ty, ident('el nombre'));
        expect(';', 'al final de la declaración');
        return d;
      }
    }
    const e = expr();
    expect(';', 'al final de la instrucción');
    return { k: 'expr', e, tok: t };
  }

  function expr() {
    let e = assignExpr();
    while (is(',')) { const tok = next(); e = { k: 'comma', a: e, b: assignExpr(), tok }; }
    return e;
  }

  function assignExpr() {
    const lhs = condExpr();
    const t = peek();
    if (t.k === 'p' && ASSIGN_OPS.has(t.v)) {
      next();
      return { k: 'assign', op: t.v, a: lhs, b: assignExpr(), tok: t };
    }
    return lhs;
  }

  function condExpr() {
    const c = binExpr(1);
    if (is('?')) {
      const tok = next();
      const a = expr(); expect(':', 'en el operador ?:');
      const b = condExpr();
      return { k: 'cond', c, a, b, tok };
    }
    return c;
  }

  function binExpr(min) {
    let a = unary();
    for (;;) {
      const t = peek();
      const pr = t.k === 'p' ? BIN_PREC[t.v] : undefined;
      if (pr === undefined || pr < min) return a;
      next();
      const b = binExpr(pr + 1);
      a = { k: 'bin', op: t.v, a, b, tok: t };
    }
  }

  function unary() {
    const t = peek();
    if (t.k === 'p') {
      if (t.v === '++' || t.v === '--') { next(); return { k: 'pre', op: t.v, a: unary(), tok: t }; }
      if (t.v === '-' || t.v === '+' || t.v === '!' || t.v === '~') { next(); return { k: 'un', op: t.v, a: unary(), tok: t }; }
      if (t.v === '&' || t.v === '*') throw new CompileError('los punteros no están admitidos en el simulador', t);
      /* Conversión explícita: (int) x, (byte) x… */
      if (t.v === '(' && isTypeStart(1)) {
        next();
        const ty = parseType();
        expect(')');
        return { k: 'cast', type: ty, a: unary(), tok: t };
      }
    }
    if (t.k === 'id' && t.v === 'sizeof') {
      next();
      if (is('(') && isTypeStart(1)) { next(); const ty = parseType(); expect(')'); return { k: 'sizeofT', type: ty, tok: t }; }
      return { k: 'sizeof', a: unary(), tok: t };
    }
    return postfix(primary());
  }

  function postfix(e) {
    for (;;) {
      const t = peek();
      if (is('(')) {
        next();
        const args = [];
        if (!is(')')) do { args.push(assignExpr()); } while (eat(','));
        expect(')', 'al cerrar la llamada');
        e = { k: 'call', f: e, args, tok: t };
      } else if (is('[')) {
        next(); const i = expr(); expect(']');
        e = { k: 'index', a: e, i, tok: t };
      } else if (is('.')) {
        next(); const m = ident('el nombre del miembro');
        e = { k: 'member', a: e, m: m.v, tok: m };
      } else if (is('++') || is('--')) {
        next(); e = { k: 'post', op: t.v, a: e, tok: t };
      } else if (is('->')) {
        throw new CompileError('los punteros no están admitidos en el simulador', t);
      } else return e;
    }
  }

  function primary() {
    const t = next();
    if (t.k === 'num') return { k: 'num', v: t.v, f: t.f, tok: t };
    if (t.k === 'chr') return { k: 'chr', v: t.v, tok: t };
    if (t.k === 'str') {
      let s = t.v;
      while (peek().k === 'str') s += next().v;     /* "a" "b" = "ab" */
      return { k: 'str', v: s, tok: t };
    }
    if (t.k === 'id') {
      if (t.v === 'true' || t.v === 'false') return { k: 'bool', v: t.v === 'true' ? 1 : 0, tok: t };
      if (t.v === 'String' && is('(')) return { k: 'id', v: 'String', tok: t };
      return { k: 'id', v: t.v, tok: t };
    }
    if (t.k === 'p' && t.v === '(') {
      const e = expr();
      expect(')');
      return e;
    }
    throw new CompileError('expresión esperada antes de «{a}»', t, { a: t.v || 'fin del archivo' });
  }

  return program();
}

/* ---------- 4. el núcleo de Arduino ---------- */
/* Constantes de `Arduino.h` para el Uno. Los valores son los del núcleo
   oficial (A0 = 14 en el Uno, LED_BUILTIN = 13). */
export const CONSTANTS = {
  HIGH: 1, LOW: 0, INPUT: 0, OUTPUT: 1, INPUT_PULLUP: 2,
  LED_BUILTIN: 13, A0: 14, A1: 15, A2: 16, A3: 17, A4: 18, A5: 19,
  LSBFIRST: 0, MSBFIRST: 1, CHANGE: 1, FALLING: 2, RISING: 3,
  DEC: 10, HEX: 16, OCT: 8, BIN: 2, DEFAULT: 1, INTERNAL: 3, EXTERNAL: 0,
  /* El tipo de sensor de la librería DHT. `DHT dht(2, DHT11)` lo lleva como
     segundo argumento; el motor no cambia de comportamiento entre ellos
     (los dos miden temperatura y humedad), pero el sketch tiene que compilar
     como compila el de verdad. */
  DHT11: 11, DHT21: 21, DHT22: 22,
  /* Las banderas de `Adafruit_NeoPixel`. Aquí son **opacas**: el motor no
     distingue el orden de los bytes ni la velocidad de la línea, porque el
     color se guarda siempre como `r, g, b`. Existen para que
     `NEO_GRB + NEO_KHZ800` compile, que es como se escribe siempre. */
  NEO_RGB: 1, NEO_GRB: 2, NEO_RGBW: 3, NEO_KHZ800: 0, NEO_KHZ400: 4,
  NULL: 0
};
/* Las constantes que ve el sketch dependen de la placa (LED_BUILTIN, A0…):
   `compile(src, { board })` las cambia mientras compila (js/digital/arduino/
   boards.js). Por defecto, las del Uno. */
let ACTIVE = CONSTANTS;
const FLOAT_CONSTANTS = {
  PI: Math.PI, HALF_PI: Math.PI / 2, TWO_PI: Math.PI * 2,
  DEG_TO_RAD: Math.PI / 180, RAD_TO_DEG: 180 / Math.PI, EULER: Math.E
};

/* Notas de `pitches.h`, calculadas: temperamento igual con La4 = 440 Hz y
   redondeo al entero, que es como está hecha la tabla del ejemplo
   «toneMelody» de Arduino. NOTE_B0 = 31 … NOTE_DS8 = 4978. */
const NOTE_NAMES = ['C', 'CS', 'D', 'DS', 'E', 'F', 'FS', 'G', 'GS', 'A', 'AS', 'B'];
for (let midi = 23; midi <= 111; midi++) {
  const name = 'NOTE_' + NOTE_NAMES[midi % 12] + (Math.floor(midi / 12) - 1);
  CONSTANTS[name] = Math.round(440 * Math.pow(2, (midi - 69) / 12));
}

const I = T('int'), UL = T('ulong'), L = T('long'), F = T('float'), V = T('void'), B = T('bool'), U8 = T('uchar');

/* Funciones del núcleo: tipo de los parámetros, tipo de vuelta y si
   pueden parar el programa (las que esperan son generadores). */
const BUILTINS = {
  pinMode: { ps: [U8, U8], r: V },
  digitalWrite: { ps: [U8, U8], r: V },
  digitalRead: { ps: [U8], r: I },
  analogRead: { ps: [U8], r: I },
  analogWrite: { ps: [U8, I], r: V },
  analogReference: { ps: [U8], r: V },
  delay: { ps: [UL], r: V, gen: true },
  delayMicroseconds: { ps: [T('uint')], r: V, gen: true },
  millis: { ps: [], r: UL },
  micros: { ps: [], r: UL },
  tone: { ps: [U8, T('uint'), UL], min: 2, r: V },
  noTone: { ps: [U8], r: V },
  shiftOut: { ps: [U8, U8, U8, U8], r: V },
  shiftIn: { ps: [U8, U8, U8], r: U8 },
  pulseIn: { ps: [U8, U8, UL], min: 2, r: UL, gen: true },
  attachInterrupt: { ps: [U8, T('fn'), I], r: V },
  detachInterrupt: { ps: [U8], r: V },
  digitalPinToInterrupt: { ps: [U8], r: I },
  interrupts: { ps: [], r: V },
  noInterrupts: { ps: [], r: V },
  random: { ps: [L, L], min: 1, r: L },
  randomSeed: { ps: [UL], r: V },
  map: { ps: [L, L, L, L, L], r: L },
  constrain: { ps: [null, null, null], r: null },
  min: { ps: [null, null], r: null },
  max: { ps: [null, null], r: null },
  abs: { ps: [null], r: null },
  sq: { ps: [null], r: null },
  sqrt: { ps: [F], r: F }, pow: { ps: [F, F], r: F },
  sin: { ps: [F], r: F }, cos: { ps: [F], r: F }, tan: { ps: [F], r: F },
  floor: { ps: [F], r: F }, ceil: { ps: [F], r: F }, round: { ps: [F], r: L }, fabs: { ps: [F], r: F },
  bitRead: { ps: [UL, U8], r: I },
  bitSet: { ps: [null, U8], r: null, lv: true },
  bitClear: { ps: [null, U8], r: null, lv: true },
  bitWrite: { ps: [null, U8, U8], r: null, lv: true },
  bit: { ps: [U8], r: UL },
  lowByte: { ps: [UL], r: U8 }, highByte: { ps: [UL], r: U8 },
  isDigit: { ps: [I], r: B }, isAlpha: { ps: [I], r: B }, isSpace: { ps: [I], r: B },
  isUpperCase: { ps: [I], r: B }, isLowerCase: { ps: [I], r: B }, isAlphaNumeric: { ps: [I], r: B },
  'Serial.begin': { ps: [UL], r: V },
  'Serial.end': { ps: [], r: V },
  'Serial.print': { ps: [null, I], min: 1, r: T('uint'), print: true },
  'Serial.println': { ps: [null, I], min: 0, r: T('uint'), print: true },
  'Serial.write': { ps: [null], r: T('uint') },
  'Serial.available': { ps: [], r: I },
  'Serial.read': { ps: [], r: I },
  'Serial.peek': { ps: [], r: I },
  'Serial.flush': { ps: [], r: V },
  'Serial.parseInt': { ps: [], r: L }
};

/* ---------- 5. generación de código ---------- */
const RESERVED_JS = new Set(['arguments', 'eval']);

/* Lo que el simulador sabe hacer, para la lista pública de
   compatibilidad (plan 08 · C-07, `docs/ARDUINO-COMPAT.md`). */
export function supportedApi() {
  return { functions: Object.keys(BUILTINS), libraries: [...KNOWN_INCLUDES] };
}

/* Bibliotecas que el sketch incluye y el simulador no tiene. */
function missingLibraries(src) {
  const out = [];
  const re = /^\s*#\s*include\s*[<"]([^>"]+)[>"]/gm;
  let m;
  while ((m = re.exec(String(src || '')))) if (!KNOWN_INCLUDES.has(m[1])) out.push(m[1]);
  return out;
}

/* Si un error nace de un nombre de una biblioteca que no está (`Wire`,
   `Servo`, `LiquidCrystal`…), el mensaje de verdad es ése: «se esperaba
   una declaración antes de Servo» no le dice nada a quien empieza. */
function libraryError(err, src) {
  const a = err.params && err.params.a;
  if (!a) return null;
  const lib = missingLibraries(src).find(l => {
    const stem = l.replace(/\.h$/i, '').split('/').pop();
    return a === stem || a.startsWith(stem + '_');
  });
  if (!lib) return null;
  const key = 'la biblioteca «{lib}» aún no está en el simulador: «{a}» viene de ella';
  return { line: err.line, col: err.col, msg: fill(key, { lib, a }), key, params: { lib, a } };
}

export function compile(src, opts = {}) {
  const warnings = [];
  const board = getBoard(opts.board);
  /* Las del Uno se quitan (A0 = 14 no vale en otra placa) y se ponen las
     de la placa elegida. */
  ACTIVE = board.id === 'uno' ? CONSTANTS : (() => {
    const c = { ...CONSTANTS };
    for (const k of Object.keys(BOARDS.uno.constants)) delete c[k];
    return Object.assign(c, board.constants);
  })();
  try {
    const toks = preprocess(lex(src), warnings);
    const items = parse(toks);
    const gen = new Gen(warnings);
    gen.debug = !!opts.debug;
    const js = gen.program(items);
    return { ok: true, js, warnings, errors: [], functions: [...gen.funcs.keys()], ram: gen.ram, board: board.id };
  } catch (e) {
    if (!(e instanceof CompileError)) throw e;
    const base = { line: e.line, col: e.col, msg: e.message, key: e.key, params: e.params };
    return { ok: false, errors: [libraryError(base, src) || base], warnings, js: null, board: board.id };
  } finally {
    ACTIVE = CONSTANTS;
  }
}

class Gen {
  constructor(warnings) {
    this.warnings = warnings;
    this.scopes = [new Map()];
    this.funcs = new Map();
    this.temps = 0;
    this.cur = null;          /* función que se está generando */
    this.statics = [];
    this.loops = 0;
    this.switches = 0;
    this.ram = 0;
    /* Los `Servo` declarados en el sketch, por nombre. No son variables del
       montaje: son manejadores del motor, y sus métodos van a `rt.servo*`. */
    this.servos = new Set();
    /* Los `DHT` del sketch, por nombre. Como el servo: no son variables del
       montaje, son manejadores del motor, y sus métodos van a `rt.dht*`. */
    this.dhts = new Set();
    /* Y los LCD, por nombre: `lcd.print()` también va al motor. */
    this.lcds = new Set();
    /* Y las tiras de LED: `tira.show()` va al motor. */
    this.neos = new Set();
  }

  /* --- tabla de símbolos --- */
  push() { this.scopes.push(new Map()); }
  pop() { this.scopes.pop(); }
  declare(name, sym, tok) {
    const top = this.scopes[this.scopes.length - 1];
    if (top.has(name)) throw new CompileError('«{a}» ya está declarado en este ámbito', tok, { a: name });
    if (BUILTINS[name] || ACTIVE[name] !== undefined || FLOAT_CONSTANTS[name] !== undefined) {
      if (this.scopes.length === 1) throw new CompileError('«{a}» es un nombre reservado del núcleo de Arduino', tok, { a: name });
    }
    top.set(name, sym);
    return sym;
  }
  lookup(name) {
    for (let i = this.scopes.length - 1; i >= 0; i--) {
      const s = this.scopes[i].get(name);
      if (s) return s;
    }
    return null;
  }
  tmp() {
    const n = '$t' + (++this.temps);
    if (this.cur) this.cur.temps.push(n);
    return n;
  }
  jsName(name, prefix = 'v_') {
    return prefix + (RESERVED_JS.has(name) ? name + '_' : name);
  }

  /* --- constantes en tiempo de compilación (tamaños de array, case) --- */
  constEval(e) {
    switch (e.k) {
      case 'num': return parseNum(e).v;
      case 'chr': case 'bool': return e.v;
      case 'id': {
        if (ACTIVE[e.v] !== undefined) return ACTIVE[e.v];
        const s = this.lookup(e.v);
        if (s && s.constValue !== undefined) return s.constValue;
        throw new CompileError('«{a}» no es una constante conocida al compilar', e.tok, { a: e.v });
      }
      case 'un': {
        const a = this.constEval(e.a);
        return e.op === '-' ? -a : e.op === '+' ? a : e.op === '!' ? (a ? 0 : 1) : ~a;
      }
      case 'bin': {
        const a = this.constEval(e.a), b = this.constEval(e.b);
        switch (e.op) {
          case '+': return a + b; case '-': return a - b; case '*': return a * b;
          case '/': if (!b) throw new CompileError('división entre cero', e.tok); return Math.trunc(a / b);
          case '%': return a % b; case '<<': return a << b; case '>>': return a >> b;
          case '&': return a & b; case '|': return a | b; case '^': return a ^ b;
          case '==': return +(a === b); case '!=': return +(a !== b);
          case '<': return +(a < b); case '>': return +(a > b); case '<=': return +(a <= b); case '>=': return +(a >= b);
          case '&&': return +(a && b); case '||': return +(a || b);
          default: break;
        }
        break;
      }
      case 'cond': return this.constEval(e.c) ? this.constEval(e.a) : this.constEval(e.b);
      case 'cast': return this.constEval(e.a);
      case 'sizeof': return this.sizeOf(this.typeOf(e.a));
      case 'sizeofT': return SIZE[e.type.base] || 2;
      default: break;
    }
    throw new CompileError('se esperaba una expresión constante', e.tok);
  }
  /* Tipo de una expresión sin generar código (para sizeof). */
  typeOf(e) {
    /* Se genera y se tira: los temporales que pida quedan declarados sin
       usar, que es inofensivo. Lo que no se puede es reutilizar su
       nombre (saldría `let $t1, $t1`). */
    return this.expr(e).t;
  }
  sizeOf(t) {
    let n = SIZE[t.base] || 2;
    if (isArr(t)) for (const d of t.dims) n *= d || 1;
    return n;
  }

  /* --- programa --- */
  program(items) {
    const globals = [];
    const inits = [];
    const fns = [];
    /* Para el panel de variables del depurador (plan 08 · C-06): el nombre
       que ve el usuario y el nombre con el que existe en el JavaScript
       generado. Sin esto, `mcu.globals()` no tenía de dónde leer. */
    const gvars = [];

    /* Los `Servo` se apuntan ANTES de generar las funciones: `setup()` usa
       `brazo.attach(9)` y el cuerpo de una función se genera antes que las
       declaraciones de arriba, así que sin este repaso el método caía en
       «undefined no tiene el método attach». */
    for (const it of items) {
      if (it.k === 'var' && it.type.base === 'servo') for (const d of it.decls) this.servos.add(d.name);
      if (it.k === 'var' && it.type.base === 'dht') for (const d of it.decls) this.dhts.add(d.name);
      if (it.k === 'var' && it.type.base === 'lcd') for (const d of it.decls) this.lcds.add(d.name);
      if (it.k === 'var' && it.type.base === 'neo') for (const d of it.decls) this.neos.add(d.name);
    }

    /* Primero se declaran todas las funciones: en C++ hace falta el
       prototipo, pero el IDE de Arduino los genera solo, así que una
       función se puede usar antes de definirla. */
    for (const it of items) {
      if (it.k !== 'func' && it.k !== 'proto') continue;
      const name = it.name.v;
      if (BUILTINS[name]) throw new CompileError('«{a}» ya es una función del núcleo de Arduino', it.name, { a: name });
      const sig = {
        name, ret: retType(it.type), params: it.params.map(p => paramType(p, this)),
        js: this.jsName(name, 'f_'), tok: it.name
      };
      const prev = this.funcs.get(name);
      if (prev && it.k === 'func' && prev.defined) {
        throw new CompileError('la función «{a}» está definida dos veces (la sobrecarga no está admitida)', it.name, { a: name });
      }
      if (prev && prev.params.length !== sig.params.length) {
        throw new CompileError('la función «{a}» se declara con otro número de parámetros (la sobrecarga no está admitida)', it.name, { a: name });
      }
      sig.defined = (prev && prev.defined) || it.k === 'func';
      this.funcs.set(name, sig);
    }

    for (const it of items) {
      if (it.k === 'var') {
        for (const d of it.decls) {
          const sym = this.declVar(it.type, d, true);
          /* Un `Servo` no es una variable del montaje: es un mando del motor,
             y se crea al construir el programa (`rt.servoNew()`). */
          if (sym.servo) { globals.push(`const ${sym.js} = rt.servoNew();`); continue; }
          /* El DHT sí puede llevar la pata en una constante, y las constantes
             se inicializan en `$init()`: el mando se crea ahí, no antes, o
             `rt.dhtNew()` recibiría una variable todavía vacía. */
          if (sym.dht) {
            globals.push(`let ${sym.js};`);
            inits.push(`${sym.js} = rt.dhtNew(${sym.pinC});`);
            continue;
          }
          /* El LCD, igual: su dirección puede ser una constante. */
          if (sym.lcd) {
            globals.push(`let ${sym.js};`);
            inits.push(`${sym.js} = rt.lcdNew(${sym.addrC}, ${sym.cols}, ${sym.rows});`);
            continue;
          }
          /* Y la tira: su pata también puede ser una constante. */
          if (sym.neo) {
            globals.push(`let ${sym.js};`);
            inits.push(`${sym.js} = rt.neoNew(${sym.n}, ${sym.pinC});`);
            continue;
          }
          globals.push(`let ${sym.js};`);
          inits.push(this.initCode(sym, d));
          gvars.push({ name: d.name.v, js: sym.js });
        }
      } else if (it.k === 'enum') {
        this.declEnum(it);
      } else if (it.k === 'func') {
        fns.push(this.func(it));
      }
    }

    if (!this.funcs.get('setup') || !this.funcs.get('setup').defined) {
      throw new CompileError('falta la función «void setup()»', { line: 1, col: 1 });
    }
    if (!this.funcs.get('loop') || !this.funcs.get('loop').defined) {
      throw new CompileError('falta la función «void loop()»', { line: 1, col: 1 });
    }
    for (const f of this.funcs.values()) {
      if (!f.defined && f.used) throw new CompileError('la función «{a}» se declara pero no se define', f.tok, { a: f.name });
    }

    const statics = this.statics.map(s => `let ${s.js};`).join('\n');
    const staticInits = this.statics.map(s => s.init).join('\n');
    return [
      '"use strict";',
      'const {$fr,$str,$chr,$ix,$idiv,$imod,$tk,$arr,$print,$ln} = rt;',
      globals.join('\n'),
      statics,
      `function* $init() {\n${inits.join('\n')}\n${staticInits}\n}`,
      fns.join('\n\n'),
      `return { init: $init, setup: f_setup, loop: f_loop, fns: { ${[...this.funcs.values()].filter(f => f.defined).map(f => `${JSON.stringify(f.name)}: ${f.js}`).join(', ')} }, $globals: () => [${gvars.map(g => `{ name: ${JSON.stringify(g.name)}, value: ${g.js} }`).join(', ')}] };`
    ].join('\n');
  }

  declEnum(it) {
    let next = 0;
    for (const v of it.vals) {
      const val = v.value ? this.constEval(v.value) : next;
      next = val + 1;
      this.declare(v.name, { t: T('int'), js: String(val), constValue: val, isConst: true }, v.tok);
    }
  }

  declVar(type, d, global) {
    /* `Servo brazo;` no declara una variable: pide un mando al motor. Se
       apunta el nombre para que `brazo.write(90)` se compile contra él. */
    if (type.base === 'servo') {
      if (d.dims.length) throw new CompileError('un Servo no puede ser un array', d.name);
      if (d.init) throw new CompileError('un Servo se declara sin valor: se configura con attach()', d.name);
      const sym = this.declare(d.name.v, { t: { base: 'servo' }, js: 'sv_' + d.name.v, servo: true }, d.name);
      this.servos.add(d.name.v);
      return sym;
    }
    /* `DHT dht(2, DHT11)` sí lleva constructor: la pata de datos y el tipo
       de sensor. Se guarda la pata ya compilada, que es lo que el motor
       necesita para saber a quién preguntar. */
    if (type.base === 'dht') {
      if (d.dims.length) throw new CompileError('un DHT no puede ser un array', d.name);
      const args = d.init && d.init.k === 'args' ? d.init.items : [];
      if (args.length !== 2) throw new CompileError('un DHT se declara con la pata y el tipo: DHT dht(2, DHT11)', d.name);
      const pinC = this.expr(args[0]).c;
      const sym = this.declare(d.name.v, { t: { base: 'dht' }, js: 'dh_' + d.name.v, dht: true, pinC }, d.name);
      this.dhts.add(d.name.v);
      return sym;
    }
    /* `Adafruit_NeoPixel tira(8, 6, NEO_GRB + NEO_KHZ800)`: cuántos píxeles,
       en qué pata y las banderas (que aquí son opacas). */
    if (type.base === 'neo') {
      if (d.dims.length) throw new CompileError('una tira de LED no puede ser un array', d.name);
      const args = d.init && d.init.k === 'args' ? d.init.items : [];
      if (args.length < 2 || args.length > 3) {
        throw new CompileError('una tira se declara con sus píxeles y su pata: Adafruit_NeoPixel tira(8, 6, NEO_GRB + NEO_KHZ800)', d.name);
      }
      let n = 8;
      try { n = this.constEval(args[0]); } catch (_) { /* tamaño no constante */ }
      const pinC = this.expr(args[1]).c;
      /* La tercera son banderas: se compila para que no quede sin usar, pero
         no cambia nada. */
      if (args[2]) this.expr(args[2]);
      const sym = this.declare(d.name.v, {
        t: { base: 'neo' }, js: 'np_' + d.name.v, neo: true, n, pinC
      }, d.name);
      this.neos.add(d.name.v);
      return sym;
    }
    /* `LiquidCrystal_I2C lcd(0x27, 16, 2)`: la dirección de I²C y el tamaño.
       El tamaño tiene que ser constante: es el de la pantalla, no un dato que
       cambie mientras corre. */
    if (type.base === 'lcd') {
      if (d.dims.length) throw new CompileError('un LiquidCrystal_I2C no puede ser un array', d.name);
      const args = d.init && d.init.k === 'args' ? d.init.items : [];
      if (args.length < 2 || args.length > 3) {
        throw new CompileError('un LCD se declara con la dirección y su tamaño: LiquidCrystal_I2C lcd(0x27, 16, 2)', d.name);
      }
      const addrC = this.expr(args[0]).c;
      let cols = 16, rows = 2;
      try {
        cols = this.constEval(args[1]);
        if (args[2]) rows = this.constEval(args[2]);
      } catch (_) { /* tamaño no constante: se queda el de fábrica */ }
      const sym = this.declare(d.name.v, {
        t: { base: 'lcd' }, js: 'lc_' + d.name.v, lcd: true, addrC, cols, rows
      }, d.name);
      this.lcds.add(d.name.v);
      return sym;
    }
    if (type.ptr) throw new CompileError('los punteros no están admitidos en el simulador', type.tok);
    if (type.base === 'void') throw new CompileError('la variable «{a}» no puede ser void', d.name, { a: d.name.v });
    const t = T(type.base);
    if (d.dims.length) {
      t.dims = d.dims.map((x, i) => {
        if (x) {
          const n = this.constEval(x);
          if (!(n > 0)) throw new CompileError('el tamaño de un array tiene que ser positivo', d.name);
          return n;
        }
        if (i > 0) throw new CompileError('sólo la primera dimensión de un array se puede dejar vacía', d.name);
        return null;
      });
      /* char msg[] = "hola" y int a[] = {1,2,3}: el tamaño sale del valor. */
      if (t.dims[0] === null) {
        if (d.init && d.init.k === 'str') t.dims[0] = d.init.v.length + 1;
        else if (d.init && d.init.k === 'list') t.dims[0] = d.init.items.length;
        else throw new CompileError('el array «{a}» necesita un tamaño', d.name, { a: d.name.v });
      }
    }
    const sym = {
      t, js: global ? this.jsName(d.name.v) : this.jsName(d.name.v), isConst: type.isConst, tok: d.name
    };
    if (type.isConst && !isArr(t) && d.init && isInt(t)) {
      try { sym.constValue = this.constEval(d.init); } catch (_) { /* const que no es constante */ }
    }
    if (type.isStatic && !global) {
      /* static local: vive como global con nombre propio. */
      sym.js = '$s_' + this.cur.name + '_' + d.name.v + '_' + (this.statics.length + 1);
      this.declare(d.name.v, sym, d.name);
      this.statics.push({ js: sym.js, init: this.initCode(sym, d) });
      sym.isStatic = true;
      return sym;
    }
    /* RAM estática: la que ocupan las globales (lo que avr-gcc informa
       como «variables globales»). */
    if (global) this.ram += this.sizeOf(t);
    this.declare(d.name.v, sym, d.name);
    return sym;
  }

  /* Valor inicial: el que se escribe o el cero de su tipo. En C las
     globales nacen a cero y las locales con basura; aquí todas a cero,
     que es lo que un alumno espera ver. */
  initCode(sym, d) {
    const t = sym.t;
    if (isArr(t)) {
      if (d.init && d.init.k === 'str') {
        if (t.base !== 'char' && t.base !== 'uchar') throw new CompileError('una cadena sólo inicializa un array de char', d.name);
        if (d.init.v.length + 1 > t.dims[0]) throw new CompileError('la cadena no cabe en «{a}» ({b} bytes)', d.name, { a: d.name.v, b: t.dims[0] });
        return `${sym.js} = $arr(${JSON.stringify(t.base)}, ${JSON.stringify(t.dims)}, ${JSON.stringify([...d.init.v].map(c => c.charCodeAt(0)))});`;
      }
      if (d.init && d.init.k !== 'list') throw new CompileError('un array se inicializa con { … }', d.name);
      const lit = d.init ? this.listCode(d.init, t, 0) : 'null';
      return `${sym.js} = $arr(${JSON.stringify(t.base)}, ${JSON.stringify(t.dims)}, ${lit});`;
    }
    if (d.init && d.init.k === 'list') throw new CompileError('«{ … }» sólo vale para arrays', d.name);
    if (!d.init) return `${sym.js} = ${t.base === 'String' ? '""' : t.base === 'str' ? '""' : '0'};`;
    const r = this.expr(d.init);
    return `${sym.js} = ${this.assignConv(t, r, d.init.tok)};`;
  }

  listCode(list, t, depth) {
    if (list.k !== 'list') {
      if (depth < t.dims.length && list.k === 'str') {
        return JSON.stringify([...list.v].map(c => c.charCodeAt(0)).concat([0]));
      }
      if (depth < t.dims.length) throw new CompileError('faltan llaves en la lista de valores', list.tok);
      return this.assignConv(T(t.base), this.expr(list), list.tok);
    }
    if (depth >= t.dims.length) throw new CompileError('sobran llaves en la lista de valores', list.tok);
    if (list.items.length > t.dims[depth]) throw new CompileError('hay más valores que sitios en el array', list.tok);
    return '[' + list.items.map(x => this.listCode(x, t, depth + 1)).join(', ') + ']';
  }

  assignConv(t, r, tok) {
    if (isArr(t)) throw new CompileError('un array no se puede asignar entero; copia elemento a elemento', tok);
    if (t.base === 'String') {
      if (isArr(r.t) && (r.t.base === 'char' || r.t.base === 'uchar')) return `$str(${r.c})`;
      return conv(t, r.c, r.t);
    }
    if (t.base === 'str') {
      if (r.t.base !== 'str' && !(isArr(r.t) && r.t.base === 'char')) {
        throw new CompileError('no se puede convertir {a} a const char*', tok, { a: typeText(r.t) });
      }
      return r.c;
    }
    if (isArr(r.t)) throw new CompileError('no se puede convertir un array a {a}', tok, { a: typeText(t) });
    if (r.t.base === 'String' || r.t.base === 'str') {
      throw new CompileError('no se puede convertir {a} a {b}', tok, { a: typeText(r.t), b: typeText(t) });
    }
    if (r.t.base === 'void') throw new CompileError('una función void no devuelve valor', tok);
    if (r.t.base === 'fn') throw new CompileError('el nombre de una función no es un valor', tok);
    return conv(t, r.c, r.t);
  }

  func(it) {
    const sig = this.funcs.get(it.name.v);
    this.cur = { name: it.name.v, sig, temps: [] };
    this.push();
    const ps = it.params.map((p, i) => {
      const t = sig.params[i];
      const js = this.jsName(p.name.v);
      this.declare(p.name.v, { t, js, tok: p.name, param: true }, p.name);
      return js;
    });
    /* Los parámetros se convierten al entrar: f(300) con un byte recibe 44. */
    const convs = ps.map((js, i) => isArr(sig.params[i]) ? '' : `${js} = ${conv(sig.params[i], js)};`).join(' ');
    const body = this.block(it.body, true);
    this.pop();
    const temps = this.cur.temps.length ? `let ${this.cur.temps.join(', ')};` : '';
    this.cur = null;
    return `function* ${sig.js}(${ps.join(', ')}) {\n${temps} ${convs}\nif ($tk()) yield 0;\n${body}\n}`;
  }

  block(b, noScope) {
    if (!noScope) this.push();
    /* Con `debug` (plan 08 · C-06) cada sentencia avisa de su línea al
       micro, que puede pararse ahí (punto de ruptura o paso a paso). */
    const out = b.body.map(s => {
      const code = this.stmt(s);
      const line = this.debug && s && s.k !== 'var' && s.k !== 'empty' ? (s.tok && s.tok.line) || 0 : 0;
      return line ? `if ($ln(${line})) yield 0;\n${code}` : code;
    }).join('\n');
    if (!noScope) this.pop();
    return out;
  }

  stmt(s) {
    switch (s.k) {
      case 'block': return '{\n' + this.block(s) + '\n}';
      case 'empty': return ';';
      case 'var': {
        const out = [];
        for (const d of s.decls) {
          const sym = this.declVar(s.type, d, false);
          if (sym.isStatic) continue;
          if (sym.servo) { out.push(`const ${sym.js} = rt.servoNew();`); continue; }
          if (sym.dht) { out.push(`const ${sym.js} = rt.dhtNew(${sym.pinC});`); continue; }
          if (sym.lcd) { out.push(`const ${sym.js} = rt.lcdNew(${sym.addrC}, ${sym.cols}, ${sym.rows});`); continue; }
          if (sym.neo) { out.push(`const ${sym.js} = rt.neoNew(${sym.n}, ${sym.pinC});`); continue; }
          out.push(`let ${this.initCode(sym, d)}`);
        }
        return out.join('\n');
      }
      case 'expr': return this.expr(s.e).c + ';';
      case 'if': {
        const c = this.cond(s.c);
        return `if (${c}) ${this.sub(s.th)}${s.el ? ' else ' + this.sub(s.el) : ''}`;
      }
      case 'while': {
        this.loops++;
        const r = `while (${this.cond(s.c)}) { if ($tk()) yield 0;\n${this.sub(s.body)}\n}`;
        this.loops--;
        return r;
      }
      case 'do': {
        this.loops++;
        const body = this.sub(s.body);
        this.loops--;
        return `do { if ($tk()) yield 0;\n${body}\n} while (${this.cond(s.c)});`;
      }
      case 'for': {
        this.push();
        let init = '';
        if (s.init && s.init.k === 'var') {
          const parts = s.init.decls.map(d => {
            const sym = this.declVar(s.init.type, d, false);
            return this.initCode(sym, d).replace(/;$/, '');
          });
          init = 'let ' + parts.join(', ');
        } else if (s.init) init = this.expr(s.init.e).c;
        const c = s.c ? this.cond(s.c) : '';
        const step = s.step ? this.expr(s.step).c : '';
        this.loops++;
        const body = this.sub(s.body);
        this.loops--;
        this.pop();
        return `for (${init}; ${c}; ${step}) { if ($tk()) yield 0;\n${body}\n}`;
      }
      case 'switch': {
        const c = this.expr(s.c);
        if (!isInt(c.t)) throw new CompileError('switch necesita un valor entero', s.tok);
        this.switches++;
        const seen = new Set();
        const cases = s.cases.map(cs => {
          let head;
          if (cs.v === null) head = 'default:';
          else {
            const v = this.constEval(cs.v);
            if (seen.has(v)) throw new CompileError('valor de case repetido: {a}', cs.v.tok, { a: v });
            seen.add(v);
            head = `case ${v}:`;
          }
          this.push();
          const body = cs.body.map(x => this.stmt(x)).join('\n');
          this.pop();
          return head + '\n' + body;
        }).join('\n');
        this.switches--;
        return `switch (${c.c}) {\n${cases}\n}`;
      }
      case 'break':
        if (!this.loops && !this.switches) throw new CompileError('«break» fuera de un bucle o switch', s.tok);
        return 'break;';
      case 'continue':
        if (!this.loops) throw new CompileError('«continue» fuera de un bucle', s.tok);
        return 'continue;';
      case 'return': {
        const ret = this.cur.sig.ret;
        if (!s.e) {
          if (ret.base !== 'void') this.warnings.push(warnOf(s.tok.line, '«return» sin valor en una función que devuelve {a}', { a: typeText(ret) }));
          return 'return 0;';
        }
        if (ret.base === 'void') throw new CompileError('una función void no puede devolver un valor', s.tok);
        return `return ${this.assignConv(ret, this.expr(s.e), s.tok)};`;
      }
      default:
        throw new CompileError('instrucción desconocida', s.tok);
    }
  }

  /* Cuerpo de un if/bucle: una declaración suelta también abre ámbito. */
  sub(s) {
    if (s.k === 'block') return this.stmt(s);
    this.push();
    const r = '{ ' + this.stmt(s) + ' }';
    this.pop();
    return r;
  }

  cond(e) {
    const r = this.expr(e);
    if (r.t.base === 'void') throw new CompileError('una función void no da un valor para la condición', e.tok);
    if (r.t.base === 'String' || isArr(r.t)) throw new CompileError('{a} no se puede usar como condición', e.tok, { a: typeText(r.t) });
    return r.c;
  }

  /* --- expresiones: devuelven { c: código, t: tipo, lv?: lvalor } --- */
  expr(e) {
    switch (e.k) {
      case 'num': {
        const n = parseNum(e);
        return { c: n.f ? String(Math.fround(n.v)) : String(n.v), t: n.t };
      }
      case 'chr': return { c: String(e.v), t: T('char') };
      case 'bool': return { c: String(e.v), t: T('bool') };
      case 'str': return { c: JSON.stringify(e.v), t: T('str') };
      case 'id': return this.ident(e);
      case 'index': return this.index(e);
      case 'member': throw new CompileError('«.{a}» sólo se admite en llamadas (por ejemplo Serial.{b}(…))', e.tok, { a: e.m, b: e.m });
      case 'call': return this.call(e);
      case 'assign': return this.assign(e);
      case 'pre': case 'post': return this.incdec(e);
      case 'comma': {
        const a = this.expr(e.a), b = this.expr(e.b);
        return { c: `(${a.c}, ${b.c})`, t: b.t };
      }
      case 'cond': {
        const c = this.cond(e.c), a = this.expr(e.a), b = this.expr(e.b);
        if (isNum(a.t) && isNum(b.t)) {
          const t = common(a.t, b.t);
          return { c: `(${c} ? ${conv(t, a.c, a.t)} : ${conv(t, b.c, b.t)})`, t };
        }
        return { c: `(${c} ? ${a.c} : ${b.c})`, t: a.t };
      }
      case 'cast': {
        const a = this.expr(e.a);
        const t = T(e.type.base);
        if (t.base === 'String') return { c: `$str(${a.c})`, t };
        if (!isNum(a.t)) throw new CompileError('no se puede convertir {a} a {b}', e.tok, { a: typeText(a.t), b: typeText(t) });
        return { c: conv(t, a.c, a.t), t };
      }
      case 'sizeof': return { c: String(this.sizeOf(this.typeOf(e.a))), t: T('uint') };
      case 'sizeofT': return { c: String(SIZE[e.type.base] || 2), t: T('uint') };
      case 'un': return this.unary(e);
      case 'bin': return this.binary(e);
      default: throw new CompileError('expresión desconocida', e.tok);
    }
  }

  ident(e) {
    const s = this.lookup(e.v);
    if (s) return { c: s.js, t: s.t, lv: s.isConst ? null : { prep: '', ref: s.js }, sym: s };
    if (ACTIVE[e.v] !== undefined) return { c: String(ACTIVE[e.v]), t: T('int') };
    if (FLOAT_CONSTANTS[e.v] !== undefined) return { c: String(Math.fround(FLOAT_CONSTANTS[e.v])), t: T('float') };
    const f = this.funcs.get(e.v);
    if (f) { f.used = true; return { c: f.js, t: T('fn'), fn: f }; }
    if (BUILTINS[e.v]) throw new CompileError('«{a}» es una función: falta «(…)»', e.tok, { a: e.v });
    throw new CompileError('«{a}» no está declarado en este ámbito', e.tok, { a: e.v });
  }

  index(e) {
    /* a[i][j]: se baja hasta la base y se van poniendo los índices. */
    const chain = [];
    let base = e;
    while (base.k === 'index') { chain.unshift(base.i); base = base.a; }
    const b = this.expr(base);
    /* `s[i]` de un String SUELTO da un carácter; de un ARRAY de String da
       otra cadena. Sin el `!isArr`, un `String n[3]` se tomaba por un texto
       y se emitía `.charCodeAt()` sobre el array: el micro se paraba con
       «v_n.charCodeAt is not a function». */
    if (b.t.base === 'String' && !isArr(b.t) && chain.length === 1) {
      const i = this.expr(chain[0]);
      return { c: `(${b.c}.charCodeAt(${i.c}) || 0)`, t: T('char') };
    }
    if (b.t.base === 'str' && !isArr(b.t) && chain.length === 1) {
      const i = this.expr(chain[0]);
      return { c: `(${b.c}.charCodeAt(${i.c}) || 0)`, t: T('char') };
    }
    if (!isArr(b.t)) throw new CompileError('«{a}» no es un array', e.tok, { a: base.v || 'la expresión' });
    if (chain.length > b.t.dims.length) throw new CompileError('demasiados índices para el array', e.tok);
    const temps = [];
    let ref = b.c;
    chain.forEach((ix, k) => {
      const r = this.expr(ix);
      if (!isInt(r.t)) throw new CompileError('el índice de un array tiene que ser entero', ix.tok);
      const tmp = this.tmp();
      const len = b.t.dims[k] === null ? `${ref}.length` : b.t.dims[k];
      temps.push(`${tmp} = $ix(${r.c}, ${len}, ${e.tok.line})`);
      ref = `${ref}[${tmp}]`;
    });
    const rest = b.t.dims.slice(chain.length);
    const t = rest.length ? { base: b.t.base, dims: rest } : T(b.t.base);
    const prep = temps.join(', ');
    return { c: `(${prep}, ${ref})`, t, lv: rest.length ? null : { prep, ref } };
  }

  lvalue(e, what) {
    const r = this.expr(e);
    if (!r.lv) {
      if (r.sym && r.sym.isConst) throw new CompileError('«{a}» es const y no se puede modificar', e.tok, { a: e.v });
      throw new CompileError('no se puede {a} eso: no es una variable', e.tok, { a: what });
    }
    return r;
  }

  assign(e) {
    const l = this.lvalue(e.a, 'asignar a');
    const t = l.t;
    const pre = l.lv.prep ? l.lv.prep + ', ' : '';
    if (e.op === '=') {
      const r = this.expr(e.b);
      return { c: `(${pre}${l.lv.ref} = ${this.assignConv(t, r, e.tok)})`, t };
    }
    const op = e.op.slice(0, -1);
    const cur = { c: l.lv.ref, t };
    const r = this.arith(op, cur, this.expr(e.b), e.tok);
    return { c: `(${pre}${l.lv.ref} = ${this.assignConv(t, r, e.tok)})`, t };
  }

  incdec(e) {
    const l = this.lvalue(e.a, e.op === '++' ? 'incrementar' : 'decrementar');
    if (!isNum(l.t)) throw new CompileError('no se puede usar {a} con {b}', e.tok, { a: e.op, b: typeText(l.t) });
    const t = l.t;
    const pre = l.lv.prep ? l.lv.prep + ', ' : '';
    const d = e.op === '++' ? '+ 1' : '- 1';
    if (e.k === 'pre') return { c: `(${pre}${l.lv.ref} = ${conv(t, `${l.lv.ref} ${d}`)})`, t };
    const tmp = this.tmp();
    return { c: `(${pre}${tmp} = ${l.lv.ref}, ${l.lv.ref} = ${conv(t, `${tmp} ${d}`)}, ${tmp})`, t };
  }

  unary(e) {
    const a = this.expr(e.a);
    if (e.op === '!') {
      if (a.t.base === 'void') throw new CompileError('una función void no da valor', e.tok);
      return { c: `(${a.c} ? 0 : 1)`, t: T('bool') };
    }
    if (!isNum(a.t)) throw new CompileError('el operador {a} no vale para {b}', e.tok, { a: e.op, b: typeText(a.t) });
    const t = promote(a.t);
    if (e.op === '~') {
      if (t.base === 'float') throw new CompileError('«~» no vale para float', e.tok);
      return { c: conv(t, `~${a.c}`), t };
    }
    if (e.op === '+') return { c: conv(t, a.c, a.t), t };
    return { c: conv(t, `-(${a.c})`), t };
  }

  binary(e) {
    const op = e.op;
    if (op === '&&' || op === '||') {
      const a = this.cond(e.a), b = this.cond(e.b);
      return { c: `((${a}) ${op} (${b}) ? 1 : 0)`, t: T('bool') };
    }
    return this.arith(op, this.expr(e.a), this.expr(e.b), e.tok);
  }

  /* Operación con las conversiones aritméticas habituales de C. */
  arith(op, a, b, tok) {
    const strLike = t => t.base === 'String' || t.base === 'str' || (isArr(t) && t.base === 'char');
    if (a.t.base === 'String' || b.t.base === 'String') {
      if (op === '+') return { c: `(${this.strOf(a)} + ${this.strOf(b)})`, t: T('String') };
      if (op === '==' || op === '!=') return { c: `(${this.strOf(a)} ${op}= ${this.strOf(b)} ? 1 : 0)`, t: T('bool') };
      if ('<><=>='.includes(op)) return { c: `(${this.strOf(a)} ${op} ${this.strOf(b)} ? 1 : 0)`, t: T('bool') };
      throw new CompileError('el operador {a} no vale para String', tok, { a: op });
    }
    if (strLike(a.t) || strLike(b.t)) {
      throw new CompileError('el operador {a} no vale para cadenas de C; usa String(…) para concatenar', tok, { a: op });
    }
    for (const x of [a, b]) {
      if (!isNum(x.t)) throw new CompileError('el operador {a} no vale para {b}', tok, { a: op, b: typeText(x.t) });
    }
    if (op === '<<' || op === '>>') {
      const t = promote(a.t);
      if (t.base === 'float' || promote(b.t).base === 'float') throw new CompileError('«{a}» no vale para float', tok, { a: op });
      const A = conv(t, a.c, a.t);
      let c;
      if (op === '<<') c = conv(t, `${A} << (${b.c})`);
      else c = t.base === 'ulong' || t.base === 'uint' ? `(${A} >>> (${b.c}))` : `(${A} >> (${b.c}))`;
      return { c, t };
    }
    const t = common(a.t, b.t);
    const A = conv(t, a.c, a.t), B = conv(t, b.c, b.t);
    switch (op) {
      case '+': case '-': return { c: conv(t, `${A} ${op} ${B}`), t };
      case '*':
        if (t.base === 'long' || t.base === 'ulong') return { c: conv(t, `Math.imul(${A}, ${B})`), t };
        return { c: conv(t, `${A} * ${B}`), t };
      case '/':
        if (t.base === 'float') return { c: `$fr(${A} / ${B})`, t };
        return { c: conv(t, `$idiv(${A}, ${B}, ${tok.line})`), t };
      case '%':
        if (t.base === 'float') throw new CompileError('«%» no vale para float (usa fmod)', tok);
        return { c: conv(t, `$imod(${A}, ${B}, ${tok.line})`), t };
      case '&': case '|': case '^':
        if (t.base === 'float') throw new CompileError('«{a}» no vale para float', tok, { a: op });
        return { c: conv(t, `${A} ${op} ${B}`), t };
      case '==': case '!=': case '<': case '>': case '<=': case '>=': {
        const js = op === '==' ? '===' : op === '!=' ? '!==' : op;
        return { c: `(${A} ${js} ${B} ? 1 : 0)`, t: T('bool') };
      }
      default: throw new CompileError('operador desconocido {a}', tok, { a: op });
    }
  }

  /* `attach(pata)`, `write(grados)`, `writeMicroseconds(µs)`, `read()` y
     `detach()`, que es lo que tiene la librería Servo de Arduino. */
  servoCall(handle, method, e) {
    const n = e.args.length;
    const want = (k, ret) => {
      if (n !== k) throw new CompileError('«{a}» espera {b} argumento(s) y recibe {c}', e.tok, { a: method, b: k, c: n });
      const a = n ? this.expr(e.args[0]).c : '';
      return { c: `rt.servo${ret}(${handle}${n ? ', ' + a : ''})`, t: T(n && method !== 'read' ? 'void' : 'int') };
    };
    if (method === 'attach') return want(1, 'Attach');
    if (method === 'detach') return want(0, 'Detach');
    if (method === 'write') return want(1, 'Write');
    if (method === 'writeMicroseconds') return want(1, 'WriteMicroseconds');
    if (method === 'read') return want(0, 'Read');
    throw new CompileError('Servo no tiene «{a}»', e.tok, { a: method });
  }

  /* `begin()`, `readTemperature()` y `readHumidity()`: lo que hace falta de
     la librería DHT. Las dos lecturas devuelven `float`, como la librería. */
  dhtCall(handle, method, e) {
    const n = e.args.length;
    const want = (k, ret, t) => {
      if (n !== k) throw new CompileError('«{a}» espera {b} argumento(s) y recibe {c}', e.tok, { a: method, b: k, c: n });
      const a = n ? this.expr(e.args[0]).c : '';
      return { c: `rt.dht${ret}(${handle}${n ? ', ' + a : ''})`, t: T(t) };
    };
    if (method === 'begin') return want(0, 'Begin', 'void');
    if (method === 'readTemperature') return want(0, 'ReadTemperature', 'float');
    if (method === 'readHumidity') return want(0, 'ReadHumidity', 'float');
    throw new CompileError('DHT no tiene «{a}»', e.tok, { a: method });
  }

  /* `init()`, `begin()`, `backlight()`, `clear()`, `setCursor(c, f)`,
     `print(v)`, `println(v)` y `write(c)`: lo que hace falta de
     `LiquidCrystal_I2C`. `print` formatea igual que `Serial.print`. */
  lcdCall(handle, method, e) {
    const n = e.args.length;
    const arg = i => this.expr(e.args[i]).c;
    if (method === 'print' || method === 'println') {
      if (n === 0) {
        if (method === 'print') {
          throw new CompileError('«{a}» espera {b} argumento(s) y recibe {c}', e.tok, { a: method, b: '1–2', c: 0 });
        }
        return { c: `rt.lcdPrint(${handle}, "", "str", undefined, true)`, t: T('uint') };
      }
      if (n > 2) throw new CompileError('«{a}» espera {b} argumento(s) y recibe {c}', e.tok, { a: method, b: '1–2', c: n });
      const r = this.expr(e.args[0]);
      const kind = isArr(r.t) ? (r.t.base === 'char' || r.t.base === 'uchar' ? 'chararr' : 'arr') : r.t.base;
      if (kind === 'arr' || kind === 'void' || kind === 'fn' || kind === 'servo' || kind === 'dht' || kind === 'lcd') {
        throw new CompileError('print no sabe imprimir {a}', e.args[0].tok, { a: typeText(r.t) });
      }
      const fmt = n > 1 ? arg(1) : 'undefined';
      return {
        c: `rt.lcdPrint(${handle}, ${r.c}, ${JSON.stringify(kind)}, ${fmt}, ${method === 'println'})`,
        t: T('uint')
      };
    }
    if (method === 'write') {
      if (n !== 1) throw new CompileError('«{a}» espera {b} argumento(s) y recibe {c}', e.tok, { a: method, b: 1, c: n });
      return { c: `rt.lcdWrite(${handle}, ${arg(0)})`, t: T('uint') };
    }
    /* Nombre en la librería → nombre en el motor y número de argumentos. */
    const fijo = {
      init: ['Init', 0], begin: ['Begin', 0],
      backlight: ['Backlight', 0], noBacklight: ['NoBacklight', 0],
      display: ['Display', 0], noDisplay: ['NoDisplay', 0],
      cursor: ['CursorOn', 0], noCursor: ['NoCursor', 0],
      blink: ['BlinkOn', 0], noBlink: ['NoBlink', 0],
      clear: ['Clear', 0], home: ['Home', 0],
      setCursor: ['SetCursor', 2]
    }[method];
    if (!fijo) throw new CompileError('LiquidCrystal_I2C no tiene «{a}»', e.tok, { a: method });
    if (n !== fijo[1]) throw new CompileError('«{a}» espera {b} argumento(s) y recibe {c}', e.tok, { a: method, b: fijo[1], c: n });
    const args = Array.from({ length: n }, (_, i) => arg(i));
    return {
      c: `rt.lcd${fijo[0]}(${handle}${args.length ? ', ' + args.join(', ') : ''})`,
      t: T('void')
    };
  }

  /* `begin()`, `show()`, `setPixelColor(i, r, g, b)`, `setPixelColor(i, c)`,
     `Color(r, g, b)`, `fill(c[, primero[, cuántos]])`, `clear()`,
     `setBrightness(v)`, `getBrightness()` y `numPixels()`: lo que hace falta de
     `Adafruit_NeoPixel`. */
  neoCall(handle, method, e) {
    const n = e.args.length;
    const arg = i => this.expr(e.args[i]).c;
    const arity = (k, msg) => {
      if (n !== k) throw new CompileError('«{a}» espera {b} argumento(s) y recibe {c}', e.tok, { a: method, b: k, c: n });
    };
    if (method === 'begin') { arity(0); return { c: `rt.neoBegin(${handle})`, t: T('void') }; }
    if (method === 'show') { arity(0); return { c: `rt.neoShow(${handle})`, t: T('void') }; }
    if (method === 'clear') { arity(0); return { c: `rt.neoClear(${handle})`, t: T('void') }; }
    if (method === 'Color') {
      arity(3);
      return { c: `rt.neoColor(${arg(0)}, ${arg(1)}, ${arg(2)})`, t: T('ulong') };
    }
    if (method === 'setPixelColor') {
      /* Dos formas, como la librería: con los tres colores o con el número que
         devuelve `Color()`. */
      if (n === 4) return { c: `rt.neoSetPixelColor(${handle}, ${arg(0)}, ${arg(1)}, ${arg(2)}, ${arg(3)})`, t: T('void') };
      if (n === 2) return { c: `rt.neoSetPixel(${handle}, ${arg(0)}, ${arg(1)})`, t: T('void') };
      throw new CompileError('«{a}» espera 2 o 4 argumentos y recibe {b}', e.tok, { a: method, b: n });
    }
    if (method === 'fill') {
      if (n < 1 || n > 3) throw new CompileError('«{a}» espera de 1 a 3 argumentos y recibe {b}', e.tok, { a: method, b: n });
      const a = Array.from({ length: n }, (_, i) => arg(i));
      return { c: `rt.neoFill(${handle}, ${a.join(', ')})`, t: T('void') };
    }
    if (method === 'setBrightness') { arity(1); return { c: `rt.neoBrightness(${handle}, ${arg(0)})`, t: T('void') }; }
    if (method === 'getBrightness') { arity(0); return { c: `rt.neoGetBrightness(${handle})`, t: T('uchar') }; }
    if (method === 'numPixels') { arity(0); return { c: `rt.neoNumPixels(${handle})`, t: T('uint') }; }
    throw new CompileError('Adafruit_NeoPixel no tiene «{a}»', e.tok, { a: method });
  }

  strOf(r) {
    if (r.t.base === 'String') return r.c;
    if (r.t.base === 'char' && !isArr(r.t)) return `$chr(${r.c})`;
    return `$str(${r.c})`;
  }

  call(e) {
    let name = null;
    let obj = null;
    /* Un método de un `Servo` declarado: va al motor, no a la tabla de
       miembros de nadie. Se mira ANTES de nada porque `expr(myservo)` no
       sabría qué hacer con un manejador. */
    if (e.f.k === 'member' && e.f.a.k === 'id' && this.servos.has(e.f.a.v)) {
      /* El nombre del sketch no es el del JavaScript generado (`sv_brazo`). */
      const sym = this.lookup(e.f.a.v);
      return this.servoCall(sym && sym.js ? sym.js : e.f.a.v, e.f.m, e);
    }
    /* Y lo mismo con un `DHT` declarado: `dht.begin()` va al motor. */
    if (e.f.k === 'member' && e.f.a.k === 'id' && this.dhts.has(e.f.a.v)) {
      const sym = this.lookup(e.f.a.v);
      return this.dhtCall(sym && sym.js ? sym.js : e.f.a.v, e.f.m, e);
    }
    /* Y con un `LiquidCrystal_I2C`: `lcd.print()` va al motor, que lo escribe
       en la memoria de la pieza. */
    if (e.f.k === 'member' && e.f.a.k === 'id' && this.lcds.has(e.f.a.v)) {
      const sym = this.lookup(e.f.a.v);
      return this.lcdCall(sym && sym.js ? sym.js : e.f.a.v, e.f.m, e);
    }
    /* Y con una tira: `tira.show()` vuelca el búfer en la pieza. */
    if (e.f.k === 'member' && e.f.a.k === 'id' && this.neos.has(e.f.a.v)) {
      const sym = this.lookup(e.f.a.v);
      return this.neoCall(sym && sym.js ? sym.js : e.f.a.v, e.f.m, e);
    }
    if (e.f.k === 'id') name = e.f.v;
    else if (e.f.k === 'member' && e.f.a.k === 'id' && e.f.a.v === 'Serial') name = 'Serial.' + e.f.m;
    else if (e.f.k === 'member') { obj = this.expr(e.f.a); name = e.f.m; }
    else throw new CompileError('llamada no válida', e.tok);

    if (obj) return this.method(obj, name, e);
    if (name === 'String') {
      if (e.args.length > 2) throw new CompileError('String(…) admite uno o dos argumentos', e.tok);
      if (!e.args.length) return { c: '""', t: T('String') };
      const a = this.expr(e.args[0]);
      const base = e.args[1] ? this.expr(e.args[1]).c : 'undefined';
      return { c: `$str(${a.c}, ${JSON.stringify(a.t.base)}, ${base})`, t: T('String') };
    }

    const user = this.funcs.get(name);
    if (user) {
      user.used = true;
      if (e.args.length !== user.params.length) {
        throw new CompileError('«{a}» espera {b} argumento(s) y recibe {c}', e.tok, { a: name, b: user.params.length, c: e.args.length });
      }
      const args = e.args.map((a, i) => {
        const r = this.expr(a);
        const pt = user.params[i];
        if (isArr(pt)) {
          if (!isArr(r.t)) throw new CompileError('el argumento {a} de «{b}» tiene que ser un array', a.tok, { a: i + 1, b: name });
          return r.c;
        }
        return this.assignConv(pt, r, a.tok);
      });
      return { c: `(yield* ${user.js}(${args.join(', ')}))`, t: user.ret };
    }

    const b = BUILTINS[name];
    if (!b) {
      if (name.startsWith('Serial.')) throw new CompileError('Serial no tiene «{a}»', e.tok, { a: name.slice(7) });
      throw new CompileError('«{a}» no está declarado en este ámbito', e.tok, { a: name });
    }
    const min = b.min !== undefined ? b.min : b.ps.length;
    if (e.args.length < min || e.args.length > b.ps.length) {
      throw new CompileError('«{a}» espera {b} argumento(s) y recibe {c}', e.tok, { a: name, b: min === b.ps.length ? min : min + '–' + b.ps.length, c: e.args.length });
    }
    const rs = e.args.map(a => this.expr(a));

    if (b.print) {
      if (!rs.length) return { c: `rt.serialPrint("", "str", undefined, true)`, t: T('uint') };
      const r = rs[0];
      const kind = isArr(r.t) ? (r.t.base === 'char' || r.t.base === 'uchar' ? 'chararr' : 'arr') : r.t.base;
      if (kind === 'arr' || kind === 'void' || kind === 'fn') throw new CompileError('Serial.print no sabe imprimir {a}', e.args[0].tok, { a: typeText(r.t) });
      const fmt = rs[1] ? rs[1].c : 'undefined';
      return { c: `rt.serialPrint(${r.c}, ${JSON.stringify(kind)}, ${fmt}, ${name === 'Serial.println'})`, t: T('uint') };
    }
    if (name === 'Serial.write') {
      const r = rs[0];
      const kind = isArr(r.t) ? 'chararr' : r.t.base === 'str' || r.t.base === 'String' ? 'str' : 'byte';
      return { c: `rt.serialWrite(${r.c}, ${JSON.stringify(kind)})`, t: T('uint') };
    }
    if (b.lv) {
      /* bitSet(x, n) y compañía MODIFICAN su primer argumento. */
      const l = this.lvalue(e.args[0], 'modificar');
      if (!isInt(l.t)) throw new CompileError('«{a}» necesita una variable entera', e.tok, { a: name });
      const pre = l.lv.prep ? l.lv.prep + ', ' : '';
      const n = conv(T('uchar'), rs[1].c, rs[1].t);
      let val;
      if (name === 'bitSet') val = `${l.lv.ref} | (1 << ${n})`;
      else if (name === 'bitClear') val = `${l.lv.ref} & ~(1 << ${n})`;
      else val = `(${rs[2].c}) ? (${l.lv.ref} | (1 << ${n})) : (${l.lv.ref} & ~(1 << ${n}))`;
      return { c: `(${pre}${l.lv.ref} = ${conv(l.t, val)})`, t: l.t };
    }
    if (name === 'attachInterrupt') {
      if (rs[1].t.base !== 'fn') throw new CompileError('el segundo argumento de attachInterrupt es el nombre de una función', e.args[1].tok);
      if (rs[1].fn.params.length) throw new CompileError('la función de una interrupción no lleva parámetros', e.args[1].tok);
      return { c: `rt.attachInterrupt(${rs[0].c}, ${rs[1].c}, ${rs[2].c})`, t: T('void') };
    }
    /* Genéricas: min, max, abs, constrain, sq trabajan en el tipo común
       de sus argumentos (en Arduino son macros). */
    if (b.r === null) {
      for (const r of rs) if (!isNum(r.t)) throw new CompileError('«{a}» necesita números', e.tok, { a: name });
      const t = rs.slice(1).reduce((acc, r) => common(acc, r.t), promote(rs[0].t));
      const A = rs.map(r => conv(t, r.c, r.t));
      let c;
      if (name === 'min') c = `Math.min(${A[0]}, ${A[1]})`;
      else if (name === 'max') c = `Math.max(${A[0]}, ${A[1]})`;
      else if (name === 'abs') c = conv(t, `Math.abs(${A[0]})`);
      else if (name === 'sq') c = t.base === 'float' ? `$fr(${A[0]} * ${A[0]})` : conv(t, `Math.imul(${A[0]}, ${A[0]})`);
      else c = `Math.min(Math.max(${A[0]}, ${A[1]}), ${A[2]})`;
      return { c, t };
    }
    const args = rs.map((r, i) => {
      const pt = b.ps[i];
      if (!pt || pt.base === 'fn') return r.c;
      if (!isNum(r.t)) throw new CompileError('el argumento {a} de «{b}» tiene que ser un número, no {c}', e.args[i].tok, { a: i + 1, b: name, c: typeText(r.t) });
      return conv(pt, r.c, r.t);
    });
    const callJs = `rt.${name.replace('.', '_')}(${args.join(', ')})`;
    return { c: b.gen ? `(yield* ${callJs})` : callJs, t: b.r };
  }

  /* Métodos de String. */
  method(obj, name, e) {
    if (obj.t.base !== 'String') throw new CompileError('{a} no tiene el método «{b}»', e.tok, { a: typeText(obj.t), b: name });
    const a = e.args.map(x => this.expr(x));
    const s = obj.c;
    switch (name) {
      case 'length': return { c: `${s}.length`, t: T('uint') };
      case 'toInt': return { c: `((parseInt(${s}, 10) || 0) | 0)`, t: T('long') };
      case 'toFloat': return { c: `$fr(parseFloat(${s}) || 0)`, t: T('float') };
      case 'charAt': return { c: `(${s}.charCodeAt(${a[0].c}) || 0)`, t: T('char') };
      case 'indexOf': return { c: `${s}.indexOf(${this.strOf(a[0])})`, t: T('int') };
      case 'substring': return { c: `${s}.substring(${a[0].c}${a[1] ? ', ' + a[1].c : ''})`, t: T('String') };
      case 'equals': return { c: `(${s} === ${this.strOf(a[0])} ? 1 : 0)`, t: T('bool') };
      case 'startsWith': return { c: `(${s}.startsWith(${this.strOf(a[0])}) ? 1 : 0)`, t: T('bool') };
      case 'endsWith': return { c: `(${s}.endsWith(${this.strOf(a[0])}) ? 1 : 0)`, t: T('bool') };
      case 'toUpperCase': case 'toLowerCase': case 'trim': {
        if (!obj.lv) throw new CompileError('{a}() necesita una variable String', e.tok, { a: name });
        const js = name === 'trim' ? 'trim' : name;
        return { c: `(${obj.lv.ref} = ${s}.${js}(), 0)`, t: T('void') };
      }
      case 'concat': {
        if (!obj.lv) throw new CompileError('concat() necesita una variable String', e.tok);
        return { c: `(${obj.lv.ref} = ${s} + ${this.strOf(a[0])}, 1)`, t: T('bool') };
      }
      default: throw new CompileError('String no tiene el método «{a}»', e.tok, { a: name });
    }
  }
}

function retType(type) {
  if (type.ptr) throw new CompileError('una función no puede devolver un puntero en el simulador', type.tok);
  return T(type.base);
}

function paramType(p, gen) {
  const t = T(p.type.base === 'str' && p.dims ? 'char' : p.type.base);
  if (p.type.base === 'str' && !p.dims) return T('str');
  if (p.type.ptr && !p.dims) throw new CompileError('los punteros no están admitidos en el simulador', p.name);
  if (p.dims) {
    t.dims = p.dims.map((d, i) => {
      if (d === null || d === undefined) {
        if (i > 0) throw new CompileError('sólo la primera dimensión de un parámetro array se puede dejar vacía', p.name);
        return null;
      }
      return gen.constEval(d);
    });
  }
  return t;
}

/* Número literal con el tipo que le da C: decimal → int si cabe en 16
   bits, si no long, si no unsigned long; hexadecimal/binario puede ser
   unsigned int antes que long. Sufijos U y L. */
function parseNum(e) {
  const raw = e.v;
  /* El sufijo va **pegado a un número decimal**: `0xFF` acaba en dos `F` que
     son dígitos, no sufijo de `float`, y buscar `[fF]$` a pelo dejaba el
     cuerpo en `0x` y el número en `NaN` (`byte v = 0xFF` daba 0, en verde).
     En hexadecimal y binario el sufijo son las letras de detrás de la cifra;
     en decimal, `u`/`l`/`f` pegadas al final. */
  const hexBin = /^0[xX][0-9a-fA-F]*|^0[bB][01]*/.exec(raw);
  const cola = hexBin ? raw.slice(hexBin[0].length) : raw;
  const suf = (/^[uUlL]+$/.test(cola) ? cola : (/[uUlL]+$/.exec(raw) || [''])[0]).toLowerCase();
  const body = raw.slice(0, raw.length - suf.length);
  if (e.f) return { v: Math.fround(parseFloat(body)), t: T('float'), f: true };
  let v;
  let hexy = false;
  if (/^0[xX]/.test(body)) { v = parseInt(body.slice(2), 16); hexy = true; }
  else if (/^0[bB]/.test(body)) { v = parseInt(body.slice(2), 2); hexy = true; }
  else if (/^0[0-7]+$/.test(body)) { v = parseInt(body, 8); hexy = true; }
  else v = parseInt(body, 10);
  if (v > 0xFFFFFFFF) throw new CompileError('el número {a} no cabe en 32 bits', e.tok, { a: raw });
  const u = suf.includes('u'), l = suf.includes('l');
  let t;
  if (u && l) t = 'ulong';
  else if (l) t = v <= 0x7FFFFFFF ? 'long' : 'ulong';
  else if (u) t = v <= 0xFFFF ? 'uint' : 'ulong';
  else if (v <= 0x7FFF) t = 'int';
  else if (hexy && v <= 0xFFFF) t = 'uint';
  else if (v <= 0x7FFFFFFF) t = 'long';
  else t = 'ulong';
  return { v, t: T(t), f: false };
}

export { CompileError };
