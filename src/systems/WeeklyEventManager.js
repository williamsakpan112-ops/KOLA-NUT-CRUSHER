/**
 * Crystal Frontier — WeeklyEventManager
 * Pure ES6 module with zero Phaser or DOM dependencies.
 * Rotates deterministic, optional weekly events with 3 tiered milestone
 * rewards. Strictly deduplicates claims per week and never punishes
 * players for taking breaks.
 */

import { WEEKLY_EVENT_TEMPLATES } from '../data/rewards.js';

export function getIsoWeekKey(date = new Date()) {
  const utc = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((utc - yearStart) / 86400000) + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function hashWeekKey(weekKey) {
  let hash = 2166136261;
  for (let i = 0; i < weekKey.length; i += 1) {
    hash ^= weekKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export class WeeklyEventManager {
  constructor(saveManager) {
    this._saveManager = saveManager;
  }

  get data() {
    return this._saveManager.data;
  }

  _ensureWeek(date = new Date()) {
    const weekKey = getIsoWeekKey(date);
    if (!this.data.weeklyEvent || typeof this.data.weeklyEvent !== 'object') {
      this.data.weeklyEvent = { weekKey, progress: 0, claimedTiers: [] };
      return weekKey;
    }
    if (this.data.weeklyEvent.weekKey !== weekKey) {
      this.data.weeklyEvent = { weekKey, progress: 0, claimedTiers: [] };
    }
    if (!Array.isArray(this.data.weeklyEvent.claimedTiers)) {
      this.data.weeklyEvent.claimedTiers = [];
    }
    return weekKey;
  }

  getCurrentEvent(date = new Date()) {
    const weekKey = this._ensureWeek(date);
    const idx = hashWeekKey(weekKey) % WEEKLY_EVENT_TEMPLATES.length;
    const template = WEEKLY_EVENT_TEMPLATES[idx];
    const progress = this.data.weeklyEvent.progress ?? 0;
    const claimedSet = new Set(this.data.weeklyEvent.claimedTiers);

    const tiers = template.tiers.map((t) => {
      const unlocked = progress >= t.target;
      const claimed = claimedSet.has(t.tier);
      return {
        ...t,
        unlocked,
        claimed,
        claimable: unlocked && !claimed,
        percent: Math.min(100, Math.round((progress / Math.max(1, t.target)) * 100)),
      };
    });

    const maxTarget = template.tiers[template.tiers.length - 1]?.target ?? 1;
    return {
      ...template,
      weekKey,
      progress,
      maxTarget,
      overallPercent: Math.min(100, Math.round((progress / Math.max(1, maxTarget)) * 100)),
      tiers,
      claimableCount: tiers.filter((t) => t.claimable).length,
      allClaimed: tiers.every((t) => t.claimed),
    };
  }

  recordProgress(stats = {}, date = new Date()) {
    this._ensureWeek(date);
    const event = this.getCurrentEvent(date);
    let delta = 0;

    if (event.metric === 'crystalsCleared' && stats.cleared > 0) {
      delta = stats.cleared;
    } else if (event.metric === 'starsEarned' && stats.starsEarned > 0) {
      delta = stats.starsEarned;
    } else if (event.metric === 'cascadesTriggered' && stats.cascadesTriggered > 0) {
      delta = stats.cascadesTriggered;
    } else if (event.metric === 'stagesCompleted' && stats.stageCompleted) {
      delta = 1;
    }

    if (delta <= 0) {
      return { changed: false, event };
    }

    const beforeClaimable = event.claimableCount;
    this.data.weeklyEvent.progress = (this.data.weeklyEvent.progress ?? 0) + delta;
    this._saveManager.save();

    const updated = this.getCurrentEvent(date);
    return {
      changed: true,
      delta,
      newlyUnlockedTier: updated.claimableCount > beforeClaimable,
      event: updated,
    };
  }

  claimTier(tierNumber, date = new Date()) {
    this._ensureWeek(date);
    const event = this.getCurrentEvent(date);
    const tier = event.tiers.find((t) => t.tier === tierNumber);
    if (!tier) return { ok: false, reason: 'not_found' };
    if (!tier.unlocked) return { ok: false, reason: 'locked' };
    if (tier.claimed) return { ok: false, reason: 'already_claimed' };

    this.data.weeklyEvent.claimedTiers.push(tierNumber);
    this.data.coins += tier.coins;
    this.data.fragments = (this.data.fragments ?? 0) + tier.fragments;

    if (tier.booster && this.data.boosters && typeof this.data.boosters[tier.booster] === 'number') {
      this.data.boosters[tier.booster] += 1;
    }

    this._saveManager.save();
    return {
      ok: true,
      coinsEarned: tier.coins,
      fragmentsEarned: tier.fragments,
      boosterEarned: tier.booster,
      totalCoins: this.data.coins,
      totalFragments: this.data.fragments,
      tier,
      event: this.getCurrentEvent(date),
    };
  }
}
