#!/usr/bin/env node
// ── Retired-words guard (mirrors StephenBorst/nexus tools/check-copy.mjs) ─────
// Stages, verdicts, the badge and "graded" copy were retired on 2026-12-23.
// Strategies are running or stopped, `live` is a hand-set switch, and /proof is the raw record.
// Say it plainly: a call settles from public price, a read is measured, a strategy is running or stopped.
//
// Zero-dependency version for this static site repo:
//   1. TERMS: retired names, anywhere in a shipped file, comments included.
//   2. WORDS: grade / verdict / judge / trustless / bots, in readable copy across HTML, JSON-LD,
//      inline JS strings, JS files, JSON, XML, and plain text. URLs, paths, backtick field names,
//      DOM IDs, and API wire keys (like `gradedWeek`) are not copy.
//
//   node tools/check-copy.mjs        # check (exit 1 on a hit)
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const ROOT = new URL("../", import.meta.url).pathname;

// Kept in sync with StephenBorst/nexus tools/check-copy.mjs
export const TERMS = [
  /CLEARED/, /TRADEABLE/, /VALIDATED LEAD/i, /first[- ]30\b/i, /graded traders/i, /TRUSTLESS/, /proven (edge|strateg)/i,
  /paper[-_ ]?judge(?!ment)/i, /promotion[-_ ]?locks?/i, /badge[-_ ]?bar/i, /Graveyard/i, /HowWeGrade/, /VerdictShare/, /courtroom/i,
  /plan it\W+(run|automate) it\W+prove it/i,
];
export const WORDS = /(?<![-\w])(?:(?:un|re-?)?grad(?:e|es|ed|er|ers|ing|eable)|verdicts?|judg(?:e|es|ed|ing)|trustless(?:ly|ness)?|bots?)(?![-\w])/i;

// Strip URLs, relative paths, backticked field names, and HTML entities used as punctuation.
const cleanCopy = (s) => s
  .replace(/`[^`]*`/g, " ")
  .replaceAll("bankr.bot/", " ")
  .replace(/https?:\/\/[^\s"'<>)]+/g, " ")
  .replace(/(?<![\w])\/[A-Za-z0-9_./?=&-]+/g, " ")
  .replace(/&(?:ldquo|rdquo|lsquo|rsquo|middot|rarr|amp|nbsp|mdash|ndash|#\d+);/g, " ");

const lineOf = (src, idx) => src.slice(0, idx).split("\n").length;

/** Lines of `src` that name a retired term (comments included). */
export function termHits(src) {
  return src.split("\n").flatMap((line, i) => (TERMS.some((t) => t.test(line)) ? [{ line: i + 1, text: line.trim() }] : []));
}

/** Extract single- or double-quoted string literals containing whitespace (multi-word copy) from JS. */
function jsStringHits(src, offset = 0, fullSrc = src) {
  const hits = [];
  // Strip single-line and block comments while preserving newlines so line numbers stay accurate.
  const noComments = src.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, (m) => m.replace(/[^\n]/g, " "));
  const re = /(["'`])((?:\\.|(?!\1)[^\\])*)\1/g;
  let m;
  while ((m = re.exec(noComments)) !== null) {
    const raw = m[2];
    if (!/\s/.test(raw)) continue; // bare single word is likely a key, class, or ID
    const text = cleanCopy(raw).replace(/\s+/g, " ").trim();
    if (text && WORDS.test(text)) hits.push({ line: lineOf(fullSrc, offset + m.index), text });
  }
  return hits;
}

/** Extract readable strings from a JSON document recursively. */
function jsonStrings(val, out = []) {
  if (typeof val === "string") out.push(val);
  else if (Array.isArray(val)) for (const v of val) jsonStrings(v, out);
  else if (val && typeof val === "object") for (const v of Object.values(val)) jsonStrings(v, out);
  return out;
}

