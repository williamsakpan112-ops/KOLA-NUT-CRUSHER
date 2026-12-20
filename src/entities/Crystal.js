/**
 * Crystal Frontier — Crystal Visual Entity (GDD Part 12.2)
 * Wraps a Phaser sprite synced to a logical crystal model object ({ id, type, row, column }),
 * encapsulating idle breathing, selection halo/pulse, hover lift, swap tweens,
 * invalid bounce-back, match highlight, and staggered spawn-in animations.
 */

import Phaser from 'phaser';
import { ASSET_KEYS, CRYSTAL_TYPE_MAP } from '../data/config.js';

export class Crystal {
  constructor(scene, model, x, y, cellSize, reducedMotion = false) {
    this.scene = scene;
    this.id = model.id;
    this.type = model.type;
    this.row = model.row;
    this.column = model.column;
    this.cellSize = cellSize;
    this.baseSize = cellSize * 0.88;
    this.reducedMotion = reducedMotion;

    this.baseX = x;
    this.baseY = y;
    this._selected = false;
    this._hovered = false;
    this._hinted = false;
    this._pulseTween = null;
    this._haloTween = null;

    const textureKey = model.isSpirit
      ? ASSET_KEYS.FOREST_SPIRIT
      : model.isObstacle
      ? model.layers >= 2
        ? ASSET_KEYS.OBSTACLE_STONE_2
        : ASSET_KEYS.OBSTACLE_STONE
      : `${ASSET_KEYS.CRYSTAL_PREFIX}${model.type}`;

    this.isObstacle = Boolean(model.isObstacle);
    this.isSpirit = Boolean(model.isSpirit);
    this.layers = model.layers ?? 0;
    this.def = this.isSpirit
      ? { name: 'Forest Spirit', shape: 'spirit', symbol: 'spirit' }
      : this.isObstacle
      ? { name: 'Stone Barrier', shape: 'stone', symbol: 'stone' }
      : CRYSTAL_TYPE_MAP[model.type] ?? { name: model.type, shape: 'gem', symbol: 'rune' };

    if (this.isObstacle) {
      this.baseSize = cellSize * 0.96;
    } else if (this.isSpirit) {
      this.baseSize = cellSize * 0.92;
    }

    // Soft additive aura rendered strictly underneath this piece when selected/hinted/spirit
    this.halo = scene.add.image(x, y, ASSET_KEYS.PARTICLE_GLOW);
    this.halo.setDisplaySize(cellSize * 1.18, cellSize * 1.18);
    this.halo.setBlendMode(Phaser.BlendModes.ADD);
    this.halo.setAlpha(this.isSpirit ? 0.55 : 0);
    if (this.isSpirit) this.halo.setTint(0x5eead4);
    this.halo.setDepth(2);

    this.sprite = scene.add.image(x, y, textureKey);
    this.sprite.setDisplaySize(this.baseSize, this.baseSize);
    this.sprite.setDepth(3);
    this.sprite.setData('crystalId', this.id);
    this.sprite.setData('row', this.row);
    this.sprite.setData('col', this.column);
  }

  setStoneLayers(layers) {
    if (!this.isObstacle) return;
    this.layers = layers;
    const key = layers >= 2 ? ASSET_KEYS.OBSTACLE_STONE_2 : ASSET_KEYS.OBSTACLE_STONE;
    this.sprite.setTexture(key);
    this.sprite.setDisplaySize(this.baseSize, this.baseSize);
  }

  syncModel(row, col, x, y) {
    this.row = row;
    this.column = col;
    this.baseX = x;
    this.baseY = y;
    this.sprite.setData('row', row);
    this.sprite.setData('col', col);
  }

  setPositionImmediate(x, y) {
    this.baseX = x;
    this.baseY = y;
    this.sprite.setPosition(x, y);
    this.halo.setPosition(x, y);
  }

  setReducedMotion(reduced) {
    this.reducedMotion = Boolean(reduced);
    if (this._selected) {
      this._refreshSelectionAnimation();
    }
  }

