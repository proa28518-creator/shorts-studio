import * as THREE from 'three';
import { boxUVs, canvasTexture, paint, planeUVs } from '../../engine/paint';
import { pbrMaterial } from '../../engine/pbrAssets';
import { rng } from '../../engine/util';

const R = rng(1974);
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export const HIGHWAY_ORIGIN = V(0, 0, 0);
export const PORCH_ORIGIN = V(40, 0, 0);
export const DINER_ORIGIN = V(-40, 0, 0);

export const SUN_DIR = V(0.55, 0.72, 0.42).normalize();
export const MOON_DIR = V(0.35, 0.55, -0.76).normalize();
export const MOON_SKY = V(-0.28, 0.34, -0.90).normalize();

function mesh(
  g: THREE.BufferGeometry,
  m: THREE.Material | THREE.Material[],
  parent: THREE.Object3D,
  x = 0,
  y = 0,
  z = 0,
  shadow = true,
) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = shadow;
  o.receiveShadow = true;
  parent.add(o);
  return o;
}

function box(
  w: number,
  h: number,
  d: number,
  m: THREE.Material | THREE.Material[],
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  shadow = true,
) {
  const g = new THREE.BoxGeometry(w, h, d);
  boxUVs(g, w, h, d, R);
  return mesh(g, m, parent, x, y, z, shadow);
}

/** Dedicated sign box with standard 0..1 UVs so in-world text & graphics are 100% uncropped & legible */
function signBox(
  w: number,
  h: number,
  d: number,
  tex: THREE.CanvasTexture,
  frameMat: THREE.Material,
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  emissive = 0.14,
) {
  const g = new THREE.BoxGeometry(w, h, d);
  const faceMat = new THREE.MeshStandardMaterial({
    map: tex,
    emissiveMap: tex,
    emissive: '#ffffff',
    emissiveIntensity: emissive,
    roughness: 0.6,
  });
  return mesh(g, [frameMat, frameMat, frameMat, frameMat, faceMat, frameMat], parent, x, y, z, false);
}

function signTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  return canvasTexture(w, h, draw);
}

/** Procedural smooth matte highway asphalt with white shoulder lines, tar cracks, and double yellow center line */

