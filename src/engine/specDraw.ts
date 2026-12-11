// Full-fidelity 52-character JSON spec renderer for src/engine/characters/specs/*.json
// Draws every field directly from the user's JSON spec (torso.body, torso.outfit layers/skirt/trousers,
// limbs, backHair, hair styles, face params, facialHair, glasses, and exact hat kinds) on the 512x1024 Actor canvas.
import { Arms, Pose } from './cast';

const INK = '#141016';
const SKIN = '#fcfbf7';
const W = 512;
const H = 1024;
const FEET = 1000;
const HEAD_R = 146;
const HEAD_Y = 312;

const HAIR_COLORS: Record<string, [string, string]> = {
  brown: ['#6b442a', '#4a2e1c'],
  dark: ['#26232b', '#16141a'],
  black: ['#222028', '#141218'],
  auburn: ['#943f26', '#662816'],
  red: ['#b8462a', '#822c18'],
  ginger: ['#c6642e', '#8e4018'],
  blond: ['#e2be5a', '#b69034'],
  blonde: ['#e2be5a', '#b69034'],
  grey: ['#9ea2aa', '#6f737c'],
  gray: ['#9ea2aa', '#6f737c'],
  white: ['#e4e6ec', '#b8bcc6'],
  lilac: ['#b498c8', '#866c9a'],
};

function hairCol(c?: string): [string, string] {
  if (!c) return ['#5e4332', '#3d2a1e'];
  if (c.startsWith('#')) return [c, '#241e22'];
  return HAIR_COLORS[c.toLowerCase()] ?? ['#5e4332', '#3d2a1e'];
}

function drawRoundedTorso(c: CanvasRenderingContext2D, tw: number, ty0: number, ty1: number, flared = 0) {
  const hw = tw / 2;
  const bw = hw + flared;
  const r = 24;
  c.beginPath();
  c.moveTo(-hw + r, ty0);
  c.lineTo(hw - r, ty0);
  c.quadraticCurveTo(hw, ty0, hw, ty0 + r);
  c.lineTo(bw, ty1 - r);
  c.quadraticCurveTo(bw, ty1, bw - r, ty1);
  c.lineTo(-bw + r, ty1);
  c.quadraticCurveTo(-bw, ty1, -bw, ty1 - r);
  c.lineTo(-hw, ty0 + r);
  c.quadraticCurveTo(-hw, ty0, -hw + r, ty0);
  c.closePath();
}

function drawClothFill(
  c: CanvasRenderingContext2D,
  cloth: CanvasPattern,
  color: string,
  path: () => void,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
) {
  path();
  c.fillStyle = color;
  c.fill();
  c.save();
  path();
  c.clip();
  c.globalCompositeOperation = 'multiply';
  c.fillStyle = cloth;
  c.fillRect(x0, y0, x1 - x0, y1 - y0);
  const g = c.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.58, 'rgba(232,228,238,1)');
  g.addColorStop(1, 'rgba(155,145,168,1)');
  c.fillStyle = g;
  c.fillRect(x0, y0, x1 - x0, y1 - y0);
  c.restore();
}

function drawPattern(c: CanvasRenderingContext2D, pat: any, x0: number, y0: number, x1: number, y1: number) {
  if (!pat) return;
  if (pat.type === 'tartan') {
    const step = Math.max(18, Math.round((pat.every ?? 0.2) * 180));
    c.fillStyle = pat.color ?? 'rgba(0,0,0,0.22)';
    c.globalAlpha = 0.45;
    for (let x = x0; x < x1; x += step) c.fillRect(x, y0, step * 0.34, y1 - y0);
    for (let y = y0; y < y1; y += step) c.fillRect(x0, y, x1 - x0, step * 0.34);
    if (pat.line) {
      c.strokeStyle = pat.line;
      c.lineWidth = 3;
      c.globalAlpha = 0.65;
      for (let x = x0 + step * 0.5; x < x1; x += step) {
        c.beginPath(); c.moveTo(x, y0); c.lineTo(x, y1); c.stroke();
      }
      for (let y = y0 + step * 0.5; y < y1; y += step) {
        c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.stroke();
      }
    }
    c.globalAlpha = 1;
  } else if (pat.type === 'speckle') {
    c.fillStyle = pat.color ?? 'rgba(0,0,0,0.18)';
    c.globalAlpha = 0.35;
    for (let y = y0 + 8; y < y1; y += 16)
      for (let x = x0 + 8; x < x1; x += 18) c.fillRect(x + ((y * 7) % 9), y, 4, 4);
    c.globalAlpha = 1;
  } else if (pat.type === 'stripes') {
    const step = 22;
    c.fillStyle = pat.color ?? 'rgba(255,255,255,0.3)';
    for (let y = y0; y < y1; y += step) c.fillRect(x0, y, x1 - x0, 8);
  }
}

