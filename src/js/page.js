// The closet page: the clothes, one item's dialog, the visitor's details and answers from friends.
import { CLOSET } from "./closet-data.js";
import { openCloset } from "./calendar.js";
import { STANDS, cleanSize } from "./closet.js";
import { borrowForm, itemFacts, itemPicture, midSentence, sentPanel } from "./borrow-form.js";
import { addDays, readable, today } from "./dates.js";
import { el } from "./dom.js";
import { readAnswer } from "./links.js";
import { FIELDS, myDetails, saveMyDetails } from "./my-details.js";
import { sharePanel } from "./share-panel.js";

const $ = (id) => document.getElementById(id);

const fits = (item) => (item.fits.includes("one size") ? "One size" : `Fits ${item.fits.join(", ")}`);

export function openSettings() {
  const settings = document.querySelector("#agent-app .ns-settings");
  if (settings) settings.open = true;
  $("ns-key")?.focus();
}

export class Page {
  static async start() {
    Page.showDetails();
    $("details-form").addEventListener("submit", Page.saveDetails);
    const day = $("rail-date");
    day.min = today();
    day.value = myDetails().date || today();
    day.addEventListener("change", Page.showRail);
    const sizes = [...new Set(CLOSET.items.flatMap((item) => item.fits))].filter((size) => size !== "one size");
    const inOrder = (a, b) => (parseInt(a.replace(/\D/g, ""), 10) || 99) - (parseInt(b.replace(/\D/g, ""), 10) || 99);
    $("rail-size").append(...sizes.sort(inOrder).map((size) => el("option", { value: size, textContent: size })));
    $("rail-size").addEventListener("change", Page.showRail);
    window.addEventListener("hashchange", Page.showAnswer);
    $("quick-ask").addEventListener("submit", Page.askAssistant);
    Page.showAnswer();
    await Page.showRail();
  }

  static async showRail() {
    const date = $("rail-date").value || today();
    const closet = await openCloset();
    const size = $("rail-size").value;
    const items = CLOSET.items.filter((item) => !size || item.fits.some((fit) => fit === "one size" || cleanSize(fit) === cleanSize(size)));
    let free = 0;
    // Small things take two places when that fills the last row of four.
    let spare = (4 - (items.length % 4)) % 4;
    const shown = items.map((item) => {
      const clash = closet.clash(item.id, date);
      if (!clash) free += 1;
      const small = STANDS.includes(item.type);
      const wide = small && spare > 0;
      if (wide) spare -= 1;
      const button = el("button", { type: "button", className: ["piece", !item.drawn && "photo", clash && "out"].filter(Boolean).join(" "), data: { item: item.id } },
        el("span", { className: "place" }, el("img", { src: item.image, alt: "", width: 600, height: 800, decoding: "async" }),
          clash && el("span", { className: "back", textContent: `Out, back ${readable(addDays(clash.to, 1))}` })),
        el("span", { className: "label" }, el("span", { className: "name", textContent: item.name }), el("span", { className: "fits", textContent: fits(item) })));
      if (item.ground) button.style.setProperty("--ground", item.ground);
      button.addEventListener("click", () => Page.openItem(item.id));
      return el("li", { className: wide ? "wide" : "" }, button);
    });
    $("rail").replaceChildren(...shown);
    $("rail-count").textContent = closet.calendarRead
      ? `${free} of ${items.length} ${size ? `in size ${size} ` : ""}free on ${readable(date)}.`
      : "The calendar could not be read, so some of these may be out. Reload in a minute.";
  }

  /** The box at the top hands its words to the assistant's own box. */
  static askAssistant(event) {
    event.preventDefault();
    const box = $("ns-input");
    if (!box) {
      $("assistant").scrollIntoView();
      return;
    }
    box.value = $("quick-text").value.trim();
    $("quick-text").value = "";
    const ready = !document.querySelector("#agent-app .ns-llmbadge.error");
    if (ready && box.value) $("ns-send").click();
    $("agent-app").scrollIntoView({ block: "center" });
    if (ready) box.focus({ preventScroll: true });
    else openSettings();
  }

