"""Pixel kit: hand-built pixel sprites from regions, tone ramps (light top-left), selective outlines.
Leo's frames (idle, walk, attack, hit) and 32x32 weapon icons."""
import math
from PIL import Image

INK = (34, 24, 52)
R = {
    "gem": [(20, 60, 90), (40, 130, 170), (90, 200, 230), (200, 245, 255)],
    "mane": [(64, 30, 32), (104, 48, 36), (146, 72, 42), (184, 104, 56)],
    "fur": [(130, 84, 56), (176, 124, 76), (210, 164, 104), (232, 198, 142)],
    "muz": [(160, 128, 108), (200, 176, 146), (226, 206, 176), (240, 226, 200)],
    "arm": [(28, 34, 64), (44, 58, 100), (70, 90, 140), (130, 156, 196)],
    "gold": [(104, 70, 34), (156, 112, 48), (204, 160, 72), (236, 206, 128)],
    "blade": [(66, 82, 108), (120, 144, 170), (180, 200, 218), (232, 240, 246)],
    "lea": [(48, 28, 30), (84, 52, 40), (118, 78, 52), (150, 106, 70)],
    "wood": [(60, 36, 30), (98, 62, 42), (136, 92, 58), (170, 124, 80)],
    "stone": [(52, 54, 70), (84, 88, 108), (122, 128, 148), (170, 176, 192)],
}
LX, LY = -0.62, -0.78


