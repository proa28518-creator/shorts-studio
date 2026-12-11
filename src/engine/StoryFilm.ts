// General-purpose data-driven Short film engine.
// Supports active character locomotion (posFrom -> posTo, turnFrom -> turnTo, armsFrom -> arms),
// 4-act storytelling lighting presets, word-locked cuts, and continuous camera motion.
import * as THREE from 'three';
import { Core, DEFAULT_GRADE, Grade } from './core';
import { Actor, Arms, Face, Pose } from './cast';
import { createSpecActor } from './characters/registry';
import { Sky } from './sky';
import { buildHdrEnvMaps, HdrEnvId } from './pbrAssets';
import { buildStoryWorld, BuiltStoryWorld, Vec3Tuple, WorldSpec } from './StoryWorld';
import { easeInOutCubic, easeInOutSine, easeOutCubic, lerp, noise1, remap, smoothstep } from './util';
import { Word } from '../types';

export type LookPresetId = 'day_vivid' | 'desert_hot' | 'sunset_warm' | 'night_lamp' | 'indoor_cozy' | 'diner_retro';

interface PresetLook {
  hemiSky: string;
  hemiGround: string;
  hemi: number;
  key: number;
  keyColor: string;
  keyDir: Vec3Tuple;
  fog: string;
  fogDensity: number;
  clear: string;
  tint: [number, number, number];
  ink: number;
  bloom: number;
  bloomThreshold: number;
  grade: Partial<Grade>;
  sky: { top: string; horizon: string; bottom: string; clouds: number; cloudCol: string; stars: number; moon: number; bands: number };
  lampScale: number;
}

