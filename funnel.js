/* Landing → app funnel step 1 (borst 2026-12-19): one anonymous count per CTA click that goes to the app.
   Sends { step, device, sid, cta, dest } to the lab-api: the button's own words as a slug, the app page it opens, phone or
   computer, and a random id kept only in this tab. No wallet, no IP, no cookie. sendBeacon, so it never slows the click.
   Rules mirror nexus app/lib/funnel.mjs (slug, dest). Tested in tests/funnel.test.mjs. */
(function () {
  var ENDPOINT = 'https://og.nexustradinglabs.com/funnel/event';
  var APP_HOST = 'trade.nexustradinglabs.com';
  var SESSION_KEY = 'ntl_fn_landing';

  function slug(s) {
    var t = String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40).replace(/_+$/, '');
    return /^[a-z0-9][a-z0-9_-]{0,39}$/.test(t) ? t : '';
  }
  /* The app page a link opens: pathname only (no query, no hash), lowercased; '' for links that do not go to the app. */
  function destOf(href) {
    try {
      var u = new URL(href, 'https://nexustradinglabs.com/');
      if (u.hostname !== APP_HOST) return '';
      var p = u.pathname.toLowerCase().replace(/[/]+$/, '') || '/';
      return /^[/][a-z0-9/_-]{0,60}$/.test(p) ? p : '';
    } catch (e) { return ''; }
  }
  function ctaOf(a) { return slug(a.getAttribute('data-cta') || a.textContent || ''); }
  function deviceOf(w) { w = Number(w); return w > 0 && w < 768 ? 'mobile' : 'desktop'; }
  function newSid() {
    try { var b = new Uint8Array(12); crypto.getRandomValues(b); return Array.prototype.map.call(b, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
    catch (e) { return Math.random().toString(36).slice(2) + Date.now().toString(36); }
  }

  var mem = null;
  function session() {
    var s = null;
    try { s = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null'); } catch (e) { s = null; }
    if (!s || typeof s.sid !== 'string' || !Array.isArray(s.seen)) s = mem || { sid: newSid(), seen: [] };
    mem = s;
    return s;
  }
  function save(s) { mem = s; try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(s)); } catch (e) { /* page memory only */ } }

  function send(body) {
    try {
      if (navigator.sendBeacon && navigator.sendBeacon(ENDPOINT, new Blob([body], { type: 'text/plain' }))) return;
      fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: body, keepalive: true }).catch(function () {});
    } catch (e) { /* never touches the click */ }
  }

  /* One count per CTA per tab session: a second click on the same button is the same intent. */
  function onClick(e) {
    try {
      var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
      if (!a) return;
      var dest = destOf(a.href);
      var cta = ctaOf(a);
      if (!dest || !cta) return;
      var s = session();
      if (s.seen.indexOf(cta) !== -1) return;
      s.seen = s.seen.concat(cta).slice(-40);
      save(s);
      send(JSON.stringify({ step: 'landing_cta_click', device: deviceOf(window.innerWidth), sid: s.sid, cta: cta, dest: dest }));
    } catch (err) { /* never touches the click */ }
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('click', onClick, true);
    document.addEventListener('auxclick', onClick, true); /* middle-click = open in a new tab */
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { slug: slug, destOf: destOf, ctaOf: ctaOf, deviceOf: deviceOf, ENDPOINT: ENDPOINT };
})();
