// The app's one way to the displays. It keeps a single request in flight, sends only the elements that changed, at
// most 20 to a request, and swaps one screen for the next in one request: the elements the new frame no longer has go
// in the same request, moved off the display, so the bar never shows the old and new screens mixed (nor an empty
// moment). They are cleared after, which shows nothing.
//
// The front goes first: it is what the child is looking at. The back display is a layer of its own, built and
// compared only when its key changes, and only after the front is drawn, so building its chart never delays the front.
//
// A request can be refused. Firmware 1.5.1 answers 409 to every draw and clear of an app while a BUSY or custom timer
// runs or is paused (its timer screen then holds the displays). Nothing breaks: the newest frame is kept and sent
// again, after a clear and whole, every RETRY_MS until the bar takes it. Refusals are expected, so they are not
// reported; any other failure is reported once until a request goes through.
import { type Element, refused } from "./bar.ts";
import { createTimer } from "./timer.ts";

/** The two calls the screen makes: bar.ts's, or a stand-in in the tests. */
export interface Displays {
  draw(app: string, elements: readonly Element[], led?: string): Promise<unknown>;
  clear(app: string, ids?: readonly string[]): Promise<unknown>;
}

/** How long a frame the bar refused waits before it is sent again: a BUSY timer holds the displays for minutes. */
export const RETRY_MS = 5000;
/** After any other failure, such as a dropped request, the newest frame goes again sooner. */
export const ERROR_RETRY_MS = 1000;

/** The most elements sent in one request: a big request can run the app out of memory. */
export const MOST_PER_DRAW = 20;

/** Where an element the new frame no longer has goes in the swap: off the display, until it is cleared. */
export const OFF_X = -1000;

/**
 * Whether a bar with this API version takes an app's elements away on a short Back: firmware 1.3.1 (API 27.14) does,
 * 1.4.1 (API 27.15) and later do not. Unknown counts as later.
 */
export function clearsOnBack(apiVersion: string | null): boolean {
  const match = /^(\d+)\.(\d+)\./.exec(apiVersion ?? "");
  if (match === null) return false;
  const major = Number(match[1]);
  return major < 27 || (major === 27 && Number(match[2]) < 15);
}


export interface Frame {
  readonly front: readonly Element[];
  /** Names what the back display shows: the same key, the same elements. */
  readonly backKey: string;
  /** Builds the back display's elements; called only when `backKey` changed. */
  readonly back: () => readonly Element[];
  /** The status lights blink in this colour (#RRGGBBAA) as the frame goes out. */
  readonly led?: string;
}

export interface Screen {
  /** Shows this frame. Frames asked for while one is being sent are skipped, except the newest. */
  show(frame: Frame): void;
  /**
   * The next frame is sent whole, and then what it no longer has is taken away; `emptied` when the bar has taken
   * everything away already (firmware 1.3.1 on a short Back), so there is nothing to take away.
   */
  reset(emptied?: boolean): void;
  /** Stops sending. */
  close(): void;
}

/** What one layer of the displays shows, as far as the app knows: element id to the JSON last sent. */
type Shown = Map<string, string>;

/** The elements of `elements` that differ from `shown`; `next` gets every element's JSON. */
function changes(elements: readonly Element[], shown: Shown, next: Shown): Element[] {
  const changed: Element[] = [];
  for (const element of elements) {
    const json = JSON.stringify(element);
    next.set(element.id, json);
    if (shown.get(element.id) !== json) changed.push(element);
  }
  return changed;
}

/** The elements of `shown` that `next` no longer has, as last sent but moved off the display; their ids go `into`. */
function away(shown: Shown, next: Shown, into: string[]): Element[] {
  const moved: Element[] = [];
  shown.forEach((json, id) => {
    if (next.has(id)) return;
    into.push(id);
    moved.push({ ...(JSON.parse(json) as Element), x: OFF_X } as Element);
  });
  return moved;
}

