/**
 * Kola Nut Crush — Central Theme Configuration
 * Single source of truth mapping every internal game ID (preserved unchanged
 * for 100% save compatibility and gameplay parity) to its Nigerian-themed
 * display name, asset key, color palette, shape, icon, and story copy.
 */

export const THEME_META = Object.freeze({
  title: 'Kola Nut Crush',
  shortTitle: 'Kola Nut',
  accentTitle: 'Crush',
  tagline: 'Restore the Grand Naija Feast',
  playerRole: 'Kola Keeper',
  storyIntro:
    'A great Harmattan storm scattered the six sacred ingredients of the Grand Naija Feast and dimmed the lights of the land. As Kola Keeper, match with heart to welcome every village and market back to warmth.',
  currency: Object.freeze({
    coins: Object.freeze({
      name: 'Cowrie Shells',
      short: 'Cowries',
      singular: 'Cowrie Shell',
    }),
    fragments: Object.freeze({
      name: 'Kola Fragments',
      short: 'Fragments',
      singular: 'Kola Fragment',
    }),
    stars: Object.freeze({
      name: 'Kola-Leaf Stars',
      short: 'Stars',
      singular: 'Star',
    }),
  }),
  victory: Object.freeze({
    eyebrow: 'Stage Complete',
    titlePrimary: 'Correct!',
    titlePerfect: 'Na you biggest!',
    subtitle: 'The feast lights shine brighter across the land.',
  }),
  defeat: Object.freeze({
    eyebrow: 'Out of Moves',
    title: 'No wahala, try again!',
    subtitle: 'Take a breath and give that board another sweet run.',
  }),
  comboPopups: Object.freeze([
    'Sharp sharp!',
    'Omo!',
    'Correct!',
    'E don do!',
    'Wahala don finish!',
  ]),
});

/**
 * Nigerian printmaking & natural craft palette.
 * High-contrast dark ink (#241208), warm sand & ivory paper tones,
 * Nigerian flag green (#008751), terracotta, ochre gold, and Adire indigo.
 */
export const THEME_PALETTE = Object.freeze({
  nigerianGreen: '#008751',
  nigerianGreenDark: '#005b36',
  nigerianGreenDeep: '#0d3d29',
  white: '#fffdf7',
  cream: '#f6ead2',
  sandCell: '#f4e4c4',
  sandCellAlt: '#e8d4ad',
  inkDark: '#241208',
  warmEarth: '#3d2214',
  earthShadow: '#241208',
  terracotta: '#b84723',
  sunsetOrange: '#e87c14',
  gold: '#f2be38',
  goldBright: '#ffe07a',
  goldDeep: '#9e6708',
  deepRed: '#8b1a26',
  ankaraBlue: '#1f4e8c',
  ankaraMagenta: '#8f1f5c',
  ivory: '#fffaf0',
  mistText: '#f4e3c6',
  mutedText: '#d9c29c',
});

/**
 * Six traditional Nigerian ingredients.
 * Internal IDs (`ruby`..`azure`) remain untouched. Every tile pairs a distinct
 * luminance value, flat craft color, and unmistakable silhouette with an
 * equal-weight dark outline so every tile stays clear even in grayscale.
 */
