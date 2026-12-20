import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ACHIEVEMENT_CATALOG,
  COSMETIC_CATALOG,
  DECOR_CATALOG,
  REWARD_RULES,
  WEEKLY_EVENT_TEMPLATES,
} from '../src/data/rewards.js';
import { AchievementManager } from '../src/systems/AchievementManager.js';
import { DailyChallengeManager } from '../src/systems/DailyChallengeManager.js';
import { ProgressionManager } from '../src/systems/ProgressionManager.js';
import { RewardManager } from '../src/systems/RewardManager.js';
import { SaveManager } from '../src/systems/SaveManager.js';
import { WeeklyEventManager, getIsoWeekKey } from '../src/systems/WeeklyEventManager.js';

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
}

test('reward catalog is centrally configurable and defines all 10 engagement pillars', () => {
  assert.ok(REWARD_RULES.levelCompletion.firstClearCoins > 0);
  assert.ok(REWARD_RULES.levelCompletion.firstClearFragments > 0);
  assert.ok(REWARD_RULES.threeStarMastery.coins > 0);
  assert.ok(REWARD_RULES.threeStarMastery.fragments > 0);
  assert.ok(REWARD_RULES.dailyChallenge.firstClearCoins > 0);
  assert.ok(REWARD_RULES.worldRestorationMilestones.length >= 4);
  assert.ok(COSMETIC_CATALOG.length >= 6);
  assert.ok(DECOR_CATALOG.length >= 6);
  assert.ok(ACHIEVEMENT_CATALOG.length >= 10);
  assert.ok(WEEKLY_EVENT_TEMPLATES.length >= 4);
});

test('ProgressionManager awards first-clear, star, and one-time 3-star mastery rewards with zero duplicates', () => {
  const save = new SaveManager(createMemoryStorage());
  const pm = new ProgressionManager(save);
  const startCoins = save.data.coins;
  const startFragments = save.data.fragments;

  // Stage 1 with 3-star score
  const first = pm.recordLevelCompletion(1, 5000);
  assert.equal(first.isFirstClear, true);
  assert.equal(first.starsEarned, 3);
  assert.equal(first.threeStarBonus, true);
  const expectedFirstCoins =
    REWARD_RULES.levelCompletion.firstClearCoins +
    REWARD_RULES.stars[3].coins +
    REWARD_RULES.threeStarMastery.coins;
  const expectedFirstFrags =
    REWARD_RULES.levelCompletion.firstClearFragments +
    REWARD_RULES.stars[3].fragments +
    REWARD_RULES.threeStarMastery.fragments;
  assert.equal(first.coinsEarned, expectedFirstCoins);
  assert.equal(first.fragmentsEarned, expectedFirstFrags);
  assert.equal(save.data.coins, startCoins + expectedFirstCoins);
  assert.equal(save.data.fragments, startFragments + expectedFirstFrags);
  assert.ok(first.newlyUnlockedMilestones.some((m) => m.threshold === 25));

  // Replay Stage 1 with 3-star score again -> NO duplicate first-clear or 3-star mastery bonus!
  const replay = pm.recordLevelCompletion(1, 5500);
  assert.equal(replay.isFirstClear, false);
  assert.equal(replay.threeStarBonus, false);
  assert.equal(replay.coinsEarned, REWARD_RULES.levelCompletion.replayCoins);
  assert.equal(replay.fragmentsEarned, REWARD_RULES.levelCompletion.replayFragments);
});

test('RewardManager tracks fragments, prevents duplicate milestone claims, and handles cosmetics & decor', () => {
  const save = new SaveManager(createMemoryStorage());
  const pm = new ProgressionManager(save);
  const rm = new RewardManager(save, pm);

  // Fragment progression preserves remainder across clears
  const beforeFrag = save.data.fragments;
  const earned1 = rm.recordClearedCrystals(10);
  assert.equal(earned1, 0);
  const earned2 = rm.recordClearedCrystals(10);
  assert.equal(earned2, 1);
  assert.equal(save.data.fragments, beforeFrag + 1);
  assert.equal(save.data.fragmentProgress, 2);

  // Complete Stage 1 -> World 1 hits 25% restoration milestone
  pm.recordLevelCompletion(1, 3000);
  const claim1 = rm.claimWorldMilestone(1, 25);
  assert.equal(claim1.ok, true);
  assert.equal(claim1.coinsEarned, 35);
  assert.equal(claim1.fragmentsEarned, 6);

  // Second claim attempt blocked
  const claimDup = rm.claimWorldMilestone(1, 25);
  assert.equal(claimDup.ok, false);
  assert.equal(claimDup.reason, 'already_claimed');

  // Unlock and equip a cosmetic
  save.data.coins = 300;
  save.data.fragments = 50;
  const cosUnlock = rm.unlockCosmetic('sunstone_diadem');
  assert.equal(cosUnlock.ok, true);
  assert.equal(rm.getEquippedCosmetic().id, 'sunstone_diadem');
  assert.equal(rm.unlockCosmetic('sunstone_diadem').ok, false);

  const cosEquipBack = rm.equipCosmetic('emerald_mantle');
  assert.equal(cosEquipBack.ok, true);
  assert.equal(rm.getEquippedCosmetic().id, 'emerald_mantle');

  // Unlock & toggle sanctuary decorative keepsake
  const decUnlock = rm.unlockDecor('moss_lantern');
  assert.equal(decUnlock.ok, true);
  assert.equal(rm.getDisplayedDecor().length, 1);
  const toggledOff = rm.toggleDecorDisplay('moss_lantern');
  assert.equal(toggledOff.displayed, false);
  assert.equal(rm.getDisplayedDecor().length, 0);
  const toggledOn = rm.toggleDecorDisplay('moss_lantern');
  assert.equal(toggledOn.displayed, true);
  assert.equal(rm.getDisplayedDecor().length, 1);
});

