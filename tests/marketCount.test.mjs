// Nothing on the landing hardcodes a market count (borst 2026-12-23): `#stat-mkts` in the Record card, live from
// Orderly, is the only one, so no written number can go stale. Tests never touch the network.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname;
const read = (f) => readFileSync(join(ROOT, f), "utf8");

// "N+ markets" / "N+ perp markets" / "N+ perps", also across tags.
const CLAIM = /\b(\d{2,3}\+)\s*(?:perp\s+)?(?:markets|perps)\b/gi;
const plain = (s) => s.replace(/<[^>]*>/g, " ").replace(/&nbsp;|&middot;|&amp;/g, " ").replace(/\s+/g, " ");
const claimsIn = (s) => [...plain(s).matchAll(CLAIM)].map((m) => m[1]);

test("the home page hardcodes no market count; the live Record card owns it", () => {
  const hero = read("index.html").match(/<p class="hero-sub">([\s\S]*?)<\/p>/)?.[1] ?? "";
  assert.equal(hero, "Trade spot and leveraged crypto, RWAs, indices, and commodities");
});

test("no page, meta tag, JSON-LD or text file states an 'N+ markets' count", () => {
  const files = readdirSync(ROOT).filter((f) => /\.(html|txt|xml)$/.test(f));
  assert.ok(files.includes("index.html") && files.includes("llms.txt"));
  assert.deepEqual(claimsIn("140+ perp markets, 130+ markets"), ["140+", "130+"], "the matcher still sees one");
  assert.deepEqual(files.flatMap((f) => claimsIn(read(f)).map((c) => `${f}: ${c}`)), []);
});

test("the live market count stays live (#stat-mkts is filled from Orderly, never hardcoded)", () => {
  assert.match(read("index.html"), /<b id="stat-mkts">&mdash;<\/b>/);
});
