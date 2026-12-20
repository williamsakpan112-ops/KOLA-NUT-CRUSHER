/**
 * Crystal Frontier — Central Game Configuration
 * All gameplay dimensions, crystal definitions, scene keys, rewards,
 * and visual palette tokens live here so balancing stays data-driven.
 */

import { THEME_META, THEME_PALETTE, THEME_TILES } from './theme.js';

export const GAME_CONFIG = Object.freeze({
  title: THEME_META.title,
  version: '0.1.0',
  saveKey: 'crystalFrontierSave',
  saveCorruptBackupKey: 'crystalFrontierSave_corrupt_backup',
  saveVersion: 2,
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
  MENU_BACKDROP: 'lagos_market_menu_backdrop',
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
  deepPine: THEME_PALETTE.warmEarth,
  pineShadow: THEME_PALETTE.earthShadow,
  emeraldPanel: THEME_PALETTE.nigerianGreenDeep,
  emeraldBorder: THEME_PALETTE.nigerianGreen,
  riverTeal: THEME_PALETTE.nigerianGreen,
  sunstoneGold: THEME_PALETTE.gold,
  sunstoneDeep: THEME_PALETTE.goldDeep,
  ivory: THEME_PALETTE.ivory,
  mistText: THEME_PALETTE.mistText,
});

/**
 * Six sacred feast ingredient tiles (internal IDs preserved unchanged).
 * Every tile pairs a distinctive color with a unique outer silhouette and
 * bold outline for strong readability and colorblind accessibility.
 */
export const CRYSTAL_TYPES = Object.freeze(
  ['ruby', 'sapphire', 'emerald', 'sunstone', 'amethyst', 'azure'].map((id) => {
    const t = THEME_TILES[id];
    return Object.freeze({
      id: t.id,
      name: t.name,
      hex: t.hex,
      lightHex: t.lightHex,
      darkHex: t.darkHex,
      rimHex: t.rimHex,
      shape: t.shape,
      symbol: t.symbol,
    });
  })
);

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
