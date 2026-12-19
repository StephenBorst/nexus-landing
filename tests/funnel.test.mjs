// Run: node --test tests/funnel.test.mjs
// The landing's CTA beacon (funnel.js): every button that opens the app gets a usable name, only app links are counted, and the
// payload carries nothing but the step, device, a random id, the button's slug and the page it opens.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const F = require("../funnel.js");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const src = readFileSync(new URL("../funnel.js", import.meta.url), "utf8");

test("slug: the button's own words", () => {
  assert.equal(F.slug("Launch The Lab"), "launch_the_lab");
  assert.equal(F.slug("See the record \u2192"), "see_the_record");
  assert.equal(F.slug(""), "");
  assert.equal(F.slug("\u2192"), "");
  assert.ok(F.slug("x".repeat(90)).length <= 40);
});

test("dest: the app page only; no query, no hash, nothing for other hosts", () => {
  assert.equal(F.destOf("https://trade.nexustradinglabs.com/lab"), "/lab");
  assert.equal(F.destOf("https://trade.nexustradinglabs.com/feed?board=x"), "/feed");
  assert.equal(F.destOf("https://trade.nexustradinglabs.com/Proof/"), "/proof");
  assert.equal(F.destOf("https://trade.nexustradinglabs.com"), "/");
  assert.equal(F.destOf("https://trade.nexustradinglabs.com/token/0x3D958634ab725B627919EF8F2Ed59227309fDba3?venue=spot"), "/token/0x3d958634ab725b627919ef8f2ed59227309fdba3");
  assert.equal(F.destOf("https://arbiscan.io/address/0x57a6"), "");
  assert.equal(F.destOf("https://trade.nexustradinglabs.com.evil.example/lab"), "");
  assert.equal(F.destOf("#proof"), "");
});

test("every link to the app on the landing has a usable CTA name and destination", () => {
  const re = /<a ([^>]*href="(https:[/][/]trade[.]nexustradinglabs[.]com[^"]*)"[^>]*)>([^]*?)<[/]a>/g;
  let n = 0;
  for (const m of html.matchAll(re)) {
    n++;
    const named = /data-cta="([^"]+)"/.exec(m[1]);
    const text = named ? named[1] : m[3].replace(/<[^>]*>/g, " ").replace(/&[a-z#0-9]+;/gi, " ");
    assert.notEqual(F.slug(text), "", `no CTA name for ${m[2]}`);
    assert.notEqual(F.destOf(m[2]), "", `no destination for ${m[2]}`);
  }
  assert.ok(n >= 8, `expected the landing's app links, found ${n}`);
});

test("the landing loads it, and the beacon sends no wallet, IP or cookie", () => {
  assert.match(html, /<script src="[/]funnel[.]js" defer><[/]script>/);
  assert.equal(F.ENDPOINT, "https://og.nexustradinglabs.com/funnel/event");
  assert.match(src, /sendBeacon/);
  assert.match(src, /text[/]plain/);
  assert.doesNotMatch(src, /document[.]cookie|localStorage|ethereum|address|referrer/);
  assert.equal(F.deviceOf(359), "mobile");
  assert.equal(F.deviceOf(1280), "desktop");
});
