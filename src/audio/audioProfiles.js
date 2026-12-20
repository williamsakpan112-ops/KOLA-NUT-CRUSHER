/**
 * Crystal Frontier — Pure Audio Synthesis Profiles & Helpers
 * Zero DOM or Web Audio dependencies so all pitch math, volume clamping,
 * harmonic mappings, and objective-completion diffs are unit-testable.
 */

export const AUDIO_DEFAULTS = Object.freeze({
  soundVolume: 0.85,
  musicVolume: 0.65,
  minGain: 0.0001,
  musicDuckFactor: 0.38,
});

export const MUSIC_PATTERNS = Object.freeze({
  menu: Object.freeze({
    label: 'Sanctuary Dawn',
    scale: Object.freeze([261.63, 293.66, 329.63, 392.0, 440.0, 523.25]),
    arpeggio: Object.freeze([0, 2, 4, 2, 5, 4, 3, 1]),
    padDegrees: Object.freeze([0, 2, 4]),
    wave: 'sine',
    tempoMs: 1320,
    volume: 0.03,
  }),
  gameplayArpeggio: Object.freeze([0, 2, 4, 3, 1, 5, 2, 4]),
});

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
 * Computes root frequency & chord notes for a match/cascade event.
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
      { freq: root, delay: 0, wave: 'sine', duration: 0.19, volume: 0.085 },
      { freq: root * 1.25, delay: 0.038, wave: 'triangle', duration: 0.22, volume: 0.062 },
      { freq: root * 1.5, delay: 0.076, wave: 'sine', duration: 0.27, volume: 0.052 },
      ...(matchCount >= 4 || clampedLevel >= 2
        ? [{ freq: root * 2, delay: 0.11, wave: 'sine', duration: 0.3, volume: 0.032 }]
        : []),
    ],
  };
}

/**
 * Returns synthesis spec for special-piece / booster activations.
 */
export function getSpecialSoundSpec(type = 'hammer') {
  switch (type) {
    case 'pulse':
    case 'beam_h':
    case 'beam_v':
      return [
        { freq: 392.0, delay: 0, wave: 'triangle', duration: 0.28, volume: 0.08, endFreq: 783.99 },
        { freq: 523.25, delay: 0.04, wave: 'sine', duration: 0.32, volume: 0.075, endFreq: 1046.5 },
        { freq: 659.25, delay: 0.09, wave: 'sine', duration: 0.36, volume: 0.06 },
        { freq: 1174.66, delay: 0.14, wave: 'triangle', duration: 0.34, volume: 0.042 },
      ];
    case 'nova':
    case 'prism':
      return [
        { freq: 196.0, delay: 0, wave: 'triangle', duration: 0.3, volume: 0.09, endFreq: 98.0 },
        { freq: 523.25, delay: 0.03, wave: 'sine', duration: 0.28, volume: 0.07 },
        { freq: 783.99, delay: 0.08, wave: 'sine', duration: 0.32, volume: 0.06 },
        { freq: 1046.5, delay: 0.13, wave: 'triangle', duration: 0.38, volume: 0.05 },
      ];
    case 'swap':
      return [
        { freq: 493.88, delay: 0, wave: 'sine', duration: 0.12, volume: 0.055, endFreq: 659.25 },
        { freq: 739.99, delay: 0.06, wave: 'triangle', duration: 0.16, volume: 0.05, endFreq: 987.77 },
      ];
    case 'hammer':
    default:
      return [
        { freq: 185.0, delay: 0, wave: 'triangle', duration: 0.16, volume: 0.11, endFreq: 78.0 },
        { freq: 370.0, delay: 0.015, wave: 'square', duration: 0.075, volume: 0.025, endFreq: 140.0 },
        { freq: 659.25, delay: 0.05, wave: 'sine', duration: 0.22, volume: 0.055 },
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
