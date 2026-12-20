/**
 * Crystal Frontier — PreloadScene
 * Drives the visual loading screen from real Phaser loader progress events,
 * loads image assets (bundled via Vite for GitHub Pages compatibility),
 * and bakes high-DPI procedural crystal & particle textures.
 */

import Phaser from 'phaser';
import valleyPortraitUrl from '../assets/images/emerald_valley_portrait_1797712049806.jpg';
import mountainsPortraitUrl from '../assets/images/crystal_mountains_portrait_1797717197127.jpg';
import ruinsPortraitUrl from '../assets/images/forgotten_ruins_portrait_1797717196300.jpg';
import sunkenPortraitUrl from '../assets/images/sunken_kingdom_portrait_1797717200954.jpg';
import skyboundPortraitUrl from '../assets/images/skybound_empire_portrait_1797717199304.jpg';
import { ASSET_KEYS, GAME_CONFIG, PALETTE, SCENE_KEYS } from '../data/config.js';
import { bakeAllFoundationTextures } from '../systems/CrystalTextureFactory.js';

export class PreloadScene extends Phaser.Scene {
  constructor() {
    super({ key: SCENE_KEYS.PRELOAD });
    this._startTime = 0;
  }

  preload() {
    this._startTime = performance.now();
    if (typeof document !== 'undefined') {
      document.body.dataset.state = 'loading';
      document.body.dataset.scene = SCENE_KEYS.PRELOAD;
    }

    const overlay = this.registry.get('overlayManager');
    if (overlay) {
      overlay.showLoading();
    }

    this._buildLoadingCanvas();

    this.load.on('progress', (value) => {
      const pct = Math.round(value * 100);
      this._updateProgressBar(value, pct);
    });

    this.load.on('fileprogress', (file) => {
      if (this._statusText && file?.key) {
        this._statusText.setText(`Preparing ${file.key.replace(/_/g, ' ')}...`);
      }
    });

    this.load.on('loaderror', (file) => {
      if (this._statusText && file?.key) {
        this._statusText.setText(`Continuing without ${file.key}`);
      }
    });

    // All 5 distinct world background portraits
    this.load.image(ASSET_KEYS.VALLEY_PORTRAIT, valleyPortraitUrl);
    this.load.image(ASSET_KEYS.MOUNTAINS_PORTRAIT, mountainsPortraitUrl);
    this.load.image(ASSET_KEYS.RUINS_PORTRAIT, ruinsPortraitUrl);
    this.load.image(ASSET_KEYS.SUNKEN_PORTRAIT, sunkenPortraitUrl);
    this.load.image(ASSET_KEYS.SKYBOUND_PORTRAIT, skyboundPortraitUrl);
  }

