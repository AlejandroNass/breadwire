/* ============================================================
   Fondos vivos de la portada (27 oct)
   ------------------------------------------------------------
   El lienzo `#lndBg` pinta uno de cinco fondos, el que diga
   `html[data-bg]` (lo pone js/theme.js; «Animación del fondo» en la
   tuerca). Con `solid` no se pinta nada y el bucle se para.

     corriente     pulsos que recorren pistas de circuito impreso, con
                   la cola desvaneciéndose y un pad que se enciende donde
                   acaban; el ratón suelta alguno de vez en cuando.
     osciloscopio  tres señales (seno, cuadrada, triangular) con el haz
                   barriendo la principal; el ratón es una sonda que las
                   perturba.
     binario       columnas de ceros y unos que caen despacio; cerca del
                   ratón brillan más.
     nodos         una red de pads que se conectan entre sí y con el
                   ratón, con señales viajando por los enlaces.
     ondas         ondas de campo que salen de unas antenas y del ratón.

   RENDIMIENTO
     · un solo lienzo a densidad 1, sin sombras ni filtros: sólo trazos
       y rellenos con alfa;
     · cada fondo mueve por tiempo (dt), no por fotograma: va igual de
       fluido a 60 que a 30 fps, y baja a 30 con el héroe fuera de vista;
     · se para con la pestaña oculta, con `solid` y con movimiento
       reducido (entonces no arranca).
   ============================================================ */

const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const cv = document.getElementById('lndBg');
const root = document.documentElement;

const rand = (a, b) => a + Math.random() * (b - a);
const pick = arr => arr[(Math.random() * arr.length) | 0];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

