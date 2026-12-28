// Unified SEO, link-preview, icon, manifest, and JSON-LD contract for nexus-landing.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";

const ROOT = new URL("..", import.meta.url).pathname;
const read = (f) => readFileSync(`${ROOT}${f}`, "utf8");
const readBin = (f) => readFileSync(`${ROOT}${f}`);

const EXPECTED_DESC = "Perp and spot trading terminal with an open public paper Lab. Raw trade records, no hype.";
const EXPECTED_OG = "https://nexustradinglabs.com/og-v3.png";
const EXPECTED_X = "https://x.com/nexustradinglab";
const PAGES = ["index.html", "agent-safety.html", "settlement.html", "paper.html", "privacy.html", "404.html"];

function pngSize(buf) {
  assert.equal(buf.subarray(0, 8).toString("hex"), "89504e470d0a1a0a", "valid PNG");
  return [buf.readUInt32BE(16), buf.readUInt32BE(20)];
}

test("root index.html matches the unified brand SEO contract", () => {
  const html = read("index.html");
  assert.match(html, /<title>Nexus Trading Labs<\/title>/);
  assert.ok(html.includes(`<meta name="description" content="${EXPECTED_DESC}"/>`));
  assert.ok(html.includes(`<meta property="og:description" content="${EXPECTED_DESC}"/>`));
  assert.ok(html.includes(`<meta name="twitter:description" content="${EXPECTED_DESC}"/>`));
  assert.ok(html.includes(`<meta property="og:site_name" content="Nexus Trading Labs"/>`));
  assert.ok(html.includes(`<meta property="og:url" content="https://nexustradinglabs.com/"/>`));
  assert.ok(html.includes(`<link rel="canonical" href="https://nexustradinglabs.com/"/>`));
  assert.ok(html.includes(`<meta property="og:image" content="${EXPECTED_OG}"/>`));
  assert.ok(html.includes(`<meta name="twitter:image" content="${EXPECTED_OG}"/>`));
  assert.ok(html.includes(`<meta property="og:image:width" content="1200"/>`));
  assert.ok(html.includes(`<meta property="og:image:height" content="630"/>`));
  assert.ok(html.includes(`<meta property="og:image:alt" content="Nexus Trading Labs"/>`));
  assert.ok(html.includes(`<meta name="twitter:image:alt" content="Nexus Trading Labs"/>`));
  assert.ok(html.includes(`<meta name="twitter:card" content="summary_large_image"/>`));
  assert.ok(html.includes(`<meta name="twitter:site" content="@nexustradinglab"/>`));
  assert.ok(html.includes(`<meta name="theme-color" content="#050608"/>`));
  assert.ok(html.includes(`<link rel="manifest" href="/manifest.webmanifest"/>`));
});

test("every shipped HTML page links unified OG card, X handle, manifest, theme-color, and favicons", () => {
  for (const page of PAGES) {
    const html = read(page);
    assert.ok(html.includes(`content="${EXPECTED_OG}"`), `${page}: og/twitter image`);
    assert.equal((html.match(/property="og:site_name"/g) || []).length, 1, `${page}: exactly one og:site_name`);
    assert.ok(html.includes(`content="Nexus Trading Labs"`), `${page}: og:site_name`);
    const ogAlt = html.match(/<meta property="og:image:alt" content="([^"]+)"\/?>/)?.[1];
    assert.ok(ogAlt, `${page}: og:image:alt`);
    assert.ok(html.includes(`<meta name="twitter:image:alt" content="${ogAlt}"`), `${page}: twitter:image:alt matches og:image:alt`);
    assert.ok(html.includes(`content="@nexustradinglab"`), `${page}: twitter:site`);
    assert.ok(html.includes(`content="#050608"`), `${page}: theme-color`);
    assert.ok(html.includes(`href="/manifest.webmanifest"`), `${page}: manifest`);
    for (const icon of ["/favicon.ico?v=4", "/favicon-48x48.png?v=4", "/favicon-192x192.png?v=4", "/favicon.svg?v=4", "/apple-touch-icon.png?v=4"]) {
      assert.ok(html.includes(`href="${icon}"`), `${page}: ${icon}`);
    }
    assert.doesNotMatch(html, /og-landing\.png/i, `${page}: no stale og-landing.png`);
    assert.doesNotMatch(html, /og-v2\.png/i, `${page}: no stale og-v2.png (waves card retired)`);
    assert.doesNotMatch(html, /discord\.gg|discord\.com|t\.me\//i, `${page}: no Discord/Telegram invite links`);
  }
});

