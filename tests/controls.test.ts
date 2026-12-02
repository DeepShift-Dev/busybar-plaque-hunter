// What each control does on each screen (src/controls.ts). Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { CHEER_GUARD_MS, FACT_MS, NAME_MS, type Where, cycleMs, decide } from "../src/controls.ts";
import { PAGES } from "../src/critters.ts";
import type { Intent } from "../src/input.ts";

const START: Intent = { kind: "start" };
const OK: Intent = { kind: "ok" };
const BACK: Intent = { kind: "back" };
const turn = (delta: number): Intent => ({ kind: "turn", delta });
const at = (over: Partial<Where>): Where => ({ view: "pick", picked: 0, page: 0, fact: false, children: 3, cheering: 0, ...over });

test("Who's brushing: Start/Pause brushes, OK opens the Germ Log, the wheel picks the child, Back leaves", () => {
  assert.deepEqual(decide(at({}), START), { kind: "start" });
  assert.deepEqual(decide(at({}), OK), { kind: "show", view: "critters", picked: 0, page: 0, fact: false });
  assert.deepEqual(decide(at({ picked: 2 }), turn(1)), { kind: "show", view: "pick", picked: 0, page: 0, fact: false });
  assert.deepEqual(decide(at({ picked: 0 }), turn(-1)), { kind: "show", view: "pick", picked: 2, page: 0, fact: false });
  assert.deepEqual(decide(at({}), BACK), { kind: "leave" });
});

test("the Germ Log: the wheel turns the pages round and round, OK opens it and flips a page to its fact and back, Back closes it, Start/Pause brushes", () => {
  const book = at({ view: "critters", picked: 1, page: 3 });
  assert.deepEqual(decide(book, turn(1)), { kind: "show", view: "critters", picked: 1, page: 4, fact: false });
  assert.deepEqual(decide(book, turn(-1)), { kind: "show", view: "critters", picked: 1, page: 2, fact: false });
  assert.deepEqual(decide(at({ view: "critters", page: PAGES - 1 }), turn(1)), { kind: "show", view: "critters", picked: 0, page: 0, fact: false });
  assert.deepEqual(decide(at({ view: "critters", page: 0 }), turn(-1)), { kind: "show", view: "critters", picked: 0, page: PAGES - 1, fact: false });
  // OK on the first page opens the first critter's page; on a page it flips to the fact and back.
  assert.deepEqual(decide(at({ view: "critters", page: 0 }), OK), { kind: "show", view: "critters", picked: 0, page: 1, fact: false });
  assert.deepEqual(decide(book, OK), { kind: "show", view: "critters", picked: 1, page: 3, fact: true });
  assert.deepEqual(decide({ ...book, fact: true }, OK), { kind: "show", view: "critters", picked: 1, page: 3, fact: false });
  // A turn from a fact goes to the next page's name and count.
  assert.deepEqual(decide({ ...book, fact: true }, turn(1)), { kind: "show", view: "critters", picked: 1, page: 4, fact: false });
  assert.deepEqual(decide(book, BACK), { kind: "show", view: "pick", picked: 1, page: 0, fact: false });
  assert.deepEqual(decide({ ...book, fact: true }, BACK), { kind: "show", view: "pick", picked: 1, page: 0, fact: false });
  assert.deepEqual(decide(book, START), { kind: "start" });
});

test("with one chart the wheel on the start screen opens the Germ Log", () => {
  assert.deepEqual(decide(at({ children: 1 }), turn(1)), { kind: "show", view: "critters", picked: 0, page: 0, fact: false });
  assert.deepEqual(decide(at({ children: 1 }), turn(-1)), { kind: "show", view: "critters", picked: 0, page: 0, fact: false });
});

test("the resume card goes on with Start/Pause or OK, forgets on Back, and nudges on a turn", () => {
  const card = at({ view: "resume" });
  assert.deepEqual(decide(card, START), { kind: "resume" });
  assert.deepEqual(decide(card, OK), { kind: "resume" });
  assert.deepEqual(decide(card, BACK), { kind: "forget" });
  assert.deepEqual(decide(card, turn(-1)), { kind: "nudge", delta: -1 });
});

test("brushing: Start/Pause and OK pause or go on, Back pauses then stops, the wheel nudges", () => {
  const run = at({ view: "run" });
  assert.deepEqual(decide(run, START), { kind: "toggle" });
  assert.deepEqual(decide(run, OK), { kind: "toggle" });
  assert.deepEqual(decide(run, BACK), { kind: "back" });
  assert.deepEqual(decide(run, turn(1)), { kind: "nudge", delta: 1 });
});

test("the celebration: Back goes on at once, Start/Pause and OK after its first second, the wheel lets it play", () => {
  const early = at({ view: "cheer", cheering: CHEER_GUARD_MS - 1 });
  const later = at({ view: "cheer", cheering: CHEER_GUARD_MS });
  assert.deepEqual(decide(early, BACK), { kind: "sticker" });
  assert.deepEqual(decide(early, START), { kind: "nothing" });
  assert.deepEqual(decide(early, OK), { kind: "nothing" });
  assert.deepEqual(decide(later, START), { kind: "sticker" });
  assert.deepEqual(decide(later, OK), { kind: "sticker" });
  assert.deepEqual(decide(later, turn(1)), { kind: "nothing" });
});

test("the done screen: any button goes home, the wheel nudges", () => {
  const done = at({ view: "done" });
  for (const intent of [START, OK, BACK]) assert.deepEqual(decide(done, intent), { kind: "home" });
  assert.deepEqual(decide(done, turn(1)), { kind: "nudge", delta: 1 });
});

test("a critter's page cycles by itself: the critter for a moment, then its fact for longer, and round again", () => {
  assert.equal(cycleMs(false), NAME_MS);
  assert.equal(cycleMs(true), FACT_MS);
  // 3 s and 4.5 s felt too slow in play-testing: now 1.5 s and 3 s, a whole turn in 4.5 s.
  assert.ok(FACT_MS > NAME_MS && NAME_MS <= 2000 && FACT_MS <= 3000 && NAME_MS >= 1000);
});
