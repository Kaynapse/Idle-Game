"""Hand-built pixel aliens: 8 roster enemies (2 per role) + 2 bosses, same technique as Leo (pixkit)."""
import math
from PIL import Image
import pixkit
from pixkit import Canvas, R

R.update({
    "green": [(36, 66, 48), (60, 112, 62), (104, 164, 82), (164, 208, 118)],
    "goo": [(46, 92, 52), (84, 148, 70), (140, 200, 96), (202, 236, 150)],
    "teal": [(24, 58, 66), (38, 98, 100), (66, 146, 136), (126, 200, 176)],
    "silver": [(56, 62, 80), (104, 112, 132), (160, 168, 186), (214, 220, 232)],
    "glass": [(70, 108, 138), (112, 160, 190), (164, 208, 228), (220, 240, 248)],
    "glow": [(40, 100, 120), (70, 160, 180), (122, 220, 232), (200, 248, 252)],
    "rust": [(78, 42, 34), (124, 72, 46), (172, 110, 64), (212, 158, 100)],
    "sand": [(108, 84, 58), (156, 124, 84), (200, 168, 118), (230, 208, 160)],
    "basalt": [(34, 30, 40), (58, 52, 64), (88, 80, 92), (120, 112, 124)],
    "magma": [(140, 60, 24), (208, 104, 36), (244, 160, 60), (255, 214, 120)],
    "pink": [(118, 62, 86), (172, 98, 124), (214, 142, 164), (240, 192, 206)],
    "spore": [(112, 92, 62), (168, 140, 92), (214, 190, 132), (240, 224, 178)],
    "eyew": [(150, 150, 160), (200, 200, 210), (236, 236, 242), (255, 255, 255)],
})
K = (22, 16, 30)
WH = (255, 255, 255)


def eye(c, x, y, r=2, pupil=K, glint=True):
    c.ellipse(x, y, r + .6, r + .6, "eyew", 30, bias=.4)
    c.dot(x, y, pupil); c.dot(x + 1, y, pupil); c.dot(x, y + 1, pupil); c.dot(x + 1, y + 1, pupil)
    if glint:
        c.dot(x, y, WH)


# ---------------- roster ----------------
def zapper():
    c = Canvas(48, 50, 4, 4)
    c.line(15, 9, 10, 1, "silver", 1, 1); c.line(29, 9, 34, 1, "silver", 1, 1)
    c.ellipse(10, 1, 2.2, 2.2, "glow", 2); c.ellipse(34, 1, 2.2, 2.2, "glow", 2)
    c.rect(16, 37, 19, 42, "silver", 3, (0, 1)); c.rect(25, 37, 28, 42, "silver", 3, (0, 1))
    c.rect(15, 42, 20, 44, "basalt", 4, (1, 2)); c.rect(24, 42, 29, 44, "basalt", 4, (1, 2))
    c.ellipse(22, 31, 8.5, 8, "silver", 5)
    for x in range(14, 31): c.put(x, 34, "basalt", 1, 6)
    c.line(29, 29, 34, 31, "green", 1, 7, 2)
    c.rect(33, 27, 40, 30, "silver", 8, (1, 2)); c.put(40, 28, "glow", 3, 9); c.put(40, 29, "glow", 2, 9)
    c.ellipse(22, 16, 11.5, 10.5, "green", 10)
    c.ellipse(22, 16, 5.4, 5.4, "eyew", 11, bias=.3)
    c.dot(22, 16, K); c.dot(23, 16, K); c.dot(22, 17, K); c.dot(23, 17, K); c.dot(21, 15, WH)
    for x, y in [(16, 9), (17, 9), (18, 10), (28, 9), (27, 9), (26, 10)]:
        c.dot(x, y, R["green"][0])
    for x in (20, 21, 22, 23, 24): c.dot(x, 24, R["green"][0])
    return c


