/**
 * Kola Nut Crush — Unified Printmaking Texture Factory
 * Bakes crisp, flat-fill, thick-outlined Nigerian ingredient tiles (~85% cell fill),
 * light sand/cream board cells for maximum contrast, and hand-crafted obstacles & Mbe.
 */

import { ASSET_KEYS, CRYSTAL_TYPES } from '../data/config.js';
import { THEME_PALETTE } from '../data/theme.js';
import { ART_INK, drawIngredientOnCanvas } from '../ui/tileArt.js';

function bakeCrystalTexture(scene, crystal, size = 128) {
  const key = `${ASSET_KEYS.CRYSTAL_PREFIX}${crystal.id}`;
  if (scene.textures.exists(key)) return;

  const canvasTexture = scene.textures.createCanvas(key, size, size);
  const ctx = canvasTexture.getContext();
  ctx.clearRect(0, 0, size, size);
  drawIngredientOnCanvas(ctx, crystal.id, size);
  canvasTexture.refresh();
}

function bakeParticleGlow(scene, size = 32) {
  if (scene.textures.exists(ASSET_KEYS.PARTICLE_GLOW)) return;
  const tex = scene.textures.createCanvas(ASSET_KEYS.PARTICLE_GLOW, size, size);
  const ctx = tex.getContext();
  const c = size / 2;
  const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
  grad.addColorStop(0, 'rgba(255, 250, 224, 0.95)');
  grad.addColorStop(0.5, 'rgba(242, 190, 56, 0.45)');
  grad.addColorStop(1, 'rgba(242, 190, 56, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  tex.refresh();
}

function bakeBoardCell(scene, size = 96) {
  if (scene.textures.exists(ASSET_KEYS.BOARD_CELL)) return;
  const tex = scene.textures.createCanvas(ASSET_KEYS.BOARD_CELL, size, size);
  const ctx = tex.getContext();
  const pad = 2;
  const radius = 12;
  const w = size - pad * 2;
  const h = size - pad * 2;

  // Light sand / warm cream board cell so all 6 ingredients pop clearly
  ctx.beginPath();
  ctx.roundRect(pad, pad, w, h, radius);
  ctx.fillStyle = THEME_PALETTE.sandCell;
  ctx.fill();

  ctx.lineWidth = 2;
  ctx.strokeStyle = '#c8ab7a';
  ctx.stroke();

  // Subtle Uli-inspired print corner dot (low contrast so tiles stay primary)
  ctx.fillStyle = 'rgba(138, 102, 54, 0.14)';
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 4, 0, Math.PI * 2);
  ctx.fill();

  tex.refresh();
}

function bakeCorruptedTile(scene, key, heavy = false, size = 96) {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, size, size);
  const ctx = tex.getContext();
  const pad = 3;
  const w = size - pad * 2;
  const h = size - pad * 2;

  // Flat print-style ash overlay tile with bold dark ink border
  ctx.beginPath();
  ctx.roundRect(pad, pad, w, h, 12);
  ctx.fillStyle = heavy ? 'rgba(72, 65, 60, 0.88)' : 'rgba(128, 120, 112, 0.68)';
  ctx.fill();

  ctx.lineWidth = heavy ? 4.5 : 3;
  ctx.strokeStyle = ART_INK;
  ctx.stroke();

  // Flat ash puffs + subtle top-left highlight
  const puffs = [
    [28, 30, 11],
    [66, 33, 10],
    [32, 66, 12],
    [66, 66, 10],
    [48, 49, 13],
  ];
  for (const [px, py, pr] of puffs) {
    ctx.fillStyle = heavy ? '#554d48' : '#b7afa6';
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255, 248, 232, 0.35)';
  ctx.beginPath();
  ctx.ellipse(25, 24, 7, 4, -0.5, 0, Math.PI * 2);
  ctx.fill();

  if (heavy) {
    ctx.fillStyle = '#e87c14';
    ctx.strokeStyle = ART_INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(48, 48, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  tex.refresh();
}

function bakeIceOverlay(scene, key, heavy = false, size = 128) {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, size, size);
  const ctx = tex.getContext();
  const pad = 7;
  const w = size - pad * 2;
  const h = size - pad * 2;

  // Flat-print terracotta sealed clay pot frame over the cell
  ctx.beginPath();
  ctx.roundRect(pad, pad, w, h, 22);
  ctx.fillStyle = heavy ? 'rgba(184, 74, 39, 0.54)' : 'rgba(204, 100, 56, 0.34)';
  ctx.fill();

  ctx.lineWidth = 5.5;
  ctx.strokeStyle = ART_INK;
  ctx.stroke();

  // Inner terracotta rim highlight & Uli zigzag rim accent
  ctx.lineWidth = 3;
  ctx.strokeStyle = heavy ? '#f2be38' : '#f6ead2';
  ctx.beginPath();
  ctx.roundRect(pad + 5, pad + 5, w - 10, h - 10, 17);
  ctx.stroke();

  ctx.strokeStyle = ART_INK;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(pad + 16, pad + 18);
  ctx.lineTo(size - pad - 16, pad + 18);
  ctx.moveTo(pad + 16, size - pad - 18);
  ctx.lineTo(size - pad - 16, size - pad - 18);
  ctx.stroke();

  // Top-left print highlight
  ctx.fillStyle = 'rgba(255, 245, 224, 0.45)';
  ctx.beginPath();
  ctx.ellipse(28, 28, 10, 4.5, -0.6, 0, Math.PI * 2);
  ctx.fill();

  tex.refresh();
}

