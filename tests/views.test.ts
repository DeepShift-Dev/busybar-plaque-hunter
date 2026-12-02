// What the displays show in each state (src/views.ts, src/front.ts, src/back.ts). Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Element } from "../src/bar.ts";
import { MORNING, NIGHT, type Stickers, dayOf } from "../src/chart.ts";
import { DEFAULTS } from "../src/config.ts";
import { type Collections, KINDS } from "../src/critters.ts";
import { createTurns, nameRoom } from "../src/front.ts";
import { SPECIES } from "../src/pictures.ts";
import { PART_MS, PART_NAMES, STEP_MS, newRun, pause, restoredRun, resume } from "../src/plan.ts";
import { COUNT_ROOM, LABEL_ROOM, labelFont } from "../src/back.ts";
import { MOST_PER_DRAW } from "../src/screen.ts";
import { type State, backOf, frontOf } from "../src/views.ts";
import { largeWidth, smallWidth } from "../src/widths.ts";

const NOW = Date.parse("2026-11-28T08:00:00-08:00");
const clock = { skew: 0, offset: 480 };
const today = dayOf(NOW, 480);
const stickers: Stickers = { [String(today)]: [MORNING, MORNING | NIGHT, 0, 0], [String(today - 1)]: [NIGHT] };
const family = { ...DEFAULTS, names: ["Juno", "Rafi", "Tess", "Bea"] };
/** The critters hiding in a run: a different kind in each slot of the first part, so each is told apart. */
const HUNT = [0, 1, 2, 3, 4, 5, 6, 7, 8, 0, 1, 2, 3, 4, 5, 9];
/** Juno has found four kinds, one of them rare; Rafi none. */
const counts = SPECIES.map((_, k) => (k < 3 ? 5 + k : k === 9 ? 1 : 0));
const collections: Collections = { "0": { counts, brushings: 6, streak: { days: 3, last: today } } };
const second = (t: number): number => Math.floor(t / 1000) * 1000;

function state(over: Partial<State>): State {
  return {
    ready: true, view: "pick", config: family, picked: 0, page: 0, fact: false, stickers, collections, run: null, serial: 1, finished: null, card: null, clock, now: NOW,
    nudge: 0, address: null, bursting: false, rankCard: false, ...over,
  };
}

/** The front's texts start where they are drawn and must end inside the display, 1 px from its edge. */
function checkFront(elements: readonly Element[]): void {
  const ids = new Set<string>();
  for (const e of elements) {
    assert.ok(!ids.has(e.id), `two elements are ${e.id}`);
    ids.add(e.id);
    assert.notEqual(e.display, "back");
    if (e.type === "text" && e.font === "small") assert.ok((e.x ?? 0) + smallWidth(e.text) <= 71, `${e.text} runs off the display`);
  }
}

function checkBack(elements: readonly Element[]): void {
  assert.ok(elements.length <= MOST_PER_DRAW + 2, `${elements.length} back elements`);
  for (const e of elements) {
    assert.equal(e.display, "back");
    assert.ok(e.id.startsWith("b"), `${e.id} shares the front's ids`);
  }
}

