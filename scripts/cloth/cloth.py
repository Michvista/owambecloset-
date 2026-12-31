"""Cloth, light and weave. Everything here turns a surface into lit pixels."""
import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates, zoom

W, H = 1200, 1600          # working size; saved at half
LIGHT = np.array([-0.42, -0.55, 0.72]); LIGHT = LIGHT / np.linalg.norm(LIGHT)
FILL = np.array([0.75, -0.1, 0.6]); FILL = FILL / np.linalg.norm(FILL)


def rgb(text):
    return np.array([int(text[i:i + 2], 16) / 255 for i in (1, 3, 5)]) ** 2.2


def noise(shape, scale, seed):
    rng = np.random.default_rng(seed)
    small = rng.standard_normal((max(3, int(shape[0] / scale) + 3), max(3, int(shape[1] / scale) + 3)))
    big = zoom(small, (shape[0] / (small.shape[0] - 2), shape[1] / (small.shape[1] - 2)), order=3)
    return big[:shape[0], :shape[1]]


NOISE = {s: noise((1024, 1024), s, 90 + s) for s in (4, 12, 40, 120)}


def sample(scale, u, v):
    return map_coordinates(NOISE[scale], [np.mod(v, 1000), np.mod(u, 1000)], order=1, mode="wrap")


def spline(points):
    points = np.array(points, float)
    return PchipInterpolator(points[:, 0], points[:, 1])


def step(edge, value, soft=1.2):
    return np.clip((value - edge) / soft + .5, 0, 1)


def mix(a, b, t):
    return a + (b - a) * t[..., None]


# --- Weaves. Each returns colour, bump, gloss, metal (0..1) and opacity for cloth at (u, v).
def plain(u, v, c, t, sheen=.12, weave=.25):
    base = np.broadcast_to(c, u.shape + (3,)) * (1 + .05 * sample(12, u, v))[..., None]
    return base, weave * sample(4, u * 1.4, v * 1.4), np.full(u.shape, sheen), np.zeros(u.shape), np.ones(u.shape)


def velvet(u, v, c, t):
    col, b, g, m, a = plain(u, v, c, t, .0, .3)
    return col * (1 + .16 * sample(40, u, v * .5))[..., None], b, g - 1, m, a      # gloss below 0 means nap


def satin(u, v, c, t):
    return plain(u, v, c, t, .75, .06)


def silk(u, v, c, t):
    return plain(u, v, c, t, .45, .08)


def sequin(u, v, c, t, size=9.0):
    row = np.floor(v / (size * .78))
    uu = u + (row % 2) * size / 2
    cu, cv = np.floor(uu / size), row
    du, dv = uu - (cu + .5) * size, v - (cv + .5) * size * .78
    r = np.hypot(du, dv) / (size * .56)
    h = np.sin(cu * 127.1 + cv * 311.7) * 43758.5453; h = h - np.floor(h)
    h2 = np.sin(cu * 269.5 + cv * 183.3) * 43758.5453; h2 = h2 - np.floor(h2)
    shade = .45 + .9 * h
    flash = (h2 > .93).astype(float)
    col = np.broadcast_to(c, u.shape + (3,)) * shade[..., None]
    col = mix(col, np.broadcast_to(t, col.shape), .75 * flash)
    col *= (1 - .6 * step(.92, r, .2))[..., None]
    return col, (1 - r ** 2) * 1.2 + (h - .5) * du * .35 + (h2 - .5) * dv * .35, .9 * np.ones(u.shape), .7 * np.ones(u.shape), np.ones(u.shape)


def beaded(u, v, c, t):
    col, b, g, m, a = plain(u, v, c, t, .2, .1)
    tile = 92
    row = np.floor(v / tile); x = np.mod(u + (row % 2) * tile / 2, tile) - tile / 2; y = np.mod(v, tile) - tile / 2
    r, th = np.hypot(x, y), np.arctan2(y, x)
    petal = np.abs(r - 27 * np.abs(np.cos(th * 2.5)) - 4)
    dots = np.cos(r * 1.05) * .5 + .5
    line = (petal < 4.2) | ((r < 8)) | ((np.abs(x) < 2.6) & (np.abs(y) > 32))
    pearl = line * (.4 + .6 * dots)
    return mix(col, np.broadcast_to(np.minimum(t * 1.35, 1), col.shape), .85 * pearl), b + pearl * 3.2, g + .7 * pearl, m, a


