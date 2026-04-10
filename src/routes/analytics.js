/**
 * routes/analytics.js
 * All dashboard data endpoints — aggregation queries on Event + Session collections.
 *
 * GET /api/analytics/overview          — headline numbers
 * GET /api/analytics/pageviews         — pageviews over time
 * GET /api/analytics/top-pages         — most visited pages
 * GET /api/analytics/events-breakdown  — events by type
 * GET /api/analytics/devices           — browser / OS / device breakdown
 * GET /api/analytics/sessions          — recent sessions list
 * GET /api/analytics/clicks            — top clicked elements
 * GET /api/analytics/scroll-depth      — average scroll depth per page
 * GET /api/analytics/realtime          — events in last 5 minutes
 */

const express = require("express");
const router  = express.Router();
const Event   = require("../models/Event");
const Session = require("../models/Session");

// ─── helpers ──────────────────────────────────────────────────────────────────

function dateRange(days = 7) {
  const end   = new Date();
  const start = new Date();
  start.setDate(start.getDate() - days);
  return { start, end };
}

function parseDays(req) {
  const d = parseInt(req.query.days) || 7;
  return Math.min(Math.max(d, 1), 90);
}

// ─── GET /api/analytics/overview ─────────────────────────────────────────────

router.get("/overview", async (req, res) => {
  try {
    const days  = parseDays(req);
    const { start, end } = dateRange(days);
    const prevStart = new Date(start);
    prevStart.setDate(prevStart.getDate() - days);

    const [
      totalEvents,   prevEvents,
      totalSessions, prevSessions,
      uniqueVisitors, prevVisitors,
      avgDuration,
    ] = await Promise.all([
      Event.countDocuments({ clientTimestamp: { $gte: start, $lte: end } }),
      Event.countDocuments({ clientTimestamp: { $gte: prevStart, $lt: start } }),

      Session.countDocuments({ startedAt: { $gte: start, $lte: end } }),
      Session.countDocuments({ startedAt: { $gte: prevStart, $lt: start } }),

      Session.distinct("visitorId", { startedAt: { $gte: start, $lte: end } }).then(a => a.length),
      Session.distinct("visitorId", { startedAt: { $gte: prevStart, $lt: start } }).then(a => a.length),

      Session.aggregate([
        { $match: { startedAt: { $gte: start, $lte: end }, duration: { $gt: 0 } } },
        { $group: { _id: null, avg: { $avg: "$duration" } } },
      ]).then(r => Math.round((r[0]?.avg || 0) / 1000)),
    ]);

    const pct = (cur, prev) => prev === 0 ? null : Math.round(((cur - prev) / prev) * 100);

    res.json({
      period_days:     days,
      total_events:    totalEvents,
      total_sessions:  totalSessions,
      unique_visitors: uniqueVisitors,
      avg_session_sec: avgDuration,
      changes: {
        events:   pct(totalEvents,   prevEvents),
        sessions: pct(totalSessions, prevSessions),
        visitors: pct(uniqueVisitors, prevVisitors),
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── GET /api/analytics/pageviews ────────────────────────────────────────────

router.get("/pageviews", async (req, res) => {
  try {
    const days = parseDays(req);
    const { start } = dateRange(days);

    const data = await Event.aggregate([
      { $match: { eventType: "pageview", clientTimestamp: { $gte: start } } },
      {
        $group: {
          _id: {
            $dateToString: { format: "%Y-%m-%d", date: "$clientTimestamp" },
          },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    // Fill in missing days with 0
    const map = {};
    for (const d of data) map[d._id] = d.count;
    const result = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      result.push({ date: key, count: map[key] || 0 });
    }

    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── GET /api/analytics/top-pages ────────────────────────────────────────────

router.get("/top-pages", async (req, res) => {
  try {
    const days  = parseDays(req);
    const limit = Math.min(parseInt(req.query.limit) || 10, 50);
    const { start } = dateRange(days);

    const data = await Event.aggregate([
      { $match: { eventType: "pageview", clientTimestamp: { $gte: start } } },
      {
        $group: {
          _id:          "$page.path",
          views:        { $sum: 1 },
          uniqueSessions: { $addToSet: "$sessionId" },
          avgTime:      { $avg: "$data.timeOnPage" },
        },
      },
      {
        $project: {
          path:            "$_id",
          views:           1,
          unique_sessions: { $size: "$uniqueSessions" },
          avg_time_sec:    { $round: [{ $divide: ["$avgTime", 1000] }, 1] },
        },
      },
      { $sort: { views: -1 } },
      { $limit: limit },
    ]);

    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── GET /api/analytics/events-breakdown ─────────────────────────────────────

router.get("/events-breakdown", async (req, res) => {
  try {
    const days = parseDays(req);
    const { start } = dateRange(days);

    const data = await Event.aggregate([
      { $match: { clientTimestamp: { $gte: start } } },
      { $group: { _id: "$eventType", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]);

    res.json(data.map(d => ({ type: d._id, count: d.count })));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── GET /api/analytics/devices ──────────────────────────────────────────────

router.get("/devices", async (req, res) => {
  try {
    const days = parseDays(req);
    const { start } = dateRange(days);
    const match = { startedAt: { $gte: start } };

    const [browsers, oss, deviceTypes] = await Promise.all([
      Session.aggregate([
        { $match: match },
        { $group: { _id: "$device.browser", count: { $sum: 1 } } },
        { $sort: { count: -1 } }, { $limit: 8 },
      ]),
      Session.aggregate([
        { $match: match },
        { $group: { _id: "$device.os", count: { $sum: 1 } } },
        { $sort: { count: -1 } }, { $limit: 8 },
      ]),
      Session.aggregate([
        { $match: match },
        { $group: { _id: "$device.deviceType", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
    ]);

    res.json({
      browsers:     browsers.map(d  => ({ name: d._id || "Unknown",  count: d.count })),
      os:           oss.map(d       => ({ name: d._id || "Unknown",  count: d.count })),
      device_types: deviceTypes.map(d => ({ name: d._id || "Unknown", count: d.count })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── GET /api/analytics/sessions ─────────────────────────────────────────────

router.get("/sessions", async (req, res) => {
  try {
    const days  = parseDays(req);
    const limit = Math.min(parseInt(req.query.limit) || 20, 100);
    const { start } = dateRange(days);

    const data = await Session.find({ startedAt: { $gte: start } })
      .sort({ startedAt: -1 })
      .limit(limit)
      .select("sessionId visitorId startedAt duration pageCount clickCount entryPage exitPage device pagesVisited");

    res.json(data.map(s => ({
      session_id:    s.sessionId,
      visitor_id:    s.visitorId,
      started_at:    s.startedAt,
      duration_sec:  Math.round((s.duration || 0) / 1000),
      page_count:    s.pageCount,
      click_count:   s.clickCount,
      entry_page:    s.entryPage,
      exit_page:     s.exitPage,
      browser:       s.device?.browser,
      device_type:   s.device?.deviceType,
      pages_visited: s.pagesVisited,
    })));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── GET /api/analytics/clicks ───────────────────────────────────────────────

router.get("/clicks", async (req, res) => {
  try {
    const days  = parseDays(req);
    const limit = Math.min(parseInt(req.query.limit) || 10, 50);
    const { start } = dateRange(days);

    const data = await Event.aggregate([
      { $match: { eventType: "click", clientTimestamp: { $gte: start } } },
      {
        $group: {
          _id: {
            tag:   "$data.elementTag",
            id:    "$data.elementId",
            text:  "$data.elementText",
            path:  "$page.path",
          },
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1 } },
      { $limit: limit },
      {
        $project: {
          element_tag:  "$_id.tag",
          element_id:   "$_id.id",
          element_text: "$_id.text",
          page:         "$_id.path",
          count:        1,
        },
      },
    ]);

    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── GET /api/analytics/scroll-depth ─────────────────────────────────────────

router.get("/scroll-depth", async (req, res) => {
  try {
    const days  = parseDays(req);
    const limit = parseInt(req.query.limit) || 10;
    const { start } = dateRange(days);

    const data = await Event.aggregate([
      { $match: { eventType: "scroll", clientTimestamp: { $gte: start }, "data.scrollDepth": { $gt: 0 } } },
      {
        $group: {
          _id:      "$page.path",
          avgDepth: { $avg: "$data.scrollDepth" },
          maxDepth: { $max: "$data.scrollDepth" },
          samples:  { $sum: 1 },
        },
      },
      {
        $project: {
          path:      "$_id",
          avg_depth: { $round: ["$avgDepth", 1] },
          max_depth: { $round: ["$maxDepth", 1] },
          samples:   1,
        },
      },
      { $sort: { samples: -1 } },
      { $limit: limit },
    ]);

    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── GET /api/analytics/realtime ─────────────────────────────────────────────

router.get("/realtime", async (req, res) => {
  try {
    const since = new Date(Date.now() - 5 * 60 * 1000);   // last 5 min

    const [recentEvents, activeSessions] = await Promise.all([
      Event.find({ serverTimestamp: { $gte: since } })
        .sort({ serverTimestamp: -1 })
        .limit(50)
        .select("eventType page.path sessionId clientTimestamp device.deviceType"),

      Session.countDocuments({ lastSeenAt: { $gte: since }, isActive: true }),
    ]);

    res.json({
      active_sessions: activeSessions,
      recent_events:   recentEvents.map(e => ({
        type:        e.eventType,
        path:        e.page.path,
        session:     e.sessionId.slice(-8),
        time:        e.clientTimestamp,
        device_type: e.device?.deviceType,
      })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
