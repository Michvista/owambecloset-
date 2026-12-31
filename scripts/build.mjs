// Build one closet into a folder that any static host can serve.
//   node scripts/build.mjs --closet ada --mode live --out public
// On Vercel, CLOSET sets the closet. The three closets share code, never calendars or requests.
import { spawnSync } from "node:child_process";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { LEND_RULES, OCCASIONS, STANDS, TYPES } from "../src/js/closet.js";
import { isDate } from "../src/js/dates.js";
import { SKINS, svg, wearing } from "./draw/figures.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SKILL = path.join(ROOT, "vendor/agentify-website");
const SOURCE = "https://github.com/Michvista/owambecloset-";
const OTARI = "https://api.otari.ai/api/v1";
const readJson = async (file) => JSON.parse(await readFile(path.join(ROOT, file), "utf8"));
const networkName = (id) => `${id.replaceAll("-", "_")}_closet`;
const escapeHtml = (text) => String(text).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const fill = (template, values) => template.replace(/\{\{(\w+)\}\}/g, (_, name) => {
  if (!(name in values)) throw new Error(`The template asks for {{${name}}}, which the build does not set.`);
  return values[name];
});

/** The browser tab's icon: a hanger in the closet's colours. */
const icon = ({ wall, ink }) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="${wall}"/><path d="M13 9a3 3 0 1 1 4 2.8c-.7.3-1 .8-1 1.6v1L27 22.500H5l11-8.100" fill="none" stroke="${ink}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/**
 * Who stands at the top of the page. A sample closet gets drawn people, styled with the gele, beads and fila that the
 * closet also lends. A real closet gets its own photos.
 */
async function lineup(closet, items, out) {
  const worn = closet.items.filter((item) => !STANDS.includes(item.type));
  if (!worn.every((item) => item.look)) return items.filter((item) => !STANDS.includes(item.type)).slice(0, 5).map((item) => `<img class="photo" src="${item.image}" alt="">`).join("");
  const has = (type) => closet.items.find((item) => item.type === type)?.look;
  await mkdir(path.join(out, "img/party"), { recursive: true });
  const people = await Promise.all(worn.map(async ({ id, look }, at) => {
    const man = ["agbada", "kaftan"].includes(look.shape);
    const add = man ? { fila: has("fila") } : { gele: at % 4 === 1 && look.weave !== "ankara" ? has("gele") : undefined, beads: at % 3 !== 2 && look.shape !== "bubu" ? has("beads") : undefined };
    await writeFile(path.join(out, `img/party/${id}.svg`), svg(wearing(look, { skin: SKINS[(at * 2 + 1) % SKINS.length], add }), "0 -50 600 850"));
    return `<img src="img/party/${id}.svg" alt="" width="600" height="850">`;
  }));
  return people.join("");
}

