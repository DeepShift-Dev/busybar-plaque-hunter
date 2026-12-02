// What each control does on each screen, as one table. Pure, so tests/controls.test.ts can check every case; main.ts
// carries the answer out (it starts the run, pauses it, saves, draws).
import { PAGES } from "./critters.ts";
import type { Intent } from "./input.ts";
import type { View } from "./views.ts";

/** The celebration's first second ignores Start and OK: a press meant to pause at the very end must not skip it. */
export const CHEER_GUARD_MS = 1000;

/** A critter's page in the Germ Log cycles by itself: its name and count this long... */
export const NAME_MS = 1500;
/** ...then its fact this long, time to read two short lines. */
export const FACT_MS = 3000;

/** How long a critter's page shows what it shows now before it turns to the other. */
export function cycleMs(fact: boolean): number {
  return fact ? FACT_MS : NAME_MS;
}

/** Where the app stands when a control comes. */
export interface Where {
  readonly view: View;
  /** The child on the start screen. */
  readonly picked: number;
  /** The Germ Log's page: 0 for how many are found, then one for each kind. */
  readonly page: number;
  /** Whether the Germ Log page shows its critter's fact. */
  readonly fact: boolean;
  /** How many charts there are (one when no names are set). */
  readonly children: number;
  /** How long the celebration has played, in ms (only read while it plays). */
  readonly cheering: number;
}

/** What the control asks for. */
export type Decision =
  /** Show another screen, child, page of the Germ Log or its fact: no more than that. */
  | { readonly kind: "show"; readonly view: View; readonly picked: number; readonly page: number; readonly fact: boolean }
  | { readonly kind: "start" }
  | { readonly kind: "leave" }
  /** The wheel has nothing to do here: the top line nudges that way. */
  | { readonly kind: "nudge"; readonly delta: number }
  /** The resume card's Back: the brushing left partway is forgotten. */
  | { readonly kind: "forget" }
  /** The resume card's Start/Pause or OK: going on with that brushing. */
  | { readonly kind: "resume" }
  /** Brushing: Start/Pause or OK pauses, or goes on. */
  | { readonly kind: "toggle" }
  /** Brushing: Back pauses; Back again stops. */
  | { readonly kind: "back" }
  /** From the celebration to the sticker. */
  | { readonly kind: "sticker" }
  /** From the done screen to Who's brushing. */
  | { readonly kind: "home" }
  | { readonly kind: "nothing" };

export function decide(where: Where, intent: Intent): Decision {
  const { view, picked, children, page } = where;
  switch (view) {
    case "pick":
      if (intent.kind === "turn") {
        // The wheel picks who is brushing; with one chart, it opens the Germ Log.
        if (children < 2) return { kind: "show", view: "critters", picked, page: 0, fact: false };
        return { kind: "show", view, picked: (((picked + intent.delta) % children) + children) % children, page: 0, fact: false };
      }
      if (intent.kind === "start") return { kind: "start" };
      if (intent.kind === "ok") return { kind: "show", view: "critters", picked, page: 0, fact: false };
      return { kind: "leave" };
    case "critters":
      // The wheel turns the pages, round and round; OK opens the first page, then flips a page to its critter's fact
      // and back at once (a page also cycles between them by itself); Back closes it.
      if (intent.kind === "turn") return { kind: "show", view, picked, page: (((page + intent.delta) % PAGES) + PAGES) % PAGES, fact: false };
      if (intent.kind === "start") return { kind: "start" };
      if (intent.kind === "ok") return page === 0 ? { kind: "show", view, picked, page: 1, fact: false } : { kind: "show", view, picked, page, fact: !where.fact };
      return { kind: "show", view: "pick", picked, page: 0, fact: false };
    case "resume":
      if (intent.kind === "turn") return { kind: "nudge", delta: intent.delta };
      return intent.kind === "back" ? { kind: "forget" } : { kind: "resume" };
    case "run":
      if (intent.kind === "turn") return { kind: "nudge", delta: intent.delta };
      return intent.kind === "back" ? { kind: "back" } : { kind: "toggle" };
    case "cheer":
      // The celebration is the child's reward, and the wheel lets it play. Back goes on to the sticker at once (on
      // firmware 1.3.1 it has taken the celebration away already); Start/Pause and OK do after its first second.
      if (intent.kind === "back") return { kind: "sticker" };
      if (intent.kind !== "turn" && where.cheering >= CHEER_GUARD_MS) return { kind: "sticker" };
      return { kind: "nothing" };
    case "done":
      return intent.kind === "turn" ? { kind: "nudge", delta: intent.delta } : { kind: "home" };
  }
}
