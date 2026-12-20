/**
 * Crystal Frontier — ProgressionManager (GDD Parts 2, 8.3, 8.4 & 9.3)
 * Pure ES6 module with zero Phaser or DOM dependencies.
 *
 * Manages:
 *   - Star ratings (1–3 stars per completed level)
 *   - Coin rewards & best scores
 *   - Sequential stage unlocking & world unlocking from prior progression
 *   - Per-world environmental restoration percentage & milestone labels
 *   - First-visit world intro tracking
 */

import { getLevelByNumber, getLevelsForWorld } from '../data/levels.js';
import { REWARD_RULES } from '../data/rewards.js';
import { WORLDS, getWorldById } from '../data/worlds.js';

export class ProgressionManager {
  constructor(saveManager) {
    this._saveManager = saveManager;
  }

  get data() {
    return this._saveManager.data;
  }

  calculateStars(score, starThresholds = [1000, 2000, 3000]) {
    const [, twoStar = 2000, threeStar = 3000] = starThresholds;
    if (score >= threeStar) return 3;
    if (score >= twoStar) return 2;
    return 1;
  }

  _countCompletedInWorld(worldId) {
    const levels = getLevelsForWorld(worldId);
    const completedSet = new Set(this.data.completedLevels ?? []);
    let count = 0;
    let stars = 0;
    for (const lvl of levels) {
      if (completedSet.has(lvl.levelNumber)) {
        count += 1;
      }
      stars += this.data.levelStars?.[lvl.levelNumber] ?? 0;
    }
    return { count, stars, total: levels.length, maxStars: levels.length * 3 };
  }

  isWorldUnlocked(worldId) {
    const world = getWorldById(worldId);
    const req = world.unlockRequirement;
    if (!req || !req.previousWorldId) return true;

    const prev = this._countCompletedInWorld(req.previousWorldId);
    return (
      prev.count >= (req.minCompletedLevels ?? 0) &&
      prev.stars >= (req.minStars ?? 0)
    );
  }

  getUnlockRequirementText(worldId) {
    const world = getWorldById(worldId);
    const req = world.unlockRequirement;
    if (!req || !req.previousWorldId) return '';
    const prevWorld = getWorldById(req.previousWorldId);
    const parts = [];
    if (req.minCompletedLevels > 0) {
      parts.push(`Clear ${req.minCompletedLevels} ${req.minCompletedLevels === 1 ? 'stage' : 'stages'}`);
    }
    if (req.minStars > 0) {
      parts.push(`earn ${req.minStars} stars`);
    }
    return `${parts.join(' & ')} in ${prevWorld.name}`;
  }

  getRestorationMilestone(world, percent) {
    let active = world.restorationStages[0] ?? { threshold: 0, label: 'Awakening' };
    for (const stage of world.restorationStages) {
      if (percent >= stage.threshold) {
        active = stage;
      }
    }
    return active;
  }

  getWorldProgress(worldId) {
    const world = getWorldById(worldId);
    const unlocked = this.isWorldUnlocked(worldId);
    const { count, stars, total, maxStars } = this._countCompletedInWorld(worldId);
    const restorationPercent = total > 0 ? Math.round((count / total) * 100) : 0;
    const milestone = this.getRestorationMilestone(world, restorationPercent);

    const levels = getLevelsForWorld(worldId);
    let nextLevelNumber = levels[0]?.levelNumber ?? 1;
    for (const lvl of levels) {
      if (!this.data.completedLevels.includes(lvl.levelNumber)) {
        nextLevelNumber = lvl.levelNumber;
        break;
      }
    }

    return {
      world,
      unlocked,
      unlockReason: unlocked ? '' : this.getUnlockRequirementText(worldId),
      completedCount: count,
      totalCount: total,
      starsEarned: stars,
      maxStars,
      restorationPercent,
      restorationLabel: milestone.label,
      isFullyRestored: count >= total && total > 0,
      nextLevelNumber,
    };
  }

