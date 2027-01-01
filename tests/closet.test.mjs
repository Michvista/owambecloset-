import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { Calendar, memoryStore } from "../lib/calendar.mjs";
import { closetProblems } from "../scripts/build.mjs";
import { Closet } from "../src/js/closet.js";
import { colourMatch } from "../src/js/colours.js";
import { addDays, isDate, today } from "../src/js/dates.js";
import { newId } from "../src/js/piece-form.js";
import { answerLink, newReference, readAnswer, readRequest, requestLink } from "../src/js/links.js";

const load = async (id) => ({ ...JSON.parse(await readFile(new URL(`../closets/${id}/closet.json`, import.meta.url), "utf8")), id });
const [ada, bisi, zainab] = await Promise.all(["ada", "bisi", "zainab"].map(load));
const NOW = "2027-01-02";
const SATURDAY = "2027-01-09";
const open = (data, options) => new Closet(data, { now: NOW, ...options });
const ids = (list) => list.map((item) => item.id);

test("each closet file is complete and has 8 to 12 items", () => {
  for (const closet of [ada, bisi, zainab]) {
    assert.deepEqual(closetProblems(closet), []);
    assert.ok(closet.items.length >= 8 && closet.items.length <= 12);
  }
});

test("the demo question: one friend has it, the other's is lent out", () => {
  const wanted = { colour: "emerald green", size: "12", date: SATURDAY, occasion: "owambe" };
  const fromBisi = open(bisi).search(wanted);
  assert.equal(fromBisi.free[0].id, "emerald-sequin-gown");
  assert.equal(fromBisi.free[0].freeOn, SATURDAY);
  const fromZainab = open(zainab).search(wanted);
  assert.deepEqual(fromZainab.outThen, [{ id: "emerald-silk-bubu", name: "Emerald silk bubu", outFrom: "2027-01-07", backOn: "2027-01-12" }]);
  assert.ok(!ids(fromZainab.free).includes("emerald-silk-bubu"));
});

test("nothing matching returns nothing and says so", () => {
  const found = open(ada).search({ colour: "brown", type: "agbada", date: SATURDAY });
  assert.deepEqual([found.free, found.datesNotKnown, found.outThen], [[], [], []]);
  assert.match(found.note, /Nothing in this closet matches/);
});

test("an item is never free on any day it is out, first and last day included", () => {
  for (const data of [ada, bisi, zainab]) {
    const closet = open(data);
    for (const item of data.items) {
      for (const { from, to } of item.out) {
        for (let day = from; day <= to; day = addDays(day, 1)) {
          assert.ok(!ids(closet.search({ date: day }).free).includes(item.id), `${item.id} on ${day}`);
          assert.equal(closet.checkDates({ itemId: item.id, from: day, to: day }).ok, false);
        }
        assert.ok(ids(closet.search({ date: addDays(to, 1) }).free).includes(item.id));
      }
    }
  }
});

test("an accepted loan counts as out", () => {
  const loans = [{ ref: "R-AAAAAA", itemId: "emerald-sequin-gown", from: "2027-01-08", to: "2027-01-10" }];
  const found = open(bisi, { loans }).search({ colour: "emerald", date: SATURDAY });
  assert.ok(!ids(found.free).includes("emerald-sequin-gown"));
  assert.ok(ids(found.outThen).includes("emerald-sequin-gown"));
});

test("nothing is called free without a date, or when the calendar cannot be read", () => {
  assert.deepEqual(open(bisi).search({ colour: "emerald" }).free, []);
  const blind = open(bisi, { calendarRead: false });
  const found = blind.search({ colour: "emerald", date: SATURDAY });
  assert.deepEqual(found.free, []);
  assert.match(found.datesNotKnown[0].dates, /could not be read/);
  assert.equal(blind.checkDates({ itemId: "gold-gele", from: SATURDAY, to: SATURDAY }).ok, false);
});

test("requests the rules refuse", () => {
  const closet = open(bisi);
  const ask = (from, to, itemId = "gold-gele") => closet.problem({ itemId, from, to })?.field ?? null;
  assert.equal(ask("2027-01-08", "2027-01-10"), null);
  assert.equal(ask("2027-01-01", "2027-01-10"), "from");
  assert.equal(ask("2027-01-10", "2027-01-08"), "to");
  assert.equal(ask("2027-01-08", "2027-01-22"), "to");
  assert.equal(ask("2027-12-08", "2027-12-09"), "to");
  assert.equal(ask("2027-02-30", "2027-03-01"), "from");
  assert.equal(ask("2027-01-14", "2027-01-16", "teal-aso-oke-set"), "from");
  assert.equal(ask("2027-01-08", "2027-01-10", "not-here"), "item");
});

test("colours match by name first, then by family", () => {
  assert.equal(colourMatch("emerald green", ["emerald green"]), "exact");
  assert.equal(colourMatch("emerald", ["emerald green"]), "exact");
  assert.equal(colourMatch("green", ["olive green"]), "exact");
  assert.equal(colourMatch("emerald green", ["olive green"]), "same family");
  assert.equal(colourMatch("wine", ["burgundy"]), "same family");
  assert.equal(colourMatch("rose gold", ["gold"]), "same family");
  assert.equal(colourMatch("pink", ["rose gold"]), null);
  assert.equal(colourMatch("red", ["navy", "silver"]), null);
  assert.equal(colourMatch("sparkly", ["gold"]), null);
});

