/**
 * Crystal Frontier — RewardManager
 * Pure ES6 module with zero Phaser or DOM dependencies.
 * Centralizes:
 *   - Crystal Fragments drops from skill clears
 *   - World Restoration Milestone reward tracking & duplicate-safe claims
 *   - Character Cosmetics ownership & equipping
 *   - Sanctuary Decorative Items ownership & display shelf toggles
 *   - Unified wallet helpers & claimable counts
 */

import {
  COSMETIC_CATALOG,
  DECOR_CATALOG,
  REWARD_RULES,
} from '../data/rewards.js';

export class RewardManager {
  constructor(saveManager, progressionManager = null) {
    this._saveManager = saveManager;
    this._progressionManager = progressionManager;
  }

  get data() {
    return this._saveManager.data;
  }

  _ensureFields() {
    if (!Number.isFinite(this.data.fragments) || this.data.fragments < 0) {
      this.data.fragments = 0;
    }
    if (!Number.isFinite(this.data.fragmentProgress) || this.data.fragmentProgress < 0) {
      this.data.fragmentProgress = 0;
    }
    if (!this.data.cosmetics || typeof this.data.cosmetics !== 'object') {
      this.data.cosmetics = { owned: ['emerald_mantle'], equipped: 'emerald_mantle' };
    }
    if (!Array.isArray(this.data.cosmetics.owned)) {
      this.data.cosmetics.owned = ['emerald_mantle'];
    }
    if (!this.data.cosmetics.owned.includes('emerald_mantle')) {
      this.data.cosmetics.owned.unshift('emerald_mantle');
    }
    if (!this.data.cosmetics.equipped || !this.data.cosmetics.owned.includes(this.data.cosmetics.equipped)) {
      this.data.cosmetics.equipped = 'emerald_mantle';
    }
    if (!this.data.decor || typeof this.data.decor !== 'object') {
      this.data.decor = { owned: [], displayed: [] };
    }
    if (!Array.isArray(this.data.decor.owned)) this.data.decor.owned = [];
    if (!Array.isArray(this.data.decor.displayed)) this.data.decor.displayed = [];

    if (!this.data.claimedRewards || typeof this.data.claimedRewards !== 'object') {
      this.data.claimedRewards = {
        levelFirstClear: [],
        levelThreeStar: [],
        worldMilestones: [],
      };
    }
    if (!Array.isArray(this.data.claimedRewards.worldMilestones)) {
      this.data.claimedRewards.worldMilestones = [];
    }
  }

  getWallet() {
    this._ensureFields();
    return {
      coins: this.data.coins ?? 0,
      fragments: this.data.fragments ?? 0,
      stars: this.data.stars ?? 0,
    };
  }

  /**
   * Awards Crystal Fragments passively for clearing crystals through skill play.
   * Uses a persistent remainder counter so partial progress is never lost.
   */
  recordClearedCrystals(clearedCount) {
    if (!Number.isFinite(clearedCount) || clearedCount <= 0) return 0;
    this._ensureFields();
    const rate = REWARD_RULES.crystalClearFragments.crystalsPerFragment;
    const total = this.data.fragmentProgress + Math.floor(clearedCount);
    const earned = Math.floor(total / rate);
    this.data.fragmentProgress = total % rate;

    if (earned > 0) {
      this.data.fragments += earned;
      this._saveManager.save();
    }
    return earned;
  }

  // ---- Character Cosmetics ----

  getCosmetics() {
    this._ensureFields();
    const ownedSet = new Set(this.data.cosmetics.owned);
    const equippedId = this.data.cosmetics.equipped;
    const coins = this.data.coins ?? 0;
    const fragments = this.data.fragments ?? 0;

    return COSMETIC_CATALOG.map((item) => {
      const owned = ownedSet.has(item.id) || item.starter;
      const equipped = item.id === equippedId;
      const affordable = !owned && coins >= item.costCoins && fragments >= item.costFragments;
      return {
        ...item,
        owned,
        equipped,
        affordable,
      };
    });
  }

  getEquippedCosmetic() {
    this._ensureFields();
    const id = this.data.cosmetics.equipped;
    return COSMETIC_CATALOG.find((c) => c.id === id) ?? COSMETIC_CATALOG[0];
  }

  unlockCosmetic(cosmeticId) {
    this._ensureFields();
    const item = COSMETIC_CATALOG.find((c) => c.id === cosmeticId);
    if (!item) return { ok: false, reason: 'not_found' };
    if (this.data.cosmetics.owned.includes(cosmeticId)) {
      return { ok: false, reason: 'already_owned' };
    }
    if ((this.data.coins ?? 0) < item.costCoins || (this.data.fragments ?? 0) < item.costFragments) {
      return { ok: false, reason: 'insufficient_funds' };
    }

    this.data.coins -= item.costCoins;
    this.data.fragments -= item.costFragments;
    this.data.cosmetics.owned.push(cosmeticId);
    this.data.cosmetics.equipped = cosmeticId;
    this._saveManager.save();

    return {
      ok: true,
      item,
      totalCoins: this.data.coins,
      totalFragments: this.data.fragments,
    };
  }

