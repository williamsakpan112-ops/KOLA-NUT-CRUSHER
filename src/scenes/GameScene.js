/**
 * Crystal Frontier — GameScene
 * Orchestrates the full decoupled match-3 puzzle engine:
 *   - BoardManager + MatchDetector + SwapManager + GravityManager
 *   - ObstacleManager (ice, stone, locked, corrupted, magical vines, multi-layer)
 *   - ObjectiveManager (collection, blight clearing, spirit rescue, score, move limit, timer)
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
import { getWorldById } from '../data/worlds.js';
import { detectNewlyCompletedObjectives } from '../audio/audioProfiles.js';
import { Crystal } from '../entities/Crystal.js';
import { BoardManager } from '../systems/BoardManager.js';
import { GAME_STATES, GameStateMachine } from '../systems/GameStateMachine.js';
import { OBSTACLE_TYPES } from '../systems/ObstacleManager.js';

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

    this._transitioning = false;
    this._paused = false;
    this._busy = false;
    this._ended = false;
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

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this._cleanupInput());
    this.cameras.main.fadeIn(GAME_CONFIG.animation.sceneFadeMs, 7, 23, 19);
  }

  _setupLevel(levelNumber, isDaily = false) {
    this._clearDynamicBoardObjects();
    this._cleanupInput();

    this._transitioning = false;
    this._paused = false;
    this._busy = false;
    this._ended = false;
    this._selectedPos = null;
    this._hoveredPos = null;
    this._hintMove = null;
    this._dragState = null;
    this._armedBooster = null;
    this._lastCascadeCount = 0;
    this._lastDisplayedSecond = null;
    this._particlePool = [];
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
    this._reducedMotion = Boolean(saveManager?.getSettings().reducedMotion);
    const audioInit = this.registry.get('audioManager');
    audioInit?.setMusicDucked(false);
    audioInit?.startWorldMusic(this._world.key);

    const fsm = this.registry.get('fsm');
    if (fsm instanceof GameStateMachine) {
      if (fsm.is(GAME_STATES.PAUSED)) fsm.resume();
      if (!fsm.is(GAME_STATES.INITIALIZING)) {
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

    this.cameras.main.fadeOut(GAME_CONFIG.animation.sceneFadeMs, 7, 23, 19);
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

    this.cameras.main.fadeOut(GAME_CONFIG.animation.sceneFadeMs, 7, 23, 19);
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

    const crystalName = CRYSTAL_TYPE_MAP[hint.crystalTypes[0]]?.name ?? 'crystals';
    this._setCaption(
      `Hint: swap (${hint.a.row + 1},${hint.a.col + 1}) with (${hint.b.row + 1},${hint.b.col + 1}) for ${crystalName}`
    );
    this.registry.get('audioManager')?.playSelect();
  }

  regenerateBoard() {
    if (this._busy || this._transitioning) return;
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
      this._setCaption('No charges remaining for this booster');
      return;
    }

    // Instant boosters
    if (boosterId === 'extraMove') {
      if (!this._consumeBooster('extraMove')) return;
      const updated = this._boardManager.addExtraMoves(5, 15);
      audio?.playWorldUnlock();
      this._setCaption('+5 Extra Moves added!');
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
      this._setCaption('Board shuffled!');
      overlay?.updateHudStats({
        boosters: saveManager.data.boosters,
        armedBooster: null,
      });
      this._syncDataset();
      return;
    }

    // Targeted / armed boosters (hammer, crystalSwap, energyPulse)
    this._clearSelection();
    this._clearHint();
    if (this._armedBooster === boosterId) {
      this._armedBooster = null;
      this._setCaption('Booster cancelled');
    } else {
      this._armedBooster = boosterId;
      audio?.playSelect();
      const hints = {
        hammer: 'Hammer armed — tap any tile or obstacle to smash',
        energyPulse: 'Pulse armed — tap any tile to clear its row & column',
        crystalSwap: 'Swap armed — select two adjacent crystals to force-swap',
      };
      this._setCaption(hints[boosterId] ?? 'Select a target tile');
    }
    overlay?.updateHudStats({ armedBooster: this._armedBooster });
  }

  useExtraMovesRescue() {
    if (!this._ended) return;
    if (!this._consumeBooster('extraMove')) return;

    this._ended = false;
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
    if (key === 'reducedMotion') {
      const saveManager = this.registry.get('saveManager');
      this._reducedMotion = Boolean(saveManager?.getSettings().reducedMotion);
      if (typeof document !== 'undefined') {
        document.body.classList.toggle('reduced-motion', this._reducedMotion);
      }
      for (const view of this._crystalViews.values()) {
        view.setReducedMotion(this._reducedMotion);
      }
    } else if (key === 'music') {
      this.registry.get('audioManager')?.syncMusicSetting();
    }
  }

  _buildStageBackground() {
    const { width, height } = this.scale;
    const bgKey = this._world?.backgroundKey ?? ASSET_KEYS.VALLEY_PORTRAIT;
    const dimColor = this._world?.palette?.dimTint ?? 0x061612;

    if (this.textures.exists(bgKey)) {
      const bg = this.add.image(width / 2, height / 2, bgKey);
      const coverScale = Math.max(width / bg.width, height / bg.height);
      bg.setScale(coverScale);
    } else {
      const fallback = this.add.graphics();
      fallback.fillGradientStyle(0x133830, 0x133830, 0x071713, 0x071713, 1);
      fallback.fillRect(0, 0, width, height);
    }

    const wash = this.add.graphics();
    wash.fillStyle(dimColor, 0.56);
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

    const frame = this.add.graphics();
    frame.fillStyle(0x05130f, 0.52);
    frame.fillRoundedRect(
      boardX - innerPad,
      boardY - innerPad + 6,
      gridW + innerPad * 2,
      gridH + innerPad * 2,
      20
    );
    const panelHex = Number.parseInt((this._world?.palette?.panel ?? '#12322b').replace('#', ''), 16);
    const borderHex = Number.parseInt((this._world?.palette?.border ?? '#c89b45').replace('#', ''), 16);
    frame.fillStyle(panelHex, 0.92);
    frame.fillRoundedRect(
      boardX - innerPad,
      boardY - innerPad,
      gridW + innerPad * 2,
      gridH + innerPad * 2,
      20
    );
    frame.lineStyle(2.5, borderHex, 0.78);
    frame.strokeRoundedRect(
      boardX - innerPad,
      boardY - innerPad,
      gridW + innerPad * 2,
      gridH + innerPad * 2,
      20
    );

    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        const { x, y } = this._cellCenter(row, col);
        const cellBg = this.add.image(x, y, ASSET_KEYS.BOARD_CELL);
        cellBg.setDisplaySize(cellSize, cellSize);
        cellBg.setDepth(1);
        if ((row + col) % 2 === 1) {
          cellBg.setAlpha(0.76);
        }
      }
    }

    this._exitMarkerGraphics = this.add.graphics().setDepth(1.5);

    const maskShape = this.make.graphics();
    maskShape.fillStyle(0xffffff);
    maskShape.fillRoundedRect(boardX - 6, boardY - 6, gridW + 12, gridH + 12, 12);
    this._boardMask = maskShape.createGeometryMask();

    this._selectionRing = this.add.graphics().setDepth(6.5).setVisible(false);
    this._focusRing = this.add.graphics().setDepth(6.5).setVisible(false);
    this._hintRing = this.add.graphics().setDepth(6.5).setVisible(false);

    this._captionText = this.add
      .text(width / 2, boardY + gridH + innerPad + 30, '', {
        fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
        fontSize: '13.5px',
        color: PALETTE.ivory,
        align: 'center',
        wordWrap: { width: width - 48, useAdvancedWrap: true },
      })
      .setOrigin(0.5);

    this._subCaptionText = this.add
      .text(width / 2, boardY + gridH + innerPad + 56, '', {
        fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
        fontSize: '11.5px',
        color: PALETTE.mistText,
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
        const baseY = boardY + gridH + 5;
        this._exitMarkerGraphics.fillStyle(0x2dd4bf, 0.9);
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
        stroke: '#071713',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(6.2);
    this._layerBadges.set(key, badge);
  }

  _buildParticlePool() {
    for (let i = 0; i < 64; i += 1) {
      const p = this.add.image(0, 0, ASSET_KEYS.PARTICLE_GLOW);
      p.setBlendMode(Phaser.BlendModes.ADD);
      p.setVisible(false);
      p.setDepth(10);
      this._particlePool.push(p);
    }
  }

  _crystalTintHex(type) {
    const raw = CRYSTAL_TYPE_MAP[type]?.hex;
    if (!raw) return 0xffe07a;
    return Number.parseInt(raw.replace('#', ''), 16);
  }

  _shakeBoard(intensityPx = 3, durationMs = 110) {
    if (this._reducedMotion || !this.cameras?.main) return;
    const ratio = Math.min(0.0085, intensityPx / Math.max(this.scale.width, 540));
    this.cameras.main.shake(durationMs, ratio);
  }

  _emitShockwave(x, y, tintHex = 0xffe07a, maxRadius = 64, durationMs = 340) {
    if (this._reducedMotion) return;
    const ring = this.add.graphics().setDepth(9.5);
    ring.setPosition(x, y);
    const state = { progress: 0 };
    this.tweens.add({
      targets: state,
      progress: 1,
      duration: durationMs,
      ease: 'Cubic.easeOut',
      onUpdate: () => {
        const t = state.progress;
        const r = 10 + (maxRadius - 10) * t;
        const alpha = (1 - t) * 0.85;
        ring.clear();
        ring.lineStyle(Math.max(1.2, 4.5 * (1 - t)), tintHex, alpha);
        ring.strokeCircle(0, 0, r);
      },
      onComplete: () => ring.destroy(),
    });
  }

  _emitCrossBeam(row, col, tintHex = 0x2dd4bf) {
    if (this._reducedMotion || !this._cellMetrics) return;
    const { boardX, boardY, gridW, gridH, cellSize } = this._cellMetrics;
    const center = this._cellCenter(row, col);

    const hBeam = this.add.rectangle(boardX + gridW / 2, center.y, gridW + 12, cellSize * 0.56, tintHex, 0.82);
    hBeam.setBlendMode(Phaser.BlendModes.ADD).setDepth(9.2);

    const vBeam = this.add.rectangle(center.x, boardY + gridH / 2, cellSize * 0.56, gridH + 12, tintHex, 0.82);
    vBeam.setBlendMode(Phaser.BlendModes.ADD).setDepth(9.2);

    this.tweens.add({
      targets: hBeam,
      scaleY: 0.08,
      alpha: 0,
      duration: 320,
      ease: 'Cubic.easeOut',
      onComplete: () => hBeam.destroy(),
    });
    this.tweens.add({
      targets: vBeam,
      scaleX: 0.08,
      alpha: 0,
      duration: 320,
      ease: 'Cubic.easeOut',
      onComplete: () => vBeam.destroy(),
    });
  }

  _checkObjectiveCompletions(objectives) {
    if (!Array.isArray(objectives)) return;
    const newlyDone = detectNewlyCompletedObjectives(objectives, this._announcedObjectives);
    if (newlyDone.length === 0) return;

    this.registry.get('audioManager')?.playObjectiveComplete();
    const { width } = this.scale;
    const topY = (this._cellMetrics?.boardY ?? 180) + 26;
    const label = newlyDone.length > 1 ? 'Goals Complete!' : `${newlyDone[0].label} Complete!`;
    this._showFloatingText(width / 2, topY, label, '#7df5e2', '19px');
    this._emitShockwave(width / 2, topY, 0x2dd4bf, 92, 420);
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
    const colors = [0xfcd34d, 0x2dd4bf, 0xffe07a, 0x99f6e4];
    for (let i = 0; i < 4; i += 1) {
      this.time.delayedCall(i * 150, () => {
        if (!this.scene?.isActive()) return;
        const bx = boardX + gridW * (0.2 + Math.random() * 0.6);
        const by = boardY + gridH * (0.2 + Math.random() * 0.55);
        const color = colors[i % colors.length];
        this._emitBurst(bx, by, color, 8);
        this._emitShockwave(bx, by, color, 78, 420);
      });
    }
  }

  _emitBurst(x, y, tintHex = 0xffe07a, count = 5) {
    if (this._reducedMotion) return;
    let emitted = 0;
    for (const p of this._particlePool) {
      if (p.visible) continue;
      const angle = (Math.PI * 2 * emitted) / count + Math.random() * 0.45;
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
      if (emitted >= count) break;
    }
  }

  _showFloatingText(x, y, label, color = PALETTE.sunstoneGold, fontSize = '17px') {
    const txt = this.add
      .text(x, y, label, {
        fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
        fontSize,
        fontStyle: 'bold',
        color,
        stroke: '#061511',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(12);

    this.tweens.add({
      targets: txt,
      y: y - (this._reducedMotion ? 8 : 38),
      alpha: 0,
      duration: this._reducedMotion ? 360 : 680,
      ease: 'Cubic.easeOut',
      onComplete: () => txt.destroy(),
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
            ? 'Stone barrier — match adjacent crystals or use Hammer'
            : 'Locked crystal — match or break its barrier first'
        );
        this.registry.get('audioManager')?.playInvalidSwap();
        return;
      }

      this._focusRing?.setVisible(false);
      this._focusPos = { ...cell };
      this._dragState = {
        startX: pointer.x,
        startY: pointer.y,
        cell,
        swapped: false,
      };

      if (this._selectedPos) {
        if (this._selectedPos.row === cell.row && this._selectedPos.col === cell.col) {
          this._clearSelection();
          this._dragState = null;
          return;
        }
        if (this._boardManager.isAdjacent(this._selectedPos, cell)) {
          const from = { ...this._selectedPos };
          this._dragState = null;
          this._clearSelection();
          if (this._armedBooster === 'crystalSwap') {
            this._armedBooster = null;
            this._executeForceSwap(from, cell);
          } else {
            this._executeTurn(from, cell);
          }
          return;
        }
      }

      this._selectCell(cell);
    };

    this._onPointerMove = (pointer) => {
      if (this._paused || this._transitioning || this._ended) return;
      const hoverCell = this._pointerToCell(pointer.x, pointer.y);
      this._updateHover(hoverCell);

      if (!this._dragState || this._dragState.swapped || this._busy || !pointer.isDown) return;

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
      this._executeTurn(from, { row: targetRow, col: targetCol });
    };

    this._onPointerUp = () => {
      this._dragState = null;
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
          this._executeTurn(from, next);
        } else {
          this._focusPos = next;
          this._drawFocusRing(next);
        }
      } else if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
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
      const def = CRYSTAL_TYPE_MAP[model.type];
      if (def) {
        this._setCaption(`${def.name} selected — swap with an adjacent gem`);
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
    this._hintRing.lineStyle(3, 0x2dd4bf, 0.96);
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
    this._focusRing.lineStyle(2, 0x2dd4bf, 0.9);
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
    if (!this._consumeBooster(boosterId)) return;

    const saveManager = this.registry.get('saveManager');
    const overlay = this.registry.get('overlayManager');
    const audio = this.registry.get('audioManager');
    overlay?.updateHudStats({
      boosters: saveManager.data.boosters,
      armedBooster: null,
    });

    this._busy = true;
    const blastType = boosterId === 'energyPulse' ? 'pulse' : 'hammer';
    const outcome = this._boardManager.triggerSpecialBlast({
      type: blastType,
      row: cell.row,
      col: cell.col,
      damage: 1,
      consumeMove: false,
    });

    const centerPt = this._cellCenter(cell.row, cell.col);
    if (blastType === 'pulse') {
      this._setCaption('Energy Pulse activated!');
      this._emitCrossBeam(cell.row, cell.col, 0x2dd4bf);
      this._emitShockwave(centerPt.x, centerPt.y, 0x2dd4bf, 96, 380);
      this._emitBurst(centerPt.x, centerPt.y, 0x2dd4bf, 12);
      this._shakeBoard(4.5, 160);
    } else {
      this._setCaption('Hammer smash!');
      this._emitShockwave(centerPt.x, centerPt.y, 0xfcd34d, 74, 300);
      this._emitBurst(centerPt.x, centerPt.y, 0xfcd34d, 10);
      this._shakeBoard(3.8, 125);
    }
    audio?.playSpecialPiece(blastType);

    await this._animateResolutionSteps(outcome);
    this._afterResolutionOutcome(outcome, boosterId === 'energyPulse' ? 'Energy Pulse cleared row & column!' : 'Hammer smashed tile!');
  }

  async _executeForceSwap(a, b) {
    if (this._busy || this._paused || this._ended) return;
    if (!this._consumeBooster('crystalSwap')) return;

    const saveManager = this.registry.get('saveManager');
    const overlay = this.registry.get('overlayManager');
    const audio = this.registry.get('audioManager');
    overlay?.updateHudStats({
      boosters: saveManager.data.boosters,
      armedBooster: null,
    });

    this._busy = true;
    const viewA = this._getCrystalViewAt(a.row, a.col);
    const viewB = this._getCrystalViewAt(b.row, b.col);
    const posA = this._cellCenter(a.row, a.col);
    const posB = this._cellCenter(b.row, b.col);

    const outcome = this._boardManager.forceSwapAndResolve(a, b);
    if (!outcome.valid) {
      this._busy = false;
      return;
    }

    audio?.playSpecialPiece('swap');
    if (viewA && viewB) {
      viewA.syncModel(b.row, b.col, posB.x, posB.y);
      viewB.syncModel(a.row, a.col, posA.x, posA.y);
      await Promise.all([
        viewA.animateSwapTo(posB.x, posB.y, GAME_CONFIG.animation.swapDurationMs, true),
        viewB.animateSwapTo(posA.x, posA.y, GAME_CONFIG.animation.swapDurationMs, false),
      ]);
    }

    await this._animateResolutionSteps(outcome);
    this._afterResolutionOutcome(outcome, 'Force swap complete!');
  }

  async _animateResolutionSteps(outcome) {
    const audio = this.registry.get('audioManager');
    const overlay = this.registry.get('overlayManager');
    for (let i = 0; i < outcome.steps.length; i += 1) {
      const step = outcome.steps[i];
      this._transitionFsm(GAME_STATES.MATCHING);
      audio?.playCascadeMatch(
        Math.max(3, step.removedIds.length + step.obstacleEvents.damaged.length),
        step.cascadeLevel
      );

      let sumX = 0;
      let sumY = 0;
      const ptsCount = step.matches.matchedCells.length || 1;
      for (const cell of step.matches.matchedCells) {
        const pt = this._cellCenter(cell.row, cell.col);
        sumX += pt.x;
        sumY += pt.y;
        const modelAtCell = this._crystalViews.get(cell.id);
        const burstTint =
          step.cascadeLevel > 1
            ? 0x2dd4bf
            : this._crystalTintHex(modelAtCell?.type ?? cell.type);
        this._emitBurst(pt.x, pt.y, burstTint, step.cascadeLevel > 1 ? 6 : 4);
      }

      if (step.cascadeLevel >= 2) {
        this._emitShockwave(sumX / ptsCount, sumY / ptsCount, step.cascadeLevel >= 3 ? 0xfcd34d : 0x2dd4bf, 72 + Math.min(36, step.cascadeLevel * 12), 340);
        this._shakeBoard(Math.min(4.2, 1.8 + step.cascadeLevel * 0.7), 115);
      } else if (step.removedIds.length >= 4) {
        this._emitShockwave(sumX / ptsCount, sumY / ptsCount, 0xffe07a, 62, 280);
        this._shakeBoard(2.2, 90);
      }

      this._showFloatingText(sumX / ptsCount, sumY / ptsCount, `+${step.pointsEarned}`, '#fde077', '17px');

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
        clearPromises.push(
          view.animateClear(240).then(() => {
            view.destroy();
            this._crystalViews.delete(sp.id);
          })
        );
      }
      await Promise.all(clearPromises);

      this._renderAllObstaclesAndExitMarkers();
      this._checkObjectiveCompletions(step.objectivesAfterStep?.objectives);
      overlay?.updateHudStats({
        score: step.scoreAfterStep,
        objectives: step.objectivesAfterStep.objectives,
      });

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
      const { cellSize } = this._cellMetrics;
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
    }
  }

  _afterResolutionOutcome(outcome, caption) {
    this._renderAllObstaclesAndExitMarkers();
    const am = this.registry.get('achievementManager');
    am?.recordGameplayStats({
      cleared: outcome.totalCleared,
      maxCascade: outcome.cascadeCount,
      spiritsRescued: outcome.totalSpiritsRescued,
    });
    this._recordTurnRewards(outcome);
    this._setCaption(caption);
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

    overlay?.updateHudStats({ moves: outcome.movesRemaining });
    this._lastCascadeCount = outcome.cascadeCount;
    this._syncDataset();

    for (let i = 0; i < outcome.steps.length; i += 1) {
      const step = outcome.steps[i];
      this._transitionFsm(GAME_STATES.MATCHING);
      this._setCaption(
        step.cascadeLevel > 1
          ? `Cascade ×${step.cascadeLevel}!`
          : `Matching ${step.removedIds.length} crystals...`
      );
      audio?.playCascadeMatch(
        Math.max(3, step.removedIds.length + step.obstacleEvents.damaged.length),
        step.cascadeLevel
      );

      let sumX = 0;
      let sumY = 0;
      const ptsCount = step.matches.matchedCells.length || 1;
      for (const cell of step.matches.matchedCells) {
        const pt = this._cellCenter(cell.row, cell.col);
        sumX += pt.x;
        sumY += pt.y;
        this._emitBurst(pt.x, pt.y, step.cascadeLevel > 1 ? 0x2dd4bf : 0xffe07a, 4);
      }

      // Highlight damaged obstacles & destroyed stones
      for (const dmg of step.obstacleEvents.damaged) {
        const pt = this._cellCenter(dmg.row, dmg.col);
        const burstColor =
          dmg.type === OBSTACLE_TYPES.CORRUPTED
            ? 0xc084fc
            : dmg.type === OBSTACLE_TYPES.ICE
            ? 0x7dd3fc
            : dmg.type === OBSTACLE_TYPES.VINES
            ? 0x4ade80
            : 0xfde047;
        this._emitBurst(pt.x, pt.y, burstColor, dmg.destroyed ? 6 : 3);
      }

      const cx = sumX / ptsCount;
      const cy = sumY / ptsCount;
      const label =
        step.cascadeLevel > 1
          ? `+${step.pointsEarned} · ×${step.cascadeLevel}`
          : `+${step.pointsEarned}`;
      this._showFloatingText(
        cx,
        cy,
        label,
        step.cascadeLevel > 1 ? '#5eead4' : '#fde077',
        step.cascadeLevel > 1 ? '20px' : '17px'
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
        this._showFloatingText(pt.x, pt.y - 16, 'Rescued!', '#99f6e4', '16px');
        this._emitBurst(pt.x, pt.y, 0x5eead4, 8);
        clearPromises.push(
          view.animateClear(240).then(() => {
            view.destroy();
            this._crystalViews.delete(sp.id);
          })
        );
      }
      await Promise.all(clearPromises);

      this._renderAllObstaclesAndExitMarkers();
      this._checkObjectiveCompletions(step.objectivesAfterStep?.objectives);
      overlay?.updateHudStats({
        score: step.scoreAfterStep,
        objectives: step.objectivesAfterStep.objectives,
      });

      this._transitionFsm(GAME_STATES.FALLING);
      const motionPromises = [];
      for (const fall of step.falls) {
        const view = this._crystalViews.get(fall.id);
        if (!view) continue;
        const target = this._cellCenter(fall.toRow, fall.col);
        view.syncModel(fall.toRow, fall.col, target.x, target.y);
        motionPromises.push(
          view.animateFallTo(target.x, target.y, fall.distance, GAME_CONFIG.animation.fallBaseMs)
        );
      }

      this._transitionFsm(GAME_STATES.REFILLING);
      const { cellSize } = this._cellMetrics;
      for (const refill of step.refills) {
        const spawn = this._cellCenter(refill.spawnRow, refill.col);
        const target = this._cellCenter(refill.toRow, refill.col);
        const view = new Crystal(
          this,
          refill.crystal,
          spawn.x,
          spawn.y,
          cellSize,
          this._reducedMotion
        );
        this._attachCrystalMask(view);
        this._crystalViews.set(refill.id, view);
        view.syncModel(refill.toRow, refill.col, target.x, target.y);
        motionPromises.push(
          view.animateFallTo(target.x, target.y, refill.distance, GAME_CONFIG.animation.fallBaseMs)
        );
      }

      await Promise.all(motionPromises);

      if (i + 1 < outcome.steps.length) {
        this._transitionFsm(GAME_STATES.CASCADING);
      }
    }

    this._transitionFsm(GAME_STATES.CHECKING_OBJECTIVES);
    this._renderAllObstaclesAndExitMarkers();

    if (outcome.shuffled) {
      this._renderAllCrystals(true);
      this._renderAllObstaclesAndExitMarkers();
      this._setCaption('No valid moves left — board shuffled automatically');
      audio?.playShuffle();
    } else if (outcome.totalSpiritsRescued > 0) {
      this._setCaption(`Rescued ${outcome.totalSpiritsRescued} forest spirit! (+${outcome.totalPoints})`);
    } else if (outcome.cascadeCount > 1) {
      this._setCaption(
        `Cascade ×${outcome.cascadeCount}! Cleared ${outcome.totalCleared} crystals (+${outcome.totalPoints})`
      );
    } else {
      this._setCaption(`Cleared ${outcome.totalCleared} crystals (+${outcome.totalPoints})`);
    }

    if (typeof document !== 'undefined') {
      document.body.dataset.lastSwap = `valid:${outcome.totalCleared}:c${outcome.cascadeCount}`;
    }

    this.registry.get('achievementManager')?.recordGameplayStats({
      cleared: outcome.totalCleared,
      maxCascade: outcome.cascadeCount,
      spiritsRescued: outcome.totalSpiritsRescued,
    });
    this._recordTurnRewards(outcome);

    if (outcome.status === 'victory' || outcome.status === 'defeat' || outcome.status === 'defeat_time') {
      this._finishGame(outcome.status);
    } else {
      this._transitionFsm(GAME_STATES.IDLE);
    }

    this._busy = false;
    this._updateSubCaption();
    this._syncDataset();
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