  create() {
    // Bake crisp procedural crystal sprites, tiles, obstacles, spirits, and glow particles.
    bakeAllFoundationTextures(this);
    this._updateProgressBar(1, 100);
    if (this._statusText) {
      this._statusText.setText('Ready');
    }

    const elapsed = performance.now() - this._startTime;
    const remaining = Math.max(0, GAME_CONFIG.animation.minPreloadDisplayMs - elapsed);

    const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const autostart = params?.get('autostart') === '1';
    const viewParam = params?.get('view');
    const nextScene =
      viewParam === 'map'
        ? SCENE_KEYS.MAP
        : autostart
        ? SCENE_KEYS.GAME
        : SCENE_KEYS.MENU;

    this.time.delayedCall(remaining, () => {
      this.cameras.main.fadeOut(GAME_CONFIG.animation.sceneFadeMs, 7, 23, 19);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
        this.scene.start(nextScene);
      });
    });
  }

  _buildLoadingCanvas() {
    const { width, height } = this.scale;
    const cx = width / 2;
    const cy = height / 2;

    // Deep forest radial atmosphere
    const bg = this.add.graphics();
    bg.fillGradientStyle(0x0d2b24, 0x0d2b24, 0x061511, 0x061511, 1);
    bg.fillRect(0, 0, width, height);

    // Soft radial aura behind the crest (smooth falloff, no hard ring edges)
    const auraKey = 'preload_soft_aura';
    if (!this.textures.exists(auraKey)) {
      const auraTex = this.textures.createCanvas(auraKey, 360, 360);
      const actx = auraTex.getContext();
      const grad = actx.createRadialGradient(180, 180, 10, 180, 180, 178);
      grad.addColorStop(0, 'rgba(232, 184, 86, 0.20)');
      grad.addColorStop(0.32, 'rgba(45, 212, 191, 0.14)');
      grad.addColorStop(0.68, 'rgba(20, 59, 50, 0.05)');
      grad.addColorStop(1, 'rgba(6, 21, 17, 0)');
      actx.fillStyle = grad;
      actx.fillRect(0, 0, 360, 360);
      auraTex.refresh();
    }
    this.add.image(cx, cy - 76, auraKey).setBlendMode(Phaser.BlendModes.ADD);

    // Sculpted diamond crystal crest
    const emblem = this.add.graphics();
    emblem.setPosition(cx, cy - 76);
    emblem.fillStyle(0x1f7a68, 1);
    emblem.beginPath();
    emblem.moveTo(0, -54);
    emblem.lineTo(38, -4);
    emblem.lineTo(0, 54);
    emblem.lineTo(-38, -4);
    emblem.closePath();
    emblem.fillPath();

    emblem.fillStyle(0x2dd4bf, 0.85);
    emblem.beginPath();
    emblem.moveTo(0, -40);
    emblem.lineTo(24, -4);
    emblem.lineTo(0, 18);
    emblem.lineTo(-24, -4);
    emblem.closePath();
    emblem.fillPath();

    emblem.lineStyle(2.5, 0xe8b856, 0.95);
    emblem.beginPath();
    emblem.moveTo(0, -54);
    emblem.lineTo(38, -4);
    emblem.lineTo(0, 54);
    emblem.lineTo(-38, -4);
    emblem.closePath();
    emblem.strokePath();

    this.tweens.add({
      targets: emblem,
      y: cy - 82,
      duration: 1400,
      ease: 'Sine.easeInOut',
      yoyo: true,
      repeat: -1,
    });

    this.add
      .text(cx, cy + 16, 'CRYSTAL FRONTIER', {
        fontFamily: 'Cinzel, Georgia, serif',
        fontSize: '30px',
        fontStyle: 'bold',
        color: PALETTE.ivory,
        letterSpacing: 3,
      })
      .setOrigin(0.5);

    this.add
      .text(cx, cy + 52, 'World 1 · Emerald Valley', {
        fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
        fontSize: '14px',
        color: PALETTE.mistText,
      })
      .setOrigin(0.5);

    // Progress bar geometry
    const barW = 300;
    const barH = 10;
    this._barX = cx - barW / 2;
    this._barY = cy + 104;
    this._barW = barW;
    this._barH = barH;

    const track = this.add.graphics();
    track.fillStyle(0x0b221d, 0.95);
    track.fillRoundedRect(this._barX - 3, this._barY - 3, barW + 6, barH + 6, 8);
    track.lineStyle(1.5, 0x2a6254, 0.9);
    track.strokeRoundedRect(this._barX - 3, this._barY - 3, barW + 6, barH + 6, 8);

    this._barFill = this.add.graphics();
    this._updateProgressBar(0.08, 8);

    this._percentText = this.add
      .text(cx, this._barY + 34, '8%', {
        fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
        fontSize: '14px',
        fontStyle: '600',
        color: PALETTE.sunstoneGold,
      })
      .setOrigin(0.5);

    this._statusText = this.add
      .text(cx, this._barY + 60, 'Loading sanctuary assets...', {
        fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
        fontSize: '12px',
        color: PALETTE.mistText,
      })
      .setOrigin(0.5);
  }

  _updateProgressBar(value, pct) {
    if (!this._barFill) return;
    const clamped = Phaser.Math.Clamp(value, 0, 1);
    this._barFill.clear();
    const fillW = Math.max(8, this._barW * clamped);
    this._barFill.fillGradientStyle(0x2dd4bf, 0xe8b856, 0x2dd4bf, 0xe8b856, 1);
    this._barFill.fillRoundedRect(this._barX, this._barY, fillW, this._barH, 5);
    if (this._percentText) {
      this._percentText.setText(`${pct}%`);
    }
  }
}
