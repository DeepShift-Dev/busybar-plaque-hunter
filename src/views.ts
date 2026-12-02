// What the two displays show for the app's state at a moment: main.ts hands in a snapshot, front.ts and back.ts
// build the elements. The back display gets a key, so its elements are built only when something on it changed.
import { type ChartBack, type CrittersBack, type Help, type RunBack, chartBack, crittersBack, runBack } from "./back.ts";
import type { Element } from "./bar.ts";
import { type Half, type Stickers, count, halfAt, stickersOn, weekOf } from "./chart.ts";
import type { BarClock } from "./clock.ts";
import type { Config } from "./config.ts";
import { type Catch, type Collections, collectionOf } from "./critters.ts";
import { CHILD_COLORS, WHITE } from "./elements.ts";
import { type Turns, cheerFront, crittersFront, doneFront, hintFront, pickFront, placeholderFront, resumeFront, runFront } from "./front.ts";
import type { Card } from "./hints.ts";
import { healthAt, inBack, labelAt } from "./label.ts";
import { BOSS_SLOT, PARTS, PART_NAMES, STEPS, type Run, chasedAt, clockText, endsAt, leftMs, stageAt, stepAt, stepBegan } from "./plan.ts";
import { RANKS, rankOf } from "./rank.ts";
import { streakOn } from "./inarow.ts";

/**
 * pick: who's brushing; critters: a child's collection (the Germ Log); resume: a brushing left partway, offered back;
 * run: brushing; cheer: the celebration; done: the end card.
 */
export type View = "pick" | "critters" | "resume" | "run" | "cheer" | "done";

/** A finished brushing, as the celebration and the end card show it. */
export interface Finished {
  readonly child: number;
  readonly half: Half;
  readonly praise: string;
  /** How many critters were chased out. */
  readonly chased: number;
  /** A rare or new critter to show, or null. */
  readonly caught: Catch | null;
  /** The boss that bursts as the celebration starts. */
  readonly boss: number;
  /** The rank the brushing earned, or null. */
  readonly rankUp: number | null;
  /** Days in a row, counting this brushing. */
  readonly streak: number;
}

export interface State {
  /** False until the settings are known: until then the tooth stands alone, so no name shows that is not there. */
  readonly ready: boolean;
  readonly view: View;
  readonly config: Config;
  readonly picked: number;
  /** The Germ Log's page: 0 for how many are found, then one for each kind. */
  readonly page: number;
  /** Whether the Germ Log page shows its critter's fact. */
  readonly fact: boolean;
  readonly stickers: Stickers;
  readonly collections: Collections;
  readonly run: Run | null;
  /** Goes up with every new run. */
  readonly serial: number;
  readonly finished: Finished | null;
  /** While the boss bursts, before the celebration itself. */
  readonly bursting: boolean;
  /** On the end cards: whether the new rank's card shows (it comes first). */
  readonly rankCard: boolean;
  /** The hint card showing, if any. */
  readonly card: Card | null;
  readonly clock: BarClock;
  /** The moment to show, on the app's clock. */
  readonly now: number;
  /** A turn of the wheel with nothing to do: the front's top line, 1 px that way for a moment (-1, 0 or 1). */
  readonly nudge: number;
  /** The bar's address on the home network, for where to type the names; null until known. */
  readonly address: string | null;
}

/** The app's name, as the bar's web page lists it. */
export const APP_NAME = "Plaque Hunter";

const DAY_LETTERS = "SMTWTFS";

/** The days' letters from the day the week starts on: "MTWTFSS" or "SMTWTFS". */
function weekLetters(config: Config): string {
  return DAY_LETTERS.slice(config.weekStart) + DAY_LETTERS.slice(0, config.weekStart);
}

export function childCount(config: Config): number {
  return Math.max(1, config.names.length);
}

/** A child's colour: their name, their row of the chart, the status lights. White when there is one chart for everyone. */
export function colorOf(config: Config, child: number): string {
  return config.names.length > 0 ? CHILD_COLORS[child] : WHITE;
}

