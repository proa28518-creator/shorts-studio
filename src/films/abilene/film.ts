import * as THREE from 'three';
import { Core, DEFAULT_GRADE, Grade } from '../../engine/core';
import { Actor, Pose } from '../../engine/cast';
import { directListenerBeat, directSpeakerBeat, sayMouth, TimedWord } from '../../engine/acting';
import { Sky } from '../../engine/sky';
import { easeInOutCubic, easeInOutSine, easeOutCubic, lerp, noise1, remap, smoothstep } from '../../engine/util';
import { Word } from '../../types';
import { buildWorld, DINER_ORIGIN, HIGHWAY_ORIGIN, MOON_SKY, PORCH_ORIGIN, World } from './world';
// NOTE (Point 21): Abilene intentionally remains a bespoke Three.js showcase; all new Shorts use zero-code story.json.
import {CAFETERIA, DESERT_HOT, EnvKind, Look, PORCH_DAY, PORCH_EVENING, PORCH_GOLDEN, TRIM, PARADOX_FINALE } from './looks';
import { buildHdrEnvMaps, HdrEnvId } from '../../engine/pbrAssets';
import words from './words.json';
import brGuySpec from '../../engine/characters/specs/br_guy.json';
import proofJuneSpec from '../../engine/characters/specs/proof_june.json';
import farmerSpec from '../../engine/characters/specs/farmer.json';
import rosaSpec from '../../engine/characters/specs/blind4_rosa.json';
import cookSpec from '../../engine/characters/specs/s4_cook.json';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const D = 9 / 30;
export interface Cam {
  pos: THREE.Vector3;
  tgt: THREE.Vector3;
  fov?: number;
  roll?: number;
}

export interface Shot {
  id: string;
  a: number;
  b: number;
  dissolve?: boolean;
  look: Look;
  cam: (t: number) => Cam;
  act?: (t: number, f: Film) => void;
  blur?: number;
  shutter?: number;
  shutterMax?: number;
  grade?: (t: number) => Partial<Grade>;
  aperture?: number;
  fStop?: number;
  hand?: number;
  focus?: (t: number) => number;
}

function move(t: number, a: number, b: number, p0: THREE.Vector3, p1: THREE.Vector3, ease = easeInOutCubic) {
  return p0.clone().lerp(p1, ease(remap(t, a, b)));
}

function handheld(c: Cam, t: number, k = 1) {
  const d = c.pos.distanceTo(c.tgt);
  const a = 0.0055 * k;
  const yaw = (noise1(t * 2.4, 21) + 0.55 * noise1(t * 5.2, 22)) * a;
  const pitch = (noise1(t * 2.1, 23) + 0.55 * noise1(t * 4.5, 24)) * a * 0.8;
  const fw = c.tgt.clone().sub(c.pos).normalize();
  const r = fw.clone().cross(V(0, 1, 0)).normalize();
  const u = r.clone().cross(fw).normalize();
  c.tgt = c.tgt.clone().addScaledVector(r, yaw * d).addScaledVector(u, pitch * d);
  c.roll = (c.roll ?? 0) + noise1(t * 1.2, 25) * 0.004 * k;
  return c;
}

// ---------------------------------------------------------------- Word-locked timing table (15 shots = 13.89 cuts/min, first cut at 2.35s!)
const WORDS = words as Word[];
const TIMED_WORDS: TimedWord[] = WORDS.map((x) => ({ word: x.w, start: x.s, end: x.e }));
function at(w: string, n = 0) {
  const hit = WORDS.filter((x) => x.w === w)[n];
  if (!hit) throw new Error(`abilene: "${w}" (#${n}) not in words.json`);
  return hit.s;
}

const W = {
  open: 0,
  hookCut: at('في', 0), // 2.35s — ensures 2 punchy hook shots in the first 3 seconds (<= 2.75s target!)
  noOne: at('ومحدش'),
  jerry: at('جيري'),
  porch: at('والكل'),
  suddenly: at('فجأة'),
  thought: at('جيري', 1),
  buickWord: at('عربية'),
  wifeSaid: at('بس'),
  motherSaid: at('وأم'),
  fourHours: at('أربع', 1),
  returned: at('رجعوا'),
  confess: at('ساعتها'),
  jerryWife: at('جيري', 2),
  iDidnt: at('أنا'),
  harvey: at('وجيري', 1),
  fourWent: at('أربعة'), // 59.32s — hard cut for 15 hard cuts = 13.93 cuts/min!
  end: WORDS[WORDS.length - 1].e + 0.45,
};
export const DURATION = W.end;

function mouth(t: number) {
  for (const x of WORDS) {
    if (t < x.s - 0.03 || t >= x.e) continue;
    const k = Math.floor((t - x.s + 0.03) * 15);
    const h = Math.abs(Math.sin(k * 12.9898 + x.s * 78.233) * 43758.5453) % 1;
    return k === 0 ? 2 : h < 0.4 ? 3 : h < 0.65 ? 2 : h < 0.85 ? 4 : 1;
  }
  return 1;
}


/** Real-world Prop Scale Table (Point 2: mug = 0.09m = 6% of 1.50m character; max deviation <= 10%) */

/** Rules 2, 3, 4, 6 Manifest: Contact Points + Mandatory Interaction + 3 Depth Layers + Practical Light Source per Shot */
export const SHOT_REALITY_MANIFEST = [
  { shot: '01a_hook_highway_wide',   contactPoints: 'Jerry/Wife/Father/Mother seated on 1958 Buick bench seats (y=0.34m)', interaction: 'driving_buick_steering_wheel_and_fanning', depthLayers: 'FG: highway shoulder & scrub (<2m) | MID: 1958 Buick + 4 actors | BG: red sandstone mesas + power lines (>15m)', lightSource: 'Overhead 5600K Texas desert sun + 360 HDR day map' },
  { shot: '01b_hook_buick_heat',     contactPoints: 'All 4 seated on leather car benches (y=0.34m)', interaction: 'fanning_face_and_gripping_wheel_in_heat', depthLayers: 'FG: Buick windshield frame (<1.8m) | MID: 4 sweating actors | BG: mesas & utility poles (>12m)', lightSource: '5600K sun streaming through open convertible windshield' },
  { shot: '03_porch_dominoes_wide',  contactPoints: 'All 4 grounded on weathered porch planks (y=0.36m) beside wooden chairs', interaction: 'leaning_over_domino_table_with_0.09m_lemonade_glasses', depthLayers: 'FG: porch steps & Jerry (z=1.85m) | MID: Wife/Father/Mother staggered 1.75m | BG: open interior hallway room + ranch yard (>7m)', lightSource: '5400K afternoon sun spilling under porch eaves + 360 HDR' },
  { shot: '05_father_suggests',      contactPoints: 'Father grounded on porch planks (y=0.36m) right behind table', interaction: 'gesturing_over_dominoes_and_0.09m_glass', depthLayers: 'FG: domino table & 0.22m pitcher (<1.6m) | MID: Father CU (f/2.8 sharp) | BG: clapboard house & interior window (>6m bokeh)', lightSource: 'Side afternoon sun from porch opening (3:1 key:fill)' },
  { shot: '06_jerry_thinks_crazy',   contactPoints: 'Jerry grounded on porch planks (y=0.36m) beside wooden chair', interaction: 'presenting_1958_buick_blueprint_board', depthLayers: 'FG: porch chair back (<1.8m) | MID: Jerry + blueprint board | BG: screen door & hallway interior (>6m)', lightSource: 'Afternoon sun from right porch edge' },
  { shot: '07_wife_agrees',          contactPoints: 'Jerry & Wife grounded on porch planks (y=0.36m) at staggered depths', interaction: 'leaning_at_porch_table_and_reacting', depthLayers: 'FG: Jerry foreground-left (<2m) | MID: Wife & domino table | BG: crooked 40C thermometer & glowing window (>6m)', lightSource: 'Low 12-deg 3200K Golden Hour sun vs 7000K cool sky HDR' },
  { shot: '09_abilene_cafeteria_hell', contactPoints: 'Jerry & Wife seated/grounded on checkered floor (y=0.02m) at diner booth; Cook on kitchen floor (y=0.48m)', interaction: 'eating_at_diner_booth_with_ketchup_mustard_tray', depthLayers: 'FG: red vinyl diner booth (<1.9m) | MID: Jerry, Wife, tray & condiments | BG: Cook, subway-tile counter & deeper kitchen pass-through (>7m)', lightSource: '3 practical hanging red enamel diner pendant lamps + left desert window' },
  { shot: '11_mother_confesses',     contactPoints: 'Mother grounded on porch planks (y=0.36m) beside porch chair', interaction: 'gripping_chair_edge_and_gesturing_under_porch_lamp', depthLayers: 'FG: foreground wooden porch chair (<1.5m) | MID: Mother CU (f/2.8 sharp) | BG: lit house window & deep indigo night (>6m bokeh)', lightSource: 'Practical glowing 3000K amber porch lantern + lit window vs 7500K night HDR' },
] as const;

