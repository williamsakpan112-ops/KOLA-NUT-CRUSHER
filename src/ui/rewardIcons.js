/**
 * Crystal Frontier — Bespoke Inline SVG Illustrations
 * Lightweight vector artwork for Crystal Fragments, Character Cosmetics,
 * and Sanctuary Decorative Keepsakes. Zero external asset requests.
 */

export const FRAGMENT_ICON = `<svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true"><polygon points="10,1.5 16.5,7.5 13.5,18.5 6.5,18.5 3.5,7.5" fill="#2dd4bf" stroke="#ccfbf1" stroke-width="1.3"/><polygon points="10,1.5 16.5,7.5 10,10.5" fill="#99f6e4" opacity="0.82"/><polygon points="10,10.5 13.5,18.5 6.5,18.5" fill="#0f766e" opacity="0.72"/></svg>`;

export function renderCosmeticEmblemSvg(item, size = 44) {
  const p = item?.primaryHex ?? '#17594b';
  const a = item?.accentHex ?? '#e8b856';
  const g = item?.glowHex ?? '#2dd4bf';

  switch (item?.icon) {
    case 'crown':
      return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true">
        <circle cx="32" cy="32" r="28" fill="${p}" stroke="${a}" stroke-width="3"/>
        <path d="M16 42L19 24l13 10 13-10 3 18H16z" fill="${a}" stroke="#fff7db" stroke-width="1.8" stroke-linejoin="round"/>
        <circle cx="32" cy="22" r="4" fill="${g}"/>
        <circle cx="19" cy="22" r="2.5" fill="${g}"/>
        <circle cx="45" cy="22" r="2.5" fill="${g}"/>
      </svg>`;
    case 'snowflake':
      return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true">
        <circle cx="32" cy="32" r="28" fill="${p}" stroke="${a}" stroke-width="3"/>
        <g stroke="${g}" stroke-width="2.6" stroke-linecap="round">
          <line x1="32" y1="12" x2="32" y2="52"/>
          <line x1="14" y1="22" x2="50" y2="42"/>
          <line x1="14" y1="42" x2="50" y2="22"/>
        </g>
        <polygon points="32,22 40,32 32,42 24,32" fill="${a}" stroke="#e0f2fe" stroke-width="1.5"/>
      </svg>`;
    case 'rune':
      return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true">
        <circle cx="32" cy="32" r="28" fill="${p}" stroke="${a}" stroke-width="3"/>
        <polygon points="32,12 48,22 48,42 32,52 16,42 16,22" fill="none" stroke="${a}" stroke-width="2.4"/>
        <path d="M32 16v32M23 26l9-6 9 6M23 38l9 6 9-6" fill="none" stroke="${g}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>`;
    case 'pearl':
      return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true">
        <circle cx="32" cy="32" r="28" fill="${p}" stroke="${a}" stroke-width="3"/>
        <circle cx="32" cy="32" r="14" fill="${a}" opacity="0.24" stroke="${g}" stroke-width="2"/>
        <circle cx="32" cy="32" r="9" fill="#e0faff" stroke="${a}" stroke-width="1.5"/>
        <circle cx="29" cy="29" r="3" fill="#ffffff"/>
      </svg>`;
    case 'starlight':
      return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true">
        <circle cx="32" cy="32" r="28" fill="${p}" stroke="${g}" stroke-width="3"/>
        <path d="M32 11l5.4 13.6L51 30l-13.6 5.4L32 49l-5.4-13.6L13 30l13.6-5.4L32 11z" fill="${g}" stroke="${a}" stroke-width="1.8" stroke-linejoin="round"/>
        <circle cx="32" cy="30" r="4" fill="#ffffff"/>
      </svg>`;
    case 'cloak':
    default:
      return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true">
        <circle cx="32" cy="32" r="28" fill="${p}" stroke="${a}" stroke-width="3"/>
        <polygon points="32,12 47,32 32,52 17,32" fill="${g}" opacity="0.88" stroke="${a}" stroke-width="1.6"/>
        <polygon points="32,12 47,32 32,32" fill="#ccfbf1" opacity="0.72"/>
        <circle cx="32" cy="32" r="3.5" fill="#fff7db"/>
      </svg>`;
  }
}

export function renderDecorSvg(item, size = 44) {
  const accent = item?.accentHex ?? '#2dd4bf';

  switch (item?.icon) {
    case 'lantern':
      return `<svg viewBox="0 0 48 48" width="${size}" height="${size}" aria-hidden="true">
        <path d="M20 8h8M16 14h16l-2 22H18L16 14z" fill="rgba(16,46,39,0.9)" stroke="#e8b856" stroke-width="2" stroke-linejoin="round"/>
        <ellipse cx="24" cy="25" rx="5.5" ry="7" fill="${accent}" opacity="0.85"/>
        <circle cx="24" cy="23" r="2.8" fill="#fef08a"/>
        <path d="M18 36h12v4H18z" fill="#e8b856"/>
      </svg>`;
    case 'chime':
      return `<svg viewBox="0 0 48 48" width="${size}" height="${size}" aria-hidden="true">
        <path d="M10 12h28" stroke="#e8b856" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M16 12v14M24 12v22M32 12v17" stroke="#cbd5e1" stroke-width="1.6"/>
        <polygon points="16,24 20,30 16,36 12,30" fill="${accent}" stroke="#e0f2fe" stroke-width="1.2"/>
        <polygon points="24,31 28.5,38 24,44 19.5,38" fill="#38bdf8" stroke="#e0f2fe" stroke-width="1.2"/>
        <polygon points="32,27 36,33 32,39 28,33" fill="${accent}" stroke="#e0f2fe" stroke-width="1.2"/>
      </svg>`;
    case 'sundial':
      return `<svg viewBox="0 0 48 48" width="${size}" height="${size}" aria-hidden="true">
        <ellipse cx="24" cy="34" rx="15" ry="7" fill="#3d2b18" stroke="${accent}" stroke-width="2"/>
        <polygon points="24,11 32,33 24,34" fill="${accent}" stroke="#fef08a" stroke-width="1.4" stroke-linejoin="round"/>
        <circle cx="24" cy="11" r="2.6" fill="#fef08a"/>
      </svg>`;
    case 'basin':
      return `<svg viewBox="0 0 48 48" width="${size}" height="${size}" aria-hidden="true">
        <path d="M9 24h30l-4 13H13L9 24z" fill="#0d3b47" stroke="${accent}" stroke-width="2" stroke-linejoin="round"/>
        <ellipse cx="24" cy="24" rx="15" ry="5" fill="#165a6b" stroke="${accent}" stroke-width="1.5"/>
        <circle cx="24" cy="21" r="5" fill="#e0faff" stroke="#a5f3fc" stroke-width="1.3"/>
        <circle cx="17" cy="23" r="2.6" fill="${accent}"/>
        <circle cx="31" cy="23" r="2.6" fill="#67e8f9"/>
      </svg>`;
    case 'orrery':
      return `<svg viewBox="0 0 48 48" width="${size}" height="${size}" aria-hidden="true">
        <circle cx="24" cy="24" r="14" fill="none" stroke="${accent}" stroke-width="1.8"/>
        <ellipse cx="24" cy="24" rx="18" ry="6.5" transform="rotate(-24 24 24)" fill="none" stroke="#e8b856" stroke-width="1.8"/>
        <circle cx="24" cy="24" r="5" fill="#fef08a"/>
        <circle cx="38" cy="18" r="3" fill="${accent}"/>
        <circle cx="12" cy="30" r="2.5" fill="#a5b4fc"/>
      </svg>`;
    case 'fountain':
    default:
      return `<svg viewBox="0 0 48 48" width="${size}" height="${size}" aria-hidden="true">
        <path d="M8 34h32l-3 7H11l-3-7z" fill="#17443a" stroke="${accent}" stroke-width="2" stroke-linejoin="round"/>
        <path d="M24 10c-5 8-9 13-9 21h18c0-8-4-13-9-21z" fill="rgba(45,212,191,0.35)" stroke="#99f6e4" stroke-width="1.6"/>
        <polygon points="24,14 29,24 24,33 19,24" fill="${accent}" stroke="#fff7db" stroke-width="1.2"/>
        <circle cx="24" cy="10" r="2.8" fill="#fef08a"/>
      </svg>`;
  }
}
