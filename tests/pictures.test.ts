// The pictures the app puts together (src/xpm.ts, src/stickers.ts, the critters in src/front.ts and src/back.ts). Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { MORNING, NIGHT } from "../src/chart.ts";
import { HELP_Y, crittersBack, gridLayout, gridRow } from "../src/back.ts";
import { KINDS } from "../src/critters.ts";
import { shapeOf } from "../src/front.ts";
import { GREYS, MOON_7, MOON_GREYS, SPECIES, SUN_7, SUN_GREYS } from "../src/pictures.ts";
import { ROW_STEP, ROW_W, START_BUTTON, chartRow, todayStickers } from "../src/stickers.ts";
import { createSheet, dot, stamp, toXpm } from "../src/xpm.ts";

/** Width, height and colour lines of an XPM text, checked against its rows. */
function readXpm(xpm: string): { width: number; height: number; colors: number; rows: string[] } {
  const lines = xpm.split("\n");
  assert.equal(lines[0], "! XPM2");
  const [width, height, colors, cpp] = lines[1].split(" ").map(Number);
  assert.equal(cpp, 1);
  assert.ok(colors <= 32, `${colors} colours`);
  const rows = lines.slice(2 + colors);
  assert.equal(rows.length, height);
  for (const row of rows) assert.equal(row.length, width);
  return { width, height, colors, rows };
}

test("a sheet becomes XPM2 text with one letter per colour and clear for the rest", () => {
  const sheet = createSheet(4, 2);
  dot(sheet, 0, 0, "#FF0000");
  dot(sheet, 3, 1, "#00FF00");
  dot(sheet, 9, 9, "#0000FF");
  assert.equal(toXpm(sheet), "! XPM2\n4 2 3 1\n. c none\nA c #FF0000\nB c #00FF00\nA...\n...B");
});

test("a picture can be stamped in its colours or all in one", () => {
  const sheet = createSheet(7, 7);
  stamp(sheet, SUN_7, 0, 0, {}, "#333333");
  const xpm = readXpm(toXpm(sheet));
  assert.equal(xpm.colors, 2);
  assert.equal(xpm.rows[3], "A.AAA.A");
});

test("the pictures are the sizes the layouts expect", () => {
  assert.equal(SUN_7.rows.length, 7);
  assert.ok(SUN_7.rows.every((row) => row.length === 7));
  assert.ok(MOON_7.rows.every((row) => row.length === 7));
  // Today's stickers on the start screen: the small sun over the small moon, and with several children a column of
  // dots at their left, the picked one bright.
  const today = readXpm(todayStickers(MORNING, 3, 1));
  assert.equal(today.width, 9);
  assert.equal(today.height, 14);
  const dots = today.rows.map((row) => row[0]).filter((c) => c !== ".");
  assert.equal(dots.length, 3);
  assert.equal(new Set(dots).size, 2, "one dot bright, the others dim");
  const single = readXpm(todayStickers(0, 1, 0));
  assert.deepEqual([single.width, single.height], [7, 14]);
  const row = readXpm(chartRow([MORNING | NIGHT, 0, 0, 0, 0, 0, NIGHT]));
  assert.equal(row.width, ROW_W);
  assert.ok(row.width <= 148 - 35, "the chart's row fits beside the names");
  readXpm(START_BUTTON);
});

/** Every pixel's colour (or null for clear), from an XPM text. */
function pixels(xpm: string): (string | null)[][] {
  const lines = xpm.split("\n");
  const colors = Number(lines[1].split(" ")[2]);
  const table = new Map<string, string | null>();
  for (const line of lines.slice(2, 2 + colors)) table.set(line[0], line.slice(4) === "none" ? null : line.slice(4));
  return lines.slice(2 + colors).map((row) => [...row].map((letter) => table.get(letter) ?? null));
}

test("a chart row put together from ready-made days is the same picture as one drawn pixel by pixel", () => {
  const ghostBack = "#383838";
  for (const days of [[0, 1, 2, 3, 0, 1, 2], [3, 3, 3, 3, 3, 3, 3], [0, 0, 0, 0, 0, 0, 0], [2, 0, 1, 3, 1, 0, 2]]) {
    const back = createSheet(ROW_W, 7);
    days.forEach((got, i) => {
      stamp(back, SUN_7, i * ROW_STEP, 0, SUN_GREYS, (got & MORNING) !== 0 ? undefined : ghostBack);
      stamp(back, MOON_7, i * ROW_STEP + 7, 0, MOON_GREYS, (got & NIGHT) !== 0 ? undefined : ghostBack);
    });
    assert.deepEqual(pixels(chartRow(days)), pixels(toXpm(back)), `back ${days}`);
  }
});

