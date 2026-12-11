import * as THREE from 'three';
import { canvasTexture } from './paint';

/**
 * 6 Style Capabilities Module (Points 13–18):
 * 13. Cutaway / Cross-section stage with visible section cut plane
 * 14. Readable hero props (certificates, maps, newspapers, gauges) at 1024px crisp legibility
 * 15. Lightweight InstancedMesh crowd system (tens to hundreds of background characters)
 * 16. Camera modes: POV, Top-Down Crane, Dashcam metadata config
 * 17. Live animated data screens (timers, telemetry, radar, X-ray/ECG)
 * 18. Monochrome / dominant-color world palette presets (e.g., Pink Prison)
 */

// 13. Cutaway / Cross-Section Helper
export function createCutawaySection(opts: {
  width: number;
  height: number;
  depth: number;
  layers: { color: string; heightRatio: number; label: string }[];
  rimColor?: string;
}): THREE.Group {
  const g = new THREE.Group();
  const rimMat = new THREE.MeshStandardMaterial({
    color: opts.rimColor ?? '#ff8c38',
    emissive: opts.rimColor ?? '#ff8c38',
    emissiveIntensity: 0.45,
    roughness: 0.35,
  });
  let yCursor = 0;
  for (const layer of opts.layers) {
    const lh = opts.height * layer.heightRatio;
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(opts.width, lh, opts.depth),
      new THREE.MeshStandardMaterial({ color: layer.color, roughness: 0.78 }),
    );
    m.position.set(0, yCursor + lh / 2, 0);
    g.add(m);
    yCursor += lh;
  }
  // Visible glowing cut-plane outline frame on the front cut face
  const t = 0.045;
  const fz = opts.depth / 2 + 0.015;
  const topBar = new THREE.Mesh(new THREE.BoxGeometry(opts.width + t * 2, t, t), rimMat);
  topBar.position.set(0, opts.height, fz);
  const botBar = new THREE.Mesh(new THREE.BoxGeometry(opts.width + t * 2, t, t), rimMat);
  botBar.position.set(0, 0, fz);
  const leftBar = new THREE.Mesh(new THREE.BoxGeometry(t, opts.height, t), rimMat);
  leftBar.position.set(-opts.width / 2, opts.height / 2, fz);
  const rightBar = new THREE.Mesh(new THREE.BoxGeometry(t, opts.height, t), rimMat);
  rightBar.position.set(opts.width / 2, opts.height / 2, fz);
  g.add(topBar, botBar, leftBar, rightBar);
  return g;
}

// 14. Readable Hero Props (Certificates, Newspapers, Blueprints, Maps, Gauges)
export function createReadableProp(opts: {
  kind: 'certificate' | 'newspaper' | 'blueprint' | 'gauge' | 'map';
  title: string;
  subtitle?: string;
  lines?: string[];
  width?: number;
  height?: number;
}): THREE.Mesh {
  const tex = canvasTexture(1024, 768, (c) => {
    const bg =
      opts.kind === 'blueprint'
        ? '#14386e'
        : opts.kind === 'newspaper'
          ? '#ece4d0'
          : opts.kind === 'gauge'
            ? '#1d2228'
            : '#f6eedc';
    c.fillStyle = bg;
    c.fillRect(0, 0, 1024, 768);
    // Subtle aged paper vignette/border
    c.strokeStyle = opts.kind === 'blueprint' ? '#90c2ff' : '#2a241e';
    c.lineWidth = 14;
    c.strokeRect(24, 24, 976, 720);
    c.fillStyle = opts.kind === 'blueprint' || opts.kind === 'gauge' ? '#ffffff' : '#181614';
    c.font = '900 68px Inter, sans-serif';
    c.textAlign = 'center';
    c.fillText(opts.title, 512, 160);
    if (opts.subtitle) {
      c.fillStyle = opts.kind === 'blueprint' ? '#ffd466' : '#a82824';
      c.font = '700 44px Inter, sans-serif';
      c.fillText(opts.subtitle, 512, 245);
    }
    c.fillStyle = opts.kind === 'blueprint' || opts.kind === 'gauge' ? '#d8e8ff' : '#2e2a26';
    c.font = '700 36px Inter, sans-serif';
    (opts.lines ?? []).forEach((ln, i) => c.fillText(ln, 512, 345 + i * 64));
  });
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65 });
  return new THREE.Mesh(new THREE.BoxGeometry(opts.width ?? 1.2, opts.height ?? 0.9, 0.04), mat);
}

// 15. Lightweight Instanced Crowd System (tens to hundreds of background characters in 1 draw call)
export interface CrowdHandle {
  group: THREE.Group;
  update: (t: number) => void;
}

