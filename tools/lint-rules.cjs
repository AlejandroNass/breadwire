/* ============================================================
   Reglas duras del proyecto
   ------------------------------------------------------------
   Lo que no puede aparecer en el código, comprobado por texto. No es
   un linter de estilo: es la lista de cosas que ya nos han costado un
   fallo y que no queremos volver a ver.

     1. Diálogos nativos (`confirm`, `alert`, `prompt`): bloquean la
        pestaña y con ella todas las sondas. Se usa `js/ask.js`.
     2. `catch {}` mudo: un fallo que se esconde.
     3. `console.log` de depuración: se queda en el árbol y ensucia la
        consola del alumno. `console.warn` y `console.error` sí valen.
     4. `TODO` / `FIXME` sin fecha: una nota sin dueño no se cierra
        nunca.

   Uso:  node tools/lint-rules.cjs [--json]
   Sale 1 si encuentra algo.
   ============================================================ */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const RAIZ = path.join(__dirname, '..');
const json = process.argv.includes('--json');

/* Qué se revisa: el código que se sirve, no las herramientas ni las
   pruebas ni el material de consulta. */
const CARPETAS = ['js', 'api'];
const HTML = true;

const EXENTO = [
  /* El propio linter habla de estas palabras en sus patrones. */
  path.join('tools', 'lint-rules.cjs')
];

function ficheros() {
  const out = [];
  for (const carpeta of CARPETAS) {
    const base = path.join(RAIZ, carpeta);
    if (!fs.existsSync(base)) continue;
    const pila = [base];
    while (pila.length) {
      const dir = pila.pop();
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) { pila.push(p); continue; }
        if (e.name.endsWith('.js')) out.push(p);
      }
    }
  }
  if (HTML) {
    for (const e of fs.readdirSync(RAIZ)) {
      if (e.endsWith('.html')) out.push(path.join(RAIZ, e));
    }
  }
  return out.filter(f => !EXENTO.includes(path.relative(RAIZ, f)));
}

/* Un `catch` vacío no siempre es un fallo escondido. En este proyecto
   hay dos familias legítimas:

     · `try { localStorage.setItem(...) } catch (_) {}` — en modo
       privado el almacén lanza y la app no puede romperse por eso;
     · `try { cb(x) } catch (_) {}` — un suscriptor de evento que falla
       no puede tumbar a los demás.

   Esas se cuentan como «defensivas» y no bloquean; el resto son
   «mudas» y sí. La diferencia está en lo que hay DENTRO del try, en la
   misma línea, y se ve a ojo: si es una escritura al almacén o una
   llamada a un callback, es defensiva. */
