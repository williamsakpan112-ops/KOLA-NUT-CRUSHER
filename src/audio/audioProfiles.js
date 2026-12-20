/**
 * Kola Nut Crush — Pure Audio Synthesis Profiles & Helpers
 * Zero DOM or Web Audio dependencies so all pitch math, volume clamping,
 * Afrobeats groove patterns, harmonic mappings, and objective-completion
 * diffs are unit-testable.
 */

export const AUDIO_DEFAULTS = Object.freeze({
  soundVolume: 0.85,
  musicVolume: 0.65,
  minGain: 0.0001,
  musicDuckFactor: 0.38,
});

export const MUSIC_PATTERNS = Object.freeze({
  menu: Object.freeze({
    label: 'Lagos Market Sunset',
    // Warm D-pentatonic / Highlife groove
    scale: Object.freeze([293.66, 329.63, 392.0, 440.0, 523.25, 587.33]),
    arpeggio: Object.freeze([0, 2, 4, 2, 5, 3, 4, 1]),
    padDegrees: Object.freeze([0, 2, 4]),
    drumSteps: Object.freeze([0, 3, 4, 6]),
    shakerSteps: Object.freeze([1, 3, 5, 7]),
    wave: 'triangle',
    tempoMs: 560,
    volume: 0.028,
  }),
  gameplayArpeggio: Object.freeze([0, 2, 4, 3, 1, 5, 2, 4]),
});

/**
 * Per-world Afrobeats/highlife rhythmic feel keyed by world key.
 */
export const WORLD_GROOVES = Object.freeze({
  emerald_valley: Object.freeze({
    label: 'Palm Grove Highlife',
    arpeggio: Object.freeze([0, 2, 4, 2, 5, 4, 3, 1]),
    drumSteps: Object.freeze([0, 3, 4, 6]),
    shakerSteps: Object.freeze([1, 3, 5, 7]),
    drumPitch: [118, 168],
  }),
  crystal_mountains: Object.freeze({
    label: 'Kano Sunset Groove',
    arpeggio: Object.freeze([0, 3, 2, 4, 5, 3, 1, 2]),
    drumSteps: Object.freeze([0, 2, 5, 6]),
    shakerSteps: Object.freeze([1, 2, 4, 6, 7]),
    drumPitch: [104, 152],
  }),
  forgotten_ruins: Object.freeze({
    label: 'Bronze Courtyard Pulse',
    arpeggio: Object.freeze([0, 2, 3, 5, 4, 2, 1, 3]),
    drumSteps: Object.freeze([0, 3, 5, 7]),
    shakerSteps: Object.freeze([1, 3, 4, 7]),
    drumPitch: [96, 146],
  }),
  sunken_kingdom: Object.freeze({
    label: 'Delta Canoe Sway',
    arpeggio: Object.freeze([0, 1, 3, 4, 2, 5, 3, 1]),
    drumSteps: Object.freeze([0, 3, 6]),
    shakerSteps: Object.freeze([1, 2, 4, 5, 7]),
    drumPitch: [112, 162],
  }),
  skybound_empire: Object.freeze({
    label: 'Zuma Celebration',
    arpeggio: Object.freeze([0, 2, 4, 5, 4, 3, 5, 2]),
    drumSteps: Object.freeze([0, 2, 3, 5, 6]),
    shakerSteps: Object.freeze([1, 3, 5, 7]),
    drumPitch: [124, 184],
  }),
});

export function getWorldGroove(worldKey) {
  return WORLD_GROOVES[worldKey] ?? WORLD_GROOVES.emerald_valley;
}

// Warm kalimba / balafon pentatonic chime scale
export const CRYSTAL_CHIME_SCALE = Object.freeze([
  523.25, // C5
  587.33, // D5
  659.25, // E5
  783.99, // G5
  880.0,  // A5
  1046.5, // C6
]);

/**
 * Clamps a numeric volume into [0, 1], falling back safely for invalid values.
 */
export function clampVolume(value, fallback = 1) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.max(0, Math.min(1, Math.round(value * 100) / 100));
}

/**
 * Returns a gentle deterministic or random pitch multiplier around 1.0 (±maxJitter).
 */
export function computePitchJitter(seedUnit = 0.5, maxJitter = 0.06) {
  const unit = Math.max(0, Math.min(1, seedUnit));
  return 1 + (unit * 2 - 1) * maxJitter;
}

/**
 * Computes root frequency & warm kalimba chord notes for a match/cascade event.
 * Keeps pitch climbing smoothly up to 12 semitones so long cascades stay musical.
 */
export function getCascadeChord(matchCount = 3, cascadeLevel = 1) {
  const clampedLevel = Math.max(1, Math.floor(cascadeLevel));
  const semitoneShift = Math.min(12, (clampedLevel - 1) * 2);
  const ratio = Math.pow(2, semitoneShift / 12);
  const base =
    matchCount >= 5 ? 587.33 : matchCount === 4 ? 554.37 : 523.25;
  const root = base * ratio;

  return {
    root,
    semitoneShift,
    notes: [
      { freq: root, delay: 0, wave: 'triangle', duration: 0.16, volume: 0.082 },
      { freq: root * 1.25, delay: 0.036, wave: 'sine', duration: 0.2, volume: 0.062 },
      { freq: root * 1.5, delay: 0.072, wave: 'triangle', duration: 0.24, volume: 0.05 },
      ...(matchCount >= 4 || clampedLevel >= 2
        ? [{ freq: root * 2, delay: 0.105, wave: 'sine', duration: 0.26, volume: 0.032 }]
        : []),
    ],
  };
}

