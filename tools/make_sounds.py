#!/usr/bin/env python3
"""
Makes Plaque Hunter's sounds: every .snd under src/sounds, and the lengths src/sound.ts needs.

    python3 tools/make_sounds.py

A .snd file is plain samples with no header: 16-bit little-endian, one channel, 44100 a second. The sounds are
computed outright: tick (a soft wooden tick for each second of the count-in), go (two bright notes up: brush!),
next (a little bell, twice: move to the next part), cheer (a happy run up and a sparkling chord: two minutes done),
edge (a soft low note, the same as the other BUSY Bar apps': a turn of the wheel that has nothing to do), pop (a
soft bubbly pop: a critter chased out of the teeth), found (a bright little jingle: a new or rare critter for the
collection, or a new hunter rank), boss (the boss rising for the last 6 seconds: two low growls on a kick, and a
crash), burst (the boss bursting as the two minutes end: a big pop that drops from high to low, a kick and a crash,
and three bright notes as the ring flies out). The hunt song's last phrase for the boss, huntboss, has the boss's
growls in it.

The Song setting picks one of two tunes, both written for Plaque Hunter, or none. Each has one phrase for each step
of a part (8, 8, 8 and 6 s), so it follows the critters being chased out: its first phrase comes with the go or next
chime in it (the bar plays one sound at a time), then three more; the last fills the part's last 6 s.

- Hunt (the default): a driving chase in A minor at 120 beats a minute, four two-second bars a phrase: a galloping
  bass, a punchy pulse lead with a lower double, kick and snare with eighth (then sixteenth) hats, and a tom fill into
  the next phrase; the last phrase climbs to a big hit that ends the part. huntgo, huntnext, huntb, huntc, huntd.
- Calm: a little skipping jig in 6/8 at two beats a second: a bright mallet melody, an oom-pah-pah of plucked bass and
  soft chords, and a shaker on the skips, like a brush. songgo, songnext, songb, songc, songd.

The levels sit in the BUSY Bar apps' house ranges (check with .tools/sound_levels.py from the project root): go,
next and cheer are cues, -16 to -11 dBFS at their loudest 100 ms (each song's first phrases keep their chime at that
level); found and burst are cues too; tick, edge, pop and the songs' other phrases are soft, -24 to -17 (they carry
the pop on their first beat).
"""

import math
import random
import struct
from pathlib import Path

RATE = 44100
APP = Path(__file__).resolve().parent.parent
OUT = APP / "src/sounds"


def bell(hz, seconds, volume=0.5, decay=4.0):
    """A struck note: a bright start that rings away, with a few overtones."""
    count = int(RATE * seconds)
    attack = int(RATE * 0.002)
    out = []
    for i in range(count):
        t = i / RATE
        env = min(1.0, i / attack) * math.exp(-decay * t) * min(1.0, (count - i) / (RATE * 0.01))
        wave = (math.sin(2 * math.pi * hz * t) + 0.35 * math.sin(2 * math.pi * 2 * hz * t) * math.exp(-6 * t)
                + 0.15 * math.sin(2 * math.pi * 3.01 * hz * t) * math.exp(-9 * t))
        out.append(volume * env * wave / 1.5)
    return out


def tick(seconds=0.06, volume=0.69):
    count = int(RATE * seconds)
    out = []
    for i in range(count):
        t = i / RATE
        env = math.exp(-70 * t)
        out.append(volume * env * (math.sin(2 * math.pi * 1250 * t) + 0.5 * math.sin(2 * math.pi * 2600 * t)) / 1.5)
    return out


def pop(volume=0.5):
    """A soft bubbly pop: a round note that drops quickly in pitch, with a tiny bright plink on top."""
    count = int(RATE * 0.11)
    out, phase = [], 0.0
    for i in range(count):
        t = i / RATE
        hz = 260 + 820 * math.exp(-38 * t)
        phase += hz / RATE
        env = min(1.0, i / (RATE * 0.002)) * math.exp(-30 * t)
        plink = 0.25 * math.sin(2 * math.pi * 2350 * t) * math.exp(-90 * t)
        out.append(volume * env * (math.sin(2 * math.pi * phase) + plink) / 1.25)
    return out


def at(parts):
    length = max(int(RATE * start) + len(s) for start, s in parts)
    out = [0.0] * length
    for start, s in parts:
        o = int(RATE * start)
        for i, v in enumerate(s):
            out[o + i] += v
    return out