class Canvas:
    def __init__(self, w, h, ox=0, oy=0):
        self.w, self.h, self.ox, self.oy = w, h, ox, oy
        self.g = [[None] * w for _ in range(h)]
        self.z = [[-1] * w for _ in range(h)]
        self.details = []

    def put(self, x, y, reg, tone, z):
        x, y = int(round(x + self.ox)), int(round(y + self.oy))
        if 0 <= x < self.w and 0 <= y < self.h and z >= self.z[y][x]:
            self.g[y][x] = (reg, tone)
            self.z[y][x] = z

    def ellipse(self, cx, cy, rx, ry, reg, z, wobble=None, bias=0.0):
        for y in range(int(cy - ry - 3), int(cy + ry + 4)):
            for x in range(int(cx - rx - 3), int(cx + rx + 4)):
                dx, dy = (x + .5 - cx) / rx, (y + .5 - cy) / ry
                r = 1 + (wobble(math.atan2(dy, dx)) if wobble else 0)
                d = dx * dx + dy * dy
                if d <= r * r:
                    n = math.sqrt(max(0, 1 - d / (r * r)))
                    lum = (dx * LX + dy * LY) * .5 + n * .6 + bias
                    self.put(x, y, reg, 0 if lum < .05 else 1 if lum < .45 else 2 if lum < .85 else 3, z)

    def rect(self, x0, y0, x1, y1, reg, z, tones=(1, 2)):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                self.put(x, y, reg, tones[1] if x - x0 < (x1 - x0 + 1) / 2 else tones[0], z)

    def line(self, x0, y0, x1, y1, reg, tone, z, w=1):
        n = int(max(abs(x1 - x0), abs(y1 - y0))) + 1
        for i in range(n + 1):
            t = i / n
            for o in range(w):
                self.put(x0 + (x1 - x0) * t + o, y0 + (y1 - y0) * t, reg, tone, z)

    def dot(self, x, y, color, z=1e9):
        """A detail pixel. It only shows where nothing with a higher z (blade, hands) covers that spot."""
        self.details.append((int(round(x + self.ox)), int(round(y + self.oy)), color, z))

    def image(self, flash=False):
        img = Image.new("RGBA", (self.w, self.h), (0, 0, 0, 0))
        px = img.load()
        g = self.g
        for y in range(self.h):
            for x in range(self.w):
                if g[y][x]:
                    px[x, y] = R[g[y][x][0]][g[y][x][1]] + (255,)
        for y in range(1, self.h):
            for x in range(self.w):
                a, b = g[y][x], g[y - 1][x]
                if a and b and a[0] != b[0] and self.z[y][x] < self.z[y - 1][x] and a[0] not in ("blade",):
                    px[x, y] = R[a[0]][0] + (255,)
        for x, y, c, z in self.details:
            if 0 <= x < self.w and 0 <= y < self.h and (self.g[y][x] is None or self.z[y][x] <= z):
                px[x, y] = c + (255,)
        # selective outline
        for y in range(self.h):
            for x in range(self.w):
                if g[y][x] is not None:
                    continue
                owners = [g[ny][nx] for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)) if 0 <= nx < self.w and 0 <= ny < self.h and g[ny][nx]]
                if owners:
                    heavy = (x > 0 and g[y][x - 1]) or (y > 0 and g[y - 1][x])
                    px[x, y] = (INK if heavy else tuple(int(c * .55) for c in R[owners[0][0]][0])) + (255,)
        if flash:
            for y in range(self.h):
                for x in range(self.w):
                    r, gg, b, a = px[x, y]
                    if a:
                        px[x, y] = (min(255, r // 3 + 190), min(255, gg // 3 + 190), min(255, b // 3 + 190), a)
        return img


def sword(c, hx, hy, ang, z=18, length=31, grip=5, bw=1.45, gw=4.6, gr=.95):
    """Blade, guard, grip and pommel rasterised around one straight axis, so every part is centred on the grip.
    (hx, hy) is where the guard meets the grip; the blade runs along ang, the grip back the other way."""
    ux, uy = math.cos(ang), math.sin(ang)
    reach = length + grip + 4
    for y in range(int(hy - reach), int(hy + reach) + 1):
        for x in range(int(hx - reach), int(hx + reach) + 1):
            dx, dy = x + .5 - hx, y + .5 - hy
            t = dx * ux + dy * uy          # along the sword
            d = -dx * uy + dy * ux         # across it
            ad = abs(d)
            if 2.6 <= t <= length:                      # blade, tapering to a point
                w = bw * min(1, (length - t) / 3 + .25)
                if ad <= w:
                    tone = 3 if ad < bw / 3 else (1 if d < 0 else 2)
                    if tone == 3 and int(t) % 7 == 0: tone = 2
                    c.put(x, y, "blade", tone, z)
            elif 1.0 <= t < 2.6 and ad <= gw:          # cross guard
                c.put(x, y, "gold", 2 if d < .5 else 1, z + 1)
            elif -grip <= t < 1.0 and ad <= gr:        # grip
                c.put(x, y, "lea", 1 if d < 0 else 2, z + 1)
            elif -grip - 2.4 <= t < -grip and ad <= gr + .9:  # pommel
                c.put(x, y, "gold", 2, z + 2)


def hammer(c, hx, hy, ang, z=18, length=22):
    ux, uy = math.cos(ang), math.sin(ang)
    px_, py_ = -uy, ux
    for i in range(-5, length):
        x, y = hx + ux * i, hy + uy * i
        c.put(x, y, "wood", 2 if i % 5 else 1, z); c.put(x + px_, y + py_, "wood", 1, z)
    ex, ey = hx + ux * length, hy + uy * length
    for k in range(-6, 7):
        for j in range(-3, 4):
            c.put(ex + px_ * k + ux * j, ey + py_ * k + uy * j, "stone", 3 if j < -1 else 2 if j < 2 else 1, z + 1)
    for k in range(-5, 6):
        c.put(ex + px_ * k, ey + py_ * k, "gold", 2, z + 2)


def leo(bob=0, legs=((0, 0), (0, 0)), sword_ang=-1.28, hand=(42, 43), lean=0, face="stern", flash=False, smear=None, weapon="greatsword"):
    c = Canvas(96, 72, ox=16 + lean, oy=8)
    if weapon == "hammer":  # one-handed weapon: shield on the back arm
        c.ellipse(13, 41 + bob, 7.2, 7.2, "gold", 1)
        c.ellipse(13, 41 + bob, 4.6, 4.6, "arm", 2)
        c.ellipse(13, 41 + bob, 1.6, 1.6, "gold", 3, bias=.3)
    two = weapon != "hammer"
    # legs
    (l1, x1), (l2, x2) = legs
    c.rect(21 + x1, 46, 24 + x1, 51 + l1, "lea", 4, (0, 1)); c.rect(29 + x2, 46, 32 + x2, 51 + l2, "lea", 4, (0, 1))
    c.rect(19 + x1, 51 + l1, 25 + x1, 55 + l1, "arm", 5, (1, 2)); c.rect(28 + x2, 51 + l2, 34 + x2, 55 + l2, "arm", 5, (1, 2))
    for x in range(19, 26): c.put(x + x1, 51 + l1, "arm", 3, 6)
    for x in range(28, 35): c.put(x + x2, 51 + l2, "arm", 3, 6)
    # torso
    b = bob
    c.ellipse(27, 39 + b, 10.5, 9.5, "arm", 7)
    for x in range(18, 37):
        for y, t in ((45 + b, 2), (46 + b, 1)):
            gx, gy = int(x + c.ox), int(y + c.oy)
            if 0 <= gy < c.h and c.g[gy][gx] and c.g[gy][gx][0] == "arm":
                c.put(x, y, "lea", t, 8)
    for x, y in [(26, 45), (27, 45), (26, 46), (27, 46)]:
        c.put(x, y + b, "gold", 2, 9)
    # head
    hb = b
    c.ellipse(27, 19 + hb, 16.5, 15.5, "mane", 10, wobble=lambda a: .09 * math.cos(9 * a))
    c.ellipse(16, 6 + hb, 3.4, 3.4, "fur", 11); c.ellipse(38, 6 + hb, 3.4, 3.4, "fur", 11)
    for x, y in [(16, 6), (38, 6), (16, 7), (38, 7)]:
        c.put(x, y + hb, "mane", 0, 12)
    c.ellipse(27.5, 21 + hb, 11.5, 10.5, "fur", 13)
    c.ellipse(29, 26 + hb, 6.2, 4.2, "muz", 14, bias=.2)
    # front arm + sword
    hx, hy = hand
    ux, uy = math.cos(sword_ang), math.sin(sword_ang)
    gx, gy = hx + ux * 2, hy + uy * 2   # guard sits just above the front hand
    c.line(36, 37 + b, hx - 1, hy - 1, "fur", 1, 15, 3)
    c.ellipse(36, 35 + b, 5.2, 4.2, "arm", 16)
    if two:  # back hand on the grip under the front hand, its arm reaching across the chest
        bx, by = hx - ux * 3.6, hy - uy * 3.6
        n = 10
        for i in range(n + 1):  # sleeve then forearm, as a soft capsule across the chest
            t = i / n
            c.ellipse(20 + (bx - 20) * t, 38 + b + (by - 38 - b) * t, 2.2, 2.2, "arm" if t < .55 else "fur", 9.5)
        c.ellipse(bx, by, 2.6, 2.6, "fur", 19.5)
        sword(c, gx, gy, sword_ang, grip=7)
    else:
        hammer(c, hx + 2, hy - 2, sword_ang)
    c.ellipse(hx, hy, 2.8, 2.8, "fur", 20)
    if smear:
        a0, a1 = smear
        for y in range(-40, 40):
            for x in range(-40, 40):
                r = math.hypot(x, y)
                a = math.atan2(y, x)
                if a0 <= a <= a1:
                    t = (a - a0) / (a1 - a0)
                    inner = 31 - 7 * t
                    if inner <= r <= 31:
                        col = (236, 244, 250) if r > 29.5 else (176, 200, 222) if r > 27 else (120, 146, 176)
                        c.dot(gx + x, gy + y, col, 17.5)
    # details
    K, WH, EYE = (26, 18, 38), (255, 255, 255), (214, 170, 72)
    d = lambda x, y, col, z=15: c.dot(x, y, col, z)
    if face == "hurt":
        for ex in (23, 31):
            d(ex, 20 + hb, K); d(ex + 1, 21 + hb, K); d(ex - 1, 21 + hb, K)
    else:
        for ex in (23, 31):
            d(ex, 20 + hb, K); d(ex + 1, 20 + hb, (235, 210, 140)); d(ex, 21 + hb, K); d(ex + 1, 21 + hb, EYE)
    B = (52, 24, 26)
    for x, y in [(20, 17), (21, 17), (22, 18), (23, 18), (24, 19), (35, 17), (34, 17), (33, 18), (32, 18), (31, 19)]:
        d(x, y + hb, B)
    for x in (22, 23, 24, 31, 32, 33):
        d(x, 22 + hb, R["fur"][0])
    for x in (28, 29, 30):
        d(x, 24 + hb, (70, 34, 40))
    d(29, 25 + hb, (70, 34, 40))
    if face == "shout":
        for x in (27, 28, 29, 30, 31): d(x, 27 + hb, (60, 24, 32))
        for x in (28, 29, 30): d(x, 28 + hb, (60, 24, 32))
        d(28, 27 + hb, (230, 220, 200)); d(30, 27 + hb, (230, 220, 200))
    elif face == "hurt":
        for x in (27, 28, 29, 30, 31): d(x, 28 + hb, (96, 58, 56))
        d(29, 27 + hb, (96, 58, 56))
    else:
        for x in (27, 28, 29, 30, 31): d(x, 27 + hb, (96, 58, 56))
    d(25, 18 + hb, (150, 96, 80)); d(25, 19 + hb, (150, 96, 80)); d(26, 22 + hb, (150, 96, 80))
    for y in range(33, 44): d(27, y + b, R["arm"][0])
    for x in range(21, 25): d(x, 33 + b, R["arm"][3])
    S, S2 = (196, 226, 246), (120, 170, 214)
    d(23, 38 + b, WH)
    for x, y in [(22, 38), (24, 38), (23, 37), (23, 39)]: d(x, y + b, S)
    for x, y in [(21, 38), (25, 38), (23, 36), (23, 40)]: d(x, y + b, S2)
    for x, y in [(14, 22), (12, 15), (17, 9), (23, 5)]: d(x, y + hb, S)
    for x, y in [(20, 7), (21, 6), (30, 5), (31, 5), (11, 18), (11, 19)]: d(x, y + hb, R["mane"][3])
    d(36, 33 + b, R["gold"][2], 16.5); d(37, 33 + b, R["gold"][3], 16.5)
    return c.image(flash)


def frames(weapon="greatsword"):
    w = weapon
    if w == "hammer":  # one-handed: arm held out to the side
        rest, ang = (42, 43), -1.28
        atk = [((38, 38), -2.0, -1), ((44, 41), -0.3, 1), ((44, 44), 0.6, 1), ((42, 43), -1.1, 0)]
    else:  # two-handed: both hands in close at the belly, blade tilted about 35 degrees
        rest, ang = (33, 44), -0.6
        atk = [((35, 39), -2.0, -1), ((39, 43), -0.3, 1), ((39, 45), 0.6, 1), ((33, 44), -0.6, 0)]
    k = dict(hand=rest, sword_ang=ang, weapon=w)
    (h0, a0, l0), (h1, a1, l1), (h2, a2, l2), (h3, a3, l3) = atk
    return {
        "idle": [leo(**k), leo(bob=1, **k)],
        "walk": [leo(legs=((-3, 1), (0, -1)), **k), leo(bob=1, **k), leo(legs=((0, -1), (-3, 1)), **k), leo(bob=1, **k)],
        "attack": [leo(sword_ang=a0, hand=h0, lean=l0, face="shout", weapon=w),
                   leo(sword_ang=a1, hand=h1, lean=l1, face="shout", smear=(-2.0, -0.35), weapon=w),
                   leo(sword_ang=a2, hand=h2, lean=l2, face="shout", smear=(-0.9, 0.6), weapon=w),
                   leo(sword_ang=a3, hand=h3, lean=l3, weapon=w)],
        "hit": [leo(lean=-2, face="hurt", flash=True, **k), leo(lean=-1, face="hurt", **k)],
    }


FRAMES = frames("greatsword")


# ---------------- 32x32 weapon icons ----------------
def icon_greatsword():
    c = Canvas(32, 32)
    sword(c, 10.5, 21.5, -math.pi / 4, z=2, length=25, grip=6, bw=2.1, gw=5.6, gr=1.3)
    return c.image()


def icon_hammer():
    c = Canvas(32, 32)
    c.line(8, 27, 19, 11, "wood", 2, 2, 2)
    for i in range(12):
        c.put(9 + i * .9, 26 - i * 1.3, "wood", 1, 2)
    c.rect(13, 3, 27, 12, "stone", 4, (1, 2))
    for y in range(9, 13):
        for x in range(13, 28): c.put(x, y, "stone", 0 if y > 11 else 1, 5)
    for x in range(13, 28): c.put(x, 3, "stone", 3, 5)
    for y in range(3, 13): c.put(27, y, "stone", 0, 5)
    c.rect(15, 5, 25, 6, "gold", 6, (1, 2))
    c.put(7, 28, "gold", 2, 3); c.put(8, 28, "gold", 1, 3)
    return c.image()


def icon_helmet():
    c = Canvas(32, 32)
    c.ellipse(16, 15, 11, 11, "arm", 1)                         # dome
    c.rect(5, 15, 11, 25, "arm", 1, (1, 2))                     # cheek guards, an open face between them
    c.rect(21, 15, 27, 25, "arm", 1, (1, 1))
    c.rect(12, 19, 20, 25, "lea", 2, (0, 0))                    # the face opening (shadow)
    c.rect(9, 17, 23, 18, "lea", 3, (0, 0))                     # visor slit
    for y in range(15, 22): c.put(16, y, "gold", 2, 4)          # nasal guard
    for x in range(5, 28): c.put(x, 14, "gold", 2, 4)           # brow band
    for y in range(3, 14): c.put(16, y, "gold", 2 if y < 8 else 1, 4)  # crest
    for x in list(range(5, 12)) + list(range(21, 28)): c.put(x, 25, "gold", 1, 4)
    c.dot(11, 8, R["arm"][3]); c.dot(12, 7, R["arm"][3])
    return c.image()


def icon_armour():
    c = Canvas(32, 32)
    c.ellipse(16, 17, 10, 11, "arm", 1)                         # chest
    c.ellipse(6.5, 10, 5, 4, "arm", 2, bias=.2)                 # pauldrons
    c.ellipse(25.5, 10, 5, 4, "arm", 2, bias=.2)
    c.rect(12, 4, 20, 7, "lea", 3, (0, 1))                      # neck
    for x in range(9, 24): c.put(x, 22, "lea", 1, 4); c.put(x, 23, "gold", 2, 4)  # belt
    for y in range(10, 21): c.put(16, y, "arm", 0, 4)
    S = (196, 226, 246)
    for x, y in [(12, 14), (11, 14), (13, 14), (12, 13), (12, 15)]: c.dot(x, y, S)  # Regulus star
    return c.image()


def icon_boots():
    c = Canvas(32, 32)
    c.rect(10, 4, 18, 20, "arm", 1, (1, 2))                     # shaft
    c.rect(9, 4, 19, 6, "arm", 2, (2, 3))                       # cuff
    c.ellipse(17, 23, 11, 5.5, "arm", 2)                         # foot
    c.rect(6, 26, 28, 28, "lea", 3, (0, 1))                      # sole
    for x in range(10, 19): c.put(x, 13, "gold", 1, 4)          # strap
    c.dot(12, 9, R["arm"][3]); c.dot(12, 10, R["arm"][3])
    return c.image()


def icon_ring():
    c = Canvas(32, 32)
    c.ellipse(16, 19, 10, 9, "gold", 1)
    c.ellipse(16, 19.5, 6.2, 5.4, "gold", 2, bias=-.8)          # inner shading
    for y in range(13, 26):
        for x in range(10, 23):
            if ((x + .5 - 16) / 6.2) ** 2 + ((y + .5 - 19.5) / 5.4) ** 2 <= 1: c.g[y][x] = None
    c.ellipse(16, 9, 5, 5, "gem", 3, bias=.1)                   # star gem
    c.dot(14, 7, R["gem"][3]); c.dot(15, 7, (255, 255, 255))
    return c.image()


def icon_shield():
    c = Canvas(32, 32)
    c.ellipse(16, 16, 12.5, 12.5, "gold", 1)
    c.ellipse(16, 16, 9.6, 9.6, "arm", 2)
    c.ellipse(16, 16, 3, 3, "gold", 3, bias=.25)
    S = (196, 226, 246)
    for x, y in [(16, 9), (16, 23), (9, 16), (23, 16)]:
        c.dot(x, y, S)
    c.dot(11, 10, R["arm"][3]); c.dot(12, 9, R["arm"][3])
    return c.image()
