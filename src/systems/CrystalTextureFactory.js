/**
 * Crystal Frontier — Procedural High-DPI Texture Factory
 * Bakes crisp, distinctive gem silhouettes (each with its own shape + carved
 * rune symbol for accessibility), board tile recesses, soft ambient glow motes,
 * all 5 obstacle types (1-layer & 2-layer states), and the luminous forest spirit.
 */

import { ASSET_KEYS, CRYSTAL_TYPES } from '../data/config.js';

function drawPolygon(ctx, cx, cy, sides, radius, rotation = -Math.PI / 2) {
  ctx.beginPath();
  for (let i = 0; i < sides; i += 1) {
    const angle = rotation + (i * Math.PI * 2) / sides;
    const x = cx + Math.cos(angle) * radius;
    const y = cy + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function traceCrystalShape(ctx, shape, cx, cy, r) {
  switch (shape) {
    case 'diamond':
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 1.04);
      ctx.lineTo(cx + r * 0.86, cy - r * 0.08);
      ctx.lineTo(cx, cy + r * 1.02);
      ctx.lineTo(cx - r * 0.86, cy - r * 0.08);
      ctx.closePath();
      break;
    case 'teardrop':
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 1.04);
      ctx.bezierCurveTo(cx + r * 0.56, cy - r * 0.42, cx + r * 0.94, cy + r * 0.2, cx + r * 0.72, cy + r * 0.64);
      ctx.quadraticCurveTo(cx, cy + r * 1.12, cx - r * 0.72, cy + r * 0.64);
      ctx.bezierCurveTo(cx - r * 0.94, cy + r * 0.2, cx - r * 0.56, cy - r * 0.42, cx, cy - r * 1.04);
      ctx.closePath();
      break;
    case 'hexagon':
      drawPolygon(ctx, cx, cy, 6, r * 0.96, -Math.PI / 2);
      break;
    case 'octagon':
      drawPolygon(ctx, cx, cy, 8, r * 0.96, -Math.PI / 8);
      break;
    case 'triangle':
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.98);
      ctx.lineTo(cx + r * 0.96, cy + r * 0.72);
      ctx.lineTo(cx, cy + r * 0.96);
      ctx.lineTo(cx - r * 0.96, cy + r * 0.72);
      ctx.closePath();
      break;
    case 'star':
      ctx.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const angle = -Math.PI / 2 + (i * Math.PI) / 4;
        const dist = i % 2 === 0 ? r * 1.02 : r * 0.58;
        const x = cx + Math.cos(angle) * dist;
        const y = cy + Math.sin(angle) * dist;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      break;
    default:
      drawPolygon(ctx, cx, cy, 6, r * 0.92);
  }
}

function drawInnerSymbol(ctx, symbol, cx, cy, s) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (symbol) {
    case 'flame':
      ctx.beginPath();
      ctx.moveTo(cx, cy - s * 0.9);
      ctx.quadraticCurveTo(cx + s * 0.65, cy - s * 0.05, cx, cy + s * 0.78);
      ctx.quadraticCurveTo(cx - s * 0.65, cy - s * 0.05, cx, cy - s * 0.9);
      ctx.fill();
      ctx.stroke();
      break;
    case 'wave':
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.7, cy + s * 0.12);
      ctx.quadraticCurveTo(cx - s * 0.35, cy - s * 0.48, cx, cy + s * 0.12);
      ctx.quadraticCurveTo(cx + s * 0.35, cy + s * 0.72, cx + s * 0.7, cy + s * 0.12);
      ctx.stroke();
      break;
    case 'leaf':
      ctx.beginPath();
      ctx.moveTo(cx, cy - s * 0.78);
      ctx.quadraticCurveTo(cx + s * 0.72, cy - s * 0.15, cx, cy + s * 0.78);
      ctx.quadraticCurveTo(cx - s * 0.72, cy - s * 0.15, cx, cy - s * 0.78);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, cy - s * 0.42);
      ctx.lineTo(cx, cy + s * 0.56);
      ctx.stroke();
      break;
    case 'sun':
      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      for (let i = 0; i < 4; i += 1) {
        const a = (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * s * 0.58, cy + Math.sin(a) * s * 0.58);
        ctx.lineTo(cx + Math.cos(a) * s * 0.85, cy + Math.sin(a) * s * 0.85);
        ctx.stroke();
      }
      break;
    case 'crescent':
      ctx.beginPath();
      ctx.arc(cx, cy + s * 0.1, s * 0.52, Math.PI * 0.35, Math.PI * 1.65);
      ctx.quadraticCurveTo(cx - s * 0.05, cy + s * 0.1, cx + s * 0.24, cy + s * 0.56);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'spark':
      ctx.beginPath();
      ctx.moveTo(cx, cy - s * 0.75);
      ctx.lineTo(cx + s * 0.18, cy - s * 0.18);
      ctx.lineTo(cx + s * 0.75, cy);
      ctx.lineTo(cx + s * 0.18, cy + s * 0.18);
      ctx.lineTo(cx, cy + s * 0.75);
      ctx.lineTo(cx - s * 0.18, cy + s * 0.18);
      ctx.lineTo(cx - s * 0.75, cy);
      ctx.lineTo(cx - s * 0.18, cy - s * 0.18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    default:
      break;
  }
  ctx.restore();
}

