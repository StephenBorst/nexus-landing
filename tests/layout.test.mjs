// The home page's shape: Proof straight after the hero, four core cards + one strip of tools, one PRO card.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import funnel from "../funnel.js";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const section = (id) => html.match(new RegExp(`<section[^>]*id="${id}"[\\s\\S]*?</section>`))[0];
const texts = (src, cls) => [...src.matchAll(new RegExp(`class="${cls}">([^<]+)<`, "g"))].map((m) => m[1]);

test("sections run hero, proof, terminal, PRO, FAQ", () => {
  assert.deepEqual([...html.matchAll(/<section[^>]*id="([^"]+)"/g)].map((m) => m[1]), ["top", "proof", "terminal", "pro", "faq"]);
});

test("the terminal is four cards and one strip; no tool is named just Nexus", () => {
  const t = section("terminal");
  assert.deepEqual(texts(t, "card-title"), ["Market Intelligence &amp; The Read", "The Nexus Thesis Engine", "Wallet X-Ray", "Autonomous agent"]);
  assert.deepEqual(texts(t, "tool-name"), ["AI Copilot", "Spot swaps", "Copy &amp; Feed", "Arena", "Bankr skill"]);
  assert.equal(t.match(/<a class="tool-row" href="https:/g).length, 5);
});

test("PRO is one card holding the features, the price, the terms and the CTA", () => {
  const p = section("pro");
  assert.equal(p.match(/class="card[ "]/g).length, 1);
  assert.equal(p.match(/<li>/g).length, 8);
  for (const s of ["$20/mo", "$15", "100M&nbsp;$NEXUS", "No yield. No revenue share.", 'class="btn-primary nx-pill-silver">Get PRO<']) assert.ok(p.includes(s), s);
});

test("only the Get PRO button counts as get_pro (funnel.js reads a link's words)", () => {
  const links = [...html.matchAll(/<a ([^>]*)>([\s\S]*?)<\/a>/g)].map((m) => ({ href: m[1].match(/href="([^"]*)"/)[1], textContent: m[2].replace(/<[^>]+>/g, "") }));
  assert.deepEqual(links.filter((a) => funnel.ctaFor(a)?.cta === "get_pro").map((a) => a.textContent), ["Get PRO"]);
});

test("a #section lands below the fixed nav", () => {
  assert.match(html, /html\{[^}]*scroll-padding-top:60px/);
});
