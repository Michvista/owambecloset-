// The whole borrow, in a real browser, across three addresses, with a scripted model.
//   npm run e2e                 needs Playwright and its Chromium on this computer
//   SHOTS=folder npm run e2e    also saves screenshots
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { closetProblems } from "../scripts/build.mjs";
import { LOCAL_PASSPHRASE, serve } from "../scripts/dev.mjs";
import { addDays, today, weekday } from "../src/js/dates.js";
import { ScriptedModel } from "./scripted-model.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const ADDRESS = "14 Private Close, Yaba";
const NAME = "Tolani";
// A Saturday a month and more away, clear of every date in the sample closets.
let saturday = addDays(today(), 60);
while (weekday(saturday) !== "Saturday") saturday = addDays(saturday, 1);
const friday = addDays(saturday, -1);
const sunday = addDays(saturday, 1);

let calendarDown = false;
const [ada, bisi, zainab] = await Promise.all([serve("ada"), serve("bisi", { calendarDown: () => calendarDown }), serve("zainab")]);
const browser = await chromium.launch();
const model = new ScriptedModel();
const contacted = [];
const errors = [];
const step = (text) => console.log(`ok  ${text}`);

async function visitor(options = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, ...options });
  await context.route("https://api.otari.ai/**", (route) => model.route(route));
  await context.route("https://wa.me/**", (route) => route.abort());
  context.on("request", (request) => contacted.push(request.url()));
  context.on("page", (page) => page.on("pageerror", (error) => errors.push(`${page.url()}: ${error.message}`)));
  return context;
}
/** Reads a .zip whose files are stored as they are. */
function unzip(bytes) {
  const files = {};
  for (let at = 0; bytes.readUInt32LE(at) === 0x04034b50;) {
    const size = bytes.readUInt32LE(at + 18), name = bytes.readUInt16LE(at + 26), start = at + 30 + name;
    files[bytes.toString("utf8", at + 30, start)] = bytes.subarray(start, start + size);
    at = start + size;
  }
  return files;
}
const friendsContacted = () => contacted.filter((url) => url.startsWith(bisi.origin) || url.startsWith(zainab.origin));
const shot = async (page, name, options) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, ...options });

async function ask(page, text) {
  const before = await page.locator("#ns-msgs .ns-msg.bot").count();
  await page.fill("#ns-input", text);
  await page.click("#ns-send");
  return {
    decide: async (closet, choice) => {
      const card = page.locator(".ns-consent", { hasText: closet }).filter({ has: page.locator(".ns-consent-actions") });
      await card.waitFor();
      await card.getByRole("button", { name: choice, exact: true }).click();
    },
    report: async () => {
      const reply = page.locator("#ns-msgs .ns-msg.bot", { hasText: "REPORT" }).last();
      await page.waitForFunction((count) => [...document.querySelectorAll("#ns-msgs .ns-msg.bot")].slice(count).some((el) => el.textContent.includes("REPORT")), before, { timeout: 20000 });
      // Tool results quoted inside tool results carry backslashes.
      return (await reply.innerText()).replaceAll("\\", "");
    },
  };
}

