// General-purpose data-driven 3D world & prop builder for any Short defined in story.json.
// Zero code edits needed to create a new world, palette, vehicles, buildings, or interiors.
import * as THREE from 'three';
import { boxUVs, canvasTexture, paint, planeUVs } from './paint';
import { rng } from './util';
import { pbrMaterial } from './pbrAssets';

export type Vec3Tuple = [number, number, number];

export interface PropSpec {
  type:
    | 'road'
    | 'car'
    | 'building'
    | 'table'
    | 'chair'
    | 'counter'
    | 'shelf'
    | 'bookshelf'
    | 'desk'
    | 'sign'
    | 'clock'
    | 'lamp'
    | 'tree'
    | 'cactus'
    | 'fence'
    | 'poles'
    | 'mesa'
    | 'crate'
    | 'floor_zone';
  pos: Vec3Tuple;
  rotY?: number;
  scale?: number;
  size?: Vec3Tuple;
  color?: string;
  accent?: string;
  material?: 'wood' | 'plaster' | 'stone' | 'tiles' | 'asphalt' | 'clapboard' | 'checker' | 'subway_tile' | 'mesa' | 'solid';
  title?: string;
  subtitle?: string;
  bgColor?: string;
  textColor?: string;
  accentTextColor?: string;
  emissive?: number;
  count?: number;
}

export interface StageSpec {
  id: string;
  origin: Vec3Tuple;
  props: PropSpec[];
}

export interface WorldSpec {
  seed?: number;
  groundColor?: string;
  groundMaterial?: 'plaster' | 'stone' | 'wood';
  stages: StageSpec[];
}

export interface BuiltStoryWorld {
  root: THREE.Group;
  wheels: THREE.Object3D[];
  cars: THREE.Group[];
  clockHands: { hour: THREE.Object3D; min: THREE.Object3D }[];
  lamps: { light: THREE.PointLight; glass: THREE.MeshStandardMaterial; baseIntensity: number }[];
}

function addMesh(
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

function addBox(
  w: number,
  h: number,
  d: number,
  m: THREE.Material | THREE.Material[],
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  R: () => number,
  shadow = true,
) {
  const g = new THREE.BoxGeometry(w, h, d);
  boxUVs(g, w, h, d, R);
  return addMesh(g, m, parent, x, y, z, shadow);
}

function makeAsphaltMat(): THREE.MeshStandardMaterial {
  const tex = canvasTexture(512, 512, (c) => {
    c.fillStyle = '#3b3d44';
    c.fillRect(0, 0, 512, 512);
    const rr = rng(88);
    for (let i = 0; i < 6000; i++) {
      const v = 46 + Math.floor(rr() * 34);
      c.fillStyle = `rgb(${v},${v + 1},${v + 4})`;
      c.fillRect(rr() * 512, rr() * 512, 2, 2);
    }
    c.fillStyle = '#ede8da';
    c.fillRect(28, 0, 12, 512);
    c.fillRect(472, 0, 12, 512);
    c.fillStyle = '#f2be38';
    c.fillRect(247, 36, 18, 220);
    c.fillRect(247, 316, 18, 160);
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 20);
  tex.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.88, metalness: 0.04 });
}

function makeCheckerMat(c1 = '#e4dcc4', c2 = '#3e544b'): THREE.MeshStandardMaterial {
  const tex = canvasTexture(512, 512, (c) => {
    for (let y = 0; y < 8; y++)
      for (let x = 0; x < 8; x++) {
        c.fillStyle = (x + y) % 2 === 0 ? c1 : c2;
        c.fillRect(x * 64, y * 64, 64, 64);
      }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 });
}

function makeSubwayTileMat(accent = '#a8c6b2', base = '#e4e2cf'): THREE.MeshStandardMaterial {
  const tex = canvasTexture(512, 512, (c) => {
    c.fillStyle = '#7e8e82';
    c.fillRect(0, 0, 512, 512);
    for (let row = 0; row < 16; row++) {
      const off = (row % 2) * 32;
      for (let col = -1; col < 9; col++) {
        c.fillStyle = row % 4 === 0 ? accent : base;
        c.fillRect(col * 64 + off + 2, row * 32 + 2, 60, 28);
      }
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1.4);
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42 });
}