def lace(u, v, c, t):
    tile = 118
    row = np.floor(v / tile); x = np.mod(u + (row % 2) * tile / 2, tile) - tile / 2; y = np.mod(v, tile) - tile / 2
    r, th = np.hypot(x, y), np.arctan2(y, x)
    flower = 30 + 13 * np.cos(6 * th)
    cord = np.exp(-((r - flower) / 3.4) ** 2) + np.exp(-((r - flower * .55) / 2.8) ** 2) + np.exp(-(r / 7) ** 2)
    x2 = np.mod(u + (row % 2) * tile / 2 + tile / 2, tile) - tile / 2; y2 = np.mod(v + tile / 2, tile) - tile / 2
    vine = np.exp(-((np.abs(np.abs(x2) - 16 - 9 * np.sin(y2 / 11))) / 2.8) ** 2) * (r > flower + 6)
    solid = step(0, flower - r, 2)
    cord = np.clip(cord + vine, 0, 1)
    net = ((np.mod(u + v, 9) < 1.8) | (np.mod(u - v, 9) < 1.8)).astype(float)
    ground = np.broadcast_to(c * .55, u.shape + (3,))
    col = mix(ground, np.broadcast_to(c, ground.shape), np.clip(.35 * net + .75 * solid, 0, 1))
    col = mix(col, np.broadcast_to(t, col.shape), .8 * cord)
    return col, cord * 5 + solid * 1.6 + net * .4, .15 + .35 * cord, np.zeros(u.shape), np.ones(u.shape)


def asooke(u, v, c, t):
    x = np.mod(u, 104)
    band = np.zeros(u.shape)
    for at, wide in ((14, 9), (28, 2.4), (36, 2.4), (62, 20), (88, 2.4), (96, 2.4)):
        band = np.maximum(band, step(0, wide / 2 - np.abs(x - at), 1))
    col = mix(np.broadcast_to(c, u.shape + (3,)), np.broadcast_to(t, u.shape + (3,)), band)
    rib = np.sin(v * 1.15)
    hole = step(0, 3.4 - np.hypot(np.abs(x - 62) - 0, np.mod(v, 26) - 13), 1)
    col = col * (.82 + .2 * rib)[..., None]
    col = mix(col, np.broadcast_to(c * .25, col.shape), hole)
    return col, rib * 1.1 - hole * 2 + sample(12, u * .3, v * 3) * .3, .15 + .6 * band, .55 * band, np.ones(u.shape)


def adire(u, v, c, t):
    wob = 5 * sample(40, u, v)
    tile = 176
    row = np.floor(v / tile); x = np.mod(u + wob, tile) - tile / 2; y = np.mod(v + wob, tile) - tile / 2
    col_i = np.floor((u + wob) / tile)
    r, th = np.hypot(x, y), np.arctan2(y, x)
    spokes = np.abs(np.sin(th * 9 + r * .035))
    rings = np.abs(np.sin(r * .21))
    sun = ((rings > .83) & (r < 78)) | ((spokes > .9) & (r > 26) & (r < 60))
    comb = ((np.abs(np.mod(x + y * .2, 15) - 7.5) < 2.2) & (np.abs(y) < 62)) | (np.abs(np.abs(y) - 68) < 3)
    motif = np.where(np.mod(row + col_i, 2) == 0, sun, comb).astype(float)
    frame = (np.maximum(np.abs(x), np.abs(y)) > 84).astype(float)
    bleed = np.clip(np.maximum(motif, frame) * (.78 + .3 * sample(12, u, v)), 0, 1)
    ground = c * (1 + .28 * sample(40, u * 1.3, v * 1.3))[..., None]
    return mix(np.clip(ground, 0, 1), np.broadcast_to(t, u.shape + (3,)), bleed), .3 * sample(4, u, v), np.full(u.shape, .06), np.zeros(u.shape), np.ones(u.shape)


def ankara(u, v, c, t):
    tile = 208
    row = np.floor(v / tile); x = np.mod(u + (row % 2) * tile / 2, tile) - tile / 2; y = np.mod(v, tile) - tile / 2
    r, th = np.hypot(x, y), np.arctan2(y, x)
    dark, white = rgb("#1c1330"), rgb("#fff4dc")
    col = np.broadcast_to(c, u.shape + (3,)).copy()
    def paint(where, colour): col[where] = colour
    x2 = np.mod(u + (row % 2) * tile / 2 + tile / 2, tile) - tile / 2
    leaf = np.abs(np.abs(y) - 18 * np.sin(np.clip((x2 + 52) / 104, 0, 1) * np.pi))
    paint((np.abs(x2) < 52) & (np.abs(y) < 20 * np.sin(np.clip((x2 + 52) / 104, 0, 1) * np.pi)), dark)
    paint((np.abs(x2) < 46) & (np.abs(y) < 13 * np.sin(np.clip((x2 + 46) / 92, 0, 1) * np.pi)), t)
    petal = 72 + 15 * np.cos(10 * th)
    paint(r < petal + 6, dark); paint(r < petal, t); paint(r < 56, dark)
    paint((r < 52) & (np.sin(th * 20) > -.1) & (r > 27), white)
    paint(r < 25, c); paint(r < 13, dark); paint(r < 7, t)
    paint((np.abs(np.mod(th * 10 / (2 * np.pi), 1) - .5) < .07) & (r > 58) & (r < petal - 6), dark)
    dots = np.hypot(np.mod(u, 26) - 13, np.mod(v, 26) - 13) < 2.6
    paint(dots & (r > petal + 12) & (leaf > 4), dark)
    crackle = np.abs(sample(40, u * 1.7, v * 1.7)) < .018
    col[crackle] = col[crackle] * .35 + white * .3
    return col, .25 * sample(4, u, v), np.full(u.shape, .16), np.zeros(u.shape), np.ones(u.shape)


