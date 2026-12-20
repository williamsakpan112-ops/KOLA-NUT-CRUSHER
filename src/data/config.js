/**
 * Crystal Frontier — Central Game Configuration
 * All gameplay dimensions, crystal definitions, scene keys, rewards,
 * and visual palette tokens live here so balancing stays data-driven.
 */

export const GAME_CONFIG = Object.freeze({
  title: 'Crystal Frontier',
  version: '0.1.0',
  saveKey: 'crystalFrontierSave',
  saveVersion: 1,
  logicalWidth: 540,
  logicalHeight: 960,
  board: Object.freeze({
    rows: 8,
    cols: 8,
    padding: 18,
    cellGap: 3,
    topSafeY: 166,
    bottomSafeY: 752,
  }),
  maxCascadeDepth: 25,
  animation: Object.freeze({
    sceneFadeMs: 280,
    minPreloadDisplayMs: 650,
    swapDurationMs: 160,
    clearDurationMs: 180,
    fallBaseMs: 110,
  }),
});

export const SCENE_KEYS = Object.freeze({
  BOOT: 'BootScene',
  PRELOAD: 'PreloadScene',
  MENU: 'MenuScene',
  GAME: 'GameScene',
  MAP: 'MapScene',
  RESULT: 'ResultScene',
});

export const ASSET_KEYS = Object.freeze({
  VALLEY_PORTRAIT: 'emerald_valley_portrait',
  MOUNTAINS_PORTRAIT: 'crystal_mountains_portrait',
  RUINS_PORTRAIT: 'forgotten_ruins_portrait',
  SUNKEN_PORTRAIT: 'sunken_kingdom_portrait',
  SKYBOUND_PORTRAIT: 'skybound_empire_portrait',
  PARTICLE_GLOW: 'fx_particle_glow',
  BOARD_CELL: 'ui_board_cell',
  CRYSTAL_PREFIX: 'crystal_',
  OBSTACLE_ICE: 'obs_ice',
  OBSTACLE_ICE_2: 'obs_ice_2',
  OBSTACLE_STONE: 'obs_stone',
  OBSTACLE_STONE_2: 'obs_stone_2',
  OBSTACLE_LOCKED: 'obs_locked',
  OBSTACLE_LOCKED_2: 'obs_locked_2',
  OBSTACLE_CORRUPTED: 'obs_corrupted',
  OBSTACLE_CORRUPTED_2: 'obs_corrupted_2',
  OBSTACLE_VINES: 'obs_vines',
  OBSTACLE_VINES_2: 'obs_vines_2',
  FOREST_SPIRIT: 'entity_spirit',
});

export const PALETTE = Object.freeze({
  deepPine: '#0b221d',
  pineShadow: '#071713',
  emeraldPanel: '#143b32',
  emeraldBorder: '#2a6254',
  riverTeal: '#2dd4bf',
  sunstoneGold: '#e8b856',
  sunstoneDeep: '#b98324',
  ivory: '#f3f7f4',
  mistText: '#b8d1c9',
});

/**
 * Six initial crystal types from GDD Part 3.1.
 * Every crystal pairs a distinctive color with a unique outer shape
 * and interior carved symbol for strong readability and accessibility.
 */
export const CRYSTAL_TYPES = Object.freeze([
  Object.freeze({
    id: 'ruby',
    name: 'Ruby Crystal',
    hex: '#e0414f',
    lightHex: '#ff8a95',
    darkHex: '#7d1522',
    shape: 'diamond',
    symbol: 'flame',
  }),
  Object.freeze({
    id: 'sapphire',
    name: 'Sapphire Crystal',
    hex: '#2e78e8',
    lightHex: '#8bc0ff',
    darkHex: '#133a7a',
    shape: 'teardrop',
    symbol: 'wave',
  }),
  Object.freeze({
    id: 'emerald',
    name: 'Emerald Crystal',
    hex: '#28b86b',
    lightHex: '#86efb3',
    darkHex: '#0d542f',
    shape: 'hexagon',
    symbol: 'leaf',
  }),
  Object.freeze({
    id: 'sunstone',
    name: 'Sunstone',
    hex: '#efb92e',
    lightHex: '#ffe68c',
    darkHex: '#875c08',
    shape: 'octagon',
    symbol: 'sun',
  }),
  Object.freeze({
    id: 'amethyst',
    name: 'Amethyst Crystal',
    hex: '#9a52e0',
    lightHex: '#d5a8ff',
    darkHex: '#481b78',
    shape: 'triangle',
    symbol: 'crescent',
  }),
  Object.freeze({
    id: 'azure',
    name: 'Azure Crystal',
    hex: '#22c2d9',
    lightHex: '#92f0fc',
    darkHex: '#0c5c69',
    shape: 'star',
    symbol: 'spark',
  }),
]);

export const CRYSTAL_TYPE_MAP = Object.freeze(
  CRYSTAL_TYPES.reduce((acc, crystal) => {
    acc[crystal.id] = crystal;
    return acc;
  }, {})
);

/**
 * Config-driven reward values (GDD Part 9.3).
 */
export const REWARD_CONFIG = Object.freeze({
  levelCompletionCoins: 20,
  oneStarBonusCoins: 5,
  twoStarBonusCoins: 10,
  threeStarBonusCoins: 20,
});

/**
 * Unified booster catalog reconciling GDD Part 5.2 and Part 13.
 */
export const DEFAULT_BOOSTERS = Object.freeze({
  hammer: 2,
  crystalSwap: 1,
  energyPulse: 1,
  extraMove: 1,
  shuffle: 2,
});
