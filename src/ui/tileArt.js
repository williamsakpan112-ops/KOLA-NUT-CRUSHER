/**
 * Kola Nut Crush — Unified Hand-Crafted Ingredient & Motif Vector Art
 * Single source of truth for both Canvas2D board tiles and inline SVG HUD/UI icons.
 * Style system:
 *   - Equal-weight thick dark ink outlines (#241208)
 *   - Flat printmaking color fills (no blurry glow gradients)
 *   - One soft top-left highlight per shape (consistent light angle)
 *   - Organic, slightly asymmetrical hand-crafted contours
 */

import { THEME_TILES } from '../data/theme.js';

export const ART_INK = '#241208';
export const ART_STROKE_WIDTH = 6;

const KOLA_OUTLINE_PATH =
  'M 54 11 C 28 11 10 31 12 58 C 13 77 20 96 34 109 C 47 120 65 119 77 112 C 97 113 116 95 117 70 C 118 46 105 26 83 20 C 73 14 63 11 54 11 Z';

const BITTER_KOLA_BODY_PATH =
  'M 52 17 C 27 21 12 43 16 71 C 19 96 38 114 64 114 C 91 114 113 94 114 66 C 115 39 98 20 75 16 C 67 15 59 15 52 17 Z';
const BITTER_KOLA_CUT_PATH =
  'M 59 24 C 79 20 105 33 108 58 C 110 75 95 88 76 84 C 58 80 48 63 48 45 C 48 34 52 27 59 24 Z';

const GROUNDNUT_BODY_PATH =
  'M 95 14 C 78 9 62 20 56 36 C 51 47 45 52 36 58 C 19 68 11 85 19 102 C 27 117 47 120 64 110 C 76 103 82 91 84 80 C 87 69 93 64 104 55 C 117 44 118 22 103 16 C 100 15 98 14 95 14 Z';

const PEPPER_POD_PATH =
  'M 25 18 C 44 13 77 20 98 41 C 115 58 119 88 109 111 C 85 113 55 103 36 82 C 18 62 14 37 25 18 Z';
const PEPPER_SPLIT_PATH =
  'M 41 35 C 58 32 80 44 92 64 C 99 76 100 90 95 100 C 79 97 60 87 48 72 C 37 59 35 45 41 35 Z';

const GARDEN_EGG_BODY_PATH =
  'M 64 31 C 34 31 18 52 20 80 C 22 104 41 118 65 118 C 90 118 108 102 109 78 C 110 51 94 31 64 31 Z';
const GARDEN_EGG_CAP_PATH =
  'M 60 11 L 68 11 L 67 25 L 86 24 L 79 38 L 93 45 L 74 48 L 65 56 L 54 47 L 35 44 L 48 37 L 41 24 L 60 25 Z';

const UBE_PEAR_PATH =
  'M 62 17 C 74 17 82 29 88 44 C 96 60 107 72 105 91 C 103 109 85 118 63 118 C 40 118 24 106 24 88 C 24 70 37 57 45 41 C 51 28 53 17 62 17 Z';

/**
 * Helper to draw an SVG path onto Canvas2D cleanly across browsers & Node.
 */
function fillAndStrokeSvgPath(ctx, d, fillStyle, strokeWidth = ART_STROKE_WIDTH) {
  if (typeof Path2D !== 'undefined') {
    const p = new Path2D(d);
    if (fillStyle) {
      ctx.fillStyle = fillStyle;
      ctx.fill(p);
    }
    if (strokeWidth > 0) {
      ctx.lineWidth = strokeWidth;
      ctx.strokeStyle = ART_INK;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke(p);
    }
    return p;
  }
  return null;
}

function drawPolygon(ctx, points, fill, strokeWidth = ART_STROKE_WIDTH) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 1) {
    ctx.lineTo(points[i][0], points[i][1]);
  }
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (strokeWidth > 0) {
    ctx.lineWidth = strokeWidth;
    ctx.strokeStyle = ART_INK;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  }
}

/**
 * Renders any of the 6 traditional Nigerian ingredients cleanly onto Canvas2D
 * at logical 128x128 scale (resized proportionally to `size`).
 */
