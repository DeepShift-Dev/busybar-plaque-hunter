// The screen against a stand-in bar (src/screen.ts). Run: npm test
//
// Firmware 1.5.1 answers 409 to every draw and clear of an app while a BUSY or custom timer runs or is paused. The
// emulator has only 1.4.1 and 1.3.1, so the refusal is played here by a stand-in: the screen must not report it,
// must not get stuck, and must leave both displays showing the newest frame, whole, once the timer ends.
import assert from "node:assert/strict";
import { mock, test } from "node:test";
import type { Element } from "../src/bar.ts";
import { refused } from "../src/bar.ts";
import { type Displays, type Frame, ERROR_RETRY_MS, MOST_PER_DRAW, OFF_X, RETRY_MS, clearsOnBack, createScreen } from "../src/screen.ts";

function standIn() {
  const shown = new Map<string, string>();
  const calls: string[] = [];
  const sizes: number[] = [];
  let timer = false;
  const no = (words: string): Error => Object.assign(new Error(`answered 409: {"error":"${words}"}`), { status: 409 });
  const displays: Displays = {
    async draw(_app, elements, led) {
      calls.push(`draw ${elements.map((e) => e.id).join(",")}${led === undefined ? "" : ` ${led}`}`);
      sizes.push(elements.length);
      if (timer) throw no("Not drawn due to low priority");
      for (const element of elements) shown.set(element.id, JSON.stringify(element));
    },
    async clear(_app, ids) {
      calls.push(ids === undefined ? "clear all" : `clear ${ids.join(",")}`);
      if (timer) throw no("not cleared due to low priority");
      if (ids === undefined) shown.clear();
      else for (const id of ids) shown.delete(id);
    },
  };
  return {
    displays,
    shown,
    calls,
    sizes,
    set timer(on: boolean) {
      timer = on;
    },
  };
}

const rect = (id: string, x = 0): Element => ({
  id,
  type: "rectangle",
  x,
  y: 0,
  width: 1,
  height: 1,
  fill: "solid",
  fill_colors: ["#FFFFFFFF"],
  border_width: 0,
  align: "top_left",
});

const frame = (front: Element[], backKey = "chart", back: Element[] = [{ ...rect("bchart"), display: "back" }], led?: string): Frame => ({
  front,
  backKey,
  back: () => back,
  led,
});

const settle = async (): Promise<void> => {
  for (let i = 0; i < 60; i += 1) await Promise.resolve();
};

test("a refusal is told apart from other failures", () => {
  assert.equal(refused(Object.assign(new Error("answered 409"), { status: 409 })), true);
  assert.equal(refused(new Error("Not drawn due to low priority")), true);
  assert.equal(refused(new Error("socket error")), false);
  assert.equal(refused(null), false);
});

test("only changed elements are sent, the front before the back, the back only when its key changes", async () => {
  const bar = standIn();
  const screen = createScreen("app", bar.displays, () => assert.fail("nothing to report"));
  screen.show(frame([rect("a"), rect("b")]));
  await settle();
  screen.show(frame([rect("a"), rect("c")]));
  await settle();
  assert.deepEqual(bar.calls, ["draw a,b", "draw bchart", "draw b,c", "clear b"]);
  let built = 0;
  const counted: Frame = { front: [rect("a"), rect("c")], backKey: "chart", back: () => (built++, []) };
  screen.show(counted);
  await settle();
  assert.equal(built, 0);
});

test("one request swaps the screen: what went is moved off the display with the new, and cleared after", async () => {
  const sent: Element[][] = [];
  const bar = standIn();
  const draw = bar.displays.draw;
  bar.displays.draw = async (app, elements, led) => {
    sent.push([...elements]);
    return draw(app, elements, led);
  };
  const screen = createScreen("app", bar.displays, () => assert.fail("nothing to report"));
  const word = (id: string, value: string): Element => ({ id, type: "text", text: value, font: "small", color: "#FFFFFFFF", x: 17, y: 0, align: "top_left" });
  screen.show(frame([word("top", "Juno"), rect("go", 17), word("bottom", "brush")], "pick", [{ ...rect("bpick"), display: "back" }]));
  await settle();
  bar.calls.length = 0;
  sent.length = 0;
  // My stickers: the words go, a box and the week come, and the back's chart changes.
  screen.show(frame([rect("todaybox", 30), rect("week", 3)], "week", [{ ...rect("bweek"), display: "back" }]));
  await settle();
  assert.deepEqual(bar.calls, ["draw top,go,bottom,todaybox,week", "draw bpick,bweek", "clear top,go,bottom,bpick"]);
  // The first request has every old front element, as it was but off the display, and the new ones in place.
  const first = sent[0] as { id: string; x: number; type: string; text?: string }[];
  assert.deepEqual(first.slice(0, 3).map((e) => [e.id, e.type, e.x]), [["top", "text", OFF_X], ["go", "rectangle", OFF_X], ["bottom", "text", OFF_X]]);
  assert.equal(first[0].text, "Juno", "moved as it is, keeping its type");
  assert.deepEqual(first.slice(3).map((e) => [e.id, e.x]), [["todaybox", 30], ["week", 3]]);
  // What the bar shows after the first request: the new screen alone.
  assert.deepEqual([...bar.shown.entries()].filter(([, json]) => JSON.parse(json).x !== OFF_X && !JSON.parse(json).display).map(([id]) => id).sort(), ["todaybox", "week"]);
  assert.deepEqual([...bar.shown.keys()].sort(), ["bweek", "todaybox", "week"]);
});

