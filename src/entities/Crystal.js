/**
 * Crystal Frontier — Crystal Visual Entity (GDD Part 12.2)
 * Wraps a Phaser sprite synced to a logical crystal model object ({ id, type, row, column }),
 * encapsulating idle breathing, selection halo/pulse, hover lift, swap tweens,
 * invalid bounce-back, match highlight, and staggered spawn-in animations.
 */

import Phaser from 'phaser';
import { ASSET_KEYS, CRYSTAL_TYPE_MAP } from '../data/config.js';
import { THEME_OBSTACLES, THEME_SPECIALS } from '../data/theme.js';

export class Crystal {
  constructor(scene, model, x, y, cellSize, reducedMotion = false) {
    this.scene = scene;
    this.id = model.id;
    this.type = model.type;
    this.row = model.row;
    this.column = model.column;
    this.cellSize = cellSize;
    this.baseSize = cellSize * 0.89;
    this.reducedMotion = reducedMotion;

    this.baseX = x;
    this.baseY = y;
    this._selected = false;
    this._hovered = false;
    this._hinted = false;
    this._pulseTween = null;
    this._haloTween = null;
    this._hoverTween = null;
    this._isActionAnimating = false;

    const isPrism = model.specialType === 'prism';
    const textureKey = model.isSpirit
      ? ASSET_KEYS.FOREST_SPIRIT
      : model.isObstacle
      ? model.layers >= 2
        ? ASSET_KEYS.OBSTACLE_STONE_2
        : ASSET_KEYS.OBSTACLE_STONE
      : isPrism
      ? ASSET_KEYS.PARTICLE_GLOW
      : `${ASSET_KEYS.CRYSTAL_PREFIX}${model.type}`;

    this.isObstacle = Boolean(model.isObstacle);
    this.isSpirit = Boolean(model.isSpirit);
    this.specialType = model.specialType ?? null;
    this.layers = model.layers ?? 0;
    this.def = this.isSpirit
      ? { name: THEME_OBSTACLES.spirit.name, shape: 'spirit', symbol: 'spirit' }
      : this.isObstacle
      ? { name: THEME_OBSTACLES.stone.name, shape: 'stone', symbol: 'stone' }
      : isPrism
      ? { name: THEME_SPECIALS.prism.name, shape: 'prism', symbol: 'prism' }
      : CRYSTAL_TYPE_MAP[model.type] ?? { name: model.type, shape: 'gem', symbol: 'rune' };

    if (this.isObstacle) {
      this.baseSize = cellSize * 0.94;
    } else if (this.isSpirit) {
      this.baseSize = cellSize * 0.92;
    }

    // Soft additive aura rendered strictly underneath this piece when selected/hinted/spirit/special
    this.halo = scene.add.image(x, y, ASSET_KEYS.PARTICLE_GLOW);
    this.halo.setDisplaySize(cellSize * (this.specialType ? 1.18 : 1.12), cellSize * (this.specialType ? 1.18 : 1.12));
    this.halo.setBlendMode(Phaser.BlendModes.ADD);
    if (this.isSpirit) {
      this.halo.setAlpha(0.35);
      this.halo.setTint(0xffe07a);
    } else if (this.specialType) {
      this.halo.setAlpha(isPrism ? 0.28 : 0.34);
      this.halo.setTint(
        isPrism ? 0xf2be38 : this.specialType === 'nova' ? 0xf2be38 : this.specialType === 'beam_v' ? 0x008751 : 0xe87c14
      );
    } else {
      this.halo.setAlpha(0);
    }
    this.halo.setDepth(2);

    this.sprite = scene.add.image(x, y, textureKey);
    this.sprite.setDisplaySize(this.baseSize, this.baseSize);
    if (isPrism) {
      this.sprite.setAlpha(0);
    }
    this.sprite.setDepth(3);
    this.sprite.setData('crystalId', this.id);
    this.sprite.setData('row', this.row);
    this.sprite.setData('col', this.column);
    this.sprite.setData('specialType', this.specialType ?? '');

    this.specialBadge = this._buildSpecialBadge(x, y);
  }

