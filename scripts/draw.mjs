// Draws an item on its hanger, for closets that have no photo of it yet.
const HANGER = `<path d="M100 30v-9c0-5 7-6 7-12a7 7 0 0 0-14 0" fill="none" stroke="#4a4550" stroke-width="3.5" stroke-linecap="round"/>`;
const BAR = `<path d="M100 30 52 60q-3 4 3 4h90q6 0 3-4z" fill="none" stroke="#4a4550" stroke-width="4" stroke-linejoin="round"/>`;
const CLIP = `<path d="M100 30v22" stroke="#4a4550" stroke-width="3.5"/><rect x="88" y="50" width="24" height="10" rx="3" fill="#4a4550"/>`;

// Each shape is [pieces of cloth, pieces of trim, drawn lines].
const SHAPES = {
  gown: [["M78 52q22 16 44 0l10 26q-6 20-10 40 20 90 32 162-54 16-108 0 12-72 32-162-4-20-10-40z"], ["M79 116h42v9H79z"], ["M100 128q-4 80-14 158", "M108 128q8 76 20 156"]],
  bubu: [["M80 50q20 16 40 0l56 58q6 10-4 18l-24 12 10 146q-58 12-116 0l10-146-24-12q-10-8-4-18z"], ["M80 50q20 16 40 0l3 6q-8 12-17 15v38q-6 6-12 0V71q-9-3-17-15z"], ["M66 138q-4 70-8 138", "M134 138q4 70 8 138"]],
  "iro and buba": [["M80 50q20 14 40 0l44 26 6 56-28 4-2 16H60l-2-16-28-4 6-56z", "M62 158h76l6 124q-44 10-88 0z"], ["M60 146h80v14H60z", "M30 126l28 4v7l-29-4z", "M170 126l-28 4v7l29-4z"], ["M112 160q8 60 4 124"]],
  "skirt and blouse": [["M80 50q20 14 40 0l26 14 12 40-20 8-8-14 4 50H66l4-50-8 14-20-8 12-40z", "M68 154h64q10 50 4 82l26 46q-62 14-124 0l26-46q-6-32 4-82z"], ["M66 146h68v10H66z"], ["M64 238q36 10 72 0"]],
  agbada: [["M78 50q22 14 44 0l62 34q6 90-6 156l-36 4q-42 8-84 0l-36-4Q10 174 16 84z", "M74 244h52l4 44h-22l-6-30h-4l-6 30H70z"], ["M78 50q22 14 44 0l4 8q-6 10-12 14v52q-14 12-28 0V72q-6-4-12-14z"], ["M52 78q-6 80-4 164", "M148 78q6 80 4 164"]],
  kaftan: [["M80 50q20 14 40 0l30 16 20 82-22 8-14-46 6 126H60l6-126-14 46-22-8 20-82z", "M72 240h56l4 48h-22l-6-34h-8l-6 34H68z"], ["M94 60h12v74H94z", "M80 50q20 14 40 0l2 6q-22 16-44 0z"], []],
  gele: [["M42 150q-6-62 58-82 64 20 58 82-24 40-58 40t-58-40z", "M52 104Q30 74 62 72q20 0 38 22 18-22 38-22 32 2 10 32-26 24-48 20-22 4-48-20z"], ["M46 158q54 26 108 0l-6 14q-48 22-96 0z"], ["M58 90q24 16 42 34 18-18 42-34", "M52 122q48 26 96 0"]],
  fila: [["M56 172q-4-78 26-92 46-14 60 20 8 26 2 72-44 14-88 0z"], ["M56 158q44 14 88 0v15q-44 14-88 0z"], ["M84 82q30 18 58 16"]],
  bag: [["M42 126h116q8 0 8 8v60q0 8-8 8H42q-8 0-8-8v-60q0-8 8-8z"], ["M42 126h116q8 0 8 8l-60 34q-6 4-12 0l-60-34q0-8 8-8z", "M94 158h12v16H94z"], []],
  shoes: [["M34 196q20 0 34-30l26 8q0 24-6 34H40q-12 0-6-12z", "M104 224q20 0 34-30l26 8q0 24-6 34h-48q-12 0-6-12z"], ["M84 190h10l-2 40h-8z", "M154 218h10l-2 40h-8z", "M60 158q14-10 34 2l-2 12q-16-8-34-2z", "M130 186q14-10 34 2l-2 12q-16-8-34-2z"], []],
  beads: [[], [], []],
};
const EXTRA = {
  bag: `<path d="M60 126Q58 62 100 58q42 4 40 68" fill="none" stroke="#4a4550" stroke-width="3" stroke-dasharray="6 3"/>`,
  shoes: `<path d="M100 58 78 160M100 58l48 130" fill="none" stroke="#4a4550" stroke-width="2"/>`,
};

