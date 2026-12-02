// The front display (72x16), what the child sees. Every screen is a picture at the left and two lines beside it,
// the lines' capitals on rows 2-6 and 9-13 so the block sits in the middle.
import type { Element } from "./bar.ts";
import { type Half, MORNING } from "./chart.ts";
import { buttonLine, buttonPicture } from "./buttons.ts";
import { type Catch, KINDS } from "./critters.ts";
import { AMBER, DIM, FAINT, GOLD, GREEN, SKY, SOFT, WHITE, animation, box, countdown, picture, text, type Play } from "./elements.ts";
import type { Card } from "./hints.ts";
import { type Label, type Tone, inBack } from "./label.ts";
import { SPECIES } from "./pictures.ts";
import { BOSS_SLOT, PARTS, STEPS, type Stage } from "./plan.ts";
import { RANKS } from "./rank.ts";
import { STREAK_FROM, streakLine } from "./inarow.ts";
import { START_BUTTON, todayStickers, todayWidth } from "./stickers.ts";
import { fit, smallWidth } from "./widths.ts";
import { xpmOf } from "./xpm.ts";

const PIC_X = 1;
const PIC_Y = 1;
const TOP_Y = 0;
const BOTTOM_Y = 7;
/** Where text starts beside a 14 px picture, a tip card's 12 px button (x 15, as in every app's tips) and the 26 px
 * mouth: 2 px of space or more. */
const BESIDE_ICON = 17;
export const BESIDE_BUTTON = 15;
/** The start screen's tooth is 18 px wide, its headband's tails streaming out at its left: text starts 2 px after it. */
const BESIDE_TOOTH = 19;
const BESIDE_MOUTH = 29;
/** The Start/Pause button drawn in a line of text: its 3 rows level with the middle of the letters. */
const BUTTON_Y = 10;
const AFTER_BUTTON = 9;
/** Today's stickers stand at the display's right edge, 1 px in. */
function stickersX(children: number): number {
  return 71 - todayWidth(children);
}
/** The room for a child's name beside the tooth: 41 px with several children, 43 with one chart. */
export function nameRoom(children: number): number {
  return stickersX(children) - 2 - BESIDE_TOOTH;
}
/** The room beside the mouth, 1 px from the display's edge. */
const MOUTH_ROOM = 71 - BESIDE_MOUTH;
/** A count of the count-in: "3 2 1" a digit every 6 px, the one now lit. */
const COUNT_STEP = 6;

/**
 * Alternates an animation between two ids whenever what it plays changes: the bar goes on playing an element whose
 * id it already has, so a new picture under the other id starts from its first frame.
 */
export type Turns = (prefix: string, key: string) => string;

export function createTurns(): Turns {
  const last = new Map<string, { key: string; turn: number }>();
  return (prefix, key) => {
    const was = last.get(prefix);
    const turn = was === undefined ? 0 : was.key === key ? was.turn : was.turn + 1;
    last.set(prefix, { key, turn });
    return `${prefix}${turn % 2}`;
  };
}

/** The hunter: the tooth in its headband, in its rank's colour (rank.ts), the tails fluttering. */
const tooth = (rank: number): Element => animation(`tooth${rank}`, { name: `tooth${rank}`, loop: true }, PIC_X, PIC_Y);

/** Before the settings are known: the tooth alone, which stays as the start screen comes. */
export function placeholderFront(rank: number): Element[] {
  return [tooth(rank)];
}

/** A tip card, laid out as in every app's tips: the button at the left, the control in button blue, what it does in grey. */
export function hintFront(card: Card): Element[] {
  return [
    buttonPicture(card.button),
    ...buttonLine("top", card.control, WHITE, BESIDE_BUTTON, TOP_Y),
    text("bottom", card.does, "small", SOFT, BESIDE_BUTTON, BOTTOM_Y),
  ];
}

export interface Pick {
  /** The child's name, or with one chart the hunter's rank. */
  readonly title: string;
  readonly color: string;
  /** The child's hunter rank (rank.ts): the headband's colour. */
  readonly rank: number;
  /** Today's stickers (MORNING, NIGHT, both or none). */
  readonly got: number;
  readonly children: number;
  readonly picked: number;
}

