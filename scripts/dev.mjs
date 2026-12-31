// Build and serve all three closets on this computer, at three different addresses.
// It uses the headers from vercel.json, and keeps accepted loans in memory.
//   npm run dev              all three
//   npm run dev -- ada bisi  leave one out, to see what happens when a friend's site is down
import { readFile } from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { Calendar, memoryStore } from "../lib/calendar.mjs";
import { build } from "./build.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const LOCAL_PASSPHRASE = "local-only";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".css": "text/css", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".woff2": "font/woff2", ".txt": "text/plain", ".hocon": "text/plain" };

const { headers } = JSON.parse(await readFile(path.join(ROOT, "vercel.json"), "utf8"));
const rules = headers.map((rule) => ({
  // Only the two forms vercel.json uses: "/:name(regex)" and "/folder/:path*".
  match: new RegExp(`^${rule.source.replace(/:\w+\((.*)\)/, "(?:$1)").replace(/\/:\w+\*/, "/.*")}$`),
  headers: rule.headers,
}));

async function send(response, reply) {
  response.writeHead(reply.status, Object.fromEntries(reply.headers));
  response.end(Buffer.from(await reply.arrayBuffer()));
}

export async function serve(id, { calendarDown = () => false } = {}) {
  const out = path.join(ROOT, "dist", id);
  const { origin } = await build({ id, mode: "local", out });
  const closet = JSON.parse(await readFile(path.join(ROOT, "closets", id, "closet.json"), "utf8"));
  const memory = memoryStore();
  const store = async (...command) => {
    if (calendarDown()) throw "The calendar store is down (on purpose, in this test).";
    return memory(...command);
  };
  const calendar = new Calendar({ closet: { ...closet, id }, store, passphrase: LOCAL_PASSPHRASE });
  const server = http.createServer(async (request, response) => {
    if (!URL.canParse(request.url, origin)) return void response.writeHead(400).end();
    const { pathname } = new URL(request.url, origin);
    if (pathname === "/api/calendar") {
      const chunks = [];
      for await (const chunk of request) chunks.push(chunk);
      const body = request.method === "POST" ? Buffer.concat(chunks) : undefined;
      const handler = { GET: "GET", POST: "POST" }[request.method];
      await send(response, handler ? await calendar[handler](new Request(new URL(request.url, origin), { method: request.method, body })) : new Response(null, { status: 405 }));
      return;
    }
    const file = path.join(out, decodeURIComponent(pathname.endsWith("/") ? `${pathname}index.html` : pathname));
    const extra = Object.fromEntries(rules.filter((rule) => rule.match.test(pathname)).flatMap((rule) => rule.headers.map(({ key, value }) => [key, value])));
    try {
      if (!file.startsWith(out + path.sep)) throw new Error("outside");
      const content = await readFile(file);
      response.writeHead(200, { "content-type": `${TYPES[path.extname(file)] || "application/octet-stream"}; charset=utf-8`, "cache-control": "no-store", ...extra });
      response.end(content);
    } catch {
      response.writeHead(404, extra);
      response.end("Not found");
    }
  });
  // Bisi and Zainab share the name localhost, but the port makes them separate origins.
  await new Promise((resolve, reject) => server.once("error", reject).listen(Number(new URL(origin).port), "127.0.0.1", resolve));
  return { id, origin, server };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const wanted = process.argv.slice(2);
  const ids = wanted.length ? wanted : ["ada", "bisi", "zainab"];
  const running = [];
  for (const id of ids) running.push(await serve(id));
  console.log(`\n${running.map(({ id, origin }) => `${id.padEnd(8)} ${origin}/`).join("\n")}\n\nOwner passphrase here: ${LOCAL_PASSPHRASE}\nStop with Ctrl+C.`);
}
