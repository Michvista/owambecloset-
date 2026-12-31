// GET: the dates that are out. POST: the owner accepts a request or marks an item back.
import { readFileSync } from "node:fs";
import path from "node:path";
import { Calendar, upstash } from "../lib/calendar.mjs";

const id = process.env.CLOSET;
if (!/^[a-z0-9-]+$/.test(id || "")) throw new Error("Set CLOSET to a folder name in closets/.");
const closet = JSON.parse(readFileSync(path.join(process.cwd(), "closets", id, "closet.json"), "utf8"));
const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const calendar = new Calendar({
  closet: { ...closet, id },
  store: url && token ? upstash(url, token) : null,
  passphrase: process.env.OWNER_PASSPHRASE,
});

export const GET = () => calendar.GET();
export const POST = (request) => calendar.POST(request);
