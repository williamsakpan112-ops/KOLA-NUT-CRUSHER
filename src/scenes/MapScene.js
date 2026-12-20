/**
 * Kola Nut Crush — MapScene (World Selection & Feast Restoration Map)
 * Displays each of the 5 Nigerian destinations with unique artwork, warm
 * restoration lighting & glows, drifting ambient dust motes, a winding golden
 * path, stage markers, gold kola-leaf star pips, and interactive unlocks.
 */

import Phaser from 'phaser';
import { ASSET_KEYS, GAME_CONFIG, SCENE_KEYS } from '../data/config.js';
import { getLevelsForWorld } from '../data/levels.js';
import { WORLDS, getWorldById } from '../data/worlds.js';
import { getEffectsBudget } from '../systems/PerformanceProfile.js';
import { ensureWorldPortraitLoaded } from '../systems/WorldAssetLoader.js';

function readWorldParamFromUrl() {
  if (typeof window === 'undefined') return null;
  const raw = new URLSearchParams(window.location.search).get('world');
  const parsed = raw ? Number(raw) : NaN;
  if (Number.isInteger(parsed) && parsed >= 1 && parsed <= WORLDS.length) {
    return parsed;
  }
  return null;
}

function drawPolygonPath(graphics, cx, cy, points) {
  graphics.beginPath();
  graphics.moveTo(cx + points[0].x, cy + points[0].y);
  for (let i = 1; i < points.length; i += 1) {
    graphics.lineTo(cx + points[i].x, cy + points[i].y);
  }
  graphics.closePath();
}

function drawMarkerShape(graphics, shape, cx, cy, r) {
  if (shape === 'diamond') {
    drawPolygonPath(graphics, cx, cy, [
      { x: 0, y: -r * 1.12 },
      { x: r * 0.88, y: 0 },
      { x: 0, y: r * 1.12 },
      { x: -r * 0.88, y: 0 },
    ]);
    return;
  }
  if (shape === 'octagon') {
    const pts = [];
    for (let i = 0; i < 8; i += 1) {
      const a = (Math.PI * 2 * i) / 8 + Math.PI / 8;
      pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
    }
    drawPolygonPath(graphics, cx, cy, pts);
    return;
  }
  if (shape === 'star') {
    const pts = [];
    for (let i = 0; i < 10; i += 1) {
      const rad = i % 2 === 0 ? r * 1.14 : r * 0.56;
      const a = (Math.PI * 2 * i) / 10 - Math.PI / 2;
      pts.push({ x: Math.cos(a) * rad, y: Math.sin(a) * rad });
    }
    drawPolygonPath(graphics, cx, cy, pts);
    return;
  }
  if (shape === 'leaf') {
    drawPolygonPath(graphics, cx, cy, [
      { x: 0, y: -r * 1.15 },
      { x: r * 0.82, y: -r * 0.12 },
      { x: r * 0.58, y: r * 0.72 },
      { x: 0, y: r * 0.98 },
      { x: -r * 0.58, y: r * 0.72 },
      { x: -r * 0.82, y: -r * 0.12 },
    ]);
    return;
  }
  // 'circle' (pearl dome)
  graphics.beginPath();
  graphics.arc(cx, cy, r * 0.94, 0, Math.PI * 2);
}

function drawSmallStar(graphics, cx, cy, outerR, filled, colorHex) {
  const innerR = outerR * 0.48;
  graphics.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const rad = i % 2 === 0 ? outerR : innerR;
    const a = (Math.PI * 2 * i) / 10 - Math.PI / 2;
    const px = cx + Math.cos(a) * rad;
    const py = cy + Math.sin(a) * rad;
    if (i === 0) graphics.moveTo(px, py);
    else graphics.lineTo(px, py);
  }
  graphics.closePath();
  if (filled) {
    graphics.fillStyle(colorHex, 1);
    graphics.fillPath();
  } else {
    graphics.fillStyle(0x2e180c, 0.78);
    graphics.fillPath();
    graphics.lineStyle(1.3, 0xf5d6a7, 0.55);
    graphics.strokePath();
  }
}

