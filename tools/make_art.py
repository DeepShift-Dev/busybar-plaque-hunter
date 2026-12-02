#!/usr/bin/env python3
"""
Draws Plaque Hunter's pictures, pixel by pixel:

- src/animations/*.anim  what the firmware plays: the mouth being brushed, each critter's chase in each part
                         (crit<kind>p<part>), the critters in the collection (pet<kind>), the count-in, the
                         celebration, the two stickers and the tooth on the start screen (the tip cards' buttons are
                         drawn by src/buttons.ts);
- src/images/*.png       the back display's mouth pictures (it shows PNG pictures, in grey);
- src/pictures.ts        the stickers and button the app puts together itself, into sticker charts and the start
                         screen, and the critters' names, colours and pictures for the back display's collection;
- src/appmeta/*.png      the two menu icons.

    python3 tools/make_art.py [--sheets <folder>]
    python3 tools/make_art.py --icons             # the icons only (needs only Pillow)

The frames are packed with the BUSY Bar firmware's own encoder (scripts/seq2anim.py of
github.com/busy-app/busybar-firmware), so the script needs those scripts and Pillow:

    BUSY_FIRMWARE_SCRIPTS=<path to busybar-firmware/scripts> python3 tools/make_art.py

--sheets also writes every animation and picture enlarged, to look at without a BUSY Bar.

Why animation files: the firmware plays a .anim by itself, 25 frames a second, while the app only names the file.
Redrawing a picture from the app's JavaScript would cost a request to the bar for every frame.
"""

import math
import os
import random
import sys
import types
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
import critters as cr  # noqa: E402

HERE = Path(__file__).resolve().parent
APP = HERE.parent
ENCODER = Path(os.environ.get("BUSY_FIRMWARE_SCRIPTS", APP.parent / ".tools/firmware-encoder/scripts"))
ANIMATIONS = APP / "src/animations"
IMAGES = APP / "src/images"
PICTURES_TS = APP / "src/pictures.ts"
APPMETA = APP / "src/appmeta"

FPS = 25
SCREEN_W, SCREEN_H = 72, 16
MOUTH_W, MOUTH_H = 26, 14
CLEAR = (0, 0, 0, 0)


def rgba(hex_color):
    h = hex_color.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 255)


def blend(a, b, t):
    """The colour a part of the way `t` (0 to 1) from a to b."""
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3)) + (255,)


def ease_out(t):
    return 1 - (1 - t) ** 3


def ease_in_out(t):
    return 3 * t * t - 2 * t * t * t


def put(im, x, y, color):
    if 0 <= x < im.width and 0 <= y < im.height:
        im.putpixel((x, y), color)


def paint(im, pattern, x0, y0, palette):
    """Paints a picture written as rows of letters; a letter missing from the palette leaves what is there."""
    for y, row in enumerate(pattern.strip("\n").split("\n")):
        for x, letter in enumerate(row):
            if letter in palette:
                put(im, x0 + x, y0 + y, palette[letter])


def canvas(width, height):
    return Image.new("RGBA", (width, height), CLEAR)


# ---------------------------------------------------------------- the mouth
#
# The mouth is drawn as a mirror shows it, so the side lit on the picture is the side of the child's own mouth that
# they brush. It has four parts, brushed in this order, each 30 seconds: top left, top right, bottom right, bottom
# left (one sweep along the top, down, and back along the bottom). A part is dim until its turn, bright while it is
# brushed, and fresh and sparkling once it is done.

TOP_LEFT, TOP_RIGHT, BOTTOM_RIGHT, BOTTOM_LEFT = range(4)
UPPER = (TOP_LEFT, TOP_RIGHT)
LEFT = (TOP_LEFT, BOTTOM_LEFT)

GUM = {"h": rgba("#FF9DB2"), "b": rgba("#E8607E"), "s": rgba("#A63A56")}
INSIDE = rgba("#2A0A12")
TONGUE = rgba("#561624")
TEETH = {
    # Each look in three tones: the left edge of a tooth (in shadow), its face, and its lit top right corner.
    "dim": {"s": rgba("#3C4456"), "b": rgba("#5C667A"), "h": rgba("#7A8498")},
    "lit": {"s": rgba("#A4B0C2"), "b": rgba("#E8EEF6"), "h": rgba("#FFFFFF")},
    "done": {"s": rgba("#94C2D8"), "b": rgba("#EEF9FF"), "h": rgba("#FFFFFF")},
}
# Bristles in two blues, the tips lighter, so the brush stands out on white teeth.
BRISTLE_TIP = rgba("#BDF3FF")
BRISTLE_BASE = rgba("#38C4FF")
HANDLE = rgba("#2F8CFF")
HANDLE_DARK = rgba("#1A5CCC")
PASTE = (rgba("#FFFFFF"), rgba("#6FDCFF"))
FOAM = (rgba("#FFFFFF"), rgba("#C4F2FF"))
SPARK = {"c": rgba("#FFFFFF"), "a": rgba("#FFEE70")}

# The teeth of the top left part, from the back of the mouth to the front: first and last x, and the rows they span.
# The other three parts are mirrors of it: across the middle for the right side, top to bottom for the lower teeth.
LEFT_UPPER_TEETH = [(1, 3, 2, 3), (4, 5, 2, 4), (6, 7, 2, 4), (8, 9, 2, 4), (10, 12, 2, 5)]


def teeth_of(part):
    """The teeth of a part as (first x, last x, top row, bottom row)."""
    out = []
    for x0, x1, y0, y1 in LEFT_UPPER_TEETH:
        if part not in LEFT:
            x0, x1 = MOUTH_W - 1 - x1, MOUTH_W - 1 - x0
        if part not in UPPER:
            y0, y1 = MOUTH_H - 1 - y1, MOUTH_H - 1 - y0
        out.append((x0, x1, y0, y1))
    return out


def part_box(part):
    """The area of a part's teeth: first and last x, top and bottom row."""
    teeth = teeth_of(part)
    return min(t[0] for t in teeth), max(t[1] for t in teeth), min(t[2] for t in teeth), max(t[3] for t in teeth)


def draw_mouth(looks, dx=0, dy=0, im=None, teeth=None, gum=None, inside=None):
    """The mouth with each part in its look ("dim", "lit" or "done"); drawn into `im` at dx, dy if given."""
    im = im or canvas(MOUTH_W, MOUTH_H)
    teeth, gum = teeth or TEETH, gum or GUM
    inside, tongue = inside or (INSIDE, TONGUE)
    # Gums, top and bottom: lit along the top edge and the right, in shadow at the left.
    for y, (x0, x1) in ((0, (3, 22)), (1, (1, 24)), (12, (1, 24)), (13, (3, 22))):
        for x in range(x0, x1 + 1):
            tone = "b"
            if y == 0 or x >= x1 - 1:
                tone = "h"
            elif x <= x0 + 1 or y == 13:
                tone = "s"
            put(im, dx + x, dy + y, gum[tone])
    # Inside the mouth, with the tongue behind the lower front teeth.
    for y in range(2, 12):
        for x in range(1, 25):
            put(im, dx + x, dy + y, tongue if y == 7 and 7 <= x <= 18 else inside)
    for part in range(4):
        tones = teeth[looks[part]]
        for x0, x1, y0, y1 in teeth_of(part):
            for x in range(x0, x1 + 1):
                for y in range(y0, y1 + 1):
                    tone = "s" if x == x0 else "b"
                    if x == x1 and y == y0:
                        tone = "h"
                    put(im, dx + x, dy + y, tones[tone])
    return im


