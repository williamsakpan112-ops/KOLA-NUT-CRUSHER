/**
 * Kola Nut Crush — Bespoke Inline SVG Illustrations
 * Lightweight vector artwork for Cowrie Shells, Kola Fragments, Gold
 * Kola-Leaf Stars, Character Emblems, and Market Stall Keepsakes.
 * Zero external asset requests.
 */

export const COWRIE_ICON = `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><ellipse cx="12" cy="12" rx="8.5" ry="10.2" fill="#f5b82e" stroke="#6b3e04" stroke-width="1.6"/><ellipse cx="12" cy="12" rx="5.5" ry="7.4" fill="#ffe07a" opacity="0.65"/><path d="M12 4.8c-1.4 3.4-1.4 11 0 14.4" fill="none" stroke="#4d2604" stroke-width="1.9" stroke-linecap="round"/><path d="M9.6 8.2h1.6M9.1 12h1.8M9.6 15.8h1.6M12.8 8.2h1.6M13.1 12h1.8M12.8 15.8h1.6" stroke="#6b3e04" stroke-width="1.2" stroke-linecap="round"/></svg>`;

export const FRAGMENT_ICON = `<svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true"><path d="M10 1.8c3.6 0 6.5 3.4 6.5 8.1 0 4.6-2.9 8.3-6.5 8.3S3.5 14.5 3.5 9.9C3.5 5.2 6.4 1.8 10 1.8z" fill="#8c2329" stroke="#f5b82e" stroke-width="1.4"/><ellipse cx="8" cy="7.2" rx="2.3" ry="3.2" fill="#d96b6d" opacity="0.72"/><path d="M10 2.5v15M10 10.6l4.6 2.8M10 10.6l-4.6 2.8" stroke="#3e0b10" stroke-width="1.2" stroke-linecap="round"/></svg>`;

export function renderKolaLeafStarSvg(size = 20, filled = true) {
  if (filled) {
    return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.1l-6.1 3.5 1.4-6.8L2.2 9.1l6.9-.8L12 2z" fill="#f5b82e" stroke="#6b3e04" stroke-width="1.4" stroke-linejoin="round"/><path d="M12 5.4l1.5 3.4 3.6.5-2.6 2.5.7 3.6L12 13.7" fill="#fff099" opacity="0.78"/></svg>`;
  }
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.1l-6.1 3.5 1.4-6.8L2.2 9.1l6.9-.8L12 2z" fill="rgba(61,34,20,0.45)" stroke="rgba(245,184,46,0.45)" stroke-width="1.4" stroke-linejoin="round"/></svg>`;
}

export function renderCosmeticEmblemSvg(item, size = 44) {
  const p = item?.primaryHex ?? '#008751';
  const a = item?.accentHex ?? '#f5b82e';
  const g = item?.glowHex ?? '#f07124';

  switch (item?.icon) {
    case 'crown':
      return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true">
        <circle cx="32" cy="32" r="28" fill="${p}" stroke="${a}" stroke-width="3"/>
        <path d="M16 42L19 24l13 10 13-10 3 18H16z" fill="${a}" stroke="#fffdf7" stroke-width="1.8" stroke-linejoin="round"/>
        <ellipse cx="32" cy="21" rx="4.5" ry="5.5" fill="#8c2329" stroke="#ffe07a" stroke-width="1.4"/>
        <circle cx="19" cy="22" r="2.6" fill="${g}"/>
        <circle cx="45" cy="22" r="2.6" fill="${g}"/>
      </svg>`;
    case 'snowflake':
      return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true">
        <circle cx="32" cy="32" r="28" fill="${p}" stroke="${a}" stroke-width="3"/>
        <path d="M18 22h28l-4 22H22l-4-22z" fill="${g}" stroke="#fff5e1" stroke-width="2" stroke-linejoin="round"/>
        <path d="M18 30h28M24 22l-2 22M40 22l2 22" stroke="#3d2214" stroke-width="1.8" opacity="0.65"/>
        <ellipse cx="32" cy="32" rx="6" ry="5" fill="${a}" stroke="#3d2214" stroke-width="1.6"/>
      </svg>`;
    case 'rune':
      return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true">
        <circle cx="32" cy="32" r="28" fill="${p}" stroke="${a}" stroke-width="3"/>
        <rect x="17" y="17" width="30" height="30" rx="5" fill="#7c2b1a" stroke="${a}" stroke-width="2.4"/>
        <path d="M32 21l9 11-9 11-9-11 9-11z" fill="${a}" stroke="#3d2214" stroke-width="1.5"/>
        <circle cx="32" cy="32" r="3.5" fill="${g}"/>
      </svg>`;
    case 'pearl':
      return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true">
        <circle cx="32" cy="32" r="28" fill="${p}" stroke="${a}" stroke-width="3"/>
        <path d="M14 34c10 10 26 10 36 0l-4 8c-9 6-19 6-28 0l-4-8z" fill="#8f4f1c" stroke="#ffe07a" stroke-width="1.8"/>
        <path d="M32 16v18" stroke="#fffdf7" stroke-width="2.2"/>
        <path d="M32 16l10 14H32" fill="${g}" stroke="#fffdf7" stroke-width="1.2"/>
      </svg>`;
    case 'starlight':
      return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true">
        <circle cx="32" cy="32" r="28" fill="${p}" stroke="${g}" stroke-width="3"/>
        <path d="M32 11l5.4 13.6L51 30l-13.6 5.4L32 49l-5.4-13.6L13 30l13.6-5.4L32 11z" fill="${a}" stroke="#fffdf7" stroke-width="1.8" stroke-linejoin="round"/>
        <circle cx="32" cy="30" r="4.5" fill="#008751"/>
      </svg>`;
    case 'cloak':
    default:
      return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true">
        <circle cx="32" cy="32" r="28" fill="${p}" stroke="${a}" stroke-width="3"/>
        <path d="M14 26h36M14 38h36" stroke="#fffdf7" stroke-width="4" opacity="0.9"/>
        <ellipse cx="32" cy="32" rx="11" ry="13" fill="#8c2329" stroke="${a}" stroke-width="2"/>
        <path d="M32 20v24M32 33l7 5M32 33l-7 5" stroke="#3e0b10" stroke-width="1.8" stroke-linecap="round"/>
      </svg>`;
  }
}

