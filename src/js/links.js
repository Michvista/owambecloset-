// Request and answer links. Everything sits after the "#", which browsers never send to a
// server, so the borrower's name and note reach only the person who opens the link.
import { isDate } from "./dates.js";

const LIMITS = { name: 40, note: 200, ref: 12, item: 80, owner: 40 };

export function newReference() {
  const letters = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  return `R-${Array.from(crypto.getRandomValues(new Uint8Array(6)), (n) => letters[n % letters.length]).join("")}`;
}

function encode(value) {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  return btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

function decode(text) {
  try {
    const raw = atob(text.replaceAll("-", "+").replaceAll("_", "/"));
    const value = JSON.parse(new TextDecoder().decode(Uint8Array.from(raw, (c) => c.charCodeAt(0))));
    return value && typeof value === "object" ? value : null;
  } catch {
    return null;
  }
}

const isText = (value, max, min = 1) => typeof value === "string" && value.trim().length >= min && value.length <= max;
const hasDates = (value) => isDate(value.from) && isDate(value.to) && value.from <= value.to;
const isReference = (value) => typeof value === "string" && /^R-[A-Z0-9]{6}$/.test(value);

export function requestLink(origin, { ref, itemId, from, to, name, note = "", home = "" }) {
  return `${origin}/owner.html#request=${encode({ ref, itemId, from, to, name, note, home })}`;
}

/** `homes` are the closets this one knows. An answer link never points anywhere else. */
export function readRequest(hash, homes) {
  const value = hash.startsWith("#request=") && decode(hash.slice(9));
  if (!value || !isReference(value.ref) || !isText(value.itemId, LIMITS.item) || !hasDates(value)) return null;
  if (!isText(value.name, LIMITS.name) || !isText(value.note ?? "", LIMITS.note, 0)) return null;
  const { ref, itemId, from, to, name, note = "" } = value;
  return { ref, itemId, from, to, name, note, home: homes.includes(value.home) ? value.home : "" };
}

export function answerLink(home, { ref, yes, item, owner, closet, from, to }) {
  return `${home}/#answer=${encode({ ref, yes, item, owner, closet, from, to })}`;
}

export function readAnswer(hash, closets) {
  const value = hash.startsWith("#answer=") && decode(hash.slice(8));
  if (!value || !isReference(value.ref) || typeof value.yes !== "boolean" || !hasDates(value)) return null;
  if (!isText(value.item, LIMITS.item) || !isText(value.owner, LIMITS.owner) || !closets.includes(value.closet)) return null;
  const { ref, yes, item, owner, closet, from, to } = value;
  return { ref, yes, item, owner, closet, from, to };
}

export function whatsappLink(text) {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