test("every screen keeps to the display and its ids apart", () => {
  const turns = createTurns();
  const run = newRun(1, HUNT, NOW - 50_000, second);
  const paused = { ...run };
  pause(paused, NOW, true);
  const states: State[] = [
    state({}),
    state({ config: DEFAULTS }),
    state({ view: "critters", picked: 1 }),
    state({ view: "critters", page: 0 }),
    state({ view: "critters", page: 10 }),
    state({ view: "critters", page: 12, config: DEFAULTS }),
    ...SPECIES.map((_, k) => state({ view: "critters", page: k + 1, fact: true })),
    ...SPECIES.map((_, k) => state({ view: "critters", page: k + 1, picked: 1 })),
    state({ view: "run", run }),
    state({ view: "run", run: newRun(0, HUNT, NOW, second) }),
    state({ view: "run", run: paused }),
    state({ view: "cheer", finished: { child: 0, half: MORNING, praise: "Great brushing!", chased: 16, caught: null, boss: 9, rankUp: null, streak: 0 } }),
    state({ view: "done", finished: { child: 0, half: NIGHT, praise: "Great brushing!", chased: 16, caught: null, boss: 9, rankUp: null, streak: 0 } }),
    state({ view: "done", finished: { child: 0, half: NIGHT, praise: "Great brushing!", chased: 16, caught: { kind: 10, rare: true }, boss: 10, rankUp: 2, streak: 4 } }),
    state({ card: { button: "turn", control: "Turn", does: "who's brushing" } }),
    state({ ready: false }),
    state({ view: "resume", run: restoredRun(2, 2, HUNT, NOW) }),
    state({ view: "resume", config: DEFAULTS, run: restoredRun(0, 1, HUNT, NOW), address: "255.255.255.255" }),
    state({ config: DEFAULTS, address: "255.255.255.255" }),
    state({ view: "run", run, nudge: 1 }),
    state({ view: "cheer", bursting: true, finished: { child: 0, half: MORNING, praise: "Great brushing!", chased: 16, caught: null, boss: 47, rankUp: null, streak: 0 } }),
    state({ view: "done", rankCard: true, finished: { child: 0, half: NIGHT, praise: "Great brushing!", chased: 16, caught: null, boss: 9, rankUp: 4, streak: 99 } }),
    state({ view: "done", finished: { child: 0, half: NIGHT, praise: "Great brushing!", chased: 16, caught: null, boss: 9, rankUp: null, streak: 99 } }),
    state({ view: "run", run: newRun(0, HUNT, NOW - 3000 - 2 * STEP_MS - 2000, second) }),
    state({ view: "run", run: newRun(0, HUNT, NOW - 3000 - 4 * PART_MS + 3000, second) }),
  ];
  for (const s of states) {
    checkFront(frontOf(s, turns));
    checkBack(backOf(s).build());
  }
});

test("a long name shows whole on the start screen: today's stickers stand small at the edge", () => {
  // A made-up name of ten letters, the longest a name is kept (config.ts), with four children and with one.
  const long = "Wendelmora";
  assert.equal(long.length, 10);
  assert.equal(smallWidth(long), 40);
  assert.ok(smallWidth(long) <= nameRoom(4) && nameRoom(4) === 41 && nameRoom(1) === 43);
  const front = frontOf(state({ config: { ...family, names: [long, "Rafi", "Tess", "Bea"] } }), createTurns());
  const top = front.find((e) => e.id === "top");
  assert.ok(top?.type === "text" && top.text === long, "not shortened");
  const today = front.find((e) => e.id === "today");
  assert.ok(today !== undefined && (today.x ?? 0) >= (top.x ?? 0) + smallWidth(long) + 2, "clear of the name");
});

test("the back display's chart keeps its label clear of the title, whole, with a long name", () => {
  const long = { ...family, names: ["Wendelmora", "Rafi", "Tess", "Bea"] };
  const streaky: Collections = { "0": { counts, brushings: 6, streak: { days: 99, last: today } } };
  const label = (over: Partial<State>): string => {
    const e = backOf(state(over)).build().find((x) => x.id === "bcount");
    return e?.type === "text" ? e.text : "";
  };
  assert.equal(label({ config: long, collections: streaky }), "99 DAYS IN A ROW");
  assert.equal(label({ config: long, picked: 1 }), "RAFI: 2 STICKERS");
  assert.equal(label({ collections: streaky }), "JUNO: 99 DAYS IN A ROW");
  for (const over of [{ config: long, collections: streaky }, { collections: streaky }, { config: long }]) {
    assert.ok(smallWidth(label(over)) <= COUNT_ROOM, label(over));
  }
});

test("the start screen shows the picked child and today's stickers", () => {
  const front = frontOf(state({ picked: 1 }), createTurns());
  const top = front.find((e) => e.id === "top");
  assert.ok(top !== undefined && top.type === "text" && top.text === "Rafi");
  // With one chart, the hunter's rank where the name would be (six brushings: Scout), and the headband in its colour.
  const single = frontOf(state({ config: DEFAULTS }), createTurns());
  const one = single.find((e) => e.id === "top");
  assert.ok(one !== undefined && one.type === "text" && one.text === "Scout");
  assert.ok(single.some((e) => e.type === "animation" && e.path === "animations/tooth1.anim"));
  assert.ok(frontOf(state({ picked: 1 }), createTurns()).some((e) => e.type === "animation" && e.path === "animations/tooth0.anim"));
});

