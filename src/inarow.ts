// Days in a row: how many days running a child has finished at least one brushing. Kept with each child's critters
// (critters.ts). Days are numbers, days since 1970 on the bar's calendar (chart.ts's dayOf). Pure, tested in
// tests/inarow.test.ts.

export interface Streak {
  /** Days running, up to and including `last`. */
  readonly days: number;
  /** The last day a brushing was finished, or -1 for none. */
  readonly last: number;
}

export const NO_STREAK: Streak = { days: 0, last: -1 };

/** The streak after a brushing finished on `day`: a second brushing the same day changes nothing. */
export function brushedOn(streak: Streak, day: number): Streak {
  if (streak.last === day) return streak;
  if (streak.last === day - 1) return { days: streak.days + 1, last: day };
  return { days: 1, last: day };
}

/** The days running as of `today`: still whole until the end of the day after the last brushing, then gone. */
export function streakOn(streak: Streak, today: number): number {
  return streak.last === today || streak.last === today - 1 ? streak.days : 0;
}

/** Shown from two days running: one day is not a streak yet. */
export const STREAK_FROM = 2;

/** "3 days in a row". */
export function streakLine(days: number): string {
  return `${days} days in a row`;
}