function bakeStoneBarrier(scene, key, heavy = false, size = 128) {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, size, size);
  const ctx = tex.getContext();

  // Flat hard offset ink shadow
  ctx.beginPath();
  ctx.roundRect(12, 16, size - 22, size - 22, 16);
  ctx.fillStyle = 'rgba(36, 18, 8, 0.34)';
  ctx.fill();

  // Laterite red-earth mud-brick block
  ctx.beginPath();
  ctx.roundRect(10, 10, size - 20, size - 20, 16);
  ctx.fillStyle = heavy ? '#a83c1c' : '#c76138';
  ctx.fill();

  ctx.lineWidth = 5.5;
  ctx.strokeStyle = ART_INK;
  ctx.stroke();

  // Flat masonry courses
  ctx.strokeStyle = ART_INK;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(14, 48);
  ctx.lineTo(size - 14, 48);
  ctx.moveTo(14, 82);
  ctx.lineTo(size - 14, 82);
  ctx.moveTo(64, 12);
  ctx.lineTo(64, 48);
  ctx.moveTo(38, 48);
  ctx.lineTo(38, 82);
  ctx.moveTo(90, 48);
  ctx.lineTo(90, 82);
  ctx.stroke();

  // Soft top-left highlight brick face
  ctx.fillStyle = heavy ? '#c95a35' : '#e08558';
  ctx.beginPath();
  ctx.roundRect(18, 17, 38, 22, 6);
  ctx.fill();

  if (!heavy) {
    ctx.strokeStyle = ART_INK;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(46, 24);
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

  const drawRaffia = (x1, y1, x2, y2) => {
    ctx.strokeStyle = ART_INK;
    ctx.lineWidth = heavy ? 14 : 11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.strokeStyle = heavy ? '#f2be38' : '#dca64a';
    ctx.lineWidth = heavy ? 7.5 : 5.5;
    ctx.setLineDash([10, 6]);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.setLineDash([]);
  };

  drawRaffia(14, 14, size - 14, size - 14);
  drawRaffia(size - 14, 14, 14, size - 14);

  const cx = size / 2;
  const cy = size / 2;
  ctx.fillStyle = heavy ? '#e89d24' : '#c98e32';
  ctx.strokeStyle = ART_INK;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.ellipse(cx - 12, cy, 12, 8, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cx + 12, cy, 12, 8, 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fbe3a4';
  ctx.beginPath();
  ctx.arc(cx, cy, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  tex.refresh();
}

function bakeVinesOverlay(scene, key, heavy = false, size = 128) {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, size, size);
  const ctx = tex.getContext();

  const drawVine = (pts, width) => {
    ctx.strokeStyle = ART_INK;
    ctx.lineWidth = width + 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    ctx.quadraticCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1]);
    ctx.stroke();

    ctx.strokeStyle = heavy ? '#28a855' : '#008751';
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    ctx.quadraticCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1]);
    ctx.stroke();
  };

  drawVine([[12, 24], [64, 52], [116, 20]], heavy ? 8 : 6);
  drawVine([[14, 104], [60, 74], [116, 108]], heavy ? 8 : 6);
  drawVine([[24, 12], [56, 68], [22, 114]], heavy ? 7 : 5);
  if (heavy) {
    drawVine([[104, 14], [74, 66], [106, 114]], 7);
  }

  const leaves = heavy
    ? [[30, 34], [94, 30], [34, 96], [96, 98], [64, 62]]
    : [[30, 34], [94, 30], [34, 96], [96, 98]];
  for (const [lx, ly] of leaves) {
    ctx.fillStyle = '#6ad464';
    ctx.strokeStyle = ART_INK;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(lx, ly, 9.5, 6.2, 0.5, 0, Math.PI * 2);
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
  const cy = size / 2 + 10;

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Soft cream/gold flat badge backing behind Mbe so he stands out on every cell
  ctx.fillStyle = '#f2be38';
  ctx.strokeStyle = ART_INK;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.arc(cx, cy - 4, 48, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Tortoise paws
  ctx.fillStyle = '#4fb361';
  ctx.strokeStyle = ART_INK;
  ctx.lineWidth = 4.5;
  for (const px of [-26, 26]) {
    ctx.beginPath();
    ctx.ellipse(cx + px, cy + 18, 10, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Cheerful peeking tortoise head
  ctx.fillStyle = '#66c976';
  ctx.beginPath();
  ctx.arc(cx, cy - 30, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Crisp ink eyes & smile
  ctx.fillStyle = ART_INK;
  ctx.beginPath();
  ctx.arc(cx - 6, cy - 33, 3.2, 0, Math.PI * 2);
  ctx.arc(cx + 6, cy - 33, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = ART_INK;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(cx, cy - 26, 5.5, 0.2, Math.PI - 0.2);
  ctx.stroke();

  // Flat-print Nigerian patterned tortoise shell
  ctx.beginPath();
  ctx.ellipse(cx, cy + 4, 34, 26, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#c4681c';
  ctx.fill();
  ctx.lineWidth = 5.5;
  ctx.strokeStyle = ART_INK;
  ctx.stroke();

  // Emerald shell scute + top-left highlight
  ctx.fillStyle = '#008751';
  ctx.strokeStyle = ART_INK;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 3, 14, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx - 14, cy + 3);
  ctx.lineTo(cx - 32, cy + 5);
  ctx.moveTo(cx + 14, cy + 3);
  ctx.lineTo(cx + 32, cy + 5);
  ctx.moveTo(cx, cy + 14);
  ctx.lineTo(cx, cy + 29);
  ctx.stroke();

  ctx.fillStyle = '#eb9438';
  ctx.beginPath();
  ctx.ellipse(cx - 16, cy - 11, 7, 4, -0.4, 0, Math.PI * 2);
  ctx.fill();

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
