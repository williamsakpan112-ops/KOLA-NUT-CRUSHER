/**
 * Kola Nut Crush — GameScene
 * Orchestrates the full decoupled match-3 puzzle engine:
 *   - BoardManager + MatchDetector + SwapManager + GravityManager
 *   - ObstacleManager (clay pots, mud bricks, raffia ties, ash tiles, yam vines)
 *   - ObjectiveManager (collection, ash clearing, Mbe tortoise rescue, score, moves, timer)
 *   - Strict 13-state GameStateMachine preventing double input & conflicting tweens
 */

import Phaser from 'phaser';
import {
  ASSET_KEYS,
  CRYSTAL_TYPE_MAP,
  GAME_CONFIG,
  PALETTE,
  SCENE_KEYS,
} from '../data/config.js';
import { LEVELS, getLevelByNumber, getLevelsForWorld } from '../data/levels.js';
import { THEME_BOOSTERS, THEME_SPECIALS, getComboPhrase } from '../data/theme.js';
import { getWorldById } from '../data/worlds.js';
import { detectNewlyCompletedObjectives } from '../audio/audioProfiles.js';
import { Crystal } from '../entities/Crystal.js';
import { BoardManager } from '../systems/BoardManager.js';
import { GAME_STATES, GameStateMachine } from '../systems/GameStateMachine.js';
import { OBSTACLE_TYPES } from '../systems/ObstacleManager.js';
import { getEffectsBudget } from '../systems/PerformanceProfile.js';
import { ensureWorldPortraitLoaded } from '../systems/WorldAssetLoader.js';

function getInitialLevelNumber() {
  if (typeof window === 'undefined') return 1;
  const raw = new URLSearchParams(window.location.search).get('level');
  const parsed = raw ? Number(raw) : 1;
  if (Number.isInteger(parsed) && parsed >= 1 && parsed <= LEVELS.length) {
    return parsed;
  }
  return 1;
}

export class GameScene extends Phaser.Scene {
  constructor() {
    super({ key: SCENE_KEYS.GAME });
    this._levelNumber = 1;
    this._level = null;
    this._boardManager = null;
    this._crystalViews = new Map();
    this._underlaySprites = new Map();
    this._overlaySprites = new Map();
    this._layerBadges = new Map();
    this._boardMask = null;
    this._boardMaskShape = null;
    this._cellMetrics = null;
    this._exitMarkerGraphics = null;

    this._selectedPos = null;
    this._focusPos = { row: 0, col: 0 };
    this._hoveredPos = null;
    this._hintMove = null;
    this._dragState = null;

    this._selectionRing = null;
    this._focusRing = null;
    this._hintRing = null;
    this._captionText = null;
    this._subCaptionText = null;
    this._particlePool = [];
    this._shockwavePool = [];
    this._beamPool = [];
    this._floatingTextPool = [];
    this._effectsBudget = getEffectsBudget();

    this._transitioning = false;
    this._paused = false;
    this._busy = false;
    this._ended = false;
    this._lastResult = null;
    this._runEpoch = 0;
    this._reducedMotion = false;
    this._lastCascadeCount = 0;
    this._lastDisplayedSecond = null;
    this._isDaily = false;
    this._armedBooster = null;
    this._pendingDaily = false;
    this._fragmentsFromPlay = 0;
    this._announcedObjectives = new Set();
  }

  init(data) {
    this._pendingDaily = Boolean(data?.dailyChallenge);
    if (data && Number.isInteger(data.levelNumber)) {
      this._pendingLevelNumber = data.levelNumber;
    } else {
      this._pendingLevelNumber = null;
    }
  }

