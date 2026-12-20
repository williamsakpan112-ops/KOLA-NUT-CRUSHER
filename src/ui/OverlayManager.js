/**
 * Kola Nut Crush — Complete Accessible DOM Overlay Manager
 * Renders all game UI screens and reward/engagement hubs cleanly over the
 * Phaser canvas without backdrop-blur overhead:
 *   1. Main Menu (Cowrie Shells, Kola Fragments, Kola-Leaf Stars, Keeper Emblem, Market Shelf)
 *   2. World-Selection Overlay (5 Nigerian Realms + Restoration + Milestones)
 *   3. Level-Selection Modal (per-world 2x2 stage grid)
 *   4. Gameplay HUD (Lvl, Moves, optional Timer, Score bar, live Objectives)
 *   5. Booster Controls Dock (Pestle, Calabash, Drum, Kola +5, Hand Fan)
 *   6. Pause Menu
 *   7. Victory Modal (full breakdown: completion, stars, 3-star mastery, fragments, milestones)
 *   8. Defeat Modal (objective recap + Kola +5 booster rescue option)
 *   9. Settings Modal (Sound, Music, Reduced Motion, 2-step Reset Progress)
 *  10. Rewards Hub Modal (Quests / Weekly Event / Restoration Milestones / Style / Decor / Awards)
 *  11. Daily Market Challenge Modal (seeded puzzle, fragments, booster, zero-punishment pace note)
 */

import { CRYSTAL_TYPE_MAP } from '../data/config.js';
import {
  THEME_BOOSTERS,
  THEME_META,
  THEME_OBSTACLES,
  THEME_TILES,
} from '../data/theme.js';
import {
  COWRIE_ICON,
  FRAGMENT_ICON,
  renderCosmeticEmblemSvg,
  renderDecorSvg,
  renderKolaLeafStarSvg,
} from './rewardIcons.js';
import { renderKolaCrestSvg, renderObjectiveVectorIconSvg } from './tileArt.js';

const ICONS = {
  soundOn: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5L6 9H2v6h4l5 4V5z"></path><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path></svg>`,
  soundOff: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5L6 9H2v6h4l5 4V5z"></path><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>`,
  music: `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l12-2v13"></path><circle cx="6" cy="18" r="3"></circle><circle cx="18" cy="16" r="3"></circle></svg>`,
  musicSm: `<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l12-2v13"></path><circle cx="6" cy="18" r="2.5"></circle><circle cx="18" cy="16" r="2.5"></circle></svg>`,
  settings: `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1.02 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>`,
  back: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"></polyline></svg>`,
  next: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"></polyline></svg>`,
  pause: `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"></rect><rect x="14" y="5" width="4" height="14" rx="1"></rect></svg>`,
  hint: `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18h6"></path><path d="M10 22h4"></path><path d="M12 2a7 7 0 0 0-4 12.7c.7.5 1.2 1.3 1.4 2.3h5.2c.2-1 .7-1.8 1.4-2.3A7 7 0 0 0 12 2z"></path></svg>`,
  restart: `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-3-6.7"></path><polyline points="21 3 21 9 15 9"></polyline></svg>`,
  shuffle: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3c4.2 0 7.5 3.1 7.5 7.2 0 3.7-2.9 6.3-7.5 6.3S4.5 13.9 4.5 10.2C4.5 6.1 7.8 3 12 3z" fill="rgba(245,184,46,0.28)"/><path d="M12 3v19M8.2 5.4l3.8 6.4 3.8-6.4M6.8 9.2l5.2 4.3 5.2-4.3"/></svg>`,
  star: renderKolaLeafStarSvg(15, true),
  coin: COWRIE_ICON,
  fragment: FRAGMENT_ICON,
  lock: `<svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="9" width="12" height="8" rx="2"></rect><path d="M7 9V6.5a3 3 0 0 1 6 0V9"></path></svg>`,
  trophy: `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"></path><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"></path><path d="M4 22h16"></path><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"></path><path d="M14 14.66V17c0 .55-.47.98.97 1.21C16.15 18.75 17 20.24 17 22"></path><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"></path></svg>`,
  calendar: `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>`,
  gift: `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 12 20 22 4 22 4 12"></polyline><rect x="2" y="7" width="20" height="5"></rect><line x1="12" y1="22" x2="12" y2="7"></line><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"></path><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"></path></svg>`,
  grid: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"></rect><rect x="14" y="3" width="7" height="7" rx="1"></rect><rect x="14" y="14" width="7" height="7" rx="1"></rect><rect x="3" y="14" width="7" height="7" rx="1"></rect></svg>`,
  hammer: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15.5 3.5l3 3-9.5 11.5a2 2 0 0 1-2.8.2l-.4-.4a2 2 0 0 1 .2-2.8z" fill="rgba(245,184,46,0.28)"/><path d="M6 19h12l-1.5 3h-9z" fill="rgba(255,224,122,0.45)"/></svg>`,
  swap: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 13h14c-.6 4-3.4 7-7 7s-6.4-3-7-7z" fill="rgba(245,184,46,0.32)"/><polyline points="16 3 19 6 16 9"></polyline><path d="M7 6h12"></path><polyline points="8 11 5 8 8 5"></polyline></svg>`,
  pulse: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><ellipse cx="12" cy="5.5" rx="6" ry="2.5" fill="rgba(245,184,46,0.32)"/><ellipse cx="12" cy="18.5" rx="6" ry="2.5" fill="rgba(245,184,46,0.28)"/><path d="M6 6c2 4 2 8 0 12M18 6c-2 4-2 8 0 12M9.5 7v10M14.5 7v10"/></svg>`,
  extraMove: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#241208" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.5 3 C5.8 3.2 3 7.1 3.4 11.9 C3.8 16.4 6.7 20.4 11.6 20.4 C15.9 20.4 19.6 17.2 19.6 12.7 C19.6 8.3 16.5 4.9 12.8 3.9 C12 3.3 11.2 3 10.5 3 Z" fill="#6e1722" stroke="currentColor"/><path d="M9.1 4.2 C8.4 8.9 11.7 11.5 13 19.5" stroke="currentColor" stroke-width="1.6"/><path d="M11.3 11.5 C14.5 10.8 17.2 10.4 19.1 11.6" stroke="currentColor" stroke-width="1.6"/><circle cx="18.5" cy="5.5" r="3.2" fill="#f5b82e" stroke="currentColor" stroke-width="1.4"/></svg>`,
  flame: `<svg viewBox="0 0 24 24" width="15" height="15" fill="#fb923c" aria-hidden="true"><path d="M12 2c.6 3.5-1.5 5.2-1.5 7.5 0 1.4 1 2.5 2.4 2.5 1.8 0 2.6-1.8 2.1-3.9 2.6 2 4 4.8 4 7.7C19 19.6 15.9 22 12 22s-7-2.4-7-6.6c0-4.4 3.4-7.9 7-13.4z"/></svg>`,
  crest: renderKolaCrestSvg(64, true),
};

const BOOSTER_LABELS = {
  hammer: THEME_BOOSTERS.hammer.name,
  crystalSwap: THEME_BOOSTERS.crystalSwap.name,
  energyPulse: THEME_BOOSTERS.energyPulse.name,
  extraMove: THEME_BOOSTERS.extraMove.name,
  shuffle: THEME_BOOSTERS.shuffle.name,
};

const BOOSTER_META = Object.freeze([
  { id: 'hammer', label: THEME_BOOSTERS.hammer.name, icon: ICONS.hammer, tip: THEME_BOOSTERS.hammer.title },
  { id: 'crystalSwap', label: THEME_BOOSTERS.crystalSwap.name, icon: ICONS.swap, tip: THEME_BOOSTERS.crystalSwap.title },
  { id: 'energyPulse', label: THEME_BOOSTERS.energyPulse.name, icon: ICONS.pulse, tip: THEME_BOOSTERS.energyPulse.title },
  { id: 'extraMove', label: THEME_BOOSTERS.extraMove.name, icon: ICONS.extraMove, tip: THEME_BOOSTERS.extraMove.title },
  { id: 'shuffle', label: THEME_BOOSTERS.shuffle.name, icon: ICONS.shuffle, tip: THEME_BOOSTERS.shuffle.title },
]);

function formatTimer(seconds) {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds)) return '';
  const clamped = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function renderStarsRow(earnedCount, maxCount = 3, size = 26) {
  let html = '';
  for (let i = 0; i < maxCount; i += 1) {
    const filled = i < earnedCount;
    html += `<span class="star-pip ${filled ? 'is-filled' : ''}" style="--star-idx:${i}">${renderKolaLeafStarSvg(size, filled)}</span>`;
  }
  return `<div class="star-row" aria-label="${earnedCount} of ${maxCount} stars">${html}</div>`;
}

function renderObjectiveIcon(obj) {
  return `<span class="obj-icon-wrap" aria-hidden="true">${renderObjectiveVectorIconSvg(obj, 22)}</span>`;
}

function renderObjectiveChipHtml(obj) {
  const statusClass = obj.completed ? 'obj-item is-done' : 'obj-item';
  const countText = obj.completed ? 'Done' : `${obj.current}/${obj.target}`;
  return `
    <div class="${statusClass}" data-obj-id="${obj.id}" data-obj-type="${obj.type}" title="${obj.label}">
      ${renderObjectiveIcon(obj)}
      <span class="obj-count">${countText}</span>
    </div>
  `;
}

