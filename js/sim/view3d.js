/* ============================================================
   Simulador · vista 3D
   ------------------------------------------------------------
   La MISMA colocación de `layout.js`, en tres dimensiones: una placa
   con las piezas montadas encima y los cables tendidos como tubos.
   Los LED emiten según la corriente que los atraviesa, así que al
   cambiar una resistencia se ve el cambio de brillo en 3D.

   Aspecto (25 oct 2026): el estudio compartido de `js/three-look.js`
   —el mismo tono, entorno y luces que el traductor y el digital— y
   piezas de verdad:
     · la placa es una PCB de FR-4 con máscara verde brillante, cantos
       redondeados, serigrafía y un pad de cobre en cada pata;
     · los cuerpos se apoyan SOBRE la placa (antes iban medio hundidos)
       y las patas se doblan y entran en su pad, como en un montaje THT;
     · la resistencia tiene el perfil de hueso de perro y las bandas de
       SU valor (`resistorBands`), no cuatro colores fijos;
     · la pila es una de 9 V con sus broches; el LED, uno de 5 mm con
       reborde, cúpula y dado.
   Animación: el brillo de cada LED y la palanca del interruptor se
   acercan a su valor nuevo en vez de saltar (el valor vive en un
   animador por pieza y sobrevive a la reconstrucción de la escena), la
   escena aparece con una subida suave, y la cámara solo se recoloca —con
   un vuelo, no de golpe— cuando cambia el tamaño de la placa.
   ============================================================ */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { LED_COLORS } from './model.js';
import { netColor } from './schematic.js';
import { resistorBands, si } from './format.js';
import { LOOK, setupRenderer, addStudio, aimKey, std, physical, createAnimator, cameraFlight, haloTexture, ease } from '../three-look.js';

const BOARD_TOP = 0;
const PCB_T = 12;

function disposeTree(obj) {
  obj.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (m.map && !(m.map.userData && m.map.userData.shared)) m.map.dispose();
        if (!m.userData.shared) m.dispose();
      }
    }
  });
}

