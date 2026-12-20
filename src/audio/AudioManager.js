/**
 * Crystal Frontier — AudioManager (Web Audio Synthesizer & Dual-Bus Mixer)
 * 100% original synthesized chimes, resonant world pads, and tactile UI cues.
 * Strictly separates Music and Sound Effects buses with independent mute flags
 * and volume sliders, smooth pause ducking, visibility pausing, and browser
 * user-gesture unlocking. Zero external audio fetches or licensing risk.
 */

import { WORLDS } from '../data/worlds.js';
import {
  AUDIO_DEFAULTS,
  CRYSTAL_CHIME_SCALE,
  MUSIC_PATTERNS,
  clampVolume,
  computePitchJitter,
  getCascadeChord,
  getSpecialSoundSpec,
} from './audioProfiles.js';

export class AudioManager {
  constructor(saveManager) {
    this._saveManager = saveManager;
    this._ctx = null;
    this._sfxGain = null;
    this._musicGain = null;
    this._unlocked = false;
    this._gestureBound = false;
    this._musicTimer = null;
    this._currentMusicKey = null;
    this._musicStep = 0;
    this._musicDucked = false;
    this._suspendedByHidden = false;
    this._onGesture = null;
    this._onVisibility = null;
  }

  /**
   * Attaches one-time gesture unlock & page visibility listeners so browsers
   * unlock Web Audio cleanly on the first interaction and silence tabs in background.
   */
  bindLifecycle() {
    if (this._gestureBound || typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }
    this._gestureBound = true;

    this._onGesture = () => {
      this.unlock();
      if (this._currentMusicKey && this.isMusicEnabled() && this._musicTimer === null) {
        this._startMusicKey(this._currentMusicKey);
      }
      window.removeEventListener('pointerdown', this._onGesture, true);
      window.removeEventListener('keydown', this._onGesture, true);
      window.removeEventListener('touchstart', this._onGesture, true);
    };

    this._onVisibility = () => {
      if (!this._ctx) return;
      if (document.hidden) {
        this._suspendedByHidden = true;
        this._ctx.suspend().catch(() => {});
      } else if (this._suspendedByHidden) {
        this._suspendedByHidden = false;
        this._ctx.resume().catch(() => {});
      }
    };

    window.addEventListener('pointerdown', this._onGesture, { capture: true, passive: true });
    window.addEventListener('keydown', this._onGesture, { capture: true, passive: true });
    window.addEventListener('touchstart', this._onGesture, { capture: true, passive: true });
    document.addEventListener('visibilitychange', this._onVisibility);
  }

  destroy() {
    this.stopMusic();
    if (typeof window !== 'undefined' && this._onGesture) {
      window.removeEventListener('pointerdown', this._onGesture, true);
      window.removeEventListener('keydown', this._onGesture, true);
      window.removeEventListener('touchstart', this._onGesture, true);
      this._onGesture = null;
    }
    if (typeof document !== 'undefined' && this._onVisibility) {
      document.removeEventListener('visibilitychange', this._onVisibility);
      this._onVisibility = null;
    }
    this._gestureBound = false;
    if (this._ctx && typeof this._ctx.close === 'function') {
      this._ctx.close().catch(() => {});
      this._ctx = null;
      this._sfxGain = null;
      this._musicGain = null;
      this._unlocked = false;
    }
  }

