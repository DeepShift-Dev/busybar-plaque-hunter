// The sticker pictures: today's two stickers on the start screen and the chart's rows on the back display. A sticker not earned yet is drawn as a faint shape: the place it will go, the same for days
// past and days to come.
//
// Drawing a picture pixel by pixel is slow on the bar (a chart of three children took 0.3 s), so a week is put
// together from ready-made days instead: each of a day's four states (no sticker, the sun, the moon, both) is drawn
// once, in one shared set of colour letters, and a week is those days' rows joined side by side.
import { MORNING, NIGHT } from "./chart.ts";
import {
  type Colors,
  MOON_7,
  MOON_COLORS,
  MOON_GREYS,
  START_7,
  SUN_7,
  SUN_COLORS,
  SUN_GREYS,
  type Picture,
} from "./pictures.ts";
import { createSheet, dot, rowsOf, stamp, toXpm, useColors, xpmOf } from "./xpm.ts";

const GHOST_FRONT = "#3A4152";
const GHOST_BACK = "#383838";
const DOT_ON = "#FFFFFF";
const DOT_OFF = "#4A5060";

function sticker(sheet: ReturnType<typeof createSheet>, picture: Picture, x: number, y: number, colors: Colors, earned: boolean, ghost: string): void {
  stamp(sheet, picture, x, y, colors, earned ? undefined : ghost);
}

/**
 * Today's sun and moon on the start screen, small and one above the other at the display's right edge, so a long name
 * has room beside the tooth; when there are several children, a column of dots at their left, one for each child, the
 * picked one bright.
 */
export const TODAY_H = 14;
/** How wide today's stickers are: the stickers, and with several children the dots and a gap. */
export function todayWidth(children: number): number {
  return children > 1 ? SUN_7.width + 2 : SUN_7.width;
}
const todayMade = new Map<string, string>();
export function todayStickers(got: number, children: number, picked: number): string {
  const key = `${got}/${children}/${picked}`;
  const made = todayMade.get(key);
  if (made !== undefined) return made;
  const dots = children > 1;
  const left = dots ? 2 : 0;
  const sheet = createSheet(todayWidth(children), TODAY_H);
  sticker(sheet, SUN_7, left, 0, SUN_COLORS, (got & MORNING) !== 0, GHOST_FRONT);
  sticker(sheet, MOON_7, left, SUN_7.height, MOON_COLORS, (got & NIGHT) !== 0, GHOST_FRONT);
  if (dots) {
    const first = Math.floor((TODAY_H - (children * 3 - 2)) / 2);
    for (let child = 0; child < children; child += 1) dot(sheet, 0, first + child * 3, child === picked ? DOT_ON : DOT_OFF);
  }
  const xpm = toXpm(sheet);
  todayMade.set(key, xpm);
  return xpm;
}

/** A day's four states drawn once, in one set of colour letters: its rows for each state, by the half-days earned. */
interface Days {
  readonly width: number;
  readonly height: number;
  readonly letters: ReadonlyMap<string, string>;
  readonly states: readonly (readonly string[])[];
}

function makeDays(width: number, height: number, colors: readonly string[], draw: (sheet: ReturnType<typeof createSheet>, got: number) => void): Days {
  const states: string[][] = [];
  let letters: ReadonlyMap<string, string> = new Map();
  for (let got = 0; got <= (MORNING | NIGHT); got += 1) {
    const sheet = createSheet(width, height);
    useColors(sheet, colors);
    draw(sheet, got);
    states.push(rowsOf(sheet));
    letters = sheet.letters;
  }
  return { width, height, letters, states };
}

/** A week: each day's rows for what it earned, `step` apart. */
function week(days: Days, got: readonly number[], step: number): string {
  const gap = ".".repeat(step - days.width);
  const rows: string[] = [];
  for (let y = 0; y < days.height; y += 1) {
    const parts: string[] = [];
    for (const g of got) parts.push(days.states[g & (MORNING | NIGHT)][y]);
    rows.push(parts.join(gap));
  }
  return xpmOf(step * (got.length - 1) + days.width, days.height, days.letters, rows);
}

/** The colours of these tables, each once. */
function colorsOf(...tables: Colors[]): string[] {
  const out: string[] = [];
  for (const table of tables) for (const key of Object.keys(table)) if (out.indexOf(table[key]) < 0) out.push(table[key]);
  return out;
}

/** One child's row of the back display's chart: each day's sun and moon side by side. */
export const ROW_STEP = 16;
export const ROW_W = ROW_STEP * 6 + 14;
let backDays: Days | null = null;
export function chartRow(days: readonly number[]): string {
  if (backDays === null) {
    backDays = makeDays(14, 7, colorsOf(SUN_GREYS, MOON_GREYS, { g: GHOST_BACK }), (sheet, got) => {
      sticker(sheet, SUN_7, 0, 0, SUN_GREYS, (got & MORNING) !== 0, GHOST_BACK);
      sticker(sheet, MOON_7, 7, 0, MOON_GREYS, (got & NIGHT) !== 0, GHOST_BACK);
    });
  }
  return week(backDays, days, ROW_STEP);
}

/** The Start/Pause button beside a line of text, in its own orange. */
export const START_BUTTON = ((): string => {
  const sheet = createSheet(START_7.width, START_7.height);
  stamp(sheet, START_7, 0, 0, { "#": "#FF8C1A" });
  return toXpm(sheet);
})();