export function createView3d(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  setupRenderer(renderer, { exposure: 1.05 });

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 1, 20000);
  camera.position.set(420, 520, 620);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.minDistance = 120;
  controls.maxDistance = 4000;

  const lights = addStudio(scene, renderer, { span: 900, height: 900, env: 0.7, hemi: 0.8, key: 1.6 });

  const root = new THREE.Group();
  scene.add(root);

  let boardW = 800, boardH = 600;
  let framedFor = '';
  let active = true;
  let needsFrame = false;     /* se pide al construir: antes no hay placa */
  let flight = null;
  let raf = 0;
  let intro = 1;               /* 0 → 1: la escena sube al aparecer */
  const anim = createAnimator(10);
  const clock = new THREE.Clock();

  /* ---------- materiales ---------- */
  const shared = p => { const m = std(scene, p); m.userData.shared = true; return m; };
  const mat = {
    pcb: (() => { const m = physical(scene, { color: LOOK.pcb, roughness: 0.58, metalness: 0, clearcoat: 0.42, clearcoatRoughness: 0.5 }); m.userData.shared = true; return m; })(),
    pcbEdge: shared({ color: 0xcdbb8a, roughness: 0.8 }),        /* canto de FR-4 sin máscara */
    copper: shared({ color: 0xd9a66b, roughness: 0.28, metalness: 1 }),
    tin: shared({ color: LOOK.tin, roughness: 0.22, metalness: 1 }),
    dark: shared({ color: 0x1b1d22, roughness: 0.45, metalness: 0.1 }),
    epoxy: shared({ color: LOOK.epoxy, roughness: 0.38, metalness: 0.05 }),
    silver: shared({ color: 0xdfe3e8, roughness: 0.3, metalness: 0.2 }),
    batt: shared({ color: 0x1f3d8a, roughness: 0.5, metalness: 0.15 }),
    battTop: shared({ color: 0x15171b, roughness: 0.55 }),
    swBody: shared({ color: 0x2a2e35, roughness: 0.5 }),
    swKnob: shared({ color: 0xf2f2f2, roughness: 0.4 }),
    ferrite: shared({ color: 0x3a3b3f, roughness: 0.72, metalness: 0.15 }),
    enamel: shared({ color: 0xb8692e, roughness: 0.32, metalness: 0.85 }),
    instrument: shared({ color: 0x2c2f35, roughness: 0.55, metalness: 0.1 }),
    meterBody: shared({ color: 0xf2bf1d, roughness: 0.5 }),
    probeRed: shared({ color: 0xd62f35, roughness: 0.45 }),
    probeBlack: shared({ color: 0x1d1d1f, roughness: 0.45 })
  };
  const bandMats = new Map();
  const bandMat = hex => {
    if (!bandMats.has(hex)) bandMats.set(hex, shared({ color: new THREE.Color(hex), roughness: 0.55 }));
    return bandMats.get(hex);
  };

  /* Serigrafía de la placa: rejilla de puntos y marco, en un canvas. */
  function silkTexture(w, h) {
    const S = 4;
    const cv = document.createElement('canvas');
    cv.width = Math.max(64, Math.round(w / S));
    cv.height = Math.max(64, Math.round(h / S));
    const g = cv.getContext('2d');
    g.fillStyle = '#' + new THREE.Color(LOOK.pcb).getHexString();
    g.fillRect(0, 0, cv.width, cv.height);
    g.fillStyle = 'rgba(255,255,255,0.16)';
    for (let y = 20 / S; y < cv.height; y += 20 / S) for (let x = 20 / S; x < cv.width; x += 20 / S) g.fillRect(x, y, 1, 1);
    g.strokeStyle = 'rgba(243,241,234,0.55)';
    g.lineWidth = 1.5;
    g.strokeRect(8 / S + 2, 8 / S + 2, cv.width - 16 / S - 4, cv.height - 16 / S - 4);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  /* Faja de la pila: franja clara con la tensión en grande y una raya
     fina del acento de la marca. Se usa en las cuatro caras de la caja. */
  /* Serigrafía de un integrado: fondo negro y el número en claro, como la
     cara de un DIP de verdad. */
  function chipLabel(text) {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 256;
    const g = cv.getContext('2d');
    g.fillStyle = '#1b1f27';
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#c9d1d9';
    g.font = '700 92px "JetBrains Mono", ui-monospace, monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 128, 136);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  function batteryLabel(text) {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 128;
    const g = cv.getContext('2d');
    g.fillStyle = '#e9e7e1';
    g.fillRect(0, 0, 256, 128);
    g.fillStyle = '#d97757';
    g.fillRect(0, 104, 256, 8);
    g.fillStyle = '#1f2433';
    g.font = '700 58px "JetBrains Mono", ui-monospace, monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 128, 56);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  /* ---------- texturas de las piezas del plan 03 ---------- */
  function canvasTex(w, h, draw) {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    draw(cv.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  /* Funda del electrolítico: azul con la franja gris del − y el valor. */
  function capLabel(text) {
    return canvasTex(256, 128, (g, w, h) => {
      g.fillStyle = '#1d3a8a';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#b8c3d9';
      g.fillRect(w * 0.72, 0, w * 0.16, h);
      g.fillStyle = '#1d3a8a';
      for (let y = 18; y < h; y += 30) g.fillRect(w * 0.775, y, w * 0.05, 7);
      g.fillStyle = '#e9edf7';
      g.font = '700 30px "JetBrains Mono", ui-monospace, monospace';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(text, w * 0.36, h / 2);
    });
  }

  /* Pantalla del generador: la forma de onda en verde y la frecuencia. */
  function fgenScreen(comp) {
    return canvasTex(256, 128, (g, w, h) => {
      g.fillStyle = '#06130d';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(74,222,128,.18)';
      g.lineWidth = 1;
      for (let x = 0; x <= w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 84); g.stroke(); }
      g.strokeStyle = '#4ade80';
      g.lineWidth = 4;
      g.beginPath();
      for (let x = 0; x <= w; x += 2) {
        const ph = (x / w) * 2;
        const f = ph % 1;
        const y = comp.wave === 'square' ? (f < 0.5 ? -1 : 1)
          : comp.wave === 'triangle' ? (f < 0.25 ? 4 * f : f < 0.75 ? 2 - 4 * f : 4 * f - 4)
            : Math.sin(ph * 2 * Math.PI);
        const py = 42 - y * 28;
        if (x) g.lineTo(x, py); else g.moveTo(x, py);
      }
      g.stroke();
      g.fillStyle = '#bbf7d0';
      g.font = '700 26px "JetBrains Mono", ui-monospace, monospace';
      g.textAlign = 'center';
      g.fillText(si(Number(comp.freq) || 0, 'Hz') + '  ' + si(Number(comp.amp != null ? comp.amp : comp.value) || 0, 'V'), w / 2, 116);
    });
  }

  /* Pantalla LCD del polímetro: dígitos negros sobre verde grisáceo. */
  function meterScreen(el) {
    let text = '—';
    if (el && el.reading != null) {
      text = el.mode === 'Ω' ? (el.reading === Infinity ? 'OL' : si(el.reading, 'Ω'))
        : el.mode === 'A' ? si(el.reading, 'A') : si(el.reading, 'V');
    }
    return canvasTex(256, 120, (g, w, h) => {
      g.fillStyle = '#b9c8a5';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#16200f';
      g.font = '700 54px "JetBrains Mono", ui-monospace, monospace';
      g.textAlign = 'right';
      g.textBaseline = 'middle';
      g.fillText(text, w - 14, h / 2 + 4);
    });
  }

  function cylinderX(len, r, material, radial = 18) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, radial), material);
    m.rotation.z = Math.PI / 2;
    m.castShadow = true;
    return m;
  }

  /* Pata de un componente THT: sale horizontal del cuerpo a la altura
     `y`, se dobla con un radio corto y baja hasta el pad del tablero. */
  function bentLead(fromX, toX, y, r = 2) {
    const s = Math.sign(toX - fromX) || 1;
    const bend = Math.min(8, Math.abs(toX - fromX) * 0.4);
    const pts = [
      new THREE.Vector3(fromX, y, 0),
      new THREE.Vector3(toX - s * bend, y, 0),
      new THREE.Vector3(toX, y - bend * 0.15, 0),
      new THREE.Vector3(toX, y - bend, 0),
      new THREE.Vector3(toX, BOARD_TOP - 2, 0)
    ];
    const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.2);
    const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, r, 8, false), mat.tin);
    m.castShadow = true;
    return m;
  }
  function pad(x, z, r = 7) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 20), mat.copper);
    m.position.set(x, BOARD_TOP + 0.5, z);
    m.receiveShadow = true;
    return m;
  }

  /* Perfil de una resistencia de película (el «hueso de perro»). */
  function resistorBody(len, r) {
    const pts = [];
    const h = len / 2;
    const prof = [[0, -h], [r * 0.55, -h], [r, -h + r * 0.5], [r, -h + r * 1.6], [r * 0.82, -h + r * 2.3],
      [r * 0.82, h - r * 2.3], [r, h - r * 1.6], [r, h - r * 0.5], [r * 0.55, h], [0, h]];
    for (const [x, y] of prof) pts.push(new THREE.Vector2(x, y));
    const geo = new THREE.LatheGeometry(pts, 28);
    return geo;
  }

  /* ---------- piezas ---------- */
  function buildComp(comp, x, z, lead, state) {
    const g = new THREE.Group();
    g.position.set(x, BOARD_TOP, z);
    g.userData.compId = comp.id;
    const legs = (y, half) => {
      g.add(bentLead(-half, -lead, y));
      g.add(bentLead(half, lead, y));
    };

    switch (comp.type) {
      case 'resistor': {
        const len = 70, r = 11, y = r + 4;
        const body = new THREE.Mesh(resistorBody(len, r), std(scene, { color: 0xd8c39a, roughness: 0.55 }));
        body.rotation.z = Math.PI / 2;
        body.position.y = y;
        body.castShadow = true;
        g.add(body);
        const bands = resistorBands(comp.value);
        const at = [-22, -12, -2, 20];
        bands.forEach((hex, i) => {
          const ring = cylinderX(5, (i === 0 || i === 3 ? r : r * 0.82) + 0.4, bandMat(hex), 28);
          ring.position.set(at[i], y, 0);
          g.add(ring);
        });
        legs(y, len / 2 - 1);
        break;
      }
      case 'vsource': {
        /* Pila de 9 V tumbada de canto, con los dos broches arriba. */
        const body = new THREE.Mesh(new RoundedBoxGeometry(48, 62, 26, 4, 3), mat.batt);
        body.position.y = 31;
        body.castShadow = true;
        g.add(body);
        /* Faja con la tensión impresa, como la de una pila de verdad: se
           lee el valor sin abrir el panel. */
        const label = new THREE.Mesh(new RoundedBoxGeometry(48.6, 22, 26.6, 2, 2),
          std(scene, { map: batteryLabel(si(Number(comp.value ?? 9), 'V')), roughness: 0.42, metalness: 0.1 }));
        label.position.y = 30;
        g.add(label);
        const top = new THREE.Mesh(new RoundedBoxGeometry(46, 6, 24, 3, 2), mat.battTop);
        top.position.y = 63;
        g.add(top);
        const plus = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 6, 18), mat.silver);
        plus.position.set(-11, 68, 0);
        g.add(plus);
        const minus = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 6, 6), mat.silver);
        minus.position.set(11, 68, 0);
        g.add(minus);
        g.add(bentLead(-24, -lead, 8, 2.4));
        g.add(bentLead(24, lead, 8, 2.4));
        break;
      }
      case 'isource': {
        const c = new THREE.Mesh(new THREE.CylinderGeometry(24, 24, 22, 32), mat.dark);
        c.rotation.x = Math.PI / 2;
        c.position.y = 25;
        c.castShadow = true;
        g.add(c);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(24, 1.4, 8, 40), mat.silver);
        ring.position.set(0, 25, 11.2);
        g.add(ring);
        legs(6, 20);
        break;
      }
      case 'diode': {
        const len = 44, r = 9, y = r + 4;
        /* `position` de un Object3D es de sólo lectura: con
           `Object.assign` la vista 3D reventaba con cualquier diodo. */
        const body = cylinderX(len, r, mat.epoxy, 24);
        body.position.set(0, y, 0);
        g.add(body);
        const band = cylinderX(5, r + 0.3, mat.silver, 24);
        band.position.set(14, y, 0);
        g.add(band);
        legs(y, len / 2 - 1);
        break;
      }
      case 'led': {
        const col = LED_COLORS[comp.color] || LED_COLORS.red;
        const glow = state && state.result && state.result.ok && state.result.leds
          ? Math.min(1, (state.result.leds.get(comp.id) || { glow: 0 }).glow) : 0;
        const key = 'led:' + comp.id;
        anim.set(key, glow, 9);
        const lv = anim.get(key, glow);

        /* LED de 5 mm de pie: patas que bajan, reborde con el plano del
           cátodo, cuerpo y cúpula de epoxi translúcido, y el dado. */
        const epoxy = physical(scene, {
          color: new THREE.Color(col.rgb), emissive: new THREE.Color(col.rgb),
          emissiveIntensity: 0.1 + lv * 2.4, roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05,
          transparent: true, opacity: 0.86
        });
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(15, 15, 3, 32, 1, false, 0.4, Math.PI * 2 - 0.8), epoxy);
        rim.position.y = 22;
        const body = new THREE.Mesh(new THREE.CylinderGeometry(13.5, 13.5, 14, 32), epoxy);
        body.position.y = 30;
        const dome = new THREE.Mesh(new THREE.SphereGeometry(13.5, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), epoxy);
        dome.position.y = 37;
        [rim, body, dome].forEach(m => { m.castShadow = true; g.add(m); });
        const die = new THREE.Mesh(new THREE.BoxGeometry(3, 2, 3), new THREE.MeshBasicMaterial({ color: 0xfff2ea }));
        die.position.y = 31;
        die.visible = lv > 0.05;
        g.add(die);
        /* Patas: del cuerpo bajan rectas y se abren hacia los pads. */
        for (const s of [-1, 1]) {
          const pts = [new THREE.Vector3(s * 4, 21, 0), new THREE.Vector3(s * 4, 12, 0),
            new THREE.Vector3(s * lead * 0.6, 6, 0), new THREE.Vector3(s * lead, 3, 0), new THREE.Vector3(s * lead, BOARD_TOP - 2, 0)];
          const legM = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 1.8, 8, false), mat.tin);
          legM.castShadow = true;
          g.add(legM);
        }
        const halo = new THREE.Sprite(new THREE.SpriteMaterial({
          map: haloTexture(col.rgb), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0
        }));
        halo.position.set(0, 34, 0);
        g.add(halo);
        const light = new THREE.PointLight(new THREE.Color(col.rgb), 0, 280, 2);
        light.position.set(0, 40, 0);
        g.add(light);
        g.userData.led = { key, epoxy, halo, light, die };
        applyLed(g.userData.led, lv);
        break;
      }
      case 'switch': {
        /* Interruptor de palanca: base, rosca y palanca que gira. */
        const base = new THREE.Mesh(new RoundedBoxGeometry(56, 16, 24, 3, 3), mat.swBody);
        base.position.y = 10;
        base.castShadow = true;
        g.add(base);
        const nut = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 5, 6), mat.silver);
        nut.position.y = 20;
        g.add(nut);
        const pivot = new THREE.Group();
        pivot.position.y = 22;
        const lever = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3.2, 24, 14), mat.silver);
        lever.position.y = 12;
        lever.castShadow = true;
        const tip = new THREE.Mesh(new THREE.SphereGeometry(4, 16, 12), mat.swKnob);
        tip.position.y = 24;
        pivot.add(lever, tip);
        g.add(pivot);
        const key = 'sw:' + comp.id;
        anim.set(key, comp.closed ? 1 : 0, 14);
        g.userData.sw = { key, pivot };
        applySwitch(g.userData.sw, anim.get(key));
        legs(6, 26);
        break;
      }
      case 'capacitor': {
        /* Electrolítico radial de pie: lata azul con la franja del −
           (gris), tapa de aluminio con la cruz de seguridad y el valor
           impreso. Las patas salen de la base y se abren a los pads. */
        const can = new THREE.Group();
        const body = new THREE.Mesh(new THREE.CylinderGeometry(13, 13, 34, 36), std(scene, { map: capLabel(si(Number(comp.value) || 0, 'F')), roughness: 0.38, metalness: 0.08 }));
        body.position.y = 22;
        body.castShadow = true;
        can.add(body);
        const top = new THREE.Mesh(new THREE.CylinderGeometry(12.2, 12.2, 1.2, 36), mat.silver);
        top.position.y = 39.4;
        can.add(top);
        for (const r of [0, Math.PI / 2]) {
          const score = new THREE.Mesh(new THREE.BoxGeometry(16, 0.6, 1.2), mat.dark);
          score.position.y = 40.1;
          score.rotation.y = r;
          can.add(score);
        }
        const seal = new THREE.Mesh(new THREE.CylinderGeometry(12.4, 12.4, 3, 36), mat.dark);
        seal.position.y = 4.6;
        can.add(seal);
        g.add(can);
        for (const s of [-1, 1]) {
          const pts = [new THREE.Vector3(s * 3.5, 4, 0), new THREE.Vector3(s * 3.5, 1, 0),
            new THREE.Vector3(s * lead * 0.6, 0.6, 0), new THREE.Vector3(s * lead, 0.4, 0), new THREE.Vector3(s * lead, BOARD_TOP - 2, 0)];
          const legM = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 1.6, 8, false), mat.tin);
          legM.castShadow = true;
          g.add(legM);
        }
        break;
      }
      case 'inductor': {
        /* Bobina de choque radial: carrete de ferrita con dos pestañas y
           el hilo de cobre esmaltado en espiras apretadas. */
        const core = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 7.5, 20, 28), mat.ferrite);
        core.position.y = 15;
        core.castShadow = true;
        g.add(core);
        for (const y of [4.5, 25.5]) {
          const flange = new THREE.Mesh(new THREE.CylinderGeometry(13, 13, 3, 32), mat.ferrite);
          flange.position.y = y;
          flange.castShadow = true;
          g.add(flange);
        }
        for (let k = 0; k < 7; k++) {
          const turn = new THREE.Mesh(new THREE.TorusGeometry(9.4, 1.35, 8, 36), mat.enamel);
          turn.rotation.x = Math.PI / 2;
          turn.position.y = 7.4 + k * 2.75;
          g.add(turn);
        }
        for (const s of [-1, 1]) {
          const pts = [new THREE.Vector3(s * 5, 3, 0), new THREE.Vector3(s * 5, 1, 0),
            new THREE.Vector3(s * lead * 0.6, 0.6, 0), new THREE.Vector3(s * lead, 0.4, 0), new THREE.Vector3(s * lead, BOARD_TOP - 2, 0)];
          const legM = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 1.5, 8, false), mat.copper);
          legM.castShadow = true;
          g.add(legM);
        }
        break;
      }
      case 'fgen': {
        /* Generador de banco: caja gris oscuro con la pantalla de cara a
           la cámara (la forma de onda y la frecuencia), un mando y dos
           bornas (roja = +). Los cables bajan de las bornas a los pads. */
        const box = new THREE.Mesh(new RoundedBoxGeometry(76, 40, 44, 4, 4), mat.instrument);
        box.position.set(0, 24, -6);
        box.castShadow = true;
        g.add(box);
        const scr = new THREE.Mesh(new THREE.PlaneGeometry(46, 22), new THREE.MeshBasicMaterial({ map: fgenScreen(comp) }));
        scr.position.set(-8, 28, 16.1);
        g.add(scr);
        const knob = new THREE.Mesh(new THREE.CylinderGeometry(6, 6.5, 6, 24), mat.dark);
        knob.rotation.x = Math.PI / 2;
        knob.position.set(25, 30, 18);
        g.add(knob);
        for (const [sx, m] of [[-1, mat.probeRed], [1, mat.probeBlack]]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 5, 18), m);
          post.rotation.x = Math.PI / 2;
          post.position.set(sx * 16, 12, 18);
          g.add(post);
          const pts = [new THREE.Vector3(sx * 16, 12, 20.5), new THREE.Vector3(sx * 18, 6, 30),
            new THREE.Vector3(sx * (lead * 0.75), 2, 14), new THREE.Vector3(sx * lead, BOARD_TOP + 1, 0)];
          const cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 28, 1.7, 8, false), m);
          cable.castShadow = true;
          g.add(cable);
        }
        break;
      }
      case 'ne555': {
        /* Integrado DIP-8 tumbado en la placa (plan 06 · N-17): cuerpo negro
           con su muesca de pin 1 y las ocho patas bajando a sus taladros.
           Las patas se colocan con las mismas medidas del símbolo que usa
           `layout`, así que los cables caen en su sitio. */
        const k = lead / 30;
        const bw = 46, bd = 56, bh = 14;
        const body = new THREE.Mesh(new RoundedBoxGeometry(bw * 2, bh, bd * 2, 4, 4), mat.dark);
        body.position.set(0, 22, 0);
        body.castShadow = true;
        g.add(body);
        const top = new THREE.Mesh(new THREE.PlaneGeometry(bw * 1.7, bd * 1.7),
          new THREE.MeshBasicMaterial({ map: chipLabel('555') }));
        top.rotation.x = -Math.PI / 2;
        top.position.set(0, 29.2, 0);
        g.add(top);
        const dimple = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 1.4, 16), mat.instrument);
        dimple.position.set(-30, 29.4, -40);
        g.add(dimple);
        for (const [px, pz] of [[-38, -30], [-38, -10], [-38, 10], [-38, 30], [38, 30], [38, 10], [38, -10], [38, -30]]) {
          const x2 = px * k, z2 = pz * k, x1 = px < 0 ? -bw : bw;
          const pts = [
            new THREE.Vector3(x1, 16, z2),
            new THREE.Vector3(x2, 10, z2),
            new THREE.Vector3(x2, BOARD_TOP + 1, z2)
          ];
          const leg = new THREE.Mesh(
            new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.1), 14, 1.4, 6, false), mat.tin);
          leg.castShadow = true;
          g.add(leg);
        }
        break;
      }
      case 'meter': {
        /* Polímetro de bolsillo tumbado en la mesa, pantalla arriba con la
           lectura de verdad, selector girado al modo y las dos puntas. */
        const el = state && state.result && state.result.ok ? state.result.el.get(comp.id) : null;
        const body = new THREE.Mesh(new RoundedBoxGeometry(44, 12, 70, 4, 5), mat.meterBody);
        body.position.set(0, 7, -14);
        body.castShadow = true;
        g.add(body);
        const face = new THREE.Mesh(new RoundedBoxGeometry(36, 2, 60, 3, 2), mat.dark);
        face.position.set(0, 13, -14);
        g.add(face);
        const lcd = new THREE.Mesh(new THREE.PlaneGeometry(28, 13), new THREE.MeshBasicMaterial({ map: meterScreen(el) }));
        lcd.rotation.x = -Math.PI / 2;
        lcd.position.set(0, 14.2, -33);
        g.add(lcd);
        const dial = new THREE.Mesh(new THREE.CylinderGeometry(8, 8, 2.4, 28), mat.instrument);
        dial.position.set(0, 14.6, -8);
        g.add(dial);
        const pointer = new THREE.Mesh(new THREE.BoxGeometry(2, 1.2, 9), mat.meterBody);
        pointer.position.set(0, 16, -8);
        pointer.rotation.y = comp.mode === 'A' ? -0.8 : comp.mode === 'Ω' ? 0.8 : 0;
        pointer.translateZ(-3.5);
        g.add(pointer);
        for (const [sx, m] of [[-1, mat.probeRed], [1, mat.probeBlack]]) {
          const jack = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 2, 14), m);
          jack.position.set(sx * 9, 14.4, 12);
          g.add(jack);
          const pts = [new THREE.Vector3(sx * 9, 15, 12), new THREE.Vector3(sx * 12, 14, 24),
            new THREE.Vector3(sx * lead * 0.8, 6, 14), new THREE.Vector3(sx * lead, BOARD_TOP + 2, 0)];
          const cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 28, 1.6, 8, false), m);
          cable.castShadow = true;
          g.add(cable);
          const tip = new THREE.Mesh(new THREE.ConeGeometry(1.8, 6, 12), mat.tin);
          tip.rotation.z = Math.PI;
          tip.position.set(sx * lead, BOARD_TOP + 1, 0);
          g.add(tip);
        }
        break;
      }
      case 'ground': {
        /* Punto de prueba de masa (tipo Keystone 5011): base de plástico
           NEGRO —el color de la norma para GND— y una anilla de alambre
           estañado donde se engancha la pinza del osciloscopio. Antes era
           el símbolo de tierra extruido, que en una placa no existe. */
        const base = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 7.5, 7, 20), mat.dark);
        base.position.y = 3.5;
        base.castShadow = true;
        g.add(base);
        const collar = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 5.4, 4, 18), mat.dark);
        collar.position.y = 9;
        g.add(collar);
        const loop = new THREE.Mesh(new THREE.TorusGeometry(7, 1.5, 10, 32, Math.PI * 1.25), mat.tin);
        loop.rotation.z = -Math.PI * 0.125;
        loop.position.y = 17;
        loop.castShadow = true;
        g.add(loop);
        for (const sx of [-1, 1]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 7, 10), mat.tin);
          leg.position.set(sx * 6.6, 12.5, 0);
          g.add(leg);
        }
        break;
      }
      default:
        break;
    }
    return g;
  }

  function applyLed(L, lv) {
    L.epoxy.emissiveIntensity = 0.1 + lv * 2.4;
    L.halo.material.opacity = lv > 0.02 ? 0.35 + lv * 0.55 : 0;
    const k = 60 + lv * 70;
    L.halo.scale.set(k, k, 1);
    L.light.intensity = lv > 0.02 ? 0.5 + lv * 2.4 : 0;
    L.die.visible = lv > 0.05;
  }
  function applySwitch(S, v) {
    /* Abierto: palanca inclinada 30°; cerrado: inclinada al otro lado. */
    S.pivot.rotation.z = (0.5 - v) * 1.05;
  }

  /* ---------- construcción ---------- */
  function build(lay, state) {
    while (root.children.length) {
      const c = root.children.pop();
      disposeTree(c);
    }
    const first = boardW === 800 && boardH === 600 && framedFor === '';
    boardW = lay.W;
    boardH = lay.H;

    const silk = silkTexture(lay.W + 40, lay.H + 40);
    /* `clone` copia también `userData`: se limpia para que la placa de
       esta pasada SÍ se libere en la siguiente. */
    const pcbMat = mat.pcb.clone();
    pcbMat.userData = {};
    pcbMat.map = silk;
    const board = new THREE.Mesh(new RoundedBoxGeometry(lay.W + 40, PCB_T, lay.H + 40, 4, 8), pcbMat);
    board.position.set(lay.W / 2, -PCB_T / 2, lay.H / 2);
    board.receiveShadow = true;
    root.add(board);
    const core = new THREE.Mesh(new THREE.BoxGeometry(lay.W + 36, PCB_T * 0.5, lay.H + 36), mat.pcbEdge);
    core.position.set(lay.W / 2, -PCB_T / 2, lay.H / 2);
    root.add(core);

    /* Pads de cobre bajo cada pata. */
    for (const it of lay.items) {
      const np = it.comp.type === 'ground' ? 1 : 2;
      if (np === 1) root.add(pad(it.x, it.y));
      else { root.add(pad(it.x - lay.lead, it.y)); root.add(pad(it.x + lay.lead, it.y)); }
    }

    /* Cables: funda de colores con brillo, por encima de la placa, con
       las esquinas redondeadas (no aristas de 90° como un tubo recto). */
    const wireMats = new Map();
    for (const r of lay.routes) {
      if (r.points.length < 2) continue;
      const hex = netColorColor(r, state);
      if (!wireMats.has(hex)) {
        wireMats.set(hex, physical(scene, { color: cssColor(hex), roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.3 }));
      }
      const pts = r.points.map(p => new THREE.Vector3(p.x, 4, p.y));
      const rounded = roundedPolyline(pts, 10);
      const tube = new THREE.Mesh(new THREE.TubeGeometry(rounded, Math.max(16, pts.length * 20), 2.6, 10, false), wireMats.get(hex));
      tube.castShadow = true;
      root.add(tube);
      for (const end of [pts[0], pts[pts.length - 1]]) {
        const cap = new THREE.Mesh(new THREE.SphereGeometry(3.2, 12, 8), mat.tin);
        cap.position.copy(end);
        root.add(cap);
      }
    }

    const alive = new Set();
    for (const it of lay.items) {
      const g = buildComp(it.comp, it.x, it.y, lay.lead, state);
      if (g.userData.led) alive.add(g.userData.led.key);
      if (g.userData.sw) alive.add(g.userData.sw.key);
      root.add(g);
    }
    anim.keep(alive);

    aimKey(lights, lay.W / 2, lay.H / 2, Math.max(lay.W, lay.H), 900);

    /* La cámara se recoloca solo si la placa cambió de tamaño: antes se
       reencuadraba con cada cambio y el usuario perdía su punto de vista. */
    const sig = lay.W + 'x' + lay.H;
    fastUntil = performance.now() + 800;
    if (sig !== framedFor) {
      needsFrame = true;
      framedFor = sig;
      if (first) intro = 0;
    }
  }

  /* Polilínea con las esquinas redondeadas: cada esquina se cambia por un
     arco cuadrático de radio `r` (o menos si el tramo es corto). */
  function roundedPolyline(pts, r) {
    const path = new THREE.CurvePath();
    if (pts.length === 2) { path.add(new THREE.LineCurve3(pts[0], pts[1])); return path; }
    let prev = pts[0].clone();
    for (let i = 1; i < pts.length - 1; i++) {
      const p = pts[i];
      const a = new THREE.Vector3().subVectors(prev, p);
      const b = new THREE.Vector3().subVectors(pts[i + 1], p);
      const k = Math.min(r, a.length() / 2, b.length() / 2);
      const p1 = p.clone().add(a.normalize().multiplyScalar(k));
      const p2 = p.clone().add(b.normalize().multiplyScalar(k));
      if (prev.distanceTo(p1) > 0.01) path.add(new THREE.LineCurve3(prev, p1));
      path.add(new THREE.QuadraticBezierCurve3(p1, p.clone(), p2));
      prev = p2;
    }
    path.add(new THREE.LineCurve3(prev, pts[pts.length - 1]));
    return path;
  }

  /* `netColor` da «hsl(190 62% 58%)», la sintaxis de CSS con espacios,
     que `THREE.Color` no entiende (se quedaba en blanco y todos los
     cables salían iguales). Se interpreta aquí. */
  function cssColor(str) {
    const m = /^hsl\(\s*([\d.]+)[\s,]+([\d.]+)%[\s,]+([\d.]+)%/.exec(String(str));
    if (m) return new THREE.Color().setHSL(Number(m[1]) / 360, Number(m[2]) / 100, Number(m[3]) / 100, THREE.SRGBColorSpace);
    return new THREE.Color(str);
  }

  function netColorColor(r, state) {
    if (state && state.result && state.result.ok && state.result.nets) {
      const node = state.result.nets.of.get(r.wire.a.comp + ':' + r.wire.a.pin);
      if (node != null) return netColor(node);
    }
    return '#8fb8a8';
  }

  /* ---------- cámara ----------
     En vez de adivinar una distancia, se proyectan las cuatro esquinas
     de la placa y se ajusta la distancia hasta que todas caen dentro del
     encuadre. Así la placa ocupa casi todo el hueco sin cortarse por
     abajo (que es lo que pasaba con una distancia fija). */
  const VIEW_DIR = new THREE.Vector3(0.42, 0.62, 0.78).normalize();
  const FIT_TO = 0.80;          /* |x|,|y| normalizados máximos deseados */

  /* Calcula la posición encuadrada sin tocar la cámara real. */
  function framedPose() {
    const cx = boardW / 2, cz = boardH / 2;
    const span = Math.max(boardW, boardH);
    const target = new THREE.Vector3(cx, 0, cz);
    const probe = camera.clone();
    const corners = [
      new THREE.Vector3(0, 0, 0), new THREE.Vector3(boardW, 0, 0),
      new THREE.Vector3(0, 0, boardH), new THREE.Vector3(boardW, 0, boardH)
    ];
    let dist = span * 0.72 + 190;
    for (let k = 0; k < 8; k++) {
      probe.position.copy(VIEW_DIR).multiplyScalar(dist).add(target);
      probe.near = Math.max(1, dist / 400);
      probe.far = dist * 12;
      probe.updateProjectionMatrix();
      probe.lookAt(target);
      probe.updateMatrixWorld();
      let worst = 0;
      for (const c of corners) {
        const p = c.clone().project(probe);
        worst = Math.max(worst, Math.abs(p.x), Math.abs(p.y));
      }
      if (Math.abs(worst - FIT_TO) < 0.02) break;
      dist *= Math.max(0.8, Math.min(1.5, worst / FIT_TO));
    }
    return { pos: probe.position.clone(), target, near: probe.near, far: probe.far };
  }

  function frame(animated) {
    const pose = framedPose();
    camera.near = pose.near;
    camera.far = pose.far;
    camera.updateProjectionMatrix();
    if (animated) {
      flight = cameraFlight(camera, controls, pose.pos, pose.target, 700);
    } else {
      flight = null;
      camera.position.copy(pose.pos);
      controls.target.copy(pose.target);
      camera.lookAt(pose.target);
      controls.update();
    }
  }

  function resize() {
    const w = canvas.clientWidth || 640;
    const h = canvas.clientHeight || 420;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  let lastPaint = 0, fastUntil = 0;
  for (const ev of ['pointerdown', 'pointermove', 'wheel', 'pointerup']) canvas.addEventListener(ev, () => { fastUntil = performance.now() + 1200; }, { passive: true });

  /* Si el usuario toca la vista, el vuelo se cancela: manda él. */
  controls.addEventListener('start', () => { flight = null; });

  function loop() {
    raf = requestAnimationFrame(loop);
    if (!active) return;
    const dt = Math.min(0.05, clock.getDelta());
    if (needsFrame) { frame(intro >= 1); needsFrame = false; }
    if (flight && !flight(performance.now())) flight = null;
    if (intro < 1) {
      intro = Math.min(1, intro + dt / 0.6);
      const k = ease.outBack(intro);
      root.position.y = (1 - k) * -40;
      root.scale.setScalar(0.94 + 0.06 * k);
    }
    const animating = anim.step(dt);
    if (animating) {
      root.traverse(o => {
        const u = o.userData;
        if (u.led) applyLed(u.led, anim.get(u.led.key));
        if (u.sw) applySwitch(u.sw, anim.get(u.sw.key));
      });
    }
    /* En reposo, 10 fps como mucho (ver el mismo bloque en el digital). */
    const now = performance.now();
    const moved = controls.update();
    if (!(moved || animating || flight || intro < 1 || now < fastUntil) && now - lastPaint < 100) return;
    lastPaint = now;
    renderer.render(scene, camera);
  }

  /* Sonda para las pruebas: cámara y escena, sin depender de píxeles. */
  window.__bwsim3d = { camera, controls, root, size: () => ({ w: boardW, h: boardH }), canvas: () => ({ w: canvas.clientWidth, h: canvas.clientHeight }) };

  const ro = new ResizeObserver(() => { resize(); });
  ro.observe(canvas);
  resize();
  loop();

  return {
    render(lay, state) {
      resize();
      if (!lay || !lay.items.length) {
        while (root.children.length) {
          const c = root.children.pop();
          disposeTree(c);
        }
        return;
      }
      build(lay, state);
    },
    /* Al mostrarse se reencuadra: mientras estaba oculta el lienzo no
       tenía tamaño y el encuadre de entonces no vale. */
    setActive(on) { active = on; if (on) { resize(); clock.getDelta(); needsFrame = true; } },
    reset() { needsFrame = true; },
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      while (root.children.length) {
        const c = root.children.pop();
        disposeTree(c);
      }
      lights.envTex.dispose();
      renderer.dispose();
    }
  };
}