/** The day a sticker would go to now: "today" for the charts, which runs on past midnight until 4:00. */
function todayOf(state: State): number {
  return halfAt(state.now, state.clock.offset).day;
}

function barSeconds(state: State, at: number): number {
  return Math.round((at + state.clock.skew) / 1000);
}

/** How far before a step's start the run may have gone on and the step still count as begun while it moved. */
const FRESH_SLACK_MS = 100;

function runFrontOf(state: State, run: Run, turns: Turns): Element[] {
  const began = stepBegan(run, state.now);
  return runFront(
    {
      stage: stageAt(run, state.now),
      step: stepAt(run, state.now),
      paused: run.pausedAt !== null,
      pausedByBack: run.pausedByBack,
      endsAt: barSeconds(state, endsAt(run)),
      clock: run.clock,
      serial: state.serial,
      critters: run.critters,
      fresh: began !== null && began >= run.since - FRESH_SLACK_MS,
      label: labelAt(run, state.now),
      health: healthAt(run, state.now),
    },
    turns,
  );
}

/** The front for the state, with its top line nudged 1 px while a turn of the wheel has nothing to do. */
export function frontOf(state: State, turns: Turns): Element[] {
  const out = plainFront(state, turns);
  if (state.nudge === 0) return out;
  // The whole top line moves, every part of it ("top", "top_1"...).
  return out.map((e) => (e.type === "text" && (e.id === "top" || e.id.startsWith("top_")) ? { ...e, x: (e.x ?? 0) + state.nudge } : e));
}

function plainFront(state: State, turns: Turns): Element[] {
  const { config, picked, finished, run } = state;
  if (state.card !== null) return hintFront(state.card);
  const rank = rankOf(collectionOf(state.collections, picked).brushings);
  if (!state.ready) return placeholderFront(rank);
  const today = todayOf(state);
  switch (state.view) {
    case "pick":
      // With one chart, the hunter's rank where a name would be, in the headband's colour.
      return pickFront({
        title: config.names.length > 0 ? config.names[picked] : RANKS[rank].name,
        color: config.names.length > 0 ? colorOf(config, picked) : RANKS[rank].color,
        rank,
        got: stickersOn(state.stickers, picked, today),
        children: childCount(config),
        picked,
      });
    case "critters":
      return crittersFront(state.page, state.fact, collectionOf(state.collections, picked).counts, turns);
    case "resume": {
      if (run === null) return placeholderFront(rank);
      const stage = stageAt(run, state.now);
      const part = stage.kind === "part" ? stage.part : 0;
      const name = config.names[run.child];
      return resumeFront(part, run.critters[part * STEPS], name ?? "Brushing", colorOf(config, run.child), turns);
    }
    case "run":
      return run === null ? placeholderFront(rank) : runFrontOf(state, run, turns);
    case "cheer":
      return finished === null ? placeholderFront(rank) : cheerFront(finished.half, state.bursting ? finished.boss : null);
    case "done":
      return finished === null ? placeholderFront(rank) : doneFront(finished, state.rankCard, turns);
  }
}

function runBackOf(state: State, run: Run, help: Help): RunBack {
  const stage = stageAt(run, state.now);
  const paused = run.pausedAt !== null;
  const who = state.config.names[run.child] ?? "";
  const part = stage.kind === "part" ? stage.part : -1;
  let title: string;
  if (state.view === "resume") title = who === "" ? "Resume brushing?" : `${who}: resume?`;
  else if (paused) title = who === "" ? "Paused" : `${who}: paused`;
  else title = who === "" ? "Brushing" : `${who} is brushing`;
  // Under the part's name: which part of the four it is, or that its critters are in the back teeth, or the boss.
  let sub = "TWO MINUTES";
  if (part >= 0) {
    const step = stepAt(run, state.now);
    if (part * STEPS + step === BOSS_SLOT) sub = "BOSS!";
    else sub = inBack(step) ? "BACK TEETH" : `PART ${part + 1} OF ${PARTS}`;
  }
  return {
    title,
    label: part >= 0 ? PART_NAMES[part] : "Get ready",
    sub,
    mouth: part >= 0 ? `mouth${part}` : "mouthready",
    endsAt: part >= 0 && !paused ? barSeconds(state, endsAt(run)) : null,
    still: part >= 0 && paused ? clockText(leftMs(run, state.now)) : null,
    chased: part >= 0 ? chasedAt(run, state.now) : null,
    clock: run.clock,
    help,
  };
}

