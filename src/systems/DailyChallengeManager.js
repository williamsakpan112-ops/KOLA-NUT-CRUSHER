/**
 * Crystal Frontier — DailyChallengeManager
 * Pure ES6 module with zero Phaser or DOM dependencies.
 * Generates a deterministic daily seeded puzzle per calendar date (YYYY-MM-DD),
 * tracks completion streaks, and grants bonus coin rewards once per day.
 */

import { CRYSTAL_TYPES } from '../data/config.js';
import { REWARD_RULES } from '../data/rewards.js';
import { THEME_TILES } from '../data/theme.js';
import { WORLDS } from '../data/worlds.js';
import { OBJECTIVE_TYPES } from './ObjectiveManager.js';
import { OBSTACLE_TYPES } from './ObstacleManager.js';
import { SeededRandom } from './SeededRandom.js';

const DAILY_TITLES = Object.freeze([
  'Ube Harvest',
  'Palm Grove Harvest',
  'Market Bell Special',
  'Kola Welcome',
  'Groundnut Market',
  'Alligator Spice',
  'Garden Egg Basket',
]);

function dateToKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function hashDateKey(dateKey) {
  let hash = 2166136261;
  for (let i = 0; i < dateKey.length; i += 1) {
    hash ^= dateKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) || 1337;
}

function isYesterday(prevKey, todayKey) {
  if (!prevKey || !todayKey) return false;
  const prev = new Date(`${prevKey}T12:00:00Z`);
  const today = new Date(`${todayKey}T12:00:00Z`);
  const diffDays = Math.round((today.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24));
  return diffDays === 1;
}

export class DailyChallengeManager {
  constructor(saveManager) {
    this._saveManager = saveManager;
  }

  get data() {
    return this._saveManager.data;
  }

  _ensureFields() {
    if (!this.data.daily || typeof this.data.daily !== 'object') {
      this.data.daily = {
        lastCompletedDate: null,
        streak: 0,
        bestStreak: 0,
        totalCompleted: 0,
      };
    }
    if (!Number.isInteger(this.data.daily.totalCompleted) || this.data.daily.totalCompleted < 0) {
      this.data.daily.totalCompleted = this.data.stats?.dailyCompleted ?? 0;
    }
    if (!Number.isFinite(this.data.fragments) || this.data.fragments < 0) {
      this.data.fragments = 0;
    }
  }

  getTodayKey(date = new Date()) {
    return dateToKey(date);
  }

  getChallenge(date = new Date()) {
    this._ensureFields();
    const dateKey = this.getTodayKey(date);
    const seed = hashDateKey(dateKey);
    const rng = new SeededRandom(seed);

    const world = WORLDS[rng.nextInt(0, WORLDS.length - 1)];
    const title = DAILY_TITLES[rng.nextInt(0, DAILY_TITLES.length - 1)];
    const allTypes = CRYSTAL_TYPES.map((c) => c.id);
    const primaryType = rng.pick(allTypes);

    const obstacles = [
      { type: OBSTACLE_TYPES.CORRUPTED, row: 3, col: 3, layers: 1 },
      { type: OBSTACLE_TYPES.CORRUPTED, row: 3, col: 4, layers: 1 },
      { type: OBSTACLE_TYPES.CORRUPTED, row: 4, col: 3, layers: 1 },
      { type: OBSTACLE_TYPES.CORRUPTED, row: 4, col: 4, layers: 1 },
      { type: OBSTACLE_TYPES.ICE, row: 2, col: 2, layers: 1 },
      { type: OBSTACLE_TYPES.ICE, row: 2, col: 5, layers: 1 },
      { type: OBSTACLE_TYPES.ICE, row: 5, col: 2, layers: 1 },
      { type: OBSTACLE_TYPES.ICE, row: 5, col: 5, layers: 1 },
    ];

    const completedToday = this.data.daily.lastCompletedDate === dateKey;
    const activeStreak =
      completedToday || isYesterday(this.data.daily.lastCompletedDate, dateKey)
        ? this.data.daily.streak
        : 0;

    return {
      isDailyChallenge: true,
      dateKey,
      seed,
      title,
      worldId: world.id,
      worldName: world.name,
      worldKey: world.key,
      levelNumber: 0,
      name: `Daily · ${title}`,
      rows: 8,
      cols: 8,
      moves: 22,
      timerSeconds: null,
      targetScore: 1800,
      rewardCoins: REWARD_RULES.dailyChallenge.firstClearCoins,
      rewardFragments: REWARD_RULES.dailyChallenge.firstClearFragments,
      boosterReward: REWARD_RULES.dailyChallenge.boosterReward,
      note: REWARD_RULES.dailyChallenge.note,
      availableCrystalTypes: allTypes,
      objectives: [
        { type: OBJECTIVE_TYPES.COLLECTION, crystalType: primaryType, target: 16 },
        { type: OBJECTIVE_TYPES.CLEAR_CORRUPTED, target: 4 },
        { type: OBJECTIVE_TYPES.CLEAR_OBSTACLE, obstacleType: OBSTACLE_TYPES.ICE, target: 4 },
      ],
      obstacles,
      starThresholds: [1800, 2900, 4200],
      completedToday,
      streak: activeStreak,
      bestStreak: this.data.daily.bestStreak ?? 0,
      totalCompleted: this.data.daily.totalCompleted ?? 0,
      tutorial: {
        enabled: true,
        message: `${title}: clear ash tiles, clay pots, and ${THEME_TILES[primaryType]?.pluralName ?? primaryType}.`,
      },
    };
  }

  recordCompletion(date = new Date()) {
    this._ensureFields();
    const dateKey = this.getTodayKey(date);
    const alreadyDone = this.data.daily.lastCompletedDate === dateKey;
    const cfg = REWARD_RULES.dailyChallenge;

    if (!alreadyDone) {
      const nextStreak = isYesterday(this.data.daily.lastCompletedDate, dateKey)
        ? (this.data.daily.streak ?? 0) + 1
        : 1;
      this.data.daily.lastCompletedDate = dateKey;
      this.data.daily.streak = nextStreak;
      this.data.daily.bestStreak = Math.max(this.data.daily.bestStreak ?? 0, nextStreak);
      this.data.daily.totalCompleted += 1;
      this.data.coins += cfg.firstClearCoins;
      this.data.fragments += cfg.firstClearFragments;

      let boosterEarned = null;
      if (cfg.boosterReward && this.data.boosters && typeof this.data.boosters[cfg.boosterReward] === 'number') {
        this.data.boosters[cfg.boosterReward] += 1;
        boosterEarned = cfg.boosterReward;
      }

      this._saveManager.save();
      return {
        alreadyDone: false,
        coinsEarned: cfg.firstClearCoins,
        fragmentsEarned: cfg.firstClearFragments,
        boosterEarned,
        streak: nextStreak,
        bestStreak: this.data.daily.bestStreak,
        totalCompleted: this.data.daily.totalCompleted,
      };
    }

    this.data.coins += cfg.replayCoins;
    this.data.fragments += cfg.replayFragments;
    this._saveManager.save();

    return {
      alreadyDone: true,
      coinsEarned: cfg.replayCoins,
      fragmentsEarned: cfg.replayFragments,
      boosterEarned: null,
      streak: this.data.daily.streak,
      bestStreak: this.data.daily.bestStreak,
      totalCompleted: this.data.daily.totalCompleted,
    };
  }
}
