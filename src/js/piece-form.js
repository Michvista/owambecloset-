// The form for one real piece of clothing. Adding to a closet and starting a closet both use it.
import { LEND_RULES, OCCASIONS, TYPES, itemProblems } from "./closet.js";
import { el, field, showError } from "./dom.js";

const LONGEST = 1400;
const text = (id, props = {}) => el("input", { type: "text", id, autocomplete: "off", ...props });
const pick = (id, options) => el("select", { id }, ...options.map(([value, label]) => el("option", { value, textContent: label })));
const list = (value) => [...new Set(value.split(",").map((part) => part.trim().toLowerCase()).filter(Boolean))];
const upper = (word) => word[0].toUpperCase() + word.slice(1);

/** A name nobody has yet: "Green gown" is green-gown, then green-gown-2. */
export function newId(name, taken = []) {
  const id = name.toLowerCase().normalize("NFD").replace(/['’\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").slice(0, 50).replace(/^-|-$/g, "") || "piece";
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
  return { blob, url: URL.createObjectURL(blob) };
}

/**
 * Fills in #photo-field and #words inside `form`. `taken` gives the ids already used.
 * `onPiece(item, photo)` gets a piece the build will accept. Call the returned function to empty the form.
 */
export function pieceForm(form, { button, taken, onPiece, onProblem = () => {} }) {
  let photo = null;
  const inputs = {
    photo: el("input", { type: "file", id: "photo", accept: "image/*" }),
    name: text("name", { maxLength: 80, placeholder: "Green sequin gown" }),
    type: pick("type", [["", "Choose one"], ...TYPES.map((type) => [type, upper(type)])]),
    colours: text("colours", { placeholder: "emerald, gold" }),
    fits: text("fits", { placeholder: "10, 12" }),
    measurements: text("measurements", { placeholder: "Bust 92cm, waist 76cm, length 150cm" }),
    fabric: text("fabric", { placeholder: "Sequin on net" }),
    care: text("care", { placeholder: "Dry clean only" }),
    lend: pick("lend", Object.entries(LEND_RULES)),
  };
  const occasions = OCCASIONS.map((name) => el("input", { type: "checkbox", value: name, defaultChecked: name === "owambe" }));
  const preview = el("div", { className: "wall", hidden: true });
  form.querySelector("#photo-field").append(preview, field("Photo", inputs.photo, "On a hanger or a bed, in daylight. No people or faces unless they agree."));
  form.querySelector("#words").append(
    field("What is it?", inputs.name), field("Kind", inputs.type),
    el("div", { className: "pair" }, field("Colours", inputs.colours, "Put a comma between them."), field("Sizes it fits", inputs.fits, "UK sizes, or one size.")),
    field("Measurements", inputs.measurements),
    el("div", { className: "pair" }, field("Fabric", inputs.fabric), field("Care", inputs.care)),
    field("Who can borrow it?", inputs.lend),
    el("fieldset", {}, el("legend", { textContent: "Good for" }), ...occasions.map((box) => el("label", {}, box, ` ${upper(box.value)}`))),
    el("button", { type: "submit", textContent: button }));

  inputs.photo.addEventListener("change", async () => {
    const [file] = inputs.photo.files;
    photo = null;
    preview.hidden = true;
    if (!file) return;
    try {
      photo = await ready(file);
      preview.replaceChildren(el("img", { src: photo.url, alt: "Your photo" }));
      preview.hidden = false;
      showError(inputs.photo, "");
    } catch {
      showError(inputs.photo, "This photo can’t be opened here. Try a JPEG or PNG.");
    }
  });
  for (const input of Object.values(inputs)) input.addEventListener("input", () => showError(input, ""));

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const value = (id) => inputs[id].value.trim();
    const id = newId(value("name"), taken());
    const item = {
      id, name: value("name"), type: value("type"), colours: list(value("colours")), fits: list(value("fits")), measurements: value("measurements"), fabric: value("fabric"), care: value("care"), lend: value("lend"),
      occasions: occasions.filter((box) => box.checked).map((box) => box.value), photo: photo && `img/${id}.jpg`, photoAlt: value("name"), out: [],
    };
    const plain = { type: "Choose what kind of thing it is.", measurements: "Add the measurements, so a friend knows if it fits.", fabric: "Add the fabric.", care: "Say how to clean it." };
    const problems = itemProblems(item);
    for (const [name, input] of Object.entries(inputs)) {
      const found = problems.find(([where]) => where === name);
      showError(input, found ? plain[name] ?? upper(found[1]) : "");
    }
    if (problems.length) {
      onProblem();
      inputs[problems[0][0]]?.focus();
      return;
    }
    onPiece(item, photo);
  });

  return () => {
    form.reset();
    photo = null;
    preview.hidden = true;
  };
}
