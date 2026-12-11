import * as THREE from 'three';
import { Grade } from '../../engine/core';
import { MOON_DIR, SUN_DIR } from './world';

export type EnvKind = 'desert' | 'porch' | 'golden' | 'night' | 'cafeteria';

export interface SkyLook {
  top: string;
  horizon: string;
  bottom: string;
  clouds: number;
  cloudCol: string;
  stars: number;
  moon: number;
  bands: number;
}

export interface Look {
  /** Key-to-Fill intensity ratio (target >= 3.0 for 3:1 cinematic face modeling) */
  keyFillRatio: number;
  /** Minimum brightness contrast between lit and shadow halves of a face (%) */
  faceContrastMinPct: number;
  /** Key light color temperature in Kelvin */
  keyTempK: number;
  /** Fill light color temperature in Kelvin */
  fillTempK: number;
  /** Key/Sun elevation angle in degrees (Golden Hour <= 15 deg) */
  sunElevationDeg: number;
  hemiSky: string;
  hemiGround: string;
  hemi: number;
  envKind: EnvKind;
  env: number;
  key: number;
  keyColor: string;
  keyDir: THREE.Vector3;
  fog: string;
  fogDensity: number;
  clear: string;
  tint: [number, number, number];
  ink: number;
  bloom: number;
  bloomThreshold: number;
  grade: Partial<Grade>;
  shadow: [number, number, number];
  sky: SkyLook;
  lamp: number;
}

/** ACT 1 — Blazing Texas summer highway: 3:1 key:fill, 5600K sun vs 7200K sky fill */
export const DESERT_HOT: Look = {
  keyFillRatio: 3.0,
  faceContrastMinPct: 42,
  keyTempK: 5600,
  fillTempK: 7200,
  sunElevationDeg: 38,
  hemiSky: '#c6e2ff',
  hemiGround: '#a87044',
  hemi: 1.02,
  envKind: 'desert',
  env: 1.08,
  key: 3.12,
  keyColor: '#fff1cf',
  keyDir: new THREE.Vector3(0.76, 0.56, 0.33).normalize(),
  fog: '#dfb88c',
  fogDensity: 0.005,
  clear: '#7cb8e8',
  tint: [1.02, 0.99, 0.95],
  ink: 0.40,
  bloom: 0.16,
  bloomThreshold: 1.18,
  grade: { exposure: 1.17, lift: 0.092, gain: 1.03, sat: 1.18, contrast: 1.11, warm: 0.03, liftTint: [1.0, 0.94, 0.9] },
  shadow: [0, 0, 18],
  sky: { top: '#1d6ec8', horizon: '#a6d4f2', bottom: '#e2bd92', clouds: 0.62, cloudCol: '#fffaf2', stars: 0, moon: 0, bands: 0 },
  lamp: 0,
};

/** ACT 2A — Crisp bright afternoon on Texas ranch porch: 3:1 key:fill, directional side modeling */
export const PORCH_DAY: Look = {
  keyFillRatio: 3.0,
  faceContrastMinPct: 44,
  keyTempK: 5400,
  fillTempK: 7000,
  sunElevationDeg: 32,
  hemiSky: '#cce6ff',
  hemiGround: '#8e6846',
  hemi: 0.98,
  envKind: 'porch',
  env: 1.04,
  key: 2.98,
  keyColor: '#fff3da',
  keyDir: new THREE.Vector3(0.78, 0.52, 0.35).normalize(),
  fog: '#d8c5a8',
  fogDensity: 0.005,
  clear: '#7ab8e6',
  tint: [1.0, 0.99, 0.97],
  ink: 0.40,
  bloom: 0.15,
  bloomThreshold: 1.18,
  grade: { exposure: 1.24, lift: 0.132, gain: 1.01, sat: 1.14, contrast: 1.07, warm: 0.02, liftTint: [0.96, 0.92, 1.04] },
  shadow: [40, 0, 14],
  sky: { top: '#2072c8', horizon: '#aad4f0', bottom: '#d8c5a8', clouds: 0.58, cloudCol: '#fff8ee', stars: 0, moon: 0, bands: 0 },
  lamp: 0,
};

