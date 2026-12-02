// The app's sounds, made by tools/make_sounds.py: tick (a second of the count-in), go (brushing starts), next (move
// to the next part of the mouth), pop (a critter chased out), cheer (two minutes done), found (a new or rare critter
// on the end card), edge (a soft low note: a turn of the wheel with nothing to do, which also nudges the front's top
// line). With the Song setting on Hunt or Calm, each part's 30 s is a tune in four phrases, one for each critter: the
// first with the go or next chime in it, since the bar plays one sound at a time (huntgo, huntnext; songgo, songnext
// for Calm), then three more, each with the pop on its first beat (huntb, huntc, huntd; songb, songc, songd).
import { play, refused, stopSound } from "./bar.ts";

export type Sound =
  | "tick"
  | "go"
  | "next"
  | "pop"
  | "cheer"
  | "found"
  | "burst"
  | "boss"
  | "huntboss"
  | "edge"
  | "songgo"
  | "songnext"
  | "songb"
  | "songc"
  | "songd"
  | "huntgo"
  | "huntnext"
  | "huntb"
  | "huntc"
  | "huntd";

/** How long each sound lasts, in ms: the lengths tools/make_sounds.py prints. */
const LASTS: Record<Sound, number> = {
  tick: 60,
  go: 510,
  next: 610,
  pop: 110,
  cheer: 1450,
  found: 840,
  burst: 950,
  boss: 1180,
  huntboss: 5940,
  edge: 90,
  songgo: 7940,
  songnext: 7940,
  songb: 7940,
  songc: 7940,
  songd: 5940,
  huntgo: 7940,
  huntnext: 7940,
  huntb: 7940,
  huntc: 7940,
  huntd: 5940,
};

/** A sound this close to its end is left to end: a stop that comes too late is refused. */
const NEARLY_OVER_MS = 80;

/** A sound starts about this long after it is asked for: a chime asked for this early falls on its second. */
export const SOUND_LEAD_MS = 45;

export interface Player {
  play(sound: Sound): void;
  /** Stops the sound, if one is still playing. */
  stop(): void;
}

export function createPlayer(app: string, enabled: () => boolean, report: (err: unknown) => void): Player {
  /** When the sound that plays now ends, in ms since 1970. */
  let until = 0;
  /** From a failed sound until one plays: a run of the same failure is reported once. */
  let failing = false;
  return {
    play(sound: Sound): void {
      if (!enabled()) return;
      // The soft note never cuts off a chime or the cheer: the nudge on the display says it alone then.
      if (sound === "edge" && Date.now() < until) return;
      until = Date.now() + LASTS[sound];
      play(app, `sounds/${sound}.snd`).then(
        () => {
          failing = false;
        },
        (err: unknown) => {
          // A bar busy with a BUSY timer may refuse it: expected, not worth a word.
          if (!failing && !refused(err)) report(err);
          failing = true;
        },
      );
    },
    stop(): void {
      // The bar refuses a stop when no sound plays: ask only while one does.
      if (Date.now() >= until - NEARLY_OVER_MS) return;
      until = 0;
      stopSound().catch(() => undefined);
    },
  };
}
