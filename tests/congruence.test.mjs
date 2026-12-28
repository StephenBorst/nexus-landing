// Smoky Obsidian Mercury congruence: type, palette roles, heading punctuation, stale routes.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ROOT = new URL("..", import.meta.url).pathname;
const read = (f) => readFileSync(`${ROOT}${f}`, "utf8");
const PAGES = ["index.html", "settlement.html", "paper.html", "agent-safety.html", "privacy.html"];

test("titles and headings carry no trailing period", () => {
  for (const page of PAGES) {
    const html = read(page);
    for (const [, tag, inner] of html.matchAll(/<(title|h1|h2|h3|h4)[^>]*>([\s\S]*?)<\/\1>/gi)) {
      const text = inner.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      assert.ok(!text.endsWith("."), `${page} <${tag}>: ${text}`);
    }
    for (const [, inner] of html.matchAll(/class="[^"]*(?:section-title|card-title)[^"]*"[^>]*>([\s\S]*?)<\//g)) {
      const text = inner.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      assert.ok(!text.endsWith("."), `${page} title class: ${text}`);
    }
  }
});

test("Manrope + IBM Plex Mono only, self-hosted on every page (no Google Fonts)", () => {
  for (const page of PAGES) {
    assert.doesNotMatch(read(page), /fonts\.(googleapis|gstatic)\.com/, page);
  }
  const css = read("obsidian-mercury.css");
  const families = [...css.matchAll(/@font-face\{font-family:"?([^";]+)"?;/g)].map((m) => m[1]);
  assert.deepEqual([...new Set(families)].sort(), ["IBM Plex Mono", "Manrope"]);
  assert.doesNotMatch(read("_headers"), /fonts\.(googleapis|gstatic)\.com/, "CSP allows no font CDN");
});

test("palette roles: amber tokens exist, no blue-black nav tint, no pure-white text", () => {
  const css = read("obsidian-mercury.css");
  assert.match(css, /--amber:#fbbf24;/);
  assert.match(css, /--amber-soft:#e0a458;/);
  for (const f of [...PAGES, "obsidian-mercury.css"]) {
    assert.doesNotMatch(read(f), /rgba\(8,10,14/, `${f}: blue-black tint`);
    assert.doesNotMatch(read(f), /color:#fff(?:fff)?[;}]/, `${f}: pure-white text, use --text`);
  }
});

test("side and result words wear their colour in the last-closed line", () => {
  const html = read("index.html");
  assert.match(html, /dir==='LONG'\?'up':'dn'/, "LONG green, SHORT red");
  assert.match(html, /c\.outcome==='WIN'\?'up':'dn'/, "Win green, Loss red");
  assert.match(html, /\.warn\{color:var\(--amber-soft\)\}/, "unavailable states wear soft amber");
});

test("no stale /grading route or badge language outside the legacy redirect", () => {
  for (const f of [...PAGES, "obsidian-mercury.css", "_headers", "llms.txt", "sitemap.xml"]) {
    assert.doesNotMatch(read(f), /\/grading/, f);
  }
  assert.match(read("_headers"), /^\/settlement$/m, "settlement gets the no-cache HTML rule");
  assert.match(read("_redirects"), /^\/grading \/settlement 301$/m, "legacy redirect stays");
  assert.doesNotMatch(read("index.html"), /tag-badge|Leaderboard badge/);
});

test("CSP connect-src covers every origin the home page fetches", () => {
  const headers = read("_headers");
  for (const origin of [
    "https://og.nexustradinglabs.com",
    "https://api.orderly.org",
    "https://api-evm.orderly.org",
    "https://orderly-proxy.stephenpatrick24.workers.dev",
  ]) {
    assert.ok(headers.includes(origin), origin);
  }
});
