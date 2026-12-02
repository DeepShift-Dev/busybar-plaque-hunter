// A brushing left partway (another app opened, a BUSY session, the bar switched off) is kept and offered back the
// next time the app opens, on a card with the mouth at the part reached, the child's name and "Resume". Pure, so
// tests/resume.test.ts can try the rules.
//
// What is kept is the part the run had reached, written as each new part starts (three writes at most per brushing),
// and the critters hiding in it. Going on brushes that part again from its beginning, so no part is cut short however
// the app was closed.
import { isHunt } from "./critters.ts";
import { PARTS } from "./plan.ts";

export interface SavedRun {
  /** The child's place in the list of names. */
  readonly child: number;
  /** Their name then ("" for one chart): a run is offered back only to the same child. */
  readonly name: string;
  /** The part reached: 1 to 3 (a run stopped in the first part is simply started again). */
  readonly part: number;
  /** When it was written, in ms since 1970. */
  readonly at: number;
  /** The critters hiding in it, as the run had them. */
  readonly critters: readonly number[];
}

/** A run left longer ago than this is not the same brushing any more. */
export const RESUME_WITHIN_MS = 30 * 60 * 1000;

/** What to keep of a run that has just reached `part`; null for the first part, which has nothing to keep. */
export function toSave(child: number, names: readonly string[], part: number, critters: readonly number[], now: number): SavedRun | null {
  if (part < 1 || part >= PARTS) return null;
  return { child, name: names[child] ?? "", part, at: now, critters };
}

/** A saved run read back from storage, checked: null for anything that does not make sense. */
export function checkSaved(value: unknown): SavedRun | null {
  if (value === null || typeof value !== "object") return null;
  const { child, name, part, at, critters } = value as Record<string, unknown>;
  if (!Number.isInteger(child) || (child as number) < 0) return null;
  if (typeof name !== "string") return null;
  if (!Number.isInteger(part) || (part as number) < 1 || (part as number) >= PARTS) return null;
  if (typeof at !== "number" || !Number.isFinite(at)) return null;
  if (!isHunt(critters)) return null;
  return { child: child as number, name, part: part as number, at, critters };
}

/** Whether a saved run is offered back now: recent, and the same child still in the same place. */
export function resumable(saved: SavedRun | null, names: readonly string[], now: number): saved is SavedRun {
  if (saved === null) return false;
  if (now < saved.at || now - saved.at > RESUME_WITHIN_MS) return false;
  const count = Math.max(1, names.length);
  if (saved.child >= count) return false;
  return (names[saved.child] ?? "") === saved.name;
}