function bakeCrystalTexture(scene, crystal, size = 128) {
  const key = `${ASSET_KEYS.CRYSTAL_PREFIX}${crystal.id}`;
  if (scene.textures.exists(key)) return;

  const canvasTexture = scene.textures.createCanvas(key, size, size);
  const ctx = canvasTexture.getContext();
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.38;

  ctx.clearRect(0, 0, size, size);

  ctx.save();
  ctx.translate(0, 5);
  traceCrystalShape(ctx, crystal.shape, cx, cy, r);
  ctx.fillStyle = 'rgba(4, 15, 12, 0.42)';
  ctx.fill();
  ctx.restore();

  const gradient = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  gradient.addColorStop(0, crystal.lightHex);
  gradient.addColorStop(0.45, crystal.hex);
  gradient.addColorStop(1, crystal.darkHex);

  traceCrystalShape(ctx, crystal.shape, cx, cy, r);
  ctx.fillStyle = gradient;
  ctx.fill();

  ctx.lineWidth = 4;
  ctx.strokeStyle = crystal.darkHex;
  ctx.stroke();

  ctx.save();
  traceCrystalShape(ctx, crystal.shape, cx, cy, r * 0.74);
  const innerGrad = ctx.createLinearGradient(cx - r * 0.6, cy - r * 0.7, cx + r * 0.6, cy + r * 0.7);
  innerGrad.addColorStop(0, 'rgba(255, 255, 255, 0.36)');
  innerGrad.addColorStop(0.55, 'rgba(255, 255, 255, 0.04)');
  innerGrad.addColorStop(1, 'rgba(0, 0, 0, 0.18)');
  ctx.fillStyle = innerGrad;
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.stroke();
  ctx.restore();

  drawInnerSymbol(ctx, crystal.symbol, cx, cy + 1, r * 0.44);

  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.24, cy - r * 0.42, r * 0.18, r * 0.09, -0.55, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.fill();
  ctx.restore();

  canvasTexture.refresh();
}

function bakeParticleGlow(scene, size = 32) {
  if (scene.textures.exists(ASSET_KEYS.PARTICLE_GLOW)) return;
  const tex = scene.textures.createCanvas(ASSET_KEYS.PARTICLE_GLOW, size, size);
  const ctx = tex.getContext();
  const c = size / 2;
  const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
  grad.addColorStop(0, 'rgba(255, 251, 224, 1)');
  grad.addColorStop(0.35, 'rgba(232, 200, 112, 0.68)');
  grad.addColorStop(1, 'rgba(45, 212, 191, 0)');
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

  ctx.beginPath();
  ctx.roundRect(pad, pad, w, h, radius);
  const grad = ctx.createLinearGradient(0, pad, 0, pad + h);
  grad.addColorStop(0, 'rgba(13, 40, 34, 0.84)');
  grad.addColorStop(1, 'rgba(8, 25, 21, 0.9)');
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(72, 148, 128, 0.28)';
  ctx.stroke();

  tex.refresh();
}

function bakeCorruptedTile(scene, key, heavy = false, size = 96) {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, size, size);
  const ctx = tex.getContext();
  const pad = 4;
  const w = size - pad * 2;
  const h = size - pad * 2;

  ctx.beginPath();
  ctx.roundRect(pad, pad, w, h, 14);
  const grad = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size * 0.56);
  grad.addColorStop(0, heavy ? 'rgba(168, 62, 224, 0.88)' : 'rgba(138, 52, 188, 0.68)');
  grad.addColorStop(0.65, heavy ? 'rgba(68, 18, 92, 0.92)' : 'rgba(54, 18, 74, 0.78)');
  grad.addColorStop(1, 'rgba(28, 8, 42, 0.95)');
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.lineWidth = heavy ? 4.5 : 3;
  ctx.strokeStyle = heavy ? '#d882ff' : '#a855f7';
  ctx.stroke();

  // Jagged corruption fissures
  ctx.strokeStyle = heavy ? 'rgba(240, 171, 252, 0.85)' : 'rgba(216, 180, 254, 0.6)';
  ctx.lineWidth = heavy ? 2.4 : 1.8;
  ctx.beginPath();
  ctx.moveTo(18, 22);
  ctx.lineTo(36, 40);
  ctx.lineTo(30, 58);
  ctx.lineTo(54, 76);
  ctx.moveTo(74, 24);
  ctx.lineTo(58, 44);
  ctx.lineTo(66, 68);
  ctx.stroke();

  tex.refresh();
}

