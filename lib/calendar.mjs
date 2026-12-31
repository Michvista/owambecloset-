// The calendar of accepted loans for one closet. It stores a reference, an item and two
// dates. No names, notes or addresses ever reach it.
import { createHash, timingSafeEqual } from "node:crypto";

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const REF = /^R-[A-Z0-9]{6}$/;
const json = (body, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } });
const digest = (text) => createHash("sha256").update(String(text)).digest();
const lagosToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());

/** Upstash Redis over HTTPS. `command` takes a Redis command as a list. */
export function upstash(url, token) {
  return async (...command) => {
    const response = await fetch(url, { method: "POST", headers: { authorization: `Bearer ${token}` }, body: JSON.stringify(command) });
    if (!response.ok) throw new Error(`Calendar store answered ${response.status}.`);
    return (await response.json()).result;
  };
}

/** The same three commands in memory, for local runs and tests. */
export function memoryStore() {
  const hash = new Map();
  return async (name, _key, field, value) => {
    if (name === "HGETALL") return [...hash].flat();
    if (name === "HSET") return hash.set(field, value) && 1;
    return hash.delete(field) ? 1 : 0;
  };
}

export class Calendar {
  /** `store` is null when none is set up. The closet file then holds the only dates. */
  constructor({ closet, store, passphrase }) {
    this.closet = closet;
    this.store = store;
    this.passphrase = passphrase;
    this.key = `owambe-closet:${closet.id}:loans`;
  }

  async loans() {
    const flat = await this.store("HGETALL", this.key);
    const loans = [];
    for (let i = 1; i < (flat || []).length; i += 2) loans.push(JSON.parse(flat[i]));
    return loans.filter((loan) => loan.to >= lagosToday()).sort((a, b) => a.from.localeCompare(b.from));
  }

  async GET() {
    if (!this.store) return json({ loans: [] });
    try {
      return json({ loans: await this.loans() });
    } catch (error) {
      console.error(error);
      return json({ reason: "The calendar could not be read." }, 502);
    }
  }

  async POST(request) {
    if (!this.store || !this.passphrase) return json({ ok: false, reason: "This closet has no calendar yet." }, 503);
    let change;
    try {
      change = await request.json();
    } catch {
      change = null;
    }
    if (!change || typeof change !== "object") return json({ ok: false, reason: "Send JSON." }, 400);
    if (!timingSafeEqual(digest(change.passphrase), digest(this.passphrase))) {
      await new Promise((resolve) => setTimeout(resolve, 600));
      return json({ ok: false, reason: "That is not this closet's passphrase." }, 403);
    }
    if (!REF.test(change.ref)) return json({ ok: false, reason: "That reference is not valid." }, 400);
    try {
      if (change.action === "clear") {
        await this.store("HDEL", this.key, change.ref);
        return json({ ok: true });
      }
      if (change.action === "hold") return await this.hold(change);
      return json({ ok: false, reason: "Unknown change." }, 400);
    } catch (error) {
      console.error(error);
      return json({ ok: false, reason: "The calendar could not be saved. Try again." }, 502);
    }
  }

  async hold({ ref, itemId, from, to }) {
    const item = this.closet.items.find((one) => one.id === itemId);
    if (!item || !DATE.test(from) || !DATE.test(to) || from > to || to < lagosToday()) {
      return json({ ok: false, reason: "Those dates or that item are not valid." }, 400);
    }
    const loans = await this.loans();
    if (loans.some((loan) => loan.ref === ref)) return json({ ok: true });
    const taken = [...(item.out || []), ...loans.filter((loan) => loan.itemId === itemId)];
    if (taken.some((out) => out.from <= to && from <= out.to)) {
      return json({ ok: false, reason: "It is already out on some of those dates." }, 409);
    }
    await this.store("HSET", this.key, ref, JSON.stringify({ ref, itemId, from, to }));
    return json({ ok: true });
  }
}
