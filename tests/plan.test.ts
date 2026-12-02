// The two minutes of brushing (src/plan.ts). Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { onTheSecond } from "../src/clock.ts";
import { BRUSH_MS, PART_MS, PART_NAMES, STEPS, STEP_MS, chasedAt, clockText, cues, endsAt, leftMs, newRun, nextCue, pause, resume, stageAt, stepAt, stepBegan } from "../src/plan.ts";

/** Sixteen critters, one a step (critters.ts plans them). */
const HUNT = [0, 1, 2, 0, 1, 2, 0, 1, 2, 0, 1, 2, 0, 1, 2, 0];

/** The bar's clock 300 ms ahead of the app's. */
const SKEW = 300;
const second = (t: number): number => onTheSecond(t, SKEW);
const onBarSecond = (t: number): boolean => (t + SKEW) % 1000 === 0;

test("the count-in lasts 2.5 to 3.5 seconds and ends on a whole second of the bar's clock", () => {
  for (const now of [1_000_000, 1_000_123, 1_000_499, 1_000_777]) {
    const run = newRun(0, HUNT, now, second);
    assert.ok(onBarSecond(run.begins));
    assert.ok(run.begins - now > 2500 && run.begins - now <= 3500, `${run.begins - now}`);
  }
});

test("a run counts in, brushes four parts of 30 seconds in order, and ends", () => {
  const run = newRun(0, HUNT, 0, second);
  const b = run.begins;
  assert.deepEqual(stageAt(run, b - 2500), { kind: "ready", count: 3 });
  assert.deepEqual(stageAt(run, b - 1500), { kind: "ready", count: 2 });
  assert.deepEqual(stageAt(run, b - 1), { kind: "ready", count: 1 });
  assert.deepEqual(stageAt(run, b), { kind: "part", part: 0 });
  assert.deepEqual(stageAt(run, b + PART_MS - 1), { kind: "part", part: 0 });
  assert.deepEqual(stageAt(run, b + PART_MS), { kind: "part", part: 1 });
  assert.deepEqual(stageAt(run, b + 3 * PART_MS + 5), { kind: "part", part: 3 });
  assert.deepEqual(stageAt(run, endsAt(run)), { kind: "done" });
  assert.deepEqual(PART_NAMES, ["Top left", "Top right", "Bottom right", "Bottom left"]);
});

test("every moment of a run falls on a whole second, in order", () => {
  const run = newRun(1, HUNT, 12_345, second);
  const all = cues(run);
  // The moments that only change the words beside the mouth: a catch word ends 1.5 s after each pop inside a part,
  // and the boss's health bar goes down every half second of the last step.
  const lines = all.filter((c) => c.kind === "line").map((c) => c.at - run.begins);
  assert.deepEqual(lines.slice(0, 3), [9500, 17_500, 25_500]);
  assert.equal(lines.filter((at) => at > 3 * PART_MS + 3 * STEP_MS).length, 11);
  for (let i = 1; i < all.length; i += 1) assert.ok(all[i].at > all[i - 1].at, "in order");
  const list = all.filter((c) => c.kind !== "line");
  const part = ["step", "step", "step"];
  assert.deepEqual(list.map((c) => c.kind), ["tick", "tick", "tick", "go", ...part, "next", ...part, "next", ...part, "next", ...part, "done"]);
  for (let i = 0; i < list.length; i += 1) {
    assert.ok(onBarSecond(list[i].at));
    if (i > 0) assert.ok(list[i].at > list[i - 1].at);
  }
  const go = list[3].at;
  const done = list[list.length - 1].at;
  assert.equal(done - go, BRUSH_MS);
  // In each part a critter pops and the next peeks out at 8, 16 and 24 s.
  assert.deepEqual(list.filter((c) => c.kind === "step").slice(0, 4).map((c) => c.at - go), [8000, 16_000, 24_000, PART_MS + 8000]);
  assert.equal(nextCue(run, go)?.kind, "step");
  assert.equal(nextCue(run, done), null);
});

