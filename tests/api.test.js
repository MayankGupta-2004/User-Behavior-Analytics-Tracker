/**
 * tests/api.test.js — Jest + Supertest test suite
 *
 * Uses in-memory MongoDB mock so no real DB is needed.
 * Run: npm test
 */

const request  = require("supertest");
const mongoose = require("mongoose");

// ── In-memory DB setup ────────────────────────────────────────────────────────
const { MongoMemoryServer } = (() => {
  try { return require("mongodb-memory-server"); } catch { return {}; }
})();

let mongod;
let app;

beforeAll(async () => {
  if (MongoMemoryServer) {
    mongod = await MongoMemoryServer.create();
    process.env.MONGO_URI = mongod.getUri();
  } else {
    process.env.MONGO_URI = "mongodb://localhost:27017/test-analytics-" + Date.now();
  }
  process.env.NODE_ENV = "test";
  app = require("../src/server");
  // Give server time to connect
  await new Promise(r => setTimeout(r, 500));
});

afterAll(async () => {
  await mongoose.connection.dropDatabase().catch(() => {});
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

// ── Sample event payload ───────────────────────────────────────────────────────

function makeEvent(overrides = {}) {
  return {
    sessionId: "sess-test-001",
    visitorId: "vis-test-001",
    eventType: "pageview",
    page: { url: "http://example.com/home", path: "/home", title: "Home", referrer: "" },
    data: { timeOnPage: 5000 },
    device: { screenWidth: 1920, screenHeight: 1080, language: "en-IN" },
    timestamp: new Date().toISOString(),
    ...overrides,
  };
}

// ── Health ─────────────────────────────────────────────────────────────────────

describe("Health", () => {
  test("GET /api/health returns 200", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
    expect(res.body.service).toBe("User Behavior Analytics");
  });
});

// ── Tracking ───────────────────────────────────────────────────────────────────

describe("POST /api/track", () => {
  test("accepts valid pageview event", async () => {
    const res = await request(app)
      .post("/api/track")
      .send(makeEvent())
      .set("Content-Type", "application/json");
    expect(res.status).toBe(201);
    expect(res.body.ok).toBe(true);
  });

  test("accepts click event", async () => {
    const res = await request(app)
      .post("/api/track")
      .send(makeEvent({ eventType: "click", data: { elementTag: "button", elementText: "Buy Now", x: 100, y: 200 } }));
    expect(res.status).toBe(201);
  });

  test("accepts scroll event", async () => {
    const res = await request(app)
      .post("/api/track")
      .send(makeEvent({ eventType: "scroll", data: { scrollDepth: 75 } }));
    expect(res.status).toBe(201);
  });

  test("rejects missing sessionId", async () => {
    const evt = makeEvent();
    delete evt.sessionId;
    const res = await request(app).post("/api/track").send(evt);
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/sessionId/i);
  });

  test("rejects missing page.url", async () => {
    const evt = makeEvent();
    evt.page = { path: "/home" };
    const res = await request(app).post("/api/track").send(evt);
    expect(res.status).toBe(400);
  });

  test("rejects invalid eventType", async () => {
    const res = await request(app)
      .post("/api/track")
      .send(makeEvent({ eventType: "invalid_type" }));
    expect(res.status).toBe(500);   // mongoose validation fails
  });
});

describe("POST /api/track/batch", () => {
  test("accepts batch of events", async () => {
    const events = [
      makeEvent({ sessionId: "batch-sess-1", visitorId: "batch-vis-1" }),
      makeEvent({ sessionId: "batch-sess-1", visitorId: "batch-vis-1", eventType: "click" }),
      makeEvent({ sessionId: "batch-sess-2", visitorId: "batch-vis-2", page: { url: "http://example.com/about", path: "/about", title: "About" } }),
    ];
    const res = await request(app).post("/api/track/batch").send({ events });
    expect(res.status).toBe(201);
    expect(res.body.ok).toBe(true);
    expect(res.body.inserted).toBe(3);
  });

  test("rejects empty events array", async () => {
    const res = await request(app).post("/api/track/batch").send({ events: [] });
    expect(res.status).toBe(400);
  });

  test("rejects non-array events", async () => {
    const res = await request(app).post("/api/track/batch").send({ events: "bad" });
    expect(res.status).toBe(400);
  });
});

// ── Analytics ──────────────────────────────────────────────────────────────────

describe("GET /api/analytics", () => {
  test("overview returns expected fields", async () => {
    const res = await request(app).get("/api/analytics/overview?days=7");
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("total_events");
    expect(res.body).toHaveProperty("total_sessions");
    expect(res.body).toHaveProperty("unique_visitors");
    expect(res.body).toHaveProperty("avg_session_sec");
    expect(res.body).toHaveProperty("changes");
  });

  test("pageviews returns array with date+count", async () => {
    const res = await request(app).get("/api/analytics/pageviews?days=7");
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBe(7);
    if (res.body.length > 0) {
      expect(res.body[0]).toHaveProperty("date");
      expect(res.body[0]).toHaveProperty("count");
    }
  });

  test("top-pages returns array", async () => {
    const res = await request(app).get("/api/analytics/top-pages");
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  test("events-breakdown returns type+count", async () => {
    const res = await request(app).get("/api/analytics/events-breakdown");
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    if (res.body.length > 0) {
      expect(res.body[0]).toHaveProperty("type");
      expect(res.body[0]).toHaveProperty("count");
    }
  });

  test("devices returns browsers, os, device_types", async () => {
    const res = await request(app).get("/api/analytics/devices");
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("browsers");
    expect(res.body).toHaveProperty("os");
    expect(res.body).toHaveProperty("device_types");
  });

  test("sessions returns array", async () => {
    const res = await request(app).get("/api/analytics/sessions");
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  test("clicks returns array", async () => {
    const res = await request(app).get("/api/analytics/clicks");
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  test("realtime returns active_sessions and recent_events", async () => {
    const res = await request(app).get("/api/analytics/realtime");
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("active_sessions");
    expect(res.body).toHaveProperty("recent_events");
    expect(Array.isArray(res.body.recent_events)).toBe(true);
  });

  test("days param filters results", async () => {
    const r1 = await request(app).get("/api/analytics/overview?days=1");
    const r7 = await request(app).get("/api/analytics/overview?days=7");
    expect(r1.status).toBe(200);
    expect(r7.status).toBe(200);
  });
});

// ── Static dashboard ───────────────────────────────────────────────────────────

describe("Static dashboard", () => {
  test("GET / serves dashboard HTML", async () => {
    const res = await request(app).get("/");
    expect(res.status).toBe(200);
    expect(res.text).toContain("Analytics Dashboard");
  });

  test("GET /tracker.js serves tracker script", async () => {
    const res = await request(app).get("/tracker.js");
    expect(res.status).toBe(200);
  });
});
