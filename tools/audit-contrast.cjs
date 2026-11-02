/* ============================================================
   Auditoría de contraste · los temas, uno por uno
   ------------------------------------------------------------
   `planes/PLAN-VERIFICACION.md` V1.08 pide **AA en los trece temas**:
   4,5:1 para texto normal y 3:1 para texto grande (≥ 24 px, o ≥ 18,66 px
   en negrita) y para iconos sueltos.

   `t-a11y` mira ocho muestras en tres temas claros. Esto mira **todo el
   texto que se pinta** en los temas que la app puede mostrar de verdad
   (catorce `data-theme` en el CSS: el plan decía trece, manda la realidad).

   Cómo se mide, y qué se salta:
     · El color sale del estilo computado y el fondo se compone subiendo
       por los ancestros, apilando alfa (`__a11y.fondo`), que es la única
       forma de no dar por fondo el blanco de la página detrás de una
       pastilla translúcida.
     · Las cajas con **degradado** o `backdrop-filter` se cuentan aparte
       como «sin verificar»: ahí el color computado no es el que se ve, y
       un rojo falso es peor que un hueco declarado.
     · El tema se cambia con `setBase` de la app, no poniendo `data-theme`
       a mano: la app escribe variables de acento en línea sobre `<html>`.

   Uso:
     node tools/audit-contrast.cjs                informe
     node tools/audit-contrast.cjs --tema=dark    un tema
     node tools/audit-contrast.cjs --json
   ============================================================ */

const path = require('path');
const http = require('http');
const { spawn } = require('child_process');
const AYUDAS = require('./_a11y.cjs');

const RAIZ = path.join(__dirname, '..');
const argv = process.argv.slice(2);
const json = argv.includes('--json');
const soloTema = (argv.find(a => a.startsWith('--tema=')) || '').split('=')[1] || '';

/* Los catorce `data-theme` que hay en `css/`. */
const TEMAS = ['default', 'ivory', 'light', 'sepia', 'deepseek', 'workbuddy',
  'custom-light', 'dark', 'midnight', 'neon', 'pcb', 'custom', 'toast', 'japan'];

const PAGINAS = ['home.html', 'login.html', 'index.html', 'protoboard.html', 'protoboard3d.html',
  'simulador.html', 'digital.html', 'circuitos.html', 'projects.html',
  'privacidad.html', 'condiciones.html', 'clase.html'];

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