def looks_for(current, lit=True):
    """The looks of the four parts while `current` is brushed: the ones before it done, the ones after it dim."""
    return tuple("done" if p < current else ("lit" if p == current and lit else "dim") for p in range(4))


# The brush head is 5 px wide; `head` is its left x within the part. Upper teeth are brushed from below the head
# (bristles up), lower ones from above it.
HEAD_W = 5


def head_range(part):
    x0, x1, _, _ = part_box(part)
    return x0, x1 - HEAD_W + 1


def draw_brush(im, part, head, paste=False, dx=0, dy=0):
    """A toothbrush on a part, its head's left x at `head` (picture coordinates), handle out to the side."""
    upper = part in UPPER
    bristle_rows = (3, 4) if upper else (9, 10)
    back_row = 5 if upper else 8
    handle_row = 6 if upper else 7
    tip_row = bristle_rows[0] if upper else bristle_rows[1]
    for i in range(HEAD_W):
        x = head + i
        for row in bristle_rows:
            put(im, dx + x, dy + row, BRISTLE_TIP if row == tip_row else BRISTLE_BASE)
        put(im, dx + x, dy + back_row, HANDLE_DARK if i == 0 or i == HEAD_W - 1 else HANDLE)
    # The neck bends from the end of the head down (or up) to the handle, which runs out of the mouth.
    if part in LEFT:
        for x in range(-30, head):
            put(im, dx + x, dy + handle_row, HANDLE)
    else:
        for x in range(head + HEAD_W, MOUTH_W + 30):
            put(im, dx + x, dy + handle_row, HANDLE)
    if paste:
        tip = bristle_rows[0] - 1 if upper else bristle_rows[1] + 1
        for i in range(HEAD_W - 1):
            put(im, dx + head + i + (0 if part in LEFT else 1), dy + tip, PASTE[i % 2])


def sparkle(im, x, y, size):
    """A twinkle: size 1 a dot, 2 a plus, 3 a plus with longer arms."""
    if size <= 0:
        return
    put(im, x, y, SPARK["c"])
    if size >= 2:
        for ox, oy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            put(im, x + ox, y + oy, SPARK["a"])
    if size >= 3:
        for ox, oy in ((2, 0), (-2, 0), (0, 2), (0, -2)):
            put(im, x + ox, y + oy, SPARK["a"])


TWINKLE = [1, 2, 3, 3, 2, 2, 1]


def twinkle_size(t, start, period):
    """How big a twinkle that starts at frame `start` of a loop `period` frames long is at frame t."""
    i = (t - start) % period
    return TWINKLE[i] if i < len(TWINKLE) else 0


def part_sparkle_spot(part):
    """Where a done part sparkles: on its front teeth, a little in from the middle."""
    x0, x1, y0, y1 = part_box(part)
    x = (x0 + x1) // 2 + (2 if part in LEFT else -2)
    return x, (y0 + y1) // 2


SCRUB = [0, 1, 1, 0, -1, -1]
# The scrub loop: 2 s, so each 8-second step (plan.ts's STEP_MS) starts as a loop starts.
LOOP = 50


def head_at(part, t):
    """Where the brush head is at frame t of the scrub loop: it sweeps from the back of the mouth to the front and
    back, scrubbing a pixel to and fro."""
    low, high = head_range(part)
    t %= LOOP
    sweep = 1 - abs(1 - 2 * t / LOOP)  # 0 at the back of the mouth, 1 at the front, then back
    if part not in LEFT:
        sweep = 1 - sweep
    return max(low, min(high, low + round(sweep * (high - low)) + SCRUB[t % len(SCRUB)]))


# Critters still hiding in a part not brushed yet: their eyes peek out along its gum line and blink now and then.
PEEK_EYE = (rgba("#FFFFFF"), rgba("#141018"))
PEEK_SHUT = rgba("#8A8070")


def peek_spots(part):
    """Where the hidden critters' eyes are: three pairs along the gum line, each eye a white and a dark pixel."""
    x0, x1, y0, y1 = part_box(part)
    y = y0 if part in UPPER else y1
    xs = (x0 + 1, x0 + 5, x0 + 9)
    return [(x, y) for x in xs]


def draw_peeks(im, part, t=None):
    for i, (x, y) in enumerate(peek_spots(part)):
        shut = t is not None and (t + i * 17 + part * 7) % LOOP < 3
        if shut:
            put(im, x, y, PEEK_SHUT)
            put(im, x + 1, y, PEEK_SHUT)
        else:
            look = 1 if part in LEFT else -1
            put(im, x, y, PEEK_EYE[0] if look > 0 else PEEK_EYE[1])
            put(im, x + 1, y, PEEK_EYE[1] if look > 0 else PEEK_EYE[0])


def part_mouth(part, t=None):
    """The mouth while `part` is brushed: done parts sparkle, parts to come have critters' eyes peeking."""
    im = draw_mouth(looks_for(part))
    for p in range(part + 1, 4):
        draw_peeks(im, p, t)
    if t is not None:
        for done in range(part):
            sx, sy = part_sparkle_spot(done)
            sparkle(im, sx, sy, twinkle_size(t, 8 + done * 14, LOOP))
    return im


# The part being brushed comes clean bit by bit as it is brushed, from as grubby as the parts still to come to white:
# its front teeth over the first two steps, while the brush sweeps the whole part, its molars a little then and the
# rest over the last two steps, while the brush scrubs them. Each step's section plays the step from its start, so the
# teeth brighten as it goes and the brush stays frame-locked with the critter laid over it.

# The steps' lengths in frames (8, 8, 8 and 6 s), and the part's in all.
STEP_FRAMES = (200, 200, 200, 150)
PART_FRAMES = sum(STEP_FRAMES)
# The end of the second step: the front teeth are clean.
FRONT_CLEAN = sum(STEP_FRAMES[:2]) / PART_FRAMES
# How bright a part being brushed is at its start, between the parts to come (0) and clean (1): a touch brighter.
GRUBBY = 0.12


def cleanness(tooth, p):
    """How clean tooth `tooth` (0 and 1 the molars, the rest the front teeth) of the part being brushed is, 0 to 1, at
    p of the part (0 its start, 1 its end)."""
    front = min(1.0, p / FRONT_CLEAN)
    if tooth >= MOLARS:
        return front
    if p <= FRONT_CLEAN:
        return 0.3 * front
    return 0.3 + 0.7 * min(1.0, (p - FRONT_CLEAN) / (1 - FRONT_CLEAN))


def tooth_tones(clean):
    level = GRUBBY + (1 - GRUBBY) * clean
    return {k: blend(TEETH["dim"][k], TEETH["lit"][k], level) for k in ("s", "b", "h")}


def mouth_at(part, p, t=None):
    """The mouth at p of `part`: done parts sparkle, parts to come have critters' eyes peeking, and the part being
    brushed is as clean as it has been brushed; once its front teeth are clean they sparkle."""
    im = part_mouth(part, t)
    for i, (x0, x1, y0, y1) in enumerate(teeth_of(part)):
        tones = tooth_tones(cleanness(i, p))
        for x in range(x0, x1 + 1):
            for y in range(y0, y1 + 1):
                tone = "s" if x == x0 else "b"
                if x == x1 and y == y0:
                    tone = "h"
                put(im, x, y, tones[tone])
    if t is not None and p >= FRONT_CLEAN:
        sx, sy = part_sparkle_spot(part)
        sparkle(im, sx, sy, twinkle_size(t, 30, LOOP))
    return im


