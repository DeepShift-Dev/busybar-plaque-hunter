// Plaque Hunter: a two-minute tooth-brushing guide for children. Little germ critters hide in the part of the mouth
// being brushed and the brushing chases them out, sixteen in two minutes; each child collects them in their Germ Log,
// and gets a sun or moon sticker on the family's chart for each morning and night.
//
//   Tips             Start, OK or the wheel: the next card   Back: put them away (and stay)
//   Who's brushing   Start: brush   OK: Germ Log   wheel: who's brushing (one chart: Germ Log)   Back: leave
//   Germ Log         Start: brush   OK: open, then a critter's fact and back (a page cycles by itself too)
//                    wheel: turn the pages   Back: close
//   Resume           Start or OK: go on with a brushing left partway   Back: forget it
//   Brushing         Start or OK: pause, go on   Back: pause, then stop (in the count-in: stop)
//   Celebration      Start, OK or Back: on to the end cards (Start and OK only after its first second)
//   End cards        Start, OK or Back: a new rank's card on to the next, the last back to Who's brushing (by itself
//                    after 4 s and 8 s)
//
// A turn of the wheel where it has nothing to do (resume, brushing, done) nudges the front's top line and plays the
// soft low note.
//
// This file only wires the parts together: the state, what each control does to it, and when to draw. The rules are
// in plan.ts, chart.ts and critters.ts, the timing of a run in brushing.ts, what the displays show in views.ts.
import manifest from "./appmeta/manifest.json";
import { apiVersion, barTime, clear, draw as drawElements, wifiAddress } from "./bar.ts";
import { createBrushing } from "./brushing.ts";
import { type Half, addSticker, firstToBrush, halfAt, nextChild, prune } from "./chart.ts";
import { type BarClock, guessClock, measureClock } from "./clock.ts";
import { cycleMs, decide } from "./controls.ts";
import { addHunt, bestCatch, collectionOf, planHunt } from "./critters.ts";
import { type Config, DEFAULTS, sameConfig } from "./config.ts";
import { GREEN_LED } from "./elements.ts";
import { createTurns } from "./front.ts";
import { createHints } from "./hints.ts";
import { type Intent, decode } from "./input.ts";
import { BOSS_SLOT, type Cue, type Run, STEPS, endsAt, restoredRun, stageAt, stepAt } from "./plan.ts";
import { rankedUp } from "./rank.ts";
import { resumable, toSave } from "./resume.ts";
import { clearsOnBack, createScreen } from "./screen.ts";
import { cueSound } from "./song.ts";
import { SOUND_LEAD_MS, createPlayer } from "./sound.ts";
import { forgetRun, hintSeen, loadCollections, loadRun, loadStickers, markHintSeen, saveCollections, saveRun, saveStickers } from "./store.ts";
import { createTimer } from "./timer.ts";
import { type Finished, type State, type View, backOf, childCount, colorOf, frontOf } from "./views.ts";
import { streakOn } from "./inarow.ts";
import { watchConfig } from "./watch.ts";
import { createPraise, createRandom } from "./words.ts";

const APP = manifest.id;

/** The boss's burst (26 frames at 25 a second), then the celebration... */
const BURST_MS = 1040;
/** ...which lasts 86 frames, then the end cards: a new rank's card for this long... */
const CHEER_MS = 3400;
const RANK_MS = 4000;
/** ...and the last card, which goes back to Who's brushing by itself after this long. */
const DONE_MS = 8000;
/** How long the start waits for the settings before going on with the defaults. */
const FIRST_WAIT_MS = 1500;
/** How often the displays are looked at again, so the charts move on at midnight with nobody touching the bar. */
const REFRESH_MS = 30_000;
/** How long a turn with nothing to do nudges the front's top line. */
const NUDGE_MS = 180;

