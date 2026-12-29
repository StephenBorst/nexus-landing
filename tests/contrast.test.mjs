// Text on every page stays readable (WCAG AA, 4.5:1) on both page surfaces, and all pages share obsidian-mercury.css.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ROOT = new URL("..", import.meta.url).pathname;
const read = (f) => readFileSync(`${ROOT}${f}`, "utf8");
const html = read("index.html");
const sharedCss = read("obsidian-mercury.css");
const PAGES = ["index.html", "settlement.html", "paper.html", "agent-safety.html", "privacy.html"];

const token = (n) => sharedCss.match(new RegExp(`--${n}:(#[0-9a-f]{6})`))[1];
const lum = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

test("text, fog and muted clear 4.5:1 on --bg and --bg2, in that order of brightness", () => {
  for (const bg of ["bg", "bg2"]) {
    const [text, fog, muted] = ["text", "fog", "muted"].map((t) => ratio(token(t), token(bg)));
    assert.ok(muted >= 4.5, `muted on ${bg}: ${muted.toFixed(2)}`);
    assert.ok(text > fog && fog > muted);
  }
});

test("the surfaces stay obsidian", () => {
  assert.equal(token("bg"), "#050608");
  assert.equal(token("bg2"), "#141416");
});

test("every shipped HTML page loads shared obsidian-mercury.css with no --muted override and no green brand", () => {
  for (const p of PAGES) {
    const src = read(p);
    assert.match(src, /<link rel="stylesheet" href="\/obsidian-mercury\.css"\/?>/, p);
    assert.doesNotMatch(src, /--muted:/, `${p}: must inherit --muted from obsidian-mercury.css`);
    assert.doesNotMatch(src, /#71717a/i, `${p}: failing muted gray must stay gone`);
    if (p !== "index.html") {
      assert.match(src, /class="nx-subnav"/, `${p}: shared Obsidian Mercury header`);
      assert.match(src, /src="\/logo-mark\.svg"/, `${p}: transparent header logo`);
      assert.match(src, /class="nx-pill-silver nx-pill-nav"/, `${p}: header metallic pill CTA`);
      assert.doesNotMatch(src, /var\(--green\)|#3ecf8e/i, `${p}: bone-only accents on subpages`);
    }
  }
});

test("--accent-dim colours no text (it is a hairline tone, below text contrast)", () => {
  const rules = [...html.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => /(?<![-\w])color:var\(--accent-dim\)/.test(m[2])).map((m) => m[1].trim());
  assert.deepEqual(rules, []);
  assert.doesNotMatch(html, /style="[^"]*[;"]color:var\(--accent-dim\)/);
});

test("obsidian mercury pill text clears 4.5:1 contrast on both --bg and --bg2", () => {
  const pillText = token("text");
  assert.match(sharedCss, /--nx-pill-bg:/);
  assert.match(sharedCss, /--nx-pill-border:rgba\(255,255,255,0\.30\)/);
  assert.match(sharedCss, /--nx-pill-rim:/);
  assert.match(sharedCss, /--nx-pill-flare:/);
  // Composite top sheen (white 5% over obsidian rgba(10,10,11,0.72)) over both page surfaces.
  const toHex = (c) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const blend = (top, topA, under) => top.map((v, i) => v * topA + under[i] * (1 - topA));
  for (const bg of ["bg", "bg2"]) {
    const obsidian = blend([10, 10, 11], 0.72, rgb(token(bg)));
    const brightest = blend([255, 255, 255], 0.05, obsidian);
    const cr = ratio(pillText, toHex(brightest));
    assert.ok(cr >= 4.5, `pill text on ${bg}: ${cr.toFixed(2)}`);
  }
});

test("landing ground is unified #050608, FAQ slab gone, hairlines only", () => {
  assert.doesNotMatch(html, /background:var\(--bg2\)/);
  assert.match(html, /\.section\{background:var\(--bg\)/);
  assert.match(html, /\.section-alt\{background:var\(--bg\);border-top:1px solid var\(--border\);border-bottom:1px solid var\(--border\)\}/);
  assert.match(html, /\.faq-list\{border:1px solid var\(--border\)/);
  assert.match(html, /\.faq-item\{border-bottom:1px solid var\(--border\);background:var\(--bg\)\}/);
  assert.match(html, /footer\{background:var\(--bg\);border-top:1px solid var\(--border\)/);
  assert.match(sharedCss, /\.nx-obsidian,\.card\.nx-obsidian\{\s*background:var\(--bg\);\s*border:1px solid var\(--border\);\s*border-radius:10px;\s*box-shadow:none;/);
  for (const t of ["text", "fog", "muted"]) assert.ok(ratio(token(t), token("bg")) >= 4.5, `${t} on unified ground`);
});