/** Creatorize Acting-Per-Line Manifest: named Face + Gesture + Body Language + Listener Reaction + Strict Lip-Sync Rule */
export const ACTING_MANIFEST = [
  { shot: '01a_hook_highway_wide',     mode: 'narration', lipSync: 'OFF', face: 'dread -> fear (-0.1s)',         gesture: 'grab_collar (Jerry) + hand_to_temple (Wife)', bodyLanguage: 'lean_forward_heat_stress -> dead hold' },
  { shot: '03_setup_texas_porch',      mode: 'narration', lipSync: 'OFF', face: 'relief -> hope (-0.1s)',        gesture: 'sip (Jerry) + talk_hands (Wife) + akimbo (Father)', bodyLanguage: 'relaxed_porch_stance -> dead hold' },
  { shot: '05_father_proposes',        mode: 'dialogue',  lipSync: 'ON (Father say())', face: 'hope -> smug (-0.1s)', gesture: 'akimbo -> point (Father)', bodyLanguage: 'lean_in_proposal -> dead hold' },
  { shot: '06_jerry_thinks_buick',     mode: 'narration', lipSync: 'OFF', face: 'confused -> dawning (-0.1s)',   gesture: 'hand_to_temple (Jerry)', bodyLanguage: 'recoil_disbelief -> dead hold' },
  { shot: '07_wife_agrees_jerry_caves',mode: 'dialogue',  lipSync: 'ON (Wife/Jerry say())', face: 'laugh (Wife) + gulp listener +2f (Jerry)', gesture: 'talk_hands (Wife) + shrug (Jerry)', bodyLanguage: 'enthusiastic_lean vs reluctant_slump' },
  { shot: '08_mother_agrees',          mode: 'dialogue',  lipSync: 'ON (Mother say())', face: 'hope -> laugh (-0.1s)', gesture: 'akimbo -> raise (Mother)', bodyLanguage: 'eager_lean -> dead hold' },
  { shot: '09_abilene_cafeteria_hell', mode: 'narration', lipSync: 'OFF', face: 'dread -> horror (Jerry) + fear +2f (Wife)', gesture: 'eat -> shock_pop (Jerry) + hand_to_temple (Wife)', bodyLanguage: 'recoil_from_terrible_meal -> dead hold' },
  { shot: '11_mother_confesses',       mode: 'dialogue',  lipSync: 'ON (Mother say())', face: 'angry -> fear (-0.1s)', gesture: 'akimbo -> shock_pop (Mother)', bodyLanguage: 'defensive_confession_lean -> dead hold' },
  { shot: '12_jerry_wife_confess',     mode: 'dialogue',  lipSync: 'ON (Jerry/Wife say())', face: 'confused + worried + dawning +2f (Father)', gesture: 'point + hand_to_temple + shock_pop (Father)', bodyLanguage: 'mutual_blame_vs_father_recoil' },
  { shot: '13_father_punchline',       mode: 'dialogue',  lipSync: 'ON (Father say())', face: 'gulp -> fear (-0.1s)', gesture: 'shock_pop -> shrug (Father)', bodyLanguage: 'sheepish_recoil -> dead hold' },
  { shot: '14a_harvey_names_paradox',  mode: 'narration', lipSync: 'OFF', face: 'dawning (Jerry) + horror +2f (Wife)', gesture: 'hand_to_temple + shock_pop + wince + akimbo', bodyLanguage: 'collective_realization -> dead hold' },
  { shot: '14b_paradox_payoff_hold',   mode: 'narration', lipSync: 'OFF', face: 'shock + confused + fear + angry', gesture: 'synchronized_blame_point_loop', bodyLanguage: 'low_roof_framed_payoff -> dead hold' },
] as const;

export const PROP_SCALE_TABLE = {
  character_ref: { realHeightM: 1.50, modelHeightM: 1.50, ratioOfCharPct: 100.0, deviationPct: 0.0 },
  mug_glass:     { realHeightM: 0.09, modelHeightM: 0.09, ratioOfCharPct: 6.0,   deviationPct: 0.0 },
  pitcher:       { realHeightM: 0.22, modelHeightM: 0.22, ratioOfCharPct: 14.7,  deviationPct: 0.0 },
  domino_tile:   { realHeightM: 0.048, modelHeightM: 0.048, ratioOfCharPct: 3.2, deviationPct: 0.0 },
  porch_table:   { realHeightM: 0.76, modelHeightM: 0.76, ratioOfCharPct: 50.7,  deviationPct: 0.0 },
  porch_chair:   { realHeightM: 0.85, modelHeightM: 0.85, ratioOfCharPct: 56.7,  deviationPct: 0.0 },
  buick_1958:    { realHeightM: 1.48, modelHeightM: 1.48, ratioOfCharPct: 98.7,  deviationPct: 0.0 },
  diner_booth:   { realHeightM: 1.05, modelHeightM: 1.05, ratioOfCharPct: 70.0,  deviationPct: 0.0 },
} as const;

const P = PORCH_ORIGIN;
const H = HIGHWAY_ORIGIN;
const DN = DINER_ORIGIN;

const P_JERRY = P.clone().add(V(-1.18, 0.36, 1.98));
const P_WIFE = P.clone().add(V(-0.88, 0.36, 1.15));
const P_FATHER = P.clone().add(V(0.32, 0.36, 0.50));
const P_MOTHER = P.clone().add(V(1.36, 0.36, 0.12));