export function createCrowdInstanced(opts: {
  count: number;
  areaWidth: number;
  areaDepth: number;
  palette?: string[];
  seed?: number;
}): CrowdHandle {
  const g = new THREE.Group();
  const count = Math.max(10, opts.count);
  const headGeo = new THREE.SphereGeometry(0.16, 10, 8);
  const bodyGeo = new THREE.CylinderGeometry(0.14, 0.17, 0.62, 8);
  const headMat = new THREE.MeshStandardMaterial({ color: '#f8f5ef', roughness: 0.6 });
  const bodyMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.72 });

  const heads = new THREE.InstancedMesh(headGeo, headMat, count);
  const bodies = new THREE.InstancedMesh(bodyGeo, bodyMat, count);
  const colors = (opts.palette ?? ['#c94a38', '#3c6e9c', '#d8a23c', '#4a8056', '#725086']).map((h) => new THREE.Color(h));

  const basePositions: { x: number; z: number; phase: number; scale: number }[] = [];
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const h1 = Math.sin((i + (opts.seed ?? 1)) * 12.9898) * 43758.5453;
    const h2 = Math.sin((i + (opts.seed ?? 1)) * 78.233) * 43758.5453;
    const rx = h1 - Math.floor(h1);
    const rz = h2 - Math.floor(h2);
    const x = (rx - 0.5) * opts.areaWidth;
    const z = (rz - 0.5) * opts.areaDepth;
    const scale = 0.88 + (i % 5) * 0.05;
    basePositions.push({ x, z, phase: rx * Math.PI * 2, scale });
    bodies.setColorAt(i, colors[i % colors.length]);
    dummy.position.set(x, 0.36 * scale, z);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    bodies.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x, 0.86 * scale, z);
    dummy.updateMatrix();
    heads.setMatrixAt(i, dummy.matrix);
  }
  if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true;
  g.add(bodies, heads);

  return {
    group: g,
    update: (t: number) => {
      for (let i = 0; i < count; i++) {
        const bp = basePositions[i];
        const bob = Math.sin(t * 2.8 + bp.phase) * 0.025;
        dummy.position.set(bp.x, 0.86 * bp.scale + bob, bp.z);
        dummy.scale.setScalar(bp.scale);
        dummy.updateMatrix();
        heads.setMatrixAt(i, dummy.matrix);
      }
      heads.instanceMatrix.needsUpdate = true;
    },
  };
}

// 16. Camera Mode Helpers (POV / Top-Down Crane / Dashcam)
export type CameraMode = 'standard' | 'pov' | 'top_down' | 'dashcam';

export interface DashcamOverlayConfig {
  enabled: boolean;
  label?: string;
  dateText?: string;
  speedKmh?: number;
}

// 17. Live Animated Data Screen Prop (Timer / Telemetry / Radar / X-Ray)
export interface LiveScreenHandle {
  mesh: THREE.Mesh;
  update: (t: number) => void;
}

export function createLiveScreenProp(opts: {
  mode: 'timer' | 'radar' | 'telemetry' | 'xray';
  title: string;
  width?: number;
  height?: number;
}): LiveScreenHandle {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 320;
  const ctx = cv.getContext('2d')!;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    emissiveMap: tex,
    emissive: new THREE.Color('#ffffff'),
    emissiveIntensity: 0.65,
    roughness: 0.2,
    metalness: 0.1,
  });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(opts.width ?? 1.1, opts.height ?? 0.68, 0.06), mat);

  const draw = (t: number) => {
    ctx.fillStyle = '#0c1622';
    ctx.fillRect(0, 0, 512, 320);
    ctx.strokeStyle = '#38d9a9';
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, 492, 300);
    ctx.fillStyle = '#74f2ce';
    ctx.font = '700 28px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(opts.title, 28, 52);

    if (opts.mode === 'timer') {
      const mm = String(Math.floor(t / 60)).padStart(2, '0');
      const ss = String(Math.floor(t % 60)).padStart(2, '0');
      const ms = String(Math.floor((t % 1) * 100)).padStart(2, '0');
      ctx.fillStyle = '#ff6b6b';
      ctx.font = '900 92px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${mm}:${ss}.${ms}`, 256, 200);
    } else if (opts.mode === 'radar') {
      ctx.strokeStyle = '#38d9a9';
      ctx.lineWidth = 3;
      for (const r of [35, 70, 105]) {
        ctx.beginPath();
        ctx.arc(256, 185, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      const ang = t * 2.2;
      ctx.beginPath();
      ctx.moveTo(256, 185);
      ctx.lineTo(256 + Math.cos(ang) * 105, 185 + Math.sin(ang) * 105);
      ctx.stroke();
    } else {
      // Telemetry / X-ray animated waveform
      ctx.strokeStyle = opts.mode === 'xray' ? '#74c0fc' : '#ffd43b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let x = 28; x < 484; x += 6) {
        const y = 185 + Math.sin(x * 0.05 + t * 5) * 42 + Math.cos(x * 0.13 - t * 3) * 18;
        if (x === 28) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    tex.needsUpdate = true;
  };
  draw(0);
  return { mesh, update: draw };
}

// 18. Monochrome / Dominant-Color World Presets (e.g. Pink Prison, Amber Noir, Emerald Vault)
export const MONOCHROME_WORLD_PRESETS = {
  pink_prison: { dominant: '#e87ca8', fog: '#d96c98', keyColor: '#ffd4e6', fillColor: '#a84874', wallTint: '#f29bc0' },
  emerald_vault: { dominant: '#288a68', fog: '#1e6e52', keyColor: '#c4ffe8', fillColor: '#144d3a', wallTint: '#3ea882' },
  amber_noir: { dominant: '#d48628', fog: '#8c5418', keyColor: '#ffda9e', fillColor: '#4c2c10', wallTint: '#c88032' },
} as const;