const LOOK_PRESETS: Record<LookPresetId, PresetLook> = {
  day_vivid: {
    hemiSky: '#d8eefc',
    hemiGround: '#98826a',
    hemi: 1.2,
    key: 2.75,
    keyColor: '#fff4dc',
    keyDir: [0.55, 0.72, 0.42],
    fog: '#c8d8e8',
    fogDensity: 0.0045,
    clear: '#7ab8e8',
    tint: [1.0, 0.99, 0.97],
    ink: 0.74,
    bloom: 0.16,
    bloomThreshold: 1.18,
    grade: { exposure: 1.15, lift: 0.1, gain: 1.02, sat: 1.44, contrast: 1.07 },
    sky: { top: '#1e6ec8', horizon: '#a8d4f2', bottom: '#d8ccb8', clouds: 0.52, cloudCol: '#fffaf2', stars: 0, moon: 0, bands: 0 },
    lampScale: 0.15,
  },
  desert_hot: {
    hemiSky: '#d4ecff',
    hemiGround: '#b47c4c',
    hemi: 1.18,
    key: 2.95,
    keyColor: '#fff2d2',
    keyDir: [0.55, 0.72, 0.42],
    fog: '#dfb88c',
    fogDensity: 0.005,
    clear: '#7cb8e8',
    tint: [1.02, 0.99, 0.95],
    ink: 0.72,
    bloom: 0.18,
    bloomThreshold: 1.16,
    grade: { exposure: 1.13, lift: 0.095, gain: 1.03, sat: 1.46, contrast: 1.08, warm: 0.03 },
    sky: { top: '#1d6ec8', horizon: '#a6d4f2', bottom: '#e2bd92', clouds: 0.54, cloudCol: '#fffaf2', stars: 0, moon: 0, bands: 0 },
    lampScale: 0,
  },
  sunset_warm: {
    hemiSky: '#a2c6ff',
    hemiGround: '#6c4d52',
    hemi: 0.92,
    key: 2.86,
    keyColor: '#ffb066',
    keyDir: [0.88, 0.208, 0.42],
    fog: '#d99a74',
    fogDensity: 0.006,
    clear: '#d4906e',
    tint: [1.05, 0.96, 0.92],
    ink: 0.76,
    bloom: 0.22,
    bloomThreshold: 1.15,
    grade: { exposure: 1.15, lift: 0.105, gain: 1.02, sat: 1.5, contrast: 1.09, warm: 0.05 },
    sky: { top: '#3c529a', horizon: '#f69e5c', bottom: '#d99a74', clouds: 0.58, cloudCol: '#ffe0b4', stars: 0.1, moon: 0, bands: 0.25 },
    lampScale: 0.45,
  },
  night_lamp: {
    hemiSky: '#7888d8',
    hemiGround: '#544260',
    hemi: 1.08,
    key: 1.7,
    keyColor: '#c2d2ff',
    keyDir: [0.35, 0.55, -0.76],
    fog: '#4856a2',
    fogDensity: 0.007,
    clear: '#3a488c',
    tint: [0.98, 0.96, 1.0],
    ink: 0.82,
    bloom: 0.26,
    bloomThreshold: 1.1,
    grade: { exposure: 1.23, lift: 0.15, gain: 1.02, sat: 1.4, contrast: 1.06, liftTint: [0.94, 0.92, 1.1] },
    sky: { top: '#223482', horizon: '#6272c4', bottom: '#4856a2', clouds: 0.35, cloudCol: '#5e6eb8', stars: 0.95, moon: 0.85, bands: 0.35 },
    lampScale: 1.15,
  },
  indoor_cozy: {
    hemiSky: '#fff6e4',
    hemiGround: '#9a7c60',
    hemi: 1.05,
    key: 3.22,
    keyColor: '#fff0d0',
    keyDir: [0.72, 0.56, 0.4],
    fog: '#847060',
    fogDensity: 0.005,
    clear: '#6c5a4c',
    tint: [1.02, 1.0, 0.96],
    ink: 0.8,
    bloom: 0.2,
    bloomThreshold: 1.18,
    grade: { exposure: 1.29, lift: 0.145, gain: 1.04, sat: 1.4, contrast: 1.07, warm: 0.02 },
    sky: { top: '#2c3c6e', horizon: '#6e627e', bottom: '#5e4c3e', clouds: 0.2, cloudCol: '#988aa0', stars: 0.3, moon: 0, bands: 0 },
    lampScale: 1.1,
  },
  diner_retro: {
    hemiSky: '#edf2d6',
    hemiGround: '#725e4a',
    hemi: 1.06,
    key: 2.15,
    keyColor: '#f8f2cc',
    keyDir: [0.25, 0.88, 0.38],
    fog: '#706a56',
    fogDensity: 0.0085,
    clear: '#585242',
    tint: [0.99, 1.01, 0.94],
    ink: 0.8,
    bloom: 0.18,
    bloomThreshold: 1.2,
    grade: { exposure: 1.26, lift: 0.115, gain: 1.0, sat: 1.42, contrast: 1.08 },
    sky: { top: '#3c5268', horizon: '#887860', bottom: '#706a56', clouds: 0.1, cloudCol: '#d8d0b8', stars: 0, moon: 0, bands: 0 },
    lampScale: 0.9,
  },
};

export interface ActorPlacementSpec {
  role: string;
  pos: Vec3Tuple;
  /** Optional end position for active locomotion during the shot! */
  posTo?: Vec3Tuple;
  face: Face;
  arms?: Arms;
  /** Optional starting arm pose to transition smoothly from mid-shot */
  armsFrom?: Arms;
  turn?: number;
  /** Optional ending head turn angle so characters visibly look around / react */
  turnTo?: number;
  talk?: boolean;
  emanata?: number;
  flip?: boolean;
  walkSpeed?: number;
}

export interface StoryShotSpec {
  id: string;
  atWord?: string;
  occurrence?: number;
  wordIndex?: number;
  look: LookPresetId;
  dissolve?: boolean;
  camFrom: Vec3Tuple;
  camTo: Vec3Tuple;
  tgtFrom: Vec3Tuple;
  tgtTo: Vec3Tuple;
  fovFrom?: number;
  fovTo?: number;
  ease?: 'sine' | 'cubic' | 'out';
  hand?: number;
  aperture?: number;
  fStop?: number;
  actors: ActorPlacementSpec[];
}

export interface StorySpec {
  id: string;
  title: string;
  language?: string;
  cast: Record<string, { spec: string; height?: number }>;
  propScaleTable?: Record<string, { realHeightM: number; modelHeightM: number; ratioOfCharPct: number; deviationPct: number }>;
  world: WorldSpec;
  shots: StoryShotSpec[];
}