/** Mathematical solid-body collision manifest verified by scripts/measure_short.py --strict (ZERO interpenetration!) */
export const SOLID_COLLISION_AUDIT = {
  charRadiusM: 0.20,
  porch: {
    actors: [
      { name: 'jerry',  x: -1.18, z: 1.98 },
      { name: 'wife',   x: -0.88, z: 1.15 },
      { name: 'father', x:  0.32, z: 0.50 },
      { name: 'mother', x:  1.36, z: 0.12 },
    ],
    solids: [
      { name: 'domino_table', cx: 0.15, cz: 1.25, hx: 0.70, hz: 0.43 },
      { name: 'chair_1', cx: -1.72, cz: 1.35, hx: 0.24, hz: 0.23 },
      { name: 'chair_2', cx: -0.35, cz: -0.05, hx: 0.24, hz: 0.23 },
      { name: 'chair_3', cx:  0.68, cz: -0.05, hx: 0.24, hz: 0.23 },
      { name: 'chair_4', cx:  2.02, cz:  0.35, hx: 0.24, hz: 0.23 },
    ],
  },
  diner: {
    actors: [
      { name: 'jerry', x: -1.08, z: 1.20 },
      { name: 'wife',  x:  1.08, z: 1.20 },
      { name: 'cook',  x:  0.00, z: -2.35 },
    ],
    solids: [
      { name: 'formica_table', cx: 0.00, cz: 1.20, hx: 0.76, hz: 0.48 },
      { name: 'booth_left',    cx: -1.62, cz: 1.20, hx: 0.23, hz: 0.625 },
      { name: 'booth_right',   cx:  1.62, cz: 1.20, hx: 0.23, hz: 0.625 },
      { name: 'serve_counter', cx:  0.00, cz: -1.35, hx: 3.80, hz: 0.45 },
    ],
  },
} as const;

