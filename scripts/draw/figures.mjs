// People wearing the clothes, drawn as flat shapes. Each picture is 600 by 800 with nothing behind it.
import { cloth, SHINES } from "./cloth.mjs";
import { blob, both, dot, light, limb, line, mirror, path, shade, stroke } from "./shapes.mjs";

export const SKINS = ["#5b3322", "#7b4a2f", "#43251a", "#935c3c", "#6a3d28"];
const HAIR = "#17100f";
const GOLD = "#e2b045";

const ARMS = {
  down: [[238, 178, 25], [222, 250, 22], [216, 315, 18], [222, 385, 13], [226, 412, 12]],
  hip: [[238, 178, 25], [205, 245, 22], [182, 302, 18], [214, 334, 14], [246, 348, 12]],
  up: [[238, 178, 25], [200, 214, 21], [174, 188, 17], [196, 128, 13], [214, 98, 11]],
  robe: [[238, 178, 25], [196, 250, 22], [160, 330, 18], [138, 400, 14], [134, 432, 12]],
  agbada: [[238, 178, 25], [190, 270, 22], [150, 380, 18], [130, 480, 15], [126, 526, 13]],
  out: [[238, 178, 25], [206, 240, 22], [180, 300, 18], [164, 362, 13], [158, 388, 12]],
};
const hand = ([x, y], pose, skin) => path(limb(pose === "hip" ? [[x - 4, y, 12], [x + 12, y + 8, 14], [x + 24, y + 20, 8]]
  : pose === "up" ? [[x - 2, y + 4, 11], [x + 8, y - 12, 13], [x + 20, y - 24, 6]]
    : [[x, y - 4, 12], [x + 1, y + 12, 15], [x + 5, y + 34, 6]]), skin);

/** Shoulders, neck and head. `head` draws the hair or what covers it: [behind, before]. */
function person({ skin, face, arms, legs = "", middle = 300 }) {
  const dark = shade(skin, -0.28);
  const [left, right] = arms;
  const arm = (pose, flip) => {
    const at = flip ? mirror(ARMS[pose]) : ARMS[pose];
    const drawn = path(limb(at), skin);
    const end = hand(ARMS[pose].at(-1), pose, skin);
    return drawn + (flip ? `<g transform="matrix(-1 0 0 1 600 0)">${end}</g>` : end);
  };
  return {
    under: `${face.behind}${legs}${arm(left)}${arm(right, true)}
      ${path(both([[13, 118], [14, 146], [34, 162], [66, 171], [64, 200], [52, 240], [40, 300], [56, 370]], middle), skin)}
      ${path(blob([[287, 128, "corner"], [313, 128, "corner"], [313, 146], [299, 158], [287, 146]]), dark)}`,
    over: `${path(both([[17, 62], [27, 80], [27, 102], [18, 126], [7, 135]], middle), skin)}
      ${stroke("M284 98q6 4 11 0M305 98q5 4 11 0", dark, 2.200)}${stroke("M283 88q6-4 12-1M305 87q6-3 12 1", HAIR, 1.800)}
      ${stroke("M300 98q-3 8 0 11", dark, 1.800)}${path("M291 119q5-4 9-2 4-2 9 2-9 9-18 0z", "#a5362f")}${face.before}`,
  };
}

const FACES = {
  puff: () => ({ behind: dot(300, 46, 33, HAIR), before: `${path("M270 88c0-46 60-46 60 0-6-20-18-26-30-26s-24 6-30 26z", HAIR)}${dot(272, 112, 5, GOLD)}${dot(328, 112, 5, GOLD)}` }),
  afro: () => ({ behind: path(both([[34, 20], [62, 52], [62, 98], [36, 128]]), HAIR), before: `${path("M271 86c4-34 54-34 58 0-14-15-44-15-58 0z", HAIR)}${stroke("M270 112v13M330 112v13", GOLD, 4)}` }),
  bun: () => ({ behind: `${dot(330, 44, 20, HAIR)}`, before: `${path("M270 92c-2-52 62-52 60 0-4-16-20-26-36-27-10 5-20 12-24 27z", HAIR)}${dot(272, 115, 4, GOLD)}${dot(272, 125, 5.500, GOLD)}${dot(328, 115, 4, GOLD)}${dot(328, 125, 5.500, GOLD)}` }),
  braids: () => ({ behind: [-34, -25, 25, 34].map((x) => stroke(`M${300 + x * 0.6} 66C${300 + x * 1.2} 110 ${300 + x * 1.3} 180 ${300 + x * 1.5} 262`, HAIR, 10)).join(""), before: `${path("M269 94c-4-54 66-54 62 0-3-18-14-30-31-32-17 2-28 14-31 32z", HAIR)}${dot(262, 178, 4, GOLD)}${dot(338, 196, 4, GOLD)}` }),
  low: () => ({ behind: "", before: `${path("M271 86c-1-42 59-42 58 0-3-14-14-20-29-20s-26 6-29 20z", HAIR)}` }),
};

