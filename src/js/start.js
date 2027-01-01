// Makes a whole closet folder for somebody new: closet.json and its photos, in one .zip.
import { el, field, showError } from "./dom.js";
import { newId, pieceForm } from "./piece-form.js";
import { zip } from "./zip.js";

const $ = (id) => document.getElementById(id);
// Each wall is light enough for the dark ink on it, and each accent dark enough for white words.
const COLOURS = { Teal: ["#33a893", "#8a1440"], Coral: ["#f28a63", "#1d3a78"], Sky: ["#8fb4ee", "#7d1f4e"], Marigold: ["#f2b632", "#5b1d6e"], Rose: ["#f3a3bd", "#14524a"] };
const INK = "#2b0616";
const pieces = [];
let saved = true;

const inputs = {
  owner: el("input", { type: "text", id: "owner", maxLength: 40, autocomplete: "off", placeholder: "Kemi" }),
  area: el("input", { type: "text", id: "area", maxLength: 60, autocomplete: "off", placeholder: "Surulere" }),
  welcome: el("input", { type: "text", id: "welcome", maxLength: 160, autocomplete: "off", placeholder: "Six things I’ll lend, mostly lace." }),
};
const swatches = Object.entries(COLOURS).map(([name, [wall]], at) => {
  const radio = el("input", { type: "radio", name: "colour", value: name, checked: at === 3 });
  const label = el("label", {}, radio, ` ${name}`);
  label.style.setProperty("--wall", wall);
  return label;
});
$("about").append(
  el("div", { className: "pair" }, field("Your first name", inputs.owner), field("Your area", inputs.area, "The area only. Never your address.")),
  field("What’s in it?", inputs.welcome, "One line for the top of your page."),
  el("fieldset", { className: "swatches" }, el("legend", { textContent: "The wall behind your clothes" }), ...swatches));

const colours = () => COLOURS[document.querySelector("[name=colour]:checked").value];
const paint = () => {
  const [wall, accent] = colours();
  document.documentElement.style.setProperty("--wall", wall);
  document.documentElement.style.setProperty("--accent", accent);
};
$("closet").addEventListener("change", paint);
paint();
for (const input of Object.values(inputs)) input.addEventListener("input", () => { showError(input, ""); saved = pieces.length === 0; });
$("closet").addEventListener("submit", (event) => { event.preventDefault(); $("photo").focus(); });

const empty = pieceForm($("piece"), {
  button: "Hang it up",
  taken: () => pieces.map(({ item }) => item.id),
  onPiece(item, photo) {
    pieces.push({ item, photo });
    saved = false;
    empty();
    hang();
    $("hung-title").scrollIntoView({ block: "start" });
    $("hung-title").focus({ preventScroll: true });
  },
});

function hang() {
  const title = $("hung-title");
  title.tabIndex = -1;
  title.textContent = pieces.length ? `${pieces.length} ${pieces.length === 1 ? "piece" : "pieces"} hung up` : "Nothing is hung up yet";
  $("hung").replaceChildren(...pieces.map((piece) => {
    const off = el("button", { type: "button", className: "quiet", textContent: "Take it down", attrs: { "aria-label": `Take it down: ${piece.item.name}` } });
    off.addEventListener("click", () => { pieces.splice(pieces.indexOf(piece), 1); URL.revokeObjectURL(piece.photo.url); hang(); title.focus(); });
    return el("li", {}, el("div", { className: "wall" }, el("img", { src: piece.photo.url, alt: piece.item.photoAlt })),
      el("div", { className: "label" }, el("strong", { textContent: piece.item.name }), el("span", { textContent: `Fits ${piece.item.fits.join(", ")}` }), off));
  }));
  $("take-status").textContent = "";
}

/** What the build refuses in the words at the top of a closet file. */
const plain = (value) => value.trim().replace(/["“”{}\\]/g, "");

$("save").addEventListener("click", async () => {
  const say = { owner: "Add your first name.", area: "Add your area.", welcome: "Add one line about your closet." };
  const missing = Object.entries(inputs).filter(([name, input]) => { const gone = !plain(input.value); showError(input, gone ? say[name] : ""); return gone; });
  if (missing.length) return void missing[0][1].focus();
  if (!pieces.length) { $("take-status").textContent = "Hang up at least one piece first."; return; }
  const owner = plain(inputs.owner.value), id = newId(owner);
  const [wall, accent] = colours();
  const closet = { name: `${owner}’s closet`, owner, area: plain(inputs.area.value), welcome: plain(inputs.welcome.value), sample: false, friends: [], theme: { wall, ink: INK, accent }, items: pieces.map(({ item }) => item) };
  const files = [[`closets/${id}/closet.json`, new TextEncoder().encode(`${JSON.stringify(closet, null, 2)}\n`)]];
  for (const { item, photo } of pieces) files.push([`closets/${id}/${item.photo}`, new Uint8Array(await photo.blob.arrayBuffer())]);
  const href = URL.createObjectURL(zip(files));
  el("a", { href, download: `${id}-closet.zip` }).click();
  setTimeout(() => URL.revokeObjectURL(href), 60000);
  saved = true;
  $("take-status").textContent = `Saved ${id}-closet.zip.`;
  next(id);
});

function next(id) {
  const { source } = $("take").dataset;
  const away = (href, words) => el("a", { href, target: "_blank", rel: "noreferrer", textContent: words });
  const line = (...parts) => el("li", {}, ...parts);
  $("next").replaceChildren(
    el("h3", { textContent: "Put it online" }),
    el("ol", {},
      line(away(`${source}/fork`, "Copy this project"), " to your own GitHub."),
      line("Unzip the file, and ", away(`${source}#host-your-own-closet`, "add its folder"), ` to your copy, so you have closets/${id}.`),
      line(`Import your copy in Vercel. Set CLOSET to ${id}, and OWNER_PASSPHRASE to a long phrase only you know.`),
      line("Friends with a closet? Add each other, and your assistants can ask each other’s closets.")));
  $("next").hidden = false;
}

addEventListener("beforeunload", (event) => { if (!saved) event.preventDefault(); });
