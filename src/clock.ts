// The BUSY Bar's clock, as the app needs it: how far it is ahead of the app's own, and its time zone.
//
// Two clocks: a countdown element is counted by the bar on its own clock, while the app's timers, and with them its
// chimes, run on the clock behind Date.now(). They normally agree, but nothing makes them: when they do not, the time
// on the display changes its numbers before or after the chimes. So the app measures the difference once, at the
// start, and makes every change of part fall on a whole second of the bar's clock (`onTheSecond`).
//
// The bar tells its time in whole seconds, so the app asks again and again until the second changes: at that moment
// the bar's clock stands at a whole second, known to about the time between two answers. The same answer carries the
// bar's time zone offset, which the app's own Date may not follow through a change of summer time.
import { createTimer } from "./timer.ts";

export interface BarClock {
  /** The bar's clock minus the app's, in ms. */
  readonly skew: number;
  /** The bar's time zone offset in minutes, as getTimezoneOffset gives it (480 for UTC-8). */
  readonly offset: number;
}

const ASK_EVERY_MS = 100;
/** A second has changed by then, with room to spare; the measuring gives up after this many answers. */
const MOST_ANSWERS = 16;

/** The offset a time stamp ends with ("-08:00" is 480, "+05:30" is -330); null when it carries none. */
export function offsetFromStamp(stamp: string): number | null {
  const match = /([+-])(\d\d):?(\d\d)$/.exec(stamp);
  if (match === null) return stamp.endsWith("Z") ? 0 : null;
  const minutes = Number(match[2]) * 60 + Number(match[3]);
  return match[1] === "-" ? minutes : -minutes;
}

/** The app clock's moment `skew` maps to the latest whole second of the bar's clock at or before `at`. */
export function onTheSecond(at: number, skew: number): number {
  return Math.floor((at + skew) / 1000) * 1000 - skew;
}

const wait = (ms: number): Promise<void> => new Promise((done) => createTimer().start(ms, done));

function wholeSeconds(stamp: string): number | null {
  const at = Date.parse(stamp);
  return Number.isFinite(at) ? Math.round(at / 1000) : null;
}

/** The app's guess before the bar has answered, or when it cannot: the same clock, the app's own zone. */
export function guessClock(): BarClock {
  return { skew: 0, offset: new Date().getTimezoneOffset() };
}

/**
 * Measures the bar's clock with `barTime`, which asks the bar for its time stamp; falls back to the guess for whatever
 * it cannot find out. It asks no more once `stopped()` (the app has been left).
 */
export async function measureClock(barTime: () => Promise<string | null>, stopped: () => boolean = () => false): Promise<BarClock> {
  const guess = guessClock();
  const first = await barTime();
  if (first === null) return guess;
  const offset = offsetFromStamp(first) ?? guess.offset;
  let last = wholeSeconds(first);
  let before = Date.now();
  for (let i = 0; i < MOST_ANSWERS && last !== null; i += 1) {
    await wait(ASK_EVERY_MS);
    // Left while measuring: no more requests once the app has stopped.
    if (stopped()) break;
    const stamp = await barTime();
    const after = Date.now();
    const now = stamp === null ? null : wholeSeconds(stamp);
    if (now === null) break;
    if (now !== last) {
      // The second changed between the last two answers: take the middle of them for that moment.
      return { skew: now * 1000 - (before + after) / 2, offset };
    }
    last = now;
    before = after;
  }
  return { skew: 0, offset };
}
