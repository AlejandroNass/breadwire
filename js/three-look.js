/* ============================================================
   Aspecto 3D común de breadwire
   ------------------------------------------------------------
   Las tres escenas 3D (traductor, simulador y entorno digital) nacieron
   por separado y cada una tenía su luz: el traductor con tono fílmico y
   reflejos de entorno, las otras dos con luz plana y sin reflejos. El
   mismo integrado se veía de tres maneras.

   Este módulo es el «estudio» compartido, copiado del traductor, que es
   el que estaba bien ajustado:
     · `setupRenderer`: tono ACES, color sRGB, sombras suaves;
     · `addStudio`: mapa de entorno (RoomEnvironment) para que el metal
       y el plástico brillante reflejen algo, luz principal con sombra,
       relleno cálido y contraluz frío;
     · `LOOK`: los colores y acabados de los materiales reales
       (protoboard de ABS blanco, epoxi negro del DIP, patas estañadas…);
     · `createAnimator`: valores que se acercan a su objetivo con
       amortiguación exponencial. Sirve aunque la escena se reconstruya
       entera: el valor vive aquí, por clave, no en la malla.
     · `haloTexture`: el halo aditivo de un LED encendido, por color.
   ============================================================ */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/* Colores y acabados de las piezas reales. Una sola tabla para las tres
   escenas: si el epoxi del DIP cambia aquí, cambia en todas. */
export const LOOK = {
  boardABS: 0xf1ede4,      /* protoboard: ABS blanco roto, mate */
  boardEdge: 0xdcd6c9,
  hole: 0x1d1d1f,
  epoxy: 0x18181a,         /* cuerpo de un DIP o un TO-92 */
  epoxyTop: 0x202023,
  tin: 0xc8ccd2,           /* patas estañadas */
  copper: 0xc7834d,
  pcb: 0x177a52,           /* FR-4 con máscara verde */
  pcbEdge: 0x0b4231,
  silk: 0xf3f1ea,
  railRed: 0xd23b3b,
  railBlue: 0x2f5fd0
};

export function setupRenderer(renderer, { exposure = 0.9 } = {}) {
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = exposure;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
}

/* Luces del estudio. `span` es el tamaño de lo que se ilumina (para la
   cámara de sombras) y `y` la altura de la luz principal. Devuelve las
   luces por si la escena quiere ajustarlas al tema. */
export function addStudio(scene, renderer, { span = 900, height = 700, env = 0.55, hemi = 0.55, key = 1.35 } = {}) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  scene.environment = envTex;
  /* Intensidad del reflejo: los materiales la leen de envMapIntensity;
     se guarda para aplicarla a cada material al crearlo. */
  scene.userData.envIntensity = env;

  const hemiL = new THREE.HemisphereLight(0xdfe8ff, 0x2a241c, hemi);
  scene.add(hemiL);
  const keyL = new THREE.DirectionalLight(0xfff4e6, key);
  keyL.position.set(span * 0.32, height, span * 0.46);
  keyL.castShadow = true;
  keyL.shadow.mapSize.set(2048, 2048);
  const s = span * 1.1;
  Object.assign(keyL.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: height * 6 });
  keyL.shadow.camera.updateProjectionMatrix();
  keyL.shadow.bias = -0.0004;
  keyL.shadow.normalBias = 0.6;
  keyL.shadow.radius = 3;
  scene.add(keyL);
  const fillL = new THREE.DirectionalLight(0xd8c3a0, key * 0.24);
  fillL.position.set(-span * 0.5, height * 0.4, -span * 0.4);
  scene.add(fillL);
  const rimL = new THREE.DirectionalLight(0x9fd4ff, key * 0.2);
  rimL.position.set(span * 0.2, height * 0.35, -span * 0.9);
  scene.add(rimL);
  return { hemi: hemiL, key: keyL, fill: fillL, rim: rimL, envTex };
}

/* Sigue con la luz principal el centro de lo que hay en escena, para que
   la sombra no se corte cuando el montaje está lejos del origen. */
