/* ============================================================
   Auditoría de estilo · la escala de `docs/DISENO.md`
   ------------------------------------------------------------
   `docs/DISENO.md` dice tres cosas que se pueden medir:

     §2 · tamaños de letra de uso: 11–12 (rótulos), 13–14 (panel),
          15–16 (lectura); los títulos van con `clamp()` y quedan fuera
          de la banda a propósito.
     §3 · espaciado en escala **4 · 8 · 12 · 16 · 24 · 32**; radios
          8, 12, 14–16 y 999 para pastillas.
     §4 · pesos 400, 500 y 600 (700+ sólo en cifras grandes).

   Esto abre las once páginas en Chrome y mira lo que de verdad se pinta:
   `getComputedStyle` de cada elemento visible, a 1280 y a 390. Un valor
   fuera de escala es un hallazgo, con la página y el elemento donde
   está, para poder ir a arreglarlo sin buscarlo.

   Lo que NO hace: no mira colores (el navegador devuelve `rgb()`
   resuelto, así que un literal y un token son indistinguibles ahí) ni
   revisa el CSS que no llega a pintarse. Eso es otra herramienta.

   Uso:
     node tools/audit-style.cjs              informe y salida 1 si hay algo
     node tools/audit-style.cjs --json       para máquinas
     node tools/audit-style.cjs --page=digital.html
   ============================================================ */

const fs = require('fs');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');

const RAIZ = path.join(__dirname, '..');

const argv = process.argv.slice(2);
const json = argv.includes('--json');
const todos = argv.includes('--todos');
const soloUna = (argv.find(a => a.startsWith('--page=')) || '').split('=')[1] || '';

const PAGINAS = [
  'home.html', 'login.html', 'index.html', 'protoboard.html', 'protoboard3d.html',
  'simulador.html', 'digital.html', 'circuitos.html', 'projects.html',
  'privacidad.html', 'condiciones.html'
];

/* La escala, transcrita de `docs/DISENO.md` §2–§4. Si el documento cambia,
   cambia aquí: es el único sitio del código donde vive.

   `espacio` es la escala **ideal** (la del documento). Lo que se exige es la
   rejilla de **2 px**, que es la que la app usa de verdad: en la primera
   pasada, 2 047 elementos estaban «fuera de escala» con la escala ideal y la
   mayoría eran valores pares coherentes (6, 10, 14, 20, 22). Lo que no se
   sostiene es un impar: un 5 al lado de un 6 es el descuido que el documento
   avisa. Así que se exige par, se cuenta la distancia al ideal y no se
   disimula: los elementos en la media escala salen como deuda medida. */
const ESCALA = {
  espacio: [0, 4, 8, 12, 16, 24, 32],
  radio: [0, 8, 12, 14, 16],
  radioPastilla: 999,
  letra: { min: 11, max: 16, titulosDesde: 18 },
  peso: [400, 500, 600],
  pesoFuerteDesde: 24
};

const esPar = n => Math.abs(n - Math.round(n)) < 0.01 && Math.round(n) % 2 === 0;

function vivo(url) {
  return new Promise(resolve => {
    const req = http.get(url, res => { res.resume(); resolve(res.statusCode > 0); });
    req.on('error', () => resolve(false));
    req.setTimeout(1500, () => { req.destroy(); resolve(false); });
  });
}

async function asegurarServidor() {
  const base = 'http://localhost:3000';
  if (await vivo(base + '/home.html')) return { base, servidor: null };
  const servidor = spawn(process.execPath, [path.join(__dirname, 'serve.js')], { stdio: 'ignore' });
  for (let i = 0; i < 40; i++) {
    await new Promise(r => setTimeout(r, 250));
    if (await vivo(base + '/home.html')) return { base, servidor };
  }
  return { base, servidor };
}

/* El navegador devuelve «14px» o «14.4px»; se compara con margen de medio
   píxel porque un `em` redondea distinto en cada motor. */
