// The top line beside the mouth while a part is brushed, the hunt's running commentary. Pure, so tests/label.test.ts
// can check every moment of a run.
//
// - The part's name ("Top left") for its first two critters.
// - "Back teeth" for its last two: they hide in the molars, and the brush goes there after them.
// - A catch word ("Gotcha!") for a moment each time a critter pops inside a part. A new part keeps its name: where to
//   brush matters more then, and the chime says the rest.
// - "Boss!" for the brushing's last critter, a big one that holds out to the end.
import { BOSS_SLOT, CATCH_MS, PART_MS, PART_NAMES, type Run, STEPS, STEP_MS, stageAt, stepAt, stepBegan } from "./plan.ts";

/** From this step of a part (0 to STEPS - 1) the critters hide in the back teeth. */
export const BACK_FROM = 2;
/** The boss's step lasts what is left of the last part. */
export const BOSS_MS = PART_MS - (STEPS - 1) * STEP_MS;

/** Each one fits beside the mouth (42 px in the small font: tests/label.test.ts). */
export const CATCH_WORDS: readonly string[] = ["Gotcha!", "Zapped!", "Got one!", "Scrubbed!", "Busted!", "Popped!", "Nailed it!"];

export type Tone = "part" | "catch" | "back" | "boss";

export interface Label {
  readonly text: string;
  readonly tone: Tone;
}

/** Whether a step of a part sends its critter to the back teeth. */
export function inBack(step: number): boolean {
  return step >= BACK_FROM;
}

/** The catch word for a slot: a different one each pop, and a different order each brushing. */
export function catchWord(slot: number, begins: number): string {
  const seed = Math.floor(begins / 1000) % CATCH_WORDS.length;
  return CATCH_WORDS[(slot + seed) % CATCH_WORDS.length];
}

/** The top line at `now` while a part is brushed; null outside the parts. */
export function labelAt(run: Run, now: number): Label | null {
  const stage = stageAt(run, now);
  if (stage.kind !== "part") return null;
  const step = stepAt(run, now);
  const slot = stage.part * STEPS + step;
  if (slot === BOSS_SLOT) return { text: "Boss!", tone: "boss" };
  const began = stepBegan(run, now);
  const moment = run.pausedAt ?? now;
  if (step > 0 && began !== null && moment - began < CATCH_MS) return { text: catchWord(slot, run.begins), tone: "catch" };
  if (inBack(step)) return { text: "Back teeth", tone: "back" };
  return { text: PART_NAMES[stage.part], tone: "part" };
}

/** How much of the boss's health is left, 1 to 0, while it holds out; null for any other critter. */
export function healthAt(run: Run, now: number): number | null {
  const stage = stageAt(run, now);
  if (stage.kind !== "part" || stage.part * STEPS + stepAt(run, now) !== BOSS_SLOT) return null;
  const began = stepBegan(run, now);
  if (began === null) return null;
  const moment = run.pausedAt ?? now;
  return Math.max(0, Math.min(1, 1 - (moment - began) / BOSS_MS));
}
