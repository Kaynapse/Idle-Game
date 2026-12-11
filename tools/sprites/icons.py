"""App icons from Leo's idle frame: python tools/sprites/icons.py  (writes assets/icons/).

A 48x48 pixel-art icon (Leo's head on a dark space tile with a few stars), scaled up by whole numbers only.
Sizes: 192, 512 (also used as maskable: the head sits inside the 80% safe circle), apple-touch 180, favicon 32.
"""
import os
from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), "..", "..")
OUT = os.path.join(ROOT, "assets", "icons")
BG, MID, IN = (11, 20, 36, 255), (13, 25, 44, 255), (16, 30, 52, 255)


def head():
    src = Image.open(os.path.join(ROOT, "assets", "sprites", "leo_greatsword.png")).crop((0, 0, 96, 72))
    hd = src.crop((25, 8, 59, 39)).copy()  # mane + face, stop at the chin
    px = hd.load()
    w, h = hd.size
    for y in range(h - 6, h):  # drop armour pixels (blue/gold) that peek in under the chin
        for x in range(w):
            r, g, b, a = px[x, y]
            if a and (b > r or (r > 200 and g > 170 and b < 90)):
                px[x, y] = (0, 0, 0, 0)
    return hd.crop(hd.getbbox())


def tile(hd):
    c = Image.new("RGBA", (48, 48), BG)
    px = c.load()
    for y in range(48):
        for x in range(48):
            d = max(abs(x - 23.5), abs(y - 23.5))
            px[x, y] = IN if d < 14 else MID if d < 19 else BG
    for x, y, col in ((7, 8, (230, 240, 255)), (42, 38, (230, 240, 255)), (5, 36, (111, 230, 255)),
                      (38, 16, (150, 170, 210)), (10, 22, (150, 170, 210))):
        px[x, y] = col + (255,)
    px[40, 6] = (111, 230, 255, 255)  # one bright four-point star
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        px[40 + dx, 6 + dy] = (60, 140, 170, 255)
    w, h = hd.size
    c.alpha_composite(hd, ((48 - w) // 2, (48 - h) // 2 + 1))
    return c


def padded(icon, size, scale):
    out = Image.new("RGBA", (size, size), BG)
    s = 48 * scale
    out.paste(icon.resize((s, s), Image.NEAREST), ((size - s) // 2, (size - s) // 2))
    return out


def main():
    os.makedirs(OUT, exist_ok=True)
    hd = head()
    icon = tile(hd)
    icon.resize((192, 192), Image.NEAREST).save(os.path.join(OUT, "icon-192.png"))
    big = padded(icon, 512, 10)
    big.save(os.path.join(OUT, "icon-512.png"))
    big.save(os.path.join(OUT, "icon-maskable-512.png"))
    padded(icon, 180, 3).convert("RGB").save(os.path.join(OUT, "apple-touch-icon.png"))
    fav = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
    small = hd if hd.size[0] <= 32 and hd.size[1] <= 32 else hd.crop((1, 0, 33, 32))
    fav.alpha_composite(small, ((32 - small.size[0]) // 2, (32 - small.size[1]) // 2))
    fav.save(os.path.join(OUT, "favicon-32.png"))
    print("icons written to", os.path.normpath(OUT))


if __name__ == "__main__":
    main()