  setHovered(hovered) {
    if (this._hovered === hovered) return;
    this._hovered = hovered;
    if (this._selected) return;

    this.scene.tweens.killTweensOf(this.sprite);
    const targetSize = hovered ? this.baseSize * 1.07 : this.baseSize;
    const duration = this.reducedMotion ? 0 : 90;
    if (duration === 0) {
      this.sprite.setDisplaySize(targetSize, targetSize);
      return;
    }
    this.scene.tweens.add({
      targets: this.sprite,
      displayWidth: targetSize,
      displayHeight: targetSize,
      duration,
      ease: 'Sine.easeOut',
    });
  }

  setSelected(selected) {
    if (this._selected === selected) return;
    this._selected = selected;
    if (selected) {
      this._hinted = false;
    }
    this._refreshSelectionAnimation();
  }

  setHinted(hinted) {
    if (this._selected) return;
    this._hinted = hinted;
    this._stopAmbientTweens();

    if (!hinted) {
      this.halo.setAlpha(0);
      this.sprite.setDisplaySize(this.baseSize, this.baseSize);
      return;
    }

    this.halo.setTint(0x2dd4bf);
    this.halo.setAlpha(0.75);
    if (this.reducedMotion) return;

    this._pulseTween = this.scene.tweens.add({
      targets: this.sprite,
      displayWidth: this.baseSize * 1.09,
      displayHeight: this.baseSize * 1.09,
      duration: 420,
      ease: 'Sine.easeInOut',
      yoyo: true,
      repeat: -1,
    });

    this._haloTween = this.scene.tweens.add({
      targets: this.halo,
      alpha: { from: 0.35, to: 0.85 },
      displayWidth: { from: this.cellSize * 1.05, to: this.cellSize * 1.32 },
      displayHeight: { from: this.cellSize * 1.05, to: this.cellSize * 1.32 },
      duration: 420,
      ease: 'Sine.easeInOut',
      yoyo: true,
      repeat: -1,
    });
  }

  _stopAmbientTweens() {
    if (this._pulseTween) {
      this._pulseTween.stop();
      this._pulseTween = null;
    }
    if (this._haloTween) {
      this._haloTween.stop();
      this._haloTween = null;
    }
    this.scene.tweens.killTweensOf(this.sprite);
    this.scene.tweens.killTweensOf(this.halo);
  }

  _refreshSelectionAnimation() {
    this._stopAmbientTweens();

    if (!this._selected) {
      this.sprite.setDepth(3);
      this.halo.setDepth(2);
      this.halo.setAlpha(0);
      this.halo.clearTint();
      this.sprite.setPosition(this.baseX, this.baseY);
      this.sprite.setAngle(0);
      this.sprite.setDisplaySize(this.baseSize, this.baseSize);
      return;
    }

    this.sprite.setDepth(6);
    this.halo.setDepth(5);
    this.halo.setPosition(this.baseX, this.baseY);
    this.halo.setTint(0xf5cf6e);
    this.halo.setAlpha(0.92);

    if (this.reducedMotion) {
      this.sprite.setDisplaySize(this.baseSize * 1.12, this.baseSize * 1.12);
      return;
    }

    // Crisp tactile pop-up + gentle breathing rhythm while selected
    this.sprite.setDisplaySize(this.baseSize * 1.18, this.baseSize * 1.18);
    this._pulseTween = this.scene.tweens.add({
      targets: this.sprite,
      displayWidth: this.baseSize * 1.09,
      displayHeight: this.baseSize * 1.09,
      duration: 340,
      ease: 'Sine.easeInOut',
      yoyo: true,
      repeat: -1,
    });

    this._haloTween = this.scene.tweens.add({
      targets: this.halo,
      alpha: { from: 0.58, to: 1 },
      displayWidth: { from: this.cellSize * 1.12, to: this.cellSize * 1.42 },
      displayHeight: { from: this.cellSize * 1.12, to: this.cellSize * 1.42 },
      duration: 400,
      ease: 'Sine.easeInOut',
      yoyo: true,
      repeat: -1,
    });
  }

