// The song (src/song.ts, tools/make_sounds.py): each moment plays the right sound, and every phrase ends before the
// next one starts. Run: npm test
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { test } from "node:test";
import { PART_MS, STEPS, STEP_MS } from "../src/plan.ts";
import { SONG_STEPS, cueSound } from "../src/song.ts";

const SOUNDS = new URL("../src/sounds/", import.meta.url);
/** A sound's length in ms: 16-bit mono samples at 44100 a second. */
const lengthMs = (name: string): number => (statSync(new URL(`${name}.snd`, SOUNDS)).size / 2 / 44100) * 1000;

test("with a song on, a new part plays the song's first phrase with its chime in it, and each step the next phrase (its pop inside)", () => {
  assert.equal(cueSound("go", 0, "hunt"), "huntgo");
  assert.equal(cueSound("next", 0, "hunt"), "huntnext");
  assert.deepEqual([1, 2, 3].map((step) => cueSound("step", step, "hunt")), ["huntb", "huntc", "huntd"]);
  assert.equal(cueSound("go", 0, "calm"), "songgo");
  assert.equal(cueSound("next", 0, "calm"), "songnext");
  assert.deepEqual([1, 2, 3].map((step) => cueSound("step", step, "calm")), ["songb", "songc", "songd"]);
  assert.equal(cueSound("step", 4, "hunt"), null);
  assert.equal(cueSound("step", 4, "calm"), null);
});

test("the boss growls as it rises: in the hunt's last phrase, or alone with the song off; the calm song stays calm", () => {
  assert.equal(cueSound("step", 3, "hunt", true), "huntboss");
  assert.equal(cueSound("step", 3, "off", true), "boss");
  assert.equal(cueSound("step", 3, "calm", true), "songd");
  assert.equal(cueSound("step", 3, "hunt", false), "huntd");
});

test("with the song off, a new part plays its chime alone and a step its pop", () => {
  assert.equal(cueSound("go", 0, "off"), "go");
  assert.equal(cueSound("next", 0, "off"), "next");
  assert.deepEqual([1, 2, 3].map((step) => cueSound("step", step, "off")), ["pop", "pop", "pop"]);
});

test("every phrase of both songs ends before the next step or part begins, so the bar never cuts a note", () => {
  for (const [song, steps] of Object.entries(SONG_STEPS)) {
    assert.equal(steps.length, STEPS - 1, song);
    const first = song === "hunt" ? ["huntgo", "huntnext"] : ["songgo", "songnext"];
    for (const name of [...first, steps[0], steps[1]]) {
      const ms = lengthMs(name);
      assert.ok(ms < STEP_MS && ms > STEP_MS - 200, `${name}: ${ms} ms`);
    }
    const last = PART_MS - (STEPS - 1) * STEP_MS;
    for (const name of song === "hunt" ? [steps[2], "huntboss"] : [steps[2]]) {
      const d = lengthMs(name);
      assert.ok(d < last && d > last - 200, `${name}: ${d} ms of ${last}`);
    }
  }
});

test("sound.ts knows each sound's real length", () => {
  const source = readFileSync(new URL("../src/sound.ts", import.meta.url), "utf8");
  const table = source.slice(source.indexOf("const LASTS"), source.indexOf("};", source.indexOf("const LASTS")));
  const entries = [...table.matchAll(/(\w+): (\d+),/g)];
  assert.equal(entries.length, 20);
  for (const [, name, ms] of entries) assert.ok(Math.abs(lengthMs(name) - Number(ms)) <= 1, `${name}: ${ms} ms, file ${lengthMs(name)} ms`);
});