test("JSON-LD is valid, includes Organization and WebApplication on root, and sameAs links X only", () => {
  for (const page of PAGES) {
    const html = read(page);
    const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
    assert.ok(blocks.length >= 1, `${page}: has JSON-LD`);
    if (page === "privacy.html" || page === "404.html") {
      assert.ok(blocks.some((b) => b["@type"] === "WebPage"), "privacy.html has WebPage JSON-LD");
    }
    if (page === "index.html") {
      const types = new Set(blocks.map((b) => b["@type"]));
      assert.ok(types.has("Organization"), "root has Organization");
      assert.ok(types.has("WebApplication"), "root has WebApplication");
      const org = blocks.find((b) => b["@type"] === "Organization");
      assert.deepEqual(org.sameAs, [EXPECTED_X]);
      assert.equal(org.description, EXPECTED_DESC);
      const app = blocks.find((b) => b["@type"] === "WebApplication");
      assert.equal(app.description, EXPECTED_DESC);
      assert.deepEqual(app.publisher.sameAs, [EXPECTED_X]);
    }
    for (const b of blocks) {
      if (b.publisher?.sameAs) assert.deepEqual(b.publisher.sameAs, [EXPECTED_X], `${page}: publisher.sameAs`);
      if (b.sameAs) assert.deepEqual(b.sameAs, [EXPECTED_X], `${page}: sameAs`);
    }
  }
});

test("manifest.webmanifest, og-v3.png, and all icon PNGs exist with expected dimensions and dark theme", () => {
  const manifest = JSON.parse(read("manifest.webmanifest"));
  assert.equal(read("manifest.json"), read("manifest.webmanifest"), "manifest.json and manifest.webmanifest match");
  assert.equal(manifest.name, "Nexus Trading Labs");
  assert.equal(manifest.description, EXPECTED_DESC);
  assert.equal(manifest.background_color, "#050608");
  assert.equal(manifest.theme_color, "#050608");
  assert.deepEqual(pngSize(readBin("og-v3.png")), [1200, 630]);
  assert.deepEqual(pngSize(readBin("apple-touch-icon.png")), [180, 180]);
  assert.deepEqual(pngSize(readBin("icon-192.png")), [192, 192]);
  assert.deepEqual(pngSize(readBin("icon-512.png")), [512, 512]);
  assert.ok(existsSync(`${ROOT}favicon.svg`), "favicon.svg exists");
  assert.ok(existsSync(`${ROOT}favicon.ico`), "favicon.ico exists");
  assert.ok(createHash("sha256").update(readBin("favicon.svg")).digest("hex").length === 64);
});

test("robots.txt and sitemap.xml are present and consistent", () => {
  assert.match(read("robots.txt"), /^Allow:\s*\/$/m);
  assert.match(read("robots.txt"), /^Sitemap:\s*https:\/\/nexustradinglabs\.com\/sitemap\.xml$/m);
  const sm = read("sitemap.xml");
  for (const loc of ["/", "/privacy", "/settlement", "/paper", "/agent-safety"]) {
    assert.ok(sm.includes(`<loc>https://nexustradinglabs.com${loc}</loc>`), loc);
  }
});

test("security headers and security.txt are shipped", () => {
  const h = read("_headers");
  assert.match(h, /Content-Security-Policy: default-src 'self'/);
  assert.match(h, /object-src 'none'/);
  assert.match(h, /frame-ancestors 'self'/);
  const sec = read(".well-known/security.txt");
  assert.match(sec, /Contact: https:\/\/x\.com\/nexustradinglab/);
  assert.match(sec, /Canonical: https:\/\/nexustradinglabs\.com\/.well-known\/security\.txt/);
});
