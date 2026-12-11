import { FilmDef, Word } from '../../types';
import { DURATION, Film } from './film';
import words from './words.json';

const words_ = words as Word[];

export const abilene: FilmDef = {
  id: 'Abilene',
  duration: DURATION,
  words: words_,
  voice: 'abilene/voice.wav',
  captions: {
    words: 1,
    y: 0.705,
    lead: 0.02,
    font: 'ArabicCap',
    weight: 700,
    size: 68,
    color: '#F7F6F6',
    stroke: 8,
    strokeColor: '#0D0709',
    shadow: '0px 4px 10px rgba(0,0,0,0.65)',
  },
  create: (canvas, o) => Film.create(canvas, o),
};
