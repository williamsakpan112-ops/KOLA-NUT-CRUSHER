/**
 * Kola Nut Crush — Bespoke Inline SVG Illustrations
 * Unified printmaking SVG icons for Cowrie Shells, natural asymmetric Kola
 * Fragments, Gold Kola-Leaf Stars, Character Emblems, and Market Stall Keepsakes.
 */

import { ART_INK, renderKolaCrestSvg } from './tileArt.js';

export const COWRIE_ICON = `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><ellipse cx="12" cy="12" rx="8.5" ry="10.2" fill="#f2be38" stroke="${ART_INK}" stroke-width="1.8"/><ellipse cx="10.5" cy="9.5" rx="3.4" ry="5" fill="#ffe89c"/><path d="M12 4.8c-1.4 3.4-1.4 11 0 14.4" fill="none" stroke="${ART_INK}" stroke-width="1.9" stroke-linecap="round"/><path d="M9.6 8.2h1.6M9.1 12h1.8M9.6 15.8h1.6M12.8 8.2h1.6M13.1 12h1.8M12.8 15.8h1.6" stroke="${ART_INK}" stroke-width="1.3" stroke-linecap="round"/></svg>`;

export const FRAGMENT_ICON = renderKolaCrestSvg(16, false);

export function renderKolaLeafStarSvg(size = 20, filled = true) {
  if (filled) {
    return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.1l-6.1 3.5 1.4-6.8L2.2 9.1l6.9-.8L12 2z" fill="#f2be38" stroke="${ART_INK}" stroke-width="1.6" stroke-linejoin="round"/><path d="M12 5.4l1.2 3.1 3.1.4-2.3 2.1" fill="none" stroke="#fff5cc" stroke-width="1.4" stroke-linecap="round"/></svg>`;
  }
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.1l-6.1 3.5 1.4-6.8L2.2 9.1l6.9-.8L12 2z" fill="rgba(61,34,20,0.45)" stroke="rgba(242,190,56,0.52)" stroke-width="1.5" stroke-linejoin="round"/></svg>`;
}

export function renderCosmeticEmblemSvg(item, size = 44) {
  const p = item?.primaryHex ?? '#008751';
  const a = item?.accentHex ?? '#f2be38';
  const g = item?.glowHex ?? '#e87c14';

  switch (item?.icon) {
    case 'crown':
      return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true">
        <circle cx="32" cy="32" r="28" fill="${p}" stroke="${ART_INK}" stroke-width="3.2"/>
        <circle cx="32" cy="32" r="24" fill="none" stroke="${a}" stroke-width="2.2"/>
        <path d="M16 42L19 24l13 10 13-10 3 18H16z" fill="${a}" stroke="${ART_INK}" stroke-width="2.4" stroke-linejoin="round"/>
        <ellipse cx="32" cy="21" rx="4.5" ry="5.5" fill="#6e1722" stroke="${ART_INK}" stroke-width="2"/>
        <circle cx="19" cy="22" r="2.6" fill="${g}" stroke="${ART_INK}" stroke-width="1.4"/>
        <circle cx="45" cy="22" r="2.6" fill="${g}" stroke="${ART_INK}" stroke-width="1.4"/>
      </svg>`;
    case 'snowflake':
      return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true">
        <circle cx="32" cy="32" r="28" fill="${p}" stroke="${ART_INK}" stroke-width="3.2"/>
        <circle cx="32" cy="32" r="24" fill="none" stroke="${a}" stroke-width="2.2"/>
        <path d="M18 22h28l-4 22H22l-4-22z" fill="${g}" stroke="${ART_INK}" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M18 30h28M24 22l-2 22M40 22l2 22" stroke="${ART_INK}" stroke-width="1.8" opacity="0.7"/>
        <ellipse cx="32" cy="32" rx="6" ry="5" fill="${a}" stroke="${ART_INK}" stroke-width="2"/>
      </svg>`;
    case 'rune':
      return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true">
        <circle cx="32" cy="32" r="28" fill="${p}" stroke="${ART_INK}" stroke-width="3.2"/>
        <circle cx="32" cy="32" r="24" fill="none" stroke="${a}" stroke-width="2.2"/>
        <rect x="17" y="17" width="30" height="30" rx="5" fill="#7c2b1a" stroke="${ART_INK}" stroke-width="2.5"/>
        <path d="M32 21l9 11-9 11-9-11 9-11z" fill="${a}" stroke="${ART_INK}" stroke-width="2"/>
        <circle cx="32" cy="32" r="3.5" fill="${g}"/>
      </svg>`;
    case 'pearl':
      return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true">
        <circle cx="32" cy="32" r="28" fill="${p}" stroke="${ART_INK}" stroke-width="3.2"/>
        <circle cx="32" cy="32" r="24" fill="none" stroke="${a}" stroke-width="2.2"/>
        <path d="M14 35c10 9 26 9 36 0l-4 8c-9 5-19 5-28 0l-4-8z" fill="#8f4f1c" stroke="${ART_INK}" stroke-width="2.2"/>
        <path d="M32 16v18" stroke="${ART_INK}" stroke-width="2.4"/>
        <path d="M32 16l10 14H32" fill="${g}" stroke="${ART_INK}" stroke-width="1.8" stroke-linejoin="round"/>
      </svg>`;
    case 'starlight':
      return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true">
        <circle cx="32" cy="32" r="28" fill="${p}" stroke="${ART_INK}" stroke-width="3.2"/>
        <circle cx="32" cy="32" r="24" fill="none" stroke="${g}" stroke-width="2.2"/>
        <path d="M32 11l5.4 13.6L51 30l-13.6 5.4L32 49l-5.4-13.6L13 30l13.6-5.4L32 11z" fill="${a}" stroke="${ART_INK}" stroke-width="2.2" stroke-linejoin="round"/>
        <circle cx="32" cy="30" r="4.5" fill="#008751" stroke="${ART_INK}" stroke-width="1.6"/>
      </svg>`;
    case 'cloak':
    default:
      return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true">
        <circle cx="32" cy="32" r="28" fill="${p}" stroke="${ART_INK}" stroke-width="3.2"/>
        <circle cx="32" cy="32" r="24" fill="none" stroke="${a}" stroke-width="2.2"/>
        <path d="M11 25h42M11 39h42" stroke="#f6ead2" stroke-width="4"/>
        <g transform="translate(17 17) scale(0.24)">
          <path d="M 54 11 C 28 11 10 31 12 58 C 13 77 20 96 34 109 C 47 120 65 119 77 112 C 97 113 116 95 117 70 C 118 46 105 26 83 20 C 73 14 63 11 54 11 Z" fill="#6e1722" stroke="${ART_INK}" stroke-width="9"/>
          <path d="M 47 17 C 43 43 62 58 72 108 M 61 61 C 80 56 98 53 111 60" fill="none" stroke="${ART_INK}" stroke-width="7" stroke-linecap="round"/>
        </g>
      </svg>`;
  }
}