/** Wraps a garment so that its folds stay inside it. */
function garment(id, d, fill, folds, more = "") {
  return `<clipPath id="${id}"><path d="${d}"/></clipPath>${path(d, fill)}<g clip-path="url(#${id})">${folds}</g>${more}`;
}

/** How light falls on a garment: one side is darker, and a few folds. */
function falls(look, folds) {
  const lit = light(look.cloth);
  const strength = lit > 0.75 ? 0.13 : 0.26;
  const shadow = lit > 0.75 ? "#4b3420" : "#0b0410";
  const shine = SHINES.has(look.weave)
    ? folds.filter((_, i) => i % 2 === 0).map((f) => stroke(line(f.map(([x, y]) => [x - 13, y])), shade(look.cloth, look.weave === "velvet" ? 0.16 : 0.42), look.weave === "velvet" ? 13 : 9, 'opacity=".7"')).join("") : "";
  return `${shine}${folds.map((f) => stroke(line(f), shadow, 5, `opacity="${strength + 0.06}"`)).join("")}`;
}
const side = (d, look) => path(d, light(look.cloth) > 0.75 ? "#4b3420" : "#0b0410", `opacity="${light(look.cloth) > 0.75 ? 0.1 : 0.2}"`);
const heels = (skin, colour, gap = 24) => [-gap, gap].map((x) => `${path(limb([[300 + x, 690, 17], [300 + x, 735, 12], [300 + x + x * 0.1, 758, 17], [300 + x + x * 0.2, 776, 9]]), skin)}${path(blob([[300 + x - 9, 752], [300 + x + 9, 752], [300 + x * 1.2 + 6, 779], [300 + x * 1.2 - 6, 779]]), colour)}`).join("");

const scallops = (y, half, colour, size = 9) => {
  const count = Math.round(half / size);
  return Array.from({ length: count * 2 + 1 }, (_, i) => { const x = (i - count) / count; return dot(300 + x * half, y + 10 * (1 - x * x), size * 0.86, colour); }).join("");
};

function gown(look, id, fill) {
  const cut = look.cut || {};
  const mermaid = cut.cut === "mermaid";
  const neck = cut.sleeves === "long" ? [[30, 166, "corner"], [0, 222, "corner"]] : cut.sleeves === "cap" ? [[44, 170, "corner"], [22, 196], [0, 202]] : [[50, 210, "corner"], [26, 194], [0, 214, "corner"]];
  const body = mermaid
    ? [[62, 206, "corner"], [55, 240], [40, 300], [66, 385], [58, 480], [42, 580], [62, 660], [118, 752, "corner"], [60, 770], [0, 774]]
    : [[62, 206, "corner"], [55, 240], [40, 300, "corner"], [78, 420], [112, 580], [146, 748, "corner"], [76, 766], [0, 771]];
  const top = cut.sleeves === "long" ? [[72, 175, "corner"]] : cut.sleeves === "cap" ? [[80, 176, "corner"]] : [];
  const right = [...neck.toReversed(), ...top, ...body];
  const d = blob([...right.map(([x, y, t]) => [300 + x, y, t]), ...right.toReversed().slice(1, -1).map(([x, y, t]) => [300 - x, y, t])]);
  const folds = mermaid
    ? [[[286, 600], [270, 680], [240, 770]], [[300, 610], [300, 690], [296, 776]], [[316, 600], [334, 680], [362, 770]]]
    : [[[284, 320], [262, 500], [228, 770]], [[298, 330], [292, 520], [282, 776]], [[314, 320], [330, 500], [352, 772]], [[326, 330], [360, 520], [400, 764]]];
  const dark = side(mermaid ? "M318 200C352 300 372 380 350 480 336 580 350 680 420 780H470V180z" : "M322 200C346 290 348 330 366 420 392 560 420 680 446 780H480V180z", look);
  const sleeves = cut.sleeves === "long" ? "long" : cut.sleeves === "cap" ? "cap" : "";
  const belt = cut.belt ? path(blob([[259, 294, "corner"], [341, 294, "corner"], [343, 310, "corner"], [257, 310, "corner"]]), cut.belt) : "";
  const edge = look.weave === "lace" ? scallops(758, mermaid ? 114 : 142, look.trim) : "";
  return { drawn: garment(id, d, fill, dark + falls(look, folds), belt + edge), sleeves, arms: mermaid ? ["hip", "down"] : ["down", "hip"], face: mermaid ? "bun" : "puff" };
}

