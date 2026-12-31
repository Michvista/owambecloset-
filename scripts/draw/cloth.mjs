// Fabrics, as flat repeating patterns: adire, aso oke, ankara, lace, sequins and the plain ones.
import { dot, light, path, shade, stroke } from "./shapes.mjs";

const tile = (id, w, h, body, turn = "") => `<pattern id="${id}" width="${w}" height="${h}" patternUnits="userSpaceOnUse" ${turn && `patternTransform="${turn}"`}>${body}</pattern>`;
const flower = (x, y, size, fill, petals = 6) => Array.from({ length: petals }, (_, i) => {
  const a = (i / petals) * Math.PI * 2;
  return dot(x + Math.cos(a) * size, y + Math.sin(a) * size, size * 0.52, fill);
}).join("");

const WEAVES = {
  adire: (id, c, t) => tile(id, 72, 72, `<rect width="72" height="72" fill="${c}"/>
    <g fill="none" stroke="${t}" stroke-width="3">${[6, 14, 22].map((r) => `<circle cx="36" cy="36" r="${r}" stroke-dasharray="${r > 10 ? "4 3.400" : "none"}"/>`).join("")}<path d="M0 0l12 12M72 0L60 12M0 72l12-12M72 72L60 60M36 0v8M36 72v-8M0 36h8M72 36h-8"/></g>
    ${[[0, 0], [72, 0], [0, 72], [72, 72]].map(([x, y]) => dot(x, y, 7, t)).join("")}`),
  asooke: (id, c, t) => tile(id, 46, 40, `<rect width="46" height="40" fill="${c}"/>
    <rect x="4" width="9" height="40" fill="${t}"/><rect x="16" width="2.500" height="40" fill="${t}"/><rect x="36" width="2.500" height="40" fill="${shade(c, -0.35)}"/>
    ${path("M27 8l5 7-5 7-5-7z", t)}${path("M8.500 26l3 4-3 4-3-4z", shade(c, -0.25))}`),
  ankara: (id, c, t) => {
    const deep = shade(c, -0.62);
    return tile(id, 104, 104, `<rect width="104" height="104" fill="${c}"/>
      ${[[52, 52], [0, 0], [104, 0], [0, 104], [104, 104]].map(([x, y]) => `${dot(x, y, 34, deep)}${dot(x, y, 27, t)}${dot(x, y, 18, "#fff6e6")}${dot(x, y, 12, c)}${dot(x, y, 5, deep)}
      ${Array.from({ length: 12 }, (_, i) => dot(x + Math.cos(i * Math.PI / 6) * 30.500, y + Math.sin(i * Math.PI / 6) * 30.500, 2, "#fff6e6")).join("")}`).join("")}
      ${[[52, 0], [0, 52], [104, 52], [52, 104]].map(([x, y]) => path(`M${x} ${y - 11}l9 11-9 11-9-11z`, t)).join("")}`);
  },
  lace: (id, c, t) => tile(id, 54, 54, `<rect width="54" height="54" fill="${c}"/><g opacity=".9">
    ${flower(27, 27, 9, t)}${dot(27, 27, 3.500, shade(c, -0.2))}${[[0, 0], [54, 0], [0, 54], [54, 54]].map(([x, y]) => flower(x, y, 6, t, 5)).join("")}
    ${[[27, 2], [2, 27], [52, 27], [27, 52]].map(([x, y]) => dot(x, y, 2.600, t)).join("")}</g>`),
  sequin: (id, c, t) => {
    const [a, b] = light(c) < 0.25 ? [shade(c, 0.2), shade(c, 0.55)] : [shade(c, -0.28), t];
    return tile(id, 24, 20, `<rect width="24" height="20" fill="${c}"/>
      ${[[0, 0], [24, 0], [12, 10], [0, 20], [24, 20]].map(([x, y]) => stroke(`M${x - 11} ${y}a11 9 0 0 0 22 0`, a, 1.800)).join("")}${dot(12, 5, 2.200, b)}${dot(0, 15, 1.400, b)}${dot(24, 15, 1.400, b)}`);
  },
  brocade: (id, c, t) => tile(id, 48, 64, `<rect width="48" height="64" fill="${c}"/><g opacity=".5">${path("M24 8l8 12-8 12-8-12z", t)}${path("M0 40l8 12-8 12-8-12zM48 40l8 12-8 12-8-12z", t)}${dot(0, 20, 2.500, t)}${dot(48, 20, 2.500, t)}${dot(24, 52, 2.500, t)}</g>`),
  beaded: (id, c) => tile(id, 34, 58, `<rect width="34" height="58" fill="${c}"/>${[0, 1, 2, 3, 4].map((i) => dot(8, 6 + i * 10, 3.400 - i * 0.500, i % 2 ? "#b99a5b" : "#fff")).join("")}${[0, 1, 2, 3].map((i) => dot(25, 32 + i * 8, 2.800 - i * 0.500, i % 2 ? "#fff" : "#c9ab6d")).join("")}`),
};

/** The pattern for one fabric, or a plain colour. Returns [definition, fill]. */
export function cloth(id, { weave, cloth: colour, trim }) {
  const make = WEAVES[weave];
  return make ? [make(id, colour, trim), `url(#${id})`] : ["", colour];
}
/** Cloth that shines gets long light shapes. */
export const SHINES = new Set(["silk", "satin", "velvet", "metallic"]);
