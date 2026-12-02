// Hunter ranks: a title each child earns by finishing brushings, from Rookie to Legend. The start screen shows it as
// the colour of the tooth's headband, and the end card says "Rank up!" when a brushing earns the next one. Pure, so
// tests/rank.test.ts can check it.

export interface Rank {
  readonly name: string;
  /** Brushings finished from which the rank is earned. */
  readonly from: number;
  /** The headband's colour at this rank, and the rank's name on the displays. */
  readonly color: string;
}

/**
 * About two brushings a day: Scout on the second day, Ranger in the first week, Captain after two weeks, Legend after
 * four, about when the last critters are found.
 */
export const RANKS: readonly Rank[] = [
  { name: "Rookie", from: 0, color: "#FF5040FF" },
  { name: "Scout", from: 4, color: "#50D860FF" },
  { name: "Ranger", from: 12, color: "#40B0FFFF" },
  { name: "Captain", from: 28, color: "#C080FFFF" },
  { name: "Legend", from: 56, color: "#FFD030FF" },
];

/** The rank a child has after this many brushings: its place in RANKS. */
export function rankOf(brushings: number): number {
  let rank = 0;
  for (let i = 0; i < RANKS.length; i += 1) if (brushings >= RANKS[i].from) rank = i;
  return rank;
}

/** The rank a brushing has just earned, or null when it earned none. */
export function rankedUp(before: number, after: number): number | null {
  const was = rankOf(before);
  const now = rankOf(after);
  return now > was ? now : null;
}