/** Procedural textured material with >= 7% luminance value variation (Point 7: zero flat solid surfaces!) */
function grainMat(
  hex: string,
  opts: { roughness?: number; metalness?: number; variation?: number; mode?: 'noise' | 'wood' | 'weave'; transparent?: boolean; opacity?: number } = {},
): THREE.MeshStandardMaterial {
  const { roughness = 0.72, metalness = 0.04, variation = 0.09, mode = 'noise', transparent = false, opacity = 1 } = opts;
  const base = new THREE.Color(hex);
  const r0 = Math.round(base.r * 255);
  const g0 = Math.round(base.g * 255);
  const b0 = Math.round(base.b * 255);
  const tex = canvasTexture(96, 96, (c) => {
    c.fillStyle = hex;
    c.fillRect(0, 0, 96, 96);
    for (let y = 0; y < 96; y += 3) {
      for (let x = 0; x < 96; x += 3) {
        const h = Math.sin(x * 12.9898 + y * 78.233 + r0) * 43758.5453;
        const n = (h - Math.floor(h)) * 2 - 1; // -1..1
        const streak = mode === 'wood' ? Math.sin(y * 0.35 + x * 0.05) * 0.7 : mode === 'weave' ? (((x + y) % 6 === 0) ? 0.65 : -0.45) : 0;
        const delta = Math.round((n * 0.7 + streak * 0.5) * variation * 255);
        const rr = Math.max(0, Math.min(255, r0 + delta));
        const gg = Math.max(0, Math.min(255, g0 + delta));
        const bb = Math.max(0, Math.min(255, b0 + delta));
        c.fillStyle = `rgb(${rr},${gg},${bb})`;
        c.fillRect(x, y, 3, 3);
      }
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return new THREE.MeshStandardMaterial({ map: tex, roughness, metalness, transparent, opacity });
}

function makeAsphaltMaterial(): THREE.MeshStandardMaterial {
  const tex = signTex(512, 512, (c) => {
    c.fillStyle = '#3d3f46';
    c.fillRect(0, 0, 512, 512);
    // Fine aggregate grain
    const rr = rng(88);
    for (let i = 0; i < 6500; i++) {
      const x = rr() * 512;
      const y = rr() * 512;
      const v = 48 + Math.floor(rr() * 34);
      c.fillStyle = `rgb(${v},${v + 1},${v + 4})`;
      c.fillRect(x, y, 2, 2);
    }
    // Subtle dark tire wear tracks in both lanes
    c.fillStyle = 'rgba(22,24,28,0.18)';
    c.fillRect(92, 0, 56, 512);
    c.fillRect(168, 0, 44, 512);
    c.fillRect(300, 0, 44, 512);
    c.fillRect(364, 0, 56, 512);
    // Gravel sandy shoulder strips at outer edges
    c.fillStyle = '#b48a5c';
    c.fillRect(0, 0, 22, 512);
    c.fillRect(490, 0, 22, 512);
    // Crisp white edge lines
    c.fillStyle = '#ede8da';
    c.fillRect(34, 0, 12, 512);
    c.fillRect(466, 0, 12, 512);
    // Classic Texas highway yellow dashed center stripe
    c.fillStyle = '#f2be38';
    c.fillRect(247, 36, 18, 220);
    c.fillRect(247, 316, 18, 160);
    // Subtle weathered tar seam
    c.strokeStyle = 'rgba(20,20,24,0.45)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(130, 0);
    c.bezierCurveTo(148, 160, 118, 320, 138, 512);
    c.stroke();
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 24);
  tex.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.88, metalness: 0.04 });
}

/** Layered red-rock Texas sandstone strata texture for canyon mesas */
function makeMesaMaterial(): THREE.MeshStandardMaterial {
  const tex = signTex(512, 256, (c) => {
    const bands: [number, number, string][] = [
      [0, 32, '#c87344'],
      [32, 24, '#a65030'],
      [56, 40, '#d88c54'],
      [96, 22, '#8e4028'],
      [118, 36, '#c46c3e'],
      [154, 28, '#e09b62'],
      [182, 34, '#9b482c'],
      [216, 40, '#b8633b'],
    ];
    for (const [y, h, col] of bands) {
      c.fillStyle = col;
      c.fillRect(0, y, 512, h);
    }
    const rr = rng(404);
    for (let i = 0; i < 140; i++) {
      c.fillStyle = rr() > 0.5 ? 'rgba(60,24,14,0.16)' : 'rgba(255,220,175,0.14)';
      c.fillRect(rr() * 512, rr() * 256, 24 + rr() * 68, 3 + rr() * 5);
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.88 });
}

/** Painted horizontal clapboard wood siding for the Texas Ranch house */
function makeClapboardMaterial(): THREE.MeshStandardMaterial {
  const tex = signTex(512, 512, (c) => {
    c.fillStyle = '#efe3c8';
    c.fillRect(0, 0, 512, 512);
    const rr = rng(221);
    for (let y = 0; y < 512; y += 28) {
      const shade = Math.floor((rr() - 0.5) * 18);
      c.fillStyle = `rgb(${236 + shade},${222 + shade},${194 + shade})`;
      c.fillRect(0, y, 512, 26);
      // Crisp horizontal wood grain streaks for real tactile texture
      for (let g = 0; g < 4; g++) {
        c.fillStyle = `rgba(110,78,48,${0.10 + rr() * 0.12})`;
        c.fillRect(0, y + 4 + g * 5, 512, 1.5);
      }
      // Deep plank lap shadow + bright top lip
      c.fillStyle = 'rgba(46,28,16,0.68)';
      c.fillRect(0, y + 24, 512, 4);
      c.fillStyle = 'rgba(255,252,244,0.52)';
      c.fillRect(0, y, 512, 2);
      // Vertical board seam + nails
      const jx = Math.floor(rr() * 440) + 36;
      c.fillStyle = 'rgba(54,34,20,0.55)';
      c.fillRect(jx, y, 2, 26);
      c.fillStyle = 'rgba(42,26,14,0.65)';
      c.fillRect(jx - 6, y + 8, 3, 3);
      c.fillRect(jx + 6, y + 16, 3, 3);
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3.5, 2.4);
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.78 });
}

/** Retro mint & cream subway tile backsplash for the Abilene Cafeteria */
function makeSubwayTileMaterial(): THREE.MeshStandardMaterial {
  return pbrMaterial('plaster_tile', { repeat: [5, 3], roughness: 0.42, normalScale: 1.05, envMapIntensity: 1.05 });
}
function _legacySubwayTileMaterial(): THREE.MeshStandardMaterial {
  const tex = signTex(512, 512, (c) => {
    c.fillStyle = '#7e8e82';
    c.fillRect(0, 0, 512, 512);
    for (let row = 0; row < 16; row++) {
      const off = (row % 2) * 32;
      for (let col = -1; col < 9; col++) {
        c.fillStyle = row % 4 === 0 ? '#a8c6b2' : '#e4e2cf';
        c.fillRect(col * 64 + off + 2, row * 32 + 2, 60, 28);
      }
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1.4);
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42, metalness: 0.05 });
}

/** Build a sculpted 1958 Buick Sedan with sloped hood, tailfins, real roof cabin & pillars, glass windshield, dashboard, steering wheel, and whitewall tires */
function buildSculpted1958Buick(
  parent: THREE.Object3D,
  chromeMat: THREE.Material,
  darkMetal: THREE.Material,
  interiorMat: THREE.Material,
): { car: THREE.Group; wheels: THREE.Object3D[] } {
  const car = new THREE.Group();
  parent.add(car);

  const buickTeal = pbrMaterial('metal_paint', { repeat: [2, 2], tint: '#42d8d0', roughness: 0.14, metalness: 0.68, clearcoat: 1.0, clearcoatRoughness: 0.05, normalScale: 0.35, envMapIntensity: 2.35 });
  const buickDarkTeal = pbrMaterial('metal_paint', { repeat: [2, 2], tint: '#1f9894', roughness: 0.18, metalness: 0.62, clearcoat: 1.0, clearcoatRoughness: 0.07, normalScale: 0.35, envMapIntensity: 2.15 });
  const buickCream = grainMat('#f6eedb', { roughness: 0.32, metalness: 0.14, variation: 0.07 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#c8e8f2',
    roughness: 0.08,
    metalness: 0.25,
    transparent: true,
    opacity: 0.10,
  });
  const tailRedMat = new THREE.MeshStandardMaterial({
    color: '#d82824',
    emissive: '#ff3428',
    emissiveIntensity: 0.55,
    roughness: 0.2,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: '#fff8d4',
    emissive: '#ffe088',
    emissiveIntensity: 0.8,
    roughness: 0.15,
  });
  const amberMat = new THREE.MeshStandardMaterial({
    color: '#f29c24',
    emissive: '#ff9c24',
    emissiveIntensity: 0.4,
    roughness: 0.25,
  });
  const leatherMat = pbrMaterial('fabric_weave', { repeat: [3, 3], tint: '#8e5a44', roughness: 0.84, normalScale: 0.95 });
  const dashMat = grainMat('#26383a', { roughness: 0.5, variation: 0.08 });

  // 1. Sculpted side body profile using ExtrudeGeometry (runs along X via rotation, length along Z from -2.6 to +2.6)
  // Draw side profile in 2D: x = Z (-2.6 rear to +2.6 front), y = height (0.34 to 1.24)
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-2.55, 0.36);
  bodyShape.lineTo(2.55, 0.36);
  bodyShape.lineTo(2.62, 0.74);
  bodyShape.quadraticCurveTo(2.58, 1.04, 2.22, 1.08); // rounded front nose
  bodyShape.lineTo(1.12, 1.12); // long flat 1958 hood
  bodyShape.lineTo(0.88, 1.04); // slight dip at cabin beltline
  bodyShape.lineTo(-1.28, 1.04); // cabin beltline
  bodyShape.lineTo(-1.72, 1.18); // rising 1958 tailfin sweep
  bodyShape.lineTo(-2.58, 1.24); // sharp iconic tailfin tip
  bodyShape.lineTo(-2.62, 0.64);
  bodyShape.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 2.04,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 3,
  });
  // Rotate so 2D X -> +Z (front), 2D Y -> +Y (up), Extrude depth -> centered on X
  bodyGeo.translate(0, 0, -1.02);
  bodyGeo.rotateY(-Math.PI / 2);
  mesh(bodyGeo, buickTeal, car, 0, 0, 0);

  // Recessed interior cabin tub (so doors have thickness and characters sit inside)
  box(1.86, 0.52, 2.1, interiorMat, car, 0, 0.84, -0.18, false);
  // Front & rear tufted leather bench seats
  box(1.76, 0.24, 0.58, leatherMat, car, 0, 0.68, 0.28, false);
  box(1.76, 0.54, 0.2, leatherMat, car, 0, 0.96, -0.02, false);
  box(1.76, 0.24, 0.58, leatherMat, car, 0, 0.68, -0.78, false);
  box(1.76, 0.54, 0.2, leatherMat, car, 0, 0.96, -1.08, false);

  // Dashboard + steering column + steering wheel (on left/driver side x = -0.44)
  box(1.84, 0.22, 0.34, dashMat, car, 0, 1.06, 0.88, false);
  box(0.55, 0.12, 0.04, chromeMat, car, -0.44, 1.08, 0.7, false);
  const steerWheel = mesh(new THREE.TorusGeometry(0.18, 0.024, 8, 20), buickCream, car, -0.44, 1.16, 0.62, false);
  steerWheel.rotation.x = 0.45;
  mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 12), chromeMat, car, -0.44, 1.16, 0.62, false).rotation.x = Math.PI / 2 + 0.45;

  // Classic 1958 Buick sweeping cream side-trim spear + chrome strip on both flanks
  for (const sx of [-1.09, 1.09]) {
    box(0.05, 0.16, 4.75, buickCream, car, sx, 0.82, 0.0, false);
    box(0.06, 0.04, 4.82, chromeMat, car, sx * 1.01, 0.92, 0.0, false);
    box(0.06, 0.04, 4.82, chromeMat, car, sx * 1.01, 0.72, 0.0, false);
    // Chrome door handles & vertical door seam
    box(0.06, 0.05, 0.24, chromeMat, car, sx * 1.02, 0.96, 0.12, false);
    box(0.06, 0.05, 0.24, chromeMat, car, sx * 1.02, 0.96, -0.72, false);
    box(0.03, 0.58, 0.025, buickDarkTeal, car, sx * 1.01, 0.74, -0.22, false);
    // Chrome side mirrors on front fenders
    mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.14, 8), chromeMat, car, sx * 1.02, 1.14, 0.86);
    mesh(new THREE.SphereGeometry(0.08, 10, 8), chromeMat, car, sx * 1.08, 1.22, 0.86).scale.set(0.7, 0.7, 1.1);
    // Dark wheel-well arches
    for (const wz of [1.46, -1.46]) {
      mesh(new THREE.CylinderGeometry(0.47, 0.47, 0.14, 16, 1, false, 0, Math.PI), darkMetal, car, sx * 0.96, 0.42, wz, false).rotation.z =
        Math.PI / 2;
    }
  }

  // 2. Sculpted 1958 Cream Hardtop Roof + Slanted A-Pillars & C-Pillars + Clear Tinted Windshield!
  const roof = box(1.88, 0.12, 2.08, buickCream, car, 0, 1.98, -0.22);
  roof.castShadow = true;
  // Subtle rounded roof crown cap
  const roofCap = box(1.74, 0.06, 1.92, buickCream, car, 0, 2.05, -0.22, false);
  roofCap.receiveShadow = true;

  // Slanted front A-pillars & rear C-pillars
  for (const sx of [-0.92, 0.92]) {
    const aPillar = box(0.07, 0.96, 0.08, chromeMat, car, sx, 1.52, 0.96);
    aPillar.rotation.x = -0.34;
    const cPillar = box(0.09, 0.98, 0.18, buickCream, car, sx, 1.52, -1.38);
    cPillar.rotation.x = 0.38;
  }
  // Top chrome windshield header & side drip rails
  box(1.9, 0.07, 0.07, chromeMat, car, 0, 1.96, 0.81, false);
  box(1.9, 0.07, 0.07, chromeMat, car, 0, 1.96, -1.25, false);

  // Slanted semi-transparent windshield glass & rear glass (open side windows so characters stay super readable!)
  const windshield = mesh(new THREE.PlaneGeometry(1.8, 0.9), glassMat, car, 0, 1.52, 0.96, false);
  windshield.rotation.x = -0.34;
  const rearGlass = mesh(new THREE.PlaneGeometry(1.76, 0.9), glassMat, car, 0, 1.52, -1.38, false);
  rearGlass.rotation.x = 0.38;
  rearGlass.rotation.y = Math.PI;

  // 3. Sculpted 1958 Chrome Grille, Hood Ornament, Quad Headlights, Wrap-Around Bumpers, Tailfin Taillights & License Plate
  box(2.26, 0.24, 0.28, chromeMat, car, 0, 0.44, 2.66);
  box(2.26, 0.24, 0.28, chromeMat, car, 0, 0.44, -2.66);
  // Chrome bumper overriders (bullets)
  for (const bx of [-0.62, 0.62]) {
    mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.32, 10), chromeMat, car, bx, 0.5, 2.74);
    mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.32, 10), chromeMat, car, bx, 0.5, -2.74);
  }
  // Wide recessed chrome grille with vertical teeth
  box(1.64, 0.3, 0.14, darkMetal, car, 0, 0.72, 2.58, false);
  for (let gx = -0.72; gx <= 0.72; gx += 0.12) {
    box(0.035, 0.26, 0.16, chromeMat, car, gx, 0.72, 2.6, false);
  }
  // Buick hood ornament & chrome nose ridge
  box(0.08, 0.04, 1.25, chromeMat, car, 0, 1.15, 1.72, false);
  mesh(new THREE.ConeGeometry(0.06, 0.24, 8), chromeMat, car, 0, 1.2, 2.34, false).rotation.x = Math.PI / 2;

  // Quad 1958 Headlights with chrome bezels + amber signals
  for (const hx of [-0.94, -0.7, 0.7, 0.94]) {
    mesh(new THREE.CylinderGeometry(0.115, 0.125, 0.14, 14), chromeMat, car, hx, 0.84, 2.56).rotation.x = Math.PI / 2;
    mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.16, 12), headMat, car, hx, 0.84, 2.57, false).rotation.x = Math.PI / 2;
  }
  for (const ax of [-0.88, 0.88]) {
    box(0.24, 0.08, 0.08, amberMat, car, ax, 0.6, 2.62, false);
  }

  // Glowing red tailfin taillights + rear TEXAS 1974 license plate + twin exhausts
  for (const tx of [-0.96, 0.96]) {
    mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.22, 12), chromeMat, car, tx, 1.06, -2.56).rotation.x = Math.PI / 2;
    mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.24, 12), tailRedMat, car, tx, 1.06, -2.58, false).rotation.x = Math.PI / 2;
    mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.26, 10), chromeMat, car, tx * 0.6, 0.3, -2.66).rotation.x = Math.PI / 2;
  }
  const plateTex = signTex(256, 128, (c) => {
    c.fillStyle = '#f4eed8';
    c.fillRect(0, 0, 256, 128);
    c.strokeStyle = '#1f4478';
    c.lineWidth = 8;
    c.strokeRect(6, 6, 244, 116);
    c.fillStyle = '#c43228';
    c.font = '900 28px Inter, sans-serif';
    c.textAlign = 'center';
    c.fillText('TEXAS • 74', 128, 42);
    c.fillStyle = '#1c2b48';
    c.font = '900 54px Inter, sans-serif';
    c.fillText('ABL-58', 128, 102);
  });
  signBox(0.54, 0.27, 0.04, plateTex, darkMetal, car, 0, 0.64, -2.64, 0.05);

  // 4. Multi-part 3D Whitewall Tires & Recessed Chrome Hubcaps
  const wheels: THREE.Object3D[] = [];
  const tireMat = new THREE.MeshStandardMaterial({ color: '#1b1c22', roughness: 0.88 });
  const whitewallMat = new THREE.MeshStandardMaterial({ color: '#f2eee2', roughness: 0.55 });
  for (const [wx, wz] of [
    [-1.08, 1.46],
    [1.08, 1.46],
    [-1.08, -1.46],
    [1.08, -1.46],
  ]) {
    const wg = new THREE.Group();
    wg.position.set(wx, 0.4, wz);
    car.add(wg);
    const tire = mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.26, 20), tireMat, wg, 0, 0, 0);
    tire.rotation.z = Math.PI / 2;
    const tread = mesh(new THREE.TorusGeometry(0.37, 0.09, 10, 20), tireMat, wg, 0, 0, 0, false);
    tread.rotation.y = Math.PI / 2;
    const sideSign = wx > 0 ? 1 : -1;
    const ww = mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.03, 18), whitewallMat, wg, sideSign * 0.13, 0, 0, false);
    ww.rotation.z = Math.PI / 2;
    const hub = mesh(new THREE.CylinderGeometry(0.21, 0.23, 0.06, 16), chromeMat, wg, sideSign * 0.145, 0, 0, false);
    hub.rotation.z = Math.PI / 2;
    const cap = mesh(new THREE.SphereGeometry(0.08, 10, 8), chromeMat, wg, sideSign * 0.17, 0, 0, false);
    cap.scale.set(0.55, 1, 1);
    wheels.push(wg);
  }

  return { car, wheels };
}

