// Retired-words guard (mirrors StephenBorst/nexus tools/check-copy.test.mjs).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { scan, termHits, wordHits } from "../tools/check-copy.mjs";

test("no shipped file uses a retired term or word in copy", () => {
  const { files, problems } = scan();
  assert.ok(files >= 8, `only ${files} shipped files scanned`);
  assert.deepEqual(problems, []);
});

test("every retired name is caught, comments included", () => {
  for (const s of [
    "CLEARED", "served TRADEABLE on", "Validated lead", "the first-30 record", "first 30 trades",
    "graded traders", "TRUSTLESS", "a proven edge", "proven strategies", 'from "./paperJudge.mjs"',
    "PAPER_JUDGE", "PROMOTION_LOCKS", "promotionLock", "badgeBar", "Graveyard", "HowWeGrade",
    "VerdictShare", "courtroom", ["Plan", "Run", "Prove"].map((w) => `${w} it.`).join(" "),
  ]) {
    assert.equal(termHits(`<!-- ${s} -->`).length, 1, s);
  }
  for (const s of ["cleared: true", "timer cleared", "tradeable", "PAPER_JUDGMENTS", "first 300 rows"]) {
    assert.equal(termHits(s).length, 0, s);
  }
});

test("copy is checked where people read it; URLs, paths, field names, and IDs are left alone", () => {
  for (const [f, s] of [
    ["a.html", "<p>Every call graded from public price.</p>"],
    ["a.html", '<meta name="description" content="How grading works">'],
    ["a.html", '<script type="application/ld+json">{"@type":"Article","headline":"How grading works"}</script>'],
    ["a.html", "<script>const x = 'No graded call yet.';</script>"],
    ["a.txt", "30+ trading bots run on paper."],
    ["a.txt", "Inputs, not a verdict."],
    ["a.txt", "Re-grade it later."],
    ["a.js", 'const label = "trustless grading";'],
  ]) {
    assert.ok(wordHits(s, f).length >= 1, `${f}: ${s}`);
  }
  for (const [f, s] of [
    ["a.html", '<a href="/settlement">How calls settle</a>'],
    ["a.html", '<div id="rec-people-graded"></div>'],
    ["a.html", "<script>const x = b.gradedWeek + ' closed this week';</script>"],
    ["a.html", "<script>// gradedWeek is the API wire field</script>"],
    ["a.txt", "See https://nexustradinglabs.com/settlement and https://bankr.bot/skills/nexus-trading-labs"],
    ["a.txt", "Use `grade` or fade_grade in JSON."],
    ["a.xml", "<loc>https://nexustradinglabs.com/settlement</loc>"],
  ]) {
    assert.equal(wordHits(s, f).length, 0, `${f}: ${s}`);
  }
});

test("CI runs the copy guard", () => {
  assert.match(readFileSync(new URL("../.github/workflows/checks.yml", import.meta.url), "utf8"), /run: node tools\/check-copy\.mjs/);
});
