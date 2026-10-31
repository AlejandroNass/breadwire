/* ============================================================
   Auditoría de alineación · «nada colocado a ojo»
   ------------------------------------------------------------
   `planes/PLAN-VERIFICACION.md` V1.06 pide que las cajas compartan eje.
   Eso no se ve mirando una captura: se ve midiendo.

   Lo que busca, y por qué:

     · **Casi alineados** — dos hermanos cuyos bordes izquierdos difieren
       entre 0,5 y 4 px. Es el defecto clásico del «a ojo»: uno a 16 y otro
       a 18, que en la pantalla se nota y en el código no. Si difieren 0, están
       alineados; si difieren 8 o más, es una jerarquía a propósito.
     · **Filas torcidas** — hermanos en la misma fila (se solapan en vertical)
       cuyos centros no coinciden dentro de 1 px.
     · **Bordes derechos** — lo mismo por la derecha, que es donde se escapa
       una caja más ancha que sus hermanas.

   Lo que NO hace: no juzga si el diseño es bonito ni si la jerarquía es la
   correcta. Sólo si las cajas que deberían compartir eje lo comparten.

   Uso:
     node tools/audit-align.cjs               informe
     node tools/audit-align.cjs --page=home.html
     node tools/audit-align.cjs --json
   ============================================================ */

const fs = require('fs');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');

const RAIZ = path.join(__dirname, '..');
const argv = process.argv.slice(2);
const json = argv.includes('--json');
const soloUna = (argv.find(a => a.startsWith('--page=')) || '').split('=')[1] || '';

const PAGINAS = [
  'home.html', 'login.html', 'index.html', 'protoboard.html', 'protoboard3d.html',
  'simulador.html', 'digital.html', 'circuitos.html', 'projects.html',
  'privacidad.html', 'condiciones.html'
];

