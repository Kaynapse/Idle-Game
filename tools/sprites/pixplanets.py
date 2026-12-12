"""Map art: the Earth and Mars surfaces (planet view), the small planets (Solar System view), world card icons, the sun and the starfield.
Same rules as every sprite: 1 art pixel = 1 CSS pixel, lit from the top-left (pixkit's LX, LY), tone ramps dark to light.
Planet edges: a pixel-perfect disc; a 1-px selective outline that is dark on the shadow side and becomes a rim light on the lit limb;
the outer few pixels a shade darker (limb darkening); dither only where day turns to night and at cloud edges; soft atmospheres outside
the disc. Everything is seeded, so a rebuild gives the same pixels. build.py calls build()."""
import math, random
from PIL import Image
from pixkit import R as KIT, LX, LY

# 3D light: pixkit's top-left direction, tilted toward the viewer
_L = (LX * .6, LY * .6, .74)
_n = math.sqrt(sum(c * c for c in _L))
LIGHT = tuple(c / _n for c in _L)
_l2 = math.hypot(LX, LY)
L2 = (LX / _l2, LY / _l2)
NIGHT = (8, 12, 30)
BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]

# ---- ramps, dark to light (pixkit's stone and gold, each with one lighter tone) ----
OCEAN = [(8, 26, 66), (14, 42, 98), (22, 62, 132), (34, 90, 166), (70, 140, 204)]
GREEN = [(28, 58, 36), (40, 84, 44), (60, 114, 52), (92, 146, 66), (136, 180, 96)]
SAVANNA = [(70, 62, 34), (102, 90, 46), (138, 122, 62), (172, 154, 86), (204, 188, 124)]
FOREST = [(10, 32, 26), (16, 48, 34), (24, 66, 42), (38, 88, 52), (62, 114, 66)]
SAND = [(116, 82, 46), (160, 118, 66), (200, 158, 94), (226, 192, 128), (244, 222, 168)]
TUNDRA = [(96, 118, 150), (140, 164, 194), (184, 206, 228), (218, 232, 246), (244, 250, 255)]
ICE = [(150, 170, 196), (196, 212, 232), (226, 236, 248), (244, 248, 255), (255, 255, 255)]
CLOUD = [(120, 138, 168), (176, 192, 214), (220, 230, 242), (244, 248, 252), (255, 255, 255)]
GREY = [(70, 72, 84), (98, 100, 112), (130, 132, 142), (164, 166, 174), (198, 200, 206)]
STONE = KIT["stone"] + [(206, 210, 220)]
GOLD = KIT["gold"] + [(250, 232, 170)]
RUST = [(84, 34, 24), (122, 50, 30), (160, 74, 42), (194, 106, 62), (222, 146, 98)]
MDARK = [(62, 30, 26), (90, 44, 34), (118, 60, 42), (148, 82, 56), (178, 110, 78)]
DUNE = [(110, 48, 28), (150, 70, 36), (188, 100, 52), (214, 132, 74), (236, 168, 110)]
CAP = [(170, 150, 150), (206, 192, 190), (232, 224, 222), (248, 244, 242), (255, 255, 255)]
OLY = [(104, 48, 34), (144, 70, 44), (180, 98, 60), (208, 130, 84), (230, 164, 118)]
PHOB = [(52, 46, 44), (76, 68, 62), (102, 92, 82), (130, 118, 104), (160, 148, 132)]
CERES = [(56, 56, 60), (80, 80, 86), (106, 106, 112), (134, 134, 140), (164, 164, 170)]
JUP_A = [(120, 100, 80), (170, 148, 118), (212, 190, 156), (234, 216, 186), (248, 238, 216)]
JUP_B = [(90, 58, 40), (130, 88, 60), (168, 120, 84), (198, 152, 110), (222, 186, 146)]
GRS = [(110, 40, 30), (150, 60, 40), (190, 88, 58), (214, 120, 84), (232, 156, 120)]
SAT_A = [(130, 110, 70), (178, 154, 104), (214, 192, 136), (234, 216, 166), (248, 236, 196)]
SAT_B = [(110, 92, 58), (150, 126, 82), (188, 162, 110), (212, 190, 138), (232, 214, 170)]
RING = [(96, 84, 62), (140, 124, 92), (186, 168, 128), (216, 200, 160), (240, 228, 196)]
URA = [(70, 120, 130), (104, 160, 170), (146, 198, 204), (182, 224, 226), (214, 242, 242)]
NEP = [(18, 36, 96), (28, 58, 140), (44, 88, 184), (72, 124, 214), (118, 168, 236)]
NEP_DARK = [(10, 20, 60), (14, 30, 82), (20, 44, 110), (30, 60, 140), (50, 84, 170)]
PLUTO = [(92, 72, 58), (132, 108, 86), (172, 148, 120), (204, 184, 156), (228, 214, 190)]
PLUTO_DARK = [(56, 32, 28), (80, 46, 36), (106, 64, 46), (132, 84, 60), (158, 108, 80)]
HEART = [(170, 166, 160), (206, 202, 196), (232, 230, 226), (246, 245, 242), (255, 255, 255)]
LIGHTS = [(255, 200, 112), (240, 150, 70)]  # warm city lights on the night side