def edge(seconds=0.09, level=0.40):
    """One round, low note (A3 over A2) that fades out quickly."""
    def tone(hz, decay, triangle):
        out = []
        for i in range(int(RATE * seconds)):
            t = i / RATE
            phase = (t * hz) % 1.0
            x = 4 * abs(phase - 0.5) - 1 if triangle else math.sin(2 * math.pi * phase)
            out.append(x * math.exp(-decay * t))
        return out
    mixed = [0.67 * a + 0.33 * b for a, b in zip(tone(220, 22.0, True), tone(110, 26.0, False))]
    peak = max(abs(x) for x in mixed)
    return [x / peak * level for x in mixed]


# ---------------------------------------------------------------- the song
#
# A skipping jig in 6/8: two beats a second, each beat split in three, the melody mostly long-short (a quarter and an
# eighth), high and bright in C major, over an oom-pah-pah of a plucked bass and soft chord stabs, with a shaker on
# the skips. Each step's phrase is eight one-second bars (the last step's, six).

BAR = 1.0
EIGHTH = BAR / 6
PHRASE_S = 8.0
# Each phrase stops a little before the next step starts, so the bar never has to cut a note short.
PHRASE_END = PHRASE_S - 0.06
# The last phrase fills the part's last 6 s (30 s, less three phrases).
LAST_END = 30 - 3 * PHRASE_S - 0.06


def midi(note):
    return 440.0 * 2 ** ((note - 69) / 12)


def mallet(hz, seconds, volume, decay=7.0):
    """A bright wooden-bar note: a round tone with a knock and a little shine at the start."""
    count = int(RATE * seconds)
    attack = int(RATE * 0.002)
    out = []
    for i in range(count):
        t = i / RATE
        env = min(1.0, i / attack) * math.exp(-decay * t) * min(1.0, (count - i) / (RATE * 0.02))
        wave = (math.sin(2 * math.pi * hz * t) + 0.3 * math.sin(2 * math.pi * 4 * hz * t) * math.exp(-18 * t)
                + 0.15 * math.sin(2 * math.pi * 3 * hz * t) * math.exp(-10 * t))
        out.append(volume * env * wave / 1.45)
    return out


def pluck(hz, seconds, volume):
    """A low plucked note (a triangle wave that dies away), for the bass."""
    count = int(RATE * seconds)
    attack = int(RATE * 0.004)
    out = []
    for i in range(count):
        t = i / RATE
        phase = (t * hz) % 1.0
        env = min(1.0, i / attack) * math.exp(-7.0 * t) * min(1.0, (count - i) / (RATE * 0.02))
        out.append(volume * env * (4 * abs(phase - 0.5) - 1))
    return out


SHAKE = random.Random(7)


def shaker(volume, seconds=0.05):
    """A short soft hiss, like a brush on teeth: noise with its lows taken out, gone in a few hundredths."""
    out, last = [], 0.0
    for i in range(int(RATE * seconds)):
        t = i / RATE
        noise = SHAKE.uniform(-1.0, 1.0)
        out.append(volume * math.exp(-80 * t) * (noise - last))
        last = noise
    return out


# Each bar's six eighths (None: the note before rings on) and its chord, which gives the bass and the stabs.
C, F, G, AM, EM = "C", "F", "G", "Am", "Em"
CHORDS = {C: (48, 64, 67), F: (53, 65, 69), G: (55, 67, 71), AM: (57, 64, 69), EM: (52, 67, 71)}
_ = None
SONG = {
    "a": [([76, _, 79, 84, _, 79], C), ([81, _, 77, 84, _, 81], F), ([83, _, 79, 86, _, 83], G), ([84, _, _, 79, _, 76], C),
          ([76, _, 79, 84, _, 88], C), ([86, _, 84, 81, _, 77], F), ([79, _, 81, 83, _, 86], G), ([84, _, _, _, _, _], C)],
    "b": [([81, _, 84, 88, _, 84], AM), ([81, _, 84, 89, _, 84], F), ([79, _, 84, 88, _, 91], C), ([86, _, _, 83, _, _], G),
          ([84, _, 83, 81, _, 76], AM), ([77, _, 81, 84, _, 81], F), ([83, _, 86, 91, _, 89], G), ([86, _, _, _, _, _], G)],
    "c": [([84, _, 81, 77, _, 81], F), ([86, _, 83, 79, _, 83], G), ([88, _, 83, 79, _, 83], EM), ([81, _, 84, 88, _, _], AM),
          ([89, _, 88, 86, _, 84], F), ([86, _, 84, 83, _, 79], G), ([84, _, 88, 91, _, 88], C), ([84, _, _, _, _, _], C)],
    "d": [([81, _, 84, 89, _, 84], F), ([83, _, 86, 91, _, 86], G), ([88, _, 86, 84, _, 79], C), ([81, _, 79, 77, _, 81], F),
          ([79, _, 83, 86, _, 83], G), ([84, _, _, _, _, _], C)],
}
SONG_GAIN = 0.62