function wrapGown(look, id, fill) {
  const d = blob([[262, 163, "corner"], [300, 262, "corner"], [338, 163, "corner"], [373, 176, "corner"], [358, 235], [342, 300, "corner"], [378, 420], [410, 590], [430, 752, "corner"], [370, 764], [330, 758, "corner"], [318, 640], [306, 480, "corner"], [262, 640], [210, 762, "corner"], [178, 742, "corner"], [214, 520], [230, 400], [258, 300, "corner"], [242, 235], [227, 176, "corner"]]);
  const folds = [[[330, 180], [300, 262], [272, 300]], [[290, 320], [262, 470], [214, 740]], [[318, 320], [346, 500], [372, 760]], [[330, 318], [380, 520], [406, 754]]];
  const tie = path(limb([[258, 306, 17], [300, 311, 19], [342, 304, 17]], true), shade(look.cloth, -0.14)) + path(limb([[272, 312, 12], [254, 390, 17], [262, 468, 20]], true), shade(look.cloth, -0.14));
  const leg = `${path(limb([[292, 440, 44], [292, 560, 33], [288, 650, 27], [284, 730, 13]]), "SKIN")}`;
  return { drawn: garment(id, d, fill, side("M326 200C346 290 356 360 372 420 392 560 400 680 412 780H480V180z", look) + falls(look, folds), tie), under: leg, sleeves: "flutter", arms: ["down", "hip"], face: "afro" };
}

function bubu(look, id, fill) {
  const gold = look.cut?.gold || look.trim;
  const right = [[24, 162, "corner"], [70, 172], [120, 240], [178, 350], [206, 430, "corner"], [150, 452], [122, 440, "corner"], [128, 560], [142, 748, "corner"], [70, 766], [0, 770]];
  const d = blob([[300, 212, "corner"], ...right.map(([x, y, t]) => [300 + x, y, t]), ...right.toReversed().slice(1).map(([x, y, t]) => [300 - x, y, t])]);
  const folds = [[[262, 220], [220, 320], [178, 440]], [[338, 220], [380, 320], [422, 440]], [[276, 260], [256, 500], [232, 764]], [[300, 280], [300, 520], [296, 770]], [[326, 260], [350, 500], [372, 764]]];
  const plate = both([[27, 162, "corner"], [36, 178], [38, 240], [22, 292], [0, 316, "corner"]]);
  const neck = `${path(plate.replace(/Z$/, "Z"), gold)}${path("M276 162L300 212 324 162z", "SKIN")}${stroke("M271 168l29 60 29-60", shade(gold, -0.42), 3)}
    ${[0, 1, 2].map((i) => stroke(`M${276 + i * 6} ${236 + i * 20}q${24 - i * 6} ${18} ${48 - i * 12} 0`, shade(gold, -0.42), 3)).join("")}${dot(300, 246, 5, shade(gold, -0.42))}${dot(300, 300, 3, shade(gold, -0.42))}`;
  const hem = `${stroke("M94 432Q146 460 178 441M422 441q34 18 84-9", gold, 7)}`;
  return { drawn: garment(id, d, fill, side("M340 160C356 340 372 560 396 780H560V160z", look) + falls(look, folds), hem + neck), sleeves: "", arms: ["robe", "robe"], covered: true, face: "low" };
}