def step_span(step):
    """Where a step starts and ends in its part, 0 to 1."""
    a = sum(STEP_FRAMES[:step]) / PART_FRAMES
    return a, a + STEP_FRAMES[step] / PART_FRAMES


def brushing(part):
    """The mouth and brush while a part is brushed. For each step: s0 to s3 (the step from its start, the teeth coming
    clean as it plays, the brush over the whole part in the first two and over the back teeth in the last two), l0 to
    l3 (a 2 s loop at the middle of the step, for a step gone on after a pause) and st0 to st3 (a still frame, for a
    pause). The critter being chased is an animation of its own, laid over this one (critter_anim)."""
    rng = random.Random(100 + part)
    x0, x1, y0, y1 = part_box(part)
    # Foam: little bubbles that come where the brush is and fade, the same in every loop.
    # Every other bubble spills just past the teeth into the dark of the mouth, where white foam shows best.
    spill = (y1 + 1, y1 + 2) if part in UPPER else (y0 - 2, y0 - 1)
    bubbles = []
    for i in range(16):
        birth = i * LOOP // 16 + rng.randrange(3)
        y = rng.choice(spill) if i % 2 else rng.randrange(y0, y1 + 1)
        bubbles.append((birth, rng.randrange(6, 12), rng.randrange(-1, HEAD_W + 1), y, 0 if i % 2 else 1))

    def frame(step, p, t):
        head = back_head_at if step >= BACK_FROM else head_at
        im = mouth_at(part, p, t)
        for birth, life, ox, y, tone in bubbles:
            age = (t - birth) % LOOP
            if age < life:
                put(im, max(x0 + 1, min(x1 - 1, head(part, birth) + ox)), y, FOAM[tone])
        draw_brush(im, part, head(part, t))
        return im

    frames, sections = [], []
    for step in range(len(STEP_FRAMES)):
        a, b = step_span(step)
        first = len(frames)
        for t in range(GO_FRAMES):
            frames.append(frame(step, a + (b - a) * min(1.0, t / STEP_FRAMES[step]), t))
        sections.append((f"s{step}", first, len(frames) - 1))
    for step in range(len(STEP_FRAMES)):
        a, b = step_span(step)
        first = len(frames)
        for t in range(LOOP):
            frames.append(frame(step, (a + b) / 2, t))
        sections.append((f"l{step}", first, len(frames) - 1))
        still = mouth_at(part, (a + b) / 2)
        draw_brush(still, part, (back_head_at if step >= BACK_FROM else head_at)(part, 0))
        frames.append(still)
        sections.append((f"st{step}", len(frames) - 1, len(frames) - 1))
    return frames, sections


READY_FRAMES = 70
PAD = 6


def ready():
    """The count-in: the brush comes in with its toothpaste, critters' eyes peek out of every part, and the first part
    brightens a touch, ready to be brushed clean."""
    low, _ = head_range(TOP_LEFT)
    start, arrive = -14, low
    frames = []
    for t in range(READY_FRAMES):
        glow = min(1.0, max(0.0, (t - 50) / 8))
        im = draw_mouth(looks_for(TOP_LEFT, lit=False))
        if glow > 0:
            im = Image.blend(im, mouth_at(TOP_LEFT, 0.0), glow)
        for p in range(4):
            if p > 0 or glow < 0.5:
                draw_peeks(im, p, t)
        head = round(start + (arrive - start) * ease_out(min(1.0, t / 44)))
        draw_brush(im, TOP_LEFT, head, paste=True)
        frames.append(im)
    frames += [frames[-1]] * PAD
    return frames, []


# ---------------------------------------------------------------- the critters being chased
#
# Each step of a part (8 seconds, 6 for the last) one critter (tools/critters.py) peeks out of the teeth, and the brush
# chases it: it scurries ahead of the brush, wobbles when the brush has it cornered, and hops over the brush to the
# other side when there is room. When the step ends it pops in a ring of foam. Its animation is the mouth's size and
# sits on top of the mouth's, started in the same draw request, so the two play frame-locked: the critter always
# knows where the brush is.

CRIT_W, CRIT_H = 5, 4
# The critter waits this long at the start of a step, so the last one's pop has the part to itself, then peeks.
PEEK_AT = 12
PEEK_FRAMES = 3
HOP_ARC = [1, 2, 3, 3, 2, 1]
# A go section plays a whole step from its start, with a second to spare: steps are 8 s (200 frames) or 6.
GO_FRAMES = 225
POP_FRAMES = 18


def chase_path(part, frames):
    """The critter's place frame by frame from the start of a step: (x, y, look, mood), mood "calm", "cornered" or
    "hop". The brush repeats every LOOP frames, and so, after its first moments, does the critter."""
    x0, x1, y0, y1 = part_box(part)
    lo, hi = x0, x1 - CRIT_W + 1
    y = y0 if part in UPPER else y1 - CRIT_H + 1
    into_mouth = 1 if part in UPPER else -1
    h = head_at(part, 0)
    side = 1 if h - x0 < x1 - (h + HEAD_W - 1) else -1  # 1: right of the brush
    cx = hi if side > 0 else lo
    hop = None
    creep = 0
    out = []
    for t in range(frames):
        h = head_at(part, t)
        look = 1 if h + HEAD_W // 2 > cx + CRIT_W // 2 else -1
        if hop is not None:
            i, a, b = hop
            x = round(a + (b - a) * (i + 1) / len(HOP_ARC))
            out.append((x, y + into_mouth * HOP_ARC[i], look, "hop"))
            hop = (i + 1, a, b) if i + 1 < len(HOP_ARC) else None
            if hop is None:
                cx, side = b, -side
            continue
        # The gap between the critter and the brush head, on the critter's side.
        gap = cx - (h + HEAD_W) if side > 0 else h - (cx + CRIT_W)
        if gap < 1:
            # Flee: as far as the part allows.
            cx = min(hi, h + HEAD_W + 1) if side > 0 else max(lo, h - CRIT_W - 1)
            gap = cx - (h + HEAD_W) if side > 0 else h - (cx + CRIT_W)
        if gap <= -2:
            # The brush has run into it: it hops over the brush and lands just past it.
            target = h - CRIT_W if side > 0 else h + HEAD_W
            hop = (0, cx, max(lo, min(hi, target)))
            out.append((cx, y, look, "cornered"))
            continue
        if gap < 1:
            # Cornered against the end of the part: it wobbles, wide-eyed.
            out.append((cx + (1 if t % 4 < 2 else 0) * (-side), y, look, "cornered"))
            continue
        if gap >= 3:
            # Curious: it creeps back after the brush, a pixel every few frames.
            creep += 1
            if creep % 3 == 0:
                cx += -1 if side > 0 else 1
        out.append((cx, y, look, "calm"))
    return out


def chase_loop(part):
    """The critter's path settles into a loop as long as the brush's (or twice as long): its first frame and length,
    found from the path itself."""
    path = chase_path(part, LOOP * 10)
    for period in (LOOP, 2 * LOOP):
        start = LOOP * 4
        if path[start:start + period] == path[start + period:start + 2 * period]:
            return path, start, period
    raise SystemExit(f"part {part}: the critter's path does not settle into a loop")


def pop_spot(part):
    """Where a critter is when its step ends (every step ends on a start of the brush's loop)."""
    path, start, period = chase_loop(part)
    for end in (200, 150):
        assert path[end] == path[start], (part, end)
    return path[start]


