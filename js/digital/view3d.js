/* ============================================================
   Electrónica digital · protoboard 3D
   ------------------------------------------------------------
   El MISMO montaje de la vista 2D, en tres dimensiones. Y también se
   puede CONSTRUIR:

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
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { setupRenderer, addStudio, aimKey, createAnimator, haloTexture, ease } from '../three-look.js';
import { BOARD, boardSize, bandOffset, holeXY, railXY, pinHole, netPalette,
  DISPLAY, displayXY, displayPinXY, SEG_LINES, stripBottom,
  UNO, unoPinXY, mcuPiece, mcuBottom } from './board.js';
import { chipDef } from './lab/engine.js';
import { chipBox, PITCH_MM } from '../parts/packages.js';
import { CHIP_BODY, CHIP_INK, CHIP_INK_DIM, hexToInt } from '../parts/appearance.js';

const P = BOARD.pitch;

/* La caja del integrado en el 3D, en unidades de escena, con las cotas del
   encapsulado. Igual que `chipBody2d` en el 2D y con la misma tabla: una
   sola verdad para las dos vistas. Se exporta para poder medirla sin
   montar la escena (`tests/model-3d.test.js`). */
export function chipBody3d(def) {
  return chipBox(def, P);
}

const C = {
  board: 0xe9e3d5,
  boardEdge: 0xcfc6b2,
  hole: 0x3b3630,
  chip: hexToInt(CHIP_BODY),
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
const INK_CHIP = CHIP_INK;
const INK_CHIP_DIM = CHIP_INK_DIM;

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
  ctx.fillStyle = CHIP_BODY;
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
  /* `h` es la altura del extremo sobre la placa: 0 en un agujero, la de
     la cabecera en el Arduino. */
  const ha = a.h || 0, hb = b.h || 0;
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
    pts.push(new THREE.Vector3(x, 4 + up * 0.8 + lift + ha * (1 - t) + hb * t, y));
  }
  return new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.1);
}

/* Cable con pliegues, el del montaje de varios tramos. Recorre los
   puntos de paso que ha dejado el usuario y se arquea sobre la placa: los
   dos extremos bajan hasta el agujero y los pliegues quedan en el aire,
   que es como queda un jumper al doblarlo. La altura del arco crece con
   la longitud total, con el mismo tope que `cableCurve`, para que un
   cable largo no se vaya a las nubes. */
function wireCurve(pts, lift) {
  if (!pts || pts.length < 2) return null;
  const n = pts.length;
  let len = 0;
  for (let i = 1; i < n; i++) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  const arch = Math.min(46, 12 + len * 0.055) + lift;
  const out = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const t = n === 1 ? 0 : i / (n - 1);
    /* El seno da 0 en las dos puntas y 1 en el centro: el cable sale y
       entra pegado a la placa y se levanta por el medio. */
    const up = Math.sin(Math.PI * t);
    out.push(new THREE.Vector3(p.x, 3.4 + (p.h || 0) + arch * up, p.y));
  }
  return new THREE.CatmullRomCurve3(out, false, 'catmullrom', 0.5);
}

/* Cable en «grapa». Sus montajes guardan cada
   `JumperWire` como CUATRO puntos: sube recto del agujero (y = 2 mm),
   cruza a una altura fija (9,7 mm) y baja recto al otro agujero. Es la
   forma de los puentes de hilo rígido que se cortan a medida, y la que
   deja leer un montaje denso: los cables no se cruzan en el aire. Cada
   cable va a su propia altura (`level`) para que dos que se cruzan no se
   atraviesen, y las esquinas llevan un radio pequeño, que es como queda
   el hilo al doblarlo. */
function stapleCurve(a, b, lift, level) {
  const ha = a.h || 0, hb = b.h || 0;
  const top = Math.max(ha, hb) + 10 + level + lift;
  const R = 3.2;
  const P0 = new THREE.Vector3(a.x, 0.6 + ha, a.y);
  const P1 = new THREE.Vector3(a.x, top, a.y);
  const P2 = new THREE.Vector3(b.x, top, b.y);
  const P3 = new THREE.Vector3(b.x, 0.6 + hb, b.y);
  const path = new THREE.CurvePath();
  const run = P2.clone().sub(P1);
  const len = run.length();
  if (len < 2 * R + 0.5) {
    path.add(new THREE.LineCurve3(P0, P1));
    path.add(new THREE.LineCurve3(P1, P2));
    path.add(new THREE.LineCurve3(P2, P3));
    return path;
  }
  const dir = run.clone().divideScalar(len);
  const c1a = P1.clone().add(new THREE.Vector3(0, -R, 0));
  const c1b = P1.clone().addScaledVector(dir, R);
  const c2a = P2.clone().addScaledVector(dir, -R);
  const c2b = P2.clone().add(new THREE.Vector3(0, -R, 0));
  path.add(new THREE.LineCurve3(P0, c1a));
  path.add(new THREE.QuadraticBezierCurve3(c1a, P1, c1b));
  path.add(new THREE.LineCurve3(c1b, c2a));
  path.add(new THREE.QuadraticBezierCurve3(c2a, P2, c2b));
  path.add(new THREE.LineCurve3(c2b, P3));
  return path;
}

/* ---------- modos de análisis (Voltaje / Corriente) ----------
   Hay tres formas de mirar el montaje: normal, por tensión y por
   corriente. Las dos últimas pintan cada cable con una rampa de color y
   apagan el suelo a «rayos X» para que el color se lea.

   Aquí el motor es de NIVELES LÓGICOS, así que la tensión sólo puede ser
   0 V o 5 V (VOH típico de la serie 74LS) y la corriente es la CARGA
   ESTIMADA de cada red: cada pata de entrada TTL pide IIH = 20 µA en
   alta e IIL = 0,4 mA en baja (datasheet 74LS00/74LS04 de TI). No es un
   análisis nodal —el laboratorio digital no resuelve MNA— y la leyenda
   lo dice con todas las letras: «carga estimada». Prometer amperios
   medidos con un motor que no los mide sería mentir en la pantalla. */
const V_COLD = new THREE.Color(0x2f6bd6);
const V_MID = new THREE.Color(0x9aa0a6);
const V_HOT = new THREE.Color(0xd64545);
const I_LOW = new THREE.Color(0x2f6bd6);
const I_MID = new THREE.Color(0xf4a261);
const I_HIGH = new THREE.Color(0xd64545);

/* Rampa de tres paradas: 0 → c0, 0,5 → c1, 1 → c2. */
function ramp(c0, c1, c2, t) {
  const x = Math.max(0, Math.min(1, Number.isFinite(t) ? t : 0));
  return x < 0.5 ? c0.clone().lerp(c1, x * 2)
    : c1.clone().lerp(c2, (x - 0.5) * 2);
}