export function drawIngredientOnCanvas(ctx, id, size = 128) {
  const tile = THEME_TILES[id] ?? THEME_TILES.ruby;
  const s = size / 128;

  ctx.save();
  ctx.scale(s, s);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (id === 'ruby') {
    // 1. KOLA NUT — Deep maroon, 3 natural asymmetric lobes (NO symmetry / NO peace sign)
    // Hard offset ink drop shadow for crisp figure-ground pop on cream board cells
    ctx.save();
    ctx.translate(2, 5);
    fillAndStrokeSvgPath(ctx, KOLA_OUTLINE_PATH, 'rgba(36, 18, 8, 0.25)', 0);
    ctx.restore();

    fillAndStrokeSvgPath(ctx, KOLA_OUTLINE_PATH, tile.hex, ART_STROKE_WIDTH);

    // Subtle warmer right-lower lobe tint for layered printmaking depth
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(64, 58);
    ctx.bezierCurveTo(85, 50, 111, 56, 112, 74);
    ctx.bezierCurveTo(111, 95, 92, 109, 74, 107);
    ctx.bezierCurveTo(64, 96, 61, 75, 64, 58);
    ctx.closePath();
    ctx.fillStyle = '#561019';
    ctx.fill();
    ctx.restore();

    // Organic asymmetrical lobe seams (curved S-cleft + off-center secondary crease)
    ctx.strokeStyle = ART_INK;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(47, 17);
    ctx.bezierCurveTo(43, 43, 62, 58, 72, 108);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(61, 61);
    ctx.bezierCurveTo(80, 56, 98, 53, 111, 60);
    ctx.stroke();

    // Little natural stem dimple on upper crest
    ctx.fillStyle = '#3b0b11';
    ctx.beginPath();
    ctx.ellipse(49, 17, 6, 3.2, -0.35, 0, Math.PI * 2);
    ctx.fill();

    // Single flat soft highlight on top-left lobe
    ctx.fillStyle = tile.lightHex;
    ctx.beginPath();
    ctx.ellipse(30, 44, 9, 17, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 245, 224, 0.45)';
    ctx.beginPath();
    ctx.ellipse(28, 37, 4.5, 8.5, -0.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'sapphire') {
    // 2. BITTER KOLA — Golden orange short elongated oval with pale diagonal cut face
    ctx.save();
    ctx.translate(2, 5);
    fillAndStrokeSvgPath(ctx, BITTER_KOLA_BODY_PATH, 'rgba(36, 18, 8, 0.25)', 0);
    ctx.restore();

    fillAndStrokeSvgPath(ctx, BITTER_KOLA_BODY_PATH, tile.hex, ART_STROKE_WIDTH);
    fillAndStrokeSvgPath(ctx, BITTER_KOLA_CUT_PATH, tile.rimHex, 4.5);

    // Subtle organic seed-core arcs on the cut face
    ctx.strokeStyle = '#c47218';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(79, 54, 15, 0.4, 2.7);
    ctx.stroke();
    ctx.fillStyle = '#d48224';
    ctx.beginPath();
    ctx.ellipse(78, 53, 5.5, 4, -0.3, 0, Math.PI * 2);
    ctx.fill();

    // One top-left soft highlight on golden-orange peel
    ctx.fillStyle = tile.lightHex;
    ctx.beginPath();
    ctx.ellipse(33, 61, 8, 18, -0.25, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'emerald') {
    // 3. GROUNDNUT — Cream/tan peanut shell, clear figure-8 silhouette, speckles
    ctx.save();
    ctx.translate(2, 5);
    fillAndStrokeSvgPath(ctx, GROUNDNUT_BODY_PATH, 'rgba(36, 18, 8, 0.25)', 0);
    ctx.restore();

    fillAndStrokeSvgPath(ctx, GROUNDNUT_BODY_PATH, tile.hex, ART_STROKE_WIDTH);

    // Hand-crafted peanut shell texture ridges & speckles
    ctx.strokeStyle = '#8f5a2b';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(41, 98);
    ctx.quadraticCurveTo(64, 72, 92, 34);
    ctx.moveTo(31, 84);
    ctx.quadraticCurveTo(58, 60, 81, 25);
    ctx.moveTo(47, 107);
    ctx.quadraticCurveTo(75, 82, 102, 43);
    ctx.stroke();

    ctx.fillStyle = tile.rimHex;
    const specks = [
      [34, 94], [52, 82], [68, 60], [87, 36], [96, 26], [42, 74], [79, 44], [57, 96],
    ];
    for (const [sx, sy] of specks) {
      ctx.beginPath();
      ctx.arc(sx, sy, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // One top-left flat highlight per chamber
    ctx.fillStyle = tile.lightHex;
    ctx.beginPath();
    ctx.ellipse(78, 29, 9.5, 5.5, -0.75, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(34, 79, 10, 6, -0.7, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'sunstone') {
    // 4. ALLIGATOR PEPPER — Bright red split pod showing small dark seeds
    ctx.save();
    ctx.translate(2, 5);
    fillAndStrokeSvgPath(ctx, PEPPER_POD_PATH, 'rgba(36, 18, 8, 0.25)', 0);
    ctx.restore();

    fillAndStrokeSvgPath(ctx, PEPPER_POD_PATH, tile.hex, ART_STROKE_WIDTH);
    fillAndStrokeSvgPath(ctx, PEPPER_SPLIT_PATH, tile.rimHex, 4);

    // Clustered dark seeds inside the open split pod
    ctx.fillStyle = ART_INK;
    const seeds = [
      [51, 47], [60, 44], [55, 56], [65, 53], [74, 52],
      [62, 66], [72, 63], [81, 63], [72, 75], [82, 73],
      [89, 75], [80, 84], [89, 86],
    ];
    for (const [sx, sy] of seeds) {
      ctx.beginPath();
      ctx.arc(sx, sy, 3.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Short green/ink stem at upper-left tip
    ctx.strokeStyle = ART_INK;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(27, 20);
    ctx.quadraticCurveTo(17, 13, 14, 21);
    ctx.stroke();

    // Soft top-left highlight along crimson husk
    ctx.fillStyle = tile.lightHex;
    ctx.beginPath();
    ctx.ellipse(54, 24, 15, 5, 0.35, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'amethyst') {
    // 5. GARDEN EGG — Leaf-green round fruit with pale stripes and a small green cap
    ctx.save();
    ctx.translate(2, 5);
    fillAndStrokeSvgPath(ctx, GARDEN_EGG_BODY_PATH, 'rgba(36, 18, 8, 0.25)', 0);
    ctx.restore();

    fillAndStrokeSvgPath(ctx, GARDEN_EGG_BODY_PATH, tile.hex, ART_STROKE_WIDTH);

    // Pale organic vertical stripes on garden egg
    ctx.fillStyle = tile.rimHex;
    ctx.beginPath();
    ctx.moveTo(43, 47);
    ctx.quadraticCurveTo(32, 76, 44, 108);
    ctx.quadraticCurveTo(40, 77, 49, 49);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(64, 46);
    ctx.quadraticCurveTo(60, 79, 64, 111);
    ctx.quadraticCurveTo(69, 79, 69, 46);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(85, 48);
    ctx.quadraticCurveTo(96, 77, 84, 108);
    ctx.quadraticCurveTo(88, 77, 80, 50);
    ctx.closePath();
    ctx.fill();

    // Top green scalloped calyx cap & stem
    fillAndStrokeSvgPath(ctx, GARDEN_EGG_CAP_PATH, '#155c2b', 4.8);

    // Soft top-left highlight
    ctx.fillStyle = tile.lightHex;
    ctx.beginPath();
    ctx.ellipse(36, 63, 7, 13, 0.2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // 6. AFRICAN PEAR (UBE) — Deep indigo-purple teardrop with a glossy highlight
    ctx.save();
    ctx.translate(2, 5);
    fillAndStrokeSvgPath(ctx, UBE_PEAR_PATH, 'rgba(36, 18, 8, 0.25)', 0);
    ctx.restore();

    // Tiny woody calyx stem at top
    drawPolygon(
      ctx,
      [
        [57, 20],
        [59, 9],
        [67, 9],
        [68, 20],
      ],
      '#8f5a2b',
      4.5
    );

    fillAndStrokeSvgPath(ctx, UBE_PEAR_PATH, tile.hex, ART_STROKE_WIDTH);

    // Soft top-left highlight + crisp inner gloss crescent
    ctx.fillStyle = tile.lightHex;
    ctx.beginPath();
    ctx.ellipse(47, 75, 11, 22, 0.26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = tile.rimHex;
    ctx.beginPath();
    ctx.ellipse(44, 67, 5, 12, 0.26, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Generates an inline SVG string matching the EXACT same silhouette, flat fill,
 * top-left highlight, and equal-weight dark outline as the Canvas2D tile.
 */
export function renderIngredientSvg(id, size = 24) {
  const tile = THEME_TILES[id] ?? THEME_TILES.ruby;

  if (id === 'ruby') {
    return `<svg viewBox="0 0 128 128" width="${size}" height="${size}" aria-hidden="true">
      <path d="${KOLA_OUTLINE_PATH}" fill="${tile.hex}" stroke="${ART_INK}" stroke-width="${ART_STROKE_WIDTH}" stroke-linejoin="round"/>
      <path d="M 64 58 C 85 50 111 56 112 74 C 111 95 92 109 74 107 C 64 96 61 75 64 58 Z" fill="#561019"/>
      <path d="M 47 17 C 43 43 62 58 72 108" fill="none" stroke="${ART_INK}" stroke-width="5" stroke-linecap="round"/>
      <path d="M 61 61 C 80 56 98 53 111 60" fill="none" stroke="${ART_INK}" stroke-width="5" stroke-linecap="round"/>
      <ellipse cx="30" cy="44" rx="9" ry="17" transform="rotate(-20 30 44)" fill="${tile.lightHex}"/>
    </svg>`;
  }

  if (id === 'sapphire') {
    return `<svg viewBox="0 0 128 128" width="${size}" height="${size}" aria-hidden="true">
      <path d="${BITTER_KOLA_BODY_PATH}" fill="${tile.hex}" stroke="${ART_INK}" stroke-width="${ART_STROKE_WIDTH}" stroke-linejoin="round"/>
      <path d="${BITTER_KOLA_CUT_PATH}" fill="${tile.rimHex}" stroke="${ART_INK}" stroke-width="4.5" stroke-linejoin="round"/>
      <ellipse cx="78" cy="53" rx="6" ry="4.5" fill="#c47218"/>
      <ellipse cx="33" cy="61" rx="8" ry="18" transform="rotate(-14 33 61)" fill="${tile.lightHex}"/>
    </svg>`;
  }

  if (id === 'emerald') {
    return `<svg viewBox="0 0 128 128" width="${size}" height="${size}" aria-hidden="true">
      <path d="${GROUNDNUT_BODY_PATH}" fill="${tile.hex}" stroke="${ART_INK}" stroke-width="${ART_STROKE_WIDTH}" stroke-linejoin="round"/>
      <path d="M 41 98 Q 64 72 92 34 M 31 84 Q 58 60 81 25" fill="none" stroke="#8f5a2b" stroke-width="3" stroke-linecap="round"/>
      <circle cx="36" cy="92" r="2.8" fill="${tile.rimHex}"/>
      <circle cx="68" cy="60" r="2.8" fill="${tile.rimHex}"/>
      <circle cx="88" cy="34" r="2.8" fill="${tile.rimHex}"/>
      <ellipse cx="78" cy="29" rx="9.5" ry="5.5" transform="rotate(-42 78 29)" fill="${tile.lightHex}"/>
      <ellipse cx="34" cy="79" rx="10" ry="6" transform="rotate(-40 34 79)" fill="${tile.lightHex}"/>
    </svg>`;
  }

  if (id === 'sunstone') {
    return `<svg viewBox="0 0 128 128" width="${size}" height="${size}" aria-hidden="true">
      <path d="M 27 20 Q 17 13 14 21" fill="none" stroke="${ART_INK}" stroke-width="6" stroke-linecap="round"/>
      <path d="${PEPPER_POD_PATH}" fill="${tile.hex}" stroke="${ART_INK}" stroke-width="${ART_STROKE_WIDTH}" stroke-linejoin="round"/>
      <path d="${PEPPER_SPLIT_PATH}" fill="${tile.rimHex}" stroke="${ART_INK}" stroke-width="4" stroke-linejoin="round"/>
      <circle cx="54" cy="50" r="3.6" fill="${ART_INK}"/>
      <circle cx="66" cy="54" r="3.6" fill="${ART_INK}"/>
      <circle cx="63" cy="66" r="3.6" fill="${ART_INK}"/>
      <circle cx="77" cy="64" r="3.6" fill="${ART_INK}"/>
      <circle cx="75" cy="77" r="3.6" fill="${ART_INK}"/>
      <circle cx="85" cy="81" r="3.6" fill="${ART_INK}"/>
      <ellipse cx="54" cy="24" rx="15" ry="5" transform="rotate(20 54 24)" fill="${tile.lightHex}"/>
    </svg>`;
  }

  if (id === 'amethyst') {
    return `<svg viewBox="0 0 128 128" width="${size}" height="${size}" aria-hidden="true">
      <path d="${GARDEN_EGG_BODY_PATH}" fill="${tile.hex}" stroke="${ART_INK}" stroke-width="${ART_STROKE_WIDTH}" stroke-linejoin="round"/>
      <path d="M 43 47 Q 32 76 44 108 Q 40 77 49 49 Z" fill="${tile.rimHex}"/>
      <path d="M 64 46 Q 60 79 64 111 Q 69 79 69 46 Z" fill="${tile.rimHex}"/>
      <path d="M 85 48 Q 96 77 84 108 Q 88 77 80 50 Z" fill="${tile.rimHex}"/>
      <path d="${GARDEN_EGG_CAP_PATH}" fill="#155c2b" stroke="${ART_INK}" stroke-width="4.8" stroke-linejoin="round"/>
      <ellipse cx="36" cy="63" rx="7" ry="13" transform="rotate(11 36 63)" fill="${tile.lightHex}"/>
    </svg>`;
  }

  return `<svg viewBox="0 0 128 128" width="${size}" height="${size}" aria-hidden="true">
    <path d="M 57 20 L 59 9 L 67 9 L 68 20 Z" fill="#8f5a2b" stroke="${ART_INK}" stroke-width="4.5" stroke-linejoin="round"/>
    <path d="${UBE_PEAR_PATH}" fill="${tile.hex}" stroke="${ART_INK}" stroke-width="${ART_STROKE_WIDTH}" stroke-linejoin="round"/>
    <ellipse cx="47" cy="75" rx="11" ry="22" transform="rotate(15 47 75)" fill="${tile.lightHex}"/>
    <ellipse cx="44" cy="67" rx="5" ry="12" transform="rotate(15 44 67)" fill="${tile.rimHex}"/>
  </svg>`;
}

/**
 * Clean asymmetric 3-lobe natural Kola Nut emblem for Menu Crest, Loading
 * Screen, and Fragment Currency icons (zero peace-sign symmetry).
 */
export function renderKolaCrestSvg(size = 64, framed = true) {
  const frameRing = framed
    ? `<circle cx="64" cy="64" r="58" fill="#006b3f" stroke="#f2be38" stroke-width="6"/>
       <circle cx="64" cy="64" r="51" fill="none" stroke="${ART_INK}" stroke-width="3.5"/>
       <path d="M 18 44 H 110 M 18 84 H 110" stroke="#f6ead2" stroke-width="4" opacity="0.82"/>
       <circle cx="64" cy="64" r="44" fill="#f4e4c4" stroke="${ART_INK}" stroke-width="3.5"/>`
    : '';
  const scale = framed ? 'transform="translate(22 22) scale(0.65)"' : '';
  return `<svg class="${framed ? 'title-crest' : ''}" viewBox="0 0 128 128" width="${size}" height="${size}" aria-hidden="true">
    ${frameRing}
    <g ${scale}>
      <path d="${KOLA_OUTLINE_PATH}" fill="#6e1722" stroke="${ART_INK}" stroke-width="7" stroke-linejoin="round"/>
      <path d="M 64 58 C 85 50 111 56 112 74 C 111 95 92 109 74 107 C 64 96 61 75 64 58 Z" fill="#561019"/>
      <path d="M 47 17 C 43 43 62 58 72 108" fill="none" stroke="${ART_INK}" stroke-width="6" stroke-linecap="round"/>
      <path d="M 61 61 C 80 56 98 53 111 60" fill="none" stroke="${ART_INK}" stroke-width="6" stroke-linecap="round"/>
      <ellipse cx="30" cy="44" rx="9" ry="17" transform="rotate(-20 30 44)" fill="#b84a52"/>
    </g>
  </svg>`;
}

/**
 * Matching thick-outline flat-print SVG icons for HUD objective chips.
 */
export function renderObjectiveVectorIconSvg(obj, size = 22) {
  if (!obj) return '';
  if (obj.type === 'collection') {
    return renderIngredientSvg(obj.crystalType, size);
  }
  if (obj.type === 'clear_corrupted') {
    return `<svg viewBox="0 0 48 48" width="${size}" height="${size}" aria-hidden="true">
      <rect x="6" y="6" width="36" height="36" rx="8" fill="#847b74" stroke="${ART_INK}" stroke-width="3.2"/>
      <circle cx="17" cy="18" r="6" fill="#a8a098"/>
      <circle cx="30" cy="27" r="7" fill="#5d5651"/>
      <circle cx="24" cy="24" r="3" fill="#e87c14"/>
    </svg>`;
  }
  if (obj.type === 'rescue_spirits') {
    return `<svg viewBox="0 0 48 48" width="${size}" height="${size}" aria-hidden="true">
      <circle cx="24" cy="12" r="7" fill="#5eb86c" stroke="${ART_INK}" stroke-width="3"/>
      <circle cx="21.5" cy="11" r="1.4" fill="${ART_INK}"/>
      <circle cx="26.5" cy="11" r="1.4" fill="${ART_INK}"/>
      <ellipse cx="24" cy="29" rx="15" ry="12" fill="#d9822b" stroke="${ART_INK}" stroke-width="3.2"/>
      <ellipse cx="24" cy="28" rx="7" ry="5.5" fill="#008751" stroke="${ART_INK}" stroke-width="2.2"/>
    </svg>`;
  }
  if (obj.type === 'clear_obstacle') {
    if (obj.obstacleType === 'ice') {
      return `<svg viewBox="0 0 48 48" width="${size}" height="${size}" aria-hidden="true">
        <path d="M 15 10 H 33 L 31 16 C 37 20 39 30 34 39 H 14 C 9 30 11 20 17 16 Z" fill="#c95b34" stroke="${ART_INK}" stroke-width="3.2" stroke-linejoin="round"/>
        <path d="M 14 25 H 34" stroke="#f6ead2" stroke-width="2.6"/>
        <ellipse cx="19" cy="21" rx="2.5" ry="4" fill="#e88f64"/>
      </svg>`;
    }
    if (obj.obstacleType === 'vines') {
      return `<svg viewBox="0 0 48 48" width="${size}" height="${size}" aria-hidden="true">
        <path d="M 8 36 Q 24 14 40 12 M 10 14 Q 24 26 38 36" fill="none" stroke="${ART_INK}" stroke-width="5.5" stroke-linecap="round"/>
        <path d="M 8 36 Q 24 14 40 12 M 10 14 Q 24 26 38 36" fill="none" stroke="#008751" stroke-width="3" stroke-linecap="round"/>
        <ellipse cx="17" cy="21" rx="5.5" ry="3.5" transform="rotate(-25 17 21)" fill="#6fe069" stroke="${ART_INK}" stroke-width="2.2"/>
        <ellipse cx="31" cy="29" rx="5.5" ry="3.5" transform="rotate(25 31 29)" fill="#6fe069" stroke="${ART_INK}" stroke-width="2.2"/>
      </svg>`;
    }
    if (obj.obstacleType === 'locked') {
      return `<svg viewBox="0 0 48 48" width="${size}" height="${size}" aria-hidden="true">
        <path d="M 10 10 L 38 38 M 38 10 L 10 38" stroke="${ART_INK}" stroke-width="7.5" stroke-linecap="round"/>
        <path d="M 10 10 L 38 38 M 38 10 L 10 38" stroke="#e2b458" stroke-width="4" stroke-linecap="round"/>
        <circle cx="24" cy="24" r="6" fill="#f2be38" stroke="${ART_INK}" stroke-width="2.8"/>
      </svg>`;
    }
    return `<svg viewBox="0 0 48 48" width="${size}" height="${size}" aria-hidden="true">
      <rect x="7" y="9" width="34" height="30" rx="6" fill="#b84b28" stroke="${ART_INK}" stroke-width="3.2"/>
      <path d="M 8 24 H 40 M 24 10 V 24 M 16 24 V 38 M 32 24 V 38" stroke="${ART_INK}" stroke-width="2.4"/>
    </svg>`;
  }

  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true">
    <path d="M 12 2 L 14.9 8.3 L 21.8 9.1 L 16.7 13.8 L 18.1 20.6 L 12 17.1 L 5.9 20.6 L 7.3 13.8 L 2.2 9.1 L 9.1 8.3 Z" fill="#f2be38" stroke="${ART_INK}" stroke-width="1.8" stroke-linejoin="round"/>
  </svg>`;
}