/** The help lines while the tips show: every control moves on one card, and Back puts them away. */
export const TIPS_HELP: Help = ["START: NEXT   OK: NEXT   TURN: NEXT", "BACK: END TIPS"];

/**
 * The two help lines of the screen showing, in the format every app shares: Start/Pause first, then OK, then the
 * wheel; Back always named on the second line, with the word for what it does there.
 */
export function helpOf(state: State): Help {
  if (state.card !== null) return TIPS_HELP;
  const named = childCount(state.config) > 1;
  switch (state.view) {
    case "pick":
      return ["START: BRUSH   OK: GERM LOG", `TURN: ${named ? "WHO'S BRUSHING" : "GERM LOG"}   BACK: LEAVE`];
    case "critters": {
      // OK opens the log at its first page, then flips a page between its critter and its fact (which a page also does
      // by itself); the same words either way, so the back display stays still as the page cycles.
      const ok = state.page === 0 ? "OPEN" : "FLIP";
      return [`START: BRUSH   OK: ${ok}`, "TURN: LOOK THROUGH   BACK: CLOSE"];
    }
    case "resume":
      return ["START: GO ON   OK: GO ON", "BACK: FORGET IT"];
    case "run": {
      const run = state.run;
      if (run === null || run.pausedAt !== null) return ["START: GO ON   OK: GO ON", "BACK: STOP"];
      // In the count-in Back stops at once; while brushing it pauses, and a second Back stops.
      const counting = stageAt(run, state.now).kind === "ready";
      return ["START: PAUSE   OK: PAUSE", counting ? "BACK: STOP" : "BACK: PAUSE"];
    }
    case "cheer":
    case "done":
      return ["START: GO ON   OK: GO ON", "BACK: GO ON"];
  }
}

/** With one chart, where to type the children's names for a chart each: the bar's own address when it is known. */
export function inviteOf(state: State): readonly string[] {
  if (state.config.names.length > 0) return [];
  if (state.address === null) return ["A chart for each child: type names in", `the bar's web page > Apps > ${APP_NAME}`];
  return ["A chart for each child: type names at", `${state.address} > Apps > ${APP_NAME}`];
}

function chartBackOf(state: State): ChartBack {
  const { config, stickers } = state;
  const today = todayOf(state);
  const days = weekOf(today, config.weekStart);
  const rows: number[][] = [];
  for (let child = 0; child < childCount(config); child += 1) rows.push(days.map((day) => stickersOn(stickers, child, day)));
  return {
    names: config.names,
    picked: state.picked,
    rows,
    today: days.indexOf(today),
    letters: weekLetters(config),
    count: count(stickers, state.picked, days),
    streak: streakOn(collectionOf(state.collections, state.picked).streak, today),
    invite: inviteOf(state),
    help: helpOf(state),
  };
}

/** The back display: its key, and how to build its elements. */
export function backOf(state: State): { key: string; build: () => readonly Element[] } {
  if (!state.ready) return { key: "none", build: () => [] };
  const running = state.view === "run" || state.view === "resume";
  if (running && state.run !== null && stageAt(state.run, state.now).kind !== "done") {
    const run = runBackOf(state, state.run, helpOf(state));
    return { key: `run${JSON.stringify(run)}`, build: () => runBack(run) };
  }
  if (state.view === "critters" && state.card === null) {
    const who = state.config.names[state.picked];
    const view: CrittersBack = {
      who: who === undefined ? "" : who.toUpperCase(),
      counts: collectionOf(state.collections, state.picked).counts,
      open: state.page - 1,
      help: helpOf(state),
    };
    return { key: `critters${JSON.stringify(view)}`, build: () => crittersBack(view) };
  }
  const chart = chartBackOf(state);
  return { key: `chart${JSON.stringify(chart)}`, build: () => chartBack(chart) };
}
