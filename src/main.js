/**
 * Kola Nut Crush — Application Entry Point
 * Bootstraps Phaser 3 with responsive portrait-first scaling (FIT + CENTER_BOTH),
 * wires shared core services into the game registry, and syncs the accessible
 * DOM overlay precisely to the rendered canvas rectangle.
 */

import './styles/main.css';
import Phaser from 'phaser';
import { AudioManager } from './audio/AudioManager.js';
import { GAME_CONFIG, PALETTE } from './data/config.js';
import { DESKTOP_CRAFT_PATTERN_URI } from './systems/ArtBackdropFactory.js';
import { BootScene } from './scenes/BootScene.js';
import { GameScene } from './scenes/GameScene.js';
import { MapScene } from './scenes/MapScene.js';
import { MenuScene } from './scenes/MenuScene.js';
import { PreloadScene } from './scenes/PreloadScene.js';
import { AchievementManager } from './systems/AchievementManager.js';
import { DailyChallengeManager } from './systems/DailyChallengeManager.js';
import { GameStateMachine } from './systems/GameStateMachine.js';
import { ProgressionManager } from './systems/ProgressionManager.js';
import { RewardManager } from './systems/RewardManager.js';
import { SaveManager } from './systems/SaveManager.js';
import { WeeklyEventManager } from './systems/WeeklyEventManager.js';
import { OverlayManager } from './ui/OverlayManager.js';

function applyDesktopBackdrop() {
  const backdropEl = document.getElementById('desktop-backdrop');
  if (backdropEl) {
    backdropEl.style.backgroundImage = `url("${DESKTOP_CRAFT_PATTERN_URI}")`;
    backdropEl.style.backgroundSize = '96px 96px';
    backdropEl.style.backgroundRepeat = 'repeat';
  }
}

function createPhaserConfig(parent) {
  return {
    type: Phaser.AUTO,
    parent,
    width: GAME_CONFIG.logicalWidth,
    height: GAME_CONFIG.logicalHeight,
    backgroundColor: PALETTE.pineShadow,
    antialias: true,
    roundPixels: true,
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: GAME_CONFIG.logicalWidth,
      height: GAME_CONFIG.logicalHeight,
      expandParent: false,
    },
    input: {
      activePointers: 2,
    },
    scene: [BootScene, PreloadScene, MenuScene, MapScene, GameScene],
  };
}

function syncOverlayBounds(game, overlayEl) {
  if (!game?.canvas || !overlayEl) return;
  const stageEl = document.getElementById('stage-frame');
  if (!stageEl) return;

  const canvasRect = game.canvas.getBoundingClientRect();
  const stageRect = stageEl.getBoundingClientRect();
  if (canvasRect.width <= 0 || canvasRect.height <= 0) return;

  overlayEl.style.left = `${canvasRect.left - stageRect.left}px`;
  overlayEl.style.top = `${canvasRect.top - stageRect.top}px`;
  overlayEl.style.width = `${canvasRect.width}px`;
  overlayEl.style.height = `${canvasRect.height}px`;
}

function bootCrystalFrontier() {
  const gameRoot = document.getElementById('game-root');
  const overlayRoot = document.getElementById('ui-overlay');
  if (!gameRoot || !overlayRoot) {
    throw new Error('Missing required #game-root or #ui-overlay container.');
  }

  applyDesktopBackdrop();

  const saveManager = new SaveManager();
  const audioManager = new AudioManager(saveManager);
  audioManager.bindLifecycle();
  const progressionManager = new ProgressionManager(saveManager);
  const rewardManager = new RewardManager(saveManager, progressionManager);
  const achievementManager = new AchievementManager(saveManager);
  const dailyChallengeManager = new DailyChallengeManager(saveManager);
  const weeklyEventManager = new WeeklyEventManager(saveManager);
  const fsm = new GameStateMachine();
  const overlayManager = new OverlayManager(overlayRoot, saveManager, audioManager);

  const game = new Phaser.Game(createPhaserConfig(gameRoot));

  // Register shared services before BootScene runs
  game.registry.set('saveManager', saveManager);
  game.registry.set('audioManager', audioManager);
  game.registry.set('progressionManager', progressionManager);
  game.registry.set('rewardManager', rewardManager);
  game.registry.set('achievementManager', achievementManager);
  game.registry.set('dailyChallengeManager', dailyChallengeManager);
  game.registry.set('weeklyEventManager', weeklyEventManager);
  game.registry.set('fsm', fsm);
  game.registry.set('overlayManager', overlayManager);

  const syncLayout = () => syncOverlayBounds(game, overlayRoot);
  game.scale.on(Phaser.Scale.Events.RESIZE, syncLayout);
  game.events.once(Phaser.Core.Events.READY, () => {
    syncLayout();
    requestAnimationFrame(syncLayout);
  });

  const onOrientationChange = () => setTimeout(syncLayout, 120);
  window.addEventListener('resize', syncLayout);
  window.addEventListener('orientationchange', onOrientationChange);

  // Clean up on hot disposal if ever mounted in a test harness
  window.addEventListener('beforeunload', () => {
    window.removeEventListener('resize', syncLayout);
    window.removeEventListener('orientationchange', onOrientationChange);
    game.scale.off(Phaser.Scale.Events.RESIZE, syncLayout);
    audioManager.destroy();
    overlayManager.destroy();
  }, { once: true });

  return game;
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootCrystalFrontier, { once: true });
  } else {
    bootCrystalFrontier();
  }
}
