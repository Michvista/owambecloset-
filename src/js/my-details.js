// What the visitor saved about themselves. It stays in this browser. Size and event date
// go to a friend's closet as private context after the visitor presses Allow. The address
// and name never do.
import { isDate, today } from "./dates.js";

const KEY = "owambe-closet-my-details-v1";
export const FIELDS = ["name", "size", "date", "address"];

export function myDetails() {
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    // Storage is blocked or damaged: the visitor types their details again.
  }
  const details = Object.fromEntries(FIELDS.map((field) => [field, typeof saved[field] === "string" ? saved[field] : ""]));
  if (!isDate(details.date) || details.date < today()) details.date = "";
  return details;
}

export function saveMyDetails(details) {
  localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(FIELDS.map((field) => [field, (details[field] || "").trim()]))));
}