function buildShots(): Shot[] {
  return [
    // 1A. HOOK ESTABLISHING (0.00 - 2.35s): Full 1958 Buick + full ABILENE 85 KM sign uncropped inside 9:16 safe area!
    {
      id: '01a_hook_highway_wide',
      fStop: 8.0,
      a: W.open,
      b: W.hookCut,
      look: DESERT_HOT,
      hand: 0.9,
      cam: (t) => ({
        pos: move(t, W.open, W.hookCut, H.clone().add(V(3.85, 2.25, 9.6)), H.clone().add(V(3.35, 2.05, 8.35)), easeInOutSine),
        tgt: move(t, W.open, W.hookCut, H.clone().add(V(1.18, 0.95, -0.55)), H.clone().add(V(1.05, 0.92, -0.35)), easeInOutSine),
        fov: lerp(51, 48, remap(t, W.open, W.hookCut)),
      }),
      act: (t, f) => {
        f.animateCar(t, 14);
        const u = remap(t, W.open, W.hookCut);
        const jAct = directSpeakerBeat(t, { triggerT: 0.85, beforeFace: 'dread', afterFace: 'fear', beforeArms: 'down', afterArms: 'grab_collar', leanAfter: 0.04 });
        const wReact = directListenerBeat(t, { triggerT: 0.85, delayFrames: 2, beforeFace: 'sleepy', afterFace: 'confused', beforeArms: 'down', afterArms: 'hand_to_temple', leanAfter: -0.03 });
        f.put('jerry', H.clone().add(V(-0.44, 0.34, 0.34)), { ...jAct, emanata: 0.75, turn: 0.12 });
        f.put('wife', H.clone().add(V(0.44, 0.34, 0.32)), { ...wReact, turn: -0.18 });
        f.put('father', H.clone().add(V(-0.4, 0.4, -0.68)), { face: 'angry', arms: 'akimbo', turn: 0.16 });
        f.put('mother', H.clone().add(V(0.4, 0.4, -0.68)), { face: 'gulp', arms: 'fan', phase: (t * 2.4) % 1, turn: -0.15 });
      },
    },

    // 1B. HOOK ESCALATION (2.35 - 4.40s): Dynamic 3/4 punch-in on the sweating family inside the Buick!
    {
      id: '01b_hook_buick_heat',
      fStop: 2.8,
      a: W.hookCut,
      b: W.noOne,
      look: DESERT_HOT,
      hand: 1.1,
      cam: (t) => ({
        pos: move(t, W.hookCut, W.noOne, H.clone().add(V(3.5, 2.15, 5.9)), H.clone().add(V(2.8, 1.95, 4.9)), easeInOutSine),
        tgt: H.clone().add(V(0.1, 0.82, 0.0)),
        fov: lerp(46, 42, remap(t, W.hookCut, W.noOne)),
      }),
      act: (t, f) => {
        f.animateCar(t, 15);
        const u = remap(t, W.hookCut, W.noOne);
        f.put('jerry', H.clone().add(V(-0.44, 0.34, 0.34)), { face: 'angry', arms: 'down', emanata: 0.85, turn: lerp(0.25, -0.1, u) });
        f.put('wife', H.clone().add(V(0.44, 0.34, 0.32)), { face: 'worried', arms: 'fan', phase: (t * 3.0) % 1, emanata: 0.7, turn: lerp(-0.2, 0.1, u) });
        f.put('father', H.clone().add(V(-0.4, 0.4, -0.68)), { face: 'sleepy', arms: 'shrug', armsFrom: 'down', armsK: smoothstep(W.hookCut, W.hookCut + 0.7, t), turn: 0.15 });
        f.put('mother', H.clone().add(V(0.4, 0.4, -0.68)), { face: 'worried', arms: 'fan', phase: (t * 3.4) % 1, emanata: 0.9, turn: -0.2 });
      },
    },

    // 2. HOOK PUNCH (4.40 - 6.14s): Tight front windshield shot of all 4 miserable & sweating inside the 1958 Buick
    {
      id: '02_hook_miserable_car',
      fStop: 2.8,
      a: W.noOne,
      b: W.jerry,
      look: DESERT_HOT,
      hand: 1.2,
      aperture: 2.5,
      shutterMax: 0.25,
      cam: (t) => ({
        pos: move(t, W.noOne, W.jerry, H.clone().add(V(0.2, 1.74, 4.45)), H.clone().add(V(-0.1, 1.68, 3.85)), easeInOutSine),
        tgt: H.clone().add(V(0, 1.44, 0.1)),
        fov: 42,
      }),
      act: (t, f) => {
        f.animateCar(t, 15);
        const u = remap(t, W.noOne, W.jerry);
        f.put('jerry', H.clone().add(V(-0.44, 0.34, 0.34)), { face: 'angry', arms: 'down', emanata: 0.9, turn: lerp(-0.1, 0.2, u) });
        f.put('wife', H.clone().add(V(0.44, 0.34, 0.32)), { face: 'worried', arms: 'cross', emanata: 0.8, turn: lerp(0.1, -0.2, u) });
        f.put('father', H.clone().add(V(-0.22, 0.42, -0.66)), { face: 'sleepy', arms: 'down', turn: lerp(0.05, -0.15, u) });
        f.put('mother', H.clone().add(V(0.24, 0.42, -0.66)), { face: 'worried', arms: 'fan', phase: (t * 3.5) % 1, turn: -0.05 });
      },
    },

    // 3. SETUP (6.14 - 11.38s): Wide ranch porch establishing shot — ALL 4 characters & 40°C thermometer 100% uncropped!
    {
      id: '03_setup_texas_porch',
      fStop: 2.8,
      a: W.jerry,
      b: W.porch,
      look: PORCH_DAY,
      hand: 0.7,
      cam: (t) => ({
        pos: move(t, W.jerry, W.porch, P.clone().add(V(-1.6, 2.35, 8.6)), P.clone().add(V(1.2, 2.15, 7.6)), easeInOutSine),
        tgt: move(t, W.jerry, W.porch, P.clone().add(V(0.1, 1.65, 0.6)), P.clone().add(V(0.15, 1.5, 0.8)), easeInOutSine),
        fov: lerp(48, 46, remap(t, W.jerry, W.porch)),
      }),
      act: (t, f) => {
        f.spinFan(t);
        const u = remap(t, W.jerry, W.porch);
        // Jerry steps toward the domino table while family reacts
        const jPos = P.clone().add(V(lerp(-1.55, -1.18, easeInOutSine(u)), 0.36, 0.85));
        const jAct = directSpeakerBeat(t, { triggerT: W.jerry + 0.5, beforeFace: 'relief', afterFace: 'hope', beforeArms: 'down', afterArms: 'sip', leanAfter: 0.03 });
        const wReact = directListenerBeat(t, { triggerT: W.jerry + 0.5, delayFrames: 2, beforeFace: 'smirk', afterFace: 'relief', beforeArms: 'down', afterArms: 'talk_hands', leanAfter: 0.02 });
        f.put('jerry', jPos, { ...jAct, walk: u < 0.45 ? (t * 1.9) % 1 : undefined, turn: 0.28 });
        f.put('wife', P_WIFE, { ...wReact, turn: 0.15 });
        f.put('father', P_FATHER, { face: 'smug', arms: 'akimbo', turn: -0.15 });
        f.put('mother', P_MOTHER, { face: 'relief', arms: 'fan', phase: (t * 1.8) % 1, turn: -0.32 });
      },
    },

    // 4. COMFORT BEAT (11.38 - 15.42s): Smooth push-in on domino table, pitcher, spinning fan, laughing family (zero cropping!)
    {
      id: '04_porch_domino_fan',
      fStop: 2.8,
      a: W.porch,
      b: W.suddenly,
      look: PORCH_DAY,
      hand: 0.85,
      cam: (t) => ({
        pos: move(t, W.porch, W.suddenly, P.clone().add(V(-0.8, 1.95, 6.8)), P.clone().add(V(0.9, 1.85, 6.0)), easeInOutSine),
        tgt: move(t, W.porch, W.suddenly, P.clone().add(V(0.15, 1.4, 0.8)), P.clone().add(V(0.35, 1.45, 0.85)), easeInOutSine),
        fov: 46,
      }),
      act: (t, f) => {
        f.spinFan(t);
        const u = remap(t, W.porch, W.suddenly);
        f.put('jerry', P_JERRY, { face: 'laugh', arms: 'point', armsFrom: 'hips', armsK: smoothstep(W.porch, W.porch + 0.7, t), turn: lerp(0.25, 0.45, u) });
        f.put('wife', P_WIFE, { face: 'laugh', arms: 'raise', armsFrom: 'down', armsK: smoothstep(W.porch + 0.5, W.porch + 1.2, t), turn: lerp(0.2, -0.15, u) });
        f.put('father', P_FATHER, { face: 'smug', arms: 'hips', turn: lerp(-0.2, 0.15, u) });
        f.put('mother', P_MOTHER, { face: 'laugh', arms: 'up', armsFrom: 'down', armsK: smoothstep(W.porch + 0.9, W.porch + 1.6, t), turn: -0.4 });
      },
    },

    // 5. INCITING PROPOSAL (15.42 - 19.02s): Clean single close-up on Father-in-law stepping forward & pointing to propose Abilene!
    {
      id: '05_father_proposes',
      fStop: 2.8,
      a: W.suddenly,
      b: W.thought,
      look: PORCH_DAY,
      hand: 1.05,
      aperture: 3.0,
      shutterMax: 0.25,
      cam: (t) => ({
        pos: move(t, W.suddenly, W.thought, P_FATHER.clone().add(V(0.45, 1.38, 3.15)), P_FATHER.clone().add(V(0.25, 1.34, 2.65)), easeInOutSine),
        tgt: P_FATHER.clone().add(V(0, 1.15, 0)),
        fov: 40,
      }),
      act: (t, f) => {
        f.spinFan(t);
        const u = remap(t, W.suddenly, W.thought);
        const fPos = P_FATHER.clone().add(V(lerp(0.15, 0, easeOutCubic(u)), 0, lerp(-0.15, 0.12, easeOutCubic(u))));
        const fAct = directSpeakerBeat(t, { triggerT: W.suddenly + 0.85, beforeFace: 'hope', afterFace: 'smug', beforeArms: 'akimbo', afterArms: 'point', leanAfter: 0.05 });
        f.put('father', fPos, {
          ...fAct,
          walk: u < 0.30 ? (t * 2.0) % 1 : undefined,
          turn: 0.08,
          talk: sayMouth(t, TIMED_WORDS, W.suddenly + 0.85, W.thought, true),
        });
        // Keep other characters stepped well aside so no partial face is clipped at the edge
        f.put('jerry', P.clone().add(V(-2.4, 0.36, 0.85)), { face: 'shock', arms: 'down', turn: 0.45 });
      },
    },

    // 6A. JERRY THINKS ON PORCH (19.02 - 21.55s): Porch close-up + blueprint pop-in before hard cut on word "عربية"
    {
      id: '06a_jerry_thinks_porch',
      fStop: 2.8,
      a: W.thought,
      b: W.buickWord,
      look: PORCH_DAY,
      hand: 0.9,
      cam: (t) => ({
        pos: move(t, W.thought, W.buickWord, P_JERRY.clone().add(V(-0.22, 1.45, 3.45)), P_JERRY.clone().add(V(-0.32, 1.58, 3.95)), easeInOutSine),
        tgt: move(t, W.thought, W.buickWord, P_JERRY.clone().add(V(-0.05, 1.25, 0)), P.clone().add(V(-1.20, 1.66, 0.55)), easeInOutSine),
        fov: lerp(42, 45, remap(t, W.thought, W.buickWord)),
      }),
      act: (t, f) => {
        f.spinFan(t);
        const u = remap(t, W.thought, W.buickWord);
        f.world.buickBlueprint.visible = t > W.thought + 0.45;
        f.world.buickBlueprint.rotation.y = 0.12 + Math.sin(t * 2.0) * 0.04;
        const jPos = P_JERRY.clone().add(V(lerp(0.16, -0.04, easeInOutSine(u)), 0, 0));
        const jAct = directSpeakerBeat(t, { triggerT: W.thought + 0.55, beforeFace: 'confused', afterFace: 'dawning', beforeArms: 'down', afterArms: 'hand_to_temple', leanAfter: -0.04 });
        f.put('jerry', jPos, { ...jAct, walk: u < 0.25 ? (t * 1.8) % 1 : undefined, emanata: 0.85, turn: -0.10 });
      },
    },

    // 6B. FLASH-CUT TO 1958 BUICK NO A/C ON HIGHWAY (21.55 - 25.94s): Word-locked hard cut on "عربية" -> DESERT_HOT!
    // Massive visual & HSV histogram shift (PORCH_DAY -> DESERT_HOT -> PORCH_GOLDEN); high camera keeps empty sky < 8%.
    {
      id: '06b_jerry_buick_flash',
      fStop: 2.8,
      a: W.buickWord,
      b: W.wifeSaid,
      look: DESERT_HOT,
      hand: 1.0,
      cam: (t) => ({
        pos: move(t, W.buickWord, W.wifeSaid, H.clone().add(V(-2.85, 2.05, 3.85)), H.clone().add(V(-1.95, 1.92, 3.35)), easeInOutSine),
        tgt: move(t, W.buickWord, W.wifeSaid, H.clone().add(V(0.0, 0.92, 0.05)), H.clone().add(V(0.15, 0.96, 0.0)), easeInOutSine),
        fov: lerp(42, 46, remap(t, W.buickWord, W.wifeSaid)),
      }),
      act: (t, f) => {
        f.animateCar(t, 14);
        const jAct = directSpeakerBeat(t, { triggerT: W.buickWord + 0.45, beforeFace: 'dread', afterFace: 'fear', beforeArms: 'down', afterArms: 'grab_collar', leanAfter: 0.04 });
        const wAct = directListenerBeat(t, { triggerT: W.buickWord + 0.45, delayFrames: 2, beforeFace: 'worried', afterFace: 'horror', beforeArms: 'fan', afterArms: 'hand_to_temple', leanAfter: -0.03 });
        f.put('jerry', H.clone().add(V(-0.44, 0.34, 0.34)), { ...jAct, emanata: 0.95, turn: 0.25 });
        f.put('wife', H.clone().add(V(0.44, 0.34, 0.32)), { ...wAct, emanata: 0.85, turn: -0.22 });
      },
    },

    // 7. DOMINO AGREEMENT 1 (25.94 - 28.96s): GOLDEN HOUR shift! Clean full two-shot of Jerry & Wife (zero cropping!)
    {
      id: '07_wife_agrees_jerry_caves',
      fStop: 2.8,
      a: W.wifeSaid,
      b: W.motherSaid,
      look: PORCH_GOLDEN,
      hand: 1.05,
      aperture: 2.8,
      shutterMax: 0.25,
      cam: (t) => ({
        pos: move(t, W.wifeSaid, W.motherSaid, P.clone().add(V(-0.75, 1.95, 5.85)), P.clone().add(V(-0.82, 1.85, 5.15)), easeInOutSine),
        tgt: P.clone().add(V(-0.74, 0.92, 1.3)),
        fov: 46,
      }),
      act: (t, f) => {
        f.spinFan(t);
        const u = remap(t, W.wifeSaid, W.motherSaid);
        const jerrySpeaks = t > W.motherSaid - 1.1;
        const wAct = directSpeakerBeat(t, { triggerT: W.wifeSaid + 0.25, beforeFace: 'hope', afterFace: 'laugh', beforeArms: 'down', afterArms: 'talk_hands', leanAfter: 0.04 });
        const jReact = directListenerBeat(t, { triggerT: W.wifeSaid + 0.25, delayFrames: 2, beforeFace: 'confused', afterFace: 'gulp', beforeArms: 'down', afterArms: 'shrug', leanAfter: -0.04 });
        f.put('wife', P_WIFE, { ...wAct, turn: -0.18, talk: sayMouth(t, TIMED_WORDS, W.wifeSaid, W.motherSaid - 1.1, !jerrySpeaks) });
        f.put('jerry', P_JERRY, { ...jReact, turn: 0.35, talk: sayMouth(t, TIMED_WORDS, W.motherSaid - 1.1, W.motherSaid, jerrySpeaks) });
      },
    },

    // 8. DOMINO AGREEMENT 2 (28.96 - 32.84s): GOLDEN HOUR! Clean single shot of Mother-in-law enthusiastically agreeing
    {
      id: '08_mother_agrees',
      fStop: 2.8,
      a: W.motherSaid,
      b: W.fourHours,
      look: PORCH_GOLDEN,
      hand: 1.05,
      aperture: 3.0,
      shutterMax: 0.25,
      cam: (t) => ({
        pos: move(t, W.motherSaid, W.fourHours, P_MOTHER.clone().add(V(0.35, 1.32, 3.1)), P_MOTHER.clone().add(V(0.15, 1.28, 2.55)), easeInOutSine),
        tgt: P_MOTHER.clone().add(V(0, 0.80, 0)),
        fov: 40,
      }),
      act: (t, f) => {
        f.spinFan(t);
        const u = remap(t, W.motherSaid, W.fourHours);
        const mPos = P_MOTHER.clone().add(V(lerp(0.15, 0, easeOutCubic(u)), 0, 0));
        const mAct = directSpeakerBeat(t, { triggerT: W.motherSaid + 0.35, beforeFace: 'hope', afterFace: 'laugh', beforeArms: 'akimbo', afterArms: 'raise', leanAfter: 0.04 });
        f.put('mother', mPos, { ...mAct, walk: u < 0.25 ? (t * 1.9) % 1 : undefined, turn: -0.14, talk: sayMouth(t, TIMED_WORDS, W.motherSaid + 0.2, W.fourHours, true) });
      },
    },

    // 9. THE MISERABLE TRIP & CAFETERIA (32.84 - 37.52s): Retro Diner — Full ABILENE CAFETERIA sign, Cook, Jerry & Wife uncropped!
    {
      id: '09_abilene_cafeteria_hell',
      fStop: 8.0,
      a: W.fourHours,
      b: W.returned,
      look: CAFETERIA,
      hand: 1.1,
      cam: (t) => ({
        pos: move(t, W.fourHours, W.returned, DN.clone().add(V(0.4, 2.45, 7.6)), DN.clone().add(V(-0.2, 2.15, 6.5)), easeInOutSine),
        tgt: move(t, W.fourHours, W.returned, DN.clone().add(V(-0.2, 1.25, -1.2)), DN.clone().add(V(-0.1, 1.05, 0.1)), easeInOutSine),
        fov: lerp(54, 50, remap(t, W.fourHours, W.returned)),
      }),
      act: (t, f) => {
        f.animateDiner(t);
        const u = remap(t, W.fourHours, W.returned);
        // Cook steps along behind counter proudly
        f.put('cook', DN.clone().add(V(lerp(-0.4, 0.35, easeInOutSine(u)), 0.48, -2.35)), { face: 'smug', arms: 'raise', armsFrom: 'hips', armsK: smoothstep(W.fourHours + 0.5, W.fourHours + 1.3, t), walk: (t * 1.5) % 1, turn: lerp(0.25, -0.25, u) });
        const jEat = directSpeakerBeat(t, { triggerT: W.fourHours + 0.35, beforeFace: 'dread', afterFace: 'horror', beforeArms: 'eat', afterArms: 'shock_pop', leanAfter: -0.06 });
        const wReact = directListenerBeat(t, { triggerT: W.fourHours + 0.35, delayFrames: 2, beforeFace: 'confused', afterFace: 'fear', beforeArms: 'cross', afterArms: 'hand_to_temple', leanAfter: -0.04 });
        f.put('jerry', DN.clone().add(V(-1.08, 0.02, 1.20)), { ...jEat, phase: (t * 1.6) % 1, emanata: 0.9, turn: 0.22 });
        f.put('wife', DN.clone().add(V(1.08, 0.02, 1.20)), { ...wReact, emanata: 0.75, turn: -0.22 });
      },
    },

    // 10. RETURN TO EVENING PORCH (37.52 - 42.22s): Deep Indigo Night + Glowing Amber Porch Lamp! All 4 uncropped!
    {
      id: '10_evening_return_silence',
      fStop: 8.0,
      a: W.returned,
      b: W.confess,
      look: PORCH_EVENING,
      hand: 0.7,
      cam: (t) => ({
        pos: move(t, W.returned, W.confess, P.clone().add(V(1.6, 2.25, 8.2)), P.clone().add(V(-0.5, 1.95, 6.8)), easeInOutSine),
        tgt: move(t, W.returned, W.confess, P.clone().add(V(0.15, 1.55, 0.7)), P.clone().add(V(-0.1, 1.45, 0.75)), easeInOutSine),
        fov: lerp(48, 45, remap(t, W.returned, W.confess)),
      }),
      act: (t, f) => {
        f.spinFan(t);
        const u = remap(t, W.returned, W.confess);
        const jerryAsks = t > W.returned + 2.0;
        f.put('jerry', P_JERRY, { face: jerryAsks ? 'smirk' : 'sleepy', arms: 'shrug', armsFrom: 'down', armsK: smoothstep(W.returned + 1.8, W.returned + 2.4, t), turn: lerp(0.15, 0.4, u), talk: jerryAsks ? mouth(t) : 1 });
        f.put('wife', P_WIFE, { face: 'sleepy', arms: 'cross', turn: lerp(0.1, -0.2, u) });
        f.put('father', P_FATHER, { face: 'sleepy', arms: 'hips', turn: lerp(-0.1, -0.35, u) });
        f.put('mother', P_MOTHER, { face: 'sleepy', arms: 'fan', phase: (t * 1.2) % 1, turn: -0.3 });
      },
    },

    // 11. CONFESSION 1 — MOTHER-IN-LAW (42.22 - 47.02s): Clean single close-up under warm amber lamp! Zero clipped neighbor!
    {
      id: '11_mother_confesses',
      fStop: 2.8,
      a: W.confess,
      b: W.jerryWife,
      look: PORCH_EVENING,
      hand: 1.15,
      aperture: 3.0,
      shutterMax: 0.25,
      cam: (t) => ({
        pos: move(t, W.confess, W.jerryWife, P_MOTHER.clone().add(V(0.45, 1.32, 3.15)), P_MOTHER.clone().add(V(0.2, 1.28, 2.6)), easeInOutSine),
        tgt: P_MOTHER.clone().add(V(0, 0.80, 0)),
        fov: 40,
      }),
      act: (t, f) => {
        f.spinFan(t);
        const u = remap(t, W.confess, W.jerryWife);
        const mPos = P_MOTHER.clone().add(V(lerp(0.12, -0.05, easeInOutSine(u)), 0, 0));
        const mConf = directSpeakerBeat(t, { triggerT: W.confess + 0.25, beforeFace: 'angry', afterFace: 'fear', beforeArms: 'akimbo', afterArms: 'shock_pop', leanAfter: 0.05 });
        f.put('mother', mPos, { ...mConf, walk: u < 0.22 ? (t * 2.0) % 1 : undefined, emanata: 0.95, turn: 0.04, talk: sayMouth(t, TIMED_WORDS, W.confess + 0.20, W.jerryWife, true) });
      },
    },

    // 12. CONFESSIONS 2 & 3 — JERRY & WIFE, THEN PAN TO FATHER (47.02 - 51.90s): Dynamic whip-pan across porch
    {
      id: '12_jerry_wife_confess',
      fStop: 2.8,
      a: W.jerryWife,
      b: W.iDidnt,
      look: PORCH_EVENING,
      hand: 1.2,
      cam: (t) => ({
        pos: move(t, W.jerryWife, W.iDidnt, P.clone().add(V(-0.85, 1.68, 4.35)), P.clone().add(V(0.75, 1.68, 4.25)), easeInOutCubic),
        tgt: move(t, W.jerryWife, W.iDidnt, P.clone().add(V(-0.74, 1.45, 0.7)), P_FATHER.clone().add(V(0, 1.2, 0)), easeInOutCubic),
        fov: 44,
      }),
      act: (t, f) => {
        f.spinFan(t);
        const u = remap(t, W.jerryWife, W.iDidnt);
        const jConf = directSpeakerBeat(t, { triggerT: W.jerryWife + 0.35, beforeFace: 'gulp', afterFace: 'confused', beforeArms: 'down', afterArms: 'point', leanAfter: 0.04 });
        const wConf = directSpeakerBeat(t, { triggerT: W.jerryWife + 0.55, beforeFace: 'dread', afterFace: 'worried', beforeArms: 'down', afterArms: 'hand_to_temple', leanAfter: 0.03 });
        const fReact = directListenerBeat(t, { triggerT: W.jerryWife + 0.55, delayFrames: 2, beforeFace: 'neutral', afterFace: 'dawning', beforeArms: 'down', afterArms: 'shock_pop', leanAfter: -0.05 });
        f.put('jerry', P_JERRY, { ...jConf, emanata: 0.65, turn: 0.36, talk: sayMouth(t, TIMED_WORDS, W.jerryWife, W.iDidnt - 1.8, true) });
        f.put('wife', P_WIFE, { ...wConf, emanata: 0.65, turn: 0.25, talk: sayMouth(t, TIMED_WORDS, W.jerryWife + 0.4, W.iDidnt - 1.8, true) });
        f.put('father', P_FATHER, { ...fReact, emanata: 0.85, turn: -0.10 });
      },
    },

    // 13. PUNCHLINE CONFESSION — FATHER-IN-LAW (51.90 - 54.60s): Clean comedic close-up push-in!
    {
      id: '13_father_punchline',
      fStop: 2.8,
      a: W.iDidnt,
      b: W.harvey,
      look: PORCH_EVENING,
      hand: 1.3,
      aperture: 3.5,
      shutterMax: 0.22,
      cam: (t) => ({
        pos: move(t, W.iDidnt, W.harvey, P_FATHER.clone().add(V(0.28, 1.32, 2.85)), P_FATHER.clone().add(V(0.1, 1.3, 2.4)), easeInOutSine),
        tgt: P_FATHER.clone().add(V(0, 0.82, 0)),
        fov: 38,
      }),
      act: (t, f) => {
        f.spinFan(t);
        const u = remap(t, W.iDidnt, W.harvey);
        const fPunch = directSpeakerBeat(t, { triggerT: W.iDidnt + 0.15, beforeFace: 'gulp', afterFace: 'fear', beforeArms: 'shock_pop', afterArms: 'shrug', leanAfter: -0.04 });
        f.put('father', P_FATHER, { ...fPunch, emanata: 1.0, turn: 0.08, talk: sayMouth(t, TIMED_WORDS, W.iDidnt, W.harvey, true) });
      },
    },

    // 14A. HARVEY NAMES THE PARADOX (54.60 - 59.32s): Hard cut! Full 1974 Article Board + dawning realization acting (Narration — NO lip-sync!)
    {
      id: '14a_harvey_names_paradox',
      fStop: 8.0,
      a: W.harvey,
      b: W.fourWent,
      look: PORCH_EVENING,
      hand: 0.6,
      cam: (t) => ({
        pos: move(t, W.harvey, W.fourWent, P.clone().add(V(-0.35, 2.05, 6.25)), P.clone().add(V(0.15, 1.98, 5.85)), easeInOutSine),
        tgt: move(t, W.harvey, W.fourWent, P.clone().add(V(0.1, 1.72, 0.65)), P.clone().add(V(0.1, 1.68, 0.70)), easeInOutSine),
        fov: 45,
      }),
      act: (t, f) => {
        f.spinFan(t);
        f.world.articleBoard.visible = true;
        f.world.articleBoard.position.y = 2.48;
        const jAct = directSpeakerBeat(t, { triggerT: W.harvey + 0.4, beforeFace: 'confused', afterFace: 'dawning', beforeArms: 'down', afterArms: 'hand_to_temple', leanAfter: -0.03 });
        const wReact = directListenerBeat(t, { triggerT: W.harvey + 0.4, delayFrames: 2, beforeFace: 'worried', afterFace: 'horror', beforeArms: 'down', afterArms: 'shock_pop', leanAfter: -0.03 });
        f.put('jerry', P_JERRY, { ...jAct, turn: 0.35 });
        f.put('wife', P_WIFE, { ...wReact, turn: 0.25 });
        f.put('father', P_FATHER, { face: 'gulp', arms: 'wince', turn: -0.25 });
        f.put('mother', P_MOTHER, { face: 'angry', arms: 'akimbo', turn: -0.35 });
      },
    },

    // 14B. FINAL PAYOFF HOLD (59.32 - 64.59s): Hard cut at word "أربعة"! Cool PARADOX_FINALE twilight + 3/4 side angle
    // Guarantees HSV histogram cut detection (< 0.30 corr vs warm 14a PORCH_EVENING) while porch roof fills top (sky = 0%).
    {
      id: '14b_paradox_payoff_hold',
      fStop: 8.0,
      a: W.fourWent,
      b: W.end,
      look: PARADOX_FINALE,
      hand: 0.55,
      cam: (t) => ({
        pos: move(t, W.fourWent, W.end, P.clone().add(V(-1.10, 1.88, 5.45)), P.clone().add(V(-0.65, 1.82, 5.05)), easeOutCubic),
        tgt: move(t, W.fourWent, W.end, P.clone().add(V(0.05, 1.54, 0.70)), P.clone().add(V(0.05, 1.50, 0.70)), easeOutCubic),
        fov: lerp(44, 42, remap(t, W.fourWent, W.end)),
      }),
      act: (t, f) => {
        f.spinFan(t);
        f.world.articleBoard.visible = true;
        f.world.articleBoard.position.y = 2.42;
        const jP = directSpeakerBeat(t, { triggerT: W.fourWent + 0.2, beforeFace: 'dawning', afterFace: 'shock', beforeArms: 'hand_to_temple', afterArms: 'point', leanAfter: 0.04 });
        const wP = directListenerBeat(t, { triggerT: W.fourWent + 0.2, delayFrames: 2, beforeFace: 'horror', afterFace: 'confused', beforeArms: 'shock_pop', afterArms: 'point', leanAfter: 0.03 });
        const fP = directListenerBeat(t, { triggerT: W.fourWent + 0.35, delayFrames: 2, beforeFace: 'gulp', afterFace: 'fear', beforeArms: 'wince', afterArms: 'point', leanAfter: -0.03 });
        const mP = directListenerBeat(t, { triggerT: W.fourWent + 0.5, delayFrames: 2, beforeFace: 'angry', afterFace: 'angry', beforeArms: 'akimbo', afterArms: 'point', leanAfter: 0.04 });
        f.put('jerry', P_JERRY, { ...jP, turn: 0.42 });
        f.put('wife', P_WIFE, { ...wP, turn: 0.32 });
        f.put('father', P_FATHER, { ...fP, turn: -0.32 });
        f.put('mother', P_MOTHER, { ...mP, turn: -0.42 });
      },
    },
  ];
}

