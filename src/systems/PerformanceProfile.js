/**
 * Crystal Frontier — Performance Profile & Device Budget Helpers
 * Pure ES6 module (zero Phaser/DOM hard dependencies) used to tune particle
 * pools, ambient motes, shockwaves, and screen-shake budgets for lower-powered
 * Android devices and players who prefer reduced motion.
 */

export const PERFORMANCE_MODES = Object.freeze({
  BALANCED: 'balanced',
  LOW: 'low',
});

/**
 * Detects whether the current runtime resembles a lower-powered mobile device.
 * Returns false in Node/SSR environments unless hints are explicitly passed.
 */
export function detectLowPowerDevice(env = null) {
  const nav = env ?? (typeof navigator !== 'undefined' ? navigator : null);
  if (!nav) return false;

  const mem = typeof nav.deviceMemory === 'number' ? nav.deviceMemory : null;
  const cores = typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : null;
  const ua = typeof nav.userAgent === 'string' ? nav.userAgent : '';
  const isAndroid = /Android/i.test(ua);

  if (mem !== null && mem <= 3) return true;
  if (cores !== null && cores <= 4 && isAndroid) return true;
  return false;
}

export function normalizePerformanceMode(value, fallback = PERFORMANCE_MODES.BALANCED) {
  if (value === PERFORMANCE_MODES.LOW || value === PERFORMANCE_MODES.BALANCED) {
    return value;
  }
  return fallback;
}

/**
 * Computes object-pool sizes and visual effect caps for the active settings.
 */
export function getEffectsBudget(settings = {}) {
  const reducedMotion = Boolean(settings.reducedMotion);
  const mode = normalizePerformanceMode(settings.performanceMode, PERFORMANCE_MODES.BALANCED);
  const low = mode === PERFORMANCE_MODES.LOW;

  if (reducedMotion) {
    return {
      mode,
      reducedMotion: true,
      particlePoolSize: 0,
      maxBurstParticles: 0,
      shockwavePoolSize: 0,
      beamPoolSize: 0,
      floatingTextPoolSize: 8,
      ambientMenuCount: 6,
      ambientMapBaseCount: 6,
      ambientMapBonusCount: 4,
      cameraShakeEnabled: false,
      shockwavesEnabled: false,
      crossBeamsEnabled: false,
      ambientMotionEnabled: false,
    };
  }

  if (low) {
    return {
      mode: PERFORMANCE_MODES.LOW,
      reducedMotion: false,
      particlePoolSize: 24,
      maxBurstParticles: 3,
      shockwavePoolSize: 3,
      beamPoolSize: 2,
      floatingTextPoolSize: 8,
      ambientMenuCount: 8,
      ambientMapBaseCount: 6,
      ambientMapBonusCount: 4,
      cameraShakeEnabled: false,
      shockwavesEnabled: true,
      crossBeamsEnabled: true,
      ambientMotionEnabled: true,
    };
  }

  return {
    mode: PERFORMANCE_MODES.BALANCED,
    reducedMotion: false,
    particlePoolSize: 48,
    maxBurstParticles: 6,
    shockwavePoolSize: 6,
    beamPoolSize: 4,
    floatingTextPoolSize: 12,
    ambientMenuCount: 14,
    ambientMapBaseCount: 10,
    ambientMapBonusCount: 8,
    cameraShakeEnabled: true,
    shockwavesEnabled: true,
    crossBeamsEnabled: true,
    ambientMotionEnabled: true,
  };
}
