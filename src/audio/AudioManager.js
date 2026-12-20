/**
 * Kola Nut Crush — AudioManager (Web Audio Afrobeats Synthesizer & Dual-Bus Mixer)
 * 100% original synthesized kalimba melodies, talking-drum basslines, shekere shaker
 * pulses, and warm tactile UI cues. Strictly separates Music and Sound Effects
 * buses with independent mute flags, volume sliders, pause ducking, visibility
 * pausing, and user-gesture unlocking. Zero external audio files or licensing risk.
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
  getWorldGroove,
} from './audioProfiles.js';

export class AudioManager {
  constructor(saveManager) {
    this._saveManager = saveManager;
    this._ctx = null;
    this._sfxGain = null;
    this._musicGain = null;
    this._noiseBuffer = null;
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
      if (this._ctx && this._ctx.state === 'running') {
        window.removeEventListener('pointerdown', this._onGesture, true);
        window.removeEventListener('keydown', this._onGesture, true);
        window.removeEventListener('touchstart', this._onGesture, true);
      }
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
    this._noiseBuffer = null;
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
    return clampVolume(this._saveManager?.getSettings().soundVolume, AUDIO_DEFAULTS.soundVolume);
  }

  getMusicVolume() {
    return clampVolume(this._saveManager?.getSettings().musicVolume, AUDIO_DEFAULTS.musicVolume);
  }

  setSoundVolume(volume) {
    const next = clampVolume(volume, AUDIO_DEFAULTS.soundVolume);
    this._saveManager?.updateSettings({ soundVolume: next });
    this._applyBusGains();
    return next;
  }

  setMusicVolume(volume) {
    const next = clampVolume(volume, AUDIO_DEFAULTS.musicVolume);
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
    const duck = this._musicDucked ? AUDIO_DEFAULTS.musicDuckFactor : 1;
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

    if (!this._unlocked) return;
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

    const attack = isMusic ? Math.min(0.06, durationSec * 0.18) : Math.min(0.015, durationSec * 0.18);
    const safeVol = Math.max(AUDIO_DEFAULTS.minGain, volume);
    gain.gain.setValueAtTime(AUDIO_DEFAULTS.minGain, now);
    gain.gain.exponentialRampToValueAtTime(safeVol, now + attack);
    gain.gain.exponentialRampToValueAtTime(AUDIO_DEFAULTS.minGain, now + durationSec);

    osc.connect(gain);
    gain.connect(bus);
    osc.onended = () => {
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {
        // Ignore nodes already detached during context teardown.
      }
    };
    osc.start(now);
    osc.stop(now + durationSec + 0.04);
  }

  /**
   * Warm pitch-bent talking drum (gangan) pulse.
   */
  _playTalkingDrum(startFreq = 115, endFreq = 165, durationSec = 0.16, volume = 0.032, delaySec = 0, isMusic = true) {
    this.playTone(startFreq, durationSec, volume, 'triangle', delaySec, isMusic, endFreq);
    this.playTone(startFreq * 0.5, durationSec * 0.9, volume * 0.65, 'sine', delaySec, isMusic, endFreq * 0.55);
  }

  /**
   * Soft high-passed shekere shaker accent using a single cached noise buffer.
   */
  _playShekere(durationSec = 0.045, volume = 0.018, delaySec = 0, isMusic = true) {
    if (!isMusic && (!this.isSoundEnabled() || this.getSoundVolume() <= 0)) return;
    if (isMusic && (!this.isMusicEnabled() || this.getMusicVolume() <= 0)) return;
    if (!this._unlocked || !this._ctx || this._ctx.state !== 'running') return;

    const bus = isMusic ? this._musicGain : this._sfxGain;
    if (!bus) return;

    try {
      if (!this._noiseBuffer && typeof this._ctx.createBuffer === 'function') {
        const len = Math.max(1, Math.floor(this._ctx.sampleRate * 0.08));
        const buf = this._ctx.createBuffer(1, len, this._ctx.sampleRate);
        const ch = buf.getChannelData(0);
        for (let i = 0; i < len; i += 1) {
          ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
        }
        this._noiseBuffer = buf;
      }
      if (!this._noiseBuffer) return;

      const now = this._ctx.currentTime + delaySec;
      const src = this._ctx.createBufferSource();
      src.buffer = this._noiseBuffer;

      const filter = this._ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(5400, now);
      filter.Q.setValueAtTime(2.2, now);

      const gain = this._ctx.createGain();
      const safeVol = Math.max(AUDIO_DEFAULTS.minGain, volume);
      gain.gain.setValueAtTime(AUDIO_DEFAULTS.minGain, now);
      gain.gain.exponentialRampToValueAtTime(safeVol, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(AUDIO_DEFAULTS.minGain, now + durationSec);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(bus);
      src.onended = () => {
        try {
          src.disconnect();
          filter.disconnect();
          gain.disconnect();
        } catch {
          // Ignore detached nodes.
        }
      };
      src.start(now);
      src.stop(now + durationSec + 0.02);
    } catch {
      // Optional noise texture falls back silently in restricted environments.
    }
  }

  /**
   * Starts the warm Lagos Market Sunset Afrobeats loop.
   */
  startMenuMusic() {
    this._startMusicKey('menu');
  }

  /**
   * Starts an original upbeat world-specific Nigerian groove with kalimba
   * melodies, talking-drum syncopation, and light shekere shimmer.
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
    const groove = isMenu ? MUSIC_PATTERNS.menu : getWorldGroove(world.key);
    const arpeggio = groove.arpeggio ?? MUSIC_PATTERNS.gameplayArpeggio;
    const drumSteps = groove.drumSteps ?? [0, 3, 4, 6];
    const shakerSteps = groove.shakerSteps ?? [1, 3, 5, 7];
    const [drumLow, drumHigh] = groove.drumPitch ?? [115, 168];

    const playStep = () => {
      if (!this.isMusicEnabled()) {
        this.stopMusic();
        return;
      }
      if (!this._unlocked || !this._ctx || this._ctx.state !== 'running') return;

      const scale = profile.scale;
      const step = this._musicStep;
      const barStep = step % 8;
      const idx = arpeggio[step % arpeggio.length] % scale.length;
      const rootFreq = scale[idx];
      const beatSec = profile.tempoMs / 1000;

      // Primary kalimba / highlife pluck
      this.playTone(rootFreq, beatSec * 0.92, profile.volume, profile.wave, 0, true);

      // Syncopated talking-drum pulse (Afrobeats 3-2 feel)
      if (drumSteps.includes(barStep)) {
        const up = barStep === 3 || barStep === 6;
        this._playTalkingDrum(
          up ? drumLow : drumHigh,
          up ? drumHigh : drumLow,
          Math.min(0.22, beatSec * 0.42),
          profile.volume * 1.18,
          0,
          true
        );
      }

      // Soft shekere off-beat shimmer
      if (shakerSteps.includes(barStep)) {
        this._playShekere(0.048, profile.volume * 0.55, 0.02, true);
      }

      // Gentle highlife third/fifth harmonic sparkle on alternating phrases
      if (barStep === 2 || barStep === 6) {
        this.playTone(
          rootFreq * 1.25,
          beatSec * 0.85,
          profile.volume * 0.42,
          'sine',
          0.08,
          true
        );
      }

      // Warm sustained chord bed once per 8-step phrase
      if (barStep === 0) {
        const padRoot = scale[0] * 0.5;
        const padThird = scale[2] * 0.5;
        const padFifth = scale[3] * 0.5;
        const padDur = beatSec * 6.8;
        this.playTone(padRoot, padDur, profile.volume * 0.42, 'sine', 0.02, true);
        this.playTone(padThird, padDur, profile.volume * 0.25, 'sine', 0.05, true);
        this.playTone(padFifth, padDur, profile.volume * 0.22, 'sine', 0.08, true);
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
    this.playTone(587.33 * jitter, 0.075, 0.06, 'triangle');
    this.playTone(880.0 * jitter, 0.06, 0.025, 'sine', 0.015);
  }

  playUiTab() {
    const jitter = computePitchJitter(Math.random(), 0.03);
    this.playTone(739.99 * jitter, 0.065, 0.045, 'sine');
  }

  playTransition() {
    this._playTalkingDrum(130, 195, 0.14, 0.055, 0, false);
    this.playTone(523.25, 0.22, 0.052, 'sine', 0.045);
    this.playTone(659.25, 0.26, 0.046, 'triangle', 0.1);
  }

  playRewardChime() {
    const notes = [659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      this.playTone(f, 0.22, 0.06, 'triangle', i * 0.055);
    });
    this._playShekere(0.05, 0.022, 0.06, false);
  }

  // ---- Gameplay Feast Tile & Board Sounds ----

  playCrystalChime(index = 0) {
    const freq = CRYSTAL_CHIME_SCALE[Math.abs(index) % CRYSTAL_CHIME_SCALE.length];
    this.playTone(freq, 0.17, 0.068, 'triangle');
    this.playTone(freq * 1.5, 0.13, 0.026, 'sine', 0.02);
  }

  playSelect() {
    const jitter = computePitchJitter(Math.random(), 0.06);
    this.playTone(698.46 * jitter, 0.08, 0.058, 'triangle');
    this.playTone(1046.5 * jitter, 0.07, 0.025, 'sine', 0.012);
  }

  playSwap() {
    const jitter = computePitchJitter(Math.random(), 0.04);
    this.playTone(392.0 * jitter, 0.075, 0.05, 'sine', 0, false, 523.25 * jitter);
    this.playTone(523.25 * jitter, 0.085, 0.042, 'triangle', 0.038, false, 659.25 * jitter);
  }

  playInvalidSwap() {
    this._playTalkingDrum(195, 130, 0.14, 0.062, 0, false);
    this.playTone(174.61, 0.13, 0.045, 'sine', 0.06, false, 140.0);
  }

  playMatchChime(matchCount = 3) {
    const chord = getCascadeChord(matchCount, 1);
    for (const note of chord.notes) {
      this.playTone(note.freq, note.duration, note.volume, note.wave, note.delay);
    }
    this._playTalkingDrum(140, 192, 0.11, 0.046, 0, false);
    this._playShekere(0.042, 0.02, 0.015, false);
  }

  playCascadeMatch(matchCount = 3, cascadeLevel = 1) {
    const chord = getCascadeChord(matchCount, cascadeLevel);
    for (const note of chord.notes) {
      this.playTone(note.freq, note.duration, note.volume, note.wave, note.delay);
    }
    const pitchBoost = Math.min(1.45, 1 + (Math.max(1, cascadeLevel) - 1) * 0.09);
    this._playTalkingDrum(148 * pitchBoost, 212 * pitchBoost, 0.12, 0.052, 0, false);
    this._playShekere(0.046, 0.024, 0.02, false);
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
    if (type !== 'swap') {
      this._playShekere(0.06, 0.026, 0.025, false);
    }
  }

  playObjectiveComplete() {
    this._playTalkingDrum(150, 225, 0.14, 0.06, 0, false);
    this.playTone(587.33, 0.19, 0.068, 'sine', 0.03);
    this.playTone(880.0, 0.24, 0.072, 'triangle', 0.085);
    this.playTone(1174.66, 0.34, 0.055, 'sine', 0.15);
  }

  playShuffle() {
    this._playShekere(0.055, 0.03, 0, false);
    this.playTone(392.0, 0.11, 0.048, 'triangle', 0.02);
    this.playTone(493.88, 0.11, 0.048, 'triangle', 0.07);
    this.playTone(587.33, 0.13, 0.05, 'sine', 0.12);
    this.playTone(783.99, 0.16, 0.036, 'sine', 0.17);
  }

  // ---- Progression, Restoration, Victory & Defeat ----

  playWorldRestore() {
    this._playTalkingDrum(135, 210, 0.18, 0.065, 0, false);
    const notes = [392.0, 493.88, 587.33, 783.99, 987.77];
    notes.forEach((f, i) => {
      this.playTone(f, 0.4, 0.06, 'triangle', 0.04 + i * 0.08);
    });
  }

  playWorldUnlock() {
    this._playTalkingDrum(145, 225, 0.16, 0.068, 0, false);
    this._playShekere(0.06, 0.03, 0.04, false);
    const notes = [523.25, 659.25, 783.99, 987.77, 1046.5];
    notes.forEach((f, i) => {
      this.playTone(f, 0.34, 0.068, 'triangle', i * 0.085);
    });
    this.playTone(523.25, 0.72, 0.045, 'sine', 0.34);
  }

  playVictory() {
    // Festive Highlife victory riff + talking-drum celebration
    this._playTalkingDrum(138, 220, 0.16, 0.075, 0, false);
    this._playTalkingDrum(165, 246, 0.16, 0.065, 0.18, false);
    this._playShekere(0.065, 0.032, 0.08, false);
    this._playShekere(0.065, 0.028, 0.26, false);

    const notes = [523.25, 659.25, 783.99, 880.0, 1046.5];
    notes.forEach((freq, i) => {
      this.playTone(freq, 0.3, 0.072, 'triangle', i * 0.085);
    });
    this.playTone(523.25, 0.75, 0.042, 'sine', 0.42);
    this.playTone(659.25, 0.75, 0.038, 'sine', 0.42);
    this.playTone(783.99, 0.75, 0.035, 'sine', 0.42);
  }

  playDefeat() {
    // Gentle, encouraging warm drum exhale (never harsh)
    this._playTalkingDrum(210, 132, 0.22, 0.055, 0, false);
    this.playTone(392.0, 0.26, 0.052, 'triangle', 0.04, false, 369.99);
    this.playTone(329.63, 0.3, 0.048, 'sine', 0.18);
    this.playTone(261.63, 0.42, 0.044, 'sine', 0.32);
  }
}
