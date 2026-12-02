// The BUSY Bar's buttons on the front display: their pictures for the tip cards, and their names in button blue
// wherever words say which control to use.
//
// Pictures: the buttons drawn the way they look from above. Start/Pause is a wide, low plate whose front edge is the
// longest, OK is the round wheel (its ring lit for a turn, its centre for a press, amber for a hold), Back a small round
// button with an arrow. Each is one xpmbitmap element in the 12x16 corner on the left of the card, in grey with the
// part being used lit.
import type { Element } from "./bar.ts";
import { type Align, text } from "./elements.ts";
import { smallWidth } from "./widths.ts";

/** The colour of a control's name on the front display ("Start", "OK", "Back", "Turn"): blue, for information. */
export const BUTTON_BLUE = "#66CCFFFF";

/** Which button a card is about, and how: the wheel turned, pressed or held; Start/Pause pressed or held; Back. */
export type Button = "turn" | "start" | "holdStart" | "ok" | "hold" | "back";

const START = ["..########..", ".##########.", "############", "############", "############"];
const WHEEL = [
  "...#####...",
  "..#.....#..",
  ".#.......#.",
  "#...ooo...#",
  "#..ooooo..#",
  "#..ooooo..#",
  "#..ooooo..#",
  "#...ooo...#",
  ".#.......#.",
  "..#.....#..",
  "...#####...",
];
const BACK = ["..###..", ".#*###.", "#**####", "#*****#", "#**####", ".#*###.", "..###.."];

/** The button's grey, the white of the part being used, the amber of a hold. */
const BODY = "#B0B0B0";
const LIT = "#FFFFFF";
const HELD = "#FFB020";

/** Rows, letters' colours, and where the picture sits so that it is centred in the 12x16 corner left of the words. */
const PICTURES: Record<Button, { rows: string[]; colors: Record<string, string>; x: number; y: number }> = {
  // Turning: the ring is what moves, so it is the lit part.
  turn: { rows: WHEEL, colors: { "#": LIT, o: BODY }, x: 1, y: 2 },
  start: { rows: START, colors: { "#": BODY }, x: 1, y: 5 },
  holdStart: { rows: START, colors: { "#": HELD }, x: 1, y: 5 },
  // Pressing the wheel lights its centre; holding it lights it amber.
  ok: { rows: WHEEL, colors: { "#": BODY, o: LIT }, x: 1, y: 2 },
  hold: { rows: WHEEL, colors: { "#": BODY, o: HELD }, x: 1, y: 2 },
  back: { rows: BACK, colors: { "#": BODY, "*": LIT }, x: 3, y: 4 },
};

/** The picture of a button, as an XPM2 bitmap with a clear background. */
export function buttonPicture(button: Button, id = "h_btn"): Element {
  const { rows, colors, x, y } = PICTURES[button];
  const letters = Object.keys(colors);
  const data = [
    "! XPM2",
    `${rows[0].length} ${rows.length} ${letters.length + 1} 1`,
    ". c none",
    ...letters.map((letter) => `${letter} c ${colors[letter]}`),
    ...rows,
  ].join("\n");
  return { id, type: "xpmbitmap", display: "front", data, x, y, align: "top_left" };
}

/** How far a line in the `small` font moves the next one along: its width and the 1 px gap after its last letter. */
export function advance(value: string): number {
  return value === "" ? 0 : smallWidth(value) + 1;
}

/** The names of the controls as the bar labels them, longest first so that "Hold OK" wins over "OK". */
const CONTROL = /\b(?:Hold Start|Hold OK|Start\/Pause|Start|OK|Back|Turn)\b/;

/** A line cut into its parts: each control's name, and the words between. */
export function controlParts(value: string): { text: string; control: boolean }[] {
  const parts: { text: string; control: boolean }[] = [];
  let rest = value;
  for (let hit = CONTROL.exec(rest); hit !== null; hit = CONTROL.exec(rest)) {
    if (hit.index > 0) parts.push({ text: rest.slice(0, hit.index), control: false });
    parts.push({ text: hit[0], control: true });
    rest = rest.slice(hit.index + hit[0].length);
  }
  if (rest !== "") parts.push({ text: rest, control: false });
  return parts;
}

/**
 * A line of `small` text on the front display with every control's name in button blue and the rest in `color`: one
 * text element per part, side by side, under ids `id`, `id_1`, `id_2`... A space that starts or ends a part is left as
 * room, as the bar may not draw it.
 */
export function buttonLine(id: string, value: string, color: string, x: number, y: number, align: Align = "top_left"): Element[] {
  const out: Element[] = [];
  let at = x;
  controlParts(value).forEach((part, i) => {
    const trimmed = part.text.replace(/^ +/, "");
    at += advance(part.text.slice(0, part.text.length - trimmed.length));
    if (trimmed === "") return;
    out.push(text(i === 0 ? id : `${id}_${i}`, trimmed.replace(/ +$/, ""), "small", part.control ? BUTTON_BLUE : color, at, y, align));
    at += advance(trimmed);
  });
  return out;
}
