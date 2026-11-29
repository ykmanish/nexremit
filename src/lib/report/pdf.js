import "server-only";
import fs from "node:fs";
import puppeteer from "puppeteer-core";

/*
 * Prints report HTML to PDF with headless Chrome. One browser is kept per server
 * process and reused; each report gets its own tab. The page may only load
 * inline (data:) resources, so nothing in a report can reach the network.
 */

const CANDIDATES = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
].filter(Boolean);

function chromePath() {
  const found = CANDIDATES.find((p) => fs.existsSync(p));
  if (!found) throw new Error("Chrome wasn't found for PDF reports. Set CHROME_PATH to a Chrome or chrome-headless-shell binary.");
  // On Linux, Chrome draws no text at all (even embedded web fonts) without
  // fontconfig, which silently gives blank-looking PDFs. Fail loudly instead.
  if (process.platform === "linux" && !fs.existsSync("/etc/fonts/fonts.conf")) {
    throw new Error("PDF reports need fontconfig: sudo apt-get install fontconfig fonts-liberation fonts-dejavu-core");
  }
  return found;
}

const g = globalThis;

async function browser() {
  const existing = g.__remitChrome ? await g.__remitChrome.catch(() => null) : null;
  if (existing?.connected) return existing;
  g.__remitChrome = puppeteer.launch({
    executablePath: chromePath(),
    headless: true,
    // The server's AppArmor blocks Chrome's user-namespace sandbox. Reports only
    // render our own escaped HTML with network access blocked, so run without it.
    args: ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage", "--font-render-hinting=none"],
  });
  const b = await g.__remitChrome;
  b.on("disconnected", () => {
    g.__remitChrome = null;
  });
  return b;
}

/** PDF bytes (A4, page numbers in the footer). */
export async function renderPdf(html, footerTemplate) {
  const tab = await (await browser()).newPage();
  try {
    await tab.setRequestInterception(true);
    tab.on("request", (req) => (req.url().startsWith("data:") ? req.continue() : req.abort()));
    await tab.setContent(html, { waitUntil: "load", timeout: 30_000 });
    return await tab.pdf({
      format: "A4",
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate: "<span></span>",
      footerTemplate,
      margin: { top: "13mm", right: "13mm", bottom: "17mm", left: "13mm" },
      timeout: 60_000,
    });
  } finally {
    await tab.close().catch(() => {});
  }
}