function iroBuba(look, id, fill) {
  const wrap = both([[56, 372, "corner"], [76, 440], [74, 560], [66, 700], [68, 752, "corner"], [0, 760]]);
  const folds = [[[318, 384], [330, 560], [326, 756]], [[270, 390], [262, 560], [254, 750]]];
  const flap = path("M322 376C342 480 340 640 330 758L368 752C374 640 376 480 356 376z", light(look.cloth) > 0.75 ? "#4b3420" : "#0b0410", 'opacity=".16"');
  const right = [[27, 163, "corner"], [70, 172], [104, 220], [132, 300], [142, 336, "corner"], [98, 352, "corner"], [76, 292, "corner"], [74, 340], [82, 408, "corner"], [0, 418]];
  const top = blob([[300, 206], ...right.map(([x, y, t]) => [300 + x, y, t]), ...right.toReversed().slice(1).map(([x, y, t]) => [300 - x, y, t])]);
  const topFolds = [[[232, 210], [214, 270], [196, 346]], [[368, 210], [386, 270], [404, 346]], [[276, 250], [270, 330], [262, 410]], [[326, 250], [334, 330], [342, 410]]];
  const sash = path(limb([[222, 392, 27], [300, 402, 33], [378, 390, 27]], true), look.trim) + path(limb([[262, 402, 26], [246, 480, 36], [252, 552, 44]], true), look.trim) + stroke("M250 420l-10 124M264 420l-2 128M226 390q74 20 148-2M226 400q74 18 148-1", shade(look.trim, -0.2), 2.500);
  const edge = look.weave === "lace" ? scallops(752, 66, look.trim, 8) : "";
  return {
    drawn: garment(`${id}w`, wrap, fill, flap + falls(look, folds), edge) + garment(id, top, fill, side("M326 160C350 260 352 340 352 420H460V160z", look) + falls(look, topFolds), stroke("M273 163Q276 206 300 206 324 206 327 163", shade(look.cloth, light(look.cloth) > 0.5 ? -0.4 : 0.55), 5) + sash),
    sleeves: "", arms: ["down", "out"], face: "bun",
  };
}

function skirtBlouse(look, id, fill) {
  const skirt = both([[42, 316, "corner"], [68, 396], [62, 500], [46, 600], [70, 680], [104, 750, "corner"], [0, 768]]);
  const top = both([[62, 200, "corner"], [54, 240], [40, 300], [56, 330], [84, 372, "corner"], [40, 388], [0, 390]].map((p, i) => (i ? p : p))).replace(/^M/, "M");
  const folds = [[[286, 612], [268, 690], [246, 760]], [[314, 612], [336, 690], [356, 760]], [[300, 620], [300, 700], [300, 768]]];
  const puff = (flip) => { const p = blob([[242, 186, "corner"], [206, 178], [178, 208], [180, 254], [214, 270, "corner"], [240, 240, "corner"]].map(([x, y, t]) => [flip ? 600 - x : x, y, t])); return garment(`${id}${flip ? "r" : "l"}`, p, fill, falls(look, [[[flip ? 380 : 220, 190], [flip ? 396 : 204, 220], [flip ? 390 : 210, 262]]])); };
  const band = path(blob([[236, 196, "corner"], [270, 206], [300, 208], [330, 206], [364, 196, "corner"], [366, 218, "corner"], [300, 228], [234, 218, "corner"]]), look.trim);
  return {
    drawn: garment(`${id}s`, skirt, fill, side("M322 316C348 400 344 480 332 600 340 680 370 740 390 780H440V316z", look) + falls(look, folds))
      + garment(id, top, fill, side("M322 190C340 300 344 330 352 390H420V190z", look) + falls(look, [[[276, 318], [262, 350], [250, 384]], [[324, 318], [340, 350], [350, 384]]]), stroke("M258 304q42 12 84 0", shade(look.cloth, -0.6), 7)) + puff(false) + puff(true) + band,
    sleeves: "", arms: ["hip", "down"], face: "braids",
  };
}

const trousers = (colour) => `${path(both([[62, 520, "corner"], [58, 640], [50, 752, "corner"], [10, 752, "corner"], [4, 560]]), colour)}${path(blob([[250, 748, "corner"], [290, 748, "corner"], [290, 772], [262, 782], [240, 776]]), "#241510")}${path(blob([[350, 748, "corner"], [310, 748, "corner"], [310, 772], [338, 782], [360, 776]]), "#241510")}`;