export const THEME_TILES = Object.freeze({
  ruby: Object.freeze({
    id: 'ruby',
    name: 'Kola Nut',
    pluralName: 'kola nuts',
    assetKey: 'crystal_ruby',
    hex: '#6e1722',
    lightHex: '#b84a52',
    darkHex: '#241208',
    rimHex: '#f2be38',
    shape: 'asymmetric_kola_lobes',
    symbol: 'kola_lobe',
    role: 'hero',
  }),
  sapphire: Object.freeze({
    id: 'sapphire',
    name: 'Bitter Kola',
    pluralName: 'bitter kola',
    assetKey: 'crystal_sapphire',
    hex: '#e87f14',
    lightHex: '#ffbe66',
    darkHex: '#241208',
    rimHex: '#fbe3a4',
    shape: 'cut_oval',
    symbol: 'bitter_kola',
    role: 'spice',
  }),
  emerald: Object.freeze({
    id: 'emerald',
    name: 'Groundnut',
    pluralName: 'groundnuts',
    assetKey: 'crystal_emerald',
    hex: '#d8aa70',
    lightHex: '#f3d6aa',
    darkHex: '#241208',
    rimHex: '#6a3f1a',
    shape: 'figure8_pod',
    symbol: 'groundnut',
    role: 'harvest',
  }),
  sunstone: Object.freeze({
    id: 'sunstone',
    name: 'Alligator Pepper',
    pluralName: 'alligator pepper',
    assetKey: 'crystal_sunstone',
    hex: '#d42622',
    lightHex: '#f77d6b',
    darkHex: '#241208',
    rimHex: '#f5b8a4',
    shape: 'split_pod',
    symbol: 'pepper_seeds',
    role: 'fire',
  }),
  amethyst: Object.freeze({
    id: 'amethyst',
    name: 'Garden Egg',
    pluralName: 'garden eggs',
    assetKey: 'crystal_amethyst',
    hex: '#2b9348',
    lightHex: '#7fd67a',
    darkHex: '#241208',
    rimHex: '#dcf2ba',
    shape: 'striped_fruit',
    symbol: 'calyx_stripes',
    role: 'garden',
  }),
  azure: Object.freeze({
    id: 'azure',
    name: 'African Pear (Ube)',
    pluralName: 'african pears',
    assetKey: 'crystal_azure',
    hex: '#3b2378',
    lightHex: '#8d74d6',
    darkHex: '#241208',
    rimHex: '#dfd6fa',
    shape: 'teardrop_pear',
    symbol: 'ube_teardrop',
    role: 'orchard',
  }),
});

/**
 * Special piece display theme (same match rules & board effects).
 */
export const THEME_SPECIALS = Object.freeze({
  beam_h: Object.freeze({
    id: 'beam_h',
    name: 'Pepper Flame',
    short: 'Row Blast',
    color: '#ff6b2b',
    accent: '#ffe07a',
  }),
  beam_v: Object.freeze({
    id: 'beam_v',
    name: 'Palm Fall',
    short: 'Col Blast',
    color: '#00a862',
    accent: '#c8facc',
  }),
  nova: Object.freeze({
    id: 'nova',
    name: 'Golden Kola Nut',
    short: 'Area Blast',
    color: '#f5b82e',
    accent: '#fff3b0',
  }),
  prism: Object.freeze({
    id: 'prism',
    name: 'Ankara Wild Tile',
    short: 'Color Clear',
    color: '#b02472',
    accent: '#ffe07a',
  }),
});

/**
 * Booster display theme (internal IDs unchanged).
 */
export const THEME_BOOSTERS = Object.freeze({
  hammer: Object.freeze({
    id: 'hammer',
    name: 'Pestle',
    fullName: 'Wooden Pestle',
    title: 'Wooden Pestle — Clear one tile or pot layer',
  }),
  crystalSwap: Object.freeze({
    id: 'crystalSwap',
    name: 'Calabash',
    fullName: 'Calabash Swap',
    title: 'Calabash — Swap any two adjacent tiles',
  }),
  energyPulse: Object.freeze({
    id: 'energyPulse',
    name: 'Drum',
    fullName: 'Talking Drum',
    title: 'Drum — Beat clears the row & column',
  }),
  extraMove: Object.freeze({
    id: 'extraMove',
    name: 'Kola +5',
    fullName: 'Kola Nut (+5)',
    title: 'Kola Nut — Add 5 welcome moves',
  }),
  shuffle: Object.freeze({
    id: 'shuffle',
    name: 'Hand Fan',
    fullName: 'Woven Hand Fan',
    title: 'Hand Fan — Breezes & rearranges the board',
  }),
});

/**
 * Obstacles & rescue entity display theme (internal keys unchanged).
 */
