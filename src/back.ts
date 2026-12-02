// The back display (160x80 in grey, the owner's side; its right 12 px are the bar's status bar): the week's sticker
// chart for every child; a child's Germ Log while it is open (the whole collection, or the open page's critter, large,
// with its number, count and fact); and while brushing, who is brushing,
// where, the time left and how many critters are chased out. At the bottom, two help lines name every control that
// does something on that screen. Back ids start with "b": the two displays share one set of ids.
import type { Element } from "./bar.ts";
import { MAX_CHILDREN } from "./chart.ts";
import { KINDS } from "./critters.ts";
import { DIM, RING, RULE, SOFT, WHITE, box, countdown, image, picture, ring, text } from "./elements.ts";
import { GREYS, SPECIES } from "./pictures.ts";
import { ROW_STEP, ROW_W, chartRow } from "./stickers.ts";
import { fit, largeWidth, smallWidth } from "./widths.ts";
import { STREAK_FROM, streakLine } from "./inarow.ts";

const WIDTH = 148;
const LEFT = 2;
const RIGHT = WIDTH - 2;
const TITLE_Y = 0;
const RULE_Y = 12;
const LETTERS_Y = 13;
const FIRST_ROW_Y = 21;
const ROW_PITCH = 11;
const NAME_X = 6;
/** Names and the pointer sit 1 px above their row of stickers, so the letters line up with the pictures. */
const NAME_LIFT = 1;
const GRID_X = 35;
/** A day's sun and moon are 14 px wide: its letter sits over their middle. */
const DAY_MID = 7;
/** The ring round today reaches 2 px below its last row of 7 px stickers. */
const RING_BELOW = 9;
/** The room for "JUNO: 5 STICKERS" at the right of the title. */
/** The room for the chart's label at the top right: up to 4 px short of the title ("This week", 54 px in bold). */
export const COUNT_ROOM = 86;
/** The help lines, aligned on the bottom of their capitals: rows 65-69 and 74-78. */
export const HELP_Y = [70, 79] as const;
/** The room a help line has, left of the status bar. */
export const HELP_ROOM = RIGHT - LEFT;
/** One chart for everyone: the week a little lower, and under it, where to type the children's names. */
const ONE_CHART_DOWN = 7;
const INVITE_Y = 42;
const INVITE_PITCH = 8;
/** The brushing layout: the mouth at three times its size on the left, the words on the right. */
const MOUTH_Y = 17;
const WORDS_X = 88;
const TIME_Y = 41;
const LEFT_WORD_X = 108;
const CHASED_Y = 51;
/** The Germ Log's grid, in the middle; its first row's top. */
const GRID_TOP = 15;
/** A count's letters start 1 px under its picture (its capitals 2 px lower still, 5 tall). */
const COUNT_BELOW = 15;
/** A critter not found yet: its shape, dark. */
const UNFOUND = "D";
/** The room for "JUNO: 5 OF 12" at the right of the title "Germ Log". */
const FOUND_ROOM = 86;
/** A Germ Log page: the critter at three times its size on the left, its number, name, count and fact beside it. */
const FILE_SCALE = 3;
const FILE_PIC_X = LEFT + 2;
const FILE_PIC_Y = 16;
const FILE_X = 54;
const FILE_NUM_Y = 13;
const FILE_NAME_Y = 20;
const FILE_COUNT_Y = 34;
const FILE_FACT_Y = 41;
const FILE_FACT_PITCH = 8;
const back = "back" as const;

/** Two help lines: the presses and the wheel on the first, holds and Back on the second. */
export type Help = readonly [string, string];

function frame(title: string, help: Help): Element[] {
  return [
    text("btitle", title, "bold", WHITE, LEFT, TITLE_Y, "top_left", back),
    box("brule", LEFT, RULE_Y, RIGHT - LEFT, 1, RULE, back),
    text("bhelp0", help[0], "small", DIM, LEFT, HELP_Y[0], "bottom_left", back),
    text("bhelp1", help[1], "small", DIM, LEFT, HELP_Y[1], "bottom_left", back),
  ];
}

export interface ChartBack {
  /** The children's names; empty for one chart. */
  readonly names: readonly string[];
  readonly picked: number;
  /** Each chart's week: seven days of stickers. */
  readonly rows: readonly (readonly number[])[];
  /** Today's place in the week, 0 to 6. */
  readonly today: number;
  /** The days' letters, from the day the week starts on. */
  readonly letters: string;
  /** The picked child's stickers this week. */
  readonly count: number;
  /** The picked child's days in a row (inarow.ts): from two, said in place of the stickers. */
  readonly streak: number;
  /** With one chart, two lines on where to type the children's names; otherwise empty. */
  readonly invite: readonly string[];
  readonly help: Help;
}

function stickersLabel(count: number): string {
  if (count === 0) return "NO STICKERS YET";
  return `${count} STICKER${count === 1 ? "" : "S"}`;
}

