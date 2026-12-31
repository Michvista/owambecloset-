// Which plain colour each party colour belongs to, so "green" finds emerald.
const FAMILIES = {
  green: ["emerald", "olive", "sage", "mint", "lime", "forest", "bottle"],
  blue: ["navy", "royal", "sky", "indigo", "cobalt", "adire"],
  teal: ["turquoise", "aqua"],
  red: ["burgundy", "wine", "crimson", "maroon"],
  pink: ["fuchsia", "magenta", "blush", "rose"],
  purple: ["lilac", "lavender", "plum", "violet", "aubergine"],
  orange: ["coral", "peach", "burnt", "rust"],
  yellow: ["mustard", "lemon"],
  gold: ["champagne", "bronze"],
  silver: ["grey", "gray"],
  brown: ["chocolate", "coffee"],
  white: ["ivory", "cream"],
  black: [],
};

const words = (text) => String(text).toLowerCase().match(/[a-z]+/g) || [];

function families(colour) {
  const found = new Set();
  for (const word of words(colour)) {
    for (const [family, shades] of Object.entries(FAMILIES)) {
      if (word === family || shades.includes(word)) found.add(family);
    }
  }
  // "rose gold" is gold and "burnt orange" is orange: the last plain colour named wins.
  const plain = words(colour).filter((word) => Object.hasOwn(FAMILIES, word));
  return plain.length ? new Set([plain.at(-1)]) : found;
}

/** "exact", "same family", or null when the item has nothing near the colour asked for. */
export function colourMatch(asked, colours) {
  const askedWords = words(asked);
  const plainOnly = askedWords.length === 1 && Object.hasOwn(FAMILIES, askedWords[0]);
  const wanted = families(asked);
  let near = null;
  for (const colour of colours) {
    const has = words(colour);
    const shared = askedWords.filter((word) => has.includes(word));
    const named = shared.some((word) => plainOnly || !Object.hasOwn(FAMILIES, word));
    if (askedWords.length && (shared.length === askedWords.length || named)) return "exact";
    if ([...families(colour)].some((family) => wanted.has(family))) near = "same family";
  }
  return near;
}