function makeClapboardMat(base = '#efe3c8'): THREE.MeshStandardMaterial {
  const tex = canvasTexture(512, 512, (c) => {
    c.fillStyle = base;
    c.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 32) {
      c.fillStyle = 'rgba(72,48,30,0.28)';
      c.fillRect(0, y + 29, 512, 3);
      c.fillStyle = 'rgba(255,252,244,0.32)';
      c.fillRect(0, y, 512, 2);
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.78 });
}

function makeMesaMat(): THREE.MeshStandardMaterial {
  const tex = canvasTexture(512, 256, (c) => {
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
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.88 });
}

function buildSculptedCar(
  parent: THREE.Object3D,
  bodyColor: string,
  accentColor: string,
  R: () => number,
  wheelsOut: THREE.Object3D[],
): THREE.Group {
  const car = new THREE.Group();
  parent.add(car);
  const paintMat = pbrMaterial('metal_paint', { repeat: [2, 2], tint: bodyColor, roughness: 0.22, metalness: 0.56, clearcoat: 0.92, clearcoatRoughness: 0.12, normalScale: 0.5, envMapIntensity: 1.8 });
  const trimMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.32, metalness: 0.14 });
  const chromeMat = new THREE.MeshPhysicalMaterial({ color: '#f0f6fc', metalness: 0.96, roughness: 0.08, clearcoat: 1.0, envMapIntensity: 1.9 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: '#272932', metalness: 0.5, roughness: 0.42 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#c8e8f2',
    roughness: 0.08,
    metalness: 0.25,
    transparent: true,
    opacity: 0.12,
  });
  const headMat = new THREE.MeshStandardMaterial({ color: '#fff8d4', emissive: '#ffe088', emissiveIntensity: 0.8 });
  const tailMat = new THREE.MeshStandardMaterial({ color: '#d82824', emissive: '#ff3428', emissiveIntensity: 0.55 });
  const leatherMat = pbrMaterial('fabric_weave', { repeat: [2, 2], tint: '#84503a', roughness: 0.85, normalScale: 0.9 });

  const shape = new THREE.Shape();
  shape.moveTo(-2.55, 0.36);
  shape.lineTo(2.55, 0.36);
  shape.lineTo(2.62, 0.74);
  shape.quadraticCurveTo(2.58, 1.04, 2.22, 1.08);
  shape.lineTo(1.12, 1.12);
  shape.lineTo(0.88, 1.04);
  shape.lineTo(-1.28, 1.04);
  shape.lineTo(-1.72, 1.18);
  shape.lineTo(-2.58, 1.24);
  shape.lineTo(-2.62, 0.64);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, { depth: 2.04, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 3 });
  geo.translate(0, 0, -1.02);
  geo.rotateY(-Math.PI / 2);
  addMesh(geo, paintMat, car, 0, 0, 0);

  // Interior bench seats & steering wheel
  addBox(1.8, 0.22, 0.56, leatherMat, car, 0, 0.68, 0.28, R, false);
  addBox(1.8, 0.52, 0.2, leatherMat, car, 0, 0.96, -0.02, R, false);
  addBox(1.8, 0.22, 0.56, leatherMat, car, 0, 0.68, -0.78, R, false);
  addBox(1.8, 0.52, 0.2, leatherMat, car, 0, 0.96, -1.08, R, false);
  const wheel = addMesh(new THREE.TorusGeometry(0.18, 0.024, 8, 20), trimMat, car, -0.44, 1.16, 0.62, false);
  wheel.rotation.x = 0.45;

  // Hardtop roof & slanted pillars + tinted windshield
  addBox(1.88, 0.12, 2.08, trimMat, car, 0, 1.98, -0.22, R);
  for (const sx of [-0.92, 0.92]) {
    addBox(0.07, 0.96, 0.08, chromeMat, car, sx, 1.52, 0.96, R).rotation.x = -0.34;
    addBox(0.09, 0.98, 0.18, trimMat, car, sx, 1.52, -1.38, R).rotation.x = 0.38;
    addBox(0.05, 0.16, 4.75, trimMat, car, sx * 1.18, 0.82, 0, R, false);
    addBox(0.06, 0.04, 4.82, chromeMat, car, sx * 1.19, 0.92, 0, R, false);
  }
  const ws = addMesh(new THREE.PlaneGeometry(1.8, 0.9), glassMat, car, 0, 1.52, 0.96, false);
  ws.rotation.x = -0.34;

  // Bumpers, chrome grille, quad headlights & taillights
  addBox(2.26, 0.24, 0.28, chromeMat, car, 0, 0.44, 2.66, R);
  addBox(2.26, 0.24, 0.28, chromeMat, car, 0, 0.44, -2.66, R);
  addBox(1.64, 0.3, 0.14, darkMetal, car, 0, 0.72, 2.58, R, false);
  for (const hx of [-0.92, -0.68, 0.68, 0.92]) {
    addMesh(new THREE.CylinderGeometry(0.11, 0.12, 0.14, 14), chromeMat, car, hx, 0.84, 2.56).rotation.x = Math.PI / 2;
    addMesh(new THREE.CylinderGeometry(0.09, 0.09, 0.16, 12), headMat, car, hx, 0.84, 2.57, false).rotation.x = Math.PI / 2;
  }
  for (const tx of [-0.96, 0.96]) {
    addMesh(new THREE.CylinderGeometry(0.09, 0.09, 0.24, 12), tailMat, car, tx, 1.06, -2.58, false).rotation.x = Math.PI / 2;
  }

  // Whitewall tires + chrome hubcaps
  const tireMat = new THREE.MeshStandardMaterial({ color: '#1b1c22', roughness: 0.88 });
  const wwMat = new THREE.MeshStandardMaterial({ color: '#f2eee2', roughness: 0.55 });
  for (const [wx, wz] of [
    [-1.08, 1.46],
    [1.08, 1.46],
    [-1.08, -1.46],
    [1.08, -1.46],
  ]) {
    const wg = new THREE.Group();
    wg.position.set(wx, 0.4, wz);
    car.add(wg);
    addMesh(new THREE.CylinderGeometry(0.4, 0.4, 0.26, 20), tireMat, wg).rotation.z = Math.PI / 2;
    const s = wx > 0 ? 1 : -1;
    addMesh(new THREE.CylinderGeometry(0.3, 0.3, 0.03, 18), wwMat, wg, s * 0.13, 0, 0, false).rotation.z = Math.PI / 2;
    addMesh(new THREE.CylinderGeometry(0.21, 0.23, 0.06, 16), chromeMat, wg, s * 0.145, 0, 0, false).rotation.z = Math.PI / 2;
    wheelsOut.push(wg);
  }
  return car;
}