export function chartBack(chart: ChartBack): Element[] {
  const named = chart.names.length > 0;
  const gridX = named ? GRID_X : Math.floor((WIDTH - ROW_W) / 2);
  const who = named ? `${chart.names[chart.picked].toUpperCase()}: ` : "";
  // Fewer than four charts sit in the middle of the room between the title and the help lines; one chart leaves room
  // under it for where to type the names.
  const down = named ? Math.floor(((MAX_CHILDREN - chart.rows.length) * ROW_PITCH) / 2) : ONE_CHART_DOWN;
  const out = frame("This week", chart.help);
  const said = chart.streak >= STREAK_FROM ? streakLine(chart.streak).toUpperCase() : stickersLabel(chart.count);
  // With a long name there is no room for it too: the words stay whole, and the chart's pointer shows whose they are.
  const label = smallWidth(who + said) <= COUNT_ROOM ? who + said : fit(said, COUNT_ROOM);
  out.push(text("bcount", label, "small", SOFT, RIGHT, TITLE_Y + 1, "top_right", back));
  for (let d = 0; d < 7; d += 1) {
    const x = gridX + d * ROW_STEP + DAY_MID;
    out.push(text(`bday${d}`, chart.letters[d], "small", d === chart.today ? WHITE : DIM, x, LETTERS_Y + down, "top_mid", back));
  }
  chart.rows.forEach((days, r) => {
    const y = FIRST_ROW_Y + down + r * ROW_PITCH;
    if (named) {
      const mine = r === chart.picked;
      if (mine && chart.rows.length > 1) out.push(text("bpointer", ">", "small", WHITE, 0, y - NAME_LIFT, "top_left", back));
      out.push(text(`bname${r}`, fit(chart.names[r], GRID_X - NAME_X - 3), "small", mine ? WHITE : DIM, NAME_X, y - NAME_LIFT, "top_left", back));
    }
    out.push(picture(`brow${r}`, chartRow(days), gridX, y, back));
  });
  const ringTop = LETTERS_Y + down;
  const ringBottom = FIRST_ROW_Y + down + (chart.rows.length - 1) * ROW_PITCH + RING_BELOW;
  out.push(ring("btoday", gridX + chart.today * ROW_STEP - 2, ringTop, ROW_STEP + 2, ringBottom - ringTop, RING, back));
  chart.invite.forEach((line, i) => out.push(text(`binvite${i}`, line, "small", SOFT, LEFT, INVITE_Y + i * INVITE_PITCH, "top_left", back)));
  return out;
}

export interface CrittersBack {
  /** The child's name in capitals ("" for one chart). */
  readonly who: string;
  readonly counts: readonly number[];
  /** The kind whose page is open on the front; -1 on the first page. */
  readonly open: number;
  readonly help: Help;
}

/**
 * How the first page's grid is laid out for this many kinds: while twelve fit, whole 14 px pictures, six to a row,
 * each with its count under it; past that, half-size 7 px pictures, twelve to a row, without counts (up to 48 kinds
 * fit above the help lines).
 */
export interface GridLayout {
  readonly perRow: number;
  /** From one picture's left to the next one's. */
  readonly cell: number;
  /** A picture's size: 14 (whole) or 7 (half). */
  readonly size: number;
  /** From one row's top to the next one's. */
  readonly pitch: number;
  readonly counts: boolean;
}

export function gridLayout(kinds: number): GridLayout {
  if (kinds <= 12) return { perRow: 6, cell: 24, size: 14, pitch: 24, counts: true };
  return { perRow: 12, cell: 12, size: 7, pitch: 12, counts: false };
}

/** The colour table every grey picture shares, then its rows. */
function greyXpm(width: number, height: number, rows: readonly string[]): string {
  const letters = Object.keys(GREYS);
  const lines = ["! XPM2", `${width} ${height} ${letters.length + 1} 1`, ". c none"];
  for (const letter of letters) lines.push(`${letter} c ${GREYS[letter]}`);
  return lines.concat(rows).join("\n");
}

/** A critter's rows for the grid or its page: found ones in their greys, the rest as dark shapes. */
function rowsOf(kind: number, found: boolean, size: number): readonly string[] {
  const rows = size === CRITTER ? SPECIES[kind].rows : SPECIES[kind].mini;
  return found ? rows : rows.map((row) => row.replace(/[^.]/g, UNFOUND));
}

const CRITTER = 14;

/** One row of the grid as one picture: its critters side by side. */
export function gridRow(counts: readonly number[], first: number, grid: GridLayout = gridLayout(KINDS)): string {
  const last = Math.min(KINDS, first + grid.perRow);
  const gap = ".".repeat(grid.cell - grid.size);
  const width = (last - first - 1) * grid.cell + grid.size;
  const rows: string[] = [];
  for (let y = 0; y < grid.size; y += 1) {
    const parts: string[] = [];
    for (let k = first; k < last; k += 1) parts.push(rowsOf(k, counts[k] > 0, grid.size)[y]);
    rows.push(parts.join(gap));
  }
  return greyXpm(width, grid.size, rows);
}

