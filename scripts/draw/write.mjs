// Makes the sample closets' pictures from "look" in each closet.json:
//   npm run draw                     everything
//   npm run draw -- gold-gele ada    only these items, or a whole closet's line of clothes
// Needs three and Playwright's Chromium where Node can find them. The app itself needs neither.
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { STANDS } from "../../src/js/closet.js";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const HERE = path.dirname(fileURLToPath(import.meta.url));
const CLOSETS = path.resolve(HERE, "../../closets");
const THREE = path.resolve(path.dirname(require.resolve("three")), "..");
const only = process.argv.slice(2);
const AT_ONCE = 4;

const jobs = [];
for (const entry of (await readdir(CLOSETS, { withFileTypes: true })).filter((item) => item.isDirectory())) {
  const folder = path.join(CLOSETS, entry.name);
  const { items, theme, rail } = JSON.parse(await readFile(path.join(folder, "closet.json"), "utf8"));
  const drawn = items.filter((item) => item.look);
  if (rail) jobs.push({ name: entry.name, file: path.join(folder, rail), size: 1.5, of: { wall: theme.wall, looks: drawn.filter((item) => !STANDS.includes(item.type)).map((item) => item.look) } });
  for (const { id, look, photo } of drawn) jobs.push({ name: id, file: path.join(folder, photo), size: 1.25, of: look });
}
const wanted = jobs.filter((job) => !only.length || only.includes(job.name));

const PAGE = `<script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/":"/three/"}}</script>`;
const launch = () => chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
// One browser each: pages in the same browser wait for one another to draw.
await Promise.all(Array.from({ length: Math.min(AT_ONCE, wanted.length) }, async () => {
  const browser = await launch();
  for (let job = wanted.shift(); job; job = wanted.shift()) {
    const page = await browser.newPage();
    page.on("pageerror", (error) => console.error(job.name, error.message));
    await page.route("http://draw.local/**", (route) => {
      const { pathname } = new URL(route.request().url());
      if (pathname === "/") return route.fulfill({ contentType: "text/html", body: PAGE });
      const file = pathname.startsWith("/three/") ? path.join(THREE, pathname.slice(7)) : path.join(HERE, pathname);
      return route.fulfill({ path: file, contentType: "text/javascript" });
    });
    await page.goto("http://draw.local/");
    const { png } = await page.evaluate(async ({ of, size }) => (await import("/clothes.js")).picture(of, size), job);
    await mkdir(path.dirname(job.file), { recursive: true });
    await writeFile(job.file, Buffer.from(png.split(",")[1], "base64"));
    await page.close();
    console.log(`Made ${path.relative(CLOSETS, job.file)}`);
  }
  await browser.close();
}));