export const THEME_OBSTACLES = Object.freeze({
  ice: Object.freeze({
    id: 'ice',
    name: 'Clay Pot',
    plural: 'sealed clay pots',
    assetKey: 'obs_ice',
    assetKey2: 'obs_ice_2',
  }),
  stone: Object.freeze({
    id: 'stone',
    name: 'Mud Brick',
    plural: 'laterite mud-bricks',
    assetKey: 'obs_stone',
    assetKey2: 'obs_stone_2',
  }),
  locked: Object.freeze({
    id: 'locked',
    name: 'Raffia Tie',
    plural: 'raffia-tied tiles',
    assetKey: 'obs_locked',
    assetKey2: 'obs_locked_2',
  }),
  corrupted: Object.freeze({
    id: 'corrupted',
    name: 'Ash Tile',
    plural: 'ash tiles',
    assetKey: 'obs_corrupted',
    assetKey2: 'obs_corrupted_2',
  }),
  vines: Object.freeze({
    id: 'vines',
    name: 'Yam Vine',
    plural: 'yam vines',
    assetKey: 'obs_vines',
    assetKey2: 'obs_vines_2',
  }),
  spirit: Object.freeze({
    id: 'spirit',
    name: 'Mbe Tortoise',
    plural: 'Mbe tortoises',
    assetKey: 'entity_spirit',
  }),
});

/**
 * Beloved Nigerian story guides (short, cheerful dialogue, never interrupts play).
 */
export const THEME_CHARACTERS = Object.freeze({
  mamaPut: Object.freeze({
    name: 'Mama Put',
    role: 'Feast Guide',
    initials: 'MP',
    accent: '#f5b82e',
    line: 'Welcome, Kola Keeper! Gather kola nuts, groundnuts, and garden eggs so the harvest feast shines again!',
  }),
  babaDrummer: Object.freeze({
    name: 'Baba Drummer',
    role: 'Talking-Drum Master',
    initials: 'BD',
    accent: '#f07124',
    line: 'Hear that gangan drum! Every sharp-sharp match keeps the whole village dancing.',
  }),
  mbeTortoise: Object.freeze({
    name: 'Mbe the Tortoise',
    role: 'Clever Helper',
    initials: 'MB',
    accent: '#00a862',
    line: 'Slow and steady wins the pot! Clear the vines beneath me and I will trot straight home.',
  }),
});

/**
 * Five world reskin definitions keyed by internal world key.
 */
