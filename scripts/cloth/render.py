"""Draws the sample closets' clothes. Real closets use photos, so they never need this.

    pip install numpy scipy pillow
    python3 scripts/cloth/render.py            every item
    python3 scripts/cloth/render.py bisi gold  one closet, items with "gold" in the id
"""
import json, sys
from multiprocessing import Pool
from pathlib import Path
import numpy as np
from PIL import Image
sys.path.insert(0, str(Path(__file__).parent))
import garments as g
from cloth import H, W, Stage, rgb

ROOT = Path(__file__).resolve().parents[2]
SHAPES = {"gown": g.gown, "wrap gown": g.wrap_gown, "bubu": g.bubu, "iro and buba": g.iro_buba, "skirt and blouse": g.skirt_blouse, "agbada": g.agbada,
          "kaftan": g.kaftan, "gele": g.gele, "fila": g.fila, "bag": g.clutch, "shoes": g.shoes, "beads": g.beads, "hanger": lambda stage, *_: g.hanger(stage)}


def render(job):
    look, out = job
    stage = Stage()
    extra = {k: (rgb(v) if isinstance(v, str) and v.startswith("#") else v) for k, v in look.get("cut", {}).items()}
    SHAPES[look["shape"]](stage, look["weave"], rgb(look["cloth"]), rgb(look["trim"]), **extra)
    colour, mask = stage.light()
    out.parent.mkdir(parents=True, exist_ok=True)
    rgba = np.dstack([colour, mask]).astype(np.float32); rgba[..., :3] *= rgba[..., 3:]
    small = rgba.reshape(H // 2, 2, W // 2, 2, 4).mean((1, 3))
    small[..., :3] /= np.maximum(small[..., 3:], 1e-4)
    im = Image.fromarray((np.clip(small, 0, 1) * 255).round().astype(np.uint8), "RGBA")
    if out.stem not in ("empty",) and look["shape"] in ("gele", "fila", "bag", "shoes", "beads"): im = im.crop((0, 300, W // 2, H // 2))
    im.save(out, quality=86, method=6)
    return f"{out.relative_to(ROOT)} {out.stat().st_size // 1024} KB"


if __name__ == "__main__":
    only, word = (sys.argv[1:] + [None, None])[:2]
    jobs = [({"shape": "hanger", "weave": "wood", "cloth": "#8a5a33", "trim": "#8a5a33"}, ROOT / "src/img/empty.webp")]
    for file in sorted(ROOT.glob("closets/*/closet.json")):
        for item in json.loads(file.read_text())["items"]:
            if "look" in item and only in (None, file.parent.name) and (word or "") in item["id"]: jobs.append((item["look"], file.parent / item["photo"]))
    with Pool(4) as pool:
        for line in pool.imap(render, jobs): print(line)
