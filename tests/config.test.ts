// The settings and what they mean (src/config.ts). Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULTS, cleanName, readConfig } from "../src/config.ts";

test("no names: one chart, the week from Monday, sounds on", () => {
  assert.deepEqual(readConfig({ names: "", weekstart: "mon", sounds: true }), DEFAULTS);
  assert.deepEqual(readConfig({}), DEFAULTS);
});

test("names are split on commas, cleaned, and four at most", () => {
  const config = readConfig({ names: " Juno, Rafi ,, Zoë,Rémy, Bea ", weekstart: "sun", sounds: false });
  assert.deepEqual(config.names, ["Juno", "Rafi", "Zoe", "Remy"]);
  assert.equal(config.weekStart, 0);
  assert.equal(config.sounds, false);
});

test("a name keeps what the bar's fonts can draw", () => {
  assert.equal(cleanName("  Renée  "), "Renee");
  assert.equal(cleanName("Anna 🦷"), "Anna");
  assert.equal(cleanName("Bartholomew-James"), "Bartholome");
  assert.equal(cleanName("李"), "");
});

test("the Song setting: Hunt by default, Calm or Off; the old on and off become Hunt and Off", () => {
  assert.equal(DEFAULTS.song, "hunt");
  assert.equal(readConfig({ song: "calm" }).song, "calm");
  assert.equal(readConfig({ song: "off" }).song, "off");
  assert.equal(readConfig({ song: "hunt" }).song, "hunt");
  assert.equal(readConfig({ song: true }).song, "hunt");
  assert.equal(readConfig({ song: false }).song, "off");
  assert.equal(readConfig({ song: "loud" }).song, "hunt");
});