export function createScreen(app: string, displays: Displays, report: (err: unknown) => void): Screen {
  let front: Shown = new Map();
  let back: Shown = new Map();
  let backKey: string | null = null;
  let wanted: Frame | null = null;
  let blink: string | undefined;
  let busy = false;
  let closed = false;
  /** After a failure the displays are unknown: they are cleared and the next frame drawn whole. */
  let clearFirst = false;
  /** After reset(): the next frame is drawn whole over whatever may still be there, with no empty moment. */
  let fresh = false;
  /** After reset(true): the bar shows none of the app's elements. */
  let emptied = false;
  /** Goes up with every reset(): a request on its way when the displays were cleared may well fail. */
  let resets = 0;
  /** From a failed request until one goes through: a run of the same failure is reported once. */
  let failing = false;
  /** While a refused frame waits for its retry, newer frames only take its place. */
  let waiting = false;
  const retry = createTimer();

  async function drawAll(elements: readonly Element[], led: string | undefined): Promise<void> {
    for (let i = 0; i < elements.length; i += MOST_PER_DRAW) {
      await displays.draw(app, elements.slice(i, i + MOST_PER_DRAW), i === 0 ? led : undefined);
    }
  }

  async function send(frame: Frame): Promise<void> {
    if (clearFirst) {
      // Cleared before the request, so a reset() that comes while it is on its way is kept.
      clearFirst = false;
      front = new Map();
      back = new Map();
      backKey = null;
      await displays.clear(app);
    }
    if (emptied) {
      emptied = false;
      front = new Map();
      back = new Map();
      backKey = null;
    }
    const whole = fresh;
    fresh = false;
    const gone: string[] = [];

    // The front: what changed, and in the same request what went, moved off the display.
    const nextFront: Shown = new Map();
    const changed = changes(frame.front, whole ? new Map() : front, nextFront);
    const swap = [...away(front, nextFront, gone), ...changed];
    const led = blink;
    blink = undefined;
    if (led !== undefined && frame.front.length > 0) {
      // The blink rides on a draw: send one even when no element changed.
      await drawAll(swap.length > 0 ? swap : [frame.front[0]], led);
    } else if (swap.length > 0) {
      await drawAll(swap, undefined);
    }
    front = nextFront;

    // Then the back, the same way, when its key changed.
    if (whole || frame.backKey !== backKey) {
      const nextBack: Shown = new Map();
      const backChanged = changes(frame.back(), whole ? new Map() : back, nextBack);
      const backSwap = [...away(back, nextBack, gone), ...backChanged];
      if (backSwap.length > 0) await drawAll(backSwap, undefined);
      back = nextBack;
      backKey = frame.backKey;
    }

    // What went is off the display already: clearing it shows nothing.
    if (gone.length > 0) {
      try {
        await displays.clear(app, gone);
      } catch (err) {
        // After a Back, firmware 1.3.1 has taken the app's elements away already, and refuses to remove them again.
        if (!whole) throw err;
      }
    }
  }

  async function pump(): Promise<void> {
    if (busy || waiting) return;
    busy = true;
    while (wanted !== null && !closed) {
      const frame = wanted;
      wanted = null;
      const began = resets;
      try {
        await send(frame);
        failing = false;
      } catch (err) {
        // The displays are in an unknown state now: the newest frame goes again, after a clear and whole. A blink
        // belongs to its moment, which has passed.
        clearFirst = true;
        blink = undefined;
        if (wanted === null) wanted = frame;
        if (closed) break;
        // Overtaken by a reset: firmware 1.3.1 takes the app's elements away on Back, and removing one of them
        // again is refused. Not worth a word, and the frame goes again at once.
        if (began !== resets) continue;
        const refusal = refused(err);
        if (!refusal) {
          if (!failing) report(err);
          failing = true;
        }
        waiting = true;
        retry.start(refusal ? RETRY_MS : ERROR_RETRY_MS, () => {
          waiting = false;
          void pump();
        });
        break;
      }
    }
    busy = false;
  }

  return {
    show(frame: Frame): void {
      if (frame.led !== undefined && !waiting) blink = frame.led;
      wanted = frame;
      void pump();
    },
    reset(emptiedByBar = false): void {
      fresh = true;
      if (emptiedByBar) emptied = true;
      resets += 1;
    },
    close(): void {
      closed = true;
      retry.cancel();
    },
  };
}