test("brushing shows the part, the countdown to the end, and a pause shows how to go on or stop", () => {
  const run = newRun(0, HUNT, NOW - 40_000, second);
  const front = frontOf(state({ view: "run", run }), createTurns());
  const top = front.find((e) => e.id === "top");
  assert.ok(top?.type === "text" && top.text === "Top right");
  const time = front.find((e) => e.type === "countdown");
  assert.ok(time?.type === "countdown" && Number(time.timestamp) === Math.round((run.begins + 120_000) / 1000));
  pause(run, NOW, true);
  const stopped = frontOf(state({ view: "run", run }), createTurns());
  // "Back: stop", with Back in button blue and the rest in amber right after it.
  const back0 = stopped.find((e) => e.id === "top");
  const rest = stopped.find((e) => e.id === "top_1");
  assert.ok(back0?.type === "text" && back0.text === "Back" && back0.color === "#66CCFFFF");
  assert.ok(rest?.type === "text" && rest.text === ": stop" && rest.color === "#FFB020FF");
  assert.equal(rest.x, (back0.x ?? 0) + smallWidth("Back") + 1);
  assert.ok(!stopped.some((e) => e.type === "countdown"));
  const back = backOf(state({ view: "run", run })).build();
  assert.ok(back.some((e) => e.type === "text" && e.text === "PART 2 OF 4"));
});

test("the back display's key changes only with what it shows", () => {
  const a = backOf(state({})).key;
  assert.equal(backOf(state({ now: NOW + 5000 })).key, a);
  assert.notEqual(backOf(state({ picked: 2 })).key, a);
});

test("a new picture under the other id starts it from its first frame; the same one keeps playing", () => {
  const turns = createTurns();
  assert.equal(turns("mouth", "a"), "mouth0");
  assert.equal(turns("mouth", "a"), "mouth0");
  assert.equal(turns("mouth", "b"), "mouth1");
  assert.equal(turns("mouth", "c"), "mouth0");
});

test("a brushing left partway is offered back: the mouth at its part, the child, Resume", () => {
  const run = restoredRun(1, 2, HUNT, NOW);
  const front = frontOf(state({ view: "resume", run }), createTurns());
  assert.ok(front.some((e) => e.type === "text" && e.id === "top" && e.text === "Rafi"));
  assert.ok(front.some((e) => e.type === "text" && e.text === "Resume"));
  assert.ok(front.some((e) => e.type === "animation" && e.path === "animations/brush2.anim" && e.section === "st0"));
  // The part's first critter, waiting to be chased again.
  assert.ok(front.some((e) => e.type === "animation" && e.path === `animations/crit${HUNT[8]}p2.anim` && e.section === "still"));
  const back = backOf(state({ view: "resume", run })).build();
  assert.ok(back.some((e) => e.type === "text" && e.text === "Rafi: resume?"));
  assert.ok(back.some((e) => e.type === "text" && e.text === "Bottom right"));
  assert.ok(back.some((e) => e.type === "text" && e.text === "01:00"));
  assert.ok(back.some((e) => e.type === "text" && e.text === "BACK: FORGET IT"));
});

test("a turn with nothing to do nudges the front's top line 1 px, and only that line", () => {
  const run = newRun(0, HUNT, NOW - 40_000, second);
  const still = frontOf(state({ view: "run", run }), createTurns());
  const nudged = frontOf(state({ view: "run", run, nudge: -1 }), createTurns());
  for (const e of nudged) {
    const before = still.find((o) => o.id === e.id);
    assert.ok(before !== undefined);
    assert.equal(e.x, (before.x ?? 0) + (e.id === "top" ? -1 : 0));
  }
});

test("with one chart the back display says where to type the names: the bar's address, or its web page", () => {
  const texts = (s: State): string[] => backOf(s).build().flatMap((e) => (e.type === "text" ? [e.text] : []));
  assert.ok(texts(state({ config: DEFAULTS, address: "192.168.1.20" })).includes("192.168.1.20 > Apps > Plaque Hunter"));
  assert.ok(texts(state({ config: DEFAULTS })).includes("the bar's web page > Apps > Plaque Hunter"));
  assert.ok(!texts(state({ address: "192.168.1.20" })).some((t) => t.includes("Apps > Plaque Hunter")));
});

