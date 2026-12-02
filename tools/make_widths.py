#!/usr/bin/env python3
"""
Writes src/widths.ts: how far each printable letter moves the pen in the bar's small font.

    python3 tools/make_widths.py

The numbers come from busy-lib's own font maps (node_modules/@busy-app/busy-lib/dist/Utils/font/maps). A table of
95 letters costs about a hundred bytes, where the library's font map would take about 9 KiB of the app's heap.
The app needs it for the children's names, which come from the settings: a name too wide for its room is shortened.
"""

import json
from pathlib import Path

APP = Path(__file__).resolve().parent.parent
MAPS = APP / "node_modules/@busy-app/busy-lib/dist/Utils/font/maps"


def font_widths(font):
    raw = json.loads((MAPS / f"{font}.json").read_text())["fonts"][font]
    runs, table, prev = raw["runs"], [], raw["firstCode"]
    for i in range(0, len(runs), 5):
        first = prev + runs[i]
        last = first + runs[i + 1]
        table.append((first, last, runs[i + 2]))
        prev = last
    return [next((w for a, b, w in table if a <= code <= b), raw["fallback"][0]) for code in range(32, 127)]


TEMPLATE = '''// The small and large fonts' letter widths, written by tools/make_widths.py from busy-lib's font map. Do not edit by
// hand. One character for each code from 32 to 126: its char code less 48 is how far that letter moves the pen.

const SMALL = "%s";
const LARGE = "%s";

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
'''


def main():
    def table(font):
        return "".join(chr(48 + w) for w in font_widths(font)).replace("\\\\", "\\\\\\\\").replace('"', '\\\\"')

    (APP / "src/widths.ts").write_text(TEMPLATE % (table("small"), table("large")))
    print("  src/widths.ts")


if __name__ == "__main__":
    main()
