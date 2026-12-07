// Full end-to-end browser verification for Card Blueprints Personal Companion
// (OpenRouter deepseek/deepseek-v4.1-flash-1017 + 2 free questions + paywall + Stripe + Lifetime + 5 tabs + Journal + Cancel + Mobile/Desktop).
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import assert from "node:assert/strict";

const require = createRequire("/Users/rice/lemo-opuscar/package.json");
const { chromium } = require("playwright-core");

const BASE = process.env.BASE_URL || "http://127.0.0.1:8787";
const CHROME = process.env.CHROME_BIN || "/Users/rice/Library/Caches/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-mac-arm64/chrome-headless-shell";
const SHOT_DIR = process.env.SHOT_DIR || "/tmp";
const EMAIL = `e2e_${Date.now()}@example.com`;
const LOG_FILE = "/tmp/mock-openrouter-requests.jsonl";

if (fs.existsSync(LOG_FILE)) fs.unlinkSync(LOG_FILE);

const browser = await chromium.launch({ executablePath: CHROME, args: ["--no-sandbox", "--no-proxy-server"] });

try {
  // --- 1. 390x780 mobile full user journey ------------------------------------
  const cx = await browser.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const pg = await cx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push("pageerror: " + e.message));
  pg.on("console", (m) => {
    if (m.type() === "error" && !/status of (400|401|402|503)/.test(m.text())) errs.push("console: " + m.text());
  });

  await pg.goto(BASE);
  await pg.waitForSelector("#authForm", { state: "visible" });
  assert.match(await pg.innerText("#authPrice"), /2 sample questions/i, "auth screen mentions 2 sample questions");
  assert.equal(await pg.locator('.legal a[href="/terms"]').count(), 1, "auth has /terms link");
  assert.equal(await pg.locator('.legal a[href="/privacy"]').count(), 1, "auth has /privacy link");
  await pg.screenshot({ path: `${SHOT_DIR}/cbd_01_signup.png` });

  // Weak password rejected
  await pg.fill("#aName", "Cass");
  await pg.fill("#aEmail", EMAIL);
  await pg.fill("#aPass", "short");
  await pg.fill("#aBirth", "1991-02-17");
  await pg.evaluate(() => document.getElementById("aPass").removeAttribute("minlength"));
  await pg.click("#authGo");
  await pg.waitForTimeout(300);
  assert.match(await pg.innerText("#authMsg"), /10 characters/i);

  // Create account
  await pg.fill("#aPass", "longenough12");
  await pg.click("#authGo");
  await pg.waitForSelector("#view-blueprint.is-active #bp-chapter-content h2");
  await pg.waitForTimeout(300);

  // Verify zero h-overflow and >= 40px touch targets at 390px
  const over390 = await pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const small390 = await pg.evaluate(() =>
    [...document.querySelectorAll("#app button, #app a")]
      .filter((e) => e.offsetParent && e.getBoundingClientRect().height < 40)
      .map((e) => `${e.tagName}.${e.className}:${Math.round(e.getBoundingClientRect().height)}`)
  );
  assert.equal(over390, 0, "0 horizontal overflow at 390px");
  assert.deepEqual(small390, [], "0 touch targets < 40px inside #app at 390px");
  assert.match(await pg.innerText("#id-tier-pill"), /Free preview/i);
  await pg.screenshot({ path: `${SHOT_DIR}/cbd_02_blueprint_free.png` });

  // Verify free-tier gate on Chapter 2 (Money & Business)
  await pg.click('[data-bp-tab="money"]');
  await pg.waitForSelector("#bp-chapter-content .gate-box");
  assert.match(await pg.innerText("#bp-chapter-content .gate-title"), /Money & Business/i);

  // Verify How It Works 7x7 Spread Atlas works even on free preview
  await pg.click('[data-view="guide"]');
  await pg.waitForSelector(".spread-cell");
  assert.equal(await pg.locator(".spread-cell").count(), 52, "all 52 cards rendered in Grand Solar Spread Atlas");
  await pg.click(".spread-cell >> nth=5");
  assert.ok((await pg.innerText("#spread-card-inspector")).length > 40, "spread card inspector shows details");

  // My Family: add Partner + Child + verify Joker guard
  await pg.click('[data-view="family"]');
  await pg.waitForSelector("#pName");
  await pg.fill("#pName", "David");
  await pg.fill("#pDate", "1988-06-14");
  await pg.selectOption("#pRole", "partner");
  await pg.click("#pAddBtn");
  await pg.waitForFunction(() => document.querySelectorAll(".roster-chip").length >= 2);

  await pg.fill("#pName", "Leo");
  await pg.fill("#pDate", "2018-04-12");
  await pg.selectOption("#pRole", "child");
  await pg.click("#pAddBtn");
  await pg.waitForFunction(() => document.querySelectorAll(".roster-chip").length >= 3);

  await pg.fill("#pName", "Jo");
  await pg.fill("#pDate", "1990-12-31");
  await pg.click("#pAddBtn");
  await pg.waitForTimeout(300);
  assert.match(await pg.innerText("#pMsg"), /Joker/i, "December 31 Joker rejected cleanly");

  // Switch to Ask & Journal -> Ask Companion
  await pg.click('[data-view="ask"]');
  await pg.waitForSelector(".tile");
  assert.match(await pg.innerText(".trial-banner.is-trial"), /2 free sample questions included/i);

  // Free Question #1 (OpenRouter streaming)
  await pg.click(".idea >> nth=0");
  await pg.waitForFunction(() => {
    const bots = document.querySelectorAll(".bot .bubble");
    return bots.length === 1 && !bots[0].querySelector(".thinking") && /Mock DeepSeek answer \(deepseek\/deepseek-v4\.1-flash-1017\)/i.test(bots[0].innerText);
  });
  assert.match(await pg.getAttribute("#input", "placeholder"), /1 free left/i);

  // Upstream 529 failure does NOT steal the 2nd free question
  await pg.fill("#input", "FAIL please");
  await pg.click("#send");
  await pg.waitForFunction(() => document.querySelectorAll(".bot .bubble .err-text").length === 1);
  const meAfterFail = await pg.evaluate(() => fetch("/api/me").then((r) => r.json()));
  assert.equal(meAfterFail.user.billing.freeRemaining, 1, "failed upstream answer refunded the free question credit");

  // Free Question #2 (OpenAI tool_calls round-trip -> cards_on_date!)
  await pg.fill("#input", "What is my card on December 25?");
  await pg.click("#send");
  await pg.waitForFunction(() => {
    const bots = document.querySelectorAll(".bot .bubble");
    return bots.length >= 3 && /On Dec 25 your card is/i.test(bots[bots.length - 1].innerText);
  });
  await pg.waitForSelector(".trial-end");
  assert.match(await pg.innerText(".trial-end"), /Keep asking your cards/i);
  assert.match(await pg.getAttribute("#input", "placeholder"), /Subscribe/i);
  await pg.screenshot({ path: `${SHOT_DIR}/cbd_03_after_2_free.png` });

  // Verify mock OpenRouter actually received the right model, Bearer header, and 4-system prompt + monthly_reading tool
  const reqLogs = fs.readFileSync(LOG_FILE, "utf8").trim().split("\n").map((l) => JSON.parse(l));
  const orReqs = reqLogs.filter((r) => r.kind === "openrouter");
  assert.ok(orReqs.length >= 3, "OpenRouter received streaming + tool requests");
  for (const r of orReqs) {
    assert.equal(r.model, "deepseek/deepseek-v4.1-flash-1017", "exact OpenRouter model used");
    assert.match(r.auth || "", /^Bearer /, "Bearer token header sent");
    assert.ok(r.toolNames.includes("monthly_reading"), "monthly_reading tool exposed");
    assert.ok(r.toolNames.includes("cards_on_date"), "cards_on_date tool exposed");
  }

  // Anti-bypass: clearing chat history does NOT reset free_used
  await pg.click("#accountBtn");
  await pg.waitForSelector("#acSub");
  assert.match(await pg.innerText("#acSub"), /2 of 2 free questions used/i);
  assert.equal(await pg.locator('#sheet a[href="/terms"]').count(), 1);
  assert.equal(await pg.locator('#sheet a[href="/privacy"]').count(), 1);
  await pg.click("#acClear");
  await pg.click("#acClear");
  await pg.waitForFunction(() => document.getElementById("scrim").hidden);

  // Question #3 after clearing history MUST open the Stripe paywall
  await pg.click(".idea >> nth=0");
  await pg.waitForSelector("#pwGo", { state: "visible" });
  assert.match(await pg.innerText("#sheet h2"), /Keep asking your cards/i);
  assert.match(await pg.getAttribute("#pwGo", "href"), /^https:\/\/buy\.stripe\.com\//);
  await pg.screenshot({ path: `${SHOT_DIR}/cbd_04_paywall.png` });

  // Simulate Stripe payment & webhook activation
  const d1Raw = execFileSync("npx", ["wrangler", "d1", "execute", "cardblueprint-daily", "--local", "--json", "--command", `SELECT id FROM users WHERE email='${EMAIL}'`], { encoding: "utf8" });
  const uid = JSON.parse(d1Raw)[0].results[0].id;
  await pg.goto(`${BASE}/?paid=1`);
  await pg.waitForSelector("#view-blueprint.is-active");
  const whOut = execFileSync("node", ["test/stripe-event.mjs", "checkout.session.completed", uid, "whsec_test"], { encoding: "utf8" }).trim();
  assert.match(whOut, /^200 /);
  await pg.waitForFunction(() => /Full companion/i.test(document.getElementById("id-tier-pill")?.innerText || ""), null, { timeout: 6000 });

  // Verify ALL premium features now open cleanly!
  await pg.click('[data-bp-tab="money"]');
  assert.equal(await pg.locator("#bp-chapter-content .gate-box").count(), 0, "Money & Business open for subscriber");
  await pg.click('[data-bp-tab="systems"]');
  assert.ok((await pg.locator("#bp-chapter-content .engine-item").count()) === 4, "All 4 engines rendered");

  // Monthly & Cycles: Monthly Reading, Life Eras, Best Days, ICS
  await pg.click('[data-view="cycles"]');
  await pg.click('[data-cyc-tab="month"]');
  await pg.waitForSelector("#monthly-content h2");
  assert.equal(await pg.locator("#monthly-content .gate-box").count(), 0, "Monthly Reading open");
  await pg.click('[data-cyc-tab="eras"]');
  await pg.waitForSelector("#era-content .sept-grid");
  assert.equal(await pg.locator("#era-content .sept-cell").count(), 7, "7-year septennial bar rendered");
  await pg.click('[data-cyc-tab="dates"]');
  await pg.waitForSelector("#dates-content .calm-date-row");

  const icsText = await pg.evaluate(() => fetch("/api/ics?date=2026-12-07&intent=money").then((r) => r.text()));
  assert.match(icsText, /BEGIN:VCALENDAR[\s\S]+BEGIN:VEVENT/, "ICS endpoint produces valid calendar file");

  // My Family: Child Support Playbook & Pair Dynamics
  await pg.click('[data-view="family"]');
  await pg.click('[data-fam-tab="children"]');
  await pg.waitForSelector("#family-hub-content h2");
  assert.equal(await pg.locator("#family-hub-content .gate-box").count(), 0, "Child Support Playbook open");
  assert.match(await pg.innerText("#family-hub-content"), /Leo's support playbook/i);
  await pg.screenshot({ path: `${SHOT_DIR}/cbd_05_child_playbook_mobile.png` });

  // Discovery Journal: save entry to D1 & verify persistence
  await pg.click('[data-view="ask"]');
  await pg.click('[data-ask-tab="journal"]');
  await pg.fill("#inp-journal-body", "Today's card really lined up with our family morning.");
  await pg.click("#journalSaveBtn");
  await pg.waitForFunction(() => /really lined up/i.test(document.getElementById("journal-entries-list")?.innerText || ""));

  // Profile update: birth time + city + Anxiety voice toggle
  await pg.click("#btn-toggle-profile");
  await pg.fill("#inp-time", "14:20");
  await pg.fill("#inp-city", "Kalispell, MT");
  await pg.click('#profile-drawer button[type="submit"]');
  await pg.waitForFunction(() => /Rising/i.test(document.getElementById("id-subline")?.innerText || ""));

  // In-app Stripe cancellation fallback inside Account sheet
  await pg.click("#accountBtn");
  await pg.waitForSelector("#acCancelDirect");
  assert.match(await pg.innerText("#acSub"), /^Active:/);
  await pg.click("#acCancelDirect");
  await pg.click("#acCancelDirect");
  await pg.waitForFunction(() => /Not subscribed/i.test(document.getElementById("acSub")?.innerText || ""));
  await pg.click("#acClose");

  // Lifetime membership check (grant lifetime directly in D1!)
  execFileSync("npx", ["wrangler", "d1", "execute", "cardblueprint-daily", "--local", "--command", `UPDATE users SET sub_status='lifetime' WHERE id='${uid}'`]);
  await pg.reload();
  await pg.waitForSelector("#id-tier-pill");
  assert.match(await pg.innerText("#id-tier-pill"), /Lifetime member/i, "Lifetime badge rendered");
  await pg.click("#accountBtn");
  await pg.waitForSelector("#acSub");
  assert.match(await pg.innerText("#acSub"), /Lifetime member: full companion access with no recurring billing/i);
  await pg.click("#acClose");

  // Legal pages check
  const termsRes = await pg.goto(`${BASE}/terms`);
  assert.equal(termsRes.status(), 200);
  assert.equal(await pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0);
  const privRes = await pg.goto(`${BASE}/privacy`);
  assert.equal(privRes.status(), 200);
  assert.equal(await pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0);

  assert.deepEqual(errs, [], "0 unexpected console or page errors at 390px");
  await cx.close();

  // --- 2. 1440x900 desktop visual capture (signed-in Lifetime member) --------
  const cxDesk = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const pgDesk = await cxDesk.newPage();
  await pgDesk.goto(BASE);
  await pgDesk.waitForSelector("#authSwap");
  await pgDesk.click("#authSwap");
  await pgDesk.fill("#aEmail", EMAIL);
  await pgDesk.fill("#aPass", "longenough12");
  await pgDesk.click("#authGo");
  await pgDesk.waitForSelector("#view-blueprint.is-active #bp-chapter-content h2");
  await pgDesk.waitForTimeout(300);
  await pgDesk.screenshot({ path: `${SHOT_DIR}/cbd_06_desktop_blueprint.png` });
  await pgDesk.click('[data-view="guide"]');
  await pgDesk.waitForSelector(".spread-cell");
  await pgDesk.waitForTimeout(200);
  await pgDesk.screenshot({ path: `${SHOT_DIR}/cbd_07_desktop_spread.png` });
  await pgDesk.click('[data-view="ask"]');
  await pgDesk.waitForSelector(".tile");
  await pgDesk.waitForTimeout(200);
  await pgDesk.screenshot({ path: `${SHOT_DIR}/cbd_08_desktop_ask.png` });
  await cxDesk.close();

  // --- 3. 320x568 small-phone overflow & touch-target check -------------------
  const cxSmall = await browser.newContext({ viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const pgSmall = await cxSmall.newPage();
  await pgSmall.goto(BASE);
  await pgSmall.waitForSelector("#authForm", { state: "visible" });
  await pgSmall.click("#authSwap");
  await pgSmall.fill("#aEmail", EMAIL);
  await pgSmall.fill("#aPass", "longenough12");
  await pgSmall.click("#authGo");
  await pgSmall.waitForSelector("#view-blueprint.is-active #bp-chapter-content h2");
  await pgSmall.waitForTimeout(300);
  const over320 = await pgSmall.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const small320 = await pgSmall.evaluate(() =>
    [...document.querySelectorAll("#app button, #app a")]
      .filter((e) => e.offsetParent && e.getBoundingClientRect().height < 40)
      .map((e) => `${e.tagName}.${e.className}:${Math.round(e.getBoundingClientRect().height)}`)
  );
  assert.equal(over320, 0, "0 horizontal overflow at 320px");
  assert.deepEqual(small320, [], "0 touch targets < 40px inside #app at 320px");
  await cxSmall.close();

  console.log("ALL E2E CHECKS PASSED:", { email: EMAIL, uid, over390, over320, openRouterRequests: orReqs.length });
} finally {
  await browser.close();
}