def phrase(name):
    bars = SONG[name]
    last = name == "d"
    parts = []
    for bar, (notes, chord) in enumerate(bars):
        start = bar * BAR
        final = last and bar == len(bars) - 1
        for e, note in enumerate(notes):
            if note is not None:
                parts.append((start + e * EIGHTH, mallet(midi(note), 1.6 if final else 0.5, 0.30, 3.0 if final else 7.0)))
        root, third, fifth = CHORDS[chord]
        # Oom: the root on the first beat, the fifth on the second; pah-pah: a soft chord on the skips.
        parts.append((start, pluck(midi(root), 0.45, 0.24)))
        if not final:
            parts.append((start + 3 * EIGHTH, pluck(midi(root + 7), 0.45, 0.2)))
            for e in (2, 5):
                parts.append((start + e * EIGHTH, mallet(midi(third), 0.18, 0.07, 14.0)))
                parts.append((start + e * EIGHTH, mallet(midi(fifth), 0.18, 0.07, 14.0)))
                parts.append((start + e * EIGHTH, shaker(0.06)))
    out = [v * SONG_GAIN for v in at(parts)]
    end = int(RATE * (LAST_END if last else PHRASE_END))
    out = (out + [0.0] * end)[:end]
    fade = int(RATE * 0.05)
    for i in range(fade):
        out[end - fade + i] *= 1 - (i + 1) / fade
    return out


# ---------------------------------------------------------------- the hunt song
#
# A driving chase in A minor: 120 beats a minute in 4/4, sixteenths of 0.125 s, so each step's phrase is four
# two-second bars (the last step's, three). Small speakers carry little below 100 Hz: the bass sits an octave up, with
# a saw's bright harmonics, and the kick's punch is in its first, higher hundredths.

STEP16 = 0.125
HUNT_BAR = 16 * STEP16
TABLE = 2048
_tables = {}


def table(kind, count):
    """One cycle of a wave made of its first `count` harmonics (so nothing folds back above half the sample rate)."""
    key = (kind, count)
    if key not in _tables:
        if kind == "pulse":
            amps = [math.sin(math.pi * k * 0.25) / k for k in range(1, count + 1)]
        elif kind == "square":
            amps = [(1 / k if k % 2 else 0.0) for k in range(1, count + 1)]
        else:
            amps = [1 / k for k in range(1, count + 1)]
        wave = [sum(a * math.sin(2 * math.pi * (k + 1) * i / TABLE) for k, a in enumerate(amps) if a) for i in range(TABLE)]
        peak = max(abs(v) for v in wave)
        _tables[key] = [v / peak for v in wave]
    return _tables[key]


def synth(kind, hz, seconds, volume, top, decay, sustain, vibrato=0.0):
    """A note from a wavetable: a quick attack, a fall from full to `sustain`, a short release at its end."""
    wave = table(kind, max(1, int(top / hz)))
    count = int(RATE * seconds)
    attack, release = int(RATE * 0.003), int(RATE * 0.015)
    out, phase = [], 0.0
    for i in range(count):
        t = i / RATE
        bend = 1 + vibrato * math.sin(2 * math.pi * 6 * t) * min(1.0, max(0.0, (t - 0.15) * 5))
        phase = (phase + hz * bend / RATE) % 1.0
        env = (sustain + (1 - sustain) * math.exp(-decay * t)) * min(1.0, i / attack) * min(1.0, (count - i) / release)
        out.append(volume * env * wave[int(phase * TABLE)])
    return out


def lead(note, steps, volume=0.34):
    return synth("pulse", midi(note), steps * STEP16 - 0.02, volume, 9000, 10.0, 0.7, 0.006)


def bass(note, steps=1, volume=0.30):
    return synth("saw", midi(note), steps * STEP16 - 0.01, volume, 3000, 9.0, 0.35)


HIT = random.Random(11)