function agbada(look, id, fill) {
  const right = [[24, 158, "corner"], [84, 172], [142, 214, "corner"], [196, 360], [222, 520, "corner"], [170, 540], [118, 520, "corner"], [112, 600], [114, 664, "corner"], [56, 676], [0, 678]];
  const d = blob([[300, 196, "corner"], ...right.map(([x, y, t]) => [300 + x, y, t]), ...right.toReversed().slice(1).map(([x, y, t]) => [300 - x, y, t])]);
  const folds = [[[214, 184], [176, 340], [130, 526]], [[236, 190], [206, 360], [174, 536]], [[386, 184], [424, 340], [470, 526]], [[364, 190], [394, 360], [426, 536]], [[262, 420], [252, 560], [244, 672]], [[338, 420], [350, 560], [356, 672]]];
  const t = look.trim;
  const deep = shade(t, light(t) > 0.8 ? -0.3 : -0.15);
  const work = `${path("M274 158L300 206 326 158 334 160 334 300Q318 338 300 338 282 338 266 300V160z", shade(look.cloth, light(look.cloth) > 0.75 ? -0.06 : 0.16))}${stroke("M270 162L300 214 330 162M270 176V298Q284 334 300 334 316 334 330 298V176", deep, 4)}
    ${stroke("M300 236a14 14 0 1 1-.1 0M300 244a6 6 0 1 1-.1 0M282 282q18 14 36 0M284 296q16 14 32 0M288 310q12 10 24 0", deep, 3)}${path("M274 158L300 206 326 158z", "SKIN")}`;
  return { drawn: garment(id, d, fill, side("M346 160C364 330 372 500 376 690H560V160z", look) + falls(look, folds), work), under: trousers(shade(look.cloth, -0.12)), sleeves: "", arms: ["agbada", "agbada"], covered: true, face: "low", man: true };
}

function kaftan(look, id, fill) {
  const right = [[17, 152, "corner"], [76, 172, "corner"], [70, 240], [64, 330], [72, 460], [80, 600, "corner"], [0, 606]];
  const d = both(right);
  const folds = [[[262, 360], [256, 480], [248, 600]], [[334, 340], [342, 480], [348, 600]]];
  const t = look.trim;
  const work = `${path(both([[17, 146, "corner"], [19, 162, "corner"], [0, 168]]), shade(look.cloth, -0.25))}${path("M289 164h22v148l-11 12-11-12z", shade(look.cloth, 0.12))}${stroke("M289 166v146l11 12 11-12V166", t, 3)}${[190, 214, 238, 262].map((y) => dot(300, y, 3.600, t)).join("")}
    ${stroke("M270 176q-8 40 0 76 8 30 30 84M330 176q8 40 0 76-8 30-30 84", t, 2.600)}${stroke("M262 184q-10 40 0 78M338 184q10 40 0 78", t, 2, 'stroke-dasharray="2 7"')}`;
  return { drawn: garment(id, d, fill, side("M328 160C340 330 344 480 352 620H420V160z", look) + falls(look, folds), work), under: trousers(shade(look.cloth, -0.25)), sleeves: "shirt", arms: ["down", "down"], face: "low", man: true };
}

/** Sleeves follow the arms. */
function sleeves(kind, arms, fill, look, id) {
  if (!kind) return "";
  return arms.map((pose, i) => {
    const arm = i ? mirror(ARMS[pose]) : ARMS[pose];
    const wide = kind === "cap" ? arm.slice(0, 1).concat([[(arm[0][0] + arm[1][0]) / 2, (arm[0][1] + arm[1][1]) / 2, 34]]).map(([x, y, w], n) => [x, y, n ? 38 : w + 10])
      : kind === "flutter" ? [[arm[0][0], arm[0][1] - 2, 30], [arm[1][0], arm[1][1], 52], [arm[1][0] + (i ? 10 : -10), arm[1][1] + 34, 66]]
        : arm.map(([x, y, w], n) => [x, y, w + (kind === "shirt" ? 13 : 7) + (n > 2 ? 3 : 0)]);
    return garment(`${id}a${i}`, limb(wide, true), fill, i ? path("M300 0H600V800H300z", "#0b0410", `opacity="${light(look.cloth) > 0.75 ? 0.08 : 0.16}"`) : "", kind === "cap" ? "" : "");
  }).join("");
}

const GARMENTS = { gown, "wrap gown": wrapGown, bubu, "iro and buba": iroBuba, "skirt and blouse": skirtBlouse, agbada, kaftan };

