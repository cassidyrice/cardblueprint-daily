// Comprehensive Playwright verification of all 11 UX & conversion polish items
// at BOTH 390px (mobile) and 1440px (desktop).
import { createRequire } from "node:module";
import assert from "node:assert/strict";

const require = createRequire("/Users/rice/lemo-opuscar/package.json");
const { chromium } = require("playwright-core");

const BASE = process.env.BASE_URL || "http://127.0.0.1:8787";
const CHROME =
  process.env.CHROME_BIN ||
  "/Users/rice/Library/Caches/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-mac-arm64/chrome-headless-shell";

const browser = await chromium.launch({
  executablePath: CHROME,
  args: ["--no-sandbox", "--no-proxy-server"],
});

async function runViewportSuite(label, viewport, isMobile) {
  const email = `ux_${label}_${Date.now()}@example.com`;
  const cx = await browser.newContext({
    viewport,
    deviceScaleFactor: isMobile ? 2 : 1,
    isMobile,
    hasTouch: isMobile,
  });
  const pg = await cx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push("pageerror: " + e.message));
  pg.on("console", (m) => {
    if (m.type() === "error" && !/status of (400|401|402|503)/.test(m.text())) {
      errs.push("console: " + m.text());
    }
  });

  // Slow down /api/signup and /api/login slightly so we can assert spinner + double-submit guard
  await pg.route("**/api/signup", async (route) => {
    await new Promise((r) => setTimeout(r, 350));
    await route.continue();
  });
  await pg.route("**/api/login", async (route) => {
    await new Promise((r) => setTimeout(r, 350));
    await route.continue();
  });

  await pg.goto(BASE, { waitUntil: "networkidle" });

  // --- #11a: scrollbar-gutter: stable ---
  const gutter = await pg.evaluate(() => getComputedStyle(document.documentElement).scrollbarGutter);
  assert.equal(gutter, "stable", `[${label}] html has scrollbar-gutter: stable`);

  // --- #2: Birthday-first onboarding ---
  await pg.waitForSelector("#teaserForm", { state: "visible" });
  assert.equal(await pg.isVisible("#authFormWrap"), false, `[${label}] signup form hidden before birthday entered`);
  assert.equal(await pg.isVisible("#authSwap"), true, `[${label}] "I already have an account" visible on step 1`);

  await pg.fill("#tBirth", "1991-02-17");
  await pg.click("#teaserGo");
  await pg.waitForSelector("#teaserResult", { state: "visible" });
  const teaserText = await pg.innerText("#teaserResult");
  assert.match(teaserText, /Eight of Diamonds/i, `[${label}] teaser shows Birth Card`);
  assert.match(teaserText, /Five of Clubs/i, `[${label}] teaser shows Planetary Ruling Card`);
  assert.match(teaserText, /Life Path/i, `[${label}] teaser shows Life Path`);
  assert.match(teaserText, /Personal Year/i, `[${label}] teaser shows Personal Year`);
  assert.match(teaserText, /1–9 progression/i, `[${label}] teaser frames 1-9 repeating rhythm`);
  assert.match(teaserText, /\/100/, `[${label}] teaser shows today's combined score`);
  assert.doesNotMatch(teaserText, /Chinese Zodiac|Aquarius|Goat/i, `[${label}] teaser omits Astrology and Chinese Zodiac`);
  assert.equal(await pg.isVisible("#saveBlueprintHead"), true, `[${label}] Save your blueprint header visible`);
  assert.equal(await pg.inputValue("#aBirth"), "1991-02-17", `[${label}] birthday prefilled in signup form`);
  assert.equal(await pg.isVisible("#authSwap"), true, `[${label}] "I already have an account" still visible on step 2`);

  // --- #1: Sign-up feedback (spinner, disabled, double-submit prevention) ---
  await pg.fill("#aName", "Cass");
  await pg.fill("#aEmail", email);
  await pg.fill("#aPass", "longenough12");
  let signupRequests = 0;
  pg.on("request", (req) => {
    if (req.url().endsWith("/api/signup") && req.method() === "POST") signupRequests++;
  });
  await pg.click("#authGo");
  await pg.waitForTimeout(80);
  assert.equal(await pg.isDisabled("#authGo"), true, `[${label}] Create account button disabled immediately`);
  assert.match(await pg.innerText("#authGo"), /Creating your blueprint/i, `[${label}] spinner text shown`);
  assert.equal(await pg.locator("#authGo .btn-spinner").count(), 1, `[${label}] spinner element present`);
  // Try double-submit
  await pg.click("#authGo", { force: true }).catch(() => {});
  await pg.waitForSelector("#view-ask.is-active .ask-deck", { timeout: 10000 });
  assert.equal(signupRequests, 1, `[${label}] prevented double-submit on signup`);

  // Verify designed Ask AI starter deck with playing-card badge & 2 ready-to-use questions
  assert.equal(await pg.locator(".ask-deck .ask-deck-card").count(), 1, `[${label}] today's playing card badge present`);
  assert.equal(await pg.locator(".ask-deck .ask-starter").count(), 2, `[${label}] 2 ready-to-use suggested questions present`);
  assert.match(await pg.innerText(".ask-deck .ask-deck-sub"), /2 free questions included/i, `[${label}] starter deck shows 2 free questions included`);

  // Check zero horizontal overflow at this viewport
  const overAuth = await pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(overAuth <= 0, `[${label}] 0 horizontal overflow on Ask AI (got ${overAuth})`);

  // --- #5: Birth details panel default collapsed + auto-collapse on tab switch + save ---
  assert.equal(await pg.isVisible("#profile-drawer"), false, `[${label}] birth details default collapsed`);
  await pg.click("#btn-toggle-profile");
  assert.equal(await pg.isVisible("#profile-drawer"), true, `[${label}] birth details opens on click`);
  await pg.click('[data-view="cycles"]');
  assert.equal(await pg.isVisible("#profile-drawer"), false, `[${label}] birth details auto-collapses on tab switch`);
  await pg.click("#btn-toggle-profile");
  await pg.fill("#inp-name", "Cassidy");
  await pg.click('#profile-drawer button[type="submit"]');
  await pg.waitForFunction(() => document.getElementById("profile-drawer").hidden === true, { timeout: 5000 });

  // --- #9: Warm / Anxiety toggle helper & tooltips ---
  const warmTitle = await pg.getAttribute('[data-voice="grounded"]', "title");
  const anxTitle = await pg.getAttribute('[data-voice="anxiety"]', "title");
  assert.ok(warmTitle && warmTitle.length > 10, `[${label}] Warm button has tooltip`);
  assert.ok(anxTitle && anxTitle.length > 10, `[${label}] Anxiety button has tooltip`);
  assert.match(await pg.innerText("#voice-helper"), /Warm mode:/i, `[${label}] helper shows Warm mode`);
  await pg.click('[data-voice="anxiety"]');
  assert.match(await pg.innerText("#voice-helper"), /Anxiety mode:/i, `[${label}] helper updates to Anxiety mode`);
  await pg.click('[data-voice="grounded"]');

  // --- #11b: Tab underline zero shift on tab switch ---
  await pg.click('[data-view="blueprint"]');
  const beforeRects = await pg.evaluate(() =>
    [...document.querySelectorAll('[data-bp-tab]')].map((el) => ({
      x: el.offsetLeft,
      w: Math.round(el.getBoundingClientRect().width * 10) / 10,
    }))
  );
  await pg.click('[data-bp-tab="systems"]');
  const afterRects = await pg.evaluate(() =>
    [...document.querySelectorAll('[data-bp-tab]')].map((el) => ({
      x: el.offsetLeft,
      w: Math.round(el.getBoundingClientRect().width * 10) / 10,
    }))
  );
  for (let i = 0; i < beforeRects.length; i++) {
    assert.ok(
      Math.abs(beforeRects[i].x - afterRects[i].x) <= 0.6 && Math.abs(beforeRects[i].w - afterRects[i].w) <= 0.6,
      `[${label}] subtab ${i} shifted: ${JSON.stringify(beforeRects[i])} -> ${JSON.stringify(afterRects[i])}`
    );
  }

  // --- #6: Chapter 4 teaser (~80-120 words before paywall) ---
  const ch4Prose = await pg.innerText("#bp-chapter-content .story-prose");
  const ch4Words = ch4Prose.trim().split(/\s+/).length;
  assert.ok(ch4Words >= 65 && ch4Words <= 140, `[${label}] Chapter 4 teaser has full paragraph (${ch4Words} words)`);
  assert.equal(await pg.locator("#bp-chapter-content .gate-box").count(), 1, `[${label}] Chapter 4 paywall box shown`);

  // --- #3: Best Days teaser on free plan ---
  await pg.click('[data-view="cycles"]');
  await pg.click('[data-cyc-tab="dates"]');
  await pg.waitForSelector("#dates-content .calm-date-row");
  assert.equal(await pg.locator("#dates-content .calm-date-row").count(), 2, `[${label}] Best Days shows 1 strong + 1 rest day`);
  assert.match(await pg.innerText("#dates-content .gate-title"), /\+4 more strong days unlocked with membership/i, `[${label}] Best Days gate title matches`);
  await pg.selectOption("#scan-intent", "publish");
  await pg.click("#btn-run-scan");
  assert.equal(await pg.locator("#dates-content .calm-date-row").count(), 2, `[${label}] Find best days updates real preview rows`);

  // --- #4: 52-card spread detail panel + #10: Content check ---
  await pg.click('[data-view="guide"]');
  await pg.waitForSelector(".spread-cell");
  const clockwork = await pg.innerText("#guide-clockwork");
  assert.match(clockwork, /Mercury chapter/i, `[${label}] #10 explains Mercury as first chapter`);
  assert.match(clockwork, /Aquarius \(ruled by Uranus\)/i, `[${label}] #10 explains Aquarius ruled by Uranus`);
  assert.match(clockwork, /Uranus seat in the Life Spread pulls the Five of Clubs/i, `[${label}] #10 explains Uranus seat pulls 5♣`);

  await pg.click(".spread-cell >> nth=10");
  if (isMobile) {
    await pg.waitForSelector("#scrim:not([hidden]) #sheet[data-kind='spread-card']");
    assert.ok((await pg.innerText("#sheet")).length > 40, `[${label}] mobile spread click opens bottom sheet`);
    await pg.click("#spreadSheetClose");
  } else {
    const highlighted = await pg.evaluate(() =>
      document.getElementById("spread-card-inspector").classList.contains("is-highlighted")
    );
    assert.equal(highlighted, true, `[${label}] desktop spread click highlights inspector`);
  }

  // --- #7: AI loading state + #8: Out-of-free-questions state ---
  await pg.click('[data-view="ask"]');
  await pg.waitForSelector(".idea");

  // Delay chat response briefly so we can verify pulsing card + shimmer + Stop button
  await pg.route("**/api/chat", async (route) => {
    await new Promise((r) => setTimeout(r, 350));
    await route.continue();
  });

  await pg.click(".idea >> nth=0");
  await pg.waitForSelector(".ai-loading", { state: "visible" });
  assert.equal(await pg.locator(".ai-loading-card").count(), 1, `[${label}] pulsing card visible`);
  assert.equal(await pg.locator(".ai-shimmer-bar").count(), 1, `[${label}] progress shimmer visible`);
  assert.match(await pg.innerText(".ai-loading-title"), /Cardology & Numerology blueprint/i, `[${label}] loading title visible`);
  assert.equal(await pg.innerText("#send"), "Stop", `[${label}] Stop button stays visible during AI loading`);

  // Wait for Q1 to finish streaming (Send button restored)
  await pg.waitForFunction(() => document.querySelectorAll(".bot .bubble").length === 1 && document.getElementById("send").textContent === "Send", { timeout: 10000 });

  // Ask Q2 to hit 0 free questions
  await pg.fill("#input", "What should I focus on this week?");
  await pg.click("#send");
  await pg.waitForFunction(() => document.querySelectorAll(".bot .bubble").length === 2 && document.getElementById("send").textContent === "Send", { timeout: 10000 });

  // Verify #8: input disabled, locked bar shown, 0 "Try a free AI question" buttons app-wide
  assert.equal(await pg.isDisabled("#input"), true, `[${label}] chat input disabled at 0 free questions`);
  assert.equal(await pg.isDisabled("#send"), true, `[${label}] send button disabled at 0 free questions`);
  assert.equal(await pg.isVisible("#chat-locked-bar"), true, `[${label}] locked bar visible`);
  assert.match(await pg.innerText("#chat-locked-title"), /used your 2 free questions/i, `[${label}] locked bar copy`);
  assert.equal(await pg.isVisible("#chat-locked-cta"), true, `[${label}] membership CTA visible`);

  await pg.click('[data-view="blueprint"]');
  await pg.click('[data-bp-tab="money"]');
  assert.equal(await pg.locator(".js-go-ask").count(), 0, `[${label}] 0 "Try a free AI question" buttons on Blueprint`);
  await pg.click('[data-view="cycles"]');
  await pg.click('[data-cyc-tab="dates"]');
  assert.equal(await pg.locator(".js-go-ask").count(), 0, `[${label}] 0 "Try a free AI question" buttons on Best Days`);

  // Sign out and verify #1 on Sign In too
  await pg.click("#accountBtn");
  await pg.waitForSelector("#acOut");
  await pg.click("#acOut");
  await pg.waitForSelector("#authFormWrap", { state: "visible" });
  await pg.fill("#aEmail", email);
  await pg.fill("#aPass", "longenough12");
  await pg.click("#authGo");
  await pg.waitForTimeout(80);
  assert.equal(await pg.isDisabled("#authGo"), true, `[${label}] Sign in button disabled immediately`);
  assert.match(await pg.innerText("#authGo"), /Signing in/i, `[${label}] Sign in spinner text shown`);
  await pg.waitForSelector("#view-ask.is-active", { timeout: 10000 });

  assert.deepEqual(errs, [], `[${label}] 0 console/page errors`);
  await cx.close();
  console.log(`PASS [${label}] (${viewport.width}x${viewport.height}) — all 11 items verified!`);
}

try {
  await runViewportSuite("mobile", { width: 390, height: 780 }, true);
  await runViewportSuite("desktop", { width: 1440, height: 900 }, false);
  console.log("ALL VIEWPORTS PASSED!");
} finally {
  await browser.close();
}