def saucerling():
    c = Canvas(48, 34, 2, 4)
    for x, y, col in [(14, 26, 2), (22, 27, 3), (30, 26, 2)]:
        c.put(x, y, "magma", col, 1); c.put(x, y + 1, "magma", 1, 1)
    c.ellipse(22, 20, 18.5, 5.2, "silver", 2)
    for x in range(5, 40): c.put(x, 22, "silver", 0, 3)
    c.ellipse(22, 13, 8.6, 7.6, "glass", 4, bias=.2)
    c.ellipse(22, 15, 4.3, 4.3, "green", 5)
    c.dot(21, 15, K); c.dot(23, 15, K); c.dot(21, 14, WH)
    for x in (20, 21, 22, 23, 24): c.dot(x, 13, R["green"][0])
    for x in (8, 15, 22, 29, 36):
        c.dot(x, 20, R["glow"][2]); c.dot(x, 21, R["glow"][1])
    c.dot(17, 9, WH); c.dot(18, 8, WH)
    return c


def bruiser():
    c = Canvas(68, 66, 4, 2)
    c.rect(21, 48, 27, 58, "teal", 1, (0, 1)); c.rect(37, 48, 43, 58, "teal", 1, (0, 1))
    c.rect(19, 57, 28, 60, "basalt", 2, (1, 2)); c.rect(36, 57, 45, 60, "basalt", 2, (1, 2))
    c.ellipse(10, 38, 6.5, 11, "teal", 3); c.ellipse(54, 38, 6.5, 11, "teal", 3)
    c.ellipse(9, 51, 7, 6.5, "teal", 4); c.ellipse(55, 51, 7, 6.5, "teal", 4)
    c.ellipse(32, 36, 20.5, 18, "teal", 5)
    c.ellipse(32, 36, 12.5, 9.5, "silver", 6)
    for y in range(28, 46): c.put(32, y, "silver", 0, 7)
    c.ellipse(32, 15, 8.5, 7.5, "teal", 8)
    for x in (27, 32, 37):
        c.dot(x, 14 if x != 32 else 12, (255, 236, 120)); c.dot(x + 1, 14 if x != 32 else 12, (240, 196, 80))
    for x in range(26, 39): c.dot(x, 10 if x != 32 else 10, R["teal"][0])
    for x in (29, 30, 31, 32, 33, 34, 35): c.dot(x, 19, R["teal"][0])
    return c


def goopup():
    c = Canvas(26, 24, 1, 2)
    c.ellipse(12, 14, 9.5, 7.5, "goo", 1)
    for x, y in [(5, 20), (12, 21), (19, 20)]:
        c.put(x, y, "goo", 1, 2)
    eye(c, 11, 12, 2.2)
    c.dot(6, 9, R["goo"][3]); c.dot(7, 8, R["goo"][3])
    return c


def cragcrab():
    c = Canvas(52, 40, 2, 4)
    for x0, x1 in [(12, 6), (16, 12), (32, 38), (36, 42)]:
        c.line(x0, 28, x1, 34, "rust", 0, 1)
    c.line(14, 22, 8, 16, "rust", 1, 2, 2); c.line(34, 22, 40, 16, "rust", 1, 2, 2)
    c.ellipse(6, 13, 5.5, 4.5, "rust", 3); c.ellipse(42, 13, 5.5, 4.5, "rust", 3)
    for x, y in [(4, 11), (5, 11), (40, 11), (41, 11)]:
        c.put(x, y, None, 0, 9) if False else None
    c.dot(3, 12, R["rust"][0]); c.dot(4, 12, R["rust"][0]); c.dot(44, 12, R["rust"][0]); c.dot(45, 12, R["rust"][0])
    c.line(19, 18, 17, 8, "rust", 1, 4); c.line(29, 18, 31, 8, "rust", 1, 4)
    c.ellipse(24, 25, 14.5, 9, "rust", 5)
    for x, y in [(15, 25), (19, 23), (24, 26), (29, 23), (33, 25)]:
        c.dot(x, y, R["rust"][0])
    eye(c, 17, 7, 2); eye(c, 31, 7, 2)
    c.dot(14, 4, (52, 24, 26)); c.dot(15, 4, (52, 24, 26)); c.dot(33, 4, (52, 24, 26)); c.dot(34, 4, (52, 24, 26))
    return c