/** A gele, pleated and tied, around a head 58 wide at (300, 95). */
function gele(look, id, fill) {
  const d = blob([[268, 86, "corner"], [238, 70], [212, 30], [232, -8], [276, -14], [318, -30], [366, -22], [396, 14], [380, 56], [332, 86, "corner"], [300, 66]]);
  const dark = shade(look.cloth, -0.45);
  const pleats = [[[272, 80], [244, 56], [226, 12]], [[282, 72], [262, 38], [256, -6]], [[296, 68], [294, 24], [310, -20]], [[310, 68], [332, 28], [352, -14]], [[324, 76], [360, 48], [386, 16]]];
  return garment(id, d, fill, side("M300 80C320 40 350 0 360-40H420V100H310z", look) + pleats.map((p) => stroke(line(p), dark, 3, 'opacity=".6"')).join(""), path(limb([[267, 84, 13], [300, 70, 19], [333, 84, 13]]), shade(look.cloth, -0.16)));
}
function beads(look, scale = 1) {
  const row = (y, half, size) => Array.from({ length: 15 }, (_, i) => { const a = (i / 14 - 0.5) * 2; return dot(300 + a * half, y - 26 * a * a * scale, size, i % 4 === 2 ? look.trim : look.cloth); }).join("");
  return row(186, 30, 4) + row(202, 36, 4.400) + row(219, 42, 4.800);
}

/** One outfit on one person. `add` styles it with other things from the closet. */
export function wearing(look, { id = "a", skin = SKINS[0], add = {}, face, arms: pose } = {}) {
  const [def, fill] = cloth(`${id}c`, look);
  const made = GARMENTS[look.shape](look, id, fill);
  const arms = pose || made.arms;
  const looks = FACES[face || made.face]();
  const extras = [];
  let defs = def;
  if (add.gele) {
    const [more, wrap] = cloth(`${id}g`, add.gele);
    defs += more;
    extras.push(gele(add.gele, `${id}k`, wrap), `${dot(272, 114, 5, GOLD)}${dot(328, 114, 5, GOLD)}`);
  }
  if (add.fila) extras.push(path(blob([[268, 74, "corner"], [272, 34], [306, 18], [346, 30], [350, 58], [332, 74, "corner"], [300, 66]]), add.fila.cloth), stroke("M270 70q30-12 60 0", add.fila.trim, 5));
  if (add.beads) extras.push(beads(add.beads));
  const { under, over } = person({ skin, face: add.gele || add.fila ? { behind: "", before: "" } : looks, arms, legs: made.man ? "" : heels(skin, look.trim === "#ffffff" ? GOLD : look.trim) });
  const sleeve = sleeves(made.sleeves, arms, fill, look, id);
  const front = made.covered ? "" : arms.map((p, i) => { const h = hand(ARMS[p].at(-1), p, skin); return i ? `<g transform="matrix(-1 0 0 1 600 0)">${h}</g>` : h; }).join("");
  const beard = made.man ? path("M273 104C274 132 290 143 300 143 310 143 326 132 327 104 322 118 312 113 300 113 288 113 278 118 273 104z", HAIR) + path("M292 121q8-3 16 0-8 6-16 0z", "#8d3a31") : "";
  return `<defs>${defs}</defs>${under}${made.under || ""}${sleeve}${made.drawn}${front}${over}${beard}${extras.join("")}`.replaceAll("SKIN", skin);
}

