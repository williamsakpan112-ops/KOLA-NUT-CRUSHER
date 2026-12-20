/**
 * Crystal Frontier — BootScene
 * Initializes core services, applies persisted settings, checks URL flags
 * (such as ?autostart=1), and hands off immediately to PreloadScene.
 */

import Phaser from 'phaser';
import { SCENE_KEYS } from '../data/config.js';

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: SCENE_KEYS.BOOT });
  }

  create() {
    const saveManager = this.registry.get('saveManager');
    const settings = saveManager ? saveManager.getSettings() : { reducedMotion: false };

    if (typeof document !== 'undefined') {
      document.body.dataset.state = 'loading';
      document.body.dataset.scene = SCENE_KEYS.BOOT;
      document.body.classList.toggle('reduced-motion', Boolean(settings.reducedMotion));
    }

    // Unlock audio on the very first pointer or keyboard gesture.
    const audioManager = this.registry.get('audioManager');
    if (audioManager) {
      this.input.once('pointerdown', () => audioManager.unlock());
    }

    this.scene.start(SCENE_KEYS.PRELOAD);
  }
}