test("the chart's rows end above the help lines, four children or one", () => {
  for (const config of [family, DEFAULTS]) {
    const back = backOf(state({ config, address: "255.255.255.255" })).build();
    for (const e of back) {
      if (e.id.startsWith("bhelp")) continue;
      const bottom = e.type === "rectangle" ? (e.y ?? 0) + (e.height ?? 0) : e.type === "xpmbitmap" ? (e.y ?? 0) + 9 : e.type === "text" ? (e.y ?? 0) + 8 : 0;
      assert.ok(bottom <= 64, `${e.id} reaches row ${bottom}`);
    }
  }
});

/** The front's animations: file and section, and whether they loop. */
function plays(s: State, turns = createTurns()): { id: string; play: string }[] {
  return frontOf(s, turns).flatMap((e) => (e.type === "animation" ? [{ id: e.id, play: `${e.path.slice(11, -5)} ${e.section}${e.loop ? " loop" : ""}` }] : []));
}

test("while brushing, the step's critter peeks out over the brush and the one before pops; a pause holds both still", () => {
  const run = newRun(0, HUNT, NOW - 60_000, second);
  const into = (ms: number): State => state({ view: "run", run, now: run.begins + ms });
  assert.deepEqual(plays(into(1000)).map((p) => p.play), ["brush0 s0", `crit${HUNT[0]}p0 go`]);
  assert.deepEqual(plays(into(STEP_MS + 1000)).map((p) => p.play), ["brush0 s1", `crit${HUNT[1]}p0 go`, `crit${HUNT[0]}p0 pop`]);
  // The part's last two critters hide in its back teeth, and the brush goes there.
  assert.deepEqual(plays(into(2 * STEP_MS + 1000)).map((p) => p.play), ["brush0 s2", `crit${HUNT[2]}p0 backgo`, `crit${HUNT[1]}p0 pop`]);
  assert.deepEqual(plays(into(3 * STEP_MS + 1000)).map((p) => p.play), ["brush0 s3", `crit${HUNT[3]}p0 backgo`, `crit${HUNT[2]}p0 backpop`]);
  // A new part: the last critter of the part before pops where it was, in that part's back teeth.
  assert.deepEqual(plays(into(PART_MS + 500)).map((p) => p.play), ["brush1 s0", `crit${HUNT[4]}p1 go`, `crit${HUNT[3]}p0 backpop`]);
  // The last critter is the boss.
  assert.deepEqual(plays(into(3 * PART_MS + 25_000)).map((p) => p.play), ["brush3 s3", `boss${HUNT[15]} go`, `crit${HUNT[14]}p3 backpop`]);
  pause(run, run.begins + 2 * PART_MS + 9000, false);
  assert.deepEqual(plays(into(2 * PART_MS + 60_000)).map((p) => p.play), ["brush2 st1", `crit${HUNT[9]}p2 still`]);
});

test("beside the mouth: the part, a catch word after a pop, the back teeth, and the boss with its health bar", () => {
  const run = newRun(0, HUNT, NOW - 60_000, second);
  const at = (ms: number): Element[] => frontOf(state({ view: "run", run, now: run.begins + ms }), createTurns());
  const top = (ms: number): string | undefined => {
    const e = at(ms).find((x) => x.id === "top");
    return e?.type === "text" ? e.text : undefined;
  };
  assert.equal(top(1000), "Top left");
  assert.ok(["Gotcha!", "Zapped!", "Got one!", "Scrubbed!", "Busted!", "Popped!", "Nailed it!"].includes(top(STEP_MS + 500) ?? ""));
  assert.equal(top(2 * STEP_MS + 2000), "Back teeth");
  assert.equal(top(PART_MS + 500), "Top right");
  assert.equal(top(3 * PART_MS + 25_000), "Boss!");
  const bar = (ms: number): number | undefined => {
    const e = at(ms).find((x) => x.id === "hp");
    return e?.type === "rectangle" ? e.width : undefined;
  };
  const full = bar(3 * PART_MS + 3 * STEP_MS + 10) ?? 0;
  assert.ok(full > 15, `${full}`);
  assert.ok((bar(3 * PART_MS + 3 * STEP_MS + 3000) ?? 0) < full);
  assert.equal(bar(3 * PART_MS + 25_000 - 8000), undefined, "no bar before the boss");
  assert.ok(at(3 * PART_MS + 3 * STEP_MS + 5990).some((e) => e.id === "hpbg"));
});