export function buildStoryWorld(scene: THREE.Scene, spec: WorldSpec): BuiltStoryWorld {
  const R = rng(spec.seed ?? 2026);
  const root = new THREE.Group();
  scene.add(root);

  const wheels: THREE.Object3D[] = [];
  const cars: THREE.Group[] = [];
  const clockHands: { hour: THREE.Object3D; min: THREE.Object3D }[] = [];
  const lamps: { light: THREE.PointLight; glass: THREE.MeshStandardMaterial; baseIntensity: number }[] = [];

  const groundMat = paint(spec.groundMaterial ?? 'plaster', {
    base: spec.groundColor ?? '#bfa88a',
    seed: 11,
    grime: 0.15,
    scale: 0.4,
  });
  const groundG = new THREE.PlaneGeometry(360, 360);
  planeUVs(groundG, 360, 360);
  groundG.rotateX(-Math.PI / 2);
  addMesh(groundG, groundMat, root, 0, 0, 0, false);

  const chromeMat = new THREE.MeshPhysicalMaterial({ color: '#f0f6fc', metalness: 0.96, roughness: 0.08, clearcoat: 1.0, envMapIntensity: 1.9 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: '#272932', metalness: 0.5, roughness: 0.42 });
  const woodDark = paint('wood', { base: '#4e311e', seed: 15, grime: 0.12 });
  const woodWarm = paint('wood', { base: '#8e5a36', seed: 14, grime: 0.16 });
  const asphaltMat = makeAsphaltMat();
  const mesaMat = makeMesaMat();

  const resolveMat = (prop: PropSpec): THREE.Material => {
    const col = prop.color ?? '#c8b496';
    switch (prop.material) {
      case 'wood':
        return paint('wood', { base: col, seed: 21, grime: 0.15 });
      case 'plaster':
        return paint('plaster', { base: col, seed: 22, grime: 0.18 });
      case 'stone':
        return paint('stone', { base: col, seed: 23, grime: 0.22 });
      case 'tiles':
        return paint('tiles', { base: col, seed: 24, grime: 0.1, rotate: true });
      case 'asphalt':
        return asphaltMat;
      case 'clapboard':
        return makeClapboardMat(col);
      case 'checker':
        return makeCheckerMat(col, prop.accent ?? '#3e544b');
      case 'subway_tile':
        return makeSubwayTileMat(prop.accent ?? '#a8c6b2', col);
      case 'mesa':
        return mesaMat;
      default:
        return new THREE.MeshStandardMaterial({ color: col, roughness: 0.62 });
    }
  };

  for (const st of spec.stages) {
    const sg = new THREE.Group();
    sg.position.set(...st.origin);
    root.add(sg);

    for (const p of st.props) {
      const g = new THREE.Group();
      g.position.set(...p.pos);
      if (p.rotY) g.rotation.y = p.rotY;
      if (p.scale) g.scale.setScalar(p.scale);
      sg.add(g);

      const [sw, sh, sd] = p.size ?? [2, 2, 2];

      switch (p.type) {
        case 'road': {
          const rg = new THREE.PlaneGeometry(sw, sd);
          rg.rotateX(-Math.PI / 2);
          addMesh(rg, p.material === 'stone' ? paint('stone', { base: p.color ?? '#5a5864', seed: 33, grime: 0.25 }) : asphaltMat, g, 0, 0.02, 0, false);
          break;
        }
        case 'floor_zone': {
          const fg = new THREE.PlaneGeometry(sw, sd);
          fg.rotateX(-Math.PI / 2);
          addMesh(fg, resolveMat(p), g, 0, 0.02, 0, false);
          break;
        }
        case 'car': {
          const c = buildSculptedCar(g, p.color ?? '#b8322c', p.accent ?? '#f4ecd8', R, wheels);
          cars.push(c);
          break;
        }
        case 'building': {
          const wallM = resolveMat(p);
          const roofM = paint('tiles', { base: p.accent ?? '#7a3c30', seed: 18, grime: 0.14, rotate: true });
          addBox(sw, sh, sd, wallM, g, 0, sh / 2, 0, R);
          const roof = addBox(sw + 0.8, 0.26, sd + 0.8, roofM, g, 0, sh + 0.18, 0, R);
          roof.rotation.x = 0.08;
          // Illuminated windows on front face
          const winTex = canvasTexture(256, 256, (c) => {
            const gr = c.createRadialGradient(128, 120, 14, 128, 128, 160);
            gr.addColorStop(0, '#fff2c4');
            gr.addColorStop(0.55, '#e6a44e');
            gr.addColorStop(1, '#583622');
            c.fillStyle = gr;
            c.fillRect(0, 0, 256, 256);
            c.fillStyle = '#2d1c14';
            c.fillRect(0, 122, 256, 12);
            c.fillRect(122, 0, 12, 256);
          });
          const winM = new THREE.MeshStandardMaterial({ map: winTex, emissiveMap: winTex, emissive: '#ffcf88', emissiveIntensity: 0.7, roughness: 0.25 });
          const cols = Math.max(2, Math.floor(sw / 2.6));
          for (let i = 0; i < cols; i++) {
            const wx = -sw / 2 + ((i + 0.5) * sw) / cols;
            addMesh(new THREE.PlaneGeometry(1.15, 1.25), winM, g, wx, sh * 0.58, sd / 2 + 0.03, false);
            addBox(1.3, 0.1, 0.12, woodDark, g, wx, sh * 0.58 + 0.65, sd / 2 + 0.04, R, false);
            addBox(1.3, 0.1, 0.14, woodDark, g, wx, sh * 0.58 - 0.65, sd / 2 + 0.05, R, false);
          }
          break;
        }
        case 'table':
        case 'desk': {
          const m = p.color ? resolveMat(p) : woodDark;
          addBox(sw, 0.09, sd, m, g, 0, sh, 0, R);
          for (const [lx, lz] of [
            [-sw / 2 + 0.1, -sd / 2 + 0.1],
            [sw / 2 - 0.1, -sd / 2 + 0.1],
            [-sw / 2 + 0.1, sd / 2 - 0.1],
            [sw / 2 - 0.1, sd / 2 - 0.1],
          ]) {
            addBox(0.08, sh, 0.08, woodDark, g, lx, sh / 2, lz, R);
          }
          break;
        }
        case 'chair': {
          addBox(0.48, 0.06, 0.46, woodWarm, g, 0, 0.46, 0, R);
          addBox(0.48, 0.54, 0.06, woodDark, g, 0, 0.76, -0.2, R);
          for (const [ax, az] of [
            [-0.2, -0.19],
            [0.2, -0.19],
            [-0.2, 0.19],
            [0.2, 0.19],
          ]) {
            addBox(0.05, 0.46, 0.05, woodDark, g, ax, 0.23, az, R, false);
          }
          break;
        }
        case 'counter': {
          addBox(sw, sh, sd, p.color ? resolveMat(p) : woodWarm, g, 0, sh / 2, 0, R);
          addBox(sw + 0.16, 0.1, sd + 0.16, new THREE.MeshStandardMaterial({ color: p.accent ?? '#d2c6aa', roughness: 0.55 }), g, 0, sh + 0.05, 0, R);
          break;
        }
        case 'bookshelf':
        case 'shelf': {
          addBox(sw, sh, sd, woodDark, g, 0, sh / 2, 0, R);
          const bookCols = ['#b83c32', '#2c6882', '#d49a38', '#467a52', '#7a4878'];
          const rows = Math.max(2, Math.floor(sh / 0.55));
          for (let r = 0; r < rows; r++) {
            const ry = 0.28 + r * (sh / rows);
            addBox(sw - 0.12, 0.05, sd + 0.04, woodWarm, g, 0, ry, 0.02, R, false);
            for (let b = 0; b < 5; b++) {
              const bm = new THREE.MeshStandardMaterial({ color: bookCols[(r + b) % bookCols.length], roughness: 0.6 });
              addBox(0.14, 0.26 + ((r + b) % 2) * 0.06, sd * 0.72, bm, g, -sw * 0.36 + b * (sw * 0.18), ry + 0.16, 0.06, R, false);
            }
          }
          break;
        }
        case 'sign': {
          const tex = canvasTexture(512, 256, (c) => {
            c.fillStyle = p.bgColor ?? '#1c4c3c';
            c.fillRect(0, 0, 512, 256);
            c.strokeStyle = p.accent ?? '#f4e8cc';
            c.lineWidth = 14;
            c.strokeRect(12, 12, 488, 232);
            c.fillStyle = p.textColor ?? '#ffffff';
            c.font = '900 56px Inter, sans-serif';
            c.textAlign = 'center';
            c.fillText(p.title ?? 'SIGN', 256, p.subtitle ? 112 : 146);
            if (p.subtitle) {
              c.fillStyle = p.accentTextColor ?? '#ffd866';
              c.font = '900 44px Inter, sans-serif';
              c.fillText(p.subtitle, 256, 194);
            }
          });
          const fg = new THREE.BoxGeometry(sw, sh, sd || 0.1);
          const fm = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: '#ffffff', emissiveIntensity: p.emissive ?? 0.18, roughness: 0.55 });
          addMesh(fg, [darkMetal, darkMetal, darkMetal, darkMetal, fm, darkMetal], g, 0, 0, 0, false);
          break;
        }
        case 'clock': {
          const r = sw * 0.5;
          const brass = new THREE.MeshStandardMaterial({ color: p.color ?? '#d4a442', metalness: 0.7, roughness: 0.28 });
          addMesh(new THREE.CylinderGeometry(r, r, 0.1, 24), brass, g).rotation.x = Math.PI / 2;
          addMesh(new THREE.CylinderGeometry(r * 0.86, r * 0.86, 0.12, 24), new THREE.MeshStandardMaterial({ color: '#f8f0dc', roughness: 0.5 }), g, 0, 0, 0.01).rotation.x =
            Math.PI / 2;
          const hour = new THREE.Group();
          hour.position.set(0, 0, 0.08);
          g.add(hour);
          addBox(0.05, r * 0.48, 0.02, darkMetal, hour, 0, r * 0.2, 0, R, false);
          const min = new THREE.Group();
          min.position.set(0, 0, 0.09);
          g.add(min);
          addBox(0.035, r * 0.72, 0.02, new THREE.MeshStandardMaterial({ color: '#c43228' }), min, 0, r * 0.3, 0, R, false);
          clockHands.push({ hour, min });
          break;
        }
        case 'lamp': {
          const col = p.color ?? '#ffba62';
          const glass = new THREE.MeshStandardMaterial({ color: '#fff2d8', emissive: col, emissiveIntensity: 2.2, roughness: 0.25 });
          addBox(0.06, 0.55, 0.06, darkMetal, g, 0, 0.36, 0, R, false);
          addMesh(new THREE.ConeGeometry(0.28, 0.16, 10), darkMetal, g, 0, 0.12, 0);
          addMesh(new THREE.SphereGeometry(0.14, 12, 10), glass, g, 0, -0.02, 0, false);
          const light = new THREE.PointLight(col, p.emissive ?? 11, 14, 1.8);
          light.position.set(st.origin[0] + p.pos[0], st.origin[1] + p.pos[1] - 0.12, st.origin[2] + p.pos[2]);
          scene.add(light);
          lamps.push({ light, glass, baseIntensity: p.emissive ?? 11 });
          break;
        }
        case 'tree': {
          const leafA = new THREE.MeshStandardMaterial({ color: p.color ?? '#4b7e42', roughness: 0.78 });
          const leafB = new THREE.MeshStandardMaterial({ color: p.accent ?? '#689a4e', roughness: 0.75 });
          addMesh(new THREE.CylinderGeometry(0.14, 0.24, 1.9, 8), woodDark, g, 0, 0.95, 0);
          for (const [lx, ly, lz, r, mat] of [
            [0, 2.35, 0, 0.85, leafA],
            [0.65, 2.05, 0.15, 0.65, leafB],
            [-0.58, 2.0, -0.1, 0.68, leafB],
            [0.18, 2.55, -0.35, 0.62, leafA],
          ] as [number, number, number, number, THREE.Material][]) {
            addMesh(new THREE.DodecahedronGeometry(r, 1), mat, g, lx, ly, lz).scale.set(1.15, 0.82, 1.05);
          }
          break;
        }
        case 'cactus': {
          const cm = new THREE.MeshStandardMaterial({ color: '#478646', roughness: 0.72 });
          addMesh(new THREE.CylinderGeometry(0.22, 0.26, 2.5, 10), cm, g, 0, 1.25, 0);
          addMesh(new THREE.SphereGeometry(0.22, 10, 8), cm, g, 0, 2.5, 0);
          addMesh(new THREE.CylinderGeometry(0.15, 0.17, 0.95, 8), cm, g, 0.44, 1.58, 0).rotation.z = -0.25;
          break;
        }
        case 'fence': {
          const cnt = p.count ?? 8;
          for (let i = 0; i < cnt; i++) {
            addBox(0.12, 1.15, 0.12, woodDark, g, 0, 0.57, -i * 3.5, R);
          }
          addBox(0.06, 0.08, cnt * 3.5, woodWarm, g, 0, 0.95, -(cnt * 3.5) / 2, R, false);
          addBox(0.06, 0.08, cnt * 3.5, woodWarm, g, 0, 0.55, -(cnt * 3.5) / 2, R, false);
          break;
        }
        case 'poles': {
          const cnt = p.count ?? 5;
          const wireMat = new THREE.MeshBasicMaterial({ color: '#1e1d24' });
          for (let i = 0; i < cnt; i++) {
            const z = -i * 12;
            addBox(0.2, 6.0, 0.2, woodDark, g, 0, 3.0, z, R);
            addBox(1.6, 0.14, 0.14, woodDark, g, 0, 5.4, z, R);
            if (i + 1 < cnt) {
              for (const ox of [-0.65, 0.65]) {
                const curve = new THREE.QuadraticBezierCurve3(
                  new THREE.Vector3(ox, 5.5, z),
                  new THREE.Vector3(ox, 4.8, z - 6),
                  new THREE.Vector3(ox, 5.5, z - 12),
                );
                addMesh(new THREE.TubeGeometry(curve, 10, 0.022, 5, false), wireMat, g, 0, 0, 0, false);
              }
            }
          }
          break;
        }
        case 'mesa': {
          addMesh(new THREE.CylinderGeometry(sw * 0.75, sw * 1.1, sh * 0.55, 9), mesaMat, g, 0, sh * 0.26, 0, false);
          addMesh(new THREE.CylinderGeometry(sw * 0.55, sw * 0.72, sh * 0.6, 9), mesaMat, g, 0, sh * 0.72, 0, false);
          break;
        }
        case 'crate': {
          addBox(sw, sh, sd, p.color ? resolveMat(p) : woodWarm, g, 0, sh / 2, 0, R);
          break;
        }
      }
    }
  }

  return { root, wheels, cars, clockHands, lamps };
}
