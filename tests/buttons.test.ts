// The tip cards' button pictures are the ones every app's tips use (Routine's, from the project's shared patterns):
// the same shapes, colours and places. Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { BUTTON_BLUE, type Button, advance, buttonLine, buttonPicture, controlParts } from "../src/buttons.ts";
import { smallWidth } from "../src/widths.ts";
import { BESIDE_BUTTON, hintFront } from "../src/front.ts";
import { CARDS } from "../src/hints.ts";

const GREY = "#B0B0B0";
const WHITE = "#FFFFFF";
const AMBER = "#FFB020";

/** Width, height and the colour of each letter of an XPM2 picture. */
function readXpm(data: string): { w: number; h: number; colors: Map<string, string>; rows: string[] } {
  const lines = data.split("\n");
  assert.equal(lines[0], "! XPM2");
  const [w, h, count] = lines[1].split(" ").map(Number);
  const colors = new Map<string, string>();
  for (const line of lines.slice(2, 2 + count)) colors.set(line[0], line.slice(4));
  const rows = lines.slice(2 + count);
  assert.equal(rows.length, h);
  for (const row of rows) assert.equal(row.length, w);
  return { w, h, colors, rows };
}

/** Each picture: its size, where it sits, and the colour of its lit part and its body, as in every app. */
const TABLE: Record<Button, { w: number; h: number; x: number; y: number; colors: Record<string, string> }> = {
  turn: { w: 11, h: 11, x: 1, y: 2, colors: { "#": WHITE, o: GREY } },
  ok: { w: 11, h: 11, x: 1, y: 2, colors: { "#": GREY, o: WHITE } },
  hold: { w: 11, h: 11, x: 1, y: 2, colors: { "#": GREY, o: AMBER } },
  start: { w: 12, h: 5, x: 1, y: 5, colors: { "#": GREY } },
  holdStart: { w: 12, h: 5, x: 1, y: 5, colors: { "#": AMBER } },
  back: { w: 7, h: 7, x: 3, y: 4, colors: { "#": GREY, "*": WHITE } },
};

test("every button picture has the shared shape, colours and place, in the corner left of the words", () => {
  for (const [button, want] of Object.entries(TABLE) as [Button, (typeof TABLE)[Button]][]) {
    const el = buttonPicture(button) as { type: string; data: string; x: number; y: number; align: string };
    assert.equal(el.type, "xpmbitmap");
    assert.equal(el.align, "top_left");
    assert.deepEqual([el.x, el.y], [want.x, want.y], button);
    const xpm = readXpm(el.data);
    assert.deepEqual([xpm.w, xpm.h], [want.w, want.h], button);
    assert.equal(xpm.colors.get("."), "none", `${button}: a clear background`);
    for (const [letter, color] of Object.entries(want.colors)) assert.equal(xpm.colors.get(letter), color, `${button} ${letter}`);
    assert.equal(xpm.colors.size, Object.keys(want.colors).length + 1, button);
    // In the 12x16 corner, 2 px or more clear of the words, and centred top to bottom.
    assert.ok(el.x + xpm.w <= BESIDE_BUTTON - 2, button);
    assert.ok(el.y >= 0 && el.y + xpm.h <= 16, button);
    assert.ok(Math.abs(el.y + xpm.h / 2 - 8) <= 1, `${button} centred`);
  }
  // Start/Pause is wide and low, its front edge the longest; never a play triangle or a tall plate.
  const plate = readXpm((buttonPicture("start") as { data: string }).data).rows;
  assert.ok(plate[0].replace(/\./g, "").length < plate[plate.length - 1].replace(/\./g, "").length);
});

test("every tip card shows its control's button, the control in button blue and what it does in grey, from x 15", () => {
  const want: Record<string, Button> = { Start: "start", "Press OK": "ok", Back: "back", Turn: "turn" };
  for (const card of [...CARDS.hint, ...CARDS.hint_pick]) {
    assert.equal(card.button, want[card.control], card.control);
    const front = hintFront(card) as { type: string; id: string; x: number; color?: string; text?: string; data?: string }[];
    const pictures = front.filter((e) => e.type === "xpmbitmap");
    assert.equal(pictures.length, 1);
    assert.equal(pictures[0].data, (buttonPicture(card.button) as { data: string }).data);
    const texts = front.filter((e) => e.type === "text").map((e) => [e.text, e.x, e.color]);
    const words =
      card.control === "Press OK"
        ? [["Press", 15, "#FFFFFFFF"], ["OK", 15 + advance("Press "), BUTTON_BLUE]]
        : [[card.control, 15, BUTTON_BLUE]];
    assert.deepEqual(texts, [...words, [card.does, 15, "#B0B0B0FF"]]);
    assert.ok(!front.some((e) => e.type === "animation"), "no animation on a tip card");
  }
});

test("a line is cut at each control's name, and the parts sit side by side as one line would", () => {
  assert.deepEqual(controlParts("Press OK"), [{ text: "Press ", control: false }, { text: "OK", control: true }]);
  assert.deepEqual(controlParts("Hold OK to edit"), [{ text: "Hold OK", control: true }, { text: " to edit", control: false }]);
  assert.deepEqual(controlParts("Start again"), [{ text: "Start", control: true }, { text: " again", control: false }]);
  assert.deepEqual(controlParts("Okay"), [{ text: "Okay", control: false }]);
  const parts = buttonLine("top", "Back: stop", "#FFB020FF", 29, 0) as { id: string; text: string; x: number; color: string }[];
  assert.deepEqual(parts.map((e) => [e.id, e.text, e.x, e.color]), [
    ["top", "Back", 29, BUTTON_BLUE],
    ["top_1", ": stop", 29 + advance("Back"), "#FFB020FF"],
  ]);
  // The parts end where the whole line would.
  const last = parts[parts.length - 1];
  assert.equal(last.x + smallWidth(last.text), 29 + smallWidth("Back: stop"));
});
