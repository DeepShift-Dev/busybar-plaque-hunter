// The back display's help lines (src/views.ts helpOf): every screen's two lines in the shared format, and wide
// enough for the room left of the status bar. Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { HELP_ROOM } from "../src/back.ts";
import { MORNING } from "../src/chart.ts";
import { DEFAULTS } from "../src/config.ts";
import { newRun, pause, restoredRun } from "../src/plan.ts";
import { type State, type View, TIPS_HELP, helpOf, inviteOf } from "../src/views.ts";
import { smallWidth } from "../src/widths.ts";

const NOW = Date.parse("2026-11-28T08:00:00-08:00");
const second = (t: number): number => Math.floor(t / 1000) * 1000;
const family = { ...DEFAULTS, names: ["Juno", "Rafi", "Tess", "Bea"] };
const finished = { child: 0, half: MORNING, praise: "Well done!", chased: 16, caught: null } as const;
const HUNT = [0, 1, 2, 0, 1, 2, 0, 1, 2, 0, 1, 2, 0, 1, 2, 0];

function state(over: Partial<State>): State {
  return {
    ready: true, view: "pick", config: family, picked: 0, page: 0, fact: false, stickers: {}, collections: {}, run: null, serial: 1, finished: null, card: null,
    clock: { skew: 0, offset: 480 }, now: NOW, nudge: 0, address: null, ...over,
  };
}

function everyScreen(): State[] {
  const out: State[] = [state({ card: { button: "start", control: "Start", does: "to brush" } })];
  for (const config of [family, DEFAULTS]) {
    const brushing = newRun(0, HUNT, NOW - 40_000, second);
    const paused = newRun(0, HUNT, NOW - 40_000, second);
    pause(paused, NOW, false);
    const views: [View, Partial<State>][] = [
      ["pick", {}],
      ["critters", {}],
      ["critters", { page: 5 }],
      ["critters", { page: 5, fact: true }],
      ["resume", { run: restoredRun(0, 2, HUNT, NOW) }],
      ["run", { run: newRun(0, HUNT, NOW, second) }],
      ["run", { run: brushing }],
      ["run", { run: paused }],
      ["cheer", { finished }],
      ["done", { finished }],
    ];
    for (const [view, over] of views) out.push(state({ config, view, ...over }));
  }
  return out;
}

const PAIR = /^(START|OK|TURN|HOLD [A-Z]+|BACK): [A-Z' ]+$/;
const ORDER = ["START", "OK", "TURN", "HOLD", "BACK"];

test("every screen has two help lines in the shared format: presses, then the wheel, then Back, which is always named", () => {
  for (const s of everyScreen()) {
    const [first, second] = helpOf(s);
    const pairs = [...first.split("   "), ...second.split("   ")];
    for (const pair of pairs) assert.match(pair, PAIR, `${s.view}: "${pair}"`);
    const controls = pairs.map((p) => p.split(":")[0].split(" ")[0]);
    const order = controls.map((c) => ORDER.indexOf(c));
    assert.deepEqual(order, [...order].sort((a, b) => a - b), `${s.view}: ${controls.join(", ")}`);
    assert.equal(controls[0], "START", `${s.view}: Start/Pause comes first`);
    assert.equal(controls.at(-1), "BACK", `${s.view}: Back is named last`);
    assert.ok(second.includes("BACK:"), `${s.view}: Back is on the second line`);
    assert.ok(!/BACK: BACK/.test(second), `${s.view}: Back says what it does`);
  }
});

test("every help line, and the line on where to type names, fits left of the status bar", () => {
  for (const s of everyScreen()) for (const line of helpOf(s)) assert.ok(smallWidth(line) <= HELP_ROOM, `${line}: ${smallWidth(line)} px`);
  for (const address of [null, "255.255.255.255"]) {
    for (const line of inviteOf(state({ config: DEFAULTS, address }))) assert.ok(smallWidth(line) <= HELP_ROOM, `${line}: ${smallWidth(line)} px`);
  }
});

test("the lines say what each control really does there", () => {
  assert.deepEqual(helpOf(state({ card: { button: "ok", control: "Press OK", does: "Germ Log" } })), TIPS_HELP);
  assert.deepEqual(helpOf(state({ view: "critters" })), ["START: BRUSH   OK: OPEN", "TURN: LOOK THROUGH   BACK: CLOSE"]);
  // A critter's page: OK flips it between the critter and its fact, the same words either way as the page cycles.
  assert.deepEqual(helpOf(state({ view: "critters", page: 3 })), ["START: BRUSH   OK: FLIP", "TURN: LOOK THROUGH   BACK: CLOSE"]);
  assert.deepEqual(helpOf(state({ view: "critters", page: 3, fact: true })), ["START: BRUSH   OK: FLIP", "TURN: LOOK THROUGH   BACK: CLOSE"]);
  assert.deepEqual(helpOf(state({ view: "run", run: newRun(0, HUNT, NOW - 40_000, second) })), ["START: PAUSE   OK: PAUSE", "BACK: PAUSE"]);
  assert.deepEqual(helpOf(state({ view: "run", run: newRun(0, HUNT, NOW, second) })), ["START: PAUSE   OK: PAUSE", "BACK: STOP"]);
  assert.deepEqual(helpOf(state({ view: "cheer", finished })), ["START: GO ON   OK: GO ON", "BACK: GO ON"]);
  assert.deepEqual(helpOf(state({ view: "resume", run: restoredRun(0, 1, HUNT, NOW) })), ["START: GO ON   OK: GO ON", "BACK: FORGET IT"]);
  assert.equal(helpOf(state({})).join(" / "), "START: BRUSH   OK: GERM LOG / TURN: WHO'S BRUSHING   BACK: LEAVE");
  assert.equal(helpOf(state({ config: DEFAULTS })).join(" / "), "START: BRUSH   OK: GERM LOG / TURN: GERM LOG   BACK: LEAVE");
});
