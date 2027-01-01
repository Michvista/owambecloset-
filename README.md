# Owambe Closet

Ask your friends' closets for an outfit, without messaging everyone.

You have a party on Saturday and nothing in the colour. A friend has the right thing, but you
don't know who. Here each friend has a closet site of their own, with its own assistant. Yours
asks theirs, after you say yes. No central app holds everyone's clothes.

Built for the Cognizant Open Agentic Web challenge, on its
[browser runtime](https://github.com/cognizant-ai-labs/agentic-web).

**The three closets here are samples.** Ada, Bisi, Zainab and their clothes are made up, the
pictures are 3D models made by code (`npm run draw`), and each site says so above the clothes.

## What happens

1. On Ada's closet you ask: "Emerald green, size 12, for an owambe on Saturday."
2. Ada's assistant looks in her own closet, then asks before it contacts Bisi's or Zainab's closet.
3. Each closet answers from its own list and calendar. Something lent out is never offered as free.
4. You pick Bisi's gown. A window opens on Bisi's site, where you type your name and get a link.
5. You send Bisi the link. It opens on Bisi's closet, and Bisi says yes or no.
6. A yes puts the dates on Bisi's calendar, so every other closet now sees the gown as out. Bisi
   sends you an answer link, which opens in your own closet.

## The agents

| Agent | Job |
| --- | --- |
| `front` | Talks to the visitor, and answers when a friend's closet calls |
| `finder` | Picks from this closet, from tool results only |
| `asker` | Contacts friends' closets, after the visitor agrees |

| Action | Kind | Who can use it |
| --- | --- | --- |
| `search_items`, `check_dates` | read | This page, and friends' closets |
| `read_my_details` | read | This page only |
| `request_borrow` | asks first | This page only |
| `borrow_from_friend` | opens this site's own window | Friends' closets only |

## What stays private

- **Size and event date** you save go to a friend's closet as private context (`sly_data`) after
  you press Allow. They skip the AI. Anything you type in the chat does go to the AI.
- **Address** never leaves your browser through the app. When a friend says yes, you can send it
  to them yourself.
- **Name and note** travel in the part of the request link after `#`, which browsers don't send to
  any server. The person who opens the link sees them.
- **The calendar** stores a reference, an item and two dates. No names.
- **The network file is public.** It holds instructions and nothing about a person.
- Every closet's list and calendar can be read by anyone who has its address. List only what you
  are happy to show.

A request is not signed, so anyone can type any name. The owner's page says to check that the
message came from the friend it names.

## Run it

Needs Node 22 or later. There is nothing to install.

```shell
npm run dev                 # three closets, at three addresses
npm run dev -- ada bisi     # leave Zainab out, to see a friend's site being down
npm test                    # the rules, links and calendar
npm run e2e                 # the whole borrow in a real browser. Needs Playwright
```

`npm run dev` prints the addresses and the owner passphrase. To chat, open a closet, then **AI
model settings**, and paste a key from Otari, OpenAI, OpenRouter or another listed provider. The
key stays in your browser. Use one with a spending limit.

The browser test uses a scripted stand-in for the AI, so it checks the sites, consent, privacy
and borrowing. It does not check how well a real model follows the instructions.

## Put it online

Each closet is its own Vercel project made from this repository.

1. Create three projects from this repository. In each, set `CLOSET` to `ada`, `bisi` or `zainab`
   and `OWNER_PASSPHRASE` to a long passphrase of its own. The first build fails, because the next
   step isn't done yet.
2. Put the three `https://` addresses under `live` in `closets/origins.json`, then commit and push.
3. In each project, connect an Upstash Redis store from the Storage tab, then redeploy. Without a
   store the closet works, but a yes can't mark the item as out. The owner's page then shows the
   line to add to `closet.json`.
4. Turn off Vercel's Deployment Protection for production, or friends' sites can't read the files.
5. Check each site:

   ```shell
   git clone https://github.com/cognizant-ai-labs/agentic-web
   node agentic-web/conformance/check_site.mjs https://your-closet.vercel.app/
   ```

A closet also runs on any static host. Build it with
`node scripts/build.mjs --closet ada --out public`, and send the headers in `vercel.json`.

## Host your own closet

1. Open `start.html` on any closet. Name yours, pick a colour, add your clothes, and save a .zip. It is made in
   your browser, and nothing is sent anywhere. Fork this project and put the folder from the .zip in `closets/`.
   By hand, copy a folder that is there, edit its `closet.json`, and set `sample` to `false`.
2. To add a piece, open `add.html` on your closet, choose a photo and fill in the form. It makes the photo smaller,
   takes out where it was taken, checks everything, and gives you the lines to paste. Nothing leaves your device.
   By hand, put the photo in `img/` and leave out `look`, which only the modelled samples have.
3. List your friends' closet folders in `friends`, and have them list yours. Both sides must agree.
4. Add its address to `closets/origins.json`, so that friends' closets can find it. On Vercel a closet with no
   friends yet finds its own address.

The build checks the file and says what to fix. Sizes, occasions, item types and lend rules are in
`src/js/closet.js`.

## Where things are

- `closets/` holds each closet's clothes and colours
- `src/` is the site. `src/js/closet.js` has every rule about matching and dates
- `src/js/piece-form.js`, `src/js/start.js` and `src/js/zip.js` make a new closet in the browser
- `src/network.hocon` holds the agents' instructions
- `src/bridge/` is what friends' closets can use
- `api/` and `lib/` are the owner's calendar
- `vendor/agentify-website/` is the official runtime and build tools, unchanged (Apache 2.0)

The fonts are Gloock and Instrument Sans, under the Open Font License. Their licences are in
`src/fonts/`.
