// The critters (src/critters.ts): which hide in a brushing, how the collection grows, and what the end card shows.
// Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  COMMON,
  KINDS,
  RARE,
  RARE_AFTER,
  SLOTS,
  type Collection,
  addHunt,
  bestCatch,
  checkCollections,
  emptyCollection,
  foundKinds,
  isHunt,
  planHunt,
} from "../src/critters.ts";
import { BRUSH_MS, PARTS, STEPS, cues, newRun } from "../src/plan.ts";
import { createRandom } from "../src/words.ts";
import { numberOf } from "../src/front.ts";
import { SPECIES } from "../src/pictures.ts";
import { smallWidth } from "../src/widths.ts";

/** A child brushing `times` times from nothing, with this seed. */
function brushings(times: number, seed: number): { collection: Collection; hunts: number[][] } {
  const random = createRandom(seed);
  let collection = emptyCollection();
  const hunts: number[][] = [];
  for (let i = 0; i < times; i += 1) {
    const hunt = planHunt(collection, random);
    hunts.push(hunt);
    collection = addHunt(collection, hunt, 100 + i);
  }
  return { collection, hunts };
}

test("a brushing hides one critter in every step of every part: sixteen", () => {
  assert.equal(SLOTS, PARTS * STEPS);
  assert.equal(SLOTS, 16);
  assert.equal(KINDS, 48);
  // The first twelve keep their places (saved counts follow them); the new ones come after, the rare ones last.
  const range = (a: number, b: number): number[] => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  assert.deepEqual(COMMON, [...range(0, 8), ...range(12, 42)]);
  assert.deepEqual(RARE, [9, 10, 11, ...range(43, 47)]);
  for (let seed = 1; seed < 50; seed += 1) {
    const { hunts } = brushings(20, seed);
    for (const hunt of hunts) assert.ok(isHunt(hunt), JSON.stringify(hunt));
  }
});

test("the critters never change the two minutes: every run's moments are the same whatever hides in it", () => {
  const second = (t: number): number => Math.floor(t / 1000) * 1000;
  const plain = cues(newRun(0, new Array(SLOTS).fill(0), 10_000, second));
  for (let seed = 1; seed < 20; seed += 1) {
    const { hunts } = brushings(10, seed);
    for (const hunt of hunts) assert.deepEqual(cues(newRun(0, hunt, 10_000, second)), plain);
  }
  assert.equal(plain[plain.length - 1].at - plain[3].at, BRUSH_MS);
});

test("the first brushing brings three kinds, then one new kind each brushing until all the common ones are found", () => {
  for (let seed = 1; seed < 100; seed += 1) {
    const random = createRandom(seed);
    let collection = emptyCollection();
    const first = planHunt(collection, random);
    assert.deepEqual([...new Set(first)].sort(), [0, 1, 2]);
    // The new kind hides after the first part, never in the last step.
    const at = first.indexOf(2);
    assert.ok(at >= STEPS && at < SLOTS - 1, `${seed}: new kind in slot ${at}`);
    collection = addHunt(collection, first, 100);
    for (let n = 3; n < COMMON.length; n += 1) {
      const hunt = planHunt(collection, random);
      const fresh = COMMON.filter((k) => collection.counts[k] === 0 && hunt.includes(k));
      assert.deepEqual(fresh, [COMMON[n]], `${seed}: brushing ${n - 1}`);
      collection = addHunt(collection, hunt, 100 + n);
    }
    assert.equal(COMMON.filter((k) => collection.counts[k] > 0).length, COMMON.length, `${seed}`);
  }
});

test("a rare one hides only in the very last step, only after the first brushings, about one time in four", () => {
  let rares = 0;
  let chances = 0;
  for (let seed = 1; seed < 400; seed += 1) {
    const { hunts } = brushings(8, seed);
    hunts.forEach((hunt, n) => {
      for (let slot = 0; slot < SLOTS - 1; slot += 1) assert.ok(!RARE.includes(hunt[slot]), `${seed}: rare in slot ${slot}`);
      const rare = RARE.includes(hunt[SLOTS - 1]);
      if (n < RARE_AFTER) assert.ok(!rare, `${seed}: rare in brushing ${n + 1}`);
      else {
        chances += 1;
        if (rare) rares += 1;
      }
    });
  }
  const share = rares / chances;
  assert.ok(share > 0.18 && share < 0.32, `${share}`);
});

test("a rare one not found yet comes before one found already", () => {
  const counts = new Array(KINDS).fill(3);
  counts[10] = 0;
  const collection: Collection = { counts, brushings: 20, streak: { days: 0, last: -1 } };
  const random = createRandom(9);
  for (let i = 0; i < 200; i += 1) {
    const hunt = planHunt(collection, random);
    if (RARE.includes(hunt[SLOTS - 1])) assert.equal(hunt[SLOTS - 1], 10);
  }
});