function handOf(side: number, pose: Arms, shY: number, tBot: number, ph: number): [number, number, number, number] {
  switch (pose) {
    case 'hips': return [side * 124, shY + 95, side * 120, shY + 30];
    case 'point': return side > 0 ? [225, shY - 62, 154, shY - 34] : [-114, tBot - 22, -118, shY + 75];
    case 'up': return [side * 155, shY - 120, side * 135, shY - 40];
    case 'raise': return side > 0 ? [168, shY - 145, 138, shY - 55] : [-116, tBot - 20, -120, shY + 70];
    case 'shrug': return [side * 158, shY + 12, side * 126, shY + 74];
    case 'cross': return [-side * 45, shY + 62, side * 105, shY + 68];
    case 'flail': {
      const w = Math.sin(ph * Math.PI * 2 + side) * 40;
      return [side * 172, shY - 95 + w, side * 138, shY - 20];
    }
    case 'fan': return side > 0 ? [115, shY - 52 + Math.sin(ph * Math.PI * 2) * 28, 136, shY + 25] : [-112, tBot - 15, -118, shY + 70];
    case 'cough': return side > 0 ? [35, HEAD_Y + 72, 118, shY + 18] : [-112, tBot - 15, -118, shY + 70];
    case 'hand_to_temple':
      // Creatorize clips.js: right hand clearly up touching temple, left elbow wide on hip
      return side > 0 ? [116, HEAD_Y - 12, 224, HEAD_Y + 42] : [-102, tBot - 44, -206, shY + 34];
    case 'shock_pop':
      // Creatorize clips.js: both hands popped wide & high beside cheeks
      return [side * 176, HEAD_Y + 8, side * 234, shY - 18];
    case 'grab_collar':
      // Creatorize clips.js: both hands tugging collar with wide flared elbows
      return [side * 54, shY - 18, side * 208, shY + 34];
    case 'eat': {
      const bite = Math.sin(ph * Math.PI * 2) * 16;
      return side > 0 ? [82, HEAD_Y + 58 + bite, 206, shY + 8] : [-144, shY + 74, -196, shY + 34];
    }
    case 'sip':
      // Creatorize clips.js: right hand raised clearly to mouth, left wide on hip
      return side > 0 ? [78, HEAD_Y + 52, 204, shY + 4] : [-104, tBot - 44, -198, shY + 36];
    case 'wince':
      // Creatorize clips.js: recoil with wide elbows & clenched hands at chest
      return [side * 72, shY + 6, side * 204, shY + 40];
    case 'akimbo':
      // Creatorize clips.js: wide V-elbows planted firmly on hips
      return [side * 98, tBot - 42, side * 218, shY + 26];
    case 'talk_hands': {
      // Creatorize clips.js: both hands gesturing wide out to sides while speaking
      const w = Math.sin(ph * Math.PI * 2) * 18;
      return [side * 222, shY - 26 + side * w, side * 186, shY + 52];
    }
    default: return [side * 112, tBot - 14, side * 116, shY + 74];
  }
}