def kick(volume=0.42):
    count = int(RATE * 0.24)
    out, phase = [], 0.0
    for i in range(count):
        t = i / RATE
        phase += (55 + 150 * math.exp(-28 * t)) / RATE
        click = HIT.uniform(-1, 1) * math.exp(-900 * t) * 0.4
        out.append(volume * (math.exp(-11 * t) * math.sin(2 * math.pi * phase) + click) * min(1.0, (count - i) / (RATE * 0.01)))
    return out


def snare(volume=0.30):
    count = int(RATE * 0.17)
    out, last = [], 0.0
    for i in range(count):
        t = i / RATE
        n = HIT.uniform(-1, 1)
        out.append(volume * (0.6 * (n - last) * math.exp(-19 * t) + 0.45 * math.sin(2 * math.pi * 190 * t) * math.exp(-28 * t)))
        last = n
    return out


def hat(volume=0.09, seconds=0.04):
    out, a, b = [], 0.0, 0.0
    for i in range(int(RATE * seconds)):
        t = i / RATE
        n = HIT.uniform(-1, 1)
        out.append(volume * math.exp(-110 * t) * (n - 2 * a + b))
        a, b = n, a
    return out


def crash(volume=0.10):
    out, last = [], 0.0
    for i in range(int(RATE * 0.9)):
        t = i / RATE
        n = HIT.uniform(-1, 1)
        out.append(volume * math.exp(-4.5 * t) * min(1.0, i / (RATE * 0.002)) * (n - last))
        last = n
    return out


def tom(hz, volume=0.34):
    count = int(RATE * 0.2)
    out, phase = [], 0.0
    for i in range(count):
        t = i / RATE
        phase += hz * (0.75 + 0.25 * math.exp(-20 * t)) / RATE
        out.append(volume * math.exp(-13 * t) * math.sin(2 * math.pi * phase) * min(1.0, (count - i) / (RATE * 0.01)))
    return out


# Each bar: its lead notes as (sixteenth, MIDI note, length in sixteenths), and its chord's root for the bass.
HUNT_ROOTS = {"Am": 45, "F": 53, "G": 55, "E": 52, "C": 48, "Dm": 50}
HUNT = {
    "a": [([(0, 69, 2), (3, 69, 2), (6, 72, 2), (8, 76, 4), (12, 74, 2), (14, 72, 2)], "Am"),
          ([(0, 69, 2), (3, 69, 2), (6, 72, 2), (8, 77, 4), (12, 76, 2), (14, 72, 2)], "F"),
          ([(0, 71, 2), (3, 71, 2), (6, 74, 2), (8, 79, 4), (12, 77, 2), (14, 74, 2)], "G"),
          ([(0, 76, 2), (2, 74, 2), (4, 72, 2), (6, 71, 2), (8, 68, 4)], "E")],
    "b": [([(0, 76, 2), (3, 81, 3), (6, 79, 2), (8, 76, 2), (10, 72, 2), (12, 76, 4)], "Am"),
          ([(0, 77, 2), (3, 81, 3), (6, 79, 2), (8, 77, 2), (10, 72, 2), (12, 77, 4)], "F"),
          ([(0, 79, 2), (3, 84, 3), (6, 83, 2), (8, 79, 2), (10, 76, 2), (12, 79, 4)], "C"),
          ([(0, 79, 2), (2, 77, 2), (4, 76, 2), (6, 74, 2), (8, 71, 4)], "G")],
    "c": [([(0, 74, 2), (2, 77, 2), (4, 81, 2), (6, 86, 4), (10, 84, 2), (12, 81, 4)], "Dm"),
          ([(0, 81, 2), (2, 84, 2), (4, 88, 4), (8, 86, 2), (10, 84, 2), (12, 81, 4)], "Am"),
          ([(0, 77, 2), (2, 81, 2), (4, 84, 2), (6, 89, 4), (10, 88, 2), (12, 84, 4)], "F"),
          ([(0, 83, 2), (2, 80, 2), (4, 76, 2), (6, 83, 2), (8, 88, 4)], "E")],
    "d": [([(0, 81, 3), (3, 81, 3), (6, 81, 2), (8, 84, 4), (12, 81, 4)], "F"),
          ([(0, 83, 3), (3, 83, 3), (6, 83, 2), (8, 86, 4), (12, 83, 2), (14, 80, 2)], "E"),
          ([(0, 81, 8)], "Am")],
}
# One long, two short: the gallop. The octave jumps up on the second and fourth beats.
GALLOP = (0, 2, 3, 4, 6, 7, 8, 10, 11, 12, 14, 15)
HUNT_GAIN = 0.30