  getAllWorldsProgress() {
    return WORLDS.map((w) => this.getWorldProgress(w.id));
  }

  isLevelUnlocked(levelNumber) {
    const level = getLevelByNumber(levelNumber);
    if (!this.isWorldUnlocked(level.worldId)) return false;

    const worldLevels = getLevelsForWorld(level.worldId);
    if (worldLevels[0]?.levelNumber === levelNumber) return true;
    if (this.data.unlockedLevels.includes(levelNumber)) return true;

    const idx = worldLevels.findIndex((l) => l.levelNumber === levelNumber);
    if (idx > 0) {
      const prevLevelNum = worldLevels[idx - 1].levelNumber;
      return this.data.completedLevels.includes(prevLevelNum);
    }
    return false;
  }

  getLevelStatus(levelNumber) {
    return {
      levelNumber,
      unlocked: this.isLevelUnlocked(levelNumber),
      completed: this.data.completedLevels.includes(levelNumber),
      stars: this.data.levelStars?.[levelNumber] ?? 0,
      bestScore: this.data.bestScores?.[levelNumber] ?? 0,
    };
  }

  /**
   * Records a completed stage, awards configurable duplicate-safe completion,
   * star, and 3-star mastery bonuses (coins + fragments + optional booster),
   * updates restoration %, and returns newly unlocked worlds & milestones.
   */
  recordLevelCompletion(levelNumber, score) {
    const level = getLevelByNumber(levelNumber);
    const beforeWorld = this.getWorldProgress(level.worldId);
    const unlockedBefore = new Set(
      WORLDS.filter((w) => this.isWorldUnlocked(w.id)).map((w) => w.id)
    );

    if (!this.data.claimedRewards || typeof this.data.claimedRewards !== 'object') {
      this.data.claimedRewards = {
        levelFirstClear: [],
        levelThreeStar: [],
        worldMilestones: [],
      };
    }
    if (!Number.isFinite(this.data.fragments) || this.data.fragments < 0) {
      this.data.fragments = 0;
    }

    const starsEarned = this.calculateStars(score, level.starThresholds);
    const prevBest = this.data.bestScores[levelNumber] ?? 0;
    const prevStars = this.data.levelStars[levelNumber] ?? 0;
    const isFirstClear =
      !this.data.completedLevels.includes(levelNumber) &&
      !this.data.claimedRewards.levelFirstClear.includes(levelNumber);

    if (!this.data.completedLevels.includes(levelNumber)) {
      this.data.completedLevels.push(levelNumber);
      this.data.completedLevels.sort((a, b) => a - b);
    }
    if (!this.data.claimedRewards.levelFirstClear.includes(levelNumber)) {
      this.data.claimedRewards.levelFirstClear.push(levelNumber);
      this.data.claimedRewards.levelFirstClear.sort((a, b) => a - b);
    }

    if (score > prevBest) {
      this.data.bestScores[levelNumber] = score;
    }

    const newStars = Math.max(0, starsEarned - prevStars);
    if (starsEarned > prevStars) {
      this.data.levelStars[levelNumber] = starsEarned;
    }

    this.data.stars = Object.values(this.data.levelStars).reduce(
      (sum, val) => sum + (Number.isInteger(val) ? val : 0),
      0
    );

    const nextLevelNum = levelNumber + 1;
    if (nextLevelNum <= 20 && !this.data.unlockedLevels.includes(nextLevelNum)) {
      this.data.unlockedLevels.push(nextLevelNum);
      this.data.unlockedLevels.sort((a, b) => a - b);
    }

    // Configurable rewards with strict duplicate prevention
    const lvlCfg = REWARD_RULES.levelCompletion;
    const starTier = REWARD_RULES.stars[starsEarned] ?? REWARD_RULES.stars[1];
    let coinsEarned = 0;
    let fragmentsEarned = 0;
    let boosterEarned = null;
    let threeStarBonus = false;
    const breakdown = [];

    if (isFirstClear) {
      coinsEarned += lvlCfg.firstClearCoins;
      fragmentsEarned += lvlCfg.firstClearFragments;
      breakdown.push({
        label: 'Stage Clear',
        coins: lvlCfg.firstClearCoins,
        fragments: lvlCfg.firstClearFragments,
      });

      coinsEarned += starTier.coins;
      fragmentsEarned += starTier.fragments;
      breakdown.push({
        label: `${starsEarned}-Star Bonus`,
        coins: starTier.coins,
        fragments: starTier.fragments,
      });
    } else if (newStars > 0) {
      coinsEarned += starTier.coins;
      fragmentsEarned += starTier.fragments;
      breakdown.push({
        label: `New ${starsEarned}-Star Best`,
        coins: starTier.coins,
        fragments: starTier.fragments,
      });
    } else {
      coinsEarned += lvlCfg.replayCoins;
      fragmentsEarned += lvlCfg.replayFragments;
      breakdown.push({
        label: 'Replay Bonus',
        coins: lvlCfg.replayCoins,
        fragments: lvlCfg.replayFragments,
      });
    }

    // One-time per-stage Three-Star Mastery reward
    if (starsEarned === 3 && !this.data.claimedRewards.levelThreeStar.includes(levelNumber)) {
      threeStarBonus = true;
      this.data.claimedRewards.levelThreeStar.push(levelNumber);
      this.data.claimedRewards.levelThreeStar.sort((a, b) => a - b);
      const mastery = REWARD_RULES.threeStarMastery;
      coinsEarned += mastery.coins;
      fragmentsEarned += mastery.fragments;
      breakdown.push({
        label: '3-Star Mastery',
        coins: mastery.coins,
        fragments: mastery.fragments,
        booster: mastery.booster,
      });
      if (mastery.booster && this.data.boosters && typeof this.data.boosters[mastery.booster] === 'number') {
        this.data.boosters[mastery.booster] += 1;
        boosterEarned = mastery.booster;
      }
    }

    this.data.coins += coinsEarned;
    this.data.fragments += fragmentsEarned;
    this.data.currentWorld = level.worldId;
    this.data.currentLevel = levelNumber;

    const newlyUnlockedWorlds = [];
    if (!Array.isArray(this.data.unlockedWorlds)) {
      this.data.unlockedWorlds = [1];
    }
    for (const w of WORLDS) {
      if (!unlockedBefore.has(w.id) && this.isWorldUnlocked(w.id)) {
        newlyUnlockedWorlds.push(w);
        if (!this.data.unlockedWorlds.includes(w.id)) {
          this.data.unlockedWorlds.push(w.id);
          this.data.unlockedWorlds.sort((a, b) => a - b);
        }
        const firstStage = w.levelRange[0];
        if (!this.data.unlockedLevels.includes(firstStage)) {
          this.data.unlockedLevels.push(firstStage);
          this.data.unlockedLevels.sort((a, b) => a - b);
        }
      }
    }

    this._saveManager.save();

    const afterWorld = this.getWorldProgress(level.worldId);
    const newlyUnlockedMilestones = REWARD_RULES.worldRestorationMilestones.filter(
      (m) =>
        beforeWorld.restorationPercent < m.threshold &&
        afterWorld.restorationPercent >= m.threshold &&
        !this.data.claimedRewards.worldMilestones.includes(`${level.worldId}:${m.threshold}`)
    );

    return {
      levelNumber,
      worldId: level.worldId,
      isFirstClear,
      starsEarned,
      newStars,
      threeStarBonus,
      coinsEarned,
      fragmentsEarned,
      boosterEarned,
      breakdown,
      bestScore: this.data.bestScores[levelNumber],
      totalStars: this.data.stars,
      totalCoins: this.data.coins,
      totalFragments: this.data.fragments,
      restorationBefore: beforeWorld.restorationPercent,
      restorationAfter: afterWorld.restorationPercent,
      restorationLabel: afterWorld.restorationLabel,
      newlyUnlockedWorlds,
      newlyUnlockedMilestones,
    };
  }
}
