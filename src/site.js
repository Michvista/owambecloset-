// Starts the assistant in this page. Adapted from the agentify-website skill's site.js.
import { CLOSET } from "./js/closet-data.js";
import { el, field, showError } from "./js/dom.js";
import { readable } from "./js/dates.js";
import { openSettings } from "./js/page.js";
import { needsName, reviewBorrow, saveName } from "./site-actions.js";

const DIALOGS = {
  request_borrow: {
    title: `Ask ${CLOSET.owner} for this?`,
    sentence: `This makes a request for you to send. ${CLOSET.owner} still has to say yes.`,
    confirm: "Make my request",
    decline: "Don’t ask",
  },
};

const needsKey = (engine) => !engine.mockLLM && !engine.publisherFundedLLM && (!engine.byokKey || engine.byokKey === "demo");

function keepFocusInChat() {
  if (!document.activeElement || document.activeElement === document.body) document.querySelector("#ns-input")?.focus();
}

function confirmDialog(words, details, item) {
  return new Promise((resolve) => {
    const confirm = el("button", { type: "button", textContent: words.confirm });
    const decline = el("button", { type: "button", className: "quiet", textContent: words.decline });
    const name = needsName() && el("input", { id: "confirm-name", maxLength: 40, autocomplete: "given-name" });
    const facts = Object.entries(details).flatMap(([label, value]) => [el("dt", { textContent: label }), el("dd", { textContent: value })]);
    const dialog = el("dialog", { className: "item one", attrs: { "aria-labelledby": "confirm-title" } }, el("div", {},
      el("h2", { id: "confirm-title", textContent: words.title, tabIndex: -1, autofocus: true }),
      el("p", { textContent: words.sentence }),
      el("dl", { className: "facts" }, ...facts),
      name && field("Your name", name, `Only ${CLOSET.owner} sees this, in the link you send.`),
      el("details", {}, el("summary", { textContent: "Technical details" }),
        el("pre", { textContent: `${item.action} on ${item.origin}\n${JSON.stringify(item.arguments, null, 2)}` })),
      el("div", { className: "actions" }, confirm, decline)));
    confirm.addEventListener("click", () => {
      if (name && !name.value.trim()) {
        showError(name, `Add your name, so ${CLOSET.owner} knows who is asking.`);
        name.focus();
        return;
      }
      if (name) saveName(name.value);
      dialog.close("confirm");
    });
    decline.addEventListener("click", () => dialog.close("decline"));
    dialog.addEventListener("close", () => {
      dialog.remove();
      resolve(dialog.returnValue === "confirm");
    });
    document.body.append(dialog);
    dialog.showModal();
  });
}

/** Ask before one of this page's irreversible actions. Anything else gets the runtime's dialog. */
async function review(items, runtimeReview) {
  const own = items.filter((item) => item.origin === location.origin && Object.hasOwn(DIALOGS, item.action));
  if (own.length && items.length > 1) throw new Error("Nothing ran. A borrow request needs its own confirmation, so ask for it on its own.");
  if (!own.length) return runtimeReview(items);
  const [item] = own;
  const { refusal, ...details } = await reviewBorrow(item.arguments);
  if (refusal) throw new Error(refusal);
  const confirmed = await confirmDialog(DIALOGS[item.action], { ...details, Collect: readable(details.Collect), "Bring back": readable(details["Bring back"]) }, item);
  keepFocusInChat();
  return confirmed;
}

/** The runtime's consent card, named and focused so a screen reader announces it. */
async function consent(info, runtimeConsent) {
  const answer = runtimeConsent(info);
  const card = [...document.querySelectorAll("#ns-msgs .ns-consent")].at(-1);
  const title = card?.querySelector(".ns-consent-title");
  const active = document.activeElement;
  if (title) {
    card.setAttribute("role", "group");
    card.setAttribute("aria-label", title.textContent);
    if (!active || active === document.body || active.closest("#agent-app")) {
      title.tabIndex = -1;
      title.focus();
    }
  }
  const decision = await answer;
  keepFocusInChat();
  return decision;
}

function greet(words) {
  const first = document.querySelector("#ns-msgs .ns-msg.bot");
  if (first) first.textContent = words;
}

const status = document.getElementById("assistant-status");
try {
  const { boot } = await import("./runtime/index.js");
  const base = new URL("./", import.meta.url).href;
  const { engine } = await boot("#agent-app", { originUrl: base, sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", base).href });
  const runtimeReview = engine.onActionConfirm;
  const runtimeConsent = engine.onConsent;
  engine.onActionConfirm = (items) => review(items, runtimeReview);
  engine.onConsent = (info) => consent(info, runtimeConsent);
  if (needsKey(engine)) {
    status.textContent = "It runs on your own AI provider. Your key stays in this browser.";
    greet("Tell me the colour, your size and the day. Connect an AI provider first, then press Send.");
    const connect = document.getElementById("connect");
    const settings = document.querySelector("#agent-app .ns-settings");
    settings.open = false;
    connect.hidden = false;
    connect.addEventListener("click", openSettings);
    // The runtime replaces its "key required" badge once a key is saved.
    new MutationObserver(() => {
      if (!document.querySelector("#agent-app .ns-llmbadge.error")) connect.hidden = true;
    }).observe(document.querySelector("#agent-app .ns-header"), { subtree: true, childList: true, attributes: true });
  } else {
    status.textContent = "The assistant is ready.";
    greet("What are you dressing for? Tell me the colour and the day. I’ll look here, and ask your friends’ closets if you allow it.");
  }
} catch (error) {
  status.textContent = "The assistant could not load. You can still look through the rail and borrow from there.";
  console.error("Assistant startup failed", error);
}