const PATTERNS = {
  plain: () => "",
  sequin: (t) => `<pattern id="p" width="12" height="12" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="2.1" fill="${t}"/><circle cx="9" cy="9" r="1.3" fill="#fff"/></pattern>`,
  lace: (t) => `<pattern id="p" width="22" height="22" patternUnits="userSpaceOnUse"><g fill="none" stroke="${t}" stroke-width="2"><circle cx="11" cy="11" r="6"/><circle cx="11" cy="11" r="2"/><path d="M0 0q11 8 22 0M0 22q11-8 22 0"/></g></pattern>`,
  stripe: (t) => `<pattern id="p" width="22" height="22" patternUnits="userSpaceOnUse"><path d="M4 0v22" stroke="${t}" stroke-width="4"/><path d="M13 0v22" stroke="${t}" stroke-width="1.5"/></pattern>`,
  adire: (t) => `<pattern id="p" width="40" height="40" patternUnits="userSpaceOnUse"><g fill="none" stroke="${t}" stroke-width="2.4"><circle cx="20" cy="20" r="14" stroke-dasharray="4 3"/><circle cx="20" cy="20" r="8"/><circle cx="20" cy="20" r="2"/></g><path d="M0 0h5v5H0zM35 35h5v5h-5z" fill="${t}"/></pattern>`,
  ankara: (t) => `<pattern id="p" width="34" height="34" patternUnits="userSpaceOnUse"><path d="M17 2q8 8 0 15-8-7 0-15zM17 32q8-8 0-15-8 7 0 15zM2 17q8-8 15 0-7 8-15 0zM32 17q-8-8-15 0 7 8 15 0z" fill="${t}"/><circle cx="17" cy="17" r="3" fill="#fff"/><circle cx="0" cy="0" r="4" fill="#fff"/><circle cx="34" cy="34" r="4" fill="#fff"/></pattern>`,
};

function beads(cloth, trim) {
  const strand = (rx, ry, count, r) => Array.from({ length: count }, (_, i) => {
    const angle = Math.PI * (0.02 + (0.96 * i) / (count - 1));
    return `<circle cx="${(100 + rx * Math.cos(angle)).toFixed(1)}" cy="${(64 + ry * Math.sin(angle)).toFixed(1)}" r="${r}" fill="${i % 4 === 2 ? trim : cloth}" stroke="#0003"/>`;
  }).join("");
  return strand(30, 74, 21, 5.5) + strand(42, 112, 25, 7) + strand(52, 156, 27, 8.5);
}

export function drawItem({ type, drawing: { cloth, pattern, trim } }) {
  const [pieces, trims, lines] = SHAPES[type];
  const worn = !["gele", "fila", "bag", "shoes", "beads"].includes(type);
  const body = pieces.map((d) => `<path d="${d}" fill="${cloth}"/>${pattern === "plain" ? "" : `<path d="${d}" fill="url(#p)" opacity=".75"/>`}<path d="${d}" fill="none" stroke="#0004" stroke-width="1.5" stroke-linejoin="round"/>`).join("");
  const edges = trims.map((d) => `<path d="${d}" fill="${trim}" stroke="#0003"/>`).join("");
  const folds = lines.map((d) => `<path d="${d}" fill="none" stroke="#0004" stroke-width="2" stroke-linecap="round"/>`).join("");
  const art = type === "beads" ? beads(cloth, trim) : body + edges + folds;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 300"><defs>${PATTERNS[pattern](trim)}</defs>${HANGER}${worn || type === "beads" ? BAR : CLIP}${EXTRA[type] || ""}${art}</svg>\n`;
}

export function drawEmptyHanger() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 300">${HANGER}${BAR}</svg>\n`;
}

export function drawIcon({ wall, accent }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${wall}"/><path d="M32 28v-4c0-4 6-5 6-10a6 6 0 0 0-12 0M32 28 10 44q-3 5 3 5h38q6 0 3-5z" fill="none" stroke="${accent}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>\n`;
}