test("never the same kind twice in a row", () => {
  for (let seed = 1; seed < 100; seed += 1) {
    for (const hunt of brushings(12, seed).hunts) {
      for (let i = 1; i < SLOTS; i += 1) assert.notEqual(hunt[i], hunt[i - 1], `${seed}: ${hunt}`);
    }
  }
});

test("a finished brushing adds its sixteen critters and one brushing, and leaves the collection before it as it was", () => {
  const before = emptyCollection();
  const hunt = [0, 1, 0, 1, 2, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 9];
  const after = addHunt(before, hunt, 200);
  assert.equal(after.counts.reduce((a, b) => a + b, 0), SLOTS);
  assert.equal(after.counts[0], 7);
  assert.equal(after.counts[9], 1);
  assert.equal(after.brushings, 1);
  assert.equal(foundKinds(after), 4);
  assert.equal(foundKinds(before), 0);
  assert.equal(before.brushings, 0);
  // And the day: the first of a streak, and a second brushing that day changes nothing.
  assert.deepEqual(after.streak, { days: 1, last: 200 });
  assert.deepEqual(addHunt(after, hunt, 200).streak, { days: 1, last: 200 });
  assert.deepEqual(addHunt(after, hunt, 201).streak, { days: 2, last: 201 });
});

test("the end card shows a rare one, else the newest kind found, else nothing special", () => {
  const before: Collection = { counts: [4, 4, 4, ...new Array(KINDS - 3).fill(0)], brushings: 2, streak: { days: 0, last: -1 } };
  assert.deepEqual(bestCatch(before, [0, 1, 3, 2, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1]), { kind: 3, rare: false });
  assert.deepEqual(bestCatch(before, [0, 1, 3, 2, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 11]), { kind: 11, rare: true });
  assert.equal(bestCatch(before, [0, 1, 2, 0, 1, 2, 0, 1, 2, 0, 1, 2, 0, 1, 2, 0]), null);
  // The first brushing finds three kinds: the newest is the one that came by itself.
  assert.deepEqual(bestCatch(emptyCollection(), [0, 1, 0, 1, 0, 2, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]), { kind: 2, rare: false });
});

test("collections read back from storage are checked", () => {
  const good = { "0": { counts: [1, 2, 3, ...new Array(KINDS - 4).fill(0), 1], brushings: 2, streak: { days: 3, last: 20000 } } };
  assert.deepEqual(checkCollections(good), good);
  // Saved before there were 48 kinds and streaks: filled out, with no streak.
  assert.deepEqual(checkCollections({ "1": { counts: [5, 5, 5, 0, 0, 0, 0, 0, 0, 0, 0, 1], brushings: 4 } }), {
    "1": { counts: [5, 5, 5, 0, 0, 0, 0, 0, 0, 0, 0, 1, ...new Array(KINDS - 12).fill(0)], brushings: 4, streak: { days: 0, last: -1 } },
  });
  assert.deepEqual(checkCollections(null), {});
  assert.deepEqual(checkCollections("x"), {});
  assert.deepEqual(checkCollections({ x: good["0"], "1": { counts: "no", brushings: 1 }, "2": { counts: [], brushings: -1 } }), {});
  // Odd counts become 0, and a short list is filled out.
  assert.deepEqual(checkCollections({ "3": { counts: [2, -1, 1.5, "4"], brushings: 0 } }), { "3": { counts: [2, ...new Array(KINDS - 1).fill(0)], brushings: 0, streak: { days: 0, last: -1 } } });
});

test("every critter's Germ Log fact is two lines that fit beside its picture, and its name and number fit on one line", () => {
  // Text starts at x 17, beside the 14 px picture, and ends 1 px from the display's edge.
  const room = 71 - 17;
  for (const [k, species] of SPECIES.entries()) {
    assert.equal(species.fact.length, 2, species.name);
    for (const line of species.fact) {
      assert.ok(line.length > 0 && smallWidth(line) <= room, `${species.name}: "${line}" is ${smallWidth(line)} px`);
    }
    // The name, 3 px of space, then its number at the right edge.
    assert.ok(smallWidth(species.name) + 3 + smallWidth(numberOf(k)) <= room, `${species.name} and ${numberOf(k)}`);
    // The back display's half-size picture for a grid of many is 7 px square.
    assert.equal(species.mini.length, 7);
    for (const row of species.mini) assert.equal(row.length, 7);
  }
  // Numbers up to 48 kinds still leave room for a name of 33 px.
  assert.ok(33 + 3 + smallWidth(numberOf(47)) <= room);
});
