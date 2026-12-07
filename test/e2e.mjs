// Full end-to-end browser verification for Card Blueprint Daily (2 free questions + paywall + Stripe + Terms/Privacy).
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";

const require = createRequire("/Users/rice/lemo-opuscar/package.json");
const { chromium } = require("playwright-core");

const BASE = process.env.BASE_URL || "http://127.0.0.1:8787";
const CHROME = process.env.CHROME_BIN || "/Users/rice/Library/Caches/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-mac-arm64/chrome-headless-shell";
const SHOT_DIR = process.env.SHOT_DIR || "/tmp";
const EMAIL = `e2e_${Date.now()}@example.com`;

const browser = await chromium.launch({ executablePath: CHROME, args: ["--no-sandbox", "--no-proxy-server"] });

try {
  // --- 1. 390x780 full user journey -------------------------------------------
  const cx = await browser.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const pg = await cx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push("pageerror: " + e.message));
  pg.on("console", (m) => {
    if (m.type() === "error" && !/status of (400|401|402|503)/.test(m.text())) errs.push("console: " + m.text());
  });

  await pg.goto(BASE);
  await pg.waitForSelector("#authForm", { state: "visible" });
  const authPriceText = await pg.innerText("#authPrice");
  assert.match(authPriceText, /2 sample questions/i, "auth screen mentions 2 sample questions");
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
  await pg.waitForSelector(".tile");
  await pg.waitForTimeout(400);

  const over390 = await pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const small390 = await pg.evaluate(() =>
    [...document.querySelectorAll("#app button, #app a")]
      .filter((e) => e.offsetParent && e.getBoundingClientRect().height < 40)
      .map((e) => `${e.className}:${Math.round(e.getBoundingClientRect().height)}`)
  );
  assert.equal(over390, 0, "0 horizontal overflow at 390px");
  assert.deepEqual(small390, [], "0 touch targets < 40px inside #app at 390px");
  assert.match(await pg.innerText(".unlock.trial"), /2 free sample questions included/i);
  await pg.screenshot({ path: `${SHOT_DIR}/cbd_02_welcome_trial.png` });

  // Add person & verify Joker guard
  await pg.click("#peopleBtn");
  await pg.fill("#pName", "Mom");
  await pg.fill("#pDate", "1962-03-09");
  await pg.fill("#pRel", "mom");
  await pg.click("#sheet .addform button");
  await pg.waitForSelector(".person");
  await pg.fill("#pName", "Jo");
  await pg.fill("#pDate", "1990-12-31");
  await pg.click("#sheet .addform button");
  await pg.waitForTimeout(300);
  assert.match(await pg.innerText("#pMsg"), /Joker/i);
  await pg.click("#sheet .row button"); // Close People sheet
  await pg.waitForTimeout(200);

  // Free Question #1 (unsubscribed!)
  await pg.tap(".idea >> nth=0");
  await pg.waitForFunction(() => {
    const bots = document.querySelectorAll(".bot .bubble");
    return bots.length === 1 && !bots[0].querySelector(".thinking") && bots[0].innerText.trim().length > 0;
  });
  assert.match(await pg.getAttribute("#input", "placeholder"), /1 free left/i);

  // Upstream 529 failure does NOT steal the 2nd free question
  await pg.fill("#input", "FAIL please");
  await pg.tap("#send");
  await pg.waitForFunction(() => document.querySelectorAll(".bot .bubble .err").length === 1);
  const meAfterFail = await pg.evaluate(() => fetch("/api/me").then((r) => r.json()));
  assert.equal(meAfterFail.user.billing.freeRemaining, 1, "failed upstream answer refunded the free question credit");

  // Free Question #2 (with tool_use round-trip!)
  await pg.fill("#input", "What is my card on December 25?");
  await pg.tap("#send");
  await pg.waitForFunction(() => {
    const bots = document.querySelectorAll(".bot .bubble");
    return bots.length >= 3 && /On Dec 25 your card is/i.test(bots[bots.length - 1].innerText);
  });
  await pg.waitForSelector(".unlock-end");
  assert.match(await pg.innerText(".unlock-end"), /Keep asking your cards/i);
  assert.match(await pg.getAttribute("#input", "placeholder"), /Subscribe/i);
  await pg.screenshot({ path: `${SHOT_DIR}/cbd_03_after_2_free.png` });

  // Anti-bypass check: clearing chat history does NOT reset free_used!
  await pg.tap("#accountBtn");
  await pg.waitForSelector("#acSub");
  assert.match(await pg.innerText("#acSub"), /2 of 2 free questions used/i);
  assert.equal(await pg.locator('#sheet a[href="/terms"]').count(), 1, "account sheet links to /terms");
  assert.equal(await pg.locator('#sheet a[href="/privacy"]').count(), 1, "account sheet links to /privacy");
  await pg.tap("#acClear");
  await pg.tap("#acClear"); // double-tap confirm
  await pg.waitForFunction(() => document.getElementById("scrim").hidden);

  // Question #3 after clearing history MUST open the Stripe paywall
  await pg.tap(".idea >> nth=0");
  await pg.waitForSelector("#pwGo", { state: "visible" });
  assert.match(await pg.innerText("#sheet h2"), /Keep asking your cards/i);
  assert.match(await pg.innerText("#sheet .sub"), /used your 2 free questions/i);
  assert.match(await pg.getAttribute("#pwGo", "href"), /^https:\/\/buy\.stripe\.com\//);
  assert.equal(await pg.locator('#sheet .legal a[href="/terms"]').count(), 1);
  assert.equal(await pg.locator('#sheet .legal a[href="/privacy"]').count(), 1);
  await pg.screenshot({ path: `${SHOT_DIR}/cbd_04_paywall_after_trial.png` });

  // Simulate Stripe payment & webhook unlock
  const d1Raw = execFileSync("npx", ["wrangler", "d1", "execute", "cardblueprint-daily", "--local", "--json", "--command", `SELECT id FROM users WHERE email='${EMAIL}'`], { encoding: "utf8" });
  const uid = JSON.parse(d1Raw)[0].results[0].id;
  await pg.goto(`${BASE}/?paid=1`);
  await pg.waitForSelector(".tile");
  const whOut = execFileSync("node", ["test/stripe-event.mjs", "checkout.session.completed", uid, "whsec_test"], { encoding: "utf8" }).trim();
  assert.match(whOut, /^200 /);
  await pg.waitForFunction(() => document.querySelectorAll(".unlock").length === 0, null, { timeout: 6000 });

  // Question #3+ now succeeds as paid subscriber
  await pg.tap(".idea >> nth=0");
  await pg.waitForFunction(() => {
    const bots = document.querySelectorAll(".bot .bubble");
    return bots.length === 1 && !bots[0].querySelector(".thinking") && /Mock answer to:/i.test(bots[0].innerText);
  });
  await pg.tap("#accountBtn");
  await pg.waitForSelector("#acSub");
  assert.match(await pg.innerText("#acSub"), /^Active:/);
  assert.equal(await pg.locator("#acBill a").count(), 1, "Stripe portal button visible");

  // Legal pages check (/terms and /privacy)
  const termsRes = await pg.goto(`${BASE}/terms`);
  assert.equal(termsRes.status(), 200, "/terms returns 200");
  assert.match(await pg.innerText("h1"), /Terms of Service/);
  assert.equal(await pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0, "/terms has 0 h-overflow");
  await pg.screenshot({ path: `${SHOT_DIR}/cbd_05_terms.png` });

  const privRes = await pg.goto(`${BASE}/privacy`);
  assert.equal(privRes.status(), 200, "/privacy returns 200");
  assert.match(await pg.innerText("h1"), /Privacy Policy/);
  assert.equal(await pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0, "/privacy has 0 h-overflow");
  await pg.screenshot({ path: `${SHOT_DIR}/cbd_06_privacy.png` });

  await pg.tap(".back");
  await pg.waitForSelector(".tile");
  assert.deepEqual(errs, [], "0 unexpected console or page errors at 390px");
  await cx.close();

  // --- 2. 320x568 small-phone overflow & touch-target check -------------------
  const cxSmall = await browser.newContext({ viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const pgSmall = await cxSmall.newPage();
  await pgSmall.goto(BASE);
  await pgSmall.waitForSelector("#authForm", { state: "visible" });
  await pgSmall.tap("#authSwap");
  await pgSmall.fill("#aEmail", EMAIL);
  await pgSmall.fill("#aPass", "longenough12");
  await pgSmall.tap("#authGo");
  await pgSmall.waitForSelector(".tile");
  await pgSmall.waitForTimeout(300);
  const over320 = await pgSmall.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const small320 = await pgSmall.evaluate(() =>
    [...document.querySelectorAll("#app button, #app a")]
      .filter((e) => e.offsetParent && e.getBoundingClientRect().height < 40)
      .map((e) => `${e.className}:${Math.round(e.getBoundingClientRect().height)}`)
  );
  assert.equal(over320, 0, "0 horizontal overflow at 320px");
  assert.deepEqual(small320, [], "0 touch targets < 40px inside #app at 320px");
  await cxSmall.close();

  console.log("ALL E2E CHECKS PASSED:", { email: EMAIL, uid, over390, over320 });
} finally {
  await browser.close();
}