def duneskitter():
    c = Canvas(52, 36, 2, 4)
    for i, x in enumerate((14, 22, 30, 38)):
        c.line(x, 20, x - 5 + (i % 2) * 3, 30, "sand", 0, 1)
    c.ellipse(26, 17, 16.5, 6.5, "sand", 2)
    for x in (18, 24, 30, 36):
        for y in range(12, 22):
            c.put(x, y, "sand", 0, 3)
    c.ellipse(40, 14, 5, 3.5, "sand", 4)
    c.ellipse(9, 16, 6, 5.5, "sand", 5)
    eye(c, 7, 14, 1.8)
    c.line(5, 11, 1, 4, "sand", 0, 6); c.line(9, 11, 9, 3, "sand", 0, 6)
    c.dot(4, 19, (52, 24, 26)); c.dot(5, 19, (52, 24, 26)); c.dot(6, 19, (52, 24, 26))
    return c


def basalttitan():
    c = Canvas(70, 66, 3, 2)
    c.ellipse(34, 38, 26, 22, "basalt", 1, wobble=lambda a: .07 * math.cos(5 * a) + .04 * math.cos(11 * a))
    c.ellipse(14, 16, 4, 6, "sand", 2); c.ellipse(54, 14, 4, 6, "sand", 2)
    for pts in [[(16, 30), (22, 36), (19, 44)], [(50, 26), (44, 34), (52, 42), (47, 50)], [(30, 50), (35, 44), (40, 54)]]:
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            n = max(abs(x1 - x0), abs(y1 - y0))
            for i in range(n + 1):
                x, y = x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n
                c.dot(x, y, R["magma"][2]); c.dot(x + 1, y, R["magma"][1])
    for ex in (26, 40):
        c.dot(ex, 30, R["magma"][3]); c.dot(ex + 1, 30, R["magma"][2]); c.dot(ex, 31, R["magma"][2]); c.dot(ex + 1, 31, R["magma"][1])
    for x, y in [(23, 26), (24, 27), (25, 28), (44, 26), (43, 27), (42, 28)]:
        c.dot(x, y, R["basalt"][0])
    for x in range(28, 40): c.dot(x, 40, R["basalt"][0])
    for x in (30, 34, 38): c.dot(x, 41, R["magma"][2])
    return c


def sporepuff():
    c = Canvas(26, 24, 1, 2)
    c.ellipse(12, 12, 9, 8.5, "spore", 1, wobble=lambda a: .1 * math.cos(10 * a))
    eye(c, 8, 11, 1.6); eye(c, 15, 11, 1.6)
    c.dot(10, 16, R["spore"][0]); c.dot(11, 17, R["spore"][0]); c.dot(12, 17, R["spore"][0]); c.dot(13, 16, R["spore"][0])
    for x, y in [(6, 6), (17, 5), (12, 3)]:
        c.dot(x, y, R["spore"][3])
    return c


# ---------------- bosses ----------------
def overseer():
    c = Canvas(132, 104, 2, 2)
    for i, x0 in enumerate((34, 50, 76, 92)):
        for k in range(22):
            x = x0 + math.sin(k / 3 + i) * 3
            c.put(x, 74 + k, "green", 1 if k % 4 else 2, 1); c.put(x + 1, 74 + k, "green", 2, 1)
    c.ellipse(64, 72, 60, 14, "silver", 2)
    for x in range(8, 121): c.put(x, 76, "silver", 0, 3)
    for x in (18, 34, 50, 64, 78, 94, 110):
        c.ellipse(x, 73, 2.6, 2.6, "glow", 4, bias=.3)
    for y in range(18, 66):
        for x in range(30, 99):
            dx, dy = (x + .5 - 64) / 32, (y + .5 - 66) / 46
            if dx * dx + dy * dy <= 1 and y < 66:
                lum = (dx * -.62 + dy * -.78) * .5 + .6
                c.put(x, y, "glass", 1 if lum < .45 else 2 if lum < .9 else 3, 5)
    c.ellipse(64, 48, 22, 18, "pink", 6)
    for x0, y0, x1, y1 in [(50, 40, 58, 36), (60, 34, 70, 36), (72, 40, 78, 46), (52, 50, 60, 46), (66, 44, 74, 50)]:
        c.line(x0, y0, x1, y1, "pink", 0, 7)
    for ex in (56, 72):
        c.ellipse(ex, 56, 3.4, 2.6, "goo", 8, bias=.5)
        c.dot(ex, 56, (230, 255, 200))
    for x, y in [(40, 30), (41, 28), (43, 26), (45, 25)]:
        c.dot(x, y, WH)
    return c


