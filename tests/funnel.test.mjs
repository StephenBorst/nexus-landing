import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { webcrypto } from "node:crypto";
import api from "../funnel.js";

const ROOT = new URL("..", import.meta.url).pathname;
const read = (f) => readFileSync(`${ROOT}${f}`, "utf8");
// The same lists as StephenBorst/nexus app/lib/funnel.mjs (CTAS, DESTS); a name added there is added here.
const CTAS = ["nav_launch", "launch_lab", "see_proof", "see_record", "view_x_board", "get_pro", "hold_nexus", "arena", "xray", "feed", "other"];
const DESTS = ["lab", "proof", "feed", "arena", "analyze", "token", "other"];

const link = (href, text = "", extra = {}) => ({ href, textContent: text, id: extra.id || "", classList: { contains: (c) => (extra.classes || []).includes(c) }, ...extra.props });
const store = () => { const m = new Map(); return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); } }; };
function env(over = {}) {
  const beacons = [];
  return { beacons, local: store(), session: store(), crypto: webcrypto, width: 1280,
    nav: { sendBeacon: (url, blob) => { beacons.push({ url, blob }); return true; } },
    BlobCtor: class { constructor(parts, o) { this.text = parts.join(""); this.type = o.type; } },
    fetchFn: () => Promise.resolve({}), ...over };
}

test("every link into the app maps to a named button and destination from the shared lists", () => {
  const T = "https://trade.nexustradinglabs.com";
  const cases = [
    [link(`${T}/perp/PERP_ETH_USDC`, "Launch Terminal", { classes: ["nav-cta"] }), "nav_launch", "other"],
    [link(`${T}/perp/PERP_ETH_USDC`, "Launch Terminal", { classes: ["btn-primary"] }), "launch_lab", "other"],
    [link(`${T}/lab`, "Get PRO"), "get_pro", "lab"],
    [link(`${T}/proof`, "See the proof"), "see_proof", "proof"],
    [link(`${T}/proof`, "See the record →"), "see_record", "proof"],
    [link(`${T}/proof`, "", { id: "rec-head" }), "see_record", "proof"],
    [link(`${T}/feed?board=x`, "View the Verified X leaderboard"), "view_x_board", "feed"],
    [link(`${T}/feed`, "Feed"), "feed", "feed"],
    [link(`${T}/arena`, "Arena"), "arena", "arena"],
    [link(`${T}/analyze`, "X-Ray"), "xray", "analyze"],
    [link(`${T}/token/0x3D958634ab725B627919EF8F2Ed59227309fDba3?venue=spot`, "Hold $NEXUS"), "hold_nexus", "token"],
    [link(`${T}/anything-else`, "x"), "other", "other"],
    [link(`${T}/lab/`, "x"), "launch_lab", "lab"],
  ];
  for (const [a, cta, dest] of cases) {
    const got = api.ctaFor(a);
    assert.deepEqual(got, { cta, dest }, a.href + a.textContent);
    assert.ok(CTAS.includes(got.cta) && DESTS.includes(got.dest));
  }
  for (const href of ["https://arbiscan.io/address/0x1", "#proof", "https://x.com/nexus", "https://nexustradinglabs.com/privacy", "not a url"]) assert.equal(api.ctaFor(link(href)), null, href);
});

test("decorate adds src=landing to app links only, once", () => {
  const a = link("https://trade.nexustradinglabs.com/feed?board=x");
  const b = link("https://trade.nexustradinglabs.com/lab?src=x");
  const c = link("https://arbiscan.io/address/0x1");
  const d = link("#proof");
  assert.equal(api.decorate([a, b, c, d]), 1);
  assert.equal(a.href, "https://trade.nexustradinglabs.com/feed?board=x&src=landing");
  assert.equal(b.href, "https://trade.nexustradinglabs.com/lab?src=x", "an existing src is left alone");
  assert.equal(c.href, "https://arbiscan.io/address/0x1");
  assert.equal(api.decorate([a]), 0, "a second pass changes nothing");
});

test("the beacon: one per button per session, the shared payload shape, DNT honored, failures swallowed", () => {
  const e = env({ width: 360 });
  const send = api.createSender(e);
  assert.equal(send("see_proof", "proof"), true);
  assert.equal(send("see_proof", "proof"), false);
  assert.equal(send("launch_lab", "lab"), true);
  assert.equal(e.beacons.length, 2);
  const body = JSON.parse(e.beacons[0].blob.text);
  assert.deepEqual(Object.keys(body).sort(), ["dest", "detail", "id", "step", "vp"]);
  assert.deepEqual({ step: body.step, detail: body.detail, dest: body.dest, vp: body.vp }, { step: "landing_cta_click", detail: "see_proof", dest: "proof", vp: "m" });
  assert.match(body.id, /^[a-f0-9]{24}$/);
  assert.equal(e.beacons[0].url, "https://og.nexustradinglabs.com/funnel/event");
  assert.equal(e.beacons[0].blob.type, "text/plain");

  const dnt = env({ nav: { doNotTrack: "1", sendBeacon: () => true } });
  assert.equal(api.createSender(dnt)("see_proof", "proof"), false);
  assert.equal(dnt.local.m.size, 0);
  const gpc = env({ nav: { globalPrivacyControl: true, sendBeacon: () => true } });
  assert.equal(api.createSender(gpc)("see_proof", "proof"), false);

  assert.doesNotThrow(() => api.createSender(env({ nav: { sendBeacon: () => { throw new Error("x"); } } }))("see_proof", "proof"));
  assert.doesNotThrow(() => api.createSender(env({ nav: {}, fetchFn: () => Promise.reject(new Error("net")) }))("see_proof", "proof"));
  assert.equal(api.createSender(env({ local: { getItem() { throw new Error("denied"); }, setItem() { throw new Error("denied"); } } }))("see_proof", "proof"), false);
});

test("the page loads the beacon, and the privacy page says what is counted", () => {
  assert.match(read("index.html"), /<script src="\/funnel\.js" defer><\/script>/);
  const privacy = read("privacy.html");
  assert.match(privacy, /anonymous usage counts/i);
  assert.match(privacy, /Do Not Track/);
  assert.match(privacy, /one-way hash/);
});