  animateSwapTo(targetX, targetY, durationMs = 165, isLead = false) {
    this._stopAmbientTweens();
    this.sprite.setDepth(isLead ? 8 : 6.8);
    this.halo.setAlpha(isLead ? 0.35 : 0);
    if (isLead) {
      this.halo.setTint(0xfef08a);
      this.halo.setDisplaySize(this.cellSize * 1.15, this.cellSize * 1.15);
    }

    const ms = this.reducedMotion ? 40 : durationMs;
    return new Promise((resolve) => {
      if (!this.reducedMotion) {
        this.scene.tweens.add({
          targets: this.sprite,
          displayWidth: this.baseSize * (isLead ? 1.12 : 0.94),
          displayHeight: this.baseSize * (isLead ? 1.12 : 0.94),
          duration: Math.max(45, Math.floor(ms * 0.5)),
          ease: 'Sine.easeOut',
          yoyo: true,
        });
      }

      this.scene.tweens.add({
        targets: [this.sprite, this.halo],
        x: targetX,
        y: targetY,
        duration: ms,
        ease: 'Cubic.easeOut',
        onComplete: () => {
          this.halo.setAlpha(0);
          this.halo.clearTint();
          this.sprite.setDisplaySize(this.baseSize, this.baseSize);
          this.sprite.setDepth(3);
          resolve();
        },
      });
    });
  }

  animateInvalidSwap(towardX, towardY, durationMs = 140) {
    this._stopAmbientTweens();
    this.sprite.setDepth(7);
    this.halo.setAlpha(0);
    const originX = this.baseX;
    const originY = this.baseY;
    const ms = this.reducedMotion ? 60 : durationMs;

    return new Promise((resolve) => {
      this.scene.tweens.add({
        targets: this.sprite,
        x: towardX,
        y: towardY,
        duration: ms,
        ease: 'Quad.easeOut',
        yoyo: true,
        onYoyo: () => {
          this.sprite.setTint(0xff9b9b);
        },
        onComplete: () => {
          this.sprite.clearTint();
          this.sprite.setPosition(originX, originY);
          this.halo.setPosition(originX, originY);
          this.sprite.setDisplaySize(this.baseSize, this.baseSize);
          this.sprite.setDepth(3);
          resolve();
        },
      });
    });
  }

  animateMatchHighlight() {
    this._stopAmbientTweens();
    this.sprite.setDepth(6);
    this.halo.setPosition(this.baseX, this.baseY);
    this.halo.setTint(0xffe07a);
    this.halo.setAlpha(1);
    this.halo.setDisplaySize(this.cellSize * 1.4, this.cellSize * 1.4);

    if (this.reducedMotion) {
      this.halo.setAlpha(0.6);
      return;
    }

    this.scene.tweens.add({
      targets: this.sprite,
      displayWidth: this.baseSize * 1.18,
      displayHeight: this.baseSize * 1.18,
      duration: 180,
      ease: 'Back.easeOut',
      yoyo: true,
      onComplete: () => {
        this.sprite.setDepth(3);
      },
    });

    this.scene.tweens.add({
      targets: this.halo,
      alpha: 0,
      displayWidth: this.cellSize * 1.65,
      displayHeight: this.cellSize * 1.65,
      duration: 420,
      ease: 'Quad.easeOut',
    });
  }