/** Readable copy in a shipped file that uses a retired word. */
export function wordHits(src, file = "page.html") {
  if (/\.html$/.test(file)) {
    const hits = [];
    // 1. Check metadata attributes (content, title, alt, aria-label).
    const attrRe = /\b(?:content|title|alt|aria-label)="([^"]*)"/gi;
    let m;
    while ((m = attrRe.exec(src)) !== null) {
      const text = cleanCopy(m[1]).replace(/\s+/g, " ").trim();
      if (text && WORDS.test(text)) hits.push({ line: lineOf(src, m.index), text });
    }
    // 2. Check JSON-LD script blocks.
    const ldRe = /<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi;
    while ((m = ldRe.exec(src)) !== null) {
      try {
        for (const s of jsonStrings(JSON.parse(m[1]))) {
          const text = cleanCopy(s).replace(/\s+/g, " ").trim();
          if (text && WORDS.test(text)) hits.push({ line: lineOf(src, m.index), text });
        }
      } catch { /* invalid JSON-LD is caught by seo-contract.test.mjs */ }
    }
    // 3. Check inline JS string literals.
    const jsRe = /<script(?![^>]*\bsrc=)(?![^>]*application\/ld\+json)[^>]*>([\s\S]*?)<\/script>/gi;
    while ((m = jsRe.exec(src)) !== null) {
      const bodyOffset = m.index + m[0].indexOf(m[1]);
      hits.push(...jsStringHits(m[1], bodyOffset, src));
    }
    // 4. Check visible text (strip scripts, styles, comments, and tags, keeping newlines for line numbers).
    const stripped = src
      .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/gi, (s) => s.replace(/[^\n]/g, " "))
      .replace(/<[^>]+>/g, " ");
    for (const [i, line] of stripped.split("\n").entries()) {
      const text = cleanCopy(line).replace(/\s+/g, " ").trim();
      if (text && WORDS.test(text)) hits.push({ line: i + 1, text });
    }
    return hits;
  }
  if (/\.(?:js|mjs|cjs)$/.test(file)) return jsStringHits(src);
  if (/\.json$/.test(file)) {
    const hits = [];
    try {
      for (const s of jsonStrings(JSON.parse(src))) {
        const text = cleanCopy(s).replace(/\s+/g, " ").trim();
        if (text && WORDS.test(text)) hits.push({ line: 1, text });
      }
    } catch { /* leave malformed JSON to JSON tests */ }
    return hits;
  }
  if (/\.(?:txt|md|xml)$/.test(file)) {
    const base = /\.xml$/.test(file) ? src.replace(/<[^>]+>/g, " ") : src;
    return base.split("\n").flatMap((line, i) => {
      const text = cleanCopy(line).replace(/\s+/g, " ").trim();
      return text && WORDS.test(text) ? [{ line: i + 1, text }] : [];
    });
  }
  return [];
}

const isShipped = (f) =>
  !f.startsWith("tests/") &&
  !f.startsWith("tools/") &&
  !f.startsWith(".github/") &&
  f !== "wrangler.jsonc" &&
  /\.(html|txt|md|js|mjs|css|json|xml)$/.test(f);

export function scan() {
  const files = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { cwd: ROOT, encoding: "utf8", maxBuffer: 16e6 })
    .split("\0").filter((f) => f && isShipped(f));
  const problems = [];
  for (const f of files) {
    let src;
    try { src = readFileSync(`${ROOT}${f}`, "utf8"); } catch { continue; }
    for (const h of termHits(src)) problems.push(`${f}:${h.line}: retired term: ${h.text.slice(0, 160)}`);
    for (const h of wordHits(src, f)) problems.push(`${f}:${h.line}: retired word in copy: ${h.text.slice(0, 160)}`);
  }
  return { files: files.length, problems };
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split("/").pop())) {
  const { files, problems } = scan();
  if (problems.length) {
    console.log("✗ retired words (keep in sync with StephenBorst/nexus tools/check-copy.mjs):\n");
    for (const p of problems) console.log(`  ${p}`);
    console.log("\nSay it plainly: a call settles from public price, a read is measured, a strategy is running or stopped.");
    process.exit(1);
  }
  console.log(`✓ no retired words in ${files} files`);
}
