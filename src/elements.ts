// The building blocks both displays are made of: the palette and one maker for each kind of element.
import type { Element } from "./bar.ts";

export const WHITE = "#FFFFFFFF";
export const SOFT = "#B0B0B0FF";
export const DIM = "#909090FF";
export const FAINT = "#5A6070FF";
export const GOLD = "#FFD040FF";
export const SKY = "#7FD4FFFF";
export const AMBER = "#FFB020FF";
/** "Resume": a brushing left partway, waiting to go on. */
export const GREEN = "#7CE07AFF";
export const RING = "#A0A0A0FF";
export const RULE = "#505050FF";

/** Each child's colour, by their place in the list: their name, their week, the status lights. */
export const CHILD_COLORS: readonly string[] = ["#FF7AB0FF", "#5FC8FFFF", "#7CE07AFF", "#FFB040FF"];
/** The status lights at the end of two minutes. */
export const GREEN_LED = "#40E070FF";

export type Font = "tiny" | "small" | "normal" | "bold" | "large";
export type Align = "top_left" | "top_mid" | "top_right" | "bottom_left";
export type Display = "front" | "back";

/** Text is drawn above every picture: text drawn under an animation as large as the display does not always show. */
const TEXT_Z = 3;

export function text(id: string, value: string, font: Font, color: string, x: number, y: number, align: Align = "top_left", display: Display = "front"): Element {
  return { id, type: "text", display, text: value, font, color, x, y, align, z_index: TEXT_Z };
}

export function box(id: string, x: number, y: number, width: number, height: number, color: string, display: Display = "front"): Element {
  return { id, type: "rectangle", display, x, y, width, height, fill: "solid", fill_colors: [color], border_width: 0, align: "top_left" };
}

/** An empty rectangle with a 1 px border. */
export function ring(id: string, x: number, y: number, width: number, height: number, color: string, display: Display): Element {
  return { id, type: "rectangle", display, x, y, width, height, fill: "none", border_width: 1, border_color: color, align: "top_left" };
}

export interface Play {
  /** The file in src/animations, without ".anim". */
  readonly name: string;
  readonly loop: boolean;
  /** A section made by tools/make_art.py; "default" is the whole file. */
  readonly section?: string;
}

export function animation(id: string, play: Play, x: number, y: number, z = 0): Element {
  return {
    id,
    type: "animation",
    path: `animations/${play.name}.anim`,
    loop: play.loop,
    section: play.section ?? "default",
    x,
    y,
    align: "top_left",
    z_index: z,
  };
}

export function picture(id: string, xpm: string, x: number, y: number, display: Display = "front", z = 1): Element {
  return { id, type: "xpmbitmap", display, data: xpm, x, y, align: "top_left", z_index: z };
}

export function image(id: string, path: string, x: number, y: number, display: Display): Element {
  return { id, type: "image", display, path, x, y, align: "top_left" };
}

/** A time the bar counts down by itself, to `endsAt` in whole seconds of its own clock. */
export function countdown(id: string, endsAt: number, color: string, x: number, y: number, display: Display = "front"): Element {
  return { id, type: "countdown", display, timestamp: String(endsAt), direction: "time_left", show_hours: "when_non_zero", color, x, y, align: "top_left" };
}