  animateClear(durationMs = 180, tintHex = 0xffe07a) {
    this._stopAmbientTweens();
    this.sprite.setDepth(6.5);
    this.halo.setPosition(this.baseX, this.baseY);
    this.halo.setTint(tintHex);
    this.halo.setAlpha(0.95);
    this.halo.setDisplaySize(this.cellSize * 1.28, this.cellSize * 1.28);

    const ms = this.reducedMotion ? 50 : durationMs;
    return new Promise((resolve) => {
      if (this.reducedMotion) {
        this.scene.tweens.add({
          targets: [this.sprite, this.halo],
          alpha: 0,
          duration: ms,
          onComplete: () => {
            this.halo.setAlpha(0);
            resolve();
          },
        });
        return;
      }

      // Crisp jewel pop-expand with colored halo bloom, then luminous shrink-vanish
      this.scene.tweens.add({
        targets: this.sprite,
        displayWidth: this.baseSize * 1.26,
        displayHeight: this.baseSize * 1.26,
        duration: Math.max(36, Math.floor(ms * 0.3)),
        ease: 'Quad.easeOut',
        onComplete: () => {
          if (!this.sprite?.active) {
            resolve();
            return;
          }
          this.scene.tweens.add({
            targets: this.sprite,
            displayWidth: this.baseSize * 0.28,
            displayHeight: this.baseSize * 0.28,
            alpha: 0,
            angle: 14,
            duration: Math.max(70, Math.floor(ms * 0.7)),
            ease: 'Back.easeIn',
            onComplete: () => {
              this.halo.setAlpha(0);
              resolve();
            },
          });
        },
      });

      this.scene.tweens.add({
        targets: this.halo,
        alpha: 0,
        displayWidth: this.cellSize * 1.72,
        displayHeight: this.cellSize * 1.72,
        duration: ms + 60,
        ease: 'Quad.easeOut',
      });
    });
  }

  animateFallTo(targetX, targetY, distanceRows = 1, baseMs = 95) {
    this._stopAmbientTweens();
    this.baseX = targetX;
    this.baseY = targetY;
    this.sprite.setDepth(3);
    this.halo.setAlpha(0);

    const dist = Math.max(1, distanceRows);
    const ms = this.reducedMotion ? 45 : Math.min(340, baseMs + Math.sqrt(dist) * 68);
    // Velocity-proportional landing squash capped gently for clean silhouette
    const squashFactor = Math.min(0.14, 0.055 + dist * 0.018);

    return new Promise((resolve) => {
      this.scene.tweens.add({
        targets: [this.sprite, this.halo],
        x: targetX,
        y: targetY,
        duration: ms,
        ease: 'Quad.easeIn',
        onComplete: () => {
          if (this.reducedMotion || !this.sprite?.active) {
            if (this.sprite?.active) this.sprite.setDisplaySize(this.baseSize, this.baseSize);
            resolve();
            return;
          }
          // Tactile gravity landing squash & spring settle
          this.scene.tweens.add({
            targets: this.sprite,
            displayWidth: this.baseSize * (1 + squashFactor),
            displayHeight: this.baseSize * (1 - squashFactor * 1.1),
            duration: 58,
            ease: 'Quad.easeOut',
            yoyo: true,
            onComplete: () => {
              if (this.sprite?.active) this.sprite.setDisplaySize(this.baseSize, this.baseSize);
              resolve();
            },
          });
        },
      });
    });
  }

  animateSpawnIn(delayMs = 0) {
    this._stopAmbientTweens();
    if (this.reducedMotion) {
      this.sprite.setAlpha(1);
      this.sprite.setDisplaySize(this.baseSize, this.baseSize);
      return;
    }

    this.sprite.setAlpha(0);
    this.sprite.setDisplaySize(this.baseSize * 0.42, this.baseSize * 0.42);
    this.scene.tweens.add({
      targets: this.sprite,
      alpha: 1,
      displayWidth: this.baseSize,
      displayHeight: this.baseSize,
      duration: 240,
      delay: delayMs,
      ease: 'Back.easeOut',
    });
  }

  animateVictoryPulse(delayMs = 0) {
    if (this.reducedMotion || !this.sprite?.active) return;
    this.scene.tweens.add({
      targets: this.sprite,
      displayWidth: this.baseSize * 1.13,
      displayHeight: this.baseSize * 1.13,
      y: this.baseY - 4,
      duration: 190,
      delay: delayMs,
      ease: 'Sine.easeOut',
      yoyo: true,
    });
  }

  destroy() {
    this._stopAmbientTweens();
    this.sprite.destroy();
    this.halo.destroy();
  }
}
