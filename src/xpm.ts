// Pictures put together by the app, sent as XPM: one element draws a whole pixel picture, where dozens of small
// rectangles would each be an element of their own. Pure, so tests/pictures.test.ts can check the text it makes.
import type { Colors, Picture } from "./pictures.ts";

/** The letters a sheet gives its colours, one each; XPM allows 32 colours in a picture. */
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdef";
const CLEAR = ".";

/** A picture being put together: rows of one-letter colours, each colour's letter, "." for clear. */
export interface Sheet {
  readonly width: number;
  readonly height: number;
  readonly cells: string[][];
  readonly letters: Map<string, string>;
}

export function createSheet(width: number, height: number): Sheet {
  const cells: string[][] = [];
  for (let y = 0; y < height; y += 1) {
    const row: string[] = [];
    for (let x = 0; x < width; x += 1) row.push(CLEAR);
    cells.push(row);
  }
  return { width, height, cells, letters: new Map() };
}

function letterFor(sheet: Sheet, color: string): string {
  let letter = sheet.letters.get(color);
  if (letter === undefined) {
    letter = LETTERS[Math.min(sheet.letters.size, LETTERS.length - 1)];
    sheet.letters.set(color, letter);
  }
  return letter;
}

/** Puts a picture on the sheet at x, y in its colours, or, with `only`, all of it in that one colour. */
export function stamp(sheet: Sheet, picture: Picture, x: number, y: number, colors: Colors, only?: string): void {
  for (let row = 0; row < picture.height; row += 1) {
    const line = picture.rows[row];
    const cells = sheet.cells[y + row];
    if (cells === undefined) continue;
    for (let col = 0; col < picture.width; col += 1) {
      const key = line[col];
      if (key === CLEAR || x + col < 0 || x + col >= sheet.width) continue;
      const color = only ?? colors[key];
      if (color !== undefined) cells[x + col] = letterFor(sheet, color);
    }
  }
}

/** Gives these colours their letters first, in this order: sheets that use the same colours then share letters. */
export function useColors(sheet: Sheet, colors: readonly string[]): void {
  for (const color of colors) letterFor(sheet, color);
}

/** The sheet's rows, each as its letters. */
export function rowsOf(sheet: Sheet): string[] {
  return sheet.cells.map((row) => row.join(""));
}

/** An XPM picture from rows already in letters, with the colours of `letters`. */
export function xpmOf(width: number, height: number, letters: ReadonlyMap<string, string>, rows: readonly string[]): string {
  const lines = ["! XPM2", `${width} ${height} ${letters.size + 1} 1`, `${CLEAR} c none`];
  letters.forEach((letter, color) => lines.push(`${letter} c ${color}`));
  return lines.concat(rows).join("\n");
}

/** Puts a single pixel on the sheet. */
export function dot(sheet: Sheet, x: number, y: number, color: string): void {
  const cells = sheet.cells[y];
  if (cells !== undefined && x >= 0 && x < sheet.width) cells[x] = letterFor(sheet, color);
}

/** The sheet as XPM2 text, as the bar's xpmbitmap element takes it. */
export function toXpm(sheet: Sheet): string {
  return xpmOf(sheet.width, sheet.height, sheet.letters, rowsOf(sheet));
}
