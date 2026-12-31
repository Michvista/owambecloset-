"""Shapes: how each kind of thing hangs, folds and gathers."""
import numpy as np
from PIL import Image, ImageDraw
from cloth import H, W, Stage, rgb, spline

CX = W / 2
NS, NV = 2700, 2000


def folds(s, v, count, seed, drift=.5):
    """Soft pleats across s that wander a little on their way down. Between -1 and 1."""
    rng = np.random.default_rng(seed)
    p = rng.uniform(0, 6.28, 6)
    warp = s + .09 * np.sin(s * 5 + p[0]) + .05 * np.sin(s * 11 + p[1]) + .035 * drift * np.sin(v * 4 + s * 3 + p[2])
    a = np.sin(warp * count * np.pi + p[3])
    b = np.sin(warp * count * 1.63 * np.pi + p[4] + v * 1.2 * drift)
    sharp = np.sign(a) * np.abs(a) ** .8
    return .72 * sharp + .28 * b


def sheet(stage, weave, c, t, half, top, bottom, centre=((0, 0), (1, 0)), depth=60, z0=0, fold=(6, 4, 40), seed=1,
          bump=1.0, inside=1.0, hem=16, gather=None, ns=NS, nv=NV, cut=None, sway=0):
    """A tube of cloth seen from the front. half gives its half width down the length."""
    s = np.linspace(-1, 1, ns)[None, :]; v = np.linspace(0, 1, nv)[:, None]
    ang = np.sin(s * np.pi / 2 * .97) / np.sin(np.pi / 2 * .97)          # crowd columns at the sides, as on a tube
    w = spline(half)(v); mid = CX + spline(centre)(v)
    count, a0, a1 = fold
    amp = a0 + (a1 - a0) * v ** 1.25
    f = folds(ang, v, count, seed)
    if gather:                                                           # small gathers that die away from a seam
        at, n, strength, reach = gather
        f2 = folds(ang, v, n, seed + 7, .2) * np.exp(-((v - at) / reach) ** 2) * strength
    else: f2 = 0
    side = np.sqrt(np.clip(1 - ang ** 2, 0, 1))
    z = z0 + depth * side + (amp * f + f2) * (.35 + .65 * side)
    x = mid + w * ang + amp * .30 * np.cos(ang * count * np.pi + seed) * side + sway * np.sin(v * 5) * v
    yt, yb = top(ang), bottom(ang)
    y = yt + (yb - yt) * v + hem * f * v ** 7 + hem * 1.3 * side * v ** 7
    keep = None if cut is None else cut(ang, v, x, y)
    stage.cloth(x, y, z, weave, c, t, bump, inside=inside, keep=keep if keep is None else np.broadcast_to(keep, x.shape))


def neck(y, scoop, wide, slope, sharp=2.2):
    """Top edge of a bodice: shoulders that slope and a neckline that dips."""
    return lambda s: y + slope * np.abs(s) ** 1.4 + scoop * np.exp(-(np.abs(s) / wide) ** sharp * 2)


def flat(y, curve=0):
    return lambda s: y + curve * (1 - s ** 2)


def sleeve(stage, weave, c, t, side, start, end, w0, w1, y0, y1, seed, z0=10, fold=(3, 4, 14), puff=None, depth=38):
    half = [(0, w0), (.5, (w0 + w1) / 2 + (puff or 0)), (1, w1)]
    sheet(stage, weave, c, t, half, lambda s: y0 + 26 * np.abs(s) + side * s * -20, lambda s: y1 + 8 * (1 - s ** 2),
          centre=[(0, side * start), (.45, side * (start + (end - start) * .62)), (1, side * end)], depth=depth, z0=z0, fold=fold, seed=seed, ns=1000, nv=1400, hem=6)


def polygon(points, blur=False):
    im = Image.new("L", (W * 2, H * 2)); ImageDraw.Draw(im).polygon([(x * 2, y * 2) for x, y in points], fill=255)
    return np.array(im.resize((W, H), Image.LANCZOS)) > 127


