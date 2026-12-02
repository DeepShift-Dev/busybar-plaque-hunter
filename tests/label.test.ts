// The top line beside the mouth while brushing (src/label.ts).
// Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { CATCH_WORDS, catchWord, healthAt, labelAt } from "../src/label.ts";
import { BOSS_SLOT, CATCH_MS, PARTS, PART_MS, PART_NAMES, STEPS, STEP_MS, newRun, pause } from "../src/plan.ts";
import { smallWidth } from "../src/widths.ts";

const second = (t: number): number => Math.floor(t / 1000) * 1000;
const run = () => newRun(0, new Array(PARTS * STEPS).fill(0), 10_000, second);

test("each part: its name, a catch word after each pop inside it, then the back teeth; the last critter is the boss", () => {
  const r = run();
  const at = (part: number, ms: number) => labelAt(r, r.begins + part * PART_MS + ms);
  for (let part = 0; part < PARTS; part += 1) {
    assert.deepEqual(at(part, 0), { text: PART_NAMES[part], tone: "part" }, "a new part keeps its name");
    assert.equal(at(part, STEP_MS + 100)?.tone, "catch");
    assert.deepEqual(at(part, STEP_MS + CATCH_MS), { text: PART_NAMES[part], tone: "part" });
    assert.equal(at(part, 2 * STEP_MS + 100)?.tone, "catch");
    assert.deepEqual(at(part, 2 * STEP_MS + CATCH_MS), { text: "Back teeth", tone: "back" });
    if (part < PARTS - 1) assert.deepEqual(at(part, 3 * STEP_MS + CATCH_MS), { text: "Back teeth", tone: "back" });
  }
  assert.deepEqual(at(PARTS - 1, 3 * STEP_MS), { text: "Boss!", tone: "boss" });
  assert.deepEqual(at(PARTS - 1, PART_MS - 1), { text: "Boss!", tone: "boss" });
  assert.equal(BOSS_SLOT, PARTS * STEPS - 1);
  assert.equal(labelAt(r, r.begins - 500), null);
  assert.equal(labelAt(r, r.begins + PARTS * PART_MS), null);
});

test("a pause holds the line it had", () => {
  const r = run();
  pause(r, r.begins + STEP_MS + 200, false);
  assert.equal(labelAt(r, r.begins + STEP_MS + 60_000)?.tone, "catch");
});

test("catch words fit beside the mouth and change from pop to pop", () => {
  for (const word of CATCH_WORDS) assert.ok(smallWidth(word) <= 42, word);
  assert.notEqual(catchWord(1, 0), catchWord(2, 0));
  assert.ok(smallWidth("Back teeth") <= 42 && smallWidth("Boss!") <= 42);
});

test("the boss's health drains over its step, and only the boss has any", () => {
  const r = run();
  const start = r.begins + 3 * PART_MS + 3 * STEP_MS;
  assert.equal(healthAt(r, start - 1), null);
  assert.equal(healthAt(r, start), 1);
  assert.equal(healthAt(r, start + 3000), 0.5);
  assert.ok((healthAt(r, start + 5999) ?? 1) < 0.01);
  assert.equal(healthAt(r, r.begins + 4 * PART_MS), null);
});
