/**
 * seed.js — Generate realistic demo data for the analytics dashboard
 * Run: npm run seed
 */

require("dotenv").config();
const mongoose = require("mongoose");
const { v4: uuidv4 } = require("uuid");
const Event   = require("./models/Event");
const Session = require("./models/Session");

const MONGO_URI = process.env.MONGO_URI || "mongodb://localhost:27017/user-analytics";

const PAGES = [
  "/",
  "/products",
  "/products/laptop",
  "/products/phone",
  "/about",
  "/contact",
  "/blog",
  "/blog/post-1",
  "/cart",
  "/checkout",
];

const BROWSERS    = ["Chrome", "Firefox", "Safari", "Edge", "Opera"];
const OS_LIST     = ["Windows 10/11", "macOS", "Android", "iOS", "Linux"];
const DEVICE_TYPES= ["desktop", "mobile", "tablet"];
const EVENT_TYPES = ["pageview", "click", "scroll", "navigation", "exit"];

function rand(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function randInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function randDate(daysAgo) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(randInt(0, 23), randInt(0, 59), randInt(0, 59));
  return d;
}

async function seed() {
  await mongoose.connect(MONGO_URI);
  console.log("Connected to MongoDB. Seeding demo data...\n");

  // Clear existing data
  await Event.deleteMany({});
  await Session.deleteMany({});
  console.log("Cleared existing data.");

  const events  = [];
  const sessions= [];
  const NUM_SESSIONS = 80;

  for (let i = 0; i < NUM_SESSIONS; i++) {
    const sessionId  = uuidv4();
    const visitorId  = uuidv4();
    const browser    = rand(BROWSERS);
    const os         = rand(OS_LIST);
    const deviceType = rand(DEVICE_TYPES);
    const daysAgo    = randInt(0, 13);
    const startTime  = randDate(daysAgo);
    let   curTime    = new Date(startTime);

    const pagesInSession = randInt(1, 5);
    const pagesVisited   = [];
    let   totalClicks    = 0;
    let   maxScroll      = 0;

    for (let p = 0; p < pagesInSession; p++) {
      const page  = rand(PAGES);
      const title = page === "/" ? "Home" : page.replace(/\//g, " ").trim();
      pagesVisited.push(page);

      // Pageview event
      events.push({
        sessionId, visitorId, eventType: "pageview",
        page: { url: `http://example.com${page}`, path: page, title, referrer: p === 0 ? "https://google.com" : "" },
        data: { timeOnPage: randInt(5000, 120000) },
        device: { browser, os, deviceType, screenWidth: 1920, screenHeight: 1080, language: "en-IN" },
        clientTimestamp: new Date(curTime),
        serverTimestamp: new Date(curTime),
      });
      curTime = new Date(curTime.getTime() + randInt(3000, 10000));

      // Click events
      const numClicks = randInt(0, 6);
      for (let c = 0; c < numClicks; c++) {
        totalClicks++;
        events.push({
          sessionId, visitorId, eventType: "click",
          page: { url: `http://example.com${page}`, path: page, title },
          data: {
            elementTag:   rand(["button", "a", "div", "img", "span"]),
            elementText:  rand(["Buy Now", "Learn More", "Add to Cart", "Sign Up", "Read More", "Contact Us"]),
            x: randInt(100, 1200), y: randInt(100, 800),
          },
          device: { browser, os, deviceType },
          clientTimestamp: new Date(curTime),
          serverTimestamp: new Date(curTime),
        });
        curTime = new Date(curTime.getTime() + randInt(1000, 5000));
      }

      // Scroll event
      const scrollDepth = randInt(20, 100);
      if (scrollDepth > maxScroll) maxScroll = scrollDepth;
      events.push({
        sessionId, visitorId, eventType: "scroll",
        page: { url: `http://example.com${page}`, path: page, title },
        data: { scrollDepth },
        device: { browser, os, deviceType },
        clientTimestamp: new Date(curTime),
        serverTimestamp: new Date(curTime),
      });
      curTime = new Date(curTime.getTime() + randInt(2000, 8000));
    }

    // Exit event
    events.push({
      sessionId, visitorId, eventType: "exit",
      page: { url: `http://example.com${pagesVisited[pagesVisited.length - 1]}`, path: pagesVisited[pagesVisited.length - 1], title: "" },
      data: { timeOnPage: randInt(5000, 60000) },
      device: { browser, os, deviceType },
      clientTimestamp: new Date(curTime),
      serverTimestamp: new Date(curTime),
    });

    const duration = curTime.getTime() - startTime.getTime();

    sessions.push({
      sessionId, visitorId,
      startedAt:    startTime,
      lastSeenAt:   curTime,
      duration,
      pageCount:    pagesInSession,
      clickCount:   totalClicks,
      eventCount:   events.filter(e => e.sessionId === sessionId).length,
      maxScrollDepth: maxScroll,
      entryPage:    pagesVisited[0],
      exitPage:     pagesVisited[pagesVisited.length - 1],
      referrer:     "https://google.com",
      pagesVisited,
      device:       { browser, os, deviceType },
      isActive:     false,
    });
  }

  await Event.insertMany(events);
  await Session.insertMany(sessions);

  console.log(`\n✓ Seeded ${sessions.length} sessions`);
  console.log(`✓ Seeded ${events.length} events`);
  console.log(`\nRun "npm start" and open http://localhost:3000 to see the dashboard!\n`);
  await mongoose.disconnect();
}

seed().catch(err => {
  console.error("Seed error:", err.message);
  process.exit(1);
});