try {
  const context = await visitor();
  const page = await context.newPage();
  await page.goto(ada.origin);
  await page.locator("#rail li").first().waitFor();
  assert.equal(await page.locator("#rail li").count(), 10);
  await shot(page, "ada-home", { fullPage: true });

  await page.selectOption("#rail-size", "8");
  await page.getByText("4 of 4 in size 8 free").waitFor();
  await page.selectOption("#rail-size", "");
  assert.deepEqual(friendsContacted(), [], "showing friends' clothes contacted their sites");

  await page.fill("#my-name", NAME);
  await page.fill("#my-size", "14");
  await page.fill("#my-date", saturday);
  await page.fill("#my-address", ADDRESS);
  await page.click("#details-form button");
  await page.locator("#ns-key").waitFor({ state: "attached" });
  if (!await page.locator("#ns-key").isVisible()) await page.getByText("AI model settings").first().click();
  await page.fill("#ns-key", "otk_v1_us_scripted_not_a_real_key");
  await page.click("#ns-apply");
  await page.getByText("What are you dressing for?").waitFor();
  step("details saved, key accepted");

  contacted.length = 0;
  let turn = await ask(page, "Emerald green for an owambe");
  await page.locator(".ns-consent-actions").first().waitFor();
  assert.deepEqual(friendsContacted(), [], "a friend was contacted before the visitor answered");
  await shot(page, "consent");
  await turn.decide("Bisi’s closet", "Decline");
  await turn.decide("Zainab’s closet", "Decline");
  assert.match(await turn.report(), /declined/);
  assert.deepEqual(friendsContacted(), []);
  step("consent refused: no friend's site was contacted");

  turn = await ask(page, "Please try again, emerald green");
  await turn.decide("Bisi’s closet", "Allow");
  await turn.decide("Zainab’s closet", "Allow");
  let report = await turn.report();
  assert.match(report, /Emerald sequin gown/);
  assert.match(report, /Emerald silk bubu/);
  assert.equal(report.split(`"freeOn":"the visitor's saved day"`).length - 1, 4, "the private date did not reach every closet");
  assert.ok(!JSON.stringify(model.calls).includes(saturday), "the model was given the saved date");
  assert.doesNotMatch(report, /Olive ankara/, "the private size did not reach the friend's closet: this one fits 10 and 12");
  assert.doesNotMatch(report, /"error"/);
  step("allowed: both friends answered from their own lists, using the private size and date");

  const popupOpens = context.waitForEvent("page");
  turn = await ask(page, `Borrow emerald-sequin-gown ${friday} ${sunday}`);
  await turn.decide("Bisi’s closet", "Allow");
  await page.getByRole("button", { name: "Open Bisi’s closet" }).click();
  const popup = await popupOpens;
  await popup.locator("#borrow-name").waitFor();
  assert.equal(new URL(popup.url()).origin, bisi.origin);
  assert.equal(await popup.inputValue("#borrow-from"), friday);
  await popup.getByRole("button", { name: "Make my request" }).click();
  assert.match(await popup.locator("#borrow-name-error").innerText(), /Add your name/);
  await popup.fill("#borrow-name", NAME);
  await popup.fill("#borrow-note", "For my cousin's party");
  await shot(popup, "borrow-window", { fullPage: true });
  await popup.getByRole("button", { name: "Make my request" }).click();
  await popup.locator(".share textarea").waitFor();
  const link = (await popup.inputValue(".share textarea")).split("\n").at(-1);
  await popup.getByRole("button", { name: "Done, back to the chat" }).click();
  report = await turn.report();
  assert.match(report, /not lent until Bisi says yes/);
  assert.equal(await page.locator(".ns-private-value").innerText(), link);
  await shot(page, "request-made");
  step("request made in Bisi's own window, and the link came back privately");

  const sent = JSON.stringify(model.calls);
  for (const secret of [ADDRESS, "Private Close", NAME, link, "my cousin"]) assert.ok(!sent.includes(secret), `the model was sent: ${secret}`);
  step(`the model never saw the name, note, link or address (${model.calls.length} calls)`);

  const ownerContext = await visitor({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const owner = await ownerContext.newPage();
  await owner.goto(link);
  await owner.getByRole("heading", { name: `${NAME} wants to borrow your emerald sequin gown` }).waitFor();
  await shot(owner, "owner-request", { fullPage: true });
  await owner.fill("#passphrase", "wrong");
  await owner.getByRole("button", { name: "Yes, lend it" }).click();
  await owner.getByText("not this closet's passphrase").waitFor();
  await owner.fill("#passphrase", LOCAL_PASSPHRASE);
  await owner.getByRole("button", { name: "Yes, lend it" }).click();
  await owner.getByRole("heading", { name: "You said yes" }).waitFor();
  const answer = (await owner.inputValue("#request .share textarea")).split("\n").at(-1);
  await owner.locator("#loans li", { hasText: "Emerald sequin gown" }).waitFor();
  await shot(owner, "owner-yes", { fullPage: true });
  step("the owner said yes on another device, with their passphrase");

  const adding = await ownerContext.newPage();
  await adding.goto(`${bisi.origin}/add.html`);
  await adding.getByRole("button", { name: "Get it ready" }).click();
  await adding.getByText("Choose what kind of thing it is.").waitFor();
  await adding.setInputFiles("#photo", { name: "IMG_1.png", mimeType: "image/png", buffer: await adding.screenshot() });
  await adding.getByAltText("Your photo").waitFor();
  for (const [name, value] of Object.entries({ name: "Emerald sequin gown", colours: "Emerald, gold", fits: "10, 12", measurements: "Bust 92cm", fabric: "Sequin", care: "Dry clean" })) await adding.fill(`#${name}`, value);
  await adding.selectOption("#type", "gown");
  await adding.getByRole("button", { name: "Get it ready" }).click();
  await adding.getByRole("heading", { name: "Emerald sequin gown is ready" }).waitFor();
  const made = JSON.parse((await adding.inputValue("#lines")).replace(/,$/, ""));
  assert.deepEqual(closetProblems({ name: "x", owner: "x", area: "x", welcome: "x", items: [made] }), [], "the build takes what the form writes");
  assert.equal(made.id, "emerald-sequin-gown-2", "a name the closet has already gets a new id");
  const [saved] = await Promise.all([adding.waitForEvent("download"), adding.getByRole("link", { name: "Save the photo" }).click()]);
  assert.equal(saved.suggestedFilename(), "emerald-sequin-gown-2.jpg");
  assert.ok(await adding.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "the form fits a phone");
  await shot(adding, "owner-add", { fullPage: true });
  step("the owner got a new piece ready, and the build accepts it");

  const starting = await ownerContext.newPage();
  const before = contacted.length;
  await starting.goto(`${ada.origin}/start.html`);
  await starting.getByRole("button", { name: "Save my closet" }).click();
  await starting.getByText("Add your first name.").waitFor();
  for (const [name, value] of Object.entries({ owner: "Kémi", area: "Surulere", welcome: 'Two things I call "best"' })) await starting.fill(`#${name}`, value);
  await starting.getByRole("button", { name: "Save my closet" }).click();
  await starting.getByText("Hang up at least one piece first.").waitFor();
  await starting.getByRole("radio", { name: "Rose" }).check();
  for (const [at, kind] of ["gown", "gele", "gele"].entries()) {
    await starting.setInputFiles("#photo", { name: "IMG.png", mimeType: "image/png", buffer: await starting.screenshot() });
    await starting.getByAltText("Your photo").waitFor();
    for (const [name, value] of Object.entries({ name: `Blue ${kind}`, colours: "blue", fits: "one size", measurements: "Length 150cm", fabric: "Lace", care: "Hand wash" })) await starting.fill(`#${name}`, value);
    await starting.selectOption("#type", kind);
    await starting.getByRole("button", { name: "Hang it up" }).click();
    await starting.getByRole("heading", { name: `${at + 1} ${at ? "pieces" : "piece"} hung up` }).waitFor();
  }
  await starting.getByRole("button", { name: "Take it down: Blue gele" }).first().click();
  const [folder] = await Promise.all([starting.waitForEvent("download"), starting.getByRole("button", { name: "Save my closet" }).click()]);
  assert.equal(folder.suggestedFilename(), "kemi-closet.zip");
  if (process.env.KEEP_ZIP) await folder.saveAs(process.env.KEEP_ZIP);
  const files = unzip(await readFile(await folder.path()));
  assert.deepEqual(Object.keys(files), ["closets/kemi/closet.json", "closets/kemi/img/blue-gown.jpg", "closets/kemi/img/blue-gele-2.jpg"]);
  const fresh = JSON.parse(files["closets/kemi/closet.json"]);
  assert.deepEqual(closetProblems(fresh), [], "the build takes the whole closet");
  assert.deepEqual([fresh.name, fresh.sample, fresh.theme.wall], ["Kémi’s closet", false, "#f3a3bd"]);
  assert.deepEqual([...files["closets/kemi/img/blue-gown.jpg"].subarray(0, 2)], [0xff, 0xd8]);
  assert.ok(contacted.slice(before).every((url) => url.startsWith(ada.origin) || url.startsWith("blob:")), "nothing left the device");
  assert.ok(await starting.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "the starter fits a phone");
  await shot(starting, "start", { fullPage: true });
  await starting.setViewportSize({ width: 1280, height: 900 });
  await shot(starting, "start-wide", { fullPage: true });
  step("somebody new made a closet of two pieces, and the build accepts it");

  assert.equal(new URL(answer).origin, ada.origin);
  const answered = await context.newPage();
  await answered.goto(answer);
  await answered.getByRole("heading", { name: "Bisi said yes to the emerald sequin gown" }).waitFor();
  assert.ok((await answered.inputValue("#answer textarea")).includes(ADDRESS));
  await shot(answered, "answer");
  await answered.close();
  step("the answer opened in the borrower's closet");

  turn = await ask(page, "Is anything emerald still free?");
  await turn.decide("Bisi’s closet", "Allow");
  await turn.decide("Zainab’s closet", "Allow");
  report = await turn.report();
  assert.match(report, /"outThen":\[\{"id":"emerald-sequin-gown"/);
  assert.doesNotMatch(report, /"name":"Emerald sequin gown","owner"/);
  step("the lent gown no longer shows as free");

  calendarDown = true;
  zainab.server.closeAllConnections();
  await new Promise((resolve) => zainab.server.close(resolve));
  await page.reload();
  await page.getByText("What are you dressing for?").waitFor();
  turn = await ask(page, "One more time, emerald");
  await turn.decide("Bisi’s closet", "Allow");
  await turn.decide("Zainab’s closet", "Allow");
  report = await turn.report();
  assert.match(report, /Closet 1: .*Bisi’s closet/s);
  assert.match(report, /Closet 2: Error from tool/);
  assert.match(report, /calendar could not be read/);
  assert.match(report, /"free":\[\]/);
  step("Zainab's site down: Bisi still answered, and with Bisi's calendar down nothing was called free");

  turn = await ask(page, `Mine gold-clutch ${friday} ${sunday}`);
  await page.locator("dialog[open]").waitFor();
  await shot(page, "confirm");
  await page.getByRole("button", { name: "Don’t ask" }).click();
  assert.match(await turn.report(), /cancelled/);
  turn = await ask(page, `Mine gold-clutch ${friday} ${sunday}`);
  await page.locator("dialog[open]").getByRole("button", { name: "Make my request" }).click();
  await page.getByRole("heading", { name: "Now send it to Ada" }).waitFor();
  await page.locator("dialog[open]").getByRole("button", { name: "Close" }).click();
  assert.match(await turn.report(), /not lent until Ada says yes/);
  step("a request from this closet asks first, and a no makes nothing");

  const newcomer = await (await visitor()).newPage();
  await newcomer.goto(ada.origin);
  await newcomer.locator("#ns-key").waitFor({ state: "attached" });
  if (!await newcomer.locator("#ns-key").isVisible()) await newcomer.getByText("AI model settings").first().click();
  await newcomer.fill("#ns-key", "otk_v1_us_scripted_not_a_real_key");
  await newcomer.click("#ns-apply");
  await newcomer.getByText("What are you dressing for?").waitFor();
  turn = await ask(newcomer, `Mine gold-clutch ${friday} ${sunday}`);
  await newcomer.locator("#confirm-name").waitFor();
  await newcomer.getByRole("button", { name: "Make my request" }).click();
  await newcomer.getByText("Add your name, so Ada knows").waitFor();
  await newcomer.fill("#confirm-name", "Ngozi");
  await newcomer.getByRole("button", { name: "Make my request" }).click();
  await newcomer.getByRole("heading", { name: "Now send it to Ada" }).waitFor();
  assert.equal(await newcomer.inputValue("#my-name"), "Ngozi");
  assert.ok(!JSON.stringify(model.calls).includes("Ngozi"));
  step("a visitor with no name saved is asked for it in the dialog, not in the chat");

  const phone = await (await visitor({ viewport: { width: 375, height: 760 } })).newPage();
  for (const site of [ada, bisi]) {
    await phone.goto(site.origin);
    await phone.locator("#rail li").first().waitFor();
    const wide = await phone.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.equal(wide, 0, `${site.id} scrolls sideways on a phone`);
  }
  await phone.goto(ada.origin);
  await phone.locator("#rail button").nth(1).waitFor();
  await shot(phone, "phone", { fullPage: true });
  await phone.locator("#rail button").nth(1).click();
  await phone.locator("dialog[open]").waitFor();
  await shot(phone, "phone-item");
  step("no sideways scrolling at 375px");

  assert.deepEqual(errors, []);
  console.log("\nAll of it worked.");
} finally {
  await browser.close();
  for (const { server } of [ada, bisi, zainab]) {
    server.closeAllConnections();
    server.close();
  }
}