def smooth(points, n=40, closed=True):
    p = np.array(points, float); out = []
    k = len(p)
    for i in range(k if closed else k - 1):
        a, b, c, d = (p[(i + j) % k] if closed else p[np.clip(i + j, 0, k - 1)] for j in (-1, 0, 1, 2))
        for q in np.linspace(0, 1, n, endpoint=False):
            out.append(.5 * (2 * b + (c - a) * q + (2 * a - 5 * b + 4 * c - d) * q ** 2 + (3 * b - a - 3 * c + d) * q ** 3))
    return [tuple(q) for q in out]


def hanger(stage, drop=0, wide=255):
    y = 196 + drop
    arm = [(CX - wide, y + 88), (CX - wide + 14, y + 66), (CX - 60, y + 6), (CX, y - 12), (CX + 60, y + 6), (CX + wide - 14, y + 66), (CX + wide, y + 88),
           (CX + wide - 12, y + 100), (CX + 60, y + 38), (CX, y + 24), (CX - 60, y + 38), (CX - wide + 12, y + 100)]
    stage.solid(polygon(smooth(arm)), -46, 20, "wood", rgb("#8a5a33"), rgb("#8a5a33"), 13)
    hook = smooth([(CX, y - 4), (CX, y - 60), (CX + 6, y - 78), (CX + 30, y - 100), (CX + 24, y - 138), (CX - 8, y - 146), (CX - 32, y - 122)], closed=False)
    im = Image.new("L", (W * 2, H * 2)); d = ImageDraw.Draw(im)
    d.line([(a * 2, b * 2) for a, b in hook], fill=255, width=17, joint="curve")
    for a, b in (hook[0], hook[-1]): d.ellipse([a * 2 - 8, b * 2 - 8, a * 2 + 8, b * 2 + 8], fill=255)
    stage.solid(np.array(im.resize((W, H), Image.LANCZOS)) > 127, -40, 9, "metallic", rgb("#c9c4bb"), rgb("#ffffff"), 4)


def back(stage, weave, c, t, w, y, slope, wide):
    """The inside of the back neck, in shade."""
    sheet(stage, weave, c, t, [(0, w), (1, w * .9)], neck(y - 14, 26, wide, slope), flat(y + 220), depth=8, z0=-34, fold=(2, 1, 3), inside=.42, ns=700, nv=500, hem=0)


