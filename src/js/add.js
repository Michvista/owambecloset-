// The owner's form for adding a real piece of clothing. It writes the lines for closet.json and saves the photo.
import { CLOSET } from "./closet-data.js";
import { LEND_RULES, OCCASIONS, TYPES, itemProblems } from "./closet.js";
import { el, field, showError } from "./dom.js";

const $ = (id) => document.getElementById(id);
const LONGEST = 1400;
const text = (id, props = {}) => el("input", { type: "text", id, autocomplete: "off", ...props });
const pick = (id, options) => el("select", { id }, ...options.map(([value, label]) => el("option", { value, textContent: label })));
const list = (value) => [...new Set(value.split(",").map((part) => part.trim().toLowerCase()).filter(Boolean))];
let photo = null;

/** A name nobody in the closet has yet: "Green gown" is green-gown, then green-gown-2. */
export function newId(name, taken) {
  const id = name.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "piece";
  let at = 1;
  while (taken.includes(at === 1 ? id : `${id}-${at}`)) at += 1;
  return at === 1 ? id : `${id}-${at}`;
}

/** Drawn again as a smaller JPEG, which also leaves out where the photo was taken. */
async function ready(file) {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, LONGEST / Math.max(bitmap.width, bitmap.height));
  const canvas = el("canvas", { width: Math.round(bitmap.width * scale), height: Math.round(bitmap.height * scale) });
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#fff";
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((done) => canvas.toBlob(done, "image/jpeg", 0.85));
  if (!blob) throw new Error("no picture");
  return URL.createObjectURL(blob);
}

const inputs = {
  photo: el("input", { type: "file", id: "photo", accept: "image/*" }),
  name: text("name", { maxLength: 80, placeholder: "Green sequin gown" }),
  type: pick("type", [["", "Choose one"], ...TYPES.map((type) => [type, type[0].toUpperCase() + type.slice(1)])]),
  colours: text("colours", { placeholder: "emerald, gold" }),
  fits: text("fits", { placeholder: "10, 12" }),
  measurements: text("measurements", { placeholder: "Bust 92cm, waist 76cm, length 150cm" }),
  fabric: text("fabric", { placeholder: "Sequin on net" }),
  care: text("care", { placeholder: "Dry clean only" }),
  lend: pick("lend", Object.entries(LEND_RULES)),
};
const occasions = OCCASIONS.map((name) => el("input", { type: "checkbox", value: name, checked: name === "owambe" }));

const preview = el("div", { className: "wall photo", hidden: true });
$("photo-field").append(preview, field("Photo", inputs.photo, "On a hanger or a bed, in daylight. No people or faces unless they agree."));
$("words").append(
  field("What is it?", inputs.name), field("Kind", inputs.type),
  el("div", { className: "pair" }, field("Colours", inputs.colours, "Put a comma between them."), field("Sizes it fits", inputs.fits, "UK sizes, or one size.")),
  field("Measurements", inputs.measurements),
  el("div", { className: "pair" }, field("Fabric", inputs.fabric), field("Care", inputs.care)),
  field("Who can borrow it?", inputs.lend),
  el("fieldset", {}, el("legend", { textContent: "Good for" }), ...occasions.map((box) => el("label", {}, box, ` ${box.value[0].toUpperCase()}${box.value.slice(1)}`))),
  el("button", { type: "submit", textContent: "Get it ready" }));

inputs.photo.addEventListener("change", async () => {
  const [file] = inputs.photo.files;
  if (photo) URL.revokeObjectURL(photo);
  photo = null;
  preview.hidden = true;
  if (!file) return;
  try {
    photo = await ready(file);
    preview.replaceChildren(el("img", { src: photo, alt: "Your photo" }));
    preview.hidden = false;
    showError(inputs.photo, "");
  } catch {
    showError(inputs.photo, "This photo can’t be opened here. Try a JPEG or PNG.");
  }
});
for (const input of Object.values(inputs)) input.addEventListener("input", () => showError(input, ""));

$("piece").addEventListener("submit", (event) => {
  event.preventDefault();
  const value = (id) => inputs[id].value.trim();
  const id = newId(value("name"), CLOSET.items.map((item) => item.id));
  const item = {
    id, name: value("name"), type: value("type"), colours: list(value("colours")), fits: list(value("fits")), measurements: value("measurements"), fabric: value("fabric"), care: value("care"), lend: value("lend"),
    occasions: occasions.filter((box) => box.checked).map((box) => box.value), photo: photo && `img/${id}.jpg`, photoAlt: value("name"), out: [],
  };
  const plain = { type: "Choose what kind of thing it is.", measurements: "Add the measurements, so a friend knows if it fits.", fabric: "Add the fabric.", care: "Say how to clean it." };
  const problems = itemProblems(item);
  $("ready").hidden = true;
  for (const [name, input] of Object.entries(inputs)) {
    const found = problems.find(([where]) => where === name);
    showError(input, found ? plain[name] ?? found[1][0].toUpperCase() + found[1].slice(1) : "");
  }
  if (problems.length) {
    inputs[problems[0][0]]?.focus();
    return;
  }
  show(item);
});

function show(item) {
  const { files, closet, folder } = $("ready").dataset;
  const lines = `${JSON.stringify(item, null, 2).replace(/^/gm, "    ")},`;
  const box = el("textarea", { id: "lines", rows: 12, readOnly: true, value: lines, spellcheck: false });
  const copied = el("p", { attrs: { role: "status" } });
  const copy = el("button", { type: "button", textContent: "Copy the lines" });
  copy.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(lines); copied.textContent = "Copied."; } catch { box.select(); copied.textContent = "Select the lines and copy them."; }
  });
  const away = (href, words) => el("a", { href, target: "_blank", rel: "noreferrer", textContent: words });
  $("ready").replaceChildren(
    el("h2", { textContent: `${item.name} is ready`, tabIndex: -1 }),
    el("ol", {},
      el("li", {}, el("a", { className: "button", href: photo, download: `${item.id}.jpg`, textContent: "Save the photo" }), " Then ", away(files, `put it in ${folder}/img`), "."),
      el("li", {}, copy, " Then ", away(closet, `open ${folder}/closet.json`), " and paste them right after \"items\": ["),
      el("li", {}, "Save. Your site builds again with the new piece on the rail. If something is wrong, the build says what.")),
    copied, field("The lines", box));
  $("ready").hidden = false;
  $("ready").querySelector("h2").focus();
}