# Chapter node positions in each surface sprite's pixels; js/config.js MAP holds the same numbers (a test compares them)
EARTH_NODES = [(96, 92), (240, 54), (278, 190), (118, 244), (214, 340)]
MARS_NODES = [(70, 250), (170, 262), (120, 118), (226, 160), (320, 36)]


def mix(a, b, t):
    return tuple(round(x + (y - x) * t) for x, y in zip(a, b))


def dith(x, y):
    return (BAYER[y & 3][x & 3] + .5) / 16


def hsh(x, y, s=0):
    h = (x * 374761393 + y * 668265263 + s * 2147483647) & 0xffffffff
    h = ((h ^ (h >> 13)) * 1274126177) & 0xffffffff
    return ((h ^ (h >> 16)) & 0xffff) / 65535


class Noise:
    """Seeded value noise on a wrapping grid; fbm() adds octaves."""

    def __init__(self, seed, n=64):
        rng = random.Random(seed)
        self.n, self.g = n, [rng.random() for _ in range(n * n)]

    def v(self, x, y):
        n, g = self.n, self.g
        xi, yi = math.floor(x), math.floor(y)
        fx, fy = x - xi, y - yi
        fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
        x0, y0 = xi % n, yi % n
        x1, y1 = (x0 + 1) % n, (y0 + 1) % n
        a, b, c, d = g[y0 * n + x0], g[y0 * n + x1], g[y1 * n + x0], g[y1 * n + x1]
        return a + (b - a) * fx + (c - a + (a - b - c + d) * fx) * fy

    def fbm(self, x, y, o=4):
        # v() inlined (the hot loop of the map art): the same arithmetic in the same order, so the pictures stay byte for byte the same
        n, g, floor = self.n, self.g, math.floor
        s, amp, tot = 0, .5, 0
        for _ in range(o):
            xi, yi = floor(x), floor(y)
            fx, fy = x - xi, y - yi
            fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
            x0, y0 = xi % n, yi % n
            x1, y1 = (x0 + 1) % n, (y0 + 1) % n
            r0, r1 = y0 * n, y1 * n
            a, b, c, d = g[r0 + x0], g[r0 + x1], g[r1 + x0], g[r1 + x1]
            s += amp * (a + (b - a) * fx + (c - a + (a - b - c + d) * fx) * fy)
            tot += amp
            x, y, amp = x * 2.03 + 17.1, y * 2.03 + 9.7, amp * .5
        return s / tot


def disc(d):
    """The pixels of a pixel-perfect disc of diameter d (symmetric in both axes, one clean step per row)."""
    r = d / 2
    return {(x, y) for y in range(d) for x in range(d) if (x + .5 - r) ** 2 + (y + .5 - r) ** 2 <= r * r}


