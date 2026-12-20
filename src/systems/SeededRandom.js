/**
 * Crystal Frontier — Seeded Pseudo-Random Number Generator
 * Uses Mulberry32 so board generation is random during normal play
 * and fully reproducible when given an explicit seed in tests.
 */

export function generateRandomSeed() {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    const buf = new Uint32Array(1);
    globalThis.crypto.getRandomValues(buf);
    return buf[0];
  }
  return (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
}

export class SeededRandom {
  constructor(seed = generateRandomSeed()) {
    this._seed = (Number(seed) >>> 0) || 1;
    this._state = this._seed;
  }

  get seed() {
    return this._seed;
  }

  next() {
    let t = (this._state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  nextInt(maxExclusive) {
    if (maxExclusive <= 0) return 0;
    return Math.floor(this.next() * maxExclusive);
  }

  pick(items) {
    if (!Array.isArray(items) || items.length === 0) {
      throw new Error('Cannot pick from an empty array.');
    }
    return items[this.nextInt(items.length)];
  }

  shuffle(items) {
    for (let i = items.length - 1; i > 0; i -= 1) {
      const j = this.nextInt(i + 1);
      const tmp = items[i];
      items[i] = items[j];
      items[j] = tmp;
    }
    return items;
  }
}