/** Add a clustered stylized desert tree / scrub bush matching the 28 references' rich foliage */
function addDesertTree(parent: THREE.Object3D, x: number, y: number, z: number, scale: number, trunkMat: THREE.Material) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);
  parent.add(g);
  const leafA = grainMat('#4f7f42', { roughness: 0.78, variation: 0.1 });
  const leafB = grainMat('#6b9a4e', { roughness: 0.75, variation: 0.1 });
  mesh(new THREE.CylinderGeometry(0.14, 0.24, 1.9, 8), trunkMat, g, 0, 0.95, 0);
  mesh(new THREE.CylinderGeometry(0.08, 0.12, 1.1, 7), trunkMat, g, 0.32, 1.65, 0).rotation.z = -0.55;
  mesh(new THREE.CylinderGeometry(0.08, 0.12, 1.0, 7), trunkMat, g, -0.28, 1.55, 0.15).rotation.z = 0.5;
  for (const [lx, ly, lz, r, mat] of [
    [0, 2.35, 0, 0.85, leafA],
    [0.65, 2.05, 0.15, 0.65, leafB],
    [-0.58, 2.0, -0.1, 0.68, leafB],
    [0.18, 2.55, -0.35, 0.62, leafA],
    [-0.22, 2.45, 0.4, 0.58, leafB],
  ] as [number, number, number, number, THREE.Material][]) {
    const puff = mesh(new THREE.DodecahedronGeometry(r, 1), mat, g, lx, ly, lz);
    puff.scale.set(1.15, 0.82, 1.05);
  }
}

export interface World {
  car: THREE.Group;
  wheels: THREE.Object3D[];
  fanBlades: THREE.Group;
  clockHour: THREE.Object3D;
  clockMin: THREE.Object3D;
  steamPuffs: THREE.Mesh[];
  dustMotes: THREE.Mesh[];
  porchLampLight: THREE.PointLight;
  porchLampGlass: THREE.MeshStandardMaterial;
  windowGlass: THREE.MeshStandardMaterial;
  dinerLight: THREE.PointLight;
  articleBoard: THREE.Group;
  buickBlueprint: THREE.Group;
}

