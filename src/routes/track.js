/**
 * routes/track.js
 * POST /api/track        — receive a single event
 * POST /api/track/batch  — receive multiple events at once
 */

const express = require("express");
const router  = express.Router();
const Event   = require("../models/Event");
const Session = require("../models/Session");
const { parseUserAgent } = require("../middleware/parseUA");

// ─── helpers ──────────────────────────────────────────────────────────────────

function extractPath(url) {
  try { return new URL(url).pathname; }
  catch { return url; }
}

async function upsertSession(eventData) {
  const { sessionId, visitorId, page, device, clientTimestamp } = eventData;
  const ts = new Date(clientTimestamp);

  const existing = await Session.findOne({ sessionId });

  if (!existing) {
    await Session.create({
      sessionId,
      visitorId,
      startedAt:    ts,
      lastSeenAt:   ts,
      entryPage:    page.path,
      exitPage:     page.path,
      referrer:     page.referrer || "",
      pagesVisited: [page.path],
      device: {
        browser:    device.browser,
        os:         device.os,
        deviceType: device.deviceType,
      },
      pageCount:   eventData.eventType === "pageview" ? 1 : 0,
      clickCount:  eventData.eventType === "click"    ? 1 : 0,
      eventCount:  1,
    });
  } else {
    const update = {
      lastSeenAt: ts,
      exitPage:   page.path,
      $inc: {
        eventCount:  1,
        pageCount:   eventData.eventType === "pageview" ? 1 : 0,
        clickCount:  eventData.eventType === "click"    ? 1 : 0,
      },
    };

    // Add page to visited list if new
    if (!existing.pagesVisited.includes(page.path)) {
      update.$push = { pagesVisited: page.path };
    }

    // Update max scroll depth
    if (eventData.eventType === "scroll" && eventData.data?.scrollDepth) {
      if (eventData.data.scrollDepth > (existing.maxScrollDepth || 0)) {
        update.maxScrollDepth = eventData.data.scrollDepth;
      }
    }

    // Update duration
    if (existing.startedAt) {
      update.duration = ts.getTime() - new Date(existing.startedAt).getTime();
    }

    await Session.updateOne({ sessionId }, update);
  }
}

function buildEventDoc(body, req) {
  const ua     = parseUserAgent(req.headers["user-agent"] || body.device?.userAgent || "");
  const now    = new Date();
  const path   = extractPath(body.page?.url || "");

  return {
    sessionId:       body.sessionId,
    visitorId:       body.visitorId,
    eventType:       body.eventType,
    page: {
      url:      body.page?.url      || "",
      path:     body.page?.path     || path,
      title:    body.page?.title    || "",
      referrer: body.page?.referrer || req.headers.referer || "",
    },
    data: {
      elementTag:   body.data?.elementTag   || "",
      elementId:    body.data?.elementId    || "",
      elementClass: body.data?.elementClass || "",
      elementText:  body.data?.elementText  || "",
      x:            body.data?.x            || 0,
      y:            body.data?.y            || 0,
      scrollDepth:  body.data?.scrollDepth  || 0,
      timeOnPage:   body.data?.timeOnPage   || 0,
      from:         body.data?.from         || "",
      to:           body.data?.to           || "",
      customName:   body.data?.customName   || "",
      customValue:  body.data?.customValue  ?? null,
    },
    device: {
      userAgent:    req.headers["user-agent"] || "",
      browser:      ua.browser,
      os:           ua.os,
      deviceType:   ua.deviceType,
      screenWidth:  body.device?.screenWidth  || 0,
      screenHeight: body.device?.screenHeight || 0,
      language:     body.device?.language     || "",
    },
    clientTimestamp: new Date(body.timestamp || now),
    serverTimestamp: now,
  };
}

// ─── POST /api/track ──────────────────────────────────────────────────────────

router.post("/", async (req, res) => {
  try {
    const body = req.body;

    if (!body.sessionId || !body.visitorId || !body.eventType || !body.page?.url) {
      return res.status(400).json({ error: "Missing required fields: sessionId, visitorId, eventType, page.url" });
    }

    const doc = buildEventDoc(body, req);
    await Event.create(doc);
    await upsertSession(doc);

    res.status(201).json({ ok: true });
  } catch (err) {
    console.error("Track error:", err.message);
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── POST /api/track/batch ────────────────────────────────────────────────────

router.post("/batch", async (req, res) => {
  try {
    const events = req.body.events;
    if (!Array.isArray(events) || events.length === 0) {
      return res.status(400).json({ error: "events must be a non-empty array" });
    }
    if (events.length > 100) {
      return res.status(400).json({ error: "Max 100 events per batch" });
    }

    const docs = events.map(e => buildEventDoc(e, req));
    await Event.insertMany(docs, { ordered: false });

    // Update sessions (upsert each unique sessionId once)
    const bySession = {};
    for (const doc of docs) {
      if (!bySession[doc.sessionId]) bySession[doc.sessionId] = doc;
    }
    await Promise.all(Object.values(bySession).map(upsertSession));

    res.status(201).json({ ok: true, inserted: docs.length });
  } catch (err) {
    console.error("Batch track error:", err.message);
    res.status(500).json({ error: "Internal server error" });
  }
});

module.exports = router;
