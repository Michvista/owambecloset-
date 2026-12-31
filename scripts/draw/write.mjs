// Draws the sample closets' clothes from "look" in each closet.json:  npm run draw
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { draw, SKINS, svg } from "./figures.mjs";

const closets = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../closets");
let person = 0;
for (const closet of (await readdir(closets, { withFileTypes: true })).filter((entry) => entry.isDirectory())) {
  const { items } = JSON.parse(await readFile(path.join(closets, closet.name, "closet.json"), "utf8"));
  await mkdir(path.join(closets, closet.name, "img"), { recursive: true });
  for (const { id, look } of items) {
    if (look) await writeFile(path.join(closets, closet.name, `img/${id}.svg`), svg(draw(look, { skin: SKINS[person++ % SKINS.length] })));
  }
}
console.log(`Drew ${person} things.`);
