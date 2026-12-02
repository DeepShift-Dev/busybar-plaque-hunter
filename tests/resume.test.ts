// A brushing left partway, kept and offered back (src/resume.ts, plan.ts restoredRun). Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { PART_MS, STEP_MS, clockText, leftMs, nextCue, restoredRun, resume, stageAt, stepAt } from "../src/plan.ts";
import { RESUME_WITHIN_MS, checkSaved, resumable, toSave } from "../src/resume.ts";
import { KINDS } from "../src/critters.ts";

const NOW = Date.parse("2026-11-28T19:30:00-08:00");
const names = ["Juno", "Rafi"];
/** The critters hiding in the run. */
const HUNT = [0, 1, 2, 3, 1, 0, 2, 1, 0, 2, 1, 0, 1, 2, 0, 9];

test("a run is kept from its second part on; the first part has nothing to keep", () => {
  assert.equal(toSave(1, names, 0, HUNT, NOW), null);
  assert.deepEqual(toSave(1, names, 2, HUNT, NOW), { child: 1, name: "Rafi", part: 2, at: NOW, critters: HUNT });
  assert.deepEqual(toSave(0, [], 3, HUNT, NOW), { child: 0, name: "", part: 3, at: NOW, critters: HUNT });
  assert.equal(toSave(0, names, 4, HUNT, NOW), null);
});

test("it is offered back within half an hour, to the same child in the same place", () => {
  const saved = toSave(1, names, 2, HUNT, NOW);
  assert.ok(resumable(saved, names, NOW + 60_000));
  assert.ok(resumable(saved, names, NOW + RESUME_WITHIN_MS));
  assert.ok(!resumable(saved, names, NOW + RESUME_WITHIN_MS + 1));
  assert.ok(!resumable(saved, names, NOW - 1000));
  assert.ok(!resumable(saved, ["Rafi", "Juno"], NOW + 1000));
  assert.ok(!resumable(saved, ["Juno"], NOW + 1000));
  assert.ok(!resumable(saved, [], NOW + 1000));
  assert.ok(resumable(toSave(0, [], 1, HUNT, NOW), [], NOW + 1000));
  assert.ok(!resumable(null, names, NOW));
});

test("what is read back is checked", () => {
  const good = { child: 0, name: "Juno", part: 1, at: NOW, critters: HUNT };
  assert.deepEqual(checkSaved(good), good);
  for (const junk of [null, 3, "x", {}, { ...good, child: -1 }, { ...good, name: 2 }, { ...good, part: 0 }, { ...good, part: 4 },
    { ...good, at: "x" }, { ...good, critters: undefined }, { ...good, critters: HUNT.slice(1) }, { ...good, critters: [...HUNT.slice(1), KINDS] },
    { child: 0, name: "Juno", part: 1, at: NOW }]) {
    assert.equal(checkSaved(junk), null, JSON.stringify(junk));
  }
});

test("going on brushes the part again from its beginning, on a whole second, with its moments ahead", () => {
  const run = restoredRun(1, 2, HUNT, NOW + 123);
  assert.deepEqual(run.critters, HUNT);
  assert.deepEqual(stageAt(run, NOW + 5000), { kind: "part", part: 2 });
  assert.equal(clockText(leftMs(run, NOW + 5000)), "01:00");
  for (const away of [10_000, 10_001, 10_456, 10_999]) {
    const copy = restoredRun(1, 2, HUNT, NOW);
    const later = NOW + away;
    resume(copy, later, (t) => Math.floor(t / 1000) * 1000);
    assert.equal(copy.pausedAt, null);
    assert.equal(copy.begins % 1000, 0);
    // Going on lands inside the part, never on the part before, and less than a second of it has gone.
    const partStart = copy.begins + 2 * PART_MS;
    assert.ok(partStart <= later && later - partStart < 1000, `${away}: ${later - partStart} ms in`);
    assert.deepEqual(stageAt(copy, later), { kind: "part", part: 2 });
    // Its first critter again: the first step, and the next moment is the part's step at 8 s.
    assert.equal(stepAt(copy, later), 0);
    assert.deepEqual(nextCue(copy, later), { kind: "step", at: copy.begins + 2 * PART_MS + STEP_MS });
  }
});
