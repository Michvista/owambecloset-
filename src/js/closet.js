// The rules of one closet: what matches, what is free, and which requests are allowed.
// The page, the assistant and friends' assistants all go through here.
import { addDays, daysBetween, isDate, overlaps, readable, today, weekday } from "./dates.js";
import { colourMatch } from "./colours.js";

export const TYPES = ["gown", "bubu", "iro and buba", "skirt and blouse", "agbada", "kaftan", "gele", "fila", "bag", "shoes", "beads"];
/** Things that sit in a tile rather than hang in it. */
export const STANDS = ["gele", "fila", "bag", "shoes", "beads"];
export const OCCASIONS = ["owambe", "traditional wedding", "white wedding", "birthday", "church", "mosque", "dinner"];
export const LEND_RULES = {
  anyone: "Anyone in the group can borrow it",
  ask: "Ask me first",
};
export const MAX_DAYS = 14;
const FURTHEST = 180;

/** What is wrong with one item, in words its owner can act on. The build and the owner's form both use it. */
export function itemProblems(item) {
  const problems = [];
  if (!/^[a-z0-9-]+$/.test(item.id || "")) problems.push(["name", "use small letters, numbers and dashes in the id."]);
  if (!item.name) problems.push(["name", "add a name."]);
  if (item.name?.length > 80) problems.push(["name", "the name is longer than 80 letters."]);
  if (!TYPES.includes(item.type)) problems.push(["type", `"type" must be one of ${TYPES.join(", ")}.`]);
  if (!item.colours?.length) problems.push(["colours", "add at least one colour."]);
  if (!item.fits?.length) problems.push(["fits", "add at least one size."]);
  for (const word of ["measurements", "fabric", "care"]) if (!item[word]) problems.push([word, `"${word}" is missing.`]);
  if (!Object.hasOwn(LEND_RULES, item.lend)) problems.push(["lend", "\"lend\" must be anyone or ask."]);
  for (const occasion of item.occasions || []) if (!OCCASIONS.includes(occasion)) problems.push(["occasions", `"${occasion}" is not an occasion.`]);
  for (const out of item.out || []) if (!isDate(out.from) || !isDate(out.to) || out.from > out.to) problems.push(["out", "check its \"out\" dates."]);
  if (!item.photo) problems.push(["photo", "add a photo."]);
  return problems;
}

export const cleanSize = (size) => String(size).toLowerCase().replace(/\b(uk|size)\b/g, "").trim();

export class Closet {
  /**
   * `loans` are dates accepted since the closet file was written. `calendarRead` is false
   * when they could not be read: then nothing may be called free.
   */
  constructor(data, { loans = [], calendarRead = true, now = today() } = {}) {
    this.data = data;
    this.loans = loans;
    this.calendarRead = calendarRead;
    this.today = now;
  }

  item(id) {
    return this.data.items.find((item) => item.id === id);
  }

  /** Every stretch the item is out, from the closet file and from accepted requests. */
  out(id) {
    const accepted = this.loans.filter((loan) => loan.itemId === id);
    return [...(this.item(id)?.out || []), ...accepted]
      .map(({ from, to }) => ({ from, to }))
      .sort((a, b) => a.from.localeCompare(b.from));
  }

  /** The stretch that gets in the way of these dates, if there is one. */
  clash(id, from, to = from) {
    return this.out(id).find((stretch) => overlaps(stretch, { from, to }));
  }

  describe(item) {
    return {
      id: item.id,
      name: item.name,
      owner: this.data.owner,
      type: item.type,
      colours: item.colours,
      fits: item.fits,
      measurements: item.measurements,
      fabric: item.fabric,
      care: item.care,
      lendRule: LEND_RULES[item.lend],
    };
  }

  search({ colour, size, type, occasion, date } = {}) {
    const base = {
      closet: this.data.name,
      area: this.data.area,
      today: `${weekday(this.today)} ${this.today}`,
    };
    if (date && !isDate(date)) return { ok: false, reason: "Give the date as YYYY-MM-DD.", ...base };
    if (date && date < this.today) return { ok: false, reason: `${readable(date)} has already passed.`, ...base };
    const free = [];
    const outThen = [];
    const unknown = [];
    for (const item of this.data.items) {
      const shade = colour ? colourMatch(colour, item.colours) : undefined;
      if (shade === null) continue;
      if (size && !item.fits.some((fit) => fit === "one size" || cleanSize(fit) === cleanSize(size))) continue;
      if (type && item.type !== type) continue;
      if (occasion && !item.occasions.includes(occasion)) continue;
      const found = this.describe(item);
      if (shade) found.colourMatch = shade;
      if (!date) {
        found.dates = "Not checked. Ask for the date before calling it free.";
        unknown.push(found);
        continue;
      }
      const clash = this.clash(item.id, date);
      if (clash) {
        outThen.push({ id: item.id, name: item.name, outFrom: clash.from, backOn: addDays(clash.to, 1) });
      } else if (!this.calendarRead) {
        found.dates = "The calendar could not be read. Do not call it free.";
        unknown.push(found);
      } else {
        found.freeOn = date;
        free.push(found);
      }
    }
    const byShade = (a, b) => (a.colourMatch === "exact" ? 0 : 1) - (b.colourMatch === "exact" ? 0 : 1);
    return {
      ok: true,
      ...base,
      free: free.sort(byShade),
      datesNotKnown: unknown.sort(byShade),
      outThen,
      ...(free.length + unknown.length + outThen.length === 0 && { note: "Nothing in this closet matches. Say so." }),
    };
  }

  /** Why this request cannot be made, or null when it can. */
  problem({ itemId, from, to }) {
    const item = this.item(itemId);
    if (!item) return { field: "item", reason: "That item is not in this closet." };
    if (!isDate(from)) return { field: "from", reason: "Choose the day you collect it." };
    if (!isDate(to)) return { field: "to", reason: "Choose the day you bring it back." };
    if (from < this.today) return { field: "from", reason: "The collection day has already passed." };
    if (to < from) return { field: "to", reason: "The return day is before the collection day." };
    if (daysBetween(from, to) >= MAX_DAYS) return { field: "to", reason: `Borrow for ${MAX_DAYS} days at most.` };
    if (daysBetween(this.today, to) > FURTHEST) return { field: "to", reason: "That is more than six months away." };
    const clash = this.clash(itemId, from, to);
    if (clash) return { field: "from", reason: `${item.name} is out from ${readable(clash.from)} to ${readable(clash.to)}.` };
    if (!this.calendarRead) return { field: "item", reason: "The closet’s calendar could not be read, so these dates cannot be checked. Try again in a minute." };
    return null;
  }

  checkDates(request) {
    const problem = this.problem(request);
    const item = this.item(request.itemId);
    return {
      ok: !problem,
      today: `${weekday(this.today)} ${this.today}`,
      ...(problem && { reason: problem.reason }),
      ...(item && { item: item.name, lendRule: LEND_RULES[item.lend], out: this.out(item.id) }),
      ...(!problem && { freeFrom: request.from, freeTo: request.to }),
    };
  }
}