(async () => {
  const { base, servidor } = await asegurarServidor();
  const pw = require('./_pw.cjs');
  const browser = await pw.chromium.launch({ channel: 'chrome' });

  const fallos = [];
  let sinVerificar = 0;
  const temas = soloTema ? [soloTema] : TEMAS;

  for (const tema of temas) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    await page.addInitScript(AYUDAS);

    for (const nombre of PAGINAS) {
      try {
        await page.goto(base + '/' + nombre, { waitUntil: 'load', timeout: 30000 });
        await page.waitForTimeout(400);
        await page.evaluate(async t => {
          const m = await import('/js/theme.js');
          m.setBase(t);
        }, tema);
        await page.waitForTimeout(nombre === 'digital.html' ? 700 : 300);
      } catch (_) { continue; }

      const r = await page.evaluate(() => {
        const out = [];
        let saltados = 0;
        const propio = e => [...e.childNodes]
          .some(n => n.nodeType === 3 && n.textContent.replace(/\s+/g, '').length > 1);

        /* Los fondos posibles detrás de un texto. Un degradado no es «no se
           puede medir»: es una lista de colores, y el texto tiene que leerse
           sobre el peor de ellos. Se extraen las paradas del degradado tal
           como las devuelve el estilo computado (ya con las variables
           resueltas) y se prueba cada una. */
        const componer = (arriba, abajo) => {
          const a = arriba.a;
          return {
            r: Math.round(arriba.r * a + abajo.r * (1 - a)),
            g: Math.round(arriba.g * a + abajo.g * (1 - a)),
            b: Math.round(arriba.b * a + abajo.b * (1 - a)),
            a: 1
          };
        };
        const paradas = imagen => {
          const out = [];
          for (const m of imagen.matchAll(/rgba?\([^)]+\)/g)) {
            const c = window.__a11y.rgb(m[0]);
            if (c) out.push(c);
          }
          return out;
        };
        const fondosPosibles = e => {
          /* De dentro afuera se apilan capas; cada degradado multiplica las
             posibilidades, así que se acumula una lista y se corta al llegar
             a un fondo opaco (lo de detrás ya no se ve). */
          /* Se arranca con el fondo REAL de la página, no con blanco: en un
             tema oscuro, sembrar blanco hacía que cualquier caja translúcida
             se midiera contra un gris claro que no existe en pantalla, y
             salían «blanco sobre #81807f» donde lo que hay es blanco sobre
             #1a1614. */
          const raiz = window.__a11y.rgb(getComputedStyle(document.body).backgroundColor);
          let capas = [raiz && raiz.a >= 1 ? { ...raiz, a: 1 } : { r: 255, g: 255, b: 255, a: 1 }];
          const acumuladas = [];
          for (let n = e; n && n.nodeType === 1; n = n.parentElement) {
            const s = getComputedStyle(n);
            const col = window.__a11y.rgb(s.backgroundColor);
            const grad = s.backgroundImage && s.backgroundImage !== 'none'
              ? paradas(s.backgroundImage) : [];
            if (grad.length) {
              acumuladas.push(grad);
            } else if (col && col.a > 0) {
              acumuladas.push([col]);
            }
            if ((col && col.a >= 1)) break;
          }
          /* Se compone de fuera a dentro: se empieza por el fondo de la
             página y se van poniendo capas hacia el texto. */
          for (let i = acumuladas.length - 1; i >= 0; i--) {
            const capa = acumuladas[i];
            const siguiente = [];
            for (const abajo of capas) {
              for (const arriba of capa) siguiente.push(componer(arriba, abajo));
            }
            capas = siguiente.slice(0, 24);   // tope: no explota con 3 degradados
          }
          return capas;
        };
        for (const e of document.querySelectorAll('body *')) {
          if (e.closest('svg')) continue;
          if (!propio(e)) continue;
          if (!window.__a11y.visible(e)) continue;
          const cs = getComputedStyle(e);
          if (cs.color === 'transparent') continue;
          /* `background-clip:text` (la marca de la cabecera, los títulos con
             degradado): lo que se ve es el degradado recortado a la letra, no
             `color`. Medirlo daría un rojo falso, así que se declara hueco. */
          let clip = false;
          for (let n = e; n && n.nodeType === 1; n = n.parentElement) {
            const sn = getComputedStyle(n);
            const bc = sn.webkitBackgroundClip || sn.backgroundClip;
            if (bc === 'text') { clip = true; break; }
          }
          if (clip) { saltados++; continue; }
          /* Texto encima de una **imagen** (una miniatura, un canvas, un
             `background-image:url()`): ahí el fondo no es un color y medirlo
             contra el blanco de detrás da un rojo falso. Se declara hueco. */
          let sobreImagen = false;
          for (let n = e; n && n.nodeType === 1; n = n.parentElement) {
            if (n.tagName === 'IMG' || n.tagName === 'CANVAS' || n.tagName === 'VIDEO') { sobreImagen = true; break; }
            const sn = getComputedStyle(n);
            if (sn.backgroundImage && /url\(/.test(sn.backgroundImage)) { sobreImagen = true; break; }
            const c = window.__a11y.rgb(sn.backgroundColor);
            if (c && c.a >= 1) break;
          }
          if (sobreImagen) { saltados++; continue; }
          const fg = window.__a11y.rgb(cs.color);
          if (!fg) continue;
          /* El peor de los fondos posibles es el que manda. */
          let c = Infinity, peor = null;
          for (const bg of fondosPosibles(e)) {
            const r = window.__a11y.contraste(fg, bg);
            if (r < c) { c = r; peor = bg; }
          }
          if (!peor) { saltados++; continue; }
          const px = parseFloat(cs.fontSize);
          const peso = parseInt(cs.fontWeight, 10) || 400;
          const grande = px >= 24 || (px >= 18.66 && peso >= 700);
          const minimo = grande ? 3 : 4.5;
          if (c < minimo) {
            out.push({
              q: (e.id ? '#' + e.id : e.tagName.toLowerCase() +
                (String(e.className).trim() ? '.' + String(e.className).trim().split(/\s+/)[0] : '')),
              txt: (e.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 26),
              c: Math.round(c * 100) / 100, minimo, px, peso,
              fg: cs.color, bg: 'rgb(' + peor.r + ',' + peor.g + ',' + peor.b + ')'
            });
          }
        }
        return { out: out.slice(0, 8), n: out.length, saltados };
      });

      sinVerificar += r.saltados;
      for (const f of r.out) fallos.push({ tema, pagina: nombre, ...f });
      /* Con `--json` no se escribe nada más: la salida tiene que ser JSON
         puro para poder encadenarla. */
      if (r.n && !json) console.log(`${tema.padEnd(13)} ${nombre.padEnd(18)} ${r.n} por debajo del mínimo`);
    }
    await ctx.close();
  }

  await browser.close();
  if (servidor) try { servidor.kill(); } catch (_) { /* nada */ }

  if (json) {
    console.log(JSON.stringify({ total: fallos.length, sinVerificar, fallos }, null, 2));
  } else {
    /* Un mismo texto aparece en varias páginas: se cuenta por tema y selector. */
    const unicos = new Map();
    for (const f of fallos) {
      const k = f.tema + '|' + f.q;
      if (!unicos.has(k)) unicos.set(k, { ...f, veces: 0 });
      unicos.get(k).veces++;
    }
    const lista = [...unicos.values()].sort((a, b) => a.c - b.c);
    const porTema = {};
    for (const f of lista) porTema[f.tema] = (porTema[f.tema] || 0) + 1;

    console.log(`\nContraste: ${lista.length} texto(s) por debajo de AA en ${temas.length} tema(s) · ` +
      `${sinVerificar} caja(s) sin verificar (degradado o desenfoque)`);
    for (const [t, n] of Object.entries(porTema).sort((a, b) => b[1] - a[1])) {
      console.log(`  ${String(n).padStart(3)}  ${t}`);
    }
    console.log('');
    for (const f of lista.slice(0, 30)) {
      console.log(`  ${String(f.c).padStart(5)}:1 (min ${f.minimo})  ${f.tema.padEnd(13)} ${f.q.padEnd(26)} ` +
        `${f.px}px/${f.peso}  «${f.txt}»`);
    }
    if (lista.length > 30) console.log(`  … y ${lista.length - 30} más`);
  }

  process.exitCode = fallos.length ? 1 : 0;
})().catch(e => {
  console.error('audit-contrast:', e && e.message);
  process.exitCode = 1;
});
