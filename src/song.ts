// Which sound a moment of brushing plays, with the Song setting on Hunt, Calm or Off. Pure, so tests/song.test.ts can
// check it.
//
// The bar plays one sound at a time, so with a song on, a new part's chime is in the song's first phrase (huntgo or
// songgo, huntnext or songnext), and each step of the part (plan.ts's STEP_MS, a critter popping) starts the next
// phrase, which has the pop on its first beat. With the song off, a new part plays its chime alone and a step its pop.
// The boss's step (plan.ts's BOSS_SLOT) growls as it rises: the hunt's last phrase with the growls in it, or with the
// song off the growls alone; the calm song stays calm.
import type { Song } from "./config.ts";
import type { Sound } from "./sound.ts";

/** Each song's phrase for each step of a part after its first. */
export const SONG_STEPS: Readonly<Record<"hunt" | "calm", readonly Sound[]>> = {
  hunt: ["huntb", "huntc", "huntd"],
  calm: ["songb", "songc", "songd"],
};

/** The sound for a new part ("go", "next") or a step (1 to 3) of it, the boss's step or another; null for none. */
export function cueSound(kind: "go" | "next" | "step", step: number, song: Song, boss = false): Sound | null {
  if (kind === "step" && boss && song !== "calm") return song === "hunt" ? "huntboss" : "boss";
  if (song === "off") return kind === "step" ? "pop" : kind;
  if (kind === "step") return SONG_STEPS[song][step - 1] ?? null;
  if (song === "hunt") return kind === "go" ? "huntgo" : "huntnext";
  return kind === "go" ? "songgo" : "songnext";
}