function bakeIceOverlay(scene, key, heavy = false, size = 128) {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, size, size);
  const ctx = tex.getContext();
  const pad = 6;
  const w = size - pad * 2;
  const h = size - pad * 2;

  ctx.beginPath();
  ctx.roundRect(pad, pad, w, h, 20);
  const grad = ctx.createLinearGradient(pad, pad, pad + w, pad + h);
  grad.addColorStop(0, heavy ? 'rgba(210, 247, 255, 0.62)' : 'rgba(195, 242, 255, 0.42)');
  grad.addColorStop(0.5, heavy ? 'rgba(116, 208, 242, 0.44)' : 'rgba(116, 208, 242, 0.26)');
  grad.addColorStop(1, heavy ? 'rgba(56, 152, 202, 0.6)' : 'rgba(56, 152, 202, 0.4)');
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.lineWidth = heavy ? 7 : 5;
  ctx.strokeStyle = heavy ? 'rgba(225, 250, 255, 0.96)' : 'rgba(186, 240, 255, 0.85)';
  ctx.stroke();

  // Diagonal frosted shine
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(pad, pad, w, h, 20);
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.beginPath();
  ctx.moveTo(14, pad);
  ctx.lineTo(42, pad);
  ctx.lineTo(14, 54);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(76, pad);
  ctx.lineTo(94, pad);
  ctx.lineTo(pad, 98);
  ctx.lineTo(pad, 80);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  if (heavy) {
    // Inner crystalline bevel frame indicating reinforced frost
    ctx.beginPath();
    ctx.roundRect(16, 16, size - 32, size - 32, 14);
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.stroke();
  }

  tex.refresh();
}

function bakeStoneBarrier(scene, key, heavy = false, size = 128) {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, size, size);
  const ctx = tex.getContext();

  ctx.beginPath();
  ctx.roundRect(10, 12, size - 20, size - 20, 22);
  ctx.fillStyle = 'rgba(5, 12, 10, 0.45)';
  ctx.fill();

  ctx.beginPath();
  ctx.roundRect(10, 8, size - 20, size - 20, 22);
  const grad = ctx.createLinearGradient(10, 8, size - 10, size - 12);
  grad.addColorStop(0, heavy ? '#6e7e7a' : '#859691');
  grad.addColorStop(0.55, heavy ? '#4a5754' : '#5e6d68');
  grad.addColorStop(1, '#2b3533');
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.lineWidth = 4;
  ctx.strokeStyle = heavy ? '#9fb0aa' : '#232c2a';
  ctx.stroke();

  // Carved bevel & moss accent
  ctx.beginPath();
  ctx.roundRect(22, 20, size - 44, size - 44, 14);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(226, 240, 234, 0.28)';
  ctx.stroke();

  // Moss tuft on top-left corner
  ctx.fillStyle = 'rgba(52, 168, 102, 0.72)';
  ctx.beginPath();
  ctx.ellipse(32, 18, 14, 7, -0.3, 0, Math.PI * 2);
  ctx.fill();

  // Fracture lines
  ctx.strokeStyle = heavy ? 'rgba(20, 28, 26, 0.5)' : 'rgba(18, 24, 22, 0.85)';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(46, 26);
  ctx.lineTo(58, 56);
  ctx.lineTo(44, 82);
  if (!heavy) {
    ctx.moveTo(58, 56);
    ctx.lineTo(86, 68);
  }
  ctx.stroke();

  tex.refresh();
}

