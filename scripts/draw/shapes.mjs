// Small helpers for drawing with curves. Points are [x, y] and "corner" points are [x, y, "corner"].
const r = (n) => Math.round(n * 10) / 10;
export const shade = (hex, by) => {
  const to = by < 0 ? 0 : 255;
  return `#${[1, 3, 5].map((at) => Math.round(parseInt(hex.slice(at, at + 2), 16) * (1 - Math.abs(by)) + to * Math.abs(by)).toString(16).padStart(2, "0")).join("")}`;
};
export const light = (hex) => [1, 3, 5].reduce((sum, at, i) => sum + parseInt(hex.slice(at, at + 2), 16) * [0.299, 0.587, 0.114][i], 0) / 255;

/** A smooth closed line through points. It turns sharply at corners. */
export function blob(points, closed = true) {
  const n = points.length;
  const at = (i) => (closed ? points[(i + n) % n] : points[Math.max(0, Math.min(n - 1, i))]);
  let d = `M${r(points[0][0])} ${r(points[0][1])}`;
  for (let i = 0; i < (closed ? n : n - 1); i += 1) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const out = b[2] === "corner" ? [b[0] + (c[0] - b[0]) / 3, b[1] + (c[1] - b[1]) / 3] : [b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6];
    const into = c[2] === "corner" ? [c[0] - (c[0] - b[0]) / 3, c[1] - (c[1] - b[1]) / 3] : [c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6];
    d += `C${r(out[0])} ${r(out[1])} ${r(into[0])} ${r(into[1])} ${r(c[0])} ${r(c[1])}`;
  }
  return closed ? `${d}Z` : d;
}
export const line = (points) => blob(points, false);

/** Both sides of a body from its right side. Each point is [distance from the middle, y]. */
export const both = (side, middle = 300) => blob([
  ...side.map(([x, y, turn]) => [middle + x, y, turn]),
  ...side.toReversed().map(([x, y, turn]) => [middle - x, y, turn]),
]);

/** An arm, a leg or a sleeve: a line with a width at each point. */
export function limb(points, flat = false) {
  const sides = [[], []];
  points.forEach(([x, y, w], i) => {
    const [px, py] = points[Math.max(0, i - 1)];
    const [nx, ny] = points[Math.min(points.length - 1, i + 1)];
    const long = Math.hypot(nx - px, ny - py) || 1;
    const [ax, ay] = [-(ny - py) / long, (nx - px) / long];
    const end = flat && (i === 0 || i === points.length - 1) ? "corner" : undefined;
    sides[0].push([x + ax * w / 2, y + ay * w / 2, end]);
    sides[1].push([x - ax * w / 2, y - ay * w / 2, end]);
  });
  return blob([...sides[0], ...sides[1].reverse()]);
}
export const mirror = (points) => points.map(([x, ...rest]) => [600 - x, ...rest]);
export const path = (d, fill, more = "") => `<path d="${d}" fill="${fill}" ${more}/>`;
export const stroke = (d, colour, width, more = "") => `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
export const dot = (x, y, size, fill) => `<circle cx="${r(x)}" cy="${r(y)}" r="${r(size)}" fill="${fill}"/>`;
