// What the app remembers between launches: the stickers of the last two weeks, each child's critter collection, which
// tips were shown, and a brushing left partway. Every write rewrites the bar's flash, so the app writes the stickers
// and the collections once per finished brushing, the run once per new part of the mouth, and once for each set of
// tips; a failed read or write is reported, never thrown.
import { type Stickers, checkStickers } from "./chart.ts";
import { type Collections, checkCollections } from "./critters.ts";
import { type SavedRun, checkSaved } from "./resume.ts";

/** The tips shown once each: the first launch's, and the wheel's when there are two or more children. */
export type Hint = "hint" | "hint_pick";

const STICKERS = "stickers";
const CRITTERS = "critters";
const RUN = "run";

export function loadStickers(report: (err: unknown) => void): Stickers {
  try {
    const text = localStorage.getItem(STICKERS);
    return text === null ? {} : checkStickers(JSON.parse(text));
  } catch (err) {
    report(err);
    return {};
  }
}

export function saveStickers(stickers: Stickers, report: (err: unknown) => void): void {
  try {
    localStorage.setItem(STICKERS, JSON.stringify(stickers));
  } catch (err) {
    report(err);
  }
}

export function loadCollections(report: (err: unknown) => void): Collections {
  try {
    const text = localStorage.getItem(CRITTERS);
    return text === null ? {} : checkCollections(JSON.parse(text));
  } catch (err) {
    report(err);
    return {};
  }
}

export function saveCollections(collections: Collections, report: (err: unknown) => void): void {
  try {
    localStorage.setItem(CRITTERS, JSON.stringify(collections));
  } catch (err) {
    report(err);
  }
}

/** Whether these tips were shown already. Should storage fail, they count as shown: better none than every time. */
export function hintSeen(hint: Hint, report: (err: unknown) => void): boolean {
  try {
    return localStorage.getItem(hint) !== null;
  } catch (err) {
    report(err);
    return true;
  }
}

export function markHintSeen(hint: Hint, report: (err: unknown) => void): void {
  try {
    localStorage.setItem(hint, "1");
  } catch (err) {
    report(err);
  }
}

/** The brushing left partway, as written; null when there is none (or it makes no sense). */
export function loadRun(report: (err: unknown) => void): SavedRun | null {
  try {
    const text = localStorage.getItem(RUN);
    return text === null ? null : checkSaved(JSON.parse(text));
  } catch (err) {
    report(err);
    return null;
  }
}

export function saveRun(run: SavedRun, report: (err: unknown) => void): void {
  try {
    localStorage.setItem(RUN, JSON.stringify(run));
  } catch (err) {
    report(err);
  }
}

/** Forgets the brushing left partway; writes nothing when there is none. */
export function forgetRun(report: (err: unknown) => void): void {
  try {
    if (localStorage.getItem(RUN) !== null) localStorage.removeItem(RUN);
  } catch (err) {
    report(err);
  }
}
