/**
 * models/Event.js
 * Mongoose schema for user behaviour events.
 * Captures: clicks, page views, navigation, scroll depth, custom events.
 */

const mongoose = require("mongoose");

const eventSchema = new mongoose.Schema(
  {
    // Session identification
    sessionId: {
      type: String,
      required: true,
      index: true,
    },
    visitorId: {
      type: String,
      required: true,
      index: true,
    },

    // Event classification
    eventType: {
      type: String,
      required: true,
      enum: ["pageview", "click", "scroll", "navigation", "exit", "custom"],
      index: true,
    },

    // Page info
    page: {
      url:      { type: String, required: true },
      path:     { type: String, required: true },
      title:    { type: String, default: "" },
      referrer: { type: String, default: "" },
    },

    // Event-specific data (flexible)
    data: {
      // For clicks
      elementTag:   { type: String, default: "" },
      elementId:    { type: String, default: "" },
      elementClass: { type: String, default: "" },
      elementText:  { type: String, default: "" },
      x:            { type: Number, default: 0 },
      y:            { type: Number, default: 0 },

      // For scroll
      scrollDepth:  { type: Number, default: 0 },   // % of page scrolled

      // For time-on-page / exit
      timeOnPage:   { type: Number, default: 0 },   // milliseconds

      // For navigation
      from:         { type: String, default: "" },
      to:           { type: String, default: "" },

      // For custom events
      customName:   { type: String, default: "" },
      customValue:  { type: mongoose.Schema.Types.Mixed },
    },

    // Device / browser info
    device: {
      userAgent:    { type: String, default: "" },
      browser:      { type: String, default: "" },
      os:           { type: String, default: "" },
      deviceType:   { type: String, enum: ["desktop", "mobile", "tablet", "unknown"], default: "unknown" },
      screenWidth:  { type: Number, default: 0 },
      screenHeight: { type: Number, default: 0 },
      language:     { type: String, default: "" },
    },

    // Timestamps
    clientTimestamp: { type: Date, required: true },  // when it happened on client
    serverTimestamp: { type: Date, default: Date.now }, // when we received it
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// Compound indexes for fast dashboard queries
eventSchema.index({ "page.path": 1, eventType: 1 });
eventSchema.index({ clientTimestamp: -1 });
eventSchema.index({ sessionId: 1, clientTimestamp: 1 });
eventSchema.index({ visitorId: 1, clientTimestamp: -1 });

module.exports = mongoose.model("Event", eventSchema);
