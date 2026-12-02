// A run of brushing as it goes: started, paused, gone on, stopped. Its one timer wakes the app for each moment of the
// run (plan.ts's cues), early by the time a sound takes to start, so each chime falls on its whole second of the
// bar's clock, the same second the display's countdown changes its numbers.
import { onTheSecond } from "./clock.ts";
import { type Cue, type Run, newRun, nextCue, pause, resume } from "./plan.ts";
import { SOUND_LEAD_MS } from "./sound.ts";
import { createTimer } from "./timer.ts";

/**
 * A run that has just started may have its first tick up to half a second behind it (the count-in ends on a whole
 * second): it plays at once, as the answer to the press.
 */
const LATE_TICK_MS = 600;

export interface Brushing {
  /** The run under way, or null. */
  readonly run: Run | null;
  /** Goes up with every new run. */
  readonly serial: number;
  /** A new run for a child, with the critters hiding in it (critters.ts's planHunt). */
  start(child: number, critters: readonly number[]): void;
  /** Takes up a run left partway, paused (plan.ts's restoredRun): toggle() goes on with it. */
  restore(restored: Run): void;
  /** Pauses the run, or goes on with it. */
  toggle(): void;
  /** Back: pauses the run (saying a second Back stops it); true when it stopped instead. */
  back(): boolean;
  stop(): void;
}

/**
 * `skew` is how far the bar's clock is ahead of the app's; `cue` hears each moment, the run's end included. The run
 * stays until stop(), so its last frame can still be drawn.
 */
export function createBrushing(skew: () => number, cue: (cue: Cue, run: Run) => void): Brushing {
  const wake = createTimer();
  let run: Run | null = null;
  let serial = 0;
  const second = (at: number): number => onTheSecond(at, skew());

  const plan = (after: number): void => {
    wake.cancel();
    if (run === null) return;
    const next = nextCue(run, after);
    if (next === null) return;
    wake.start(Math.max(0, next.at - SOUND_LEAD_MS - Date.now()), () => {
      const current = run;
      if (current === null) return;
      plan(next.at);
      cue(next, current);
    });
  };

  const stop = (): void => {
    wake.cancel();
    run = null;
  };

  return {
    get run() {
      return run;
    },
    get serial() {
      return serial;
    },
    start(child, critters) {
      serial += 1;
      const now = Date.now();
      run = newRun(child, critters, now, second);
      plan(now - LATE_TICK_MS);
    },
    restore(restored) {
      serial += 1;
      wake.cancel();
      run = restored;
    },
    toggle() {
      if (run === null) return;
      const now = Date.now();
      if (run.pausedAt === null) {
        pause(run, now, false);
        wake.cancel();
      } else {
        resume(run, now, second);
        plan(now);
      }
    },
    back() {
      if (run === null) return true;
      // The count-in has nothing to lose, and a second Back means it.
      if (run.pausedAt !== null || Date.now() < run.begins) {
        stop();
        return true;
      }
      pause(run, Date.now(), true);
      wake.cancel();
      return false;
    },
    stop,
  };
}