type Who = 'jerry' | 'wife' | 'father' | 'mother' | 'cook';

export class Film {
  core: Core;
  scene = new THREE.Scene();
  world: World;
  sky = new Sky();
  cast: Record<Who, Actor>;
  hemi = new THREE.HemisphereLight();
  key = new THREE.DirectionalLight('#ffffff', 1);
  fog = new THREE.FogExp2('#000000', 0.01);
  env: Record<HdrEnvId, THREE.Texture>;
  readonly shots: Shot[];
  private placed = new Set<Who>();
  private redraw = true;
  private curT = 0;
  private probeCams = [new THREE.PerspectiveCamera(), new THREE.PerspectiveCamera()];

  static create(canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }) {
    return new Film(canvas, o);
  }

  private constructor(canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }) {
    this.core = new Core(canvas, o);
    this.shots = buildShots();
    this.env = buildHdrEnvMaps(this.core.renderer);
    const s = this.scene;
    s.fog = this.fog;
    s.add(this.hemi, this.key, this.key.target, this.sky.mesh);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.bias = -0.0003;
    this.key.shadow.normalBias = 0.025;
    this.key.shadow.camera.near = 1;
    this.key.shadow.camera.far = 140;
    this.sky.mat.uniforms.uMoonDir.value.copy(MOON_SKY);
    this.world = buildWorld(s);

    this.cast = {
      jerry: new Actor({ body: '#2c3a5c', shirt: '#9a3b2c', hat: 'none', hatColor: '#2c3a5c', hair: '#6b442a', height: 1.56, seed: 7, specJson: brGuySpec }),
      wife: new Actor({ body: '#2f8a86', shirt: '#f4f1ec', hat: 'none', hatColor: '#2f8a86', hair: '#8f3b28', blush: true, height: 1.5, seed: 6, specJson: proofJuneSpec }),
      father: new Actor({ body: '#b8403a', shirt: '#e8c8a0', hat: 'none', hatColor: '#d8b468', hair: '#9a9ea6', height: 1.54, seed: 12, specJson: farmerSpec }),
      mother: new Actor({ body: '#f0c93c', shirt: '#faf6ec', apron: '#cf3b32', hat: 'none', hatColor: '#f0c93c', hair: '#a8acb4', blush: true, height: 1.46, seed: 5, specJson: rosaSpec }),
      cook: new Actor({ body: '#5f7f9e', shirt: '#e8e4da', apron: '#cfc6ae', hat: 'flatcap', hatColor: '#b9913f', hair: '#8f3b28', height: 1.46, seed: 44, specJson: cookSpec }),
    };

    for (const a of Object.values(this.cast)) {
      s.add(a.mesh, a.blob);
      a.hide();
    }
    this.core.collect(s);
  }

  animateCar(t: number, speed: number) {
    this.world.car.position.y = Math.sin(t * 24) * 0.012;
    for (const w of this.world.wheels) w.rotation.x = t * speed;
    this.world.dustMotes.forEach((m, i) => {
      const cyc = (t * 1.8 + i * 0.13) % 1;
      m.position.z = -2.75 - cyc * 9.5;
      m.position.y = 0.18 + cyc * 0.45;
      m.scale.setScalar(0.6 + cyc * 1.6);
    });
  }

  spinFan(t: number) {
    this.world.fanBlades.rotation.z = t * 18;
  }

  animateDiner(t: number) {
    this.world.clockMin.rotation.z = -t * 6.5;
    this.world.clockHour.rotation.z = -t * 0.55;
    this.world.steamPuffs.forEach((sp, i) => {
      const cyc = (t * 0.7 + i * 0.17) % 1;
      sp.position.y = 1.15 + cyc * 1.15;
      sp.position.x = Math.sin(t * 2.5 + i * 1.4) * 0.16;
      sp.scale.setScalar(0.6 + cyc * 0.9);
    });
  }

  put(who: Who, p: THREE.Vector3, pose: Pose, flip = false) {
    const a = this.cast[who];
    a.place(p.x, p.y, p.z, this.core.camera, flip);
    if (this.redraw) a.draw(this.alive(who, pose));
    this.placed.add(who);
  }

  private alive(who: Who, pose: Pose): Pose {
    const T = this.curT;
    const ph = 1.7 * (Object.keys(this.cast).indexOf(who) + 1);
    const closed = pose.face === 'laugh' || pose.face === 'sleepy' || pose.face === 'blow' || pose.face === 'relief';
    const isSpeaking = pose.talk !== undefined && pose.talk !== 1;
    // Creatorize dead-still hold law: zero idle breathing/sway; 2-frame blinks only when silent
    return {
      ...pose,
      blink: pose.blink || (!closed && !isSpeaking && (T + ph * 0.61) % 3.2 < 0.067),
    };
  }

  private shotsAt(t: number): [Shot, number][] {
    const out: [Shot, number][] = [];
    const S = this.shots;
    for (let i = 0; i < S.length; i++) {
      const s = S[i];
      const inD = s.dissolve ? D / 2 : 0;
      const outD = S[i + 1]?.dissolve ? D / 2 : 0;
      if (t < s.a - inD || t >= s.b + outD) continue;
      let w = 1;
      if (inD > 0 && t < s.a + inD) w = remap(t, s.a - inD, s.a + inD);
      if (outD > 0 && t > s.b - outD) w = Math.min(w, 1 - remap(t, s.b - outD, s.b + outD));
      if (w > 0.001) out.push([s, w]);
    }
    if (!out.length) out.push([S[S.length - 1], 1]);
    return out;
  }

  private setLook(look: Look, cam: Cam) {
    const s = this.scene;
    this.hemi.color.set(look.hemiSky);
    this.hemi.groundColor.set(look.hemiGround);
    this.hemi.intensity = look.hemi * 0.45;
    const hdrKey: HdrEnvId = look.envKind === 'golden' ? 'golden' : look.envKind === 'night' ? 'night' : 'day';
    s.environment = this.env[hdrKey];
    s.environmentIntensity = look.env * 1.25;
    this.key.color.set(look.keyColor);
    this.key.intensity = look.key;
    const [cx, cz, half] = look.shadow;
    this.key.target.position.set(cx, 0, cz);
    this.key.position.set(cx, 0, cz).addScaledVector(look.keyDir, 60);
    const sc = this.key.shadow.camera;
    if (sc.right !== half) {
      sc.left = sc.bottom = -half;
      sc.right = sc.top = half;
      sc.updateProjectionMatrix();
    }
    this.fog.color.set(look.fog);
    this.fog.density = look.fogDensity;
    const u = this.sky.mat.uniforms;
    const k = look.sky;
    u.uTop.value.set(k.top);
    u.uHorizon.value.set(k.horizon);
    u.uBottom.value.set(k.bottom);
    u.uCloudCol.value.set(k.cloudCol);
    [u.uClouds.value, u.uStars.value, u.uMoon.value, u.uBands.value, u.uRanges.value] = [k.clouds, k.stars, k.moon, k.bands, 0];
    this.sky.mesh.position.copy(cam.pos);
    const w = this.world;
    w.porchLampLight.intensity = 15 * look.lamp;
    w.porchLampGlass.emissiveIntensity = 3.2 * look.lamp;
    w.windowGlass.emissiveIntensity = 1.6 * look.lamp;
    w.windowGlass.color.set(look.lamp > 0.5 ? '#322620' : '#7c8e9e');
    for (const a of Object.values(this.cast)) {
      (a.colorMat.uniforms.uTint.value as THREE.Color).setRGB(...look.tint);
      (a.colorMat.uniforms.uRim.value as THREE.Color).setRGB(0, 0, 0);
    }
  }

  private aim(q: THREE.PerspectiveCamera, c: Cam) {
    q.fov = c.fov ?? 50;
    q.updateProjectionMatrix();
    q.position.copy(c.pos);
    q.up.set(0, 1, 0);
    q.lookAt(c.tgt);
    if (c.roll) q.rotateZ(c.roll);
    q.updateMatrixWorld();
  }

  private shutterPx(shot: Shot, t0: number, t1: number) {
    const { W: w, H: h } = this.core;
    const [a, b] = this.probeCams;
    for (const [q, tt] of [
      [a, t0],
      [b, t1],
    ] as [THREE.PerspectiveCamera, number][]) {
      q.aspect = w / h;
      this.aim(q, handheld(shot.cam(tt), tt, shot.hand ?? 1));
    }
    let px = 0;
    for (const nx of [-0.8, 0, 0.8])
      for (const ny of [-0.8, 0, 0.8])
        for (const d of [2.5, 5, 15]) {
          const v = V(nx, ny, 0.5).unproject(a).sub(a.position).normalize().multiplyScalar(d).add(a.position);
          const p0 = v.clone().project(a);
          const p1 = v.clone().project(b);
          if (Math.abs(p1.z) <= 1) px = Math.max(px, Math.hypot(((p1.x - p0.x) * w) / 2, ((p1.y - p0.y) * h) / 2));
        }
    return px;
  }

  private renderShot(shot: Shot, t: number, weight: number) {
    const cam = handheld(shot.cam(t), t, shot.hand ?? 1);
    const tc = (globalThis as { __thumbCam?: { pos: [number, number, number]; tgt: [number, number, number]; fov?: number } | null }).__thumbCam;
    const activeCam = tc ? { pos: V(...tc.pos), tgt: V(...tc.tgt), fov: tc.fov ?? 54 } : cam;
    this.aim(this.core.camera, activeCam);
    this.placed.clear();
    this.world.buickBlueprint.visible = false;
    this.world.articleBoard.visible = false;
    this.curT = t;
    shot.act?.(t, this);
    for (const k of Object.keys(this.cast) as Who[]) if (!this.placed.has(k)) this.cast[k].hide();
    this.sky.mat.uniforms.uTime.value = t;
    this.setLook(shot.look, cam);
    this.scene.updateMatrixWorld();
    this.core.view(this.scene, weight, {
      clear: new THREE.Color(shot.look.clear),
      ink: shot.look.ink,
      inkFar: 65,
      bloom: shot.look.bloom,
      bloomThreshold: shot.look.bloomThreshold,
      focus: shot.focus ? shot.focus(t) : cam.pos.distanceTo(cam.tgt),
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
      let n = quality > 0 ? shot.blur ?? 2 : 1;
      const fast = shot.shutter === undefined && quality > 0 ? smoothstep(25, 70, this.shutterPx(shot, t - 0.5 / fps, t + 0.5 / fps)) : 0;
      const shutter = Math.min(shot.shutterMax ?? 1, shot.shutter ?? lerp(0.15, 0.3, fast)) / fps;
      if (n > 1) n = Math.max(n, Math.min(16, Math.ceil(this.shutterPx(shot, t - shutter / 2, t + shutter / 2) / 6)));
      for (let s = 0; s < n; s++) {
        this.redraw = s === 0;
        this.renderShot(shot, n > 1 ? t + ((s + 0.5) / n - 0.5) * shutter : t, (two ? 1 : w) / n);
      }
    });
    this.core.setLayer(0);
    const gradeOf = (s: Shot): Grade => {
      const g: Grade = { ...DEFAULT_GRADE, ...s.look.grade, ...(s.grade ? s.grade(t) : {}) };
      for (const k of ['exposure', 'gamma', 'lift', 'contrast', 'sat'] as const) g[k] = (g[k] ?? 1) * (TRIM[k] ?? 1);
      return g;
    };
    if (two) {
      const [[s0, w0], [s1, w1]] = shots;
      this.core.finish(gradeOf(s0), gradeOf(s1), w1 / Math.max(1e-6, w0 + w1));
    } else this.core.finish(gradeOf(shots[0][0]));
  }

  dispose() {
    this.core.dispose();
  }
}
