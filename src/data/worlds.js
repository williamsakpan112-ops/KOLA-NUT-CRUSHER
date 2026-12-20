/**
 * Kola Nut Crush — Modular World Definitions (GDD Parts 2 & 8.4)
 * Defines all five visually distinct Nigerian realms with unique backgrounds,
 * environmental effects, level markers, world-specific obstacles,
 * procedural music identities, characters, dialogue, unlock requirements,
 * and restoration progression stages. Display strings and palettes route
 * through src/data/theme.js while all internal IDs and mechanics stay intact.
 */

import { ASSET_KEYS } from './config.js';
import { THEME_WORLDS } from './theme.js';

const W1 = THEME_WORLDS.emerald_valley;
const W2 = THEME_WORLDS.crystal_mountains;
const W3 = THEME_WORLDS.forgotten_ruins;
const W4 = THEME_WORLDS.sunken_kingdom;
const W5 = THEME_WORLDS.skybound_empire;

export const WORLDS = Object.freeze([
  Object.freeze({
    id: 1,
    key: 'emerald_valley',
    name: W1.name,
    chapterLabel: 'World 1',
    subtitle: W1.subtitle,
    intro: W1.intro,
    backgroundKey: ASSET_KEYS.VALLEY_PORTRAIT,
    ambientParticle: 'fireflies',
    markerShape: 'leaf',
    worldObstacles: W1.obstacles,
    levelRange: Object.freeze([1, 4]),
    totalLevels: 4,
    palette: W1.palette,
    musicProfile: Object.freeze({
      label: W1.musicLabel,
      scale: Object.freeze([261.63, 293.66, 329.63, 392.0, 440.0, 523.25]),
      wave: 'sine',
      tempoMs: 560,
      volume: 0.032,
    }),
    character: W1.character,
    unlockRequirement: Object.freeze({
      previousWorldId: null,
      minCompletedLevels: 0,
      minStars: 0,
    }),
    restorationStages: Object.freeze([
      Object.freeze({ threshold: 0, label: W1.restorationLabels[0] }),
      Object.freeze({ threshold: 25, label: W1.restorationLabels[1] }),
      Object.freeze({ threshold: 60, label: W1.restorationLabels[2] }),
      Object.freeze({ threshold: 100, label: W1.restorationLabels[3] }),
    ]),
    nodePositions: Object.freeze([
      Object.freeze({ x: 0.28, y: 0.61 }),
      Object.freeze({ x: 0.7, y: 0.52 }),
      Object.freeze({ x: 0.31, y: 0.41 }),
      Object.freeze({ x: 0.68, y: 0.31 }),
    ]),
    availableInV1: true,
  }),
  Object.freeze({
    id: 2,
    key: 'crystal_mountains',
    name: W2.name,
    chapterLabel: 'World 2',
    subtitle: W2.subtitle,
    intro: W2.intro,
    backgroundKey: ASSET_KEYS.MOUNTAINS_PORTRAIT,
    ambientParticle: 'snow',
    markerShape: 'diamond',
    worldObstacles: W2.obstacles,
    levelRange: Object.freeze([5, 8]),
    totalLevels: 4,
    palette: W2.palette,
    musicProfile: Object.freeze({
      label: W2.musicLabel,
      scale: Object.freeze([293.66, 329.63, 369.99, 440.0, 493.88, 587.33]),
      wave: 'triangle',
      tempoMs: 620,
      volume: 0.026,
    }),
    character: W2.character,
    unlockRequirement: Object.freeze({
      previousWorldId: 1,
      minCompletedLevels: 2,
      minStars: 2,
    }),
    restorationStages: Object.freeze([
      Object.freeze({ threshold: 0, label: W2.restorationLabels[0] }),
      Object.freeze({ threshold: 25, label: W2.restorationLabels[1] }),
      Object.freeze({ threshold: 60, label: W2.restorationLabels[2] }),
      Object.freeze({ threshold: 100, label: W2.restorationLabels[3] }),
    ]),
    nodePositions: Object.freeze([
      Object.freeze({ x: 0.34, y: 0.62 }),
      Object.freeze({ x: 0.68, y: 0.52 }),
      Object.freeze({ x: 0.28, y: 0.4 }),
      Object.freeze({ x: 0.66, y: 0.31 }),
    ]),
    availableInV1: true,
  }),
  Object.freeze({
    id: 3,
    key: 'forgotten_ruins',
    name: W3.name,
    chapterLabel: 'World 3',
    subtitle: W3.subtitle,
    intro: W3.intro,
    backgroundKey: ASSET_KEYS.RUINS_PORTRAIT,
    ambientParticle: 'dust',
    markerShape: 'octagon',
    worldObstacles: W3.obstacles,
    levelRange: Object.freeze([9, 12]),
    totalLevels: 4,
    palette: W3.palette,
    musicProfile: Object.freeze({
      label: W3.musicLabel,
      scale: Object.freeze([220.0, 261.63, 293.66, 329.63, 392.0, 440.0]),
      wave: 'triangle',
      tempoMs: 580,
      volume: 0.025,
    }),
    character: W3.character,
    unlockRequirement: Object.freeze({
      previousWorldId: 2,
      minCompletedLevels: 2,
      minStars: 2,
    }),
    restorationStages: Object.freeze([
      Object.freeze({ threshold: 0, label: W3.restorationLabels[0] }),
      Object.freeze({ threshold: 25, label: W3.restorationLabels[1] }),
      Object.freeze({ threshold: 60, label: W3.restorationLabels[2] }),
      Object.freeze({ threshold: 100, label: W3.restorationLabels[3] }),
    ]),
    nodePositions: Object.freeze([
      Object.freeze({ x: 0.68, y: 0.61 }),
      Object.freeze({ x: 0.3, y: 0.51 }),
      Object.freeze({ x: 0.69, y: 0.4 }),
      Object.freeze({ x: 0.33, y: 0.3 }),
    ]),
    availableInV1: true,
  }),
  Object.freeze({
    id: 4,
    key: 'sunken_kingdom',
    name: W4.name,
    chapterLabel: 'World 4',
    subtitle: W4.subtitle,
    intro: W4.intro,
    backgroundKey: ASSET_KEYS.SUNKEN_PORTRAIT,
    ambientParticle: 'bubbles',
    markerShape: 'circle',
    worldObstacles: W4.obstacles,
    levelRange: Object.freeze([13, 16]),
    totalLevels: 4,
    palette: W4.palette,
    musicProfile: Object.freeze({
      label: W4.musicLabel,
      scale: Object.freeze([246.94, 293.66, 329.63, 392.0, 440.0, 493.88]),
      wave: 'sine',
      tempoMs: 640,
      volume: 0.03,
    }),
    character: W4.character,
    unlockRequirement: Object.freeze({
      previousWorldId: 3,
      minCompletedLevels: 2,
      minStars: 2,
    }),
    restorationStages: Object.freeze([
      Object.freeze({ threshold: 0, label: W4.restorationLabels[0] }),
      Object.freeze({ threshold: 25, label: W4.restorationLabels[1] }),
      Object.freeze({ threshold: 60, label: W4.restorationLabels[2] }),
      Object.freeze({ threshold: 100, label: W4.restorationLabels[3] }),
    ]),
    nodePositions: Object.freeze([
      Object.freeze({ x: 0.3, y: 0.61 }),
      Object.freeze({ x: 0.64, y: 0.51 }),
      Object.freeze({ x: 0.34, y: 0.4 }),
      Object.freeze({ x: 0.69, y: 0.3 }),
    ]),
    availableInV1: true,
  }),
  Object.freeze({
    id: 5,
    key: 'skybound_empire',
    name: W5.name,
    chapterLabel: 'World 5',
    subtitle: W5.subtitle,
    intro: W5.intro,
    backgroundKey: ASSET_KEYS.SKYBOUND_PORTRAIT,
    ambientParticle: 'stars',
    markerShape: 'star',
    worldObstacles: W5.obstacles,
    levelRange: Object.freeze([17, 20]),
    totalLevels: 4,
    palette: W5.palette,
    musicProfile: Object.freeze({
      label: W5.musicLabel,
      scale: Object.freeze([329.63, 392.0, 440.0, 493.88, 587.33, 659.25]),
      wave: 'sine',
      tempoMs: 520,
      volume: 0.028,
    }),
    character: W5.character,
    unlockRequirement: Object.freeze({
      previousWorldId: 4,
      minCompletedLevels: 2,
      minStars: 2,
    }),
    restorationStages: Object.freeze([
      Object.freeze({ threshold: 0, label: W5.restorationLabels[0] }),
      Object.freeze({ threshold: 25, label: W5.restorationLabels[1] }),
      Object.freeze({ threshold: 60, label: W5.restorationLabels[2] }),
      Object.freeze({ threshold: 100, label: W5.restorationLabels[3] }),
    ]),
    nodePositions: Object.freeze([
      Object.freeze({ x: 0.68, y: 0.62 }),
      Object.freeze({ x: 0.29, y: 0.52 }),
      Object.freeze({ x: 0.67, y: 0.41 }),
      Object.freeze({ x: 0.48, y: 0.29 }),
    ]),
    availableInV1: true,
  }),
]);

export function getWorldById(worldId) {
  return WORLDS.find((world) => world.id === worldId) ?? WORLDS[0];
}

export function getWorldForLevel(levelNumber) {
  return (
    WORLDS.find(
      (world) => levelNumber >= world.levelRange[0] && levelNumber <= world.levelRange[1]
    ) ?? WORLDS[0]
  );
}