export const THEME_WORLDS = Object.freeze({
  emerald_valley: Object.freeze({
    id: 1,
    key: 'emerald_valley',
    name: 'Eastern Village',
    fullName: 'Eastern Village and Palm Grove',
    assetKey: 'emerald_valley_portrait',
    subtitle: 'Palm trees, red-earth paths, clay homes, and a glowing river',
    intro:
      'Morning light warms the palm grove, yet Harmattan ash still hides the market path. Match bright ingredients to awaken the village river and guide Mbe home.',
    obstacles: Object.freeze(['Ash Tiles', 'Sealed Clay Pots', 'Yam Vines']),
    palette: Object.freeze({
      primary: '#155436',
      panel: '#1a3821',
      border: '#f5b82e',
      accent: '#00a862',
      highlight: '#dcfce7',
      particleHex: 0xffe07a,
      glowHex: 0xf5b82e,
      dimTint: 0x422b18,
    }),
    character: Object.freeze({
      name: THEME_CHARACTERS.mamaPut.name,
      role: THEME_CHARACTERS.mamaPut.role,
      initials: THEME_CHARACTERS.mamaPut.initials,
      accent: '#f5b82e',
      greeting: THEME_CHARACTERS.mamaPut.line,
      restoredLine: 'Ah, the village shines again! Ready your calabash — Kano Old City awaits!',
    }),
    restorationLabels: Object.freeze(['Dusty Path', 'Palm Breeze', 'River Glowing', 'Village Feasting']),
    musicLabel: 'Palm Grove Highlife',
  }),
  crystal_mountains: Object.freeze({
    id: 2,
    key: 'crystal_mountains',
    name: 'Kano Old City',
    fullName: 'Kano Old City',
    assetKey: 'crystal_mountains_portrait',
    subtitle: 'Sandy adobe walls, golden Harmattan haze, and indigo dye pits',
    intro:
      'Golden dust dances over Kano’s arched gates and rich dye pits. Crack the sealed clay pots and untie the raffia bundles to light the sunset market.',
    obstacles: Object.freeze(['Sealed Clay Pots', 'Raffia Ties', 'Laterite Bricks']),
    palette: Object.freeze({
      primary: '#8f4f1c',
      panel: '#522910',
      border: '#ffd166',
      accent: '#f07124',
      highlight: '#ffedd5',
      particleHex: 0xffdd88,
      glowHex: 0xf59e0b,
      dimTint: 0x5c361a,
    }),
    character: Object.freeze({
      name: THEME_CHARACTERS.babaDrummer.name,
      role: THEME_CHARACTERS.babaDrummer.role,
      initials: THEME_CHARACTERS.babaDrummer.initials,
      accent: '#f07124',
      greeting: THEME_CHARACTERS.babaDrummer.line,
      restoredLine: 'Omo, the whole city drums tonight! Next stop: the red walls of Benin.',
    }),
    restorationLabels: Object.freeze(['Hazy Gate', 'Dye Pits Bright', 'Golden Sunset', 'Kano Alive']),
    musicLabel: 'Kano Sunset Groove',
  }),
  forgotten_ruins: Object.freeze({
    id: 3,
    key: 'forgotten_ruins',
    name: 'Ancient Benin Walls',
    fullName: 'Ancient Benin Walls',
    assetKey: 'forgotten_ruins_portrait',
    subtitle: 'Red-earth ramparts, bronze-plaque carvings, and sunny courtyards',
    intro:
      'Carved bronze patterns shimmer along warm red-earth courtyards. Break the laterite mud-bricks and brush away ash so the courtyard welcomes everyone again.',
    obstacles: Object.freeze(['Laterite Bricks', 'Raffia Ties', 'Ash Tiles']),
    palette: Object.freeze({
      primary: '#7c2b1a',
      panel: '#4a180e',
      border: '#f5b82e',
      accent: '#d97706',
      highlight: '#fef3c7',
      particleHex: 0xfcd378,
      glowHex: 0xf5b82e,
      dimTint: 0x3f1b12,
    }),
    character: Object.freeze({
      name: THEME_CHARACTERS.mbeTortoise.name,
      role: THEME_CHARACTERS.mbeTortoise.role,
      initials: THEME_CHARACTERS.mbeTortoise.initials,
      accent: '#00a862',
      greeting: 'These bronze-carved walls hold great stories. Chip the mud bricks gently to reveal them!',
      restoredLine: 'Sharp sharp! The courtyard glows gold. Follow the breeze to the Niger Delta!',
    }),
    restorationLabels: Object.freeze(['Quiet Rampart', 'Carvings Bright', 'Courtyard Open', 'Walls Restored']),
    musicLabel: 'Bronze Courtyard Pulse',
  }),
  sunken_kingdom: Object.freeze({
    id: 4,
    key: 'sunken_kingdom',
    name: 'Niger Delta',
    fullName: 'Port Harcourt and Niger Delta Waterways',
    assetKey: 'sunken_kingdom_portrait',
    subtitle: 'Sunny mangroves, carved fishing canoes, and bright teal waterways',
    intro:
      'Fishing canoes bob beside smiling mangroves in Port Harcourt’s bright waterways. Clear the ash and yam vines so Mbe can cross safely home.',
    obstacles: Object.freeze(['Mbe Tortoises', 'Ash Tiles', 'Sealed Clay Pots']),
    palette: Object.freeze({
      primary: '#0b6e78',
      panel: '#0c444d',
      border: '#ffe07a',
      accent: '#14b8a6',
      highlight: '#ccfbf1',
      particleHex: 0xa7f3d0,
      glowHex: 0x2dd4bf,
      dimTint: 0x164147,
    }),
    character: Object.freeze({
      name: 'Ada Creek',
      role: 'Canoe Guide',
      initials: 'AC',
      accent: '#2dd4bf',
      greeting: 'Gentle ripples carry Mbe home! Clear the ash and yam vines along the creek.',
      restoredLine: 'Correct! Every canoe floats in clear teal water. Onward to Abuja Skyline!',
    }),
    restorationLabels: Object.freeze(['Misted Creek', 'Canoes Dancing', 'Mangroves Bright', 'Delta Restored']),
    musicLabel: 'Delta Canoe Sway',
  }),
  skybound_empire: Object.freeze({
    id: 5,
    key: 'skybound_empire',
    name: 'Abuja Skyline',
    fullName: 'Abuja Skyline',
    assetKey: 'skybound_empire_portrait',
    subtitle: 'Zuma Rock, bright skies, sweeping bridges, and celebratory towers',
    intro:
      'Beneath the warm sunlit curve of Zuma Rock, Abuja prepares for the Grand Naija Feast. Clear every last vine and raffia tie to light the whole horizon!',
    obstacles: Object.freeze(['Yam Vines', 'Raffia Ties', 'Timed Feasts']),
    palette: Object.freeze({
      primary: '#006e41',
      panel: '#1a3554',
      border: '#ffe07a',
      accent: '#00a862',
      highlight: '#fef9c3',
      particleHex: 0xffe885,
      glowHex: 0xf5b82e,
      dimTint: 0x1e3044,
    }),
    character: Object.freeze({
      name: 'Tunde Zuma',
      role: 'Feast Host',
      initials: 'TZ',
      accent: '#ffe07a',
      greeting: 'Zuma Rock shines before us! One final celebration will bring the whole feast together.',
      restoredLine: 'Na you biggest! Every village and market sparkles — the Grand Naija Feast has begun!',
    }),
    restorationLabels: Object.freeze(['Morning Horizon', 'Bridges Lit', 'Zuma Glowing', 'Feast Complete']),
    musicLabel: 'Zuma Celebration',
  }),
});

