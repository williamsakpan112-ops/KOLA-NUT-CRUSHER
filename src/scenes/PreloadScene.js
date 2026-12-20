/**
 * Kola Nut Crush — PreloadScene
 * Drives the visual loading screen from real Phaser loader progress events,
 * eagerly loads Lagos Market (menu) & Eastern Village (World 1) artwork,
 * and bakes high-DPI procedural Nigerian feast tile & particle textures.
 */

import Phaser from 'phaser';
import easternVillagePortraitUrl from '../assets/images/eastern_village_portrait.webp';
import lagosMarketBackdropUrl from '../assets/images/lagos_market_sunset_backdrop.webp';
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
        const label =
          file.key === ASSET_KEYS.MENU_BACKDROP
            ? 'Lagos Market'
            : file.key === ASSET_KEYS.VALLEY_PORTRAIT
            ? 'Eastern Village'
            : file.key.replace(/_/g, ' ');
        this._statusText.setText(`Preparing ${label}...`);
      }
    });

    this.load.on('loaderror', (file) => {
      if (this._statusText && file?.key) {
        this._statusText.setText(`Continuing without ${file.key}`);
      }
    });

    // Eagerly load Lagos Market menu backdrop & Eastern Village starter portrait.
    // Worlds 2-5 are fetched lazily via WorldAssetLoader when first visited.
    this.load.image(ASSET_KEYS.MENU_BACKDROP, lagosMarketBackdropUrl);
    this.load.image(ASSET_KEYS.VALLEY_PORTRAIT, easternVillagePortraitUrl);
  }

  create() {
    // Bake crisp procedural feast tiles, obstacles, Mbe tortoise, and glow particles.
    bakeAllFoundationTextures(this);
    this._updateProgressBar(1, 100);
    if (this._statusText) {
      this._statusText.setText('Ready to feast!');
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

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.tweens.killAll();
      this.time.removeAllEvents();
      this._barFill = null;
      this._percentText = null;
      this._statusText = null;
    });

    this.time.delayedCall(remaining, () => {
      this.cameras.main.fadeOut(GAME_CONFIG.animation.sceneFadeMs, 36, 18, 8);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
        this.scene.start(nextScene);
      });
    });
  }

  _buildLoadingCanvas() {
    const { width, height } = this.scale;
    const cx = width / 2;
    const cy = height / 2;

    // Warm Nigerian flag green to sunset earth gradient
    const bg = this.add.graphics();
    bg.fillGradientStyle(0x006b3f, 0x0b5d38, 0x3d2214, 0x241208, 1);
    bg.fillRect(0, 0, width, height);

    // Subtle Aso-oke top & bottom accent ribbons
    const stripes = this.add.graphics();
    const stripeColors = [0x008751, 0xfffdf7, 0xf5b82e, 0xf07124, 0x008751];
    stripeColors.forEach((col, i) => {
      stripes.fillStyle(col, 0.85);
      stripes.fillRect(0, i * 4, width, 4);
      stripes.fillRect(0, height - (i + 1) * 4, width, 4);
    });

    // Soft golden sunset aura behind the kola crest
    const auraKey = 'preload_soft_aura';
    if (!this.textures.exists(auraKey)) {
      const auraTex = this.textures.createCanvas(auraKey, 360, 360);
      const actx = auraTex.getContext();
      const grad = actx.createRadialGradient(180, 180, 12, 180, 180, 178);
      grad.addColorStop(0, 'rgba(245, 184, 46, 0.34)');
      grad.addColorStop(0.38, 'rgba(240, 113, 36, 0.16)');
      grad.addColorStop(0.72, 'rgba(0, 135, 81, 0.06)');
      grad.addColorStop(1, 'rgba(36, 18, 8, 0)');
      actx.fillStyle = grad;
      actx.fillRect(0, 0, 360, 360);
      auraTex.refresh();
    }
    this.add.image(cx, cy - 78, auraKey).setBlendMode(Phaser.BlendModes.ADD);

    // Sculpted glossy Kola Nut crest emblem with gold trim
    const emblem = this.add.graphics();
    emblem.setPosition(cx, cy - 78);
    // Gold medallion backing
    emblem.fillStyle(0xf5b82e, 0.96);
    emblem.fillCircle(0, 0, 52);
    emblem.fillStyle(0x2e120a, 1);
    emblem.fillCircle(0, 0, 46);
    // Glossy lobed kola nut silhouette
    emblem.fillStyle(0x8c2329, 1);
    emblem.fillEllipse(0, 2, 54, 62);
    emblem.fillStyle(0xc44b4f, 0.85);
    emblem.fillEllipse(-9, -10, 20, 26);
    // Central welcome seam (3-lobe hint)
    emblem.lineStyle(3, 0x3e0b10, 0.92);
    emblem.beginPath();
    emblem.moveTo(0, -28);
    emblem.lineTo(0, 32);
    emblem.moveTo(0, 4);
    emblem.lineTo(22, 18);
    emblem.moveTo(0, 4);
    emblem.lineTo(-22, 18);
    emblem.strokePath();
    // Green kola leaf crown
    emblem.fillStyle(0x008751, 1);
    emblem.fillEllipse(-14, -34, 24, 12);
    emblem.fillEllipse(14, -34, 24, 12);
    emblem.lineStyle(2.5, 0xffe07a, 0.95);
    emblem.strokeCircle(0, 0, 52);

    this.tweens.add({
      targets: emblem,
      y: cy - 85,
      duration: 1450,
      ease: 'Sine.easeInOut',
      yoyo: true,
      repeat: -1,
    });

    this.add
      .text(cx, cy + 16, 'KOLA NUT CRUSH', {
        fontFamily: '"Baloo 2", "Plus Jakarta Sans", system-ui, sans-serif',
        fontSize: '34px',
        fontStyle: 'bold',
        color: PALETTE.ivory,
        stroke: '#241208',
        strokeThickness: 6,
      })
      .setOrigin(0.5);

    this.add
      .text(cx, cy + 54, 'World 1 · Eastern Village & Palm Grove', {
        fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
        fontSize: '14px',
        fontStyle: '600',
        color: PALETTE.mistText,
      })
      .setOrigin(0.5);

    // Progress bar geometry
    const barW = 300;
    const barH = 12;
    this._barX = cx - barW / 2;
    this._barY = cy + 104;
    this._barW = barW;
    this._barH = barH;

    const track = this.add.graphics();
    track.fillStyle(0x241208, 0.95);
    track.fillRoundedRect(this._barX - 4, this._barY - 4, barW + 8, barH + 8, 10);
    track.lineStyle(2, 0xf5b82e, 0.9);
    track.strokeRoundedRect(this._barX - 4, this._barY - 4, barW + 8, barH + 8, 10);

    this._barFill = this.add.graphics();
    this._updateProgressBar(0.08, 8);

    this._percentText = this.add
      .text(cx, this._barY + 36, '8%', {
        fontFamily: '"Baloo 2", "Plus Jakarta Sans", system-ui, sans-serif',
        fontSize: '16px',
        fontStyle: 'bold',
        color: PALETTE.sunstoneGold,
      })
      .setOrigin(0.5);

    this._statusText = this.add
      .text(cx, this._barY + 62, 'Preparing the Grand Naija Feast...', {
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
    const fillW = Math.max(10, this._barW * clamped);
    this._barFill.fillGradientStyle(0x008751, 0xf5b82e, 0x008751, 0xf07124, 1);
    this._barFill.fillRoundedRect(this._barX, this._barY, fillW, this._barH, 6);
    if (this._percentText) {
      this._percentText.setText(`${pct}%`);
    }
  }
}