test("the back is built only after the front is drawn, so building it never delays the front", async () => {
  const bar = standIn();
  const screen = createScreen("app", bar.displays, () => assert.fail("nothing to report"));
  const order: string[] = [];
  const draw = bar.displays.draw;
  bar.displays.draw = async (app, elements, led) => {
    order.push(`draw ${elements.map((e) => e.id).join(",")}`);
    return draw(app, elements, led);
  };
  screen.show({ front: [rect("a")], backKey: "k", back: () => (order.push("build back"), [{ ...rect("bk"), display: "back" }]) });
  await settle();
  assert.deepEqual(order, ["draw a", "build back", "draw bk"]);
});

test("an element that went and comes back in the next frame is drawn again in its place", async () => {
  const bar = standIn();
  const screen = createScreen("app", bar.displays, () => assert.fail("nothing to report"));
  screen.show(frame([rect("a", 5), rect("b", 9)]));
  await settle();
  screen.show(frame([rect("a", 5)]));
  await settle();
  screen.show(frame([rect("a", 5), rect("b", 9)]));
  await settle();
  assert.equal(JSON.parse(bar.shown.get("b") ?? "{}").x, 9);
});

test("a big frame goes in requests of at most 20 elements", async () => {
  const bar = standIn();
  const screen = createScreen("app", bar.displays, () => assert.fail("nothing to report"));
  const many = Array.from({ length: 47 }, (_v, i) => rect(`e${i}`, i));
  screen.show(frame(many, "k", []));
  await settle();
  assert.deepEqual(bar.sizes, [MOST_PER_DRAW, MOST_PER_DRAW, 7]);
  assert.equal(bar.shown.size, 47);
});

test("while a BUSY timer holds the displays, the newest frame waits, unreported, and then goes whole", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const bar = standIn();
    const reported: unknown[] = [];
    const screen = createScreen("app", bar.displays, (err) => reported.push(err));
    screen.show(frame([rect("a")]));
    await settle();
    bar.timer = true;
    screen.show(frame([rect("b")], "chart2", [{ ...rect("bnew"), display: "back" }], "#40E070FF"));
    await settle();
    screen.show(frame([rect("c")], "chart3", [{ ...rect("bnewest"), display: "back" }]));
    await settle();
    assert.equal(reported.length, 0);
    bar.timer = false;
    mock.timers.tick(RETRY_MS);
    await settle();
    assert.deepEqual([...bar.shown.keys()].sort(), ["bnewest", "c"]);
    assert.equal(reported.length, 0);
    // The blink belonged to its moment and is not sent late.
    assert.ok(bar.calls.every((call) => !call.includes("#40E070FF") || call.startsWith("draw a,b ")));
  } finally {
    mock.timers.reset();
  }
});

test("another failure is reported once while it lasts", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    let broken = true;
    let drawn = 0;
    const displays: Displays = {
      async draw() {
        if (broken) throw new Error("socket error");
        drawn += 1;
      },
      async clear() {
        if (broken) throw new Error("socket error");
      },
    };
    const reported: unknown[] = [];
    const screen = createScreen("app", displays, (err) => reported.push(err));
    screen.show(frame([rect("a")]));
    await settle();
    for (let i = 0; i < 3; i += 1) {
      mock.timers.tick(ERROR_RETRY_MS);
      await settle();
    }
    assert.equal(reported.length, 1);
    broken = false;
    mock.timers.tick(ERROR_RETRY_MS);
    await settle();
    // Once the bar answers again, the frame goes, after a clear, whole: the front, then the back.
    assert.equal(drawn, 2);
    assert.equal(reported.length, 1);
  } finally {
    mock.timers.reset();
  }
});

test("after a reset the next frame is drawn whole, with no empty moment, and leftovers the bar took already are fine", async () => {
  const bar = standIn();
  const reported: unknown[] = [];
  const screen = createScreen("app", bar.displays, (err) => reported.push(err));
  screen.show(frame([rect("a"), rect("b")]));
  await settle();
  // Firmware 1.3.1 takes the app's elements away on Back: removing one it no longer has is refused.
  bar.shown.clear();
  const refuse = bar.displays.clear;
  bar.displays.clear = async (app, ids) => {
    if (ids !== undefined && ids.some((id) => !bar.shown.has(id))) throw Object.assign(new Error("element_ids is non-existent"), { status: 400 });
    return refuse(app, ids);
  };
  screen.reset();
  screen.show(frame([rect("a"), rect("c")]));
  await settle();
  assert.ok(!bar.calls.includes("clear all"));
  // "b" is moved off with the new frame (put back off the display, if the bar had taken it), and then cleared.
  assert.deepEqual(bar.calls.slice(-3), ["draw b,a,c", "draw bchart", "clear b"]);
  assert.deepEqual([...bar.shown.keys()].sort(), ["a", "bchart", "c"]);
  assert.equal(reported.length, 0);
});

test("on firmware that takes everything away on Back, nothing is taken away again", async () => {
  assert.equal(clearsOnBack("27.14.0"), true);
  assert.equal(clearsOnBack("27.15.0"), false);
  assert.equal(clearsOnBack("28.0.1"), false);
  assert.equal(clearsOnBack(null), false);
  assert.equal(clearsOnBack("soon"), false);
  const bar = standIn();
  const screen = createScreen("app", bar.displays, () => assert.fail("nothing to report"));
  screen.show(frame([rect("a"), rect("b")]));
  await settle();
  bar.shown.clear();
  screen.reset(true);
  screen.show(frame([rect("a"), rect("c")]));
  await settle();
  assert.deepEqual(bar.calls.slice(-2), ["draw a,c", "draw bchart"]);
  assert.ok(!bar.calls.some((call) => call.startsWith("clear")));
});