def strip(stage, weave, c, t, path, width, z, bump=1.0, puff=8):
    """A flat band along a path, such as a trim, a sash or a placket."""
    p = np.array(smooth(path, 60, closed=False)); d = np.gradient(p, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-9
    q = np.linspace(-1, 1, max(60, int(width * 3)))[None, :]
    m = np.interp(np.linspace(0, len(p) - 1, len(p) * 4), np.arange(len(p)), np.arange(len(p)))
    px, py = np.interp(m, np.arange(len(p)), p[:, 0])[:, None], np.interp(m, np.arange(len(p)), p[:, 1])[:, None]
    dx, dy = np.interp(m, np.arange(len(p)), d[:, 0])[:, None], np.interp(m, np.arange(len(p)), d[:, 1])[:, None]
    zz = z(px, py) if callable(z) else z
    stage.cloth(px - dy * q * width / 2, py + dx * q * width / 2, zz + puff * (1 - q ** 2) + 0 * px, weave, c, t, bump)


def stones(stage, path, r, colours, z, gap=2.15, metal=0.0):
    p = np.array(smooth(path, 80, closed=False)); far = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
    for i, at in enumerate(np.arange(0, far[-1], r * gap)):
        stage.bead(np.interp(at, far, p[:, 0]), np.interp(at, far, p[:, 1]), z, r, colours[i % len(colours)], metal=metal)


# --- Things that hang
def gown(stage, weave, c, t, cut="mermaid", sleeves=None, belt=None, seed=3):
    hanger(stage)
    back(stage, weave, c, t, 176, 232, 54, .5)
    if cut == "mermaid":
        half = [(0, 178), (.10, 168), (.25, 128), (.42, 172), (.62, 148), (.70, 158), (.86, 262), (1, 372)]; f = (7, 1.5, 58)
    elif cut == "column":
        half = [(0, 170), (.10, 162), (.25, 126), (.42, 166), (.75, 166), (1, 190)]; f = (5, 1.5, 30)
    else:
        half = [(0, 180), (.10, 170), (.27, 122), (.36, 158), (.62, 270), (1, 398)]; f = (8, 1.5, 62)
    scoop, wide = {"mermaid": (120, .52), "column": (70, .44), "aline": (96, .56)}[cut]
    sheet(stage, weave, c, t, half, neck(238, scoop, wide, 50, 3), flat(1470, 24), depth=88, fold=f, seed=seed, gather=(.27, 13, 5, .05) if cut == "aline" else None)
    if sleeves == "long":
        for side in (-1, 1): sleeve(stage, weave, c, t, side, 168, 268, 62, 40, 262, 900, seed + side, fold=(2, 3, 10))
    if sleeves == "cap":
        for side in (-1, 1): sleeve(stage, weave, c, t, side, 172, 262, 58, 92, 262, 560, seed + side, fold=(4, 3, 22))
    if belt is not None:
        strip(stage, "satin", belt, belt, [(CX - 126, 566), (CX, 584), (CX + 126, 566)], 40, 108, puff=16)


def wrap_gown(stage, weave, c, t, seed=5):
    hanger(stage); back(stage, weave, c, t, 180, 232, 54, .5)
    half = [(0, 184), (.12, 176), (.28, 130), (.40, 178), (.66, 236), (1, 330)]
    sheet(stage, weave, c, t, half, neck(240, 0, .5, 50), flat(1450, 20), depth=74, fold=(6, 2, 46), seed=seed + 2, cut=lambda s, v, x, y: s > -.62 + .9 * np.clip((.27 - v) / .27, 0, 1) - .3 * (v > .27))
    sheet(stage, weave, c, t, half, neck(240, 0, .5, 50), flat(1470, 20), depth=92, z0=10, fold=(7, 3, 54), seed=seed, gather=(.27, 12, 9, .10),
          cut=lambda s, v, x, y: np.where(v < .27, s < .72 - 1.15 * np.clip((.27 - v) / .27, 0, 1), s < .72 - .75 * np.clip((v - .4) / .6, 0, 1) ** 1.3))
    for side in (-1, 1): sleeve(stage, weave, c, t, side, 170, 292, 62, 110, 262, 640, seed + side, fold=(4, 4, 26))
    strip(stage, weave, c * .9, t, [(CX - 130, 574), (CX - 20, 592), (CX + 118, 562)], 44, 122, puff=18)
    strip(stage, weave, c, t, [(CX + 104, 566), (CX + 120, 700), (CX + 96, 860), (CX + 128, 980)], 40, 128, puff=14)
    strip(stage, weave, c * .92, t, [(CX + 104, 566), (CX + 156, 680), (CX + 172, 800)], 38, 132, puff=14)
    stage.solid(polygon(smooth([(CX + 76, 540), (CX + 118, 530), (CX + 138, 566), (CX + 112, 600), (CX + 78, 592)])), 138, 26, weave, c, t, 24)


def bubu(stage, weave, c, t, seed=9, gold=None):
    hanger(stage, wide=280); back(stage, weave, c, t, 200, 222, 60, .36)
    half = [(0, 262), (.10, 322), (.30, 392), (.62, 420), (1, 452)]
    sheet(stage, weave, c, t, half, neck(212, 122, .30, 84, 2.4), lambda s: 1466 - 150 * np.abs(s) ** 3, depth=96, fold=(8, 10, 58), seed=seed, hem=20)
    if gold is not None:
        edge = [(CX - 92, 262), (CX - 66, 318), (CX, 368), (CX + 66, 318), (CX + 92, 262)]
        stones(stage, edge, 8, [gold, gold * .75], 116, metal=.8); stones(stage, [(x * 1.0 + (x - CX) * .28, y + 20) for x, y in edge], 5.5, [rgb("#fff6dd")], 114)
        stones(stage, [(CX, 392), (CX, 590)], 7, [gold, rgb("#fff6dd")], 122, 2.6, .5)


def iro_buba(stage, weave, c, t, seed=14):
    hanger(stage); back(stage, weave, c, t, 190, 232, 56, .42)
    sheet(stage, weave, c, t, [(0, 232), (.12, 240), (1, 262)], flat(806), lambda s: 1462 + 0 * s, depth=78, z0=-14, fold=(4, 5, 24), seed=seed + 4)
    sheet(stage, weave, c, t, [(0, 236), (.12, 244), (1, 272)], flat(806), lambda s: 1474 - 34 * (s + 1), depth=92, z0=-2, fold=(5, 5, 30), seed=seed,
          cut=lambda s, v, x, y: s < .52 + .10 * np.sin(v * 3))
    strip(stage, weave, c * .8, t, [(CX - 246, 834), (CX, 858), (CX + 246, 834)], 66, 74, puff=20)
    for side in (-1, 1): sleeve(stage, weave, c, t, side, 204, 356, 84, 148, 270, 742, seed + side, fold=(4, 5, 30), depth=52)
    sheet(stage, weave, c, t, [(0, 214), (.2, 220), (1, 272)], neck(238, 96, .40, 62), flat(850, 16), depth=104, z0=14, fold=(5, 5, 30), seed=seed + 1)
    stones(stage, [(CX - 88, 258), (CX - 56, 310), (CX, 346), (CX + 56, 310), (CX + 88, 258)], 6, [t], 128, metal=.3)


def skirt_blouse(stage, weave, c, t, seed=21):
    hanger(stage); back(stage, weave, c, t, 182, 232, 54, .5)
    sheet(stage, weave, c, t, [(0, 142), (.16, 186), (.52, 150), (.66, 172), (1, 336)], flat(690), flat(1462, 20), depth=80, z0=-10, fold=(7, 2, 56), seed=seed)
    for side in (-1, 1): sleeve(stage, weave, c, t, side, 184, 276, 70, 72, 252, 540, seed + side, puff=62, fold=(5, 14, 12), depth=66)
    sheet(stage, weave, c, t, [(0, 184), (.24, 168), (.62, 134), (.70, 146), (1, 244)], neck(238, 72, .54, 48, 5), lambda s: 806 - 50 * s ** 2, depth=98, z0=12, fold=(7, 1.5, 40), seed=seed + 1, gather=(.66, 12, 8, .06))


def agbada(stage, weave, c, t, seed=30):
    hanger(stage, wide=290); back(stage, weave, c, t, 200, 222, 60, .36)
    for side in (-1, 1):
        sheet(stage, weave, c * .94, t, [(0, 84), (.3, 92), (1, 98)], flat(1090), flat(1474), centre=[(0, side * 98), (1, side * 106)], depth=60, z0=-40, fold=(3, 6, 14), seed=seed + side, ns=700, nv=900)
    half = [(0, 268), (.08, 336), (.28, 436), (.7, 476), (1, 486)]
    sheet(stage, weave, c, t, half, neck(210, 112, .26, 88, 2.6), lambda s: 1230 - 90 * np.abs(s) ** 4, depth=110, fold=(9, 14, 60), seed=seed, hem=22)
    # Embroidery on the chest: a long panel with a coil beside it.
    th = t * .9
    strip(stage, "satin", th, th, [(CX - 78, 268), (CX - 52, 318), (CX, 352), (CX + 52, 318), (CX + 78, 268)], 22, 132, puff=5)
    strip(stage, "satin", th, th, [(CX + 4, 356), (CX + 4, 640)], 26, 150, puff=5)
    for k, rad in enumerate((92, 70, 48, 26)):
        ring = [(CX - 96 + rad * np.cos(a), 500 + rad * 1.12 * np.sin(a)) for a in np.linspace(0, 6.28, 14)]
        strip(stage, "satin", th, th, ring, 9, 150, puff=4)
    for a in np.linspace(0, 6.28, 9)[:-1]:
        stage.bead(CX - 96 + 59 * np.cos(a), 500 + 66 * np.sin(a), 146, 7, th, .5)


def kaftan(stage, weave, c, t, seed=37):
    hanger(stage); back(stage, weave, c, t, 200, 230, 64, .36)
    for side in (-1, 1):
        sheet(stage, weave, c * .92, t, [(0, 92), (.3, 84), (1, 74)], flat(1040), flat(1476), centre=[(0, side * 92), (1, side * 92)], depth=56, z0=-36, fold=(2, 4, 12), seed=seed + side, ns=700, nv=900)
        sleeve(stage, weave, c, t, side, 214, 324, 78, 58, 268, 900, seed + 3 * side, fold=(2, 4, 12), depth=46)
    sheet(stage, weave, c, t, [(0, 218), (.2, 214), (1, 262)], neck(232, 46, .26, 66, 3), flat(1170, 8), depth=98, z0=14, fold=(4, 3, 24), seed=seed)
    strip(stage, "satin", t, t, [(CX - 58, 262), (CX - 34, 280), (CX, 290), (CX + 34, 280), (CX + 58, 262)], 26, 122, puff=8)
    strip(stage, "satin", t, t, [(CX, 292), (CX, 620)], 46, 124, puff=4)
    for y in (350, 430, 510, 590): stage.bead(CX, y, 130, 10, c * .7, .8)
    for side in (-1, 1): strip(stage, "satin", t, t, [(CX + side * 74, 330), (CX + side * 74, 470), (CX + side * 40, 560)], 8, 122, puff=4)


# --- Things that sit on a shelf. The shelf is at the bottom edge of the picture.
def fan(stage, weave, c, t, cx, cy, a0, a1, r0, r1, pleats, z0, seed, amp=26, lean=0):
    a = np.radians(np.linspace(a0, a1, 1700))[None, :]; q = np.linspace(0, 1, 1500)[:, None]
    s = np.linspace(-1, 1, 1700)[None, :]
    rng = np.random.default_rng(seed); p = rng.uniform(0, 6.28, 3)
    edge = r1 * (1 + .05 * np.sin(a * 5 + p[0]) + .02 * np.sin(a * 13 + p[1])) * (1 - .18 * np.abs(s) ** 3)
    r = r0 + (edge - r0) * q
    f = folds(s, q, pleats, seed, .3)
    z = z0 + amp * f * (.35 + .65 * q) + 70 * np.sin(q * np.pi * .75) + lean * q
    x = cx + r * np.sin(a) + 10 * f * q; y = cy - r * np.cos(a) * .98
    stage.cloth(x, y, z, weave, c, t)


def gele(stage, weave, c, t, seed=41):
    fan(stage, weave, c * .86, t, CX + 30, 1330, -72, 82, 20, 640, 9, -60, seed, 34)
    fan(stage, weave, c, t, CX - 60, 1350, -86, 34, 15, 610, 7, 10, seed + 1, 36)
    fan(stage, weave, c * .95, t, CX + 90, 1370, -14, 92, 15, 520, 7, 60, seed + 2, 34)
    fan(stage, weave, c, t, CX - 40, 1400, -74, 74, 8, 400, 9, 120, seed + 3, 30)
    for k in range(4):                                                   # the band across the forehead
        y = 1390 + k * 44
        strip(stage, weave, c * (1 - .04 * k), t, [(CX - 300 + k * 14, y - 70), (CX - 150, y + 6), (CX + 20, y + 26), (CX + 190, y - 4), (CX + 318 - k * 14, y - 84)], 74, 190 + k * 9, puff=30)


def fila(stage, weave, c, t, seed=47):
    s = np.linspace(-1, 1, 1500)[None, :]; v = np.linspace(0, 1, 1300)[:, None]
    ang = np.sin(s * 1.5) / np.sin(1.5); side = np.sqrt(1 - ang ** 2)
    lean = 150 * (1 - v) ** 1.6
    w = 290 + 20 * np.sin(v * 3)
    x = CX - 20 + lean + w * ang * (1 - .22 * (1 - v) ** 3)
    y = 1010 + 60 * ang * (1 - v) + 520 * v + 30 * side * v - 70 * side * (1 - v) ** 2
    z = 150 * side + 26 * folds(ang, v, 3, seed) * (1 - v) + 40 * np.sin(v * 7 + ang * 2) * (1 - v)
    stage.cloth(x, y, z, weave, c, t)
    q = np.linspace(0, 1, 700)[:, None]
    stage.cloth(CX - 20 + 150 + 250 * ang * q + 24 * (1 - q), 990 + 60 * ang * q + 90 * (q - .5) * side - 40 * (1 - q), 60 + 60 * side * q - 20 * np.sin(q * 6), weave, c * .8, t)
    for y0, r in ((1470, 8), (1500, 5), (1440, 5)):
        for a in np.linspace(-1.35, 1.35, 46): stage.bead(CX - 20 + 306 * np.sin(a), y0 + 30 * np.cos(a), 156 * np.cos(a) + 6, r, t, .6, .5)


def clutch(stage, weave, c, t, seed=53):
    body = smooth([(CX - 400, 1130), (CX - 380, 1085), (CX, 1076), (CX + 380, 1085), (CX + 400, 1130), (CX + 410, 1500), (CX + 372, 1552), (CX, 1558), (CX - 372, 1552), (CX - 410, 1500)])
    stage.solid(polygon(body), 0, 70, weave, c, t, 60)
    flap = smooth([(CX - 404, 1126), (CX - 380, 1080), (CX, 1070), (CX + 380, 1080), (CX + 404, 1126), (CX + 300, 1276), (CX, 1390), (CX - 300, 1276)])
    stage.solid(polygon(flap), 62, 26, weave, c * 1.04, t, 20)
    stage.solid(polygon(smooth([(CX - 40, 1352), (CX, 1326), (CX + 40, 1352), (CX + 40, 1412), (CX, 1440), (CX - 40, 1412)])), 100, 34, "metallic", rgb("#e8c469"), rgb("#ffffff"), 22)
    stones(stage, [(CX - 360, 1090), (CX - 420, 900), (CX - 250, 760), (CX, 720), (CX + 250, 760), (CX + 420, 900), (CX + 360, 1090)], 9, [rgb("#d9b04c"), rgb("#b98d33")], 10, 1.5, .9)


def shoe(stage, weave, c, t, dx, dy, z, k=1.0):
    P = lambda pts: polygon(smooth([(CX + dx + x * k, 1545 + dy + y * k) for x, y in pts]))
    stage.solid(P([(-330, -20), (-300, -46), (-160, -52), (0, -96), (130, -210), (230, -330), (292, -352), (300, -330), (244, -290), (150, -160), (30, -50), (-120, -14), (-280, -4)]), z, 26, "plain", c * .35, t, 14)
    stage.solid(P([(236, -330), (300, -352), (330, -300), (306, -180), (300, -4), (276, -4), (270, -180)]), z - 4, 40, weave, c * .95, t, 22)
    stage.solid(P([(-336, -26), (-300, -92), (-200, -124), (-110, -120), (-60, -84), (-150, -56), (-280, -40)]), z + 14, 74, weave, c, t, 50)
    stage.solid(P([(150, -250), (210, -420), (286, -470), (330, -430), (334, -330), (290, -330), (220, -300)]), z + 10, 60, weave, c, t, 46)
    strap = [(CX + dx + x * k, 1545 + dy + y * k) for x, y in ((214, -440), (150, -500), (190, -556), (280, -540), (318, -460))]
    strip(stage, weave, c, t, strap, 24 * k, z + 60, puff=14)
    stage.bead(strap[1][0], strap[1][1], z + 74, 14 * k, rgb("#f3efe6"), 1, .4)


def shoes(stage, weave, c, t, seed=0):
    shoe(stage, weave, c * .9, t, 110, -74, -120, .94); shoe(stage, weave, c, t, -90, 0, 60, 1.0)


def beads(stage, weave, c, t, seed=61):
    rng = np.random.default_rng(seed)
    # A velvet bust to wear them, so the strands hang the way they do on a neck.
    bust = [(CX - 92, 690), (CX + 92, 690), (CX + 104, 860), (CX + 170, 960), (CX + 350, 1040), (CX + 400, 1180), (CX + 330, 1400), (CX + 250, 1552), (CX - 250, 1552), (CX - 330, 1400), (CX - 400, 1180), (CX - 350, 1040), (CX - 170, 960), (CX - 104, 860)]
    stage.solid(polygon(smooth(bust)), 0, 130, "velvet", rgb("#4a3a44"), rgb("#4a3a44"), 150)
    for i, (w, drop, r) in enumerate(((150, 170, 15), (190, 250, 17), (232, 340, 19), (276, 440, 22))):
        n = int(np.pi * (w + drop) * .55 / (r * 1.62))
        for j, a in enumerate(np.linspace(.0, np.pi, n)):
            x = CX + w * np.cos(a); y = 930 + i * 6 + drop * np.sin(a) ** 1.2
            tone = c * rng.uniform(.75, 1.25)
            gold = j % 7 == 3
            stage.bead(x, y, 140 + 6 * i, r * (.72 if gold else 1), t if gold else np.clip(tone, 0, 1), 1, .85 if gold else 0)
    stage.bead(CX, 1420, 176, 40, np.clip(c * 1.1, 0, 1)); stage.bead(CX, 1372, 172, 16, t, 1, .9); stage.bead(CX, 1468, 172, 16, t, 1, .9)
