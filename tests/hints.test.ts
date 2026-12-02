// The tips (src/hints.ts): one card per control, a turn counted once, Back puts them away and stays, and they are
// remembered as seen only when they have all shown or Back put them away. Run: npm test
import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { CARDS, CARD_MS, TURN_GUARD_MS, createHints } from "../src/hints.ts";
import type { Hint } from "../src/store.ts";

function memory(seen: Hint[] = []) {
  const set = new Set<Hint>(seen);
  return { set, seen: (h: Hint) => set.has(h), mark: (h: Hint) => void set.add(h) };
}

test("each control moves on one card and nothing else; the last one ends the tips and they are seen", () => {
  let clock = 0;
  const mem = memory();
  let changes = 0;
  const hints = createHints(() => (changes += 1), mem, () => clock);
  assert.ok(hints.start("hint", false));
  assert.equal(hints.card?.control, "Start");
  clock += 100;
  assert.ok(hints.step(false));
  assert.equal(hints.card?.control, "Press OK");
  assert.ok(!mem.set.has("hint"));
  hints.step(false);
  assert.equal(hints.card?.control, "Back");
  hints.step(false);
  assert.equal(hints.card, null);
  assert.ok(mem.set.has("hint"));
  assert.equal(changes, 3);
  assert.ok(!hints.step(false), "with no card a control is the app's again");
  hints.stop();
});

test("a turn counts once: the rest of the same turn does not skip the next card", () => {
  let clock = 0;
  const hints = createHints(() => undefined, memory(), () => clock);
  hints.start("hint", false);
  clock += TURN_GUARD_MS;
  hints.step(true);
  assert.equal(hints.card?.control, "Press OK");
  clock += 100;
  assert.ok(hints.step(true), "the turn is used up by the tips");
  assert.equal(hints.card?.control, "Press OK");
  clock += TURN_GUARD_MS;
  hints.step(true);
  assert.equal(hints.card?.control, "Back");
  hints.stop();
});

test("Back puts the tips away, remembered as seen, and no more tips start this launch", () => {
  const mem = memory();
  const hints = createHints(() => undefined, mem, () => 0);
  hints.start("hint", false);
  hints.dismiss();
  assert.equal(hints.card, null);
  assert.ok(hints.dismissed);
  assert.ok(mem.set.has("hint"));
  assert.ok(!hints.start("hint_pick", false));
});

test("closed partway, the tips come back next time; seen, only Always shows them again, once a launch", () => {
  const mem = memory();
  const first = createHints(() => undefined, mem, () => 0);
  first.start("hint", false);
  first.step(false);
  first.stop();
  assert.ok(!mem.set.has("hint"));
  const second = createHints(() => undefined, mem, () => 0);
  assert.ok(second.start("hint", false));
  second.dismiss();
  const third = createHints(() => undefined, mem, () => 0);
  assert.ok(!third.start("hint", false));
  assert.ok(third.start("hint", true));
  third.dismiss();
  const fourth = createHints(() => undefined, mem, () => 0);
  assert.ok(fourth.start("hint_pick", true));
  for (let i = 0; i < CARDS.hint_pick.length; i += 1) fourth.step(false);
  assert.ok(!fourth.start("hint_pick", true), "not twice in one launch");
});

test("left alone, the cards move on by themselves and end", () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const mem = memory();
    const hints = createHints(() => undefined, mem, () => 0);
    hints.start("hint", false);
    mock.timers.tick(CARD_MS);
    assert.equal(hints.card?.control, "Press OK");
    mock.timers.tick(CARD_MS);
    mock.timers.tick(CARD_MS);
    assert.equal(hints.card, null);
    assert.ok(mem.set.has("hint"));
  } finally {
    mock.timers.reset();
  }
});
