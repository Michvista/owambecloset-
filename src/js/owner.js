// The owner's side: answer a request link, and see or clear what is out.
import { CLOSET } from "./closet-data.js";
import { changeCalendar, openCloset } from "./calendar.js";
import { itemPicture, midSentence } from "./borrow-form.js";
import { readable } from "./dates.js";
import { el, field, showError } from "./dom.js";
import { answerLink, readRequest } from "./links.js";
import { sharePanel } from "./share-panel.js";

const $ = (id) => document.getElementById(id);
const REMEMBERED = "owambe-closet-passphrase";

function passphraseField() {
  const input = el("input", { type: "password", id: "passphrase", autocomplete: "current-password", value: sessionStorage.getItem(REMEMBERED) || "" });
  return { input, wrap: field("Owner passphrase", input, "Only you can change this calendar. It is remembered until you close this tab.") };
}

function answered(request, item, yes) {
  const reply = { ref: request.ref, yes, item: item.name, owner: CLOSET.owner, closet: CLOSET.origin, from: request.from, to: request.to };
  const message = yes
    ? `Yes ${request.name}, you can borrow my ${midSentence(item.name)}. Collect ${readable(request.from)}, bring it back ${readable(request.to)}.`
    : `Sorry ${request.name}, I can’t lend my ${midSentence(item.name)} this time.`;
  const box = $("request");
  box.replaceChildren(
    el("h2", { textContent: yes ? "You said yes" : "You said no", tabIndex: -1 }),
    el("p", { textContent: `${yes ? "The dates now show as out in your closet. " : "Nothing changed in your calendar. "}Tell ${request.name}:` }),
    sharePanel({ message, link: request.home && answerLink(request.home, reply) }));
  box.querySelector("h2").focus();
}

/** A closet with no calendar store: the owner adds the dates to the closet file. */
function byHand(request, item) {
  $("request").append(el("div", { className: "by-hand" },
    el("p", { textContent: `This closet has no calendar store, so friends would still see the ${midSentence(item.name)} as free. Add this to its "out" list in closet.json and publish again:` }),
    el("pre", { textContent: JSON.stringify({ from: request.from, to: request.to }) })));
}

async function showRequest() {
  const box = $("request");
  const request = readRequest(location.hash, CLOSET.friends.map((friend) => friend.origin));
  box.hidden = !location.hash.startsWith("#request=");
  if (box.hidden) return;
  if (!request || !CLOSET.items.some((item) => item.id === request.itemId)) {
    box.replaceChildren(el("h2", { textContent: "This request link is not complete" }), el("p", { textContent: "Ask your friend to copy the whole link and send it again." }));
    return;
  }
  const closet = await openCloset();
  const item = closet.item(request.itemId);
  const already = closet.loans.some((loan) => loan.ref === request.ref);
  const problem = already ? null : closet.problem(request);
  const { input, wrap } = passphraseField();
  const yes = el("button", { type: "submit", textContent: "Yes, lend it", disabled: Boolean(problem) });
  const no = el("button", { type: "button", className: "quiet", textContent: "No, not this time" });
  no.addEventListener("click", () => answered(request, item, false));
  const form = el("form", { noValidate: true }, !problem && wrap, el("div", { className: "actions" }, yes, no));
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    yes.disabled = true;
    const result = await changeCalendar(input.value, { action: "hold", ref: request.ref, itemId: item.id, from: request.from, to: request.to });
    yes.disabled = false;
    if (result.ok) {
      sessionStorage.setItem(REMEMBERED, input.value);
      answered(request, item, true);
      await showLoans();
    } else if (result.status === 503) {
      box.querySelector(".by-hand")?.remove();
      byHand(request, item);
    } else {
      showError(input, result.reason);
      input.focus();
    }
  });
  box.replaceChildren(
    el("div", { className: "asked" },
      itemPicture(item),
      el("div", { className: "words" },
        el("h2", { textContent: `${request.name} wants to borrow your ${midSentence(item.name)}` }),
        el("p", { className: "when", textContent: `${readable(request.from)} to ${readable(request.to)}` }),
        request.note && el("blockquote", { textContent: request.note }),
        el("p", { className: "hint", textContent: `Reference ${request.ref}. Anyone can type a name into a request, so check that the message came from ${request.name}.` }),
        already && el("p", { textContent: "You already said yes to this one." }),
        problem && el("p", { className: "field-error", textContent: problem.reason }),
        form)));
}

async function showLoans() {
  const closet = await openCloset();
  const list = $("loans");
  const status = $("loans-status");
  if (!closet.calendarRead) {
    status.textContent = "The calendar could not be read. Reload in a minute.";
    return;
  }
  status.textContent = closet.loans.length ? "" : "Nothing is out from accepted requests.";
  list.replaceChildren(...closet.loans.map((loan) => {
    const back = el("button", { type: "button", className: "quiet", textContent: "It’s back" });
    back.addEventListener("click", async () => {
      const passphrase = $("passphrase")?.value || sessionStorage.getItem(REMEMBERED) || prompt("Owner passphrase") || "";
      const result = await changeCalendar(passphrase, { action: "clear", ref: loan.ref });
      if (!result.ok) {
        status.textContent = result.reason;
        return;
      }
      sessionStorage.setItem(REMEMBERED, passphrase);
      await showLoans();
      status.textContent = "Cleared. It shows as free again.";
    });
    const item = closet.item(loan.itemId);
    return el("li", {},
      item && el("img", { src: item.image, alt: "" }),
      el("p", {}, el("strong", { textContent: item?.name || loan.itemId }), el("span", { textContent: `${readable(loan.from)} to ${readable(loan.to)}` }), el("span", { textContent: `Reference ${loan.ref}` })),
      back);
  }));
}

window.addEventListener("hashchange", showRequest);
await Promise.all([showRequest(), showLoans()]);
