/**
 * Kola Nut Crush — Procedural High-DPI Texture Factory
 * Bakes bold-outlined, colorblind-friendly Nigerian feast tiles (unique in
 * both silhouette and color), warm carved wooden board cells, sunlit glow
 * motes, all 5 Nigerian-themed obstacles (1-layer & 2-layer states), and
 * the friendly Mbe the Tortoise rescue character.
 */

import { ASSET_KEYS, CRYSTAL_TYPES } from '../data/config.js';
import { getTileTheme } from '../data/theme.js';

function bakeKolaNutTile(ctx, tile, size) {
  const cx = size / 2;
  const cy = size / 2 + 2;

  // Drop shadow
  ctx.save();
  ctx.translate(0, 6);
  ctx.beginPath();
  ctx.ellipse(cx, cy, size * 0.35, size * 0.4, -0.18, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(34, 14, 6, 0.45)';
  ctx.fill();
  ctx.restore();

  // Outer bold gold-rimmed lobed oval
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.18);

  const bodyPath = () => {
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.39);
    ctx.bezierCurveTo(size * 0.32, -size * 0.4, size * 0.39, -size * 0.1, size * 0.34, size * 0.16);
    ctx.bezierCurveTo(size * 0.28, size * 0.38, size * 0.08, size * 0.42, 0, size * 0.36);
    ctx.bezierCurveTo(-size * 0.08, size * 0.42, -size * 0.28, size * 0.38, -size * 0.34, size * 0.16);
    ctx.bezierCurveTo(-size * 0.39, -size * 0.1, -size * 0.32, -size * 0.4, 0, -size * 0.39);
    ctx.closePath();
  };

  bodyPath();
  const grad = ctx.createRadialGradient(-size * 0.12, -size * 0.16, 4, 0, 0, size * 0.42);
  grad.addColorStop(0, tile.lightHex);
  grad.addColorStop(0.5, tile.hex);
  grad.addColorStop(1, tile.darkHex);
  ctx.fillStyle = grad;
  ctx.fill();

  // Signature glossy kola nut outer stroke + warm gold hero accent
  ctx.lineWidth = 6;
  ctx.strokeStyle = tile.darkHex;
  ctx.stroke();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = tile.rimHex ?? '#f5b82e';
  ctx.stroke();

  // Natural kola lobes (central crease + two curved side ridges)
  ctx.strokeStyle = '#2d060a';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.32);
  ctx.quadraticCurveTo(size * 0.05, 0, 0, size * 0.32);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 214, 153, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(3, -size * 0.28);
  ctx.quadraticCurveTo(size * 0.08, 0, 3, size * 0.26);
  ctx.stroke();

  // Glossy hospitality highlight on left & right lobes
  ctx.fillStyle = 'rgba(255, 240, 224, 0.48)';
  ctx.beginPath();
  ctx.ellipse(-size * 0.14, -size * 0.16, size * 0.09, size * 0.05, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 240, 224, 0.28)';
  ctx.beginPath();
  ctx.ellipse(size * 0.14, -size * 0.14, size * 0.06, size * 0.035, 0.3, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function bakeJollofBowlTile(ctx, tile, size) {
  const cx = size / 2;
  const cy = size / 2 + 8;

  // Drop shadow
  ctx.fillStyle = 'rgba(34, 14, 6, 0.42)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 31, size * 0.36, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Heaped fragrant red-orange Jollof rice mound
  ctx.beginPath();
  ctx.moveTo(cx - size * 0.34, cy - 8);
  ctx.quadraticCurveTo(cx - size * 0.24, cy - 42, cx, cy - 42);
  ctx.quadraticCurveTo(cx + size * 0.24, cy - 42, cx + size * 0.34, cy - 8);
  ctx.closePath();
  const riceGrad = ctx.createRadialGradient(cx - 10, cy - 28, 3, cx, cy - 16, size * 0.38);
  riceGrad.addColorStop(0, '#ffae52');
  riceGrad.addColorStop(0.55, '#f05a1f');
  riceGrad.addColorStop(1, '#c81d11');
  ctx.fillStyle = riceGrad;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = tile.darkHex;
  ctx.stroke();

  // Rice grain texture dots & little green herb flecks
  const grains = [
    [-20, -18, '#ffd27a'], [-8, -28, '#ffe699'], [6, -32, '#ff9c42'],
    [18, -20, '#ffd27a'], [-2, -16, '#ffb95e'], [12, -14, '#ffe699'],
    [-14, -12, '#ffe08a'], [4, -22, '#28b86b'], [-10, -22, '#4ade80'],
  ];
  for (const [gx, gy, col] of grains) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(cx + gx, cy + gy, 4.2, 2.3, gx * 0.04, 0, Math.PI * 2);
    ctx.fill();
  }

  // Wide flat-bottomed bright red ceramic bowl
  ctx.beginPath();
  ctx.moveTo(cx - size * 0.41, cy - 8);
  ctx.lineTo(cx + size * 0.41, cy - 8);
  ctx.bezierCurveTo(cx + size * 0.4, cy + 16, cx + size * 0.28, cy + 30, cx + size * 0.22, cy + 31);
  ctx.lineTo(cx - size * 0.22, cy + 31);
  ctx.bezierCurveTo(cx - size * 0.28, cy + 30, cx - size * 0.4, cy + 16, cx - size * 0.41, cy - 8);
  ctx.closePath();

  const bowlGrad = ctx.createLinearGradient(cx - 46, cy - 8, cx + 46, cy + 30);
  bowlGrad.addColorStop(0, '#ff4d36');
  bowlGrad.addColorStop(0.45, tile.hex);
  bowlGrad.addColorStop(1, tile.darkHex);
  ctx.fillStyle = bowlGrad;
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#5c0904';
  ctx.stroke();

  // Cream decorative rim & stripe
  ctx.strokeStyle = '#fff5e1';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - size * 0.39, cy - 7);
  ctx.lineTo(cx + size * 0.39, cy - 7);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 224, 122, 0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - size * 0.28, cy + 12);
  ctx.lineTo(cx + size * 0.28, cy + 12);
  ctx.stroke();
}