def draw_critter(im, species, x, y, look, mood, t):
    sprite = cr.tiny(species, look)
    if mood == "cornered" and t % 6 < 2:
        # Wide-eyed for a moment: the whole eye row white.
        for xx in range(1, 4):
            sprite.putpixel((xx, 2), cr.EYE_WHITE)
    im.alpha_composite(sprite, (x, y)) if 0 <= x and x + CRIT_W <= MOUTH_W else paste_clipped(im, sprite, x, y)


def paste_clipped(im, sprite, x, y):
    for sy in range(sprite.height):
        for sx in range(sprite.width):
            c = sprite.getpixel((sx, sy))
            if c[3]:
                put(im, x + sx, y + sy, c)


POP_SKY = rgba("#3AB8FF")


def draw_pop(im, species, cx, cy, t):
    """A critter popping at frame t: it squashes, bursts into a star of its colour, and a ring of its colour and sky
    blue flies out and thins away. (White would be lost on the white teeth.)"""
    tones = cr.SPECIES[species][2]
    if t == 0:
        for sx in range(-2, 3):
            for sy in (0, 1):
                put(im, cx + sx, cy + sy, tones["h"] if sy == 0 else tones["b"])
        return
    if t == 1:
        for ox, oy in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1), (2, 0), (-2, 0), (0, 2), (0, -2)):
            put(im, cx + ox, cy + oy, tones["h"] if (ox, oy) == (0, 0) else tones["b"])
        return
    r = 1.2 + (t - 2) * 0.42
    if r > 5:
        return
    for i in range(8):
        if r > 3.4 and i % 2:
            continue
        a = i * math.pi / 4 + 0.4
        put(im, cx + round(math.cos(a) * r * 1.6), cy + round(math.sin(a) * r * 0.9), tones["b"] if i % 2 else POP_SKY)


def critter_anim(species, part):
    """One critter in one part: go (a whole step from its start: it peeks out, then the chase), chase (the loop alone,
    after a pause), still (for a pause), pop; and the same in the part's back teeth (backgo, backchase, backstill,
    backpop)."""
    path, start, period = chase_loop(part)
    frames, sections = [], []

    def frame(state, t, eye_only=False):
        im = canvas(MOUTH_W, MOUTH_H)
        x, y, look, mood = state
        if eye_only:
            paste_clipped(im, cr.tiny(species, look, only_eye=True), x, y)
        else:
            draw_critter(im, species, x, y, look, mood, t)
        return im

    first = len(frames)
    for t in range(GO_FRAMES):
        if t < PEEK_AT:
            frames.append(canvas(MOUTH_W, MOUTH_H))
        else:
            frames.append(frame(path[t], t, eye_only=t < PEEK_AT + PEEK_FRAMES))
    sections.append(("go", first, len(frames) - 1))
    first = len(frames)
    for i in range(period):
        frames.append(frame(path[start + i], start + i))
    sections.append(("chase", first, len(frames) - 1))
    x, y, look, _ = path[0]
    frames.append(frame((x, y, look, "calm"), 0))
    sections.append(("still", len(frames) - 1, len(frames) - 1))
    px, py, _, _ = pop_spot(part)
    first = len(frames)
    for t in range(POP_FRAMES):
        im = canvas(MOUTH_W, MOUTH_H)
        draw_pop(im, species, px + 2, py + 1, t)
        frames.append(im)
    frames += [frames[-1]] * PAD
    sections.append(("pop", first, len(frames) - 1))
    # In the back teeth: the same four, the critter clinging in the corner and the brush drawn over it.
    bx, by = back_spot(part)
    out = 1 if part in LEFT else -1
    first = len(frames)
    for t in range(GO_FRAMES):
        im = canvas(MOUTH_W, MOUTH_H)
        if PEEK_AT <= t < PEEK_AT + PEEK_FRAMES:
            paste_clipped(im, cr.tiny(species, -out, only_eye=True), bx, by)
        elif t >= PEEK_AT:
            back_critter(im, species, part, t)
        draw_brush(im, part, back_head_at(part, t))
        frames.append(im)
    sections.append(("backgo", first, len(frames) - 1))
    first = len(frames)
    for t in range(LOOP):
        im = canvas(MOUTH_W, MOUTH_H)
        back_critter(im, species, part, t)
        draw_brush(im, part, back_head_at(part, t))
        frames.append(im)
    sections.append(("backchase", first, len(frames) - 1))
    im = canvas(MOUTH_W, MOUTH_H)
    draw_critter(im, species, bx, by, -out, "calm", 0)
    draw_brush(im, part, back_head_at(part, 0))
    frames.append(im)
    sections.append(("backstill", len(frames) - 1, len(frames) - 1))
    first = len(frames)
    for t in range(POP_FRAMES):
        im = canvas(MOUTH_W, MOUTH_H)
        draw_pop(im, species, bx + 2, by + 1, t)
        frames.append(im)
    frames += [frames[-1]] * PAD
    sections.append(("backpop", first, len(frames) - 1))
    return frames, sections