/** Who's brushing: the tooth in its rank's headband, the name (or the rank), "[Start] brush", and today's two stickers. */
export function pickFront(pick: Pick): Element[] {
  return [
    tooth(pick.rank),
    text("top", fit(pick.title, nameRoom(pick.children)), "small", pick.color, BESIDE_TOOTH, TOP_Y),
    picture("go", START_BUTTON, BESIDE_TOOTH, BUTTON_Y),
    text("bottom", "brush", "small", WHITE, BESIDE_TOOTH + AFTER_BUTTON, BOTTOM_Y),
    picture("today", todayStickers(pick.got, pick.children, pick.picked), stickersX(pick.children), PIC_Y),
  ];
}

export interface RunFront {
  readonly stage: Stage;
  /** The step of the part under way, 0 to STEPS - 1 (plan.ts's stepAt): its critter is slot part * STEPS + step. */
  readonly step: number;
  readonly paused: boolean;
  readonly pausedByBack: boolean;
  /** When the two minutes end, in whole seconds of the bar's clock. */
  readonly endsAt: number;
  /** Changes whenever the time counted to changes (every pause): the countdown and the animations start anew. */
  readonly clock: number;
  /** Changes with every new run: its count-in starts from the first frame. */
  readonly serial: number;
  /** The critter hiding in each slot (critters.ts). */
  readonly critters: readonly number[];
  /**
   * Whether the step under way began while the run was moving: then its critter peeks out from the start, and the one
   * before pops. A step already under way when the run went on after a pause shows its critter chased from the start.
   */
  readonly fresh: boolean;
  /** The words beside the mouth (label.ts): the part, a catch word, the back teeth or the boss. */
  readonly label: Label | null;
  /** The boss's health, 1 to 0, while it holds out; null otherwise. */
  readonly health: number | null;
}

/** The colour of the words beside the mouth. */
const TONES: Record<Tone, string> = { part: WHITE, catch: GOLD, back: AMBER, boss: "#FF5A48FF" };

/** The boss's health bar, after "Boss!" on the top line, level with its capitals. */
const BAR_X = BESIDE_MOUTH + 21;
const BAR_W = 71 - BAR_X;
const BAR_Y = 3;
const BAR_H = 3;
const BAR_EMPTY = "#4A1814FF";
const BAR_FULL = "#FF4A30FF";

/** The critters lie over the mouth, the words over both. */
const CRITTER_Z = 1;

/**
 * A critter's animation in a part: go (its whole step), chase (the chase alone), still or pop, each with "back" in
 * front of it in the part's back teeth; the boss's has go, chase and still.
 */
function critter(id: string, kind: number, part: number, section: string, loop: boolean, boss = false): Element {
  return animation(id, { name: boss ? `boss${kind}` : `crit${kind}p${part}`, loop, section }, PIC_X, PIC_Y, CRITTER_Z);
}

/** A critter's section in the part's front or back teeth: the boss's sections have no "back". */
function sectionOf(name: string, back: boolean, boss: boolean): string {
  return back && !boss ? `back${name}` : name;
}

