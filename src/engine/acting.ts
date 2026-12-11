// Creatorize Acting-Per-Line Director (integrates facetime.js say() + faceset.js EXPR + clips.js gestures)
// Rules (from characters.md):
// 1. Face leads the spoken line by 0.10s (snaps, 0 in-betweens).
// 2. One body gesture per line anchored to a trigger word (+0.03s after face, 4 frames), then DEAD STILL HOLD.
// 3. Listener reacts 1-3 frames (+0.07s) after the trigger word.
// 4. Lip-sync (say()) runs ONLY when an on-screen character speaks the line; pure narration keeps mouth on acting shape.
import type { Arms, Face } from './cast';

export interface TimedWord {
  word: string;
  start: number;
  end: number;
}

export interface ActingBeat {
  triggerT: number;
  faceLead?: number;
  gestureDur?: number;
  beforeFace: Face;
  afterFace: Face;
  beforeArms: Arms;
  afterArms: Arms;
  leanBefore?: number;
  leanAfter?: number;
  tiltAfter?: number;
}

export interface ListenerBeat {
  triggerT: number;
  delayFrames?: number; // 1-3 frames (default 2f = 0.067s)
  beforeFace: Face;
  afterFace: Face;
  beforeArms: Arms;
  afterArms: Arms;
  leanAfter?: number;
}

/** Smoothstep helper for fast 3-5 frame Creatorize gesture snaps, followed by dead hold. */
function snapK(t: number, start: number, dur = 0.133): number {
  if (t <= start) return 0;
  if (t >= start + dur) return 1;
  const u = (t - start) / dur;
  return u * u * (3 - 2 * u);
}

/** Directs one speaker acting beat: face snaps 0.10s before trigger, 1 body gesture fires +0.03s later, then DEAD HOLD. */
export function directSpeakerBeat(t: number, b: ActingBeat) {
  const lead = b.faceLead ?? 0.10;
  const faceSnapT = b.triggerT - lead;
  const gestureStartT = faceSnapT + 0.033; // 1 frame after face
  const k = snapK(t, gestureStartT, b.gestureDur ?? 0.14);
  return {
    face: t >= faceSnapT ? b.afterFace : b.beforeFace,
    armsFrom: b.beforeArms,
    arms: b.afterArms,
    armsK: k,
    lean: (b.leanBefore ?? 0) + ((b.leanAfter ?? 0) - (b.leanBefore ?? 0)) * k,
    tilt: (b.tiltAfter ?? 0) * k,
  };
}

/** Directs a listener reaction 1-3 frames (+0.067s) after the speaker's trigger word, then DEAD HOLD. */
export function directListenerBeat(t: number, b: ListenerBeat) {
  const reactT = b.triggerT + (b.delayFrames ?? 2) / 30;
  const k = snapK(t, reactT + 0.033, 0.12);
  return {
    face: t >= reactT ? b.afterFace : b.beforeFace,
    armsFrom: b.beforeArms,
    arms: b.afterArms,
    armsK: k,
    lean: (b.leanAfter ?? 0) * k,
  };
}

/**
 * Creatorize facetime.js `say()` lip-sync adapter for timed Arabic/English words.
 * Mouth leads audio by 2 frames (0.067s), swaps every ~2.3 frames across viseme widths (0..1),
 * closes cleanly on pauses >= 0.15s. Returns `undefined` when `isOnScreenSpeaker` is false
 * (strict narration rule: NO lip-sync during voiceover narration!).
 */
export function sayMouth(
  t: number,
  words: TimedWord[],
  spanStart: number,
  spanEnd: number,
  isOnScreenSpeaker: boolean,
): number | undefined {
  if (!isOnScreenSpeaker) return undefined;
  const lead = 2 / 30;
  const tAdj = t + lead;
  if (tAdj < spanStart || tAdj > spanEnd) return 1;
  for (const w of words) {
    if (w.start < spanStart - 0.05 || w.start > spanEnd + 0.05) continue;
    if (tAdj >= w.start && tAdj <= w.end) {
      // Creatorize 2.3-frame viseme alternation (closed/lens/open)
      const frameInWord = Math.floor((tAdj - w.start) * 30);
      const step = Math.floor(frameInWord / 2.3) % 4;
      return step === 0 ? 0.85 : step === 1 ? 0.35 : step === 2 ? 0.95 : 0.15;
    }
  }
  return 1; // resting closed line between words
}
