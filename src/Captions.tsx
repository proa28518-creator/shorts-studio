import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { CaptionStyle, Word } from './types';

export const DEFAULT_CAPTIONS: CaptionStyle = {
  words: 1,
  minHold: 0.65,
  y: 0.705, // Exact 28-Shorts measured vertical center (70.5%)
  lead: 0.02, // Tight word-start sync
  font: 'CapSans',
  weight: 900,
  size: 76,
  color: '#FCFCFA',
  stroke: 10, // Thick crisp black outline
  strokeColor: '#080606',
  shadow: '0px 5px 10px rgba(0,0,0,0.62)',
};

interface Group {
  s: number;
  e: number;
  text: string;
}

function groups(words: Word[], per: number, minHold: number): Group[] {
  const out: Group[] = [];
  let cur: Word[] = [];
  const flush = () => {
    if (!cur.length) return;
    out.push({
      s: cur[0].s,
      e: cur[cur.length - 1].e,
      text: cur
        .map((w) => w.w + w.p)
        .join(' ')
        .replace(/["“”]/g, ''),
    });
    cur = [];
  };
  for (let i = 0; i < words.length; i++) {
    cur.push(words[i]);
    if (per > 1 && /[.,!?;:،؟]/.test(words[i].p)) {
      flush();
      continue;
    }
    if (cur.length >= per) {
      const nxt = words[i + 1];
      if (per > 1 && nxt && cur.length < per + 1 && nxt.s - cur[0].s < minHold) continue;
      flush();
    }
  }
  flush();
  return out;
}

export const Captions: React.FC<{ words: Word[]; style?: Partial<CaptionStyle> }> = ({ words, style }) => {
  const c = { ...DEFAULT_CAPTIONS, ...style };
  const frame = useCurrentFrame();
  const { fps, height } = useVideoConfig();
  const t = frame / fps;
  const gs = React.useMemo(() => groups(words, c.words, c.minHold), [words, c.words, c.minHold]);
  let shown: Group | null = null;
  for (let i = 0; i < gs.length; i++) {
    const on = Math.max(0, gs[i].s - c.lead);
    const off = i + 1 < gs.length ? Math.max(gs[i + 1].s - c.lead, gs[i].e) : gs[i].e + 0.55;
    if (t >= on && t < off) shown = gs[i];
  }
  if (!shown) return null;
  // Competitor upgrade (Zack D. Films / 2026 viral Shorts): crisp 3-frame kinetic pop-in scale on word onset
  const age = Math.max(0, t - Math.max(0, shown.s - c.lead));
  const pop = age < 0.1 ? 1.14 - 0.14 * (age / 0.1) : 1.0;
  const isArabic = /[\u0600-\u06FF]/.test(shown.text);
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <div
        dir={isArabic ? 'rtl' : 'ltr'}
        style={{
          position: 'absolute',
          left: 40,
          right: 40,
          top: height * c.y,
          transform: `translateY(-50%) scale(${pop.toFixed(3)})`,
          textAlign: 'center',
          fontFamily: isArabic ? 'ArabicCap' : c.font,
          fontWeight: c.weight,
          fontSize: c.size,
          letterSpacing: isArabic ? '0px' : c.font === 'CapSans' ? '-0.015em' : '0.005em',
          color: c.color,
          WebkitTextStroke: c.stroke ? `${c.stroke}px ${c.strokeColor}` : undefined,
          paintOrder: 'stroke fill',
          textShadow: c.shadow,
          whiteSpace: c.words > 1 ? 'nowrap' : undefined,
        }}
      >
        {shown.text}
      </div>
    </AbsoluteFill>
  );
};