def brocade(u, v, c, t):
    tile = 150
    row = np.floor(v / tile); x = np.abs(np.mod(u + (row % 2) * tile / 2, tile) - tile / 2); y = np.mod(v, tile) - tile / 2
    r, th = np.hypot(x, y), np.arctan2(y, x)
    motif = ((np.abs(r - 46 - 9 * np.cos(8 * th)) < 6) | (r < 20 + 7 * np.cos(4 * th)) | ((np.abs(x - 62) < 5) & (np.sin(y * .22) > -.2))).astype(float)
    col = np.broadcast_to(c, u.shape + (3,)) * (.86 + .16 * motif)[..., None]
    return col, motif * 1.3 + .15 * np.sin(v * 1.8), .12 + .5 * motif, np.zeros(u.shape), np.ones(u.shape)


def metallic(u, v, c, t):
    col, b, g, m, a = plain(u, v, c, t, 1.0, .35)
    return col, b, g, m + .85, a


def wood(u, v, c, t):
    grain = np.sin(v * .5 + 4 * sample(40, u * .2, v))
    return np.broadcast_to(c, u.shape + (3,)) * (.9 + .14 * grain)[..., None], grain * .1, np.full(u.shape, .4), np.zeros(u.shape), np.ones(u.shape)


WEAVES = {f.__name__: f for f in (plain, velvet, satin, silk, sequin, beaded, lace, asooke, adire, ankara, brocade, metallic, wood)}