test("after a pause the step under way goes on with its critter chased, not peeking out again nor popping the last one", () => {
  const run = newRun(0, HUNT, NOW - 60_000, second);
  pause(run, run.begins + 11_000, false);
  resume(run, run.begins + 20_000, second);
  const at = (t: number): State => state({ view: "run", run, now: t });
  assert.deepEqual(plays(at(run.since + 200)).map((p) => p.play), ["brush0 l1 loop", `crit${HUNT[1]}p0 chase loop`]);
  // The next step begins while it moves: its critter peeks out, and the one before pops.
  assert.deepEqual(plays(at(run.begins + 2 * STEP_MS + 300)).map((p) => p.play), ["brush0 s2", `crit${HUNT[2]}p0 backgo`, `crit${HUNT[1]}p0 pop`]);
});

test("the brush and the critter start again together at each step, so they play frame-locked", () => {
  const run = newRun(0, HUNT, NOW - 60_000, second);
  const turns = createTurns();
  const ids = (ms: number): string[] => plays(state({ view: "run", run, now: run.begins + ms }), turns).map((p) => p.id);
  const first = ids(1000);
  assert.deepEqual(ids(5000), first, "the same step keeps playing");
  const next = ids(STEP_MS + 1000);
  assert.notEqual(next[0], first[0]);
  assert.notEqual(next[1], first[1]);
});

test("beside the back display's mouth, the part's name and the line under it fit their room", () => {
  for (const name of [...PART_NAMES, "Get ready"]) {
    const font = labelFont(name);
    // The normal font is narrower: "Bottom right" is 59 px in it (tools/make_widths.py's font_widths).
    assert.ok(font === "normal" || largeWidth(name) <= LABEL_ROOM, name);
  }
  assert.equal(labelFont("Top right"), "large");
  assert.equal(labelFont("Bottom right"), "normal");
  const run = newRun(0, HUNT, NOW - 60_000, second);
  const sub = (ms: number): string | undefined => {
    const e = backOf(state({ view: "run", run, now: run.begins + ms })).build().find((x) => x.id === "bsub");
    return e?.type === "text" ? e.text : undefined;
  };
  assert.equal(sub(1000), "PART 1 OF 4");
  assert.equal(sub(2 * STEP_MS + 1000), "BACK TEETH");
  assert.equal(sub(3 * PART_MS + 25_000), "BOSS!");
  for (const s of ["PART 1 OF 4", "BACK TEETH", "BOSS!", "TWO MINUTES"]) assert.ok(smallWidth(s) <= LABEL_ROOM, s);
});

test("the back display counts the critters chased out while brushing", () => {
  const run = newRun(0, HUNT, NOW - 60_000, second);
  const chased = (ms: number): string | undefined => {
    const e = backOf(state({ view: "run", run, now: run.begins + ms })).build().find((x) => x.id === "bchased");
    return e?.type === "text" ? e.text : undefined;
  };
  assert.equal(chased(-1000), undefined);
  assert.equal(chased(1000), "0 CHASED");
  assert.equal(chased(PART_MS + 17_000), "6 CHASED");
});

