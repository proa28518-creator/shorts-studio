import { FilmDef } from '../types';
import { abilene } from './abilene';
import { STORY_FILMS } from './generatedStories';
import { mill } from './mill';
import { starterDay, starterNight } from './starter';

export const FILMS: FilmDef[] = [abilene, ...STORY_FILMS, mill, starterDay, starterNight];