test("each critter's collection picture is 14 px square, in the back display's greys", () => {
  assert.equal(SPECIES.length, KINDS);
  for (const species of SPECIES) {
    assert.equal(species.rows.length, 14, species.name);
    for (const row of species.rows) {
      assert.equal(row.length, 14, species.name);
      for (const letter of row) assert.ok(letter === "." || letter in GREYS, `${species.name}: ${letter}`);
    }
    assert.match(species.color, /^#[0-9A-F]{6}$/);
  }
  // A critter not found yet: its shape alone, in one dark colour.
  const shape = readXpm(shapeOf(4));
  assert.equal(shape.colors, 2);
  assert.deepEqual(shape.rows.map((r) => r.replace(/A/g, "#")), SPECIES[4].rows.map((r) => r.replace(/[^.]/g, "#")));
});

test("the Germ Log's first page on the back: found critters in their greys, the rest as dark shapes, side by side", () => {
  const counts = SPECIES.map((_, k) => (k % 3 === 0 ? k + 1 : 0));
  const elements = crittersBack({ who: "JUNO", counts, open: -1, help: ["A", "B"] }) as { id: string; data?: string; text?: string }[];
  // Forty-eight kinds: half-size pictures, twelve to a row, four rows.
  const grid = gridLayout(KINDS);
  assert.deepEqual(grid, { perRow: 12, cell: 12, size: 7, pitch: 12, counts: false });
  for (let row = 0; row < KINDS / grid.perRow; row += 1) {
    const picture = elements.find((e) => e.id === `bgrid${row}`);
    assert.ok(picture?.data !== undefined, `row ${row}`);
    const xpm = readXpm(picture.data);
    assert.equal(xpm.height, grid.size);
    assert.ok(xpm.width <= 146, `${xpm.width} px`);
    for (let i = 0; i < grid.perRow; i += 1) {
      const k = row * grid.perRow + i;
      const cell = xpm.rows.map((r) => r.slice(i * grid.cell, i * grid.cell + grid.size));
      if (counts[k] > 0) assert.deepEqual(cell, SPECIES[k].mini, SPECIES[k].name);
      else assert.deepEqual(cell, SPECIES[k].mini.map((r) => r.replace(/[^.]/g, "D")), SPECIES[k].name);
    }
  }
  assert.equal(elements.find((e) => e.id === "bcount")?.text, `JUNO: 16 OF ${KINDS}`);
  assert.equal(elements.find((e) => e.id === "btitle")?.text, "Germ Log");
  assert.ok(elements.length <= 20, `${elements.length} elements`);
});

test("the Germ Log's grid fits above the help lines for any number of kinds up to 48: whole pictures with counts up to 12, half-size past that", () => {
  assert.deepEqual(gridLayout(12), { perRow: 6, cell: 24, size: 14, pitch: 24, counts: true });
  for (let kinds = 1; kinds <= 48; kinds += 1) {
    const grid = gridLayout(kinds);
    const rows = Math.ceil(kinds / grid.perRow);
    // Rows from y 15; the counts' capitals end 15 + 2 + 5 px under a whole picture's top.
    const bottom = 15 + (rows - 1) * grid.pitch + (grid.counts ? 15 + 2 + 5 : grid.size);
    assert.ok(bottom <= HELP_Y[0] - 6, `${kinds} kinds: the grid ends at ${bottom}`);
    assert.ok((Math.min(kinds, grid.perRow) - 1) * grid.cell + grid.size <= 144, `${kinds} kinds: too wide`);
  }
  // The half-size grid puts each critter's half-size picture in its cell.
  const half = gridLayout(13);
  const counts = SPECIES.map((_, k) => (k === 1 ? 2 : 0));
  const xpm = readXpm(gridRow(counts, 0, half));
  assert.equal(xpm.height, 7);
  assert.deepEqual(xpm.rows.map((r) => r.slice(12, 19)), SPECIES[1].mini);
  assert.deepEqual(xpm.rows.map((r) => r.slice(0, 7)), SPECIES[0].mini.map((r) => r.replace(/[^.]/g, "D")));
});

test("a Germ Log page on the back: the critter three times its size, its number, name, count and fact; a kind not found yet, its shape", () => {
  const counts = SPECIES.map((_, k) => (k === 1 ? 6 : k === 10 ? 1 : 0));
  const page = (open: number) => crittersBack({ who: "JUNO", counts, open, help: ["A", "B"] }) as { id: string; data?: string; text?: string; y?: number }[];
  const snib = page(1);
  const pic = readXpm(snib.find((e) => e.id === "bpic")?.data ?? "");
  assert.equal(pic.width, 42);
  assert.equal(pic.height, 42);
  assert.equal(pic.rows[3 * 7 + 1], SPECIES[1].rows[7].replace(/./g, (c) => c.repeat(3)));
  const text = (els: { id: string; text?: string }[], id: string): string | undefined => els.find((e) => e.id === id)?.text;
  assert.equal(text(snib, "bnum"), "NO. 2");
  assert.equal(text(snib, "bname"), "Snib");
  assert.equal(text(snib, "bchased"), "6 CHASED");
  assert.deepEqual([text(snib, "bfact0"), text(snib, "bfact1")], SPECIES[1].fact);
  assert.equal(text(page(10), "bchased"), "RARE! 1 CHASED");
  const hidden = page(4);
  assert.equal(text(hidden, "bname"), "? ? ?");
  assert.equal(text(hidden, "bchased"), "NOT FOUND YET");
  assert.ok(readXpm(hidden.find((e) => e.id === "bpic")?.data ?? "").rows.every((r) => /^[.D]+$/.test(r)));
  assert.equal(text(page(11), "bchased"), "RARE: HIDING");
  // Its fact's last line, descenders and all, ends well above the help lines' capitals; no grid on a page.
  const last = snib.find((e) => e.id === "bfact1");
  assert.ok((last?.y ?? 99) + 2 + 7 <= HELP_Y[0] - 5 - 6, `the fact ends at ${(last?.y ?? 99) + 9}`);
  assert.ok(!snib.some((e) => e.id.startsWith("bgrid")));
});

test("today's stickers are made once and then reused", () => {
  assert.equal(todayStickers(NIGHT, 2, 0), todayStickers(NIGHT, 2, 0));
  assert.notEqual(todayStickers(NIGHT, 2, 0), todayStickers(NIGHT, 2, 1));
});