export function buildWorld(scene: THREE.Scene): World {
  const root = new THREE.Group();
  scene.add(root);

  const sandMat = paint('plaster', { base: '#d9a466', seed: 11, grime: 0.14, scale: 0.4 });
  const roadMat = makeAsphaltMaterial();
  const mesaMat = makeMesaMaterial();
  const woodPorch = paint('wood', { base: '#8e5a36', seed: 14, grime: 0.18 });
  const woodDark = paint('wood', { base: '#4e311e', seed: 15, grime: 0.1 });
  const houseSiding = makeClapboardMaterial();
  const roofTiles = paint('tiles', { base: '#9e4e36', seed: 17, grime: 0.1, rotate: true });
  const cactusMat = grainMat('#478646', { roughness: 0.72, variation: 0.1, mode: 'wood' });
  const scrubMat = grainMat('#7a8a46', { roughness: 0.85, variation: 0.11 });
  const rockMat = grainMat('#b66c44', { roughness: 0.9, variation: 0.12 });
  const chromeMat = new THREE.MeshPhysicalMaterial({ color: '#eef4fa', metalness: 0.95, roughness: 0.08, clearcoat: 1.0, envMapIntensity: 1.9 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: '#272932', metalness: 0.5, roughness: 0.42 });
  const buickCream = grainMat('#f4ecd8', { roughness: 0.42, variation: 0.07 });
  const interiorMat = grainMat('#4e3226', { roughness: 0.82, variation: 0.1, mode: 'wood' });
  const shutterMat = grainMat('#2f6a64', { roughness: 0.65, variation: 0.09, mode: 'wood' });
  const terraMat = grainMat('#ba5a36', { roughness: 0.8, variation: 0.11 });

  // GLOBAL DESERT FLOOR
  const groundG = new THREE.PlaneGeometry(360, 360);
  planeUVs(groundG, 360, 360);
  groundG.rotateX(-Math.PI / 2);
  mesh(groundG, sandMat, root, 20, 0, 0, false);

  // =========================================================================
  // STAGE 1: TEXAS DESERT HIGHWAY (x = 0)
  // =========================================================================
  const hwy = new THREE.Group();
  hwy.position.copy(HIGHWAY_ORIGIN);
  root.add(hwy);

  // Smooth matte asphalt highway with painted white edge stripes & yellow center dash
  const roadG = new THREE.PlaneGeometry(8.2, 220);
  roadG.rotateX(-Math.PI / 2);
  mesh(roadG, roadMat, hwy, 0, 0.02, -30, false);

  // Highway Sign: ABILENE 85 KM (framed cleanly on right shoulder!)
  const roadSignGroup = new THREE.Group();
  roadSignGroup.position.set(2.15, 0, -3.8);
  roadSignGroup.rotation.y = -0.28;
  hwy.add(roadSignGroup);
  box(0.14, 2.8, 0.14, woodDark, roadSignGroup, -0.78, 1.4, 0);
  box(0.14, 2.8, 0.14, woodDark, roadSignGroup, 0.78, 1.4, 0);
  const abileneSignTex = signTex(512, 256, (c) => {
    c.fillStyle = '#1c6b45';
    c.fillRect(0, 0, 512, 256);
    c.strokeStyle = '#f6f2e8';
    c.lineWidth = 14;
    c.strokeRect(14, 14, 484, 228);
    c.fillStyle = '#ffffff';
    c.font = '900 78px Inter, sans-serif';
    c.textAlign = 'center';
    c.fillText('ABILENE', 256, 118);
    c.fillStyle = '#ffd65a';
    c.font = '900 62px Inter, sans-serif';
    c.fillText('85 KM  →', 256, 202);
  });
  signBox(2.2, 1.1, 0.12, abileneSignTex, woodDark, roadSignGroup, 0, 2.35, 0.06, 0.12);

  // Wooden roadside ranch fence along left shoulder
  for (let z = -48; z <= 22; z += 4.5) {
    box(0.12, 1.15, 0.12, woodDark, hwy, -4.6, 0.57, z);
  }
  box(0.06, 0.08, 70, woodPorch, hwy, -4.6, 0.96, -13, false);
  box(0.06, 0.08, 70, woodPorch, hwy, -4.6, 0.56, -13, false);

  // Utility poles with crossbars, ceramic insulators & real drooping catenary power lines!
  const poleZs = [-56, -42, -28, -14, 0, 14];
  const wireMat = new THREE.MeshBasicMaterial({ color: '#1e1d24' });
  for (let i = 0; i < poleZs.length; i++) {
    const z = poleZs[i];
    box(0.2, 6.2, 0.2, woodDark, hwy, -5.5, 3.1, z);
    box(1.75, 0.14, 0.14, woodDark, hwy, -5.5, 5.55, z);
    for (const ox of [-0.72, 0.72]) {
      mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.14, 8), buickCream, hwy, -5.5 + ox, 5.68, z, false);
      if (i + 1 < poleZs.length) {
        const zNext = poleZs[i + 1];
        const curve = new THREE.QuadraticBezierCurve3(
          V(-5.5 + ox, 5.7, z),
          V(-5.5 + ox, 4.95, (z + zNext) / 2),
          V(-5.5 + ox, 5.7, zNext),
        );
        mesh(new THREE.TubeGeometry(curve, 12, 0.022, 5, false), wireMat, hwy, 0, 0, 0, false);
      }
    }
  }

  // Saguaro cacti, desert rocks & scrub bushes along both sides of the highway
  const cactusSpots: [number, number, number][] = [
    [-6.6, -7, 1.15],
    [-9.5, -18, 1.4],
    [6.6, -12, 1.25],
    [7.8, 2.2, 1.0],
    [-7.2, 5.5, 0.95],
    [11.5, -24, 1.5],
    [-13.5, -26, 1.3],
    [15.5, -7, 1.2],
  ];
  for (const [cx, cz, sc] of cactusSpots) {
    const cg = new THREE.Group();
    cg.position.set(cx, 0, cz);
    cg.scale.setScalar(sc);
    hwy.add(cg);
    mesh(new THREE.CylinderGeometry(0.22, 0.26, 2.5, 10), cactusMat, cg, 0, 1.25, 0);
    mesh(new THREE.SphereGeometry(0.22, 10, 8), cactusMat, cg, 0, 2.5, 0);
    mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.95, 8), cactusMat, cg, 0.44, 1.58, 0).rotation.z = -0.25;
    mesh(new THREE.SphereGeometry(0.15, 8, 6), cactusMat, cg, 0.56, 2.02, 0);
    mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.8, 8), cactusMat, cg, -0.4, 1.28, 0).rotation.z = 0.28;
    mesh(new THREE.SphereGeometry(0.14, 8, 6), cactusMat, cg, -0.5, 1.65, 0);
  }
  for (const [bx, bz, s] of [
    [-5.8, -3, 0.65],
    [5.2, -3.5, 0.72],
    [6.1, -18, 0.9],
    [-6.4, -14, 0.8],
    [5.6, 4.2, 0.6],
    [-8.2, -22, 1.1],
    [9.4, -15, 1.0],
  ]) {
    const bush = mesh(new THREE.DodecahedronGeometry(s * 0.55, 1), scrubMat, hwy, bx, s * 0.3, bz);
    bush.scale.set(1.3, 0.75, 1.2);
    const rock = mesh(new THREE.DodecahedronGeometry(s * 0.42, 0), rockMat, hwy, bx + 0.7, s * 0.2, bz + 0.4);
    rock.scale.set(1.2, 0.65, 1.1);
  }

  // Multi-tiered red-rock Texas canyon mesas with sedimentary strata
  for (const [mx, mz, sx, sy, sz] of [
    [-30, -56, 24, 10, 14],
    [28, -64, 30, 12, 15],
    [0, -82, 38, 15, 16],
    [74, -60, 28, 11, 14],
    [15, -46, 16, 6.5, 11],
  ]) {
    // Base talus skirt
    const base = mesh(new THREE.CylinderGeometry(sx * 0.8, sx * 1.15, sy * 0.52, 9), mesaMat, root, mx, sy * 0.24, mz, false);
    base.scale.set(1, 1, sz / sx);
    // Upper cliff cap
    const top = mesh(new THREE.CylinderGeometry(sx * 0.56, sx * 0.74, sy * 0.62, 9), mesaMat, root, mx, sy * 0.72, mz, false);
    top.scale.set(1, 1, sz / sx);
  }

  // RICKS-QUALITY HIGHWAY REALISM: concrete roadside barriers, expansion joints, oncoming glossy crimson sedan & brick town skyline
  const concreteMat = pbrMaterial('plaster_tile', { repeat: [6, 1], tint: '#cfc8bc', roughness: 0.84, metalness: 0.02, normalScale: 0.75 });
  const seamMat = new THREE.MeshStandardMaterial({ color: '#2b2a2d', roughness: 0.92 });
  for (const bx of [-4.25, 4.25]) {
    box(0.32, 0.72, 130, concreteMat, hwy, bx, 0.36, -28);
    box(0.36, 0.12, 130, new THREE.MeshStandardMaterial({ color: '#e6c84c', roughness: 0.6 }), hwy, bx + (bx < 0 ? 0.06 : -0.06), 0.12, -28, false);
  }
  for (let ez = -54; ez <= 18; ez += 9) {
    box(8.1, 0.025, 0.08, seamMat, hwy, 0, 0.03, ez, false);
  }
  // Classic American red-brick town commercial buildings along highway approach (Nano Banana 3 brick_facade PBR)
  const brickTownMat = pbrMaterial('brick_facade', { repeat: [2, 2], tint: '#f2e8df', roughness: 0.74, metalness: 0.05, normalScale: 1.15, envMapIntensity: 0.95 });
  const brickTownWarm = pbrMaterial('brick_facade', { repeat: [3, 2], tint: '#e4d2c2', roughness: 0.76, metalness: 0.04, normalScale: 1.1 });
  const awningTex = signTex(256, 64, (c) => {
    for (let i = 0; i < 16; i++) {
      c.fillStyle = i % 2 === 0 ? '#c82c26' : '#f7f4ec';
      c.fillRect(i * 16, 0, 16, 64);
    }
  });
  const awningMat = new THREE.MeshStandardMaterial({ map: awningTex, roughness: 0.65 });
  const townBuildings: [number, number, number, number, number, boolean][] = [
    [-11.5, -24, 9.5, 8.8, 12.0, true],
    [-13.5, -39, 10.5, 11.4, 13.0, false],
    [-18.0, -54, 11.0, 15.5, 12.0, false],
    [13.8, -32, 9.5, 8.2, 11.0, true],
    [17.5, -48, 10.5, 12.6, 12.0, false],
  ];
  for (const [tx, tz, tw, th, td, hasAwning] of townBuildings) {
    box(tw, th, td, tx < 0 ? brickTownMat : brickTownWarm, hwy, tx, th / 2, tz);
    // Stone cornice parapet
    box(tw + 0.35, 0.45, td + 0.35, concreteMat, hwy, tx, th + 0.22, tz);
    if (hasAwning) {
      const aw = box(1.2, 0.14, td * 0.72, awningMat, hwy, tx + (tx < 0 ? tw / 2 + 0.35 : -tw / 2 - 0.35), 3.15, tz, false);
      aw.rotation.z = tx < 0 ? -0.35 : 0.35;
    }
  }
  // Second passing classic glossy crimson sedan in opposite lane (matches Ricks 2-car highway realism!)
  const crimsonPaint = pbrMaterial('metal_paint', { repeat: [2, 2], tint: '#a81c2e', roughness: 0.14, metalness: 0.70, clearcoat: 1.0, clearcoatRoughness: 0.05, normalScale: 0.35, envMapIntensity: 2.35 });
  const darkTintedGlass = new THREE.MeshPhysicalMaterial({ color: '#1b2632', roughness: 0.06, metalness: 0.18, clearcoat: 1.0, clearcoatRoughness: 0.04, envMapIntensity: 2.6 });
  const passCar = new THREE.Group();
  passCar.position.set(-2.20, 0, -9.2);
  passCar.rotation.y = Math.PI;
  hwy.add(passCar);
  box(1.96, 0.62, 4.65, crimsonPaint, passCar, 0, 0.68, 0);
  box(1.74, 0.58, 2.25, crimsonPaint, passCar, 0, 1.24, -0.18);
  box(1.76, 0.46, 2.02, darkTintedGlass, passCar, 0, 1.24, -0.18, false);
  box(2.04, 0.18, 0.22, chromeMat, passCar, 0, 0.42, 2.36);
  box(2.04, 0.18, 0.22, chromeMat, passCar, 0, 0.42, -2.36);
  for (const [wx, wz] of [[-0.96, 1.42], [0.96, 1.42], [-0.96, -1.42], [0.96, -1.42]]) {
    mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 16), darkMetal, passCar, wx, 0.36, wz).rotation.z = Math.PI / 2;
    mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.26, 14), chromeMat, passCar, wx, 0.36, wz, false).rotation.z = Math.PI / 2;
  }

  // Sculpted 1958 Buick Sedan
  const { car, wheels } = buildSculpted1958Buick(hwy, chromeMat, darkMetal, interiorMat);

  // Low road-level exhaust/tire dust trail (replaces floating cartoon spheres!)
  const dustMotes: THREE.Mesh[] = [];
  const dustMat = new THREE.MeshBasicMaterial({ color: '#e8c89e', transparent: true, opacity: 0.34 });
  for (let i = 0; i < 16; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.14 + R() * 0.18, 7, 7), dustMat);
    m.position.set((i % 2 === 0 ? -1.05 : 1.05) + (R() - 0.5) * 0.5, 0.22 + R() * 0.32, -2.8 - i * 0.75);
    hwy.add(m);
    dustMotes.push(m);
  }

  // =========================================================================
  // STAGE 2: TEXAS RANCH HOUSE & LIVED-IN SHADED FRONT PORCH (x = 40)
  // =========================================================================
  const porch = new THREE.Group();
  porch.position.copy(PORCH_ORIGIN);
  root.add(porch);

  // Main ranch house with horizontal clapboard wood siding + stone foundation skirt
  box(9.8, 3.7, 5.2, houseSiding, porch, 0, 1.85, -3.4);
  box(9.9, 0.42, 5.3, woodDark, porch, 0, 0.22, -3.4);
  // Roof with terracotta tiles + overhang rafters
  const mainRoof = box(10.8, 0.24, 5.4, roofTiles, porch, 0, 4.1, -2.05);
  mainRoof.rotation.x = 0.22;
  const backRoof = box(10.8, 0.24, 4.2, roofTiles, porch, 0, 4.2, -5.2);
  backRoof.rotation.x = -0.25;
  for (let rx = -4.5; rx <= 4.5; rx += 1.5) {
    box(0.12, 0.14, 3.4, woodDark, porch, rx, 3.45, 0.9, false);
  }

  // Planked wood porch deck & steps + braided welcome mat
  box(9.8, 0.36, 3.7, woodPorch, porch, 0, 0.18, 1.0);
  box(2.5, 0.18, 0.7, woodPorch, porch, 0, 0.09, 3.15);
  box(1.1, 0.03, 0.62, terraMat, porch, -2.7, 0.38, -0.2, false);

  // Outer porch pillars & side railings (keep center clear for close-ups!)
  for (const px of [-4.5, 4.5]) {
    box(0.22, 3.2, 0.22, woodDark, porch, px, 1.94, 2.7);
    box(0.32, 0.18, 0.32, woodDark, porch, px, 0.45, 2.7);
  }
  box(9.6, 0.2, 0.24, woodDark, porch, 0, 3.48, 2.7);
  for (const [rx, rw] of [
    [-3.55, 1.8],
    [3.55, 1.8],
  ]) {
    box(rw, 0.1, 0.12, woodDark, porch, rx, 1.18, 2.7);
    for (let bx = rx - 0.72; bx <= rx + 0.72; bx += 0.32) {
      box(0.06, 0.82, 0.06, woodPorch, porch, bx, 0.76, 2.7);
    }
  }

  // Paneled front door with brass doorknob & frame
  box(1.32, 2.42, 0.16, woodDark, porch, -2.7, 1.54, -0.78);
  box(1.12, 2.24, 0.18, woodPorch, porch, -2.7, 1.52, -0.76);
  box(0.84, 0.75, 0.2, woodDark, porch, -2.7, 2.04, -0.75, false);
  box(0.84, 0.75, 0.2, woodDark, porch, -2.7, 1.06, -0.75, false);
  mesh(new THREE.SphereGeometry(0.055, 10, 8), new THREE.MeshStandardMaterial({ color: '#e6be58', metalness: 0.7, roughness: 0.25 }), porch, -2.26, 1.46, -0.64, false);

  // Warm illuminated windows with louvered teal shutters & flower boxes
  const roomTex = signTex(256, 256, (c) => {
    const g = c.createRadialGradient(128, 110, 12, 128, 128, 180);
    g.addColorStop(0, '#fff2c8');
    g.addColorStop(0.5, '#e8a858');
    g.addColorStop(1, '#5a3624');
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);
    c.fillStyle = '#3c2418';
    c.fillRect(0, 124, 256, 10);
    c.fillRect(123, 0, 10, 256);
  });
  const windowGlass = new THREE.MeshStandardMaterial({
    map: roomTex,
    emissiveMap: roomTex,
    emissive: '#ffcf88',
    emissiveIntensity: 0,
    roughness: 0.2,
    color: '#7c8e9e',
  });
  for (const wx of [0.4, 2.95]) {
    mesh(new THREE.PlaneGeometry(1.35, 1.25), windowGlass, porch, wx, 2.15, -0.78, false);
    box(1.52, 0.1, 0.14, woodDark, porch, wx, 2.8, -0.74);
    box(1.62, 0.12, 0.18, woodDark, porch, wx, 1.5, -0.72);
    box(0.1, 1.35, 0.14, woodDark, porch, wx - 0.7, 2.15, -0.74);
    box(0.1, 1.35, 0.14, woodDark, porch, wx + 0.7, 2.15, -0.74);
    // Teal shutters on both sides of the window
    box(0.36, 1.32, 0.06, shutterMat, porch, wx - 0.94, 2.15, -0.74, false);
    box(0.36, 1.32, 0.06, shutterMat, porch, wx + 0.94, 2.15, -0.74, false);
  }

  // Hanging vintage porch lamp
  const porchLampGlass = new THREE.MeshStandardMaterial({
    color: '#f8eed8',
    emissive: '#ffb454',
    emissiveIntensity: 0,
    roughness: 0.25,
  });
  box(0.06, 0.45, 0.06, darkMetal, porch, 0, 3.24, 1.1);
  mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.34, 8), porchLampGlass, porch, 0, 2.88, 1.1, false);
  mesh(new THREE.ConeGeometry(0.26, 0.14, 8), darkMetal, porch, 0, 3.08, 1.1);
  const porchLampLight = new THREE.PointLight('#ffae52', 0, 14, 1.8);
  porchLampLight.position.set(PORCH_ORIGIN.x, 2.75, 1.1);
  scene.add(porchLampLight);

  // Wall Thermometer showing 40°C
  const thermTex = signTex(192, 512, (c) => {
    c.fillStyle = '#f8f0dc';
    c.fillRect(0, 0, 192, 512);
    c.strokeStyle = '#382a22';
    c.lineWidth = 10;
    c.strokeRect(8, 8, 176, 496);
    c.fillStyle = '#222';
    c.fillRect(84, 48, 24, 330);
    c.fillStyle = '#e0362a';
    c.fillRect(88, 66, 16, 316);
    c.beginPath();
    c.arc(96, 404, 40, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#d62820';
    c.font = '900 58px Inter, sans-serif';
    c.textAlign = 'center';
    c.fillText('40°C', 96, 486);
  });
    signBox(0.5, 1.24, 0.06, thermTex, woodDark, porch, -1.15, 2.25, -0.74, 0.12);
  // Point 5: Intentional imperfection — slightly crooked thermometer & open interior hallway behind screen door (Point 4)
  porch.children[porch.children.length - 1].rotation.z = 0.055;
  const hallBackMat = pbrMaterial('brick_wall', { repeat: [2, 2], tint: '#544642', roughness: 0.92, normalScale: 1.0 });
  box(2.4, 2.8, 0.12, hallBackMat, porch, -2.2, 1.65, -2.4, false); // deeper room wall visible through doorway
  const ragMat = pbrMaterial('fabric_weave', { repeat: [2, 2], tint: '#d4c4a2', roughness: 0.9 });
  const paperMat = new THREE.MeshStandardMaterial({ color: '#e8e0cc', roughness: 0.85 });
  box(0.28, 0.012, 0.22, paperMat, porch, -0.35, 1.168, 1.32, false).rotation.y = 0.34; // scattered newspaper
  // v10 Real-world lived-in porch wall details (readable vintage Texas map plaque + wooden wall shelf & jars)
  const mapTex = signTex(320, 420, (c) => {
    c.fillStyle = '#f6ecd2';
    c.fillRect(0, 0, 320, 420);
    c.strokeStyle = '#3c2618';
    c.lineWidth = 10;
    c.strokeRect(10, 10, 300, 400);
    c.fillStyle = '#b63424';
    c.fillRect(22, 22, 276, 56);
    c.fillStyle = '#fff8ea';
    c.font = '900 26px Inter, sans-serif';
    c.textAlign = 'center';
    c.fillText('COLEMAN, TEXAS', 160, 58);
    c.fillStyle = '#2c241c';
    c.font = '800 22px Inter, sans-serif';
    c.fillText('JULY 1974', 160, 114);
    // Stylized road route graphic
    c.strokeStyle = '#c84228';
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(64, 290);
    c.quadraticCurveTo(150, 220, 256, 175);
    c.stroke();
    c.fillStyle = '#1e2836';
    c.beginPath(); c.arc(64, 290, 9, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(256, 175, 9, 0, Math.PI * 2); c.fill();
    c.font = '800 20px Inter, sans-serif';
    c.fillText('ROUTE 84 -> ABILENE', 160, 345);
    c.fillStyle = '#5a4230';
    c.font = '700 18px Inter, sans-serif';
    c.fillText('85 KM • NO SHADE', 160, 378);
  });
  signBox(0.76, 0.98, 0.05, mapTex, woodDark, porch, 1.85, 2.24, -0.74, 0.0);
  // Wooden porch shelf with mason jars & tin cans
  box(0.92, 0.06, 0.22, woodDark, porch, -2.05, 1.82, -0.66, false);
  const jarMat = new THREE.MeshStandardMaterial({ color: '#c4e4ea', roughness: 0.22, metalness: 0.15 });
  const tinMat = new THREE.MeshStandardMaterial({ color: '#c84832', roughness: 0.45, metalness: 0.35 });
  const jarGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.16, 12);
  const lidGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.025, 12);
  for (let j = 0; j < 4; j++) {
    const jx = -2.35 + j * 0.20;
    const m = new THREE.Mesh(jarGeo, j % 2 === 0 ? jarMat : tinMat);
    m.position.set(jx, 1.93, -0.65);
    porch.add(m);
    const lid = new THREE.Mesh(lidGeo, darkMetal);
    lid.position.set(jx, 2.02, -0.65);
    porch.add(lid);
  }
    box(0.18, 0.015, 0.15, ragMat, porch, 0.72, 1.17, 1.28, false).rotation.y = -0.45; // folded porch rag
  // RULE 1 (360-degree Complete World): Full porch side railings, roof ceiling planks, open doorway room interior, and ranch fence extending beyond frame
  box(0.14, 0.92, 3.6, woodPorch, porch, -4.1, 0.82, 0.95);
  box(0.14, 0.92, 3.6, woodPorch, porch, 4.1, 0.82, 0.95);
  box(8.8, 0.14, 4.4, woodDark, porch, 0, 3.55, 0.95, false); // full porch roof ceiling
  box(0.18, 3.3, 4.2, woodPorch, porch, -4.25, 1.95, -2.6, false); // house left side wall
  box(0.18, 3.3, 4.2, woodPorch, porch, 4.25, 1.95, -2.6, false); // house right side wall
  // Open interior hallway room behind porch door (floor + ceiling + warm interior lamp)
  box(3.4, 0.08, 3.2, woodPorch, porch, -2.2, 0.36, -2.4, false);
  box(3.4, 0.12, 3.2, woodDark, porch, -2.2, 3.2, -2.4, false);
  // Ranch fence continuing out into the yard behind the camera
  for (let fx = -7; fx <= 7; fx += 2.0) {
    box(0.12, 1.05, 0.12, woodDark, porch, fx, 0.52, 8.8, false);
  }
  box(14.5, 0.1, 0.08, woodPorch, porch, 0, 0.82, 8.8, false);
  box(14.5, 0.1, 0.08, woodPorch, porch, 0, 0.45, 8.8, false);

  // Potted terracotta cactus plants on porch corners + yard trees outside the porch
  for (const [px, pz] of [
    [-3.7, 2.1],
    [3.8, 2.1],
  ]) {
    mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.38, 12), terraMat, porch, px, 0.55, pz);
    mesh(new THREE.SphereGeometry(0.22, 10, 8), cactusMat, porch, px, 0.84, pz);
    mesh(new THREE.SphereGeometry(0.14, 8, 6), cactusMat, porch, px + 0.18, 0.92, pz);
  }
  addDesertTree(porch, -7.8, 0, -1.5, 1.35, woodDark);
  addDesertTree(porch, 8.2, 0, -2.0, 1.45, woodDark);
  addDesertTree(porch, 6.2, 0, -6.5, 1.2, woodDark);

  // ZERO-CLIPPING Domino Table (x: -0.55..0.85, z: 0.82..1.68) + 4 solid wooden porch chairs with guaranteed character clearance
  box(1.40, 0.08, 0.86, woodDark, porch, 0.15, 1.12, 1.25);
  for (const [lx, lz] of [
    [-0.60, -0.34],
    [0.60, -0.34],
    [-0.60, 0.34],
    [0.60, 0.34],
  ]) {
    box(0.08, 0.76, 0.08, woodDark, porch, 0.15 + lx, 0.72, 1.25 + lz);
  }
  // Wooden porch chairs cleanly spaced around table & outside every character collision cylinder
  for (const [cx, cz, ry] of [
    [-1.72, 1.35, 0.45],
    [-0.35, -0.05, 0.12],
    [0.68, -0.05, -0.12],
    [2.02, 0.35, -0.45],
  ]) {
    const ch = new THREE.Group();
    ch.position.set(cx, 0.36, cz);
    ch.rotation.y = ry;
    porch.add(ch);
    box(0.48, 0.06, 0.46, woodPorch, ch, 0, 0.46, 0);
    box(0.48, 0.54, 0.06, woodDark, ch, 0, 0.76, -0.2);
    for (const [ax, az] of [
      [-0.2, -0.19],
      [0.2, -0.19],
      [-0.2, 0.19],
      [0.2, 0.19],
    ]) {
      box(0.05, 0.46, 0.05, woodDark, ch, ax, 0.23, az, false);
    }
  }
  const domMat = new THREE.MeshStandardMaterial({ color: '#faf6ec', roughness: 0.45 });
  for (const [dx, dz, ry] of [
    [-0.22, -0.08, 0.1],
    [-0.04, -0.05, 1.55],
    [0.15, 0.02, 0.2],
    [0.28, -0.14, 1.2],
    [-0.14, 0.18, 0.5],
  ]) {
    const d = box(0.048, 0.01, 0.024, domMat, porch, 0.15 + dx, 1.165, 1.25 + dz, false);
    d.rotation.y = ry;
  }
  // Glass lemonade pitcher + 4 glasses
  const juiceMat = new THREE.MeshStandardMaterial({ color: '#ffd448', roughness: 0.22, transparent: true, opacity: 0.88 });
  mesh(new THREE.CylinderGeometry(0.075, 0.088, 0.22, 14), juiceMat, porch, 0.15, 1.27, 1.08, false);
  mesh(new THREE.TorusGeometry(0.055, 0.012, 6, 12, Math.PI), chromeMat, porch, 0.235, 1.27, 1.08, false).rotation.z = -Math.PI / 2;
  for (const [gx, gz] of [
    [-0.54, -0.3],
    [0.56, -0.28],
    [-0.5, 0.3],
    [0.54, 0.32],
  ]) {
    mesh(new THREE.CylinderGeometry(0.038, 0.032, 0.09, 10), juiceMat, porch, 0.15 + gx * 0.82, 1.205, 1.25 + gz * 0.78, false);
  }

  // Vintage Standing Electric Fan
  const fanGroup = new THREE.Group();
  fanGroup.position.set(2.45, 0.36, 1.65);
  fanGroup.rotation.y = -0.75;
  porch.add(fanGroup);
  mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.06, 14), darkMetal, fanGroup, 0, 0.03, 0);
  mesh(new THREE.CylinderGeometry(0.035, 0.045, 1.25, 10), chromeMat, fanGroup, 0, 0.65, 0);
  mesh(new THREE.TorusGeometry(0.32, 0.02, 8, 20), chromeMat, fanGroup, 0, 1.32, 0.08);
  const fanBlades = new THREE.Group();
  fanBlades.position.set(0, 1.32, 0.06);
  fanGroup.add(fanBlades);
  const bladeMat = new THREE.MeshStandardMaterial({ color: '#4c8e94', metalness: 0.4, roughness: 0.35 });
  for (let i = 0; i < 4; i++) {
    const b = mesh(new THREE.BoxGeometry(0.09, 0.26, 0.015), bladeMat, fanBlades, 0, 0, 0, false);
    const a = (i * Math.PI) / 2;
    b.position.set(Math.cos(a) * 0.14, Math.sin(a) * 0.14, 0);
    b.rotation.z = a + Math.PI / 2;
  }

  // 1958 BUICK Blueprint board
  const buickBlueprint = new THREE.Group();
  buickBlueprint.position.set(PORCH_ORIGIN.x - 1.32, 2.42, 0.55);
  root.add(buickBlueprint);
  const bpTex = signTex(512, 320, (c) => {
    c.fillStyle = '#183c6e';
    c.fillRect(0, 0, 512, 320);
    c.strokeStyle = 'rgba(180,220,255,0.22)';
    c.lineWidth = 2;
    for (let x = 0; x < 512; x += 32) {
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x, 320);
      c.stroke();
    }
    for (let y = 0; y < 320; y += 32) {
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(512, y);
      c.stroke();
    }
    c.strokeStyle = '#ffffff';
    c.lineWidth = 10;
    c.strokeRect(12, 12, 488, 296);
    c.fillStyle = '#ffffff';
    c.font = '900 48px Inter, sans-serif';
    c.textAlign = 'center';
    c.fillText('1958 BUICK', 256, 86);
    c.fillStyle = '#ff6b5a';
    c.font = '900 68px Inter, sans-serif';
    c.fillText('NO A/C', 256, 182);
    c.fillStyle = '#ffd866';
    c.font = '900 46px Inter, sans-serif';
    c.fillText('85 KM  •  40°C', 256, 264);
  });
  signBox(1.28, 0.8, 0.06, bpTex, darkMetal, buickBlueprint, 0, 0, 0, 0.08);
  buickBlueprint.visible = false;

  // 1974 Article Board
  const articleBoard = new THREE.Group();
  articleBoard.position.set(PORCH_ORIGIN.x, 2.52, -0.35);
  root.add(articleBoard);
  const artTex = signTex(512, 360, (c) => {
    c.fillStyle = '#f8f0dc';
    c.fillRect(0, 0, 512, 360);
    c.strokeStyle = '#241e1c';
    c.lineWidth = 12;
    c.strokeRect(12, 12, 488, 336);
    c.fillStyle = '#c43228';
    c.fillRect(28, 28, 456, 58);
    c.fillStyle = '#ffffff';
    c.font = '900 32px Inter, sans-serif';
    c.textAlign = 'center';
    c.fillText('JERRY B. HARVEY • 1974', 256, 68);
    c.fillStyle = '#181414';
    c.font = '900 54px Inter, sans-serif';
    c.fillText('THE ABILENE', 256, 162);
    c.fillText('PARADOX', 256, 224);
    c.fillStyle = '#6c625a';
    c.fillRect(64, 258, 384, 14);
    c.fillRect(64, 286, 320, 14);
    c.fillRect(64, 314, 260, 14);
  });
  signBox(1.95, 1.36, 0.07, artTex, woodDark, articleBoard, 0, 0, 0, 0.06);
  articleBoard.visible = false;

  // =========================================================================
  // STAGE 3: DETAILED RETRO ABILENE CAFETERIA (x = -40)
  // =========================================================================
  const diner = new THREE.Group();
  diner.position.copy(DINER_ORIGIN);
  root.add(diner);

  const checkerTex = signTex(512, 512, (c) => {
    for (let y = 0; y < 8; y++)
      for (let x = 0; x < 8; x++) {
        c.fillStyle = (x + y) % 2 === 0 ? '#e4dcc4' : '#3e544b';
        c.fillRect(x * 64, y * 64, 64, 64);
      }
  });
  checkerTex.wrapS = checkerTex.wrapT = THREE.RepeatWrapping;
  checkerTex.repeat.set(3, 3);
  const dinerFloorG = new THREE.PlaneGeometry(12, 10);
  dinerFloorG.rotateX(-Math.PI / 2);
  mesh(dinerFloorG, new THREE.MeshStandardMaterial({ map: checkerTex, roughness: 0.52 }), diner, 0, 0.02, 0, false);

  const wallMat = paint('plaster', { base: '#d9d6b6', seed: 31, grime: 0.2 });
  const tileMat = makeSubwayTileMaterial();
  const dadoMat = new THREE.MeshStandardMaterial({ color: '#3e6656', roughness: 0.58 });
  box(12, 4.4, 0.25, wallMat, diner, 0, 2.2, -3.5);
  box(8.8, 1.85, 0.28, tileMat, diner, 0, 1.85, -3.44, false);
  box(12, 1.15, 0.3, dadoMat, diner, 0, 0.58, -3.42);
  box(0.25, 4.4, 10, wallMat, diner, -5.8, 2.2, 0.5);
  box(0.25, 4.4, 10, wallMat, diner, 5.8, 2.2, 0.5);

  // Cafeteria serving counter + chrome tray rail + coffee urn & glass pie dome
  box(6.6, 1.15, 1.12, woodPorch, diner, 0, 0.575, -1.6);
  box(6.8, 0.1, 1.28, new THREE.MeshStandardMaterial({ color: '#c4b89c', roughness: 0.58 }), diner, 0, 1.18, -1.6);
  box(6.6, 0.04, 0.04, chromeMat, diner, 0, 1.02, -0.94, false);
  // Stainless steel coffee urn on left of counter
  mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.52, 14), chromeMat, diner, -1.65, 1.49, -1.55);
  mesh(new THREE.SphereGeometry(0.18, 12, 8), chromeMat, diner, -1.65, 1.75, -1.55, false);
  // Retro cake/pie stand with translucent glass dome on right of counter
  mesh(new THREE.CylinderGeometry(0.26, 0.14, 0.12, 14), chromeMat, diner, 1.55, 1.29, -1.55);
  mesh(
    new THREE.SphereGeometry(0.25, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: '#e6f4f8', transparent: true, opacity: 0.35, roughness: 0.1 }),
    diner,
    1.55,
    1.35,
    -1.55,
    false,
  );

  // Stocked back-wall shelves behind the cook (cans, jars, mugs)
  for (const sx of [-2.35, 2.35]) {
    box(1.45, 0.06, 0.32, woodDark, diner, sx, 2.05, -3.22, false);
    box(1.45, 0.06, 0.32, woodDark, diner, sx, 1.52, -3.22, false);
    const canCols = ['#c84232', '#e4b23c', '#3c7a6e', '#d66838', '#486892'];
    for (let i = 0; i < 5; i++) {
      const m = new THREE.MeshStandardMaterial({ color: canCols[i], roughness: 0.45 });
      mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.22, 10), m, diner, sx - 0.5 + i * 0.25, 2.19, -3.22, false);
      mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.18, 10), m, diner, sx - 0.48 + i * 0.24, 1.64, -3.22, false);
    }
  }

  // Main ABILENE CAFETERIA sign + Menu Board
  const cafSignTex = signTex(512, 128, (c) => {
    c.fillStyle = '#922822';
    c.fillRect(0, 0, 512, 128);
    c.strokeStyle = '#f6d468';
    c.lineWidth = 10;
    c.strokeRect(8, 8, 496, 112);
    c.fillStyle = '#fff4d4';
    c.font = '900 44px Inter, sans-serif';
    c.textAlign = 'center';
    c.fillText('ABILENE CAFETERIA', 256, 80);
  });
  signBox(3.4, 0.85, 0.1, cafSignTex, darkMetal, diner, 0, 3.12, -3.32, 0.2);

  const menuTex = signTex(256, 256, (c) => {
    c.fillStyle = '#1f2326';
    c.fillRect(0, 0, 256, 256);
    c.strokeStyle = '#d6c69c';
    c.lineWidth = 8;
    c.strokeRect(8, 8, 240, 240);
    c.fillStyle = '#ffd866';
    c.font = '900 28px Inter, sans-serif';
    c.textAlign = 'center';
    c.fillText("TODAY'S MENU", 128, 48);
    c.fillStyle = '#f4f0e4';
    c.font = '700 22px Inter, sans-serif';
    c.fillText('MEATLOAF   $1.95', 128, 104);
    c.fillText('COLD PEAS  $0.85', 128, 152);
    c.fillText('WARM SODA  $0.50', 128, 200);
  });
    signBox(0.96, 0.96, 0.06, menuTex, woodDark, diner, -2.18, 2.85, -3.34, 0.08);
  // Point 5: Slightly crooked retro menu board + Point 3: Ketchup, Mustard, Tip Jar, Napkin Dispenser + Point 4: Kitchen pass-through continuing behind counter
  diner.children[diner.children.length - 1].rotation.z = -0.045;
  const ketchupMat = new THREE.MeshPhysicalMaterial({ color: '#c8241e', roughness: 0.28, clearcoat: 0.6, envMapIntensity: 1.2 });
  const mustardMat = new THREE.MeshPhysicalMaterial({ color: '#e6b422', roughness: 0.3, clearcoat: 0.5, envMapIntensity: 1.2 });
  const jarGlassMat = new THREE.MeshPhysicalMaterial({ color: '#e4f4f0', roughness: 0.08, transmission: 0.45, transparent: true, opacity: 0.75, envMapIntensity: 1.8 });
  const kitchenBackMat = pbrMaterial('brick_wall', { repeat: [3, 2], tint: '#7a6658', roughness: 0.9, normalScale: 1.0 });
  box(3.4, 2.2, 0.12, kitchenBackMat, diner, 0, 1.9, -4.6, false); // deeper kitchen wall beyond pass-through
  // Counter functional props: tip jar with green bills, metal napkin dispenser, ketchup & mustard bottles
  mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.14, 12), jarGlassMat, diner, -1.25, 1.15, -1.52, false);
  box(0.06, 0.08, 0.03, pbrMaterial('fabric_weave', { tint: '#5a8a4e' }), diner, -1.25, 1.13, -1.52, false);
  box(0.11, 0.14, 0.08, chromeMat, diner, -0.95, 1.15, -1.52, false);
  mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.16, 10), ketchupMat, diner, -0.45, 0.86, 0.85, false);
  mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.16, 10), mustardMat, diner, -0.35, 0.86, 0.88, false);
    box(0.10, 0.12, 0.07, chromeMat, diner, 0.42, 0.84, 0.86, false);
  // RULE 1 (360-degree Complete Diner): Full left wall with exterior desert window, right wall with booths, front entrance wall behind camera, and beamed ceiling!
  const dinerTileWall = makeSubwayTileMaterial();
  box(0.18, 4.4, 11.0, dinerTileWall, diner, -4.6, 2.2, 1.6, false); // full left wall
  box(0.18, 4.4, 11.0, dinerTileWall, diner, 4.6, 2.2, 1.6, false);  // full right wall
  box(9.4, 4.4, 0.18, dinerTileWall, diner, 0, 2.2, 7.1, false);    // front wall behind camera
  box(9.4, 0.18, 11.2, woodDark, diner, 0, 4.35, 1.6, false);       // full diner ceiling
  for (const bz of [-2.2, 0.4, 3.0, 5.4]) {
    box(9.2, 0.18, 0.22, woodPorch, diner, 0, 4.2, bz, false);      // exposed ceiling rafters
  }
  // Left wall diner window looking out to sunlit desert (practical light source!)
  const dinerWinGlow = new THREE.MeshStandardMaterial({ color: '#c8e6ff', emissive: '#a8d8ff', emissiveIntensity: 0.75, roughness: 0.2 });
  box(0.24, 1.5, 2.6, woodDark, diner, -4.52, 2.25, 0.8, false);
  box(0.26, 1.32, 2.4, dinerWinGlow, diner, -4.5, 2.25, 0.8, false);
  // Front glass entrance door & neon OPEN plaque on front wall behind main camera
  const openSignTex = signTex(256, 128, (c) => {
    c.fillStyle = '#181a24'; c.fillRect(0, 0, 256, 128);
    c.strokeStyle = '#ff5442'; c.lineWidth = 10; c.strokeRect(10, 10, 236, 108);
    c.fillStyle = '#ff6b52'; c.font = '900 66px Inter, sans-serif'; c.textAlign = 'center';
    c.fillText('OPEN', 128, 86);
  });
  signBox(1.1, 0.55, 0.08, openSignTex, darkMetal, diner, 0, 2.85, 6.95, 0.6);

  // Hanging retro diner pendant lamps
  const pendantMat = new THREE.MeshStandardMaterial({ color: '#c43a2e', roughness: 0.35 });
  for (const lx of [-1.8, 0, 1.8]) {
    box(0.03, 0.85, 0.03, darkMetal, diner, lx, 3.95, -1.4, false);
    mesh(new THREE.ConeGeometry(0.28, 0.2, 12), pendantMat, diner, lx, 3.48, -1.4, false);
  }

  // Retro red vinyl diner booths + formica table + ketchup/mustard + matte cafeteria tray
  const vinylRed = new THREE.MeshStandardMaterial({ color: '#9c2c24', roughness: 0.48 });
  const formicaRed = new THREE.MeshStandardMaterial({ color: '#b4483a', roughness: 0.6 });
  // ZERO-CLIPPING Diner Formica Table (x: -0.76..0.76, z: 0.72..1.68) + widened vinyl booths (inner edge +-1.39) -> 0.63m clean legroom!
  box(1.52, 0.08, 0.96, formicaRed, diner, 0, 0.90, 1.20);
  box(0.14, 0.88, 0.14, chromeMat, diner, 0, 0.44, 1.20);
  // Left & right red vinyl booth seats cleanly outside character cylinders
  for (const bx of [-1.62, 1.62]) {
    box(0.46, 0.46, 1.25, vinylRed, diner, bx, 0.25, 1.20);
    box(0.16, 1.05, 1.25, vinylRed, diner, bx + (bx < 0 ? -0.22 : 0.22), 0.72, 1.20);
  }
  // Ketchup & mustard squeeze bottles + chrome napkin dispenser
  mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.22, 10), new THREE.MeshStandardMaterial({ color: '#d42c24', roughness: 0.4 }), diner, -0.56, 1.05, 1.02, false);
  mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.22, 10), new THREE.MeshStandardMaterial({ color: '#ecc028', roughness: 0.4 }), diner, -0.45, 1.05, 1.08, false);
  box(0.14, 0.16, 0.09, chromeMat, diner, 0.54, 1.02, 1.05, false);

  // Cafeteria tray + matte ceramic plate (zero bloom!) + terrible meatloaf & peas + soft steam
  box(0.76, 0.03, 0.52, new THREE.MeshStandardMaterial({ color: '#4c5c52', roughness: 0.7 }), diner, 0, 0.955, 1.2, false);
  mesh(new THREE.CylinderGeometry(0.26, 0.22, 0.04, 16), new THREE.MeshStandardMaterial({ color: '#dcd6c4', roughness: 0.85 }), diner, 0, 0.99, 1.2, false);
  mesh(new THREE.BoxGeometry(0.24, 0.11, 0.16), new THREE.MeshStandardMaterial({ color: '#6b4c32', roughness: 0.75 }), diner, -0.04, 1.05, 1.2, false);
  mesh(new THREE.SphereGeometry(0.08, 10, 8), new THREE.MeshStandardMaterial({ color: '#6e8430', roughness: 0.6 }), diner, 0.12, 1.04, 1.24, false);
  const steamPuffs: THREE.Mesh[] = [];
  const steamMat = new THREE.MeshBasicMaterial({ color: '#b8d87a', transparent: true, opacity: 0.42 });
  for (let i = 0; i < 6; i++) {
    const sp = new THREE.Mesh(new THREE.SphereGeometry(0.06 + (i % 3) * 0.025, 8, 8), steamMat);
    sp.position.set(0, 1.22 + i * 0.16, 1.2);
    diner.add(sp);
    steamPuffs.push(sp);
  }

  // Retro Wall Clock
  const clockGroup = new THREE.Group();
  clockGroup.position.set(2.55, 2.85, -3.3);
  diner.add(clockGroup);
  mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.1, 20), darkMetal, clockGroup, 0, 0, 0).rotation.x = Math.PI / 2;
  mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 20), buickCream, clockGroup, 0, 0, 0.01).rotation.x = Math.PI / 2;
  const clockHour = new THREE.Group();
  clockHour.position.set(0, 0, 0.08);
  clockGroup.add(clockHour);
  box(0.05, 0.22, 0.02, darkMetal, clockHour, 0, 0.09, 0, false);
  const clockMin = new THREE.Group();
  clockMin.position.set(0, 0, 0.09);
  clockGroup.add(clockMin);
  box(0.035, 0.32, 0.02, new THREE.MeshStandardMaterial({ color: '#c43228' }), clockMin, 0, 0.13, 0, false);

  const dinerLight = new THREE.PointLight('#f8f2c2', 7.2, 14, 1.8);
  dinerLight.position.set(DINER_ORIGIN.x, 3.4, 0.5);
  scene.add(dinerLight);

  return {
    car,
    wheels,
    fanBlades,
    clockHour,
    clockMin,
    steamPuffs,
    dustMotes,
    porchLampLight,
    porchLampGlass,
    windowGlass,
    dinerLight,
    articleBoard,
    buickBlueprint,
  };
}