export function renderDecorSvg(item, size = 44) {
  const accent = item?.accentHex ?? '#f2be38';

  switch (item?.icon) {
    case 'lantern':
      return `<svg viewBox="0 0 48 48" width="${size}" height="${size}" aria-hidden="true">
        <path d="M19 8h10M15 14h18l-3 22H18L15 14z" fill="#6a3f1a" stroke="${ART_INK}" stroke-width="2.4" stroke-linejoin="round"/>
        <ellipse cx="24" cy="25" rx="6" ry="7.5" fill="${accent}" stroke="${ART_INK}" stroke-width="1.8"/>
        <circle cx="22.5" cy="22.5" r="2.5" fill="#fff5cc"/>
        <path d="M18 36h12v4H18z" fill="#f2be38" stroke="${ART_INK}" stroke-width="1.8"/>
      </svg>`;
    case 'chime':
      return `<svg viewBox="0 0 48 48" width="${size}" height="${size}" aria-hidden="true">
        <path d="M12 14l4 20h16l4-20z" fill="#b84723" stroke="${ART_INK}" stroke-width="2.4" stroke-linejoin="round"/>
        <ellipse cx="24" cy="14" rx="12" ry="5" fill="#f2be38" stroke="${ART_INK}" stroke-width="2.2"/>
        <ellipse cx="24" cy="34" rx="8" ry="4" fill="#8f4f1c" stroke="${ART_INK}" stroke-width="2"/>
        <path d="M16 18l4 16M24 19v15M32 18l-4 16" stroke="#f6ead2" stroke-width="1.6"/>
      </svg>`;
    case 'sundial':
      return `<svg viewBox="0 0 48 48" width="${size}" height="${size}" aria-hidden="true">
        <rect x="10" y="9" width="28" height="30" rx="4" fill="#8c2d19" stroke="${ART_INK}" stroke-width="2.5"/>
        <path d="M24 14l9 10-9 10-9-10 9-10z" fill="${accent}" stroke="${ART_INK}" stroke-width="2"/>
        <circle cx="24" cy="24" r="3" fill="#fffdf7"/>
      </svg>`;
    case 'basin':
      return `<svg viewBox="0 0 48 48" width="${size}" height="${size}" aria-hidden="true">
        <path d="M9 24h30l-4 13H13L9 24z" fill="#8f4f1c" stroke="${ART_INK}" stroke-width="2.4" stroke-linejoin="round"/>
        <ellipse cx="24" cy="24" rx="15" ry="5" fill="#0e6b73" stroke="${ART_INK}" stroke-width="2"/>
        <ellipse cx="24" cy="21" rx="6" ry="7" fill="#f2be38" stroke="${ART_INK}" stroke-width="2"/>
      </svg>`;
    case 'orrery':
      return `<svg viewBox="0 0 48 48" width="${size}" height="${size}" aria-hidden="true">
        <circle cx="24" cy="24" r="15" fill="#006e41" stroke="${ART_INK}" stroke-width="2.5"/>
        <path d="M12 24h24M24 12v24" stroke="#f6ead2" stroke-width="2.4"/>
        <circle cx="24" cy="24" r="6" fill="${accent}" stroke="${ART_INK}" stroke-width="2"/>
      </svg>`;
    case 'fountain':
    default:
      return `<svg viewBox="0 0 48 48" width="${size}" height="${size}" aria-hidden="true">
        <path d="M9 34h30l-3 7H12l-3-7z" fill="#6a3f1a" stroke="${ART_INK}" stroke-width="2.4" stroke-linejoin="round"/>
        <g transform="translate(11 6) scale(0.21)">
          <path d="M 54 11 C 28 11 10 31 12 58 C 13 77 20 96 34 109 C 47 120 65 119 77 112 C 97 113 116 95 117 70 C 118 46 105 26 83 20 C 73 14 63 11 54 11 Z" fill="#6e1722" stroke="${ART_INK}" stroke-width="9"/>
          <path d="M 47 17 C 43 43 62 58 72 108 M 61 61 C 80 56 98 53 111 60" fill="none" stroke="${ART_INK}" stroke-width="7" stroke-linecap="round"/>
        </g>
      </svg>`;
  }
}
