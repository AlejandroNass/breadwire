/* ============================================================
   Electrónica digital · protoboard 3D
   ------------------------------------------------------------
   El MISMO montaje de la vista 2D, en tres dimensiones. Y también se
   puede CONSTRUIR, como en el 097:

     · arrastrar un integrado para cambiarlo de columnas y de matriz;
     · pulsar una pata y luego otra para tender un cable;
     · pulsar un interruptor (o un pulsador / el reloj) para cambiarlo;
     · pulsar un cable para seleccionarlo (y borrarlo con Supr).

   Lo que esta vista tiene que enseñar es lo que enseña el 2D, no una
   versión pobre: la placa lleva su serigrafía (columnas, filas y signos
   de los rieles), cada integrado lleva su nombre, su referencia y el
   número de cada pata, y las piezas se distinguen entre sí (un VCC no
   es un interruptor). Para no llenar la escena de objetos de texto, la
   serigrafía se pinta en lienzos y se pega como textura; los lienzos se
   cachean por tipo, así que arrastrar un integrado no vuelve a pintar
   nada.

   La vista no guarda estado: avisa con `onChipMove`, `onPin`, `onPart`,
   `onWire` y `onToggle`, y se vuelve a pintar con el modelo nuevo.

   three.js se carga por importmap desde el CDN, igual que en el
   simulador analógico y en `protoboard3d.html` (esas vistas no se
   tocan).
   ============================================================ */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { BOARD, boardSize, bandOffset, holeXY, railXY, pinHole, netPalette,
  DISPLAY, displayXY, displayPinXY, SEG_LINES, stripBottom } from './board.js';
import { chipDef } from './lab/engine.js';

const P = BOARD.pitch;

const C = {
  board: 0xe9e3d5,
  boardEdge: 0xcfc6b2,
  hole: 0x3b3630,
  chip: 0x1a1a1a,
  pin: 0xc9d4dd,
  plus: 0xd94b4b,
  minus: 0x3f6fd1,
  switch: 0x2b3a4a,
  select: 0x00e0ff,
  wireSel: 0xf4a261,
  /* El mismo cian que el 2D y el esquemático (`#00b8d4`): la red
     señalada tiene que ser del mismo color en las tres vistas o el
     usuario cree que son dos cosas distintas. */
  hlNet: 0x00b8d4
};

/* Píxeles por unidad de placa al pintar un lienzo. El del integrado va
   más alto porque lleva texto menudo (los números de pata). */
const PX_CHIP = 3.2;
const PX_BOARD = 2.2;
const PX_LABEL = 3.4;

const MONO = '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

/* Tinta sobre plástico claro (la placa) y sobre plástico negro (el
   integrado). Son los mismos grises que usa el 2D en su serigrafía. */
const INK = '#6f665a';
const INK_SOFT = '#8b8175';
const INK_CHIP = '#cfc9bd';
const INK_CHIP_DIM = '#948d84';

function roundRect(ctx, x, y, w, h, r) {
  if (typeof ctx.roundRect === 'function') {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    return;
  }
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/* Lienzo que se dibuja en UNIDADES DE PLACA: `ctx` ya viene escalado,
   así que un `font` de 6 px son 6 unidades de placa y las cuentas del
   dibujo se leen igual que las de `board.js`. */
function makeCanvas(wu, hu, px) {
  const cv = document.createElement('canvas');
  cv.width = Math.max(2, Math.round(wu * px));
  cv.height = Math.max(2, Math.round(hu * px));
  const ctx = cv.getContext('2d');
  ctx.scale(px, px);
  return { cv, ctx };
}

function textureOf(cv) {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

/* La cara superior del integrado: muesca del pin 1, nombre, referencia
   y el número de cada pata junto a su canto. Es lo mismo que el 2D
   rotula alrededor del cuerpo, sólo que aquí va impreso encima, que es
   donde está en un DIP de verdad: las patas 1..7 por el canto de la fila
   e y las 8..N por el de la f, cada una en la columna de su agujero. */
function chipFaceCanvas(def, ref, w, d) {
  const { cv, ctx } = makeCanvas(w, d, PX_CHIP);

  /* Plástico. */
  ctx.fillStyle = '#1b1b1b';
  roundRect(ctx, 0.5, 0.5, w - 1, d - 1, Math.min(3.4, d * 0.14));
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.09)';
  ctx.lineWidth = 0.4;
  ctx.stroke();

  /* Muesca: media luna en el extremo del pin 1. */
  ctx.beginPath();
  ctx.arc(0.5, d / 2, d * 0.2, -Math.PI / 2, Math.PI / 2, false);
  ctx.fillStyle = '#0b0b0b';
  ctx.fill();

  /* Punto del pin 1, por si la muesca no se ve desde el ángulo actual. */
  ctx.beginPath();
  ctx.arc(d * 0.3, d * 0.2, Math.max(0.9, d * 0.04), 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,.32)';
  ctx.fill();

  /* Nombre y referencia, en la franja central libre. */
  const cx = w / 2 + d * 0.05;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = INK_CHIP;
  ctx.font = `600 ${Math.min(d * 0.24, w * 0.11)}px ${MONO}`;
  ctx.fillText(def.name || '', cx, d * 0.42);
  ctx.fillStyle = INK_CHIP_DIM;
  ctx.font = `500 ${Math.min(d * 0.19, w * 0.09)}px ${MONO}`;
  ctx.fillText(ref || '', cx, d * 0.6);

  /* Números de pata. */
  const half = def.pins / 2;
  const pfs = Math.min(d * 0.15, 5.2);
  ctx.font = `500 ${pfs}px ${MONO}`;
  ctx.fillStyle = INK_CHIP_DIM;
  const zFront = P * 0.36 + pfs * 0.75;
  const zBack = d - P * 0.36 - pfs * 0.75;
  for (let n = 1; n <= def.pins; n++) {
    const front = n <= half;
    const slot = front ? n - 1 : def.pins - n;
    const x = P * 0.36 + slot * P;
    ctx.fillText(String(n), x, front ? zFront : zBack);
  }
  return cv;
}

/* Serigrafía de la placa: numeración de columnas, letras de fila y los
   signos de los rieles. En el 2D esto son textos sueltos; aquí es una
   sola textura, que es lo que mantiene la escena ligera. Las posiciones
   son las mismas que usa `view2d.js` —misma x, mismo desplazamiento—
   para que las dos vistas se lean igual. */
function boardFaceCanvas(bands) {
  const { w, h } = boardSize(bands);
  const { cv, ctx } = makeCanvas(w, h, PX_BOARD);
  ctx.clearRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  const fs = 11;
  for (let band = 0; band < bands; band++) {
    /* Columnas: cada cinco, como las placas de verdad (1, 5, 10…). Van
       en el margen de fuera de los rieles, que es donde las pinta una
       placa real y donde no las tapa el listón del riel (en el 2D los
       rieles son líneas de 1 px y caben entre el riel y la matriz; aquí
       son cajas de verdad). */
    ctx.fillStyle = INK_SOFT;
    ctx.font = `500 ${fs}px ${MONO}`;
    for (let c = 1; c <= BOARD.cols; c++) {
      if (c !== 1 && c % 5 !== 0) continue;
      const top = holeXY(c, 'a', band);
      const bot = holeXY(c, 'j', band);
      ctx.fillText(String(c), top.x, top.y - 35);
      ctx.fillText(String(c), bot.x, bot.y + 45);
    }

    /* Letras de fila, a los dos lados de la matriz. */
    ctx.fillStyle = INK;
    for (const row of BOARD.rows) {
      const l = holeXY(1, row, band);
      const r = holeXY(BOARD.cols, row, band);
      ctx.fillText(row, l.x - 14, l.y + 4);
      ctx.fillText(row, r.x + 14, r.y + 4);
    }

    /* Signos de los cuatro rieles. */
    for (const side of ['top', 'bottom']) {
      for (const sign of ['+', '−']) {
        const p = railXY(side, sign, 1, band);
        ctx.fillStyle = sign === '+' ? '#d64545' : '#2f6bd6';
        ctx.font = `700 ${Math.round(fs * 1.36)}px ${MONO}`;
        ctx.fillText(sign, p.x - 20, p.y + 5);
      }
    }
  }
  return cv;
}

/* Etiqueta plana sobre la placa: el nombre de una pieza y su valor. Se
   dibuja acostada (no es un cartel que mira a cámara) para que se lea
   como la serigrafía de la placa y no tape lo de detrás. */
function labelCanvas(text, w, h, color, size) {
  const { cv, ctx } = makeCanvas(w, h, PX_LABEL);
  ctx.clearRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.font = `600 ${size}px ${MONO}`;
  ctx.fillText(text, w / 2, h / 2);
  return cv;
}

/* Cable: sale del agujero (y = 4, justo encima de la placa) y sube
   describiendo un arco. La altura del arco crece con la distancia, pero
   con tope, para que un cable largo no se vaya al cielo. */
function cableCurve(a, b, lift) {
  const dist = Math.hypot(b.x - a.x, b.y - a.y);
  const h = Math.min(46, 12 + dist * 0.085);
  const c1 = { x: a.x, y: a.y - h };
  const c2 = { x: b.x, y: b.y - h };
  const base = Math.min(a.y, b.y);
  const pts = [];
  const N = 14;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const mt = 1 - t;
    const x = mt * mt * mt * a.x + 3 * mt * mt * t * c1.x + 3 * mt * t * t * c2.x + t * t * t * b.x;
    const y = mt * mt * mt * a.y + 3 * mt * mt * t * c1.y + 3 * mt * t * t * c2.y + t * t * t * b.y;
    const up = Math.max(0, base - y);
    pts.push(new THREE.Vector3(x, 4 + up * 0.8 + lift, y));
  }
  return new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.1);
}

