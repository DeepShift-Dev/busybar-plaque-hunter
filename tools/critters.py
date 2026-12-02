#!/usr/bin/env python3
"""
The germ critters, drawn for the app: forty-eight made-up little creatures (forty common, eight rare), each built from
a body shape, colours, eyes, a mouth, a top and bottom feature and a pattern, and shaded as BUSY's art is: lit from the
top right.
Each has a fact for the Germ Log, the collection book.

- big(i)    the 14x14 picture for the collection and the new-critter card;
- tiny(i)   the 5x4 critter that hides on the teeth while the child brushes.

Used by make_art.py. Run it alone to write a contact sheet:

    python3 tools/critters.py <out.png>
"""

import math
import sys

from PIL import Image

CLEAR = (0, 0, 0, 0)
SIZE = 14


def rgba(hex_color):
    h = hex_color.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 255)


def tones(h, b, s):
    return {"h": rgba(h), "b": rgba(b), "s": rgba(s)}


EYE_WHITE = rgba("#FFFFFF")
PUPIL = rgba("#1A1420")
MOUTH = rgba("#3A0E1A")
FANG = rgba("#FFFFFF")
SPARK = rgba("#FFF7B0")
BROW = rgba("#1A1420")
TONGUE = rgba("#FF7A9A")
FLAME = [rgba(c) for c in ("#FFE04A", "#FFB02A", "#FF7A2A", "#F04A2A", "#C0282A")]

