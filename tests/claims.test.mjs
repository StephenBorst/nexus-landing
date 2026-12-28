// What every shipped page may not say, and where its own links must lead.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";

const ROOT = new URL("..", import.meta.url).pathname;
const read = (f) => readFileSync(`${ROOT}${f}`, "utf8");
const shipped = readdirSync(ROOT).filter((f) => /\.(html|txt|xml|js|svg)$/.test(f));
const pages = shipped.filter((f) => f.endsWith(".html"));

test("no page links the switched-off ledger anchor or says calls are stamped on-chain", () => {
  for (const f of shipped) {
    assert.doesNotMatch(read(f), /0x57a698df84a44F3dA3dac3E08CA455a55A4eff84/i, f);
    assert.doesNotMatch(read(f), /time-?stamped on-?chain|on-?chain calls|are anchored on|verify on arbitrum/i, f);
  }
});

test("strategies, never bots; the retired slogan stays gone", () => {
  for (const f of shipped) {
    assert.doesNotMatch(read(f).replaceAll("bankr.bot/", ""), /\bbots?\b/i, f);   // bankr.bot is a web address
    assert.doesNotMatch(read(f), /plan it\.\s*run it\.\s*prove it/i, f);
  }
});

test("green is for money and live: the home page's only green rules are .up and the LIVE pip", () => {
  const html = read("index.html");
  assert.deepEqual(html.split("\n").filter((l) => l.includes("var(--green)")).map((l) => l.trim()), [
    ".up{color:var(--green)}",
    ".live-dot{font-size:10px;color:var(--green)}",
    ".live-dot::before{content:'';display:inline-block;vertical-align:1px;margin-right:6px;width:6px;height:6px;border-radius:50%;background:var(--green);animation:pulse 2s infinite}",
  ]);
});

test("every link, icon, image and #section on our own site exists", () => {
  for (const f of pages) {
    const html = read(f);
    const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
    for (const [, url] of html.matchAll(/(?:(?:href|src|content)=|": ?)"(?:https:\/\/nexustradinglabs\.com)?(\/[^"/\s][^"\s]*|#[^"\s]+)"/g)) {
      if (url.startsWith("#")) { if (!/^#[0-9a-f]{6}$/i.test(url)) assert.ok(ids.has(url.slice(1)), `${f}: ${url}`); continue; }
      const path = url.slice(1).split(/[?#]/)[0];
      assert.ok(existsSync(`${ROOT}${path}`) || existsSync(`${ROOT}${path}.html`), `${f}: ${url}`);
    }
  }
});

// Open testing (2026-12-23): a strategy is running or stopped, live or not. Nothing on the site may describe the old ladder.
test("no stages, badges or passing bars: the retired strategy ladder stays gone", () => {
  for (const f of shipped.filter((f) => /\.(html|txt)$/.test(f))) {
    const text = read(f).replace(/<script(?![^>]*ld\+json)[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, "");
    assert.doesNotMatch(text, /\bCLEARED\b|cleared the bar|\bTradeable\b|holdout coins|30 paper trades|fall(?:s|en)? back a stage|every signal.s stage|whatever its stage/i, f);
  }
});

test("a live strategy's line prints its trade count, with no target", () => {
  assert.doesNotMatch(read("index.html"), /paper\.target/);
});
