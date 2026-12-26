// #record zero-state people rule (mirrors StephenBorst/nexus #1033 showPeople).
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const m = html.match(/const validBlock=[\s\S]*?(?=\/\* A failed refresh)/);
assert.ok(m, "renderRecord block found in index.html");
const helperMatch = html.match(/function agoShort[\s\S]*?function gradedText[^\n]*\n/);
assert.ok(helperMatch, "agoShort/gradedText found in index.html");

function makeHarness() {
  const els = new Map();
  const makeEl = () => {
    const classes = new Set();
    return {
      textContent: "",
      innerHTML: "",
      href: "",
      hidden: false,
      style: {},
      classList: {
        toggle(name, force) { force ? classes.add(name) : classes.delete(name); },
        contains(name) { return classes.has(name); },
      },
    };
  };
  for (const id of [
    "rec-live", "rec-title", "rec-sub", "rec-paper", "rec-share",
    "rec-stats-grid", "rec-people-cell", "rec-people-open", "rec-people-graded",
    "rec-engines-open", "rec-engines-graded", "rec-last",
  ]) els.set(id, makeEl());
  const ctx = {
    document: { getElementById: (id) => els.get(id) || null },
    esc: (s) => String(s ?? ""),
    APP: "https://trade.nexustradinglabs.com",
    Date, Math, Number, Array, Set, encodeURIComponent,
  };
  vm.createContext(ctx);
  const api = vm.runInContext(`${helperMatch[0]}\n${m[0]}\n;({ renderRecord, showPeople });`, ctx);
  return { els, renderRecord: api.renderRecord, showPeople: api.showPeople };
}

const now = Date.now();
const day = 86_400_000;
const ENGINES = { open: 2, gradedWeek: 5, last: { at: now - 3_600_000, symbol: "PERP_BTC_USDC", direction: "LONG", outcome: "WIN", r: 1.5, engine: true, path: "/proof" } };
const EMPTY_ENGINES = { open: 0, gradedWeek: 0, last: null };

test("CSS collapses #record grid to one borderless column when People is hidden", () => {
  assert.match(html, /#record \.stats-grid\.solo\{grid-template-columns:1fr\}/);
  assert.match(html, /#record \.stats-grid\.solo \.stat-cell\{border-right:none\}/);
  assert.match(html, /<div class="stats-grid" id="rec-stats-grid">/);
  assert.match(html, /<div class="stat-cell" id="rec-people-cell">/);
});

test("zero people (0 open, 0 this week, old last close) hides People while Strategies has data", () => {
  const { els, renderRecord } = makeHarness();
  renderRecord({ ok: true, open: 0, gradedWeek: 0, last: { at: now - 21 * day }, engines: ENGINES, headline: null, signals: [] });
  assert.equal(els.get("rec-people-cell").hidden, true);
  assert.equal(els.get("rec-stats-grid").classList.contains("solo"), true);
  assert.equal(els.get("rec-people-open").textContent, "");
  assert.equal(els.get("rec-people-graded").textContent, "");
  assert.equal(els.get("rec-engines-open").textContent, "2 open");
  assert.equal(els.get("rec-engines-graded").textContent, "5 closed this week");
});

test("People reappears automatically when either open > 0 or gradedWeek > 0, and hides again if back to 0", () => {
  const { els, renderRecord } = makeHarness();
  renderRecord({ ok: true, open: 0, gradedWeek: 0, last: { at: now - 21 * day }, engines: ENGINES });
  assert.equal(els.get("rec-people-cell").hidden, true);

  renderRecord({ ok: true, open: 1, gradedWeek: 0, last: { at: now - 21 * day }, engines: ENGINES });
  assert.equal(els.get("rec-people-cell").hidden, false);
  assert.equal(els.get("rec-stats-grid").classList.contains("solo"), false);
  assert.equal(els.get("rec-people-open").textContent, "1 open");
  assert.match(els.get("rec-people-graded").textContent, /last closed 21d ago/);

  renderRecord({ ok: true, open: 0, gradedWeek: 2, last: { at: now - 3_600_000 }, engines: ENGINES });
  assert.equal(els.get("rec-people-cell").hidden, false);
  assert.equal(els.get("rec-stats-grid").classList.contains("solo"), false);
  assert.equal(els.get("rec-people-open").textContent, "0 open");
  assert.equal(els.get("rec-people-graded").textContent, "2 closed this week");

  renderRecord({ ok: true, open: 0, gradedWeek: 0, last: { at: now - 21 * day }, engines: ENGINES });
  assert.equal(els.get("rec-people-cell").hidden, true);
  assert.equal(els.get("rec-stats-grid").classList.contains("solo"), true);
});

test("when both People and Strategies are empty, or pulse fails, both cells stay visible", () => {
  const { els, renderRecord, showPeople } = makeHarness();
  assert.equal(showPeople({ open: 0, gradedWeek: 0, last: null, engines: EMPTY_ENGINES }), true);
  renderRecord({ ok: true, open: 0, gradedWeek: 0, last: null, engines: EMPTY_ENGINES });
  assert.equal(els.get("rec-people-cell").hidden, false);
  assert.equal(els.get("rec-stats-grid").classList.contains("solo"), false);

  renderRecord(null);
  assert.equal(els.get("rec-people-cell").hidden, false);
  assert.equal(els.get("rec-stats-grid").classList.contains("solo"), false);
  assert.equal(els.get("rec-people-open").textContent, "—");
  assert.equal(els.get("rec-engines-open").textContent, "—");
});