# name, rare, tones (light, base, shadow), body, eyes, mouth, top, bottom, pattern (and its colour), and its fact for the
# Germ Log: two lines of at most 54 px each in the bar's small font (tests/critters.test.ts checks them). A critter's
# place in the list is its number in the Germ Log and its place in each child's saved counts, so new ones only ever go
# at the end. The common ones are found in the order of the list.
SPECIES = [
    ("Fuzzwort", False, tones("#B4F58A", "#5CC83E", "#2C7A26"), "round", "two", "grin", "fuzz", "fringe", None,
     ("Grows fuzz", "while you sleep")),
    ("Snib", False, tones("#D8B4FF", "#9A5CF0", "#5A2CA0"), "tall", "one", "fangs", "horns", "feet", None,
     ("Keeps one eye", "on your gums")),
    ("Plip", False, tones("#B4E8FF", "#3AA8F5", "#1A5CB0"), "drop", "two", "o", "none", "none", None,
     ("Drips in from", "sugary drinks")),
    ("Bloop", False, tones("#FFD49A", "#FF8C2A", "#B05010"), "wide", "two", "smile", "antennae", "legs", None,
     ("Bounces on", "the back teeth")),
    ("Wibble", False, tones("#FFC4E4", "#F060AC", "#A02C6C"), "blob", "three", "grin", "tuft", "fringe", None,
     ("Wobbles in", "sticky sweets")),
    ("Zizz", False, tones("#FFF6A0", "#E8C81C", "#987C0C"), "spiky", "two", "fangs", "none", "feet", None,
     ("Zips between", "your teeth")),
    ("Murkle", False, tones("#9CF0D4", "#22B08C", "#0E604C"), "square", "sleepy", "smile", "tuft", "legs",
     ("spots", rgba("#0E604C")),
     ("Naps deep in", "your molars")),
    ("Mudlet", False, tones("#EEC498", "#B07440", "#6A3E1C"), "wide", "one", "grin", "horns", "legs",
     ("stripes", rgba("#7E4A22")),
     ("Digs along", "the gumline")),
    ("Drib", False, tones("#FFB4A8", "#EC4A3A", "#9A2018"), "tall", "two", "o", "antennae", "feet", None,
     ("Runs from", "every bristle")),
    ("Goldnib", True, tones("#FFF8C0", "#FFC81C", "#B07808"), "round", "two", "smile", "crown", "none", None,
     ("Rare! Leads", "the germ gang")),
    ("Twinklet", True, tones("#FFFFFF", "#A8C0FF", "#5470C0"), "drop", "two", "smile", "star", "none", None,
     ("Rare! Only", "out after dark")),
    ("Rainbob", True, tones("#FFFFFF", "#FF6A8A", "#7A3AC0"), "blob", "two", "grin", "tuft", "fringe",
     ("rainbow", None),
     ("Rare! Shines", "like a rainbow")),
    # Found after the first twelve, one new kind a brushing; the rare ones are at the end.
    ("Grimlet", False, tones("#E4FF9A", "#A8E02A", "#5A8A10"), "pear", "angry", "zigzag", "mohawk", "feet", None,
     ("Hides where", "you forget")),
    ("Wispet", False, tones("#B8B4FF", "#5A54E0", "#2A2490"), "blob", "sleepy", "o", "tuft", "tentacles", None,
     ("Haunts the", "gumline")),
    ("Toffin", False, tones("#FFC8B4", "#FF7A5A", "#B03A24"), "squat", "sleepy", "tongue", "ears", "stubs", None,
     ("Licks toffee", "off your teeth")),
    ("Stinkbit", False, tones("#F0F09A", "#B8B83A", "#6A6A18"), "pear", "two", "zigzag", "antennae", "legs",
     ("stripes", rgba("#7A7A20")),
     ("Makes breath", "smell funny")),
    ("Zoggle", False, tones("#B4FFF4", "#2AD8C8", "#107A72"), "cloud", "three", "smile", "none", "fringe", None,
     ("Puffs up on", "fizzy drinks")),
    ("Crudge", False, tones("#FFB4F4", "#E02AC8", "#8A107A"), "diamond", "angry", "frown", "horn", "feet", None,
     ("Never lets go", "of a crumb")),
    ("Crumbo", False, tones("#E0E8A0", "#9AA83A", "#5A6418"), "squat", "two", "buck", "antennae", "legs",
     ("spots", rgba("#5A6418")),
     ("Hoards crumbs", "for later")),
    ("Fangor", False, tones("#FF9AA8", "#D81A3A", "#800A1E"), "spiky", "angry", "zigzag", "horns", "feet", None,
     ("All fangs and", "no manners")),
    ("Scrumble", False, tones("#F0E0FF", "#BC9AF0", "#7A5AB0"), "egg", "two", "grin", "tuft", "none",
     ("belly", rgba("#E8DAFF")),
     ("Scrambles off", "at a scrub")),
    ("Sugrub", False, tones("#A8E0F0", "#3A9AB8", "#1A5A72"), "long", "two", "smile", "antennae", "legs",
     ("stripes", rgba("#22708A")),
     ("Wriggles to", "sweet crumbs")),
    ("Razzik", False, tones("#FFD8A0", "#FF9A1A", "#B0580A"), "round", "angry", "fangs", "mohawk", "feet",
     ("dots", rgba("#FFD8A0")),
     ("Rides fizzy", "soda waves")),
    ("Smudgel", False, tones("#C8D4F0", "#6A80B8", "#384A7A"), "square", "visor", "zigzag", "ears", "legs", None,
     ("Smudges your", "shiny smile")),
    ("Spleck", False, tones("#B8FFA0", "#48D030", "#1E7A14"), "drop", "two", "tongue", "leaf", "none", None,
     ("Sneaks in on", "a speck of food")),
    ("Scuzzle", False, tones("#FFD0DC", "#F07A9A", "#A83A5A"), "pear", "two", "o", "horns", "fringe",
     ("band", rgba("#B84A6A")),
     ("Leaves scuzz", "everywhere")),
    ("Oozel", False, tones("#F0FFA0", "#C8E81A", "#7A900A"), "blob", "angry", "zigzag", "fuzz", "tentacles", None,
     ("Oozes into", "every gap")),
    ("Snarlix", False, tones("#A8C8FF", "#2A6AF0", "#10349A"), "tall", "three", "fangs", "mohawk", "feet", None,
     ("Watches three", "ways at once")),
    ("Tuftle", False, tones("#FFE8D0", "#FFB888", "#C0784A"), "wide", "sleepy", "smile", "ears", "legs",
     ("dots", rgba("#D88A5A")),
     ("Snoozes on", "soft gums")),
    ("Grumbit", False, tones("#E0B4FF", "#A04AF0", "#5A1AA0"), "cone", "angry", "grin", "none", "tentacles", None,
     ("Grumbles when", "you brush")),
    ("Crudlet", False, tones("#D0FFE8", "#7AF0B8", "#2AA070"), "egg", "two", "frown", "antennae", "stubs",
     ("spots", rgba("#3AB080")),
     ("Collects crud", "in corners")),
    ("Cavvo", False, tones("#FFB0A0", "#F0402A", "#9A1A0A"), "diamond", "one", "fangs", "horns", "legs", None,
     ("Drills tiny", "holes in teeth")),
    ("Sludgit", False, tones("#FFF0C8", "#E0C88A", "#9A8450"), "ghost", "angry", "zigzag", "horn", "none", None,
     ("Turns teeth", "a bit yellow")),
    ("Skibbit", False, tones("#D0F0FF", "#6AC8FF", "#2A7AC0"), "squat", "two", "tongue", "fin", "feet", None,
     ("Skates along", "your tongue")),
    ("Dredgel", False, tones("#E8A8E0", "#9A3A8A", "#5A1A50"), "cloud", "angry", "fangs", "horns", "none", None,
     ("Digs up old", "dinner bits")),
    ("Nibbit", False, tones("#A8F0C8", "#2AB86A", "#10703A"), "egg", "sleepy", "buck", "tuft", "feet",
     ("stripes", rgba("#18884A")),
     ("Nibbles your", "leftovers")),
    ("Thudgel", False, tones("#FFE0A0", "#F0B02A", "#A8700A"), "long", "angry", "zigzag", "mohawk", "legs", None,
     ("Stomps round", "your molars")),
    ("Gummox", False, tones("#FFD0F0", "#FF8AD8", "#C04A98"), "round", "three", "o", "ears", "tentacles", None,
     ("Loves bubble", "gum the most")),
    ("Tartle", False, tones("#C8D4A0", "#7A8A4A", "#485A24"), "spiky", "sleepy", "frown", "none", "legs",
     ("spots", rgba("#485A24")),
     ("Makes teeth", "feel crusty")),
    ("Gnarlet", False, tones("#B0FFF0", "#1AC8B0", "#0A7A6A"), "pear", "angry", "fangs", "fin", "stubs", None,
     ("Gnaws on", "tooth edges")),
    ("Crusto", False, tones("#E8A0A8", "#A83A48", "#681A24"), "square", "two", "zigzag", "horns", "feet",
     ("belly", rgba("#D88890")),
     ("Builds crust", "on old food")),
    ("Plunkit", False, tones("#E8F8FF", "#A8D8F0", "#5A90B0"), "blob", "one", "smile", "antennae", "fringe", None,
     ("Shivers at", "cold drinks")),
    ("Gritlet", False, tones("#FFB890", "#F06A2A", "#A0380A"), "tall", "angry", "grin", "mohawk", "legs",
     ("band", rgba("#A8400E")),
     ("Picks fights", "with floss")),
    ("Frostlet", True, tones("#FFFFFF", "#9CE8FF", "#3A9AC8"), "diamond", "two", "smile", "crystal", "none",
     ("facets", rgba("#E0FAFF")),
     ("Rare! Made", "of tooth ice")),
    ("Blazlet", True, tones("#FFF27A", "#FF7A2A", "#B0280A"), "drop", "angry", "grin", "flame", "none",
     ("flame", None),
     ("Rare! Loves", "spicy snacks")),
    ("Sootle", True, tones("#6A6A8A", "#34344A", "#16161E"), "ghost", "glow", "zigzag", "horns", "none", None,
     ("Rare! Lurks in", "the dark")),
    ("Nebulet", True, tones("#C8A8FF", "#4A2A9A", "#1E104A"), "round", "two", "o", "startips", "none",
     ("stars", None),
     ("Rare! Fell in", "from space")),
    ("Chromite", True, tones("#FFFFFF", "#B8C0CC", "#6A7280"), "square", "visor", "zigzag", "antenna", "legs",
     ("shine", rgba("#FFFFFF")),
     ("Rare! Shiny", "as a mirror")),
]
GLOW = {"Sootle": rgba("#FFE84A"), "Chromite": rgba("#FF3A3A")}