function describeObjective(obj) {
  if (obj.type === 'collection') {
    const themed = THEME_TILES[obj.crystalType];
    if (themed) return `Collect ${obj.target} ${themed.pluralName}`;
    const name = CRYSTAL_TYPE_MAP[obj.crystalType]?.name ?? obj.crystalType;
    return `Collect ${obj.target} ${name}`;
  }
  if (obj.type === 'clear_corrupted') return `Clear ${obj.target} ${THEME_OBSTACLES.corrupted.plural}`;
  if (obj.type === 'rescue_spirits') return `Guide ${obj.target} ${THEME_OBSTACLES.spirit.plural}`;
  if (obj.type === 'clear_obstacle') {
    const themedObs = THEME_OBSTACLES[obj.obstacleType];
    return `Clear ${obj.target} ${themedObs ? themedObs.plural : obj.obstacleType}`;
  }
  return `Reach ${obj.target} Score`;
}

export class OverlayManager {
  constructor(rootElement, saveManager, audioManager) {
    this._root = rootElement;
    this._saveManager = saveManager;
    this._audioManager = audioManager;
    this._activeView = 'none';
    this._activeModal = null; // null | 'settings' | 'story' | 'levels' | 'rewards' | 'achievements' | 'daily' | 'pause'
    this._rewardsTab = 'quests'; // 'quests' | 'style' | 'decor' | 'awards'
    this._confirmReset = false;
    this._handlers = {};
    this._resultState = null;
    this._hudState = null;
    this._menuState = null;
    this._mapState = null;
    this._toastTimer = null;
    this._toastMessage = '';
    this._onKeyDown = this._handleKeyDown.bind(this);

    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this._onKeyDown);
    }
  }

  destroy() {
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', this._onKeyDown);
    }
    if (this._toastTimer) {
      clearTimeout(this._toastTimer);
      this._toastTimer = null;
    }
    this.hideAll();
  }

  hasOpenModal() {
    return Boolean(this._activeModal || this._resultState);
  }

  showRewardToast(message) {
    if (!this._root || !message) return;
    this._toastMessage = message;
    if (this._toastTimer) clearTimeout(this._toastTimer);

    const existing = this._root.querySelector('[data-role="reward-toast"]');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.className = 'reward-toast';
    toast.dataset.role = 'reward-toast';
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    toast.textContent = message;
    this._root.appendChild(toast);

    this._toastTimer = setTimeout(() => {
      toast.remove();
      this._toastMessage = '';
      this._toastTimer = null;
    }, 2600);
  }

  hideAll() {
    this._activeView = 'none';
    this._activeModal = null;
    this._confirmReset = false;
    this._resultState = null;
    this._mapState = null;
    if (this._toastTimer) {
      clearTimeout(this._toastTimer);
      this._toastTimer = null;
    }
    if (this._root) {
      this._root.innerHTML = '';
    }
  }

  showLoading() {
    this._activeView = 'loading';
    this._activeModal = null;
    if (this._root) this._root.innerHTML = '';
  }

  showMenu({
    continueLevel = 1,
    continueWorldName = 'Eastern Village',
    totalStars = 0,
    totalCoins = 0,
    totalFragments = 0,
    equippedCosmetic = null,
    displayedDecor = [],
    claimableCount = 0,
    claimableAchievements = 0,
    dailyCompleted = false,
    onContinue,
    onPlay,
    onPlayDaily,
    onGetAchievements,
    onClaimAchievement,
    onGetDailyChallenge,
    onGetWeeklyEvent,
    onClaimWeeklyTier,
    onGetWorldMilestones,
    onClaimWorldMilestone,
    onGetCosmetics,
    onUnlockCosmetic,
    onEquipCosmetic,
    onGetDecor,
    onUnlockDecor,
    onToggleDecor,
    onResetProgress,
    onToggleSetting,
  }) {
    this._activeView = 'menu';
    this._activeModal = null;
    this._confirmReset = false;
    this._resultState = null;
    this._menuState = {
      continueLevel,
      continueWorldName,
      totalStars,
      totalCoins,
      totalFragments,
      equippedCosmetic,
      displayedDecor,
      claimableCount: claimableCount || claimableAchievements,
      dailyCompleted,
    };
    this._handlers = {
      onContinue,
      onPlay,
      onPlayDaily,
      onGetAchievements,
      onClaimAchievement,
      onGetDailyChallenge,
      onGetWeeklyEvent,
      onClaimWeeklyTier,
      onGetWorldMilestones,
      onClaimWorldMilestone,
      onGetCosmetics,
      onUnlockCosmetic,
      onEquipCosmetic,
      onGetDecor,
      onUnlockDecor,
      onToggleDecor,
      onResetProgress,
      onToggleSetting,
    };
    this._renderMenu();
  }

  showWorldMap({
    worldProgress,
    allWorldsProgress,
    worldLevels = [],
    totalStars = 0,
    totalCoins = 0,
    totalFragments = 0,
    equippedCosmetic = null,
    claimableCount = 0,
    claimableAchievements = 0,
    dailyCompleted = false,
    onPrevWorld,
    onNextWorld,
    onSelectWorld,
    onPlayLevel,
    onPlayDaily,
    onGetAchievements,
    onClaimAchievement,
    onGetDailyChallenge,
    onGetWeeklyEvent,
    onClaimWeeklyTier,
    onGetWorldMilestones,
    onClaimWorldMilestone,
    onGetCosmetics,
    onUnlockCosmetic,
    onEquipCosmetic,
    onGetDecor,
    onUnlockDecor,
    onToggleDecor,
    onResetProgress,
    onBackMenu,
    onModalToggle,
    onSettingChange,
    preserveModal = false,
  }) {
    this._activeView = 'map';
    if (!preserveModal) {
      this._activeModal = null;
      this._confirmReset = false;
    }
    this._resultState = null;
    this._mapState = {
      worldProgress,
      allWorldsProgress,
      worldLevels,
      totalStars,
      totalCoins,
      totalFragments,
      equippedCosmetic,
      claimableCount: claimableCount || claimableAchievements,
      dailyCompleted,
    };
    this._handlers = {
      onPrevWorld,
      onNextWorld,
      onSelectWorld,
      onPlayLevel,
      onPlayDaily,
      onGetAchievements,
      onClaimAchievement,
      onGetDailyChallenge,
      onGetWeeklyEvent,
      onClaimWeeklyTier,
      onGetWorldMilestones,
      onClaimWorldMilestone,
      onGetCosmetics,
      onUnlockCosmetic,
      onEquipCosmetic,
      onGetDecor,
      onUnlockDecor,
      onToggleDecor,
      onResetProgress,
      onBackMenu,
      onModalToggle,
      onSettingChange,
    };
    this._renderWorldMap();
  }

  showHud({
    worldId = 1,
    worldName = 'Eastern Village',
    worldLevels = [],
    isDaily = false,
    levelNumber,
    levelName,
    moves,
    score,
    targetScore,
    timeRemaining = null,
    objectives = [],
    boosters = {},
    armedBooster = null,
    caption = '',
    subCaption = '',
    onPause,
    onResume,
    onReturnMenu,
    onOpenMap,
    onHint,
    onNewBoard,
    onSelectLevel,
    onNextLevel,
    onBoosterClick,
    onUseExtraMovesRescue,
    onGetAchievements,
    onClaimAchievement,
    onResetProgress,
    onSettingChange,
  }) {
    this._activeView = 'hud';
    this._activeModal = null;
    this._confirmReset = false;
    this._resultState = null;
    this._hudState = {
      worldId,
      worldName,
      worldLevels,
      isDaily,
      levelNumber,
      levelName,
      moves,
      score,
      targetScore,
      timeRemaining,
      objectives,
      boosters: { ...boosters },
      armedBooster,
      caption,
      subCaption,
    };
    this._handlers = {
      onPause,
      onResume,
      onReturnMenu,
      onOpenMap,
      onHint,
      onNewBoard,
      onSelectLevel,
      onNextLevel,
      onBoosterClick,
      onUseExtraMovesRescue,
      onGetAchievements,
      onClaimAchievement,
      onResetProgress,
      onSettingChange,
    };
    this._renderHud();
  }

  updateHudStats({
    moves,
    score,
    targetScore,
    timeRemaining,
    objectives,
    boosters,
    armedBooster,
    caption,
    subCaption,
  }) {
    if (!this._hudState) return;
    if (typeof moves === 'number') this._hudState.moves = moves;
    if (typeof score === 'number') this._hudState.score = score;
    if (typeof targetScore === 'number') this._hudState.targetScore = targetScore;
    if (timeRemaining !== undefined) this._hudState.timeRemaining = timeRemaining;
    if (Array.isArray(objectives)) this._hudState.objectives = objectives;
    if (boosters && typeof boosters === 'object') this._hudState.boosters = { ...boosters };
    if (armedBooster !== undefined) this._hudState.armedBooster = armedBooster;
    if (typeof caption === 'string') this._hudState.caption = caption;
    if (typeof subCaption === 'string') this._hudState.subCaption = subCaption;

    const movesEl = this._root?.querySelector('[data-stat="moves"]');
    const timerEl = this._root?.querySelector('[data-stat="timer"]');
    const scoreEl = this._root?.querySelector('[data-stat="score"]');
    const scoreFillEl = this._root?.querySelector('[data-role="score-fill"]');
    const objRow = this._root?.querySelector('[data-role="objectives"]');
    const stageEl = this._root?.querySelector('[data-role="hud-stage"]');
    const captionEl = this._root?.querySelector('[data-role="hud-caption"]');

    if (movesEl) {
      movesEl.textContent = String(this._hudState.moves);
      movesEl.classList.toggle('is-urgent', this._hudState.moves <= 5);
    }
    if (timerEl && this._hudState.timeRemaining !== null) {
      timerEl.textContent = formatTimer(this._hudState.timeRemaining);
      timerEl.classList.toggle('is-urgent', this._hudState.timeRemaining <= 15);
    }
    if (scoreEl) {
      scoreEl.textContent = `${this._hudState.score}/${this._hudState.targetScore}`;
    }
    if (scoreFillEl) {
      const pct = Math.min(100, Math.round((this._hudState.score / Math.max(1, this._hudState.targetScore)) * 100));
      scoreFillEl.style.width = `${pct}%`;
    }
    if (objRow && Array.isArray(objectives)) {
      objRow.innerHTML = objectives.map(renderObjectiveChipHtml).join('');
    }
    if (stageEl && typeof subCaption === 'string') {
      stageEl.textContent = subCaption;
    }
    if (captionEl && typeof caption === 'string') {
      captionEl.textContent = caption || 'Match 3 or more ingredients to clear the board!';
    }
    if (boosters || armedBooster !== undefined) {
      BOOSTER_META.forEach((b) => {
        const btn = this._root?.querySelector(`[data-booster="${b.id}"]`);
        if (!btn) return;
        const count = this._hudState.boosters[b.id] ?? 0;
        const armed = this._hudState.armedBooster === b.id;
        btn.classList.toggle('is-armed', armed);
        btn.classList.toggle('is-empty', count <= 0);
        btn.disabled = count <= 0 && !armed;
        const countBadge = btn.querySelector('.booster-count');
        if (countBadge) countBadge.textContent = String(count);
      });
    }
  }

  showResultModal({
    status,
    score,
    targetScore,
    movesLeft,
    hasNextLevel = false,
    rewards = null,
    objectives = [],
    isDaily = false,
    extraMovesAvailable = 0,
    newAchievements = [],
    fragmentsFromPlay = 0,
  }) {
    if (this._activeView !== 'hud') return;
    this._activeModal = null;
    this._resultState = {
      status,
      score,
      targetScore,
      movesLeft,
      hasNextLevel,
      rewards,
      objectives,
      isDaily,
      extraMovesAvailable,
      newAchievements,
      fragmentsFromPlay,
    };
    this._renderHud();
  }

  hideResultModal() {
    this._resultState = null;
    if (this._activeView === 'hud') this._renderHud();
  }

  showPauseModal() {
    if (this._activeView !== 'hud') return;
    this._activeModal = 'pause';
    this._renderHud();
  }

  hidePauseModal() {
    if (this._activeView !== 'hud') return;
    this._activeModal = null;
    this._renderHud();
  }

  _setModal(modalName, tab = null) {
    this._activeModal = modalName;
    if (tab) this._rewardsTab = tab;
    this._confirmReset = false;
    this._handlers.onModalToggle?.(Boolean(modalName));
    this._rerenderActive();
  }

  _rerenderActive() {
    if (this._activeView === 'menu') this._renderMenu();
    else if (this._activeView === 'map') this._renderWorldMap();
    else if (this._activeView === 'hud') this._renderHud();
  }

  _syncWalletCounters() {
    const data = this._saveManager?.data;
    if (!data) return;

    const achClaimable = (this._handlers.onGetAchievements?.() ?? []).filter((a) => a.claimable).length;
    const weeklyClaimable = this._handlers.onGetWeeklyEvent?.()?.claimableCount ?? 0;
    const milestoneClaimable = (this._handlers.onGetWorldMilestones?.() ?? []).reduce(
      (sum, w) => sum + (w.claimableCount ?? 0),
      0
    );
    const totalClaimable = achClaimable + weeklyClaimable + milestoneClaimable;

    if (this._menuState) {
      this._menuState.totalCoins = data.coins ?? 0;
      this._menuState.totalFragments = data.fragments ?? 0;
      this._menuState.claimableCount = totalClaimable;
      const cosmetics = this._handlers.onGetCosmetics?.() ?? [];
      this._menuState.equippedCosmetic = cosmetics.find((c) => c.equipped) ?? this._menuState.equippedCosmetic;
      const decor = this._handlers.onGetDecor?.() ?? [];
      this._menuState.displayedDecor = decor.filter((d) => d.owned && d.displayed);
    }
    if (this._mapState) {
      this._mapState.totalCoins = data.coins ?? 0;
      this._mapState.totalFragments = data.fragments ?? 0;
      this._mapState.claimableCount = totalClaimable;
      const cosmetics = this._handlers.onGetCosmetics?.() ?? [];
      this._mapState.equippedCosmetic = cosmetics.find((c) => c.equipped) ?? this._mapState.equippedCosmetic;
    }
  }

  _handleKeyDown(event) {
    if (this._activeView === 'menu') {
      if ((event.key === 'Enter' || event.key === ' ') && !this._activeModal) {
        const activeTag = document.activeElement?.tagName;
        if (activeTag === 'BUTTON' && document.activeElement.dataset.start !== 'true') {
          return;
        }
        event.preventDefault();
        this._handlers.onPlay?.();
      } else if (event.key === 'Escape' && this._activeModal) {
        event.preventDefault();
        this._setModal(null);
      }
      return;
    }

    if (this._activeView === 'map') {
      if (event.key === 'Escape' && this._activeModal) {
        event.preventDefault();
        this._setModal(null);
      }
      return;
    }

    if (this._activeView === 'hud') {
      if (this._resultState) {
        if (event.key === 'Enter') {
          event.preventDefault();
          if (this._resultState.status === 'victory' && this._resultState.hasNextLevel) {
            this._handlers.onNextLevel?.();
          } else {
            this._handlers.onNewBoard?.();
          }
        }
        return;
      }
      if (event.key === 'Escape' || event.key.toLowerCase() === 'p') {
        event.preventDefault();
        if (this._activeModal && this._activeModal !== 'pause') {
          this._setModal(event.key.toLowerCase() === 'p' ? 'pause' : null);
        } else {
          this._handlers.onPause?.();
        }
      } else if (event.key.toLowerCase() === 'm') {
        event.preventDefault();
        this._toggleSetting('sound');
      } else if (event.key.toLowerCase() === 'h' && !this._activeModal) {
        event.preventDefault();
        this._handlers.onHint?.();
      } else if (event.key.toLowerCase() === 'r' && !this._activeModal) {
        event.preventDefault();
        this._handlers.onNewBoard?.();
      }
    }
  }

  _toggleSetting(key) {
    const current = this._saveManager.getSettings();
    let nextValue;
    if (key === 'performanceMode') {
      nextValue = current.performanceMode === 'low' ? 'balanced' : 'low';
    } else {
      nextValue = !current[key];
    }
    const updated = this._saveManager.updateSettings({ [key]: nextValue });

    if (key === 'reducedMotion' && typeof document !== 'undefined') {
      document.body.classList.toggle('reduced-motion', Boolean(updated.reducedMotion));
    }

    this._audioManager.playUiTap();
    this._handlers.onToggleSetting?.(key, updated[key]);
    this._handlers.onSettingChange?.(key, updated[key]);
    this._rerenderActive();
  }

  _renderWalletStrip(totalStars, totalCoins, totalFragments) {
    return `
      <div class="map-counters" aria-label="Player wallet">
        <span class="map-counter" title="Kola-leaf stars earned">${ICONS.star}<span data-wallet="stars">${totalStars}</span></span>
        <span class="map-counter" title="Cowrie Shells">${ICONS.coin}<span data-wallet="coins">${totalCoins}</span></span>
        <span class="map-counter" title="Kola Fragments">${ICONS.fragment}<span data-wallet="fragments">${totalFragments}</span></span>
      </div>
    `;
  }

  _renderSettingsModal(returnLabel = 'Done') {
    const settings = this._saveManager.getSettings();
    const sfxPct = Math.round((settings.soundVolume ?? 0.85) * 100);
    const musicPct = Math.round((settings.musicVolume ?? 0.65) * 100);
    const isLowFx = settings.performanceMode === 'low';
    const info = this._saveManager.getStorageInfo?.() ?? {
      backend: 'localStorage',
      version: 2,
      usageBytes: 0,
      recoveredFromCorruption: false,
      lastError: null,
    };
    const kb = Math.max(0.1, info.usageBytes / 1024).toFixed(1);
    const noticeHtml = info.recoveredFromCorruption
      ? `<p class="setting-save-note is-warn" role="status">Your previous save could not be read and was safely reset. A backup copy was kept locally.</p>`
      : info.lastError === 'QUOTA_EXCEEDED'
      ? `<p class="setting-save-note is-warn" role="status">Browser storage is full. Export a backup to keep your progress safe.</p>`
      : '';

    return `
      <div class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="settings-title">
        <div class="modal-card">
          <h2 id="settings-title" class="modal-title">Settings</h2>
          ${noticeHtml}
          <div class="settings-list">
            <div class="setting-audio-group">
              <button type="button" class="setting-row" data-setting="sound" aria-pressed="${settings.sound}">
                <span>Sound Effects</span>
                <span class="setting-value">${settings.sound ? 'On' : 'Off'}</span>
              </button>
              <label class="setting-slider-row ${settings.sound ? '' : 'is-disabled'}">
                <span class="setting-slider-lbl">SFX Volume</span>
                <input
                  type="range"
                  class="setting-slider"
                  data-volume="soundVolume"
                  min="0"
                  max="100"
                  step="5"
                  value="${sfxPct}"
                  aria-label="Sound effects volume"
                />
                <span class="setting-slider-val" data-volume-val="soundVolume">${sfxPct}%</span>
              </label>
            </div>
            <div class="setting-audio-group">
              <button type="button" class="setting-row" data-setting="music" aria-pressed="${settings.music}">
                <span>Music</span>
                <span class="setting-value">${settings.music ? 'On' : 'Off'}</span>
              </button>
              <label class="setting-slider-row ${settings.music ? '' : 'is-disabled'}">
                <span class="setting-slider-lbl">Music Volume</span>
                <input
                  type="range"
                  class="setting-slider"
                  data-volume="musicVolume"
                  min="0"
                  max="100"
                  step="5"
                  value="${musicPct}"
                  aria-label="Music volume"
                />
                <span class="setting-slider-val" data-volume-val="musicVolume">${musicPct}%</span>
              </label>
            </div>
            <button type="button" class="setting-row" data-setting="reducedMotion" aria-pressed="${settings.reducedMotion}">
              <span>Reduced Motion</span>
              <span class="setting-value">${settings.reducedMotion ? 'On' : 'Off'}</span>
            </button>
            <button type="button" class="setting-row" data-setting="performanceMode" aria-pressed="${isLowFx}">
              <span>Graphics Quality</span>
              <span class="setting-value">${isLowFx ? 'Low (Battery)' : 'Balanced'}</span>
            </button>
            <div class="setting-save-group">
              <div class="setting-save-meta">
                <span>Local Save · v${info.version}</span>
                <span>${kb} KB on device</span>
              </div>
              <div class="setting-save-actions">
                <button type="button" class="setting-mini-btn" data-action="export-save">Export Backup</button>
                <button type="button" class="setting-mini-btn" data-action="import-save">Import Backup</button>
                <input type="file" accept=".json,application/json" data-role="import-save-input" hidden />
              </div>
            </div>
            <button type="button" class="setting-row is-danger ${this._confirmReset ? 'is-armed' : ''}" data-action="reset-progress">
              <span>${this._confirmReset ? 'Confirm Reset Progress?' : 'Reset Progress'}</span>
              <span class="setting-value">${this._confirmReset ? 'Tap Again' : 'Clear'}</span>
            </button>
          </div>
          <div class="modal-actions">
            <button type="button" class="btn-primary" data-action="close-modal">${returnLabel}</button>
          </div>
        </div>
      </div>
    `;
  }

  _renderLevelSelectModal(worldName, worldLevels, currentLevelNumber = null, borderColor = '#e8b856') {
    const cardsHtml = worldLevels
      .map((lvl) => {
        const st = lvl.status ?? { unlocked: true, completed: false, stars: 0, bestScore: 0 };
        const isCurrent = lvl.levelNumber === currentLevelNumber;
        const summary = lvl.objectives?.[0] ? describeObjective(lvl.objectives[0]) : `Target ${lvl.targetScore}`;
        const starsHtml = st.unlocked
          ? renderStarsRow(st.stars, 3, 15)
          : `<div class="lvl-lock-tag">${ICONS.lock} Locked</div>`;
        return `
          <button
            type="button"
            class="lvl-card ${st.unlocked ? 'is-unlocked' : 'is-locked'} ${st.completed ? 'is-done' : ''} ${isCurrent ? 'is-current' : ''}"
            data-select-level="${lvl.levelNumber}"
            ${st.unlocked ? '' : 'disabled'}
          >
            <div class="lvl-card-top">
              <span class="lvl-num">${lvl.levelNumber}</span>
              <span class="lvl-meta">${lvl.timerSeconds ? `${lvl.timerSeconds}s` : `${lvl.moves}m`}</span>
            </div>
            <div class="lvl-name">${lvl.name}</div>
            <div class="lvl-goal">${summary}</div>
            <div class="lvl-foot">
              ${starsHtml}
              ${st.bestScore > 0 ? `<span class="lvl-best">Best ${st.bestScore}</span>` : ''}
            </div>
          </button>
        `;
      })
      .join('');

    return `
      <div class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="levels-title">
        <div class="modal-card modal-wide" style="border-color:${borderColor}">
          <p class="story-chapter">${worldName}</p>
          <h2 id="levels-title" class="modal-title">Select Stage</h2>
          <div class="lvl-grid">${cardsHtml}</div>
          <div class="modal-actions">
            <button type="button" class="btn-secondary" data-action="close-modal">Close</button>
          </div>
        </div>
      </div>
    `;
  }

  _renderAchievementsListHtml() {
    const list = this._handlers.onGetAchievements?.() ?? [];
    return list
      .map((a) => {
        const rewardTag = `${a.rewardCoins}c${a.rewardFragments ? ` · ${a.rewardFragments}f` : ''}`;
        const actionHtml = a.claimable
          ? `<button type="button" class="ach-claim-btn" data-claim-ach="${a.id}">Claim</button>`
          : a.claimed
          ? `<span class="ach-badge is-claimed">Claimed</span>`
          : `<span class="ach-badge">${a.progress}/${a.target}</span>`;
        return `
          <div class="ach-row ${a.unlocked ? 'is-unlocked' : ''}">
            <div class="ach-icon">${ICONS.trophy}</div>
            <div class="ach-copy">
              <div class="ach-title">${a.title}</div>
              <div class="ach-desc">${a.description}</div>
              <div class="ach-meta-reward">${ICONS.coin} ${a.rewardCoins} ${a.rewardFragments ? `· ${ICONS.fragment} ${a.rewardFragments}` : ''}</div>
              <div class="ach-bar"><div class="ach-fill" style="width:${a.percent}%"></div></div>
            </div>
            <div class="ach-side" title="Reward: ${rewardTag}">${actionHtml}</div>
          </div>
        `;
      })
      .join('');
  }

  _renderQuestsTabHtml() {
    const daily = this._handlers.onGetDailyChallenge?.();
    const weekly = this._handlers.onGetWeeklyEvent?.();
    const worlds = this._handlers.onGetWorldMilestones?.() ?? [];

    const dailyHtml = daily
      ? `
        <div class="hub-section">
          <div class="hub-section-head">
            <span class="hub-section-title">Daily Market Challenge</span>
            <span class="hub-meta">${daily.dateKey}</span>
          </div>
          <div class="hub-card">
            <div class="hub-card-row">
              <div>
                <div class="hub-item-title">${daily.title}</div>
                <div class="hub-item-sub">${daily.worldName} · +${daily.rewardCoins} cowries · +${daily.rewardFragments} fragments</div>
              </div>
              <button type="button" class="ach-claim-btn" data-action="play-daily">
                ${daily.completedToday ? 'Replay' : 'Play'}
              </button>
            </div>
            <div class="hub-calm-note">Optional puzzle · ${daily.totalCompleted ?? 0} completed · no rush, play anytime!</div>
          </div>
        </div>
      `
      : '';

    const weeklyHtml = weekly
      ? `
        <div class="hub-section">
          <div class="hub-section-head">
            <span class="hub-section-title">Weekly Event · ${weekly.title}</span>
            <span class="hub-meta">${weekly.weekKey}</span>
          </div>
          <div class="hub-card" style="border-color:${weekly.accentHex}88">
            <div class="hub-item-sub">${weekly.subtitle}</div>
            <div class="hub-progress-row">
              <div class="ach-bar"><div class="ach-fill" style="width:${weekly.overallPercent}%;background:${weekly.accentHex}"></div></div>
              <span class="hub-meta">${weekly.progress}/${weekly.maxTarget} ${weekly.unitLabel}</span>
            </div>
            <div class="tier-list">
              ${weekly.tiers
                .map((t) => {
                  const rewardTxt = `+${t.coins}c · +${t.fragments}f${t.booster ? ` · +1 ${BOOSTER_LABELS[t.booster] ?? t.booster}` : ''}`;
                  const btn = t.claimable
                    ? `<button type="button" class="ach-claim-btn" data-claim-weekly="${t.tier}">Claim</button>`
                    : t.claimed
                    ? `<span class="ach-badge is-claimed">Claimed</span>`
                    : `<span class="ach-badge">${Math.min(weekly.progress, t.target)}/${t.target}</span>`;
                  return `
                    <div class="tier-row ${t.unlocked ? 'is-unlocked' : ''}">
                      <div class="tier-copy">
                        <span class="tier-name">${t.label}</span>
                        <span class="tier-reward">${rewardTxt}</span>
                      </div>
                      ${btn}
                    </div>
                  `;
                })
                .join('')}
            </div>
          </div>
        </div>
      `
      : '';

    const milestoneRows = [];
    for (const w of worlds) {
      for (const m of w.milestones) {
        if (m.claimable || (w.restorationPercent > 0 && !m.claimed) || m.threshold === 25) {
          milestoneRows.push({ ...m, worldRestored: w.restorationPercent });
        }
      }
    }
    const visibleMilestones = milestoneRows.slice(0, 6);

    const milestonesHtml =
      visibleMilestones.length > 0
        ? `
          <div class="hub-section">
            <div class="hub-section-head">
              <span class="hub-section-title">World Restoration Rewards</span>
            </div>
            <div class="tier-list">
              ${visibleMilestones
                .map((m) => {
                  const boosterTxt = m.booster ? ` · +1 ${BOOSTER_LABELS[m.booster] ?? m.booster}` : '';
                  const btn = m.claimable
                    ? `<button type="button" class="ach-claim-btn" data-claim-milestone="${m.worldId}:${m.threshold}">Claim</button>`
                    : m.claimed
                    ? `<span class="ach-badge is-claimed">Claimed</span>`
                    : `<span class="ach-badge">${m.worldRestored}%/${m.threshold}%</span>`;
                  return `
                    <div class="tier-row ${m.claimable ? 'is-unlocked' : ''}">
                      <div class="tier-copy">
                        <span class="tier-name">${m.worldName} · ${m.threshold}%</span>
                        <span class="tier-reward">${m.label} · +${m.coins}c · +${m.fragments}f${boosterTxt}</span>
                      </div>
                      ${btn}
                    </div>
                  `;
                })
                .join('')}
            </div>
          </div>
        `
        : '';

    return `${dailyHtml}${weeklyHtml}${milestonesHtml}`;
  }

  _renderStyleTabHtml() {
    const cosmetics = this._handlers.onGetCosmetics?.() ?? [];
    const cards = cosmetics
      .map((item) => {
        const actionBtn = item.equipped
          ? `<span class="ach-badge is-claimed">Equipped</span>`
          : item.owned
          ? `<button type="button" class="hub-action-btn" data-equip-cosmetic="${item.id}">Equip</button>`
          : `<button type="button" class="hub-action-btn ${item.affordable ? 'is-buy' : 'is-disabled'}" data-unlock-cosmetic="${item.id}" ${item.affordable ? '' : 'disabled'}>
              ${item.costCoins}c · ${item.costFragments}f
            </button>`;
        return `
          <div class="collect-card ${item.equipped ? 'is-equipped' : item.owned ? 'is-owned' : ''}" style="border-color:${item.equipped ? item.accentHex : ''}">
            <div class="collect-art">${renderCosmeticEmblemSvg(item, 48)}</div>
            <div class="collect-name">${item.name}</div>
            <div class="collect-sub">${item.description}</div>
            <div class="collect-foot">${actionBtn}</div>
          </div>
        `;
      })
      .join('');

    return `
      <p class="hub-calm-note hub-top-note">Keepsakes are purely decorative and earned with Cowrie Shells & Kola Fragments.</p>
      <div class="collect-grid">${cards}</div>
    `;
  }

  _renderDecorTabHtml() {
    const items = this._handlers.onGetDecor?.() ?? [];
    const cards = items
      .map((item) => {
        const actionBtn = item.owned
          ? `<button type="button" class="hub-action-btn ${item.displayed ? 'is-buy' : ''}" data-toggle-decor="${item.id}">
              ${item.displayed ? 'Shown' : 'Show'}
            </button>`
          : `<button type="button" class="hub-action-btn ${item.affordable ? 'is-buy' : 'is-disabled'}" data-unlock-decor="${item.id}" ${item.affordable ? '' : 'disabled'}>
              ${item.costCoins}c · ${item.costFragments}f
            </button>`;
        return `
          <div class="collect-card ${item.displayed ? 'is-equipped' : item.owned ? 'is-owned' : ''}" style="border-color:${item.displayed ? item.accentHex : ''}">
            <div class="collect-art">${renderDecorSvg(item, 46)}</div>
            <div class="collect-name">${item.name}</div>
            <div class="collect-sub">${item.worldName}</div>
            <div class="collect-foot">${actionBtn}</div>
          </div>
        `;
      })
      .join('');

    return `
      <p class="hub-calm-note hub-top-note">Toggle owned keepsakes to display them on your Lagos Market shelf.</p>
      <div class="collect-grid">${cards}</div>
    `;
  }

  _renderRewardsHubModal() {
    const coins = this._saveManager?.data?.coins ?? 0;
    const fragments = this._saveManager?.data?.fragments ?? 0;
    const achClaim = (this._handlers.onGetAchievements?.() ?? []).filter((a) => a.claimable).length;
    const wkClaim = this._handlers.onGetWeeklyEvent?.()?.claimableCount ?? 0;
    const msClaim = (this._handlers.onGetWorldMilestones?.() ?? []).reduce((s, w) => s + (w.claimableCount ?? 0), 0);
    const questsBadge = wkClaim + msClaim;

    const bodyHtml =
      this._rewardsTab === 'style'
        ? this._renderStyleTabHtml()
        : this._rewardsTab === 'decor'
        ? this._renderDecorTabHtml()
        : this._rewardsTab === 'awards'
        ? `<div class="ach-list">${this._renderAchievementsListHtml()}</div>`
        : this._renderQuestsTabHtml();

    return `
      <div class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="rewards-title">
        <div class="modal-card modal-hub">
          <div class="hub-header">
            <h2 id="rewards-title" class="modal-title">Rewards & Style</h2>
            <div class="hub-wallet">
              <span>${ICONS.coin} ${coins}</span>
              <span>${ICONS.fragment} ${fragments}</span>
            </div>
          </div>

          <div class="hub-tabs" role="tablist" aria-label="Reward categories">
            <button type="button" role="tab" aria-selected="${this._rewardsTab === 'quests'}" class="hub-tab ${this._rewardsTab === 'quests' ? 'is-active' : ''}" data-rewards-tab="quests">
              Quests${questsBadge > 0 ? ` (${questsBadge})` : ''}
            </button>
            <button type="button" role="tab" aria-selected="${this._rewardsTab === 'style'}" class="hub-tab ${this._rewardsTab === 'style' ? 'is-active' : ''}" data-rewards-tab="style">
              Style
            </button>
            <button type="button" role="tab" aria-selected="${this._rewardsTab === 'decor'}" class="hub-tab ${this._rewardsTab === 'decor' ? 'is-active' : ''}" data-rewards-tab="decor">
              Decor
            </button>
            <button type="button" role="tab" aria-selected="${this._rewardsTab === 'awards'}" class="hub-tab ${this._rewardsTab === 'awards' ? 'is-active' : ''}" data-rewards-tab="awards">
              Awards${achClaim > 0 ? ` (${achClaim})` : ''}
            </button>
          </div>

          <div class="hub-body">${bodyHtml}</div>

          <div class="modal-actions">
            <button type="button" class="btn-primary" data-action="close-modal">Done</button>
          </div>
        </div>
      </div>
    `;
  }

  _renderAchievementsModal() {
    return `
      <div class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="ach-title">
        <div class="modal-card modal-wide">
          <h2 id="ach-title" class="modal-title">Achievements</h2>
          <div class="ach-list">${this._renderAchievementsListHtml()}</div>
          <div class="modal-actions">
            <button type="button" class="btn-primary" data-action="close-modal">Done</button>
          </div>
        </div>
      </div>
    `;
  }

  _renderDailyModal() {
    const challenge = this._handlers.onGetDailyChallenge?.();
    if (!challenge) return '';
    const objsHtml = challenge.objectives
      .map((obj) => `<div class="daily-obj-row">${renderObjectiveIcon(obj)}<span>${describeObjective(obj)}</span></div>`)
      .join('');

    return `
      <div class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="daily-title">
        <div class="modal-card modal-wide daily-card">
          <p class="story-chapter" style="color:#fde68a">Daily Challenge · ${challenge.dateKey}</p>
          <h2 id="daily-title" class="modal-title">${challenge.title}</h2>
          <p class="modal-caption">${challenge.worldName} · ${challenge.moves} moves · Target ${challenge.targetScore}</p>

          <div class="daily-stats-row">
            <div class="daily-stat-box">
              <span class="daily-stat-val">${ICONS.coin} +${challenge.rewardCoins}</span>
              <span class="daily-stat-lbl">Cowries</span>
            </div>
            <div class="daily-stat-box">
              <span class="daily-stat-val">${ICONS.fragment} +${challenge.rewardFragments ?? 0}</span>
              <span class="daily-stat-lbl">Kola Frags</span>
            </div>
            <div class="daily-stat-box">
              <span class="daily-stat-val">${challenge.completedToday ? 'Done' : 'Open'}</span>
              <span class="daily-stat-lbl">Today</span>
            </div>
          </div>

          <div class="daily-obj-list">${objsHtml}</div>
          <p class="hub-calm-note daily-note">${challenge.note ?? 'Optional puzzle — missing a day never loses your cowries or progress.'}</p>

          <div class="modal-actions">
            <button type="button" class="btn-primary" data-action="play-daily">
              ${challenge.completedToday ? 'Replay Daily' : 'Play Daily Challenge'}
            </button>
            <button type="button" class="btn-secondary" data-action="close-modal">Close</button>
          </div>
        </div>
      </div>
    `;
  }

  _renderStoryModal(worldProgress) {
    const { world, restorationPercent, restorationLabel, isFullyRestored } = worldProgress;
    const quote = isFullyRestored ? world.character.restoredLine : world.character.greeting;
    return `
      <div class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="story-title">
        <div class="modal-card story-card" style="border-color:${world.palette.border}">
          <p class="story-chapter" style="color:${world.palette.highlight}">${world.chapterLabel} · ${restorationLabel} (${restorationPercent}%)</p>
          <h2 id="story-title" class="modal-title">${world.name}</h2>
          <p class="story-intro">${world.intro}</p>
          <div class="story-meta">
            <span class="story-meta-label">Hazards:</span>
            <span>${world.worldObstacles.join(' · ')}</span>
          </div>
          <div class="story-meta">
            <span class="story-meta-label">Theme:</span>
            <span>${world.musicProfile.label}</span>
          </div>
          <div class="character-row story-character">
            <div class="char-avatar" style="background:${world.palette.primary};border-color:${world.character.accent};color:${world.character.accent}">
              ${world.character.initials}
            </div>
            <div class="char-copy">
              <div class="char-name">${world.character.name} · <span>${world.character.role}</span></div>
              <p class="char-quote">“${quote}”</p>
            </div>
          </div>
          <div class="modal-actions">
            <button type="button" class="btn-primary" data-action="close-modal">Close</button>
          </div>
        </div>
      </div>
    `;
  }

  _renderMenu() {
    if (!this._root || !this._menuState) return;
    const {
      continueLevel,
      continueWorldName,
      totalStars,
      totalCoins,
      totalFragments,
      equippedCosmetic,
      displayedDecor = [],
      claimableCount,
      dailyCompleted,
    } = this._menuState;

    const crestHtml = equippedCosmetic
      ? `<div class="menu-crest-wrap" title="Equipped: ${equippedCosmetic.name}">${renderCosmeticEmblemSvg(equippedCosmetic, 64)}</div>`
      : ICONS.crest;

    const shelfHtml =
      displayedDecor.length > 0
        ? `
          <div class="sanctuary-shelf" aria-label="Displayed sanctuary keepsakes">
            ${displayedDecor
              .slice(0, 6)
              .map(
                (item) => `<span class="shelf-item" title="${item.name}">${renderDecorSvg(item, 30)}</span>`
              )
              .join('')}
          </div>
        `
        : '';

    const modalHtml =
      this._activeModal === 'settings'
        ? this._renderSettingsModal('Done')
        : this._activeModal === 'rewards'
        ? this._renderRewardsHubModal()
        : this._activeModal === 'achievements'
        ? this._renderAchievementsModal()
        : this._activeModal === 'daily'
        ? this._renderDailyModal()
        : '';

    this._root.innerHTML = `
      <section class="menu-layer" aria-label="Kola Nut Crush main menu">
        <div class="menu-topbar">
          ${this._renderWalletStrip(totalStars, totalCoins, totalFragments)}
        </div>

        <div class="menu-header">
          <div class="menu-title-card">
            ${crestHtml}
            <h1 class="game-title">${THEME_META.title}</h1>
            <p class="game-subtitle">${THEME_META.tagline}</p>
          </div>
        </div>

        <div class="menu-footer">
          ${shelfHtml}
          <div class="menu-actions">
            <button type="button" class="btn-primary btn-continue" data-start="true" data-action="continue">
              <span>Continue</span>
              <span class="btn-subline">Stage ${continueLevel} · ${continueWorldName}</span>
            </button>
            <button type="button" class="btn-secondary btn-play" data-action="play">
              Play · World Map
            </button>
            <div class="menu-utility-row">
              <button type="button" class="utility-btn" data-action="open-daily" aria-label="Daily Challenge">
                ${ICONS.calendar}
                <span>Daily</span>
                ${dailyCompleted ? '' : '<span class="notif-dot" aria-hidden="true"></span>'}
              </button>
              <button type="button" class="utility-btn" data-action="open-rewards" aria-label="Rewards and Style">
                ${ICONS.gift}
                <span>Rewards</span>
                ${claimableCount > 0 ? `<span class="notif-badge">${claimableCount}</span>` : ''}
              </button>
              <button type="button" class="utility-btn" data-action="open-settings" aria-label="Settings">
                ${ICONS.settings}
                <span>Settings</span>
              </button>
            </div>
          </div>
        </div>

        ${modalHtml}
      </section>
    `;

    this._root.querySelector('[data-action="continue"]')?.addEventListener('click', (e) => {
      e.currentTarget.blur();
      this._handlers.onContinue?.();
    });
    this._root.querySelector('[data-action="play"]')?.addEventListener('click', (e) => {
      e.currentTarget.blur();
      this._handlers.onPlay?.();
    });
    this._root.querySelector('[data-action="open-daily"]')?.addEventListener('click', () => {
      this._audioManager.playUiTap();
      this._setModal('daily');
    });
    this._root.querySelector('[data-action="open-rewards"]')?.addEventListener('click', () => {
      this._audioManager.playUiTap();
      this._setModal('rewards', 'quests');
    });
    this._root.querySelector('[data-action="open-settings"]')?.addEventListener('click', () => {
      this._audioManager.playUiTap();
      this._setModal('settings');
    });

    this._bindSharedModalControls();
  }

  _renderWorldMap() {
    if (!this._root || !this._mapState) return;
    const settings = this._saveManager.getSettings();
    const {
      worldProgress,
      allWorldsProgress,
      worldLevels,
      totalStars,
      totalCoins,
      totalFragments,
      claimableCount,
    } = this._mapState;
    const {
      world,
      unlocked,
      unlockReason,
      completedCount,
      totalCount,
      restorationPercent,
      restorationLabel,
      isFullyRestored,
      nextLevelNumber,
    } = worldProgress;

    const quote = isFullyRestored ? world.character.restoredLine : world.character.greeting;

    const dotsHtml = allWorldsProgress
      .map((wp) => {
        const classes = [
          'map-dot',
          wp.world.id === world.id ? 'is-active' : '',
          wp.unlocked ? 'is-unlocked' : 'is-locked',
          wp.isFullyRestored ? 'is-restored' : '',
        ]
          .filter(Boolean)
          .join(' ');
        return `<button type="button" class="${classes}" data-world-id="${wp.world.id}" aria-label="${wp.world.name}${wp.unlocked ? '' : ' (Locked)'}" title="${wp.world.name}"></button>`;
      })
      .join('');

    const ctaHtml = unlocked
      ? `
        <div class="map-card-actions">
          <button type="button" class="btn-primary map-play-btn" data-action="map-play" data-level-num="${nextLevelNumber}">
            ${isFullyRestored ? `Replay Stage ${nextLevelNumber}` : `Play Stage ${nextLevelNumber}`}
          </button>
          <button type="button" class="btn-secondary map-compact-btn" data-action="open-levels">${ICONS.grid}<span>Stages</span></button>
          <button type="button" class="btn-secondary map-compact-btn" data-action="open-story">Story</button>
        </div>
      `
      : `
        <div class="map-lock-banner" role="status">
          ${ICONS.lock}
          <span>${unlockReason}</span>
        </div>
        <div class="map-card-actions">
          <button type="button" class="btn-secondary map-story-btn is-full" data-action="open-story">Preview Story</button>
        </div>
      `;

    const modalHtml =
      this._activeModal === 'story'
        ? this._renderStoryModal(worldProgress)
        : this._activeModal === 'levels'
        ? this._renderLevelSelectModal(world.name, worldLevels, nextLevelNumber, world.palette.border)
        : this._activeModal === 'rewards'
        ? this._renderRewardsHubModal()
        : this._activeModal === 'achievements'
        ? this._renderAchievementsModal()
        : this._activeModal === 'daily'
        ? this._renderDailyModal()
        : this._activeModal === 'settings'
        ? this._renderSettingsModal('Done')
        : '';

    this._root.innerHTML = `
      <section class="map-layer" aria-label="Kola Nut Crush World Map">
        <header class="map-topbar">
          <button type="button" class="icon-btn" data-action="map-back" aria-label="Return to menu" title="Main Menu">${ICONS.back}</button>
          ${this._renderWalletStrip(totalStars, totalCoins, totalFragments)}
          <div class="hud-controls">
            <button type="button" class="icon-btn" data-action="open-daily" aria-label="Daily Market Challenge" title="Daily Challenge">${ICONS.calendar}</button>
            <button type="button" class="icon-btn has-badge" data-action="open-rewards" aria-label="Rewards and Style" title="Rewards & Style">
              ${ICONS.gift}
              ${claimableCount > 0 ? `<span class="icon-dot" aria-hidden="true"></span>` : ''}
            </button>
            <button
              type="button"
              class="icon-btn ${settings.music ? '' : 'is-muted'}"
              data-action="toggle-music"
              aria-label="${settings.music ? 'Mute music' : 'Play music'}"
              title="Music: ${world.musicProfile.label}"
            >
              ${ICONS.music}
            </button>
            <button type="button" class="icon-btn" data-action="open-settings" aria-label="Open settings" title="Settings">
              ${ICONS.settings}
            </button>
          </div>
        </header>

        <div class="map-world-header">
          <button type="button" class="map-arrow-btn" data-action="prev-world" aria-label="Previous world">${ICONS.back}</button>
          <div class="map-world-title-wrap">
            <div class="map-world-name">${world.name}</div>
            <div class="map-world-sub" style="color:${world.palette.highlight}">
              ${world.chapterLabel} · ${unlocked ? restorationLabel : 'Locked Region'}
            </div>
            <div class="map-dots" role="tablist" aria-label="Select world">${dotsHtml}</div>
          </div>
          <button type="button" class="map-arrow-btn" data-action="next-world" aria-label="Next world">${ICONS.next}</button>
        </div>

        <footer class="map-card" style="border-color:${world.palette.border}">
          <div class="restoration-header">
            <span class="restoration-label">Restoration · ${completedCount}/${totalCount} stages</span>
            <span class="restoration-pct" style="color:${world.palette.highlight}">${restorationPercent}%</span>
          </div>
          <div class="restoration-bar" role="progressbar" aria-valuenow="${restorationPercent}" aria-valuemin="0" aria-valuemax="100">
            <div class="restoration-fill" style="width:${restorationPercent}%;background:${world.palette.accent}"></div>
          </div>

          <div class="map-meta-line">
            <span class="map-obstacles">${world.worldObstacles.join(' · ')}</span>
            <span class="map-music-tag" title="World music theme">${ICONS.musicSm}<span>${world.musicProfile.label}</span></span>
          </div>

          <div class="character-row">
            <div class="char-avatar" style="background:${world.palette.primary};border-color:${world.character.accent};color:${world.character.accent}">
              ${world.character.initials}
            </div>
            <div class="char-copy">
              <div class="char-name">${world.character.name} · <span>${world.character.role}</span></div>
              <p class="char-quote">“${quote}”</p>
            </div>
          </div>

          ${ctaHtml}
        </footer>

        ${modalHtml}
      </section>
    `;

    this._root.querySelector('[data-action="map-back"]')?.addEventListener('click', () => {
      this._handlers.onBackMenu?.();
    });
    this._root.querySelector('[data-action="prev-world"]')?.addEventListener('click', () => {
      this._handlers.onPrevWorld?.();
    });
    this._root.querySelector('[data-action="next-world"]')?.addEventListener('click', () => {
      this._handlers.onNextWorld?.();
    });
    this._root.querySelectorAll('[data-world-id]').forEach((dot) => {
      dot.addEventListener('click', () => {
        this._handlers.onSelectWorld?.(Number(dot.dataset.worldId));
      });
    });
    this._root.querySelector('[data-action="map-play"]')?.addEventListener('click', (e) => {
      this._handlers.onPlayLevel?.(Number(e.currentTarget.dataset.levelNum));
    });
    this._root.querySelector('[data-action="toggle-music"]')?.addEventListener('click', () => {
      this._toggleSetting('music');
    });
    this._root.querySelector('[data-action="open-levels"]')?.addEventListener('click', () => {
      this._audioManager.playUiTap();
      this._setModal('levels');
    });
    this._root.querySelector('[data-action="open-story"]')?.addEventListener('click', () => {
      this._audioManager.playUiTap();
      this._setModal('story');
    });
    this._root.querySelector('[data-action="open-daily"]')?.addEventListener('click', () => {
      this._audioManager.playUiTap();
      this._setModal('daily');
    });
    this._root.querySelector('[data-action="open-rewards"]')?.addEventListener('click', () => {
      this._audioManager.playUiTap();
      this._setModal('rewards', 'quests');
    });
    this._root.querySelector('[data-action="open-settings"]')?.addEventListener('click', () => {
      this._audioManager.playUiTap();
      this._setModal('settings');
    });

    this._bindSharedModalControls();
  }

  _renderHud() {
    if (!this._root || !this._hudState) return;
    const settings = this._saveManager.getSettings();
    const {
      worldName,
      worldLevels,
      isDaily,
      levelNumber,
      levelName,
      moves,
      score,
      targetScore,
      timeRemaining,
      objectives,
      boosters,
      armedBooster,
      caption,
      subCaption,
    } = this._hudState;

    const bannerStageText =
      subCaption || (isDaily ? levelName : `Stage ${levelNumber} · ${levelName}`);
    const bannerCaptionText =
      caption || 'Match 3 or more ingredients to clear the board!';

    const scorePct = Math.min(100, Math.round((score / Math.max(1, targetScore)) * 100));

    const timerHtml =
      timeRemaining !== null
        ? `
          <div class="hud-stat">
            <span class="hud-kicker">Time</span>
            <span class="hud-value ${timeRemaining <= 15 ? 'is-urgent' : ''}" data-stat="timer">${formatTimer(timeRemaining)}</span>
          </div>
        `
        : '';

    const boosterHtml = BOOSTER_META.map((b) => {
      const count = boosters[b.id] ?? 0;
      const armed = armedBooster === b.id;
      return `
        <button
          type="button"
          class="booster-btn ${armed ? 'is-armed' : ''} ${count <= 0 ? 'is-empty' : ''}"
          data-booster="${b.id}"
          tabindex="-1"
          title="${b.tip}"
          aria-label="${b.label} booster (${count} left)"
          ${count <= 0 && !armed ? 'disabled' : ''}
        >
          <span class="booster-icon">${b.icon}</span>
          <span class="booster-label">${b.label}</span>
          <span class="booster-count">${count}</span>
        </button>
      `;
    }).join('');

    let modalHtml = '';
    if (this._resultState) {
      const isVictory = this._resultState.status === 'victory';
      const rewards = this._resultState.rewards;
      const title = isVictory
        ? rewards?.starsEarned >= 3
          ? THEME_META.victory.titlePerfect
          : THEME_META.victory.titlePrimary
        : THEME_META.defeat.title;

      const totalFragments =
        (rewards?.fragmentsEarned ?? 0) + (this._resultState.fragmentsFromPlay ?? 0);

      const breakdownHtml =
        Array.isArray(rewards?.breakdown) && rewards.breakdown.length > 0
          ? `<div class="reward-breakdown">
              ${rewards.breakdown
                .map(
                  (b) => `<div class="rb-row">
                    <span>${b.label}</span>
                    <span class="rb-val">+${b.coins}c${b.fragments ? ` · +${b.fragments}f` : ''}${b.booster ? ` · +1 ${BOOSTER_LABELS[b.booster] ?? b.booster}` : ''}</span>
                  </div>`
                )
                .join('')}
            </div>`
          : '';

      const unlockCallout =
        rewards?.newlyUnlockedWorlds?.length > 0
          ? `<div class="unlock-callout">Unlocked: ${rewards.newlyUnlockedWorlds.map((w) => w.name).join(', ')}</div>`
          : '';
      const milestoneCallout =
        rewards?.newlyUnlockedMilestones?.length > 0
          ? `<div class="unlock-callout">Restoration Milestone Ready: ${rewards.newlyUnlockedMilestones.map((m) => `${m.threshold}%`).join(', ')}</div>`
          : '';
      const achCallout =
        this._resultState.newAchievements?.length > 0
          ? `<div class="unlock-callout ach-callout">Award: ${this._resultState.newAchievements.map((a) => a.title).join(', ')}</div>`
          : '';

      const defPct = Math.min(100, Math.round((this._resultState.score / Math.max(1, this._resultState.targetScore)) * 100));
      const remainingObjs = (this._resultState.objectives ?? [])
        .filter((o) => !o.completed)
        .map(renderObjectiveChipHtml)
        .join('');

      modalHtml = isVictory
        ? `
          <div class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="result-title">
            <div class="modal-card modal-victory">
              <p class="story-chapter" style="color:#fde68a">${isDaily ? 'Daily Challenge' : `${worldName} · Stage ${levelNumber}`}</p>
              <h2 id="result-title" class="modal-title">${title}</h2>
              ${rewards ? renderStarsRow(rewards.starsEarned, 3, 28) : ''}
              ${
                rewards
                  ? `<div class="reward-line">
                      <span class="reward-item">${ICONS.coin} +${rewards.coinsEarned}</span>
                      ${totalFragments > 0 ? `<span class="reward-item">${ICONS.fragment} +${totalFragments}</span>` : ''}
                      ${typeof rewards.restorationAfter === 'number' ? `<span class="reward-item">${rewards.restorationAfter}% Restored</span>` : ''}
                    </div>`
                  : ''
              }
              ${breakdownHtml}
              ${unlockCallout}
              ${milestoneCallout}
              ${achCallout}
              <p class="modal-caption">
                Score ${this._resultState.score}/${this._resultState.targetScore} · ${this._resultState.movesLeft} moves left
              </p>
              <div class="modal-actions">
                ${
                  this._resultState.hasNextLevel && !isDaily
                    ? '<button type="button" class="btn-primary" data-start="true" data-action="next-level">Next Stage</button>'
                    : '<button type="button" class="btn-primary" data-start="true" data-action="replay">Play Again</button>'
                }
                <button type="button" class="btn-secondary" data-action="world-map">World Map</button>
                <button type="button" class="btn-secondary" data-action="menu">Main Menu</button>
              </div>
            </div>
          </div>
        `
        : `
          <div class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="result-title">
            <div class="modal-card modal-defeat">
              <p class="story-chapter" style="color:#fde68a">${isDaily ? 'Daily Market Challenge' : `${worldName} · Stage ${levelNumber}`}</p>
              <h2 id="result-title" class="modal-title">${title}</h2>
              <div class="defeat-progress-wrap">
                <div class="restoration-header"><span>Score Progress</span><span>${defPct}%</span></div>
                <div class="restoration-bar"><div class="restoration-fill" style="width:${defPct}%;background:#f07124"></div></div>
              </div>
              ${remainingObjs ? `<div class="defeat-objs">${remainingObjs}</div>` : ''}
              <p class="modal-caption">Score ${this._resultState.score}/${this._resultState.targetScore}</p>
              <div class="modal-actions">
                ${
                  this._resultState.extraMovesAvailable > 0 && this._resultState.status !== 'defeat_time'
                    ? `<button type="button" class="btn-primary" data-action="rescue-moves">Kola Nut +5 Moves (${this._resultState.extraMovesAvailable})</button>`
                    : ''
                }
                <button type="button" class="${this._resultState.extraMovesAvailable > 0 && this._resultState.status !== 'defeat_time' ? 'btn-secondary' : 'btn-primary'}" data-start="true" data-action="replay">Try Again</button>
                <button type="button" class="btn-secondary" data-action="world-map">World Map</button>
                <button type="button" class="btn-secondary" data-action="menu">Main Menu</button>
              </div>
            </div>
          </div>
        `;
    } else if (this._activeModal === 'settings') {
      modalHtml = this._renderSettingsModal('Back');
    } else if (this._activeModal === 'levels') {
      modalHtml = this._renderLevelSelectModal(worldName, worldLevels, levelNumber);
    } else if (this._activeModal === 'pause') {
      modalHtml = `
        <div class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="pause-title">
          <div class="modal-card">
            <p class="story-chapter">${isDaily ? 'Daily Challenge' : worldName}</p>
            <h2 id="pause-title" class="modal-title">Paused</h2>
            <p class="modal-caption">${isDaily ? levelName : `Stage ${levelNumber} · ${levelName}`}</p>
            <div class="modal-actions">
              <button type="button" class="btn-primary" data-action="resume">Resume</button>
              ${!isDaily ? '<button type="button" class="btn-secondary" data-action="open-levels">Select Stage</button>' : ''}
              <button type="button" class="btn-secondary" data-action="replay">Restart Stage</button>
              <button type="button" class="btn-secondary" data-action="world-map">World Map</button>
              <button type="button" class="btn-secondary" data-action="open-settings">Settings</button>
              <button type="button" class="btn-secondary" data-action="menu">Main Menu</button>
            </div>
          </div>
        </div>
      `;
    }

    const objStripHtml =
      Array.isArray(objectives) && objectives.length > 0
        ? `<div class="hud-objectives" data-role="objectives" aria-label="Level objectives">${objectives
            .map(renderObjectiveChipHtml)
            .join('')}</div>`
        : '';

    this._root.innerHTML = `
      <section class="hud-layer" aria-label="Game status and controls">
        <div class="hud-bar">
          <div class="hud-top-row">
            <div class="hud-group">
              <div class="hud-stat">
                <span class="hud-kicker">${isDaily ? 'Daily' : 'Lvl'}</span>
                <span class="hud-value">${isDaily ? '★' : levelNumber}</span>
              </div>
              <div class="hud-stat">
                <span class="hud-kicker">Moves</span>
                <span class="hud-value ${moves <= 5 ? 'is-urgent' : ''}" data-stat="moves">${moves}</span>
              </div>
              ${timerHtml}
              <div class="hud-stat hud-score-stat">
                <span class="hud-kicker">Score</span>
                <span class="hud-value" data-stat="score">${score}/${targetScore}</span>
                <div class="hud-score-bar"><div class="hud-score-fill" data-role="score-fill" style="width:${scorePct}%"></div></div>
              </div>
            </div>

            <div class="hud-controls">
              <button type="button" class="icon-btn" tabindex="-1" data-action="hint" aria-label="Highlight valid move" title="Show hint (H)">${ICONS.hint}</button>
              <button type="button" class="icon-btn" tabindex="-1" data-action="new-board" aria-label="Restart stage" title="Restart stage (R)">${ICONS.restart}</button>
              <button type="button" class="icon-btn" tabindex="-1" data-action="mute" aria-label="${settings.sound ? 'Mute sound effects' : 'Unmute sound effects'}" title="Toggle sound (M)">${settings.sound ? ICONS.soundOn : ICONS.soundOff}</button>
              <button type="button" class="icon-btn" tabindex="-1" data-action="pause" aria-label="Pause game" title="Pause (Esc)">${ICONS.pause}</button>
            </div>
          </div>
          ${objStripHtml}
        </div>

        <div class="hud-bottom-stack">
          <div class="hud-banner" data-role="hud-banner" role="status" aria-live="polite">
            <div class="hud-stage-line" data-role="hud-stage">${bannerStageText}</div>
            <div class="hud-caption-line" data-role="hud-caption">${bannerCaptionText}</div>
          </div>
          <nav class="booster-dock" aria-label="Boosters">
            ${boosterHtml}
          </nav>
        </div>

        ${modalHtml}
      </section>
    `;

    this._root.querySelector('[data-action="hint"]')?.addEventListener('click', (e) => {
      e.currentTarget.blur();
      this._handlers.onHint?.();
    });
    this._root.querySelector('[data-action="new-board"]')?.addEventListener('click', (e) => {
      e.currentTarget.blur();
      this._handlers.onNewBoard?.();
    });
    this._root.querySelector('[data-action="mute"]')?.addEventListener('click', (e) => {
      e.currentTarget.blur();
      this._toggleSetting('sound');
    });
    this._root.querySelector('[data-action="pause"]')?.addEventListener('click', (e) => {
      e.currentTarget.blur();
      this._audioManager.playUiTap();
      this._handlers.onPause?.();
    });
    this._root.querySelector('[data-action="resume"]')?.addEventListener('click', () => {
      this._audioManager.playUiTap();
      this._handlers.onResume?.();
    });
    this._root.querySelector('[data-action="open-levels"]')?.addEventListener('click', () => {
      this._audioManager.playUiTap();
      this._setModal('levels');
    });
    this._root.querySelector('[data-action="next-level"]')?.addEventListener('click', (e) => {
      e.currentTarget.blur();
      this._handlers.onNextLevel?.();
    });
    this._root.querySelector('[data-action="rescue-moves"]')?.addEventListener('click', () => {
      this._handlers.onUseExtraMovesRescue?.();
    });
    this._root.querySelector('[data-action="open-settings"]')?.addEventListener('click', () => {
      this._audioManager.playUiTap();
      this._setModal('settings');
    });
    this._root.querySelector('[data-action="replay"]')?.addEventListener('click', (e) => {
      e.currentTarget.blur();
      this._handlers.onNewBoard?.();
    });
    this._root.querySelector('[data-action="world-map"]')?.addEventListener('click', () => {
      this._handlers.onOpenMap?.();
    });
    this._root.querySelector('[data-action="menu"]')?.addEventListener('click', () => {
      this._handlers.onReturnMenu?.();
    });
    this._root.querySelectorAll('[data-booster]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.currentTarget.blur();
        this._handlers.onBoosterClick?.(btn.dataset.booster);
      });
    });

    this._bindSharedModalControls();
  }

  _bindSharedModalControls() {
    this._root.querySelectorAll('[data-setting]').forEach((button) => {
      button.addEventListener('click', () => {
        this._toggleSetting(button.dataset.setting);
      });
    });

    this._root.querySelectorAll('[data-volume]').forEach((input) => {
      const key = input.dataset.volume;
      const readout = this._root.querySelector(`[data-volume-val="${key}"]`);
      input.addEventListener('input', () => {
        const pct = Number(input.value);
        const normalized = Math.max(0, Math.min(1, pct / 100));
        if (readout) readout.textContent = `${Math.round(normalized * 100)}%`;
        if (key === 'soundVolume') {
          this._audioManager.setSoundVolume(normalized);
        } else if (key === 'musicVolume') {
          this._audioManager.setMusicVolume(normalized);
        }
        this._handlers.onSettingChange?.(key, normalized);
      });
      input.addEventListener('change', () => {
        if (key === 'soundVolume') {
          this._audioManager.playSelect();
        }
      });
    });

    this._root.querySelector('[data-action="export-save"]')?.addEventListener('click', () => {
      this._audioManager.playUiTap();
      try {
        const payload = this._saveManager.exportBackup();
        const blob = new Blob([payload], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `kola-nut-crush-save-v${this._saveManager.data.version}.json`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        this.showRewardToast('Save backup downloaded.');
      } catch {
        this.showRewardToast('Could not export save on this browser.');
      }
    });

    const importInput = this._root.querySelector('[data-role="import-save-input"]');
    this._root.querySelector('[data-action="import-save"]')?.addEventListener('click', () => {
      this._audioManager.playUiTap();
      importInput?.click();
    });
    importInput?.addEventListener('change', async () => {
      const file = importInput.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const result = this._saveManager.importBackup(text);
        if (!result.ok) {
          this.showRewardToast(result.error || 'Invalid save backup.');
          return;
        }
        this._audioManager.playRewardChime();
        this._syncWalletCounters();
        this._rerenderActive();
        this.showRewardToast(
          `Restored: ${result.summary.completedCount} stages · ${result.summary.stars} stars`
        );
      } catch {
        this.showRewardToast('Could not read backup file.');
      } finally {
        importInput.value = '';
      }
    });

    this._root.querySelector('[data-action="reset-progress"]')?.addEventListener('click', () => {
      if (!this._confirmReset) {
        this._audioManager.playUiTap();
        this._confirmReset = true;
        this._rerenderActive();
      } else {
        this._confirmReset = false;
        this._audioManager.playTransition();
        this._handlers.onResetProgress?.();
        this._setModal(null);
      }
    });

    this._root.querySelector('[data-action="close-modal"]')?.addEventListener('click', () => {
      this._audioManager.playUiTap();
      this._setModal(this._activeView === 'hud' && this._activeModal === 'settings' ? 'pause' : null);
    });

    this._root.querySelectorAll('[data-rewards-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._audioManager.playUiTab();
        this._rewardsTab = btn.dataset.rewardsTab;
        this._rerenderActive();
      });
    });

    this._root.querySelectorAll('[data-select-level]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const lvl = Number(btn.dataset.selectLevel);
        this._audioManager.playUiTap();
        this._activeModal = null;
        this._handlers.onModalToggle?.(false);
        if (this._activeView === 'map') {
          this._handlers.onPlayLevel?.(lvl);
        } else {
          this._handlers.onSelectLevel?.(lvl);
        }
      });
    });

    this._root.querySelectorAll('[data-claim-ach]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const result = this._handlers.onClaimAchievement?.(btn.dataset.claimAch);
        if (result?.ok) {
          this._audioManager.playRewardChime();
          this._syncWalletCounters();
          this._rerenderActive();
          this.showRewardToast(
            `Award claimed: +${result.rewardCoins} cowries${result.rewardFragments ? ` · +${result.rewardFragments} kola frags` : ''}`
          );
        }
      });
    });

    this._root.querySelectorAll('[data-claim-weekly]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const result = this._handlers.onClaimWeeklyTier?.(Number(btn.dataset.claimWeekly));
        if (result?.ok) {
          this._audioManager.playRewardChime();
          this._syncWalletCounters();
          this._rerenderActive();
          this.showRewardToast(
            `${result.tier.label} claimed: +${result.coinsEarned} cowries · +${result.fragmentsEarned} kola frags`
          );
        }
      });
    });

    this._root.querySelectorAll('[data-claim-milestone]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [wId, thr] = btn.dataset.claimMilestone.split(':').map(Number);
        const result = this._handlers.onClaimWorldMilestone?.(wId, thr);
        if (result?.ok) {
          this._audioManager.playWorldRestore();
          this._syncWalletCounters();
          this._rerenderActive();
          this.showRewardToast(
            `${result.milestone.label}: +${result.coinsEarned} cowries · +${result.fragmentsEarned} kola frags`
          );
        }
      });
    });

    this._root.querySelectorAll('[data-unlock-cosmetic]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const result = this._handlers.onUnlockCosmetic?.(btn.dataset.unlockCosmetic);
        if (result?.ok) {
          this._audioManager.playWorldUnlock();
          this._syncWalletCounters();
          this._rerenderActive();
          this.showRewardToast(`Unlocked & equipped ${result.item.name}`);
        }
      });
    });

    this._root.querySelectorAll('[data-equip-cosmetic]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const result = this._handlers.onEquipCosmetic?.(btn.dataset.equipCosmetic);
        if (result?.ok) {
          this._audioManager.playUiTap();
          this._syncWalletCounters();
          this._rerenderActive();
          this.showRewardToast(`Equipped ${result.item.name}`);
        }
      });
    });

    this._root.querySelectorAll('[data-unlock-decor]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const result = this._handlers.onUnlockDecor?.(btn.dataset.unlockDecor);
        if (result?.ok) {
          this._audioManager.playWorldUnlock();
          this._syncWalletCounters();
          this._rerenderActive();
          this.showRewardToast(`Added ${result.item.name} to your market shelf`);
        }
      });
    });

    this._root.querySelectorAll('[data-toggle-decor]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const result = this._handlers.onToggleDecor?.(btn.dataset.toggleDecor);
        if (result?.ok) {
          this._audioManager.playUiTap();
          this._syncWalletCounters();
          this._rerenderActive();
        }
      });
    });

    this._root.querySelector('[data-action="play-daily"]')?.addEventListener('click', () => {
      this._audioManager.playTransition();
      this._activeModal = null;
      this._handlers.onModalToggle?.(false);
      this._handlers.onPlayDaily?.();
    });
  }
}