  equipCosmetic(cosmeticId) {
    this._ensureFields();
    if (!this.data.cosmetics.owned.includes(cosmeticId)) {
      return { ok: false, reason: 'not_owned' };
    }
    this.data.cosmetics.equipped = cosmeticId;
    this._saveManager.save();
    return {
      ok: true,
      item: this.getEquippedCosmetic(),
    };
  }

  // ---- Sanctuary Decorative Items ----

  getDecorItems() {
    this._ensureFields();
    const ownedSet = new Set(this.data.decor.owned);
    const displayedSet = new Set(this.data.decor.displayed);
    const coins = this.data.coins ?? 0;
    const fragments = this.data.fragments ?? 0;

    return DECOR_CATALOG.map((item) => {
      const owned = ownedSet.has(item.id);
      const displayed = owned && displayedSet.has(item.id);
      const affordable = !owned && coins >= item.costCoins && fragments >= item.costFragments;
      return {
        ...item,
        owned,
        displayed,
        affordable,
      };
    });
  }

  getDisplayedDecor() {
    return this.getDecorItems().filter((d) => d.owned && d.displayed);
  }

  unlockDecor(decorId) {
    this._ensureFields();
    const item = DECOR_CATALOG.find((d) => d.id === decorId);
    if (!item) return { ok: false, reason: 'not_found' };
    if (this.data.decor.owned.includes(decorId)) {
      return { ok: false, reason: 'already_owned' };
    }
    if ((this.data.coins ?? 0) < item.costCoins || (this.data.fragments ?? 0) < item.costFragments) {
      return { ok: false, reason: 'insufficient_funds' };
    }

    this.data.coins -= item.costCoins;
    this.data.fragments -= item.costFragments;
    this.data.decor.owned.push(decorId);
    if (!this.data.decor.displayed.includes(decorId)) {
      this.data.decor.displayed.push(decorId);
    }
    this._saveManager.save();

    return {
      ok: true,
      item,
      totalCoins: this.data.coins,
      totalFragments: this.data.fragments,
    };
  }

  toggleDecorDisplay(decorId) {
    this._ensureFields();
    if (!this.data.decor.owned.includes(decorId)) {
      return { ok: false, reason: 'not_owned' };
    }
    const idx = this.data.decor.displayed.indexOf(decorId);
    let displayed;
    if (idx >= 0) {
      this.data.decor.displayed.splice(idx, 1);
      displayed = false;
    } else {
      this.data.decor.displayed.push(decorId);
      displayed = true;
    }
    this._saveManager.save();
    return { ok: true, displayed, decorId };
  }

  // ---- World Restoration Milestones ----

  getWorldRestorationRewards() {
    this._ensureFields();
    if (!this._progressionManager) return [];

    const worlds = this._progressionManager.getAllWorldsProgress();
    const claimedSet = new Set(this.data.claimedRewards.worldMilestones);
    const results = [];

    for (const wp of worlds) {
      const milestones = REWARD_RULES.worldRestorationMilestones.map((m) => {
        const key = `${wp.world.id}:${m.threshold}`;
        const unlocked = wp.restorationPercent >= m.threshold;
        const claimed = claimedSet.has(key);
        return {
          ...m,
          key,
          worldId: wp.world.id,
          worldName: wp.world.name,
          accentHex: wp.world.palette.accent,
          unlocked,
          claimed,
          claimable: unlocked && !claimed,
        };
      });
      results.push({
        worldId: wp.world.id,
        worldName: wp.world.name,
        restorationPercent: wp.restorationPercent,
        accentHex: wp.world.palette.accent,
        milestones,
        claimableCount: milestones.filter((m) => m.claimable).length,
      });
    }
    return results;
  }

  getClaimableWorldMilestoneCount() {
    return this.getWorldRestorationRewards().reduce((sum, w) => sum + w.claimableCount, 0);
  }

  claimWorldMilestone(worldId, threshold) {
    this._ensureFields();
    const all = this.getWorldRestorationRewards();
    const worldEntry = all.find((w) => w.worldId === worldId);
    const milestone = worldEntry?.milestones.find((m) => m.threshold === threshold);

    if (!milestone) return { ok: false, reason: 'not_found' };
    if (!milestone.unlocked) return { ok: false, reason: 'locked' };
    if (milestone.claimed) return { ok: false, reason: 'already_claimed' };

    this.data.claimedRewards.worldMilestones.push(milestone.key);
    this.data.coins += milestone.coins;
    this.data.fragments += milestone.fragments;
    if (milestone.booster && this.data.boosters && typeof this.data.boosters[milestone.booster] === 'number') {
      this.data.boosters[milestone.booster] += 1;
    }

    this._saveManager.save();
    return {
      ok: true,
      milestone,
      coinsEarned: milestone.coins,
      fragmentsEarned: milestone.fragments,
      boosterEarned: milestone.booster,
      totalCoins: this.data.coins,
      totalFragments: this.data.fragments,
    };
  }
}
