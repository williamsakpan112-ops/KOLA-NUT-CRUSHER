/**
 * Crystal Frontier — AchievementManager
 * Pure ES6 module with zero Phaser or DOM dependencies.
 * Driven entirely by ACHIEVEMENT_CATALOG in src/data/rewards.js.
 * Awards both Crystal Coins and Crystal Fragments with strict duplicate protection.
 */

import { getLevelsForWorld } from '../data/levels.js';
import { ACHIEVEMENT_CATALOG } from '../data/rewards.js';

function measureMetric(metric, data) {
  const completed = data.completedLevels ?? [];
  const completedSet = new Set(completed);

  switch (metric) {
    case 'completedLevels':
      return completed.length;
    case 'totalCleared':
      return data.stats?.totalCleared ?? 0;
    case 'maxCascade':
      return data.stats?.maxCascade ?? 0;
    case 'world1Completed':
      return getLevelsForWorld(1).filter((lvl) => completedSet.has(lvl.levelNumber)).length;
    case 'world2Completed':
      return getLevelsForWorld(2).filter((lvl) => completedSet.has(lvl.levelNumber)).length;
    case 'totalStars':
      return data.stars ?? 0;
    case 'threeStarLevels':
      return Object.values(data.levelStars ?? {}).filter((stars) => stars >= 3).length;
    case 'spiritsRescued':
      return data.stats?.spiritsRescued ?? 0;
    case 'dailyCompleted':
      return Math.max(data.stats?.dailyCompleted ?? 0, data.daily?.totalCompleted ?? 0);
    case 'decorOwned':
      return (data.decor?.owned ?? []).length;
    default:
      return 0;
  }
}

export const ACHIEVEMENTS = ACHIEVEMENT_CATALOG;

export class AchievementManager {
  constructor(saveManager) {
    this._saveManager = saveManager;
  }

  get data() {
    return this._saveManager.data;
  }

  _ensureFields() {
    if (!this.data.stats || typeof this.data.stats !== 'object') {
      this.data.stats = {
        totalCleared: 0,
        maxCascade: 0,
        spiritsRescued: 0,
        dailyCompleted: 0,
        victories: 0,
      };
    }
    if (!Array.isArray(this.data.achievements)) {
      this.data.achievements = [];
    }
    if (!Array.isArray(this.data.claimedAchievements)) {
      this.data.claimedAchievements = [];
    }
    if (!Number.isFinite(this.data.fragments) || this.data.fragments < 0) {
      this.data.fragments = 0;
    }
  }

  recordGameplayStats({ cleared = 0, maxCascade = 0, spiritsRescued = 0, victory = false, daily = false } = {}) {
    this._ensureFields();
    if (cleared > 0) this.data.stats.totalCleared += cleared;
    if (maxCascade > this.data.stats.maxCascade) this.data.stats.maxCascade = maxCascade;
    if (spiritsRescued > 0) this.data.stats.spiritsRescued += spiritsRescued;
    if (victory) this.data.stats.victories += 1;
    if (daily) this.data.stats.dailyCompleted += 1;

    const newlyUnlocked = this.syncUnlocks();
    this._saveManager.save();
    return newlyUnlocked;
  }

  syncUnlocks() {
    this._ensureFields();
    const unlockedSet = new Set(this.data.achievements);
    const newlyUnlocked = [];

    for (const def of ACHIEVEMENT_CATALOG) {
      if (unlockedSet.has(def.id)) continue;
      if (measureMetric(def.metric, this.data) >= def.target) {
        this.data.achievements.push(def.id);
        unlockedSet.add(def.id);
        newlyUnlocked.push(def);
      }
    }
    return newlyUnlocked;
  }

  getAll() {
    this._ensureFields();
    this.syncUnlocks();
    const unlockedSet = new Set(this.data.achievements);
    const claimedSet = new Set(this.data.claimedAchievements);

    return ACHIEVEMENT_CATALOG.map((def) => {
      const rawProgress = Math.max(0, measureMetric(def.metric, this.data));
      const progress = Math.min(def.target, rawProgress);
      const unlocked = unlockedSet.has(def.id) || rawProgress >= def.target;
      const claimed = claimedSet.has(def.id);
      return {
        ...def,
        progress,
        percent: Math.round((progress / Math.max(1, def.target)) * 100),
        unlocked,
        claimed,
        claimable: unlocked && !claimed,
      };
    });
  }

  getClaimableCount() {
    return this.getAll().filter((a) => a.claimable).length;
  }

  claimReward(id) {
    this._ensureFields();
    this.syncUnlocks();
    const def = ACHIEVEMENT_CATALOG.find((a) => a.id === id);
    if (!def) return { ok: false, reason: 'not_found' };
    if (!this.data.achievements.includes(id)) return { ok: false, reason: 'locked' };
    if (this.data.claimedAchievements.includes(id)) return { ok: false, reason: 'already_claimed' };

    this.data.claimedAchievements.push(id);
    this.data.coins += def.rewardCoins;
    this.data.fragments += def.rewardFragments ?? 0;
    this._saveManager.save();
    return {
      ok: true,
      rewardCoins: def.rewardCoins,
      rewardFragments: def.rewardFragments ?? 0,
      totalCoins: this.data.coins,
      totalFragments: this.data.fragments,
      achievement: def,
    };
  }
}
