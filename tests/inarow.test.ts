// Days in a row (src/inarow.ts).
// Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { NO_STREAK, brushedOn, streakLine, streakOn } from "../src/inarow.ts";
import { smallWidth } from "../src/widths.ts";

test("brushing on days running adds a day; twice a day counts once; a missed day starts again", () => {
  let s = brushedOn(NO_STREAK, 100);
  assert.deepEqual(s, { days: 1, last: 100 });
  s = brushedOn(s, 100);
  assert.deepEqual(s, { days: 1, last: 100 });
  s = brushedOn(brushedOn(s, 101), 102);
  assert.deepEqual(s, { days: 3, last: 102 });
  assert.deepEqual(brushedOn(s, 104), { days: 1, last: 104 });
});

test("a streak holds until the day after its last brushing is over", () => {
  const s = { days: 4, last: 50 };
  assert.equal(streakOn(s, 50), 4);
  assert.equal(streakOn(s, 51), 4);
  assert.equal(streakOn(s, 52), 0);
  assert.equal(streakOn(NO_STREAK, 50), 0);
});

test("the streak's words fit beside a 14 px picture up to 99 days", () => {
  for (const days of [2, 9, 10, 99]) assert.ok(smallWidth(streakLine(days)) <= 54, streakLine(days));
});