/** Head and shoulders, for things worn there. */
function portrait(look, { id = "a", skin = SKINS[0] } = {}) {
  const [def, fill] = cloth(`${id}c`, look);
  const dark = shade(skin, -0.28);
  const man = look.shape === "fila";
  const body = path(both([[48, 420], [52, 520], [92, 572], [236, 616], [290, 700], [304, 820, "corner"]]), skin) + path(blob([[251, 500, "corner"], [349, 500, "corner"], [350, 540], [302, 588], [250, 540]]), dark);
  const head = `${path(blob([[196, 400], [186, 378], [196, 356], [212, 380], [210, 418]]), dark)}${path(blob([[404, 400], [414, 378], [404, 356], [388, 380], [390, 418]]), dark)}
    ${path(both([[66, 236], [102, 300], [104, 380], [76, 478], [34, 524]]), skin)}
    ${stroke("M236 376q22 16 44 0M320 376q22 16 44 0", HAIR, 6)}${stroke("M242 383l-7 9M253 388l-3 10M274 383l6 9M326 383l-6 9M347 388l3 10M358 383l7 9", HAIR, 4)}
    ${stroke("M230 344q24-20 50-6M320 338q26-14 50 6", HAIR, man ? 10 : 6)}${stroke("M302 380q-14 34 -10 48 8 9 20 2", dark, 6)}`;
  const lips = `${path("M262 466Q282 450 300 458 318 450 338 466 318 474 300 470 282 474 262 466z", "#96302c")}${path("M262 466Q282 474 300 470 318 474 338 466 320 496 300 496 280 496 262 466z", "#b8443d")}`;
  const cheeks = `<g opacity=".28">${dot(228, 432, 22, "#d2542f")}${dot(372, 432, 22, "#d2542f")}</g>`;
  const drop = `${dot(196, 430, 10, GOLD)}${dot(196, 456, 15, GOLD)}${dot(404, 430, 10, GOLD)}${dot(404, 456, 15, GOLD)}`;
  if (look.shape === "gele") {
    const d = blob([[190, 352, "corner"], [96, 312], [34, 206], [66, 96], [176, 66], [268, 88], [330, 24], [454, 14], [556, 92], [560, 206], [492, 302], [410, 352, "corner"], [300, 268]]);
    const deep = shade(look.cloth, -0.5);
    const pleats = [[[206, 338], [118, 268], [70, 150]], [[222, 316], [152, 230], [128, 96]], [[242, 298], [196, 200], [200, 84]], [[266, 286], [252, 190], [272, 100]], [[296, 280], [310, 170], [346, 40]], [[326, 284], [368, 180], [424, 30]], [[354, 300], [430, 210], [500, 70]], [[380, 322], [474, 250], [548, 150]]];
    const knot = blob([[178, 366, "corner"], [186, 290], [226, 224], [300, 204], [374, 224], [414, 290], [422, 366, "corner"], [386, 344], [300, 302], [214, 344]]);
    return `<defs>${def}</defs>${body}${garment(id, d, fill, side("M330 290C380 200 420 100 430 0H600V360H400z", look) + pleats.map((p) => stroke(line(p), deep, 6, 'opacity=".55"')).join(""))}${head}${cheeks}${lips}${garment(`${id}k`, knot, fill, path("M150 320L450 320 450 380 150 380z", "#0b0410", 'opacity=".12"') + stroke("M188 344Q230 262 300 252 370 262 412 344M204 344Q250 290 300 280 350 290 396 344", deep, 6, 'opacity=".5"'))}${drop}`;
  }
  if (man) {
    const cap = blob([[194, 306, "corner"], [198, 180], [262, 116], [380, 108], [478, 160], [494, 236], [446, 276], [406, 306, "corner"], [300, 282]]);
    const shirt = path(both([[62, 556, "corner"], [110, 578], [240, 618], [292, 700], [304, 820, "corner"]]), "#f4ead6") + path("M238 556L300 640 362 556 372 584 306 676 300 820 294 676 228 584z", "#d9c8a6");
    const beard = path("M198 404C200 480 250 548 300 548 350 548 400 480 402 404 386 452 360 442 300 440 240 442 214 452 198 404z", HAIR) + path("M264 470Q300 456 336 470 318 492 300 492 282 492 264 470z", "#a4453b");
    return `<defs>${def}</defs>${body}${shirt}${head}${beard}${garment(id, cap, fill, side("M340 100C400 180 420 240 400 320H520V90z", look) + stroke("M300 290C330 220 390 180 470 190M262 130C300 170 380 160 440 140", shade(look.cloth, -0.45), 6))}
      ${stroke("M196 300Q300 270 404 300", look.trim, 16)}${stroke("M198 268Q300 238 402 268", look.trim, 4)}${[0, 1, 2, 3, 4, 5, 6].map((i) => dot(214 + i * 29, 286 - 14 * Math.sin((i + 0.5) / 7 * Math.PI) + 2, 4, shade(look.cloth, -0.2))).join("")}`;
  }
  const row = (y, half, size, count, bend) => Array.from({ length: count }, (_, i) => { const a = (i / (count - 1) - 0.5) * 2; return dot(300 + a * half, y - bend * a * a, size, i % 5 === 2 ? look.trim : look.cloth) + dot(300 + a * half - size * 0.3, y - bend * a * a - size * 0.3, size * 0.22, "#fff"); }).join("");
  const hair = path(both([[60, 214], [112, 262], [124, 340], [108, 372, "corner"], [92, 300], [50, 262], [0, 256]]), HAIR);
  return `<defs>${def}</defs>${dot(300, 156, 84, HAIR)}${body}${head}${cheeks}${lips}${hair}${row(560, 74, 13, 13, 40)}${row(604, 98, 14, 15, 62)}${row(650, 126, 15.500, 17, 84)}${row(702, 158, 17, 19, 106)}${dot(300, 742, 27, look.trim)}${dot(300, 742, 15, look.cloth)}${dot(196, 430, 11, look.cloth)}${dot(196, 458, 15, look.trim)}${dot(404, 430, 11, look.cloth)}${dot(404, 458, 15, look.trim)}`;
}