COMMON = [i for i, s in enumerate(SPECIES) if not s[1]]
RARE = [i for i, s in enumerate(SPECIES) if s[1]]
RAINBOW = [rgba(c) for c in ("#FF5A6E", "#FF9A3A", "#FFE04A", "#6AE06A", "#4AC0FF", "#A87AFF")]


def name_of(i):
    return SPECIES[i][0]


def inside(body, x, y):
    """Whether pixel x, y of the 14x14 picture is part of a body shape (its middle at 6.5, 7.5)."""
    dx, dy = x - 6.5, y - 7.5
    if body == "round":
        return (dx / 5.6) ** 2 + (dy / 5.0) ** 2 <= 1
    if body == "tall":
        return (dx / 4.3) ** 2 + (dy / 5.6) ** 2 <= 1
    if body == "wide":
        return (dx / 6.6) ** 2 + ((dy - 0.5) / 4.2) ** 2 <= 1
    if body == "drop":
        if dy >= 0:
            return (dx / 5.2) ** 2 + (dy / 4.6) ** 2 <= 1
        k = 1 - (-dy / 6.2) ** 1.6
        return k > 0 and abs(dx) <= 5.2 * k ** 0.5
    if body == "blob":
        a = math.atan2(dy, dx)
        r = 5.0 + 0.7 * math.sin(3 * a + 0.6)
        return math.hypot(dx / 1.08, dy) <= r
    if body == "spiky":
        a = math.atan2(dy, dx)
        r = 4.4 + (1.3 if (round(a / (math.pi / 5)) % 2 == 0) else 0.0)
        return math.hypot(dx, dy) <= r
    if body == "square":
        return (abs(dx) / 5.4) ** 4 + (abs(dy) / 5.0) ** 4 <= 1
    if body == "pear":
        w = 4.3 + 1.5 * (dy / 5.6)
        return w > 0 and (dx / w) ** 2 + (dy / 5.6) ** 2 <= 1
    if body == "squat":
        return (dx / 6.2) ** 2 + ((dy - 1.5) / 3.7) ** 2 <= 1
    if body == "long":
        ry = dy - 1.0
        if abs(dx) <= 3.4:
            return abs(ry) <= 3.4
        return (abs(dx) - 3.4) ** 2 + ry ** 2 <= 3.4 ** 2
    if body == "ghost":
        if dy < 0.5:
            return (dx / 5.0) ** 2 + ((dy - 0.5) / 5.8) ** 2 <= 1
        bottom = 4.5 - (1 if int(round(x)) % 3 == 1 else 0)
        return abs(dx) <= 5.0 and dy <= bottom
    if body == "cone":
        if dy < -6.5 or dy > 5.0:
            return False
        w = 0.6 + 5.0 * ((dy + 6.5) / 11.5) ** 0.75
        if dy > 2.5:
            return (dx / 5.4) ** 2 + ((dy - 2.5) / 2.6) ** 2 <= 1
        return abs(dx) <= w
    if body == "cloud":
        bumps = ((-3.0, -1.6, 3.0), (0.6, -3.0, 3.2), (3.6, -1.2, 2.9))
        if any(math.hypot(dx - cx, dy - cy) <= r for cx, cy, r in bumps):
            return True
        return (dx / 6.3) ** 2 + ((dy - 2.0) / 3.5) ** 2 <= 1
    if body == "diamond":
        return (abs(dx) / 6.0) ** 1.35 + (abs(dy) / 6.2) ** 1.35 <= 1
    if body == "egg":
        w = 4.7 if dy >= 0 else 4.7 - 1.4 * (-dy / 6.0)
        return (dx / w) ** 2 + (dy / 6.0) ** 2 <= 1
    raise ValueError(body)