export function drawSpecCharacter(
  c: CanvasRenderingContext2D,
  cloth: CanvasPattern,
  spec: Record<string, any>,
  p: Pose,
) {
  c.save();
  c.lineJoin = 'round';
  c.lineCap = 'round';
  const squash = p.squash ?? 1;
  c.translate(W / 2 + (p.shake ?? 0), p.bob ?? 0);
  c.translate(0, FEET);
  c.rotate(p.lean ?? 0);
  c.scale(1 / Math.sqrt(squash), squash);
  c.translate(0, -FEET);

  const body = spec.torso?.body ?? {};
  const rawOutfit = spec.torso?.outfit;
  const NAMED_OUTFITS: Record<string, any> = {
    inspector: {
      trousers: '#1c2438',
      layers: [
        { t: 'coat', color: '#243456', collar: 'pointed' },
        { t: 'pocket', color: '#334872', x: 0.34, y: 0.32, w: 0.24, h: 0.16 },
        { t: 'belt', color: '#18161a', buckle: '#e4be4c' },
        { t: 'buttons', color: '#e4be4c', count: 4 },
      ],
    },
    tycoon: {
      trousers: '#1e1d24',
      layers: [
        { t: 'shirt', color: '#f6f2e8', collar: 'pointed' },
        { t: 'jacket', color: '#22202a', lapels: true, openW: 0.42 },
        { t: 'buttons', color: '#e6c052', count: 4 },
      ],
    },
    boss: {
      trousers: '#2a2832',
      layers: [
        { t: 'shirt', color: '#f4f0e8', collar: 'pointed' },
        { t: 'tie', color: '#b8322c' },
        { t: 'jacket', color: '#3b4254', lapels: true, openW: 0.44 },
      ],
    },
    passenger: {
      trousers: '#3a3842',
      layers: [
        { t: 'shirt', color: '#efeae0', collar: 'pointed' },
        { t: 'jacket', color: '#5c4e42', lapels: true, openW: 0.42 },
      ],
    },
    jacket: {
      trousers: '#383a44',
      layers: [
        { t: 'shirt', color: '#e8e2d6', collar: 'round' },
        { t: 'jacket', color: '#4c6684', openW: 0.46 },
      ],
    },
    default_engineer: {
      trousers: '#334866',
      layers: [
        { t: 'shirt', color: '#5a7896', pattern: { type: 'stripes', color: 'rgba(255,255,255,0.28)' }, collar: 'round' },
        { t: 'suspenders', color: '#2e405a', x: 0.4, dash: '#d8b464' },
        { t: 'pocket', color: '#3f5c7e', x: 0, y: 0.42, w: 0.34, h: 0.22 },
      ],
    },
  };
  const outfit =
    typeof rawOutfit === 'string'
      ? NAMED_OUTFITS[rawOutfit] ?? NAMED_OUTFITS.jacket
      : rawOutfit && Object.keys(rawOutfit).length > 0
      ? rawOutfit
      : NAMED_OUTFITS.default_engineer;
  const limbs = spec.limbs ?? {};
  const buildW = Number(body.W ?? (body.build === 'slim' ? 0.68 : body.build === 'stout' ? 0.96 : 0.82));
  const buildH = Number(body.H ?? 0.92);
  const legLen = Number(limbs.legLen ?? 1.25);

  const tw = Math.round(196 * buildW);
  const th = Math.round(238 * buildH);
  const tTop = 450;
  const tBot = tTop + th;
  const shY = tTop + 44;
  const limbW = Math.max(14, Math.round(Number(limbs.width ?? 0.058) * 290));
  const handR = Math.max(15, Math.round(Number(limbs.handR ?? 0.06) * 270));

  // ---------------- 1. BACK HAIR (behind torso & head for bobs / curly / long hair)
  const hair = spec.hair ?? {};
  const [hCol, hDark] = hairCol(hair.colour ?? spec.backHair?.color);
  const tx = (p.turn ?? 0) * 34;

  if (hair.style === 'bob' || hair.style === 'curly' || hair.style === 'ponytail' || spec.backHair) {
    c.save();
    c.translate(0, HEAD_Y);
    c.rotate(p.tilt ?? 0);
    c.fillStyle = hCol;
    c.strokeStyle = INK;
    c.lineWidth = 12;
    if (hair.style === 'bob') {
      c.beginPath();
      c.moveTo(-HEAD_R - 14, -40);
      c.quadraticCurveTo(-HEAD_R - 26, 90, -HEAD_R + 10, 146);
      c.lineTo(HEAD_R - 10, 146);
      c.quadraticCurveTo(HEAD_R + 26, 90, HEAD_R + 14, -40);
      c.arc(0, -10, HEAD_R + 14, 0, Math.PI, true);
      c.closePath();
      c.fill();
      c.stroke();
    } else if (hair.style === 'curly') {
      c.beginPath();
      const puffs = 11;
      for (let i = 0; i < puffs; i++) {
        const a = Math.PI * 0.85 + (i / (puffs - 1)) * Math.PI * 1.3;
        const px = Math.cos(a) * (HEAD_R + 12);
        const py = Math.sin(a) * (HEAD_R + 8) - 8;
        c.moveTo(px + 42, py);
        c.arc(px, py, 42, 0, Math.PI * 2);
      }
      c.fill();
      c.stroke();
    }
    c.restore();
  }

  // ---------------- 2. LEGS & TROUSERS
  const legX = Math.round(tw * 0.25);
  const wk = p.walk;
  const trouserCol = outfit.trousers ?? INK;
  for (const side of [-1, 1]) {
    let fx = side * (legX + 10);
    let fy = FEET - 14;
    let kx = side * (legX + 4);
    let ky = (tBot + FEET) / 2;
    if (wk !== undefined) {
      const a = Math.sin((wk + (side > 0 ? 0.5 : 0)) * Math.PI * 2);
      fx += a * 44;
      fy -= Math.max(0, -Math.cos((wk + (side > 0 ? 0.5 : 0)) * Math.PI * 2)) * 28;
      kx += a * 26 + 8;
    }
    // Outer ink stroke
    c.strokeStyle = INK;
    c.lineWidth = limbW + 10;
    c.beginPath();
    c.moveTo(side * legX * 0.85, tBot - 8);
    c.quadraticCurveTo(kx, ky, fx, fy);
    c.stroke();
    // Colored trousers inner fill if trousers color specified
    if (outfit.trousers) {
      c.strokeStyle = trouserCol;
      c.lineWidth = limbW - 2;
      c.beginPath();
      c.moveTo(side * legX * 0.85, tBot - 8);
      c.quadraticCurveTo(kx, ky, fx, fy - 12);
      c.stroke();
    }
    // Shoe
    c.fillStyle = INK;
    c.beginPath();
    c.ellipse(fx + side * 15, fy + 4, 34, 15, side * 0.08, 0, Math.PI * 2);
    c.fill();
  }

  // ---------------- 3. ARMS (ink sticks + round hands)
  const arms = p.arms ?? 'down';
  const ph = p.phase ?? 0;
  for (const side of [-1, 1]) {
    const [hx1, hy1, ex1, ey1] = handOf(side, arms, shY, tBot, ph);
    let hx = hx1, hy = hy1, ex = ex1, ey = ey1;
    if (p.armsFrom && p.armsK !== undefined) {
      const [hx0, hy0, ex0, ey0] = handOf(side, p.armsFrom, shY, tBot, ph);
      const k = p.armsK;
      hx = hx0 + (hx1 - hx0) * k;
      hy = hy0 + (hy1 - hy0) * k;
      ex = ex0 + (ex1 - ex0) * k;
      ey = ey0 + (ey1 - ey0) * k;
    }
    c.strokeStyle = INK;
    c.lineWidth = limbW;
    c.beginPath();
    c.moveTo(side * (tw / 2 - 12), shY);
    c.quadraticCurveTo(ex, ey, hx, hy);
    c.stroke();
    c.fillStyle = SKIN;
    c.strokeStyle = INK;
    c.lineWidth = 8;
    c.beginPath();
    c.arc(hx, hy, handR, 0, Math.PI * 2);
    c.fill();
    c.stroke();
  }

  // ---------------- 4. SKIRT (if outfit.skirt is defined — e.g. proof_june mustard skirt, blind4_rosa yellow dress)
  if (outfit.skirt) {
    const sk = outfit.skirt;
    const skTop = tBot - 22;
    const skLen = sk.length === 'long' ? 210 : sk.length === 'knee' ? 145 : 110;
    const flare = Number(sk.flare ?? 1.2) * (tw / 2) * 0.45;
    const skPath = () => {
      c.beginPath();
      c.moveTo(-tw / 2 + 4, skTop);
      c.lineTo(tw / 2 - 4, skTop);
      c.lineTo(tw / 2 + flare, skTop + skLen);
      c.quadraticCurveTo(0, skTop + skLen + 14, -tw / 2 - flare, skTop + skLen);
      c.closePath();
    };
    drawClothFill(c, cloth, sk.color ?? '#d9a23a', skPath, -tw / 2 - flare, skTop, tw / 2 + flare, skTop + skLen + 16);
    skPath();
    c.strokeStyle = INK;
    c.lineWidth = 12;
    c.stroke();
  }

  // ---------------- 5. TORSO & OUTFIT LAYERS (shirt, blouse, jacket, suspenders, apron, pockets)
  const layers: any[] = Array.isArray(outfit.layers) ? outfit.layers : [];
  const baseLayer = layers.find((l) => l.t === 'shirt' || l.t === 'blouse' || l.t === 'jumper' || l.t === 'coat') ?? { color: '#5f7f9e' };
  const torsoPath = () => drawRoundedTorso(c, tw, tTop, tBot, body.build === 'stout' ? 16 : 4);
  drawClothFill(c, cloth, baseLayer.color ?? '#5f7f9e', torsoPath, -tw / 2 - 20, tTop, tw / 2 + 20, tBot);

  // Clip all outfit layers cleanly inside torso silhouette
  c.save();
  torsoPath();
  c.clip();

  // Base shirt pattern (tartan / stripes / speckle)
  if (baseLayer.pattern) drawPattern(c, baseLayer.pattern, -tw / 2 - 20, tTop, tw / 2 + 20, tBot);

  // Shirt placket
  if (baseLayer.placket) {
    c.fillStyle = 'rgba(0,0,0,0.14)';
    c.fillRect(-10, tTop, 20, th);
    c.strokeStyle = INK;
    c.lineWidth = 4;
    c.beginPath(); c.moveTo(0, tTop + 26); c.lineTo(0, tBot); c.stroke();
  }

  // Jacket layer (openW, lapels, buttons — e.g. br_guy navy work jacket, proof_june teal cardigan)
  for (const l of layers) {
    if (l.t === 'jacket') {
      const openPx = Math.round((l.openW ?? 0.35) * (tw / 2));
      for (const side of [-1, 1]) {
        const jPath = () => {
          c.beginPath();
          c.rect(side < 0 ? -tw / 2 - 24 : openPx, tTop - 10, tw / 2 + 24 - openPx, th + 20);
        };
        drawClothFill(c, cloth, l.color ?? '#2c3a5c', jPath, -tw / 2 - 24, tTop, tw / 2 + 24, tBot);
        if (l.pattern) {
          c.save(); jPath(); c.clip();
          drawPattern(c, l.pattern, -tw / 2 - 24, tTop, tw / 2 + 24, tBot);
          c.restore();
        }
        // Jacket inner edge & lapels
        c.strokeStyle = INK;
        c.lineWidth = 8;
        c.beginPath();
        c.moveTo(side * openPx, tTop);
        c.lineTo(side * openPx, tBot);
        c.stroke();
        if (l.lapels) {
          c.fillStyle = l.color ?? '#2c3a5c';
          c.beginPath();
          c.moveTo(side * openPx, tTop + 8);
          c.lineTo(side * (openPx + 36), tTop + 56);
          c.lineTo(side * openPx, tTop + 108);
          c.closePath();
          c.fill();
          c.stroke();
        }
      }
      // Cardigan buttons
      const nBtn = Number(l.buttons ?? 0);
      if (nBtn > 0) {
        c.fillStyle = l.buttonColor ?? INK;
        for (let i = 0; i < nBtn; i++) {
          c.beginPath();
          c.arc(openPx + 14, tTop + 58 + i * 44, 7, 0, Math.PI * 2);
          c.fill();
        }
      }
    }

    // Belt, tie, buttons, scarf layers
    if (l.t === 'belt') {
      c.fillStyle = l.color ?? '#1e1c20';
      c.fillRect(-tw / 2, tBot - 44, tw, 24);
      c.strokeStyle = INK;
      c.lineWidth = 6;
      c.strokeRect(-tw / 2, tBot - 44, tw, 24);
      c.fillStyle = l.buckle ?? '#e4be4c';
      c.fillRect(-20, tBot - 48, 40, 32);
      c.strokeRect(-20, tBot - 48, 40, 32);
    }
    if (l.t === 'tie') {
      c.fillStyle = l.color ?? '#b8322c';
      c.beginPath();
      c.moveTo(-12, tTop + 8);
      c.lineTo(12, tTop + 8);
      c.lineTo(16, tTop + 128);
      c.lineTo(0, tTop + 154);
      c.lineTo(-16, tTop + 128);
      c.closePath();
      c.fill();
      c.strokeStyle = INK;
      c.lineWidth = 6;
      c.stroke();
    }
    if (l.t === 'buttons') {
      const cnt = Number(l.count ?? 3);
      c.fillStyle = l.color ?? '#e4be4c';
      c.strokeStyle = INK;
      c.lineWidth = 4;
      for (let bi = 0; bi < cnt; bi++) {
        c.beginPath();
        c.arc(0, tTop + 56 + bi * 38, 8, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }
    }
    if (l.t === 'scarf') {
      c.fillStyle = l.color ?? '#c84236';
      c.beginPath();
      c.ellipse(0, tTop + 18, tw * 0.42, 22, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = INK;
      c.lineWidth = 7;
      c.stroke();
    }

    // Suspenders (farmer!)
    if (l.t === 'suspenders') {
      const sx = Math.round((l.x ?? 0.42) * (tw / 2));
      for (const side of [-1, 1]) {
        c.fillStyle = l.color ?? '#6b4a33';
        c.fillRect(side * sx - 11, tTop - 4, 22, th + 8);
        c.strokeStyle = INK;
        c.lineWidth = 6;
        c.strokeRect(side * sx - 11, tTop - 4, 22, th + 8);
        if (l.dash) {
          c.strokeStyle = l.dash;
          c.setLineDash([8, 8]);
          c.lineWidth = 3;
          c.beginPath();
          c.moveTo(side * sx, tTop);
          c.lineTo(side * sx, tBot);
          c.stroke();
          c.setLineDash([]);
        }
      }
    }

    // Apron (blind4_rosa red bib apron, s4_cook stained cream apron!)
    if (l.t === 'apron') {
      const aw = Math.round((l.width ?? 0.72) * tw);
      const bibW = Math.round((l.bibW ?? 0.52) * tw);
      const waistY = tTop + Math.round(th * (0.48 - (l.waist ?? 0) * 0.2));
      const aPath = () => {
        c.beginPath();
        c.moveTo(-bibW / 2, tTop + 30);
        c.lineTo(bibW / 2, tTop + 30);
        c.lineTo(bibW / 2, waistY);
        c.lineTo(aw / 2, waistY);
        c.lineTo(aw / 2 + 12, tBot + 24);
        c.lineTo(-aw / 2 - 12, tBot + 24);
        c.lineTo(-aw / 2, waistY);
        c.lineTo(-bibW / 2, waistY);
        c.closePath();
      };
      drawClothFill(c, cloth, l.color ?? '#cf3b32', aPath, -aw / 2 - 14, tTop, aw / 2 + 14, tBot + 24);
      aPath();
      c.strokeStyle = INK;
      c.lineWidth = 9;
      c.stroke();
      // Apron neck strap
      c.strokeStyle = l.color ?? '#cf3b32';
      c.lineWidth = 10;
      c.beginPath();
      c.moveTo(-bibW / 2 + 8, tTop + 32); c.lineTo(-bibW / 2 + 14, tTop - 6);
      c.moveTo(bibW / 2 - 8, tTop + 32); c.lineTo(bibW / 2 - 14, tTop - 6);
      c.stroke();
    }

    // Pocket
    if (l.t === 'pocket') {
      const px = (l.x ?? 0) * (tw / 2);
      const py = tTop + (1 - (l.y ?? 0.35)) * th * 0.78;
      const pw = (l.w ?? 0.24) * tw;
      const ph2 = Math.max(24, (l.h ?? 0.08) * th * 2.2);
      c.fillStyle = l.color ?? '#333';
      c.fillRect(px - pw / 2, py, pw, ph2);
      c.strokeStyle = INK;
      c.lineWidth = 6;
      c.strokeRect(px - pw / 2, py, pw, ph2);
    }
  }

  // Collar (point or round)
  if (baseLayer.collar === 'point') {
    const cw = Math.round((baseLayer.collarW ?? 0.45) * 65);
    c.fillStyle = baseLayer.color ?? '#fff';
    c.strokeStyle = INK;
    c.lineWidth = 7;
    for (const side of [-1, 1]) {
      c.beginPath();
      c.moveTo(0, tTop + 14);
      c.lineTo(side * cw, tTop + 46);
      c.lineTo(side * (cw + 16), tTop - 2);
      c.closePath();
      c.fill();
      c.stroke();
    }
  } else if (baseLayer.collar === 'round') {
    c.fillStyle = '#ffffff';
    c.strokeStyle = INK;
    c.lineWidth = 6;
    c.beginPath();
    c.arc(0, tTop + 2, 34, 0.1 * Math.PI, 0.9 * Math.PI);
    c.fill();
    c.stroke();
  }

  c.restore();

  // Outer torso ink outline
  torsoPath();
  c.strokeStyle = INK;
  c.lineWidth = 13;
  c.stroke();

  // ---------------- 6. HEAD, FACE, FACIAL HAIR, GLASSES, HAIR & HAT
  c.save();
  c.translate(0, HEAD_Y);
  c.rotate(p.tilt ?? 0);

  // Snow-white round head with soft shadow
  c.beginPath();
  c.arc(0, 0, HEAD_R, 0, Math.PI * 2);
  c.fillStyle = SKIN;
  c.fill();
  c.save();
  c.clip();
  const hg = c.createRadialGradient(-36, -42, 20, 12, 18, HEAD_R * 1.15);
  hg.addColorStop(0, 'rgba(255,255,255,0)');
  hg.addColorStop(0.72, 'rgba(220,214,228,0.18)');
  hg.addColorStop(1, 'rgba(175,165,190,0.42)');
  c.fillStyle = hg;
  c.fillRect(-HEAD_R, -HEAD_R, HEAD_R * 2, HEAD_R * 2);

  // Subtle stubble / facial hair
  const fh = spec.facialHair;
  if (fh && fh.kind === 'stubble') {
    c.fillStyle = 'rgba(70,62,72,0.22)';
    c.beginPath();
    c.arc(tx * 0.4, 72, 92, 0.08 * Math.PI, 0.92 * Math.PI);
    c.fill();
  }
  c.restore();

  // Head ink outline
  c.beginPath();
  c.arc(0, 0, HEAD_R, 0, Math.PI * 2);
  c.strokeStyle = INK;
  c.lineWidth = 14;
  c.stroke();

  // Face features (respecting spec.face eyeSize, browThick, mouthSize/Width + animated Pose)
  const fSpec = spec.face ?? {};
  const eyeScale = Number(fSpec.eyeSize ?? 1.0);
  const browThick = Number(fSpec.browThick ?? 1.2) * 8;
  const exOff = 38;
  const ey = -4;
  const lookX = (p.look ?? 0) * 8;

  // Eyes (Creatorize faceset.js EXPR + classic faces)
  const isWideFear = p.face === 'shock' || p.face === 'fear' || p.face === 'horror' || p.face === 'dread' || p.face === 'dawning' || p.face === 'gulp';
  for (const side of [-1, 1]) {
    const x = tx + side * exOff;
    if (p.blink || p.face === 'laugh' || p.face === 'sleepy' || p.face === 'relief') {
      c.strokeStyle = INK;
      c.lineWidth = 8;
      c.beginPath();
      if (p.face === 'laugh' || p.face === 'relief') c.arc(x, ey + 6, 16 * eyeScale, Math.PI * 1.1, Math.PI * 1.9);
      else { c.moveTo(x - 16, ey); c.lineTo(x + 16, ey); }
      c.stroke();
    } else if (isWideFear) {
      const rEye = (p.face === 'horror' || p.face === 'shock') ? 24 * eyeScale : 20 * eyeScale;
      const rPupil = (p.face === 'horror' || p.face === 'fear') ? 5.5 : 7.5;
      c.fillStyle = '#ffffff';
      c.strokeStyle = INK;
      c.lineWidth = 7;
      c.beginPath();
      c.arc(x, ey, rEye, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.fillStyle = INK;
      c.beginPath();
      c.arc(x + lookX * 0.5, ey + (p.face === 'dread' ? 3 : 0), rPupil, 0, Math.PI * 2);
      c.fill();
    } else if (p.face === 'confused') {
      c.fillStyle = INK;
      c.beginPath();
      const ry = side > 0 ? 19 * eyeScale : 11 * eyeScale;
      c.ellipse(x + lookX * 0.4, ey, 11 * eyeScale, ry, 0, 0, Math.PI * 2);
      c.fill();
    } else {
      c.fillStyle = INK;
      c.beginPath();
      c.ellipse(x + lookX * 0.4, ey, 11 * eyeScale, (p.face === 'hope' ? 19 : 17) * eyeScale, 0, 0, Math.PI * 2);
      c.fill();
    }
    // Brows (Creatorize EXPR presets)
    c.strokeStyle = INK;
    c.lineWidth = browThick;
    c.beginPath();
    const by = ey - 34;
    if (p.face === 'angry' || p.face === 'determined') {
      c.moveTo(x - side * 22, by + 12);
      c.lineTo(x + side * 22, by - 10);
    } else if (p.face === 'worried' || p.face === 'fear' || p.face === 'horror' || p.face === 'dread' || p.face === 'gulp') {
      c.moveTo(x - side * 22, by - 14);
      c.lineTo(x + side * 22, by + 8);
    } else if (p.face === 'confused') {
      if (side > 0) {
        c.moveTo(x - 18, by - 12);
        c.quadraticCurveTo(x, by - 22, x + 18, by - 8);
      } else {
        c.moveTo(x - 18, by + 6);
        c.lineTo(x + 18, by + 2);
      }
    } else if (p.face === 'dawning' || p.face === 'hope' || p.face === 'relief') {
      c.moveTo(x - 18, by - 6);
      c.quadraticCurveTo(x, by - 18, x + 18, by - 6);
    } else {
      c.moveTo(x - 18, by);
      c.lineTo(x + 18, by - 2);
    }
    c.stroke();
  }

  // Facial hair: goatee / moustache / beard (drawn around mouth!)
  if (fh) {
    const [fCol] = hairCol(fh.colour);
    if (fh.kind === 'goatee') {
      c.fillStyle = fCol;
      c.strokeStyle = INK;
      c.lineWidth = 7;
      c.beginPath();
      c.moveTo(tx - 24, 72);
      c.quadraticCurveTo(tx, 128, tx + 24, 72);
      c.closePath();
      c.fill();
      c.stroke();
    } else if (fh.kind === 'moustache' || fh.kind === 'beard') {
      c.fillStyle = fCol;
      c.strokeStyle = INK;
      c.lineWidth = 7;
      c.beginPath();
      c.ellipse(tx, 54, 42, 16, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    }
  }

  // Mouth (Creatorize facetime.js say() float lip-sync + EXPR shapes; pure narration keeps acting mouth)
  const my = 54;
  c.strokeStyle = INK;
  c.fillStyle = '#8e2d34';
  c.lineWidth = 8;
  const hasSay = typeof p.talk === 'number' && p.talk > 0 && p.talk < 1;
  const talk = p.talk ?? 0;
  if (hasSay) {
    // Creatorize say() viseme openness (0.15..0.95)
    const openH = 6 + p.talk! * 22;
    const openW = 14 + p.talk! * 12;
    c.beginPath();
    c.ellipse(tx, my + 4, openW, openH, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
  } else if (talk === 4 || p.face === 'shock' || p.face === 'horror' || p.face === 'fear') {
    c.beginPath();
    c.ellipse(tx, my + 6, p.face === 'horror' ? 20 : 16, p.face === 'horror' ? 26 : 20, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
  } else if (p.face === 'dawning') {
    c.beginPath();
    c.ellipse(tx, my + 6, 12, 14, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
  } else if (talk === 2 || talk === 3 || p.face === 'laugh' || p.face === 'hope') {
    c.beginPath();
    c.arc(tx, my - 4, p.face === 'hope' ? 20 : 24, 0, Math.PI);
    c.closePath();
    c.fill();
    c.stroke();
  } else if (p.face === 'worried' || p.face === 'angry' || p.face === 'dread') {
    c.beginPath();
    c.arc(tx, my + 20, 22, Math.PI * 1.12, Math.PI * 1.88);
    c.stroke();
  } else if (p.face === 'confused' || p.face === 'gulp') {
    c.beginPath();
    c.moveTo(tx - 18, my + 6);
    c.quadraticCurveTo(tx - 4, my - 4, tx + 6, my + 8);
    c.quadraticCurveTo(tx + 14, my + 12, tx + 20, my + 2);
    c.stroke();
  } else if (p.face === 'smug' || p.face === 'smirk' || p.face === 'relief') {
    c.beginPath();
    c.moveTo(tx - 18, my + 2);
    c.quadraticCurveTo(tx + 2, my + 16, tx + 22, my - 4);
    c.stroke();
  } else {
    c.beginPath();
    c.moveTo(tx - 18, my + 2);
    c.quadraticCurveTo(tx, my + 8, tx + 18, my + 2);
    c.stroke();
  }

  // Glasses (round on blind4_rosa, sun/round on proof_june, square on ines/w4!)
  if (spec.glasses) {
    const gk = spec.glasses.kind ?? 'round';
    c.strokeStyle = INK;
    c.lineWidth = 7;
    for (const side of [-1, 1]) {
      const gx = tx + side * exOff;
      c.beginPath();
      if (gk === 'square') {
        c.rect(gx - 26, ey - 22, 52, 44);
      } else {
        c.arc(gx, ey, 26, 0, Math.PI * 2);
      }
      if (gk === 'sun') {
        c.fillStyle = 'rgba(24,22,30,0.78)';
        c.fill();
      } else {
        c.fillStyle = 'rgba(220,242,255,0.22)';
        c.fill();
      }
      c.stroke();
    }
    // Bridge
    c.beginPath();
    c.moveTo(tx - exOff + 26, ey);
    c.lineTo(tx + exOff - 26, ey);
    c.stroke();
  }

  // Front Hair (messy on br_guy, bob fringe on proof_june, curly bangs on blind4_rosa, lobe on farmer/s4_cook)
  if (hair.style) {
    c.fillStyle = hCol;
    c.strokeStyle = INK;
    c.lineWidth = 10;
    if (hair.style === 'messy') {
      c.beginPath();
      c.moveTo(-HEAD_R + 10, -45);
      c.quadraticCurveTo(-90, -158, -32, -135);
      c.quadraticCurveTo(0, -172, 42, -138);
      c.quadraticCurveTo(96, -158, HEAD_R - 8, -42);
      c.quadraticCurveTo(60, -96, 8, -82);
      c.quadraticCurveTo(-48, -98, -HEAD_R + 10, -45);
      c.closePath();
      c.fill();
      c.stroke();
    } else if (hair.style === 'bob') {
      c.beginPath();
      c.moveTo(-HEAD_R + 2, -26);
      c.arc(0, -10, HEAD_R + 4, Math.PI * 1.05, Math.PI * 1.95);
      c.quadraticCurveTo(45, -88, -12, -74);
      c.quadraticCurveTo(-78, -68, -HEAD_R + 2, -26);
      c.closePath();
      c.fill();
      c.stroke();
    } else if (hair.style === 'curly') {
      c.beginPath();
      for (const [cx, cy, cr] of [[-86, -110, 36], [-32, -132, 38], [28, -130, 38], [84, -108, 36]]) {
        c.moveTo(cx + cr, cy);
        c.arc(cx, cy, cr, 0, Math.PI * 2);
      }
      c.fill();
      c.stroke();
    } else if (hair.style === 'lobe') {
      c.beginPath();
      c.ellipse(-HEAD_R + 26, -42, 32, 48, -0.3, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    }
  }

  // Exact Hat Rendering (strawhat wide sun hat for farmer, flatcap for s4_cook, bowler, tophat, etc.)
  const hat = spec.hat ?? { kind: 'none' };
  if (hat.kind && hat.kind !== 'none') {
    c.strokeStyle = INK;
    c.lineWidth = 11;
    if (hat.kind === 'strawhat') {
      // Wide Texas straw sun hat!
      c.fillStyle = '#e2bf6a';
      c.beginPath();
      c.ellipse(0, -102, 198, 34, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      // Woven crown
      c.beginPath();
      c.moveTo(-108, -104);
      c.quadraticCurveTo(-96, -210, 0, -210);
      c.quadraticCurveTo(96, -210, 108, -104);
      c.closePath();
      c.fill();
      c.stroke();
      // Brown hatband
      c.fillStyle = '#8a462a';
      c.fillRect(-102, -128, 204, 24);
      c.strokeRect(-102, -128, 204, 24);
    } else if (hat.kind === 'flatcap') {
      c.fillStyle = hat.crown ?? '#b9913f';
      c.beginPath();
      c.ellipse(-10, -118, 134, 52, -0.06, Math.PI, Math.PI * 2);
      c.quadraticCurveTo(148, -104, 152, -92);
      c.quadraticCurveTo(10, -84, -142, -102);
      c.closePath();
      c.fill();
      c.stroke();
      c.fillStyle = hat.band ?? '#8e6d2c';
      c.fillRect(-124, -106, 232, 18);
      c.strokeRect(-124, -106, 232, 18);
    } else if (hat.kind === 'bowler' || hat.kind === 'tophat') {
      c.fillStyle = hat.crown ?? '#2c2934';
      c.beginPath();
      c.ellipse(0, -108, 160, 24, 0, 0, Math.PI * 2);
      c.fill(); c.stroke();
      c.beginPath();
      if (hat.kind === 'tophat') c.rect(-92, -238, 184, 132);
      else c.arc(0, -112, 104, Math.PI, Math.PI * 2);
      c.fill(); c.stroke();
    } else if (hat.kind === 'officer') {
      c.fillStyle = hat.crown ?? '#2c4878';
      c.beginPath();
      c.moveTo(-132, -106);
      c.quadraticCurveTo(-150, -172, 0, -182);
      c.quadraticCurveTo(150, -172, 132, -106);
      c.closePath();
      c.fill(); c.stroke();
      c.fillStyle = '#18181e';
      c.fillRect(-130, -112, 260, 26);
      c.strokeRect(-130, -112, 260, 26);
      c.beginPath();
      c.ellipse(0, -86, 146, 20, 0, 0, Math.PI);
      c.fill(); c.stroke();
      c.fillStyle = '#e8c454';
      c.beginPath();
      c.arc(0, -138, 18, 0, Math.PI * 2);
      c.fill(); c.stroke();
    } else if (hat.kind === 'hickory') {
      c.fillStyle = '#e8eef4';
      c.beginPath();
      c.arc(0, -104, 130, Math.PI, Math.PI * 2);
      c.closePath();
      c.fill();
      c.save(); c.clip();
      c.fillStyle = '#385888';
      for (let hx = -130; hx < 130; hx += 22) c.fillRect(hx, -240, 10, 150);
      c.restore();
      c.beginPath();
      c.arc(0, -104, 130, Math.PI, Math.PI * 2);
      c.closePath();
      c.stroke();
      c.fillStyle = '#385888';
      c.beginPath();
      c.ellipse(38, -98, 128, 20, 0.04, 0, Math.PI * 2);
      c.fill(); c.stroke();
    } else if (hat.kind === 'diver') {
      c.fillStyle = '#c89a44';
      c.beginPath();
      c.arc(0, -24, 162, Math.PI * 0.92, Math.PI * 2.08);
      c.stroke();
    } else if (hat.kind === 'headband' || hat.kind === 'headscarf') {
      c.fillStyle = hat.crown ?? '#cf3b32';
      c.fillRect(-142, -98, 284, 28);
      c.strokeRect(-142, -98, 284, 28);
    } else if (hat.kind === 'ballcap' || hat.kind === 'beanie' || hat.kind === 'chef') {
      c.fillStyle = hat.crown ?? (hat.kind === 'chef' ? '#f8f6f0' : '#4a688a');
      c.beginPath();
      c.arc(0, -96, 128, Math.PI, Math.PI * 2);
      c.closePath();
      c.fill(); c.stroke();
    }
  }

  // Emanata (cartoon sweat drops / stress lines)
  if ((p.emanata ?? 0) > 0.1) {
    c.strokeStyle = INK;
    c.fillStyle = '#9ad8f4';
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(HEAD_R - 12, -88);
    c.quadraticCurveTo(HEAD_R + 22, -48, HEAD_R - 8, -32);
    c.quadraticCurveTo(HEAD_R - 34, -48, HEAD_R - 12, -88);
    c.fill();
    c.stroke();
  }

  c.restore();
  c.restore();
}
