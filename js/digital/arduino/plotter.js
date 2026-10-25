/* ============================================================
   Trazador serie del IDE de Arduino · plan 03 §T3
   ============================================================
   Si el sketch imprime números («12,34,56» o «temp:23.5 hum:40», que
   es el formato del trazador del IDE de Arduino 2), el monitor serie
   puede enseñarlos como gráfica: una serie por columna, el eje X en el
   tiempo VIRTUAL del micro (el que cuenta `millis()`), los últimos 500
   puntos, pausa y exportar a CSV.

   `parsePlotLine` es puro y tiene pruebas; `createPlotter` pinta en un
   canvas y recibe el texto tal como llega (a trozos: las líneas se
   reconstruyen aquí).
   ============================================================ */

import { T } from '../../design/i18n.js';

export const MAX_POINTS = 500;
const COLORS = ['#e8833a', '#3b8aff', '#22c55e', '#e5484d', '#a855f7', '#14b8a6', '#eab308', '#ec4899'];

/* Una línea → { values, labels } o null si no es una línea de números.
   Separadores: coma, punto y coma, tabulador o espacios. Una etiqueta
   va delante con dos puntos («temp:23.5»). */
export function parsePlotLine(line) {
  /* «temp: 23.5» se lee igual que «temp:23.5». */
  const s = String(line || '').trim().replace(/([:=])\s+/g, '$1');
  if (!s) return null;
  const parts = s.split(/[,;\t]+|\s+/).filter(Boolean);
  if (!parts.length || parts.length > 8) return null;
  const values = [];
  const labels = [];
  for (const p of parts) {
    const m = /^(?:([A-Za-z_][\w.-]*)\s*[:=])?\s*([-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)$/.exec(p);
    if (!m) return null;
    values.push(Number(m[2]));
    labels.push(m[1] || null);
  }
  return { values, labels };
}

/* Series a partir de líneas ya parseadas: nombre de cada columna (la
   etiqueta si la hay, si no «Serie n») y sus puntos. */
export function createSeriesStore(max = MAX_POINTS) {
  const series = [];
  return {
    add(t, parsed) {
      parsed.values.forEach((v, i) => {
        if (!series[i]) series[i] = { name: parsed.labels[i] || null, pts: [] };
        if (parsed.labels[i] && !series[i].name) series[i].name = parsed.labels[i];
        series[i].pts.push([t, v]);
        if (series[i].pts.length > max) series[i].pts.shift();
      });
    },
    clear() { series.length = 0; },
    series: () => series,
    /* CSV: una fila por instante, una columna por serie. */
    csv(label = s => s) {
      const times = [...new Set(series.flatMap(s => s.pts.map(p => p[0])))].sort((a, b) => a - b);
      const head = [label('Tiempo (s)'), ...series.map((s, i) => s.name || label('Serie {n}').replace('{n}', i + 1))];
      const rows = times.map(t => [t.toFixed(4), ...series.map(s => { const p = s.pts.find(q => q[0] === t); return p ? p[1] : ''; })]);
      return [head, ...rows].map(r => r.join(',')).join('\r\n') + '\r\n';
    }
  };
}

export function createPlotter(host) {
  const store = createSeriesStore();
  let pending = '';
  let paused = false;
  let raf = 0;

  host.innerHTML = `
    <div class="plt-bar">
      <span class="plt-legend"></span>
      <button class="sim-tool" type="button" data-plt="pause">${T('Pausa')}</button>
      <button class="sim-tool" type="button" data-plt="csv">CSV</button>
    </div>
    <canvas class="plt-canvas" aria-label="${T('Gráfica del monitor serie')}"></canvas>
    <p class="plt-empty">${T('Imprime números separados por comas (Serial.println(a + String(",") + b)) y aparecerán aquí como gráfica.')}</p>`;
  const cv = host.querySelector('.plt-canvas');
  const legend = host.querySelector('.plt-legend');
  const empty = host.querySelector('.plt-empty');

  function draw() {
    raf = 0;
    const ser = store.series();
    empty.hidden = ser.length > 0;
    cv.hidden = !ser.length;
    if (!ser.length) { legend.innerHTML = ''; return; }
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.max(160, cv.clientWidth), H = Math.max(100, cv.clientHeight);
    cv.width = W * dpr; cv.height = H * dpr;
    const g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    let t0 = Infinity, t1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const s of ser) for (const [t, v] of s.pts) {
      if (t < t0) t0 = t; if (t > t1) t1 = t;
      if (v < y0) y0 = v; if (v > y1) y1 = v;
    }
    if (y1 - y0 < 1e-9) { y0 -= 1; y1 += 1; }
    const pad = (y1 - y0) * 0.08;
    y0 -= pad; y1 += pad;
    if (t1 - t0 < 1e-9) t1 = t0 + 1;
    const L = 46, R = 8, Tp = 8, B = 20;
    const X = t => L + (t - t0) / (t1 - t0) * (W - L - R);
    const Y = v => Tp + (1 - (v - y0) / (y1 - y0)) * (H - Tp - B);
    const css = getComputedStyle(host);
    const ink = css.getPropertyValue('--text-mute') || '#888';
    const line = css.getPropertyValue('--glass-border-hi') || 'rgba(128,128,128,.3)';
    g.strokeStyle = line;
    g.fillStyle = ink;
    g.font = '10.5px "JetBrains Mono", ui-monospace, monospace';
    g.lineWidth = 1;
    for (let k = 0; k <= 4; k++) {
      const v = y0 + (y1 - y0) * k / 4;
      const y = Math.round(Y(v)) + 0.5;
      g.beginPath(); g.moveTo(L, y); g.lineTo(W - R, y); g.stroke();
      g.textAlign = 'right';
      g.fillText(Number(v.toPrecision(3)).toString(), L - 6, y + 3.5);
    }
    g.textAlign = 'left';
    g.fillText(t0.toFixed(2) + ' s', L, H - 5);
    g.textAlign = 'right';
    g.fillText(t1.toFixed(2) + ' s', W - R, H - 5);
    ser.forEach((s, i) => {
      g.strokeStyle = COLORS[i % COLORS.length];
      g.lineWidth = 1.8;
      g.beginPath();
      s.pts.forEach(([t, v], k) => { if (k) g.lineTo(X(t), Y(v)); else g.moveTo(X(t), Y(v)); });
      g.stroke();
    });
    legend.innerHTML = ser.map((s, i) => `<span class="plt-key"><i style="background:${COLORS[i % COLORS.length]}"></i>${(s.name || T('Serie {n}', { n: i + 1 })).replace(/[<>&]/g, '')}</span>`).join('');
  }
  const schedule = () => { if (!raf && !host.hidden) raf = requestAnimationFrame(draw); };

  host.addEventListener('click', ev => {
    const b = ev.target.closest('[data-plt]');
    if (!b) return;
    if (b.dataset.plt === 'pause') {
      paused = !paused;
      b.textContent = paused ? T('Seguir') : T('Pausa');
      b.classList.toggle('on', paused);
    } else if (b.dataset.plt === 'csv') {
      const blob = new Blob([store.csv(s => T(s))], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = 'monitor-serie.csv';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    }
  });
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(schedule).observe(host);

  return {
    /* Texto tal como llega del micro y su instante virtual en segundos. */
    push(text, tSec) {
      pending += text;
      const lines = pending.split(/\r?\n/);
      pending = lines.pop();
      if (pending.length > 400) pending = '';
      if (paused) return;
      let any = false;
      for (const ln of lines) {
        const p = parsePlotLine(ln);
        if (p) { store.add(tSec, p); any = true; }
      }
      if (any) schedule();
    },
    clear() { store.clear(); pending = ''; schedule(); },
    show() { schedule(); },
    series: () => store.series()
  };
}
