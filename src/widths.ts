// The small and large fonts' letter widths, written by tools/make_widths.py from busy-lib's font map. Do not edit by
// hand. One character for each code from 32 to 126: its char code less 48 is how far that letter moves the pen.

const SMALL = "22464552334423234344444444234444555555555245465555554546444333444444443442342644443434464444245";
const LARGE = "63498:92446634467577777777235656:877877884777:887877888:8873636666666656644648666656566:6664248";

function widthIn(table: string, text: string): number {
  let advance = 0;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    advance += code >= 32 && code <= 126 ? table.charCodeAt(code - 32) - 48 : 4;
  }
  // The last letter's gap to the next one is not part of the text.
  return Math.max(0, advance - 1);
}

/** How wide a text comes out in the small font, in px. */
export function smallWidth(text: string): number {
  return widthIn(SMALL, text);
}

/** How wide a text comes out in the large font, in px. */
export function largeWidth(text: string): number {
  return widthIn(LARGE, text);
}

/** The text, shortened letter by letter until it fits `room` px. */
export function fit(text: string, room: number): string {
  let out = text;
  while (out.length > 1 && smallWidth(out) > room) out = out.slice(0, -1).trimEnd();
  return out;
}
