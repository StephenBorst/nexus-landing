// The landing's words and live numbers (2026-12-22): no slogan, no on-chain proof claim while posting is paused, no hardcoded
// bot count but the "30+" fallback, and a feed that is missing, old or broken shows no number. Never touches the network.
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync, readdirSync } from "node:fs";

const ROOT = new URL("..", import.meta.url).pathname;
const read = (f) => readFileSync(`${ROOT}${f}`, "utf8");
const pages = readdirSync(ROOT).filter((f) => /\.(html|txt)$/.test(f));
const html = read("index.html");

test("the old slogan is gone everywhere, and no page sends people to verify a hash that isn't posted", () => {
  for (const f of pages) {
    assert.doesNotMatch(read(f), /plan it\b|run it\.|prove it\b(?!’)/i, f);
    assert.doesNotMatch(read(f), /verify on arbitrum|verify ledger|arbiscan\.io\/address\/0x57a698/i, f);
  }
  assert.match(read("grading.html"), /Posting the hash on-chain is paused/);
});

test("the total is named a total, on paper, after costs; never 'per $100 risked'", () => {
  assert.match(html, /Total across all bots, \$100 risked per trade, on paper, after fees and funding\./);
  assert.match(read("grading.html"), /total across all bots, \$100 risked per trade, on paper, after fees and funding/);
  for (const f of pages) assert.doesNotMatch(read(f), /(\$|dollars) per \$100/i, f);
});

test("the page's FAQ and its JSON-LD say the same thing", () => {
  const text = (s) => s.replace(/<a class="faq-more"[\s\S]*?<\/a>/g, "").replace(/<[^>]*>/g, "").replace(/&rsquo;/g, "’").replace(/&nbsp;/g, " ").replace(/&[lr]dquo;/g, "").replace(/ ↗| &#8599;/g, "").replace(/\s+/g, " ").trim();
  const ld = JSON.parse(html.match(/<script type="application\/ld\+json">\s*(\{"@context"[^\n]*FAQPage[^\n]*)/)[1]);
  const page = text(html.slice(html.indexOf('id="faq"')));
  for (const q of ld.mainEntity) assert.ok(page.includes(text(q.acceptedAnswer.text)), q.name);
});

// ── the live block, run as the page runs it, on a fake document ──
function run({ story, hidden = false }) {
  const els = new Map();
  const el = (id) => { if (!els.has(id)) els.set(id, { textContent: id === "bot-count" ? "30+" : "", innerHTML: "", className: "", style: {} }); return els.get(id); };
  const src = html.slice(html.indexOf("const APP="), html.indexOf("function gradedText")) + html.slice(html.indexOf("const STORY="), html.indexOf("async function getJson"));
  vm.runInNewContext(`${src};renderStory(STORY_IN)`, { document: { getElementById: el }, STORY_IN: story, Date, hidden });
  return el;
}
const side = (name, usd, tone, closed) => ({ name, usd, tone, closed });
const cell = (usd, tone, rate) => ({ usd, tone, closed: 5, closedText: "5 closed", rate });
const good = () => ({ builtAt: Date.now() - 60_000, title: "This week both sides lost money.", sub: "Same over 30 days.", gaps: null, bots: { total: 32, open: 9, unread: 0 },
  windows: [{ key: "d7", sides: [side("Longs", "−$455", "neg", 73), side("Shorts", "−$1,763", "neg", 57)] }, { key: "d30", sides: [side("Longs", "−$3,430", "neg", 212), side("Shorts", "+$3,808", "pos", 204)] }],
  families: [{ name: "Funding & basis", what: "<b>x</b>", d7: cell("−$522", "neg", "34% · BE 41%"), d30: cell("+$10", "pos", "too few") }] });

test("a red week is drawn as it is, with the live bot count", () => {
  const el = run({ story: good() });
  assert.equal(el("bot-count").textContent, "32");
  assert.deepEqual([el("st-d7-shorts").textContent, el("st-d7-shorts").className], ["−$1,763", "stat-value dn"]);
  assert.equal(el("st-d30-shorts").className, "stat-value up");
  const rows = el("fam-rows").innerHTML;
  assert.match(rows, /won 34%, needed 41%/, "a win rate never without the one it needed");
  assert.match(rows, /too few/);
  assert.match(rows, /Funding &amp; basis/);
  assert.doesNotMatch(rows, /<b>x<\/b>/, "feed text is escaped");
});

test("no feed, an old one, or a broken one: no number, and the page keeps its 30+", () => {
  const old = good(); old.builtAt = Date.now() - 7 * 3600_000;
  const broken = good(); broken.windows.pop();
  for (const story of [null, {}, { ok: false, error: "story_unread" }, old, broken]) {
    const el = run({ story });
    assert.equal(el("bot-count").textContent, "30+");
    assert.equal(el("st-d7-longs").textContent, "—");
    assert.match(el("st-title").textContent, /unavailable/);
    assert.doesNotMatch(el("fam-rows").innerHTML, /\$/);
  }
  const noCount = good(); delete noCount.bots;
  const el = run({ story: noCount });
  assert.equal(el("bot-count").textContent, "30+", "a feed without the count still draws its money");
  assert.equal(el("st-d7-longs").textContent, "−$455");
});

test("the only bot count typed into the page is the fallback", () => {
  assert.match(html, /<span id="bot-count">30\+<\/span> strategies trading on paper, in public/);
  for (const f of pages) assert.doesNotMatch(read(f).replace('<span id="bot-count">30+</span>', ""), /\b3\d\+?\s+(strategies|bots|engines)\b/i, f);
});
