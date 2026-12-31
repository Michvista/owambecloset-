// Reads and changes the loans this closet's owner has accepted. See api/calendar.js.
import { Closet } from "./closet.js";
import { CLOSET } from "./closet-data.js";

const URL_ = new URL("../api/calendar", import.meta.url).href;

let latest = null;

/** The calendar as last read, for a question that must send nothing before it is answered. */
export async function lastSeenCloset() {
  return latest || openCloset();
}

/** The closet with today's calendar. A new read each time, since friends borrow all day. */
export async function openCloset() {
  latest = await readCloset();
  return latest;
}

async function readCloset() {
  try {
    const response = await fetch(URL_, { cache: "no-store" });
    // A plain static host has no calendar, so the closet file is all there is.
    if (response.status === 404) return new Closet(CLOSET);
    if (!response.ok) throw new Error(`Calendar answered ${response.status}.`);
    const { loans } = await response.json();
    return new Closet(CLOSET, { loans });
  } catch (error) {
    console.error("Could not read the calendar", error);
    return new Closet(CLOSET, { calendarRead: false });
  }
}

/** Owner only. Resolves to {ok, reason, status}. */
export async function changeCalendar(passphrase, change) {
  try {
    const response = await fetch(URL_, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...change, passphrase }),
    });
    if (response.status === 404) return { ok: false, status: 503, reason: "This closet has no calendar yet." };
    return { ...(await response.json()), status: response.status };
  } catch {
    return { ok: false, status: 0, reason: "The calendar did not answer. Check your connection and try again." };
  }
}