def olympuswyrm():
    c = Canvas(116, 124, 2, 2)
    c.ellipse(60, 112, 50, 10, "sand", 1)
    for k in range(4):
        c.ellipse(28 + k * 22, 108 + (k % 2) * 3, 6, 3, "sand", 1, bias=.3)
    # serpent body: overlapping segments along an S-curve, thinning towards the head
    pts = []
    for i in range(14):
        t = i / 13
        x = 62 + math.sin(t * 3.2) * 12 - t * 10
        y = 104 - t * 62
        r = 17 - t * 4
        pts.append((x, y, r))
    for i, (x, y, r) in enumerate(pts):
        c.ellipse(x, y, r, r * .78, "rust", 2 + i)
    # pale belly band on the front side of each segment
    for i, (x, y, r) in enumerate(pts):
        c.ellipse(x - r * .42, y + 1, r * .38, r * .6, "sand", 2 + i, bias=.2)
    # segment ridges
    for i, (x, y, r) in enumerate(pts[::2]):
        for o in range(-int(r * .6), int(r * .6)):
            c.dot(x + o + r * .2, y - r * .62, R["rust"][0])
    # head
    hx, hy = 46, 32
    c.ellipse(hx, hy, 20, 16, "rust", 30)
    c.ellipse(hx - 6, hy + 4, 8, 7, "sand", 31, bias=.2)
    # crystal crown
    for k in range(5):
        x = hx - 12 + k * 6
        h = 12 if k in (1, 3) else 17 if k == 2 else 8
        for j in range(h):
            w = max(0, 2 - j // 5)
            for o in range(-w, w + 1):
                c.put(x + o, hy - 13 - j, "sand", 3 if o < 0 else 2 if o == 0 else 1, 32)
    # round toothed maw
    c.ellipse(hx - 2, hy + 4, 8.5, 7, "basalt", 33)
    for a in range(0, 360, 30):
        x, y = hx - 2 + math.cos(math.radians(a)) * 7, hy + 4 + math.sin(math.radians(a)) * 5.6
        c.dot(x, y, (232, 220, 196))
    for ex, ey in ((hx - 13, hy - 4), (hx + 9, hy - 5)):
        c.dot(ex, ey, R["magma"][3]); c.dot(ex + 1, ey, R["magma"][2]); c.dot(ex, ey + 1, R["magma"][2])
        c.dot(ex - 1, ey - 2, R["rust"][0]); c.dot(ex, ey - 2, R["rust"][0]); c.dot(ex + 1, ey - 1, R["rust"][0])
    return c


ROSTER = [("Zapper", "grunt", zapper), ("Crag Crab", "grunt", cragcrab), ("Saucerling", "rusher", saucerling), ("Dune Skitter", "rusher", duneskitter),
          ("Bruiser", "brute", bruiser), ("Basalt Titan", "brute", basalttitan), ("Goo Pup", "swarmer", goopup), ("Spore Puff", "swarmer", sporepuff)]
BOSSES = [("The Overseer", overseer), ("Olympus Wyrm", olympuswyrm)]

# palette-swap demo: act variants of the Zapper and the Crag Crab
VARIANTS = {
    "Act 1 · normal": {},
    "Act 2 · glowing": {"green": [(30, 60, 70), (40, 120, 120), (80, 200, 180), (170, 250, 220)], "rust": [(70, 50, 40), (120, 90, 50), (190, 150, 60), (240, 210, 110)],
                        "silver": [(50, 58, 80), (96, 110, 140), (150, 170, 200), (210, 226, 246)]},
    "Act 3 · void": {"green": [(22, 22, 40), (40, 40, 72), (64, 62, 110), (100, 96, 150)], "rust": [(26, 22, 34), (46, 40, 58), (72, 64, 86), (104, 96, 118)],
                     "silver": [(30, 30, 44), (54, 54, 72), (84, 84, 104), (120, 120, 140)], "eyew": [(160, 120, 40), (220, 170, 60), (250, 210, 100), (255, 240, 170)]},
}


def render_variant(fn, over):
    saved = {k: R[k] for k in over}
    R.update(over)
    im = fn().image()
    R.update(saved)
    return im
