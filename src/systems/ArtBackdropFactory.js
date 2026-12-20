/**
 * Kola Nut Crush — Hand-Crafted Nigerian Pattern & World Backdrop Factory
 * Generates clean, cohesive flat-print Canvas2D backdrops (540x960) and desktop
 * weave patterns using authentic Nigerian visual motifs:
 *   - Adire indigo resist-dye patterns
 *   - Igbo Uli spirals & linear motifs
 *   - Nsibidi-inspired diamonds & arches
 *   - Aso-oke woven stripe bands
 *   - Nok terracotta & Benin bronze plaque borders
 * Strict craft rules: limited 4-5 color palettes per world, layered flat
 * silhouettes, subtle print paper grain, ZERO human faces, ZERO baked text.
 */

import { ASSET_KEYS } from '../data/config.js';
import { ART_INK } from '../ui/tileArt.js';

const W = 540;
const H = 960;

/**
 * Deterministic PRNG so print stipple grain looks tactile yet stays identical across runs.
 */
function createSeededRng(seed = 1337) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/**
 * Subtle tactile paper/printmaking grain across the canvas (no noisy AI texture).
 */
function applyPaperGrain(ctx, seed = 42, dotAlpha = 0.045) {
  const rng = createSeededRng(seed);
  ctx.save();
  ctx.fillStyle = ART_INK;
  ctx.globalAlpha = dotAlpha;
  for (let i = 0; i < 620; i += 1) {
    const x = rng() * W;
    const y = rng() * H;
    const r = 0.7 + rng() * 1.1;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fff9ec';
  ctx.globalAlpha = dotAlpha * 0.85;
  for (let i = 0; i < 420; i += 1) {
    const x = rng() * W;
    const y = rng() * H;
    const r = 0.6 + rng() * 1.0;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Draws an authentic multi-band Aso-oke woven stripe ribbon.
 */
function drawAsoOkeBand(ctx, y, height, colors) {
  ctx.save();
  ctx.fillStyle = ART_INK;
  ctx.fillRect(0, y - 3, W, height + 6);

  const [c1, c2, c3, c4, c5] = colors;
  const bandH = height / 5;
  const stripColors = [c1, c2, c3, c4, c5];
  stripColors.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.fillRect(0, y + i * bandH, W, bandH + 0.5);
  });

  // Woven vertical warp ticks across the middle bands
  ctx.fillStyle = ART_INK;
  ctx.globalAlpha = 0.35;
  for (let x = 8; x < W; x += 24) {
    ctx.fillRect(x, y + bandH, 6, bandH * 3);
  }
  ctx.globalAlpha = 0.72;
  ctx.fillStyle = '#fffdf7';
  for (let x = 20; x < W; x += 24) {
    ctx.fillRect(x, y + bandH * 2, 5, bandH);
  }
  ctx.restore();
}

/**
 * Draws a recurring geometric diamond/rosette craft border band across the bottom.
 */
function drawPatternBand(ctx, y, height, bgCol, motifCol, accentCol, style = 'uli') {
  ctx.save();
  ctx.fillStyle = bgCol;
  ctx.fillRect(0, y, W, height);

  ctx.strokeStyle = ART_INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, y);
  ctx.lineTo(W, y);
  ctx.moveTo(0, y + height);
  ctx.lineTo(W, y + height);
  ctx.stroke();

  const step = 54;
  const midY = y + height / 2;
  for (let x = step / 2; x < W + step; x += step) {
    if (style === 'uli') {
      // Igbo Uli diamond + spiral dot motif
      ctx.fillStyle = motifCol;
      ctx.strokeStyle = ART_INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, midY - 22);
      ctx.lineTo(x + 20, midY);
      ctx.lineTo(x, midY + 22);
      ctx.lineTo(x - 20, midY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = accentCol;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(x, midY, 8, 0, Math.PI * 1.65);
      ctx.stroke();
      ctx.fillStyle = accentCol;
      ctx.beginPath();
      ctx.arc(x, midY, 2.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (style === 'arewa') {
      // Northern Hausa Arewa interlaced square & inner star-diamond
      ctx.strokeStyle = motifCol;
      ctx.lineWidth = 3.5;
      ctx.strokeRect(x - 16, midY - 16, 32, 32);
      ctx.fillStyle = accentCol;
      ctx.beginPath();
      ctx.moveTo(x, midY - 16);
      ctx.lineTo(x + 16, midY);
      ctx.lineTo(x, midY + 16);
      ctx.lineTo(x - 16, midY);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = ART_INK;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    } else if (style === 'bronze') {
      // Benin bronze plaque rosette & Nok triangle teeth
      ctx.fillStyle = motifCol;
      ctx.strokeStyle = ART_INK;
      ctx.lineWidth = 3;
      for (let p = 0; p < 4; p += 1) {
        const angle = (p * Math.PI) / 2 + Math.PI / 4;
        ctx.beginPath();
        ctx.ellipse(
          x + Math.cos(angle) * 10,
          midY + Math.sin(angle) * 10,
          9,
          5,
          angle,
          0,
          Math.PI * 2
        );
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = accentCol;
      ctx.beginPath();
      ctx.arc(x, midY, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (style === 'adire') {
      // Adire cassava-starch resist circles & twin wave bars
      ctx.fillStyle = motifCol;
      ctx.beginPath();
      ctx.arc(x, midY, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = ART_INK;
      ctx.lineWidth = 2.8;
      ctx.stroke();

      ctx.strokeStyle = accentCol;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, midY, 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = accentCol;
      ctx.beginPath();
      ctx.arc(x, midY, 3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Abuja celebratory Aso-oke chevrons
      ctx.fillStyle = motifCol;
      ctx.beginPath();
      ctx.moveTo(x - 22, midY + 18);
      ctx.lineTo(x, midY - 18);
      ctx.lineTo(x + 22, midY + 18);
      ctx.lineTo(x + 11, midY + 18);
      ctx.lineTo(x, midY);
      ctx.lineTo(x - 11, midY + 18);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = ART_INK;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.fillStyle = accentCol;
      ctx.beginPath();
      ctx.arc(x, midY + 14, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/**
 * Draws a crisp flat silhouette palm tree with ink edge.
 */
function drawPalmTree(ctx, trunkX, baseY, topX, topY, frondCol, trunkCol) {
  ctx.save();
  // Curved trunk
  ctx.beginPath();
  ctx.moveTo(trunkX - 9, baseY);
  ctx.quadraticCurveTo((trunkX + topX) * 0.5 - 12, (baseY + topY) * 0.5, topX - 4, topY);
  ctx.lineTo(topX + 5, topY);
  ctx.quadraticCurveTo((trunkX + topX) * 0.5 + 4, (baseY + topY) * 0.5, trunkX + 10, baseY);
  ctx.closePath();
  ctx.fillStyle = trunkCol;
  ctx.fill();
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = ART_INK;
  ctx.stroke();

  // Bold graphic palm fronds
  const frondAngles = [-2.6, -2.0, -1.2, -0.35, 0.35, 1.0];
  ctx.fillStyle = frondCol;
  for (const ang of frondAngles) {
    ctx.save();
    ctx.translate(topX, topY);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(32, -18, 66, 10);
    ctx.quadraticCurveTo(34, 4, 0, 4);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 2.8;
    ctx.strokeStyle = ART_INK;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/**
 * Draws a cozy conical-roof Nigerian clay hut in flat print style.
 */
function drawClayHut(ctx, cx, baseY, w, h, wallCol, roofCol) {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = ART_INK;

  // Clay wall
  ctx.fillStyle = wallCol;
  ctx.beginPath();
  ctx.rect(cx - w * 0.42, baseY - h * 0.52, w * 0.84, h * 0.52);
  ctx.fill();
  ctx.stroke();

  // Arched doorway
  ctx.fillStyle = ART_INK;
  ctx.beginPath();
  ctx.roundRect(cx - w * 0.14, baseY - h * 0.34, w * 0.28, h * 0.34, [10, 10, 0, 0]);
  ctx.fill();

  // Thatch conical roof
  ctx.fillStyle = roofCol;
  ctx.beginPath();
  ctx.moveTo(cx, baseY - h);
  ctx.lineTo(cx + w * 0.58, baseY - h * 0.48);
  ctx.lineTo(cx - w * 0.58, baseY - h * 0.48);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/**
 * Lagos Market craft backdrop for Menu (zero faces, zero baked text).
 * Palette (5 colors): warm cream sky, golden ochre, terracotta red-earth, Nigerian green, #241208 ink.
 */
function drawMenuCraftBackdrop(ctx) {
  // 1. Layered warm sky bands
  ctx.fillStyle = '#fae8c8';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#f4cf8e';
  ctx.fillRect(0, 220, W, 300);
  ctx.fillStyle = '#eab161';
  ctx.fillRect(0, 440, W, 280);

  // Subtle Adire indigo resist circles dotted gently across upper sky
  ctx.save();
  ctx.strokeStyle = '#d18f45';
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.26;
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 5; col += 1) {
      const cx = 54 + col * 108 + (row % 2) * 32;
      const cy = 88 + row * 92;
      ctx.beginPath();
      ctx.arc(cx, cy, 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, 6, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Warm sun disc with flat concentric ring
  ctx.fillStyle = '#f2be38';
  ctx.strokeStyle = ART_INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(W / 2, 260, 74, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Distant flat hills silhouette
  ctx.fillStyle = '#b84723';
  ctx.strokeStyle = ART_INK;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(0, 560);
  ctx.quadraticCurveTo(130, 505, 270, 545);
  ctx.quadraticCurveTo(400, 580, W, 520);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Silhouette palms flanking the horizon
  drawPalmTree(ctx, 56, 565, 86, 378, '#006b3f', '#522813');
  drawPalmTree(ctx, 486, 558, 444, 365, '#006b3f', '#522813');

  // Stylized empty market stall awnings (left & right corners — no crowds or faces)
  const drawAwning = (startX, y, count, dir) => {
    const sw = 32;
    for (let i = 0; i < count; i += 1) {
      const sx = startX + i * sw * dir - (dir < 0 ? sw : 0);
      ctx.fillStyle = i % 2 === 0 ? '#008751' : '#f5e1be';
      ctx.strokeStyle = ART_INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(sx, y, sw, 42, [0, 0, 12, 12]);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#8b2919';
    ctx.fillRect(dir > 0 ? startX : startX - count * sw, y + 42, count * sw, 140);
    ctx.strokeRect(dir > 0 ? startX : startX - count * sw, y + 42, count * sw, 140);
  };
  drawAwning(0, 585, 5, 1);
  drawAwning(W, 585, 5, -1);

  // Foreground earth terrace
  ctx.fillStyle = '#5c2814';
  ctx.fillRect(0, 690, W, H - 690);
  ctx.strokeStyle = ART_INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 690);
  ctx.lineTo(W, 690);
  ctx.stroke();

  // Signature Aso-oke frame strip top & Uli geometric craft band bottom
  drawAsoOkeBand(ctx, 0, 20, ['#008751', '#fffdf7', '#f2be38', '#e87c14', '#008751']);
  drawPatternBand(ctx, H - 92, 92, '#3d2214', '#008751', '#f2be38', 'uli');
  applyPaperGrain(ctx, 101, 0.04);
}

/**
 * World 1: Eastern Village and Palm Grove
 * Layered flat silhouettes of palm trees, clay huts, curving river, Igbo Uli pattern band.
 */
function drawEasternVillageBackdrop(ctx) {
  // 1. Warm cream morning sky & rainforest hills (5 colors: cream, rainforest green, deep palm, terracotta, river teal)
  ctx.fillStyle = '#f5e7cc';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#f2be38';
  ctx.beginPath();
  ctx.arc(405, 152, 54, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = ART_INK;
  ctx.stroke();

  // Back hill ridge
  ctx.fillStyle = '#1d6f73';
  ctx.beginPath();
  ctx.moveTo(0, 320);
  ctx.quadraticCurveTo(145, 240, 300, 290);
  ctx.quadraticCurveTo(435, 330, W, 260);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Mid rainforest ridge
  ctx.fillStyle = '#0d6944';
  ctx.beginPath();
  ctx.moveTo(0, 445);
  ctx.quadraticCurveTo(130, 385, 285, 425);
  ctx.quadraticCurveTo(420, 460, W, 405);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Flat rainforest palm grove silhouettes
  drawPalmTree(ctx, 70, 470, 108, 255, '#08472e', '#6a3c1f');
  drawPalmTree(ctx, 470, 455, 425, 240, '#08472e', '#6a3c1f');
  drawPalmTree(ctx, 175, 480, 150, 315, '#198754', '#7e4825');

  // Red-earth village ground
  ctx.fillStyle = '#b84a27';
  ctx.beginPath();
  ctx.moveTo(0, 625);
  ctx.quadraticCurveTo(175, 595, 340, 632);
  ctx.quadraticCurveTo(455, 655, W, 615);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Curving flat river band
  ctx.fillStyle = '#1d6f73';
  ctx.beginPath();
  ctx.moveTo(0, 745);
  ctx.bezierCurveTo(160, 710, 320, 810, W, 745);
  ctx.lineTo(W, 835);
  ctx.bezierCurveTo(320, 895, 160, 795, 0, 825);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Flat river ripple lines
  ctx.strokeStyle = '#f5e7cc';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(45, 780);
  ctx.quadraticCurveTo(135, 766, 225, 785);
  ctx.moveTo(310, 805);
  ctx.quadraticCurveTo(410, 818, 495, 790);
  ctx.stroke();

  // Traditional clay-brick homes with thatched roofs
  drawClayHut(ctx, 96, 675, 92, 92, '#e6be8a', '#5c2e14');
  drawClayHut(ctx, 434, 682, 102, 98, '#e6be8a', '#5c2e14');

  drawAsoOkeBand(ctx, 0, 14, ['#008751', '#fffdf7', '#f2be38', '#b84a27', '#008751']);
  drawPatternBand(ctx, H - 88, 88, '#08472e', '#e6be8a', '#f2be38', 'uli');
  applyPaperGrain(ctx, 202, 0.045);
}

/**
 * World 2: Kano Old City
 * Stepped adobe mud walls, arched city gate, indigo dye pits, golden Harmattan sun & Arewa border.
 */
function drawKanoCityBackdrop(ctx) {
  // 5-color palette: Harmattan buff sky, sun ochre, adobe terracotta, indigo dye, dark ink
  ctx.fillStyle = '#f6e2b8';
  ctx.fillRect(0, 0, W, H);

  // Harmattan sun disc + horizontal print haze bars
  ctx.fillStyle = '#e5a93c';
  ctx.beginPath();
  ctx.arc(270, 195, 72, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = ART_INK;
  ctx.stroke();

  ctx.fillStyle = '#f6e2b8';
  ctx.fillRect(180, 212, 180, 6);
  ctx.fillRect(195, 228, 150, 5);

  // Distant sandy dunes
  ctx.fillStyle = '#dfa055';
  ctx.beginPath();
  ctx.moveTo(0, 440);
  ctx.quadraticCurveTo(175, 390, 355, 435);
  ctx.quadraticCurveTo(455, 455, W, 420);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Stepped mud-brick Kano city walls + twin gatehouse pinnacles
  ctx.fillStyle = '#c6652b';
  ctx.beginPath();
  ctx.moveTo(0, 690);
  ctx.lineTo(0, 520);
  ctx.lineTo(64, 520);
  ctx.lineTo(64, 488);
  ctx.lineTo(106, 488);
  ctx.lineTo(106, 540);
  ctx.lineTo(222, 540);
  ctx.lineTo(240, 498);
  ctx.lineTo(300, 498);
  ctx.lineTo(318, 540);
  ctx.lineTo(434, 540);
  ctx.lineTo(434, 488);
  ctx.lineTo(476, 488);
  ctx.lineTo(476, 520);
  ctx.lineTo(W, 520);
  ctx.lineTo(W, 690);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Arched Kano gate
  ctx.fillStyle = ART_INK;
  ctx.beginPath();
  ctx.roundRect(245, 575, 50, 115, [25, 25, 0, 0]);
  ctx.fill();

  // Indigo dye-pit courtyard foreground
  ctx.fillStyle = '#d9914e';
  ctx.fillRect(0, 690, W, H - 690);
  ctx.strokeRect(-2, 690, W + 4, H - 690);

  const pits = [
    [95, 755, 36],
    [195, 790, 32],
    [350, 785, 34],
    [450, 750, 36],
  ];
  for (const [px, py, pr] of pits) {
    ctx.fillStyle = '#f6e2b8';
    ctx.beginPath();
    ctx.ellipse(px, py, pr + 8, (pr + 8) * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#1e3d73';
    ctx.beginPath();
    ctx.ellipse(px, py, pr, pr * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  drawAsoOkeBand(ctx, 0, 14, ['#c6652b', '#f6e2b8', '#e5a93c', '#1e3d73', '#c6652b']);
  drawPatternBand(ctx, H - 88, 88, '#1e3d73', '#f6e2b8', '#e5a93c', 'arewa');
  applyPaperGrain(ctx, 303, 0.045);
}

/**
 * World 3: Ancient Benin Walls
 * Red-earth ramparts, Benin bronze-plaque geometric rosette medallions, Nok sun crest.
 */
function drawBeninWallsBackdrop(ctx) {
  // 5-color palette: warm sand cream, deep red-earth, burnt terracotta, bronze gold, dark ink
  ctx.fillStyle = '#f4dab6';
  ctx.fillRect(0, 0, W, H);

  // Carved Bronze Sun Plaque medallion
  ctx.fillStyle = '#e5a93c';
  ctx.strokeStyle = ART_INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(W / 2, 225, 78, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(W / 2, 225, 58, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 8; i += 1) {
    const a = (i * Math.PI) / 4;
    ctx.fillStyle = '#8c2d19';
    ctx.beginPath();
    ctx.moveTo(W / 2 + Math.cos(a) * 58, 225 + Math.sin(a) * 58);
    ctx.lineTo(W / 2 + Math.cos(a - 0.14) * 32, 225 + Math.sin(a - 0.14) * 32);
    ctx.lineTo(W / 2 + Math.cos(a + 0.14) * 32, 225 + Math.sin(a + 0.14) * 32);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Stepped Benin red-earth courtyard walls
  ctx.fillStyle = '#c2552b';
  ctx.beginPath();
  ctx.moveTo(0, 650);
  ctx.lineTo(0, 470);
  ctx.lineTo(130, 470);
  ctx.lineTo(130, 520);
  ctx.lineTo(410, 520);
  ctx.lineTo(410, 470);
  ctx.lineTo(W, 470);
  ctx.lineTo(W, 650);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Horizontal bronze fluted ribs across the red clay wall
  ctx.strokeStyle = '#8c2d19';
  ctx.lineWidth = 4;
  for (let ry = 550; ry <= 620; ry += 22) {
    ctx.beginPath();
    ctx.moveTo(0, ry);
    ctx.lineTo(W, ry);
    ctx.stroke();
  }

  // Foreground red-earth terrace + carved bronze plaque panels
  ctx.fillStyle = '#8c2d19';
  ctx.fillRect(0, 650, W, H - 650);
  ctx.strokeStyle = ART_INK;
  ctx.lineWidth = 4;
  ctx.strokeRect(-2, 650, W + 4, H - 650);

  for (const px of [92, 448]) {
    ctx.fillStyle = '#e5a93c';
    ctx.beginPath();
    ctx.roundRect(px - 42, 700, 84, 110, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#8c2d19';
    ctx.beginPath();
    ctx.arc(px, 755, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  drawAsoOkeBand(ctx, 0, 14, ['#8c2d19', '#f4dab6', '#e5a93c', '#c2552b', '#8c2d19']);
  drawPatternBand(ctx, H - 88, 88, '#521b0f', '#e5a93c', '#f4dab6', 'bronze');
  applyPaperGrain(ctx, 404, 0.045);
}

/**
 * World 4: Port Harcourt & Niger Delta Waterways
 * Bright aqua sky, mangrove root silhouettes, carved fishing canoes, teal wave stripes, Adire pattern band.
 */
function drawNigerDeltaBackdrop(ctx) {
  // 5-color palette: bright seafoam sky, mangrove green, deep teal water, canoe mahogany, gold sun
  ctx.fillStyle = '#dff0ea';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#f2be38';
  ctx.strokeStyle = ART_INK;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(145, 165, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Distant mangrove canopy islands
  ctx.fillStyle = '#1a7858';
  ctx.beginPath();
  ctx.moveTo(0, 490);
  ctx.quadraticCurveTo(90, 415, 185, 470);
  ctx.quadraticCurveTo(285, 500, 385, 435);
  ctx.quadraticCurveTo(465, 395, W, 465);
  ctx.lineTo(W, 630);
  ctx.lineTo(0, 630);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Stylised mangrove prop roots left & right
  ctx.strokeStyle = ART_INK;
  ctx.lineWidth = 8;
  for (const rx of [42, 76, 112, 430, 466, 500]) {
    ctx.beginPath();
    ctx.moveTo(rx, 468);
    ctx.quadraticCurveTo(rx + (rx < 250 ? 14 : -14), 540, rx + (rx < 250 ? 22 : -22), 620);
    ctx.stroke();
  }

  // Calm Niger Delta teal water plane
  ctx.fillStyle = '#0e6b73';
  ctx.fillRect(0, 600, W, H - 600);
  ctx.strokeStyle = ART_INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 600);
  ctx.lineTo(W, 600);
  ctx.stroke();

  // Flat graphic ripple bands
  ctx.strokeStyle = '#7ad4c8';
  ctx.lineWidth = 3.5;
  for (let wy = 650; wy <= 820; wy += 44) {
    ctx.beginPath();
    ctx.moveTo(35 + (wy % 20), wy);
    ctx.quadraticCurveTo(130, wy - 10, 225, wy);
    ctx.moveTo(310, wy + 8);
    ctx.quadraticCurveTo(415, wy - 4, 505, wy + 8);
    ctx.stroke();
  }

  // Carved empty wooden fishing canoes (no human figures)
  const drawCanoe = (cx, cy, w) => {
    ctx.fillStyle = '#8c4a22';
    ctx.strokeStyle = ART_INK;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, cy - 10);
    ctx.quadraticCurveTo(cx, cy + 6, cx + w / 2, cy - 10);
    ctx.lineTo(cx + w * 0.36, cy + 14);
    ctx.quadraticCurveTo(cx, cy + 20, cx - w * 0.36, cy + 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cross benches
    ctx.fillStyle = '#f2be38';
    ctx.fillRect(cx - w * 0.16, cy - 2, w * 0.32, 4);
  };
  drawCanoe(125, 725, 130);
  drawCanoe(420, 775, 145);

  drawAsoOkeBand(ctx, 0, 14, ['#0e6b73', '#dff0ea', '#f2be38', '#1a7858', '#0e6b73']);
  drawPatternBand(ctx, H - 88, 88, '#0b3c49', '#dff0ea', '#f2be38', 'adire');
  applyPaperGrain(ctx, 505, 0.04);
}

/**
 * World 5: Abuja Skyline
 * Iconic flat Zuma Rock monolith, sweeping suspension bridge, modern geometric towers, celebratory Aso-oke chevrons.
 */
function drawAbujaSkylineBackdrop(ctx) {
  // 5-color palette: bright sky ivory-mint, Zuma granite brown, Nigerian green towers, golden ochre bridge, dark ink
  ctx.fillStyle = '#e6f2ea';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#e2a829';
  ctx.strokeStyle = ART_INK;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(270, 185, 62, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Iconic monolithic Zuma Rock silhouette
  ctx.fillStyle = '#5b3a29';
  ctx.beginPath();
  ctx.moveTo(95, 600);
  ctx.lineTo(135, 315);
  ctx.quadraticCurveTo(270, 260, 405, 315);
  ctx.lineTo(445, 600);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Subtle vertical granite print ribs on Zuma Rock
  ctx.strokeStyle = '#3d2214';
  ctx.lineWidth = 3;
  for (const rx of [210, 270, 330]) {
    ctx.beginPath();
    ctx.moveTo(rx, 330);
    ctx.lineTo(rx, 585);
    ctx.stroke();
  }

  // Modern geometric Abuja skyline towers flanking Zuma Rock
  const towers = [
    [16, 465, 68, 220, '#006b3f'],
    [94, 515, 58, 170, '#198754'],
    [390, 505, 62, 180, '#198754'],
    [460, 445, 68, 240, '#006b3f'],
  ];
  ctx.strokeStyle = ART_INK;
  ctx.lineWidth = 3.2;
  for (const [tx, ty, tw, th, col] of towers) {
    ctx.fillStyle = col;
    ctx.fillRect(tx, ty, tw, th);
    ctx.strokeRect(tx, ty, tw, th);
    ctx.fillStyle = '#e2a829';
    for (let wy = ty + 18; wy < ty + th - 36; wy += 24) {
      ctx.fillRect(tx + 12, wy, tw - 24, 8);
    }
  }

  // Sweeping Abuja City Gate / bridge arch
  ctx.fillStyle = '#e2a829';
  ctx.fillRect(0, 675, W, 24);
  ctx.strokeRect(-2, 675, W + 4, 24);

  ctx.strokeStyle = '#e2a829';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(30, 675);
  ctx.quadraticCurveTo(270, 585, 510, 675);
  ctx.stroke();
  ctx.strokeStyle = ART_INK;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Foreground festive terrace
  ctx.fillStyle = '#005b36';
  ctx.fillRect(0, 699, W, H - 699);

  drawAsoOkeBand(ctx, 0, 14, ['#006b3f', '#fffdf7', '#e2a829', '#006b3f', '#fffdf7']);
  drawPatternBand(ctx, H - 88, 88, '#241208', '#e2a829', '#00a862', 'abuja');
  applyPaperGrain(ctx, 606, 0.04);
}

const BACKDROP_DRAWERS = {
  [ASSET_KEYS.MENU_BACKDROP]: drawMenuCraftBackdrop,
  [ASSET_KEYS.VALLEY_PORTRAIT]: drawEasternVillageBackdrop,
  [ASSET_KEYS.MOUNTAINS_PORTRAIT]: drawKanoCityBackdrop,
  [ASSET_KEYS.RUINS_PORTRAIT]: drawBeninWallsBackdrop,
  [ASSET_KEYS.SUNKEN_PORTRAIT]: drawNigerDeltaBackdrop,
  [ASSET_KEYS.SKYBOUND_PORTRAIT]: drawAbujaSkylineBackdrop,
};

export function bakeArtBackdrop(scene, textureKey) {
  if (!scene?.textures || !textureKey) return false;
  if (scene.textures.exists(textureKey)) return true;

  const drawer = BACKDROP_DRAWERS[textureKey];
  if (!drawer) return false;

  const tex = scene.textures.createCanvas(textureKey, W, H);
  const ctx = tex.getContext();
  drawer(ctx);
  tex.refresh();
  return true;
}

export function bakeMenuBackdrop(scene) {
  return bakeArtBackdrop(scene, ASSET_KEYS.MENU_BACKDROP);
}

export function bakeWorldBackdrop(scene, textureKey) {
  return bakeArtBackdrop(scene, textureKey);
}

/**
 * Clean geometric Adire diamond + Aso-oke frame tile data URI for #desktop-backdrop
 * (zero photo/AI backdrop).
 */
export const DESKTOP_CRAFT_PATTERN_URI = `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">
    <rect width="96" height="96" fill="#2b170c"/>
    <path d="M48 6 L90 48 L48 90 L6 48 Z" fill="none" stroke="#008751" stroke-opacity="0.34" stroke-width="2.5"/>
    <path d="M48 22 L74 48 L48 74 L22 48 Z" fill="none" stroke="#f2be38" stroke-opacity="0.22" stroke-width="2"/>
    <circle cx="48" cy="48" r="5" fill="#f2be38" fill-opacity="0.26"/>
    <circle cx="0" cy="0" r="4" fill="#b84723" fill-opacity="0.3"/>
    <circle cx="96" cy="0" r="4" fill="#b84723" fill-opacity="0.3"/>
    <circle cx="0" cy="96" r="4" fill="#b84723" fill-opacity="0.3"/>
    <circle cx="96" cy="96" r="4" fill="#b84723" fill-opacity="0.3"/>
  </svg>`
)}`;
