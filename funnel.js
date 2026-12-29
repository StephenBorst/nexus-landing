/* Funnel beacon for the landing page: which button was clicked, nothing else.
   Sends a step name, a random id kept in this browser, the viewport and a button name from a fixed list to
   og.nexustradinglabs.com/funnel/event. No wallet, no personal details. Do Not Track and Global Privacy Control
   turn it off. Links into the app get ?src=landing so the app can tell where a visit came from. Rules and the
   receiving end: StephenBorst/nexus, app/lib/funnel.mjs and workers/nexus-lab-api/routes-funnel.mjs. */
(function (root) {
  var URL_ = "https://og.nexustradinglabs.com/funnel/event";
  var APP_HOST = "trade.nexustradinglabs.com";
  var ID_KEY = "nx_lfid";

  /* { cta, dest } for a link into the app, or null for anything else. cta and dest come from the lists in funnel.mjs. */
  function ctaFor(a) {
    var u;
    try { u = new URL(a.href); } catch (e) { return null; }
    if (u.hostname !== APP_HOST) return null;
    var p = u.pathname.replace(/\/+$/, "") || "/";
    var text = String(a.textContent || "");
    var has = function (c) { return !!(a.classList && a.classList.contains(c)); };
    if (p === "/lab") return { cta: has("nav-cta") ? "nav_launch" : /pro/i.test(text) ? "get_pro" : "launch_lab", dest: "lab" };
    /* Launch Terminal lands on /perp; the shared enums in funnel.mjs have no perp dest yet, so dest stays "other" and the cta names keep their slot continuity. */
    if (p.indexOf("/perp") === 0) return { cta: has("nav-cta") ? "nav_launch" : "launch_lab", dest: "other" };
    if (p === "/proof") return { cta: a.id === "rec-head" || /record/i.test(text) ? "see_record" : "see_proof", dest: "proof" };
    if (p === "/feed") return { cta: u.searchParams.get("board") === "x" ? "view_x_board" : "feed", dest: "feed" };
    if (p === "/arena") return { cta: "arena", dest: "arena" };
    if (p === "/analyze") return { cta: "xray", dest: "analyze" };
    if (p.indexOf("/token") === 0) return { cta: "hold_nexus", dest: "token" };
    return { cta: "other", dest: "other" };
  }

  function newId(c) {
    var b = new Uint8Array(12);
    c.getRandomValues(b);
    return Array.prototype.map.call(b, function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
  }

  /* env: { local, session, nav, crypto, fetchFn, BlobCtor, width }. Returns send(cta, dest) -> true when a beacon went out. */
  function createSender(env) {
    return function send(cta, dest) {
      try {
        var nav = env.nav;
        if (nav && (nav.doNotTrack === "1" || nav.globalPrivacyControl === true)) return false;
        var mark = "nxl:" + cta;
        try {
          if (env.session.getItem(mark)) return false;
          env.session.setItem(mark, "1");
        } catch (e) { /* storage blocked: the server dedups per id */ }
        var id;
        try {
          id = env.local.getItem(ID_KEY);
          if (!/^[a-f0-9]{16,64}$/.test(id || "")) { id = newId(env.crypto); env.local.setItem(ID_KEY, id); }
        } catch (e) { return false; }
        var json = JSON.stringify({ step: "landing_cta_click", id: id, vp: Number(env.width) < 768 ? "m" : "d", detail: cta, dest: dest });
        var sent = false;
        if (nav && typeof nav.sendBeacon === "function" && env.BlobCtor) sent = !!nav.sendBeacon(URL_, new env.BlobCtor([json], { type: "text/plain" }));
        if (!sent && env.fetchFn) {
          var p = env.fetchFn(URL_, { method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain" }, body: json, keepalive: true });
          if (p && typeof p.catch === "function") p.catch(function () {});
          sent = true;
        }
        return sent;
      } catch (e) { return false; }
    };
  }

  /* Add src=landing to every link into the app. */
  function decorate(links) {
    var n = 0;
    for (var i = 0; i < links.length; i++) {
      var a = links[i];
      try {
        var u = new URL(a.href);
        if (u.hostname !== APP_HOST || u.searchParams.has("src")) continue;
        u.searchParams.set("src", "landing");
        a.href = u.toString();
        n++;
      } catch (e) { /* leave the link alone */ }
    }
    return n;
  }

  var api = { ctaFor: ctaFor, createSender: createSender, decorate: decorate, newId: newId, URL: URL_ };
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root && root.document) {
    try {
      decorate(root.document.querySelectorAll("a[href]"));
      var send = createSender({
        local: root.localStorage, session: root.sessionStorage, nav: root.navigator, crypto: root.crypto, BlobCtor: root.Blob,
        fetchFn: function () { return root.fetch.apply(root, arguments); },
        get width() { return root.innerWidth; },
      });
      var onClick = function (e) {
        try {
          var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
          var hit = a && ctaFor(a);
          if (hit) send(hit.cta, hit.dest);
        } catch (err) { /* never get in the way of a click */ }
      };
      root.document.addEventListener("click", onClick, true);
      root.document.addEventListener("auxclick", onClick, true);
    } catch (e) { /* the page works without it */ }
  }
})(typeof window !== "undefined" ? window : null);