test('WeeklyEventManager rotates deterministically, tracks progress, and deduplicates tier claims', () => {
  const save = new SaveManager(createMemoryStorage());
  const wm = new WeeklyEventManager(save);
  const fixedDate = new Date('2026-12-19T12:00:00Z');
  const expectedKey = getIsoWeekKey(fixedDate);

  const ev = wm.getCurrentEvent(fixedDate);
  assert.equal(ev.weekKey, expectedKey);
  assert.equal(ev.tiers.length, 3);

  // Advance enough progress for Tier 1 regardless of active template metric
  if (ev.metric === 'crystalsCleared') {
    wm.recordProgress({ cleared: 50 }, fixedDate);
  } else if (ev.metric === 'starsEarned') {
    wm.recordProgress({ starsEarned: 3 }, fixedDate);
  } else if (ev.metric === 'cascadesTriggered') {
    wm.recordProgress({ cascadesTriggered: 4 }, fixedDate);
  } else {
    wm.recordProgress({ stageCompleted: true }, fixedDate);
  }

  const after = wm.getCurrentEvent(fixedDate);
  assert.equal(after.tiers[0].claimable, true);

  const claim1 = wm.claimTier(1, fixedDate);
  assert.equal(claim1.ok, true);
  assert.ok(claim1.coinsEarned > 0);
  assert.ok(claim1.fragmentsEarned > 0);

  // Duplicate claim blocked
  const claimDup = wm.claimTier(1, fixedDate);
  assert.equal(claimDup.ok, false);
  assert.equal(claimDup.reason, 'already_claimed');

  // Next week rotates cleanly without punishing player wallet or unlocks
  const coinsBefore = save.data.coins;
  const nextWeek = new Date('2026-12-28T12:00:00Z');
  const nextEv = wm.getCurrentEvent(nextWeek);
  assert.notEqual(nextEv.weekKey, expectedKey);
  assert.equal(nextEv.progress, 0);
  assert.equal(save.data.coins, coinsBefore);
});

test('DailyChallengeManager and AchievementManager award fragments and persist across reloads', () => {
  const storage = createMemoryStorage();
  const save1 = new SaveManager(storage);
  const dcm = new DailyChallengeManager(save1);
  const am = new AchievementManager(save1);

  const startFrags = save1.data.fragments;
  const date = new Date('2026-12-19T12:00:00Z');
  const d1 = dcm.recordCompletion(date);
  assert.equal(d1.alreadyDone, false);
  assert.equal(d1.fragmentsEarned, REWARD_RULES.dailyChallenge.firstClearFragments);

  // Same-day replay pays modest replay reward, not duplicate big payout
  const d2 = dcm.recordCompletion(date);
  assert.equal(d2.alreadyDone, true);
  assert.equal(d2.coinsEarned, REWARD_RULES.dailyChallenge.replayCoins);

  // Unlock & claim Daily Explorer achievement
  am.recordGameplayStats({ daily: true });
  const claim = am.claimReward('daily_champion');
  assert.equal(claim.ok, true);
  assert.ok(claim.rewardFragments > 0);
  assert.equal(am.claimReward('daily_champion').ok, false);
  assert.ok(save1.data.fragments > startFrags);

  // Reload from storage verifies complete persistence
  const save2 = new SaveManager(storage);
  assert.equal(save2.data.fragments, save1.data.fragments);
  assert.equal(save2.data.coins, save1.data.coins);
  assert.ok(save2.data.claimedAchievements.includes('daily_champion'));
  assert.equal(save2.data.daily.totalCompleted, 1);
});