test("a pause holds everything, and going on keeps the whole seconds without losing time", () => {
  const run = newRun(0, HUNT, 0, second);
  const t = run.begins + 41_200;
  assert.equal(leftMs(run, t), BRUSH_MS - 41_200);
  pause(run, t, true);
  assert.equal(run.pausedByBack, true);
  assert.equal(nextCue(run, t), null);
  assert.equal(leftMs(run, t + 60_000), BRUSH_MS - 41_200);
  assert.deepEqual(stageAt(run, t + 60_000), { kind: "part", part: 1 });
  resume(run, t + 9_750, second);
  assert.equal(run.pausedAt, null);
  assert.equal(run.pausedByBack, false);
  assert.equal(run.clock, 1);
  assert.ok(onBarSecond(run.begins));
  // Landing on the bar's whole seconds again adds less than a second, and takes none away.
  const left = leftMs(run, t + 9_750);
  assert.ok(left >= BRUSH_MS - 41_200 && left < BRUSH_MS - 41_200 + 1000, `${left}`);
  // 11.2 s into the second part, the next moment is its step at 16 s.
  assert.equal(nextCue(run, t + 9_750)?.kind, "step");
});

test("a part has four steps, a critter each: at 8, 16 and 24 s the next one comes, and a pause keeps its step", () => {
  const run = newRun(0, HUNT, 0, second);
  const b = run.begins;
  assert.equal(stepAt(run, b - 500), 0);
  assert.deepEqual([0, 7999, 8000, 15_999, 16_000, 24_000, 29_999].map((ms) => stepAt(run, b + ms)), [0, 0, 1, 1, 2, 3, 3]);
  assert.equal(stepAt(run, b + PART_MS), 0);
  assert.equal(stepAt(run, b + PART_MS + 17_000), 2);
  assert.equal(stepAt(run, endsAt(run)), 0);
  pause(run, b + 50_000, false);
  assert.equal(stepAt(run, b + 500_000), 2);
  assert.equal(STEPS * STEP_MS > PART_MS, true, "the last step lasts what is left of the part");
});

test("a pause just before the end of the count-in still gets its start chime", () => {
  const run = newRun(0, HUNT, 0, second);
  const t = run.begins - 200;
  pause(run, t, false);
  resume(run, t + 5_000, second);
  assert.ok(run.begins > t + 5_000);
  assert.equal(nextCue(run, t + 5_000)?.kind, "go");
});

test("times read as the display's clocks show them", () => {
  assert.equal(clockText(BRUSH_MS), "02:00");
  assert.equal(clockText(71_200), "01:12");
  assert.equal(clockText(9_000), "00:09");
  assert.equal(clockText(1), "00:01");
  assert.equal(clockText(0), "00:00");
});

test("a run knows where the step under way began, how many critters are chased out, and when it last went on", () => {
  const run = newRun(0, HUNT, 5_000, second);
  assert.equal(run.since, 5_000);
  assert.deepEqual(run.critters, HUNT);
  const b = run.begins;
  assert.equal(stepBegan(run, b - 1000), null);
  assert.equal(stepBegan(run, b + 100), b);
  assert.equal(stepBegan(run, b + PART_MS + 17_500), b + PART_MS + 16_000);
  assert.equal(stepBegan(run, b + PART_MS + 29_000), b + PART_MS + 24_000);
  assert.equal(stepBegan(run, endsAt(run)), null);
  assert.deepEqual([b - 500, b, b + 8_000, b + PART_MS + 24_100, endsAt(run)].map((t) => chasedAt(run, t)), [0, 0, 1, 7, 16]);
  pause(run, b + 9_000, false);
  resume(run, b + 20_000, second);
  assert.equal(run.since, b + 20_000);
  // The step under way began before the run went on: its critter is chased from where it is, not peeking out.
  assert.ok((stepBegan(run, b + 20_000) as number) < run.since);
});
