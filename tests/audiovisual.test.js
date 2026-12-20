import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AUDIO_DEFAULTS,
  MUSIC_PATTERNS,
  clampVolume,
  computePitchJitter,
  detectNewlyCompletedObjectives,
  getCascadeChord,
  getSpecialSoundSpec,
} from '../src/audio/audioProfiles.js';
import { AudioManager } from '../src/audio/AudioManager.js';
import { SaveManager } from '../src/systems/SaveManager.js';
import { WORLDS } from '../src/data/worlds.js';

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
}

test('clampVolume clamps out-of-range values and falls back cleanly', () => {
  assert.equal(clampVolume(-0.4, 0.5), 0);
  assert.equal(clampVolume(1.9, 0.5), 1);
  assert.equal(clampVolume(0.456, 0.5), 0.46);
  assert.equal(clampVolume(NaN, 0.65), 0.65);
  assert.equal(clampVolume('loud', 0.85), 0.85);
});

test('computePitchJitter stays bounded around 1.0', () => {
  assert.equal(computePitchJitter(0, 0.06), 0.94);
  assert.equal(computePitchJitter(0.5, 0.06), 1);
  assert.equal(computePitchJitter(1, 0.06), 1.06);
  assert.equal(computePitchJitter(5, 0.06), 1.06);
});

test('getCascadeChord climbs smoothly and caps shift at one octave', () => {
  const c1 = getCascadeChord(3, 1);
  const c2 = getCascadeChord(3, 2);
  const c9 = getCascadeChord(5, 9);

  assert.equal(c1.semitoneShift, 0);
  assert.ok(c2.root > c1.root);
  assert.equal(c9.semitoneShift, 12);
  assert.ok(c9.notes.length >= 4);
});

test('getSpecialSoundSpec returns distinct specs for hammer, pulse, and swap', () => {
  const hammer = getSpecialSoundSpec('hammer');
  const pulse = getSpecialSoundSpec('pulse');
  const swap = getSpecialSoundSpec('swap');

  assert.ok(hammer.length >= 2);
  assert.ok(pulse.length >= 3);
  assert.ok(swap.length >= 2);
  assert.notEqual(hammer[0].freq, pulse[0].freq);
  assert.notEqual(pulse[0].freq, swap[0].freq);
});

test('detectNewlyCompletedObjectives triggers strictly once per objective ID', () => {
  const announced = new Set();
  const frame1 = [
    { id: 'obj_a', label: 'Ruby', completed: true },
    { id: 'obj_b', label: 'Blight', completed: false },
  ];
  const first = detectNewlyCompletedObjectives(frame1, announced);
  assert.equal(first.length, 1);
  assert.equal(first[0].id, 'obj_a');

  // Calling again with same state emits nothing
  assert.equal(detectNewlyCompletedObjectives(frame1, announced).length, 0);

  const frame2 = [
    { id: 'obj_a', label: 'Ruby', completed: true },
    { id: 'obj_b', label: 'Blight', completed: true },
  ];
  const second = detectNewlyCompletedObjectives(frame2, announced);
  assert.equal(second.length, 1);
  assert.equal(second[0].id, 'obj_b');
});

test('SaveManager persists independent sound/music flags and volume levels', () => {
  const storage = createMemoryStorage();
  const save1 = new SaveManager(storage);

  assert.equal(save1.getSettings().sound, true);
  assert.equal(save1.getSettings().music, true);
  assert.equal(save1.getSettings().soundVolume, AUDIO_DEFAULTS.soundVolume);
  assert.equal(save1.getSettings().musicVolume, AUDIO_DEFAULTS.musicVolume);

  save1.updateSettings({ sound: false, music: true, soundVolume: 0.25, musicVolume: 0.9 });

  // Reload from storage and verify independent values survived sanitization
  const save2 = new SaveManager(storage);
  assert.equal(save2.getSettings().sound, false);
  assert.equal(save2.getSettings().music, true);
  assert.equal(save2.getSettings().soundVolume, 0.25);
  assert.equal(save2.getSettings().musicVolume, 0.9);
});

test('AudioManager controls music & sound independently and exposes all required cues', () => {
  const storage = createMemoryStorage();
  const save = new SaveManager(storage);
  const audio = new AudioManager(save);

  save.updateSettings({ sound: false, music: true });
  assert.equal(audio.isSoundEnabled(), false);
  assert.equal(audio.isMusicEnabled(), true);

  assert.equal(audio.setSoundVolume(0.4), 0.4);
  assert.equal(audio.setMusicVolume(0.7), 0.7);
  assert.equal(audio.getSoundVolume(), 0.4);
  assert.equal(audio.getMusicVolume(), 0.7);

  // Ducking updates safely without throwing in Node
  audio.setMusicDucked(true);
  assert.equal(audio._musicDucked, true);
  audio.setMusicDucked(false);
  assert.equal(audio._musicDucked, false);

  // Every required audio cue runs safely when AudioContext is unavailable
  assert.doesNotThrow(() => {
    audio.bindLifecycle();
    audio.startMenuMusic();
    audio.startWorldMusic(WORLDS[0].key);
    audio.playSelect();
    audio.playSwap();
    audio.playInvalidSwap();
    audio.playMatchChime(4);
    audio.playSpecialPiece('pulse');
    audio.playCascadeMatch(5, 3);
    audio.playObjectiveComplete();
    audio.playWorldRestore();
    audio.playWorldUnlock();
    audio.playVictory();
    audio.playDefeat();
    audio.playUiTap();
    audio.playUiTab();
    audio.playRewardChime();
    audio.playTransition();
    audio.stopMusic();
    audio.destroy();
  });

  // Menu pattern and all 5 worlds define valid non-empty scales
  assert.ok(MUSIC_PATTERNS.menu.scale.length >= 5);
  for (const world of WORLDS) {
    assert.ok(world.musicProfile.scale.length >= 5);
    assert.ok(world.musicProfile.tempoMs >= 500);
  }
});