class Stage:
    """A z-buffer that surfaces are laid into, then lit once."""

    def __init__(self):
        n = W * H
        self.z = np.full(n, -1e9); self.col = np.zeros((n, 3)); self.nrm = np.zeros((n, 3)); self.nrm[:, 2] = 1
        self.gloss = np.zeros(n); self.metal = np.zeros(n)

    def put(self, x, y, z, normal, col, gloss, metal, keep=None):
        xi, yi = np.round(x).astype(int), np.round(y).astype(int)
        ok = (xi >= 0) & (xi < W) & (yi >= 0) & (yi < H)
        if keep is not None: ok &= keep
        idx = (yi * W + xi)[ok]; zz = z[ok]
        order = np.argsort(zz, kind="stable"); idx, zz = idx[order], zz[order]
        last = np.ones(len(idx), bool)
        best = np.full(W * H, -1e9); best[idx] = zz
        pick = np.full(W * H, -1); pick[idx] = np.flatnonzero(ok.ravel())[order]
        win = (pick >= 0) & (best > self.z); src = pick[win]
        self.z[win] = best[win]; self.col[win] = col.reshape(-1, 3)[src]; self.nrm[win] = normal.reshape(-1, 3)[src]
        self.gloss[win] = np.broadcast_to(gloss, z.shape).ravel()[src]; self.metal[win] = np.broadcast_to(metal, z.shape).ravel()[src]

    def cloth(self, x, y, z, weave, c, t, bump=1.0, uv=None, inside=1.0, keep=None):
        """A sheet given as grids of x, y, z (rows run down, columns run across)."""
        dxs, dxv = np.gradient(x, axis=1), np.gradient(x, axis=0)
        dys, dyv = np.gradient(y, axis=1), np.gradient(y, axis=0)
        dzs, dzv = np.gradient(z, axis=1), np.gradient(z, axis=0)
        if uv is None:
            along = np.cumsum(np.sqrt(dxs ** 2 + dys ** 2 + (dzs * .8) ** 2), axis=1)
            u = along - along[:, along.shape[1] // 2][:, None] + 600
            v = np.cumsum(np.sqrt(dyv ** 2 + dxv ** 2 + dzv ** 2), axis=0) + y[:1] * .0
        else: u, v = uv
        col, b, gloss, metal, _ = WEAVES[weave](u, v, c, t)
        normal = np.stack([dys * dzv - dzs * dyv, dzs * dxv - dxs * dzv, dxs * dyv - dys * dxv], -1)
        normal /= np.linalg.norm(normal, axis=-1, keepdims=True) + 1e-9
        normal *= np.where(normal[..., 2:3] < 0, -1, 1)
        su = np.hypot(np.gradient(u, axis=1), 1e-6); sv = np.hypot(np.gradient(v, axis=0), 1e-6)
        normal[..., 0] -= bump * .22 * np.gradient(b, axis=1) / su
        normal[..., 1] -= bump * .22 * np.gradient(b, axis=0) / sv
        normal /= np.linalg.norm(normal, axis=-1, keepdims=True) + 1e-9
        self.put(x, y, z, normal, col * inside, gloss, metal, keep)

    def solid(self, mask, z0, depth, weave, c, t, round_px=30, power=.5):
        """A padded shape cut from a mask, such as a clutch, a heel or a hanger."""
        d = distance_transform_edt(mask)
        h = np.clip(d / round_px, 0, 1); h = (1 - (1 - h) ** 2) ** power * depth
        h = gaussian_filter(h, 1.6)
        yy, xx = np.mgrid[0:H, 0:W].astype(float)
        col, b, gloss, metal, _ = WEAVES[weave](xx, yy, c, t)
        gy, gx = np.gradient(h + b * .25)
        n = np.stack([-gx, -gy, np.ones_like(h)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
        self.put(xx, yy, h + z0, n, col, gloss, metal, mask)

    def bead(self, cx, cy, cz, r, c, gloss=.9, metal=0.0):
        k = int(np.ceil(r)) + 1
        yy, xx = np.mgrid[-k:k + 1, -k:k + 1].astype(float)
        inside = xx ** 2 + yy ** 2 <= r * r
        zz = np.sqrt(np.clip(r * r - xx ** 2 - yy ** 2, 0, None))
        n = np.stack([xx / r, yy / r, zz / r + 1e-6], -1)
        self.put(xx + cx, yy + cy, zz + cz, n, np.broadcast_to(c, xx.shape + (3,)).copy(), gloss, metal, inside)

    def light(self):
        z = self.z.reshape(H, W); mask = z > -1e8
        col = self.col.reshape(H, W, 3); n = self.nrm.reshape(H, W, 3)
        gloss = self.gloss.reshape(H, W); metal = self.metal.reshape(H, W)
        soft = mask.astype(float)
        base = np.where(mask, z, 0)
        occ = np.zeros((H, W))
        for s, k in ((7, .030), (22, .016), (60, .007)):
            w = gaussian_filter(soft, s) + 1e-4
            occ += k * np.clip(gaussian_filter(base, s) / w - base, 0, None)
        ao = np.exp(-occ)
        shadow = np.zeros((H, W))
        for i in range(1, 15):                         # march towards the light
            d = i * 7
            sy, sx = int(round(-LIGHT[1] * d)), int(round(-LIGHT[0] * d))
            blocker = np.full((H, W), -1e9)
            blocker[sy:, sx:] = np.where(mask, z, -1e9)[:H - sy, :W - sx]
            shadow = np.maximum(shadow, np.clip((blocker - (base + LIGHT[2] * d * .8) - 3) / 16, 0, 1))
        shadow = gaussian_filter(shadow * mask, 4)
        key = np.clip(n @ LIGHT, 0, 1) * (1 - .72 * shadow)
        wrap = np.clip((n @ LIGHT + .35) / 1.35, 0, 1)
        fill = np.clip(n @ FILL, 0, 1)
        sky = .5 - .5 * n[..., 1]
        nap = gloss < -.5
        diffuse = 1.65 * key + .30 * wrap + .28 * fill + .34 * sky + .10
        rim = (1 - np.clip(n[..., 2], 0, 1)) ** 1.6
        diffuse = np.where(nap, .55 * key + .18 * fill + .16 * sky + .07 + 1.5 * rim * (.35 + wrap), diffuse)
        half = LIGHT + np.array([0, 0, 1]); half /= np.linalg.norm(half)
        half2 = FILL + np.array([0, 0, 1]); half2 /= np.linalg.norm(half2)
        g = np.clip(gloss, 0, 1)
        tight = 12 + 60 * g
        spec = np.clip(n @ half, 0, 1) ** tight * (1 - .85 * shadow) + .4 * np.clip(n @ half2, 0, 1) ** tight
        out = col * (diffuse * ao)[..., None] * (1 - .3 * metal)[..., None]
        out += (spec * g ** 1.3 * 1.15 * ao)[..., None] * (mix(np.ones_like(col), np.clip(col * 2.4, 0, 1.6), metal))
        out = out * .92
        out = (out * (1 + out * .12)) / (1 + out * .55)
        return np.clip(out, 0, 1) ** (1 / 2.2), mask
