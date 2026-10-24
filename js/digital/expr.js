/* ============================================================
   Electrónica digital · expresiones booleanas
   ------------------------------------------------------------
   Convierte lo que escribe el usuario en un árbol de operaciones.
   Acepta la notación de los libros (Floyd cap. 4, Tocci cap. 3), la
   de programación y la de Logisim-evolution, porque cada cátedra usa
   la suya y no hay razón para rechazar ninguna:

       A·B + C'          notación de libro (punto, comilla)
       A*B | ~C          notación de código
       A AND B OR NOT C  palabras
       A&B + !C          C
       AB + A'B          producto implícito (AB = A·B)
       A ^ B, A ⊕ B      XOR
       A = B, A ≡ B      XNOR (iguales)
       A != B, A ≠ B     XOR
       ¬A, ˜A, -A        NOT prefijo
       NAND(A, B)        forma de función, con dos o más argumentos
       AND(A, B, C)      idem para AND/OR/XOR/NOR/XNOR

   Operadores, de mayor a menor precedencia:

       '  ~ ! ¬ ˜ -        (NOT)
       ·  ⋅  ∙  *  &  ∧    (AND, y el producto implícito AB)
       ^  ⊕  ⊻  ≠          (XOR)
       +  |  ∨  ⋁          (OR)
       =  ≡  ⇔  ⊙          (XNOR)

   Logisim da a `+` y a `*` la MISMA precedencia (su «notación
   matemática»), así que allí `A+B*C` se lee `(A+B)*C`. Aquí se usa la
   precedencia de siempre —`·` pega más que `+`— porque es lo que
   espera cualquiera que escriba una función booleana, y coincide con
   Logisim en todo lo que no sea mezclar `+` con `*` sin paréntesis.
   ============================================================ */

/* Palabras -> símbolo. El orden importa: XNOR antes que XOR, y
   NAND/NOR antes que AND/OR, o se comerían el trozo de dentro. */
const OP_WORDS = [
  [/\bXNOR\b/gi, '≡'],
  [/\bXOR\b/gi, '^'],
  [/\bNAND\b/gi, '⊼'],
  [/\bNOR\b/gi, '⊽'],
  [/\bAND\b/gi, '·'],
  [/\bOR\b/gi, '+'],
  [/\bNOT\b/gi, '~'],
  [/\bEQUALS\b/gi, '≡']
];

/* Deja la cadena en la forma canónica que entiende el analizador. */
export function normalize(src) {
  let s = String(src || '');
  for (const [re, to] of OP_WORDS) s = s.replace(re, to);
  s = s
    /* Dos caracteres primero, que si no `!=` se parte en `!` y `=`. */
    .replace(/!=/g, '^')
    .replace(/==/g, '≡')
    .replace(/=/g, '≡')
    .replace(/&&/g, '·')
    .replace(/\|\|/g, '+')
    /* Un carácter. */
    .replace(/[∧⋀&]/g, '·')
    .replace(/[∨⋁∥|]/g, '+')
    .replace(/[¬˜!]/g, '~')
    .replace(/[⊕⊻≠≢]/g, '^')
    .replace(/[⊙⇔↔]/g, '≡')
    .replace(/[⋅∙]/g, '·')
    .replace(/[\[\]]/g, m => (m === '[' ? '(' : ')'))
    .replace(/[⊤]/g, '1')
    .replace(/[⊥]/g, '0');
  return s;
}

function tokenize(src) {
  const s = normalize(src);
  const out = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) { i++; continue; }
    if (/[A-Za-z]/.test(c)) {
      let j = i;
      while (j < s.length && /[A-Za-z0-9_]/.test(s[j])) j++;
      const word = s.slice(i, j);
      /* «AB» es A·B (producto implícito, como se escribe en los libros);
         «S1» o «IN_1» son un solo nombre, porque llevan dígitos. La regla
         es la de siempre: una variable es UNA letra mayúscula. */
      if (/^[A-Z]{2,}$/.test(word)) {
        for (const ch of word) out.push({ t: 'var', v: ch });
      } else {
        out.push({ t: 'var', v: word });
      }
      i = j;
      continue;
    }
    if (/[01]/.test(c)) { out.push({ t: 'num', v: c === '1' ? 1 : 0 }); i++; continue; }
    if (c === ',') { out.push({ t: ',' }); i++; continue; }
    if ('·+^~()\'⊼⊽≡'.includes(c)) { out.push({ t: c }); i++; continue; }
    throw new Error('Símbolo no válido: «' + c + '»');
  }
  return out;
}

