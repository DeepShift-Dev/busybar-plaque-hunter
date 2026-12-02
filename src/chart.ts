// The sticker charts: a morning and a night sticker for every day, for every child. Pure, so the rules can be tested
// away from the bar (tests/chart.test.ts).
//
// A day is a number: days since 1 January 1970 on the bar's own calendar. A child is their place in the list of
// names (0 to 3). A day's stickers are kept as one small number per child: 1 for the morning sticker, 2 for the night.

export const MORNING = 1;
export const NIGHT = 2;
export type Half = typeof MORNING | typeof NIGHT;

/** Day to each child's stickers that day. */
export type Stickers = Record<string, number[]>;

export const MAX_CHILDREN = 4;

/**
 * How many days of stickers are kept: this week and the one before, so that changing the day the week starts on never
 * loses a sticker of the week shown.
 */
export const KEEP_DAYS = 14;

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;

/** From this hour the sticker earned is the night's... */
const NIGHT_FROM_HOUR = 15;
/** ...and until this hour after midnight it is still the night before's. */
const MORNING_FROM_HOUR = 4;

/** The day `at` falls on, on the calendar of a bar with this time zone offset (minutes, as getTimezoneOffset). */
export function dayOf(at: number, offset: number): number {
  return Math.floor((at - offset * 60_000) / DAY_MS);
}

/** The day of the week of a day: 0 for Sunday to 6 for Saturday. 1 January 1970 was a Thursday. */
export function weekdayOf(day: number): number {
  return (((day + 4) % 7) + 7) % 7;
}

/** The sticker brushing at `at` earns: which day's chart, and whether morning or night. */
export function halfAt(at: number, offset: number): { day: number; half: Half } {
  const day = dayOf(at, offset);
  const hour = Math.floor((at - offset * 60_000 - day * DAY_MS) / HOUR_MS);
  if (hour < MORNING_FROM_HOUR) return { day: day - 1, half: NIGHT };
  return { day, half: hour < NIGHT_FROM_HOUR ? MORNING : NIGHT };
}

/** The seven days of the week `day` is in, from the day it starts on (0 Sunday, 1 Monday). */
export function weekOf(day: number, weekStart: number): number[] {
  const first = day - ((weekdayOf(day) - weekStart + 7) % 7);
  return [0, 1, 2, 3, 4, 5, 6].map((i) => first + i);
}

/** A child's stickers on a day: MORNING, NIGHT, both added up, or 0. */
export function stickersOn(stickers: Stickers, child: number, day: number): number {
  return stickers[String(day)]?.[child] ?? 0;
}

export function has(stickers: Stickers, child: number, day: number, half: Half): boolean {
  return (stickersOn(stickers, child, day) & half) !== 0;
}

/** Puts a sticker on; false when it was there already. */
export function addSticker(stickers: Stickers, child: number, day: number, half: Half): boolean {
  if (has(stickers, child, day, half)) return false;
  const key = String(day);
  const row = stickers[key] ?? [];
  while (row.length <= child) row.push(0);
  row[child] |= half;
  stickers[key] = row;
  return true;
}

/** How many stickers a child has on the days given. */
export function count(stickers: Stickers, child: number, days: readonly number[]): number {
  let n = 0;
  for (const day of days) {
    const got = stickersOn(stickers, child, day);
    n += (got & MORNING ? 1 : 0) + (got & NIGHT ? 1 : 0);
  }
  return n;
}

/**
 * Who brushes next: from the child after `from`, the first without this half-day's sticker; `from` itself when every
 * child has it.
 */
export function nextChild(stickers: Stickers, children: number, from: number, day: number, half: Half): number {
  for (let step = 1; step <= children; step += 1) {
    const child = (from + step) % children;
    if (!has(stickers, child, day, half)) return child;
  }
  return from;
}

/** The first child without this half-day's sticker, or the first child. */
export function firstToBrush(stickers: Stickers, children: number, day: number, half: Half): number {
  return nextChild(stickers, children, children - 1, day, half);
}

/** Drops the days older than KEEP_DAYS before `today`; true when it dropped any. */
export function prune(stickers: Stickers, today: number): boolean {
  let dropped = false;
  for (const key of Object.keys(stickers)) {
    if (Number(key) <= today - KEEP_DAYS) {
      delete stickers[key];
      dropped = true;
    }
  }
  return dropped;
}

/** Stickers read back from storage, checked: anything that does not make sense is left out. */
export function checkStickers(value: unknown): Stickers {
  const out: Stickers = {};
  if (value === null || typeof value !== "object") return out;
  for (const [key, row] of Object.entries(value as Record<string, unknown>)) {
    if (!/^\d{1,6}$/.test(key) || !Array.isArray(row)) continue;
    const clean = row.slice(0, MAX_CHILDREN).map((n) => (Number.isInteger(n) ? (n as number) & (MORNING | NIGHT) : 0));
    if (clean.some((n) => n !== 0)) out[key] = clean;
  }
  return out;
}
