// What a control means. Pure, so tests/input.test.ts can try it away from the bar.

/** A control used: the wheel turned by `delta` clicks, or a button pressed. */
export type Intent =
  | { readonly kind: "turn"; readonly delta: number }
  | { readonly kind: "start" }
  | { readonly kind: "ok" }
  | { readonly kind: "back" };

/** The part of a BUSY Bar input event the app reads. */
export interface InputEvent {
  readonly key: "encoder" | "ok" | "start" | "back";
  readonly action: string;
  readonly delta?: number;
}

/**
 * A button sends press, then short (or long, when held past 0.3 s), then release. Short and long both count as a
 * press, once: a child who holds a button down still gets what it does. The press and release around them, and the
 * repeats of a long hold, do nothing.
 */
export function decode(event: InputEvent): Intent | null {
  if (event.key === "encoder") return { kind: "turn", delta: event.delta ?? 0 };
  if (event.action !== "short" && event.action !== "long") return null;
  return { kind: event.key };
}