def sphere(img, ox, oy, d, mat, halo=None, limb=None, rim=None):
    """Draws a lit sphere of diameter d with its top-left at (ox, oy). mat(X, Y, nx, ny, nz) gives (ramp, tone, night light or None)
    for image pixel X, Y with surface normal n. halo = (rgb, width, alpha): a soft atmosphere outside the disc."""
    px, r = img.load(), d / 2
    inside = disc(d)
    limb = min(3.5, r * .22) if limb is None else limb
    for x, y in inside:
        X, Y = ox + x, oy + y
        dx, dy = x + .5 - r, y + .5 - r
        nx, ny = dx / r, dy / r
        nz = math.sqrt(max(0., 1 - nx * nx - ny * ny))
        ramp, tone, glow = mat(X, Y, nx, ny, nz)
        lam = nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]
        night = lam < -.01
        if -.04 < lam < .02:  # the terminator: a narrow dithered band between day and night
            night = dith(X, Y) >= (lam + .04) / .06
        top = len(ramp) - 1
        if night:
            c = glow or mix(ramp[max(0, min(top, tone - 1))], NIGHT, .72)
        else:
            off = 1 if lam > .75 else 0 if lam > .42 else -1 if lam > .18 else -2
            if r - math.hypot(dx, dy) < limb:
                off -= 1
            c = ramp[max(0, min(top, tone + off))]
        edge = any((x + a, y + b) not in inside for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)))
        if edge:  # selective outline: rim light on the lit limb, dark on the shadow side, plain in between
            f = (nx * L2[0] + ny * L2[1]) / max(1e-6, math.hypot(nx, ny))
            if f > .3 and not night:
                c = rim or mix(ramp[top], (255, 255, 255), .45)
            elif f < -.15 or night:
                c = mix(c, (0, 0, 0), .45)
        px[X, Y] = c + (255,)
    if halo:
        rgb, w, a0 = halo
        for y in range(-w - 1, d + w + 1):
            for x in range(-w - 1, d + w + 1):
                if (x, y) in inside:
                    continue
                dx, dy = x + .5 - r, y + .5 - r
                q = math.hypot(dx, dy) - r
                if not 0 < q <= w:
                    continue
                f = (dx * L2[0] + dy * L2[1]) / max(1e-6, math.hypot(dx, dy))
                s = (1 - (q - .5) / w) * (.35 + .65 * (f + 1) / 2)
                X, Y = ox + x, oy + y
                if s > 0 and dith(X, Y) < .2 + s and 0 <= X < img.width and 0 <= Y < img.height and px[X, Y][3] == 0:
                    px[X, Y] = rgb + (max(24, min(255, round(a0 * s))),)


def surf(cx, cy, r, nx, ny, nz):
    """Surface coordinates in pixels (longitude, latitude × radius), so noise wraps around the globe instead of lying flat on it."""
    return math.atan2(nx, nz) * r, math.asin(max(-1., min(1., -ny))) * r