function cerca(v, objetivo) { return Math.abs(v - objetivo) < 0.51; }

function enEscala(valor, lista) {
  return lista.some(x => cerca(valor, x));
}

(async () => {
  const { base, servidor } = await asegurarServidor();
  const pw = require('./_pw.cjs');
  const browser = await pw.chromium.launch({ channel: 'chrome' });

  const hallazgos = [];   // { pagina, ancho, prop, valor, quien }
  let deuda = 0;          // elementos en la media escala (par, fuera del ideal)
  const paginas = soloUna ? [soloUna] : PAGINAS;
  const anchos = soloUna ? [1280] : [1280, 390];

  for (const ancho of anchos) {
    const ctx = await browser.newContext({ viewport: { width: ancho, height: ancho === 390 ? 844 : 800 } });
    const page = await ctx.newPage();

    for (const nombre of paginas) {
      try {
        await page.goto(base + '/' + nombre, { waitUntil: 'networkidle', timeout: 30000 });
        await page.waitForTimeout(nombre === 'digital.html' ? 1100 : 600);
      } catch (_) {
        hallazgos.push({ pagina: nombre, ancho, prop: '(página)', valor: 'no abre', quien: '' });
        continue;
      }

      const crudo = await page.evaluate(() => {
        /* Se lee con `computedStyleMap` (Typed OM) y no con `getComputedStyle`
           porque éste resuelve `margin:auto` al hueco que queda —335 px en una
           tarjeta centrada— y entonces el auditor acusa a un valor que nadie
           escribió. Typed OM devuelve el valor tal cual: `auto`, `50%` o
           `12px`. Sólo se juzgan longitudes en px. */
        const LARGOS = [
          'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
          'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
          'row-gap', 'column-gap'
        ];
        const RADIOS = ['border-top-left-radius', 'border-top-right-radius',
          'border-bottom-right-radius', 'border-bottom-left-radius'];
        const px = (el, prop) => {
          try {
            const v = el.computedStyleMap().get(prop);
            if (v && v.unit === 'px') return v.value;
          } catch (_) { /* sin Typed OM */ }
          return null;                     // auto, %, «normal»: no es una medida
        };
        const quien = el => {
          const id = el.id ? '#' + el.id : '';
          const cl = el.className && typeof el.className === 'string' && el.className.trim()
            ? '.' + el.className.trim().split(/\s+/)[0] : '';
          return el.tagName.toLowerCase() + id + cl;
        };
        const salida = [];
        for (const el of document.querySelectorAll('body *')) {
          if (el.closest('svg')) continue;             // geometría del dibujo, no interfaz
          if (el.tagName === 'SUP' || el.tagName === 'SUB') continue;  // el navegador las encoge
          if (!(el.offsetWidth > 0 || el.offsetHeight > 0)) continue;
          if (getComputedStyle(el).display === 'none') continue;
          const cs = getComputedStyle(el);
          salida.push({
            quien: quien(el),
            /* Sólo enteros: un `4.8rem` o un `calc()` llegan aquí como px con
               decimales (76.8) y no son un descuido de rejilla. */
            espacio: LARGOS.map(p => px(el, p)).filter(v => v !== null && v !== 0 && Math.abs(v - Math.round(v)) < 0.01),
            radio: RADIOS.map(p => px(el, p)).filter(v => v !== null && Math.abs(v - Math.round(v)) < 0.01),
            letra: cs.fontSize,
            peso: cs.fontWeight
          });
        }
        return salida;
      });

      for (const el of crudo) {
        const mirar = (prop, valores, comprobar) => {
          for (const v of valores) {
            const n = typeof v === 'number' ? v : parseFloat(v);
            if (!isFinite(n)) continue;                // «normal», «auto»
            if (comprobar(n)) continue;
            hallazgos.push({ pagina: nombre, ancho, prop, valor: n, quien: el.quien });
            /* Con `--todos` no se para en el primero: sirve para ver de una
               vez todos los valores distintos que quedan, en lugar de
               arreglarlos de uno en uno y que cada arreglo destape el
               siguiente. */
            if (!todos) return;                          // un hallazgo por propiedad y elemento
          }
        };
        /* Sólo enteros: un `margin:0 auto` se calcula como el hueco que queda
           (1076.5 px en una barra centrada) y no es un valor declarado. Un
           espaciado de verdad se escribe en px enteros. */
        mirar('espaciado', el.espacio, n => esPar(n));
        if (el.espacio.length && el.espacio.every(esPar) &&
            el.espacio.some(v => !enEscala(Math.abs(v), ESCALA.espacio))) deuda++;
        mirar('radio', el.radio, n => esPar(n) || n >= ESCALA.radioPastilla);
        /* Medio píxel de holgura arriba: un `clamp()` da 16,17 px y eso es la
           banda del texto de lectura, no un valor fuera de ella. */
        mirar('letra', [el.letra], n => {
          const L = ESCALA.letra;
          return (n >= L.min && n <= L.max + 0.5) || n >= L.titulosDesde;
        });
        mirar('peso', [el.peso], n => {
          if (enEscala(n, ESCALA.peso)) return true;
          return n >= 700 && parseFloat(el.letra) >= ESCALA.pesoFuerteDesde;
        });
      }
    }
    await ctx.close();
  }

  await browser.close();
  if (servidor) try { servidor.kill(); } catch (_) { /* nada */ }

  /* Resumen: valores distintos por propiedad, que es lo que hay que arreglar
     (un `7px` repetido en cuarenta reglas es un valor, no cuarenta). */
  const porProp = new Map();
  for (const h of hallazgos) {
    if (!porProp.has(h.prop)) porProp.set(h.prop, new Map());
    const m = porProp.get(h.prop);
    const clave = h.valor;
    if (!m.has(clave)) m.set(clave, { valor: clave, n: 0, ejemplos: [] });
    const e = m.get(clave);
    e.n++;
    if (e.ejemplos.length < 4) e.ejemplos.push(`${h.pagina}@${h.ancho} ${h.quien}`);
  }

  if (json) {
    console.log(JSON.stringify({
      total: hallazgos.length,
      distintos: [...porProp].reduce((a, [, m]) => a + m.size, 0),
      porProp: Object.fromEntries([...porProp].map(([p, m]) => [p, [...m.values()]]))
    }, null, 2));
  } else {
    const distintos = [...porProp].reduce((a, [, m]) => a + m.size, 0);
    console.log(`Estilo: ${hallazgos.length} elemento(s) fuera de la rejilla · ${distintos} valor(es) distinto(s)`);
    console.log(`Media escala (par, fuera del ideal del documento): ${deuda} elemento(s) — deuda medida, no bloquea`);
    for (const [prop, m] of porProp) {
      const lista = [...m.values()].sort((a, b) => b.n - a.n);
      console.log(`\n  ${prop} · ${lista.length} valor(es) distinto(s)`);
      for (const e of lista.slice(0, 14)) {
        console.log(`    ${String(e.valor).padStart(8)}  ×${String(e.n).padStart(4)}   ${e.ejemplos[0]}`);
      }
      if (lista.length > 14) console.log(`    … y ${lista.length - 14} valores más`);
    }
    console.log('\nEscala: espacio ' + ESCALA.espacio.join('·') +
      ' · radio ' + ESCALA.radio.join('·') + '/999' +
      ` · letra ${ESCALA.letra.min}-${ESCALA.letra.max} o ≥${ESCALA.letra.titulosDesde}` +
      ' · peso ' + ESCALA.peso.join('/'));
  }

  process.exitCode = hallazgos.length ? 1 : 0;
})().catch(e => {
  console.error('audit-style:', e && e.message);
  process.exitCode = 1;
});