export function createView3d(canvas, opts = {}) {
  /* `preserveDrawingBuffer`: la foto del montaje (`snapshot()`) lee el
     búfer con `toDataURL`, y sin esto el navegador lo vacía al terminar
     el fotograma y la imagen sale en blanco. Es la única razón de
     pedirlo; el coste es un poco de memoria de vídeo. */
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  /* El estudio común (js/three-look.js): tono fílmico, color sRGB y
     sombras suaves, como el traductor y el simulador. */
  setupRenderer(renderer, { exposure: 1.0 });

  const scene = new THREE.Scene();
  /* La cámara puede ser perspectiva u ortogonal (se cambia entre las
     dos, y la ortogonal es la que sirve para comprobar que un
     integrado está en la columna que toca: sin escorzo, dos columnas
     separadas se ven separadas). Por eso `camera` y `controls` son
     variables: al cambiar de proyección se rehace el control. */
  let projection = 'persp';
  const perspCam = new THREE.PerspectiveCamera(40, 1, 1, 20000);
  const orthoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, -20000, 20000);
  let camera = perspCam;

  let controls = null;
  function setupControls(cam) {
    const c = new OrbitControls(cam, canvas);
    c.enableDamping = true;
    c.dampingFactor = 0.08;
    c.maxPolarAngle = Math.PI * 0.49;
    if (projection === 'ortho') {
      /* En ortogonal el «zoom» es la escala del frustum, no la distancia. */
      c.minZoom = 0.12;
      c.maxZoom = 14;
      c.zoomSpeed = 0.9;
    } else {
      c.minDistance = 150;
      c.maxDistance = 6000;
    }
    return c;
  }
  controls = setupControls(camera);

  /* Luces y reflejos del estudio común. La placa es grande y clara: la
     luz de cielo va algo más alta que en el traductor para que el ABS no
     se vea gris con el tono fílmico. */
  const lights = addStudio(scene, renderer, { span: 900, height: 900, env: 0.55, hemi: 0.95, key: 1.55 });
  const key = lights.key;

  /* ---------- animación ----------
     La escena se reconstruye entera en cada cambio, así que lo que se
     anima no puede vivir en las mallas: vive en `anim`, por clave (el
     brillo del LED «Y0», la palanca del interruptor «A», el destello de
     la red «n3»), y cada malla nueva arranca desde el valor que tenía la
     anterior. Así el LED se enciende con un fundido y no de golpe, aunque
     al encenderse se haya rehecho toda la placa. */
  const anim = createAnimator(12);
  const clock = new THREE.Clock();
  let ledRigs = [];        /* LED de esta pasada: material, halo, luz */
  let partRigs = [];       /* palancas y tapas de esta pasada */
  let pulsers = [];        /* halos de selección y anillos de red que laten */
  let prevNetVals = null;  /* valores de la pasada anterior (destellos) */
  let prevSig = '';
  let intro = 1;           /* 0 → 1: subida de la escena al aparecer */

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
    }),
    /* Suelo de «rayos X»: en los modos de análisis la placa se apaga y
       deja ver los cables, que es lo que se está midiendo. */
    boardXray: new THREE.MeshStandardMaterial({
      color: 0x39404a, roughness: 0.9, transparent: true, opacity: 0.30,
      depthWrite: false
    })
  };

  let bs = { w: 0, h: 0 };
  let bandCount = 1;
  let lastW = 0, lastH = 0;
  let lastSizeKey = '';
  let active = true, needsFrame = true, raf = 0;
  let chipMeshes = [];
  /* Tiradores del gizmo de transformación. Van en su propia lista
     porque se pulsan ANTES que nada: si
     compartieran lista con los integrados, el tirador de girar quedaría
     tapado por el cuerpo de la pieza que está encima. */
  let gizmoMeshes = [];
  let switchMeshes = [];
  let pinMeshes = [];
  let wireMeshes = [];
  let busMeshes = [];
  let drag = null;
  /* Arrastre de un tirador del gizmo: {id, axis: 'x'|'z', col0, band0,
     x0, z0}. El punto de partida se guarda para que el movimiento sea
     relativo: el integrado sigue al puntero desde donde se cogió, no
     salta a ponerse debajo. */
  let gizmoDrag = null;
  let lastBoard = null;
  let lastValues = null;
  let lastBuildOpts = {};

  /* ---------- ayuda al montaje ----------
     Lo que hace que el 3D se sienta como una placa: el agujero que hay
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
  /* Pliegues ya puestos en el cable que se está tendiendo. La goma sale
     del ÚLTIMO, no del primer extremo: si no, al poner el segundo pliegue
     el hilo elástico volvería al agujero de salida y parecería que los
     anteriores no se han guardado. */
  let cableVia = [];
  let wireTubes = [];      /* tubos visibles, para el resaltado por red */
  let wireSheaths = [];    /* funda de cada cable (el tubo exterior) */
  let wireHoverNet = null; /* red cuyo cable está bajo el puntero */

  /* ---------- estado de los modos de vista ---------- */
  let viewMode = 'std';    /* 'std' | 'volt' | 'curr' */
  let analysis = null;     /* red → { v, mA } que calcula la aplicación */
  let maxMA = 1;           /* fondo de escala del modo corriente */
  let showGrid = true;     /* rejilla del suelo (majorSpacing = 5) */
  let gridGroup = null;    /* el grupo de la rejilla del último build */
  let showAxis = true;     /* ejes X/Y/Z en la esquina */
  let showShadows = true;
  let hoverChipId = null;  /* integrado bajo el puntero (contorno) */
  let chipOutlines = new Map(); /* id → malla de contorno */
  let ghost = null;        /* huella de la pieza que se arrastra */
  /* Forma de los cables: 'arc' (arco, la de siempre) o 'staple'
     (grapa). */
  let cableStyle = 'arc';
  let mcuMeshes = [];      /* cuerpos de los Arduino (para pulsarlos) */
  /* Materiales compartidos de las piezas. */
  const matX = {
    pcb: new THREE.MeshStandardMaterial({ color: 0x00878f, roughness: 0.6, metalness: 0.05 }),
    header: new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.7 }),
    socket: new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.9 }),
    socketOn: new THREE.MeshStandardMaterial({ color: 0xff5a4d, emissive: 0xff3b2f, emissiveIntensity: 1.2, roughness: 0.5 }),
    metal: new THREE.MeshStandardMaterial({ color: 0xc9cdd2, roughness: 0.28, metalness: 0.92 }),
    black: new THREE.MeshStandardMaterial({ color: 0x161616, roughness: 0.55 }),
    redCap: new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.45 }),
    capCan: new THREE.MeshStandardMaterial({ color: 0x1d2b4a, roughness: 0.4, metalness: 0.4 }),
    tip: new THREE.MeshStandardMaterial({ color: 0xd8d2c4, roughness: 0.25, metalness: 0.95 }),
    ledOff: new THREE.MeshStandardMaterial({ color: 0x7a6a40, roughness: 0.5 }),
    /* El SG90 es azul y su cuerno blanco. */
    servoBody: new THREE.MeshStandardMaterial({ color: 0x2f6fb0, roughness: 0.45 }),
    sonarBody: new THREE.MeshStandardMaterial({ color: 0x1f3b57, roughness: 0.5 }),
    /* El potenciómetro es azul oscuro con el cursor metálico; la LDR, su
       cuerpo marrón con la cara sensible encima. */
    potBody: new THREE.MeshStandardMaterial({ color: 0x24405f, roughness: 0.5 }),
    ldrBody: new THREE.MeshStandardMaterial({ color: 0x4a3a22, roughness: 0.6 }),
    /* El DHT11 de los módulos azules: cuerpo claro con su rejilla. */
    dhtBody: new THREE.MeshStandardMaterial({ color: 0x2b5f8a, roughness: 0.55 }),
    /* La tira: la regleta negra y los píxeles, que se pintan con su color. */
    stripBody: new THREE.MeshStandardMaterial({ color: 0x1b2a33, roughness: 0.6 }),
    /* El LCD: placa azul y pantalla verde que brilla un poco. */
    lcdBody: new THREE.MeshStandardMaterial({ color: 0x1f3b57, roughness: 0.5 }),
    lcdScreen: new THREE.MeshStandardMaterial({
      color: 0x0b3d22, emissive: 0x0d5c33, emissiveIntensity: 0.55, roughness: 0.45
    }),
    horn: new THREE.MeshStandardMaterial({ color: 0xe8e8e8, roughness: 0.5 }),
    /* El DevKit es negro y la Pico verde oscuro; el Uno tiene el suyo. */
    pcbBlack: new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.65, metalness: 0.05 }),
    pcbGreen: new THREE.MeshStandardMaterial({ color: 0x0d4a2f, roughness: 0.6, metalness: 0.05 }),
    ledAmber: new THREE.MeshStandardMaterial({ color: 0xffb020, emissive: 0xff9a00, emissiveIntensity: 2.2, roughness: 0.4 }),
    ledGreen: new THREE.MeshStandardMaterial({ color: 0x3ddc6a, emissive: 0x22c55e, emissiveIntensity: 2.0, roughness: 0.4 })
  };

  /* ---------- cachés de textura ----------
     Repintar los lienzos en cada `render()` sería caro: se pinta una vez
     por tipo de integrado y por tamaño de placa, y se reutiliza. Como
     los materiales sí se tiran en cada reconstrucción, hay que decirle
     a `disposeTree` qué texturas NO debe destruir. */
  const chipTexCache = new Map();
  const labelTexCache = new Map();
  /* Serigrafía de las placas de pie (ESP32 y Pico): una por placa. */
  const tallSilkCache = new Map();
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
    for (const t of tallSilkCache.values()) keep.add(t);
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
          if (m.map && !(keep && keep.has(m.map)) && !(m.map.userData && m.map.userData.shared)) m.map.dispose();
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

  /* Color de un cable según el modo de vista. Devuelve null en el modo
     normal, donde manda la paleta de redes. */
  function analysisColor(net) {
    if (viewMode === 'std') return null;
    const a = analysis && analysis.get ? analysis.get(net) : null;
    if (viewMode === 'volt') return ramp(V_COLD, V_MID, V_HOT, (a ? a.v : 0) / 5);
    const mA = a ? a.mA : 0;
    return ramp(I_LOW, I_MID, I_HIGH, maxMA > 0 ? mA / maxMA : 0);
  }

  /* ---------- rejilla del suelo ----------
     La rejilla del suelo: línea fina cada paso de placa y línea
     gruesa cada cinco (`majorSpacing`). Se dibuja también por fuera de la
     placa, que es lo que da sensación de mesa de trabajo y ayuda a leer
     la vertical cuando se mira desde arriba. */
  function buildGrid() {
    const x0 = -120, x1 = bs.w + 100;
    const z0 = -50, z1 = bs.h + 50;
    const y = -0.6;
    const minor = [], majorPts = [];
    let i = 0;
    for (let x = x0; x <= x1 + 0.01; x += P, i++) {
      (i % 5 === 0 ? majorPts : minor).push(x, y, z0, x, y, z1);
    }
    i = 0;
    for (let z = z0; z <= z1 + 0.01; z += P, i++) {
      (i % 5 === 0 ? majorPts : minor).push(x0, y, z, x1, y, z);
    }
    const g = new THREE.Group();
    const mk = (pts, color, opacity) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      return new THREE.LineSegments(geo, new THREE.LineBasicMaterial({
        color, transparent: true, opacity
      }));
    };
    g.add(mk(minor, 0xb9b2a4, 0.30));
    g.add(mk(majorPts, 0x8d8474, 0.52));
    g.visible = showGrid;
    return g;
  }

  /* ---------- ejes de la esquina ----------
     Tres flechas que giran con la cámara. Se pintan en un recuadro con
     `setViewport` sobre el mismo lienzo, que es la forma de dibujar dos
     cámaras sin montar un segundo canvas. */
  const axisScene = new THREE.Scene();
  const axisCam = new THREE.PerspectiveCamera(42, 1, 0.1, 50);
  (function buildAxes() {
    for (const a of [
      { d: [1, 0, 0], c: 0xd94b4b, n: 'X' },
      { d: [0, 1, 0], c: 0x4f9d5d, n: 'Y' },
      { d: [0, 0, 1], c: 0x3f6fd1, n: 'Z' }
    ]) {
      const v = new THREE.Vector3(a.d[0], a.d[1], a.d[2]);
      axisScene.add(new THREE.ArrowHelper(v, new THREE.Vector3(0, 0, 0), 1.15, a.c, 0.34, 0.2));
      const cv = document.createElement('canvas');
      cv.width = cv.height = 64;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#' + a.c.toString(16).padStart(6, '0');
      ctx.font = '700 44px ' + MONO;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(a.n, 32, 34);
      const spr = new THREE.Sprite(new THREE.SpriteMaterial({
        map: textureOf(cv), transparent: true, depthWrite: false
      }));
      spr.position.copy(v).multiplyScalar(1.62);
      spr.scale.set(0.66, 0.66, 0.66);
      axisScene.add(spr);
    }
  })();

  function build(board, values, options = {}) {
    clear();
    chipMeshes = [];
    gizmoMeshes = [];
    switchMeshes = [];
    pinMeshes = [];
    wireMeshes = [];
    busMeshes = [];
    wireTubes = [];
    wireSheaths = [];
    chipOutlines = new Map();
    mcuMeshes = [];
    ghost = null;
    wireHoverNet = null;
    hoverChipId = null;
    ledRigs = [];
    partRigs = [];
    pulsers = [];
    fastUntil = performance.now() + 800;
    /* Destello de las redes que cambian de valor desde la pasada
       anterior: solo si el montaje es el mismo (mismas piezas), para que
       abrir otro circuito no encienda todos los cables a la vez. */
    {
      const sig = (board.chips || []).map(c => c.id + c.chip + c.col).join() + '|' + (board.wires || []).length;
      if (values && prevNetVals && sig === prevSig) {
        for (const [net, v] of values) {
          if (prevNetVals.has(net) && prevNetVals.get(net) !== v) anim.kick('flash:' + net, 1, 0, 5);
        }
      }
      if (!prevSig && (board.chips || []).length) intro = 0;
      prevSig = sig;
      prevNetVals = values ? new Map(values) : null;
    }
    lastBoard = board;
    lastValues = values || null;
    lastBuildOpts = options;

    /* Datos del modo de análisis. La aplicación los calcula donde tiene
       el laboratorio (`netLoad`), no aquí: la vista no sabe de patas ni
       de corrientes, sólo de colores. */
    analysis = options.analysis || null;
    if (options.viewMode) viewMode = options.viewMode;
    /* Fondo de escala del modo corriente: la red MÁS cargada del montaje.
       Se busca el máximo de verdad (empezando en 0, no en 1) o una red
       de 0,4 mA se quedaría a media escala y la rampa no diría nada. */
    maxMA = 0;
    if (analysis && analysis.forEach) {
      analysis.forEach(a => { if (a && a.mA > maxMA) maxMA = a.mA; });
    }
    if (!(maxMA > 0)) maxMA = 1;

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

    /* En los modos de análisis la placa se vuelve translúcida: el color
       de los cables es el dato, y un suelo opaco lo tapa. */
    const slabMat = viewMode === 'std' ? mat.board : mat.boardXray;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(bs.w + 16, 10, bs.h + 16), slabMat);
    slab.position.set(OX + bs.w / 2, -5, OZ + bs.h / 2);
    slab.receiveShadow = true;
    root.add(slab);

    const edge = new THREE.Mesh(new THREE.BoxGeometry(bs.w + 24, 4, bs.h + 24), mat.edge);
    edge.position.set(OX + bs.w / 2, -11, OZ + bs.h / 2);
    root.add(edge);

    /* Rejilla del suelo (va siempre puesta, con línea gruesa cada
       cinco pasos). Va antes que todo lo demás para que quede debajo. */
    gridGroup = buildGrid();
    root.add(gridGroup);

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
    const legs = [];
    for (const chip of board.chips) {
      const def = chip.def || chipDef(chip.chip);
      if (!def) continue;
      const half = def.pins / 2;
      const band = chip.band || 0;
      const e0 = holeXY(chip.col, 'e', band);
      const e1 = holeXY(chip.col + half - 1, 'e', band);
      const f = holeXY(chip.col, 'f', band);
      const cx = (e0.x + e1.x) / 2;
      const cz = (e0.y + f.y) / 2;
      /* La caja es la del encapsulado, en milímetros, con la misma tabla que
         usa el 2D (`js/parts/packages.js`): 19,3 × 6,35 × 3,3 en un DIP-14.
         Antes se estiraba de fila a fila —9,35 mm de fondo, 3 de más— y el
         alto eran 16 unidades que el comentario llamaba «unos 3 mm» y eran
         2,71. Lo mide `tests/model-3d.test.js` contra la ficha. */
      const caja = chipBody3d(def);
      const w = caja.w;
      const d = caja.d;

      /* El alto sale de la ficha, como el resto de la caja: 3,3 mm de
         plástico en un DIP, que con el paso de 2,54 son 19,5 unidades. Antes
         eran 16 fijas —2,71 mm— y el comentario decía «unos 3 mm». */
      const H = caja.h;
      /* Dos niveles de detalle: de cerca, el cuerpo con las aristas
         redondeadas del plástico moldeado; de lejos, una caja (las
         aristas ya no se distinguen y sobran triángulos). Las dos mallas llevan el id para que el rayo
         encuentre el integrado sea cual sea el nivel que se está viendo. */
      const body = new THREE.LOD();
      const lod0 = new THREE.Mesh(new RoundedBoxGeometry(w, H, d, 2, 1.8), mat.chip);
      const lod1 = new THREE.Mesh(new THREE.BoxGeometry(w, H, d), mat.chip);
      for (const m of [lod0, lod1]) { m.castShadow = true; m.userData.chipId = chip.id; }
      body.addLevel(lod0, 0);
      body.addLevel(lod1, 1700);
      body.position.set(cx, H / 2 + 4, cz);
      body.userData.chipId = chip.id;
      root.add(body);
      chipMeshes.push(body);

      /* Contorno (QuickOutline): una caja de caras traseras algo mayor
         que el cuerpo. Sólo asoma el filo, así que se lee como un
         contorno y no como un segundo integrado. Se enciende al pasar el
         ratón y se queda fijo en el seleccionado. */
      const outline = new THREE.Mesh(
        new THREE.BoxGeometry(w + 5, H + 5, d + 5),
        new THREE.MeshBasicMaterial({
          color: C.select, side: THREE.BackSide, transparent: true,
          opacity: 0.85, depthWrite: false
        })
      );
      outline.position.copy(body.position);
      outline.userData.chipId = chip.id;
      outline.userData.selected = chip.id === selectedChip;
      outline.visible = outline.userData.selected;
      root.add(outline);
      chipOutlines.set(chip.id, outline);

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
        halo.userData.pulse = 0.95;
        pulsers.push(halo);
        root.add(halo);
        const glow = new THREE.Mesh(
          new THREE.PlaneGeometry(w + 12, d + 12),
          new THREE.MeshBasicMaterial({ color: C.select, transparent: true, opacity: 0.16, depthWrite: false })
        );
        glow.rotation.x = -Math.PI / 2;
        glow.position.set(cx, 0.4, cz);
        glow.userData.pulse = 0.16;
        pulsers.push(glow);
        root.add(glow);
        /* Y los tiradores, que es lo que convierte «está elegido» en
           «se puede mover y girar sin adivinar». */
        buildGizmo(chip, cx, cz, w, d, H);
      }

      for (let pin = 1; pin <= def.pins; pin++) {
        const h = pinHole(chip, pin);
        const p = holeXY(h.col, h.row, h.band || 0);
        /* La pata se apunta y se dibuja al final, todas juntas. */
        legs.push({ x: p.x, z: p.y, inward: h.row === 'e' ? 1 : -1 });

        /* Pata de la red señalada: un anillo cian tumbado sobre el
           agujero, que es lo que en el 2D hace el círculo grande. Sin
           esto, en el 3D no había forma de saber qué pata era la que se
           estaba cableando: el resaltado sólo existía en el plano.

           Se dibuja SIN `depthTest` y con `renderOrder` alto porque el
           aro va a ras de placa y el cuerpo del DIP mide 16 unidades de
           alto: desde cualquier ángulo, la pared del integrado se come
           16 unidades de suelo a su alrededor y el aro quedaba dentro de
           esa sombra geométrica. Estaba en la escena (se comprobó con
           una sonda que contaba mallas) y no se veía en el lienzo. */
        if (hlPins.has(chip.id + ':' + pin)) {
          const ring = new THREE.Mesh(
            new THREE.TorusGeometry(5.6, 1.4, 8, 24),
            new THREE.MeshBasicMaterial({ color: C.hlNet, depthTest: false })
          );
          ring.rotation.x = -Math.PI / 2;
          ring.position.set(p.x, 1.3, p.y);
          ring.renderOrder = 20;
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

    /* Patas de TODOS los integrados en dos mallas instanciadas (el hombro
       y el pie), que es lo que hay que hacer con las patas: una placa
       con diez integrados son 140 patas, y 140 mallas sueltas eran 140
       llamadas de dibujo para unas piezas de dos milímetros. El pie entra
       en el agujero y el hombro lo une al cuerpo por debajo, en el hueco
       de 4 unidades que queda entre el plástico y la placa. */
    if (legs.length) {
      const foot = new THREE.InstancedMesh(new THREE.BoxGeometry(2.2, 5.2, 1.4), mat.pin, legs.length);
      const shoulder = new THREE.InstancedMesh(new THREE.BoxGeometry(3.4, 1.2, 5.4), mat.pin, legs.length);
      const dm = new THREE.Object3D();
      legs.forEach((l, i) => {
        dm.position.set(l.x, 2.2, l.z);
        dm.rotation.set(0, 0, 0);
        dm.updateMatrix();
        foot.setMatrixAt(i, dm.matrix);
        dm.position.set(l.x, 4.4, l.z + l.inward * 2.4);
        dm.updateMatrix();
        shoulder.setMatrixAt(i, dm.matrix);
      });
      foot.instanceMatrix.needsUpdate = true;
      shoulder.instanceMatrix.needsUpdate = true;
      root.add(foot, shoulder);
    }

    /* --- cables --- */
    const colors = netPalette(board);
    let wireIx = 0;
    /* Los cables de un bus no se tienden de uno en uno: se tiende el bus,
       igual que en el 2D. Si no, se verían las dos cosas a la vez. */
    const bused = new Set();
    for (const bb of (board.buses || [])) for (const id of (bb.wires || [])) bused.add(id);
    for (const w of board.wires) {
      if (w.id && bused.has(w.id)) continue;
      const a = point3(w.a), b = point3(w.b);
      if (!a || !b) continue;
      const on = values && values.get(w.net);
      const sel = !!(w.id && w.id === selectedWire);
      /* El cable elegido manda sobre el resaltado: si has pulsado uno, es
         ese el que quieres ver, aunque la red entera esté señalada. */
      const hl = !sel && !!(highlightNet && w.net === highlightNet);
      /* Un cable con pliegues manda sobre el estilo: si el usuario lo ha
         doblado, se respeta su recorrido aunque esté puesto el modo
         «grapa», porque si no su trabajo desaparece al cambiar de estilo. */
      const lift = sel ? 3 : hl ? 1.5 : 0;
      const bent = w.via && w.via.length
        ? wireCurve([a, ...w.via.map(v => ({ x: v.x, y: v.y })), b], lift)
        : null;
      const curve = bent || (cableStyle === 'staple'
        ? stapleCurve(a, b, lift, (wireIx++ % 6) * 4)
        : cableCurve(a, b, lift));
      /* En los modos de análisis manda el color del dato; la selección y
         el resaltado siguen por delante, que si no se pierde el cable que
         el usuario acaba de pulsar. */
      const an = sel || hl ? null : analysisColor(w.net);
      const col = new THREE.Color(sel ? C.wireSel : hl ? C.hlNet
        : an || colors.get(w.net) || '#9a8f84');
      const rad = sel ? 2.6 : hl ? 2.3 : on ? 1.9 : 1.6;
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 22, rad, 6, false),
        new THREE.MeshStandardMaterial({
          color: col,
          roughness: 0.45,
          metalness: 0.1,
          /* Un cable que lleva 1 se enciende por dentro. Es el aviso de
             «esto está vivo»: sin él, un cable alimentado y uno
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

      /* Funda: cada cable se dibuja con DOS tubos —el conductor
         (`wireRend`) y la funda aislante (`sheathRend`)— y de ahí sale el
         aspecto de jumper de verdad: el hilo por dentro y el plástico
         translúcido por fuera. Sin ella los cables parecían alambre
         desnudo. */
      const sheath = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 18, rad * 1.62, 8, false),
        new THREE.MeshStandardMaterial({
          color: col, roughness: 0.55, metalness: 0,
          transparent: true, opacity: viewMode === 'std' ? 0.26 : 0.15,
          depthWrite: false
        })
      );
      sheath.userData.net = w.net;
      sheath.userData.baseColor = col.clone();
      sheath.userData.baseEmissive = sheath.material.emissive.clone();
      sheath.userData.baseEmissiveIntensity = 0;
      root.add(sheath);
      wireSheaths.push(sheath);

      /* Puntas metálicas: el hilo pelado que entra en el agujero. Se
         ven en cada extremo y son las que dicen «este cable está
         clavado aquí», sobre todo mirando desde arriba. */
      for (const q of [a, b]) {
        const tip = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.62, rad * 0.62, 5.2, 8), matX.tip);
        tip.position.set(q.x, 1.2 + (q.h || 0), q.y);
        root.add(tip);
      }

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

    /* --- buses ---
       El mismo criterio que el 2D: un tubo grueso del
       centro de un puerto al del otro, y una derivación corta a cada
       pata. En 3D se nota más que en el 2D: ocho cables de colores
       tapizan la placa, y un cable plano la deja ver. */
    for (const b of (board.buses || [])) {
      const fs = (b.from || []).map(point3).filter(Boolean);
      const ts = (b.to || []).map(point3).filter(Boolean);
      if (fs.length < 2 || ts.length < 2) continue;
      const centro = list => new THREE.Vector3(
        list.reduce((s, p) => s + p.x, 0) / list.length,
        list.reduce((s, p) => s + p.y, 0) / list.length,
        list.reduce((s, p) => s + p.z, 0) / list.length
      );
      const ma = centro(fs);
      const mb = centro(ts);
      const selB = b.id === options.selectedBus;
      const hlB = !!(highlightNet && (b.nets || []).some(n => n === highlightNet));
      const vivo = (b.nets || []).some(n => values && values.get(n));
      const col = new THREE.Color(selB ? C.wireSel : hlB ? C.hlNet : (colors.get((b.nets || [])[0]) || '#9a8f84'));
      const mat = new THREE.MeshStandardMaterial({
        color: col, roughness: 0.45, metalness: 0.1,
        emissive: vivo ? col : 0x000000,
        emissiveIntensity: selB ? 0.55 : vivo ? 0.18 : 0
      });
      const trunk = new THREE.Mesh(
        new THREE.TubeGeometry(cableCurve(ma, mb, selB ? 2 : 0), 24,
          1.5 + Math.min(8, b.bits) * 0.26, 8, false), mat);
      trunk.castShadow = true;
      trunk.userData.net = (b.nets || [])[0];
      root.add(trunk);
      for (const p of fs) root.add(new THREE.Mesh(new THREE.TubeGeometry(cableCurve(p, ma, 0), 8, 0.75, 5, false), mat));
      for (const p of ts) root.add(new THREE.Mesh(new THREE.TubeGeometry(cableCurve(mb, p, 0), 8, 0.75, 5, false), mat));

      /* Zona sensible del bus entero: pulsarlo lo elige, como el cable. */
      const hit = new THREE.Mesh(
        new THREE.TubeGeometry(cableCurve(ma, mb, 0), 16, 3.6, 6, false),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
      );
      hit.userData.busId = b.id;
      root.add(hit);
      busMeshes.push(hit);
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

    /* --- sensores de ultrasonidos --- */
    for (const sn of board.sonars || []) root.add(buildSonar(sn));

    /* --- potenciómetro y LDR --- */
    for (const an of board.analogs || []) root.add(buildAnalog(an));

    /* --- LCD 16×2 --- */
    for (const lc of board.lcds || []) root.add(buildLcd(lc));

    /* --- tira WS2812 --- */
    for (const st of board.strips || []) root.add(buildStrip(st));

    /* --- servos --- */
    for (const sv of board.servos || []) {
      root.add(buildServo(sv, !!(highlightNet && sv.net === highlightNet)));
    }

    /* --- visualizadores de 7 segmentos --- */
    for (const d of board.displays || []) root.add(buildDisplay(d));

    /* --- Arduino Uno --- */
    for (const m of board.mcus || []) {
      const pc = mcuPiece(m.board);
      root.add(pc.outline === 'tall' ? buildModule(pc, m, highlightNet) : buildUno(m, highlightNet));
    }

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
     justo lo que no puede pasar en un montaje.

     El nombre va impreso en la cara superior (es lo que se ve desde el
     ángulo de cámara por defecto) y el nivel, en la placa, delante. La
     pieza móvil se arrima al frente para no tapar el nombre. */

  /* Aro plano del resaltado de red. Un torus tumbado cuesta cuatro
     vértices y no necesita material propio por pieza. */
  function hlRing(radius, y) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(radius, 1.2, 8, 30),
      new THREE.MeshBasicMaterial({ color: C.hlNet, transparent: true })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = y;
    ring.userData.pulse = 1;
    pulsers.push(ring);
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
      const akey = 'part:' + (sw.comp || sw.name);
      anim.set(akey, on ? 1 : 0, 22);
      const rig = { key: akey, apply: v => { cap.position.set(0, 15 - 3 * v, 7); } };
      rig.apply(anim.get(akey));
      partRigs.push(rig);
      g.add(cap);
    } else {
      /* Interruptor: palanca basculante, verde cuando cierra. */
      const lever = new THREE.Mesh(
        new THREE.BoxGeometry(16, 6, 15),
        new THREE.MeshStandardMaterial({ color: on ? 0x4ade80 : 0x94a3b8, roughness: 0.4 })
      );
      /* La palanca bascula de un lado al otro en ~0,15 s. */
      const akey = 'part:' + (sw.comp || sw.name);
      anim.set(akey, on ? 1 : 0, 18);
      const rig = { key: akey, apply: v => {
        lever.position.set(0, 14, 10 - 6 * v);
        lever.rotation.x = -0.3 + 0.6 * v;
      } };
      rig.apply(anim.get(akey));
      partRigs.push(rig);
      g.add(lever);
    }

    /* Nivel, en la placa, delante de la pieza (como el 1/0 del 2D). */
    g.add(flatLabel(on ? '1' : '0', 0, 24, 14, 12, on ? '#1f8a4c' : INK_SOFT, 10));
    return g;
  }

  /* HC-SR04: una placa azul con los dos transductores cilíndricos mirando
     adelante y las cuatro patas por detrás. */
  function buildSonar(sn) {
    const g = new THREE.Group();
    g.position.set(bs.w + 100, 0, sn.y + 13);
    const body = new THREE.Mesh(new RoundedBoxGeometry(48, 22, 26, 2, 2), matX.sonarBody);
    body.position.y = 11;
    body.castShadow = true;
    body.receiveShadow = true;
    body.userData.part = sn.comp;
    g.add(body);
    for (const dz of [-11, 11]) {
      const eye = new THREE.Mesh(new THREE.CylinderGeometry(8, 8, 8, 20), matX.metal);
      eye.rotation.z = Math.PI / 2;
      eye.position.set(26, 13, dz);
      eye.castShadow = true;
      g.add(eye);
    }
    for (let k = 0; k < 4; k++) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(4, 12, 4), matX.metal);
      leg.position.set(-24, 6, -9 + k * 6);
      g.add(leg);
      const hit = new THREE.Mesh(
        new THREE.SphereGeometry(6, 10, 8),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
      );
      hit.position.set(bs.w + 100 - 24, 12, sn.y + 13 - 9 + k * 6);
      hit.userData.pin = { comp: sn.comp, pin: k + 1 };
      root.add(hit);
      pinMeshes.push(hit);
    }
    g.add(flatLabel(`${sn.name || ''} · ${sn.cm} cm`, 0, 34, 90, 12, INK, 8, 0.4));
    return g;
  }

  /* Tira WS2812: una regleta con un cubo por píxel, del color que tenga. Los
     píxeles van con `MeshBasicMaterial` (sin luz): un LED encendido se ve
     encendido, que es lo que hace falta, y un apagado se ve negro. */
  function buildStrip(st) {
    const g = new THREE.Group();
    const n = Math.max(1, st.n || 1);
    const step = Math.min(6, 60 / n);
    const w = n * step;
    g.position.set(bs.w + 100, 0, st.y + 6);
    const body = new THREE.Mesh(new RoundedBoxGeometry(w + 4, 3, 10, 1, 1), matX.stripBody);
    body.position.y = 1.5;
    body.castShadow = true;
    body.receiveShadow = true;
    body.userData.part = st.comp;
    g.add(body);
    for (let i = 0; i < n; i++) {
      const [r, gg, b] = (st.pixels && st.pixels[i]) || [0, 0, 0];
      const on = r + gg + b > 0;
      const px = new THREE.Mesh(
        new THREE.BoxGeometry(step * 0.78, 3, step * 0.78),
        new THREE.MeshBasicMaterial({ color: on ? (r << 16) | (gg << 8) | b : 0x101418 })
      );
      px.position.set(-w / 2 + step * (i + 0.5), 4, 0);
      px.userData.part = st.comp;
      g.add(px);
    }
    for (let k = 0; k < 3; k++) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(4, 8, 4), matX.metal);
      leg.position.set(-w / 2 - 3, 4, -3 + k * 3);
      g.add(leg);
      const hit = new THREE.Mesh(
        new THREE.SphereGeometry(6, 10, 8),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
      );
      hit.position.set(bs.w + 100 - w / 2 - 3, 8, st.y + 6 - 3 + k * 3);
      hit.userData.pin = { comp: st.comp, pin: k + 1 };
      root.add(hit);
      pinMeshes.push(hit);
    }
    g.add(flatLabel(`${st.name || ''} · ${n}`, 0, 18, 90, 12, INK, 8, 0.4));
    return g;
  }

  /* LCD 16×2 por I²C: la placa con su pantalla verde y las dos líneas que el
     sketch ha escrito, encima. Sin luz de fondo el texto se apaga, que es lo
     que se ve en la placa cuando se quita el jumper. */
  function buildLcd(lc) {
    const g = new THREE.Group();
    const w = Math.max(60, lc.cols * 5.8 + 12);
    g.position.set(bs.w + 100, 0, lc.y + 14);
    const body = new THREE.Mesh(new RoundedBoxGeometry(w, 10, 40, 2, 2), matX.lcdBody);
    body.position.y = 5;
    body.castShadow = true;
    body.receiveShadow = true;
    body.userData.part = lc.comp;
    g.add(body);
    const screen = new THREE.Mesh(new THREE.BoxGeometry(w - 14, 1.2, 28), matX.lcdScreen);
    screen.position.y = 10.2;
    g.add(screen);
    if (lc.on !== false) {
      const color = lc.backlight === false ? '#4e7d5c' : '#8ef0a8';
      for (let r = 0; r < lc.rows; r++) {
        const txt = ((lc.lines && lc.lines[r]) || '').slice(0, lc.cols);
        if (!txt.trim()) continue;
        g.add(flatLabel(txt, 0, -6 + r * 12, w - 18, 9, color, 8, 11));
      }
    }
    for (let k = 0; k < 4; k++) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(4, 10, 4), matX.metal);
      leg.position.set(-w / 2 + 4, 5, -9 + k * 6);
      g.add(leg);
      const hit = new THREE.Mesh(
        new THREE.SphereGeometry(6, 10, 8),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
      );
      hit.position.set(bs.w + 100 - w / 2 + 4, 10, lc.y + 14 - 9 + k * 6);
      hit.userData.pin = { comp: lc.comp, pin: k + 1 };
      root.add(hit);
      pinMeshes.push(hit);
    }
    g.add(flatLabel(lc.name || '', 0, 26, 90, 12, INK, 8, 0.4));
    return g;
  }

  /* Potenciómetro y LDR: módulos de tres patas —VCC, AO y GND—, igual que el
     HC-SR04 pero más bajos. El potenciómetro enseña su cursor sobre una
     ranura; la LDR, su cara sensible, que brilla más cuanto más luz le llega.
     Lo que cambia el valor es el deslizador de la barra, no la pieza. */
  function buildAnalog(an) {
    const g = new THREE.Group();
    g.position.set(bs.w + 100, 0, an.y + 13);
    const pot = an.kind === 'pot';
    const dht = an.kind === 'dht';
    const pct = Math.max(0, Math.min(100, Number(an.pos) || 0));
    const body = new THREE.Mesh(new RoundedBoxGeometry(44, 18, 26, 2, 2),
      pot ? matX.potBody : dht ? matX.dhtBody : matX.ldrBody);
    body.position.y = 9;
    body.castShadow = true;
    body.receiveShadow = true;
    body.userData.part = an.comp;
    g.add(body);
    if (pot) {
      const slot = new THREE.Mesh(new THREE.BoxGeometry(30, 2, 3), matX.socket);
      slot.position.set(0, 18.5, 0);
      g.add(slot);
      const knob = new THREE.Mesh(new THREE.BoxGeometry(8, 6, 10), matX.tip);
      knob.position.set(-14 + (28 * pct) / 100, 21, 0);
      knob.castShadow = true;
      g.add(knob);
    } else if (dht) {
      /* La rejilla por la que respira el sensor: cuatro ranuras hundidas. */
      for (let k = 0; k < 4; k++) {
        const slot = new THREE.Mesh(new THREE.BoxGeometry(18, 1.2, 2.2), matX.socket);
        slot.position.set(0, 18.4, -7.5 + k * 5);
        g.add(slot);
      }
    } else {
      const face = new THREE.Mesh(
        new THREE.CylinderGeometry(8, 8, 1.6, 20),
        new THREE.MeshStandardMaterial({
          color: 0xe8a33d,
          emissive: 0xffc04d,
          emissiveIntensity: 0.15 + (1.6 * pct) / 100,
          roughness: 0.45
        })
      );
      face.position.y = 18.6;
      g.add(face);
      /* Las dos pistas del serpentín: es lo que hace que una LDR se
         reconozca en el montaje. */
      for (const dx of [-3.5, 3.5]) {
        const track = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.6, 11), matX.socket);
        track.position.set(dx, 19.5, 0);
        g.add(track);
      }
    }
    for (let k = 0; k < 3; k++) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(4, 10, 4), matX.metal);
      leg.position.set(-22, 5, -8 + k * 8);
      g.add(leg);
      const hit = new THREE.Mesh(
        new THREE.SphereGeometry(6, 10, 8),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
      );
      hit.position.set(bs.w + 100 - 22, 10, an.y + 13 - 8 + k * 8);
      hit.userData.pin = { comp: an.comp, pin: k + 1 };
      root.add(hit);
      pinMeshes.push(hit);
    }
    const rotulo = dht ? `${an.temp} °C · ${an.hum} %` : `${pct} %`;
    g.add(flatLabel(`${an.name || ''} · ${rotulo}`, 0, 30, 90, 12, INK, 8, 0.4));
    return g;
  }

  /* Servo SG90: cuerpo azul con sus dos pestañas, el eje y el cuerno, que
     gira con el ángulo que manda el sketch. El cuerno se anima —no salta—
     para que se vea el movimiento, que es de lo que va la pieza. */
  function buildServo(sv, hl) {
    const g = new THREE.Group();
    g.position.set(bs.w + 100, 0, sv.y + 17);
    if (hl) g.add(hlRing(18, 0.9));
    const body = new THREE.Mesh(new RoundedBoxGeometry(44, 30, 34, 3, 2.5), matX.servoBody);
    body.position.y = 15;
    body.castShadow = true;
    body.receiveShadow = true;
    body.userData.part = sv.comp;
    g.add(body);
    for (const dx of [-24.5, 24.5]) {
      const tab = new THREE.Mesh(new THREE.BoxGeometry(6, 6, 12), matX.servoBody);
      tab.position.set(dx, 15, 0);
      g.add(tab);
    }
    /* La tapa del eje, que sobresale por arriba. */
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 4, 18), matX.black);
    cap.position.set(0, 31, 0);
    g.add(cap);
    /* El cuerno: una barra que sale del eje. Se guarda para girarla. */
    const horn = new THREE.Group();
    horn.position.set(0, 34, 0);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(30, 3, 6), matX.horn);
    arm.position.set(-13, 0, 0);
    arm.castShadow = true;
    horn.add(arm);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 4, 16), matX.horn);
    horn.add(hub);
    /* 0° a la izquierda, 90° arriba, 180° a la derecha: el mismo convenio
       que el 2D. En la escena, girar alrededor de «y» lleva -x hacia +z, así
       que el ángulo del servo entra en negativo. */
    horn.rotation.y = (sv.angle * Math.PI) / 180;
    g.add(horn);
    /* Las tres patas, por el lado izquierdo del cuerpo. */
    for (let k = 0; k < 3; k++) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(4, 12, 4), matX.metal);
      leg.position.set(-22, 6, -8 + k * 8);
      g.add(leg);
      const hit = new THREE.Mesh(
        new THREE.SphereGeometry(6, 10, 8),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
      );
      hit.position.set(bs.w + 100 - 22, 12, sv.y + 17 - 8 + k * 8);
      hit.userData.pin = { comp: sv.comp, pin: k + 1 };
      root.add(hit);
      pinMeshes.push(hit);
    }
    g.add(flatLabel(sv.name || '', 0, 30, 60, 12, INK, 8, 0.4));
    return g;
  }

  function buildLed(led, on, hl) {
    const g = new THREE.Group();
    const akey = 'led:' + (led.name || led.net);
    anim.set(akey, on ? 1 : 0, 14);
    const lv = anim.get(akey);
    /* El 2D pone los LED 36 unidades a la derecha de la placa. */
    g.position.set(bs.w + 36, 0, led.y);
    if (hl) g.add(hlRing(15, 0.9));
    /* El LED de 5 mm: dos patas de metal que entran en el zócalo, el
       reborde con el lado plano del cátodo, el cilindro de epoxi y la
       cúpula. El epoxi es translúcido y por dentro
       se ve el dado; encendido, brilla el conjunto. */
    const base = new THREE.Mesh(new THREE.CylinderGeometry(11, 12, 5, 24), mat.dark);
    base.position.y = 2.5;
    g.add(base);
    for (const dx of [-3.4, 3.4]) {
      const legM = new THREE.Mesh(new THREE.BoxGeometry(1.1, 6, 1.1), mat.pin);
      legM.position.set(dx, 6, 0);
      g.add(legM);
    }
    const epoxy = new THREE.MeshPhysicalMaterial({
      color: 0xff4d4d,
      emissive: 0xff2d2d,
      emissiveIntensity: 0.12 + lv * 2.3,
      roughness: 0.12,
      clearcoat: 1,
      transparent: true,
      opacity: 0.78 + lv * 0.17
    });
    /* Reborde: un cilindro algo más ancho con un corte plano (el cátodo). */
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(11.6, 11.6, 2, 26, 1, false, 0.35, Math.PI * 2 - 0.7), epoxy);
    rim.position.y = 9;
    g.add(rim);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(10.4, 10.4, 8, 26), epoxy);
    body.position.y = 14;
    g.add(body);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(10.4, 26, 14, 0, Math.PI * 2, 0, Math.PI / 2),
      epoxy
    );
    dome.position.y = 18;
    g.add(dome);
    const dieOn = new THREE.MeshBasicMaterial({ color: 0xffe0d8 });
    const die = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.4, 2.4), lv > 0.5 ? dieOn : mat.dark);
    die.position.y = 13;
    g.add(die);
    /* Luz y halo van siempre: el animador los sube y los baja. */
    const light = new THREE.PointLight(0xff4d4d, 0, 200, 2);
    light.position.set(0, 20, 0);
    g.add(light);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: haloTexture('#ff4d4d'),
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      opacity: 0
    }));
    halo.position.y = 12;
    g.add(halo);
    const rig = { key: akey, epoxy, halo, light, die, dieOn };
    applyLedRig(rig, lv);
    ledRigs.push(rig);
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

  /* ---------- Arduino Uno ----------
     Se monta con pocas mallas sencillas y reutilizadas (cajas,
     cilindros) con una textura de serigrafía encima, en vez de una malla
     de un millón de triángulos. Las cotas son las de
     `board.js` (las mismas del 2D), así que cada zócalo de la cabecera
     cae donde el 2D pinta su pata. Las alturas, a escala: placa de
     1,6 mm, cabecera hembra de 8,5 mm. */
  const UNO_TOP = -1.2;          /* cara de arriba del circuito impreso */
  const HDR_H = 42;              /* alto de la cabecera hembra */
  function unoPinH() { return UNO_TOP + HDR_H; }

  let unoTex = null;
  function unoSilk() {
    if (unoTex) return unoTex;
    const { cv, ctx } = makeCanvas(UNO.w, UNO.h, 3);
    ctx.clearRect(0, 0, UNO.w, UNO.h);
    ctx.fillStyle = '#e6fbfb';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 30px system-ui, sans-serif`;
    ctx.fillText('UNO', 252, 140);
    ctx.font = `700 10px system-ui, sans-serif`;
    ctx.fillText('ARDUINO', 252, 112);
    ctx.font = `700 7px system-ui, sans-serif`;
    ctx.fillText('DIGITAL (PWM~)', 300, 46);
    ctx.fillText('ANALOG IN', 322, 272);
    ctx.fillText('POWER', 196, 272);
    ctx.font = `600 6.5px ${MONO}`;
    for (const p of UNO.pins) {
      ctx.save();
      ctx.translate(p.x, p.top ? p.y + 16 : p.y - 16);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText(p.name.replace(/^D/, ''), 0, 0);
      ctx.restore();
    }
    for (const [k, lbl] of [['L', 'L'], ['TX', 'TX'], ['RX', 'RX'], ['ON', 'ON']]) {
      const o = UNO.leds[k];
      ctx.textAlign = 'right';
      ctx.fillText(lbl, o.x - 8, o.y + 1);
    }
    unoTex = textureOf(cv);
    return unoTex;
  }

  function unoOutlineShape() {
    const w = UNO.w, h = UNO.h, c = 14;
    const sh = new THREE.Shape();
    sh.moveTo(4, 0);
    sh.lineTo(w - c, 0);
    sh.lineTo(w, c);
    sh.lineTo(w, h - 40);
    sh.lineTo(w - 16, h - 22);
    sh.lineTo(w - 16, h - 4);
    sh.quadraticCurveTo(w - 16, h, w - 20, h);
    sh.lineTo(4, h);
    sh.quadraticCurveTo(0, h, 0, h - 4);
    sh.lineTo(0, 4);
    sh.quadraticCurveTo(0, 0, 4, 0);
    /* taladros de montaje */
    for (const [hx, hy] of [[14, 2000], [550, 100], [2600, 300], [2600, 1400]]) {
      const hole = new THREE.Path();
      hole.absarc(hx * 0.15, hy * 0.15, 4.8, 0, Math.PI * 2, true);
      sh.holes.push(hole);
    }
    return sh;
  }

  function buildUno(item, hlNet) {
    const g = new THREE.Group();
    g.position.set(item.x, 0, item.y);

    /* Circuito impreso: el contorno extruido (en el plano XY) y tumbado
       con `rotateX(+90°)`, que lleva la «y» del dibujo a la «z» de la
       escena y el grosor hacia abajo. */
    const pcbGeo = new THREE.ExtrudeGeometry(unoOutlineShape(), { depth: 9.4, bevelEnabled: false });
    pcbGeo.rotateX(Math.PI / 2);
    const pcb = new THREE.Mesh(pcbGeo, matX.pcb);
    pcb.position.y = UNO_TOP;
    pcb.castShadow = true;
    pcb.receiveShadow = true;
    pcb.userData.mcu = item.comp;
    g.add(pcb);
    mcuMeshes.push(pcb);

    const silk = new THREE.Mesh(new THREE.PlaneGeometry(UNO.w, UNO.h),
      new THREE.MeshBasicMaterial({ map: unoSilk(), transparent: true, depthWrite: false }));
    silk.rotation.x = -Math.PI / 2;
    silk.position.set(UNO.w / 2, UNO_TOP + 0.08, UNO.h / 2);
    g.add(silk);

    const box = (o, hgt, material, y0 = UNO_TOP) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(o.w, hgt, o.h), material);
      m.position.set(o.x + o.w / 2, y0 + hgt / 2, o.y + o.h / 2);
      m.castShadow = true;
      m.userData.mcu = item.comp;
      g.add(m);
      mcuMeshes.push(m);
      return m;
    };
    /* USB-B (metal) y jack (plástico negro con su agujero). */
    box(UNO.usb, 64, matX.metal);
    const jack = box(UNO.jack, 64, matX.black);
    const jackHole = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 6, 20), matX.socket);
    jackHole.rotation.z = Math.PI / 2;
    jackHole.position.set(UNO.jack.x - 1, UNO_TOP + 32, UNO.jack.y + UNO.jack.h / 2);
    g.add(jackHole);
    void jack;

    /* Regulador y dos condensadores electrolíticos junto al jack. */
    box({ x: 70, y: 70, w: 30, h: 22 }, 14, matX.black);
    for (const [cx0, cz0] of [[120, 34], [120, 60]]) {
      const can = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 34, 20), matX.capCan);
      can.position.set(cx0, UNO_TOP + 17, cz0);
      can.castShadow = true;
      g.add(can);
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(9.1, 9.1, 0.6, 20), matX.metal);
      lid.position.set(cx0, UNO_TOP + 34.3, cz0);
      g.add(lid);
    }

    /* El ATmega328P en DIP-28, con su cara rotulada (la misma textura que
       usan los integrados de la placa). */
    const mc = UNO.mcu;
    const chipTop = UNO_TOP + 26;
    const dip = new THREE.Mesh(new RoundedBoxGeometry(mc.w, 18, mc.h, 2, 1.6), mat.chip);
    dip.position.set(mc.x + mc.w / 2, UNO_TOP + 8 + 9, mc.y + mc.h / 2);
    dip.castShadow = true;
    dip.userData.mcu = item.comp;
    g.add(dip);
    mcuMeshes.push(dip);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(mc.w, mc.h), new THREE.MeshBasicMaterial({
      map: cachedChipTex({ name: 'ATMEGA328P', pins: 28 }, 'IC1', mc.w, mc.h), transparent: true, depthWrite: false
    }));
    face.rotation.x = -Math.PI / 2;
    face.position.set(mc.x + mc.w / 2, chipTop + 0.06, mc.y + mc.h / 2);
    g.add(face);
    /* zócalo del DIP */
    box({ x: mc.x - 4, y: mc.y - 6, w: mc.w + 8, h: mc.h + 12 }, 8, matX.black);
    /* cristal de 16 MHz */
    const xtal = new THREE.Mesh(new RoundedBoxGeometry(34, 10, 13, 2, 5), matX.metal);
    xtal.position.set(150 + 17, UNO_TOP + 5, 175);
    g.add(xtal);

    /* botón de reset */
    box({ x: 30, y: 90, w: 20, h: 20 }, 10, matX.metal);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.6, 4, 18), matX.redCap);
    cap.position.set(40, UNO_TOP + 12, 100);
    g.add(cap);

    /* LED de la placa: L (D13), TX, RX, ON. */
    const ledMesh = (k, on, colorMat) => {
      const o = UNO.leds[k];
      const m = new THREE.Mesh(new THREE.BoxGeometry(9, 3, 5), on ? colorMat : matX.ledOff);
      m.position.set(o.x, UNO_TOP + 1.5, o.y);
      g.add(m);
      if (on) {
        const halo = new THREE.Sprite(new THREE.SpriteMaterial({
          map: glowTexture(), blending: THREE.AdditiveBlending, depthWrite: false,
          transparent: true, opacity: 0.7, color: colorMat === matX.ledGreen ? 0x66ff99 : 0xffcc66
        }));
        halo.scale.set(34, 34, 1);
        halo.position.set(o.x, UNO_TOP + 6, o.y);
        g.add(halo);
      }
    };
    ledMesh('L', item.ledL, matX.ledAmber);
    ledMesh('TX', item.ledTx, matX.ledAmber);
    ledMesh('RX', false, matX.ledAmber);
    ledMesh('ON', item.ledOn, matX.ledGreen);
    if (item.ledL) {
      const lp = new THREE.PointLight(0xffb020, 0.9, 120, 2);
      lp.position.set(UNO.leds.L.x, UNO_TOP + 14, UNO.leds.L.y);
      g.add(lp);
    }

    /* Cabeceras hembra: un listón por tira y un zócalo por pata. El zócalo
       de una pata a 1 se enciende, como el punto de la pata en el 2D. */
    const strips = [[840, 1740, 100], [1900, 2600, 100], [1040, 1740, 2000], [1900, 2400, 2000]];
    for (const [a, b, y] of strips) {
      const len = (b - a) * 0.15 + 15;
      const hdr = new THREE.Mesh(new THREE.BoxGeometry(len, HDR_H, 15), matX.header);
      hdr.position.set(a * 0.15 - 7.5 + len / 2, UNO_TOP + HDR_H / 2, y * 0.15);
      hdr.castShadow = true;
      hdr.userData.mcu = item.comp;
      g.add(hdr);
      mcuMeshes.push(hdr);
    }
    for (const p of UNO.pins) {
      const on = !p.deco && item.level && item.level[p.pin];
      const sock = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.6, 5.6), on ? matX.socketOn : matX.socket);
      sock.position.set(p.x, UNO_TOP + HDR_H + 0.3, p.y);
      g.add(sock);
      if (p.deco) continue;
      const net = hlNet && lastBoard && netOfPart(lastBoard, item.comp, p.pin);
      if (net && net === hlNet) {
        const ring = hlRing(7, UNO_TOP + HDR_H + 1);
        ring.position.x = p.x;
        ring.position.z = p.y;
        g.add(ring);
      }
      const hit = new THREE.Mesh(
        new THREE.SphereGeometry(6, 10, 8),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
      );
      hit.position.set(item.x + p.x, UNO_TOP + HDR_H + 3, item.y + p.y);
      hit.userData.pin = { comp: item.comp, pin: p.pin };
      root.add(hit);
      pinMeshes.push(hit);
    }

    /* Aviso de «corriendo»: un filo cian alrededor de la placa. */
    if (item.state === 'running') {
      const edgeGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(UNO.w + 6, 2, UNO.h + 6));
      const halo = new THREE.LineSegments(edgeGeo, new THREE.LineBasicMaterial({ color: C.select, transparent: true, opacity: 0.9 }));
      halo.position.set(UNO.w / 2, UNO_TOP + 1, UNO.h / 2);
      g.add(halo);
    }

    g.add(flatLabel(item.name || '', UNO.w / 2, UNO.h + 14, 80, 12, INK, 9, 0.4));
    return g;
  }

  /* ---------- ESP32 y Pico ----------
     La misma pieza (26 patas) que el Uno, dibujada como la placa que es:
     circuito negro o verde, el módulo con su antena, el USB, los botones y
     el chip. Las cotas salen de `mcuPiece` —las mismas que usa el 2D—, así
     que cada pata cae en el mismo sitio en las dos vistas. */
  function tallShape(pc) {
    const w = pc.w, h = pc.h, r = 8;
    const sh = new THREE.Shape();
    sh.moveTo(r, 0);
    sh.lineTo(w - r, 0);
    sh.quadraticCurveTo(w, 0, w, r);
    sh.lineTo(w, h - r);
    sh.quadraticCurveTo(w, h, w - r, h);
    sh.lineTo(r, h);
    sh.quadraticCurveTo(0, h, 0, h - r);
    sh.lineTo(0, r);
    sh.quadraticCurveTo(0, 0, r, 0);
    return sh;
  }

  function tallSilk(pc) {
    if (tallSilkCache.has(pc.id)) return tallSilkCache.get(pc.id);
    const { cv, ctx } = makeCanvas(pc.w, pc.h, 4);
    ctx.clearRect(0, 0, pc.w, pc.h);
    ctx.fillStyle = '#eef4f6';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.fillText(pc.title, pc.silk.title.x, pc.silk.title.y);
    ctx.font = `700 7px ${MONO}`;
    ctx.fillText(pc.mcuLabel, pc.silk.mcu.x, pc.silk.mcu.y);
    /* Cada pata se rotula por dentro de la placa, como en el 2D. */
    ctx.font = `600 5.5px ${MONO}`;
    for (const p of pc.pins) {
      const left = p.x < pc.w / 2;
      ctx.textAlign = left ? 'left' : 'right';
      ctx.fillText(p.label, p.x + (left ? 8 : -8), p.y + 2);
    }
    ctx.textAlign = 'center';
    ctx.font = '600 5px system-ui, sans-serif';
    for (const o of pc.parts) {
      if (o.kind === 'button' && o.label) ctx.fillText(o.label, o.x + o.w / 2, o.y + o.h + 10);
    }
    const tex = textureOf(cv);
    tallSilkCache.set(pc.id, tex);
    return tex;
  }

  function buildModule(pc, item, hlNet) {
    const g = new THREE.Group();
    g.position.set(item.x, 0, item.y);

    const pcbGeo = new THREE.ExtrudeGeometry(tallShape(pc), { depth: 9.4, bevelEnabled: false });
    pcbGeo.rotateX(Math.PI / 2);
    const pcb = new THREE.Mesh(pcbGeo, pc.id === 'pico' ? matX.pcbGreen : matX.pcbBlack);
    pcb.position.y = UNO_TOP;
    pcb.castShadow = true;
    pcb.receiveShadow = true;
    pcb.userData.mcu = item.comp;
    g.add(pcb);
    mcuMeshes.push(pcb);

    const silk = new THREE.Mesh(new THREE.PlaneGeometry(pc.w, pc.h),
      new THREE.MeshBasicMaterial({ map: tallSilk(pc), transparent: true, depthWrite: false }));
    silk.rotation.x = -Math.PI / 2;
    silk.position.set(pc.w / 2, UNO_TOP + 0.08, pc.h / 2);
    g.add(silk);

    const box = (o, hgt, material, y0 = UNO_TOP) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(o.w, hgt, o.h), material);
      m.position.set(o.x + o.w / 2, y0 + hgt / 2, o.y + o.h / 2);
      m.castShadow = true;
      m.userData.mcu = item.comp;
      g.add(m);
      mcuMeshes.push(m);
      return m;
    };
    /* Cara rotulada encima de una caja (el módulo, el RP2040). */
    const face = (o, y, text, color, size) => {
      const f = new THREE.Mesh(new THREE.PlaneGeometry(o.w * 0.78, o.h * 0.5),
        new THREE.MeshBasicMaterial({
          map: cachedLabelTex(text, o.w * 0.78, o.h * 0.5, color, size), transparent: true, depthWrite: false
        }));
      f.rotation.x = -Math.PI / 2;
      f.position.set(o.x + o.w / 2, y, o.y + o.h / 2);
      g.add(f);
    };

    for (const o of pc.parts) {
      if (o.kind === 'module') {
        box(o, 26, matX.metal);
        /* La antena: la tira de arriba del módulo, en negro. */
        box({ x: o.x + 14, y: o.y + 10, w: o.w - 28, h: 30 }, 5, matX.black, UNO_TOP + 26);
        face({ ...o, h: o.h - 70 }, UNO_TOP + 26.1, pc.mcuLabel, '#2b2f33', 8);
      } else if (o.kind === 'usb') {
        box(o, 38, matX.metal);
      } else if (o.kind === 'chip') {
        box(o, 12, matX.black);
        if (o.label) face(o, UNO_TOP + 12.1, o.label, '#8f9aa3', 6);
      } else if (o.kind === 'reg') {
        box(o, 12, matX.black);
      } else if (o.kind === 'button') {
        box(o, 10, matX.metal);
      }
    }

    const ledMesh = (o, on, colorMat) => {
      if (!o) return;
      const m = new THREE.Mesh(new THREE.BoxGeometry(9, 3, 5), on ? colorMat : matX.ledOff);
      m.position.set(o.x, UNO_TOP + 1.5, o.y);
      g.add(m);
      if (!on) return;
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTexture(), blending: THREE.AdditiveBlending, depthWrite: false,
        transparent: true, opacity: 0.7, color: colorMat === matX.ledGreen ? 0x66ff99 : 0xffcc66
      }));
      halo.scale.set(30, 30, 1);
      halo.position.set(o.x, UNO_TOP + 6, o.y);
      g.add(halo);
    };
    ledMesh(pc.leds.ON, item.ledOn, matX.ledGreen);
    /* La Pico saca su LED por GPIO 25, que la pieza no dibuja: no hay LED
       de placa que encender, y no se inventa uno. */
    if (item.ledPad) ledMesh(pc.leds.L, item.ledL, matX.ledAmber);

    /* Cabeceras: una tira por columna, de la primera pata a la última. */
    for (const side of [0, 1]) {
      const col = pc.pins.filter(p => (p.x < pc.w / 2 ? 0 : 1) === side);
      if (!col.length) continue;
      const y0 = Math.min(...col.map(p => p.y)) - 7.5;
      const y1 = Math.max(...col.map(p => p.y)) + 7.5;
      const hdr = new THREE.Mesh(new THREE.BoxGeometry(15, HDR_H, y1 - y0), matX.header);
      hdr.position.set(col[0].x, UNO_TOP + HDR_H / 2, (y0 + y1) / 2);
      hdr.castShadow = true;
      hdr.userData.mcu = item.comp;
      g.add(hdr);
      mcuMeshes.push(hdr);
    }
    for (const p of pc.pins) {
      const on = !p.deco && item.level && item.level[p.pin];
      const sock = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.6, 5.6), on ? matX.socketOn : matX.socket);
      sock.position.set(p.x, UNO_TOP + HDR_H + 0.3, p.y);
      g.add(sock);
      if (p.deco) continue;
      const net = hlNet && lastBoard && netOfPart(lastBoard, item.comp, p.pin);
      if (net && net === hlNet) {
        const ring = hlRing(7, UNO_TOP + HDR_H + 1);
        ring.position.x = p.x;
        ring.position.z = p.y;
        g.add(ring);
      }
      const hit = new THREE.Mesh(
        new THREE.SphereGeometry(6, 10, 8),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
      );
      hit.position.set(item.x + p.x, UNO_TOP + HDR_H + 3, item.y + p.y);
      hit.userData.pin = { comp: item.comp, pin: p.pin };
      root.add(hit);
      pinMeshes.push(hit);
    }

    if (item.state === 'running') {
      const edgeGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(pc.w + 6, 2, pc.h + 6));
      const halo = new THREE.LineSegments(edgeGeo, new THREE.LineBasicMaterial({ color: C.select, transparent: true, opacity: 0.9 }));
      halo.position.set(pc.w / 2, UNO_TOP + 1, pc.h / 2);
      g.add(halo);
    }

    g.add(flatLabel(item.name || '', pc.w / 2, pc.h + 14, 80, 12, INK, 9, 0.4));
    return g;
  }

  /* Red de una pata de pieza, buscada en los puntos del montaje. */
  function netOfPart(board, comp, pin) {
    for (const [net, list] of board.points || []) {
      if (list.some(q => q.kind === 'part' && q.comp === comp && (q.pin || 1) === pin)) return net;
    }
    return null;
  }

  function applyLedRig(r, lv) {
    r.epoxy.emissiveIntensity = 0.12 + lv * 2.3;
    r.epoxy.opacity = 0.78 + lv * 0.17;
    r.light.intensity = lv * 1.6;
    r.halo.material.opacity = lv * 0.85;
    const k = 40 + lv * 26;
    r.halo.scale.set(k, k, 1);
    r.halo.visible = lv > 0.01;
    r.die.material = lv > 0.5 ? r.dieOn : mat.dark;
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
      if (p.part === 'mcu') {
        const q = unoPinXY(p.item, p.pin || 1);
        return { x: q.x, y: q.y, h: unoPinH() };
      }
      return { x: -6, y: p.item.y };
    }
    if (p.kind === 'switch') return { x: -6, y: p.sw.y };
    if (p.kind === 'led') return { x: bs.w + 22, y: p.led.y };
    /* Un cable puede terminar en un agujero libre o en un riel (empalme). */
    if (p.kind === 'hole') {
      const q = holeXY(p.col, p.row, p.band || 0);
      return { x: q.x, y: q.y };
    }
    if (p.kind === 'rail') {
      const q = railXY(p.rail, p.row === '+' ? '+' : '−', p.col, p.band || 0);
      return { x: q.x, y: q.y };
    }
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
    /* Con pliegues, la goma es el cable entero hasta el puntero: así se ve
       el recorrido que va a quedar, no sólo el último tramo. */
    const target = { x: hover.x, y: hover.z };
    const curve = cableVia.length
      ? wireCurve([a, ...cableVia, target], 2)
      : cableCurve(a, target, 2);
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
    /* La funda se enciende con el conductor: si sólo cambiara el de
       dentro, el cable señalado se vería a través de un plástico del
       color viejo y el resaltado quedaría turbio. */
    for (const s of wireSheaths) {
      const m = s.material;
      if (net && s.userData.net === net) {
        m.color.set(C.hlNet);
        m.opacity = 0.55;
      } else {
        m.color.copy(s.userData.baseColor);
        m.opacity = viewMode === 'std' ? 0.26 : 0.15;
      }
    }
  }

  /* Contorno del integrado bajo el puntero. Es una caja de caras
     traseras un poco mayor que el cuerpo: sólo se ve el filo que
     sobresale, que es exactamente el efecto de un contorno. */
  function setChipHover(id) {
    if (hoverChipId === id) return;
    if (hoverChipId && chipOutlines.has(hoverChipId)) {
      const prev = chipOutlines.get(hoverChipId);
      if (prev.userData.selected) {
        prev.material.opacity = 0.85;
      } else {
        prev.visible = false;
      }
    }
    hoverChipId = id;
    if (id && chipOutlines.has(id)) {
      const o = chipOutlines.get(id);
      o.visible = true;
      if (!o.userData.selected) o.material.opacity = 0.42;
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

  /* Huella de la pieza que se arrastra: dónde va a caer. Es una guía de
     enganche: mientras se mueve un integrado, la vista enseña el
     rectángulo que ocupará en la placa ANTES de soltarlo, que es lo que
     evita montarlo una columna corrida. */
  function showGhost(chip, col, band) {
    const def = chip ? (chip.def || chipDef(chip.chip)) : null;
    if (!def) return;
    const half = Math.ceil(def.pins / 2);
    const e0 = holeXY(col, 'e', band);
    const e1 = holeXY(col + half - 1, 'e', band);
    const f = holeXY(col, 'f', band);
    /* La huella es la del cuerpo, no la del zócalo: si la guía midiera de
       fila a fila (9,35 mm de fondo) prometería una pieza más ancha que la
       que luego se monta (6,35), y el hueco que deja libre no sería el que
       ocupa. Misma tabla que el cuerpo y que el 2D. */
    const caja = chipBody3d(def);
    const w = caja.w;
    const d = caja.d;
    if (!ghost) {
      ghost = new THREE.Mesh(
        new THREE.BoxGeometry(1, 1, 1),
        new THREE.MeshBasicMaterial({
          color: C.select, transparent: true, opacity: 0.16, depthWrite: false
        })
      );
      root.add(ghost);
    }
    ghost.scale.set(w, 18, d);
    ghost.position.set((e0.x + e1.x) / 2, 13, (e0.y + f.y) / 2);
    ghost.visible = true;
  }
  function hideGhost() { if (ghost) ghost.visible = false; }

  /* ---------- interacción ---------- */
  const raycaster = new THREE.Raycaster();  const pointer = new THREE.Vector2();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hitPoint = new THREE.Vector3();

  /* ---------- gizmo de transformación ----------
     Dos flechas para mover la pieza en el plano de la placa (X y Z, que
     en la placa son columna y banda) y un anillo para girarla. Sólo se dibuja sobre la pieza elegida.

     Los tiradores van en `gizmoMeshes` y se prueban ANTES que el resto:
     el anillo queda por encima del cuerpo del integrado y, si no fuera
     así, el cuerpo se comería el clic y no habría forma de girar.

     Se mueve en PASOS DE AGUJERO, no libre: en una protoboard una pata
     que caiga entre dos columnas no está enchufada en ninguna parte, así
     que la posición se redondea al agujero más cercano. */
  function buildGizmo(chip, cx, cz, w, d, H) {
    const y = H + 9;
    const len = 30;
    const mats = {
      x: new THREE.MeshStandardMaterial({ color: 0xe06c8a, roughness: 0.4, metalness: 0.1, emissive: 0xe06c8a, emissiveIntensity: 0.4 }),
      z: new THREE.MeshStandardMaterial({ color: 0x5ad1c0, roughness: 0.4, metalness: 0.1, emissive: 0x5ad1c0, emissiveIntensity: 0.4 }),
      rot: new THREE.MeshStandardMaterial({ color: 0xf4a261, roughness: 0.4, metalness: 0.1, emissive: 0xf4a261, emissiveIntensity: 0.45 })
    };
    const put = (mesh, axis) => {
      mesh.userData.gizmo = axis;
      mesh.userData.chipId = chip.id;
      root.add(mesh);
      gizmoMeshes.push(mesh);
      return mesh;
    };
    /* Flecha X: mástil tumbado y cono en la punta. */
    const ax0 = cx + w / 2 + 5;
    const shaftX = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, len, 8), mats.x);
    shaftX.rotation.z = -Math.PI / 2;
    shaftX.position.set(ax0 + len / 2, y, cz);
    put(shaftX, 'x');
    const headX = new THREE.Mesh(new THREE.ConeGeometry(3, 8, 10), mats.x);
    headX.rotation.z = -Math.PI / 2;
    headX.position.set(ax0 + len + 4, y, cz);
    put(headX, 'x');
    /* Flecha Z. */
    const az0 = cz + d / 2 + 5;
    const shaftZ = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, len, 8), mats.z);
    shaftZ.rotation.x = Math.PI / 2;
    shaftZ.position.set(cx, y, az0 + len / 2);
    put(shaftZ, 'z');
    const headZ = new THREE.Mesh(new THREE.ConeGeometry(3, 8, 10), mats.z);
    headZ.rotation.x = Math.PI / 2;
    headZ.position.set(cx, y, az0 + len + 4);
    put(headZ, 'z');
    /* Anillo de girar: el aro es decoración y el POMO es lo que se pulsa.
       El centro de un toro es un agujero: si se marca el aro como
       tirador, su centro proyectado cae en el hueco y el clic lo
       atraviesa sin tocar nada. El pomo sí es sólido y está donde se
       ve. */
    const ring = new THREE.Mesh(new THREE.TorusGeometry(7, 1.2, 8, 24), mats.rot);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(cx, H + 17, cz);
    root.add(ring);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(2.6, 12, 10), mats.rot);
    knob.position.set(cx + 7, H + 17, cz);
    put(knob, 'rot');
  }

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
    /* Tiradores del gizmo: van los primeros. El anillo de girar queda por
       encima del cuerpo del integrado y, si se probara después, el cuerpo
       se comería el clic. */
    const gHit = first(gizmoMeshes);
    if (gHit) {
      const id = gHit.object.userData.chipId;
      const axis = gHit.object.userData.gizmo;
      if (axis === 'rot') {
        if (opts.onRotate) opts.onRotate(id);
        return;
      }
      const found = lastBoard ? lastBoard.chips.find(c => c.id === id) : null;
      if (!found) return;
      controls.enabled = false;
      const ok = raycaster.ray.intersectPlane(plane, hitPoint);
      gizmoDrag = {
        id,
        axis,
        col0: found.col,
        band0: found.band || 0,
        x0: ok ? hitPoint.x : 0,
        z0: ok ? hitPoint.z : 0
      };
      canvas.setPointerCapture && canvas.setPointerCapture(ev.pointerId);
      return;
    }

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
      /* La huella aparece ya en el sitio donde está: así se ve qué
         rectángulo se va a mover y no hay sorpresa al primer píxel. */
      if (found) showGhost(found, found.col, found.band);
      canvas.setPointerCapture && canvas.setPointerCapture(ev.pointerId);
      return;
    }

    const mcuHit = first(mcuMeshes);
    if (mcuHit && opts.onMcu) {
      opts.onMcu(mcuHit.object.userData.mcu);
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

    /* Punto de paso del cable que se está tendiendo. Va antes que el bus
       y que el cable para que, con un cable a medias, pulsar encima de
       otro cable o de un bus añada un pliegue en vez de cambiarte la
       selección a mitad del recorrido. */
    if (cableFrom && opts.onHole) {
      if (raycaster.ray.intersectPlane(plane, hitPoint)) {
        const h = nearestHole(hitPoint.x, hitPoint.z);
        if (h) { opts.onHole(h); return; }
      }
    }

    /* El bus va antes que el cable: por debajo de un bus no hay ningún
       cable suelto, y si lo hubiera, manda el bus. */
    const busHit = first(busMeshes);
    if (busHit && opts.onBus) {
      opts.onBus(busHit.object.userData.busId);
      return;
    }

    const wireHit = first(wireMeshes);
    if (wireHit && opts.onWire) opts.onWire(wireHit.object.userData.wireId);
  }

  function onMove(ev) {
    /* Arrastre de un tirador: el desplazamiento es relativo al punto donde
       se cogió, y se redondea a agujero entero. Sin el redondeo la pieza
       se quedaría entre dos columnas y sus patas no estarían en ningún
       sitio, que en una protoboard es una pieza mal puesta. */
    if (gizmoDrag) {
      toNDC(ev);
      raycaster.setFromCamera(pointer, camera);
      if (!raycaster.ray.intersectPlane(plane, hitPoint)) return;
      const chip = lastBoard ? lastBoard.chips.find(c => c.id === gizmoDrag.id) : null;
      if (!chip) return;
      const def = chip.def || chipDef(chip.chip);
      const half = def ? Math.ceil(def.pins / 2) : 7;
      if (gizmoDrag.axis === 'x') {
        const dcol = Math.round((hitPoint.x - gizmoDrag.x0) / P);
        const col = Math.max(1, Math.min(BOARD.cols - half, gizmoDrag.col0 + dcol));
        if (col !== chip.col && opts.onChipMove) opts.onChipMove(gizmoDrag.id, col, chip.band || 0);
      } else {
        const dband = Math.round((hitPoint.z - gizmoDrag.z0) / bandOffset());
        const band = Math.max(0, Math.min(bandCount - 1, gizmoDrag.band0 + dband));
        if (band !== (chip.band || 0) && opts.onChipMove) opts.onChipMove(gizmoDrag.id, chip.col, band);
      }
      return;
    }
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
        setChipHover(null);
        return;
      }
      toNDC(ev);
      raycaster.setFromCamera(pointer, camera);
      /* Cable bajo el puntero: se enciende su red entera. Va antes que el
         agujero porque el cable pasa por encima de la placa. */
      const wHit = raycaster.intersectObjects(wireMeshes, false)[0];
      setWireHover(wHit ? wHit.object.userData.net : null);
      /* Integrado bajo el puntero: contorno. Es el aviso de «esto se
         puede coger» que en el 2D da el cursor. */
      const cHit = raycaster.intersectObjects(chipMeshes, false)[0];
      setChipHover(cHit ? cHit.object.userData.chipId : null);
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
    /* La huella sigue al puntero aunque no cambie de columna: al
       principio del arrastre el integrado ya está en su sitio y la caja
       tiene que verse igual. */
    if (chip) showGhost(chip, clamped, band);
  }

  function onUp() {
    if (gizmoDrag) {
      gizmoDrag = null;
      controls.enabled = true;
      return;
    }
    if (!drag) return;
    drag = null;
    hideGhost();
    controls.enabled = true;
  }

  canvas.addEventListener('pointerdown', onDown);

  /* Menú contextual. En un lienzo WebGL no hay DOM debajo del ratón, así
     que el «qué he pulsado» se resuelve con el mismo rayo que el resto
     de la vista, y en el mismo orden de prioridad: piezas primero (las
     patas están encima del cuerpo) y cables al final. */
  canvas.addEventListener('contextmenu', ev => {
    if (!opts.onContext || !active || !lastBoard) return;
    ev.preventDefault();
    toNDC(ev);
    raycaster.setFromCamera(pointer, camera);
    const firstHit = list => raycaster.intersectObjects(list, false)[0];
    const chipHit = firstHit(chipMeshes);
    if (chipHit) {
      opts.onContext({ kind: 'chip', id: chipHit.object.userData.chipId, clientX: ev.clientX, clientY: ev.clientY });
      return;
    }
    /* Pulsar una pata es pulsar su integrado: la pata está fuera del
       cuerpo y, sin esto, con el botón derecho sobre el pin 1 no saldría
       nada y parecería que el 3D no tiene menú. */
    const pinHit = firstHit(pinMeshes);
    if (pinHit) {
      const p = pinHit.object.userData.pin;
      if (p && p.comp) {
        opts.onContext({ kind: 'chip', id: p.comp, clientX: ev.clientX, clientY: ev.clientY });
        return;
      }
    }
    const swHit = firstHit(switchMeshes);
    if (swHit) {
      const ud = swHit.object.userData;
      if (ud.switchComp) opts.onContext({ kind: 'part', id: ud.switchComp, clientX: ev.clientX, clientY: ev.clientY });
      return;
    }
    const mcuHit = firstHit(mcuMeshes);
    if (mcuHit) {
      opts.onContext({ kind: 'part', id: mcuHit.object.userData.mcu, clientX: ev.clientX, clientY: ev.clientY });
      return;
    }
    const busHit = firstHit(busMeshes);
    if (busHit) {
      opts.onContext({ kind: 'bus', id: busHit.object.userData.busId, clientX: ev.clientX, clientY: ev.clientY });
      return;
    }
    const wireHit = firstHit(wireMeshes);
    if (wireHit) {
      opts.onContext({ kind: 'wire', id: wireHit.object.userData.wireId, clientX: ev.clientX, clientY: ev.clientY });
    }
  });
  /* Doble clic con el cable a medias: el cable TERMINA en el agujero que
     hay debajo (empalme). Un clic solo añade un pliegue. */
  canvas.addEventListener('dblclick', ev => {
    if (!cableFrom || !opts.onHoleEnd) return;
    toNDC(ev);
    raycaster.setFromCamera(pointer, camera);
    if (!raycaster.ray.intersectPlane(plane, hitPoint)) return;
    const h = nearestHole(hitPoint.x, hitPoint.z);
    if (!h) return;
    ev.preventDefault();
    opts.onHoleEnd(h);
  });

  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  /* Al salir del lienzo se apaga el aro: si no, queda encendido un
     agujero que ya no está debajo de nada. */
  canvas.addEventListener('pointerleave', () => {
    if (!drag) { showHover(null); setWireHover(null); setChipHover(null); }
  });

  /* ---------- cámara ----------
     `viewDir` es la dirección desde la que se mira. Es una variable y no
     una constante porque las vistas de la barra (arriba, frente, lado)
     la cambian: se mira el montaje desde arriba para comprobar las
     columnas y en diagonal para montarlo, y tener que orbitar a mano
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

  /* ---------- proyección ortográfica ----------
     La cámara puede pasar de perspectiva a ortogonal. La ortogonal no es
     un capricho: sin escorzo, dos columnas separadas se ven separadas en
     toda la placa, así que sirve para comprobar de un vistazo que un
     integrado está donde toca. En perspectiva la columna del fondo se
     «acerca» y engaña. */
  let orthoHalfH = 600;

  function applyOrtho() {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    const aspect = w / Math.max(1, h);
    orthoCam.top = orthoHalfH;
    orthoCam.bottom = -orthoHalfH;
    orthoCam.left = -orthoHalfH * aspect;
    orthoCam.right = orthoHalfH * aspect;
    orthoCam.updateProjectionMatrix();
  }

  function setProjection(mode) {
    const next = mode === 'ortho' ? 'ortho' : 'persp';
    if (next === projection) return projection;
    /* Se conserva el ángulo y el pivote: cambiar de proyección no puede
       mover al usuario de sitio. */
    const tgt = controls.target.clone();
    const dir = camera.position.clone().sub(tgt);
    const dist = Math.max(200, dir.length() || 900);
    dir.normalize();
    projection = next;
    camera = next === 'ortho' ? orthoCam : perspCam;
    controls.dispose();
    controls = setupControls(camera);
    controls.target.copy(tgt);
    camera.position.copy(tgt).add(dir.multiplyScalar(dist));
    if (next === 'ortho') {
      orthoHalfH = Math.tan((perspCam.fov * Math.PI) / 360) * dist;
      orthoCam.zoom = 1;
      applyOrtho();
    } else {
      camera.aspect = (canvas.clientWidth || 1) / Math.max(1, canvas.clientHeight || 1);
      camera.near = Math.max(1, dist / 500);
      camera.far = dist * 14;
      camera.updateProjectionMatrix();
    }
    controls.update();
    return projection;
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
    const z1 = Math.max(bs.h + 26, zStrip + 20,
      mcuBottom((lastBoard && lastBoard.mcus) || [], bandCount));
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    /* La luz principal sigue al montaje: con varias bandas la placa se
       sale de su cámara de sombras y la sombra se cortaba a medias. */
    aimKey(lights, cx, cz, Math.max(x1 - x0, z1 - z0), 900);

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
    /* Punto de partida del frustum ortogonal: el alto que abarcaría la
       cámara en perspectiva a esa distancia, para que al cambiar de
       proyección el montaje no dé un salto de tamaño. */
    if (projection === 'ortho') {
      /* El campo de visión es el de la cámara EN PERSPECTIVA, siempre:
         la ortogonal no tiene `fov`, así que `camera.fov` aquí valía
         `undefined`, el frustum salía `NaN` y el lienzo se quedaba en
         negro en cuanto se cambiaba de proyección con una vista de la
         barra. Lo cazó una captura, no la sonda: la sonda cambiaba de
         proyección pero no de vista. */
      orthoHalfH = Math.tan((perspCam.fov * Math.PI) / 360) * dist;
      applyOrtho();
    }
    for (let k = 0; k < 24; k++) {
      camera.position.copy(viewDir).multiplyScalar(dist).add(target);
      if (projection === 'persp') {
        camera.near = Math.max(1, dist / 500);
        camera.far = dist * 14;
        camera.updateProjectionMatrix();
      }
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

      /* Cuánto mundo cabe en media pantalla: es lo que convierte un
         desplazamiento en píxeles (NDC) en un desplazamiento en unidades
         de placa. En perspectiva sale del campo de visión y la distancia;
         en ortogonal, del alto del frustum y su zoom. */
      const hH = projection === 'ortho'
        ? orthoHalfH / Math.max(0.05, camera.zoom)
        : Math.tan((camera.fov * Math.PI) / 360) * dist;
      /* La cámara ortográfica NO tiene `aspect` (es `undefined`), así que
         multiplicar por él daba `NaN`, el objetivo se contaminaba y el
         lienzo se quedaba en negro al cambiar de vista. La relación de
         aspecto de una ortogonal se saca de su propio frustum. */
      const aspect = projection === 'ortho'
        ? (orthoCam.right - orthoCam.left) / Math.max(1e-6, orthoCam.top - orthoCam.bottom)
        : camera.aspect;
      const hW = hH * aspect;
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

      const k = Math.max(0.8, Math.min(1.25, worst / FIT_TO));
      if (projection === 'ortho') {
        /* En ortogonal no se acerca la cámara: se abre o se cierra el
           frustum, que es lo que cambia el tamaño aparente. */
        orthoHalfH *= k;
        applyOrtho();
      } else {
        dist *= k;
      }
    }
    controls.target.copy(target);
    controls.update();
  }

  /* Mover el pivote de la órbita en el plano de la placa. Lo usan las
     flechas del teclado y la barra de la vista. */
  function panBy(dx, dy) {
    const right = new THREE.Vector3();
    const fwd = new THREE.Vector3();
    const tmpUp = new THREE.Vector3();
    const back = new THREE.Vector3();
    camera.matrixWorld.extractBasis(right, tmpUp, back);
    right.y = 0;
    if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
    right.normalize();
    fwd.copy(controls.target).sub(camera.position);
    fwd.y = 0;
    if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, 1);
    fwd.normalize();
    controls.target.addScaledVector(right, dx).addScaledVector(fwd, dy);
    controls.update();
  }

  /* Flechas: mover el pivote. Se ignoran cuando el foco está en un campo
     de texto o en un desplegable —si no, escribir «5» en una propiedad
     movería la cámara— y cuando el 3D no está en pantalla. */
  window.addEventListener('keydown', ev => {
    if (!active || !lastBoard) return;
    const tag = (ev.target && ev.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
    if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
    const d = camera.position.distanceTo(controls.target);
    const step = 26 * Math.max(0.35, d / 900);
    let dx = 0, dy = 0;
    if (ev.key === 'ArrowLeft') dx = step;
    else if (ev.key === 'ArrowRight') dx = -step;
    else if (ev.key === 'ArrowUp') dy = step;
    else if (ev.key === 'ArrowDown') dy = -step;
    else return;
    ev.preventDefault();
    panBy(dx, dy);
  });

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

  function resize() {
    const w = canvas.clientWidth || 0;
    const h = canvas.clientHeight || 0;
    if (!w || !h) return;
    if (w === lastW && h === lastH) return;
    lastW = w;
    lastH = h;
    renderer.setSize(w, h, false);
    if (projection === 'ortho') {
      applyOrtho();
    } else {
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    /* El primer encuadre se hizo con el tamaño de antes de que el panel
       estuviera visible; al llegar el tamaño real hay que repetirlo. */
    needsFrame = true;
  }

  /* Los ejes se pintan en un recuadro de la esquina sobre el mismo
     lienzo. Se dibujan DESPUÉS de la escena y sin borrar color: con
     `autoClear` encendido, el segundo `render` borraría el recuadro del
     montaje que hay debajo y quedaría un agujero transparente. */
  const szTmp = new THREE.Vector2();
  function drawAxis() {
    renderer.getSize(szTmp);
    const s = Math.max(58, Math.min(104, Math.round(Math.min(szTmp.x, szTmp.y) * 0.19)));
    renderer.setScissorTest(true);
    renderer.setViewport(10, 10, s, s);
    renderer.setScissor(10, 10, s, s);
    axisCam.quaternion.copy(camera.quaternion);
    axisCam.position.set(0, 0, 3.6).applyQuaternion(camera.quaternion);
    axisCam.lookAt(0, 0, 0);
    const prevAuto = renderer.autoClear;
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(axisScene, axisCam);
    renderer.autoClear = prevAuto;
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, szTmp.x, szTmp.y);
  }

  let lastPaint = 0;
  /* Fotogramas pintados desde que se creó la vista. Lo lee : es la
     única forma de saber a qué ritmo se pinta de verdad, porque el
     navegador llama a  a su ritmo aunque la escena
     no se repinte (en reposo se pinta a 10 fps a propósito). */
  let paints = 0;
  let fastUntil = 0;
  const wake = (ms = 1200) => { fastUntil = Math.max(fastUntil, performance.now() + ms); };
  for (const ev of ['pointerdown', 'pointermove', 'wheel', 'pointerup']) canvas.addEventListener(ev, () => wake(), { passive: true });
  window.addEventListener('keydown', () => wake());

  function loop() {
    raf = requestAnimationFrame(loop);
    if (!active) return;
    const dt = Math.min(0.05, clock.getDelta());
    if (needsFrame) { frame(); needsFrame = false; }
    if (intro < 1) {
      intro = Math.min(1, intro + dt / 0.55);
      const k = ease.outBack(intro);
      root.position.y = (1 - k) * -30;
    }
    const animating = anim.step(dt);
    if (animating) {
      for (const r of ledRigs) applyLedRig(r, anim.get(r.key));
      for (const r of partRigs) r.apply(anim.get(r.key));
      for (const t of wireTubes) {
        const u = t.userData;
        if (!u.net || u.net === wireHoverNet) continue;
        const f = anim.get('flash:' + u.net, 0);
        if (f > 0.01) {
          t.material.emissive.copy(u.baseColor);
          t.material.emissiveIntensity = u.baseEmissiveIntensity + f * 1.1;
        } else if (t.material.emissiveIntensity !== u.baseEmissiveIntensity) {
          t.material.emissive.copy(u.baseEmissive);
          t.material.emissiveIntensity = u.baseEmissiveIntensity;
        }
      }
    }
    if (pulsers.length) {
      const w = 0.72 + 0.28 * Math.sin(performance.now() / 260);
      for (const m of pulsers) m.material.opacity = m.userData.pulse * w;
    }
    /* Repintar en reposo es gastar GPU (y batería) en el mismo fotograma.
       Sin nada que se mueva —ni la cámara, ni una animación, ni el
       puntero— se pinta como mucho a 10 fps; con cualquier cosa viva, a
       la velocidad completa. 10 fps en reposo y no cero: así ningún
       cambio que llegue por otro camino se queda sin pintar. */
    const now = performance.now();
    const moved = controls.update();
    const busy = moved || animating || pulsers.length || intro < 1 || now < fastUntil;
    if (!busy && now - lastPaint < 100) return;
    lastPaint = now;
    renderer.render(scene, camera);
    paints++;                      /* contador de fotogramas pintados */
    if (showAxis) drawAxis();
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
    /* Dónde cae en pantalla un tirador del gizmo ('x' | 'z' | 'rot'), o
       `null` si no hay ninguno. Lo usan las sondas: en WebGL no hay DOM
       que preguntar, igual que `pinScreen` en el 2D. */
    gizmoScreen(axis) {
      const m = gizmoMeshes.find(o => o.userData.gizmo === axis);
      if (!m) return null;
      const r = canvas.getBoundingClientRect();
      const v = new THREE.Vector3();
      m.getWorldPosition(v);
      v.project(camera);
      return {
        x: r.left + (v.x + 1) / 2 * r.width,
        y: r.top + (1 - v.y) / 2 * r.height
      };
    },
    stats() {
      const out = {
        chips: 0, modules: 0, displays: 0, leds: 0, ledsOn: 0,
        segsOn: 0, segsOff: 0, wires: 0, buses: 0, parts: 0,
        mode: viewMode, projection, grid: showGrid, axis: showAxis,
        sheaths: wireSheaths.length, outlines: chipOutlines.size,
        /* Tiradores del gizmo: 0 sin pieza elegida, 5 con ella (mástil y
           cono de cada flecha, más el anillo). Lo usan las sondas. */
        gizmo: gizmoMeshes.length,
        paints,
        shadow: renderer.shadowMap.enabled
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
      /* Las piezas de fuera de la placa que tienen pieza propia en el 3D.
         Lo usan las sondas: «está montada» no es que la escena exista. */
      out.analogs = (lastBoard && lastBoard.analogs || []).length;
      out.lcds = (lastBoard && lastBoard.lcds || []).length;
      out.strips = (lastBoard && lastBoard.strips || []).length;
      out.leds = (lastBoard && lastBoard.leds || []).length;
      out.ledsOn = (lastBoard && lastBoard.leds || [])
        .filter(l => lastValues && lastValues.get(l.net)).length;
      out.modules = (lastBoard && lastBoard.chips || []).filter(c => c.module).length;
      out.buses = (lastBoard && lastBoard.buses || []).length;
      out.mcus = (lastBoard && lastBoard.mcus || []).length;
      out.mcuLedL = (lastBoard && lastBoard.mcus || []).filter(m => m.ledL).length;
      out.cableStyle = cableStyle;
      out.lod = chipMeshes.filter(m => m.isLOD).length;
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
      if (!cableFrom) cableVia = [];
      if (hover) {
        hoverRing.material.color.set(cableFrom ? C.hlNet : 0xffffff);
        paintRubber();
      }
    },
    /* Pliegues ya puestos del cable que se tiende. La aplicación los
       manda en cuanto cambian; la goma arranca del último. */
    setCableVia(via) {
      cableVia = Array.isArray(via) ? via.slice() : [];
      if (cableFrom) paintRubber();
    },
    /* Vista de la barra: 'iso' | 'top' | 'front' | 'side'. */
    setView,
    /* Proyección: 'persp' | 'ortho'. Devuelve la que ha quedado. */
    setProjection,
    getProjection() { return projection; },
    /* Dónde está la cámara y adónde mira. Lo usan las sondas: en WebGL no
       hay DOM que preguntar, y sin esto no se puede comprobar que las
       flechas del teclado mueven el pivote. */
    camInfo() {
      return {
        projection,
        pos: camera.position.toArray(),
        target: controls.target.toArray(),
        dist: camera.position.distanceTo(controls.target),
        zoom: camera.zoom,
        fov: projection === 'ortho' ? perspCam.fov : camera.fov,
        /* El alto del frustum ortogonal: si sale `NaN` o 0, no se ve
           nada, y es lo primero que hay que mirar cuando el lienzo se
           queda negro. */
        halfH: projection === 'ortho' ? orthoHalfH : null
      };
    },
    /* Modo de vista: 'std' | 'volt' | 'curr'. El color lo pone la
       aplicación al repintar (`options.analysis`), pero la vista tiene
       que saber en qué modo está para elegir opacidades y para que las
       sondas puedan preguntarlo. */
    setViewMode(mode) {
      const next = mode === 'volt' || mode === 'curr' ? mode : 'std';
      if (next === viewMode) return viewMode;
      viewMode = next;
      return viewMode;
    },
    getViewMode() { return viewMode; },
    /* Forma de los cables: 'arc' (arco) o 'staple' (grapa). */
    setCableStyle(style) {
      cableStyle = style === 'staple' ? 'staple' : 'arc';
      if (lastBoard) build(lastBoard, lastValues, lastBuildOpts);
      return cableStyle;
    },
    getCableStyle() { return cableStyle; },
    setGrid(on) {
      showGrid = !!on;
      /* Hay que apagar el grupo que YA está en la escena: cambiar la
         bandera no lo esconde, y el botón parecía no hacer nada. */
      if (gridGroup) gridGroup.visible = showGrid;
      return showGrid;
    },
    setAxis(on) { showAxis = !!on; return showAxis; },
    setShadows(on) {
      showShadows = !!on;
      renderer.shadowMap.enabled = showShadows;
      key.castShadow = showShadows;
      scene.traverse(o => {
        if (!o.material) return;
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of ms) m.needsUpdate = true;
      });
      return showShadows;
    },
    /* Mover el pivote sin ratón (flechas del teclado). */
    panBy,
    /* Proyección de una pata a píxeles de página. La usan las sondas para
       pinchar una pata concreta del 3D, donde no hay DOM que consultar.
       Se proyecta a la altura de la esfera sensible (`H + 5`), no a la de
       la placa: si se proyectara abajo, el rayo caería sobre el cuerpo del
       integrado y seleccionaría el integrado en vez de la pata. */
    /* Dónde caería una pieza soltada en este punto de la pantalla: la
       columna y la banda del agujero bajo el puntero. Es el equivalente
       tridimensional de `dropAt()` del 2D. */
    dropAt(clientX, clientY) {
      if (!lastBoard) return null;
      toNDC({ clientX, clientY });
      raycaster.setFromCamera(pointer, camera);
      if (!raycaster.ray.intersectPlane(plane, hitPoint)) return null;
      const h = nearestHole(hitPoint.x, hitPoint.z);
      if (h) return { col: h.col, band: h.band || 0, row: h.row };
      const col = Math.round((hitPoint.x - BOARD.marginX - P / 2) / P) + 1;
      if (col < 1 || col > BOARD.cols) return null;
      let band = 0;
      let best = Infinity;
      for (let b = 0; b < bandCount; b++) {
        const d = Math.abs(holeXY(col, 'e', b).y - hitPoint.z);
        if (d < best) { best = d; band = b; }
      }
      return { col, band, row: null };
    },
    pinScreen(compId, pin) {
      if (!lastBoard) return null;
      const uno = (lastBoard.mcus || []).find(m => m.comp === compId);
      if (uno) {
        const q = unoPinXY(uno, pin);
        const v = new THREE.Vector3(q.x, unoPinH() + 3, q.y).project(camera);
        const r = canvas.getBoundingClientRect();
        return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
      }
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
    /* Lo que mide el cuerpo de un integrado en la escena, en milímetros,
       medido sobre la malla de verdad (`Box3`) y no sobre la tabla. Es la
       prueba de que el 3D pinta la caja que dice la ficha y no otra cosa:
       el 2D se mide por el DOM, y el 3D es WebGL y no tiene DOM que
       preguntar, así que las sondas preguntan aquí. Devuelve `null` si esa
       pieza no está en la escena. */
    chipSizeMm(id) {
      let lod = null;
      root.traverse(o => { if (!lod && o.isLOD && o.userData.chipId === id) lod = o; });
      if (!lod) return null;
      const b = new THREE.Box3().setFromObject(lod);
      const k = PITCH_MM / P;              /* unidades de escena → mm */
      return {
        largo: (b.max.x - b.min.x) * k,
        ancho: (b.max.z - b.min.z) * k,
        alto: (b.max.y - b.min.y) * k
      };
    },
    /* Dónde está la muesca en la cara impresa del integrado. No es una
       malla —está pintada en la textura—, así que no se puede medir con un
       `Box3`: se lee el color del píxel donde tendría que estar la muesca y
       el del mismo punto del otro extremo. La muesca es más oscura que el
       plástico, así que la comparación dice de qué lado está.
       Ojo con el giro: la textura siempre se pinta con la muesca a la
       izquierda, y es el plano el que gira media vuelta, así que de cara al
       montaje la muesca aparece al otro lado. `lado` es ya el lado que se ve
       en la escena, no el de la textura. */
    chipFaceNotch(id) {
      const chip = lastBoard && lastBoard.chips.find(c => c.id === id);
      if (!chip) return null;
      const def = chip.def || chipDef(chip.chip);
      const caja = chipBody3d(def);
      const cv = chipFaceCanvas(def, id, caja.w, caja.d);
      const ctx = cv.getContext('2d');
      const px = cv.width / caja.w;              /* píxeles por unidad */
      const r = caja.d * 0.2;                    /* el radio de la muesca */
      const punto = (xu, yu) => {
        const d = ctx.getImageData(Math.round(xu * px), Math.round(yu * px), 1, 1).data;
        return d[0];                             /* el gris del plástico */
      };
      const girado = (chip.rot || 0) === 180;
      const oscuraIzquierda = punto(0.5 + r * 0.55, caja.d / 2)
        < punto(caja.w - 0.5 - r * 0.55, caja.d / 2);
      return {
        muesca: punto(0.5 + r * 0.55, caja.d / 2),
        otro: punto(caja.w - 0.5 - r * 0.55, caja.d / 2),
        girado,
        lado: (oscuraIzquierda !== girado) ? 'izquierda' : 'derecha'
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
    /* Color con el que ha quedado pintado un cable (y su funda). Es lo
       que permite comprobar en una sonda que el modo «Voltaje» cambia de
       verdad el color, sin leer píxeles a ojo. */
    wireInfo(i = 0) {
      const t = wireTubes[i];
      if (!t) return null;
      const s = wireSheaths[i];
      const a = analysis && analysis.get ? analysis.get(t.userData.net) : null;
      return {
        net: t.userData.net,
        color: '#' + t.material.color.getHexString(),
        sheath: s ? '#' + s.material.color.getHexString() : null,
        emissive: t.material.emissiveIntensity,
        v: a ? a.v : null,
        mA: a ? a.mA : null,
        ins: a ? a.ins : null
      };
    },
    /* Lo que se está enseñando ahora mismo, para las sondas: en WebGL no
       hay DOM que preguntar. */
    hoverInfo() {
      if (!hover && !wireHoverNet && !hoverChipId) return null;
      return {
        kind: hover ? hover.kind : null,
        col: hover ? hover.col : null,
        row: hover ? hover.row : null,
        band: hover ? hover.band : null,
        rubber: rubber.visible,
        net: wireHoverNet,
        chip: hoverChipId,
        ghost: !!(ghost && ghost.visible),
        mode: viewMode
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
      /* La escena de los ejes no cuelga de `root` ni de `scene`: si no se
         barre a mano, sus flechas y sus texturas se quedan colgadas. */
      axisScene.traverse(o => {
        if (o.geometry) o.geometry.dispose();
        if (!o.material) return;
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of ms) { if (m.map) m.map.dispose(); m.dispose(); }
      });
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