  static async openItem(id, dates = {}) {
    const closet = await openCloset();
    const item = closet.item(id);
    const wanted = $("rail-date").value || today();
    const from = dates.from || (wanted > closet.today ? addDays(wanted, -1) : wanted);
    const dialog = el("dialog", { className: "item", attrs: { "aria-labelledby": "item-title" } });
    const close = () => dialog.close();
    const right = el("div", {},
      el("h2", { id: "item-title", textContent: item.name, tabIndex: -1, autofocus: true }),
      itemFacts(item));
    const out = closet.out(id).filter((stretch) => stretch.to >= closet.today);
    if (out.length) {
      right.append(el("p", { className: "out-dates", textContent: `Out: ${out.map((s) => `${readable(s.from)} to ${readable(s.to)}`).join("; ")}.` }));
    }
    right.append(borrowForm({
      item, from, to: dates.to || addDays(wanted, 1), name: myDetails().name, onCancel: close,
      onMade: (made) => Page.showSent(dialog, made),
    }));
    dialog.append(itemPicture(item), right);
    dialog.addEventListener("close", () => dialog.remove());
    document.body.append(dialog);
    dialog.showModal();
  }

  static showSent(dialog, made) {
    const done = el("button", { type: "button", className: "quiet", textContent: "Close" });
    done.addEventListener("click", () => dialog.close());
    dialog.className = "item one";
    dialog.replaceChildren(el("div", {}, sentPanel(made), done));
    dialog.querySelector("h2").focus();
  }

  /** A request the assistant made on this page, after the visitor confirmed it. */
  static showMade(made) {
    const dialog = el("dialog", {});
    dialog.addEventListener("close", () => dialog.remove());
    document.body.append(dialog);
    dialog.showModal();
    Page.showSent(dialog, made);
  }

  static showDetails() {
    const details = myDetails();
    $("my-date").min = today();
    for (const name of FIELDS) $(`my-${name}`).value = details[name];
  }

  static saveDetails(event) {
    event.preventDefault();
    try {
      saveMyDetails(Object.fromEntries(FIELDS.map((name) => [name, $(`my-${name}`).value])));
      $("details-status").textContent = "Saved in this browser.";
    } catch {
      $("details-status").textContent = "Your browser blocked saving. Tell the assistant your size and date instead.";
      return;
    }
    if ($("my-date").value) {
      $("rail-date").value = $("my-date").value;
      Page.showRail();
    }
  }

  static showAnswer() {
    const box = $("answer");
    const answer = readAnswer(location.hash, CLOSET.friends.map((friend) => friend.origin));
    box.hidden = !answer;
    if (!answer) return;
    requestAnimationFrame(() => box.scrollIntoView({ behavior: "instant" }));
    const item = midSentence(answer.item);
    const title = answer.yes ? `${answer.owner} said yes to the ${item}` : `${answer.owner} said no to the ${item}`;
    box.replaceChildren(el("h2", { textContent: title }));
    if (!answer.yes) {
      box.append(el("p", { textContent: "Ask your assistant to look again. Another friend may have something." }));
      return;
    }
    const { address } = myDetails();
    box.append(
      el("p", { textContent: `Collect it ${readable(answer.from)} and bring it back ${readable(answer.to)}. Reference ${answer.ref}.` }),
      el("p", { textContent: address
        ? `Your address goes to ${answer.owner} only if you send this message yourself.`
        : "To have it dropped off, save your address in My details first. Otherwise agree where to meet." }),
      sharePanel({ message: address
        ? `Thank you ${answer.owner}! For the ${item} (${answer.ref}), my address is ${address}.`
        : `Thank you ${answer.owner}! Where can I collect the ${item} (${answer.ref}) on ${readable(answer.from)}?` }));
  }
}

await Page.start();
