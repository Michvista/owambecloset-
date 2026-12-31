// The request form. The item dialog and the window a friend's assistant opens both use it.
import { CLOSET } from "./closet-data.js";
import { openCloset } from "./calendar.js";
import { LEND_RULES } from "./closet.js";
import { readable } from "./dates.js";
import { el, field, showError } from "./dom.js";
import { newReference, requestLink } from "./links.js";
import { sharePanel } from "./share-panel.js";

/** "Gold gele" as it reads inside a sentence. */
export const midSentence = (name) => name[0].toLowerCase() + name.slice(1);

/** The item on a backdrop in its own colour. The bridge window passes a full address for the image. */
export function itemPicture(item, src = item.image) {
  const wall = el("div", { className: item.drawn ? "wall" : "wall photo" }, el("img", { src, alt: item.imageAlt }));
  if (item.ground) wall.style.setProperty("--ground", item.ground);
  return wall;
}

export function itemFacts(item) {
  const facts = [
    ["Fits", item.fits.join(", ")],
    ["Measures", item.measurements],
    ["Fabric", item.fabric],
    ["Care", item.care],
    ["Lending", LEND_RULES[item.lend]],
  ];
  return el("dl", { className: "facts" }, ...facts.flatMap(([term, value]) => [
    el("dt", { textContent: term }), el("dd", { textContent: value }),
  ]));
}

/** Check the dates again and make the link the borrower sends. */
export async function makeRequest({ itemId, from, to, name, note, home }) {
  const closet = await openCloset();
  const problem = closet.problem({ itemId, from, to });
  if (problem) return { ok: false, ...problem };
  const item = closet.item(itemId);
  const request = { ref: newReference(), itemId, from, to, name: name.trim(), note: (note || "").trim(), home };
  return {
    ok: true,
    ref: request.ref,
    item: item.name,
    from,
    to,
    link: requestLink(CLOSET.origin, request),
    message: `Hi ${CLOSET.owner}, please can I borrow your ${midSentence(item.name)}? I’d collect it ${readable(from)} and bring it back ${readable(to)}. Say yes or no here:`,
  };
}

export function sentPanel(made) {
  return el("section", { className: "sent" },
    el("h2", { textContent: `Now send it to ${CLOSET.owner}`, tabIndex: -1 }),
    el("p", { textContent: `${CLOSET.owner} hasn’t seen this yet. They open the link and say yes or no. Until then the dates are not held. Your reference is ${made.ref}.` }),
    sharePanel(made),
  );
}

/** `home` is the borrower's own closet when we know it. Otherwise the form asks. */
export function borrowForm({ item, from = "", to = "", name = "", home, onMade, onCancel }) {
  const collect = el("input", { type: "date", id: "borrow-from", name: "from", value: from, required: true });
  const bringBack = el("input", { type: "date", id: "borrow-to", name: "to", value: to, required: true });
  const who = el("input", { type: "text", id: "borrow-name", name: "name", value: name, maxLength: 40, autocomplete: "given-name", required: true });
  const note = el("input", { type: "text", id: "borrow-note", name: "note", maxLength: 200, autocomplete: "off" });
  const homes = el("select", { id: "borrow-home", name: "home" },
    el("option", { value: "", textContent: "I don’t have one" }),
    ...CLOSET.friends.map((friend) => el("option", { value: friend.origin, textContent: friend.name })));
  const problem = el("p", { className: "field-error", hidden: true, attrs: { role: "alert" } });
  const submit = el("button", { type: "submit", textContent: "Make my request" });
  const cancel = el("button", { type: "button", className: "quiet", textContent: "Don’t borrow it" });
  cancel.addEventListener("click", onCancel);
  const form = el("form", { noValidate: true, className: "borrow-form" },
    problem,
    el("div", { className: "pair" }, field("Collect on", collect), field("Bring back on", bringBack)),
    field("Your name", who, `Only ${CLOSET.owner} sees this, in the link you send.`),
    field(`Note to ${CLOSET.owner} (optional)`, note),
    home === undefined && field("Your own closet", homes, "The answer link opens there."),
    el("div", { className: "actions" }, submit, cancel));

  for (const input of [collect, bringBack, who]) input.addEventListener("input", () => showError(input, ""));
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const fields = { from: collect, to: bringBack, name: who };
    for (const input of Object.values(fields)) showError(input, "");
    problem.hidden = true;
    if (!who.value.trim()) {
      showError(who, `Add your name, so ${CLOSET.owner} knows who is asking.`);
      who.focus();
      return;
    }
    submit.disabled = true;
    const made = await makeRequest({
      itemId: item.id, from: collect.value, to: bringBack.value, name: who.value, note: note.value, home: home ?? homes.value,
    });
    submit.disabled = false;
    if (made.ok) {
      onMade(made);
      return;
    }
    if (fields[made.field]) {
      showError(fields[made.field], made.reason);
      fields[made.field].focus();
      return;
    }
    problem.textContent = made.reason;
    problem.hidden = false;
  });
  return form;
}
