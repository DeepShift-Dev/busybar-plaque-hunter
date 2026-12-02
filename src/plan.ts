// The two minutes of brushing, as pure functions of the time: where a run stands at any moment, and the next moment
// something happens. Asking "where are we now" every time, instead of counting, makes a pause, a late timer or a jump
// of the clock land right with no special cases. Tested in tests/plan.test.ts.

/** The count-in before the brushing, at most: it ends on a whole second of the bar's clock. */
export const READY_MS = 3000;
export const PART_MS = 30_000;
export const PARTS = 4;
export const BRUSH_MS = PART_MS * PARTS;

/**
 * Each part hides four critters, chased out one a step: a critter pops and the next peeks out at 8, 16 and 24 s, on
 * whole seconds like every other moment, and on a start of the brush's 2 s scrub loop (50 frames at 25 a second), so
 * the brush and the new critter start together. The song's phrases follow the same steps.
 */
export const STEP_MS = 8000;
export const STEPS = 4;

/** The brushing's last critter is its boss (label.ts): it holds out for the last step, a health bar draining. */
export const BOSS_SLOT = PARTS * STEPS - 1;
/** How long a catch word ("Gotcha!") shows beside the mouth after a critter pops inside a part. */
export const CATCH_MS = 1500;
/** How often the boss's health bar goes down. */
export const BAR_MS = 500;

/** The parts of the mouth, in the order they are brushed: one sweep along the top, down, and back along the bottom. */
export const PART_NAMES: readonly string[] = ["Top left", "Top right", "Bottom right", "Bottom left"];

export interface Run {
  /** The child brushing: their place in the list of names. */
  readonly child: number;
  /** When the brushing itself starts (after the count-in), on the app's clock; on a whole second of the bar's. */
  begins: number;
  /** When it was paused, or null while it runs. */
  pausedAt: number | null;
  /** Whether Back paused it: then a second Back stops it. */
  pausedByBack: boolean;
  /** Goes up whenever the time the display counts to changes: a countdown is drawn anew under another id. */
  clock: number;
  /** The critter hiding in each step of each part (critters.ts), slot part * STEPS + step. */
  readonly critters: readonly number[];
  /**
   * When it last started moving (made, or gone on after a pause): a step that started after this shows its critter
   * peeking out, one already under way shows it chased from where it is.
   */
  since: number;
}

export type Stage =
  | { readonly kind: "ready"; readonly count: number }
  | { readonly kind: "part"; readonly part: number }
  | { readonly kind: "done" };

/** The moment that counts for a run: now, or when it was paused. */
function momentOf(run: Run, now: number): number {
  return run.pausedAt ?? now;
}

export function endsAt(run: Run): number {
  return run.begins + BRUSH_MS;
}

export function stageAt(run: Run, now: number): Stage {
  const t = momentOf(run, now) - run.begins;
  if (t < 0) return { kind: "ready", count: Math.min(3, Math.ceil(-t / 1000)) };
  if (t >= BRUSH_MS) return { kind: "done" };
  return { kind: "part", part: Math.floor(t / PART_MS) };
}

/** The step a part being brushed has reached, 0 to STEPS - 1 (its critter is slot part * STEPS + step); 0 outside the parts. */
export function stepAt(run: Run, now: number): number {
  const t = momentOf(run, now) - run.begins;
  if (t < 0 || t >= BRUSH_MS) return 0;
  return Math.min(STEPS - 1, Math.floor((t % PART_MS) / STEP_MS));
}

/** What is left of the two minutes, in ms (all of it during the count-in). */
export function leftMs(run: Run, now: number): number {
  return Math.max(0, Math.min(BRUSH_MS, endsAt(run) - momentOf(run, now)));
}

