// The owner's page for adding a real piece of clothing. It writes the lines for closet.json and saves the photo.
import { CLOSET } from "./closet-data.js";
import { el, field } from "./dom.js";
import { pieceForm } from "./piece-form.js";

const $ = (id) => document.getElementById(id);

pieceForm($("piece"), {
  button: "Get it ready",
  taken: () => CLOSET.items.map((item) => item.id),
  onProblem: () => { $("ready").hidden = true; },
  onPiece: show,
});

function show(item, photo) {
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
      el("li", {}, el("a", { className: "button", href: photo.url, download: `${item.id}.jpg`, textContent: "Save the photo" }), " Then ", away(files, `put it in ${folder}/img`), "."),
      el("li", {}, copy, " Then ", away(closet, `open ${folder}/closet.json`), " and paste them right after \"items\": ["),
      el("li", {}, "Save. Your site builds again with the new piece on the rail. If something is wrong, the build says what.")),
    copied, field("The lines", box));
  $("ready").hidden = false;
  $("ready").querySelector("h2").focus();
}