export function renderDecorSvg(item, size = 44) {
  const accent = item?.accentHex ?? '#f5b82e';

  switch (item?.icon) {
    case 'lantern':
      return `<svg viewBox="0 0 48 48" width="${size}" height="${size}" aria-hidden="true">
        <path d="M19 8h10M15 14h18l-3 22H18L15 14z" fill="#3d2214" stroke="#f5b82e" stroke-width="2" stroke-linejoin="round"/>
        <ellipse cx="24" cy="25" rx="6" ry="7.5" fill="${accent}" opacity="0.92"/>
        <circle cx="24" cy="23" r="3" fill="#fff099"/>
        <path d="M18 36h12v4H18z" fill="#f5b82e"/>
      </svg>`;
    case 'chime':
      return `<svg viewBox="0 0 48 48" width="${size}" height="${size}" aria-hidden="true">
        <ellipse cx="24" cy="14" rx="12" ry="5" fill="#8f4f1c" stroke="#ffe07a" stroke-width="2"/>
        <path d="M12 14l4 20h16l4-20" fill="#b84723" stroke="#ffe07a" stroke-width="2" stroke-linejoin="round"/>
        <ellipse cx="24" cy="34" rx="8" ry="4" fill="#8f4f1c" stroke="#ffe07a" stroke-width="1.6"/>
        <path d="M16 18l4 16M24 19v15M32 18l-4 16" stroke="#fff5e1" stroke-width="1.4" opacity="0.85"/>
      </svg>`;
    case 'sundial':
      return `<svg viewBox="0 0 48 48" width="${size}" height="${size}" aria-hidden="true">
        <rect x="10" y="9" width="28" height="30" rx="4" fill="#7c2b1a" stroke="${accent}" stroke-width="2.2"/>
        <path d="M24 14l9 10-9 10-9-10 9-10z" fill="${accent}" stroke="#3d2214" stroke-width="1.4"/>
        <circle cx="24" cy="24" r="3" fill="#fffdf7"/>
      </svg>`;
    case 'basin':
      return `<svg viewBox="0 0 48 48" width="${size}" height="${size}" aria-hidden="true">
        <path d="M9 24h30l-4 13H13L9 24z" fill="#8f4f1c" stroke="${accent}" stroke-width="2" stroke-linejoin="round"/>
        <ellipse cx="24" cy="24" rx="15" ry="5" fill="#0b6e78" stroke="#ffe07a" stroke-width="1.5"/>
        <ellipse cx="24" cy="21" rx="6" ry="7" fill="#f5b82e" stroke="#6b3e04" stroke-width="1.3"/>
      </svg>`;
    case 'orrery':
      return `<svg viewBox="0 0 48 48" width="${size}" height="${size}" aria-hidden="true">
        <circle cx="24" cy="24" r="15" fill="#006e41" stroke="${accent}" stroke-width="2"/>
        <path d="M12 24h24M24 12v24" stroke="#fffdf7" stroke-width="2.2" opacity="0.85"/>
        <circle cx="24" cy="24" r="6" fill="#f5b82e" stroke="#3d2214" stroke-width="1.4"/>
      </svg>`;
    case 'fountain':
    default:
      return `<svg viewBox="0 0 48 48" width="${size}" height="${size}" aria-hidden="true">
        <path d="M9 34h30l-3 7H12l-3-7z" fill="#3d2214" stroke="${accent}" stroke-width="2" stroke-linejoin="round"/>
        <ellipse cx="24" cy="22" rx="10" ry="12" fill="#8c2329" stroke="#f5b82e" stroke-width="2"/>
        <ellipse cx="21" cy="18" rx="3.4" ry="4.8" fill="#d96b6d" opacity="0.72"/>
        <path d="M24 10v24M24 23l6.5 4.2M24 23l-6.5 4.2" stroke="#3e0b10" stroke-width="1.6" stroke-linecap="round"/>
      </svg>`;
  }
}