test("the Germ Log: how many are found first, then each kind with its name, number and count, or its shape; OK shows its fact", () => {
  const texts = (s: State): string[] => frontOf(s, createTurns()).flatMap((e) => (e.type === "text" ? [e.text] : []));
  const book = (page: number, picked = 0, fact = false): State => state({ view: "critters", page, picked, fact });
  assert.deepEqual(texts(book(0)), [`4 of ${KINDS} found`, "Turn", "to look"]);
  const turnWord = frontOf(book(0), createTurns()).find((e) => e.type === "text" && e.text === "Turn");
  assert.ok(turnWord?.type === "text" && turnWord.color === "#66CCFFFF");
  // The newest kind found bobs beside it.
  assert.deepEqual(plays(book(0)).map((p) => p.play), ["pet9 default loop"]);
  assert.deepEqual(texts(book(2)), ["Snib", "No.2", "6 chased"]);
  assert.deepEqual(plays(book(2)).map((p) => p.play), ["pet1 default loop"]);
  const snib = frontOf(book(2), createTurns()).find((e) => e.id === "top");
  assert.ok(snib?.type === "text" && snib.color === `${SPECIES[1].color}FF`);
  assert.deepEqual(texts(book(10)), ["Goldnib", "No.10", "Rare! 1 chased"]);
  assert.deepEqual(texts(book(5)), ["? ? ?", "No.5", "Not found yet"]);
  assert.ok(frontOf(book(5), createTurns()).some((e) => e.type === "xpmbitmap" && e.id === "shape"));
  assert.deepEqual(texts(book(11)), ["? ? ?", "No.11", "Rare: hiding"]);
  // OK: the fact, beside the same critter; one not found yet says how to learn it.
  assert.deepEqual(texts(book(2, 0, true)), [...SPECIES[1].fact]);
  assert.deepEqual(plays(book(2, 0, true)).map((p) => p.play), ["pet1 default loop"]);
  assert.deepEqual(texts(book(5, 0, true)), ["Chase one to", "learn more"]);
  // Rafi has none yet.
  assert.deepEqual(texts(book(0, 1)), ["No critters yet", "Start", "to hunt"]);
});

test("the Germ Log on the back: the whole collection on its first page, the open critter's page after it", () => {
  const first = backOf(state({ view: "critters", page: 0 })).build();
  const count = first.find((e) => e.id === "bcount");
  assert.ok(count?.type === "text" && count.text === `JUNO: 4 OF ${KINDS}`);
  const title = first.find((e) => e.id === "btitle");
  assert.ok(title?.type === "text" && title.text === "Germ Log");
  assert.ok(first.some((e) => e.id === "bgrid0"));
  const page = backOf(state({ view: "critters", page: 2 })).build();
  assert.ok(page.some((e) => e.id === "bpic"));
  const name = page.find((e) => e.id === "bname");
  assert.ok(name?.type === "text" && name.text === "Snib");
  assert.notEqual(backOf(state({ view: "critters", page: 3 })).key, backOf(state({ view: "critters", page: 2 })).key);
  const one = backOf(state({ view: "critters", config: DEFAULTS })).build().find((e) => e.id === "bcount");
  assert.ok(one?.type === "text" && one.text === `4 OF ${KINDS} FOUND`);
});

test("the end card shows a new or rare critter by name, or else the sticker and how many were chased", () => {
  const card = (caught: { kind: number; rare: boolean } | null): Element[] =>
    frontOf(state({ view: "done", finished: { child: 0, half: MORNING, praise: "Well done!", chased: 16, caught, boss: 9, rankUp: null, streak: 0 } }), createTurns());
  const text = (els: Element[], id: string): string | undefined => {
    const e = els.find((x) => x.id === id);
    return e?.type === "text" ? e.text : undefined;
  };
  const fresh = card({ kind: 3, rare: false });
  assert.equal(text(fresh, "top"), "New critter!");
  assert.equal(text(fresh, "bottom"), "Bloop");
  assert.ok(fresh.some((e) => e.type === "animation" && e.path === "animations/pet3.anim"));
  assert.equal(text(card({ kind: 11, rare: true }), "top"), "Rare critter!");
  const plain = card(null);
  assert.equal(text(plain, "top"), "Well done!");
  assert.equal(text(plain, "bottom"), "16 chased");
  assert.ok(plain.some((e) => e.type === "animation" && e.path === "animations/sun.anim"));
});

test("a nudge moves every part of a top line cut for its blue control name", () => {
  const run = newRun(0, HUNT, NOW - 60_000, second);
  pause(run, run.begins + 40_000, true);
  const still = frontOf(state({ view: "run", run }), createTurns());
  const nudged = frontOf(state({ view: "run", run, nudge: 1 }), createTurns());
  for (const id of ["top", "top_1"]) {
    const a = still.find((e) => e.id === id);
    const b = nudged.find((e) => e.id === id);
    assert.ok(a?.type === "text" && b?.type === "text");
    assert.equal(b.x, (a.x ?? 0) + 1, id);
  }
});