/** The mouth and what goes with it: the count-in, a part being brushed with its critter, or a pause. */
export function runFront(run: RunFront, turns: Turns): Element[] {
  const { stage } = run;
  const part = stage.kind === "part" ? stage.part : stage.kind === "done" ? PARTS - 1 : 0;
  const step = stage.kind === "done" ? STEPS - 1 : run.step;
  const slot = part * STEPS + step;
  const kind = run.critters[slot];
  // The part's last two critters hide in its back teeth, and the brush goes there after them; the last is the boss.
  const back = inBack(step);
  const boss = slot === BOSS_SLOT;
  // The mouth plays the step from its start, the part coming clean as it goes (s0 to s3); a step gone on after a
  // pause loops at its middle (l0 to l3), and a pause holds still (st0 to st3).
  let play: Play;
  if (run.paused) play = { name: `brush${part}`, loop: false, section: `st${step}` };
  else if (stage.kind === "ready") play = { name: "ready", loop: false };
  else if (run.fresh) play = { name: `brush${part}`, loop: false, section: `s${step}` };
  else play = { name: `brush${part}`, loop: true, section: `l${step}` };
  // The brush starts again with each step and each going on, in the same request as the critter: the two play
  // frame-locked, so the critter always flees from where the brush is.
  const mouthKey = stage.kind === "ready" ? `${run.serial}/ready` : `${run.serial}/${play.name}/${play.section ?? ""}/${step}/${run.clock}`;
  const mouth = animation(turns("mouth", mouthKey), play, PIC_X, PIC_Y);

  if (run.paused) {
    const out = [mouth];
    if (stage.kind === "part") {
      const still = sectionOf("still", back, boss);
      out.push(critter(turns("crit", `${run.serial}/${slot}/${still}/${run.clock}`), kind, part, still, false, boss));
    }
    // Both pauses say how to go on; after Back, the top line also says that Back again stops.
    return [
      ...out,
      ...buttonLine("top", run.pausedByBack ? "Back: stop" : "Paused", AMBER, BESIDE_MOUTH, TOP_Y),
      picture("go", START_BUTTON, BESIDE_MOUTH, BUTTON_Y),
      text("bottom", "go on", "small", WHITE, BESIDE_MOUTH + AFTER_BUTTON, BOTTOM_Y),
    ];
  }
  // The last frame of a run: the mouth alone, so no words show over the celebration that starts from it (and the last
  // critter pops in the celebration itself).
  if (stage.kind === "done") return [mouth];
  if (stage.kind === "ready") {
    const counts = [3, 2, 1].map((n, i) => text(`c${n}`, String(n), "small", n === stage.count ? GOLD : FAINT, BESIDE_MOUTH + i * COUNT_STEP, BOTTOM_Y));
    return [mouth, text("top", "Get ready", "small", WHITE, BESIDE_MOUTH, TOP_Y), ...counts];
  }
  const section = sectionOf(run.fresh ? "go" : "chase", back, boss);
  const out = [mouth, critter(turns("crit", `${run.serial}/${slot}/${section}/${run.clock}`), kind, part, section, !run.fresh, boss)];
  if (run.fresh && slot > 0) {
    // The critter of the step before pops where it was, as this one waits to peek out.
    const before = slot - 1;
    const pop = inBack(before % STEPS) ? "backpop" : "pop";
    out.push(critter(turns("pop", `${run.serial}/${before}`), run.critters[before], Math.floor(before / STEPS), pop, false));
  }
  const label = run.label ?? { text: "", tone: "part" };
  out.push(text("top", label.text, "small", TONES[label.tone], BESIDE_MOUTH, TOP_Y));
  if (run.health !== null) {
    // The boss's health: a dark bar, and over it the red that is left.
    out.push(box("hpbg", BAR_X, BAR_Y, BAR_W, BAR_H, BAR_EMPTY));
    const left = Math.round(BAR_W * run.health);
    if (left > 0) out.push(box("hp", BAR_X, BAR_Y, left, BAR_H, BAR_FULL));
  }
  out.push(countdown(`time${run.clock % 2}`, run.endsAt, SKY, BESIDE_MOUTH, BOTTOM_Y));
  return out;
}

/** A brushing left partway, offered back: the mouth at the part it had reached with its first critter, the child, "Resume". */
export function resumeFront(part: number, kind: number, title: string, color: string, turns: Turns): Element[] {
  // Going on brushes the part again from its beginning, with its first critter.
  const play: Play = { name: `brush${part}`, loop: false, section: "st0" };
  return [
    animation(turns("mouth", `resume/${play.name}`), play, PIC_X, PIC_Y),
    critter(turns("crit", `resume/${part}`), kind, part, "still", false),
    text("top", fit(title, MOUTH_ROOM), "small", color, BESIDE_MOUTH, TOP_Y),
    text("bottom", "Resume", "small", GREEN, BESIDE_MOUTH, BOTTOM_Y),
  ];
}

/** A critter not found yet: its shape, dark. */
const SHAPE = "#2A3040";
const shapes = new Map<number, string>();

export function shapeOf(kind: number): string {
  let xpm = shapes.get(kind);
  if (xpm === undefined) {
    const rows = SPECIES[kind].rows.map((row) => row.replace(/[^.]/g, "A"));
    xpm = xpmOf(rows[0].length, rows.length, new Map([[SHAPE, "A"]]), rows);
    shapes.set(kind, xpm);
  }
  return xpm;
}

/** A found critter, bobbing and blinking. */
function pet(kind: number, turns: Turns): Element {
  return animation(turns("pet", `pet${kind}`), { name: `pet${kind}`, loop: true }, PIC_X, PIC_Y);
}

/** The room beside a 14 px picture, 1 px from the display's edge. */
const ICON_ROOM = 71 - BESIDE_ICON;

/** "7 chased", or for a rare one "Rare! 1 chased" (just the count when that would not fit). */
export function chasedLine(kind: number, count: number): string {
  const rare = `Rare! ${count} chased`;
  return SPECIES[kind].rare && smallWidth(rare) <= ICON_ROOM ? rare : `${count} chased`;
}

/** A Germ Log page's number, "No. 3": the kind's place in the log. */
export function numberOf(kind: number): string {
  return `No.${kind + 1}`;
}