/* Por debajo de esto se considera el mismo eje; por encima, jerarquía. */
const MISMO_EJE = 0.5;
const A_OJO = 4;
/* Una caja más pequeña que esto es un icono o una etiqueta, no un bloque. */
const MIN_ANCHO = 24;
const MIN_ALTO = 12;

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

  const hallazgos = [];
  const paginas = soloUna ? [soloUna] : PAGINAS;
  const anchos = soloUna ? [1280] : [1280, 390];

  for (const ancho of anchos) {
    const ctx = await browser.newContext({ viewport: { width: ancho, height: ancho === 390 ? 844 : 800 } });
    const page = await ctx.newPage();

    for (const nombre of paginas) {
      try {
        await page.goto(base + '/' + nombre, { waitUntil: 'networkidle', timeout: 30000 });
        await page.waitForTimeout(nombre === 'digital.html' ? 1100 : 600);
      } catch (_) { continue; }

      const crudo = await page.evaluate(({ MIN_ANCHO, MIN_ALTO, MISMO_EJE, A_OJO }) => {
        const quien = el => {
          const id = el.id ? '#' + el.id : '';
          const cl = el.className && typeof el.className === 'string' && el.className.trim()
            ? '.' + el.className.trim().split(/\s+/)[0] : '';
          return el.tagName.toLowerCase() + id + cl;
        };
        const caja = el => {
          const r = el.getBoundingClientRect();
          return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height };
        };
        /* Sólo bloques: un `<span>` dentro de una frase no tiene eje propio. */
        const esBloque = el => {
          const d = getComputedStyle(el).display;
          return d === 'block' || d === 'flex' || d === 'grid' || d === 'inline-flex' ||
            d === 'inline-block' || d === 'table' || d === 'list-item';
        };
        const salida = [];
        for (const padre of document.querySelectorAll('body, body *')) {
          const hijos = [];
          for (const el of padre.children) {
            if (el.closest('svg')) continue;
            if (!(el.offsetWidth > 0 || el.offsetHeight > 0)) continue;
            const cs = getComputedStyle(el);
            if (cs.display === 'none' || cs.visibility === 'hidden') continue;
            if (cs.position === 'absolute' || cs.position === 'fixed') continue;
            if (!esBloque(el)) continue;
            const c = caja(el);
            if (c.w < MIN_ANCHO || c.h < MIN_ALTO) continue;
            hijos.push({ q: quien(el), ...c });
          }
          if (hijos.length < 2) continue;

          /* Sólo tiene sentido comparar bordes cuando los hermanos **se
             apilan**. En una fila —o en una barra que envuelve— dos botones
             seguidos no comparten borde izquierdo por definición: uno va
             detrás del otro. Compararlos daba diez «defectos» que eran el
             diseño funcionando. */
          const csP = getComputedStyle(padre);
          const esColumna = csP.display === 'block' || csP.display === 'list-item' ||
            (csP.display.includes('flex') && csP.flexDirection === 'column') ||
            (csP.display === 'grid' && !csP.gridTemplateColumns.includes(' '));
          const anchoUtil = padre.clientWidth -
            parseFloat(csP.paddingLeft || 0) - parseFloat(csP.paddingRight || 0);

          for (let i = 0; i < hijos.length; i++) {
            for (let j = i + 1; j < hijos.length; j++) {
              const a = hijos[i], b = hijos[j];
              const enFila = Math.min(a.b, b.b) - Math.max(a.t, b.t) > Math.min(a.h, b.h) * 0.5;
              const dL = Math.abs(a.l - b.l);
              const dR = Math.abs(a.r - b.r);
              const dC = Math.abs((a.t + a.b) / 2 - (b.t + b.b) / 2);

              if (enFila) {
                if (dC > 1 && dC < 8) {
                  salida.push({ tipo: 'centro', padre: quien(padre), a: a.q, b: b.q,
                    delta: Math.round(dC * 10) / 10 });
                }
                continue;
              }
              if (!esColumna) continue;

              if (dL > MISMO_EJE && dL < A_OJO) {
                salida.push({ tipo: 'izquierda', padre: quien(padre), a: a.q, b: b.q,
                  delta: Math.round(dL * 10) / 10 });
              }
              /* El borde derecho sólo se compara entre cajas que ocupan el
                 ancho: una caja del tamaño de su texto acaba donde acaba. */
              const llenan = a.w > anchoUtil * 0.9 && b.w > anchoUtil * 0.9;
              if (llenan && dR > MISMO_EJE && dR < A_OJO) {
                salida.push({ tipo: 'derecha', padre: quien(padre), a: a.q, b: b.q,
                  delta: Math.round(dR * 10) / 10 });
              }
            }
          }
        }
        /* Segundo pase: los bloques grandes de la página —cabecera, main,
           secciones— tienen que compartir el canal. Es el defecto que no se
           ve por hermanos: la cabecera a 16 y el contenido a 18. */
        /* Sólo las secciones de PRIMER nivel: las que cuelgan de `body`,
           `main` o del contenedor de la app. Comparar cajas anidadas a
           distinta profundidad daba 466 parejas, y casi todas eran una tarjeta
           dentro de su sección, que está metida a propósito. */
        const grandes = [];
        for (const el of document.querySelectorAll('body *')) {
          if (el.closest('svg')) continue;
          const p = el.parentElement;
          if (!p) continue;
          const primerNivel = p.tagName === 'BODY' || p.tagName === 'MAIN' ||
            p.id === 'app' || p.classList.contains('app') || p.tagName === 'FORM';
          if (!primerNivel) continue;
          const cs = getComputedStyle(el);
          if (cs.display === 'none' || cs.visibility === 'hidden') continue;
          if (cs.position === 'absolute' || cs.position === 'fixed') continue;
          const r = el.getBoundingClientRect();
          if (r.width < window.innerWidth * 0.5 || r.height < 32) continue;
          grandes.push({ q: quien(el), l: r.left, r: r.right, t: r.top, b: r.bottom });
        }
        for (let i = 0; i < grandes.length; i++) {
          for (let j = i + 1; j < grandes.length; j++) {
            const a = grandes[i], b = grandes[j];
            if (Math.min(a.b, b.b) - Math.max(a.t, b.t) > 0) continue;   // se solapan: uno dentro de otro
            const dL = Math.abs(a.l - b.l);
            const dR = Math.abs(a.r - b.r);
            if (dL > MISMO_EJE && dL < A_OJO) {
              salida.push({ tipo: 'canal', padre: '(página)', a: a.q, b: b.q, delta: Math.round(dL * 10) / 10 });
            } else if (dR > MISMO_EJE && dR < A_OJO) {
              salida.push({ tipo: 'canal-derecha', padre: '(página)', a: a.q, b: b.q, delta: Math.round(dR * 10) / 10 });
            }
          }
        }

        return salida;
      }, { MIN_ANCHO, MIN_ALTO, MISMO_EJE, A_OJO });

      for (const h of crudo) hallazgos.push({ pagina: nombre, ancho, ...h });
    }
    await ctx.close();
  }

  await browser.close();
  if (servidor) try { servidor.kill(); } catch (_) { /* nada */ }

  /* Una pareja puede repetirse por página y ancho: se cuenta la peor. */
  const unicos = new Map();
  for (const h of hallazgos) {
    const k = [h.pagina, h.tipo, h.a, h.b].join('|');
    if (!unicos.has(k) || unicos.get(k).delta < h.delta) unicos.set(k, h);
  }
  const lista = [...unicos.values()].sort((x, y) => y.delta - x.delta);

  if (json) {
    console.log(JSON.stringify({ total: lista.length, hallazgos: lista }, null, 2));
  } else {
    const porTipo = {};
    for (const h of lista) porTipo[h.tipo] = (porTipo[h.tipo] || 0) + 1;
    console.log(`Alineación: ${lista.length} pareja(s) casi alineada(s) · ` +
      Object.entries(porTipo).map(([k, v]) => `${k} ${v}`).join(' · '));
    for (const h of lista.slice(0, 24)) {
      console.log(`  ${String(h.delta).padStart(4)} px  ${h.tipo.padEnd(9)} ${h.pagina}@${h.ancho}  ${h.a} ↔ ${h.b}   (en ${h.padre})`);
    }
    if (lista.length > 24) console.log(`  … y ${lista.length - 24} más`);
  }

  process.exitCode = lista.length ? 1 : 0;
})().catch(e => {
  console.error('audit-align:', e && e.message);
  process.exitCode = 1;
});
