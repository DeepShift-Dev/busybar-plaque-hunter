// The bar's clock (src/clock.ts). Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { measureClock, offsetFromStamp, onTheSecond } from "../src/clock.ts";

test("the time zone comes from the bar's time stamp", () => {
  assert.equal(offsetFromStamp("2026-11-28T07:15:10-08:00"), 480);
  assert.equal(offsetFromStamp("2026-11-28T07:15:10+05:30"), -330);
  assert.equal(offsetFromStamp("2026-11-28T07:15:10Z"), 0);
  assert.equal(offsetFromStamp("2026-11-28T07:15:10"), null);
});

test("a moment maps to the latest whole second of the bar's clock", () => {
  assert.equal(onTheSecond(10_700, 300), 10_700);
  assert.equal(onTheSecond(10_699, 300), 9_700);
  assert.equal(onTheSecond(10_000, -250), 9_250);
});

test("measuring finds the skew where the bar's second changes, and the zone", async () => {
  const skew = 420;
  const stamp = (): string => {
    const t = new Date(Math.floor((Date.now() + skew) / 1000) * 1000 - 5 * 3_600_000);
    return `${t.toISOString().slice(0, 19)}-05:00`;
  };
  const clock = await measureClock(async () => stamp());
  assert.equal(clock.offset, 300);
  assert.ok(Math.abs(clock.skew - skew) < 150, `${clock.skew}`);
});

test("a bar that does not answer leaves the guess", async () => {
  const clock = await measureClock(async () => null);
  assert.equal(clock.skew, 0);
  assert.equal(clock.offset, new Date().getTimezoneOffset());
});

test("the measuring asks no more once the app has been left", async () => {
  let asked = 0;
  const clock = await measureClock(async () => {
    asked += 1;
    return "2026-11-26T07:40:00-08:00";
  }, () => asked >= 1);
  assert.equal(asked, 1);
  assert.deepEqual(clock, { skew: 0, offset: 480 });
});