  create() {
    this._isDaily = this._pendingDaily;
    this._pendingDaily = false;
    this._levelNumber = this._pendingLevelNumber ?? getInitialLevelNumber();
    this._pendingLevelNumber = null;
    this._setupLevel(this._levelNumber, this._isDaily);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this._runEpoch += 1;
      this._cleanupInput();
      this._clearDynamicBoardObjects();
      this.tweens.killAll();
      this.time.removeAllEvents();
      this._boardManager = null;
      this._captionText = null;
      this._subCaptionText = null;
      this._selectionRing = null;
      this._focusRing = null;
      this._hintRing = null;
      this._exitMarkerGraphics = null;
    });
    this.cameras.main.fadeIn(GAME_CONFIG.animation.sceneFadeMs, 36, 18, 8);
  }

  _setupLevel(levelNumber, isDaily = false) {
    this._runEpoch += 1;
    this.tweens.killAll();
    this.time.removeAllEvents();
    this._clearDynamicBoardObjects();
    this._cleanupInput();

    this._transitioning = false;
    this._paused = false;
    this._busy = false;
    this._ended = false;
    this._lastResult = null;
    this._selectedPos = null;
    this._hoveredPos = null;
    this._hintMove = null;
    this._dragState = null;
    this._armedBooster = null;
    this._lastCascadeCount = 0;
    this._lastDisplayedSecond = null;
    this._isDaily = Boolean(isDaily);
    this._fragmentsFromPlay = 0;
    this._announcedObjectives = new Set();

    const saveManager = this.registry.get('saveManager');
    const pm = this.registry.get('progressionManager');
    const am = this.registry.get('achievementManager');
    const dcm = this.registry.get('dailyChallengeManager');

    if (this._isDaily && dcm) {
      this._level = dcm.getChallenge();
      this._levelNumber = 0;
    } else {
      this._levelNumber = Math.max(1, Math.min(LEVELS.length, levelNumber));
      this._level = getLevelByNumber(this._levelNumber);
    }

    this._world = getWorldById(this._level.worldId);
    const activeSettings = saveManager?.getSettings() ?? {};
    this._reducedMotion = Boolean(activeSettings.reducedMotion);
    this._effectsBudget = getEffectsBudget(activeSettings);
    const audioInit = this.registry.get('audioManager');
    audioInit?.setMusicDucked(false);
    audioInit?.startWorldMusic(this._world.key);

    const fsm = this.registry.get('fsm');
    if (fsm instanceof GameStateMachine) {
      if (!fsm.is(GAME_STATES.INITIALIZING)) {
        if (!fsm.canTransition(GAME_STATES.INITIALIZING)) {
          fsm.pause();
        }
        fsm.transition(GAME_STATES.INITIALIZING);
      }
    }

    this._boardManager = new BoardManager({
      rows: this._level.rows,
      cols: this._level.cols,
      crystalTypes: this._level.availableCrystalTypes,
      moves: this._level.moves,
      timerSeconds: this._level.timerSeconds ?? null,
      targetScore: this._level.targetScore,
      objectives: this._level.objectives,
      obstacles: this._level.obstacles,
      vineSpreadInterval: this._level.vineSpreadInterval ?? null,
      maxCascadeDepth: GAME_CONFIG.maxCascadeDepth,
      seed: this._level.seed,
    });
    this._boardManager.generate();

    // Clear previous static stage graphics when switching levels in-scene
    this.children.removeAll(true);

    this._buildStageBackground();
    this._buildBoardFrameAndGrid();
    this._buildParticlePool();
    this._renderAllObstaclesAndExitMarkers();
    this._renderAllCrystals(true);
    this._bindInput();

    if (fsm instanceof GameStateMachine && fsm.is(GAME_STATES.INITIALIZING)) {
      fsm.transition(GAME_STATES.IDLE);
    }

    const summary = this._boardManager.objectiveManager.getSummary();
    this._lastDisplayedSecond =
      summary.timeRemaining !== null ? Math.ceil(summary.timeRemaining) : null;

    this._syncDataset();
    if (typeof document !== 'undefined') {
      document.body.dataset.state = 'playing';
      document.body.dataset.scene = SCENE_KEYS.GAME;
      document.body.dataset.lastSwap = '';
      document.body.dataset.level = this._isDaily ? 'daily' : String(this._levelNumber);
    }

    const worldLevels = getLevelsForWorld(this._world.id).map((lvl) => ({
      ...lvl,
      status: pm
        ? pm.getLevelStatus(lvl.levelNumber)
        : { unlocked: true, completed: false, stars: 0, bestScore: 0 },
    }));

    const overlay = this.registry.get('overlayManager');
    if (overlay) {
      overlay.showHud({
        worldId: this._world.id,
        worldName: this._world.name,
        worldLevels,
        isDaily: this._isDaily,
        levelNumber: this._level.levelNumber,
        levelName: this._level.name,
        moves: this._boardManager.movesRemaining,
        score: this._boardManager.score,
        targetScore: this._boardManager.targetScore,
        timeRemaining: summary.timeRemaining,
        objectives: summary.objectives,
        boosters: saveManager?.data?.boosters ?? {},
        armedBooster: null,
        onPause: () => this.togglePause(),
        onResume: () => this.togglePause(false),
        onOpenMap: () => this.returnToMap(),
        onReturnMenu: () => this.returnToMenu(),
        onHint: () => this.showHint(),
        onNewBoard: () => this.regenerateBoard(),
        onSelectLevel: (lvl) => this.loadLevel(lvl),
        onNextLevel: () => this.loadLevel(this._levelNumber + 1),
        onBoosterClick: (boosterId) => this.handleBoosterClick(boosterId),
        onUseExtraMovesRescue: () => this.useExtraMovesRescue(),
        onGetAchievements: () => am?.getAll() ?? [],
        onClaimAchievement: (id) => am?.claimReward(id),
        onResetProgress: () => {
          saveManager?.reset();
          this.returnToMenu();
        },
        onSettingChange: (key) => this._handleSettingChange(key),
      });
    }

    if (this._level.tutorial?.message) {
      this._setCaption(this._level.tutorial.message);
    }
  }

  _clearDynamicBoardObjects() {
    for (const view of this._crystalViews.values()) view.destroy();
    this._crystalViews.clear();
    for (const s of this._underlaySprites.values()) s.destroy();
    this._underlaySprites.clear();
    for (const s of this._overlaySprites.values()) s.destroy();
    this._overlaySprites.clear();
    for (const b of this._layerBadges.values()) b.destroy();
    this._layerBadges.clear();

    if (this._boardMask) {
      this._boardMask.destroy();
      this._boardMask = null;
    }
    if (this._boardMaskShape) {
      this._boardMaskShape.destroy();
      this._boardMaskShape = null;
    }
    for (const p of this._particlePool) p.destroy();
    this._particlePool = [];
    for (const ring of this._shockwavePool) ring.gfx.destroy();
    this._shockwavePool = [];
    for (const beam of this._beamPool) beam.rect.destroy();
    this._beamPool = [];
    for (const entry of this._floatingTextPool) entry.text.destroy();
    this._floatingTextPool = [];
  }

  loadLevel(levelNumber) {
    if (this._transitioning) return;
    const target = Math.max(1, Math.min(LEVELS.length, levelNumber));
    this.registry.get('audioManager')?.playTransition();
    this._setupLevel(target);
  }

  update(_time, delta) {
    if (!this._boardManager || this._paused || this._ended || this._transitioning) return;
    if (this._boardManager.timerSeconds === null) return;

    const tick = this._boardManager.tickTimer(delta / 1000, this._paused || this._busy);
    const rounded = tick.timeRemaining !== null ? Math.ceil(tick.timeRemaining) : null;
    if (rounded !== this._lastDisplayedSecond) {
      this._lastDisplayedSecond = rounded;
      this.registry.get('overlayManager')?.updateHudStats({
        timeRemaining: tick.timeRemaining,
      });
      if (typeof document !== 'undefined') {
        document.body.dataset.timeRemaining = String(rounded ?? '');
      }
    }

    if (tick.status === 'defeat_time' && !this._busy) {
      this._finishGame('defeat_time');
    }
  }

  togglePause(forceState) {
    if (this._transitioning || this._ended) return;
    const nextPaused = typeof forceState === 'boolean' ? forceState : !this._paused;
    if (nextPaused === this._paused) return;

    this._paused = nextPaused;
    this._dragState = null;

    const fsm = this.registry.get('fsm');
    const overlay = this.registry.get('overlayManager');
    const audio = this.registry.get('audioManager');

    if (nextPaused) {
      if (fsm instanceof GameStateMachine) fsm.pause();
      audio?.setMusicDucked(true);
      if (typeof document !== 'undefined') document.body.dataset.state = 'paused';
      if (overlay) overlay.showPauseModal();
    } else {
      if (fsm instanceof GameStateMachine) fsm.resume();
      audio?.setMusicDucked(false);
      if (typeof document !== 'undefined') document.body.dataset.state = 'playing';
      if (overlay) overlay.hidePauseModal();
    }
    this._syncDataset();
  }

  returnToMap() {
    if (this._transitioning) return;
    this._transitioning = true;
    this._paused = false;
    this._busy = false;
    this._dragState = null;

    this.registry.get('audioManager')?.playUiTap();
    this.registry.get('overlayManager')?.hideAll();

    this.cameras.main.fadeOut(GAME_CONFIG.animation.sceneFadeMs, 36, 18, 8);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start(SCENE_KEYS.MAP, { worldId: this._world?.id ?? 1 });
    });
  }

  returnToMenu() {
    if (this._transitioning) return;
    this._transitioning = true;
    this._paused = false;
    this._busy = false;
    this._dragState = null;

    this.registry.get('audioManager')?.playUiTap();
    this.registry.get('overlayManager')?.hideAll();

    this.cameras.main.fadeOut(GAME_CONFIG.animation.sceneFadeMs, 36, 18, 8);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start(SCENE_KEYS.MENU);
    });
  }

  showHint() {
    if (this._paused || this._busy || this._transitioning || this._ended) return;
    this._clearSelection();
    this._clearHint();

    const hint = this._boardManager.getHintMove();
    if (!hint) {
      this._setCaption('No moves left — shuffling board');
      this._boardManager.shuffle();
      this._renderAllCrystals(true);
      this._renderAllObstaclesAndExitMarkers();
      this._updateSubCaption();
      this._syncDataset();
      return;
    }

    this._hintMove = hint;
    this._getCrystalViewAt(hint.a.row, hint.a.col)?.setHinted(true);
    this._getCrystalViewAt(hint.b.row, hint.b.col)?.setHinted(true);
    this._drawHintRings(hint.a, hint.b);

    const crystalName = CRYSTAL_TYPE_MAP[hint.crystalTypes[0]]?.name ?? 'feast tiles';
    this._setCaption(
      `Hint: swap (${hint.a.row + 1},${hint.a.col + 1}) with (${hint.b.row + 1},${hint.b.col + 1}) for ${crystalName}`
    );
    this.registry.get('audioManager')?.playSelect();
  }

  regenerateBoard() {
    if (this._transitioning) return;
    this._setupLevel(this._levelNumber, this._isDaily);
    this.registry.get('audioManager')?.playShuffle();
  }

  _consumeBooster(boosterId) {
    const saveManager = this.registry.get('saveManager');
    if (!saveManager?.data?.boosters) return false;
    const current = saveManager.data.boosters[boosterId] ?? 0;
    if (current <= 0) return false;
    saveManager.data.boosters[boosterId] = current - 1;
    saveManager.save();
    return true;
  }

  handleBoosterClick(boosterId) {
    if (this._paused || this._busy || this._transitioning || this._ended) return;
    const saveManager = this.registry.get('saveManager');
    const audio = this.registry.get('audioManager');
    const overlay = this.registry.get('overlayManager');
    const count = saveManager?.data?.boosters?.[boosterId] ?? 0;

    if (count <= 0 && this._armedBooster !== boosterId) {
      audio?.playInvalidSwap();
      this._setCaption('No charges left for this helper');
      return;
    }

    // Instant boosters
    if (boosterId === 'extraMove') {
      if (!this._consumeBooster('extraMove')) return;
      const updated = this._boardManager.addExtraMoves(5, 15);
      audio?.playWorldUnlock();
      this._setCaption('Welcome Kola! +5 Extra Moves added!');
      overlay?.updateHudStats({
        moves: updated.movesRemaining,
        timeRemaining: updated.timeRemaining,
        boosters: saveManager.data.boosters,
        armedBooster: null,
      });
      this._syncDataset();
      return;
    }

    if (boosterId === 'shuffle') {
      if (!this._consumeBooster('shuffle')) return;
      this._clearSelection();
      this._clearHint();
      this._boardManager.shuffle();
      this._renderAllCrystals(true);
      this._renderAllObstaclesAndExitMarkers();
      audio?.playShuffle();
      this._setCaption('Hand Fan breeze — board shuffled!');
      overlay?.updateHudStats({
        boosters: saveManager.data.boosters,
        armedBooster: null,
      });
      this._syncDataset();
      return;
    }

    // Targeted / armed boosters (hammer = pestle, crystalSwap = calabash, energyPulse = drum)
    this._clearSelection();
    this._clearHint();
    if (this._armedBooster === boosterId) {
      this._armedBooster = null;
      this._setCaption('Helper put away');
    } else {
      this._armedBooster = boosterId;
      audio?.playSelect();
      const hints = {
        hammer: `${THEME_BOOSTERS.hammer.fullName} ready — tap any tile or clay pot`,
        energyPulse: `${THEME_BOOSTERS.energyPulse.fullName} ready — tap any tile to clear row & column`,
        crystalSwap: `${THEME_BOOSTERS.crystalSwap.name} ready — pick two adjacent tiles to swap`,
      };
      this._setCaption(hints[boosterId] ?? 'Select a target tile');
    }
    overlay?.updateHudStats({ armedBooster: this._armedBooster });
  }

  useExtraMovesRescue() {
    if (!this._ended || this._lastResult === 'victory' || !this._boardManager) return;
    if (!this._consumeBooster('extraMove')) return;

    this._ended = false;
    this._lastResult = null;
    this._lastDisplayedSecond = null;
    const updated = this._boardManager.addExtraMoves(5, 15);
    const fsm = this.registry.get('fsm');
    if (fsm instanceof GameStateMachine) {
      fsm.transition(GAME_STATES.INITIALIZING);
      fsm.transition(GAME_STATES.IDLE);
    }

    this.registry.get('audioManager')?.playWorldUnlock();
    const overlay = this.registry.get('overlayManager');
    overlay?.hideResultModal();
    overlay?.updateHudStats({
      moves: updated.movesRemaining,
      timeRemaining: updated.timeRemaining,
      boosters: this.registry.get('saveManager')?.data?.boosters ?? {},
    });
    if (typeof document !== 'undefined') {
      document.body.dataset.state = 'playing';
      document.body.dataset.result = '';
    }
    this._setCaption('+5 Extra Moves! Keep going!');
    this._syncDataset();
  }

  _handleSettingChange(key) {
    const saveManager = this.registry.get('saveManager');
    if (key === 'reducedMotion' || key === 'performanceMode') {
      const settings = saveManager?.getSettings() ?? {};
      this._reducedMotion = Boolean(settings.reducedMotion);
      this._effectsBudget = getEffectsBudget(settings);
      if (typeof document !== 'undefined') {
        document.body.classList.toggle('reduced-motion', this._reducedMotion);
      }
      for (const view of this._crystalViews.values()) {
        view.setReducedMotion(this._reducedMotion);
      }
      this._rebuildFxPools();
    } else if (key === 'music') {
      this.registry.get('audioManager')?.syncMusicSetting();
    }
  }

  _buildStageBackground() {
    const { width, height } = this.scale;
    const bgKey = this._world?.backgroundKey ?? ASSET_KEYS.VALLEY_PORTRAIT;
    const dimColor = this._world?.palette?.dimTint ?? 0x3d2214;

    if (this.textures.exists(bgKey)) {
      const bg = this.add.image(width / 2, height / 2, bgKey).setDepth(0);
      const coverScale = Math.max(width / bg.width, height / bg.height);
      bg.setScale(coverScale);
    } else {
      const fallback = this.add.graphics().setDepth(0);
      fallback.fillGradientStyle(0x8f4f1c, 0x006e41, 0x3d2214, 0x241208, 1);
      fallback.fillRect(0, 0, width, height);

      const expectedWorldId = this._world?.id;
      ensureWorldPortraitLoaded(this, bgKey, () => {
        if (this._world?.id !== expectedWorldId || !this.scene?.isActive()) return;
        const bg = this.add.image(width / 2, height / 2, bgKey);
        const coverScale = Math.max(width / bg.width, height / bg.height);
        bg.setScale(coverScale);
        this.children.sendToBack(bg);
        fallback.destroy();
      });
    }

    const wash = this.add.graphics().setDepth(0.2);
    wash.fillStyle(dimColor, 0.48);
    wash.fillRect(0, 0, width, height);
  }

  _buildBoardFrameAndGrid() {
    const { width } = this.scale;
    const { rows, cols, cellGap, topSafeY, bottomSafeY, padding } = GAME_CONFIG.board;

    const maxBoardW = width - padding * 2;
    const maxBoardH = bottomSafeY - topSafeY;
    const boardOuterSize = Math.floor(Math.min(maxBoardW, maxBoardH));
    const innerPad = 14;
    const cellSize = Math.floor((boardOuterSize - innerPad * 2 - cellGap * (cols - 1)) / cols);
    const gridW = cellSize * cols + cellGap * (cols - 1);
    const gridH = cellSize * rows + cellGap * (rows - 1);

    const boardX = Math.floor((width - gridW) / 2);
    const boardY = Math.floor(topSafeY + (maxBoardH - gridH) / 2);

    this._cellMetrics = { rows, cols, cellGap, cellSize, boardX, boardY, gridW, gridH, innerPad };

    const fx = boardX - innerPad;
    const fy = boardY - innerPad;
    const fw = gridW + innerPad * 2;
    const fh = gridH + innerPad * 2;

    const frame = this.add.graphics();
    // Warm grounded drop shadow
    frame.fillStyle(0x241208, 0.56);
    frame.fillRoundedRect(fx - 2, fy + 6, fw + 4, fh + 2, 22);

    // Warm Aso-oke outer trim (Nigerian green + gold + white + sunset orange motif)
    frame.fillStyle(0x008751, 0.96);
    frame.fillRoundedRect(fx - 5, fy - 5, fw + 10, fh + 10, 23);
    frame.lineStyle(3, 0xf5b82e, 0.96);
    frame.strokeRoundedRect(fx - 5, fy - 5, fw + 10, fh + 10, 23);

    // Subtle geometric Aso-oke diamond ticks along top & bottom board borders
    const tickStep = 28;
    for (let tx = fx + 22; tx <= fx + fw - 22; tx += tickStep) {
      const col = Math.floor(tx / tickStep) % 3 === 0 ? 0xfffdf7 : Math.floor(tx / tickStep) % 3 === 1 ? 0xf5b82e : 0xf07124;
      frame.fillStyle(col, 0.9);
      frame.fillRect(tx - 5, fy - 4, 10, 3);
      frame.fillRect(tx - 5, fy + fh + 1, 10, 3);
    }

    // Inner carved earth board backing
    const panelHex = Number.parseInt((this._world?.palette?.panel ?? '#3d2214').replace('#', ''), 16);
    const borderHex = Number.parseInt((this._world?.palette?.border ?? '#f5b82e').replace('#', ''), 16);
    frame.fillStyle(panelHex, 0.94);
    frame.fillRoundedRect(fx, fy, fw, fh, 18);
    frame.lineStyle(2.2, borderHex, 0.85);
    frame.strokeRoundedRect(fx, fy, fw, fh, 18);

    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        const { x, y } = this._cellCenter(row, col);
        const cellBg = this.add.image(x, y, ASSET_KEYS.BOARD_CELL);
        cellBg.setDisplaySize(cellSize, cellSize);
        cellBg.setDepth(1);
        if ((row + col) % 2 === 1) {
          cellBg.setAlpha(0.78);
        }
      }
    }

    this._exitMarkerGraphics = this.add.graphics().setDepth(1.5);

    const maskShape = this.make.graphics();
    maskShape.fillStyle(0xffffff);
    maskShape.fillRoundedRect(boardX - 6, boardY - 6, gridW + 12, gridH + 12, 12);
    this._boardMaskShape = maskShape;
    this._boardMask = maskShape.createGeometryMask();

    this._selectionRing = this.add.graphics().setDepth(6.5).setVisible(false);
    this._focusRing = this.add.graphics().setDepth(6.5).setVisible(false);
    this._hintRing = this.add.graphics().setDepth(6.5).setVisible(false);

    this._captionText = this.add
      .text(width / 2, boardY + gridH + innerPad + 29, '', {
        fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#fffdf7',
        backgroundColor: 'rgba(36, 18, 8, 0.82)',
        padding: { x: 10, y: 4 },
        align: 'center',
        wordWrap: { width: width - 48, useAdvancedWrap: true },
      })
      .setOrigin(0.5);

    this._subCaptionText = this.add
      .text(width / 2, boardY + gridH + innerPad + 58, '', {
        fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
        fontSize: '12px',
        color: '#f7e5c6',
        backgroundColor: 'rgba(36, 18, 8, 0.68)',
        padding: { x: 8, y: 3 },
        align: 'center',
        wordWrap: { width: width - 48, useAdvancedWrap: true },
      })
      .setOrigin(0.5);

    this._updateSubCaption();
  }

  _textureForObstacle(type, layers) {
    switch (type) {
      case OBSTACLE_TYPES.CORRUPTED:
        return layers >= 2 ? ASSET_KEYS.OBSTACLE_CORRUPTED_2 : ASSET_KEYS.OBSTACLE_CORRUPTED;
      case OBSTACLE_TYPES.ICE:
        return layers >= 2 ? ASSET_KEYS.OBSTACLE_ICE_2 : ASSET_KEYS.OBSTACLE_ICE;
      case OBSTACLE_TYPES.LOCKED:
        return layers >= 2 ? ASSET_KEYS.OBSTACLE_LOCKED_2 : ASSET_KEYS.OBSTACLE_LOCKED;
      case OBSTACLE_TYPES.VINES:
        return layers >= 2 ? ASSET_KEYS.OBSTACLE_VINES_2 : ASSET_KEYS.OBSTACLE_VINES;
      case OBSTACLE_TYPES.STONE:
        return layers >= 2 ? ASSET_KEYS.OBSTACLE_STONE_2 : ASSET_KEYS.OBSTACLE_STONE;
      default:
        return ASSET_KEYS.OBSTACLE_ICE;
    }
  }

  _renderAllObstaclesAndExitMarkers() {
    for (const s of this._underlaySprites.values()) s.destroy();
    this._underlaySprites.clear();
    for (const s of this._overlaySprites.values()) s.destroy();
    this._overlaySprites.clear();
    for (const b of this._layerBadges.values()) b.destroy();
    this._layerBadges.clear();

    const { cellSize, rows, cols, boardY, gridH } = this._cellMetrics;
    const snap = this._boardManager.obstacleManager.getSnapshot();

    for (const item of snap.underlays) {
      const { x, y } = this._cellCenter(item.row, item.col);
      const texKey = this._textureForObstacle(item.type, item.layers);
      const sprite = this.add.image(x, y, texKey).setDisplaySize(cellSize, cellSize).setDepth(1.6);
      this._underlaySprites.set(`${item.row},${item.col}`, sprite);
      if (item.layers >= 2) {
        this._drawLayerBadge(`u:${item.row},${item.col}`, x, y, item.layers, '#d8b4fe');
      }
    }

    for (const item of snap.overlays) {
      const { x, y } = this._cellCenter(item.row, item.col);
      const texKey = this._textureForObstacle(item.type, item.layers);
      const sprite = this.add
        .image(x, y, texKey)
        .setDisplaySize(cellSize * 0.96, cellSize * 0.96)
        .setDepth(5.2);
      if (this._boardMask) sprite.setMask(this._boardMask);
      this._overlaySprites.set(`${item.row},${item.col}`, sprite);
      if (item.layers >= 2) {
        this._drawLayerBadge(`o:${item.row},${item.col}`, x, y, item.layers, '#e0f7ff');
      }
    }

    // Layer badges on multi-layer stone blockers
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const cell = this._boardManager.getCell(r, c);
        if (cell?.isObstacle) {
          const view = this._crystalViews.get(cell.id);
          if (view) view.setStoneLayers(cell.layers);
          if (cell.layers >= 2) {
            const { x, y } = this._cellCenter(r, c);
            this._drawLayerBadge(`s:${r},${c}`, x, y, cell.layers, '#fde08a');
          }
        }
      }
    }

    // Soft glowing exit arrows along bottom edge if level has rescue objectives
    if (this._exitMarkerGraphics) {
      this._exitMarkerGraphics.clear();
      const hasSpirits = this._boardManager.objectiveManager.objectives.some(
        (obj) => obj.type === 'rescue_spirits'
      );
      if (hasSpirits) {
        const baseY = boardY + gridH + 6;
        this._exitMarkerGraphics.fillStyle(0xf5b82e, 0.94);
        for (let c = 0; c < cols; c += 1) {
          const { x } = this._cellCenter(rows - 1, c);
          this._exitMarkerGraphics.fillTriangle(x - 6, baseY - 2, x + 6, baseY - 2, x, baseY + 6);
        }
      }
    }
  }

  _drawLayerBadge(key, cx, cy, layers, color) {
    const { cellSize } = this._cellMetrics;
    const badge = this.add
      .text(cx + cellSize * 0.34, cy - cellSize * 0.34, String(layers), {
        fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
        fontSize: '11px',
        fontStyle: 'bold',
        color,
        stroke: '#241208',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(6.2);
    this._layerBadges.set(key, badge);
  }

  _rebuildFxPools() {
    for (const p of this._particlePool) p.destroy();
    this._particlePool = [];
    for (const ring of this._shockwavePool) ring.gfx.destroy();
    this._shockwavePool = [];
    for (const beam of this._beamPool) beam.rect.destroy();
    this._beamPool = [];
    for (const entry of this._floatingTextPool) entry.text.destroy();
    this._floatingTextPool = [];
    this._buildParticlePool();
  }

  _buildParticlePool() {
    const budget = this._effectsBudget ?? getEffectsBudget();
    for (let i = 0; i < budget.particlePoolSize; i += 1) {
      const p = this.add.image(0, 0, ASSET_KEYS.PARTICLE_GLOW);
      p.setBlendMode(Phaser.BlendModes.ADD);
      p.setVisible(false);
      p.setDepth(10);
      this._particlePool.push(p);
    }
    for (let i = 0; i < budget.shockwavePoolSize; i += 1) {
      const gfx = this.add.graphics().setDepth(9.5).setVisible(false);
      this._shockwavePool.push({ gfx, active: false });
    }
    for (let i = 0; i < budget.beamPoolSize; i += 1) {
      const rect = this.add
        .rectangle(0, 0, 10, 10, 0xf5b82e, 0.62)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(9.2)
        .setVisible(false);
      this._beamPool.push({ rect, active: false });
    }
    for (let i = 0; i < budget.floatingTextPoolSize; i += 1) {
      const text = this.add
        .text(0, 0, '', {
          fontFamily: '"Baloo 2", "Plus Jakarta Sans", system-ui, sans-serif',
          fontSize: '19px',
          fontStyle: 'bold',
          color: PALETTE.sunstoneGold,
          stroke: '#241208',
          strokeThickness: 4.5,
        })
        .setOrigin(0.5)
        .setDepth(12)
        .setVisible(false);
      this._floatingTextPool.push({ text, active: false });
    }
  }

  _crystalTintHex(type) {
    const raw = CRYSTAL_TYPE_MAP[type]?.hex;
    if (!raw) return 0xffe07a;
    return Number.parseInt(raw.replace('#', ''), 16);
  }

  _shakeBoard(intensityPx = 2, durationMs = 95) {
    if (!this._effectsBudget?.cameraShakeEnabled || this._reducedMotion || !this.cameras?.main) return;
    // Gentle capped shake (no harsh jarring flashes or heavy rumble)
    const gentlePx = Math.min(2.2, intensityPx * 0.52);
    const ratio = Math.min(0.0042, gentlePx / Math.max(this.scale.width, 540));
    this.cameras.main.shake(Math.min(120, durationMs), ratio);
  }

  _emitShockwave(x, y, tintHex = 0xffe07a, maxRadius = 60, durationMs = 340) {
    if (!this._effectsBudget?.shockwavesEnabled || this._reducedMotion) return;
    const slot = this._shockwavePool.find((item) => !item.active);
    if (!slot) return;
    slot.active = true;
    const ring = slot.gfx;
    ring.setPosition(x, y).setVisible(true);
    const state = { progress: 0 };
    this.tweens.add({
      targets: state,
      progress: 1,
      duration: durationMs,
      ease: 'Cubic.easeOut',
      onUpdate: () => {
        const t = state.progress;
        const r = 10 + (maxRadius - 10) * t;
        const alpha = (1 - t) * 0.62;
        ring.clear();
        ring.lineStyle(Math.max(1.2, 4 * (1 - t)), tintHex, alpha);
        ring.strokeCircle(0, 0, r);
      },
      onComplete: () => {
        ring.clear();
        ring.setVisible(false);
        slot.active = false;
      },
    });
  }

  _emitCrossBeam(row, col, tintHex = 0x2dd4bf) {
    if (!this._effectsBudget?.crossBeamsEnabled || this._reducedMotion || !this._cellMetrics) return;
    const slots = this._beamPool.filter((item) => !item.active);
    if (slots.length < 2) return;
    const [hSlot, vSlot] = slots;
    const { boardX, boardY, gridW, gridH, cellSize } = this._cellMetrics;
    const center = this._cellCenter(row, col);

    hSlot.active = true;
    hSlot.rect
      .setPosition(boardX + gridW / 2, center.y)
      .setSize(gridW + 12, cellSize * 0.56)
      .setFillStyle(tintHex, 0.82)
      .setScale(1, 1)
      .setAlpha(0.82)
      .setVisible(true);

    vSlot.active = true;
    vSlot.rect
      .setPosition(center.x, boardY + gridH / 2)
      .setSize(cellSize * 0.56, gridH + 12)
      .setFillStyle(tintHex, 0.82)
      .setScale(1, 1)
      .setAlpha(0.82)
      .setVisible(true);

    this.tweens.add({
      targets: hSlot.rect,
      scaleY: 0.08,
      alpha: 0,
      duration: 320,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        hSlot.rect.setVisible(false);
        hSlot.active = false;
      },
    });
    this.tweens.add({
      targets: vSlot.rect,
      scaleX: 0.08,
      alpha: 0,
      duration: 320,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        vSlot.rect.setVisible(false);
        vSlot.active = false;
      },
    });
  }

  _emitLineBeam(orientation, row, col, tintHex = 0xfef08a) {
    if (!this._effectsBudget?.crossBeamsEnabled || this._reducedMotion || !this._cellMetrics) return;
    const slot = this._beamPool.find((item) => !item.active);
    if (!slot) return;
    const { boardX, boardY, gridW, gridH, cellSize } = this._cellMetrics;
    const center = this._cellCenter(row, col);
    slot.active = true;
    const isH = orientation === 'horizontal';
    slot.rect
      .setPosition(isH ? boardX + gridW / 2 : center.x, isH ? center.y : boardY + gridH / 2)
      .setSize(isH ? gridW + 12 : cellSize * 0.56, isH ? cellSize * 0.56 : gridH + 12)
      .setFillStyle(tintHex, 0.85)
      .setScale(1, 1)
      .setAlpha(0.85)
      .setVisible(true);

    this.tweens.add({
      targets: slot.rect,
      ...(isH ? { scaleY: 0.08 } : { scaleX: 0.08 }),
      alpha: 0,
      duration: 300,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        slot.rect.setVisible(false);
        slot.active = false;
      },
    });
  }

  _checkObjectiveCompletions(objectives) {
    if (!Array.isArray(objectives)) return;
    const newlyDone = detectNewlyCompletedObjectives(objectives, this._announcedObjectives);
    if (newlyDone.length === 0) return;

    this.registry.get('audioManager')?.playObjectiveComplete();
    const { width } = this.scale;
    const topY = (this._cellMetrics?.boardY ?? 180) + 26;
    const label = newlyDone.length > 1 ? 'Goals Complete!' : `${newlyDone[0].label} Done!`;
    this._showFloatingText(width / 2, topY, label, '#ffe07a', '20px');
    this._emitShockwave(width / 2, topY, 0x00a862, 86, 400);
  }

  _playVictoryCelebration() {
    if (this._reducedMotion || !this._cellMetrics) return;
    let idx = 0;
    for (const view of this._crystalViews.values()) {
      const delay = ((view.row + view.column) * 28) % 360;
      view.animateVictoryPulse(delay);
      idx += 1;
      if (idx > 64) break;
    }

    const { boardX, boardY, gridW, gridH } = this._cellMetrics;
    const colors = [0x008751, 0xf5b82e, 0xf07124, 0xfffdf7];
    for (let i = 0; i < 4; i += 1) {
      this.time.delayedCall(i * 160, () => {
        if (!this.scene?.isActive()) return;
        const bx = boardX + gridW * (0.2 + Math.random() * 0.6);
        const by = boardY + gridH * (0.2 + Math.random() * 0.55);
        const color = colors[i % colors.length];
        this._emitBurst(bx, by, color, 8);
        this._emitShockwave(bx, by, color, 74, 420);
      });
    }
  }

  _emitBurst(x, y, tintHex = 0xffe07a, count = 5) {
    const cap = this._effectsBudget?.maxBurstParticles ?? 0;
    if (this._reducedMotion || cap <= 0) return;
    const targetCount = Math.min(count, cap);
    let emitted = 0;
    for (const p of this._particlePool) {
      if (p.visible) continue;
      const angle = (Math.PI * 2 * emitted) / targetCount + Math.random() * 0.45;
      const dist = Phaser.Math.FloatBetween(18, 46);
      p.setPosition(x, y);
      p.setTint(tintHex);
      p.setScale(Phaser.Math.FloatBetween(0.32, 0.68));
      p.setAlpha(0.95);
      p.setVisible(true);

      this.tweens.add({
        targets: p,
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist,
        alpha: 0,
        scale: 0.08,
        duration: Phaser.Math.Between(260, 400),
        ease: 'Cubic.easeOut',
        onComplete: () => {
          p.setVisible(false);
        },
      });

      emitted += 1;
      if (emitted >= targetCount) break;
    }
  }

  _showFloatingText(x, y, label, color = PALETTE.sunstoneGold, fontSize = '17px') {
    const slot = this._floatingTextPool.find((item) => !item.active);
    if (!slot) return;
    slot.active = true;
    const txt = slot.text;
    txt
      .setPosition(x, y)
      .setText(label)
      .setColor(color)
      .setFontSize(fontSize)
      .setAlpha(1)
      .setVisible(true);

    this.tweens.add({
      targets: txt,
      y: y - (this._reducedMotion ? 8 : 38),
      alpha: 0,
      duration: this._reducedMotion ? 360 : 680,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        txt.setVisible(false);
        slot.active = false;
      },
    });
  }

  _cellCenter(row, col) {
    const { boardX, boardY, cellSize, cellGap } = this._cellMetrics;
    return {
      x: boardX + col * (cellSize + cellGap) + cellSize / 2,
      y: boardY + row * (cellSize + cellGap) + cellSize / 2,
    };
  }

  _pointerToCell(pointerX, pointerY) {
    const { boardX, boardY, cellSize, cellGap, rows, cols } = this._cellMetrics;
    const step = cellSize + cellGap;
    const relX = pointerX - boardX;
    const relY = pointerY - boardY;
    if (relX < 0 || relY < 0) return null;

    const col = Math.floor(relX / step);
    const row = Math.floor(relY / step);
    if (row < 0 || row >= rows || col < 0 || col >= cols) return null;
    return { row, col };
  }

  _attachCrystalMask(view) {
    if (!this._boardMask) return;
    view.sprite.setMask(this._boardMask);
    view.halo.setMask(this._boardMask);
    view.specialBadge?.setMask(this._boardMask);
  }

  _renderAllCrystals(animateIn = false) {
    for (const view of this._crystalViews.values()) view.destroy();
    this._crystalViews.clear();

    const { rows, cols, cellSize } = this._cellMetrics;
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        const model = this._boardManager.getCell(row, col);
        if (!model) continue;
        const { x, y } = this._cellCenter(row, col);
        const view = new Crystal(this, model, x, y, cellSize, this._reducedMotion);
        this._attachCrystalMask(view);
        this._crystalViews.set(model.id, view);
        if (animateIn) {
          view.animateSpawnIn((row * 0.5 + col) * 10);
        }
      }
    }
  }

  _getCrystalViewAt(row, col) {
    const model = this._boardManager.getCell(row, col);
    if (!model) return null;
    return this._crystalViews.get(model.id) ?? null;
  }

  _bindInput() {
    this._onPointerDown = (pointer) => {
      if (this._paused || this._busy || this._transitioning || this._ended) return;
      this.registry.get('audioManager')?.unlock();

      const cell = this._pointerToCell(pointer.x, pointer.y);
      if (!cell) {
        this._clearSelection();
        return;
      }

      // Intercept armed Hammer or Energy Pulse boosters
      if (this._armedBooster === 'hammer' || this._armedBooster === 'energyPulse') {
        const boosterType = this._armedBooster;
        this._armedBooster = null;
        this._executeBoosterBlast(boosterType, cell);
        return;
      }

      const model = this._boardManager.getCell(cell.row, cell.col);
      if (!model || model.isObstacle || model.locked) {
        this._setCaption(
          model?.isObstacle
            ? 'Laterite mud brick — match nearby or tap with Wooden Pestle'
            : 'Raffia-tied tile — match or loosen the tie first'
        );
        this.registry.get('audioManager')?.playInvalidSwap();
        return;
      }

      this._focusRing?.setVisible(false);
      this._focusPos = { ...cell };

      // Ignore secondary touches while another pointer owns an active drag
      if (this._dragState && this._dragState.pointerId !== pointer.id) return;

      const isReselectSameCell =
        this._selectedPos &&
        this._selectedPos.row === cell.row &&
        this._selectedPos.col === cell.col;

      if (this._selectedPos && !isReselectSameCell && this._boardManager.isAdjacent(this._selectedPos, cell)) {
        const from = { ...this._selectedPos };
        this._dragState = null;
        this._clearSelection();
        if (this._armedBooster === 'crystalSwap') {
          this._executeForceSwap(from, cell);
        } else {
          this._executeTurn(from, cell);
        }
        return;
      }

      // Keep _dragState alive even on same-cell press so users can swipe from a selected crystal
      this._dragState = {
        pointerId: pointer.id,
        startX: pointer.x,
        startY: pointer.y,
        cell,
        swapped: false,
        deselectOnUp: Boolean(isReselectSameCell),
      };

      if (!isReselectSameCell) {
        this._selectCell(cell);
      }
    };

    this._onPointerMove = (pointer) => {
      if (this._paused || this._transitioning || this._ended) return;
      if (!this._busy) {
        const hoverCell = this._pointerToCell(pointer.x, pointer.y);
        this._updateHover(hoverCell);
      }

      if (
        !this._dragState ||
        this._dragState.pointerId !== pointer.id ||
        this._dragState.swapped ||
        this._busy ||
        !pointer.isDown
      ) {
        return;
      }

      const dx = pointer.x - this._dragState.startX;
      const dy = pointer.y - this._dragState.startY;
      const threshold = Math.max(16, this._cellMetrics.cellSize * 0.28);
      if (Math.hypot(dx, dy) < threshold) return;

      let targetRow = this._dragState.cell.row;
      let targetCol = this._dragState.cell.col;
      if (Math.abs(dx) >= Math.abs(dy)) targetCol += dx > 0 ? 1 : -1;
      else targetRow += dy > 0 ? 1 : -1;

      this._dragState.swapped = true;
      const from = { ...this._dragState.cell };
      this._dragState = null;

      if (!this._boardManager.inBounds(targetRow, targetCol)) return;
      this._clearSelection();
      if (this._armedBooster === 'crystalSwap') {
        this._executeForceSwap(from, { row: targetRow, col: targetCol });
      } else {
        this._executeTurn(from, { row: targetRow, col: targetCol });
      }
    };

    this._onPointerUp = (pointer) => {
      if (!this._dragState) return;
      if (pointer && this._dragState.pointerId !== pointer.id) return;
      const shouldDeselect = this._dragState.deselectOnUp && !this._dragState.swapped;
      this._dragState = null;
      if (shouldDeselect && !this._busy && !this._paused && !this._ended) {
        this._clearSelection();
      }
    };

    this._onKeyDown = (event) => {
      if (this._paused || this._busy || this._transitioning || this._ended) return;
      if (event.target?.tagName === 'BUTTON') return;

      const dirs = {
        ArrowUp: [-1, 0],
        ArrowDown: [1, 0],
        ArrowLeft: [0, -1],
        ArrowRight: [0, 1],
      };

      if (dirs[event.key]) {
        event.preventDefault();
        const [dr, dc] = dirs[event.key];
        const next = { row: this._focusPos.row + dr, col: this._focusPos.col + dc };
        if (!this._boardManager.inBounds(next.row, next.col)) return;

        if (this._selectedPos) {
          const from = { ...this._selectedPos };
          this._focusPos = next;
          this._clearSelection();
          if (this._armedBooster === 'crystalSwap') {
            this._executeForceSwap(from, next);
          } else {
            this._executeTurn(from, next);
          }
        } else {
          this._focusPos = next;
          this._drawFocusRing(next);
        }
      } else if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        if (this._armedBooster === 'hammer' || this._armedBooster === 'energyPulse') {
          const boosterType = this._armedBooster;
          this._armedBooster = null;
          this._executeBoosterBlast(boosterType, { ...this._focusPos });
          return;
        }
        const model = this._boardManager.getCell(this._focusPos.row, this._focusPos.col);
        if (!model || model.isObstacle || model.locked) {
          this._setCaption(
            model?.isObstacle
              ? 'Laterite mud brick — match nearby or tap with Wooden Pestle'
              : 'Raffia-tied tile — match or loosen the tie first'
          );
          this.registry.get('audioManager')?.playInvalidSwap();
          return;
        }
        if (
          this._selectedPos &&
          this._selectedPos.row === this._focusPos.row &&
          this._selectedPos.col === this._focusPos.col
        ) {
          this._clearSelection();
        } else {
          this._selectCell({ ...this._focusPos });
        }
      }
    };

    this.input.on('pointerdown', this._onPointerDown);
    this.input.on('pointermove', this._onPointerMove);
    this.input.on('pointerup', this._onPointerUp);
    this.input.on('pointerupoutside', this._onPointerUp);
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this._onKeyDown);
    }
  }

  _cleanupInput() {
    if (this._onPointerDown) this.input.off('pointerdown', this._onPointerDown);
    if (this._onPointerMove) this.input.off('pointermove', this._onPointerMove);
    if (this._onPointerUp) {
      this.input.off('pointerup', this._onPointerUp);
      this.input.off('pointerupoutside', this._onPointerUp);
    }
    if (typeof window !== 'undefined' && this._onKeyDown) {
      window.removeEventListener('keydown', this._onKeyDown);
    }
  }

  _updateHover(cell) {
    const prevKey = this._hoveredPos ? `${this._hoveredPos.row},${this._hoveredPos.col}` : null;
    const nextKey = cell ? `${cell.row},${cell.col}` : null;
    if (prevKey === nextKey) return;

    if (this._hoveredPos) {
      this._getCrystalViewAt(this._hoveredPos.row, this._hoveredPos.col)?.setHovered(false);
    }
    this._hoveredPos = cell ? { ...cell } : null;
    if (this._hoveredPos && !this._busy) {
      this._getCrystalViewAt(this._hoveredPos.row, this._hoveredPos.col)?.setHovered(true);
    }
  }

  _selectCell(cell) {
    this._clearHint();
    if (this._selectedPos) {
      this._getCrystalViewAt(this._selectedPos.row, this._selectedPos.col)?.setSelected(false);
    }

    this._selectedPos = { ...cell };
    const view = this._getCrystalViewAt(cell.row, cell.col);
    const model = this._boardManager.getCell(cell.row, cell.col);
    view?.setSelected(true);

    const { x, y } = this._cellCenter(cell.row, cell.col);
    const { cellSize } = this._cellMetrics;
    this._selectionRing.clear();
    this._selectionRing.lineStyle(3, 0xe8b856, 0.96);
    this._selectionRing.strokeRoundedRect(
      x - cellSize / 2 + 2,
      y - cellSize / 2 + 2,
      cellSize - 4,
      cellSize - 4,
      12
    );
    this._selectionRing.setVisible(true);

    if (model) {
      if (model.specialType === 'prism') {
        this._setCaption(`${THEME_SPECIALS.prism.name} selected — swap with any neighbor!`);
      } else if (model.specialType) {
        const def = CRYSTAL_TYPE_MAP[model.type];
        const specialName = THEME_SPECIALS[model.specialType]?.name ?? 'Special';
        this._setCaption(`${specialName} (${def?.name ?? 'Feast Tile'}) — swap to unleash!`);
      } else {
        const def = CRYSTAL_TYPE_MAP[model.type];
        if (def) {
          this._setCaption(`${def.name} selected — swap with an adjacent tile`);
        }
      }
    }

    this.registry.get('audioManager')?.playSelect();
    this._syncDataset();
  }

  _clearSelection() {
    if (this._selectedPos) {
      this._getCrystalViewAt(this._selectedPos.row, this._selectedPos.col)?.setSelected(false);
    }
    this._selectedPos = null;
    this._selectionRing?.setVisible(false);
    this._syncDataset();
  }

  _clearHint() {
    if (!this._hintMove) return;
    this._getCrystalViewAt(this._hintMove.a.row, this._hintMove.a.col)?.setHinted(false);
    this._getCrystalViewAt(this._hintMove.b.row, this._hintMove.b.col)?.setHinted(false);
    this._hintRing?.clear();
    this._hintRing?.setVisible(false);
    this._hintMove = null;
  }

  _drawHintRings(a, b) {
    const { cellSize } = this._cellMetrics;
    this._hintRing.clear();
    this._hintRing.lineStyle(3, 0x00c975, 0.96);
    for (const pos of [a, b]) {
      const { x, y } = this._cellCenter(pos.row, pos.col);
      this._hintRing.strokeRoundedRect(
        x - cellSize / 2 + 2,
        y - cellSize / 2 + 2,
        cellSize - 4,
        cellSize - 4,
        12
      );
    }
    this._hintRing.setVisible(true);
  }

  _drawFocusRing(cell) {
    const { x, y } = this._cellCenter(cell.row, cell.col);
    const { cellSize } = this._cellMetrics;
    this._focusRing.clear();
    this._focusRing.lineStyle(2.5, 0xffe07a, 0.92);
    this._focusRing.strokeRoundedRect(
      x - cellSize / 2 + 3,
      y - cellSize / 2 + 3,
      cellSize - 6,
      cellSize - 6,
      11
    );
    this._focusRing.setVisible(true);
  }

  _transitionFsm(nextState) {
    const fsm = this.registry.get('fsm');
    if (fsm instanceof GameStateMachine && fsm.canTransition(nextState)) {
      fsm.transition(nextState);
      if (typeof document !== 'undefined') {
        document.body.dataset.fsmState = fsm.state;
      }
    }
  }

  _finishGame(status) {
    this._ended = true;
    this._lastResult = status;
    const audio = this.registry.get('audioManager');
    const overlay = this.registry.get('overlayManager');
    const pm = this.registry.get('progressionManager');
    const am = this.registry.get('achievementManager');
    const dcm = this.registry.get('dailyChallengeManager');
    const saveManager = this.registry.get('saveManager');

    const rm = this.registry.get('rewardManager');
    const wm = this.registry.get('weeklyEventManager');
    let rewards = null;
    let newAchievements = [];
    if (status === 'victory') {
      this._transitionFsm(GAME_STATES.VICTORY);
      if (this._isDaily && dcm) {
        const dRes = dcm.recordCompletion();
        const starsEarned = pm ? pm.calculateStars(this._boardManager.score, this._level.starThresholds) : 3;
        rewards = {
          starsEarned,
          coinsEarned: dRes.coinsEarned,
          fragmentsEarned: dRes.fragmentsEarned ?? 0,
          streak: dRes.streak,
          breakdown: [
            {
              label: dRes.alreadyDone ? 'Daily Replay' : 'Daily Challenge',
              coins: dRes.coinsEarned,
              fragments: dRes.fragmentsEarned ?? 0,
              booster: dRes.boosterEarned ?? null,
            },
          ],
          newlyUnlockedWorlds: [],
          newlyUnlockedMilestones: [],
        };
        newAchievements = am ? am.recordGameplayStats({ victory: true, daily: true }) : [];
        wm?.recordProgress({ starsEarned, stageCompleted: true });
      } else if (pm) {
        rewards = pm.recordLevelCompletion(this._levelNumber, this._boardManager.score);
        newAchievements = am ? am.recordGameplayStats({ victory: true }) : [];
        wm?.recordProgress({ starsEarned: rewards.starsEarned, stageCompleted: true });
      }

      this._playVictoryCelebration();
      if (rewards?.newlyUnlockedWorlds?.length > 0) {
        audio?.playWorldUnlock();
      } else {
        audio?.playVictory();
      }
    } else {
      this._transitionFsm(GAME_STATES.DEFEAT);
      audio?.playDefeat();
    }

    if (typeof document !== 'undefined') {
      document.body.dataset.state = 'gameover';
      document.body.dataset.result = status;
    }

    const nextLevelNum = this._levelNumber + 1;
    const canPlayNext =
      !this._isDaily &&
      nextLevelNum <= LEVELS.length &&
      (pm ? pm.isLevelUnlocked(nextLevelNum) : true);

    if (rm && rewards?.newlyUnlockedMilestones?.length > 0) {
      rewards.claimableMilestoneCount = rm.getClaimableWorldMilestoneCount();
    }

    overlay?.showResultModal({
      status,
      score: this._boardManager.score,
      targetScore: this._boardManager.targetScore,
      movesLeft: this._boardManager.movesRemaining,
      hasNextLevel: canPlayNext,
      rewards,
      objectives: this._boardManager.objectiveManager.getSummary().objectives,
      isDaily: this._isDaily,
      extraMovesAvailable: saveManager?.data?.boosters?.extraMove ?? 0,
      newAchievements,
      fragmentsFromPlay: this._fragmentsFromPlay,
    });
  }

  async _executeBoosterBlast(boosterId, cell) {
    if (this._busy || this._paused || this._ended) return;

    const saveManager = this.registry.get('saveManager');
    const overlay = this.registry.get('overlayManager');
    const audio = this.registry.get('audioManager');
    if ((saveManager?.data?.boosters?.[boosterId] ?? 0) <= 0) {
      overlay?.updateHudStats({ armedBooster: null });
      return;
    }

    this._busy = true;
    const blastType = boosterId === 'energyPulse' ? 'pulse' : 'hammer';
    const outcome = this._boardManager.triggerSpecialBlast({
      type: blastType,
      row: cell.row,
      col: cell.col,
      damage: 1,
      consumeMove: false,
    });
    if (!outcome.valid) {
      this._busy = false;
      overlay?.updateHudStats({ armedBooster: null });
      return;
    }

    if (!this._consumeBooster(boosterId)) {
      this._busy = false;
      return;
    }
    this._transitionFsm(GAME_STATES.SWAPPING);
    this._transitionFsm(GAME_STATES.VALIDATING);
    overlay?.updateHudStats({
      boosters: saveManager.data.boosters,
      armedBooster: null,
    });

    const centerPt = this._cellCenter(cell.row, cell.col);
    if (blastType === 'pulse') {
      this._setCaption('Talking Drum beats! Row & column cleared!');
      this._emitCrossBeam(cell.row, cell.col, 0xf07124);
      this._emitShockwave(centerPt.x, centerPt.y, 0xf5b82e, 90, 380);
      this._emitBurst(centerPt.x, centerPt.y, 0xf5b82e, 10);
      this._shakeBoard(2.2, 110);
    } else {
      this._setCaption('Wooden Pestle tap!');
      this._emitShockwave(centerPt.x, centerPt.y, 0xf5b82e, 70, 300);
      this._emitBurst(centerPt.x, centerPt.y, 0xf07124, 9);
      this._shakeBoard(1.8, 95);
    }
    audio?.playSpecialPiece(blastType);

    const epoch = this._runEpoch;
    await this._animateResolutionSteps(outcome, epoch);
    if (epoch !== this._runEpoch || !this._boardManager) return;
    this._afterResolutionOutcome(
      outcome,
      boosterId === 'energyPulse' ? 'Talking Drum cleared row & column!' : 'Wooden Pestle cleared tile!'
    );
  }

  async _executeForceSwap(a, b) {
    if (this._busy || this._paused || this._ended) return;

    const saveManager = this.registry.get('saveManager');
    const overlay = this.registry.get('overlayManager');
    const audio = this.registry.get('audioManager');
    if ((saveManager?.data?.boosters?.crystalSwap ?? 0) <= 0) {
      this._armedBooster = null;
      overlay?.updateHudStats({ armedBooster: null });
      return;
    }

    this._busy = true;
    const viewA = this._getCrystalViewAt(a.row, a.col);
    const viewB = this._getCrystalViewAt(b.row, b.col);
    const posA = this._cellCenter(a.row, a.col);
    const posB = this._cellCenter(b.row, b.col);

    // Validate before consuming the booster so locked/invalid attempts never burn a charge
    const outcome = this._boardManager.forceSwapAndResolve(a, b);
    if (!outcome.valid) {
      this._setCaption(
        outcome.reason === 'locked'
          ? 'Blocked — try swapping unlocked feast tiles'
          : 'Select two adjacent unlocked tiles'
      );
      audio?.playInvalidSwap();
      this._busy = false;
      return;
    }

    this._armedBooster = null;
    this._consumeBooster('crystalSwap');
    this._transitionFsm(GAME_STATES.SWAPPING);
    this._transitionFsm(GAME_STATES.VALIDATING);
    overlay?.updateHudStats({
      boosters: saveManager.data.boosters,
      armedBooster: null,
    });

    audio?.playSpecialPiece('swap');
    const epoch = this._runEpoch;
    if (viewA && viewB) {
      viewA.syncModel(b.row, b.col, posB.x, posB.y);
      viewB.syncModel(a.row, a.col, posA.x, posA.y);
      await Promise.all([
        viewA.animateSwapTo(posB.x, posB.y, GAME_CONFIG.animation.swapDurationMs, true),
        viewB.animateSwapTo(posA.x, posA.y, GAME_CONFIG.animation.swapDurationMs, false),
      ]);
      if (epoch !== this._runEpoch || !this._boardManager) return;
    }

    await this._animateResolutionSteps(outcome, epoch);
    if (epoch !== this._runEpoch || !this._boardManager) return;
    this._afterResolutionOutcome(outcome, 'Calabash swap complete!');
  }

  async _animateResolutionSteps(outcome, epoch = this._runEpoch) {
    const audio = this.registry.get('audioManager');
    const overlay = this.registry.get('overlayManager');
    for (let i = 0; i < outcome.steps.length; i += 1) {
      if (epoch !== this._runEpoch || !this._boardManager) return;
      const step = outcome.steps[i];
      this._transitionFsm(GAME_STATES.MATCHING);
      const stepPhrase = getComboPhrase(step.cascadeLevel);
      this._setCaption(
        step.cascadeLevel > 1
          ? `${stepPhrase} (×${step.cascadeLevel})`
          : step.specialsTriggered?.length > 0
          ? `${THEME_SPECIALS[step.specialsTriggered[0].specialType]?.name ?? 'Special'} unleashed!`
          : `Matching ${step.removedIds.length} feast tiles...`
      );
      audio?.playCascadeMatch(
        Math.max(3, step.removedIds.length + step.obstacleEvents.damaged.length),
        step.cascadeLevel
      );

      if (Array.isArray(step.specialsTriggered) && step.specialsTriggered.length > 0) {
        audio?.playSpecialPiece(step.specialsTriggered[0].specialType);
        for (const trig of step.specialsTriggered) {
          const tPt = this._cellCenter(trig.row, trig.col);
          if (trig.specialType === 'beam_h') {
            this._emitLineBeam('horizontal', trig.row, trig.col, 0xff6b2b);
          } else if (trig.specialType === 'beam_v') {
            this._emitLineBeam('vertical', trig.row, trig.col, 0x00a862);
          } else if (trig.specialType === 'pulse' || trig.specialType === 'prism_prism') {
            this._emitCrossBeam(trig.row, trig.col, trig.specialType === 'prism_prism' ? 0xf5b82e : 0xf07124);
            this._emitShockwave(tPt.x, tPt.y, 0xffe07a, 98, 420);
            this._shakeBoard(2.2, 115);
          } else if (trig.specialType === 'nova') {
            this._emitShockwave(tPt.x, tPt.y, 0xf5b82e, 92, 380);
            this._emitBurst(tPt.x, tPt.y, 0xf5b82e, 10);
            this._shakeBoard(1.9, 100);
          } else if (trig.specialType === 'prism') {
            this._emitShockwave(tPt.x, tPt.y, 0xb02472, 98, 420);
            this._shakeBoard(1.9, 105);
          }
        }
      }

      let sumX = 0;
      let sumY = 0;
      const ptsCount = step.matches.matchedCells.length || 1;
      for (const cell of step.matches.matchedCells) {
        const pt = this._cellCenter(cell.row, cell.col);
        sumX += pt.x;
        sumY += pt.y;
        const burstTint =
          step.cascadeLevel > 1 ? 0xf5b82e : this._crystalTintHex(cell.type);
        this._emitBurst(pt.x, pt.y, burstTint, step.cascadeLevel > 1 ? 6 : 4);
      }

      for (const dmg of step.obstacleEvents.damaged) {
        const pt = this._cellCenter(dmg.row, dmg.col);
        const burstColor =
          dmg.type === OBSTACLE_TYPES.CORRUPTED
            ? 0x9ca3af
            : dmg.type === OBSTACLE_TYPES.ICE
            ? 0xd97706
            : dmg.type === OBSTACLE_TYPES.VINES
            ? 0x22c55e
            : 0xf5b82e;
        this._emitBurst(pt.x, pt.y, burstColor, dmg.destroyed ? 6 : 3);
      }

      if (step.cascadeLevel >= 2) {
        this._emitShockwave(
          sumX / ptsCount,
          sumY / ptsCount,
          step.cascadeLevel >= 3 ? 0xf07124 : 0xf5b82e,
          68 + Math.min(28, step.cascadeLevel * 10),
          340
        );
        this._shakeBoard(Math.min(2.0, 1.0 + step.cascadeLevel * 0.3), 95);
      } else if (step.removedIds.length >= 4) {
        this._emitShockwave(sumX / ptsCount, sumY / ptsCount, 0xffe07a, 58, 280);
      }

      const label =
        step.cascadeLevel > 1
          ? `${stepPhrase} +${step.pointsEarned}`
          : `+${step.pointsEarned}`;
      this._showFloatingText(
        sumX / ptsCount,
        sumY / ptsCount,
        label,
        step.cascadeLevel > 1 ? '#ffe07a' : '#fff5e1',
        step.cascadeLevel > 1 ? '21px' : '18px'
      );

      this._transitionFsm(GAME_STATES.CLEARING);
      const clearPromises = [];
      for (const id of step.removedIds) {
        const view = this._crystalViews.get(id);
        if (!view) continue;
        clearPromises.push(
          view.animateClear(GAME_CONFIG.animation.clearDurationMs).then(() => {
            view.destroy();
            this._crystalViews.delete(id);
          })
        );
      }
      for (const stone of step.obstacleEvents.destroyedStoneCells) {
        const view = this._crystalViews.get(stone.id);
        if (!view) continue;
        clearPromises.push(
          view.animateClear(GAME_CONFIG.animation.clearDurationMs).then(() => {
            view.destroy();
            this._crystalViews.delete(stone.id);
          })
        );
      }
      for (const sp of step.rescuedSpirits) {
        const view = this._crystalViews.get(sp.id);
        if (!view) continue;
        const pt = this._cellCenter(sp.exitRow, sp.exitCol);
        this._showFloatingText(pt.x, pt.y - 16, 'Mbe Home!', '#82f094', '18px');
        this._emitBurst(pt.x, pt.y, 0x00a862, 8);
        clearPromises.push(
          view.animateClear(240).then(() => {
            view.destroy();
            this._crystalViews.delete(sp.id);
          })
        );
      }
      await Promise.all(clearPromises);
      if (epoch !== this._runEpoch || !this._boardManager) return;

      const { cellSize } = this._cellMetrics;
      if (Array.isArray(step.specialsCreated) && step.specialsCreated.length > 0) {
        for (const spec of step.specialsCreated) {
          const pt = this._cellCenter(spec.row, spec.col);
          const view = new Crystal(this, spec.crystal, pt.x, pt.y, cellSize, this._reducedMotion);
          this._attachCrystalMask(view);
          this._crystalViews.set(spec.id, view);
          view.animateSpawnIn(0);
          this._emitShockwave(pt.x, pt.y, 0xfef08a, 54, 280);
        }
      }

      this._renderAllObstaclesAndExitMarkers();
      this._checkObjectiveCompletions(step.objectivesAfterStep?.objectives);
      overlay?.updateHudStats({
        score: step.scoreAfterStep,
        objectives: step.objectivesAfterStep.objectives,
      });
      this._syncDataset();

      this._transitionFsm(GAME_STATES.FALLING);
      const motionPromises = [];
      for (const fall of step.falls) {
        const view = this._crystalViews.get(fall.id);
        if (!view) continue;
        const target = this._cellCenter(fall.toRow, fall.col);
        view.syncModel(fall.toRow, fall.col, target.x, target.y);
        motionPromises.push(view.animateFallTo(target.x, target.y, fall.distance, GAME_CONFIG.animation.fallBaseMs));
      }

      this._transitionFsm(GAME_STATES.REFILLING);
      for (const refill of step.refills) {
        const spawn = this._cellCenter(refill.spawnRow, refill.col);
        const target = this._cellCenter(refill.toRow, refill.col);
        const view = new Crystal(this, refill.crystal, spawn.x, spawn.y, cellSize, this._reducedMotion);
        this._attachCrystalMask(view);
        this._crystalViews.set(refill.id, view);
        view.syncModel(refill.toRow, refill.col, target.x, target.y);
        motionPromises.push(view.animateFallTo(target.x, target.y, refill.distance, GAME_CONFIG.animation.fallBaseMs));
      }

      await Promise.all(motionPromises);
      if (epoch !== this._runEpoch || !this._boardManager) return;

      if (i + 1 < outcome.steps.length) {
        this._transitionFsm(GAME_STATES.CASCADING);
      }
    }
  }

  _afterResolutionOutcome(outcome, caption) {
    this._transitionFsm(GAME_STATES.CHECKING_OBJECTIVES);
    this._renderAllObstaclesAndExitMarkers();

    let finalCaption = caption;
    if (outcome.shuffled) {
      this._renderAllCrystals(true);
      this._renderAllObstaclesAndExitMarkers();
      finalCaption = 'No valid moves left — board shuffled automatically';
      this.registry.get('audioManager')?.playShuffle();
    }

    const am = this.registry.get('achievementManager');
    am?.recordGameplayStats({
      cleared: outcome.totalCleared,
      maxCascade: outcome.cascadeCount,
      spiritsRescued: outcome.totalSpiritsRescued,
    });
    this._recordTurnRewards(outcome);
    this._setCaption(finalCaption);
    if (outcome.status === 'victory' || outcome.status === 'defeat' || outcome.status === 'defeat_time') {
      this._finishGame(outcome.status);
    } else {
      this._transitionFsm(GAME_STATES.IDLE);
    }
    this._busy = false;
    this._updateSubCaption();
    this._syncDataset();
  }

  async _executeTurn(a, b) {
    if (this._busy || this._paused || this._ended || !this._boardManager.isAdjacent(a, b)) return;
    const fsm = this.registry.get('fsm');
    if (fsm instanceof GameStateMachine && !fsm.canAcceptPlayerSwap()) return;

    this._busy = true;
    this._clearHint();

    const audio = this.registry.get('audioManager');
    const overlay = this.registry.get('overlayManager');

    const viewA = this._getCrystalViewAt(a.row, a.col);
    const viewB = this._getCrystalViewAt(b.row, b.col);
    if (!viewA || !viewB) {
      this._busy = false;
      return;
    }

    const posA = this._cellCenter(a.row, a.col);
    const posB = this._cellCenter(b.row, b.col);

    this._transitionFsm(GAME_STATES.SWAPPING);
    const outcome = this._boardManager.resolveTurn(a, b);
    this._transitionFsm(GAME_STATES.VALIDATING);

    const epoch = this._runEpoch;
    if (!outcome.valid) {
      audio?.playInvalidSwap();
      const midAX = posA.x + (posB.x - posA.x) * 0.56;
      const midAY = posA.y + (posB.y - posA.y) * 0.56;
      const midBX = posB.x + (posA.x - posB.x) * 0.56;
      const midBY = posB.y + (posA.y - posB.y) * 0.56;

      await Promise.all([
        viewA.animateInvalidSwap(midAX, midAY, 130),
        viewB.animateInvalidSwap(midBX, midBY, 130),
      ]);
      if (epoch !== this._runEpoch || !this._boardManager) return;

      this._setCaption(
        outcome.reason === 'locked'
          ? 'Blocked by obstacle — clear it first'
          : 'No match — swap reversed (moves unchanged)'
      );
      if (typeof document !== 'undefined') document.body.dataset.lastSwap = 'invalid';
      this._transitionFsm(GAME_STATES.IDLE);
      this._busy = false;
      this._syncDataset();
      return;
    }

    audio?.playSwap();
    viewA.syncModel(b.row, b.col, posB.x, posB.y);
    viewB.syncModel(a.row, a.col, posA.x, posA.y);
    await Promise.all([
      viewA.animateSwapTo(posB.x, posB.y, GAME_CONFIG.animation.swapDurationMs, true),
      viewB.animateSwapTo(posA.x, posA.y, GAME_CONFIG.animation.swapDurationMs, false),
    ]);
    if (epoch !== this._runEpoch || !this._boardManager) return;

    overlay?.updateHudStats({ moves: outcome.movesRemaining });
    this._lastCascadeCount = outcome.cascadeCount;
    this._syncDataset();

    await this._animateResolutionSteps(outcome, epoch);
    if (epoch !== this._runEpoch || !this._boardManager) return;

    const summaryCaption = outcome.totalSpiritsRescued > 0
      ? `Mbe reached home safely! (+${outcome.totalPoints})`
      : outcome.comboType
      ? `Omo! Special combo cleared ${outcome.totalCleared} tiles (+${outcome.totalPoints})`
      : outcome.cascadeCount > 1
      ? `${getComboPhrase(outcome.cascadeCount)} ×${outcome.cascadeCount} chain (+${outcome.totalPoints})`
      : outcome.totalSpecialsCreated > 0
      ? `Feast special crafted! (+${outcome.totalPoints})`
      : `Cleared ${outcome.totalCleared} tiles (+${outcome.totalPoints})`;

    if (typeof document !== 'undefined') {
      document.body.dataset.lastSwap = `valid:${outcome.totalCleared}:c${outcome.cascadeCount}`;
    }

    this._afterResolutionOutcome(outcome, summaryCaption);
  }

  _recordTurnRewards(outcome) {
    const rm = this.registry.get('rewardManager');
    const wm = this.registry.get('weeklyEventManager');
    const fragEarned = rm?.recordClearedCrystals(outcome.totalCleared) ?? 0;
    if (fragEarned > 0) {
      this._fragmentsFromPlay += fragEarned;
    }
    wm?.recordProgress({
      cleared: outcome.totalCleared,
      cascadesTriggered: outcome.cascadeCount > 1 ? outcome.cascadeCount - 1 : 0,
    });
  }

  _setCaption(text) {
    if (this._captionText) this._captionText.setText(text);
  }

  _updateSubCaption() {
    if (!this._subCaptionText || !this._boardManager) return;
    const moves = this._boardManager.validMoves.length;
    const prefix = this._isDaily ? this._level.name : `Stage ${this._levelNumber} · ${this._level.name}`;
    this._subCaptionText.setText(
      `${prefix} · ${moves} valid ${moves === 1 ? 'move' : 'moves'}`
    );
  }

  _syncDataset() {
    if (typeof document === 'undefined' || !this._boardManager) return;
    const fsm = this.registry.get('fsm');
    const summary = this._boardManager.objectiveManager.getSummary();
    document.body.dataset.level = this._isDaily ? 'daily' : String(this._levelNumber);
    document.body.dataset.isDaily = String(this._isDaily);
    document.body.dataset.worldId = String(this._world?.id ?? 1);
    document.body.dataset.worldKey = this._world?.key ?? 'emerald_valley';
    document.body.dataset.validMoves = String(this._boardManager.validMoves.length);
    document.body.dataset.movesRemaining = String(this._boardManager.movesRemaining);
    document.body.dataset.score = String(this._boardManager.score);
    document.body.dataset.cascades = String(this._lastCascadeCount);
    document.body.dataset.fsmState = fsm ? fsm.state : '';
    document.body.dataset.objectivesDone = `${summary.completedCount}/${summary.totalCount}`;
    document.body.dataset.corruptedLeft = String(
      this._boardManager.obstacleManager.countRemaining(OBSTACLE_TYPES.CORRUPTED)
    );
    document.body.dataset.spiritsLeft = String(
      this._boardManager.obstacleManager.countRemaining('spirit', this._boardManager.grid)
    );
    document.body.dataset.timeRemaining =
      summary.timeRemaining !== null ? String(Math.ceil(summary.timeRemaining)) : '';
    document.body.dataset.selectedCell = this._selectedPos
      ? `${this._selectedPos.row},${this._selectedPos.col}`
      : '';
    document.body.dataset.initialMatches = String(this._boardManager.hasInitialMatches());
  }
}