/* ---------- analizador ---------- */
export function parse(src) {
  const toks = tokenize(src);
  let p = 0;

  const peek = () => toks[p];
  const eat = t => { if (toks[p] && toks[p].t === t) { p++; return true; } return false; };

  function parseEq() {
    let a = parseOr();
    while (peek() && peek().t === '≡') {
      p++;
      a = { op: 'xnor', a, b: parseOr() };
    }
    return a;
  }

  function parseOr() {
    let a = parseXor();
    while (peek() && (peek().t === '+' || peek().t === '⊽')) {
      const op = toks[p].t === '+' ? 'or' : 'nor';
      p++;
      a = { op, a, b: parseXor() };
    }
    return a;
  }

  function parseXor() {
    let a = parseAnd();
    while (peek() && peek().t === '^') {
      p++;
      a = { op: 'xor', a, b: parseAnd() };
    }
    return a;
  }

  function parseAnd() {
    let a = parseUnary();
    for (;;) {
      const t = peek();
      if (!t) break;
      if (t.t === '·' || t.t === '⊼') {
        const op = t.t === '·' ? 'and' : 'nand';
        p++;
        a = { op, a, b: parseUnary() };
        continue;
      }
      /* Producto implícito: AB, A(B+C), A~B… */
      if (t.t === 'var' || t.t === 'num' || t.t === '(' || t.t === '~') {
        a = { op: 'and', a, b: parseUnary() };
        continue;
      }
      break;
    }
    return a;
  }

  function parseUnary() {
    if (eat('~')) return { op: 'not', a: parseUnary() };
    return parsePostfix();
  }

  function parsePostfix() {
    let a = parsePrimary();
    while (eat("'")) a = { op: 'not', a };
    return a;
  }

  /* Forma de función: `NAND(A, B)`, `AND(A, B, C)`… Es como se escribe
     en la pizarra y en los enunciados, y `normalize` ya ha convertido
     el nombre en símbolo. Sólo se dispara cuando el símbolo aparece
     donde debería haber un operando: `A · (B)` sigue siendo infijo. */
  const FUNC_OPS = { '⊼': 'nand', '⊽': 'nor', '≡': 'xnor', '·': 'and', '+': 'or', '^': 'xor' };

  function parseCall() {
    const op = FUNC_OPS[toks[p].t];
    p++;
    if (!eat('(')) return null;
    const args = [parseEq()];
    while (eat(',')) args.push(parseEq());
    if (!eat(')')) throw new Error('Falta cerrar un paréntesis');
    /* Con un solo argumento: `NAND(A)` es `~A` y `AND(A)` es `A`. */
    if (args.length === 1) {
      return (op === 'and' || op === 'or' || op === 'xor') ? args[0] : { op: 'not', a: args[0] };
    }
    /* Tres o más argumentos se encadenan por la izquierda: `AND(A,B,C)`
       es `(A·B)·C`, que la determinación vuelve a fundir en una AND de
       tres entradas. */
    return args.slice(1).reduce((a, b) => ({ op, a, b }), args[0]);
  }

  function parsePrimary() {
    const t = peek();
    if (!t) throw new Error('Falta un operando');
    if (FUNC_OPS[t.t] && toks[p + 1] && toks[p + 1].t === '(') {
      const call = parseCall();
      if (call) return call;
    }
    if (t.t === '(') {
      p++;
      const a = parseEq();
      if (!eat(')')) throw new Error('Falta cerrar un paréntesis');
      return a;
    }
    if (t.t === 'var') { p++; return { op: 'var', name: t.v }; }
    if (t.t === 'num') { p++; return { op: 'const', value: t.v }; }
    throw new Error('No esperaba «' + t.t + '»');
  }

  const ast = parseEq();
  if (p < toks.length) throw new Error('Sobra texto al final de la expresión');
  return ast;
}

/* ---------- evaluación ---------- */
export function evalAst(ast, env) {
  switch (ast.op) {
    case 'var': return env[ast.name] ? 1 : 0;
    case 'const': return ast.value;
    case 'not': return evalAst(ast.a, env) ? 0 : 1;
    case 'and': return (evalAst(ast.a, env) && evalAst(ast.b, env)) ? 1 : 0;
    case 'or': return (evalAst(ast.a, env) || evalAst(ast.b, env)) ? 1 : 0;
    case 'xor': return evalAst(ast.a, env) ^ evalAst(ast.b, env);
    case 'nand': return (evalAst(ast.a, env) && evalAst(ast.b, env)) ? 0 : 1;
    case 'nor': return (evalAst(ast.a, env) || evalAst(ast.b, env)) ? 0 : 1;
    case 'xnor': return evalAst(ast.a, env) ^ evalAst(ast.b, env) ? 0 : 1;
    default: return 0;
  }
}

/* Variables de la expresión, en orden de aparición. */
export function varsOf(ast, out = []) {
  if (!ast) return out;
  if (ast.op === 'var' && !out.includes(ast.name)) out.push(ast.name);
  if (ast.a) varsOf(ast.a, out);
  if (ast.b) varsOf(ast.b, out);
  return out;
}

/* ---------- escritura ---------- */
const SYM = { and: '·', or: '+', xor: '^', nand: '⊼', nor: '⊽', xnor: '≡' };

/* Devuelve la expresión con los paréntesis mínimos. */
export function astToString(ast, parentPrec = 0) {
  const prec = { or: 1, nor: 1, xor: 2, xnor: 2, and: 3, nand: 3, not: 4 };
  if (!ast) return '';
  if (ast.op === 'var') return ast.name;
  if (ast.op === 'const') return String(ast.value);
  if (ast.op === 'not') {
    /* La comilla solo hace falta con paréntesis cuando el operando es
       compuesto: ~A y ~(A+B), no ~A+B. */
    const simple = ast.a.op === 'var' || ast.a.op === 'const';
    const inner = simple ? astToString(ast.a, 0) : '(' + astToString(ast.a, 0) + ')';
    return '~' + inner;
  }
  const p = prec[ast.op] || 3;
  const a = astToString(ast.a, p);
  const b = astToString(ast.b, p + 1);
  const txt = a + SYM[ast.op] + b;
  return p < parentPrec ? '(' + txt + ')' : txt;
}

/* Tabla de verdad completa de un árbol. */
export function truthTableFromAst(ast, vars) {
  const rows = [];
  const n = vars.length;
  for (let i = 0; i < (1 << n); i++) {
    const env = {};
    for (let b = 0; b < n; b++) env[vars[b]] = (i >> (n - 1 - b)) & 1;
    rows.push({ bits: vars.map(v => env[v]), out: evalAst(ast, env) ? 1 : 0 });
  }
  return rows;
}