interface ResolvedShot extends StoryShotSpec {
  a: number;
  b: number;
}

const V = (t: Vec3Tuple) => new THREE.Vector3(t[0], t[1], t[2]);
const DISSOLVE_S = 9 / 30;

function resolveShots(shots: StoryShotSpec[], words: Word[]): { resolved: ResolvedShot[]; duration: number } {
  const duration = words.length ? words[words.length - 1].e + 0.45 : 30;
  const starts = shots.map((s, idx) => {
    if (idx === 0) return 0;
    if (s.wordIndex !== undefined && words[s.wordIndex]) return words[s.wordIndex].s;
    if (s.atWord) {
      const hits = words.filter((w) => w.w === s.atWord);
      const hit = hits[s.occurrence ?? 0];
      if (!hit) throw new Error(`StoryFilm: word "${s.atWord}" (#${s.occurrence ?? 0}) not found in words.json`);
      return hit.s;
    }
    return (idx / shots.length) * duration;
  });
  const resolved: ResolvedShot[] = shots.map((s, i) => ({
    ...s,
    a: starts[i],
    b: i + 1 < starts.length ? starts[i + 1] : duration,
  }));
  return { resolved, duration };
}

export function storyDuration(words: Word[]): number {
  return words.length ? words[words.length - 1].e + 0.45 : 30;
}

export class StoryFilm {
  core: Core;
  scene = new THREE.Scene();
  world: BuiltStoryWorld;
  sky = new Sky();
  cast: Record<string, Actor> = {};
  hemi = new THREE.HemisphereLight();
  key = new THREE.DirectionalLight('#ffffff', 1);
  fog = new THREE.FogExp2('#000000', 0.01);
  hdrEnv!: Record<HdrEnvId, THREE.Texture>;
  readonly shots: ResolvedShot[];
  readonly duration: number;
  private words: Word[];
  private placed = new Set<string>();
  private redraw = true;
  private curT = 0;