function bakeLockedOverlay(scene, key, heavy = false, size = 128) {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, size, size);
  const ctx = tex.getContext();

  const drawChain = (x1, y1, x2, y2) => {
    ctx.strokeStyle = '#1d1610';
    ctx.lineWidth = heavy ? 13 : 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.strokeStyle = heavy ? '#eab85a' : '#b89452';
    ctx.lineWidth = heavy ? 7 : 5.5;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.setLineDash([]);
  };

  drawChain(16, 16, size - 16, size - 16);
  drawChain(size - 16, 16, 16, size - 16);

  // Central bronze padlock clasp
  const cx = size / 2;
  const cy = size / 2 + 4;
  ctx.strokeStyle = heavy ? '#fde08a' : '#d6b267';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy - 10, 10, Math.PI, 0);
  ctx.stroke();

  ctx.fillStyle = heavy ? '#c99330' : '#7b5d2b';
  ctx.strokeStyle = '#1d1610';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(cx - 15, cy - 10, 30, 26, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#1d1610';
  ctx.beginPath();
  ctx.arc(cx, cy + 1, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(cx - 2, cy + 2, 4, 8);

  tex.refresh();
}

function bakeVinesOverlay(scene, key, heavy = false, size = 128) {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, size, size);
  const ctx = tex.getContext();

  const drawVine = (pts, width) => {
    ctx.strokeStyle = '#092414';
    ctx.lineWidth = width + 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    ctx.quadraticCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1]);
    ctx.stroke();

    ctx.strokeStyle = heavy ? '#34d399' : '#22a366';
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    ctx.quadraticCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1]);
    ctx.stroke();
  };

  drawVine([[12, 24], [64, 54], [116, 20]], heavy ? 9 : 7);
  drawVine([[14, 104], [60, 72], [116, 108]], heavy ? 9 : 7);
  drawVine([[24, 12], [54, 68], [22, 114]], heavy ? 8 : 6);
  if (heavy) {
    drawVine([[104, 14], [74, 66], [106, 114]], 8);
  }

  // Tiny glowing leaf buds
  const buds = heavy
    ? [[32, 34], [94, 30], [34, 96], [96, 98], [64, 62]]
    : [[32, 34], [94, 30], [34, 96], [96, 98]];
  for (const [bx, by] of buds) {
    ctx.fillStyle = '#a3e635';
    ctx.beginPath();
    ctx.ellipse(bx, by, 7, 4.5, 0.6, 0, Math.PI * 2);
    ctx.fill();
  }

  tex.refresh();
}

function bakeForestSpirit(scene, size = 128) {
  if (scene.textures.exists(ASSET_KEYS.FOREST_SPIRIT)) return;
  const tex = scene.textures.createCanvas(ASSET_KEYS.FOREST_SPIRIT, size, size);
  const ctx = tex.getContext();
  const cx = size / 2;
  const cy = size / 2 + 4;

  // Luminous aura
  const aura = ctx.createRadialGradient(cx, cy, 8, cx, cy, size * 0.46);
  aura.addColorStop(0, 'rgba(209, 250, 229, 0.95)');
  aura.addColorStop(0.5, 'rgba(45, 212, 191, 0.45)');
  aura.addColorStop(1, 'rgba(45, 212, 191, 0)');
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, size, size);

  // Cute wisp silhouette
  ctx.beginPath();
  ctx.moveTo(cx, cy - 36);
  ctx.bezierCurveTo(cx + 32, cy - 34, cx + 34, cy + 8, cx + 22, cy + 28);
  ctx.quadraticCurveTo(cx + 8, cy + 36, cx, cy + 26);
  ctx.quadraticCurveTo(cx - 8, cy + 36, cx - 22, cy + 28);
  ctx.bezierCurveTo(cx - 34, cy + 8, cx - 32, cy - 34, cx, cy - 36);
  ctx.closePath();

  const bodyGrad = ctx.createLinearGradient(cx, cy - 36, cx, cy + 34);
  bodyGrad.addColorStop(0, '#f6fff9');
  bodyGrad.addColorStop(0.65, '#99f6e4');
  bodyGrad.addColorStop(1, '#2dd4bf');
  ctx.fillStyle = bodyGrad;
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = '#0f766e';
  ctx.stroke();

  // Golden leaf sprout crown
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.ellipse(cx - 6, cy - 42, 9, 5, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4ade80';
  ctx.beginPath();
  ctx.ellipse(cx + 7, cy - 42, 9, 5, 0.5, 0, Math.PI * 2);
  ctx.fill();

  // Expressive eyes
  ctx.fillStyle = '#06332b';
  ctx.beginPath();
  ctx.ellipse(cx - 10, cy - 8, 4.5, 6, 0, 0, Math.PI * 2);
  ctx.ellipse(cx + 10, cy - 8, 4.5, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx - 8.5, cy - 10, 1.8, 0, Math.PI * 2);
  ctx.arc(cx + 11.5, cy - 10, 1.8, 0, Math.PI * 2);
  ctx.fill();

  // Soft blush
  ctx.fillStyle = 'rgba(251, 146, 160, 0.55)';
  ctx.beginPath();
  ctx.ellipse(cx - 18, cy + 2, 5, 3, 0, 0, Math.PI * 2);
  ctx.ellipse(cx + 18, cy + 2, 5, 3, 0, 0, Math.PI * 2);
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