test("sizes match with or without UK, and one-size items fit anyone", () => {
  assert.ok(ids(open(bisi).search({ size: "UK 12", date: SATURDAY }).free).includes("emerald-sequin-gown"));
  assert.ok(!ids(open(bisi).search({ size: "8", date: SATURDAY }).free).includes("emerald-sequin-gown"));
  assert.ok(ids(open(bisi).search({ size: "8", type: "gele", date: SATURDAY }).free).includes("gold-gele"));
});

const HOME = "https://ada.example";
const request = { ref: "R-ABC234", itemId: "gold-gele", from: "2027-01-08", to: "2027-01-10", name: "Tọ́lá", note: "For my cousin’s wedding", home: HOME };
const hash = (link) => new URL(link).hash;

test("a request link carries everything, and only after the #", () => {
  const link = new URL(requestLink("https://bisi.example", request));
  assert.equal(link.href.slice(0, link.href.indexOf("#")), "https://bisi.example/owner.html");
  assert.deepEqual(readRequest(link.hash, [HOME]), request);
  assert.match(newReference(), /^R-[A-Z0-9]{6}$/);
});

test("damaged or hostile links are refused", () => {
  assert.equal(readRequest("#request=%%%", [HOME]), null);
  assert.equal(readRequest(hash(requestLink("https://b.example", { ...request, name: "" })), [HOME]), null);
  assert.equal(readRequest(hash(requestLink("https://b.example", { ...request, note: "x".repeat(201) })), [HOME]), null);
  assert.equal(readRequest(hash(requestLink("https://b.example", { ...request, from: "soon" })), [HOME]), null);
  assert.equal(readRequest(hash(requestLink("https://b.example", { ...request, home: "https://evil.example" })), [HOME]).home, "");
  const answer = { ref: "R-ABC234", yes: true, item: "Gold gele", owner: "Bisi", closet: "https://bisi.example", from: "2027-01-08", to: "2027-01-10" };
  assert.deepEqual(readAnswer(hash(answerLink(HOME, answer)), ["https://bisi.example"]), answer);
  assert.equal(readAnswer(hash(answerLink(HOME, answer)), ["https://other.example"]), null);
});

const calendar = (options = {}) => new Calendar({ closet: bisi, store: memoryStore(), passphrase: "right", ...options });
const post = async (target, body) => {
  const response = await target.POST(new Request("http://x/api/calendar", { method: "POST", body: JSON.stringify(body) }));
  return { status: response.status, ...(await response.json()) };
};
const soon = addDays(today(), 40);
const hold = { action: "hold", passphrase: "right", ref: "R-ABC234", itemId: "gold-gele", from: soon, to: addDays(soon, 2) };

test("only the owner can change the calendar, and clashing loans are refused", async () => {
  const target = calendar();
  assert.equal((await post(target, { ...hold, passphrase: "wrong" })).status, 403);
  assert.equal((await post(target, { ...hold, passphrase: undefined })).status, 403);
  assert.deepEqual(await (await target.GET()).json(), { loans: [] });
  assert.equal((await post(target, hold)).ok, true);
  assert.equal((await post(target, hold)).ok, true, "saying yes twice is harmless");
  assert.equal((await post(target, { ...hold, ref: "R-ZZZ999" })).status, 409);
  assert.equal((await post(target, { ...hold, ref: "R-ZZZ999", itemId: "nope" })).status, 400);
  assert.deepEqual((await (await target.GET()).json()).loans, [{ ref: hold.ref, itemId: hold.itemId, from: hold.from, to: hold.to }]);
  assert.equal((await post(target, { action: "clear", passphrase: "right", ref: hold.ref })).ok, true);
  assert.deepEqual(await (await target.GET()).json(), { loans: [] });
});

test("no store, no passphrase and a broken store all fail safely", async () => {
  assert.equal((await post(calendar({ store: null }), hold)).status, 503);
  assert.equal((await post(calendar({ passphrase: "" }), { ...hold, passphrase: "" })).status, 503);
  const broken = calendar({ store: async () => { throw new Error("test: store down"); } });
  assert.equal((await broken.GET()).status, 502);
  assert.equal((await post(broken, hold)).status, 502);
});

test("dates", () => {
  assert.ok(isDate("2028-02-29"));
  for (const bad of ["2027-02-29", "2027-1-9", "", null]) assert.equal(isDate(bad), false);
  assert.equal(today(new Date("2027-01-08T23:30:00Z")), "2027-01-09", "Lagos is an hour ahead of UTC");
});

test("a new piece gets an id the build takes, whatever its name", () => {
  assert.equal(newId("Green sequin gown"), "green-sequin-gown");
  assert.equal(newId("Gèlè, Àṣọ-òkè"), "gele-aso-oke");
  assert.equal(newId("Mum’s wrapper", ["mums-wrapper"]), "mums-wrapper-2");
  assert.equal(newId("!!!"), "piece");
  for (const name of ["x".repeat(80), `${"a".repeat(49)} bc`]) assert.match(newId(name), /^[a-z0-9]+(-[a-z0-9]+)*$/);
});
