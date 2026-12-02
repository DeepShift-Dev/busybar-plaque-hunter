// The tips: short cards, one control each, its button drawn as it really looks, and what it does. The first launch
// shows Start/Pause, OK and Back; the first time there are two or more children, the wheel. With the Show tips setting
// on Always, they show at every launch.
//
// The cards follow each other by themselves. A control used while one shows moves on to the next card at once and
// does nothing else, so no card is skipped and nothing happens by accident; a turn of the wheel counts once. Back
// puts the tips away and stays in the app. Tips are remembered as seen only once their last card has shown or Back
// put them away: closed partway, they come back next time. Tested in tests/hints.test.ts.
import type { Button } from "./buttons.ts";
import type { Hint } from "./store.ts";
import { createTimer } from "./timer.ts";

export interface Card {
  /** The button pictured beside the words (buttons.ts). */
  readonly button: Button;
  readonly control: string;
  readonly does: string;
}

export const CARDS: Record<Hint, readonly Card[]> = {
  hint: [
    { button: "start", control: "Start", does: "to brush" },
    { button: "ok", control: "Press OK", does: "Germ Log" },
    { button: "back", control: "Back", does: "pauses brushing" },
  ],
  hint_pick: [{ button: "turn", control: "Turn", does: "who's brushing" }],
};

/** How long each card stays when no control moves it on. */
export const CARD_MS = 2600;
/**
 * A wheel turn this soon after a card came up does not move it on: one turn of the wheel sends several steps, and
 * the rest of a turn that moved on one card must not skip the next.
 */
export const TURN_GUARD_MS = 600;

/** Which tips were seen, kept between launches (store.ts on the bar). */
export interface HintMemory {
  seen(hint: Hint): boolean;
  mark(hint: Hint): void;
}

export interface Hints {
  /** The card showing, or null. */
  readonly card: Card | null;
  /** Whether Back put the tips away this launch: no more start this launch. */
  readonly dismissed: boolean;
  /**
   * Starts a set of cards; true when it did. Not while another shows, not twice in one launch, not after Back put the
   * tips away, and, unless `always`, not when they were seen before.
   */
  start(hint: Hint, always: boolean): boolean;
  /** A control used while a card shows: the next card, or the end after the last. False when no card shows. */
  step(turn: boolean): boolean;
  /** Back: puts the tips away, remembered as seen. */
  dismiss(): void;
  /** Leaving: the cards' timer stops; nothing is remembered. */
  stop(): void;
}

/** `changed` runs whenever another card, or none, should be drawn. */
export function createHints(changed: () => void, memory: HintMemory, now: () => number = Date.now): Hints {
  const timer = createTimer();
  const started = new Set<Hint>();
  let showing: Hint | null = null;
  let index = 0;
  let shownAt = 0;
  let dismissed = false;

  const finish = (): void => {
    if (showing === null) return;
    memory.mark(showing);
    showing = null;
    timer.cancel();
  };

  const advance = (): void => {
    if (showing !== null && index + 1 < CARDS[showing].length) {
      index += 1;
      shownAt = now();
      timer.start(CARD_MS, advance);
    } else {
      finish();
    }
    changed();
  };

  return {
    get card() {
      return showing === null ? null : CARDS[showing][index];
    },
    get dismissed() {
      return dismissed;
    },
    start(hint, always) {
      if (showing !== null || dismissed || started.has(hint)) return false;
      if (!always && memory.seen(hint)) return false;
      started.add(hint);
      showing = hint;
      index = 0;
      shownAt = now();
      timer.start(CARD_MS, advance);
      return true;
    },
    step(turn) {
      if (showing === null) return false;
      if (!turn || now() - shownAt >= TURN_GUARD_MS) {
        timer.cancel();
        advance();
      }
      return true;
    },
    dismiss() {
      if (showing === null) return;
      dismissed = true;
      finish();
      changed();
    },
    stop() {
      timer.cancel();
    },
  };
}