def hunt_phrase(name):
    bars = HUNT[name]
    last = name == "d"
    busy = name in ("c", "d")
    parts = []
    if name == "a":
        parts.append((0, crash()))
    for n, (notes, chord) in enumerate(bars):
        start = n * HUNT_BAR
        root = HUNT_ROOTS[chord]
        final = last and n == len(bars) - 1
        fill = n == len(bars) - 1 and not last
        lifting = last and n == len(bars) - 2
        at16 = lambda s: start + s * STEP16
        for s, note, steps in notes:
            if final:
                parts.append((at16(s), synth("pulse", midi(note), 1.4, 0.30, 9000, 2.5, 0.0, 0.008)))
                parts.append((at16(s), synth("square", midi(note - 12), 1.4, 0.14, 6000, 2.5, 0.0)))
            else:
                parts.append((at16(s), lead(note, steps)))
                parts.append((at16(s), synth("square", midi(note - 12), steps * STEP16 - 0.02, 0.11, 6000, 10.0, 0.6)))
        if final:
            # The big hit: kick, crash and the chord's root, fifth and octave, ringing out.
            parts += [(start, kick(0.55)), (start, crash(0.14))]
            for k in (0, 7, 12):
                parts.append((start, synth("saw", midi(root + k), 1.5, 0.16, 3000, 2.0, 0.0)))
            continue
        for s in GALLOP:
            if fill and s >= 12:
                break
            parts.append((at16(s), bass(root + (12 if s in (4, 12) else 0))))
        # Drums: kick and snare (four on the floor in the later phrases), hats on the eighths, then the sixteenths.
        kicks = (0, 4, 8, 12) if busy else (0, 6, 8)
        for s in kicks:
            if not ((fill or lifting) and s >= 12):
                parts.append((at16(s), kick()))
        for s in (4, 12):
            if not ((fill or lifting) and s >= 12):
                parts.append((at16(s), snare()))
        for s in range(16):
            if (fill or lifting) and s >= 12:
                break
            if s % 2 == 0:
                parts.append((at16(s), hat(0.12 if s % 4 == 2 else 0.08)))
            elif busy:
                parts.append((at16(s), hat(0.05)))
        if fill:
            parts += [(at16(12), snare()), (at16(13), snare(0.3)), (at16(14), tom(165)), (at16(15), tom(120))]
        if lifting:
            for i, s in enumerate((12, 13, 14, 15)):
                parts.append((at16(s), snare(0.22 + 0.06 * i)))
    out = [v * HUNT_GAIN for v in at(parts)]
    end = int(RATE * (LAST_END if last else PHRASE_END))
    out = (out + [0.0] * end)[:end]
    fade = int(RATE * 0.05)
    for i in range(fade):
        out[end - fade + i] *= 1 - (i + 1) / fade
    return out


def mix(*sounds):
    return at([(0, sound) for sound in sounds])


def growl(hz, seconds, volume):
    """A low growl: a buzzy tone that bends down a little and wobbles, for the boss."""
    count = int(RATE * seconds)
    out, phase = [], 0.0
    for i in range(count):
        t = i / RATE
        phase += hz * (1 - 0.06 * t / seconds) * (1 + 0.01 * math.sin(2 * math.pi * 7 * t)) / RATE
        x = sum(math.sin(2 * math.pi * k * phase) / k for k in range(1, 7))
        env = min(1.0, i / (RATE * 0.01)) * math.exp(-2.5 * t) * min(1.0, (count - i) / (RATE * 0.03))
        out.append(volume * env * x / 1.8)
    return out


def big_pop(volume=0.6):
    """The boss bursting: a big round pop that drops from high to low, with a fizz of noise round it."""
    count = int(RATE * 0.35)
    out, phase, last = [], 0.0, 0.0
    for i in range(count):
        t = i / RATE
        phase += (120 + 900 * math.exp(-14 * t)) / RATE
        env = min(1.0, i / (RATE * 0.002)) * math.exp(-9 * t) * min(1.0, (count - i) / (RATE * 0.02))
        n = HIT.uniform(-1, 1)
        out.append(volume * env * (math.sin(2 * math.pi * phase) + 0.35 * (n - last) * math.exp(-16 * t)) / 1.35)
        last = n
    return out


