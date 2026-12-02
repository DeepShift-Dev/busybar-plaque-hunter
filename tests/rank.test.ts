// Hunter ranks (src/rank.ts).
// Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { RANKS, rankOf, rankedUp } from "../src/rank.ts";
import { smallWidth } from "../src/widths.ts";

test("ranks go up with brushings, from Rookie to Legend", () => {
  assert.equal(RANKS[0].from, 0);
  for (let i = 1; i < RANKS.length; i += 1) assert.ok(RANKS[i].from > RANKS[i - 1].from);
  assert.equal(RANKS[rankOf(0)].name, "Rookie");
  assert.equal(rankOf(3), 0);
  assert.equal(RANKS[rankOf(4)].name, "Scout");
  assert.equal(RANKS[rankOf(1000)].name, "Legend");
});

test("a brushing that reaches a rank says so once", () => {
  assert.equal(rankedUp(3, 4), 1);
  assert.equal(rankedUp(4, 5), null);
  assert.equal(rankedUp(0, 1), null);
  let ups = 0;
  for (let n = 0; n < 100; n += 1) if (rankedUp(n, n + 1) !== null) ups += 1;
  assert.equal(ups, RANKS.length - 1);
});

test("every rank's name fits a line beside a picture", () => {
  for (const rank of RANKS) assert.ok(smallWidth(rank.name) <= 31, rank.name);
});