/** An arm that comes in from above and holds a clutch. */
function bag(look, { id = "a", skin = SKINS[0] } = {}) {
  const [def, fill] = cloth(`${id}c`, look);
  const box = blob([[96, 432, "corner"], [500, 396, "corner"], [524, 640, "corner"], [120, 676, "corner"]]);
  const facets = look.weave === "metallic" ? path("M96 432L230 420 180 540z", shade(look.cloth, 0.3)) + path("M230 420L380 407 300 530z", shade(look.cloth, -0.12)) + path("M380 407L500 396 512 520 430 530z", shade(look.cloth, 0.22)) + path("M180 540L300 530 250 665 120 676z", shade(look.cloth, -0.18)) + path("M300 530L430 530 390 652 250 665z", shade(look.cloth, 0.12)) : look.weave === "satin" ? stroke("M130 520Q300 440 510 470M130 600Q330 520 520 560", shade(look.cloth, 0.35), 14, 'opacity=".6"') : "";
  const flap = `${path("M96 432L500 396 508 470 312 548 104 508z", "#0b0410", 'opacity=".16"')}${stroke("M104 508L312 548 508 470", shade(look.cloth, -0.4), 5)}`;
  const finger = (x, y, long) => path(limb([[x, y, 38], [x + 4, y + long * 0.55, 36], [x + 9, y + long, 25]]), skin) + path(limb([[x + 6, y + long - 24, 15], [x + 9, y + long - 5, 13]]), "#c6353a");
  const arm = path(limb([[392, -40, 116], [366, 110, 104], [336, 238, 78], [318, 330, 92], [306, 410, 138]]), skin);
  const bangles = [206, 230].map((y, i) => path(limb([[299 + i * -4 - 6, y + 5, 15], [344 - i * 4, y + 13, 15], [388 - i * 6, y + 20, 15]]), i ? "#fff4d6" : GOLD)).join("");
  return `<defs>${def}</defs>${garment(id, box, fill, facets + flap)}${dot(312, 548, 20, GOLD)}${dot(312, 548, 9, shade(GOLD, -0.4))}${arm}${finger(252, 402, 112)}${finger(290, 408, 124)}${finger(328, 406, 116)}${finger(363, 396, 92)}${path(limb([[262, 336, 42], [222, 392, 38], [208, 438, 26]]), skin)}${bangles}`;
}

/** Two feet, one behind the other, in block heels. */
function shoes(look, { id = "a", skin = SKINS[0] } = {}) {
  const deep = shade(look.cloth, -0.32);
  const foot = (dx, dy, tone, leather, dark) => `<g transform="translate(${dx} ${dy})">
    ${path(blob([[196, -260, "corner"], [334, -260, "corner"], [322, 90], [280, 280], [272, 372], [300, 420], [372, 482], [448, 540], [470, 572], [430, 586], [340, 560], [252, 500], [196, 440], [188, 380], [206, 280], [190, 90]]), tone)}
    ${path("M184 446L262 500 246 660H196z", dark)}
    ${path(blob([[182, 398, "corner"], [196, 458], [262, 520], [344, 574], [430, 600], [494, 596, "corner"], [490, 616, "corner"], [420, 620], [330, 598], [246, 546], [182, 480, "corner"]]), leather)}
    ${path(blob([[372, 482, "corner"], [414, 512], [474, 558], [494, 598, "corner"], [420, 600], [340, 572, "corner"]]), leather)}
    ${stroke("M196 392Q240 420 288 396", leather, 17)}${stroke("M204 392Q240 412 276 398", shade(leather, 0.5), 4)}${dot(290, 397, 9, GOLD)}
    ${stroke("M392 512Q432 548 462 560", shade(leather, 0.55), 7)}</g>`;
  return foot(-104, 62, shade(skin, -0.18), shade(look.cloth, -0.16), shade(deep, -0.2)) + foot(40, 128, skin, look.cloth, deep);
}

const PORTRAITS = new Set(["gele", "fila", "beads"]);
export function draw(look, options) {
  if (GARMENTS[look.shape]) return wearing(look, options);
  return PORTRAITS.has(look.shape) ? portrait(look, options) : look.shape === "bag" ? bag(look, options) : shoes(look, options);
}
export const svg = (inside, box = "0 0 600 800") => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${inside.replace(/\s*\n\s*/g, "")}</svg>\n`;
