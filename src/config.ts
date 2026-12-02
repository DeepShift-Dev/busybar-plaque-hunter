// The app's settings and what they mean: the children's names, the day the week starts, sounds, the song and tips. Pure, so
// tests/config.test.ts can try them; watch.ts reads them from the bar.
import { MAX_CHILDREN } from "./chart.ts";

/** The Song setting: the hunt (the default), the calm tune, or none. */
export type Song = "hunt" | "calm" | "off";

export interface Config {
  /** The children's names in order; empty for one chart that belongs to everyone. */
  readonly names: readonly string[];
  /** The day the week starts on: 0 for Sunday, 1 for Monday. */
  readonly weekStart: number;
  readonly sounds: boolean;
  /** The tune while brushing (only with sounds on). */
  readonly song: Song;
  /** Show tips: Always shows them at every launch; Once (false), only until they have been seen. */
  readonly tipsAlways: boolean;
}

export const DEFAULTS: Config = { names: [], weekStart: 1, sounds: true, song: "hunt", tipsAlways: false };

/** The longest name kept; the displays shorten it further if it is wide. */
const MAX_NAME = 10;

/** Letters the bar's fonts cannot draw, as the plain letters they come from. */
const PLAIN: Record<string, string> = {
  a: "àáâãäåā", c: "çćč", e: "èéêëēė", i: "ìíîïī", n: "ñń", o: "òóôõöøō", u: "ùúûüū", y: "ýÿ", s: "šś", z: "žźż",
  A: "ÀÁÂÃÄÅĀ", C: "ÇĆČ", E: "ÈÉÊËĒĖ", I: "ÌÍÎÏĪ", N: "ÑŃ", O: "ÒÓÔÕÖØŌ", U: "ÙÚÛÜŪ", Y: "ÝŸ", S: "ŠŚ", Z: "ŽŹŻ",
};

/** A name as the bar's fonts can draw it: accents taken off, anything else outside printable ASCII left out. */
export function cleanName(value: string): string {
  let out = "";
  for (const letter of value) {
    const code = letter.charCodeAt(0);
    if (code >= 32 && code <= 126) {
      out += letter;
      continue;
    }
    for (const plain of Object.keys(PLAIN)) {
      if (PLAIN[plain].includes(letter)) {
        out += plain;
        break;
      }
    }
  }
  return out.trim().slice(0, MAX_NAME).trim();
}

/** The settings from the bar's answer, with defaults for anything missing or odd. */
export function readConfig(values: Record<string, unknown>): Config {
  // One setting holds every name, in order, separated by commas: on the BUSY Bar it is a single row that says where
  // to type them.
  const typed = typeof values.names === "string" ? values.names.split(",") : [];
  const names = typed.map(cleanName).filter((name) => name !== "").slice(0, MAX_CHILDREN);
  return {
    names,
    weekStart: values.weekstart === "sun" ? 0 : 1,
    sounds: values.sounds !== false,
    // Before version 7 the setting was on or off: off stays off, on is the hunt.
    song: values.song === "calm" ? "calm" : values.song === "off" || values.song === false ? "off" : "hunt",
    tipsAlways: values.tips === "always",
  };
}

export function sameConfig(a: Config, b: Config): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}
