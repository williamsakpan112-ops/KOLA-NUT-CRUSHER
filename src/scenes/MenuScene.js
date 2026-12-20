/**
 * Kola Nut Crush — MenuScene
 * Renders the bustling Lagos Market at sunset backdrop with warm golden
 * drifting dust motes, subtle parallax camera motion, and routes Continue
 * (active stage), Play (World Map), Daily Market Challenge, Keepsakes, and Settings.
 */

import Phaser from 'phaser';
import { ASSET_KEYS, GAME_CONFIG, SCENE_KEYS } from '../data/config.js';
import { getWorldForLevel } from '../data/worlds.js';
import { GAME_STATES, GameStateMachine } from '../systems/GameStateMachine.js';
import { getEffectsBudget } from '../systems/PerformanceProfile.js';

export class MenuScene extends Phaser.Scene {
  constructor() {
    super({ key: SCENE_KEYS.MENU });
    this._fireflies = [];
    this._transitioning = false;
    this._reducedMotion = false;
  }

  create() {
    this._transitioning = false;
    const saveManager = this.registry.get('saveManager');
    const pm = this.registry.get('progressionManager');
    const am = this.registry.get('achievementManager');
    const dcm = this.registry.get('dailyChallengeManager');
    this._reducedMotion = Boolean(saveManager?.getSettings().reducedMotion);

    const fsm = this.registry.get('fsm');
    if (fsm instanceof GameStateMachine) {
      if (fsm.is(GAME_STATES.PAUSED)) fsm.resume();
      if (!fsm.is(GAME_STATES.INITIALIZING)) fsm.transition(GAME_STATES.INITIALIZING);
    }

    if (typeof document !== 'undefined') {
      document.body.dataset.state = 'title';
      document.body.dataset.scene = SCENE_KEYS.MENU;
    }

    this._buildAtmosphere();
    this._spawnFireflies();
    const audio = this.registry.get('audioManager');
    audio?.setMusicDucked(false);
    audio?.startMenuMusic();
    this._showMenuOverlay(saveManager, pm, am, dcm);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.tweens.killAll();
      this.time.removeAllEvents();
      this._fireflies = [];
      this._bgImage = null;
    });

    this.cameras.main.fadeIn(GAME_CONFIG.animation.sceneFadeMs, 36, 18, 8);
  }

  _showMenuOverlay(saveManager, pm, am, dcm) {
    const overlay = this.registry.get('overlayManager');
    const rm = this.registry.get('rewardManager');
    const wm = this.registry.get('weeklyEventManager');
    if (!overlay) return;

    const currentWorldId = saveManager?.data?.currentWorld ?? 1;
    const continueLevel =
      pm?.getWorldProgress(currentWorldId)?.nextLevelNumber ??
      saveManager?.data?.currentLevel ??
      1;
    const continueWorld = getWorldForLevel(continueLevel);
    const dailyInfo = dcm?.getChallenge();
    const weeklyInfo = wm?.getCurrentEvent();
    const claimableCount =
      (am?.getClaimableCount() ?? 0) +
      (weeklyInfo?.claimableCount ?? 0) +
      (rm?.getClaimableWorldMilestoneCount() ?? 0);

    overlay.showMenu({
      continueLevel,
      continueWorldName: continueWorld.name,
      totalStars: saveManager?.data?.stars ?? 0,
      totalCoins: saveManager?.data?.coins ?? 0,
      totalFragments: saveManager?.data?.fragments ?? 0,
      equippedCosmetic: rm?.getEquippedCosmetic() ?? null,
      displayedDecor: rm?.getDisplayedDecor() ?? [],
      claimableCount,
      dailyCompleted: Boolean(dailyInfo?.completedToday),
      onContinue: () => this.continueGame(continueLevel),
      onPlay: () => this.openWorldMap(),
      onPlayDaily: () => this.launchDailyChallenge(),
      onGetAchievements: () => am?.getAll() ?? [],
      onClaimAchievement: (id) => am?.claimReward(id),
      onGetDailyChallenge: () => dcm?.getChallenge(),
      onGetWeeklyEvent: () => wm?.getCurrentEvent(),
      onClaimWeeklyTier: (tier) => wm?.claimTier(tier),
      onGetWorldMilestones: () => rm?.getWorldRestorationRewards() ?? [],
      onClaimWorldMilestone: (worldId, threshold) => rm?.claimWorldMilestone(worldId, threshold),
      onGetCosmetics: () => rm?.getCosmetics() ?? [],
      onUnlockCosmetic: (id) => rm?.unlockCosmetic(id),
      onEquipCosmetic: (id) => rm?.equipCosmetic(id),
      onGetDecor: () => rm?.getDecorItems() ?? [],
      onUnlockDecor: (id) => rm?.unlockDecor(id),
      onToggleDecor: (id) => rm?.toggleDecorDisplay(id),
      onResetProgress: () => {
        saveManager?.reset();
        this._showMenuOverlay(saveManager, pm, am, dcm);
      },
      onToggleSetting: (key) => this._handleSettingChange(key),
    });
  }

  continueGame(levelNumber) {
    if (this._transitioning) return;
    this._transitioning = true;
    this.registry.get('audioManager')?.playTransition();
    this.registry.get('overlayManager')?.hideAll();

    if (typeof document !== 'undefined') {
      document.body.dataset.state = 'playing';
      document.body.dataset.level = String(levelNumber);
    }

    this.cameras.main.fadeOut(GAME_CONFIG.animation.sceneFadeMs, 36, 18, 8);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start(SCENE_KEYS.GAME, { levelNumber });
    });
  }

  launchDailyChallenge() {
    if (this._transitioning) return;
    this._transitioning = true;
    this.registry.get('audioManager')?.playTransition();
    this.registry.get('overlayManager')?.hideAll();

    if (typeof document !== 'undefined') {
      document.body.dataset.state = 'playing';
      document.body.dataset.level = 'daily';
    }

    this.cameras.main.fadeOut(GAME_CONFIG.animation.sceneFadeMs, 36, 18, 8);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start(SCENE_KEYS.GAME, { dailyChallenge: true });
    });
  }

  openWorldMap() {
    if (this._transitioning) return;
    this._transitioning = true;
    this.registry.get('audioManager')?.playTransition();
    this.registry.get('overlayManager')?.hideAll();

    if (typeof document !== 'undefined') {
      document.body.dataset.state = 'map';
    }

    this.cameras.main.fadeOut(GAME_CONFIG.animation.sceneFadeMs, 36, 18, 8);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start(SCENE_KEYS.MAP);
    });
  }

  _handleSettingChange(key) {
    if (key === 'reducedMotion' || key === 'performanceMode') {
      const saveManager = this.registry.get('saveManager');
      this._reducedMotion = Boolean(saveManager?.getSettings().reducedMotion);
      for (const mote of this._fireflies) mote.sprite.destroy();
      this._spawnFireflies();
    } else if (key === 'music') {
      this.registry.get('audioManager')?.syncMusicSetting();
    }
  }

  _buildAtmosphere() {
    const { width, height } = this.scale;
    const bgKey = this.textures.exists(ASSET_KEYS.MENU_BACKDROP)
      ? ASSET_KEYS.MENU_BACKDROP
      : this.textures.exists(ASSET_KEYS.VALLEY_PORTRAIT)
      ? ASSET_KEYS.VALLEY_PORTRAIT
      : null;

    if (bgKey) {
      const bg = this.add.image(width / 2, height / 2, bgKey);
      const coverScale = Math.max(width / bg.width, height / bg.height);
      bg.setScale(coverScale * 1.03);
      this._bgImage = bg;
    } else {
      const fallback = this.add.graphics();
      fallback.fillGradientStyle(0xf07124, 0xf5b82e, 0x3d2214, 0x241208, 1);
      fallback.fillRect(0, 0, width, height);
    }

    // Warm sunset scrims for bold title & button legibility
    const scrim = this.add.graphics();
    scrim.fillGradientStyle(0x2e1508, 0x2e1508, 0x2e1508, 0x2e1508, 0.68, 0.68, 0, 0);
    scrim.fillRect(0, 0, width, 310);
    scrim.fillGradientStyle(0x241208, 0x241208, 0x241208, 0x241208, 0, 0, 0.86, 0.86);
    scrim.fillRect(0, height - 350, width, 350);
  }

  _spawnFireflies() {
    const { width, height } = this.scale;
    const budget = getEffectsBudget(this.registry.get('saveManager')?.getSettings());
    this._fireflies = [];

    for (let i = 0; i < budget.ambientMenuCount; i += 1) {
      const x = Phaser.Math.Between(36, width - 36);
      const y = Phaser.Math.Between(120, height - 110);
      const sprite = this.add.image(x, y, ASSET_KEYS.PARTICLE_GLOW);
      const scale = Phaser.Math.FloatBetween(0.28, 0.64);
      sprite.setScale(scale);
      sprite.setTint(i % 3 === 0 ? 0xffa64d : 0xffe07a);
      sprite.setAlpha(Phaser.Math.FloatBetween(0.22, 0.68));
      sprite.setBlendMode(Phaser.BlendModes.ADD);

      this._fireflies.push({
        sprite,
        baseX: x,
        baseY: y,
        phase: Math.random() * Math.PI * 2,
        speed: Phaser.Math.FloatBetween(0.55, 1.35),
        driftX: Phaser.Math.FloatBetween(10, 24),
        driftY: Phaser.Math.FloatBetween(14, 30),
      });
    }
  }

  update(time) {
    const t = time * 0.001;
    const motionFactor = this._reducedMotion ? 0 : 1;

    if (this._bgImage && motionFactor > 0) {
      this._bgImage.x = this.scale.width / 2 + Math.sin(t * 0.18) * 6;
      this._bgImage.y = this.scale.height / 2 + Math.cos(t * 0.14) * 4;
    }

    for (const mote of this._fireflies) {
      const wave = t * mote.speed + mote.phase;
      mote.sprite.x = mote.baseX + Math.sin(wave * 0.7) * mote.driftX * motionFactor;
      mote.sprite.y = mote.baseY + Math.cos(wave * 0.5) * mote.driftY * motionFactor;
      mote.sprite.alpha = 0.25 + (Math.sin(wave * 1.4) * 0.5 + 0.5) * 0.45;
    }
  }
}