  static createFromSpec(spec: StorySpec, words: Word[]) {
    return (canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }) => new StoryFilm(canvas, o, spec, words);
  }

  private constructor(canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }, spec: StorySpec, words: Word[]) {
    this.core = new Core(canvas, o);
    this.hdrEnv = buildHdrEnvMaps(this.core.renderer);
    this.words = words;
    const { resolved, duration } = resolveShots(spec.shots, words);
    this.shots = resolved;
    this.duration = duration;

    const s = this.scene;
    s.fog = this.fog;
    s.add(this.hemi, this.key, this.key.target, this.sky.mesh);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.bias = -0.0003;
    this.key.shadow.normalBias = 0.025;
    this.key.shadow.camera.near = 1;
    this.key.shadow.camera.far = 140;
    this.sky.mat.uniforms.uMoonDir.value.set(-0.28, 0.34, -0.9).normalize();

    this.world = buildStoryWorld(s, spec.world);

    for (const [role, cfg] of Object.entries(spec.cast)) {
      const a = createSpecActor(cfg.spec, cfg.height);
      this.cast[role] = a;
      s.add(a.mesh, a.blob);
      a.hide();
    }
    this.core.collect(s);
  }

  private mouth(t: number) {
    for (const x of this.words) {
      if (t < x.s - 0.03 || t >= x.e) continue;
      const k = Math.floor((t - x.s + 0.03) * 15);
      const h = Math.abs(Math.sin(k * 12.9898 + x.s * 78.233) * 43758.5453) % 1;
      return k === 0 ? 2 : h < 0.4 ? 3 : h < 0.65 ? 2 : h < 0.85 ? 4 : 1;
    }
    return 1;
  }

  private shotsAt(t: number): [ResolvedShot, number][] {
    const out: [ResolvedShot, number][] = [];
    for (let i = 0; i < this.shots.length; i++) {
      const s = this.shots[i];
      const inD = s.dissolve ? DISSOLVE_S / 2 : 0;
      const outD = this.shots[i + 1]?.dissolve ? DISSOLVE_S / 2 : 0;
      if (t < s.a - inD || t >= s.b + outD) continue;
      let w = 1;
      if (inD > 0 && t < s.a + inD) w = remap(t, s.a - inD, s.a + inD);
      if (outD > 0 && t > s.b - outD) w = Math.min(w, 1 - remap(t, s.b - outD, s.b + outD));
      if (w > 0.001) out.push([s, w]);
    }
    if (!out.length) out.push([this.shots[this.shots.length - 1], 1]);
    return out;
  }

  private renderShot(shot: ResolvedShot, t: number, weight: number) {
    const u = remap(t, shot.a, shot.b);
    const easeFn = shot.ease === 'cubic' ? easeInOutCubic : shot.ease === 'out' ? easeOutCubic : easeInOutSine;
    const k = easeFn(u);
    const pos = V(shot.camFrom).lerp(V(shot.camTo), k);
    const tgt = V(shot.tgtFrom).lerp(V(shot.tgtTo), k);
    const fov = lerp(shot.fovFrom ?? 46, shot.fovTo ?? shot.fovFrom ?? 44, k);

    const hk = shot.hand ?? 0.9;
    const d = pos.distanceTo(tgt);
    const a = 0.005 * hk;
    const yaw = (noise1(t * 2.4, 21) + 0.55 * noise1(t * 5.2, 22)) * a;
    const pitch = (noise1(t * 2.1, 23) + 0.55 * noise1(t * 4.5, 24)) * a * 0.8;
    const fw = tgt.clone().sub(pos).normalize();
    const r = fw.clone().cross(new THREE.Vector3(0, 1, 0)).normalize();
    const up = r.clone().cross(fw).normalize();
    tgt.addScaledVector(r, yaw * d).addScaledVector(up, pitch * d);

    const cam = this.core.camera;
    cam.fov = fov;
    cam.updateProjectionMatrix();
    cam.position.copy(pos);
    cam.up.set(0, 1, 0);
    cam.lookAt(tgt);
    cam.rotateZ(noise1(t * 1.2, 25) * 0.0035 * hk);
    cam.updateMatrixWorld();

    for (const w of this.world.wheels) w.rotation.x = t * 12;
    for (const c of this.world.cars) c.position.y = Math.sin(t * 24) * 0.012;
    for (const ch of this.world.clockHands) {
      ch.min.rotation.z = -t * 5.2;
      ch.hour.rotation.z = -t * 0.45;
    }

    this.placed.clear();
    this.curT = t;
    const roleKeys = Object.keys(this.cast);
    for (const ap of shot.actors) {
      const actor = this.cast[ap.role];
      if (!actor) continue;
      // Active character locomotion (walking / stepping across mark)
      const pNow = ap.posTo ? V(ap.pos).lerp(V(ap.posTo), easeInOutSine(u)) : V(ap.pos);
      const isMoving = Boolean(ap.posTo && V(ap.pos).distanceTo(V(ap.posTo)) > 0.08);
      actor.place(pNow.x, pNow.y, pNow.z, cam, ap.flip ?? false);
      if (this.redraw) {
        const ph = 1.7 * (roleKeys.indexOf(ap.role) + 1);
        const closed = ap.face === 'laugh' || ap.face === 'sleepy' || ap.face === 'blow';
        const turnVal = ap.turnTo !== undefined ? lerp(ap.turn ?? 0, ap.turnTo, easeInOutSine(u)) : (ap.turn ?? 0) + 0.08 * Math.sin(t * 1.4 + ph);
        const armTransition = ap.armsFrom ? smoothstep(shot.a + 0.2, shot.a + 0.85, t) : 1;
        const pose: Pose = {
          face: ap.face,
          arms: ap.arms ?? 'down',
          armsFrom: ap.armsFrom,
          armsK: armTransition,
          turn: turnVal,
          emanata: ap.emanata,
          talk: ap.talk ? this.mouth(t) : 1,
          walk: ap.walkSpeed ? (t * ap.walkSpeed) % 1 : isMoving ? (t * 2.1) % 1 : undefined,
          tilt: 0.055 * Math.sin(t * 1.8 + ph) + 0.02 * Math.sin(t * 3.3 + 2 * ph),
          lean: 0.024 * Math.sin(t * 1.2 + 3 * ph),
          bob: 2.8 * Math.sin(t * 2.5 + ph),
          blink: !closed && (t + ph * 0.61) % 3.2 < 0.09,
        };
        actor.draw(pose);
      }
      this.placed.add(ap.role);
    }
    for (const kRole of roleKeys) if (!this.placed.has(kRole)) this.cast[kRole].hide();

    const look = LOOK_PRESETS[shot.look] ?? LOOK_PRESETS.day_vivid;
    this.hemi.color.set(look.hemiSky);
    this.hemi.groundColor.set(look.hemiGround);
    const hdrKey: HdrEnvId = shot.look === 'sunset_warm' ? 'golden' : shot.look === 'night_lamp' ? 'night' : 'day';
    this.scene.environment = this.hdrEnv[hdrKey];
    this.scene.environmentIntensity = shot.look === 'night_lamp' ? 0.95 : 1.18;
    this.hemi.intensity = look.hemi * 0.45;
    this.key.color.set(look.keyColor);
    this.key.intensity = look.key;
    this.key.target.position.set(tgt.x, 0, tgt.z);
    this.key.position.set(tgt.x, 0, tgt.z).addScaledVector(V(look.keyDir).normalize(), 55);
    const sc = this.key.shadow.camera;
    if (sc.right !== 16) {
      sc.left = sc.bottom = -16;
      sc.right = sc.top = 16;
      sc.updateProjectionMatrix();
    }
    this.fog.color.set(look.fog);
    this.fog.density = look.fogDensity;

    const uSky = this.sky.mat.uniforms;
    uSky.uTime.value = t;
    uSky.uTop.value.set(look.sky.top);
    uSky.uHorizon.value.set(look.sky.horizon);
    uSky.uBottom.value.set(look.sky.bottom);
    uSky.uCloudCol.value.set(look.sky.cloudCol);
    [uSky.uClouds.value, uSky.uStars.value, uSky.uMoon.value, uSky.uBands.value, uSky.uRanges.value] = [
      look.sky.clouds,
      look.sky.stars,
      look.sky.moon,
      look.sky.bands,
      0,
    ];
    this.sky.mesh.position.copy(pos);

    for (const lp of this.world.lamps) {
      lp.light.intensity = lp.baseIntensity * look.lampScale;
      lp.glass.emissiveIntensity = 2.4 * look.lampScale;
    }
    for (const aActor of Object.values(this.cast)) {
      (aActor.colorMat.uniforms.uTint.value as THREE.Color).setRGB(...look.tint);
    }

    this.scene.updateMatrixWorld();
    this.core.view(this.scene, weight, {
      clear: new THREE.Color(look.clear),
      ink: look.ink,
      inkFar: 65,
      bloom: look.bloom,
      bloomThreshold: look.bloomThreshold,
      focus: pos.distanceTo(tgt),
      aperture: shot.aperture ?? 0,
      fStop: shot.fStop,
    });
  }

  frame(t: number, fps: number, quality: number) {
    const shots = this.shotsAt(t);
    const two = shots.length === 2;
    this.core.begin();
    shots.forEach(([shot, w], li) => {
      this.core.setLayer(two ? li : 0);
      const n = quality > 0 ? 2 : 1;
      const shutter = 0.22 / fps;
      for (let s = 0; s < n; s++) {
        this.redraw = s === 0;
        this.renderShot(shot, n > 1 ? t + ((s + 0.5) / n - 0.5) * shutter : t, (two ? 1 : w) / n);
      }
    });
    this.core.setLayer(0);
    const gradeOf = (s: ResolvedShot): Grade => ({
      ...DEFAULT_GRADE,
      ...(LOOK_PRESETS[s.look]?.grade ?? {}),
    });
    if (two) {
      const [[s0, w0], [s1, w1]] = shots;
      this.core.finish(gradeOf(s0), gradeOf(s1), w1 / Math.max(1e-6, w0 + w1));
    } else {
      this.core.finish(gradeOf(shots[0][0]));
    }
  }

  dispose() {
    this.core.dispose();
  }
}