/** ACT 2B — Golden Hour: low 12 deg sun (<= 15 deg), warm 3200K key vs cool 7000K fill, 3:1 ratio */
export const PORCH_GOLDEN: Look = {
  keyFillRatio: 3.1,
  faceContrastMinPct: 48,
  keyTempK: 3200,
  fillTempK: 7000,
  sunElevationDeg: 12,
  hemiSky: '#a2c6ff',
  hemiGround: '#88666a',
  hemi: 0.92,
  envKind: 'golden',
  env: 1.04,
  key: 2.86,
  keyColor: '#ffb066',
  keyDir: new THREE.Vector3(0.88, 0.208, 0.42).normalize(),
  fog: '#dc9a6c',
  fogDensity: 0.006,
  clear: '#d48c62',
  tint: [1.05, 0.96, 0.92],
  ink: 0.40,
  bloom: 0.22,
  bloomThreshold: 1.15,
  grade: { exposure: 1.18, lift: 0.148, gain: 1.01, sat: 1.2, contrast: 1.06, warm: 0.06, liftTint: [0.94, 0.92, 1.06] },
  shadow: [40, 0, 14],
  sky: { top: '#3c529a', horizon: '#f69e5c', bottom: '#dc9a6c', clouds: 0.56, cloudCol: '#ffe0b4', stars: 0.1, moon: 0, bands: 0.25 },
  lamp: 0.35,
};

/** ACT 3 — Retro Abilene Cafeteria: 3:1 key:fill overhead-side diner modeling */
export const CAFETERIA: Look = {
  keyFillRatio: 3.0,
  faceContrastMinPct: 42,
  keyTempK: 4200,
  fillTempK: 6500,
  sunElevationDeg: 45,
  hemiSky: '#d8e6f0',
  hemiGround: '#685644',
  hemi: 0.86,
  envKind: 'cafeteria',
  env: 0.96,
  key: 2.62,
  keyColor: '#fff0c4',
  keyDir: new THREE.Vector3(0.68, 0.65, 0.34).normalize(),
  fog: '#706a56',
  fogDensity: 0.008,
  clear: '#585242',
  tint: [0.99, 1.01, 0.95],
  ink: 0.40,
  bloom: 0.16,
  bloomThreshold: 1.22,
  grade: { exposure: 1.25, lift: 0.122, gain: 1.02, sat: 1.14, contrast: 1.11, warm: 0.01, liftTint: [0.96, 0.98, 0.92] },
  shadow: [-40, 0, 11],
  sky: { top: '#3c5268', horizon: '#887860', bottom: '#706a56', clouds: 0.1, cloudCol: '#d8d0b8', stars: 0, moon: 0, bands: 0 },
  lamp: 0.65,
};

/** ACT 4 — Deep Indigo Night Porch + Glowing Warm Amber Lamp Pool: 3:1 key:fill */
export const PORCH_EVENING: Look = {
  keyFillRatio: 3.0,
  faceContrastMinPct: 46,
  keyTempK: 3000,
  fillTempK: 7500,
  sunElevationDeg: 22,
  hemiSky: '#5268cc',
  hemiGround: '#4c4a78',
  hemi: 1.06,
  envKind: 'night',
  env: 0.94,
  key: 2.38,
  keyColor: '#a6c0ff',
  keyDir: new THREE.Vector3(0.75, 0.38, 0.54).normalize(),
  fog: '#2c397a',
  fogDensity: 0.009,
  clear: '#1f295e',
  tint: [0.87, 0.9, 1.07],
  ink: 0.40,
  bloom: 0.24,
  bloomThreshold: 1.12,
  grade: { exposure: 1.16, lift: 0.188, gain: 0.98, sat: 1.18, contrast: 1.05, warm: -0.04, liftTint: [0.84, 0.86, 1.18] },
  shadow: [40, 0, 14],
  sky: { top: '#14205e', horizon: '#3f4fa4', bottom: '#2c397a', clouds: 0.3, cloudCol: '#3d4c96', stars: 0.95, moon: 0.9, bands: 0.35 },
  lamp: 0.68,
};


