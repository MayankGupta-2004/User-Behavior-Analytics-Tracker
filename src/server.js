/**
 * server.js — Main Express application
 *
 * Run:  node src/server.js
 * Dev:  npm run dev
 */

require("dotenv").config();
const express    = require("express");
const mongoose   = require("mongoose");
const cors       = require("cors");
const morgan     = require("morgan");
const helmet     = require("helmet");
const rateLimit  = require("express-rate-limit");
const path       = require("path");

const trackRoutes     = require("./routes/track");
const analyticsRoutes = require("./routes/analytics");

const app  = express();
const PORT = process.env.PORT || 3000;

// ─── Security & middleware ────────────────────────────────────────────────────

app.use(helmet({ contentSecurityPolicy: false }));   // disable CSP for dashboard scripts

const corsOrigins = (process.env.CORS_ORIGINS || "").split(",").filter(Boolean);
app.use(cors({
  origin: corsOrigins.length > 0 ? corsOrigins : "*",
  methods: ["GET", "POST", "OPTIONS"],
}));

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));

if (process.env.NODE_ENV !== "test") {
  app.use(morgan("dev"));
}

// Rate limiting — tracking endpoint
const trackLimiter = rateLimit({
  windowMs: 60 * 1000,
  max:      300,
  message:  { error: "Too many requests, slow down." },
});
app.use("/api/track", trackLimiter);

// ─── Static files (admin dashboard) ──────────────────────────────────────────

app.use(express.static(path.join(__dirname, "../public")));

// ─── API Routes ───────────────────────────────────────────────────────────────

app.use("/api/track",     trackRoutes);
app.use("/api/analytics", analyticsRoutes);

// ─── Health check ─────────────────────────────────────────────────────────────

app.get("/api/health", (req, res) => {
  res.json({
    status:   "ok",
    service:  "User Behavior Analytics",
    uptime:   Math.round(process.uptime()),
    mongodb:  mongoose.connection.readyState === 1 ? "connected" : "disconnected",
    time:     new Date().toISOString(),
  });
});

// ─── Catch-all → dashboard ────────────────────────────────────────────────────

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "../public/index.html"));
});

// ─── Error handler ────────────────────────────────────────────────────────────

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: "Internal server error" });
});

// ─── MongoDB + Start ──────────────────────────────────────────────────────────

const MONGO_URI = process.env.MONGO_URI || "mongodb://localhost:27017/user-analytics";

async function start() {
  try {
    await mongoose.connect(MONGO_URI);
    console.log("✓  MongoDB connected:", MONGO_URI.replace(/:\/\/.*@/, "://<credentials>@"));
  } catch (err) {
    console.warn("⚠  MongoDB not connected — running in demo mode (data won't persist)");
    console.warn("   Install MongoDB or set MONGO_URI to a MongoDB Atlas connection string");
  }

  app.listen(PORT, () => {
    console.log(`\n  ┌─────────────────────────────────────────────┐`);
    console.log(`  │   User Behavior Analytics — Server v1.0     │`);
    console.log(`  ├─────────────────────────────────────────────┤`);
    console.log(`  │   Dashboard : http://localhost:${PORT}           │`);
    console.log(`  │   API docs  : http://localhost:${PORT}/api/health │`);
    console.log(`  └─────────────────────────────────────────────┘\n`);
  });
}

start();

module.exports = app;   // exported for tests
