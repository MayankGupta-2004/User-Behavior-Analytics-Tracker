/**
 * models/Session.js
 * A session groups all events from one visitor's continuous visit.
 */

const mongoose = require("mongoose");

const sessionSchema = new mongoose.Schema(
  {
    sessionId:  { type: String, required: true, unique: true, index: true },
    visitorId:  { type: String, required: true, index: true },

    // Session lifecycle
    startedAt:  { type: Date, required: true },
    lastSeenAt: { type: Date, required: true },
    endedAt:    { type: Date, default: null },
    duration:   { type: Number, default: 0 },   // milliseconds

    // Aggregated stats (updated incrementally)
    pageCount:       { type: Number, default: 0 },
    clickCount:      { type: Number, default: 0 },
    eventCount:      { type: Number, default: 0 },
    maxScrollDepth:  { type: Number, default: 0 },   // %

    // Entry / exit
    entryPage:  { type: String, default: "" },
    exitPage:   { type: String, default: "" },
    referrer:   { type: String, default: "" },

    // Pages visited in order
    pagesVisited: [{ type: String }],

    // Device
    device: {
      browser:    { type: String, default: "" },
      os:         { type: String, default: "" },
      deviceType: { type: String, default: "unknown" },
    },

    isActive: { type: Boolean, default: true },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

sessionSchema.index({ startedAt: -1 });
sessionSchema.index({ isActive: 1, lastSeenAt: 1 });

module.exports = mongoose.model("Session", sessionSchema);
