/**
 * tracker.js — Client-side analytics tracker
 *
 * Embed on any website to track user behavior:
 * <script src="http://localhost:3000/tracker.js" data-server="http://localhost:3000"></script>
 *
 * Tracks: page views, clicks, scroll depth, navigation, exit events
 */

(function () {
  "use strict";

  const SERVER  = document.currentScript?.getAttribute("data-server") || "http://localhost:3000";
  const SESSION = getOrCreate("_uba_session", newId());
  const VISITOR = getOrCreate("_uba_visitor", newId());

  let pageStart = Date.now();
  let maxScroll  = 0;
  const queue    = [];
  let flushing   = false;

  // ── Utilities ──────────────────────────────────────────────────────────────

  function newId() {
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, c => {
      const r = (Math.random() * 16) | 0;
      return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
    });
  }

  function getOrCreate(key, fallback) {
    try {
      return sessionStorage.getItem(key) || (sessionStorage.setItem(key, fallback), fallback);
    } catch { return fallback; }
  }

  function deviceInfo() {
    return {
      screenWidth:  screen.width,
      screenHeight: screen.height,
      language:     navigator.language || "",
    };
  }

  function pageInfo() {
    return {
      url:      location.href,
      path:     location.pathname,
      title:    document.title,
      referrer: document.referrer,
    };
  }

  // ── Event building & queuing ───────────────────────────────────────────────

  function push(eventType, data = {}) {
    queue.push({
      sessionId:  SESSION,
      visitorId:  VISITOR,
      eventType,
      page:       pageInfo(),
      data,
      device:     deviceInfo(),
      timestamp:  new Date().toISOString(),
    });
    scheduleFlush();
  }

  function scheduleFlush() {
    if (flushing || queue.length === 0) return;
    flushing = true;
    setTimeout(flush, 800);  // batch within 800ms window
  }

  function flush() {
    if (queue.length === 0) { flushing = false; return; }
    const batch = queue.splice(0, 20);
    flushing = false;

    const payload = JSON.stringify({ events: batch });
    if (navigator.sendBeacon) {
      const blob = new Blob([payload], { type: "application/json" });
      navigator.sendBeacon(SERVER + "/api/track/batch", blob);
    } else {
      fetch(SERVER + "/api/track/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
        keepalive: true,
      }).catch(() => {});
    }
    if (queue.length > 0) scheduleFlush();
  }

  // ── Trackers ───────────────────────────────────────────────────────────────

  // Page view
  function trackPageView() {
    pageStart = Date.now();
    maxScroll  = 0;
    push("pageview", { timeOnPage: 0 });
  }

  // Click tracking
  document.addEventListener("click", function (e) {
    const el = e.target;
    push("click", {
      elementTag:   el.tagName?.toLowerCase() || "",
      elementId:    el.id || "",
      elementClass: (el.className && typeof el.className === "string")
                    ? el.className.split(" ").slice(0, 3).join(" ")
                    : "",
      elementText:  (el.innerText || el.value || el.alt || "").slice(0, 80),
      x:            Math.round(e.clientX),
      y:            Math.round(e.clientY),
    });
  }, { passive: true });

  // Scroll depth tracking
  document.addEventListener("scroll", function () {
    const scrolled = window.scrollY + window.innerHeight;
    const total    = document.documentElement.scrollHeight;
    const depth    = Math.min(100, Math.round((scrolled / total) * 100));
    if (depth > maxScroll) {
      maxScroll = depth;
      if (depth % 25 === 0) {   // track at 25%, 50%, 75%, 100%
        push("scroll", { scrollDepth: depth });
      }
    }
  }, { passive: true });

  // Exit / page unload
  window.addEventListener("beforeunload", function () {
    const timeOnPage = Date.now() - pageStart;
    push("exit", { timeOnPage, scrollDepth: maxScroll });
    flush();  // flush synchronously on exit
  });

  // SPA navigation detection (React Router, Vue Router, etc.)
  const origPush = history.pushState.bind(history);
  history.pushState = function (...args) {
    const from = location.pathname;
    origPush(...args);
    push("navigation", { from, to: location.pathname });
    trackPageView();
  };
  window.addEventListener("popstate", trackPageView);

  // ── Init ───────────────────────────────────────────────────────────────────

  trackPageView();

  // Expose manual event tracking
  window.uba = {
    track: function (name, value) {
      push("custom", { customName: name, customValue: value });
    },
  };

})();