export function aimKey(lights, cx, cz, span, height = 700) {
  const k = lights.key;
  k.position.set(cx + span * 0.32, height, cz + span * 0.46);
  k.target.position.set(cx, 0, cz);
  k.target.updateMatrixWorld();
  const s = span * 0.75 + 120;
  Object.assign(k.shadow.camera, { left: -s, right: s, top: s, bottom: -s });
  k.shadow.camera.updateProjectionMatrix();
}

/* Material con el reflejo del estudio ya puesto. */
export function std(scene, params) {
  const m = new THREE.MeshStandardMaterial(params);
  m.envMapIntensity = scene.userData.envIntensity ?? 0.55;
  return m;
}
export function physical(scene, params) {
  const m = new THREE.MeshPhysicalMaterial(params);
  m.envMapIntensity = scene.userData.envIntensity ?? 0.55;
  return m;
}

/* ---------- animación ----------
   `set(clave, objetivo)` fija a dónde va un valor; `get(clave, inicial)`
   lo lee; `step(dt)` los acerca a todos y dice si alguno sigue en
   marcha (para no pintar fotogramas de más). `rate` es la rapidez: con
   12, el 90 % del camino se hace en ~0,19 s. `kick` lo pone de golpe
   (un destello que luego cae). */
export function createAnimator(rate = 12) {
  const cur = new Map(), tgt = new Map(), rates = new Map();
  return {
    set(key, target, r) {
      if (!cur.has(key)) cur.set(key, target);
      tgt.set(key, target);
      if (r) rates.set(key, r);
    },
    kick(key, value, target = 0, r) {
      cur.set(key, value); tgt.set(key, target);
      if (r) rates.set(key, r);
    },
    get(key, initial = 0) { return cur.has(key) ? cur.get(key) : initial; },
    has(key) { return cur.has(key); },
    step(dt) {
      let moving = false;
      for (const [k, t] of tgt) {
        const c = cur.get(k);
        const d = t - c;
        if (Math.abs(d) < 1e-3) { if (c !== t) { cur.set(k, t); moving = true; } continue; }
        const r = rates.get(k) || rate;
        cur.set(k, c + d * (1 - Math.exp(-r * dt)));
        moving = true;
      }
      return moving;
    },
    /* Olvidar las claves que ya no existen en la escena. */
    keep(alive) {
      for (const k of [...cur.keys()]) if (!alive.has(k)) { cur.delete(k); tgt.delete(k); rates.delete(k); }
    }
  };
}

export const ease = {
  outCubic: t => 1 - Math.pow(1 - t, 3),
  inOutCubic: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outBack: t => { const c1 = 1.4, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }
};

/* Vuelo de cámara: de donde está a `toPos` mirando a `toTarget`. Se
   llama en cada fotograma con el tiempo actual; devuelve `false` al
   terminar. Si el usuario toca la vista, quien lo usa lo cancela. */
export function cameraFlight(camera, controls, toPos, toTarget, ms = 650) {
  const fromPos = camera.position.clone();
  const fromTarget = controls.target.clone();
  const t0 = performance.now();
  return now => {
    const t = Math.min(1, (now - t0) / ms);
    const k = ease.inOutCubic(t);
    camera.position.lerpVectors(fromPos, toPos, k);
    controls.target.lerpVectors(fromTarget, toTarget, k);
    camera.lookAt(controls.target);
    return t < 1;
  };
}

/* Halo de un LED encendido: degradado radial, una textura por color. */
const halos = new Map();
export function haloTexture(hex = '#ff4d4d') {
  const key = String(hex).toLowerCase();
  if (halos.has(key)) return halos.get(key);
  const c = new THREE.Color(hex);
  const rgb = `${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)}`;
  const size = 128;
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const g = cv.getContext('2d');
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grd.addColorStop(0, 'rgba(255,255,255,0.95)');
  grd.addColorStop(0.18, `rgba(${rgb},0.85)`);
  grd.addColorStop(0.45, `rgba(${rgb},0.3)`);
  grd.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  halos.set(key, tex);
  return tex;
}