/** ACT 4B — Cool Crisp Indigo-Teal Twilight Finale (distinct HSV palette vs warm PORCH_EVENING for 14a->14b cut) */
export const PARADOX_FINALE: Look = {
  keyFillRatio: 3.1,
  faceContrastMinPct: 48,
  keyTempK: 6800,
  fillTempK: 8200,
  sunElevationDeg: 24,
  hemiSky: '#58c0ff',
  hemiGround: '#4a7094',
  hemi: 1.32,
  envKind: 'night',
  env: 1.26,
  key: 2.75,
  keyColor: '#9ad8ff',
  keyDir: new THREE.Vector3(-0.72, 0.44, 0.54).normalize(),
  fog: '#1e3a5f',
  fogDensity: 0.008,
  clear: '#162b48',
  tint: [0.76, 1.02, 1.18],
  ink: 0.40,
  bloom: 0.16,
  bloomThreshold: 1.18,
  grade: { exposure: 1.26, lift: 0.218, gain: 1.00, sat: 1.24, contrast: 1.04, warm: -0.14, liftTint: [0.76, 0.96, 1.22] },
  shadow: [40, 0, 14],
  sky: { top: '#0e284c', horizon: '#2a5888', bottom: '#1e3a5f', clouds: 0.25, cloudCol: '#386898', stars: 0.95, moon: 0.9, bands: 0.25 },
  lamp: 0.10,
};

export const TRIM: Partial<Grade> = {
  exposure: 1.02,
  gamma: 0.96,
  lift: 1.0,
  contrast: 1.10,
  sat: 1.18,
};

export function skyLight(renderer: THREE.WebGLRenderer) {
  const env = (top: string, horizon: string, ground: string, glows: [THREE.Vector3, string, number, number][]) => {
    const s = new THREE.Scene();
    const dome = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTop: { value: new THREE.Color(top) },
        uHor: { value: new THREE.Color(horizon) },
        uGround: { value: new THREE.Color(ground) },
      },
      vertexShader: /* glsl */ `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `uniform vec3 uTop, uHor, uGround; varying vec3 vDir;
        void main(){ float y = normalize(vDir).y;
          vec3 c = y > 0.0 ? mix(uHor, uTop, pow(y, 0.55)) : mix(uHor, uGround, smoothstep(0.0, 0.12, -y));
          gl_FragColor = vec4(c, 1.0); }`,
    });
    s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), dome));
    for (const [dir, color, size, i] of glows) {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(size, 16, 8),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(i) }),
      );
      m.position.copy(dir).setLength(40);
      s.add(m);
    }
    const pm = new THREE.PMREMGenerator(renderer);
    const tex = pm.fromScene(s, 0.02).texture;
    pm.dispose();
    return tex;
  };
  return {
    desert: env('#2478cc', '#b8dcf4', '#a67248', [[SUN_DIR, '#fff4d4', 4.5, 3.4]]),
    porch: env('#2a7ec8', '#c8e4f6', '#86684a', [[SUN_DIR, '#fff0d4', 4.0, 3.0]]),
    golden: env('#3a549e', '#f6a868', '#7c5048', [[new THREE.Vector3(0.88, 0.21, 0.42).normalize(), '#ffb870', 4.5, 3.2]]),
    cafeteria: env('#929474', '#e0dcb4', '#584a3c', [[new THREE.Vector3(0.5, 0.85, 0.2).normalize(), '#fff4c8', 6.0, 2.6]]),
    night: env('#1e2a6a', '#525ea8', '#2f2440', [
      [MOON_DIR, '#d8e4ff', 2.5, 2.8],
      [new THREE.Vector3(0.8, 0.25, 0.5), '#ffb866', 3.4, 2.6],
    ]),
  };
}
