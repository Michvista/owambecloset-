// Copy and WhatsApp buttons for a message with a link in it.
import { el } from "./dom.js";
import { whatsappLink } from "./links.js";

export function sharePanel({ message, link }) {
  const full = link ? `${message}\n${link}` : message;
  const status = el("p", { className: "hint", attrs: { role: "status" } });
  const text = el("textarea", { readOnly: true, rows: 4, value: full, attrs: { "aria-label": "Message to send" } });
  const copy = el("button", { type: "button", className: "quiet", textContent: "Copy message" });
  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(full);
      status.textContent = "Copied.";
    } catch {
      text.select();
      status.textContent = "Your browser blocked copying. The message is selected, so copy it by hand.";
    }
  });
  const whatsapp = el("a", { className: "button", href: whatsappLink(full), target: "_blank", rel: "noopener", textContent: "Send on WhatsApp" });
  return el("div", { className: "share" }, text, el("div", { className: "actions" }, whatsapp, copy), status);
}
