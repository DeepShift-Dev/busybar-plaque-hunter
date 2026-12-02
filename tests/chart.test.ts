// The sticker charts' rules (src/chart.ts). Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  MORNING,
  NIGHT,
  type Stickers,
  addSticker,
  checkStickers,
  count,
  dayOf,
  firstToBrush,
  halfAt,
  has,
  nextChild,
  prune,
  weekOf,
  weekdayOf,
} from "../src/chart.ts";

/** A moment on a bar 8 hours behind UTC (offset 480, as the emulator's Pacific time). */
const PACIFIC = 480;
const at = (iso: string): number => Date.parse(iso);

test("days follow the bar's own calendar, not UTC", () => {
  // 23:30 in California is already the next day in UTC.
  const late = at("2026-11-28T23:30:00-08:00");
  assert.equal(dayOf(late, PACIFIC), dayOf(at("2026-11-28T08:00:00-08:00"), PACIFIC));
  assert.equal(dayOf(late, 0), dayOf(late, PACIFIC) + 1);
});

test("28 November 2026 is a Saturday", () => {
  assert.equal(weekdayOf(dayOf(at("2026-11-28T12:00:00-08:00"), PACIFIC)), 6);
});

test("morning until three in the afternoon, night from then, and after midnight still last night", () => {
  const sat = dayOf(at("2026-11-28T12:00:00-08:00"), PACIFIC);
  assert.deepEqual(halfAt(at("2026-11-28T07:10:00-08:00"), PACIFIC), { day: sat, half: MORNING });
  assert.deepEqual(halfAt(at("2026-11-28T14:59:00-08:00"), PACIFIC), { day: sat, half: MORNING });
  assert.deepEqual(halfAt(at("2026-11-28T15:00:00-08:00"), PACIFIC), { day: sat, half: NIGHT });
  assert.deepEqual(halfAt(at("2026-11-28T20:15:00-08:00"), PACIFIC), { day: sat, half: NIGHT });
  assert.deepEqual(halfAt(at("2026-11-29T00:40:00-08:00"), PACIFIC), { day: sat, half: NIGHT });
  assert.deepEqual(halfAt(at("2026-11-29T04:00:00-08:00"), PACIFIC), { day: sat + 1, half: MORNING });
});

test("a week starts on Monday or Sunday", () => {
  const sat = dayOf(at("2026-11-28T12:00:00-08:00"), PACIFIC);
  const monday = weekOf(sat, 1);
  assert.equal(monday.length, 7);
  assert.equal(weekdayOf(monday[0]), 1);
  assert.equal(monday[5], sat);
  const sunday = weekOf(sat, 0);
  assert.equal(weekdayOf(sunday[0]), 0);
  assert.equal(sunday[6], sat);
  // A Sunday is the last day of a Monday week and the first of a Sunday week.
  assert.equal(weekOf(sat + 1, 1)[6], sat + 1);
  assert.equal(weekOf(sat + 1, 0)[0], sat + 1);
});

test("a sticker goes on once, for the right child and half-day", () => {
  const stickers: Stickers = {};
  assert.equal(addSticker(stickers, 1, 100, MORNING), true);
  assert.equal(addSticker(stickers, 1, 100, MORNING), false);
  assert.equal(has(stickers, 1, 100, MORNING), true);
  assert.equal(has(stickers, 1, 100, NIGHT), false);
  assert.equal(has(stickers, 0, 100, MORNING), false);
  addSticker(stickers, 1, 100, NIGHT);
  addSticker(stickers, 1, 101, NIGHT);
  assert.deepEqual(stickers["100"], [0, MORNING | NIGHT]);
  assert.equal(count(stickers, 1, [99, 100, 101]), 3);
  assert.equal(count(stickers, 0, [99, 100, 101]), 0);
});

test("the next child is the next one still without this half-day's sticker", () => {
  const stickers: Stickers = {};
  addSticker(stickers, 0, 50, NIGHT);
  addSticker(stickers, 2, 50, NIGHT);
  assert.equal(nextChild(stickers, 3, 0, 50, NIGHT), 1);
  assert.equal(firstToBrush(stickers, 3, 50, NIGHT), 1);
  addSticker(stickers, 1, 50, NIGHT);
  // Everyone has it: stay where we are.
  assert.equal(nextChild(stickers, 3, 1, 50, NIGHT), 1);
  assert.equal(firstToBrush(stickers, 3, 50, MORNING), 0);
  assert.equal(nextChild(stickers, 1, 0, 50, MORNING), 0);
});

test("two weeks are kept", () => {
  const stickers: Stickers = { "86": [1], "87": [2], "100": [3] };
  assert.equal(prune(stickers, 100), true);
  assert.deepEqual(Object.keys(stickers), ["87", "100"]);
  assert.equal(prune(stickers, 100), false);
});

test("saved stickers are checked as they are read", () => {
  assert.deepEqual(checkStickers(null), {});
  assert.deepEqual(checkStickers("x"), {});
  assert.deepEqual(checkStickers({ "100": [1, 2, 3, 7, 1], abc: [1], "101": "no", "102": [0, 0], "103": [1.5, 2] }), {
    "100": [1, 2, 3, 3],
    "103": [0, 2],
  });
});