/** A critter at three times its size, for its page. */
function filePicture(kind: number, found: boolean): string {
  const rows: string[] = [];
  for (const row of rowsOf(kind, found, CRITTER)) {
    let wide = "";
    for (const letter of row) wide += letter.repeat(FILE_SCALE);
    for (let i = 0; i < FILE_SCALE; i += 1) rows.push(wide);
  }
  return greyXpm(CRITTER * FILE_SCALE, CRITTER * FILE_SCALE, rows);
}

export function crittersBack(view: CrittersBack): Element[] {
  let found = 0;
  for (const count of view.counts) if (count > 0) found += 1;
  const out = frame("Germ Log", view.help);
  const label = view.who === "" ? `${found} OF ${KINDS} FOUND` : `${view.who}: ${found} OF ${KINDS}`;
  out.push(text("bcount", fit(label, FOUND_ROOM), "small", SOFT, RIGHT, TITLE_Y + 1, "top_right", back));
  if (view.open >= 0) {
    // A page: the critter large, its number, its name, how many were chased and its fact.
    const kind = view.open;
    const species = SPECIES[kind];
    const n = view.counts[kind];
    const rare = species.rare ? "RARE! " : "";
    out.push(
      picture("bpic", filePicture(kind, n > 0), FILE_PIC_X, FILE_PIC_Y, back),
      text("bnum", `NO. ${kind + 1}`, "small", SOFT, FILE_X, FILE_NUM_Y, "top_left", back),
      text("bname", n > 0 ? species.name : "? ? ?", "large", n > 0 ? WHITE : DIM, FILE_X, FILE_NAME_Y, "top_left", back),
      text("bchased", n > 0 ? `${rare}${n} CHASED` : species.rare ? "RARE: HIDING" : "NOT FOUND YET", "small", WHITE, FILE_X, FILE_COUNT_Y, "top_left", back),
    );
    const fact = n > 0 ? species.fact : ["Chase one to", "learn more"];
    fact.forEach((line, i) => out.push(text(`bfact${i}`, line, "small", SOFT, FILE_X, FILE_FACT_Y + i * FILE_FACT_PITCH, "top_left", back)));
    return out;
  }
  // The first page: the whole collection in a grid.
  const grid = gridLayout(KINDS);
  const rowsNeeded = Math.ceil(KINDS / grid.perRow);
  const fullWidth = (Math.min(KINDS, grid.perRow) - 1) * grid.cell + grid.size;
  const left = LEFT + Math.floor((RIGHT - LEFT - fullWidth) / 2);
  for (let row = 0; row < rowsNeeded; row += 1) {
    const y = GRID_TOP + row * grid.pitch;
    out.push(picture(`bgrid${row}`, gridRow(view.counts, row * grid.perRow, grid), left, y, back));
    if (!grid.counts) continue;
    for (let i = 0; i < grid.perRow && row * grid.perRow + i < KINDS; i += 1) {
      const k = row * grid.perRow + i;
      const n = view.counts[k];
      out.push(text(`bn${k}`, n > 0 ? String(n) : "?", "small", n > 0 ? WHITE : DIM, left + i * grid.cell + grid.size / 2, y + COUNT_BELOW, "top_mid", back));
    }
  }
  return out;
}

export interface RunBack {
  readonly title: string;
  /** The part's name, or "Get ready". */
  readonly label: string;
  /** "PART 1 OF 4", or what is coming. */
  readonly sub: string;
  /** src/images' picture of the mouth. */
  readonly mouth: string;
  /** When the two minutes end in whole seconds of the bar's clock, while it counts. */
  readonly endsAt: number | null;
  /** The time left, still, while paused. */
  readonly still: string | null;
  /** How many critters are chased out so far; null in the count-in. */
  readonly chased: number | null;
  readonly clock: number;
  readonly help: Help;
}

/** The room for the part's name beside the mouth picture. */
export const LABEL_ROOM = RIGHT - WORDS_X;

/** The part's name in the large font, or in the normal one when it would not fit ("Bottom right"). */
export function labelFont(label: string): "large" | "normal" {
  return largeWidth(label) <= LABEL_ROOM ? "large" : "normal";
}

export function runBack(run: RunBack): Element[] {
  const out = frame(run.title, run.help);
  const font = labelFont(run.label);
  out.push(
    image("bmouth", `images/${run.mouth}.png`, LEFT, MOUTH_Y, back),
    text("blabel", run.label, font, WHITE, WORDS_X, MOUTH_Y - (font === "large" ? 2 : 0), "top_left", back),
    text("bsub", run.sub, "small", SOFT, WORDS_X, MOUTH_Y + 14, "top_left", back),
  );
  if (run.endsAt !== null) out.push(countdown(`btime${run.clock % 2}`, run.endsAt, WHITE, WORDS_X, TIME_Y, back));
  if (run.still !== null) out.push(text("bstill", run.still, "small", WHITE, WORDS_X, TIME_Y, "top_left", back));
  if (run.endsAt !== null || run.still !== null) out.push(text("bleft", "LEFT", "small", SOFT, LEFT_WORD_X, TIME_Y, "top_left", back));
  if (run.chased !== null) out.push(text("bchased", `${run.chased} CHASED`, "small", SOFT, WORDS_X, CHASED_Y, "top_left", back));
  return out;
}