function bakeSuyaSkewerTile(ctx, tile, size) {
  const cx = size / 2;
  const cy = size / 2;

  // Drop shadow
  ctx.save();
  ctx.translate(0, 6);
  ctx.beginPath();
  ctx.moveTo(cx, cy - 48);
  ctx.lineTo(cx + 38, cy);
  ctx.lineTo(cx, cy + 48);
  ctx.lineTo(cx - 38, cy);
  ctx.closePath();
  ctx.fillStyle = 'rgba(34, 14, 6, 0.4)';
  ctx.fill();
  ctx.restore();

  // Outer bold tall-diamond badge frame (instant colorblind silhouette!)
  ctx.beginPath();
  ctx.moveTo(cx, cy - 51);
  ctx.lineTo(cx + 39, cy);
  ctx.lineTo(cx, cy + 51);
  ctx.lineTo(cx - 39, cy);
  ctx.closePath();
  const bg = ctx.createLinearGradient(cx - 36, cy - 48, cx + 36, cy + 48);
  bg.addColorStop(0, tile.lightHex);
  bg.addColorStop(0.5, tile.hex);
  bg.addColorStop(1, tile.darkHex);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.lineWidth = 5.5;
  ctx.strokeStyle = '#4e1c02';
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255, 240, 200, 0.72)';
  ctx.stroke();

  // Wooden skewer stick running vertically through diamond
  ctx.strokeStyle = '#6b3e19';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 40);
  ctx.lineTo(cx, cy + 41);
  ctx.stroke();
  ctx.strokeStyle = '#d9a468';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Three savory spiced Suya pieces
  const pieces = [
    { y: cy - 20, w: 20, h: 12 },
    { y: cy, w: 27, h: 13 },
    { y: cy + 20, w: 19, h: 11 },
  ];
  for (const p of pieces) {
    ctx.beginPath();
    ctx.roundRect(cx - p.w, p.y - p.h, p.w * 2, p.h * 2, 7);
    const meatGrad = ctx.createLinearGradient(cx - p.w, p.y - p.h, cx + p.w, p.y + p.h);
    meatGrad.addColorStop(0, '#c45b18');
    meatGrad.addColorStop(0.5, '#8c3309');
    meatGrad.addColorStop(1, '#581a04');
    ctx.fillStyle = meatGrad;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#ffe29c';
    ctx.stroke();

    // Yaji spice highlight specks
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(cx - p.w * 0.42, p.y - 2, 2.3, 0, Math.PI * 2);
    ctx.arc(cx + p.w * 0.35, p.y + 3, 2.1, 0, Math.PI * 2);
    ctx.fill();
  }
}

