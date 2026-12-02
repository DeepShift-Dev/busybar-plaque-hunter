// The critters: which ones hide in a brushing, and each child's collection of the ones they chased out. Pure, so
// tests/critters.test.ts can try the rules.
//
// Every step of every part hides one critter: sixteen a brushing. The collection grows over the days: the first
// brushing brings three kinds, each brushing after it one new kind, until all the common ones are found; from the
// fourth brushing, now and then a rare one hides in the very last step. The critters go into the collection only when
// the two minutes end.
import { SPECIES } from "./pictures.ts";
import { PARTS, STEPS } from "./plan.ts";
import { NO_STREAK, type Streak, brushedOn } from "./inarow.ts";

/** One critter for each step of each part. */
export const SLOTS = PARTS * STEPS;
export const KINDS = SPECIES.length;
export const COMMON: readonly number[] = SPECIES.map((_, i) => i).filter((i) => !SPECIES[i].rare);
export const RARE: readonly number[] = SPECIES.map((_, i) => i).filter((i) => SPECIES[i].rare);
/** The common kinds every child starts with: the first brushing also brings the next one, so three. */
const STARTERS = 2;
/** How many brushings a child finishes before a rare one can hide. */
export const RARE_AFTER = 3;
/** How often a rare one hides, once it can. */
export const RARE_CHANCE = 0.25;

/**
 * A child's collection: how many of each kind they have chased out, how many brushings they finished (their hunter
 * rank, rank.ts) and their days in a row (inarow.ts).
 */
export interface Collection {
  readonly counts: readonly number[];
  readonly brushings: number;
  readonly streak: Streak;
}

/** Each child's collection, by their place in the list of names. */
export type Collections = Record<string, Collection>;

export function emptyCollection(): Collection {
  return { counts: SPECIES.map(() => 0), brushings: 0, streak: NO_STREAK };
}

export function collectionOf(all: Collections, child: number): Collection {
  return all[String(child)] ?? emptyCollection();
}

/** How many kinds a collection has found. */
export function foundKinds(collection: Collection): number {
  let n = 0;
  for (const count of collection.counts) if (count > 0) n += 1;
  return n;
}

/** Collections read back from storage, checked: anything that does not make sense is left out. */
export function checkCollections(value: unknown): Collections {
  const out: Collections = {};
  if (value === null || typeof value !== "object") return out;
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (!/^[0-9]$/.test(key) || entry === null || typeof entry !== "object") continue;
    const { counts, brushings, streak } = entry as Record<string, unknown>;
    if (!Array.isArray(counts) || !Number.isInteger(brushings) || (brushings as number) < 0) continue;
    // A collection saved before there were more kinds is filled out with noughts.
    const clean: number[] = [];
    for (let i = 0; i < KINDS; i += 1) {
      const n = counts[i];
      clean.push(Number.isInteger(n) && (n as number) > 0 ? (n as number) : 0);
    }
    out[key] = { counts: clean, brushings: brushings as number, streak: checkStreak(streak) };
  }
  return out;
}

/** A saved streak, checked; one saved before there were streaks, or one that makes no sense, is none. */
function checkStreak(value: unknown): Streak {
  if (value === null || typeof value !== "object") return NO_STREAK;
  const { days, last } = value as Record<string, unknown>;
  if (!Number.isInteger(days) || !Number.isInteger(last) || (days as number) < 1) return NO_STREAK;
  return { days: days as number, last: last as number };
}

/** Whether a list of critters is a brushing's: SLOTS kinds, each one there is. */
export function isHunt(value: unknown): value is number[] {
  if (!Array.isArray(value) || value.length !== SLOTS) return false;
  for (const n of value) if (!Number.isInteger(n) || n < 0 || n >= KINDS) return false;
  return true;
}

/**
 * The critters hiding in a brushing for this collection, one for each slot (part * STEPS + step): kinds already
 * found (or the starters), one new kind somewhere after the first part while any is left, and now and then a rare
 * one in the last slot. `random` gives numbers from 0 to 1.
 */
export function planHunt(collection: Collection, random: () => number): number[] {
  const pool: number[] = [];
  for (const kind of COMMON) if (collection.counts[kind] > 0) pool.push(kind);
  for (const kind of COMMON.slice(0, STARTERS)) if (pool.indexOf(kind) < 0) pool.push(kind);
  let newcomer = -1;
  for (const kind of COMMON) {
    if (collection.counts[kind] === 0 && pool.indexOf(kind) < 0) {
      newcomer = kind;
      break;
    }
  }
  const out: number[] = [];
  for (let slot = 0; slot < SLOTS; slot += 1) {
    let kind = pool[Math.floor(random() * pool.length)];
    // Never the same kind twice in a row, when there is a choice.
    if (pool.length > 1 && slot > 0 && kind === out[slot - 1]) kind = pool[(pool.indexOf(kind) + 1) % pool.length];
    out.push(kind);
  }
  if (newcomer >= 0) {
    // After the first part, and never in the last slot, which is the rare one's.
    out[STEPS + Math.floor(random() * (SLOTS - STEPS - 1))] = newcomer;
  }
  if (collection.brushings >= RARE_AFTER && random() < RARE_CHANCE) {
    const missing = RARE.filter((kind) => collection.counts[kind] === 0);
    const choice = missing.length > 0 ? missing : RARE;
    out[SLOTS - 1] = choice[Math.floor(random() * choice.length)];
  }
  return out;
}

/** A brushing finished on `day` added to a collection: one more of each critter chased, one more brushing, the day. */
export function addHunt(collection: Collection, hunt: readonly number[], day: number): Collection {
  const counts = collection.counts.slice();
  for (const kind of hunt) counts[kind] += 1;
  return { counts, brushings: collection.brushings + 1, streak: brushedOn(collection.streak, day) };
}

/** What the end card shows: a rare critter chased, else the newest kind found, else nothing special. */
export interface Catch {
  readonly kind: number;
  readonly rare: boolean;
}

export function bestCatch(before: Collection, hunt: readonly number[]): Catch | null {
  for (const kind of hunt) if (SPECIES[kind].rare) return { kind, rare: true };
  let newest = -1;
  for (const kind of hunt) if (before.counts[kind] === 0 && kind > newest) newest = kind;
  return newest >= 0 ? { kind: newest, rare: false } : null;
}

/** The Germ Log's pages: the summary first, then one for each kind. */
export const PAGES = KINDS + 1;