  _buildSpecialBadge(x, y) {
    if (!this.specialType) return null;
    const g = this.scene.add.graphics({ x, y });
    g.setDepth(4.2);
    const r = this.baseSize * 0.4;

    if (this.specialType === 'beam_h') {
      // Pepper Flame — bold ink-outlined horizontal fire arrows
      g.lineStyle(5.5, 0x241208, 1);
      g.beginPath();
      g.moveTo(-r * 1.05, 0);
      g.lineTo(r * 1.05, 0);
      g.strokePath();
      g.lineStyle(2.8, 0xffe07a, 1);
      g.beginPath();
      g.moveTo(-r * 1.0, 0);
      g.lineTo(r * 1.0, 0);
      g.strokePath();
      g.fillStyle(0xe87c14, 1);
      g.lineStyle(2.2, 0x241208, 1);
      g.fillTriangle(-r * 1.18, 0, -r * 0.54, -r * 0.34, -r * 0.54, r * 0.34);
      g.strokeTriangle(-r * 1.18, 0, -r * 0.54, -r * 0.34, -r * 0.54, r * 0.34);
      g.fillTriangle(r * 1.18, 0, r * 0.54, -r * 0.34, r * 0.54, r * 0.34);
      g.strokeTriangle(r * 1.18, 0, r * 0.54, -r * 0.34, r * 0.54, r * 0.34);
    } else if (this.specialType === 'beam_v') {
      // Palm Fall — bold ink-outlined vertical green arrows
      g.lineStyle(5.5, 0x241208, 1);
      g.beginPath();
      g.moveTo(0, -r * 1.05);
      g.lineTo(0, r * 1.05);
      g.strokePath();
      g.lineStyle(2.8, 0xdcfce7, 1);
      g.beginPath();
      g.moveTo(0, -r * 1.0);
      g.lineTo(0, r * 1.0);
      g.strokePath();
      g.fillStyle(0x008751, 1);
      g.lineStyle(2.2, 0x241208, 1);
      g.fillTriangle(0, -r * 1.18, -r * 0.34, -r * 0.54, r * 0.34, -r * 0.54);
      g.strokeTriangle(0, -r * 1.18, -r * 0.34, -r * 0.54, r * 0.34, -r * 0.54);
      g.fillTriangle(0, r * 1.18, -r * 0.34, r * 0.54, r * 0.34, r * 0.54);
      g.strokeTriangle(0, r * 1.18, -r * 0.34, r * 0.54, r * 0.34, r * 0.54);
    } else if (this.specialType === 'nova') {
      // Golden Kola Nut — crisp print-style gold double collar & compass tips
      g.lineStyle(5.2, 0x241208, 1);
      g.strokeCircle(0, 0, r * 1.05);
      g.lineStyle(3.2, 0xf2be38, 1);
      g.strokeCircle(0, 0, r * 1.05);
      g.fillStyle(0xf2be38, 1);
      g.lineStyle(2, 0x241208, 1);
      for (let i = 0; i < 4; i += 1) {
        const angle = (Math.PI / 2) * i;
        const px = Math.cos(angle) * r * 1.08;
        const py = Math.sin(angle) * r * 1.08;
        g.fillCircle(px, py, r * 0.17);
        g.strokeCircle(px, py, r * 0.17);
      }
    } else if (this.specialType === 'prism') {
      // Ankara Wild Tile — flat geometric Nigerian textile medallion
      g.fillStyle(0x241208, 1);
      g.fillCircle(0, 0, r * 1.12);
      const colors = [0x008751, 0xf2be38, 0x8f1f5c, 0x1f4e8c, 0xe87c14, 0xf6ead2];
      for (let i = 0; i < 6; i += 1) {
        const a1 = (Math.PI * 2 * i) / 6 - Math.PI / 2;
        const a2 = (Math.PI * 2 * (i + 1)) / 6 - Math.PI / 2;
        g.fillStyle(colors[i], 1);
        g.fillTriangle(
          0,
          0,
          Math.cos(a1) * r * 0.94,
          Math.sin(a1) * r * 0.94,
          Math.cos(a2) * r * 0.94,
          Math.sin(a2) * r * 0.94
        );
        g.lineStyle(2, 0x241208, 1);
        g.strokeTriangle(
          0,
          0,
          Math.cos(a1) * r * 0.94,
          Math.sin(a1) * r * 0.94,
          Math.cos(a2) * r * 0.94,
          Math.sin(a2) * r * 0.94
        );
      }
      g.lineStyle(3, 0x241208, 1);
      g.strokeCircle(0, 0, r * 1.06);
      g.fillStyle(0xf2be38, 1);
      g.fillCircle(0, 0, r * 0.36);
      g.strokeCircle(0, 0, r * 0.36);
      g.fillStyle(0x6e1722, 1);
      g.fillCircle(0, 0, r * 0.16);
    }

    return g;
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
    this.specialBadge?.setPosition(x, y);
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
    if (this._selected || this._isActionAnimating) return;

    if (this._hoverTween) {
      this._hoverTween.stop();
      this._hoverTween = null;
    }
    const targetSize = hovered ? this.baseSize * 1.07 : this.baseSize;
    const duration = this.reducedMotion ? 0 : 90;
    if (duration === 0) {
      this.sprite.setDisplaySize(targetSize, targetSize);
      return;
    }
    this._hoverTween = this.scene.tweens.add({
      targets: this.sprite,
      displayWidth: targetSize,
      displayHeight: targetSize,
      duration,
      ease: 'Sine.easeOut',
      onComplete: () => {
        this._hoverTween = null;
      },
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

    this.halo.setTint(0x00a862);
    this.halo.setAlpha(0.78);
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
    if (this._hoverTween) {
      this._hoverTween.stop();
      this._hoverTween = null;
    }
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
    if (this.specialBadge) this.scene.tweens.killTweensOf(this.specialBadge);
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
    this._isActionAnimating = true;
    this.sprite.setDepth(isLead ? 8 : 6.8);
    this.halo.setAlpha(isLead ? 0.35 : 0);
    if (isLead) {
      this.halo.setTint(0xfef08a);
      this.halo.setDisplaySize(this.cellSize * 1.15, this.cellSize * 1.15);
    }

    const ms = this.reducedMotion ? 40 : durationMs;
    return new Promise((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        this._isActionAnimating = false;
        if (this.sprite?.active) {
          this.sprite.setPosition(targetX, targetY);
          this.sprite.setDisplaySize(this.baseSize, this.baseSize);
          this.sprite.setDepth(3);
        }
        if (this.halo?.active) {
          this.halo.setPosition(targetX, targetY);
          this.halo.setAlpha(this.specialType ? 0.45 : 0);
          if (!this.specialType) this.halo.clearTint();
        }
        if (this.specialBadge?.active) {
          this.specialBadge.setPosition(targetX, targetY);
          this.specialBadge.setDepth(4.2);
        }
        resolve();
      };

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

      const moveTargets = this.specialBadge
        ? [this.sprite, this.halo, this.specialBadge]
        : [this.sprite, this.halo];
      this.scene.tweens.add({
        targets: moveTargets,
        x: targetX,
        y: targetY,
        duration: ms,
        ease: 'Cubic.easeOut',
        onComplete: finish,
        onStop: finish,
      });
    });
  }

  animateInvalidSwap(towardX, towardY, durationMs = 140) {
    this._stopAmbientTweens();
    this._isActionAnimating = true;
    this.sprite.setDepth(7);
    this.halo.setAlpha(0);
    const originX = this.baseX;
    const originY = this.baseY;
    const ms = this.reducedMotion ? 60 : durationMs;

    return new Promise((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        this._isActionAnimating = false;
        if (this.sprite?.active) {
          if (this.specialType === 'prism') this.sprite.setTint(0xfef9c3);
          else this.sprite.clearTint();
          this.sprite.setPosition(originX, originY);
          this.sprite.setDisplaySize(this.baseSize, this.baseSize);
          this.sprite.setDepth(3);
        }
        if (this.halo?.active) this.halo.setPosition(originX, originY);
        if (this.specialBadge?.active) this.specialBadge.setPosition(originX, originY);
        resolve();
      };

      const bounceTargets = this.specialBadge ? [this.sprite, this.specialBadge] : this.sprite;
      this.scene.tweens.add({
        targets: bounceTargets,
        x: towardX,
        y: towardY,
        duration: ms,
        ease: 'Quad.easeOut',
        yoyo: true,
        onYoyo: () => {
          if (this.sprite?.active) this.sprite.setTint(0xff9b9b);
        },
        onComplete: finish,
        onStop: finish,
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
    this._isActionAnimating = true;
    this.sprite.setDepth(6.5);
    this.halo.setPosition(this.baseX, this.baseY);
    this.halo.setTint(tintHex);
    this.halo.setAlpha(0.95);
    this.halo.setDisplaySize(this.cellSize * 1.28, this.cellSize * 1.28);

    const ms = this.reducedMotion ? 50 : durationMs;
    return new Promise((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        this._isActionAnimating = false;
        if (this.halo?.active) this.halo.setAlpha(0);
        resolve();
      };

      if (this.reducedMotion) {
        const fadeTargets = this.specialBadge
          ? [this.sprite, this.halo, this.specialBadge]
          : [this.sprite, this.halo];
        this.scene.tweens.add({
          targets: fadeTargets,
          alpha: 0,
          duration: ms,
          onComplete: finish,
          onStop: finish,
        });
        return;
      }

      if (this.specialBadge) {
        this.scene.tweens.add({
          targets: this.specialBadge,
          alpha: 0,
          scale: 1.35,
          duration: ms,
          ease: 'Quad.easeOut',
        });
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
            finish();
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
            onComplete: finish,
            onStop: finish,
          });
        },
        onStop: finish,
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
    this._isActionAnimating = true;
    this.baseX = targetX;
    this.baseY = targetY;
    this.sprite.setDepth(3);
    this.halo.setAlpha(0);

    const dist = Math.max(1, distanceRows);
    const ms = this.reducedMotion ? 45 : Math.min(340, baseMs + Math.sqrt(dist) * 68);
    // Velocity-proportional landing squash capped gently for clean silhouette
    const squashFactor = Math.min(0.14, 0.055 + dist * 0.018);

    return new Promise((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        this._isActionAnimating = false;
        if (this.specialType && this.halo?.active) {
          this.halo.setAlpha(this.specialType === 'prism' ? 0.85 : 0.45);
        }
        if (this.sprite?.active) {
          this.sprite.setPosition(targetX, targetY);
          this.sprite.setDisplaySize(this.baseSize, this.baseSize);
        }
        if (this.halo?.active) this.halo.setPosition(targetX, targetY);
        if (this.specialBadge?.active) this.specialBadge.setPosition(targetX, targetY);
        resolve();
      };

      const fallTargets = this.specialBadge
        ? [this.sprite, this.halo, this.specialBadge]
        : [this.sprite, this.halo];
      this.scene.tweens.add({
        targets: fallTargets,
        x: targetX,
        y: targetY,
        duration: ms,
        ease: 'Quad.easeIn',
        onComplete: () => {
          if (this.reducedMotion || !this.sprite?.active) {
            finish();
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
            onComplete: finish,
            onStop: finish,
          });
        },
        onStop: finish,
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
    this.specialBadge?.destroy();
    this.specialBadge = null;
  }
}
