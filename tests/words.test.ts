// The app's words fit their room on the displays, and are kind. Run: npm test
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { KINDS } from "../src/critters.ts";
import { BESIDE_BUTTON, chasedLine } from "../src/front.ts";
import { CARDS } from "../src/hints.ts";
import { SPECIES } from "../src/pictures.ts";
import { PART_NAMES } from "../src/plan.ts";
import { PRAISE, createPraise, createRandom } from "../src/words.ts";
import { fit, smallWidth } from "../src/widths.ts";

const FRONT = 72;
/** Text beside the sticker, the mouth and a hint's button starts at these x; 1 px of margin is kept at the right. */
const roomFrom = (x: number): number => FRONT - 1 - x;

test("the end card's and the Germ Log's lines fit beside the sticker or the critter", () => {
  const lines = [...PRAISE, "16 chased", "New critter!", "Rare critter!", "No critters yet", "Start to hunt", "Turn to look",
    `${KINDS} of ${KINDS} found`, "? ? ?", "Not found yet", "Rare: hiding"];
  for (let kind = 0; kind < KINDS; kind += 1) lines.push(SPECIES[kind].name, chasedLine(kind, 9999));
  for (const line of lines) assert.ok(smallWidth(line) <= roomFrom(17), `${line}: ${smallWidth(line)} px`);
});

test("the parts' names, the count-in, the pause and the resume card fit beside the mouth", () => {
  for (const line of [...PART_NAMES, "Get ready", "Paused", "Back: stop", "Resume", "Brushing"]) {
    assert.ok(smallWidth(line) <= roomFrom(29), `${line}: ${smallWidth(line)} px`);
  }
  assert.ok(29 + 9 + smallWidth("go on") <= FRONT - 1);
});

test("the tips fit beside their button: 56 px from x 15, as on every app's tip cards", () => {
  assert.equal(BESIDE_BUTTON, 15);
  assert.equal(roomFrom(BESIDE_BUTTON), 56);
  for (const card of [...CARDS.hint, ...CARDS.hint_pick]) {
    for (const line of [card.control, card.does]) assert.ok(smallWidth(line) <= 56, `${line}: ${smallWidth(line)} px`);
  }
});

test("widths are measured as the bar draws them", () => {
  assert.equal(smallWidth("Top left"), 25);
  assert.equal(smallWidth("Bottom right"), 42);
  assert.equal(smallWidth(""), 0);
  const long = fit("Maximilian", 33);
  assert.ok(smallWidth(long) <= 33 && "Maximilian".startsWith(long) && long.length < 10, long);
  assert.equal(fit("Juno", 33), "Juno");
});

test("praise is picked at random, never the same twice in a row", () => {
  const next = createPraise(createRandom(42));
  let last = "";
  const seen = new Set<string>();
  for (let i = 0; i < 200; i += 1) {
    const line = next();
    assert.notEqual(line, last);
    seen.add(line);
    last = line;
  }
  assert.equal(seen.size, PRAISE.length);
});

test("no text on the displays speaks of missed days, streaks or failing", () => {
  const unkind = /\b(miss(ed)?|streaks?|broke(n)?|fail(ed)?|forgot|lazy|bad|late)\b/i;
  for (const file of readdirSync(new URL("../src/", import.meta.url))) {
    if (!file.endsWith(".ts")) continue;
    const source = readFileSync(new URL(`../src/${file}`, import.meta.url), "utf8");
    // The words in quotes, not the comments around them.
    for (const match of source.matchAll(/"([^"\n]*)"|`([^`\n]*)`/g)) {
      const words = match[1] ?? match[2] ?? "";
      assert.ok(!unkind.test(words), `${file}: "${words}"`);
    }
  }
});