C6, E6, G6, A6, C7, E7 = 1046.5, 1318.5, 1568.0, 1760.0, 2093.0, 2637.0
G5 = 784.0

SOUNDS = {
    "tick": tick(),
    "go": at([(0, bell(G5, 0.22, 0.45, 9)), (0.11, bell(C6, 0.4, 0.5, 6))]),
    "next": at([(0, bell(E6, 0.3, 0.42, 8)), (0.16, bell(A6, 0.45, 0.45, 6))]),
    "cheer": at([(0.00, bell(C6, 0.2, 0.35, 8)), (0.09, bell(E6, 0.2, 0.35, 8)), (0.18, bell(G6, 0.2, 0.35, 8)),
                 (0.27, bell(C7, 0.3, 0.4, 7)), (0.45, bell(C6, 1.0, 0.25, 3.5)), (0.45, bell(E6, 1.0, 0.25, 3.5)),
                 (0.45, bell(G6, 1.0, 0.25, 3.5)), (0.45, bell(C7, 1.0, 0.22, 3.5)), (0.6, bell(E7, 0.5, 0.15, 6))]),
    "edge": edge(),
    "pop": pop(),
    "found": at([(0.00, bell(G5, 0.18, 0.32, 9)), (0.08, bell(C6, 0.18, 0.34, 9)), (0.16, bell(E6, 0.18, 0.36, 9)),
                 (0.24, bell(G6, 0.6, 0.4, 5)), (0.24, bell(C7, 0.6, 0.18, 5)), (0.38, bell(E7, 0.35, 0.12, 8)),
                 (0.5, bell(G6 * 2, 0.3, 0.08, 9))]),
}
BURST = at([(0, kick(0.5)), (0, big_pop()), (0.05, crash(0.12)), (0.18, bell(G6, 0.4, 0.22, 6)),
            (0.26, bell(C7, 0.5, 0.2, 5)), (0.34, bell(E7, 0.4, 0.12, 7))])
SOUNDS["burst"] = [0.55 * v for v in BURST]
SONG_A = phrase("a")
SOUNDS["songgo"] = mix(SOUNDS["go"], SONG_A)
SOUNDS["songnext"] = mix(SOUNDS["next"], SONG_A)
# Each later phrase starts with a critter's pop, a little softer than alone so the phrase stays soft.
SONG_POP = [v * 0.7 for v in SOUNDS["pop"]]
SOUNDS["songb"] = mix(SONG_POP, phrase("b"))
SOUNDS["songc"] = mix(SONG_POP, phrase("c"))
SOUNDS["songd"] = mix(SONG_POP, phrase("d"))
# The hunt: its first phrase with the chime, then the pop on each later phrase's first beat, over its kick.
HUNT_A = hunt_phrase("a")
HUNT_POP = [v * 0.85 for v in SOUNDS["pop"]]
SOUNDS["huntgo"] = mix(SOUNDS["go"], HUNT_A)
SOUNDS["huntnext"] = mix(SOUNDS["next"], HUNT_A)
SOUNDS["huntb"] = mix(HUNT_POP, hunt_phrase("b"))
SOUNDS["huntc"] = mix(HUNT_POP, hunt_phrase("c"))
SOUNDS["huntd"] = mix(HUNT_POP, hunt_phrase("d"))
# The boss rising: two growls on a kick, the second lower, and a crash; alone with the song off, and in the hunt's
# last phrase of the brushing.
BOSS = at([(0, kick(0.45)), (0, growl(55, 0.5, 0.35)), (0, growl(110, 0.5, 0.15)), (0.28, kick(0.45)),
           (0.28, growl(52, 0.7, 0.35)), (0.28, growl(104, 0.7, 0.15)), (0.28, crash(0.08))])
SOUNDS["boss"] = [v * 0.75 for v in BOSS]
SOUNDS["huntboss"] = mix(HUNT_POP, hunt_phrase("d"), [v * 0.55 for v in BOSS])


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for name, samples in SOUNDS.items():
        peak = max(abs(v) for v in samples)
        scale = min(1.0, 0.9 / peak) if peak > 0 else 1.0
        data = b"".join(struct.pack("<h", int(max(-1.0, min(1.0, v * scale)) * 32767)) for v in samples)
        (OUT / f"{name}.snd").write_bytes(data)
        print(f"  src/sounds/{name}.snd: {round(1000 * len(samples) / RATE)} ms")


if __name__ == "__main__":
    main()