if (cv && cv.getContext && !still) {
  const ctx = cv.getContext('2d', { alpha: true });
  let W = 0, H = 0;
  let rgb = '255,200,61';
  let boost = 1;                         // los temas claros piden algo más de tinta
  let style = '';
  let engine = null;
  let raf = 0;
  let last = 0;
  let heroOn = true;
  const mouse = { x: -1e4, y: -1e4, t: 0, moved: false };

  /* Color: el acento (o su tinta en los temas claros, que si no se pierde). */
  function readColor() {
    const cs = getComputedStyle(root);
    const bgc = getComputedStyle(document.body).backgroundColor.match(/\d+/g) || [0, 0, 0];
    const lum = (0.2126 * bgc[0] + 0.7152 * bgc[1] + 0.0722 * bgc[2]) / 255;
    const light = lum > 0.55;
    boost = light ? 1.5 : 1;
    let c = (cs.getPropertyValue('--accent-rgb') || '').trim();
    if (light) {
      const ink = (cs.getPropertyValue('--accent-ink') || '').trim().replace('#', '');
      if (/^[0-9a-f]{6}$/i.test(ink)) {
        const n = parseInt(ink, 16);
        c = `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
      }
    }
    rgb = c || '255,200,61';
  }
  const col = a => `rgba(${rgb},${clamp(a * boost, 0, 1).toFixed(3)})`;

  /* ---------------- corriente ---------------- */
  const GAP = 28, OFF = 14;            // la misma rejilla de puntos del CSS
  function Corriente() {
    let pulses = [], pads = [], nextAt = 0, mouseAt = 0;
    const max = () => clamp(Math.round((W * H) / 230000), 3, 7);
    function route(sx, sy) {
      /* Una pista de circuito: tramos rectos de 3 a 9 huecos, giros de
         90° (nunca marcha atrás), de 2 a 5 tramos. */
      const cols = Math.ceil(W / GAP), rows = Math.ceil(H / GAP);
      let x = sx != null ? Math.round((sx - OFF) / GAP) : (Math.random() * cols) | 0;
      let y = sy != null ? Math.round((sy - OFF) / GAP) : (Math.random() * rows) | 0;
      let d = pick([[1, 0], [-1, 0], [0, 1], [0, -1]]);
      const pts = [[x, y]];
      const n = 2 + ((Math.random() * 4) | 0);
      for (let i = 0; i < n; i++) {
        const len = 3 + ((Math.random() * 7) | 0);
        x += d[0] * len; y += d[1] * len;
        pts.push([x, y]);
        d = Math.random() < 0.5 ? [d[1], d[0]] : [-d[1], -d[0]];
      }
      const P = pts.map(([i, j]) => [OFF + i * GAP, OFF + j * GAP]);
      const seg = [];
      let total = 0;
      for (let i = 1; i < P.length; i++) { const l = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); seg.push(l); total += l; }
      return { P, seg, total };
    }
    function at(r, s) {
      s = clamp(s, 0, r.total);
      for (let i = 0; i < r.seg.length; i++) {
        if (s <= r.seg[i] || i === r.seg.length - 1) {
          const k = r.seg[i] ? s / r.seg[i] : 0;
          const a = r.P[i], b = r.P[i + 1];
          return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, i];
        }
        s -= r.seg[i];
      }
      const e = r.P[r.P.length - 1];
      return [e[0], e[1], r.seg.length - 1];
    }
    function spawn(x, y, fast) {
      const r = route(x, y);
      pulses.push({ r, s: 0, v: fast ? rand(260, 340) : rand(110, 230), tail: rand(90, 200), a: rand(0.55, 0.9), turned: 0 });
    }
    return {
      frame(dt, now) {
        if (now > nextAt && pulses.length < max()) { spawn(); nextAt = now + rand(500, 1700); }
        if (mouse.moved && now - mouse.t < 120 && now > mouseAt && pulses.length < max() + 2) {
          spawn(mouse.x, mouse.y); mouseAt = now + rand(1100, 2200);
        }
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        for (let i = pulses.length - 1; i >= 0; i--) {
          const p = pulses[i];
          p.s += p.v * dt;
          const head = at(p.r, p.s);
          /* Cada esquina que pasa deja un pad encendido un momento. */
          while (p.turned < head[2]) { p.turned++; const c = p.r.P[p.turned]; pads.push({ x: c[0], y: c[1], life: 1 }); }
          /* La cola: seis tramos cada vez más tenues. */
          const from = Math.max(0, p.s - p.tail);
          const fade = p.s > p.r.total ? 1 - (p.s - p.r.total) / p.tail : 1;
          if (fade <= 0) {
            const e = p.r.P[p.r.P.length - 1];
            pads.push({ x: e[0], y: e[1], life: 1, ring: 1 });
            pulses.splice(i, 1); continue;
          }
          const N = 6;
          let prev = at(p.r, from);
          for (let k = 1; k <= N; k++) {
            const q = at(p.r, from + (Math.min(p.s, p.r.total) - from) * k / N);
            ctx.strokeStyle = col(0.05 + 0.32 * (k / N) * p.a * fade);
            ctx.lineWidth = 1.2 + 1.2 * (k / N);
            ctx.beginPath(); ctx.moveTo(prev[0], prev[1]);
            /* Si el tramo dobla una esquina, pasa por ella. */
            for (let c = prev[2] + 1; c <= q[2]; c++) ctx.lineTo(p.r.P[c][0], p.r.P[c][1]);
            ctx.lineTo(q[0], q[1]); ctx.stroke();
            prev = q;
          }
          if (p.s <= p.r.total) {
            ctx.fillStyle = col(0.14 * p.a);
            ctx.beginPath(); ctx.arc(head[0], head[1], 7, 0, 6.283); ctx.fill();
            ctx.fillStyle = col(0.85 * p.a);
            ctx.beginPath(); ctx.arc(head[0], head[1], 2.3, 0, 6.283); ctx.fill();
          }
        }
        for (let i = pads.length - 1; i >= 0; i--) {
          const d = pads[i];
          d.life -= dt * (d.ring ? 0.9 : 1.6);
          if (d.life <= 0) { pads.splice(i, 1); continue; }
          if (d.ring) {
            ctx.strokeStyle = col(0.35 * d.life); ctx.lineWidth = 1.4;
            ctx.beginPath(); ctx.arc(d.x, d.y, 4 + (1 - d.life) * 14, 0, 6.283); ctx.stroke();
          }
          ctx.fillStyle = col(0.4 * d.life);
          ctx.fillRect(d.x - 3, d.y - 3, 6, 6);
        }
      },
      click(x, y) { for (let k = 0; k < 3; k++) spawn(x, y, true); }
    };
  }

  /* ---------------- osciloscopio ---------------- */
  function Osciloscopio() {
    let t = 0;
    const tr = [
      { y: 0.3, amp: 26, k: 0.012, v: 1.4, f: x => Math.sin(x), a: 0.2 },
      { y: 0.56, amp: 20, k: 0.009, v: -1.0, f: x => Math.tanh(Math.sin(x) * 4), a: 0.14 },
      { y: 0.8, amp: 22, k: 0.007, v: 0.8, f: x => (2 / Math.PI) * Math.asin(Math.sin(x)), a: 0.13 }
    ];
    let probe = 0;                     // la sonda del ratón: sube y baja suave
    return {
      frame(dt, now) {
        t += dt;
        const near = now - mouse.t < 1500 ? 1 : 0;
        probe += (near - probe) * Math.min(1, dt * 3);
        const sweep = ((t * 0.22) % 1.15) * W;
        ctx.lineJoin = 'round';
        for (const s of tr) {
          const y0 = s.y * H;
          const step = 6;
          ctx.beginPath();
          for (let x = 0; x <= W + step; x += step) {
            const bump = probe * Math.exp(-((x - mouse.x) ** 2) / 9000) * Math.exp(-((y0 - mouse.y) ** 2) / 40000);
            const y = y0 + s.f(x * s.k + t * s.v) * s.amp * (1 + bump * 1.6) + bump * Math.sin(x * 0.08 + t * 14) * 8;
            if (x) ctx.lineTo(x, y); else ctx.moveTo(x, y);
          }
          ctx.strokeStyle = col(s.a); ctx.lineWidth = 1.6; ctx.stroke();
        }
        /* El haz: un tramo brillante que barre la señal principal. */
        const s = tr[0], y0 = s.y * H;
        ctx.beginPath();
        for (let x = Math.max(0, sweep - 160); x <= Math.min(W, sweep); x += 4) {
          const y = y0 + s.f(x * s.k + t * s.v) * s.amp;
          if (x > sweep - 160) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        }
        ctx.strokeStyle = col(0.5); ctx.lineWidth = 2.2; ctx.stroke();
        if (sweep < W) {
          const y = y0 + s.f(sweep * s.k + t * s.v) * s.amp;
          ctx.fillStyle = col(0.16); ctx.beginPath(); ctx.arc(sweep, y, 8, 0, 6.283); ctx.fill();
          ctx.fillStyle = col(0.9); ctx.beginPath(); ctx.arc(sweep, y, 2.4, 0, 6.283); ctx.fill();
        }
      },
      click() { tr.forEach(s => { s.v = -s.v; }); }
    };
  }

  /* ---------------- binario ---------------- */
  function Binario() {
    const FS = 13, LH = 18;
    let drops = [];
    const make = (top) => ({
      x: OFF + ((Math.random() * Math.ceil(W / GAP)) | 0) * GAP,
      y: top ? rand(-H, 0) : rand(-200, -20),
      v: rand(26, 70), n: 5 + ((Math.random() * 9) | 0),
      g: Array.from({ length: 14 }, () => (Math.random() < 0.5 ? '0' : '1')),
      a: rand(0.12, 0.3)
    });
    const count = () => clamp(Math.round(W / 64), 8, 26);
    return {
      frame(dt) {
        while (drops.length < count()) drops.push(make(true));
        ctx.font = `600 ${FS}px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        for (let i = drops.length - 1; i >= 0; i--) {
          const d = drops[i];
          d.y += d.v * dt;
          if (Math.random() < dt * 2) d.g[(Math.random() * d.n) | 0] = Math.random() < 0.5 ? '0' : '1';
          const lens = Math.max(0, 1 - Math.hypot(d.x - mouse.x, d.y - mouse.y) / 220);
          for (let k = 0; k < d.n; k++) {
            const y = d.y - k * LH;
            if (y < -LH || y > H + LH) continue;
            ctx.fillStyle = col((k ? d.a * (1 - k / d.n) : d.a * 2.2) * (1 + lens * 1.8));
            ctx.fillText(d.g[k], d.x, y);
          }
          if (d.y - d.n * LH > H) drops[i] = make(false);
        }
      },
      click(x) {
        const cx = OFF + Math.round((x - OFF) / GAP) * GAP;
        for (let k = -1; k <= 1; k++) { const d = make(false); d.x = cx + k * GAP; d.v = rand(90, 140); d.a = 0.35; drops.push(d); }
      }
    };
  }

  /* ---------------- nodos ---------------- */
  function Nodos() {
    let pts = [], sig = [], nextSig = 0;
    const R = 130, RM = 170;
    const init = () => {
      const n = clamp(Math.round((W * H) / 26000), 26, 70);
      pts = Array.from({ length: n }, () => ({ x: rand(0, W), y: rand(0, H), vx: rand(-10, 10), vy: rand(-10, 10) }));
    };
    init();
    return {
      resize: init,
      frame(dt, now) {
        if (Math.abs(pts.length - clamp(Math.round((W * H) / 26000), 26, 70)) > 6) init();
        for (const p of pts) {
          p.x += p.vx * dt; p.y += p.vy * dt;
          if (p.x < -20) p.x = W + 20; else if (p.x > W + 20) p.x = -20;
          if (p.y < -20) p.y = H + 20; else if (p.y > H + 20) p.y = -20;
        }
        ctx.lineWidth = 1;
        for (let i = 0; i < pts.length; i++) {
          const a = pts[i];
          for (let j = i + 1; j < pts.length; j++) {
            const b = pts[j];
            const dx = a.x - b.x, dy = a.y - b.y;
            if (dx > R || dx < -R || dy > R || dy < -R) continue;
            const d = Math.hypot(dx, dy);
            if (d > R) continue;
            ctx.strokeStyle = col(0.13 * (1 - d / R));
            ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          }
          const dm = Math.hypot(a.x - mouse.x, a.y - mouse.y);
          if (dm < RM) {
            ctx.strokeStyle = col(0.32 * (1 - dm / RM)); ctx.lineWidth = 1.3;
            ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(mouse.x, mouse.y); ctx.stroke();
            ctx.lineWidth = 1;
          }
          ctx.fillStyle = col(dm < RM ? 0.6 : 0.3);
          ctx.fillRect(a.x - 2, a.y - 2, 4, 4);
        }
        /* Señales: un punto que recorre un enlace corto. */
        if (now > nextSig && sig.length < 5) {
          const a = pick(pts);
          let best = null, bd = R;
          for (const b of pts) { if (b === a) continue; const d = Math.hypot(a.x - b.x, a.y - b.y); if (d < bd) { bd = d; best = b; } }
          if (best) sig.push({ a, b: best, k: 0, v: rand(0.8, 1.6) });
          nextSig = now + rand(300, 900);
        }
        for (let i = sig.length - 1; i >= 0; i--) {
          const s = sig[i];
          s.k += s.v * dt;
          if (s.k >= 1 || Math.hypot(s.a.x - s.b.x, s.a.y - s.b.y) > R) { sig.splice(i, 1); continue; }
          const x = s.a.x + (s.b.x - s.a.x) * s.k, y = s.a.y + (s.b.y - s.a.y) * s.k;
          ctx.fillStyle = col(0.18); ctx.beginPath(); ctx.arc(x, y, 6, 0, 6.283); ctx.fill();
          ctx.fillStyle = col(0.9); ctx.beginPath(); ctx.arc(x, y, 2, 0, 6.283); ctx.fill();
        }
      },
      click(x, y) {
        for (const p of pts) {
          const dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy) || 1;
          if (d < 220) { p.vx += dx / d * 60; p.vy += dy / d * 60; }
        }
        setTimeout(() => pts.forEach(p => { p.vx = clamp(p.vx, -12, 12); p.vy = clamp(p.vy, -12, 12); }), 900);
      }
    };
  }

  /* ---------------- ondas ---------------- */
  function Ondas() {
    let rings = [], ants = [], nextAnt = 0, moveAt = 0;
    const place = () => { ants = Array.from({ length: 3 }, () => ({ x: rand(0.1, 0.9) * W, y: rand(0.15, 0.9) * H, at: 0, every: rand(1.6, 2.8) })); };
    place();
    return {
      resize: place,
      frame(dt, now) {
        const sec = now / 1000;
        if (now > nextAnt) { place(); nextAnt = now + rand(11000, 16000); }
        for (const a of ants) {
          if (sec - a.at > a.every) { a.at = sec; rings.push({ x: a.x, y: a.y, r: 4, v: 60, a: 0.22 }); }
          ctx.fillStyle = col(0.35); ctx.fillRect(a.x - 2.5, a.y - 2.5, 5, 5);
        }
        if (mouse.moved && now - mouse.t < 100 && now > moveAt) { rings.push({ x: mouse.x, y: mouse.y, r: 2, v: 90, a: 0.26 }); moveAt = now + 420; }
        ctx.lineWidth = 1.4;
        for (let i = rings.length - 1; i >= 0; i--) {
          const g = rings[i];
          g.r += g.v * dt;
          const life = 1 - g.r / 420;
          if (life <= 0) { rings.splice(i, 1); continue; }
          ctx.strokeStyle = col(g.a * life);
          ctx.beginPath(); ctx.arc(g.x, g.y, g.r, 0, 6.283); ctx.stroke();
        }
        if (rings.length > 40) rings.splice(0, rings.length - 40);
      },
      click(x, y) { for (let k = 0; k < 3; k++) rings.push({ x, y, r: 2 + k * 18, v: 150, a: 0.4 }); }
    };
  }

  const ENGINES = { corriente: Corriente, osciloscopio: Osciloscopio, binario: Binario, nodos: Nodos, ondas: Ondas };

  function size() {
    W = innerWidth; H = innerHeight;
    cv.width = W; cv.height = H;
    readColor();
    if (engine && engine.resize) engine.resize();
  }

  function loop(ts) {
    raf = 0;
    if (!engine || document.hidden) return;
    const minDt = heroOn ? 0 : 1000 / 30;
    if (ts - last >= minDt) {
      const dt = Math.min(0.05, (ts - last) / 1000 || 0.016);
      last = ts;
      ctx.clearRect(0, 0, W, H);
      engine.frame(dt, ts);
    }
    raf = requestAnimationFrame(loop);
  }
  function run() { if (!raf && engine && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(loop); } }
  function halt() { if (raf) cancelAnimationFrame(raf); raf = 0; }

  function choose() {
    const want = root.getAttribute('data-bg') || 'corriente';
    if (want === style) return;
    style = want;
    halt();
    ctx.clearRect(0, 0, W, H);
    const make = ENGINES[want];
    engine = make ? make() : null;
    cv.classList.toggle('ready', !!engine);
    run();
  }

  size();
  choose();
  let resizeT = 0;
  addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(size, 150); });
  new MutationObserver(recs => {
    if (recs.some(r => r.attributeName === 'data-bg')) choose();
    readColor();
  }).observe(root, { attributes: true, attributeFilter: ['data-theme', 'style', 'data-bg'] });
  document.addEventListener('visibilitychange', () => { if (document.hidden) halt(); else run(); });
  addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    mouse.x = e.clientX; mouse.y = e.clientY; mouse.t = performance.now(); mouse.moved = true;
  }, { passive: true });
  addEventListener('pointerdown', e => {
    if (!engine || !engine.click) return;
    /* Sólo sobre el fondo: un clic en un botón o un enlace no hace ondas. */
    if (e.target && e.target.closest && e.target.closest('a,button,input,dialog,.lnd-menu,.settings-pop,.lnd-guide')) return;
    engine.click(e.clientX, e.clientY);
  }, { passive: true });
  addEventListener('pointerleave', () => { mouse.x = mouse.y = -1e4; });
  document.addEventListener('mouseleave', () => { mouse.x = mouse.y = -1e4; });

  /* La portada dice si el héroe se ve (para bajar a 30 fps). */
  addEventListener('bw-hero', e => { heroOn = !!(e.detail && e.detail.on); });
}