  unlock() {
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      if (!this._ctx) {
        this._ctx = new AudioCtx();
        this._sfxGain = this._ctx.createGain();
        this._musicGain = this._ctx.createGain();
        this._sfxGain.connect(this._ctx.destination);
        this._musicGain.connect(this._ctx.destination);
        this._applyBusGains(true);
      }
      if (this._ctx.state === 'suspended' && !this._suspendedByHidden) {
        this._ctx.resume().catch(() => {});
      }
      this._unlocked = true;
    } catch {
      // Ignore audio initialization failures in restricted environments.
    }
  }

  isSoundEnabled() {
    return Boolean(this._saveManager?.getSettings().sound);
  }

  isMusicEnabled() {
    return Boolean(this._saveManager?.getSettings().music);
  }

  getSoundVolume() {
    return clampVolume(this._saveManager?.getSettings().soundVolume, AUDIO_DEULTS.soundVolume);
  }

  getMusicVolume() {
    return clampVolume(this._saveManager?.getSettings().musicVolume, AUDIO_DEULTS.musicVolume);
  }

  setSoundVolume(volume) {
    const next = clampVolume(volume, AUDIO_DEULTS.soundVolume);
    this._saveManager?.updateSettings({ soundVolume: next });
    this._applyBusGains();
    return next;
  }

  setMusicVolume(volume) {
    const next = clampVolume(volume, AUDIO_DEULTS.musicVolume);
    this._saveManager?.updateSettings({ musicVolume: next });
    this._applyBusGains();
    return next;
  }

  setMusicDucked(ducked) {
    const next = Boolean(ducked);
    if (this._musicDucked === next) return;
    this._musicDucked = next;
    this._applyBusGains();
  }

  _applyBusGains(immediate = false) {
    if (!this._ctx || !this._sfxGain || !this._musicGain) return;
    const now = this._ctx.currentTime;
    const targetSfx = this.isSoundEnabled() ? this.getSoundVolume() : 0;
    const duck = this._musicDucked ? AUDIO_DEULTS.musicDuckFactor : 1;
    const targetMusic = this.isMusicEnabled() ? this.getMusicVolume() * duck : 0;

    if (immediate) {
      this._sfxGain.gain.setValueAtTime(targetSfx, now);
      this._musicGain.gain.setValueAtTime(targetMusic, now);
    } else {
      this._sfxGain.gain.setTargetAtTime(targetSfx, now, 0.03);
      this._musicGain.gain.setTargetAtTime(targetMusic, now, 0.08);
    }
  }

  /**
   * Low-level voice generator routed strictly to the SFX or Music bus.
   */
  playTone(
    frequency,
    durationSec = 0.14,
    volume = 0.08,
    type = 'sine',
    delaySec = 0,
    ignoreSoundFlag = false,
    endFrequency = null
  ) {
    const isMusic = Boolean(ignoreSoundFlag);
    if (!isMusic && (!this.isSoundEnabled() || this.getSoundVolume() <= 0)) return;
    if (isMusic && (!this.isMusicEnabled() || this.getMusicVolume() <= 0)) return;

    this.unlock();
    if (!this._ctx || this._ctx.state !== 'running') return;

    const bus = isMusic ? this._musicGain : this._sfxGain;
    if (!bus) return;

    const now = this._ctx.currentTime + delaySec;
    const osc = this._ctx.createOscillator();
    const gain = this._ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, frequency), now);
    if (typeof endFrequency === 'number' && endFrequency > 0) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), now + durationSec);
    }

    const attack = isMusic ? Math.min(0.14, durationSec * 0.22) : Math.min(0.018, durationSec * 0.2);
    const safeVol = Math.max(AUDIO_DEULTS.minGain, volume);
    gain.gain.setValueAtTime(AUDIO_DEULTS.minGain, now);
    gain.gain.exponentialRampToValueAtTime(safeVol, now + attack);
    gain.gain.exponentialRampToValueAtTime(AUDIO_DEULTS.minGain, now + durationSec);

    osc.connect(gain);
    gain.connect(bus);
    osc.start(now);
    osc.stop(now + durationSec + 0.04);
  }

  /**
   * Starts the serene main-menu Sanctuary Dawn ambient loop.
   */
  startMenuMusic() {
    this._startMusicKey('menu');
  }

  /**
   * Starts a gentle, world-specific ambient music loop with warm pad chords
   * and an arpeggiated crystalline melody matching the kingdom's mood.
   */
  startWorldMusic(worldKey) {
    const world = WORLDS.find((w) => w.key === worldKey) ?? WORLDS[0];
    this._startMusicKey(world.key);
  }

  _startMusicKey(musicKey) {
    if (!this.isMusicEnabled()) {
      this.stopMusic();
      this._currentMusicKey = musicKey;
      return;
    }
    if (this._currentMusicKey === musicKey && this._musicTimer !== null) {
      this._applyBusGains();
      return;
    }

    this.stopMusic();
    this._currentMusicKey = musicKey;
    this._musicStep = 0;
    this._applyBusGains();

    const isMenu = musicKey === 'menu';
    const world = isMenu ? null : WORLDS.find((w) => w.key === musicKey) ?? WORLDS[0];
    const profile = isMenu ? MUSIC_PATTERNS.menu : world.musicProfile;
    const arpeggio = isMenu ? MUSIC_PATTERNS.menu.arpeggio : MUSIC_PATTERNS.gameplayArpeggio;

    const playStep = () => {
      if (!this.isMusicEnabled()) {
        this.stopMusic();
        return;
      }
      const scale = profile.scale;
      const step = this._musicStep;
      const idx = arpeggio[step % arpeggio.length] % scale.length;
      const rootFreq = scale[idx];
      const beatSec = profile.tempoMs / 1000;

      // Primary crystalline arpeggio note
      this.playTone(rootFreq, beatSec * 1.38, profile.volume, profile.wave, 0, true);

      // Soft fifth shimmer on alternating phrases for depth
      if (step % 4 === 2) {
        this.playTone(
          rootFreq * 1.5,
          beatSec * 1.65,
          profile.volume * 0.36,
          'sine',
          0.12,
          true
        );
      }

      // Warm sustained harmonic pad chord every 4 steps
      if (step % 4 === 0) {
        const padRoot = scale[0] * 0.5;
        const padThird = scale[2] * 0.5;
        const padFifth = scale[3] * 0.5;
        const padDur = beatSec * 4.1;
        this.playTone(padRoot, padDur, profile.volume * 0.5, 'sine', 0.04, true);
        this.playTone(padThird, padDur, profile.volume * 0.3, 'sine', 0.08, true);
        this.playTone(padFifth, padDur, profile.volume * 0.25, 'sine', 0.12, true);
      }

      this._musicStep += 1;
    };

    if (typeof window !== 'undefined') {
      playStep();
      this._musicTimer = window.setInterval(playStep, profile.tempoMs);
    }
  }

  stopMusic() {
    if (this._musicTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this._musicTimer);
      this._musicTimer = null;
    }
  }

  syncMusicSetting() {
    this._applyBusGains();
    if (!this.isMusicEnabled()) {
      this.stopMusic();
    } else if (this._currentMusicKey) {
      this._startMusicKey(this._currentMusicKey);
    }
  }

  // ---- UI & Navigation Sounds ----

  playUiTap() {
    const jitter = computePitchJitter(Math.random(), 0.04);
    this.playTone(587.33 * jitter, 0.08, 0.06, 'triangle');
    this.playTone(880.0 * jitter, 0.065, 0.025, 'sine', 0.015);
  }

  playUiTab() {
    const jitter = computePitchJitter(Math.random(), 0.03);
    this.playTone(739.99 * jitter, 0.065, 0.045, 'sine');
  }

  playTransition() {
    this.playTone(392.0, 0.22, 0.055, 'sine', 0);
    this.playTone(523.25, 0.24, 0.052, 'sine', 0.055);
    this.playTone(659.25, 0.29, 0.045, 'triangle', 0.11);
  }

  playRewardChime() {
    const notes = [659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      this.playTone(f, 0.22, 0.06, 'triangle', i * 0.055);
    });
  }

  // ---- Gameplay Crystal & Board Sounds ----

  playCrystalChime(index = 0) {
    const freq = CRYSTAL_CHIME_SCALE[Math.abs(index) % CRYSTAL_CHIME_SCALE.length];
    this.playTone(freq, 0.18, 0.07, 'sine');
    this.playTone(freq * 1.5, 0.14, 0.028, 'triangle', 0.02);
  }

  playSelect() {
    const jitter = computePitchJitter(Math.random(), 0.06);
    this.playTone(698.46 * jitter, 0.085, 0.058, 'triangle');
    this.playTone(1046.5 * jitter, 0.075, 0.025, 'sine', 0.012);
  }

  playSwap() {
    const jitter = computePitchJitter(Math.random(), 0.04);
    this.playTone(415.3 * jitter, 0.075, 0.048, 'sine', 0, false, 523.25 * jitter);
    this.playTone(554.37 * jitter, 0.09, 0.042, 'triangle', 0.04, false, 659.25 * jitter);
  }

  playInvalidSwap() {
    this.playTone(220.0, 0.11, 0.06, 'triangle', 0, false, 165.0);
    this.playTone(174.61, 0.14, 0.052, 'sine', 0.065, false, 140.0);
  }

  playMatchChime(matchCount = 3) {
    const chord = getCascadeChord(matchCount, 1);
    for (const note of chord.notes) {
      this.playTone(note.freq, note.duration, note.volume, note.wave, note.delay);
    }
  }

  playCascadeMatch(matchCount = 3, cascadeLevel = 1) {
    const chord = getCascadeChord(matchCount, cascadeLevel);
    for (const note of chord.notes) {
      this.playTone(note.freq, note.duration, note.volume, note.wave, note.delay);
    }
  }

  playSpecialPiece(type = 'hammer') {
    const notes = getSpecialSoundSpec(type);
    for (const note of notes) {
      this.playTone(
        note.freq,
        note.duration,
        note.volume,
        note.wave,
        note.delay,
        false,
        note.endFreq ?? null
      );
    }
  }

  playObjectiveComplete() {
    this.playTone(587.33, 0.19, 0.068, 'sine', 0);
    this.playTone(880.0, 0.24, 0.072, 'triangle', 0.065);
    this.playTone(1174.66, 0.34, 0.055, 'sine', 0.13);
  }

  playShuffle() {
    this.playTone(392.0, 0.11, 0.048, 'triangle', 0);
    this.playTone(493.88, 0.11, 0.048, 'triangle', 0.055);
    this.playTone(587.33, 0.13, 0.05, 'sine', 0.11);
    this.playTone(783.99, 0.16, 0.036, 'sine', 0.16);
  }

  // ---- Progression, Restoration, Victory & Defeat ----

  playWorldRestore() {
    const notes = [392.0, 493.88, 587.33, 783.99, 987.77];
    notes.forEach((f, i) => {
      this.playTone(f, 0.42, 0.06, 'sine', i * 0.08);
    });
  }

  playWorldUnlock() {
    const notes = [523.25, 659.25, 783.99, 987.77, 1046.5];
    notes.forEach((f, i) => {
      this.playTone(f, 0.36, 0.068, 'triangle', i * 0.085);
    });
    this.playTone(523.25, 0.72, 0.045, 'sine', 0.34);
  }

  playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      this.playTone(freq, 0.34, 0.072, 'triangle', i * 0.09);
    });
    // Warm radiant final chord sustain
    this.playTone(523.25, 0.75, 0.042, 'sine', 0.36);
    this.playTone(659.25, 0.75, 0.038, 'sine', 0.36);
    this.playTone(783.99, 0.75, 0.035, 'sine', 0.36);
  }

  playDefeat() {
    this.playTone(392.0, 0.28, 0.058, 'triangle', 0, false, 369.99);
    this.playTone(329.63, 0.32, 0.052, 'sine', 0.14);
    this.playTone(261.63, 0.44, 0.048, 'sine', 0.29);
  }
}
