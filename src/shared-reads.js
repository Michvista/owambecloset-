// The two reads this page and its bridge both offer, with the same names and rules.
import { CLOSET } from "./js/closet-data.js";
import { openCloset } from "./js/calendar.js";
import { OCCASIONS, TYPES } from "./js/closet.js";

export const REQUEST_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["itemId", "from", "to"],
  properties: {
    itemId: { type: "string", enum: CLOSET.items.map((item) => item.id), description: "Item id from website_search_items." },
    from: { type: "string", format: "date", description: "Collection day, YYYY-MM-DD." },
    to: { type: "string", format: "date", description: "Return day, YYYY-MM-DD." },
  },
};

export function searchAction(options = {}) {
  return {
    name: "search_items",
    description: `Find items in ${CLOSET.name}. Leave out what the visitor did not say. A saved size and event date are filled in privately. Only items under "free" are free on the date. "outThen" items match but are lent out: never offer them for that date.`,
    effect: "read",
    slyData: { reads: ["size", "event_date"] },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        colour: { type: "string", maxLength: 30, description: "Colour in the visitor's words, such as emerald green." },
        size: { type: "string", maxLength: 12, description: "UK size such as 12, or a letter such as L." },
        type: { type: "string", enum: TYPES },
        occasion: { type: "string", enum: OCCASIONS },
        date: { type: "string", format: "date", description: "Day of the event, YYYY-MM-DD." },
      },
    },
    async execute(args, context) {
      const closet = await openCloset();
      const saved = context?.slyData || {};
      const found = closet.search({ ...args, size: args.size || saved.size, date: args.date || saved.event_date });
      // The visitor's saved date is private, so the model hears "their saved day", not which day.
      if (!args.date) for (const item of found.free || []) item.freeOn = "the visitor's saved day";
      return found;
    },
    ...options,
  };
}

export function checkDatesAction(options = {}) {
  return {
    name: "check_dates",
    description: "Check that one item is free from the collection day to the return day, and read when it is out. ok false gives the reason.",
    effect: "read",
    inputSchema: REQUEST_SCHEMA,
    async execute(args) {
      return (await openCloset()).checkDates(args);
    },
    ...options,
  };
}