function drawPadlock(graphics, cx, cy, color = 0xd6e2dc) {
  graphics.lineStyle(2.4, color, 0.92);
  graphics.beginPath();
  graphics.arc(cx, cy - 3.5, 5.5, Math.PI, 0, false);
  graphics.strokePath();
  graphics.fillStyle(color, 0.92);
  graphics.fillRoundedRect(cx - 7.5, cy - 2.5, 15, 12, 3);
}

function hexStringToInt(hex) {
  return Number.parseInt(hex.replace('#', ''), 16);
}

export class MapScene extends Phaser.Scene {
  constructor() {
    super({ key: SCENE_KEYS.MAP });
    this._worldId = 1;
    this._bgImage = null;
    this._particles = [];
    this._pulseNodes = [];
    this._transitioning = false;
    this._reducedMotion = false;
    this._onKeyDown = null;
    this._storyOpen = false;
  }

  init(data) {
    if (data && Number.isInteger(data.worldId)) {
      this._pendingWorldId = data.worldId;
    } else {
      this._pendingWorldId = null;
    }
  }

  create() {
    this._transitioning = false;
    this._storyOpen = false;

    const saveManager = this.registry.get('saveManager');
    this._reducedMotion = Boolean(saveManager?.getSettings().reducedMotion);

    const urlWorld = readWorldParamFromUrl();
    const savedWorld = saveManager?.data?.currentWorld ?? 1;
    const candidate = this._pendingWorldId ?? urlWorld ?? savedWorld;
    this._pendingWorldId = null;
    this._worldId = Math.max(1, Math.min(WORLDS.length, candidate));

    this.registry.get('audioManager')?.setMusicDucked(false);
    this._renderWorld(this._worldId);
    this._bindKeyboard();

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (typeof window !== 'undefined' && this._onKeyDown) {
        window.removeEventListener('keydown', this._onKeyDown);
        this._onKeyDown = null;
      }
      this.tweens.killAll();
      this.time.removeAllEvents();
      this._particles = [];
      this._pulseNodes = [];
      this._bgImage = null;
    });

    this.cameras.main.fadeIn(GAME_CONFIG.animation.sceneFadeMs, 36, 18, 8);
  }

  _bindKeyboard() {
    if (typeof window === 'undefined') return;
    if (this._onKeyDown) {
      window.removeEventListener('keydown', this._onKeyDown);
    }
    this._onKeyDown = (event) => {
      if (this._transitioning || this._storyOpen) return;
      if (event.target?.tagName === 'BUTTON') return;

      const overlay = this.registry.get('overlayManager');
      if (overlay?.hasOpenModal?.()) return;

      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        this.shiftWorld(-1);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        this.shiftWorld(1);
      } else if (event.key === 'Escape') {
        event.preventDefault();
        this.returnToMenu();
      } else if (event.key === 'Enter') {
        const pm = this.registry.get('progressionManager');
        const progress = pm?.getWorldProgress(this._worldId);
        if (progress?.unlocked) {
          event.preventDefault();
          this.launchLevel(progress.nextLevelNumber);
        }
      }
    };
    window.addEventListener('keydown', this._onKeyDown);
  }

  shiftWorld(delta) {
    const nextId = ((this._worldId - 1 + delta + WORLDS.length) % WORLDS.length) + 1;
    this.selectWorld(nextId);
  }

  selectWorld(worldId) {
    if (this._transitioning) return;
    const clamped = Math.max(1, Math.min(WORLDS.length, worldId));
    if (clamped === this._worldId) return;
    this._worldId = clamped;
    this.registry.get('audioManager')?.playUiTap();
    this._renderWorld(this._worldId);
  }

  launchLevel(levelNumber) {
    if (this._transitioning) return;
    const pm = this.registry.get('progressionManager');
    if (pm && !pm.isLevelUnlocked(levelNumber)) {
      this.registry.get('audioManager')?.playInvalidSwap();
      return;
    }

    this._transitioning = true;
    const audioManager = this.registry.get('audioManager');
    audioManager?.playTransition();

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

    this.cameras.main.fadeOut(GAME_CONFIG.animation.sceneFadeMs, 36, 18, 8);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start(SCENE_KEYS.GAME, { dailyChallenge: true });
    });
  }

  returnToMenu() {
    if (this._transitioning) return;
    this._transitioning = true;
    this.registry.get('audioManager')?.playUiTap();
    this.registry.get('overlayManager')?.hideAll();

    this.cameras.main.fadeOut(GAME_CONFIG.animation.sceneFadeMs, 36, 18, 8);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start(SCENE_KEYS.MENU);
    });
  }

  _handleSettingChange(key) {
    const saveManager = this.registry.get('saveManager');
    const audioManager = this.registry.get('audioManager');
    if (key === 'reducedMotion' || key === 'performanceMode') {
      this._reducedMotion = Boolean(saveManager?.getSettings().reducedMotion);
      this._renderWorld(this._worldId, true);
    } else if (key === 'music') {
      audioManager?.syncMusicSetting();
    }
  }

  _renderWorld(worldId, preserveModal = false) {
    this.tweens.killAll();
    this.time.removeAllEvents();
    this.children.removeAll(true);
    this._particles = [];
    this._pulseNodes = [];
    this._bgImage = null;

    const { width, height } = this.scale;
    const world = getWorldById(worldId);
    const pm = this.registry.get('progressionManager');
    const saveManager = this.registry.get('saveManager');
    const audioManager = this.registry.get('audioManager');

    const worldProgress = pm.getWorldProgress(worldId);
    const allWorldsProgress = pm.getAllWorldsProgress();
    const worldLevels = getLevelsForWorld(worldId).map((lvl) => ({
      ...lvl,
      status: pm.getLevelStatus(lvl.levelNumber),
    }));

    // Start kingdom-specific ambient music identity
    audioManager?.startWorldMusic(world.key);

    // 1. Background portrait artwork (lazy-loaded for Worlds 2-5 with instant gradient fallback)
    if (this.textures.exists(world.backgroundKey)) {
      const bg = this.add.image(width / 2, height / 2, world.backgroundKey);
      const coverScale = Math.max(width / bg.width, height / bg.height);
      bg.setScale(coverScale * 1.03);
      this._bgImage = bg;
    } else {
      const fallback = this.add.graphics();
      const baseColor = hexStringToInt(world.palette.primary);
      const panelColor = hexStringToInt(world.palette.panel);
      fallback.fillGradientStyle(baseColor, baseColor, panelColor, panelColor, 1);
      fallback.fillRect(0, 0, width, height);

      const expectedWorldId = worldId;
      ensureWorldPortraitLoaded(this, world.backgroundKey, () => {
        if (this._worldId !== expectedWorldId || !this.scene?.isActive()) return;
        const bg = this.add.image(width / 2, height / 2, world.backgroundKey);
        const coverScale = Math.max(width / bg.width, height / bg.height);
        bg.setScale(coverScale * 1.03);
        this.children.sendToBack(bg);
        fallback.destroy();
        this._bgImage = bg;
      });
    }

    // 2. Visible Environmental Restoration Veil
    // Dormant kingdoms feel misted and dimmed (0.44 alpha at 0%). Clearing stages
    // lifts the veil completely so the full kingdom artwork radiates vitality at 100%.
    const restorationRatio = worldProgress.restorationPercent / 100;
    const veilAlpha = worldProgress.unlocked
      ? 0.44 * (1 - restorationRatio)
      : 0.52;
    if (veilAlpha > 0.01) {
      const veil = this.add.graphics();
      veil.fillStyle(world.palette.dimTint, veilAlpha);
      veil.fillRect(0, 0, width, height);
    }

    // Top and bottom warm sunset readability scrims
    const scrim = this.add.graphics();
    scrim.fillGradientStyle(0x2c1408, 0x2c1408, 0x2c1408, 0x2c1408, 0.72, 0.72, 0, 0);
    scrim.fillRect(0, 0, width, 195);
    scrim.fillGradientStyle(0x241208, 0x241208, 0x241208, 0x241208, 0, 0, 0.86, 0.86);
    scrim.fillRect(0, height - 295, width, 295);

    // 3. Restoration aura blooms (visible environmental awakening as stages clear)
    if (worldProgress.unlocked && restorationRatio > 0) {
      const auraSpots = [
        { x: width * 0.5, y: height * 0.44, scale: 3.1 + restorationRatio * 1.4, alpha: 0.14 + restorationRatio * 0.14 },
        { x: width * 0.28, y: height * 0.36, scale: 2.0 + restorationRatio * 0.9, alpha: 0.1 + restorationRatio * 0.12 },
        { x: width * 0.74, y: height * 0.56, scale: 2.2 + restorationRatio * 0.9, alpha: 0.1 + restorationRatio * 0.12 },
      ];
      for (const spot of auraSpots) {
        const bloom = this.add.image(spot.x, spot.y, ASSET_KEYS.PARTICLE_GLOW);
        bloom.setTint(world.palette.glowHex);
        bloom.setScale(spot.scale);
        bloom.setAlpha(spot.alpha);
        bloom.setBlendMode(Phaser.BlendModes.ADD);
      }

      // World restoration awakening wave
      if (!this._reducedMotion) {
        const wave = this.add.graphics().setDepth(2.5);
        wave.setPosition(width * 0.5, height * 0.45);
        const state = { t: 0 };
        const maxR = Math.round(width * 0.62);
        this.tweens.add({
          targets: state,
          t: 1,
          duration: 920,
          ease: 'Cubic.easeOut',
          onUpdate: () => {
            const p = state.t;
            wave.clear();
            wave.lineStyle(Math.max(1.5, 5 * (1 - p)), world.palette.glowHex, (1 - p) * 0.48);
            wave.strokeCircle(0, 0, 26 + p * maxR);
          },
          onComplete: () => wave.destroy(),
        });
      }
    }

    // 4. World-specific drifting ambient particles
    this._spawnAmbientParticles(world, restorationRatio);

    // 5. Winding Crystal Path connecting the 4 stage markers
    const points = world.nodePositions.map((p) => ({
      x: Math.round(p.x * width),
      y: Math.round(p.y * height),
    }));
    this._drawWindingPath(points, worldLevels, world);

    // 6. Unique World-Shaped Stage Markers
    this._drawStageMarkers(points, worldLevels, world, worldProgress.unlocked);

    // 7. Update DOM test & accessibility hooks
    if (typeof document !== 'undefined') {
      document.body.dataset.scene = SCENE_KEYS.MAP;
      document.body.dataset.state = 'map';
      document.body.dataset.worldId = String(world.id);
      document.body.dataset.worldKey = world.key;
      document.body.dataset.worldUnlocked = String(worldProgress.unlocked);
      document.body.dataset.restorationPercent = String(worldProgress.restorationPercent);
      document.body.dataset.restorationLabel = worldProgress.restorationLabel;
    }

    // 8. Sync accessible DOM overlay controls & bottom kingdom card
    const overlay = this.registry.get('overlayManager');
    const am = this.registry.get('achievementManager');
    const dcm = this.registry.get('dailyChallengeManager');
    const rm = this.registry.get('rewardManager');
    const wm = this.registry.get('weeklyEventManager');
    const claimableCount =
      (am?.getClaimableCount() ?? 0) +
      (wm?.getCurrentEvent()?.claimableCount ?? 0) +
      (rm?.getClaimableWorldMilestoneCount() ?? 0);

    if (overlay) {
      overlay.showWorldMap({
        preserveModal,
        worldProgress,
        allWorldsProgress,
        worldLevels,
        totalStars: saveManager?.data?.stars ?? 0,
        totalCoins: saveManager?.data?.coins ?? 0,
        totalFragments: saveManager?.data?.fragments ?? 0,
        equippedCosmetic: rm?.getEquippedCosmetic() ?? null,
        claimableCount,
        dailyCompleted: Boolean(dcm?.getChallenge()?.completedToday),
        onPrevWorld: () => this.shiftWorld(-1),
        onNextWorld: () => this.shiftWorld(1),
        onSelectWorld: (id) => this.selectWorld(id),
        onPlayLevel: (levelNum) => this.launchLevel(levelNum),
        onPlayDaily: () => this.launchDailyChallenge(),
        onGetAchievements: () => am?.getAll() ?? [],
        onClaimAchievement: (id) => am?.claimReward(id),
        onGetDailyChallenge: () => dcm?.getChallenge(),
        onGetWeeklyEvent: () => wm?.getCurrentEvent(),
        onClaimWeeklyTier: (tier) => wm?.claimTier(tier),
        onGetWorldMilestones: () => rm?.getWorldRestorationRewards() ?? [],
        onClaimWorldMilestone: (wId, threshold) => rm?.claimWorldMilestone(wId, threshold),
        onGetCosmetics: () => rm?.getCosmetics() ?? [],
        onUnlockCosmetic: (id) => rm?.unlockCosmetic(id),
        onEquipCosmetic: (id) => rm?.equipCosmetic(id),
        onGetDecor: () => rm?.getDecorItems() ?? [],
        onUnlockDecor: (id) => rm?.unlockDecor(id),
        onToggleDecor: (id) => rm?.toggleDecorDisplay(id),
        onResetProgress: () => {
          saveManager?.reset();
          this._worldId = 1;
          this._renderWorld(1);
        },
        onBackMenu: () => this.returnToMenu(),
        onModalToggle: (isOpen) => {
          this._storyOpen = isOpen;
        },
        onSettingChange: (key) => this._handleSettingChange(key),
      });
    }
  }

  _drawWindingPath(points, worldLevels, world) {
    const gfx = this.add.graphics();
    const borderHex = hexStringToInt(world.palette.border);

    for (let i = 0; i < points.length - 1; i += 1) {
      const a = points[i];
      const b = points[i + 1];
      const lit = worldLevels[i]?.status?.completed;
      const midX = (a.x + b.x) / 2 + (i % 2 === 0 ? -22 : 22);
      const midY = (a.y + b.y) / 2 - 10;

      const curve = new Phaser.Curves.QuadraticBezier(
        new Phaser.Math.Vector2(a.x, a.y),
        new Phaser.Math.Vector2(midX, midY),
        new Phaser.Math.Vector2(b.x, b.y)
      );
      const samples = curve.getPoints(20);

      // Soft outer glow path when previous stage is completed
      if (lit) {
        gfx.lineStyle(11, world.palette.glowHex, 0.28);
        gfx.beginPath();
        gfx.moveTo(samples[0].x, samples[0].y);
        for (let s = 1; s < samples.length; s += 1) gfx.lineTo(samples[s].x, samples[s].y);
        gfx.strokePath();

        gfx.lineStyle(4, borderHex, 0.9);
        gfx.beginPath();
        gfx.moveTo(samples[0].x, samples[0].y);
        for (let s = 1; s < samples.length; s += 1) gfx.lineTo(samples[s].x, samples[s].y);
        gfx.strokePath();
      } else {
        // Unlit dotted earth/gold path with subtle warm shadow for crisp contrast
        for (let s = 1; s < samples.length - 1; s += 2) {
          gfx.fillStyle(0x241208, 0.58);
          gfx.fillCircle(samples[s].x, samples[s].y, 4.6);
          gfx.fillStyle(0xfff0cc, 0.82);
          gfx.fillCircle(samples[s].x, samples[s].y, 2.9);
        }
      }
    }
  }

  _drawStageMarkers(points, worldLevels, world, worldUnlocked) {
    const borderHex = hexStringToInt(world.palette.border);
    const panelHex = hexStringToInt(world.palette.panel);
    const accentHex = hexStringToInt(world.palette.accent);
    const nextUnfinishedIdx = worldLevels.findIndex((lvl) => !lvl.status.completed);

    for (let i = 0; i < points.length; i += 1) {
      const pt = points[i];
      const lvl = worldLevels[i];
      if (!lvl) continue;

      const { unlocked, completed, stars } = lvl.status;
      const isCurrent = worldUnlocked && unlocked && !completed && i === nextUnfinishedIdx;
      const radius = isCurrent ? 29 : 25;

      // Pulsing beacon halo behind current active stage
      if (isCurrent) {
        const halo = this.add.image(pt.x, pt.y, ASSET_KEYS.PARTICLE_GLOW);
        halo.setTint(world.palette.glowHex);
        halo.setScale(1.45);
        halo.setAlpha(0.65);
        halo.setBlendMode(Phaser.BlendModes.ADD);
        this._pulseNodes.push({ sprite: halo, baseScale: 1.45, phase: i * 1.1 });
      }

      const gfx = this.add.graphics();

      // Drop shadow for crisp separation from painted artwork
      drawMarkerShape(gfx, world.markerShape, pt.x, pt.y + 4, radius + 2);
      gfx.fillStyle(0x241208, 0.66);
      gfx.fillPath();

      // Marker body fill
      drawMarkerShape(gfx, world.markerShape, pt.x, pt.y, radius);
      if (completed) {
        gfx.fillStyle(accentHex, 0.96);
        gfx.fillPath();
        gfx.lineStyle(3.2, 0xffe07a, 1);
        gfx.strokePath();
      } else if (unlocked) {
        gfx.fillStyle(panelHex, 0.96);
        gfx.fillPath();
        gfx.lineStyle(3.4, borderHex, 1);
        gfx.strokePath();
      } else {
        gfx.fillStyle(0x3a2417, 0.92);
        gfx.fillPath();
        gfx.lineStyle(2.2, 0xb8966e, 0.72);
        gfx.strokePath();
      }

      // Inner facet highlight on unlocked/completed markers
      if (unlocked) {
        drawMarkerShape(gfx, world.markerShape, pt.x, pt.y - 2, radius * 0.68);
        gfx.fillStyle(0xffffff, completed ? 0.24 : 0.08);
        gfx.fillPath();
      }

      if (unlocked) {
        this.add
          .text(pt.x, pt.y, String(lvl.levelNumber), {
            fontFamily: '"Baloo 2", "Plus Jakarta Sans", system-ui, sans-serif',
            fontSize: isCurrent ? '22px' : '20px',
            fontStyle: 'bold',
            color: completed ? '#241208' : '#fffdf7',
          })
          .setOrigin(0.5);
      } else {
        drawPadlock(gfx, pt.x, pt.y + 1, 0xf5d6a7);
      }

      // 3-star rating pips beneath unlocked stages
      if (unlocked) {
        const starY = pt.y + radius + 11;
        for (let s = 0; s < 3; s += 1) {
          drawSmallStar(gfx, pt.x + (s - 1) * 14, starY, 6, s < stars, 0xf5b82e);
        }
      }

      // Subtle compact stage name pill tag right above the marker
      const namePlate = this.add.text(pt.x, pt.y - radius - 14, lvl.name, {
        fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
        fontSize: '10.5px',
        fontStyle: 'bold',
        color: unlocked ? '#fffdf7' : '#e6d3b5',
        stroke: '#241208',
        strokeThickness: 4,
      });
      namePlate.setOrigin(0.5);

      // Generous hit area for comfortable mobile touch & desktop hover
      const hitZone = this.add
        .zone(pt.x, pt.y, 70, 74)
        .setInteractive({ useHandCursor: unlocked });

      hitZone.on('pointerdown', () => {
        if (unlocked) {
          this.launchLevel(lvl.levelNumber);
        } else {
          this.registry.get('audioManager')?.playInvalidSwap();
        }
      });
      hitZone.on('pointerover', () => {
        if (unlocked) {
          namePlate.setScale(1.06);
        }
      });
      hitZone.on('pointerout', () => {
        namePlate.setScale(1);
      });
    }
  }

  _spawnAmbientParticles(world, restorationRatio) {
    const { width, height } = this.scale;
    const budget = getEffectsBudget(this.registry.get('saveManager')?.getSettings());
    const count = Math.round(budget.ambientMapBaseCount + restorationRatio * budget.ambientMapBonusCount);
    const particleType = world.ambientParticle;

    for (let i = 0; i < count; i += 1) {
      const x = Phaser.Math.Between(24, width - 24);
      const y = Phaser.Math.Between(110, height - 220);
      const sprite = this.add.image(x, y, ASSET_KEYS.PARTICLE_GLOW);
      sprite.setTint(world.palette.particleHex);
      sprite.setBlendMode(Phaser.BlendModes.ADD);

      const scale =
        particleType === 'bubbles'
          ? Phaser.Math.FloatBetween(0.24, 0.56)
          : particleType === 'snow'
          ? Phaser.Math.FloatBetween(0.2, 0.42)
          : Phaser.Math.FloatBetween(0.22, 0.58);
      sprite.setScale(scale);
      sprite.setAlpha(Phaser.Math.FloatBetween(0.18, 0.52 + restorationRatio * 0.25));

      this._particles.push({
        sprite,
        type: particleType,
        baseX: x,
        baseY: y,
        phase: Math.random() * Math.PI * 2,
        speed: Phaser.Math.FloatBetween(0.55, 1.35),
        driftX: Phaser.Math.FloatBetween(8, 22),
        driftY: Phaser.Math.FloatBetween(12, 28),
        vy:
          particleType === 'snow'
            ? Phaser.Math.FloatBetween(18, 42)
            : particleType === 'bubbles'
            ? Phaser.Math.FloatBetween(-36, -18)
            : 0,
      });
    }
  }

  update(time, delta) {
    const t = time * 0.001;
    const dt = delta * 0.001;
    const motionFactor = this._reducedMotion ? 0 : 1;
    const { width, height } = this.scale;

    if (this._bgImage && motionFactor > 0) {
      this._bgImage.x = width / 2 + Math.sin(t * 0.16) * 5;
      this._bgImage.y = height / 2 + Math.cos(t * 0.12) * 3.5;
    }

    for (const node of this._pulseNodes) {
      const pulse = Math.sin(t * 3.1 + node.phase) * 0.5 + 0.5;
      node.sprite.setScale(node.baseScale + pulse * 0.26 * motionFactor);
      node.sprite.setAlpha(0.38 + pulse * 0.36);
    }

    for (const p of this._particles) {
      const wave = t * p.speed + p.phase;
      if (p.type === 'snow' && motionFactor > 0) {
        p.sprite.y += p.vy * dt;
        p.sprite.x = p.baseX + Math.sin(wave * 0.85) * p.driftX;
        if (p.sprite.y > height - 120) {
          p.sprite.y = 80;
        }
      } else if (p.type === 'bubbles' && motionFactor > 0) {
        p.sprite.y += p.vy * dt;
        p.sprite.x = p.baseX + Math.sin(wave * 1.1) * p.driftX * 0.7;
        if (p.sprite.y < 90) {
          p.sprite.y = height - 180;
        }
      } else {
        p.sprite.x = p.baseX + Math.sin(wave * 0.7) * p.driftX * motionFactor;
        p.sprite.y = p.baseY + Math.cos(wave * 0.55) * p.driftY * motionFactor;
        p.sprite.alpha =
          p.type === 'stars'
            ? 0.2 + Math.pow(Math.sin(wave * 2.2) * 0.5 + 0.5, 2) * 0.65
            : 0.22 + (Math.sin(wave * 1.4) * 0.5 + 0.5) * 0.45;
      }
    }
  }
}