/**
 * Achievement display titles (internal IDs remain unchanged).
 */
export const THEME_ACHIEVEMENTS = Object.freeze({
  first_spark: Object.freeze({
    title: 'First Chop',
    description: 'Complete your first stage in Kola Nut Crush.',
  }),
  crystal_collector: Object.freeze({
    title: 'Kola Collector',
    description: 'Clear 150 feast tiles across your adventure.',
  }),
  cascade_master: Object.freeze({
    title: 'Sharp Sharp Chain',
    description: 'Trigger a 3-step or higher cascade combo.',
  }),
  valley_restorer: Object.freeze({
    title: 'Village Helper',
    description: 'Restore all 4 stages of Eastern Village.',
  }),
  star_seeker: Object.freeze({
    title: 'Star Seeker',
    description: 'Earn 10 gold kola-leaf stars across any stages.',
  }),
  three_star_virtuoso: Object.freeze({
    title: 'Master Kola Keeper',
    description: 'Earn a 3-star rating on 3 different stages.',
  }),
  spirit_guide: Object.freeze({
    title: 'Mbe Friend',
    description: 'Help 3 Mbe tortoises reach the bottom safely.',
  }),
  mountain_climber: Object.freeze({
    title: 'Naija Explorer',
    description: 'Clear at least 1 stage beyond Eastern Village.',
  }),
  daily_champion: Object.freeze({
    title: 'Market Regular',
    description: 'Complete an optional Daily Market Challenge.',
  }),
  sanctuary_curator: Object.freeze({
    title: 'Wahala Breaker',
    description: 'Unlock 2 festive keepsakes for your market stall.',
  }),
});

/**
 * Pick a cheerful Nigerian Pidgin celebration word for match combos.
 */
export function getComboPhrase(cascadeDepth = 1) {
  const idx = Math.max(0, Math.min(THEME_META.comboPopups.length - 1, Math.floor(cascadeDepth) - 1));
  return THEME_META.comboPopups[idx];
}

export function getTileTheme(id) {
  return THEME_TILES[id] ?? THEME_TILES.ruby;
}

export function getWorldTheme(keyOrId) {
  if (typeof keyOrId === 'string' && THEME_WORLDS[keyOrId]) {
    return THEME_WORLDS[keyOrId];
  }
  return Object.values(THEME_WORLDS).find((w) => w.id === keyOrId) ?? THEME_WORLDS.emerald_valley;
}
