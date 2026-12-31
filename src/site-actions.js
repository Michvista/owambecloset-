// What the assistant can do on this page. Friends' assistants use bridge/bridge-actions.js.
import { CLOSET } from "./js/closet-data.js";
import { lastSeenCloset } from "./js/calendar.js";
import { makeRequest } from "./js/borrow-form.js";
import { addDays, today, weekday } from "./js/dates.js";
import { myDetails, saveMyDetails } from "./js/my-details.js";
import { Page } from "./js/page.js";
import { checkDatesAction, REQUEST_SCHEMA, searchAction } from "./shared-reads.js";

const readMyDetails = {
  name: "read_my_details",
  description: "Read today's date, the dates of the coming days, the friends' closets with their links, and whether the visitor saved a name, size or event date. Call it first in every turn. Saved values are private: tools get them without you, so never ask for one that is saved.",
  effect: "read",
  // The address and name are left out on purpose: no assistant, here or at a friend's, gets them.
  slyData: { writes: ["size", "event_date"] },
  inputSchema: { type: "object", properties: {}, additionalProperties: false },
  execute() {
    const details = myDetails();
    const now = today();
    const coming = {};
    for (let days = 0; days < 14; days += 1) {
      const date = addDays(now, days);
      coming[date] = days === 0 ? `${weekday(date)}, today` : weekday(date);
    }
    return {
      today: `${weekday(now)} ${now}`,
      comingDays: coming,
      saved: { name: Boolean(details.name), size: Boolean(details.size), eventDate: Boolean(details.date) },
      thisCloset: { name: CLOSET.name, owner: CLOSET.owner, link: `${CLOSET.origin}/` },
      friends: CLOSET.friends.map(({ name, origin }) => ({ name, link: `${origin}/` })),
      sly_data: {
        ...(details.size && { size: details.size }),
        ...(details.date && { event_date: details.date }),
      },
    };
  },
};

const requestBorrow = {
  name: "request_borrow",
  description: `Make a request to borrow one of ${CLOSET.owner}'s own items from this closet. Call it only when the visitor has chosen the item, with an id from website_search_items and dates free in website_check_dates. The browser asks the visitor to confirm. It makes a link the visitor sends to ${CLOSET.owner}, who says yes or no: nothing is lent or held until then. For a friend's item ask the asker instead.`,
  effect: "irreversible",
  inputSchema: REQUEST_SCHEMA,
  async execute(args) {
    const { name } = myDetails();
    if (!name) return { ok: false, reason: "Add your name under My details on this page first, so the owner knows who is asking." };
    const made = await makeRequest({ ...args, name, home: "" });
    if (!made.ok) return made;
    Page.showMade(made);
    return {
      ok: true, reference: made.ref, item: made.item, from: made.from, to: made.to,
      note: `The page now shows a message for the visitor to send to ${CLOSET.owner}. It is not lent until ${CLOSET.owner} says yes.`,
    };
  },
};

/**
 * Details for the confirmation dialog in site.js. It uses the calendar already on the page and
 * sends nothing, because the visitor hasn't agreed yet. makeRequest reads it again after.
 */
export async function reviewBorrow(args) {
  const closet = await lastSeenCloset();
  const problem = closet.problem(args);
  if (problem) return { refusal: problem.reason };
  return { Item: closet.item(args.itemId).name, Collect: args.from, "Bring back": args.to, From: CLOSET.owner };
}

export const needsName = () => !myDetails().name;

export function saveName(name) {
  saveMyDetails({ ...myDetails(), name });
  Page.showDetails();
}

export function registerActions(actions) {
  actions.register(readMyDetails);
  actions.register(searchAction());
  actions.register(checkDatesAction());
  actions.register(requestBorrow);
}
