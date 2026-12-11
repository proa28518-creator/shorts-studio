import * as THREE from 'three';
import { staticFile } from 'remotion';

export type PbrMaterialId =
  | 'wood_porch'
  | 'brick_wall'
  | 'plaster_tile'
  | 'fabric_weave'
  | 'metal_paint'
  | 'asphalt_road'
  | 'desert_grass'
  | 'checker_floor'
  | 'clapboard_siding'
  | 'brick_facade';

export type HdrEnvId = 'day' | 'golden' | 'night';

const PBR_IDS: PbrMaterialId[] = [
  'wood_porch',
  'brick_wall',
  'plaster_tile',
  'fabric_weave',
  'metal_paint',
  'asphalt_road',
  'desert_grass',
  'checker_floor',
  'clapboard_siding',
  'brick_facade',
];

const HDR_IDS: HdrEnvId[] = ['day', 'golden', 'night'];

interface LoadedPbrImages {
  albedo: HTMLImageElement;
  roughness: HTMLImageElement;
  normal: HTMLImageElement;
}

const pbrImageCache: Partial<Record<PbrMaterialId, LoadedPbrImages>> = {};
const hdrImageCache: Partial<Record<HdrEnvId, HTMLImageElement>> = {};
let preloadPromise: Promise<void> | null = null;

function loadImg(relPath: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(new Error(`Failed to load texture ${relPath}: ${String(e)}`));
    img.src = staticFile(relPath);
  });
}

/** Preloads all 8 Nano Banana 3 PBR sets (24 maps) + 3 equirectangular 360 HDR maps before frame 0. */
export function preloadPbrAndHdrAssets(): Promise<void> {
  if (!preloadPromise) {
    const jobs: Promise<void>[] = [];
    for (const id of PBR_IDS) {
      jobs.push(
        Promise.all([
          loadImg(`textures/pbr/${id}/albedo.jpg`),
          loadImg(`textures/pbr/${id}/roughness.jpg`),
          loadImg(`textures/pbr/${id}/normal.jpg`),
        ]).then(([albedo, roughness, normal]) => {
          pbrImageCache[id] = { albedo, roughness, normal };
        }),
      );
    }
    for (const id of HDR_IDS) {
      jobs.push(
        loadImg(`textures/hdr/${id}.jpg`).then((img) => {
          hdrImageCache[id] = img;
        }),
      );
    }
    preloadPromise = Promise.all(jobs).then(() => undefined);
  }
  return preloadPromise;
}

function makeTex(img: HTMLImageElement, repeat: [number, number], srgb: boolean): THREE.Texture {
  const tex = new THREE.Texture(img);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = 8;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface PbrMatOpts {
  repeat?: [number, number];
  tint?: string;
  roughness?: number;
  metalness?: number;
  normalScale?: number;
  envMapIntensity?: number;
  clearcoat?: number;
  clearcoatRoughness?: number;
}

/** Builds a full Three.js PBR material (Albedo + Roughness + Normal) from Nano Banana 3 textures. */
export function pbrMaterial(id: PbrMaterialId, opts: PbrMatOpts = {}): THREE.MeshStandardMaterial {
  const imgs = pbrImageCache[id];
  const repeat = opts.repeat ?? [2, 2];
  const ns = opts.normalScale ?? 0.9;

  if (!imgs) {
    return new THREE.MeshStandardMaterial({
      color: opts.tint ?? '#cccccc',
      roughness: opts.roughness ?? 0.75,
      metalness: opts.metalness ?? 0.05,
    });
  }

  const map = makeTex(imgs.albedo, repeat, true);
  const roughnessMap = makeTex(imgs.roughness, repeat, false);
  const normalMap = makeTex(imgs.normal, repeat, false);

  if (opts.clearcoat && opts.clearcoat > 0) {
    return new THREE.MeshPhysicalMaterial({
      color: opts.tint ?? '#ffffff',
      map,
      roughnessMap,
      normalMap,
      normalScale: new THREE.Vector2(ns, ns),
      roughness: opts.roughness ?? 0.35,
      metalness: opts.metalness ?? 0.45,
      clearcoat: opts.clearcoat,
      clearcoatRoughness: opts.clearcoatRoughness ?? 0.14,
      envMapIntensity: opts.envMapIntensity ?? 1.45,
    });
  }

  return new THREE.MeshStandardMaterial({
    color: opts.tint ?? '#ffffff',
    map,
    roughnessMap,
    normalMap,
    normalScale: new THREE.Vector2(ns, ns),
    roughness: opts.roughness ?? 0.85,
    metalness: opts.metalness ?? 0.05,
    envMapIntensity: opts.envMapIntensity ?? 1.0,
  });
}

/** Converts the 3 Nano Banana 3 360-degree equirectangular HDR maps via PMREMGenerator for scene.environment. */
export function buildHdrEnvMaps(renderer: THREE.WebGLRenderer): Record<HdrEnvId, THREE.Texture> {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const out = {} as Record<HdrEnvId, THREE.Texture>;
  for (const id of HDR_IDS) {
    const img = hdrImageCache[id];
    if (img) {
      const eq = new THREE.Texture(img);
      eq.mapping = THREE.EquirectangularReflectionMapping;
      eq.colorSpace = THREE.SRGBColorSpace;
      eq.needsUpdate = true;
      out[id] = pmrem.fromEquirectangular(eq).texture;
      eq.dispose();
    } else {
      const fallbackScene = new THREE.Scene();
      fallbackScene.background = new THREE.Color(id === 'night' ? '#1e2860' : id === 'golden' ? '#e8965c' : '#7cb8e8');
      out[id] = pmrem.fromScene(fallbackScene, 0.04).texture;
    }
  }
  pmrem.dispose();
  return out;
}
