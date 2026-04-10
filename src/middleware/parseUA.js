/**
 * middleware/parseUA.js
 * Lightweight user-agent parser — no external dependency.
 * Extracts browser, OS, and device type from the UA string.
 */

function parseUserAgent(ua = "") {
  const s = ua.toLowerCase();

  // ── Browser ────────────────────────────────────────────────────────────────
  let browser = "Unknown";
  if (s.includes("edg/") || s.includes("edge/"))           browser = "Edge";
  else if (s.includes("opr/") || s.includes("opera"))      browser = "Opera";
  else if (s.includes("samsungbrowser"))                    browser = "Samsung Browser";
  else if (s.includes("ucbrowser"))                        browser = "UC Browser";
  else if (s.includes("chrome") && !s.includes("chromium")) browser = "Chrome";
  else if (s.includes("chromium"))                         browser = "Chromium";
  else if (s.includes("firefox"))                          browser = "Firefox";
  else if (s.includes("safari") && !s.includes("chrome"))  browser = "Safari";
  else if (s.includes("msie") || s.includes("trident"))    browser = "Internet Explorer";

  // ── OS ─────────────────────────────────────────────────────────────────────
  let os = "Unknown";
  if      (s.includes("windows nt 10"))  os = "Windows 10/11";
  else if (s.includes("windows nt 6.3")) os = "Windows 8.1";
  else if (s.includes("windows nt 6.1")) os = "Windows 7";
  else if (s.includes("windows"))        os = "Windows";
  else if (s.includes("iphone os"))      os = "iOS";
  else if (s.includes("ipad"))           os = "iPadOS";
  else if (s.includes("mac os x"))       os = "macOS";
  else if (s.includes("android"))        os = "Android";
  else if (s.includes("linux"))          os = "Linux";
  else if (s.includes("cros"))           os = "ChromeOS";

  // ── Device type ────────────────────────────────────────────────────────────
  let deviceType = "desktop";
  if      (s.includes("mobile") || s.includes("iphone"))     deviceType = "mobile";
  else if (s.includes("ipad")   || s.includes("tablet"))     deviceType = "tablet";
  else if (s.includes("android") && !s.includes("mobile"))   deviceType = "tablet";

  return { browser, os, deviceType };
}

function parseUAMiddleware(req, res, next) {
  req.parsedUA = parseUserAgent(req.headers["user-agent"]);
  next();
}

module.exports = { parseUserAgent, parseUAMiddleware };