# ---------------- Earth ----------------
def earth_surface():
    img = Image.new("RGBA", (356, 356), (0, 0, 0, 0))
    D, O = 350, 3
    cx = cy = r = D / 2
    cont, warp, fine, cloud, ice = Noise(11), Noise(12), Noise(13), Noise(14), Noise(15)
    nodes = EARTH_NODES
    kinds = ["city", "forest", "desert", "tundra", "launch"]
    pads = [(214 - 32, 340 - 6), (214 + 30, 340 - 8), (214 + 2, 340 - 31), (214 - 22, 340 - 26)]

    def region(X, Y, U, V):
        """(distance to the nearest chapter's area edge, chapter): < 0 inside. Two scales of warp give ragged, natural region edges."""
        wx = X + 60 * (warp.fbm(U / 70, V / 70, 2) - .5) + 22 * (warp.fbm(U / 14 + 7, V / 14, 2) - .5)
        wy = Y + 60 * (warp.fbm(U / 70 + 31, V / 70 + 47, 2) - .5) + 22 * (warp.fbm(U / 14 + 61, V / 14 + 5, 2) - .5)
        return min((math.hypot(wx - x, wy - y), i) for i, (x, y) in enumerate(nodes))

    def mat(X, Y, nx, ny, nz):
        U, V = surf(cx, cy, r, nx, ny, nz)
        lat = V / r
        near = min(math.hypot(X - x, Y - y) for x, y in nodes)
        dk, k = region(X, Y, U, V)
        # clouds: long bands along the latitude lines; kept off each chapter node
        cl = cloud.fbm(U / 90, V / 26, 3) + .1 * math.sin(V / 16)
        cl -= max(0., (66 - near) / 66) * .6
        if cl > .64 or (cl > .61 and dith(X, Y) < (cl - .61) / .03):
            return CLOUD, 3 if cl > .68 else 2, None
        land = cont.fbm(U / 78, V / 78, 4) + .55 * math.exp(-(dk / 62) ** 2)
        if abs(lat) > 1.18 - .3 * ice.fbm(U / 26, V / 26, 3) and near > 70:
            return ICE, 3 if fine.fbm(U / 9, V / 9, 2) > .45 else 2, None
        if land < .66:  # ocean: deep, mid, lighter coast
            return OCEAN, 3 if land > .628 else 2 if land > .54 else 1, None
        f = fine.fbm(U / 7, V / 7, 2)
        kind = kinds[k] if dk < 58 else None
        if kind == "city":  # green land with grey blocks, densest at the centre, roads between them
            dens = max(0., min(.92, 1.3 - dk / 46))
            cell = hsh(X // 4, Y // 4, 1)
            if X % 4 and Y % 4 and cell < dens:  # 3x3 blocks, lit on their top-left edge, 1-px streets between
                lit = X % 4 == 1 or Y % 4 == 1
                return GREY, 3 if lit else 2, LIGHTS[0] if cell < dens * .5 else LIGHTS[1]
            return GREEN, 2 if f > .45 else 1, None
        if kind == "forest":
            return FOREST, 3 if f > .62 else 2 if f > .38 else 1, None
        if kind == "desert":
            dune = math.sin((U * .8 + V * .45) / 2.6 + 6 * fine.fbm(U / 30, V / 30, 2))
            return SAND, 1 if f < .28 else 3 if dune > .55 else 2, None
        if kind == "tundra":
            return TUNDRA, 1 if f < .26 else 2 if f < .45 else 3, None
        if kind == "launch":
            for px_, py_ in pads:
                m = max(abs(X - px_), abs(Y - py_))
                if m <= 2:
                    return GOLD, 3, GOLD[4]
                if m == 3:
                    return STONE, 4, None
            return STONE, 1 if f < .34 else 2, None
        # land with no chapter: temperate green and dry savanna; towns light up at night
        light = LIGHTS[1] if hsh(X, Y, 2) < .035 else None
        if abs(lat) > .95:
            return TUNDRA, 2, None
        g = warp.fbm(U / 30 + 90, V / 30, 3)
        return (SAVANNA if g > .55 else GREEN), 2 if f > .5 else 1, light

    sphere(img, O, O, D, mat, halo=((120, 190, 255), 3, 170), limb=3.5, rim=(176, 224, 255))
    return img


# ---------------- Mars ----------------
def mars_surface():
    img = Image.new("RGBA", (356, 356), (0, 0, 0, 0))
    D, OX, OY = 276, 8, 74
    r = D / 2
    cx, cy = OX + r, OY + r
    alb, warp, fine, crat = Noise(21), Noise(22), Noise(23), random.Random(24)
    dunes, canyon, polar, olympus, phobos = MARS_NODES
    craters = [(crat.uniform(OX + 20, OX + D - 20), crat.uniform(OY + 120, OY + D - 20), crat.uniform(3, 9)) for _ in range(26)]
    craters = [c for c in craters if min(math.hypot(c[0] - x, c[1] - y) for x, y in MARS_NODES[:4]) > c[2] + 30]

    def crater(X, Y, cs):
        for x, y, rad in cs:
            dx, dy = X + .5 - x, Y + .5 - y
            d = math.hypot(dx, dy)
            if d < rad + 1:
                if d > rad - .5:
                    return 3 if (dx * L2[0] + dy * L2[1]) < 0 else 1  # rim: lit on the far side, shadowed on the near side
                f = (dx * L2[0] + dy * L2[1]) / max(1e-6, d)
                return 0 if f > .35 else 3 if f < -.45 else 1  # inner wall facing the light is lit
        return None

    def warped(X, Y, U, V, node, k=40):
        wx = X + k * (warp.fbm(U / 40, V / 40, 3) - .5)
        wy = Y + k * (warp.fbm(U / 40 + 31, V / 40 + 47, 3) - .5)
        return math.hypot(wx - node[0], wy - node[1])

    def mat(X, Y, nx, ny, nz):
        U, V = surf(cx, cy, r, nx, ny, nz)
        f = fine.fbm(U / 6, V / 6, 2)
        # Olympus Mons: a broad shield volcano with a cliff (scarp) around it and a caldera on top
        ro = math.hypot(X + .5 - olympus[0], Y + .5 - olympus[1])
        R = 42 + 7 * (warp.fbm(math.atan2(Y - olympus[1], X - olympus[0]) * 2 + 9, 3, 3) - .5)  # a slightly lumpy outline
        if ro < R:
            gx, gy = (X + .5 - olympus[0]) / max(ro, 1e-6), (Y + .5 - olympus[1]) / max(ro, 1e-6)
            toward = gx * L2[0] + gy * L2[1]  # > 0 on the side facing the light (top-left)
            if ro > R - 3:  # the scarp: an outward-facing cliff, lit on the top-left, dark on the bottom-right
                return OLY, 4 if toward > .25 else 0 if toward < -.25 else 2, None
            if ro < 5:
                return OLY, 0, None
            if ro < 8:
                return OLY, 3 if toward < 0 else 1, None  # caldera: its far inner wall faces the light
            # a shallow dome: slope grows toward the edge; light it with its own normal so the shading bands curve like a real hill
            s = 1.2 * (ro / R) ** 1.4
            ln = math.sqrt(s * s + 1)
            d = (gx * s * LIGHT[0] + gy * s * LIGHT[1] + LIGHT[2]) / ln - LIGHT[2]  # brighter or darker than flat ground
            t = 3 if d > .1 else 1 if d < -.18 else 2
            a = math.atan2(Y + .5 - olympus[1], X + .5 - olympus[0])
            if ro > 13 and math.sin(a * 17 + 5 * warp.fbm(ro / 9, a * 3, 2)) > .72:
                t -= 1  # lava flows running down the flanks
            elif f < .3:
                t -= 1
            return OLY, max(0, t), None
        if ro < R + 12 and f < .45:
            return MDARK, 1, None
        # Valles Marineris: a long canyon scar across the node, north wall in shadow, south wall lit
        if 92 <= X <= 252:
            yc = canyon[1] + 8 * math.sin((X - canyon[0]) / 22) - .12 * (X - canyon[0]) + 3 * (warp.fbm(X / 12, 5, 2) - .5)
            w = 9 * (1 - ((X - 172) / 82) ** 2) + 1.4 * (fine.fbm(X / 5, 3, 2) - .5)
            t = Y + .5 - yc
            if w > .8 and abs(t) < w:
                if t < -w + 1.6:
                    return MDARK, 0, None
                if t > w - 1.8:
                    return RUST, 4, None
                return MDARK, 1 if f < .5 else 2, None
            if w > .8 and w <= t < w + 2:
                return RUST, 3, None
        for bx in (128, 160, 208, 234):  # side canyons
            yc = canyon[1] + 8 * math.sin((bx - canyon[0]) / 22) - .12 * (bx - canyon[0])
            if abs(X + .5 - (bx + (Y - yc) * .35)) < 1.1 and 4 < abs(Y - yc) < 15 and (Y - yc) * (1 if bx % 3 else -1) > 0:
                return MDARK, 1, None
        # north polar cap, spreading down to the chapter node, with dark spiral troughs
        dp = warped(X, Y, U, V, polar, 44)
        if dp < 56 or (V / r > 1.1 - .25 * alb.fbm(U / 20, V / 20, 3)):
            a = math.atan2(Y - polar[1], X - polar[0])
            trough = math.sin(a * 3 + dp / 7) > .78 and dp > 24
            return CAP, 1 if trough else 3 if f > .55 else 2, None
        # red dunes: ripple fields
        dd = warped(X, Y, U, V, dunes, 44)
        if dd < 60:
            s = math.sin((X * .55 - Y * .35) / 1.7 + 5 * f)
            return DUNE, 3 if s > .5 else 1 if s < -.7 else 2, None
        c = crater(X, Y, craters)
        if c is not None:
            return RUST, c, None
        if alb.fbm(U / 70, V / 70, 4) > .6:
            return MDARK, 2 if f > .5 else 1, None
        return RUST, 3 if f > .66 else 2 if f > .3 else 1, None

    sphere(img, OX, OY, D, mat, halo=((240, 176, 128), 1, 120), limb=3.5)

    # Phobos: a small airless moon, cratered and grooved, with Stickney near its edge
    PD, POX, POY = 64, phobos[0] - 32, phobos[1] - 32
    pf, pc = Noise(25), random.Random(26)
    pcr = [(phobos[0] - 24, phobos[1] + 10, 8)] + [(phobos[0] + pc.uniform(-26, 26), phobos[1] + pc.uniform(-26, 26), pc.uniform(1.5, 3.5)) for _ in range(9)]

    def pmat(X, Y, nx, ny, nz):
        c = crater(X, Y, pcr)
        if c is not None:
            return PHOB, c, None
        if abs(((X - POX) * .5 + (Y - POY)) % 9 - 4) < .6 and pf.fbm(X / 6, Y / 6, 2) > .45:
            return PHOB, 1, None
        return PHOB, 3 if pf.fbm(X / 5, Y / 5, 2) > .62 else 2, None

    sphere(img, POX, POY, PD, pmat, limb=2.5)
    return img


# ---------------- small planets, card icons ----------------
def small(kind, d, box=None):
    """A world for the Solar System view or a card icon: disc of diameter d centred in a box (w, h)."""
    w, h = box or (d + 2, d + 2)
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    ox, oy = (w - d) // 2, (h - d) // 2
    nz_ = Noise(31)
    halo = None

    def latlon(nx, ny, nz):
        return math.asin(max(-1., min(1., -ny))), math.atan2(nx, nz)

    if kind == "earth":
        halo = ((120, 190, 255), 1, 150)

        def m(X, Y, nx, ny, nz):
            la, lo = latlon(nx, ny, nz)
            if abs(la) > 1.1:
                return ICE, 3, None
            if nz_.fbm(lo * 3 + 40, la * 5, 3) > .64:
                return CLOUD, 3, None
            return (GREEN, 2, None) if nz_.fbm(lo * 2.2, la * 2.2, 3) > .55 else (OCEAN, 2, None)
    elif kind == "mars":
        halo = ((240, 176, 128), 1, 110)

        def m(X, Y, nx, ny, nz):
            la, lo = latlon(nx, ny, nz)
            if la > 1.05:
                return CAP, 3, None
            if abs(la + .1 - .15 * math.sin(lo * 3)) < .14:
                return MDARK, 2, None
            return RUST, 2, None
    elif kind == "belt":
        def m(X, Y, nx, ny, nz):
            if math.hypot(nx + .1, ny + .2) < .2:
                return ICE, 4, None  # Occator's bright salt
            return CERES, 2 if nz_.fbm(nx * 4, ny * 4, 2) > .4 else 1, None
    elif kind == "jupiter":
        halo = ((240, 220, 190), 1, 50)

        def m(X, Y, nx, ny, nz):
            la, lo = latlon(nx, ny, nz)
            if ((lo - .35) / .3) ** 2 + ((la + .38) / .16) ** 2 < 1:
                return GRS, 2, None  # the Great Red Spot
            b = math.sin(la * 9 + .3 * math.sin(lo * 4))
            return (JUP_B, 2, None) if b > .35 else (JUP_A, 2 if b > -.5 else 3, None)
    elif kind == "saturn":
        halo = ((240, 220, 170), 1, 45)

        def m(X, Y, nx, ny, nz):
            la, _ = latlon(nx, ny, nz)
            return (SAT_B, 2, None) if math.sin(la * 7) > .5 else (SAT_A, 2, None)
    elif kind == "uranus":
        halo = ((170, 236, 236), 1, 50)

        def m(X, Y, nx, ny, nz):
            la, _ = latlon(nx, ny, nz)
            return URA, 3 if la > .9 else 2, None
    elif kind == "neptune":
        halo = ((120, 170, 240), 1, 50)

        def m(X, Y, nx, ny, nz):
            la, lo = latlon(nx, ny, nz)
            if ((lo + .25) / .36) ** 2 + ((la + .32) / .2) ** 2 < 1:
                return NEP_DARK, 1, None  # the Great Dark Spot
            if abs(la + .02) < .06 and -.1 < lo < .5:
                return CLOUD, 3, None
            return NEP, 2 if math.sin(la * 6) > -.4 else 1, None
    elif kind == "pluto":
        def m(X, Y, nx, ny, nz):
            hx, hy = (nx - .18) / .42, (ny - .12) / .42  # the heart: two lobes and a point
            if (hx + .3) ** 2 + (hy + .1) ** 2 < .22 or (hx - .3) ** 2 + (hy + .1) ** 2 < .22 or (abs(hx) < .45 - (hy - .15) * .9 and .15 < hy < .65):
                return HEART, 3, None
            if nx < -.25 and ny > -.35:
                return PLUTO_DARK, 2, None
            return PLUTO, 2, None
    else:
        raise ValueError(kind)

    if kind == "saturn":
        ring = saturn_ring(img, ox + d / 2, oy + d / 2, w / 2 - .5, d)
        ring(back=True)
        sphere(img, ox, oy, d, m, halo=None, rim=None)
        ring(back=False)
    else:
        sphere(img, ox, oy, d, m, halo=halo)
    return img


def saturn_ring(img, cx, cy, rx, d):
    """The ring around Saturn, tilted, with the Cassini gap; back half drawn behind the planet, front half over it."""
    px = img.load()
    ry, inner, gap = rx * .3, d / 2 + 2.5, (rx * .78, rx * .84)

    def draw(back):
        for y in range(img.height):
            for x in range(img.width):
                dx, dy = x + .5 - cx, (y + .5 - cy) / .3
                q = math.hypot(dx, dy)
                if not inner <= q <= rx or gap[0] <= q <= gap[1] or (dy < 0) != back:
                    continue
                if back and math.hypot(x + .5 - cx, y + .5 - cy) < d / 2:
                    continue  # hidden behind the planet
                t = 3 if dx < -rx * .3 else 2 if dx < rx * .35 else 1
                if q > rx - 1:
                    t -= 1
                px[x, y] = RING[max(0, t)] + (255,)
    return draw


# ---------------- sun, stars ----------------
def sun():
    S, D = 72, 40
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    px, r, c = img.load(), D / 2, S / 2
    inside = disc(D)
    n = Noise(41)
    for y in range(S):
        for x in range(S):
            dx, dy = x + .5 - c, y + .5 - c
            q = math.hypot(dx, dy)
            if (x - (c - r), y - (c - r)) in inside:
                t = q / r - .15 * max(0., -(dx * L2[0] + dy * L2[1]) / r)
                px[x, y] = ((255, 252, 226) if t < .45 else (255, 236, 150) if t < .7 else (255, 204, 90) if t < .88 else (250, 160, 60)) + (255,)
                continue
            t = (q - r) / (c - r)
            if t <= 0 or t >= 1:
                continue
            a = math.atan2(dy, dx)
            s = (1 - t) ** 1.7 * (.7 + .3 * math.sin(a * 8 + 3 * n.fbm(a * 3, 2, 2)))
            if t < .1:
                px[x, y] = (255, 196, 96, 210)
            elif dith(x, y) < s * 1.15:
                px[x, y] = ((255, 186, 80) if t < .35 else (240, 128, 52)) + (255 if t < .35 else 190,)
    return img


def stars(w=390, h=844):
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    px, rng = img.load(), random.Random(51)
    tones = [(64, 74, 104), (104, 118, 156), (166, 180, 212), (236, 242, 255)]
    for _ in range(300):
        x, y = rng.randrange(w), rng.randrange(h)
        t = rng.choices(range(4), weights=[50, 28, 15, 7])[0]
        c = tones[t]
        if rng.random() < .2:
            c = mix(c, (255, 222, 180) if rng.random() < .5 else (180, 210, 255), .3)
        px[x, y] = c + (255,)
    for _ in range(7):  # a few bright ones with small crosses, kept clear of the edges so the tile repeats cleanly
        x, y = rng.randrange(4, w - 4), rng.randrange(4, h - 4)
        px[x, y] = (255, 255, 255, 255)
        arm = 2 if rng.random() < .4 else 1
        for k in range(1, arm + 1):
            for ax, ay in ((k, 0), (-k, 0), (0, k), (0, -k)):
                px[x + ax, y + ay] = (tones[2] if k == 1 else tones[1]) + (255,)
    return img


SMALL = {"earth": 18, "mars": 14, "belt": 10, "jupiter": 30, "saturn": 24, "uranus": 20, "neptune": 20, "pluto": 10}
HALO = {"earth", "mars", "jupiter", "saturn", "uranus", "neptune"}


def build():
    """→ {name: image}: the map sprites, keyed as in sprites.json."""
    out = {"earth_surface": earth_surface(), "mars_surface": mars_surface(), "sun": sun(), "stars": stars()}
    for k, d in SMALL.items():
        # the size is the whole sprite; a world with an atmosphere gives 1 px each side to it
        out["planet_" + k] = small(k, 24, (54, 30)) if k == "saturn" else small(k, d - 2 if k in HALO else d, (d, d))
        out["icon_" + k] = small(k, 16, (30, 30)) if k == "saturn" else small(k, 28 if k in HALO else 30, (30, 30))
    return out
