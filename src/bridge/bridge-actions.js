// What this closet shares with its friends' closets, and with nobody else.
import { CLOSET } from "../js/closet-data.js";
import { openCloset } from "../js/calendar.js";
import { checkDatesAction, REQUEST_SCHEMA, searchAction } from "../shared-reads.js";
import { askInWindow } from "./borrow-window.js";

const SHARED = { availability: "bridge", callerOrigins: CLOSET.friends.map((friend) => friend.origin) };

const borrowFromFriend = {
  ...SHARED,
  name: "borrow_from_friend",
  description: `Start a request to borrow one of ${CLOSET.owner}'s items for the visitor of a friend's closet. Use an id from website_search_items. A window opens on this site, where the visitor checks the dates and types their own name, so never ask for it. They get a link to send to ${CLOSET.owner}, who says yes or no. Nothing is lent or held until then.`,
  effect: "irreversible",
  confirmsInWindow: true,
  timeoutMs: 300000,
  slyData: { writes: ["borrow_link"] },
  inputSchema: REQUEST_SCHEMA,
  async execute(args, context) {
    const closet = await openCloset();
    const problem = closet.problem(args);
    if (problem) return { ok: false, reason: problem.reason };
    return askInWindow(closet.item(args.itemId), args, context.callerOrigin);
  },
};

export function registerActions(actions) {
  actions.register(searchAction(SHARED));
  actions.register(checkDatesAction(SHARED));
  actions.register(borrowFromFriend);
}