def pet(species):
    """A critter in the collection and on the new-critter card: it bobs, blinks now and then, and a rare one twinkles."""
    base = cr.big(species)
    rare = cr.SPECIES[species][1]
    body = cr.SPECIES[species][2]
    frames = []
    for t in range(LOOP):
        im = canvas(14, 14)
        dy = -1 if 10 <= t < 16 or 34 <= t < 38 else 0
        pic = base.copy()
        if 42 <= t < 45:
            # A blink: its eyes' whites close.
            for yy in range(pic.height):
                for xx in range(pic.width):
                    if pic.getpixel((xx, yy)) == cr.EYE_WHITE and yy > 1:
                        pic.putpixel((xx, yy), body["s"])
        im.alpha_composite(pic, (0, dy))
        if rare:
            sparkle(im, (2, 12, 1, 11)[(t // 12) % 4], (2, 3, 11, 10)[(t // 12) % 4], twinkle_size(t % 12, 0, 12))
        frames.append(im)
    return frames, []


# ---------------------------------------------------------------- the back teeth
#
# Each part's last two critters (src/label.ts's BACK_FROM) hide in the back teeth, the molars at the far end of the
# part. By then the part's front teeth are clean and sparkle (teeth only ever go from grubby to clean: see
# cleanness), and the brush scrubs to and fro over the molars, which come clean in turn. The critter clings at the
# gum line by the molars, in the corner, and the brush scrubs over it: its animation draws the brush again on top of
# it, frame-locked with the mouth's, so the brush covers it as it passes.

BACK_FROM = 2
BACK_ZONE = 3
MOLARS = 2


def back_head_at(part, t):
    """Where the brush head is at frame t while it scrubs the back teeth: over the molars and a little in front."""
    low, high = head_range(part)
    t %= LOOP
    sweep = 1 - abs(1 - 2 * t / LOOP)
    off = round(sweep * BACK_ZONE) + SCRUB[t % len(SCRUB)]
    if part in LEFT:
        return max(low, min(low + BACK_ZONE + 1, low + off))
    return min(high, max(high - BACK_ZONE - 1, high - off))


def back_spot(part):
    """Where a critter clings in the back teeth: the far corner of the part, on the gum line."""
    x0, x1, _, _ = part_box(part)
    y = 0 if part in UPPER else MOUTH_H - CRIT_H
    return (x0 if part in LEFT else x1 - CRIT_W + 1), y


def scrubbed(part, x, t):
    """Whether the brush is over a critter at x at frame t of the back scrub."""
    return abs((back_head_at(part, t) + HEAD_W // 2) - (x + CRIT_W // 2)) <= 3


def back_critter(im, species, part, t):
    """A critter clinging in the back teeth at frame t: it looks out of the mouth and waits; when the brush comes over
    it, it wriggles, wide-eyed, and looks at the brush."""
    x, y = back_spot(part)
    out = 1 if part in LEFT else -1
    if scrubbed(part, x, t):
        draw_critter(im, species, x + (out if t % 4 < 2 else 0), y, out, "cornered", t)
    else:
        draw_critter(im, species, x, y, -out, "calm", t)


# ---------------------------------------------------------------- the boss
#
# The brushing's last critter is its boss: its big picture (the Germ Log's) rises out of the bottom left molars for the
# last 6 seconds and holds out while the brush scrubs it, shaking, with a soft flash every two seconds. When the two
# minutes end it bursts toward the child: it grows past the display, flashes white and bursts into a ring of its
# colours (burst<kind>), and the celebration follows.

BOSS_PART = BOTTOM_LEFT
BOSS_RISE = 10
BOSS_X = 0


def boss_frame(species, t, risen):
    """The boss at frame t of the last step: rising until `risen` frames after it shows, then holding out."""
    im = canvas(MOUTH_W, MOUTH_H)
    big = cr.big(species)
    h = back_head_at(BOSS_PART, t)
    near = abs((h + HEAD_W // 2) - (BOSS_X + 7)) <= 5
    y = round(MOUTH_H * (1 - ease_out(min(1.0, risen / BOSS_RISE))))
    # A soft flash once a loop, as the brush passes its middle: a hit, never a strobe.
    if risen >= BOSS_RISE and t % LOOP in (12, 13):
        flash = Image.blend(big, Image.new("RGBA", big.size, (255, 255, 255, 255)), 0.45)
        flash.putalpha(big.getchannel("A"))
        big = flash
    shake = (1 if t % 4 < 2 else -1) if near and risen >= BOSS_RISE else 0
    im.alpha_composite(big, (BOSS_X + shake, y)) if y < MOUTH_H else None
    draw_brush(im, BOSS_PART, h)
    return im


def boss_anim(species):
    """The boss: go (its whole step: it waits for the last critter's pop, rises, then holds out), chase (holding out,
    after a pause), still (for a pause)."""
    frames, sections = [], []
    first = len(frames)
    for t in range(GO_FRAMES):
        if t < PEEK_AT:
            im = canvas(MOUTH_W, MOUTH_H)
            draw_brush(im, BOSS_PART, back_head_at(BOSS_PART, t))
            frames.append(im)
        else:
            frames.append(boss_frame(species, t, t - PEEK_AT))
    sections.append(("go", first, len(frames) - 1))
    first = len(frames)
    for t in range(LOOP):
        frames.append(boss_frame(species, t, BOSS_RISE))
    sections.append(("chase", first, len(frames) - 1))
    frames.append(boss_frame(species, 0, BOSS_RISE))
    sections.append(("still", len(frames) - 1, len(frames) - 1))
    return frames, sections


BURST_SIZES = [14, 15, 17, 20, 24, 29, 35, 42, 50]
BURST_FRAMES = 26


def burst(species):
    """The boss bursting toward the child, as large as the display: it grows from the molars to the middle and past the
    display's edges, flashes white, and bursts into a ring of its colours and sky blue, over the clean mouth the
    celebration starts from."""
    done = ("done",) * 4
    tones = cr.SPECIES[species][2]
    big = cr.big(species)
    frames = []
    for t in range(BURST_FRAMES):
        im = canvas(SCREEN_W, SCREEN_H)
        im.alpha_composite(draw_mouth(done), (1, 1))
        if t < len(BURST_SIZES):
            size = BURST_SIZES[t]
            cx = round(1 + 7 + (36 - 8) * ease_in_out(t / (len(BURST_SIZES) - 1)))
            pic = big.resize((size, size), Image.NEAREST)
            if t == len(BURST_SIZES) - 1:
                white = Image.new("RGBA", pic.size, (255, 255, 255, 255))
                white.putalpha(pic.getchannel("A"))
                pic = white
            im.alpha_composite(pic, (cx - size // 2, 8 - size // 2))
        else:
            r = (t - len(BURST_SIZES)) * 2.4 + 3
            for i in range(16):
                if r >= 20 and i % 2:
                    continue
                a = i * math.pi / 8 + (0.2 if t % 2 else 0)
                x = 36 + round(math.cos(a) * r * 1.9)
                y = 8 + round(math.sin(a) * r * 0.75)
                put(im, x, y, tones["b"] if i % 2 else POP_SKY)
                if r < 12:
                    put(im, x + (1 if math.cos(a) > 0 else -1), y, tones["h"])
            for i, (sx, sy) in enumerate(((20, 3), (52, 4), (28, 12), (46, 12), (36, 2), (36, 14))):
                sparkle(im, sx, sy, twinkle_size(t, len(BURST_SIZES) + i * 2, 100))
        frames.append(im)
    frames += [frames[-1]] * PAD
    return frames, []


# ---------------------------------------------------------------- the stickers
#
# A sun for the morning and a moon for the night: big ones with a face for the end of brushing, small ones for the
# sticker charts. A sticker not earned yet shows as a faint shape, the place it will go.

SUN_TONES = {"h": rgba("#FFF27A"), "b": rgba("#FFC423"), "s": rgba("#E2861A"), "r": rgba("#FFA423"), "R": rgba("#FFD866"),
             "e": rgba("#7A3A08"), "k": rgba("#FF7A6A")}
MOON_TONES = {"h": rgba("#FFFFFF"), "b": rgba("#C6D6FF"), "s": rgba("#7C92D8"), "c": rgba("#97ABE8"),
              "e": rgba("#2E3C7A")}
# The glint that slides along the moon's rim on the end card.
MOON_GLINT = rgba("#FFF4C0")

SUN_BIG = """
......rR......
......rR......
.r....rR....R.
..r........R..
.....hhhh.....
....bbbbhh....
rr.bbebbehh.RR
rr.bbbbbbbh.RR
...sbkbbkbb...
....sbeebb....
.....ssss.....
..r........R..
.r....rr....r.
......rr......
"""

MOON_BIG = """
.....hhhh.....
...hhbbbbhh...
..hbbbb.......
.hbccbb.......
.hbbbb........
hbbbb.........
hbeeb.........
hbbbb.........
hcbbb.........
.sbbbb........
.sbccbb.......
..sbbbbb......
...ssbbbbss...
.....ssss.....
"""

SUN_7 = """
...R...
.r...R.
..hhh..
r.bbh.R
..sbb..
.r...r.
...r...
"""

MOON_7 = """
..hhh..
.hbb...
hbb....
hcb....
sbb....
.sbb...
..sss..
"""

def sticker(kind):
    im = canvas(14, 14)
    paint(im, SUN_BIG if kind == "sun" else MOON_BIG, 0, 0, SUN_TONES if kind == "sun" else MOON_TONES)
    return im


# The big moon's outer rim, from its top horn round to its bottom one.
MOON_RIM = [(10, 1), (9, 1), (8, 0), (7, 0), (6, 0), (5, 0), (4, 1), (3, 1), (2, 2), (1, 3), (1, 4), (0, 5), (0, 6),
            (0, 7), (0, 8), (1, 9), (1, 10), (2, 11), (3, 12), (4, 12), (5, 13), (6, 13), (7, 13), (8, 13), (9, 12),
            (10, 12)]


SUN_RAYS = [((6, 0), (7, 0), (6, 1), (7, 1)), ((11, 3), (12, 2)), ((12, 6), (13, 6), (12, 7), (13, 7)),
            ((11, 11), (12, 12)), ((6, 12), (7, 12), (6, 13), (7, 13)), ((2, 11), (1, 12)),
            ((0, 6), (1, 6), (0, 7), (1, 7)), ((2, 3), (1, 2))]


def sticker_loop(kind):
    """The sticker at the end of brushing, kept calm: the sun's glint goes round its rays, and a glint slides down the
    moon's rim from horn to horn."""
    frames = []
    for t in range(75):
        im = sticker(kind)
        if kind == "sun":
            ray = (t // 4) % 12
            if ray < len(SUN_RAYS):
                for x, y in SUN_RAYS[ray]:
                    put(im, x, y, rgba("#FFFBD0"))
        else:
            # Down the rim from the top horn to the bottom one, then a rest.
            step = (t // 3) % 25
            if step < len(MOON_RIM):
                put(im, *MOON_RIM[step], MOON_GLINT)
        frames.append(im)
    return frames, []


# ---------------------------------------------------------------- the celebration

CONFETTI = [rgba(c) for c in ("#FFD23A", "#FF6FA0", "#5FE0FF", "#7CF07A", "#FFFFFF", "#FF9A3A", "#B48CFF")]
CHEER_FRAMES = 80


def cheer(kind):
    """Two minutes done: the clean smile comes to the middle, confetti bursts, and the sticker pops out and goes to
    its place at the left, where the next screen shows it."""
    rng = random.Random(7)
    pieces = []
    for i in range(30):
        angle = math.pi * (0.05 + 0.9 * rng.random())
        speed = 0.9 + 1.6 * rng.random()
        pieces.append([36.0, 7.0, math.cos(angle) * speed * 1.8, -math.sin(angle) * speed, CONFETTI[i % len(CONFETTI)]])
    done = ("done",) * 4
    big = sticker(kind)
    frames = []
    for t in range(CHEER_FRAMES):
        im = canvas(SCREEN_W, SCREEN_H)
        mx = 1 + round(22 * ease_in_out(min(1.0, t / 10)))
        if t < 38:
            im.alpha_composite(draw_mouth(done), (mx, 1))
            if 12 <= t < 38:
                for i, (sx, sy) in enumerate(((5, 3), (19, 4), (11, 10), (21, 10), (14, 3))):
                    sparkle(im, mx + sx, 1 + sy, twinkle_size(t, 12 + i * 5, 100))
        if 38 <= t < 46:
            # The smile pops into a ring of sparkles that flies apart, and the sticker comes out of the middle.
            r = (t - 38) * 2 + 4
            for i in range(8):
                a = i * math.pi / 4
                sparkle(im, 36 + round(math.cos(a) * r * 1.6), 8 + round(math.sin(a) * r * 0.7), 3 if t < 42 else 2)
        if t >= 5:
            for p in pieces:
                if t < 44:
                    put(im, round(p[0]), round(p[1]), p[4])
                p[0] += p[2]
                p[1] += p[3]
                p[3] += 0.11
        if t >= 42:
            # The sticker grows past its size, settles, rests in the middle, then slides to its place.
            grow = [4, 7, 10, 13, 16, 17, 16, 15, 14]
            size = grow[t - 42] if t - 42 < len(grow) else 14
            pic = big if size == 14 else big.resize((size, size), Image.NEAREST)
            x = 36 - size // 2
            if t >= 64:
                x = round(29 + (1 - 29) * ease_in_out(min(1.0, (t - 64) / 10)))
            im.alpha_composite(pic, (x, 8 - size // 2))
            if 52 <= t < 64:
                for i, (sx, sy) in enumerate(((22, 3), (50, 4), (25, 12), (47, 12))):
                    sparkle(im, sx, sy, twinkle_size(t, 52 + i * 2, 100))
        frames.append(im)
    frames += [frames[-1]] * PAD
    return frames, []


# ---------------------------------------------------------------- the tooth on the start screen

TOOTH = """
..hhh..hhh....
.hbbbhhbbbhh..
.sbbbbbbbbbh..
.sbbbbbbbbbh..
.sbbbbbbbbbh..
.sbbbbbbbbbh..
.sbbbbbbbbbh..
.ssbbbbbbbbh..
..sbbbbbbbh...
..sbbbsbbbh...
..sbb..sbbh...
..sbb..sbh....
..ss....sh....
..............
"""
TOOTH_TONES = {"h": rgba("#FFFFFF"), "b": rgba("#E4EAF2"), "s": rgba("#98A6BA")}
FACE = {"e": rgba("#22304C"), "k": rgba("#FF8CA0"), "m": rgba("#C23C5A")}
# The hunter's headband, red in three tones lit from the top right.
BAND = {"h": rgba("#FF7A5C"), "b": rgba("#E8302A"), "s": rgba("#9A1820")}
# Each hunter rank's headband (src/rank.ts's RANKS, in order): Rookie red, Scout green, Ranger blue, Captain purple,
# Legend gold.
RANK_BANDS = [
    BAND,
    {"h": rgba("#9CFF8A"), "b": rgba("#3CC84A"), "s": rgba("#1A7A28")},
    {"h": rgba("#8AD8FF"), "b": rgba("#2A98F0"), "s": rgba("#1450A0")},
    {"h": rgba("#E0B0FF"), "b": rgba("#A050F0"), "s": rgba("#5A2098")},
    {"h": rgba("#FFF08A"), "b": rgba("#F0B818"), "s": rgba("#986A08")},
]
# The start screen's tooth stands 4 px in from its picture's left edge, so the headband's tails have room to stream
# out behind it, to the left; the picture is 18 px wide.
TOOTH_X = 4
TOOTH_W = 18
TAIL_PERIOD = 10


def tail_rows(t, phase, drift):
    """Where a tail's four pixels are, from the knot outwards: it drifts away and ripples more towards its tip."""
    out = []
    for i in range(4):
        amp = (0.0, 0.6, 0.9, 1.2)[i]
        wave = amp * math.sin(2 * math.pi * (t / TAIL_PERIOD + phase) - 1.2 * i)
        want = round(drift * i + wave)
        # Each pixel touches the one before, so the ribbon never breaks.
        out.append(want if i == 0 else out[-1] + max(-1, min(1, want - out[-1])))
    return out


def tooth(band=BAND):
    """The hunter: a tooth in a red headband knotted at its side, the tails streaming and fluttering in the wind. It
    blinks now and then and a glint catches its top."""
    frames = []
    for t in range(100):
        im = canvas(TOOTH_W, 14)
        paint(im, TOOTH, TOOTH_X, 0, TOOTH_TONES)
        sx = TOOTH_X
        # The band round the forehead, across the tooth from edge to edge.
        for x in range(1, 12):
            put(im, sx + x, 2, band["s"] if x == 1 else band["h"] if x >= 6 else band["b"])
            put(im, sx + x, 3, band["s"] if x <= 2 else band["b"])
        # The knot at its side, bulging past the edge, then the two tails, the lower one in shadow.
        for x, y, tone in ((0, 2, "b"), (0, 3, "s"), (1, 2, "s"), (1, 3, "s"), (0, 4, "s")):
            put(im, sx + x, y, band[tone])
        upper = tail_rows(t, 0.0, -0.3)
        lower = tail_rows(t, 0.3, 0.35)
        for i in range(4):
            x = sx - 1 - i
            put(im, x, 2 + upper[i], band["h"] if i >= 2 else band["b"])
            put(im, x, 4 + lower[i], band["s"] if i < 3 else band["b"])
        blink = 80 <= t < 84
        for x in (4, 8):
            put(im, sx + x, 5, FACE["e"])
            if not blink:
                put(im, sx + x, 4, FACE["e"])
        put(im, sx + 3, 7, FACE["k"])
        put(im, sx + 9, 7, FACE["k"])
        for x, y in ((5, 7), (6, 8), (7, 7)):
            put(im, sx + x, y, FACE["m"])
        sparkle(im, sx + 10, 0, twinkle_size(t, 20, 100))
        frames.append(im)
    return frames, []


# ---------------------------------------------------------------- the small Start/Pause button
#
# The tip cards' button pictures are drawn by the app itself (src/buttons.ts, the project's shared patterns). This is
# the Start/Pause button small enough to sit in a line of text ("[button] brush"): a wide, low plate, its front edge
# the longest.

START_7 = """
.#####.
#######
#######
"""


# ---------------------------------------------------------------- the back display's pictures

BACK_SCALE = 3


# In grey, white teeth that are done and white teeth being brushed would look the same: the back display gets its
# own tones, the part being brushed white, the ones done light grey, the ones waiting dark. No brush, for the same
# reason: it would not show on white.
def tones(s, b, h):
    return {"s": rgba(s), "b": rgba(b), "h": rgba(h)}


BACK_TEETH = {"dim": tones("#262626", "#3C3C3C", "#4C4C4C"), "lit": tones("#B4B4B4", "#FFFFFF", "#FFFFFF"),
              "done": tones("#5C5C5C", "#8C8C8C", "#A8A8A8")}
BACK_GUM = tones("#3A3A3A", "#585858", "#787878")
BACK_INSIDE = (rgba("#000000"), rgba("#141414"))


def back_pictures():
    """The mouth at three times its size for each part being brushed, and with every part waiting for the count-in."""
    pictures = {f"mouth{part}": looks_for(part) for part in range(4)}
    pictures["mouthready"] = looks_for(TOP_LEFT, lit=False)
    size = (MOUTH_W * BACK_SCALE, MOUTH_H * BACK_SCALE)
    return {name: draw_mouth(looks, teeth=BACK_TEETH, gum=BACK_GUM, inside=BACK_INSIDE).resize(size, Image.NEAREST)
            for name, looks in pictures.items()}


# ---------------------------------------------------------------- the pictures the app puts together


def picture_ts():
    """src/pictures.ts: the small stickers and the Start button as rows of letters, with their colours."""
    sun = {k: v for k, v in SUN_TONES.items() if k not in "ek"}
    moon = {k: v for k, v in MOON_TONES.items() if k != "e"}

    def hexes(tones):
        return {k: "#%02X%02X%02X" % v[:3] for k, v in tones.items()}

    def greys(tones):
        out = {}
        for k, v in tones.items():
            g = min(255, round((0.3 * v[0] + 0.55 * v[1] + 0.15 * v[2]) * 1.15))
            out[k] = "#%02X%02X%02X" % (g, g, g)
        return out

    def rows(pattern):
        return pattern.strip("\n").split("\n")

    def picture(name, pattern, doc):
        r = rows(pattern)
        lines = ",\n".join(f'    "{row}"' for row in r)
        return f"/** {doc} */\nexport const {name}: Picture = {{\n  width: {len(r[0])},\n  height: {len(r)},\n  rows: [\n{lines},\n  ],\n}};\n"

    def colors(name, table, doc):
        body = ", ".join(f'{k}: "{v}"' for k, v in table.items())
        return f"/** {doc} */\nexport const {name}: Colors = {{ {body} }};\n"

    parts = [
        "// The small pictures the app puts together itself: the stickers of the sticker charts, the Start/Pause button and\n"
        "// the critters' collection pictures.\n"
        "// Written by tools/make_art.py, which draws the same stickers into the animations; do not edit by hand.\n",
        "/** A picture as rows of letters, each letter a colour; \".\" is clear. */\n"
        "export interface Picture {\n  readonly width: number;\n  readonly height: number;\n  readonly rows: readonly string[];\n}\n",
        "/** The colour of each letter, as #RRGGBB. */\nexport type Colors = Readonly<Record<string, string>>;\n",
        colors("SUN_COLORS", hexes(sun), "The morning sticker's colours on the front display."),
        colors("MOON_COLORS", hexes(moon), "The night sticker's colours on the front display."),
        colors("SUN_GREYS", greys(sun), "The morning sticker on the back display, which shows grey."),
        colors("MOON_GREYS", greys(moon), "The night sticker on the back display."),
        picture("SUN_7", SUN_7, "The morning sticker on the sticker charts and the start screen."),
        picture("MOON_7", MOON_7, "The night sticker on the sticker charts and the start screen."),
        picture("START_7", START_7, "The Start/Pause button, small enough to sit beside a line of text."),
        species_ts(),
    ]
    PICTURES_TS.write_text("\n".join(parts))
    print(f"  {PICTURES_TS.relative_to(APP)}")


GREY_STEPS = 16
GREY_LETTERS = "ABCDEFGHIJKLMNOP"


def grey_of(c):
    return min(255, round((0.3 * c[0] + 0.55 * c[1] + 0.15 * c[2]) * 1.1))


def grey_rows(im):
    """A picture as rows of the back display's grey letters, "." for clear."""
    rows = []
    for y in range(im.height):
        row = ""
        for x in range(im.width):
            c = im.getpixel((x, y))
            row += "." if c[3] == 0 else GREY_LETTERS[max(1, round(grey_of(c) * (GREY_STEPS - 1) / 255))]
        rows.append(row)
    return rows


def half(im):
    """The picture at half its size, for a grid with many critters: each 2x2 block the average of its opaque pixels,
    clear when fewer than two are."""
    out = canvas(im.width // 2, im.height // 2)
    for y in range(out.height):
        for x in range(out.width):
            px = [im.getpixel((2 * x + i, 2 * y + j)) for i in (0, 1) for j in (0, 1)]
            px = [c for c in px if c[3] > 0]
            if len(px) >= 2:
                out.putpixel((x, y), tuple(round(sum(c[k] for c in px) / len(px)) for k in range(3)) + (255,))
    return out


def species_ts():
    """The critters for the app: names, which are rare, the colour of each name, each one's Germ Log fact, and each
    one's picture in greys for the back display (whole, and at half size for a grid of many), in one set of grey
    letters so pictures can be put side by side."""
    levels = ", ".join(f'{GREY_LETTERS[i]}: "#{round(255 * i / (GREY_STEPS - 1)):02X}{round(255 * i / (GREY_STEPS - 1)):02X}{round(255 * i / (GREY_STEPS - 1)):02X}"'
                       for i in range(GREY_STEPS))
    entries = []
    for i, (name, rare, tones, *rest) in enumerate(cr.SPECIES):
        fact = rest[-1]
        im = cr.big(i)
        color = blend(tones["b"], tones["h"], 0.45)
        body = ",\n".join(f'      "{r}"' for r in grey_rows(im))
        mini = ", ".join(f'"{r}"' for r in grey_rows(half(im)))
        entries.append(f'  {{\n    name: "{name}",\n    rare: {"true" if rare else "false"},\n    color: "#{color[0]:02X}{color[1]:02X}{color[2]:02X}",\n'
                       f'    fact: ["{fact[0]}", "{fact[1]}"],\n    rows: [\n{body},\n    ],\n    mini: [{mini}],\n  }}')
    return (
        "/** A critter: its name, whether it is rare, its name's colour, its Germ Log fact (two lines), and its picture in the\n"
        " * back display's grey letters, whole (14 px) and at half size (7 px). */\n"
        "export interface Species {\n  readonly name: string;\n  readonly rare: boolean;\n  readonly color: string;\n"
        "  readonly fact: readonly [string, string];\n  readonly rows: readonly string[];\n  readonly mini: readonly string[];\n}\n\n"
        f"/** The back display's greys, one letter each, darkest first. */\nexport const GREYS: Colors = {{ {levels} }};\n\n"
        f"/** The critters, in the order they are found (the common ones first, then the rare). */\nexport const SPECIES: readonly Species[] = [\n" + ",\n".join(entries) + ",\n];\n"
    )


# ---------------------------------------------------------------- the menu icons

# The smiling tooth of the start screen, made small: a molar (two cusps on top, its roots below) in white enamel in
# three tones lit from the top right, with the start screen's own face: dark eyes, pink cheeks and a smile.
ICON_TOOTH = """
.hh..hh.
hbbhhbbh
sbebbebh
skbbbbkh
sbmbbmbh
.sbmmbh.
.sb..bh.
.s....h.
"""
ICON_TONES = {"h": rgba("#FFFFFF"), "b": rgba("#C8D3E2"), "s": rgba("#6E7F9C"),
              "e": FACE["e"], "k": FACE["k"], "m": FACE["m"]}

# The back icon: the same smiling tooth in one grey, its eyes and smile left clear.
ICON_BACK = """
.###...###.
###########
###########
###.###.###
###.###.###
###########
###.###.###
.###...###.
.#########.
.###...###.
.##.....##.
"""


def save_icons(sheets):
    front = canvas(8, 8)
    paint(front, ICON_TOOTH, 0, 0, ICON_TONES)
    back = canvas(11, 11)
    paint(back, ICON_BACK, 0, 0, {"#": rgba("#888888")})
    APPMETA.mkdir(parents=True, exist_ok=True)
    front.save(APPMETA / "icon_front_8x8.png")
    back.save(APPMETA / "icon_back_11x11.png")
    print("  src/appmeta/icon_front_8x8.png, icon_back_11x11.png")
    if sheets:
        sheet = Image.new("RGBA", (8 * 8 + 11 * 8 + 48, 11 * 8 + 32), (0, 0, 0, 255))
        sheet.alpha_composite(front.resize((64, 64), Image.NEAREST), (16, 16 + 12))
        sheet.alpha_composite(back.resize((88, 88), Image.NEAREST), (64 + 32, 16))
        sheets.mkdir(parents=True, exist_ok=True)
        sheet.save(sheets / "icons.png")


# ---------------------------------------------------------------- packing


def encoder():
    """The firmware's converter, handed pictures instead of files. Its command line part wants colorlog, which the
    converter does not use."""
    sys.modules.setdefault("colorlog", types.ModuleType("colorlog"))
    sys.path.insert(0, str(ENCODER))
    try:
        import seq2anim
    except ImportError as e:
        raise SystemExit(f"The firmware's encoder was not found in {ENCODER} ({e}). Set BUSY_FIRMWARE_SCRIPTS.")

    class Direct:
        @staticmethod
        def open(picture):
            return picture

    seq2anim.Image = Direct
    return seq2anim.BSBAnimConverter()


def save_anim(convert, name, frames, sections):
    ANIMATIONS.mkdir(parents=True, exist_ok=True)
    path = ANIMATIONS / f"{name}.anim"
    # The encoder refuses a section named "default": the firmware gives every file that one, the whole of it.
    meta = {"fps": FPS, "color_mode": "argb8888", "sections": [{"name": n, "start": a, "end": b} for n, a, b in sections]}
    with open(path, "wb") as out:
        convert._do_convert(meta, frames, out)
    print(f"  {path.relative_to(APP)}: {len(frames)} frames, {path.stat().st_size / 1024:.1f} KiB")


def save_sheet(folder, name, frames, scale=8, step=2, per_row=10):
    """Every `step`-th frame side by side on black, enlarged."""
    shown = frames[::step]
    w, h = shown[0].size
    rows = math.ceil(len(shown) / per_row)
    cols = min(per_row, len(shown))
    sheet = Image.new("RGBA", (cols * (w + 1) * scale, rows * (h + 1) * scale), (40, 40, 40, 255))
    for i, im in enumerate(shown):
        on_black = Image.new("RGBA", (w, h), (0, 0, 0, 255))
        on_black.alpha_composite(im)
        sheet.paste(on_black.resize((w * scale, h * scale), Image.NEAREST), ((i % per_row) * (w + 1) * scale, (i // per_row) * (h + 1) * scale))
    folder.mkdir(parents=True, exist_ok=True)
    sheet.save(folder / f"{name}.png")


ANIMS = {
    "brush0": lambda: brushing(TOP_LEFT),
    "brush1": lambda: brushing(TOP_RIGHT),
    "brush2": lambda: brushing(BOTTOM_RIGHT),
    "brush3": lambda: brushing(BOTTOM_LEFT),
    "ready": ready,
    "cheersun": lambda: cheer("sun"),
    "cheermoon": lambda: cheer("moon"),
    "sun": lambda: sticker_loop("sun"),
    "moon": lambda: sticker_loop("moon"),
}
for _r, _band in enumerate(RANK_BANDS):
    ANIMS[f"tooth{_r}"] = (lambda b: lambda: tooth(b))(_band)
for _s in range(len(cr.SPECIES)):
    ANIMS[f"pet{_s}"] = (lambda s: lambda: pet(s))(_s)
    for _p in range(4):
        ANIMS[f"crit{_s}p{_p}"] = (lambda s, p: lambda: critter_anim(s, p))(_s, _p)
    ANIMS[f"boss{_s}"] = (lambda s: lambda: boss_anim(s))(_s)
    ANIMS[f"burst{_s}"] = (lambda s: lambda: burst(s))(_s)


def main():
    args = sys.argv[1:]
    sheets = Path(args[args.index("--sheets") + 1]) if "--sheets" in args else None
    save_icons(sheets)
    if "--icons" in args:
        return
    picture_ts()
    IMAGES.mkdir(parents=True, exist_ok=True)
    for name, im in back_pictures().items():
        im.save(IMAGES / f"{name}.png")
        print(f"  src/images/{name}.png")
        if sheets:
            im.resize((im.width * 2, im.height * 2), Image.NEAREST).save(sheets / f"back-{name}.png")
    convert = encoder()
    only = set(args[args.index("--only") + 1].split(",")) if "--only" in args else None
    for name, draw in ANIMS.items():
        if only is not None and name not in only:
            continue
        frames, sections = draw()
        save_anim(convert, name, frames, sections)
        if sheets:
            wide = frames[0].width > 30
            save_sheet(sheets, name, frames, scale=4 if wide else 8, step=3 if wide else 2, per_row=4 if wide else 10)


if __name__ == "__main__":
    main()