/** Problems with a closet file, in words its owner can act on. */
export function closetProblems(closet) {
  const problems = [];
  const ids = new Set();
  for (const word of ["name", "owner", "area", "welcome"]) {
    if (!closet[word] || /["{}\\]/.test(closet[word])) problems.push(`"${word}" is missing or has a quote, brace or backslash in it.`);
  }
  for (const item of closet.items) {
    const at = `Item "${item.id}"`;
    if (!/^[a-z0-9-]+$/.test(item.id || "")) problems.push(`${at}: use small letters, numbers and dashes in the id.`);
    if (ids.has(item.id)) problems.push(`${at}: two items have this id.`);
    ids.add(item.id);
    for (const word of ["name", "measurements", "fabric", "care"]) if (!item[word]) problems.push(`${at}: "${word}" is missing.`);
    if (item.name?.length > 80) problems.push(`${at}: the name is longer than 80 letters.`);
    if (!TYPES.includes(item.type)) problems.push(`${at}: "type" must be one of ${TYPES.join(", ")}.`);
    if (!Object.hasOwn(LEND_RULES, item.lend)) problems.push(`${at}: "lend" must be anyone or ask.`);
    if (!item.colours?.length || !item.fits?.length) problems.push(`${at}: add at least one colour and one size.`);
    for (const occasion of item.occasions || []) if (!OCCASIONS.includes(occasion)) problems.push(`${at}: "${occasion}" is not an occasion.`);
    for (const out of item.out || []) if (!isDate(out.from) || !isDate(out.to) || out.from > out.to) problems.push(`${at}: check its "out" dates.`);
    if (!item.photo) problems.push(`${at}: add a photo.`);
  }
  return problems;
}

function originOf(id, origins, mode) {
  let origin = origins[mode]?.[id];
  if (!origin) throw new Error(`closets/origins.json has no ${mode} address for "${id}".`);
  origin = new URL(origin).origin;
  if (mode === "live" && !origin.startsWith("https://")) throw new Error(`The live address for "${id}" must start with https://.`);
  return origin;
}

function manifest({ closet, network, accent, friends, hocon }) {
  return {
    brand: closet.name,
    networks: [{ name: network, front_man: "front", hocon: `./${network}.network.json`, description: hocon.description, tags: ["agentified-website"], sample_queries: hocon.queries }],
    llm_router: { base_url: OTARI, mock: false, byok_router: OTARI },
    allowed_peers: friends.map((friend) => friend.origin),
    peer_policy: { mode: "closed", deny_origins: [], note: "Contacts only the friends' closets in allowed_peers, after the visitor agrees." },
    agent_mcp: { protocol: "nsdeploy-agent-mcp/v1", network, front_man: "front", available: false, reason: "This is a static bundle; a public MCP facade requires an application host." },
    theme: { primary: accent },
    linking: { protocol: "nsdeploy-link/v1", exports: [{ network, front_man: "front", aliases: [network, "front"], url: network }], imports: [], link_updates: { mode: "browser-local" } },
    deployment: { mode: "static", self_contained_runtime: true, browser_mock: false, direct_byok: true, direct_mcp_requires_cors: true, public_mcp_facade: false },
    actions: {
      version: 1,
      module: "./site-actions.js",
      bridge: "./bridge/action-bridge.html",
      agentTools: ["read_my_details", "search_items", "check_dates", "request_borrow", "borrow_from_friend"],
    },
  };
}

export async function build({ id, mode, out }) {
  const closet = await readJson(`closets/${id}/closet.json`);
  const problems = closetProblems(closet);
  if (problems.length) throw new Error(`closets/${id}/closet.json needs fixing:\n- ${problems.join("\n- ")}`);
  const origins = await readJson("closets/origins.json");
  const origin = originOf(id, origins, mode);
  const network = networkName(id);
  const friends = await Promise.all(closet.friends.map(async (friend) => {
    const { name, owner, area, theme, items } = await readJson(`closets/${friend}/closet.json`);
    const home = originOf(friend, origins, mode);
    return { id: friend, name, owner, area, theme, items: items.filter((item) => !STANDS.includes(item.type)).slice(0, 4), origin: home, url: `${home}/${networkName(friend)}` };
  }));
  const urls = friends.map((friend) => friend.url);

  await rm(out, { recursive: true, force: true });
  await mkdir(path.join(out, "img"), { recursive: true });
  await cp(path.join(ROOT, "src"), out, { recursive: true, filter: (file) => !file.endsWith("network.hocon") });
  await cp(path.join(SKILL, "runtime"), path.join(out, "runtime"), { recursive: true });

  // "look" is how a sample item was drawn. A real item has a photo and no "look".
  const items = await Promise.all(closet.items.map(async ({ look, photo, photoAlt, ...item }) => {
    const image = `img/${item.id}${path.extname(photo)}`;
    await cp(path.join(ROOT, "closets", id, photo), path.join(out, image));
    return { ...item, image, imageAlt: photoAlt || `${closet.owner}'s ${item.name}`, drawn: Boolean(look), ground: look?.ground };
  }));
  // A few pictures of each friend's clothes are copied in, so showing them never contacts the friend's site.
  const peeks = await Promise.all(friends.map((friend) => Promise.all(friend.items.map(async ({ id: item, photo, look }) => {
    const image = `img/friends/${friend.id}-${item}${path.extname(photo)}`;
    await mkdir(path.join(out, "img/friends"), { recursive: true });
    await cp(path.join(ROOT, "closets", friend.id, photo), path.join(out, image));
    return `<span class="${look ? "" : "photo"}" style="--ground: ${look?.ground ?? friend.theme.wall}"><img src="${image}" alt="" loading="lazy"></span>`;
  }))));
  await writeFile(path.join(out, "img/icon.svg"), icon(closet.theme));
  const data = { id, name: closet.name, owner: closet.owner, area: closet.area, origin, friends: friends.map(({ name, origin: home }) => ({ name, origin: home })), items };
  await writeFile(path.join(out, "js/closet-data.js"), `// Written by scripts/build.mjs from closets/${id}/closet.json.\nexport const CLOSET = ${JSON.stringify(data, null, 2)};\n`);
  const { wall, floor, ink, accent } = closet.theme;
  await writeFile(path.join(out, "theme.css"), `:root { --wall: ${wall}; --floor: ${floor}; --ink: ${ink}; --accent: ${accent}; }\n`);

  const names = friends.map((friend) => friend.name).join(" or ");
  const page = {
    name: escapeHtml(closet.name), owner: escapeHtml(closet.owner), welcome: escapeHtml(closet.welcome), friends: escapeHtml(names), bothFriends: escapeHtml(friends.map((friend) => friend.name).join(" and ")), wall, network, source: SOURCE,
    lineup: await lineup(closet, items, out),
    doors: friends.map((friend, at) => `<a class="door" href="${friend.origin}/" style="--wall: ${friend.theme.wall}"><span class="peek">${peeks[at].join("")}</span><strong>${escapeHtml(friend.name)}</strong><span>${escapeHtml(friend.area)}</span></a>`).join("\n    "),
    sampleNote: closet.sample ? `<p class="sample">Sample closet. ${escapeHtml(closet.owner)} and these clothes are made up, and the pictures are drawings.</p>` : "",
  };
  for (const file of ["index.html", "owner.html"]) await writeFile(path.join(out, file), fill(await readFile(path.join(ROOT, "src", file), "utf8"), page));

  const hocon = fill(await readFile(path.join(ROOT, "src/network.hocon"), "utf8"), {
    name: closet.name,
    network,
    friends: friends.map((friend) => friend.name).join(" and "),
    friendTools: friends.map((friend) => new URL(friend.url).pathname.slice(1)).join(" and "),
    linkLabels: JSON.stringify(Object.fromEntries(friends.map((friend) => [friend.url, friend.name]))),
    askerTools: JSON.stringify(["website_read_my_details", ...urls]),
  });
  await writeFile(path.join(out, `${network}.hocon`), hocon);
  const queries = JSON.parse(`[${/"sample_queries": \[([\s\S]*?)\]/.exec(hocon)[1]}]`);
  const description = `Ask ${closet.name} for something to wear, and ask friends' closets too.`;
  await writeFile(path.join(out, "agent-manifest.json"), `${JSON.stringify(manifest({ closet, network, accent, friends, hocon: { queries, description } }), null, 2)}\n`);
  await writeFile(path.join(out, "links.json"), `${JSON.stringify({ version: 1, networks: { [network]: {} } }, null, 2)}\n`);

  const tool = [path.join(SKILL, "scripts/build_network.mjs"), path.join(out, `${network}.hocon`), "--manifest", path.join(out, "agent-manifest.json")];
  for (const args of [tool, [...tool, "--check"]]) {
    const { status, stdout, stderr } = spawnSync(process.execPath, args, { encoding: "utf8" });
    const notes = `${stdout}${stderr}`.split("\n").filter((line) => /^(ERROR|WARNING|FAILED)/.test(line));
    if (notes.length) console.log(notes.join("\n"));
    if (status !== 0) throw new Error(`The official build tool refused ${network}.`);
  }
  console.log(`Built ${closet.name} for ${origin}`);
  return { origin, network };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values } = parseArgs({ options: { closet: { type: "string" }, mode: { type: "string", default: "live" }, out: { type: "string" } } });
  const id = values.closet || process.env.CLOSET;
  if (!id) throw new Error("Say which closet to build: --closet ada, or set CLOSET.");
  const out = path.resolve(ROOT, values.out || (values.mode === "live" ? "public" : `dist/${id}`));
  if (!out.startsWith(ROOT + path.sep)) throw new Error("Build into a folder inside this project.");
  await build({ id, mode: values.mode, out });
}