def big(i):
    """The 14x14 picture of critter i."""
    name, rare, t, body, eyes, mouth, top, bottom, pattern = SPECIES[i][:9]
    glow = GLOW.get(name)
    im = Image.new("RGBA", (SIZE, SIZE), CLEAR)
    cells = {(x, y) for x in range(SIZE) for y in range(1, SIZE - 1) if inside(body, x, y)}
    top_y = min(y for _, y in cells)
    bottom_y = max(y for _, y in cells)
    mid_x = 6.5

    def put(x, y, c):
        if 0 <= x < SIZE and 0 <= y < SIZE:
            im.putpixel((x, y), c)

    # The body in three tones: its top right rim lit, its bottom left rim in shadow.
    for x, y in cells:
        edge = any((x + ox, y + oy) not in cells for ox, oy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
        lean = (x - mid_x) - (y - 7.5)
        tone = "b"
        if edge and lean > 1:
            tone = "h"
        elif edge and lean < -2:
            tone = "s"
        elif not edge and lean > 5:
            tone = "h"
        color = t[tone]
        if pattern and pattern[0] == "rainbow" and tone == "b":
            color = RAINBOW[min(len(RAINBOW) - 1, (y - top_y) * len(RAINBOW) // (bottom_y - top_y + 1))]
        elif pattern and pattern[0] == "stripes" and tone == "b" and (y - top_y) % 3 == 2:
            color = pattern[1]
        elif pattern and pattern[0] == "belly" and tone == "b" and ((x - mid_x) / 2.8) ** 2 + ((y - bottom_y + 2.2) / 2.3) ** 2 <= 1:
            color = pattern[1]
        elif pattern and pattern[0] == "band" and tone == "b" and y == bottom_y - 2:
            color = pattern[1]
        elif pattern and pattern[0] == "flame" and tone == "b":
            color = FLAME[min(len(FLAME) - 1, (y - top_y) * len(FLAME) // (bottom_y - top_y + 1))]
        elif pattern and pattern[0] == "shine" and tone == "b" and (x + y) % 7 == 0:
            color = pattern[1]
        elif pattern and pattern[0] == "facets" and tone == "b" and (x - y) % 4 == 0:
            color = pattern[1]
        put(x, y, color)
    if pattern and pattern[0] in ("spots", "dots"):
        for x, y in ((3, 9), (9, 10), (5, 11), (10, 6)):
            if (x, y) in cells:
                put(x, y, pattern[1])
    if pattern and pattern[0] == "stars":
        for x, y in ((3, 6), (10, 9), (5, 11), (9, 4), (2, 9)):
            if (x, y) in cells:
                put(x, y, SPARK)

    # Eyes, in the upper half of the body.
    ey = top_y + max(2, (bottom_y - top_y) // 3)
    if eyes == "two":
        for ex in (4, 8):
            put(ex, ey, EYE_WHITE)
            put(ex + 1, ey, EYE_WHITE)
            put(ex, ey + 1, EYE_WHITE)
            put(ex + 1, ey + 1, PUPIL)
    elif eyes == "one":
        for ox in (-1, 0, 1):
            for oy in (-1, 0, 1):
                put(6 + ox, ey + oy, EYE_WHITE)
        put(7, ey, PUPIL)
        put(7, ey + 1, PUPIL)
    elif eyes == "three":
        for ex, oy in ((3, 1), (6, 0), (9, 1)):
            put(ex, ey + oy, EYE_WHITE)
            put(ex + 1, ey + oy, PUPIL)
    elif eyes == "angry":
        # Brows slanting down to the middle over each eye: a germ that means it.
        for ex, inner in ((4, 1), (8, 0)):
            put(ex, ey, EYE_WHITE)
            put(ex + 1, ey, EYE_WHITE)
            put(ex, ey + 1, EYE_WHITE)
            put(ex + 1, ey + 1, PUPIL if ex == 4 else PUPIL)
            put(ex + inner, ey - 1, BROW)
            put(ex + 1 - inner, ey - 2 if 0 <= ey - 2 else ey - 1, BROW)
            put(ex + inner, ey, BROW)
    elif eyes == "visor":
        for x in range(3, 11):
            put(x, ey, EYE_WHITE)
        put(5, ey, glow or PUPIL)
        put(8, ey, glow or PUPIL)
        for x in range(3, 11):
            put(x, ey + 1, t["s"])
    elif eyes == "glow":
        for ex in (4, 8):
            put(ex, ey, glow)
            put(ex + 1, ey, glow)
            put(ex, ey + 1, glow)
            put(ex + 1, ey + 1, glow)
    elif eyes == "sleepy":
        for ex in (4, 8):
            put(ex, ey + 1, PUPIL)
            put(ex + 1, ey + 1, PUPIL)
            put(ex, ey, t["s"])
            put(ex + 1, ey, t["s"])

    # The mouth, under the eyes.
    my = ey + 3
    if mouth == "grin":
        for x in range(4, 10):
            put(x, my, MOUTH)
        put(5, my + 1, MOUTH)
        put(8, my + 1, MOUTH)
        put(6, my + 1, MOUTH)
        put(7, my + 1, MOUTH)
        put(5, my, FANG)
    elif mouth == "fangs":
        for x in range(4, 10):
            put(x, my, MOUTH)
        put(4, my + 1, FANG)
        put(9, my + 1, FANG)
    elif mouth == "o":
        for x, y in ((6, my), (7, my), (6, my + 1), (7, my + 1)):
            put(x, y, MOUTH)
    elif mouth == "smile":
        put(4, my, MOUTH)
        put(9, my, MOUTH)
        for x in range(5, 9):
            put(x, my + 1, MOUTH)
    elif mouth == "zigzag":
        for x in range(4, 10):
            put(x, my, FANG if x % 2 == 0 else MOUTH)
        for x in range(4, 10):
            put(x, my + 1, MOUTH if x % 2 == 0 else FANG)
    elif mouth == "frown":
        for x in range(5, 9):
            put(x, my, MOUTH)
        put(4, my + 1, MOUTH)
        put(9, my + 1, MOUTH)
    elif mouth == "tongue":
        put(4, my, MOUTH)
        put(9, my, MOUTH)
        for x in range(5, 9):
            put(x, my + 1, MOUTH)
        put(6, my + 2, TONGUE)
        put(7, my + 2, TONGUE)
    elif mouth == "buck":
        for x in range(4, 10):
            put(x, my, MOUTH)
        put(6, my + 1, FANG)
        put(7, my + 1, FANG)

    # What it has on top.
    if top == "horns":
        for x in (3, 10):
            put(x, top_y - 1, t["s"] if x < 7 else t["h"])
            put(x + (1 if x < 7 else -1), top_y, t["s"] if x < 7 else t["h"])
    elif top == "antennae":
        for x, lean in ((4, -1), (9, 1)):
            put(x, top_y - 1, t["s"])
            put(x + lean, top_y - 2, t["h"])
    elif top == "tuft":
        for x, y in ((6, top_y - 1), (7, top_y - 1), (8, top_y - 2), (5, top_y - 2)):
            put(x, y, t["h"])
    elif top == "fuzz":
        for x in range(2, 12, 2):
            put(x, top_y - 1 + (1 if x in (2, 10) else 0), t["h"])
    elif top == "crown":
        crown = rgba("#FFE040")
        for x in range(4, 10):
            put(x, top_y - 1, crown)
        for x in (4, 6, 8, 9):
            put(x, top_y - 2, crown)
        put(7, top_y - 1, rgba("#FF4A6A"))
    elif top == "mohawk":
        for x, h in ((5, 1), (6, 2), (7, 1), (8, 2), (9, 1)):
            for k in range(1, h + 1):
                put(x, top_y - k, t["s"] if k == h and x < 7 else t["h"] if k == h else t["b"])
    elif top == "horn":
        bone = (rgba("#FFF4D8"), rgba("#C8B48C"))
        put(6, top_y - 1, bone[1])
        put(7, top_y - 1, bone[0])
        put(7, top_y - 2, bone[0])
        put(8, top_y - 3, bone[0])
    elif top == "ears":
        for x, y, tone in ((2, top_y + 1, "s"), (3, top_y, "s"), (3, top_y - 1, "s"),
                           (11, top_y + 1, "h"), (10, top_y, "h"), (10, top_y - 1, "h")):
            put(x, y, t[tone])
    elif top == "leaf":
        leaf = (rgba("#9CFF6A"), rgba("#3CB02A"))
        put(7, top_y - 1, leaf[1])
        put(8, top_y - 2, leaf[1])
        put(9, top_y - 2, leaf[0])
        put(9, top_y - 3, leaf[0])
        put(10, top_y - 3, leaf[0])
    elif top == "fin":
        for x, h in ((6, 1), (7, 2), (8, 3)):
            for k in range(1, h + 1):
                put(x, top_y - k, t["h"] if x == 8 else t["b"])
    elif top == "flame":
        fire = {"y": rgba("#FFF27A"), "o": rgba("#FFA42A"), "r": rgba("#FF4A2A")}
        for x, y, c in ((6, -1, "r"), (7, -1, "o"), (8, -1, "r"), (7, -2, "o"), (8, -2, "y"), (6, -2, "r"),
                        (8, -3, "y"), (7, -3, "o"), (8, -4, "y"), (5, -1, "r"), (9, -1, "o")):
            put(x, top_y + y, fire[c])
    elif top == "crystal":
        ice = (rgba("#FFFFFF"), rgba("#9CE8FF"))
        for x, h in ((4, 2), (6, 3), (8, 4), (10, 2)):
            for k in range(1, h + 1):
                put(x, top_y - k + (1 if x in (4, 10) else 0), ice[0] if k == h else ice[1])
    elif top == "startips":
        for x, lean in ((4, -1), (9, 1)):
            put(x, top_y - 1, t["h"])
            put(x + lean, top_y - 2, SPARK)
            put(x + lean, top_y - 3, SPARK) if False else None
    elif top == "antenna":
        put(7, top_y - 1, rgba("#C8C8D0"))
        put(7, top_y - 2, rgba("#C8C8D0"))
        put(7, top_y - 3, rgba("#FF3A3A"))
    elif top == "star":
        put(7, top_y - 1, t["s"])
        for x, y in ((8, top_y - 2), (7, top_y - 3), (9, top_y - 3), (8, top_y - 4), (8, top_y - 3)):
            put(x, y, SPARK)

    # What it has underneath.
    if bottom == "feet":
        for x in (3, 4, 9, 10):
            put(x, bottom_y + 1, t["s"])
    elif bottom == "legs":
        for x in (2, 5, 8, 11):
            put(x, bottom_y + 1, t["s"])
    elif bottom == "fringe":
        for x in range(2, 12, 2):
            put(x, bottom_y + 1, t["s"])
    elif bottom == "tentacles":
        for x in (2, 3, 6, 7, 10, 11):
            put(x, bottom_y + 1, t["s"] if x % 4 in (2, 3) else t["b"])
    elif bottom == "stubs":
        for x in (4, 5, 8, 9):
            put(x, bottom_y + 1, t["s"])

    if rare:
        for x, y in ((0, 2), (13, 4), (1, 12), (12, 12)):
            put(x, y, SPARK)
    return im


# The critter on the teeth: 5 px wide and 4 tall, its colours, one eye, and its top and bottom in a few pixels.
TINY_TOP = {"fuzz": "h.h.h", "horns": "s...h", "antennae": "s...h", "tuft": ".hh..", "crown": "ccccc",
            "star": "...y.", "none": ".bbh.", "mohawk": ".hsh.", "horn": "..w..", "ears": "s...h", "leaf": "...g.",
            "fin": "..sh.", "flame": ".ror.", "crystal": "w.i.w", "startips": "y...y", "antenna": "..r.."}
TINY_BOTTOM = {"fringe": "s.s.s", "feet": "ss.ss", "legs": "s.s.s", "none": ".sss.", "tentacles": "s.s.s",
               "stubs": ".s.s."}
TINY_BODY = {"stripes": "bpbph", "band": "pppph", "spots": "bbpbh", "dots": "bpbbh", "belly": "bppbh",
             "stars": "bybbh", "shine": "bbwbh", "facets": "bwbbh"}


def tiny(i, look=1, only_eye=False):
    """The 5x4 critter of species i, as it hides on the teeth, its eye looking left (-1) or right (1); with
    `only_eye`, just its eye, peeking out."""
    name, rare, t, _, eyes, _, top, bottom, pattern = SPECIES[i][:9]
    eye = "bkebb" if look < 0 else "bbekb"
    if eyes == "glow":
        eye = "bggbb" if look < 0 else "bbggb"
    elif eyes == "visor":
        eye = "ekeeb" if look < 0 else "beeke"
    body_row = TINY_BODY.get(pattern[0], "bbbbh") if pattern else "bbbbh"
    rows = [TINY_TOP[top], body_row, eye, TINY_BOTTOM[bottom]]
    palette = dict(t)
    palette.update({"e": EYE_WHITE, "k": PUPIL, "c": rgba("#FFE040"), "y": SPARK, "w": rgba("#FFF4D8"),
                    "r": rgba("#FF4A2A"), "o": rgba("#FFA42A"), "g": rgba("#5CD83A"), "i": rgba("#9CE8FF")})
    if pattern and pattern[1] is not None:
        palette["p"] = pattern[1]
    if eyes == "glow":
        palette["g"] = GLOW.get(name, SPARK)
    elif eyes == "visor" and name in GLOW:
        palette["k"] = GLOW[name]
    im = Image.new("RGBA", (5, 4), CLEAR)
    for y, row in enumerate(rows):
        for x, letter in enumerate(row):
            if only_eye and letter not in "ek":
                continue
            if letter in palette:
                color = palette[letter]
                if pattern and pattern[0] == "rainbow" and letter == "b":
                    color = RAINBOW[(x + y) % len(RAINBOW)]
                elif pattern and pattern[0] == "flame" and letter == "b":
                    color = FLAME[min(len(FLAME) - 1, y + 1)]
                im.putpixel((x, y), color)
    return im


def sheet(path, per_row=12):
    scale = 6
    rows = (len(SPECIES) + per_row - 1) // per_row
    cell_w, cell_h = SIZE + 4, SIZE + 10
    im = Image.new("RGBA", (per_row * cell_w, rows * cell_h), (0, 0, 0, 255))
    for i in range(len(SPECIES)):
        cx, cy = (i % per_row) * cell_w, (i // per_row) * cell_h
        im.alpha_composite(big(i), (cx + 2, cy + 1))
        im.alpha_composite(tiny(i), (cx + 6, cy + SIZE + 3))
    im.resize((im.width * scale, im.height * scale), Image.NEAREST).save(path)


if __name__ == "__main__":
    sheet(sys.argv[1] if len(sys.argv) > 1 else "critters.png")
