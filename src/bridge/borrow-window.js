// The window a friend's assistant opens here, where the visitor makes the request themselves.
import { CLOSET } from "../js/closet-data.js";
import { borrowForm, itemFacts, midSentence, sentPanel } from "../js/borrow-form.js";
import { el } from "../js/dom.js";

export function askInWindow(item, { from, to }, home) {
  const at = (path) => new URL(`../${path}`, import.meta.url).href;
  document.title = `Borrow from ${CLOSET.name}`;
  document.documentElement.lang = "en";
  document.head.append(
    el("link", { rel: "stylesheet", href: at("styles.css") }),
    el("link", { rel: "stylesheet", href: at("theme.css") }));
  document.body.classList.add("window");
  const caller = CLOSET.friends.find((friend) => friend.origin === home);

  return new Promise((resolve) => {
    const main = el("main");
    const onCancel = () => resolve({ ok: false, reason: "The visitor decided not to borrow it. Nothing was sent." });
    const onMade = (made) => {
      const done = el("button", { type: "button", textContent: "Done, back to the chat" });
      done.addEventListener("click", () => resolve({
        ok: true,
        reference: made.ref,
        item: made.item,
        from: made.from,
        to: made.to,
        note: `The visitor has the link to send to ${CLOSET.owner}. It is not lent until ${CLOSET.owner} says yes.`,
        // Private context: the visitor's chat shows it to them, and no assistant reads it.
        sly_data: { borrow_link: made.link },
      }));
      main.replaceChildren(sentPanel(made), done);
      main.querySelector("h2").focus();
    };
    main.append(
      el("h1", { textContent: `Borrow ${CLOSET.owner}’s ${midSentence(item.name)}` }),
      el("p", { textContent: `Your assistant at ${caller.name} opened this window. It never sees the name or note you type here.` }),
      el("div", { className: "asked" },
        el("img", { src: at(item.image), alt: item.imageAlt, width: 200, height: 300 }),
        el("div", {}, itemFacts(item))),
      borrowForm({ item, from, to, home, onMade, onCancel }));
    document.body.append(main);
    document.getElementById("borrow-name").focus();
  });
}