/** A time left as the display's clocks show it, minutes always with two digits: "01:52". */
export function clockText(ms: number): string {
  const seconds = Math.ceil(ms / 1000);
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m < 10 ? "0" : ""}${m}:${s < 10 ? "0" : ""}${s}`;
}

/**
 * tick: a second of the count-in; go: brushing starts; next: a new part; step: a critter pops and the next peeks out;
 * line: only the words beside the mouth change (a catch word ends) or the boss's health bar goes down; done: the two
 * minutes are over. All but line fall on whole seconds of the bar's clock.
 */
export type CueKind = "tick" | "go" | "next" | "step" | "line" | "done";

export interface Cue {
  readonly kind: CueKind;
  /** When, on the app's clock. */
  readonly at: number;
}

/** Every moment of a run, in order. */
export function cues(run: Run): Cue[] {
  const b = run.begins;
  const list: Cue[] = [];
  for (let s = 3; s >= 1; s -= 1) list.push({ kind: "tick", at: b - s * 1000 });
  for (let p = 0; p < PARTS; p += 1) {
    list.push({ kind: p === 0 ? "go" : "next", at: b + p * PART_MS });
    for (let k = 1; k < STEPS; k += 1) {
      const at = b + p * PART_MS + k * STEP_MS;
      list.push({ kind: "step", at });
      if (p * STEPS + k !== BOSS_SLOT) list.push({ kind: "line", at: at + CATCH_MS });
      else for (let t = BAR_MS; t < PART_MS - k * STEP_MS; t += BAR_MS) list.push({ kind: "line", at: at + t });
    }
  }
  list.push({ kind: "done", at: b + BRUSH_MS });
  return list;
}

/** The first moment of a running run after `after`; null when it is paused or nothing is left. */
export function nextCue(run: Run, after: number): Cue | null {
  if (run.pausedAt !== null) return null;
  for (const cue of cues(run)) if (cue.at > after) return cue;
  return null;
}

/**
 * A new run that starts now: its count-in ends on the first whole second of the bar's clock at least 2.5 seconds
 * away, so the three counts are each about a second. `onTheSecond` maps a moment to the latest whole second of the
 * bar's clock at or before it.
 */
export function newRun(child: number, critters: readonly number[], now: number, onTheSecond: (at: number) => number): Run {
  return { child, begins: onTheSecond(now + READY_MS + 500), pausedAt: null, pausedByBack: false, clock: 0, critters, since: now };
}

/**
 * A run left partway and offered back: paused just inside the part it had reached, so going on (resume) brushes that
 * part again from its beginning. Just inside, by less than a second: going on rounds up to a whole second of the
 * bar's clock, and from the very start of the part that would show the part before for a moment. The clock still
 * reads the part's full time ("01:00").
 */
const INSIDE_MS = 999;

export function restoredRun(child: number, part: number, critters: readonly number[], now: number): Run {
  return { child, begins: now - part * PART_MS - INSIDE_MS, pausedAt: now, pausedByBack: false, clock: 0, critters, since: now };
}

export function pause(run: Run, now: number, byBack: boolean): void {
  if (run.pausedAt !== null) return;
  run.pausedAt = now;
  run.pausedByBack = byBack;
}

/**
 * Goes on from a pause: everything moves on by the time away, kept on whole seconds of the bar's clock. It rounds up,
 * so no brushing time is lost and a moment still ahead (the start, after a pause in the count-in) stays ahead.
 */
export function resume(run: Run, now: number, onTheSecond: (at: number) => number): void {
  if (run.pausedAt === null) return;
  run.begins = onTheSecond(run.begins + (now - run.pausedAt) + 999);
  run.since = now;
  run.pausedAt = null;
  run.pausedByBack = false;
  run.clock += 1;
}

/** Where the step under way began, on the app's clock; null outside the parts. */
export function stepBegan(run: Run, now: number): number | null {
  const t = momentOf(run, now) - run.begins;
  if (t < 0 || t >= BRUSH_MS) return null;
  const part = Math.floor(t / PART_MS);
  return run.begins + part * PART_MS + stepAt(run, now) * STEP_MS;
}

/** How many critters have been chased out: every step that has ended. */
export function chasedAt(run: Run, now: number): number {
  const stage = stageAt(run, now);
  if (stage.kind === "ready") return 0;
  if (stage.kind === "done") return PARTS * STEPS;
  return stage.part * STEPS + stepAt(run, now);
}