/**
 * The Germ Log: page 0 says how many kinds are found (and how to look through them); then a page for each kind, the
 * critter beside its name, its number and how many were chased, or its dark shape and "Not found yet". OK flips a
 * page to its critter's fact.
 */
export function crittersFront(page: number, fact: boolean, counts: readonly number[], turns: Turns): Element[] {
  if (page === 0) {
    let found = 0;
    let newest = -1;
    for (let k = 0; k < KINDS; k += 1) {
      if (counts[k] > 0) {
        found += 1;
        newest = k;
      }
    }
    if (found === 0) {
      return [
        picture("shape", shapeOf(0), PIC_X, PIC_Y),
        text("top", "No critters yet", "small", WHITE, BESIDE_ICON, TOP_Y),
        ...buttonLine("bottom", "Start to hunt", SOFT, BESIDE_ICON, BOTTOM_Y),
      ];
    }
    return [
      pet(newest, turns),
      text("top", `${found} of ${KINDS} found`, "small", WHITE, BESIDE_ICON, TOP_Y),
      ...buttonLine("bottom", "Turn to look", SOFT, BESIDE_ICON, BOTTOM_Y),
    ];
  }
  const kind = page - 1;
  const species = SPECIES[kind];
  const found = counts[kind] > 0;
  const pic = found ? pet(kind, turns) : picture("shape", shapeOf(kind), PIC_X, PIC_Y);
  if (fact) {
    // Its fact, once found; until then, how to learn it.
    const [first, second] = found ? species.fact : ["Chase one to", "learn more"];
    return [pic, text("top", first, "small", WHITE, BESIDE_ICON, TOP_Y), text("bottom", second, "small", SOFT, BESIDE_ICON, BOTTOM_Y)];
  }
  const number = numberOf(kind);
  return [
    pic,
    text("top", found ? species.name : "? ? ?", "small", found ? `${species.color}FF` : FAINT, BESIDE_ICON, TOP_Y),
    text("num", number, "small", DIM, 71 - smallWidth(number), TOP_Y),
    text("bottom", found ? chasedLine(kind, counts[kind]) : species.rare ? "Rare: hiding" : "Not found yet", "small", SOFT, BESIDE_ICON, BOTTOM_Y),
  ];
}

/**
 * Two minutes done: first the boss bursts toward the child, then the celebration, each as large as the display and on
 * top of everything.
 */
export function cheerFront(half: Half, burst: number | null): Element[] {
  if (burst !== null) return [animation("burst", { name: `burst${burst}`, loop: false }, 0, 0, 2)];
  return [animation("cheer", { name: half === MORNING ? "cheersun" : "cheermoon", loop: false }, 0, 0, 2)];
}

/** What the end cards show. */
export interface DoneCard {
  readonly half: Half;
  readonly praise: string;
  readonly chased: number;
  readonly caught: Catch | null;
  /** Days in a row, counting this brushing (inarow.ts). */
  readonly streak: number;
  /** The rank this brushing earned, shown on a card of its own before the others; null for none. */
  readonly rankUp: number | null;
}

/**
 * After the celebration: a new rank first, the tooth in its new headband; then a rare or new critter, its name in its
 * colour; otherwise the sticker, a kind word and the days in a row (or, before there are two, how many critters were
 * chased).
 */
export function doneFront(card: DoneCard, rankFirst: boolean, turns: Turns): Element[] {
  const { half, praise, chased, caught, streak, rankUp } = card;
  if (rankFirst && rankUp !== null) {
    const rank = RANKS[rankUp];
    return [tooth(rankUp), text("top", "Rank up!", "small", GOLD, BESIDE_TOOTH, TOP_Y), text("bottom", rank.name, "small", rank.color, BESIDE_TOOTH, BOTTOM_Y)];
  }
  if (caught !== null) {
    const species = SPECIES[caught.kind];
    return [
      pet(caught.kind, turns),
      text("top", caught.rare ? "Rare critter!" : "New critter!", "small", GOLD, BESIDE_ICON, TOP_Y),
      text("bottom", species.name, "small", `${species.color}FF`, BESIDE_ICON, BOTTOM_Y),
    ];
  }
  const morning = half === MORNING;
  return [
    animation("sticker", { name: morning ? "sun" : "moon", loop: true }, PIC_X, PIC_Y),
    text("top", praise, "small", WHITE, BESIDE_ICON, TOP_Y),
    text("bottom", streak >= STREAK_FROM ? streakLine(streak) : `${chased} chased`, "small", morning ? GOLD : SKY, BESIDE_ICON, BOTTOM_Y),
  ];
}