function bakePuffPuffTile(ctx, tile, size) {
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.35;

  // Drop shadow
  ctx.fillStyle = 'rgba(34, 14, 6, 0.42)';
  ctx.beginPath();
  ctx.arc(cx, cy + 7, r + 1, 0, Math.PI * 2);
  ctx.fill();

  // Golden perfect circle ball
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  const grad = ctx.createRadialGradient(cx - r * 0.32, cy - r * 0.34, 4, cx, cy, r * 1.05);
  grad.addColorStop(0, '#fff7ba');
  grad.addColorStop(0.38, tile.lightHex);
  grad.addColorStop(0.72, tile.hex);
  grad.addColorStop(1, '#9d5d06');
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.lineWidth = 5.5;
  ctx.strokeStyle = '#6e3d03';
  ctx.stroke();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = '#fff8dc';
  ctx.stroke();

  // Warm dimpled fried-dough sheen
  ctx.fillStyle = 'rgba(255, 255, 240, 0.72)';
  ctx.beginPath();
  ctx.ellipse(cx - 14, cy - 16, 13, 7, -0.55, 0, Math.PI * 2);
  ctx.fill();

  // Tiny sugar-dust sparkles
  const dust = [
    [-6, -24], [12, -16], [20, -2], [-20, 6], [6, 10], [-4, 22], [16, 18],
  ];
  for (const [dx, dy] of dust) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.beginPath();
    ctx.arc(cx + dx, cy + dy, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function bakePlantainTile(ctx, tile, size) {
  const cx = size / 2;
  const cy = size / 2;

  const traceCrescent = (offsetY = 0) => {
    ctx.beginPath();
    ctx.moveTo(cx - 38, cy - 28 + offsetY);
    ctx.bezierCurveTo(cx - 2, cy - 52 + offsetY, cx + 44, cy - 26 + offsetY, cx + 42, cy + 16 + offsetY);
    ctx.bezierCurveTo(cx + 38, cy + 48 + offsetY, cx - 8, cy + 54 + offsetY, cx - 34, cy + 32 + offsetY);
    ctx.bezierCurveTo(cx + 12, cy + 32 + offsetY, cx + 22, cy - 2 + offsetY, cx - 10, cy - 18 + offsetY);
    ctx.quadraticCurveTo(cx - 24, cy - 24 + offsetY, cx - 38, cy - 28 + offsetY);
    ctx.closePath();
  };

  // Drop shadow
  traceCrescent(7);
  ctx.fillStyle = 'rgba(20, 32, 12, 0.44)';
  ctx.fill();

  // Curved green crescent body
  traceCrescent(0);
  const grad = ctx.createLinearGradient(cx - 30, cy - 42, cx + 38, cy + 44);
  grad.addColorStop(0, tile.lightHex);
  grad.addColorStop(0.5, tile.hex);
  grad.addColorStop(1, tile.darkHex);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 5.5;
  ctx.strokeStyle = '#073517';
  ctx.stroke();

  // Lighter pale slice highlight along curve
  ctx.strokeStyle = 'rgba(232, 255, 224, 0.85)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 10, cy - 30);
  ctx.quadraticCurveTo(cx + 28, cy - 14, cx + 24, cy + 20);
  ctx.stroke();

  // Tiny center vein/seed flecks
  const flecks = [
    [16, -20], [26, -2], [22, 18], [6, 30],
  ];
  ctx.fillStyle = 'rgba(11, 79, 34, 0.72)';
  for (const [fx, fy] of flecks) {
    ctx.beginPath();
    ctx.arc(cx + fx, cy + fy, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function bakeZoboCupTile(ctx, tile, size) {
  const cx = size / 2;
  const cy = size / 2 + 2;

  const traceCup = (offsetY = 0) => {
    ctx.beginPath();
    ctx.moveTo(cx - 36, cy - 38 + offsetY);
    ctx.lineTo(cx + 36, cy - 38 + offsetY);
    ctx.lineTo(cx + 25, cy + 42 + offsetY);
    ctx.lineTo(cx - 25, cy + 42 + offsetY);
    ctx.closePath();
  };

  // Drop shadow
  traceCup(6);
  ctx.fillStyle = 'rgba(34, 10, 28, 0.44)';
  ctx.fill();

  // Tall trapezoid cup filled with rich hibiscus Zobo
  traceCup(0);
  const grad = ctx.createLinearGradient(cx - 32, cy - 38, cx + 32, cy + 42);
  grad.addColorStop(0, tile.lightHex);
  grad.addColorStop(0.42, tile.hex);
  grad.addColorStop(1, tile.darkHex);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 5.5;
  ctx.strokeStyle = '#38032a';
  ctx.stroke();

  // Cup glossy highlight stripe
  ctx.fillStyle = 'rgba(255, 232, 250, 0.34)';
  ctx.beginPath();
  ctx.moveTo(cx - 24, cy - 28);
  ctx.lineTo(cx - 12, cy - 28);
  ctx.lineTo(cx - 8, cy + 32);
  ctx.lineTo(cx - 17, cy + 32);
  ctx.closePath();
  ctx.fill();

  // Frothy white-pink rim oval on top
  ctx.beginPath();
  ctx.ellipse(cx, cy - 38, 35, 9, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#ffe4f7';
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = '#38032a';
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(cx, cy - 38, 28, 5.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#9c1477';
  ctx.fill();

  // Cute festive striped straw & tiny hibiscus petal garnish
  ctx.strokeStyle = '#ffe07a';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx + 12, cy - 39);
  ctx.lineTo(cx + 22, cy - 52);
  ctx.stroke();

  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(cx, cy + 2, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff6bb5';
  ctx.beginPath();
  ctx.arc(cx, cy + 2, 5.5, 0, Math.PI * 2);
  ctx.fill();
}

function bakeCrystalTexture(scene, crystal, size = 128) {
  const key = `${ASSET_KEYS.CRYSTAL_PREFIX}${crystal.id}`;
  if (scene.textures.exists(key)) return;

  const tile = getTileTheme(crystal.id);
  const canvasTexture = scene.textures.createCanvas(key, size, size);
  const ctx = canvasTexture.getContext();
  ctx.clearRect(0, 0, size, size);

  switch (tile.id) {
    case 'ruby':
      bakeKolaNutTile(ctx, tile, size);
      break;
    case 'sapphire':
      bakeJollofBowlTile(ctx, tile, size);
      break;
    case 'emerald':
      bakeSuyaSkewerTile(ctx, tile, size);
      break;
    case 'sunstone':
      bakePuffPuffTile(ctx, tile, size);
      break;
    case 'amethyst':
      bakePlantainTile(ctx, tile, size);
      break;
    case 'azure':
    default:
      bakeZoboCupTile(ctx, tile, size);
      break;
  }

  canvasTexture.refresh();
}

function bakeParticleGlow(scene, size = 32) {
  if (scene.textures.exists(ASSET_KEYS.PARTICLE_GLOW)) return;
  const tex = scene.textures.createCanvas(ASSET_KEYS.PARTICLE_GLOW, size, size);
  const ctx = tex.getContext();
  const c = size / 2;
  const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
  grad.addColorStop(0, 'rgba(255, 251, 224, 1)');
  grad.addColorStop(0.38, 'rgba(245, 184, 46, 0.72)');
  grad.addColorStop(1, 'rgba(240, 113, 36, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  tex.refresh();
}

function bakeBoardCell(scene, size = 96) {
  if (scene.textures.exists(ASSET_KEYS.BOARD_CELL)) return;
  const tex = scene.textures.createCanvas(ASSET_KEYS.BOARD_CELL, size, size);
  const ctx = tex.getContext();
  const pad = 4;
  const radius = 14;
  const w = size - pad * 2;
  const h = size - pad * 2;

  // Warm carved earth/calabash tile recess so vibrant food tiles pop cleanly
  ctx.beginPath();
  ctx.roundRect(pad, pad, w, h, radius);
  const grad = ctx.createLinearGradient(0, pad, 0, pad + h);
  grad.addColorStop(0, 'rgba(84, 48, 28, 0.76)');
  grad.addColorStop(1, 'rgba(54, 29, 16, 0.84)');
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(245, 184, 46, 0.30)';
  ctx.stroke();

  // Subtle geometric Adire corner diamond motif
  ctx.fillStyle = 'rgba(255, 224, 122, 0.14)';
  ctx.beginPath();
  ctx.moveTo(size / 2, pad + 6);
  ctx.lineTo(size / 2 + 5, pad + 11);
  ctx.lineTo(size / 2, pad + 16);
  ctx.lineTo(size / 2 - 5, pad + 11);
  ctx.closePath();
  ctx.fill();

  tex.refresh();
}

function bakeCorruptedTile(scene, key, heavy = false, size = 96) {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, size, size);
  const ctx = tex.getContext();
  const pad = 4;
  const w = size - pad * 2;
  const h = size - pad * 2;

  // Ash-covered tile (replaces corruption blight)
  ctx.beginPath();
  ctx.roundRect(pad, pad, w, h, 14);
  const grad = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size * 0.56);
  grad.addColorStop(0, heavy ? 'rgba(128, 120, 114, 0.94)' : 'rgba(168, 158, 148, 0.78)');
  grad.addColorStop(0.65, heavy ? 'rgba(72, 66, 62, 0.95)' : 'rgba(104, 96, 90, 0.84)');
  grad.addColorStop(1, 'rgba(42, 36, 33, 0.96)');
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.lineWidth = heavy ? 4.5 : 3;
  ctx.strokeStyle = heavy ? '#f0a854' : '#d6ccc2';
  ctx.stroke();

  // Ash puffs and faint warm ember speck
  const puffs = [
    [28, 30, 12], [64, 34, 10], [34, 66, 13], [66, 64, 11], [48, 48, 14],
  ];
  for (const [px, py, pr] of puffs) {
    ctx.fillStyle = heavy ? 'rgba(48, 43, 40, 0.55)' : 'rgba(235, 228, 220, 0.35)';
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }
  if (heavy) {
    ctx.fillStyle = 'rgba(240, 113, 36, 0.85)';
    ctx.beginPath();
    ctx.arc(48, 48, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  tex.refresh();
}

function bakeIceOverlay(scene, key, heavy = false, size = 128) {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, size, size);
  const ctx = tex.getContext();
  const pad = 8;
  const w = size - pad * 2;
  const h = size - pad * 2;

  // Sealed clay pot rim & terracotta cover (replaces frost ice)
  ctx.beginPath();
  ctx.roundRect(pad, pad, w, h, 26);
  const grad = ctx.createLinearGradient(pad, pad, pad + w, pad + h);
  grad.addColorStop(0, heavy ? 'rgba(219, 120, 74, 0.72)' : 'rgba(227, 145, 96, 0.50)');
  grad.addColorStop(0.5, heavy ? 'rgba(176, 78, 39, 0.58)' : 'rgba(186, 94, 52, 0.34)');
  grad.addColorStop(1, heavy ? 'rgba(116, 44, 18, 0.72)' : 'rgba(130, 52, 22, 0.50)');
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.lineWidth = heavy ? 7.5 : 5;
  ctx.strokeStyle = heavy ? '#ffd1a1' : '#f2b88b';
  ctx.stroke();

  // Clay pot geometric cross-band mark
  ctx.strokeStyle = heavy ? 'rgba(255, 228, 179, 0.88)' : 'rgba(255, 228, 179, 0.65)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(pad + 14, pad + 18);
  ctx.lineTo(size - pad - 14, pad + 18);
  ctx.moveTo(pad + 14, size - pad - 18);
  ctx.lineTo(size - pad - 14, size - pad - 18);
  ctx.stroke();

  if (heavy) {
    ctx.beginPath();
    ctx.roundRect(18, 18, size - 36, size - 36, 18);
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255, 214, 153, 0.75)';
    ctx.stroke();
  }

  tex.refresh();
}

function bakeStoneBarrier(scene, key, heavy = false, size = 128) {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, size, size);
  const ctx = tex.getContext();

  // Shadow
  ctx.beginPath();
  ctx.roundRect(10, 14, size - 20, size - 20, 18);
  ctx.fillStyle = 'rgba(34, 14, 6, 0.48)';
  ctx.fill();

  // Laterite red-earth mud-brick block
  ctx.beginPath();
  ctx.roundRect(10, 8, size - 20, size - 20, 18);
  const grad = ctx.createLinearGradient(10, 8, size - 10, size - 12);
  grad.addColorStop(0, heavy ? '#c95b34' : '#d97648');
  grad.addColorStop(0.55, heavy ? '#9b3b1e' : '#b24b28');
  grad.addColorStop(1, '#5e1f0e');
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.lineWidth = 4.5;
  ctx.strokeStyle = heavy ? '#f5b82e' : '#3d1307';
  ctx.stroke();

  // Brick courses & carved bevel
  ctx.strokeStyle = 'rgba(58, 18, 7, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(14, 48);
  ctx.lineTo(size - 14, 48);
  ctx.moveTo(14, 82);
  ctx.lineTo(size - 14, 82);
  ctx.moveTo(64, 10);
  ctx.lineTo(64, 48);
  ctx.moveTo(38, 48);
  ctx.lineTo(38, 82);
  ctx.moveTo(90, 48);
  ctx.lineTo(90, 82);
  ctx.stroke();

  // Sun-baked highlight & straw flecks
  ctx.strokeStyle = 'rgba(255, 224, 178, 0.38)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(20, 18, size - 40, size - 40, 12);
  ctx.stroke();

  if (!heavy) {
    ctx.strokeStyle = 'rgba(42, 12, 5, 0.85)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(46, 22);
    ctx.lineTo(58, 56);
    ctx.lineTo(44, 84);
    ctx.moveTo(58, 56);
    ctx.lineTo(86, 68);
    ctx.stroke();
  }

  tex.refresh();
}

function bakeLockedOverlay(scene, key, heavy = false, size = 128) {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, size, size);
  const ctx = tex.getContext();

  // Woven raffia fiber straps tied in a crisscross over the tile
  const drawRaffia = (x1, y1, x2, y2) => {
    ctx.strokeStyle = '#4a2b0d';
    ctx.lineWidth = heavy ? 14 : 11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.strokeStyle = heavy ? '#f5cf70' : '#deb262';
    ctx.lineWidth = heavy ? 8 : 6;
    ctx.setLineDash([10, 6]);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.setLineDash([]);
  };

  drawRaffia(14, 14, size - 14, size - 14);
  drawRaffia(size - 14, 14, 14, size - 14);

  // Tied raffia bow/knot in center
  const cx = size / 2;
  const cy = size / 2;
  ctx.fillStyle = heavy ? '#d9a43d' : '#b88635';
  ctx.strokeStyle = '#4a2b0d';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(cx - 12, cy, 12, 8, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cx + 12, cy, 12, 8, 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffe299';
  ctx.beginPath();
  ctx.arc(cx, cy, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  tex.refresh();
}

function bakeVinesOverlay(scene, key, heavy = false, size = 128) {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, size, size);
  const ctx = tex.getContext();

  // Yam / cassava curling farm vines
  const drawVine = (pts, width) => {
    ctx.strokeStyle = '#0f3619';
    ctx.lineWidth = width + 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    ctx.quadraticCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1]);
    ctx.stroke();

    ctx.strokeStyle = heavy ? '#2cc95d' : '#008751';
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    ctx.quadraticCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1]);
    ctx.stroke();
  };

  drawVine([[12, 24], [64, 52], [116, 20]], heavy ? 9 : 7);
  drawVine([[14, 104], [60, 74], [116, 108]], heavy ? 9 : 7);
  drawVine([[24, 12], [56, 68], [22, 114]], heavy ? 8 : 6);
  if (heavy) {
    drawVine([[104, 14], [74, 66], [106, 114]], 8);
  }

  // Heart-shaped yam leaves
  const leaves = heavy
    ? [[30, 34], [94, 30], [34, 96], [96, 98], [64, 62]]
    : [[30, 34], [94, 30], [34, 96], [96, 98]];
  for (const [lx, ly] of leaves) {
    ctx.fillStyle = '#6fe069';
    ctx.strokeStyle = '#0f3619';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(lx, ly, 9, 6, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  tex.refresh();
}

function bakeForestSpirit(scene, size = 128) {
  if (scene.textures.exists(ASSET_KEYS.FOREST_SPIRIT)) return;
  const tex = scene.textures.createCanvas(ASSET_KEYS.FOREST_SPIRIT, size, size);
  const ctx = tex.getContext();
  const cx = size / 2;
  const cy = size / 2 + 8;

  // Warm golden aura around Mbe the Tortoise
  const aura = ctx.createRadialGradient(cx, cy - 4, 8, cx, cy - 4, size * 0.46);
  aura.addColorStop(0, 'rgba(255, 240, 180, 0.92)');
  aura.addColorStop(0.55, 'rgba(245, 184, 46, 0.42)');
  aura.addColorStop(1, 'rgba(245, 184, 46, 0)');
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, size, size);

  // Cute tortoise paws
  ctx.fillStyle = '#5eb86c';
  ctx.strokeStyle = '#183d20';
  ctx.lineWidth = 3.5;
  for (const px of [-26, 26]) {
    ctx.beginPath();
    ctx.ellipse(cx + px, cy + 20, 11, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Cheerful peeking tortoise head on top
  ctx.fillStyle = '#7ad47f';
  ctx.beginPath();
  ctx.arc(cx, cy - 30, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Friendly eyes & gentle smile
  ctx.fillStyle = '#1a2e1f';
  ctx.beginPath();
  ctx.arc(cx - 6, cy - 33, 3.2, 0, Math.PI * 2);
  ctx.arc(cx + 6, cy - 33, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx - 5, cy - 34, 1.3, 0, Math.PI * 2);
  ctx.arc(cx + 7, cy - 34, 1.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1a2e1f';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(cx, cy - 26, 5.5, 0.2, Math.PI - 0.2);
  ctx.stroke();

  // Domed Nigerian patterned tortoise shell
  ctx.beginPath();
  ctx.ellipse(cx, cy + 4, 34, 27, 0, 0, Math.PI * 2);
  const shellGrad = ctx.createRadialGradient(cx - 10, cy - 10, 4, cx, cy + 4, 36);
  shellGrad.addColorStop(0, '#f5b82e');
  shellGrad.addColorStop(0.45, '#b8621c');
  shellGrad.addColorStop(1, '#592c0a');
  ctx.fillStyle = shellGrad;
  ctx.fill();
  ctx.lineWidth = 4.5;
  ctx.strokeStyle = '#331906';
  ctx.stroke();

  // Decorative emerald & gold shell hexagon pattern
  ctx.fillStyle = '#008751';
  ctx.strokeStyle = '#ffe07a';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 2, 14, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx - 14, cy + 2);
  ctx.lineTo(cx - 32, cy + 4);
  ctx.moveTo(cx + 14, cy + 2);
  ctx.lineTo(cx + 32, cy + 4);
  ctx.moveTo(cx, cy + 13);
  ctx.lineTo(cx, cy + 30);
  ctx.stroke();

  tex.refresh();
}

export function bakeAllFoundationTextures(scene) {
  for (const crystal of CRYSTAL_TYPES) {
    bakeCrystalTexture(scene, crystal);
  }
  bakeParticleGlow(scene);
  bakeBoardCell(scene);

  bakeCorruptedTile(scene, ASSET_KEYS.OBSTACLE_CORRUPTED, false);
  bakeCorruptedTile(scene, ASSET_KEYS.OBSTACLE_CORRUPTED_2, true);
  bakeIceOverlay(scene, ASSET_KEYS.OBSTACLE_ICE, false);
  bakeIceOverlay(scene, ASSET_KEYS.OBSTACLE_ICE_2, true);
  bakeStoneBarrier(scene, ASSET_KEYS.OBSTACLE_STONE, false);
  bakeStoneBarrier(scene, ASSET_KEYS.OBSTACLE_STONE_2, true);
  bakeLockedOverlay(scene, ASSET_KEYS.OBSTACLE_LOCKED, false);
  bakeLockedOverlay(scene, ASSET_KEYS.OBSTACLE_LOCKED_2, true);
  bakeVinesOverlay(scene, ASSET_KEYS.OBSTACLE_VINES, false);
  bakeVinesOverlay(scene, ASSET_KEYS.OBSTACLE_VINES_2, true);
  bakeForestSpirit(scene);
}