/**
 * Returns distinct synthesis specs for every Nigerian special piece & booster.
 *   - hammer ('Pestle'): wooden mortar pestle thump + gourd crack
 *   - swap ('Calabash'): warm hollow calabash gourd double-tap
 *   - pulse / energyPulse ('Talking Drum'): rising/falling gangan drum + chime
 *   - beam_h ('Pepper Flame'): spicy upward sweep
 *   - beam_v ('Palm Fall'): descending palm-kalimba cascade
 *   - nova ('Golden Kola Nut'): warm drum boom + golden triad shimmer
 *   - prism ('Ankara Wild Tile'): joyful highlife 5-note celebration fanfare
 */
export function getSpecialSoundSpec(type = 'hammer') {
  switch (type) {
    case 'pulse':
    case 'energyPulse':
      // Talking drum (gangan) pitch-bend double call + bright highlife answer
      return [
        { freq: 145.0, delay: 0, wave: 'triangle', duration: 0.16, volume: 0.115, endFreq: 220.0 },
        { freq: 215.0, delay: 0.11, wave: 'sine', duration: 0.18, volume: 0.095, endFreq: 138.0 },
        { freq: 587.33, delay: 0.14, wave: 'triangle', duration: 0.24, volume: 0.062 },
        { freq: 880.0, delay: 0.2, wave: 'sine', duration: 0.28, volume: 0.048 },
      ];
    case 'beam_h':
      // Pepper Flame: warm upward sizzle & brassy flame pop
      return [
        { freq: 392.0, delay: 0, wave: 'triangle', duration: 0.24, volume: 0.075, endFreq: 783.99 },
        { freq: 523.25, delay: 0.045, wave: 'sine', duration: 0.26, volume: 0.07, endFreq: 1046.5 },
        { freq: 783.99, delay: 0.1, wave: 'triangle', duration: 0.28, volume: 0.055 },
      ];
    case 'beam_v':
      // Palm Fall: cascading downward kalimba sweep + warm wooden tap
      return [
        { freq: 880.0, delay: 0, wave: 'sine', duration: 0.22, volume: 0.072, endFreq: 440.0 },
        { freq: 659.25, delay: 0.05, wave: 'triangle', duration: 0.24, volume: 0.068, endFreq: 329.63 },
        { freq: 261.63, delay: 0.11, wave: 'triangle', duration: 0.22, volume: 0.065, endFreq: 196.0 },
      ];
    case 'nova':
      // Golden Kola Nut: warm drum thump + golden open triad
      return [
        { freq: 164.81, delay: 0, wave: 'triangle', duration: 0.28, volume: 0.095, endFreq: 98.0 },
        { freq: 523.25, delay: 0.035, wave: 'sine', duration: 0.26, volume: 0.07 },
        { freq: 659.25, delay: 0.075, wave: 'triangle', duration: 0.28, volume: 0.06 },
        { freq: 987.77, delay: 0.12, wave: 'sine', duration: 0.34, volume: 0.048 },
      ];
    case 'prism':
      // Ankara Wild Tile: vibrant festive pentatonic burst
      return [
        { freq: 293.66, delay: 0, wave: 'triangle', duration: 0.18, volume: 0.075, endFreq: 440.0 },
        { freq: 523.25, delay: 0.04, wave: 'sine', duration: 0.24, volume: 0.068 },
        { freq: 659.25, delay: 0.08, wave: 'triangle', duration: 0.26, volume: 0.062 },
        { freq: 783.99, delay: 0.12, wave: 'sine', duration: 0.3, volume: 0.054 },
        { freq: 1046.5, delay: 0.17, wave: 'triangle', duration: 0.36, volume: 0.045 },
      ];
    case 'swap':
      // Calabash: hollow wooden gourd double tap
      return [
        { freq: 340.0, delay: 0, wave: 'sine', duration: 0.1, volume: 0.068, endFreq: 430.0 },
        { freq: 510.0, delay: 0.055, wave: 'triangle', duration: 0.13, volume: 0.056, endFreq: 640.0 },
      ];
    case 'hammer':
    default:
      // Wooden Pestle: mortar impact + crisp wooden knock
      return [
        { freq: 170.0, delay: 0, wave: 'triangle', duration: 0.16, volume: 0.11, endFreq: 72.0 },
        { freq: 340.0, delay: 0.014, wave: 'sine', duration: 0.08, volume: 0.045, endFreq: 145.0 },
        { freq: 587.33, delay: 0.045, wave: 'triangle', duration: 0.19, volume: 0.052 },
      ];
  }
}

/**
 * Returns the IDs of objectives that just transitioned from incomplete -> complete.
 * Uses a caller-provided Set so each objective triggers feedback strictly once.
 */
export function detectNewlyCompletedObjectives(objectives = [], alreadyAnnouncedSet = new Set()) {
  const newlyDone = [];
  for (const obj of objectives) {
    if (!obj || !obj.id) continue;
    if (obj.completed && !alreadyAnnouncedSet.has(obj.id)) {
      alreadyAnnouncedSet.add(obj.id);
      newlyDone.push(obj);
    }
  }
  return newlyDone;
}
