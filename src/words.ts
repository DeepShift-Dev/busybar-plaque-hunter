// What the app says when two minutes are done: kind words only, never anything about a day without a sticker.
// Every line fits the end card's 54 px beside the sticker (tests/words.test.ts measures them).

export const PRAISE: readonly string[] = [
  "Sparkly clean!",
  "Shiny teeth!",
  "Great brushing!",
  "Super job!",
  "What a smile!",
  "Squeaky clean!",
  "Well done!",
  "Bright smile!",
];

/**
 * A small random number generator, seeded from the clock: the bar's Math.random starts from the same seed at every
 * launch, so the first praise would always be the same one. (mulberry32)
 */
export function createRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Picks praise at random, never the same line twice in a row. */
export function createPraise(random: () => number): () => string {
  let last = -1;
  return () => {
    let i = Math.floor(random() * PRAISE.length);
    if (i === last) i = (i + 1) % PRAISE.length;
    last = i;
    return PRAISE[i];
  };
}
