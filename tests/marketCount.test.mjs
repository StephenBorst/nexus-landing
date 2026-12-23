// The home page hardcodes no market count (borst 2026-12-23): the Record card's live number from Orderly is the only
// one, so the two can't disagree. llms.txt still states one, which must match the app repo's store listings (StephenBorst/nexus, tools/marketCount.test.mjs pins
// the same string). Tests never touch the network, so a bump = change MARKET_COUNT_CLAIM in BOTH repos together.
// `#stat-mkts` stays live from Orderly: it is not this claim.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const MARKET_COUNT_CLAIM = "140+";
const ROOT = new URL("..", import.meta.url).pathname;
const read = (f) => readFileSync(join(ROOT, f), "utf8");

// "N+ markets" / "N+ perp markets" / "N+ perps", also across tags.
const CLAIM = /\b(\d{2,3}\+)\s*(?:perp\s+)?(?:markets|perps)\b/gi;
const plain = (s) => s.replace(/<[^>]*>/g, " ").replace(/&nbsp;|&middot;|&amp;/g, " ").replace(/\s+/g, " ");
const claimsIn = (s) => [...plain(s).matchAll(CLAIM)].map((m) => m[1]);

test("the home page hardcodes no market count; the live Record card owns it", () => {
  const html = read("index.html");
  const hero = html.match(/<p class="hero-sub">([\s\S]*?)<\/p>/)?.[1] ?? "";
  assert.equal(hero, "Perp markets. One terminal.");
  assert.deepEqual(claimsIn(html), []);
});

test("llms.txt states the pinned count", () => {
  assert.deepEqual(claimsIn(read("llms.txt")), [MARKET_COUNT_CLAIM]);
});

test("no page, meta tag, JSON-LD or text file states a different 'N+ markets'", () => {
  const files = readdirSync(ROOT).filter((f) => /\.(html|txt|xml)$/.test(f));
  assert.ok(files.includes("index.html") && files.includes("llms.txt"));
  const wrong = [];
  for (const f of files) for (const c of claimsIn(read(f))) if (c !== MARKET_COUNT_CLAIM) wrong.push(`${f}: ${c}`);
  assert.deepEqual(wrong, [], `stale market-count claims (expected ${MARKET_COUNT_CLAIM}):\n${wrong.join("\n")}`);
});

test("the live market count stays live (#stat-mkts is filled from Orderly, never hardcoded)", () => {
  assert.match(read("index.html"), /<b id="stat-mkts">&mdash;<\/b>/);
});
