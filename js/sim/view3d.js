/* ============================================================
   Simulador · vista 3D
   ------------------------------------------------------------
   La MISMA colocación de `layout.js`, en tres dimensiones: una placa
   con las piezas montadas encima y los cables tendidos como tubos.
   Los LED emiten según la corriente que los atraviesa, así que al
   cambiar una resistencia se ve el cambio de brillo en 3D.

   three.js se carga por importmap desde el CDN, igual que en
   `protoboard3d.html` (aquí no se toca nada de esa vista).
   ============================================================ */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { LED_COLORS } from './model.js';
import { netColor } from './schematic.js';

const BOARD_TOP = 0;

function disposeTree(obj) {
  obj.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (m.map) m.map.dispose();
        m.dispose();
      }
    }
  });
}

export function createView3d(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 1, 20000);
  camera.position.set(420, 520, 620);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.minDistance = 120;
  controls.maxDistance = 4000;

  /* Luces. */
  scene.add(new THREE.HemisphereLight(0xdfefff, 0x1b2a24, 1.15));
  const key = new THREE.DirectionalLight(0xffffff, 1.5);
  key.position.set(320, 700, 380);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.near = 100;
  key.shadow.camera.far = 3000;
  key.shadow.camera.left = -900;
  key.shadow.camera.right = 900;
  key.shadow.camera.top = 900;
  key.shadow.camera.bottom = -900;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x88ccff, 0.5);
  rim.position.set(-420, 260, -380);
  scene.add(rim);

  const root = new THREE.Group();
  scene.add(root);

  let boardW = 800, boardH = 600;
  let active = true;
  let needsFrame = true;
  let raf = 0;

  /* ---------- materiales ---------- */
  const mat = {
    pcb: new THREE.MeshStandardMaterial({ color: 0x0f5942, roughness: 0.82, metalness: 0.05 }),
    pcbEdge: new THREE.MeshStandardMaterial({ color: 0x0a3f30, roughness: 0.9 }),
    metal: new THREE.MeshStandardMaterial({ color: 0xc9d4dd, roughness: 0.32, metalness: 0.85 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x1b2430, roughness: 0.55, metalness: 0.25 }),
    body: new THREE.MeshStandardMaterial({ color: 0xd9c9a3, roughness: 0.72 }),
    band: new THREE.MeshStandardMaterial({ color: 0x7a4a1e, roughness: 0.7 }),
    white: new THREE.MeshStandardMaterial({ color: 0xe9eef2, roughness: 0.5 })
  };

  function cylinderBetween(len, r, material, radial = 14) {
    const g = new THREE.CylinderGeometry(r, r, len, radial);
    const m = new THREE.Mesh(g, material);
    m.rotation.z = Math.PI / 2;          /* tumbado sobre el eje X */
    m.castShadow = true;
    return m;
  }

  /* Mancha de luz para los LED: degradado radial en un canvas, mezclado
     en aditivo. Se crea una textura por LED (son pocos) y la libera
     `disposeTree` al reconstruir la escena. */
  function rgba(hex, a) {
    const n = parseInt(String(hex).replace('#', ''), 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  function glowSprite(rgb) {
    const size = 128;
    const cv = document.createElement('canvas');
    cv.width = cv.height = size;
    const ctx = cv.getContext('2d');
    const grd = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grd.addColorStop(0, 'rgba(255,255,255,0.95)');
    grd.addColorStop(0.20, rgba(rgb, 0.85));
    grd.addColorStop(0.48, rgba(rgb, 0.28));
    grd.addColorStop(1, rgba(rgb, 0));
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, size, size);

    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.Sprite(new THREE.SpriteMaterial({
      map: tex,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      opacity: 0.8
    }));
  }

  /* ---------- piezas ---------- */
  function buildComp(comp, x, z, lead, state) {
    const g = new THREE.Group();
    g.position.set(x, BOARD_TOP, z);

    switch (comp.type) {
      case 'resistor': {
        const bodyLen = 78;
        g.add(cylinderBetween(bodyLen, 13, mat.body, 18));
        const bands = [0x1a1a1a, 0x7a4a1e, 0xe03a3a, 0xd4af37];
        for (let i = 0; i < 4; i++) {
          const ring = cylinderBetween(6, 13.6, new THREE.MeshStandardMaterial({ color: bands[i], roughness: 0.6 }), 18);
          ring.position.x = -26 + i * 15 + (i === 3 ? 12 : 0);
          g.add(ring);
        }
        g.add(cylinderBetween(lead * 2, 2.2, mat.metal));
        break;
      }
      case 'vsource': {
        const box = new THREE.Mesh(new THREE.BoxGeometry(48, 64, 26), mat.dark);
        box.castShadow = true;
        box.position.y = 32;
        g.add(box);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 6, 12), mat.metal);
        cap.position.set(-11, 66, 0);
        g.add(cap);
        const cap2 = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 6, 12), mat.metal);
        cap2.position.set(11, 66, 0);
        g.add(cap2);
        g.add(cylinderBetween(lead * 2, 2.2, mat.metal));
        break;
      }
      case 'isource': {
        const c = new THREE.Mesh(new THREE.CylinderGeometry(26, 26, 26, 24), mat.dark);
        c.rotation.x = Math.PI / 2;
        c.position.y = 13;
        c.castShadow = true;
        g.add(c);
        g.add(cylinderBetween(lead * 2, 2.2, mat.metal));
        break;
      }
      case 'diode': {
        const bodyLen = 52;
        g.add(cylinderBetween(bodyLen, 11, mat.dark, 16));
        const ring = cylinderBetween(5, 11.6, mat.white, 16);
        ring.position.x = 15;
        g.add(ring);
        g.add(cylinderBetween(lead * 2, 2.2, mat.metal));
        break;
      }
      case 'led': {
        const col = LED_COLORS[comp.color] || LED_COLORS.red;
        const glow = state && state.result && state.result.ok && state.result.leds
          ? Math.min(1, (state.result.leds.get(comp.id) || { glow: 0 }).glow) : 0;

        const base = new THREE.Mesh(new THREE.CylinderGeometry(13, 13, 14, 20), mat.dark);
        base.rotation.x = Math.PI / 2;
        base.position.y = 7;
        base.castShadow = true;
        g.add(base);

        const dome = new THREE.Mesh(
          new THREE.SphereGeometry(14, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2),
          new THREE.MeshPhysicalMaterial({
            color: new THREE.Color(col.rgb),
            emissive: new THREE.Color(col.rgb),
            emissiveIntensity: 0.12 + glow * 2.2,
            roughness: 0.12,
            metalness: 0.0,
            clearcoat: 1,
            clearcoatRoughness: 0.08,
            transparent: true,
            opacity: 0.94
          })
        );
        dome.position.set(0, 14, 0);
        g.add(dome);

        /* Halo: un «sprite» con degradado radial y mezcla aditiva. Sin
           postproceso (bloom) el material emisivo se ve plano; esto es lo
           que hace que el LED parezca encendido desde cualquier ángulo. */
        if (glow > 0.04) {
          const sp = glowSprite(col.rgb);
          sp.position.set(0, 15, 0);
          const k = 58 + glow * 62;
          sp.scale.set(k, k, 1);
          sp.material.opacity = 0.45 + glow * 0.45;
          g.add(sp);
        }

        if (glow > 0.05) {
          const light = new THREE.PointLight(new THREE.Color(col.rgb), 0.6 + glow * 2.2, 260, 2);
          light.position.set(0, 24, 0);
          g.add(light);
        }
        g.add(cylinderBetween(lead * 2, 2.2, mat.metal));
        break;
      }
      case 'switch': {
        const base = new THREE.Mesh(new THREE.BoxGeometry(60, 12, 22), mat.dark);
        base.position.y = 6;
        base.castShadow = true;
        g.add(base);
        const lever = new THREE.Mesh(new THREE.BoxGeometry(34, 6, 8), mat.metal);
        lever.position.set(comp.closed ? 0 : -6, 16, 0);
        lever.rotation.z = comp.closed ? 0 : 0.35;
        lever.castShadow = true;
        g.add(lever);
        g.add(cylinderBetween(lead * 2, 2.2, mat.metal));
        break;
      }
      case 'ground': {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 26, 12), mat.metal);
        post.position.set(0, 13, 0);
        g.add(post);
        for (let i = 0; i < 3; i++) {
          const bar = new THREE.Mesh(new THREE.BoxGeometry(30 - i * 9, 3, 3), mat.metal);
          bar.position.set(0, 2 + i * 5, 0);
          g.add(bar);
        }
        break;
      }
      default:
        break;
    }
    return g;
  }

  /* ---------- construcción ---------- */
  function build(lay, state) {
    /* Limpieza de la escena anterior. */
    while (root.children.length) {
      const c = root.children.pop();
      disposeTree(c);
    }

    boardW = lay.W;
    boardH = lay.H;

    const board = new THREE.Mesh(new THREE.BoxGeometry(lay.W + 40, 10, lay.H + 40), mat.pcb);
    board.position.set(lay.W / 2, -5, lay.H / 2);
    board.receiveShadow = true;
    root.add(board);

    const edge = new THREE.Mesh(new THREE.BoxGeometry(lay.W + 44, 4, lay.H + 44), mat.pcbEdge);
    edge.position.set(lay.W / 2, -11, lay.H / 2);
    root.add(edge);

    /* Cables: tubos siguiendo la misma ruta que en 2D. */
    for (const r of lay.routes) {
      if (r.points.length < 2) continue;
      const pts = r.points.map(p => new THREE.Vector3(p.x, 4.5, p.y));
      if (pts.length === 2) {
        /* Un tramo recto no necesita curva: un tubo recto es más limpio. */
        const mid = new THREE.Vector3().addVectors(pts[0], pts[1]).multiplyScalar(0.5);
        const len = pts[0].distanceTo(pts[1]);
        const tube = new THREE.Mesh(
          new THREE.CylinderGeometry(2.1, 2.1, len, 8),
          new THREE.MeshStandardMaterial({
            color: new THREE.Color(netColorColor(r, state)), roughness: 0.45, metalness: 0.2
          })
        );
        tube.position.copy(mid);
        const dir = new THREE.Vector3().subVectors(pts[1], pts[0]).normalize();
        tube.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
        tube.castShadow = true;
        root.add(tube);
      } else {
        const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.02);
        const tube = new THREE.Mesh(
          new THREE.TubeGeometry(curve, Math.max(12, pts.length * 8), 2.1, 8, false),
          new THREE.MeshStandardMaterial({
            color: new THREE.Color(netColorColor(r, state)), roughness: 0.45, metalness: 0.2
          })
        );
        tube.castShadow = true;
        root.add(tube);
      }
    }

    for (const it of lay.items) {
      root.add(buildComp(it.comp, it.x, it.y, lay.lead, state));
    }

    needsFrame = true;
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

  function frame() {
    const cx = boardW / 2, cz = boardH / 2;
    const span = Math.max(boardW, boardH);
    const corners = [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(boardW, 0, 0),
      new THREE.Vector3(0, 0, boardH),
      new THREE.Vector3(boardW, 0, boardH)
    ];

    controls.target.set(cx, 0, cz);
    let dist = span * 0.72 + 190;

    for (let k = 0; k < 8; k++) {
      camera.position.copy(VIEW_DIR).multiplyScalar(dist).add(controls.target);
      camera.near = Math.max(1, dist / 400);
      camera.far = dist * 12;
      camera.updateProjectionMatrix();
      camera.lookAt(controls.target);
      camera.updateMatrixWorld();

      let worst = 0;
      for (const c of corners) {
        const p = c.clone().project(camera);
        worst = Math.max(worst, Math.abs(p.x), Math.abs(p.y));
      }
      if (Math.abs(worst - FIT_TO) < 0.02) break;
      dist *= Math.max(0.8, Math.min(1.5, worst / FIT_TO));
    }

    controls.update();
  }

  function resize() {
    const w = canvas.clientWidth || 640;
    const h = canvas.clientHeight || 420;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function loop() {
    raf = requestAnimationFrame(loop);
    if (!active) return;
    if (needsFrame) { frame(); needsFrame = false; }
    controls.update();
    renderer.render(scene, camera);
  }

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
    setActive(on) { active = on; if (on) { resize(); needsFrame = true; } },
    reset() { needsFrame = true; },
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      while (root.children.length) {
        const c = root.children.pop();
        disposeTree(c);
      }
      renderer.dispose();
    }
  };
}
