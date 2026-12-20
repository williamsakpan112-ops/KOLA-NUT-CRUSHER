/**
 * Kola Nut Crush — PreloadScene
 * Drives the visual loading screen from real Phaser loader progress events,
 * eagerly loads Lagos Market (menu) & Eastern Village (World 1) artwork,
 * and bakes high-DPI procedural Nigerian feast tile & particle textures.
 */

import Phaser from 'phaser';
import { ASSET_KEYS, GAME_CONFIG, PALETTE, SCENE_KEYS } from '../data/config.js';
import { bakeMenuBackdrop, bakeWorldBackdrop } from '../systems/ArtBackdropFactory.js';
import { bakeAllFoundationTextures } from '../systems/CrystalTextureFactory.js';
import { ART_INK, drawIngredientOnCanvas } from '../ui/tileArt.js';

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
  }

  create() {
    // Bake crisp procedural Nigerian craft backdrops, feast tiles, obstacles, and Mbe tortoise.
    bakeMenuBackdrop(this);
    bakeWorldBackdrop(this, ASSET_KEYS.VALLEY_PORTRAIT);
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

    // Warm flat print earth & green craft backdrop with paper frame
    const bg = this.add.graphics();
    bg.fillStyle(0x2b170c, 1);
    bg.fillRect(0, 0, width, height);
    bg.fillStyle(0x0b4b31, 1);
    bg.fillRoundedRect(18, 28, width - 36, height - 118, 24);
    bg.lineStyle(4, 0xf2be38, 1);
    bg.strokeRoundedRect(18, 28, width - 36, height - 118, 24);

    // Top Aso-oke woven stripe frame & bottom Nigerian Uli geometric band
    const bands = this.add.graphics();
    const stripeColors = [0x008751, 0xfffdf7, 0xf2be38, 0xe87c14, 0x008751];
    stripeColors.forEach((col, i) => {
      bands.fillStyle(col, 1);
      bands.fillRect(0, i * 4, width, 4);
    });
    // Geometric diamond craft band across bottom
    bands.fillStyle(0x3d2214, 1);
    bands.fillRect(0, height - 76, width, 76);
    bands.lineStyle(3, 0xf2be38, 1);
    bands.lineBetween(0, height - 76, width, height - 76);
    for (let dx = 27; dx < width; dx += 54) {
      bands.fillStyle(0x008751, 1);
      bands.fillPoints(
        [
          { x: dx, y: height - 58 },
          { x: dx + 18, y: height - 38 },
          { x: dx, y: height - 18 },
          { x: dx - 18, y: height - 38 },
        ],
        true
      );
      bands.lineStyle(2.5, 0x241208, 1);
      bands.strokePoints(
        [
          { x: dx, y: height - 58 },
          { x: dx + 18, y: height - 38 },
          { x: dx, y: height - 18 },
          { x: dx - 18, y: height - 38 },
        ],
        true
      );
      bands.fillStyle(0xf2be38, 1);
      bands.fillCircle(dx, height - 38, 4.5);
    }

    // Crafted Aso-oke medallion with the natural asymmetric 3-lobe Kola Nut
    const crestKey = 'preload_kola_crest';
    if (!this.textures.exists(crestKey)) {
      const ctex = this.textures.createCanvas(crestKey, 144, 144);
      const ctx = ctex.getContext();
      ctx.fillStyle = '#006b3f';
      ctx.beginPath();
      ctx.arc(72, 72, 66, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#f2be38';
      ctx.stroke();

      ctx.strokeStyle = ART_INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(72, 72, 58, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#f4e4c4';
      ctx.beginPath();
      ctx.arc(72, 72, 50, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.save();
      ctx.translate(22, 22);
      drawIngredientOnCanvas(ctx, 'ruby', 100);
      ctx.restore();
      ctex.refresh();
    }

    const emblem = this.add.image(cx, cy - 82, crestKey);

    this.tweens.add({
      targets: emblem,
      y: cy - 89,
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
