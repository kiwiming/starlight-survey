// A small seeded random source (mulberry32) so the sector, the starfield and
// every screenshot scene are reproducible from one seed number.

/** Make a deterministic random function from an integer seed. */
export function makeRandom(seed) {
  let state = seed >>> 0;
  return function random() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A float in [min, max). */
export function randomRange(random, min, max) {
  return min + random() * (max - min);
}

/** An integer in [min, max]. */
export function randomInt(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}

/** One element of `items`, chosen by `random`. */
export function randomPick(random, items) {
  return items[Math.floor(random() * items.length)];
}

/** A stable integer seed from a short string, for naming worlds. */
export function seedFromString(text) {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}