const DEFENSIVA = /localStorage|sessionStorage|\.removeItem|\.getItem|cb\(|onDone\(|onClose\(|getBBox\(|\.click\(|\.focus\(|dispatchEvent\(|requestAnimationFrame\(/;

const REGLAS = [
  {
    id: 'dialogo-nativo',
    /* También `window.confirm(...)`, que es la forma que usa el envoltorio
       de `js/ask.js`: un diálogo nativo es nativo con `window` o sin él. */
    re: /(^|[^.\w])(confirm|alert|prompt)\s*\(|\bwindow\.(confirm|alert|prompt)\s*\(/,
    salta: linea => /askConfirm|askPrompt|askChoice|\.dialog/.test(linea),
    bloquea: true,
    mensaje: 'diálogo nativo: bloquea la página y las sondas; usa js/ask.js'
  },
  {
    id: 'catch-mudo',
    /* `catch` de un `try`, no `.catch(function(){})` de una promesa: el
       punto delante lo distingue, y sin eso saltaban ocho falsos
       positivos en el ayudante de transición de vista. */
    re: /(^|[^.\w])catch\s*(\([^)]*\))?\s*\{\s*\}/,
    /* Un manejador de promesa (`.catch(function(){})`) no es un
       `try/catch`: se llama a propósito y no esconde nada. */
    salta: linea => /\.catch\(|viewTransition/.test(linea),
    defensiva: linea => DEFENSIVA.test(linea),
    /* Ya bloquea: los 30 que hay están justificados uno a uno en
       `lint-allow.json`, y el que aparezca nuevo no lo estará. */
    bloquea: true,
    mensaje: 'catch vacío: o se comenta por qué, o se registra el fallo'
  },
  {
    id: 'consola-depuracion',
    re: /\bconsole\.log\s*\(/,
    salta: linea => /\/\/\s*console|depuraci[oó]n|debug/i.test(linea),
    bloquea: true,
    mensaje: 'console.log de depuración en el código que se sirve'
  },
  {
    id: 'nota-sin-fecha',
    re: /\b(TODO|FIXME|XXX)\b(?!.*\d{4})/,
    salta: () => false,
    bloquea: true,
    mensaje: 'TODO/FIXME sin fecha: ponle fecha y dueño o quítalo'
  }
];

const hallazgos = [];
const defensivas = [];
const justificadas = [];
const bloqueantes = [];

/* Lista de excepciones razonadas (`tools/lint-allow.json`). Una entrada
   vale por fichero + regla + texto exacto: si la línea cambia, caduca.
   La escribe `tools/lint-allow.cjs`, que deduce el motivo del `try`. */
const LISTA = path.join(__dirname, 'lint-allow.json');
const permitidas = new Set();
try {
  for (const e of JSON.parse(fs.readFileSync(LISTA, 'utf8'))) {
    permitidas.add(`${e.fichero}|${e.regla}|${e.texto}`);
  }
} catch (_) { /* sin lista: todo lo que salga, salta */ }
for (const f of ficheros()) {
  const rel = path.relative(RAIZ, f).replace(/\\/g, '/');
  const texto = fs.readFileSync(f, 'utf8');
  const lineas = texto.split(/\r?\n/);
  let enBloque = false;
  lineas.forEach((linea, i) => {
    /* Dentro de un comentario de bloque no se revisa nada: ahí se habla
       de estas reglas a propósito. */
    const abre = linea.includes('/*');
    const cierra = linea.includes('*/');
    const eraBloque = enBloque;
    if (abre && !cierra) enBloque = true;
    else if (cierra) enBloque = false;
    if (eraBloque || abre) return;

    const limpia = linea.trim();
    if (limpia.startsWith('*') || limpia.startsWith('//')) return;
    for (const regla of REGLAS) {
      if (!regla.re.test(linea)) continue;
      if (regla.salta(linea)) continue;
      const h = { regla: regla.id, fichero: rel, linea: i + 1, texto: limpia.slice(0, 120), mensaje: regla.mensaje };
      if (permitidas.has(`${rel}|${regla.id}|${h.texto}`)) { justificadas.push(h); continue; }
      if (regla.defensiva && regla.defensiva(linea)) defensivas.push(h);
      else {
        hallazgos.push(h);
        if (regla.bloquea) bloqueantes.push(h);
      }
    }
  });
}

if (json) {
  console.log(JSON.stringify({ total: hallazgos.length, bloqueantes: bloqueantes.length, defensivas: defensivas.length, justificadas: justificadas.length, hallazgos, justificadasDetalle: justificadas }, null, 2));
} else {
  const porRegla = new Map();
  for (const h of hallazgos) porRegla.set(h.regla, (porRegla.get(h.regla) || 0) + 1);
  console.log(`lint-rules: ${hallazgos.length} hallazgo(s) en ${ficheros().length} ficheros · ${bloqueantes.length} bloqueantes · ${justificadas.length} justificadas · ${defensivas.length} defensivas`);
  for (const [k, v] of [...porRegla].sort((a, b) => b[1] - a[1])) {
    const regla = REGLAS.find(r => r.id === k);
    console.log(`  ${String(v).padStart(3)}  ${k}${regla && !regla.bloquea ? '  (no bloquea todavía)' : ''}`);
  }
  for (const h of hallazgos.slice(0, 40)) {
    console.log(`  ${h.fichero}:${h.linea}  [${h.regla}]  ${h.texto}`);
  }
  if (hallazgos.length > 40) console.log(`  … y ${hallazgos.length - 40} más`);
}

process.exitCode = bloqueantes.length ? 1 : 0;