export function createView3d(canvas, opts = {}) {
  /* `preserveDrawingBuffer`: la foto del montaje (`snapshot()`) lee el
     búfer con `toDataURL`, y sin esto el navegador lo vacía al terminar
     el fotograma y la imagen sale en blanco. Es la única razón de
     pedirlo; el coste es un poco de memoria de vídeo. */
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 1, 20000);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.minDistance = 150;
  controls.maxDistance = 6000;

  scene.add(new THREE.HemisphereLight(0xf2f7ff, 0x2a2620, 1.25));
  const key = new THREE.DirectionalLight(0xffffff, 1.45);
  key.position.set(260, 700, 420);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.near = 100;
  key.shadow.camera.far = 4000;
  key.shadow.camera.left = -900;
  key.shadow.camera.right = 900;
  key.shadow.camera.top = 900;
  key.shadow.camera.bottom = -900;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x99ccff, 0.45);
  rim.position.set(-500, 300, -400);
  scene.add(rim);

  const root = new THREE.Group();
  scene.add(root);

  const mat = {
    board: new THREE.MeshStandardMaterial({ color: C.board, roughness: 0.85 }),
    edge: new THREE.MeshStandardMaterial({ color: C.boardEdge, roughness: 0.9 }),
    hole: new THREE.MeshStandardMaterial({ color: C.hole, roughness: 0.95 }),
    chip: new THREE.MeshStandardMaterial({ color: C.chip, roughness: 0.55, metalness: 0.15 }),
    pin: new THREE.MeshStandardMaterial({ color: C.pin, roughness: 0.3, metalness: 0.8 }),
    plus: new THREE.MeshStandardMaterial({ color: C.plus, roughness: 0.6 }),
    minus: new THREE.MeshStandardMaterial({ color: C.minus, roughness: 0.6 }),
    dark: new THREE.MeshStandardMaterial({ color: C.switch, roughness: 0.5 }),
    dsBody: new THREE.MeshStandardMaterial({ color: 0x121212, roughness: 0.55 }),
    /* Los segmentos apagados no son negros: en un display real se ven
       grises. Si fueran del color del cuerpo, la pieza parecería una
       caja lisa y no se sabría qué es. */
    segOff: new THREE.MeshStandardMaterial({ color: 0x4d4d4d, roughness: 0.8 }),
    segOn: new THREE.MeshStandardMaterial({
      color: 0xff5a4d, emissive: 0xff3b2f, emissiveIntensity: 2.4, roughness: 0.35
    })
  };

  let bs = { w: 0, h: 0 };
  let bandCount = 1;
  let lastW = 0, lastH = 0;
  let lastSizeKey = '';
  let active = true, needsFrame = true, raf = 0;
  let chipMeshes = [];
  let switchMeshes = [];
  let pinMeshes = [];
  let wireMeshes = [];
  let drag = null;
  let lastBoard = null;
  let lastValues = null;

  /* ---------- ayuda al montaje ----------
     Lo que hace que el 3D se sienta como CRUMB: el agujero que hay
     debajo del puntero se marca con un aro, y mientras se tiende un
     cable sale uno de goma desde el primer extremo hasta ese agujero,
     que es lo que deja ver a dónde va a caer ANTES de soltarlo.

     Los dos objetos viven en un grupo colgado de la escena y no de
     `root`, porque `clear()` vacía `root` en cada repintado y estos son
     de la vista, no del modelo. Como `root` está en el origen, las
     coordenadas de placa valen tal cual. */
  const hoverGroup = new THREE.Group();
  scene.add(hoverGroup);

  const hoverRing = new THREE.Mesh(
    new THREE.TorusGeometry(6.6, 1.6, 8, 30),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 })
  );
  hoverRing.rotation.x = -Math.PI / 2;
  hoverRing.visible = false;
  hoverGroup.add(hoverRing);

  const RUB_N = 26;
  const rubberGeo = new THREE.BufferGeometry();
  rubberGeo.setAttribute('position',
    new THREE.BufferAttribute(new Float32Array(RUB_N * 3), 3));
  const rubber = new THREE.Line(rubberGeo, new THREE.LineDashedMaterial({
    color: C.hlNet, dashSize: 4.5, gapSize: 3, transparent: true, opacity: 0.95
  }));
  rubber.frustumCulled = false;
  rubber.visible = false;
  hoverGroup.add(rubber);

  let hover = null;        /* agujero bajo el puntero */
  let cableFrom = null;    /* primer extremo del cable que se tiende */
  let wireTubes = [];      /* tubos visibles, para el resaltado por red */
  let wireHoverNet = null; /* red cuyo cable está bajo el puntero */

  /* ---------- cachés de textura ----------
     Repintar los lienzos en cada `render()` sería caro: se pinta una vez
     por tipo de integrado y por tamaño de placa, y se reutiliza. Como
     los materiales sí se tiran en cada reconstrucción, hay que decirle
     a `disposeTree` qué texturas NO debe destruir. */
  const chipTexCache = new Map();
  const labelTexCache = new Map();
  let boardTex = null;
  let boardTexKey = '';

  function cachedChipTex(def, ref, w, d) {
    const key = `${def.name}|${ref}|${w.toFixed(1)}|${d.toFixed(1)}`;
    const hit = chipTexCache.get(key);
    if (hit) return hit;
    const tex = textureOf(chipFaceCanvas(def, ref, w, d));
    chipTexCache.set(key, tex);
    /* El catálogo puede tener muchos integrados distintos; con 240
       lienzos sobra y la caché no crece sin freno al montar y desmontar. */
    if (chipTexCache.size > 240) {
      const first = chipTexCache.keys().next().value;
      const old = chipTexCache.get(first);
      chipTexCache.delete(first);
      if (old) old.dispose();
    }
    return tex;
  }

  function cachedLabelTex(text, w, h, color, size) {
    const key = `${text}|${w}|${h}|${color}|${size}`;
    const hit = labelTexCache.get(key);
    if (hit) return hit;
    const tex = textureOf(labelCanvas(text, w, h, color, size));
    labelTexCache.set(key, tex);
    if (labelTexCache.size > 240) {
      const first = labelTexCache.keys().next().value;
      const old = labelTexCache.get(first);
      labelTexCache.delete(first);
      if (old) old.dispose();
    }
    return tex;
  }

  function keepTextures() {
    const keep = new Set(chipTexCache.values());
    for (const t of labelTexCache.values()) keep.add(t);
    if (boardTex) keep.add(boardTex);
    return keep;
  }

  function disposeTree(obj, keep) {
    obj.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          if (m.map && !(keep && keep.has(m.map))) m.map.dispose();
          m.dispose();
        }
      }
    });
  }

  function clear() {
    const keep = keepTextures();
    while (root.children.length) {
      const c = root.children.pop();
      disposeTree(c, keep);
    }
  }

  /* Etiqueta acostada (nombre de pieza, valor). `y` permite ponerla
     sobre la cara superior de una pieza en vez de sobre la placa. */
  function flatLabel(text, x, z, w, h, color, size, y = 0.35) {
    const tex = cachedLabelTex(text, w, h, color, size);
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    return m;
  }

  function build(board, values, options = {}) {
    clear();
    chipMeshes = [];
    switchMeshes = [];
    pinMeshes = [];
    wireMeshes = [];
    wireTubes = [];
    wireHoverNet = null;
    lastBoard = board;
    lastValues = values || null;

    const selectedChip = options.selectedChip || null;
    const selectedWire = options.selectedWire || null;

    /* Red señalada: la misma que enciende el 2D (`options.highlightNet`),
       que la aplicación saca de la pata que se está cableando o del cable
       elegido. Aquí hacía falta porque el 3D es la vista que se mira para
       montar de verdad: sin el resaltado, seguir un cable entre dos patas
       de un integrado negro es adivinarlo.

       De `board.points` se saca qué patas son de esa red; las piezas de la
       tira y los cables ya llevan su `net` en el propio dato. */
    const highlightNet = options.highlightNet || null;
    const hlPins = new Set();
    if (highlightNet) {
      for (const p of (board.points && board.points.get(highlightNet)) || []) {
        if (p.kind === 'pin' && p.chip) hlPins.add(p.chip.id + ':' + p.pin);
      }
    }

    /* La placa crece hacia abajo cuando no caben los integrados en una
       sola matriz: es la misma decisión que toma la vista 2D, porque el
       número de bandas lo calcula `buildBoard()`/`labToBoard()`. */
    const bands = Math.max(1, board.bands || 1);
    bandCount = bands;
    bs = boardSize(bands);
    const OX = 0;
    const OZ = 0;

    const slab = new THREE.Mesh(new THREE.BoxGeometry(bs.w + 16, 10, bs.h + 16), mat.board);
    slab.position.set(OX + bs.w / 2, -5, OZ + bs.h / 2);
    slab.receiveShadow = true;
    root.add(slab);

    const edge = new THREE.Mesh(new THREE.BoxGeometry(bs.w + 24, 4, bs.h + 24), mat.edge);
    edge.position.set(OX + bs.w / 2, -11, OZ + bs.h / 2);
    root.add(edge);

    /* Las tiras laterales también van sobre plástico. En el 2D los
       interruptores se dibujan sobre el fondo de la página y no pasa
       nada; en 3D flotarían en el aire, así que cada tira lleva su
       módulo, que es como se monta esto de verdad. */
    if (board.switches.length) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(84, 10, bs.h + 16), mat.edge);
      m.position.set(-42, -5, OZ + bs.h / 2);
      m.receiveShadow = true;
      root.add(m);
    }
    if (board.leds.length) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(58, 10, bs.h + 16), mat.edge);
      m.position.set(bs.w + 29, -5, OZ + bs.h / 2);
      m.receiveShadow = true;
      root.add(m);
    }

    /* --- serigrafía de la placa --- */
    const faceKey = `${bs.w}x${bs.h}x${bands}`;
    if (faceKey !== boardTexKey) {
      if (boardTex) boardTex.dispose();
      boardTex = textureOf(boardFaceCanvas(bands));
      boardTexKey = faceKey;
    }
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(bs.w, bs.h),
      new THREE.MeshBasicMaterial({ map: boardTex, transparent: true, depthWrite: false })
    );
    face.rotation.x = -Math.PI / 2;
    face.position.set(OX + bs.w / 2, 0.06, OZ + bs.h / 2);
    root.add(face);

    /* --- agujeros --- */
    const totalHoles = bands * BOARD.cols * (BOARD.rows.length + 4);
    const holeGeo = new THREE.CylinderGeometry(2.2, 2.2, 3, 8);
    const holes = new THREE.InstancedMesh(holeGeo, mat.hole, totalHoles);
    const dummy = new THREE.Object3D();
    let hi = 0;
    for (let band = 0; band < bands; band++) {
      for (let c = 1; c <= BOARD.cols; c++) {
        for (const row of BOARD.rows) {
          const p = holeXY(c, row, band);
          dummy.position.set(p.x, 0.2, p.y);
          dummy.updateMatrix();
          holes.setMatrixAt(hi++, dummy.matrix);
        }
        for (const side of ['top', 'bottom']) {
          for (const sign of ['+', '−']) {
            const p = railXY(side, sign, c, band);
            dummy.position.set(p.x, 0.2, p.y);
            dummy.updateMatrix();
            holes.setMatrixAt(hi++, dummy.matrix);
          }
        }
      }
    }
    holes.count = hi;
    holes.instanceMatrix.needsUpdate = true;
    root.add(holes);

    /* --- rieles --- */
    for (let band = 0; band < bands; band++) {
      for (const side of ['top', 'bottom']) {
        for (const sign of ['+', '−']) {
          const a = railXY(side, sign, 1, band);
          const b = railXY(side, sign, BOARD.cols, band);
          const len = b.x - a.x + P;
          const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 1.2, 2.4), sign === '+' ? mat.plus : mat.minus);
          rail.position.set((a.x + b.x) / 2, 0.9, a.y);
          root.add(rail);
        }
      }
    }

    /* --- integrados --- */
    for (const chip of board.chips) {
      const def = chip.def || chipDef(chip.chip);
      if (!def) continue;
      const half = def.pins / 2;
      const band = chip.band || 0;
      const e0 = holeXY(chip.col, 'e', band);
      const e1 = holeXY(chip.col + half - 1, 'e', band);
      const f = holeXY(chip.col, 'f', band);
      const w = (e1.x - e0.x) + P * 0.72;
      const d = (f.y - e0.y) + P * 0.72;
      const cx = (e0.x + e1.x) / 2;
      const cz = (e0.y + f.y) / 2;

      /* El cuerpo tiene el alto de un DIP de verdad: 16 unidades son unos
         3 mm con la separación de 2,54 mm de la placa. Antes medía 9 y el
         integrado parecía una pegatina. */
      const H = 16;
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, H, d), mat.chip);
      body.position.set(cx, H / 2 + 4, cz);
      body.castShadow = true;
      body.userData.chipId = chip.id;
      root.add(body);
      chipMeshes.push(body);

      /* Cara impresa: nombre, referencia y números de pata. */
      const faceTex = cachedChipTex(def, chip.id, w, d);
      const top = new THREE.Mesh(
        new THREE.PlaneGeometry(w, d),
        new THREE.MeshBasicMaterial({ map: faceTex, transparent: true, depthWrite: false })
      );
      top.rotation.x = -Math.PI / 2;
      /* Girar el integrado 180° no mueve ni una pata de agujero (el
         zócalo es el mismo rectángulo), pero sí cambia en qué esquina
         está la muesca y, con ella, dónde cae la pata 1. La cara impresa
         es la misma textura cacheada: basta con girarla media vuelta
         sobre su propia normal, que es lo que hace `rotation.z` después
         de tumbarla. */
      if ((chip.rot || 0) === 180) top.rotation.z = Math.PI;
      top.position.set(cx, H + 4.06, cz);
      top.userData.chipId = chip.id;
      root.add(top);
      chipMeshes.push(top);

      /* Selección: un canto encendido alrededor del cuerpo. Se hace con
         aristas y no cambiando el material para no tener que clonarlo
         por integrado. */
      if (chip.id === selectedChip) {
        const halo = new THREE.LineSegments(
          new THREE.EdgesGeometry(new THREE.BoxGeometry(w + 5, H + 4, d + 5)),
          new THREE.LineBasicMaterial({ color: C.select, transparent: true, opacity: 0.95 })
        );
        halo.position.set(cx, H / 2 + 4, cz);
        root.add(halo);
        const glow = new THREE.Mesh(
          new THREE.PlaneGeometry(w + 12, d + 12),
          new THREE.MeshBasicMaterial({ color: C.select, transparent: true, opacity: 0.16, depthWrite: false })
        );
        glow.rotation.x = -Math.PI / 2;
        glow.position.set(cx, 0.4, cz);
        root.add(glow);
      }

      for (let pin = 1; pin <= def.pins; pin++) {
        const h = pinHole(chip, pin);
        const p = holeXY(h.col, h.row, h.band || 0);
        const leg = new THREE.Mesh(new THREE.BoxGeometry(2, 5, 5), mat.pin);
        leg.position.set(p.x, 1.6, p.y + (h.row === 'e' ? 3 : -3));
        root.add(leg);

        /* Pata de la red señalada: un anillo cian tumbado sobre el
           agujero, que es lo que en el 2D hace el círculo grande. Sin
           esto, en el 3D no había forma de saber qué pata era la que se
           estaba cableando: el resaltado sólo existía en el plano. */
        if (hlPins.has(chip.id + ':' + pin)) {
          const ring = new THREE.Mesh(
            new THREE.TorusGeometry(5.6, 1.4, 8, 24),
            new THREE.MeshBasicMaterial({ color: C.hlNet })
          );
          ring.rotation.x = -Math.PI / 2;
          ring.position.set(p.x, 1.3, p.y);
          root.add(ring);
        }

        /* Zona sensible de la pata: es donde se pincha para cablear,
           igual que en el 2D. Va invisible para no tapar el montaje y
           POR ENCIMA de la cara del integrado, que es donde el 2D pinta
           su círculo de `r=5.5`: así pulsar el borde del integrado
           coge la pata y el centro coge el integrado, como en el 2D. */
        const hit = new THREE.Mesh(
          new THREE.SphereGeometry(5.2, 10, 8),
          new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
        );
        hit.position.set(p.x, H + 5, p.y);
        hit.userData.pin = { comp: chip.id, pin };
        root.add(hit);
        pinMeshes.push(hit);
      }
    }

    /* --- cables --- */
    const colors = netPalette(board);
    for (const w of board.wires) {
      const a = point3(w.a), b = point3(w.b);
      if (!a || !b) continue;
      const on = values && values.get(w.net);
      const sel = !!(w.id && w.id === selectedWire);
      /* El cable elegido manda sobre el resaltado: si has pulsado uno, es
         ese el que quieres ver, aunque la red entera esté señalada. */
      const hl = !sel && !!(highlightNet && w.net === highlightNet);
      const curve = cableCurve(a, b, sel ? 3 : hl ? 1.5 : 0);
      const col = new THREE.Color(sel ? C.wireSel : hl ? C.hlNet : (colors.get(w.net) || '#9a8f84'));
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 22, sel ? 2.6 : hl ? 2.3 : on ? 1.9 : 1.6, 6, false),
        new THREE.MeshStandardMaterial({
          color: col,
          roughness: 0.45,
          metalness: 0.1,
          /* Un cable que lleva 1 se enciende por dentro. Es el aviso de
             «esto está vivo» de CRUMB: sin él, un cable alimentado y uno
             muerto se diferencian sólo en un pelo de grosor. */
          emissive: sel ? C.wireSel : hl ? C.hlNet : on ? col : 0x000000,
          emissiveIntensity: sel ? 0.55 : hl ? 0.35 : on ? 0.22 : 0
        })
      );
      tube.castShadow = true;
      /* Lo que hace falta para poder encender la red al pasar el ratón:
         de qué red es y cómo estaba pintado antes de tocarlo. */
      tube.userData.net = w.net;
      tube.userData.baseColor = col.clone();
      tube.userData.baseEmissive = tube.material.emissive.clone();
      tube.userData.baseEmissiveIntensity = tube.material.emissiveIntensity;
      /* Punto medio del cable: lo usan las sondas para poner el ratón
         encima de un cable concreto sin adivinar píxeles. */
      tube.userData.mid = curve.getPoint(0.5);
      wireTubes.push(tube);
      root.add(tube);

      /* Zona sensible del cable: el tubo es fino y el dedo no. Igual que
         `.d2-wirehit` en el 2D, pero en tres dimensiones. */
      if (w.id) {
        const hit = new THREE.Mesh(
          new THREE.TubeGeometry(curve, 16, 4.6, 5, false),
          new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
        );
        hit.userData.wireId = w.id;
        hit.userData.net = w.net;
        root.add(hit);
        wireMeshes.push(hit);
      }
    }

    /* --- cables puestos a mano en la vista 2D --- */
    for (const j of options.jumpers || []) {
      const a = j.a.rail
        ? railXY(j.a.rail, j.a.row === '+' ? '+' : '−', j.a.col, j.a.band || 0)
        : holeXY(j.a.col, j.a.row, j.a.band || 0);
      const b = j.b.rail
        ? railXY(j.b.rail, j.b.row === '+' ? '+' : '−', j.b.col, j.b.band || 0)
        : holeXY(j.b.col, j.b.row, j.b.band || 0);
      const curve = cableCurve({ x: a.x, y: a.y }, { x: b.x, y: b.y }, 1);
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 20, 1.5, 6, false),
        new THREE.MeshStandardMaterial({ color: new THREE.Color(j.color || '#f4a261'), roughness: 0.45 })
      );
      root.add(tube);
    }

    /* --- alimentación (VCC y GND de cada integrado a su riel) --- */
    for (const p of board.power) {
      const band = p.from.band || 0;
      const from = holeXY(p.from.col, p.from.row, band);
      const to = railXY(p.rail.side, p.rail.sign, p.from.col, band);
      const curve = cableCurve({ x: from.x, y: from.y }, { x: to.x, y: to.y }, 0);
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 18, 1.4, 6, false),
        p.kind === 'vcc' ? mat.plus : mat.dark
      );
      root.add(tube);
    }

    /* --- piezas de la tira izquierda --- */
    for (const sw of board.switches) {
      const on = values && values.get(sw.net);
      root.add(buildPart(sw, on, !!(highlightNet && sw.net === highlightNet)));
    }

    /* --- LED de la tira derecha --- */
    for (const l of board.leds) {
      const on = values && values.get(l.net);
      root.add(buildLed(l, on, !!(highlightNet && l.net === highlightNet)));
    }

    /* --- visualizadores de 7 segmentos --- */
    for (const d of board.displays || []) root.add(buildDisplay(d));

    /* La cámara SÓLO se reencuadra cuando cambia el tamaño del montaje.
       Antes se hacía en cada `render()`, y como arrastrar un integrado
       dispara un render por columna, la vista daba un salto en mitad del
       arrastre. */
    const sizeKey = `${bs.w}x${bs.h}x${bands}`;
    if (sizeKey !== lastSizeKey) {
      lastSizeKey = sizeKey;
      needsFrame = true;
    }
  }

  /* ---------- piezas ----------
     Cada tipo tiene su forma. Antes todas eran la misma caja con una
     palanca, así que un VCC y un interruptor se veían igual, que es
     justo lo que no puede pasar en un constructor.

     El nombre va impreso en la cara superior (es lo que se ve desde el
     ángulo de cámara por defecto) y el nivel, en la placa, delante. La
     pieza móvil se arrima al frente para no tapar el nombre. */

  /* Aro plano del resaltado de red. Un torus tumbado cuesta cuatro
     vértices y no necesita material propio por pieza. */
  function hlRing(radius, y) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(radius, 1.2, 8, 30),
      new THREE.MeshBasicMaterial({ color: C.hlNet })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = y;
    return ring;
  }

  function buildPart(sw, on, hl) {
    const kind = sw.kind || 'switch';
    const g = new THREE.Group();
    /* La tira izquierda ocupa lo mismo que en el 2D: una caja de 56
       unidades que acaba 18 antes del borde de la placa, con el terminal
       6 unidades por fuera de la placa. */
    g.position.set(-46, 0, sw.y);

    /* Pieza de la red señalada: un aro cian tumbado en la placa, el
       mismo aviso que el `.d2-nethl` del 2D. */
    if (hl) g.add(hlRing(kind === 'vcc' || kind === 'gnd' ? 17 : 31, 0.9));

    const hitUser = {
      switchName: sw.name,
      switchComp: sw.comp || null,
      switchKind: kind
    };

    const label = kind === 'clock' ? 'CLK'
      : kind === 'button' ? 'BTN'
        : kind === 'vcc' ? 'VCC'
          : kind === 'gnd' ? 'GND'
            : sw.name;

    if (kind === 'vcc' || kind === 'gnd') {
      /* Terminal de alimentación: base con forma de torreta y un poste
         que remata en el color del riel. */
      const isVcc = kind === 'vcc';
      const base = new THREE.Mesh(new THREE.CylinderGeometry(13, 15, 7, 22), isVcc ? mat.plus : mat.dark);
      base.position.y = 3.5;
      base.castShadow = true;
      g.add(base);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 14, 14), mat.pin);
      post.position.y = 14;
      g.add(post);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(5, 18, 12), isVcc ? mat.plus : mat.minus);
      cap.position.y = 21;
      g.add(cap);
      base.userData = { ...hitUser };
      switchMeshes.push(base);
      /* El nombre, en la placa, delante de la torreta. */
      g.add(flatLabel(label, 0, 20, 30, 12, INK, 10));
      return g;
    }

    /* El fondo de la caja sigue el paso de la tira: con ocho piezas el
       2D las aprieta a 31 y una caja de 34 se comería a la siguiente. */
    const depth = Math.max(18, Math.min(34, sw.h || 34));
    const base = new THREE.Mesh(new THREE.BoxGeometry(56, 12, depth), mat.dark);
    base.position.y = 6;
    base.castShadow = true;
    base.userData = { ...hitUser };
    g.add(base);
    switchMeshes.push(base);

    /* Nombre sobre la mitad de atrás de la cara superior. */
    g.add(flatLabel(label, 0, -depth / 4, 48, 13, INK_CHIP, 10, 12.6));

    if (kind === 'clock') {
      /* Piloto que late con el nivel del reloj. */
      const lamp = new THREE.Mesh(
        new THREE.BoxGeometry(20, 3, 14),
        new THREE.MeshStandardMaterial({
          color: on ? 0x4ade80 : 0x3a3f45,
          emissive: on ? 0x22c55e : 0x000000,
          emissiveIntensity: on ? 1.8 : 0,
          roughness: 0.35
        })
      );
      lamp.position.set(0, 13, 7);
      g.add(lamp);
    } else if (kind === 'button') {
      /* Pulsador: la tapa baja al apretarlo. */
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(10, 11, 7, 20),
        new THREE.MeshStandardMaterial({ color: on ? 0x4ade80 : 0xb9c2cc, roughness: 0.35 })
      );
      cap.position.set(0, on ? 12 : 15, 7);
      g.add(cap);
    } else {
      /* Interruptor: palanca basculante, verde cuando cierra. */
      const lever = new THREE.Mesh(
        new THREE.BoxGeometry(16, 6, 15),
        new THREE.MeshStandardMaterial({ color: on ? 0x4ade80 : 0x94a3b8, roughness: 0.4 })
      );
      lever.position.set(0, 14, on ? 4 : 10);
      lever.rotation.x = on ? 0.3 : -0.3;
      g.add(lever);
    }

    /* Nivel, en la placa, delante de la pieza (como el 1/0 del 2D). */
    g.add(flatLabel(on ? '1' : '0', 0, 24, 14, 12, on ? '#1f8a4c' : INK_SOFT, 10));
    return g;
  }

  function buildLed(led, on, hl) {
    const g = new THREE.Group();
    /* El 2D pone los LED 36 unidades a la derecha de la placa. */
    g.position.set(bs.w + 36, 0, led.y);
    if (hl) g.add(hlRing(15, 0.9));
    const base = new THREE.Mesh(new THREE.CylinderGeometry(11, 12, 9, 20), mat.dark);
    base.position.y = 4.5;
    g.add(base);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(11, 22, 14, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshPhysicalMaterial({
        color: 0xff4d4d,
        emissive: 0xff2d2d,
        emissiveIntensity: on ? 2.4 : 0.12,
        roughness: 0.12,
        clearcoat: 1,
        transparent: true,
        opacity: 0.95
      })
    );
    dome.position.y = 9;
    g.add(dome);
    if (on) {
      const light = new THREE.PointLight(0xff4d4d, 1.6, 200, 2);
      light.position.set(0, 20, 0);
      g.add(light);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTexture(),
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        opacity: 0.85
      }));
      halo.scale.set(62, 62, 1);
      halo.position.y = 12;
      g.add(halo);
    }
    /* Nombre delante, como el 2D. */
    g.add(flatLabel(led.name || '', 0, 26, 34, 12, INK, 10));
    return g;
  }

  function buildDisplay(d) {
    const o = displayXY(d.index || 0);
    const g = new THREE.Group();

    const box = new THREE.Mesh(new THREE.BoxGeometry(DISPLAY.w, 6, DISPLAY.h), mat.dsBody);
    box.position.set(o.x + DISPLAY.w / 2, 3, o.y + DISPLAY.h / 2);
    box.castShadow = true;
    g.add(box);

    for (const [k, [x1, y1, x2, y2]] of Object.entries(SEG_LINES)) {
      const on = !!(d.segs && d.segs[k]);
      const horiz = Math.abs(y2 - y1) < 0.5;
      const len = Math.hypot(x2 - x1, y2 - y1);
      /* Los segmentos sobresalen del cuerpo: vistos desde arriba, si
         quedaran a ras no se distinguirían del plástico. */
      const seg = new THREE.Mesh(
        new THREE.BoxGeometry(horiz ? len : 4.6, 2.4, horiz ? 4.6 : len),
        on ? mat.segOn : mat.segOff
      );
      seg.position.set(o.x + (x1 + x2) / 2, 6.9, o.y + (y1 + y2) / 2);
      g.add(seg);
    }

    const dot = new THREE.Mesh(
      new THREE.CylinderGeometry(2.4, 2.4, 2.4, 10),
      d.segs && d.segs.dp ? mat.segOn : mat.segOff
    );
    dot.position.set(o.x + 37, 6.9, o.y + 56);
    g.add(dot);

    /* Patas y su zona sensible, igual que en el integrado. */
    for (let pin = 1; pin <= 8; pin++) {
      const q = displayPinXY(d.index || 0, pin);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), mat.pin);
      leg.position.set(q.x, 2.4, q.y);
      g.add(leg);

      const hit = new THREE.Mesh(
        new THREE.SphereGeometry(5.2, 10, 8),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
      );
      hit.position.set(q.x, 7.2, q.y);
      hit.userData.pin = { comp: d.comp, pin };
      root.add(hit);
      pinMeshes.push(hit);
    }
    /* Nombre debajo, en la placa, como en el 2D. */
    g.add(flatLabel(d.name || '', o.x + DISPLAY.w / 2, o.y + DISPLAY.h + 12, 40, 11, INK, 7));
    return g;
  }

  function glowTexture() {
    const size = 128;
    const cv = document.createElement('canvas');
    cv.width = cv.height = size;
    const ctx = cv.getContext('2d');
    const grd = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grd.addColorStop(0, 'rgba(255,255,255,0.95)');
    grd.addColorStop(0.25, 'rgba(255,90,90,0.8)');
    grd.addColorStop(0.6, 'rgba(255,60,60,0.25)');
    grd.addColorStop(1, 'rgba(255,0,0,0)');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function point3(p) {
    if (p.kind === 'pin') {
      const h = pinHole(p.chip, p.pin);
      const q = holeXY(h.col, h.row, h.band || 0);
      return { x: q.x, y: q.y };
    }
    if (p.kind === 'part') {
      /* Las piezas del laboratorio (interruptor, pulsador, reloj, VCC,
         GND, LED, display) viven en las tiras laterales, igual que en
         el 2D. El cable sale del terminal de la pieza, no de su centro:
         en el 2D ese terminal está 6 unidades a la izquierda de la
         placa (y el del LED, 14 a su izquierda). */
      if (p.part === 'led') return { x: bs.w + 22, y: p.item.y };
      if (p.part === 'display') return displayPinXY(p.item.index || 0, p.pin || 1);
      return { x: -6, y: p.item.y };
    }
    if (p.kind === 'switch') return { x: -6, y: p.sw.y };
    if (p.kind === 'led') return { x: bs.w + 22, y: p.led.y };
    return null;
  }

  /* ---------- agujero más cercano ----------
     El equivalente tridimensional de `holeAt()` del 2D. Se busca en la
     columna que toca y, dentro de ella, la fila (o el riel) que queda
     más cerca en profundidad. El radio de captura es el mismo del 2D:
     un poco más de medio paso, para que no haya tierra de nadie entre
     dos agujeros. */
  function nearestHole(x, z) {
    const col = Math.round((x - BOARD.marginX - P / 2) / P) + 1;
    if (col < 1 || col > BOARD.cols) return null;
    const R = P * 0.62;
    let best = null;
    for (let band = 0; band < bandCount; band++) {
      for (const row of BOARD.rows) {
        const p = holeXY(col, row, band);
        const d = Math.abs(p.y - z);
        if (d <= R && (!best || d < best.d)) {
          best = { kind: 'hole', col, row, band, d, x: p.x, z: p.y };
        }
      }
      for (const side of ['top', 'bottom']) {
        for (const sign of ['+', '−']) {
          const p = railXY(side, sign, col, band);
          const d = Math.abs(p.y - z);
          if (d <= R && (!best || d < best.d)) {
            best = { kind: 'rail', col, row: sign, rail: side, band, d, x: p.x, z: p.y };
          }
        }
      }
    }
    return best;
  }

  /* Punto de placa del primer extremo elegido para un cable. `cableFrom`
     llega como lo manda la aplicación —`{comp, pin}` o un agujero—, y
     aquí se convierte en una coordenada, que es lo que necesita la goma. */
  function pinPoint(cf) {
    if (!cf || !lastBoard) return null;
    if (cf.comp) {
      const chip = lastBoard.chips.find(c => c.id === cf.comp);
      if (!chip) return null;
      const h = pinHole(chip, cf.pin);
      const q = holeXY(h.col, h.row, h.band || 0);
      return { x: q.x, y: q.y };
    }
    const q = cf.rail
      ? railXY(cf.rail, cf.row === '+' ? '+' : '−', cf.col, cf.band || 0)
      : holeXY(cf.col, cf.row, cf.band || 0);
    return { x: q.x, y: q.y };
  }

  function paintRubber() {
    const a = pinPoint(cableFrom);
    if (!a || !hover) { rubber.visible = false; return; }
    const curve = cableCurve(a, { x: hover.x, y: hover.z }, 2);
    const pos = rubber.geometry.getAttribute('position');
    for (let i = 0; i < RUB_N; i++) {
      const q = curve.getPoint(i / (RUB_N - 1));
      pos.setXYZ(i, q.x, q.y, q.z);
    }
    pos.needsUpdate = true;
    rubber.geometry.computeBoundingSphere();
    /* Las líneas discontinuas se miden en distancia recorrida: sin
       recalcularla al mover los puntos, los guiones se quedan donde
       estaban y la goma parece un cable sólido mal pintado. */
    rubber.computeLineDistances();
    rubber.visible = true;
  }

  /* Pasar el ratón por un cable enciende su red entera, igual que en el
     2D. Los tubos ya están creados, así que es cambiar el color del
     material y devolverlo al apagar: nada de reconstruir la escena, que
     es lo que haría inusable este gesto. */
  function setWireHover(net) {
    if (wireHoverNet === net) return;
    wireHoverNet = net;
    for (const t of wireTubes) {
      const m = t.material;
      if (net && t.userData.net === net) {
        m.color.set(C.hlNet);
        m.emissive.set(C.hlNet);
        m.emissiveIntensity = 0.5;
      } else {
        m.color.copy(t.userData.baseColor);
        m.emissive.copy(t.userData.baseEmissive);
        m.emissiveIntensity = t.userData.baseEmissiveIntensity;
      }
    }
  }

  function showHover(h) {
    hover = h;
    if (!h) {
      hoverRing.visible = false;
      rubber.visible = false;
      return;
    }
    /* Blanco cuando sólo se está mirando, cian cuando hay un cable a
       medias: el mismo código de color que el resaltado de red. */
    hoverRing.material.color.set(cableFrom ? C.hlNet : 0xffffff);
    hoverRing.position.set(h.x, 1.5, h.z);
    hoverRing.visible = true;
    paintRubber();
  }

  /* ---------- interacción ---------- */
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hitPoint = new THREE.Vector3();

  function toNDC(ev) {
    const r = canvas.getBoundingClientRect();
    pointer.x = ((ev.clientX - r.left) / r.width) * 2 - 1;
    pointer.y = -((ev.clientY - r.top) / r.height) * 2 + 1;
  }

  function onDown(ev) {
    if (ev.button !== 0 || !active) return;
    toNDC(ev);
    raycaster.setFromCamera(pointer, camera);

    const first = list => raycaster.intersectObjects(list, false)[0];

    /* El orden de prioridad es el mismo que el de pintado del 2D
       (`view2d.js`: cables → integrados → piezas), sólo que aquí las
       patas van delante de todo porque en el 2D sus círculos se pintan
       encima del cuerpo del integrado. Sin ese orden, un cable que pasa
       por encima de un integrado se queda con todos los clics y el
       integrado no hay forma de seleccionarlo. */
    const pinHit = first(pinMeshes);
    if (pinHit && opts.onPin) {
      opts.onPin(pinHit.object.userData.pin);
      return;
    }

    const chipHit = first(chipMeshes);
    if (chipHit) {
      /* Seleccionar es lo que hace el 2D al pulsar el cuerpo: el panel
         enseña sus patas y Supr lo borra. */
      const id = chipHit.object.userData.chipId;
      if (opts.onSelectChip) opts.onSelectChip(id);
      controls.enabled = false;
      const found = lastBoard ? lastBoard.chips.find(c => c.id === id) : null;
      const z0 = raycaster.ray.intersectPlane(plane, hitPoint) ? hitPoint.z : 0;
      drag = {
        id,
        z0,
        band0: (found && found.band) || 0,
        col: found ? found.col : null,
        band: (found && found.band) || 0
      };
      canvas.setPointerCapture && canvas.setPointerCapture(ev.pointerId);
      return;
    }

    const swHit = first(switchMeshes);
    if (swHit) {
      /* Igual que en el 2D: si la pieza tiene id, la aplicación decide
         qué hacer con ella; `onToggle` es para el montaje traducido. */
      const ud = swHit.object.userData;
      if (ud.switchComp && opts.onPart) opts.onPart(ud.switchComp);
      else if (opts.onToggle) opts.onToggle(ud.switchName);
      return;
    }

    const wireHit = first(wireMeshes);
    if (wireHit && opts.onWire) opts.onWire(wireHit.object.userData.wireId);
  }

  function onMove(ev) {
    if (!drag) {
      /* Ayuda al montaje. El `pointermove` está colgado de `window` para
         no perder el arrastre de un integrado, así que aquí hay que
         comprobar que el puntero está de verdad sobre el lienzo: si no,
         el aro se quedaría encendido en el último agujero visitado
         mientras el ratón va por el panel de al lado. */
      const r = canvas.getBoundingClientRect();
      const inside = ev.clientX >= r.left && ev.clientX <= r.right &&
        ev.clientY >= r.top && ev.clientY <= r.bottom;
      if (!inside || !active || zoneMode) {
        if (hover) showHover(null);
        setWireHover(null);
        return;
      }
      toNDC(ev);
      raycaster.setFromCamera(pointer, camera);
      /* Cable bajo el puntero: se enciende su red entera. Va antes que el
         agujero porque el cable pasa por encima de la placa. */
      const wHit = raycaster.intersectObjects(wireMeshes, false)[0];
      setWireHover(wHit ? wHit.object.userData.net : null);
      if (!raycaster.ray.intersectPlane(plane, hitPoint)) {
        if (hover) showHover(null);
        return;
      }
      const h = nearestHole(hitPoint.x, hitPoint.z);
      if (h) showHover(h);
      else if (hover) showHover(null);
      return;
    }
    toNDC(ev);
    raycaster.setFromCamera(pointer, camera);
    if (!raycaster.ray.intersectPlane(plane, hitPoint)) return;
    const col = Math.round((hitPoint.x - BOARD.marginX - P / 2) / P) + 1;
    /* El tope depende del integrado: un DIP-16 ocupa 8 columnas. */
    const chip = lastBoard ? lastBoard.chips.find(c => c.id === drag.id) : null;
    const def = chip ? (chip.def || chipDef(chip.chip)) : null;
    const half = def ? Math.ceil(def.pins / 2) : 7;
    const clamped = Math.max(1, Math.min(BOARD.cols - half, col));

    /* Vertical: el integrado salta a la banda de abajo cuando el puntero
       baja media banda. Es la forma de pasar una pieza de una matriz a
       otra sin menús; el 2D hace lo mismo con el arrastre. */
    const dy = hitPoint.z - drag.z0;
    const band = Math.max(0, Math.min(bandCount - 1,
      drag.band0 + Math.round(dy / bandOffset())));

    if (clamped !== drag.col || band !== drag.band) {
      drag.col = clamped;
      drag.band = band;
      if (opts.onChipMove) opts.onChipMove(drag.id, clamped, band);
    }
  }

  function onUp() {
    if (!drag) return;
    drag = null;
    controls.enabled = true;
  }

  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  /* Al salir del lienzo se apaga el aro: si no, queda encendido un
     agujero que ya no está debajo de nada. */
  canvas.addEventListener('pointerleave', () => {
    if (!drag) { showHover(null); setWireHover(null); }
  });

  /* ---------- cámara ----------
     `viewDir` es la dirección desde la que se mira. Es una variable y no
     una constante porque las vistas de la barra (arriba, frente, lado)
     la cambian: en CRUMB se mira el montaje desde arriba para comprobar
     las columnas y en diagonal para montarlo, y tener que orbitar a mano
     hasta la vertical nunca queda exacta. */
  let viewDir = new THREE.Vector3(0.26, 0.7, 0.66).normalize();
  const FIT_TO = 0.92;

  /* Direcciones de las vistas de la barra. La «arriba» lleva una pizca de
     profundidad y no un cero pelado: con la cámara EXACTAMENTE en la
     vertical, la mirada queda paralela al vector «arriba» de la cámara y
     `lookAt` construye una base degenerada —el montaje salía torcido,
     como mirado desde el suelo—. Un 5 % de inclinación son 2,9°: se lee
     como un plano cenital y la base queda bien definida. */
  const VIEWS = {
    iso: [0.26, 0.7, 0.66],
    top: [0, 1, 0.05],
    front: [0, 0.12, 1],
    side: [1, 0.12, 0]
  };

  function setView(name) {
    const d = VIEWS[name];
    if (!d) return false;
    viewDir.set(d[0], d[1], d[2]).normalize();
    needsFrame = true;
    return true;
  }

  function frame() {
    /* La caja que hay que encuadrar no es la placa: es TODO el montaje
       (tira de interruptores a la izquierda, tira de LED a la derecha).
       Los límites son los del 2D: la tira ocupa 74 unidades a la
       izquierda y el LED queda 58 a la derecha. */
    const x0 = -84;
    const x1 = bs.w + 60;
    const z0 = -26;
    /* La tira de interruptores puede pasar de largo de la placa (con ocho
       piezas y ocho LED ya pasa): el encuadre tiene que llegar hasta la
       última, o se queda fuera de cámara. */
    const zStrip = Math.max(
      stripBottom((lastBoard && lastBoard.switches || []).length, bs.h),
      stripBottom((lastBoard && lastBoard.leds || []).length, bs.h)
    );
    const z1 = Math.max(bs.h + 26, zStrip + 20);
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;

    /* Se miran las esquinas a ras de placa y también a la altura de los
       cables: si sólo se miraran las de abajo, un cable alto se saldría
       por arriba del encuadre. */
    const corners = [];
    for (const y of [0, 46]) {
      for (const x of [x0, x1]) {
        for (const z of [z0, z1]) corners.push(new THREE.Vector3(x, y, z));
      }
    }

    const target = new THREE.Vector3(cx, 0, cz);
    let dist = Math.max(x1 - x0, (z1 - z0) * 1.6) * 0.75 + 120;

    /* El encuadre se resuelve en dos pasos —centrar y escalar— y no sólo
       escalando la distancia. Visto en diagonal, la esquina cercana de la
       placa se proyecta mucho más grande que la lejana: ajustando sólo la
       distancia, la esquina cercana llegaba al borde y el resto del
       montaje se quedaba pequeño y arrimado a una esquina del lienzo.
       Aquí se mueve el objetivo hasta que el centro del montaje cae en el
       centro de la pantalla, y luego se acerca o se aleja hasta llenarla.
       El objetivo se desplaza SIEMPRE sobre el plano de la placa (y=0):
       si se moviera en vertical, la órbita giraría alrededor de un punto
       flotando en el aire. */
    const right = new THREE.Vector3();
    const fwd = new THREE.Vector3();
    const tmpUp = new THREE.Vector3();
    const back = new THREE.Vector3();
    for (let k = 0; k < 24; k++) {
      camera.position.copy(viewDir).multiplyScalar(dist).add(target);
      camera.near = Math.max(1, dist / 500);
      camera.far = dist * 14;
      camera.updateProjectionMatrix();
      camera.lookAt(target);
      camera.updateMatrixWorld();

      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const c of corners) {
        const p = c.clone().project(camera);
        minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
        minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
      }
      const halfX = Math.max(Math.abs(minX), Math.abs(maxX), 1e-4);
      const halfY = Math.max(Math.abs(minY), Math.abs(maxY), 1e-4);
      const worst = Math.max(halfX, halfY);
      const midX = (minX + maxX) / 2;
      const midY = (minY + maxY) / 2;

      if (Math.abs(worst - FIT_TO) < 0.004 && Math.abs(midX) < 0.012 && Math.abs(midY) < 0.012) break;

      /* Cuánto mundo cabe en media pantalla a la distancia del objetivo:
         es lo que convierte un desplazamiento en píxeles (NDC) en un
         desplazamiento en unidades de placa. */
      const hH = Math.tan((camera.fov * Math.PI) / 360) * dist;
      const hW = hH * camera.aspect;
      camera.matrixWorld.extractBasis(right, tmpUp, back);
      right.y = 0;
      if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
      right.normalize();
      fwd.copy(target).sub(camera.position);
      fwd.y = 0;
      if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, 1);
      fwd.normalize();
      target.addScaledVector(right, midX * hW);
      /* Alejarse del objetivo sube el montaje en pantalla; acercarse lo
         baja. Por eso el signo de `midY` va tal cual sobre la dirección
         de la mirada. */
      target.addScaledVector(fwd, midY * hH);

      dist *= Math.max(0.8, Math.min(1.25, worst / FIT_TO));
    }
    controls.target.copy(target);
    controls.update();
  }

  /* ---------- zoom por zona ----------
     Arrastrar un recuadro sobre el montaje y acercar la cámara a lo que
     hay dentro. En 3D no hay `viewBox` que recortar: se busca el punto del
     recuadro sobre el plano de la placa, se lleva ahí el objetivo de la
     órbita y se acerca la cámara en la proporción del recuadro. El
     encuadre de siempre vuelve con «Encuadrar». */
  let zoneMode = false;
  let zone = null;
  let zoneEl = null;

  function overlay() {
    if (!zoneEl) {
      zoneEl = document.createElement('div');
      zoneEl.className = 'd3-zone';
      document.body.appendChild(zoneEl);
    }
    return zoneEl;
  }

  function paintZone(a, b) {
    const d = overlay();
    d.style.display = 'block';
    d.style.left = Math.min(a.x, b.x) + 'px';
    d.style.top = Math.min(a.y, b.y) + 'px';
    d.style.width = Math.abs(b.x - a.x) + 'px';
    d.style.height = Math.abs(b.y - a.y) + 'px';
  }

  function hideZone() {
    if (zoneEl) zoneEl.style.display = 'none';
  }

  function zoomToZone(a, b) {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const fx = Math.abs(b.x - a.x) / r.width;
    const fy = Math.abs(b.y - a.y) / r.height;
    const f = Math.min(0.95, Math.max(0.08, Math.max(fx, fy)));
    const cx = (a.x + b.x) / 2;
    const cy = (a.y + b.y) / 2;
    const ndc = new THREE.Vector2(
      ((cx - r.left) / r.width) * 2 - 1,
      -(((cy - r.top) / r.height) * 2 - 1)
    );
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, camera);
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hit = new THREE.Vector3();
    const t2 = controls.target.clone();
    if (ray.ray.intersectPlane(plane, hit)) {
      t2.lerp(new THREE.Vector3(hit.x, t2.y, hit.z), 0.9);
    }
    const dir = camera.position.clone().sub(controls.target);
    const dist = Math.max(controls.minDistance,
      Math.min(controls.maxDistance, dir.length() * f));
    controls.target.copy(t2);
    camera.position.copy(t2).add(dir.normalize().multiplyScalar(dist));
    controls.update();
  }

  function onZoneDown(ev) {
    if (!zoneMode || ev.button !== 0) return;
    ev.preventDefault();
    ev.stopPropagation();
    zone = { a: { x: ev.clientX, y: ev.clientY }, b: { x: ev.clientX, y: ev.clientY } };
    paintZone(zone.a, zone.b);
    window.addEventListener('pointermove', onZoneMove, true);
    window.addEventListener('pointerup', onZoneUp, true);
  }

  function onZoneMove(ev) {
    if (!zone) return;
    zone.b = { x: ev.clientX, y: ev.clientY };
    paintZone(zone.a, zone.b);
  }

  function onZoneUp() {
    window.removeEventListener('pointermove', onZoneMove, true);
    window.removeEventListener('pointerup', onZoneUp, true);
    const z = zone;
    zone = null;
    hideZone();
    if (!z) return;
    const w = Math.abs(z.b.x - z.a.x);
    const h = Math.abs(z.b.y - z.a.y);
    const aplicado = w > 12 && h > 12;
    if (aplicado) zoomToZone(z.a, z.b);
    setZoneMode(false);
    if (opts.onZoneDone) opts.onZoneDone(aplicado);
  }

  function setZoneMode(on) {
    zoneMode = !!on;
    controls.enabled = !zoneMode;
    canvas.style.cursor = zoneMode ? 'crosshair' : '';
    if (!zoneMode) { zone = null; hideZone(); }
    return zoneMode;
  }

  canvas.addEventListener('pointerdown', onZoneDown, true);
  window.addEventListener('keydown', ev => {
    if (ev.key !== 'Escape' || !zoneMode) return;
    setZoneMode(false);
    if (opts.onZoneDone) opts.onZoneDone(false);
  });

  function resize() {    const w = canvas.clientWidth || 0;
    const h = canvas.clientHeight || 0;
    if (!w || !h) return;
    if (w === lastW && h === lastH) return;
    lastW = w;
    lastH = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    /* El primer encuadre se hizo con el tamaño de antes de que el panel
       estuviera visible; al llegar el tamaño real hay que repetirlo. */
    needsFrame = true;
  }

  function loop() {
    raf = requestAnimationFrame(loop);
    if (!active) return;
    if (needsFrame) { frame(); needsFrame = false; }
    controls.update();
    renderer.render(scene, camera);
  }

  const ro = new ResizeObserver(() => resize());
  ro.observe(canvas);
  resize();
  loop();

  return {
    render(board, values, options = {}) {
      resize();
      build(board, values, options);
    },
    setActive(on) { active = on; if (on) { resize(); needsFrame = true; } },
    /* Volver a encuadrar el montaje entero. Lo llama el botón
       «Encuadrar» de la barra, y también `reset()`. */
    reset() { needsFrame = true; },
    /* Recuento de lo dibujado. El 3D es WebGL: no hay DOM que consultar
       para saber si el display está encendido o si un integrado llegó a
       la escena, así que las sondas preguntan aquí en vez de mirar
       píxeles a ojo. */
    stats() {
      const out = {
        chips: 0, modules: 0, displays: 0, leds: 0, ledsOn: 0,
        segsOn: 0, segsOff: 0, wires: 0, parts: 0
      };
      root.traverse(o => {
        if (!o.isMesh) return;
        if (o.material === mat.segOn) out.segsOn++;
        else if (o.material === mat.segOff) out.segsOff++;
      });
      /* `chipMeshes` guarda dos mallas por integrado (cuerpo y cara
         impresa); se cuentan los ids distintos. */
      out.chips = new Set(chipMeshes.map(m => m.userData.chipId).filter(Boolean)).size;
      out.parts = new Set(switchMeshes.map(m => m.userData.switchComp || m.userData.switchName)).size;
      out.wires = new Set(wireMeshes.map(m => m.userData.wireId).filter(Boolean)).size || wireMeshes.length;
      out.displays = (lastBoard && lastBoard.displays || []).length;
      out.leds = (lastBoard && lastBoard.leds || []).length;
      out.ledsOn = (lastBoard && lastBoard.leds || [])
        .filter(l => lastValues && lastValues.get(l.net)).length;
      out.modules = (lastBoard && lastBoard.chips || []).filter(c => c.module).length;
      return out;
    },
    /* Foto del montaje tal y como se está viendo, en PNG. El 2D exporta
       su SVG (vectorial, con PDF); el 3D no tiene SVG del que tirar —es
       un lienzo WebGL—, así que lo que se lleva el usuario es la imagen
       del ángulo que ha colocado. Se repinta antes de leer para que la
       foto no salga de dos fotogramas atrás. */
    snapshot() {
      renderer.render(scene, camera);
      return canvas.toDataURL('image/png');
    },
    /* Zoom por zona: enciende el modo (la órbita se apaga para que el
       arrastre dibuje el recuadro) y avisa al cerrarlo. */
    setZoneMode,
    isZoneMode() { return zoneMode; },
    /* Primer extremo del cable que se está tendiendo. La aplicación lo
       avisa igual que al 2D, y con eso sale la goma hasta el agujero que
       hay debajo del puntero. */
    setCableFrom(cf) {
      cableFrom = cf || null;
      if (hover) {
        hoverRing.material.color.set(cableFrom ? C.hlNet : 0xffffff);
        paintRubber();
      }
    },
    /* Vista de la barra: 'iso' | 'top' | 'front' | 'side'. */
    setView,
    /* Proyección de una pata a píxeles de página. La usan las sondas para
       pinchar una pata concreta del 3D, donde no hay DOM que consultar.
       Se proyecta a la altura de la esfera sensible (`H + 5`), no a la de
       la placa: si se proyectara abajo, el rayo caería sobre el cuerpo del
       integrado y seleccionaría el integrado en vez de la pata. */
    pinScreen(compId, pin) {
      if (!lastBoard) return null;
      const chip = lastBoard.chips.find(c => c.id === compId);
      if (!chip) return null;
      const h = pinHole(chip, pin);
      const q = holeXY(h.col, h.row, h.band || 0);
      const v = new THREE.Vector3(q.x, 21, q.y).project(camera);
      const r = canvas.getBoundingClientRect();
      return {
        x: r.left + ((v.x + 1) / 2) * r.width,
        y: r.top + ((1 - v.y) / 2) * r.height
      };
    },
    /* Proyección del punto medio de un cable a píxeles de página, y su
       red. Para que una sonda pueda poner el ratón encima de un cable
       concreto sin adivinar píxeles. */
    wireScreen(i = 0) {
      const t = wireTubes[i];
      if (!t || !t.userData.mid) return null;
      const v = t.userData.mid.clone().project(camera);
      const r = canvas.getBoundingClientRect();
      return {
        net: t.userData.net,
        x: r.left + ((v.x + 1) / 2) * r.width,
        y: r.top + ((1 - v.y) / 2) * r.height
      };
    },
    /* Lo que se está enseñando ahora mismo, para las sondas: en WebGL no
       hay DOM que preguntar. */
    hoverInfo() {
      if (!hover && !wireHoverNet) return null;
      return {
        kind: hover ? hover.kind : null,
        col: hover ? hover.col : null,
        row: hover ? hover.row : null,
        band: hover ? hover.band : null,
        rubber: rubber.visible,
        net: wireHoverNet
      };
    },
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      clear();
      /* El grupo de ayuda no cuelga de `root`, así que `clear()` no lo
         toca: se apaga a mano o se queda en la escena para siempre. */
      hoverRing.geometry.dispose();
      hoverRing.material.dispose();
      rubberGeo.dispose();
      rubber.material.dispose();
      scene.remove(hoverGroup);
      for (const t of chipTexCache.values()) t.dispose();
      for (const t of labelTexCache.values()) t.dispose();
      chipTexCache.clear();
      labelTexCache.clear();
      if (boardTex) boardTex.dispose();
      boardTex = null;
      renderer.dispose();
    }
  };
}