function main(): void {
  const report = (err: unknown): void => console.error(`${APP}: ${err instanceof Error ? err.message : String(err)}`);

  const screen = createScreen(APP, { draw: drawElements, clear }, report);
  const stickers = loadStickers(report);
  const collections = loadCollections(report);
  const turns = createTurns();
  const random = createRandom(Date.now());
  const praise = createPraise(random);
  const burstTimer = createTimer();
  const cheerTimer = createTimer();
  const rankTimer = createTimer();
  const doneTimer = createTimer();
  const refresh = createTimer();
  const firstWait = createTimer();
  const nudgeTimer = createTimer();
  const factTimer = createTimer();
  const exit = createTimer();

  let config: Config = DEFAULTS;
  let ready = false;
  let clock: BarClock = guessClock();
  let view: View = "pick";
  let picked = 0;
  /** The Germ Log's page, and whether it shows its critter's fact. */
  let page = 0;
  let fact = false;
  let finished: Finished | null = null;
  /** While the boss bursts, before the celebration. */
  let bursting = false;
  /** While a new rank's card shows, before the other end card. */
  let rankCard = false;
  /** Whether the bar takes the app's elements away on a short Back (firmware 1.3.1). */
  let backClears = false;
  let stopped = false;
  /** When the celebration began, for its guard. */
  let cheerAt = 0;
  /** The front's top line, 1 px to one side while a turn with nothing to do shows. */
  let nudged = 0;
  /** The bar's address, for where to type the names. */
  let address: string | null = null;
  /** Whether any control was used since the app opened: Show tips on Always waits for the settings, not for this. */
  let pressed = false;
  /** A press made before the settings were known: it acts as soon as they are, never lost. */
  let pending: Intent | null = null;

  const player = createPlayer(APP, () => config.sounds, report);
  const hints = createHints(
    () => {
      maybePickHint();
      draw();
    },
    { seen: (hint) => hintSeen(hint, report), mark: (hint) => markHintSeen(hint, report) },
  );
  const brushing = createBrushing(() => clock.skew, (cue, run) => onCue(cue, run));

  const children = (): number => childCount(config);
  /** The half-day a sticker would go to now. */
  const nowHalf = (): { day: number; half: Half } => halfAt(Date.now(), clock.offset);

  /** The displays show what will be true when the request gets there: about as long as a sound takes to start. */
  function draw(led?: string): void {
    if (stopped) return;
    const state: State = {
      ready,
      view,
      config,
      picked,
      page,
      fact,
      stickers,
      collections,
      run: brushing.run,
      serial: brushing.serial,
      finished,
      bursting,
      rankCard,
      card: hints.card,
      clock,
      now: Date.now() + SOUND_LEAD_MS,
      nudge: nudged,
      address,
    };
    const back = backOf(state);
    screen.show({ front: frontOf(state, turns), backKey: back.key, back: back.build, led });
  }

  // ------------------------------------------------------------ brushing

  function onCue(cue: Cue, run: Run): void {
    if (stopped) return;
    if (cue.kind === "done") {
      finish(run);
    } else if (cue.kind === "tick") {
      player.play("tick");
      draw();
    } else if (cue.kind === "line") {
      // Only the words beside the mouth, or the boss's health bar.
      draw();
    } else if (cue.kind === "step") {
      // A critter pops and the next peeks out: the pop, or the song's next phrase with the pop on its first beat.
      const stage = stageAt(run, cue.at);
      const step = stepAt(run, cue.at);
      const boss = stage.kind === "part" && stage.part * STEPS + step === BOSS_SLOT;
      const phrase = cueSound("step", step, config.song, boss);
      if (phrase !== null) player.play(phrase);
      draw();
    } else {
      // A new part: its chime, or with a song on, the song's first phrase with the chime in it.
      const chime = cueSound(cue.kind, 0, config.song);
      if (chime !== null) player.play(chime);
      draw(colorOf(config, run.child));
      // Each new part is kept, so a brushing left partway can go on from it next time.
      const stage = stageAt(run, cue.at);
      const saved = stage.kind === "part" ? toSave(run.child, config.names, stage.part, run.critters, Date.now()) : null;
      if (saved !== null) saveRun(saved, report);
    }
  }

  function startRun(): void {
    factTimer.cancel();
    finished = null;
    view = "run";
    player.stop();
    forgetRun(report);
    // Which critters hide in this brushing: decided now, from the child's collection.
    brushing.start(picked, planHunt(collectionOf(collections, picked), random));
    draw();
  }

  /**
   * A critter's page in the Germ Log turns between the critter and its fact by itself, so a child sees the fact without
   * pressing anything; a new page starts on the critter, and OK flips it at once and starts the wait again.
   */
  function cycleFacts(): void {
    factTimer.cancel();
    if (view !== "critters" || page === 0) return;
    factTimer.start(cycleMs(fact), () => {
      if (stopped || view !== "critters" || page === 0) return;
      fact = !fact;
      draw();
      cycleFacts();
    });
  }

  /** A turn of the wheel with nothing to do: the top line nudges that way and back, with the soft low note. */
  function nudge(delta: number): void {
    nudged = delta > 0 ? 1 : -1;
    player.play("edge");
    draw();
    nudgeTimer.start(NUDGE_MS, () => {
      nudged = 0;
      draw();
    });
  }

  /** Two minutes done: the sticker goes on, the critters go into the child's collection, and the celebration plays. */
  function finish(run: Run): void {
    // The run's last frame first: its words go, and the celebration starts from the mouth that stays.
    draw();
    brushing.stop();
    forgetRun(report);
    const { day, half } = halfAt(endsAt(run), clock.offset);
    const earned = addSticker(stickers, run.child, day, half);
    if (earned) {
      prune(stickers, day);
      saveStickers(stickers, report);
    }
    const before = collectionOf(collections, run.child);
    const after = addHunt(before, run.critters, day);
    collections[String(run.child)] = after;
    saveCollections(collections, report);
    finished = {
      child: run.child,
      half,
      praise: praise(),
      chased: run.critters.length,
      caught: bestCatch(before, run.critters),
      boss: run.critters[BOSS_SLOT],
      rankUp: rankedUp(before.brushings, after.brushings),
      streak: streakOn(after.streak, day),
    };
    // The boss bursts toward the child, then the celebration.
    view = "cheer";
    bursting = true;
    cheerAt = Date.now();
    player.stop();
    player.play("burst");
    draw(GREEN_LED);
    burstTimer.start(BURST_MS, () => {
      if (view !== "cheer") return;
      bursting = false;
      player.play("cheer");
      draw();
      cheerTimer.start(CHEER_MS, showDone);
    });
  }

  /** The end cards: a new rank first, with a jingle; then a new or rare critter (with its jingle) or the sticker. */
  function showDone(): void {
    burstTimer.cancel();
    cheerTimer.cancel();
    bursting = false;
    view = "done";
    rankCard = finished !== null && finished.rankUp !== null;
    if (rankCard) {
      player.play("found");
      draw();
      rankTimer.start(RANK_MS, showLastCard);
    } else {
      showLastCard();
    }
  }

  function showLastCard(): void {
    rankTimer.cancel();
    rankCard = false;
    if (finished !== null && finished.caught !== null) player.play("found");
    draw();
    doneTimer.start(DONE_MS, toPick);
  }

  /** Back to Who's brushing, on the next child without this half-day's sticker. */
  function toPick(): void {
    burstTimer.cancel();
    cheerTimer.cancel();
    rankTimer.cancel();
    doneTimer.cancel();
    bursting = false;
    rankCard = false;
    if (finished !== null) {
      const { day, half } = nowHalf();
      picked = nextChild(stickers, children(), Math.min(finished.child, children() - 1), day, half);
      finished = null;
    }
    view = "pick";
    maybePickHint();
    draw();
  }

  function maybePickHint(): void {
    if (ready && view === "pick" && hints.card === null && children() > 1) hints.start("hint_pick", config.tipsAlways);
  }

  // ------------------------------------------------------------ the controls

  const leave = (): void => {
    stopped = true;
    hints.stop();
    nudgeTimer.cancel();
    factTimer.cancel();
    brushing.stop();
    burstTimer.cancel();
    cheerTimer.cancel();
    rankTimer.cancel();
    doneTimer.cancel();
    refresh.cancel();
    firstWait.cancel();
    watch.stop();
    player.stop();
    screen.close();
    // Not from inside the handler: with nothing else left, the unbind ends the app while this still runs.
    exit.start(0, unbind);
  };

  /** Carries out what a control does on the screen showing (controls.ts decides). */
  function act(intent: Intent): void {
    const decision = decide({ view, picked, page, fact, children: children(), cheering: Date.now() - cheerAt }, intent);
    switch (decision.kind) {
      case "show":
        view = decision.view;
        picked = decision.picked;
        page = decision.page;
        fact = decision.fact;
        draw();
        cycleFacts();
        break;
      case "start":
        startRun();
        break;
      case "leave":
        leave();
        break;
      case "nudge":
        nudge(decision.delta);
        break;
      case "forget":
        // Not wanted: forgotten, and the start screen stays on that child.
        forgetRun(report);
        picked = brushing.run?.child ?? picked;
        brushing.stop();
        view = "pick";
        draw();
        break;
      case "resume":
        view = "run";
        brushing.toggle();
        draw();
        break;
      case "toggle":
        player.stop();
        brushing.toggle();
        draw();
        break;
      case "back":
        player.stop();
        if (brushing.back()) {
          forgetRun(report);
          view = "pick";
        }
        draw();
        break;
      case "sticker":
        showDone();
        break;
      case "home":
        // A new rank's card goes on to the other end card; the last one goes home.
        if (view === "done" && rankCard) showLastCard();
        else toPick();
        break;
      case "nothing":
        break;
    }
  }

  const unbind = listen("input", (event) => {
    if (stopped) return;
    const intent = decode(event);
    if (intent === null) return;
    // Firmware 1.3.1 takes the app's elements away on a short Back: the next frame is drawn whole.
    if (intent.kind === "back") screen.reset(backClears);
    pressed = true;
    // While a tip shows, a control moves on one card and does nothing else; Back puts the tips away and stays.
    if (hints.card !== null) {
      if (intent.kind === "back") hints.dismiss();
      else hints.step(intent.kind === "turn");
      return;
    }
    // Until the settings are known (a fraction of a second), a press waits for them: the children are not known yet.
    // Back leaves at once.
    if (!ready && intent.kind !== "back") {
      pending = intent;
      return;
    }
    act(intent);
  });

  // ------------------------------------------------------------ settings, clock, start

  const take = (loaded: Config): void => {
    const first = !ready;
    const changed = !sameConfig(config, loaded);
    config = loaded;
    firstWait.cancel();
    ready = true;
    if (first) {
      // A brushing left partway in the last half hour is offered back, to the same child.
      const saved = loadRun(report);
      if (resumable(saved, config.names, Date.now())) {
        picked = saved.child;
        brushing.restore(restoredRun(saved.child, saved.part, saved.critters, Date.now()));
        view = "resume";
      } else {
        if (saved !== null) forgetRun(report);
        const { day, half } = nowHalf();
        picked = firstToBrush(stickers, children(), day, half);
      }
      // Show tips on Always: the tips at every launch, once the settings say so, unless a control was used already.
      if (config.tipsAlways && !pressed) hints.start("hint", true);
    }
    if (picked >= children()) picked = 0;
    if (first && pending !== null) {
      const intent = pending;
      pending = null;
      draw();
      act(intent);
      return;
    }
    if (first || changed) {
      maybePickHint();
      draw();
    }
  };

  const watch = watchConfig(take, report);
  firstWait.start(FIRST_WAIT_MS, () => {
    if (!ready) take(DEFAULTS);
  });
  const keepFresh = (): void => {
    draw();
    refresh.start(REFRESH_MS, keepFresh);
  };
  refresh.start(REFRESH_MS, keepFresh);
  measureClock(barTime, () => stopped)
    .then((measured) => {
      clock = measured;
      draw();
    })
    .catch(report);
  apiVersion()
    .then((version) => {
      backClears = clearsOnBack(version);
    })
    .catch(report);
  // Where to type the names, with one chart. A bar off Wi-Fi does not say: the back display names its web page then.
  wifiAddress()
    .then((found) => {
      address = found;
      draw();
    })
    .catch(() => undefined);

  // The tips seen once: from the first moment, before the settings are known.
  hints.start("hint", false);
  draw();
}

main();
