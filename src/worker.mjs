// Card Blueprint Daily: API Worker.
// Accounts (email + password), per-user storage in D1 (people, messages, journal),
// lifetime & Stripe subscriptions, and a 4-system companion chat endpoint that
// computes deterministic Card Blueprints + 4-system context on the server and streams
// answers via OpenRouter (deepseek/deepseek-v4.1-flash-1017).

import { CardBlueprints as CB } from "../vendor/engine.mjs";
import { makeBrain } from "../shared/brain.mjs";
import * as Quad from "../shared/quad/index.mjs";

const SESSION_DAYS = 30;
const COOKIE = "cb_session";
const PBKDF2_ITERATIONS = 100000; // the Workers runtime maximum
const MAX_PEOPLE = 24;
const MAX_JOURNAL = 200;
const MAX_TOOL_ROUNDS = 4;
const DEFAULT_OPENROUTER_MODEL = "deepseek/deepseek-v4.1-flash-1017";
const VALID_ROLES = new Set(["partner", "child", "family", "work"]);
const VALID_VOICES = new Set(["grounded", "anxiety"]);

// --- small helpers -------------------------------------------------------------

const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
const unhex = (s) => new Uint8Array(s.match(/.{2}/g).map((h) => parseInt(h, 16)));
const randomHex = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
const nowIso = () => new Date().toISOString();
const nowSec = () => Math.floor(Date.now() / 1000);
const isDate = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + "T00:00:00Z")) && new Date(s + "T00:00:00Z").toISOString().slice(0, 10) === s;
const isTime = (s) => typeof s === "string" && (s === "" || /^([01]\d|2[0-3]):[0-5]\d$/.test(s));

class HttpError extends Error {
  constructor(status, message, code) { super(message); this.status = status; this.code = code; }
}

function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers } });
}

async function readJson(request) {
  if (!(request.headers.get("content-type") || "").includes("application/json")) throw new HttpError(415, "Send JSON.");
  const text = await request.text();
  if (text.length > 24000) throw new HttpError(413, "That request is too large.");
  try { const v = JSON.parse(text); if (v && typeof v === "object") return v; } catch {}
  throw new HttpError(400, "That request wasn't valid JSON.");
}

async function sha256(text) { return hex(await crypto.subtle.digest("SHA-256", enc.encode(text))); }

async function hashPassword(password, saltHex) {
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: unhex(saltHex), iterations: PBKDF2_ITERATIONS }, key, 256);
  return hex(bits);
}

function sameString(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** The user's local calendar date, accepted only within a day of the server's UTC date. */
function clientDay(value) {
  const utc = nowIso().slice(0, 10);
  if (!isDate(value)) return utc;
  const off = Math.abs(Date.parse(value + "T00:00:00Z") - Date.parse(utc + "T00:00:00Z"));
  return off <= 86400000 ? value : utc;
}

function ageOn(birthdate, day) {
  const [by, bm, bd] = birthdate.split("-").map(Number), [y, m, d] = day.split("-").map(Number);
  return y - by - (m < bm || (m === bm && d < bd) ? 1 : 0);
}

/** Throws a friendly error when the engine has no cards for a birthday. */
function checkBirthdate(birthdate, label) {
  if (!isDate(birthdate) || birthdate < "1900-01-01" || birthdate > nowIso().slice(0, 10)) throw new HttpError(400, `${label} needs a real date.`);
  if (birthdate.slice(5) === "12-31") throw new HttpError(400, "December 31 is the Joker. The Card Blueprints engine has no cards for that birthday yet.", "joker");
  try { CB.buildCardApp(birthdate, nowIso().slice(0, 10)); } catch (e) { throw new HttpError(400, `The engine couldn't read that birthday: ${e.message}`); }
}

function inferRole(roleInput, relation) {
  const r = String(roleInput || "").trim().toLowerCase();
  if (VALID_ROLES.has(r)) return r;
  const rel = String(relation || "").toLowerCase();
  if (/\b(son|daughter|child|kid|baby|toddler|teen|boy|girl)\b/.test(rel)) return "child";
  if (/\b(work|business|co-?founder|boss|colleague|client|team|manager)\b/.test(rel)) return "work";
  if (/\b(mom|dad|mother|father|parent|sister|brother|sibling|aunt|uncle|grand|family)\b/.test(rel)) return "family";
  return "partner";
}

// --- throttling ----------------------------------------------------------------

async function throttle(env, key, limit, windowSec) {
  const window = Math.floor(nowSec() / windowSec) * windowSec;
  const row = await env.DB.prepare("INSERT INTO auth_attempts (key, window, count) VALUES (?, ?, 1) ON CONFLICT(key, window) DO UPDATE SET count = count + 1 RETURNING count").bind(key, window).first();
  if (row && row.count > limit) throw new HttpError(429, "Too many attempts. Wait a few minutes and try again.");
}

// --- sessions ------------------------------------------------------------------

function cookieHeader(token, maxAge, request) {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

async function startSession(env, userId, request) {
  const token = randomHex(32);
  await env.DB.prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)").bind(await sha256(token), userId, nowSec() + SESSION_DAYS * 86400).run();
  return cookieHeader(token, SESSION_DAYS * 86400, request);
}

function sessionToken(request) {
  const m = (request.headers.get("cookie") || "").match(new RegExp("(?:^|;\\s*)" + COOKIE + "=([a-f0-9]{64})"));
  return m ? m[1] : null;
}

async function currentUser(env, request) {
  const token = sessionToken(request);
  if (!token) return null;
  return env.DB.prepare(
    "SELECT u.id, u.email, u.name, u.birthdate, u.birth_time, u.birth_city, u.voice_pref, u.sub_status, u.sub_period_end, u.subscription_id, u.free_used FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?"
  ).bind(await sha256(token), nowSec()).first();
}

async function requireUser(env, request) {
  const user = await currentUser(env, request);
  if (!user) throw new HttpError(401, "Please sign in.");
  return user;
}

// --- subscription ----------------------------------------------------------------

const paywallOn = (env) => env.REQUIRE_SUBSCRIPTION !== "false";
const isLifetime = (u) => u && u.sub_status === "lifetime";
const isSubscribed = (env, u) => !paywallOn(env) || u.sub_status === "active" || u.sub_status === "trialing" || isLifetime(u);
const freeLimit = (env) => Math.max(0, Number(env.FREE_QUESTIONS ?? 2));
const freeLeft = (env, u) => (isSubscribed(env, u) ? 0 : Math.max(0, freeLimit(env) - Number(u.free_used || 0)));

function billing(env, u) {
  const link = env.STRIPE_PAYMENT_LINK || "";
  return {
    required: paywallOn(env),
    price: env.PRICE_LABEL || "$20 a month",
    dailyLimit: Number(env.DAILY_MESSAGE_LIMIT || 40),
    freeLimit: freeLimit(env),
    freeRemaining: freeLeft(env, u),
    payUrl: link ? `${link}${link.includes("?") ? "&" : "?"}client_reference_id=${u.id}&prefilled_email=${encodeURIComponent(u.email)}` : "",
    portalUrl: env.STRIPE_PORTAL_URL ? `${env.STRIPE_PORTAL_URL}${env.STRIPE_PORTAL_URL.includes("?") ? "&" : "?"}prefilled_email=${encodeURIComponent(u.email)}` : "",
  };
}

const publicUser = (env, u) => ({
  name: u.name,
  email: u.email,
  birthdate: u.birthdate,
  birthTime: u.birth_time || "",
  birthCity: u.birth_city || "",
  voice: u.voice_pref === "anxiety" ? "anxiety" : "grounded",
  subscribed: isSubscribed(env, u),
  lifetime: isLifetime(u),
  status: u.sub_status || "none",
  canCancelDirectly: Boolean(
    u.subscription_id &&
    (u.sub_status === "active" || u.sub_status === "trialing" || u.sub_status === "past_due")
  ),
  renews: u.sub_period_end || null,
  billing: billing(env, u),
});

/** Verifies Stripe's signature: HMAC-SHA256 of "<timestamp>.<raw body>" with the endpoint secret. */
async function verifyStripe(env, request, raw) {
  const header = request.headers.get("stripe-signature") || "";
  const t = (header.match(/(?:^|,)t=(\d+)/) || [])[1];
  const sigs = [...header.matchAll(/(?:^|,)v1=([a-f0-9]{64})/g)].map((m) => m[1]);
  if (!env.STRIPE_WEBHOOK_SECRET || !t || !sigs.length) return false;
  if (Math.abs(nowSec() - Number(t)) > 300) return false;
  const key = await crypto.subtle.importKey("raw", enc.encode(env.STRIPE_WEBHOOK_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const expected = hex(await crypto.subtle.sign("HMAC", key, enc.encode(`${t}.${raw}`)));
  return sigs.some((sig) => sameString(sig, expected));
}

async function stripeWebhook(env, request) {
  const raw = await request.text();
  if (!(await verifyStripe(env, request, raw))) return json({ error: "bad signature" }, 400);
  let event; try { event = JSON.parse(raw); } catch { return json({ error: "bad json" }, 400); }
  const o = (event.data && event.data.object) || {};

  if (event.type === "checkout.session.completed" && o.mode === "subscription") {
    const paid = o.payment_status === "paid" || o.payment_status === "no_payment_required";
    const email = String((o.customer_details && o.customer_details.email) || o.customer_email || "").toLowerCase();
    const ref = /^[a-f0-9]{32}$/.test(String(o.client_reference_id || "")) ? o.client_reference_id : null;
    const user = (ref && (await env.DB.prepare("SELECT id, sub_status FROM users WHERE id = ?").bind(ref).first())) || (email && (await env.DB.prepare("SELECT id, sub_status FROM users WHERE email = ?").bind(email).first()));
    if (!user) { console.error("stripe checkout with no matching account", o.id); return json({ received: true, matched: false }); }
    // Never overwrite a granted lifetime pass with a webhook status.
    if (user.sub_status !== "lifetime") {
      await env.DB.prepare("UPDATE users SET stripe_customer_id = ?, subscription_id = ?, sub_status = CASE WHEN ? THEN 'active' ELSE sub_status END WHERE id = ?").bind(o.customer || null, o.subscription || null, paid ? 1 : 0, user.id).run();
    }
  } else if (event.type === "customer.subscription.updated" || event.type === "customer.subscription.deleted" || event.type === "customer.subscription.created") {
    const status = event.type === "customer.subscription.deleted" ? "canceled" : String(o.status || "none");
    const end = o.current_period_end || (o.items && o.items.data && o.items.data[0] && o.items.data[0].current_period_end) || null;
    await env.DB.prepare("UPDATE users SET sub_status = ?, sub_period_end = ?, subscription_id = ? WHERE stripe_customer_id = ? AND sub_status != 'lifetime' AND (subscription_id IS NULL OR subscription_id = ? OR ? IN ('active', 'trialing'))").bind(status, end, o.id, o.customer || "", o.id, status).run();
  }
  return json({ received: true });
}

/** Stops billing before an account is deleted or when the user cancels in-app. Returns false when it could not be confirmed. */
async function cancelSubscription(env, subscriptionId) {
  if (!env.STRIPE_SECRET_KEY) return false;
  const res = await fetch(`${env.STRIPE_API_BASE || "https://api.stripe.com"}/v1/subscriptions/${encodeURIComponent(subscriptionId)}`, { method: "DELETE", headers: { authorization: `Bearer ${env.STRIPE_SECRET_KEY}` } });
  if (!res.ok) console.error("stripe cancel failed", res.status, (await res.text().catch(() => "")).slice(0, 200));
  return res.ok || res.status === 404;
}

async function cancelMySubscription(env, user) {
  if (isLifetime(user)) throw new HttpError(400, "Lifetime memberships have no recurring billing to cancel.");
  if (!user.subscription_id || !["active", "trialing", "past_due"].includes(user.sub_status)) {
    throw new HttpError(400, "There is no active Stripe subscription to cancel on this account.");
  }
  const ok = await cancelSubscription(env, user.subscription_id);
  if (!ok) {
    throw new HttpError(409, "We couldn't reach Stripe directly right now. Use Manage subscription or reply to your Stripe receipt to cancel.");
  }
  await env.DB.prepare("UPDATE users SET sub_status = 'canceled' WHERE id = ?").bind(user.id).run();
  return json({ ok: true, user: publicUser(env, { ...user, sub_status: "canceled" }) });
}

// --- accounts & profile --------------------------------------------------------

async function signup(env, request) {
  const ip = request.headers.get("cf-connecting-ip") || "local";
  await throttle(env, "signup-ip:" + ip, 10, 3600);
  const b = await readJson(request);
  const email = String(b.email || "").trim().toLowerCase();
  const name = String(b.name || "").trim().slice(0, 40);
  const password = String(b.password || "");
  const birthdate = String(b.birthdate || "");
  const birthTime = String(b.birthTime || "").trim();
  const birthCity = String(b.birthCity || "").trim().slice(0, 80);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) throw new HttpError(400, "Enter a valid email address.");
  if (!name) throw new HttpError(400, "Enter your first name.");
  if (password.length < 10 || password.length > 200) throw new HttpError(400, "Use a password of at least 10 characters.");
  if (!isTime(birthTime)) throw new HttpError(400, "Enter birth time as HH:MM (24-hour) or leave blank.");
  checkBirthdate(birthdate, "Your birthday");
  if (ageOn(birthdate, nowIso().slice(0, 10)) < 18) throw new HttpError(400, "You need to be 18 or older to use this app.");

  const salt = randomHex(16), id = randomHex(16);
  const hash = await hashPassword(password, salt);
  try {
    await env.DB.prepare("INSERT INTO users (id, email, pass_hash, pass_salt, name, birthdate, birth_time, birth_city, voice_pref, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'grounded', ?)").bind(id, email, hash, salt, name, birthdate, birthTime, birthCity, nowIso()).run();
  } catch (e) {
    if (/UNIQUE/i.test(String(e && e.message))) throw new HttpError(409, "There's already an account with that email. Sign in instead.");
    throw e;
  }
  return json({ user: publicUser(env, { id, name, email, birthdate, birth_time: birthTime, birth_city: birthCity, voice_pref: "grounded", sub_status: "none", subscription_id: null, free_used: 0 }) }, 201, { "set-cookie": await startSession(env, id, request) });
}

async function login(env, request) {
  const ip = request.headers.get("cf-connecting-ip") || "local";
  const b = await readJson(request);
  const email = String(b.email || "").trim().toLowerCase();
  const password = String(b.password || "");
  await throttle(env, "login-ip:" + ip, 30, 900);
  await throttle(env, "login:" + email, 8, 900);
  const user = await env.DB.prepare("SELECT * FROM users WHERE email = ?").bind(email).first();
  const hash = await hashPassword(password, user ? user.pass_salt : "00000000000000000000000000000000");
  if (!user || !sameString(hash, user.pass_hash)) throw new HttpError(401, "That email and password don't match.");
  return json({ user: publicUser(env, user) }, 200, { "set-cookie": await startSession(env, user.id, request) });
}

async function logout(env, request) {
  const token = sessionToken(request);
  if (token) await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await sha256(token)).run();
  return json({ ok: true }, 200, { "set-cookie": cookieHeader("", 0, request) });
}

async function updateProfile(env, request, user) {
  const b = await readJson(request);
  const name = b.name !== undefined ? String(b.name || "").trim().slice(0, 40) : user.name;
  const birthTime = b.birthTime !== undefined ? String(b.birthTime || "").trim() : (user.birth_time || "");
  const birthCity = b.birthCity !== undefined ? String(b.birthCity || "").trim().slice(0, 80) : (user.birth_city || "");
  const voice = b.voice !== undefined ? String(b.voice || "").trim().toLowerCase() : (user.voice_pref || "grounded");
  if (!name) throw new HttpError(400, "Enter your first name.");
  if (!isTime(birthTime)) throw new HttpError(400, "Birth time must be HH:MM (24-hour) or empty.");
  if (!VALID_VOICES.has(voice)) throw new HttpError(400, "Voice must be grounded or anxiety.");
  await env.DB.prepare("UPDATE users SET name = ?, birth_time = ?, birth_city = ?, voice_pref = ? WHERE id = ?").bind(name, birthTime, birthCity, voice, user.id).run();
  return json({ user: publicUser(env, { ...user, name, birth_time: birthTime, birth_city: birthCity, voice_pref: voice }) });
}

async function deleteAccount(env, request, user) {
  const b = await readJson(request);
  const row = await env.DB.prepare("SELECT pass_hash, pass_salt FROM users WHERE id = ?").bind(user.id).first();
  if (!row || !sameString(await hashPassword(String(b.password || ""), row.pass_salt), row.pass_hash)) throw new HttpError(401, "That password isn't right.");
  if (user.subscription_id && (user.sub_status === "active" || user.sub_status === "trialing" || user.sub_status === "past_due")) {
    if (!(await cancelSubscription(env, user.subscription_id))) throw new HttpError(409, "You still have an active subscription. Cancel it first under Manage subscription, then delete your account.");
  }
  await env.DB.batch(
    ["messages", "people", "journal_entries", "usage", "sessions"]
      .map((t) => env.DB.prepare(`DELETE FROM ${t} WHERE user_id = ?`).bind(user.id))
      .concat(env.DB.prepare("DELETE FROM users WHERE id = ?").bind(user.id))
  );
  return json({ ok: true }, 200, { "set-cookie": cookieHeader("", 0, request) });
}

// --- people / family -----------------------------------------------------------

const listPeople = async (env, userId) => (await env.DB.prepare("SELECT id, name, birthdate, relation, role FROM people WHERE user_id = ? ORDER BY created_at, id").bind(userId).all()).results;

async function addPerson(env, request, user) {
  const b = await readJson(request);
  const name = String(b.name || "").trim().slice(0, 40);
  const relation = String(b.relation || "").trim().slice(0, 40);
  const role = inferRole(b.role, relation);
  const birthdate = String(b.birthdate || "");
  if (!name) throw new HttpError(400, "Enter a name.");
  checkBirthdate(birthdate, "Their birthday");
  const count = await env.DB.prepare("SELECT COUNT(*) AS n FROM people WHERE user_id = ?").bind(user.id).first();
  if (count.n >= MAX_PEOPLE) throw new HttpError(400, `The list holds ${MAX_PEOPLE} people. Remove someone first.`);
  await env.DB.prepare("INSERT INTO people (id, user_id, name, birthdate, relation, role, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(randomHex(8), user.id, name, birthdate, relation, role, nowIso()).run();
  return json({ people: await listPeople(env, user.id) }, 201);
}

// --- discovery journal ---------------------------------------------------------

const listJournal = async (env, userId) => (
  await env.DB.prepare("SELECT id, entry_date, card_code, period_label, prompt, body, created_at FROM journal_entries WHERE user_id = ? ORDER BY entry_date DESC, created_at DESC LIMIT 80").bind(userId).all()
).results;

async function addJournalEntry(env, request, user) {
  if (!isSubscribed(env, user)) throw new HttpError(402, "Saving journal notes is part of the full companion membership.", "subscribe");
  const b = await readJson(request);
  const body = String(b.body || "").trim();
  if (!body) throw new HttpError(400, "Write a note first.");
  if (body.length > 4000) throw new HttpError(400, "Keep each journal note under 4,000 characters.");
  const entryDate = isDate(b.entryDate) ? b.entryDate : nowIso().slice(0, 10);
  const cardCode = String(b.cardCode || "").trim().slice(0, 16);
  const periodLabel = String(b.periodLabel || "").trim().slice(0, 60);
  const prompt = String(b.prompt || "").trim().slice(0, 240);
  const count = await env.DB.prepare("SELECT COUNT(*) AS n FROM journal_entries WHERE user_id = ?").bind(user.id).first();
  if (count && count.n >= MAX_JOURNAL) throw new HttpError(400, `Your journal holds ${MAX_JOURNAL} notes. Delete an older note first.`);
  await env.DB.prepare(
    "INSERT INTO journal_entries (id, user_id, entry_date, card_code, period_label, prompt, body, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
  ).bind(randomHex(8), user.id, entryDate, cardCode, periodLabel, prompt, body, nowIso()).run();
  return json({ entries: await listJournal(env, user.id) }, 201);
}

// --- calendar .ics export ------------------------------------------------------

function escapeIcs(s) {
  return String(s || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

function buildIcs(user, dateIso, intent) {
  const quad = Quad.computeQuadProfile({
    birthdate: user.birthdate,
    targetDate: dateIso,
    fullName: user.name,
    birthTime: user.birth_time || "",
    city: user.birth_city || "",
    intent: intent || "general",
  });
  const c = quad.layers.cardology;
  const conf = quad.confluence;
  const ymd = dateIso.replace(/-/g, "");
  const nextDate = new Date(Date.parse(dateIso + "T00:00:00Z") + 86400000).toISOString().slice(0, 10).replace(/-/g, "");
  const dtStamp = nowIso().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const summary = `Card Blueprint: ${c.today.birth.code} (${c.currentPeriod.planet} period) - ${conf.score}/100`;
  const description = [
    `Daily Card: ${c.today.birth.code} ${c.today.birth.name}`,
    `52-Day Period: ${c.currentPeriod.planet} (${c.currentPeriod.birth.code} ${c.currentPeriod.birth.name})`,
    `4-System Alignment: ${conf.score}/100 (${conf.verdict})`,
    conf.grounded && conf.grounded.headline ? conf.grounded.headline : "",
    conf.grounded && conf.grounded.body ? conf.grounded.body : "",
  ].filter(Boolean).join("\n");

  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Card Blueprints//Companion//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:cb-${user.id}-${ymd}@app.cardblueprints.com`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART;VALUE=DATE:${ymd}`,
    `DTEND;VALUE=DATE:${nextDate}`,
    `SUMMARY:${escapeIcs(summary)}`,
    `DESCRIPTION:${escapeIcs(description)}`,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");

  return new Response(ics, {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": `attachment; filename="card-blueprint-${dateIso}.ics"`,
      "cache-control": "no-store",
    },
  });
}

// --- chat (OpenRouter: deepseek/deepseek-v4.1-flash-1017) ----------------------

const sse = (event, data) => enc.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

/** One streamed call to OpenRouter Chat Completions API (OpenAI-compatible SSE + tool_calls). */
async function callOpenRouter(env, body, onText) {
  const baseUrl = (env.OPENROUTER_BASE_URL || "https://openrouter.ai/api/v1").replace(/\/+$/, "");
  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
      "http-referer": "https://app.cardblueprints.com",
      "x-title": "Card Blueprints",
    },
    body: JSON.stringify({ ...body, stream: true }),
  });
  if (!res.ok || !res.body) {
    const detail = (await res.text().catch(() => "")).slice(0, 300);
    console.error("openrouter error", res.status, detail);
    throw new HttpError(
      res.status === 429 || res.status === 529 ? 503 : 502,
      res.status === 429 || res.status === 529
        ? "The companion is busy right now. Try again in a minute."
        : "The companion couldn't answer just now. Try again."
    );
  }

  let text = "";
  let finishReason = null;
  const toolCallsByIndex = [];
  let buffer = "";
  const reader = res.body.getReader(), dec = new TextDecoder();

  const handleLine = (rawLine) => {
    const line = rawLine.trim();
    if (!line || line.startsWith(":") || !line.startsWith("data:")) return;
    const payload = line.slice(5).trim();
    if (!payload || payload === "[DONE]") return;
    let ev;
    try { ev = JSON.parse(payload); } catch { return; }
    if (ev.error) {
      console.error("openrouter stream error", JSON.stringify(ev.error).slice(0, 300));
      throw new HttpError(502, "The companion couldn't finish that answer. Try again.");
    }
    const choice = ev.choices && ev.choices[0];
    if (!choice) return;
    if (choice.finish_reason) finishReason = choice.finish_reason;
    const delta = choice.delta || {};
    if (typeof delta.content === "string" && delta.content) {
      text += delta.content;
      onText(delta.content);
    }
    if (Array.isArray(delta.tool_calls)) {
      for (const tc of delta.tool_calls) {
        const idx = typeof tc.index === "number" ? tc.index : 0;
        if (!toolCallsByIndex[idx]) {
          toolCallsByIndex[idx] = { id: "", type: "function", function: { name: "", arguments: "" } };
        }
        const slot = toolCallsByIndex[idx];
        if (tc.id) slot.id = tc.id;
        if (tc.function && tc.function.name) slot.function.name += tc.function.name;
        if (tc.function && tc.function.arguments) slot.function.arguments += tc.function.arguments;
      }
    }
  };

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += dec.decode(value, { stream: true });
    let nl;
    while ((nl = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, nl);
      buffer = buffer.slice(nl + 1);
      handleLine(line);
    }
  }
  if (buffer.trim()) handleLine(buffer);

  const toolCalls = toolCallsByIndex
    .filter((tc) => tc && tc.function && tc.function.name)
    .map((tc, i) => ({
      id: tc.id || `call_${i}`,
      type: "function",
      function: { name: tc.function.name, arguments: tc.function.arguments || "{}" },
    }));

  return { text, toolCalls, finishReason };
}

async function chat(env, request, user, ctx) {
  if (!env.OPENROUTER_API_KEY) throw new HttpError(503, "The OpenRouter API key isn't set up on the server yet.");
  const b = await readJson(request);
  const message = String(b.message || "").trim();
  if (!message) throw new HttpError(400, "Type a question first.");
  if (message.length > 2000) throw new HttpError(400, "Keep questions under 2,000 characters.");
  const day = clientDay(b.today);
  const voice = VALID_VOICES.has(b.voice) ? b.voice : (user.voice_pref === "anxiety" ? "anxiety" : "grounded");

  const subscribed = isSubscribed(env, user);
  const freeLim = freeLimit(env);
  let freeRemainingAfter = 0;
  if (!subscribed) {
    if (freeLim <= 0) throw new HttpError(402, "Asking questions is part of the subscription.", "subscribe");
    const claim = await env.DB.prepare("UPDATE users SET free_used = free_used + 1 WHERE id = ? AND free_used < ? RETURNING free_used").bind(user.id, freeLim).first();
    if (!claim) throw new HttpError(402, `You've used your ${freeLim === 1 ? "free question" : freeLim + " free questions"}. Subscribe to keep asking.`, "subscribe");
    freeRemainingAfter = Math.max(0, freeLim - claim.free_used);
  }

  const limit = Number(env.DAILY_MESSAGE_LIMIT || 40);
  const used = await env.DB.prepare("INSERT INTO usage (user_id, day, count) VALUES (?, ?, 1) ON CONFLICT(user_id, day) DO UPDATE SET count = count + 1 RETURNING count").bind(user.id, day).first();
  if (used.count > limit) throw new HttpError(429, `You've asked ${limit} questions today, which is the daily limit. Your cards will be here tomorrow.`);

  // Everything the assistant knows is computed deterministically here on the server.
  const brain = makeBrain(CB, user.birthdate, user.name, {
    quad: Quad,
    birthTime: user.birth_time || "",
    birthCity: user.birth_city || "",
    voice,
  });
  const state = brain.build(day);
  const ppl = await brain.people(state.app, await listPeople(env, user.id), day);
  const tools = brain.tools(ppl);

  const prior = (await env.DB.prepare("SELECT role, content FROM (SELECT id, role, content FROM messages WHERE user_id = ? AND day = ? ORDER BY id DESC LIMIT 16) ORDER BY id").bind(user.id, day).all()).results;
  const historyMsgs = [];
  for (const m of [...prior, { role: "user", content: message }]) {
    const last = historyMsgs[historyMsgs.length - 1];
    if (last && last.role === m.role) last.content += "\n\n" + m.content; else historyMsgs.push({ role: m.role, content: m.content });
  }
  while (historyMsgs.length && historyMsgs[0].role !== "user") historyMsgs.shift();
  const userRow = await env.DB.prepare("INSERT INTO messages (user_id, day, role, content, created_at) VALUES (?, ?, 'user', ?, ?) RETURNING id").bind(user.id, day, message, nowIso()).first();

  const messages = [{ role: "system", content: brain.systemText(state, ppl) }, ...historyMsgs];
  const openAiTools = tools.map((t) => ({
    type: "function",
    function: { name: t.name, description: t.description, parameters: t.inputSchema },
  }));
  const model = env.OPENROUTER_MODEL || DEFAULT_OPENROUTER_MODEL;

  const { readable, writable } = new TransformStream();
  const writer = writable.getWriter();
  const send = (event, data) => writer.write(sse(event, data)).catch(() => {});

  const work = (async () => {
    let full = "";
    try {
      for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
        const turn = await callOpenRouter(
          env,
          { model, max_tokens: 2048, reasoning: { enabled: false }, messages, tools: openAiTools },
          (t) => { full += t; send("text", { delta: t }); }
        );
        const calls = turn.toolCalls || [];
        if (!calls.length || round === MAX_TOOL_ROUNDS) break;
        messages.push({ role: "assistant", content: turn.text || null, tool_calls: calls });
        for (const c of calls) {
          const tool = tools.find((t) => t.name === c.function.name);
          let toolOut;
          try {
            if (!tool) throw new Error("unknown tool: " + c.function.name);
            let parsedArgs = {};
            try { parsedArgs = c.function.arguments ? JSON.parse(c.function.arguments) : {}; } catch {}
            toolOut = JSON.stringify(tool.execute(parsedArgs)).slice(0, 12000);
          } catch (e) {
            toolOut = JSON.stringify({ error: String((e && e.message) || e).slice(0, 500) });
          }
          messages.push({ role: "tool", tool_call_id: c.id, content: toolOut });
        }
        if (full && !/\s$/.test(full)) { full += "\n\n"; send("text", { delta: "\n\n" }); }
      }
      if (!full.trim()) throw new HttpError(502, "The companion didn't return an answer. Try again.");
      await env.DB.prepare("INSERT INTO messages (user_id, day, role, content, created_at) VALUES (?, ?, 'assistant', ?, ?)").bind(user.id, day, full.trim(), nowIso()).run();
      send("done", { remaining: subscribed ? Math.max(0, limit - used.count) : freeRemainingAfter, freeRemaining: subscribed ? 0 : freeRemainingAfter, subscribed });
    } catch (e) {
      if (!(e instanceof HttpError)) console.error("chat failed", e);
      if (full.trim()) {
        await env.DB.prepare("INSERT INTO messages (user_id, day, role, content, created_at) VALUES (?, ?, 'assistant', ?, ?)").bind(user.id, day, full.trim(), nowIso()).run().catch(() => {});
      } else {
        const rollback = [
          env.DB.prepare("UPDATE usage SET count = CASE WHEN count > 0 THEN count - 1 ELSE 0 END WHERE user_id = ? AND day = ?").bind(user.id, day),
        ];
        if (userRow && userRow.id) rollback.push(env.DB.prepare("DELETE FROM messages WHERE id = ?").bind(userRow.id));
        if (!subscribed) rollback.push(env.DB.prepare("UPDATE users SET free_used = CASE WHEN free_used > 0 THEN free_used - 1 ELSE 0 END WHERE id = ?").bind(user.id));
        await env.DB.batch(rollback).catch(() => {});
      }
      send("error", { message: e instanceof HttpError ? e.message : "Something went wrong answering that. Try again." });
    } finally {
      writer.close().catch(() => {});
    }
  })();
  ctx.waitUntil(work);
  return new Response(readable, { headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" } });
}

// --- handoff from cardblueprints.com --------------------------------------------
const START_COOKIE = "cb_start";
const START_ORIGINS = new Set(["https://cardblueprints.com", "https://www.cardblueprints.com"]);

function validBirthday(bd) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(bd)) return false;
  const d = new Date(bd + "T00:00:00Z");
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== bd) return false;
  return bd >= "1900-01-01" && d.getTime() <= Date.now();
}

async function startHandoff(request, url) {
  const home = new Response(null, { status: 303, headers: { location: "/", "cache-control": "no-store" } });
  if (request.method !== "POST") return home;
  const origin = request.headers.get("origin");
  if (origin && origin !== url.origin && !START_ORIGINS.has(origin)) return home;
  let form;
  try { form = await request.formData(); } catch { return home; }
  const bd = String(form.get("bd") || "").trim();
  const q = String(form.get("q") || "").replace(/\s+/g, " ").trim().slice(0, 200);
  if (!validBirthday(bd)) return home;
  const secure = url.protocol === "https:" ? "; Secure" : "";
  const value = encodeURIComponent(bd + "|" + q);
  home.headers.append("set-cookie", `${START_COOKIE}=${value}; Path=/; SameSite=Lax; Max-Age=600${secure}`);
  return home;
}

// --- router --------------------------------------------------------------------

async function api(request, env, ctx, url) {
  const path = url.pathname, method = request.method;
  if (path === "/api/stripe/webhook" && method === "POST") return stripeWebhook(env, request);
  if (method !== "GET") {
    const origin = request.headers.get("origin");
    if (origin && origin !== url.origin) throw new HttpError(403, "Cross-site requests aren't allowed.");
  }

  if (path === "/api/signup" && method === "POST") return signup(env, request);
  if (path === "/api/login" && method === "POST") return login(env, request);
  if (path === "/api/logout" && method === "POST") return logout(env, request);
  if (path === "/api/me" && method === "GET") {
    const u = await currentUser(env, request);
    return json({ user: u ? publicUser(env, u) : null });
  }

  const user = await requireUser(env, request);
  if (path === "/api/profile" && method === "PATCH") return updateProfile(env, request, user);
  if (path === "/api/account" && method === "DELETE") return deleteAccount(env, request, user);
  if (path === "/api/subscription/cancel" && method === "POST") return cancelMySubscription(env, user);

  if (path === "/api/people" && method === "GET") return json({ people: await listPeople(env, user.id) });
  if (path === "/api/people" && method === "POST") return addPerson(env, request, user);
  const pm = path.match(/^\/api\/people\/([a-f0-9]{16})$/);
  if (pm && method === "DELETE") {
    await env.DB.prepare("DELETE FROM people WHERE id = ? AND user_id = ?").bind(pm[1], user.id).run();
    return json({ people: await listPeople(env, user.id) });
  }

  if (path === "/api/journal" && method === "GET") {
    return json({ entries: isSubscribed(env, user) ? await listJournal(env, user.id) : [] });
  }
  if (path === "/api/journal" && method === "POST") return addJournalEntry(env, request, user);
  const jm = path.match(/^\/api\/journal\/([a-f0-9]{16})$/);
  if (jm && method === "DELETE") {
    await env.DB.prepare("DELETE FROM journal_entries WHERE id = ? AND user_id = ?").bind(jm[1], user.id).run();
    return json({ entries: await listJournal(env, user.id) });
  }

  if (path === "/api/ics" && method === "GET") {
    const dateParam = url.searchParams.get("date") || nowIso().slice(0, 10);
    if (!isDate(dateParam)) throw new HttpError(400, "Pass date=YYYY-MM-DD.");
    return buildIcs(user, dateParam, url.searchParams.get("intent") || "general");
  }

  if (path === "/api/messages" && method === "GET") {
    const rows = (await env.DB.prepare("SELECT role, content, day FROM (SELECT id, role, content, day FROM messages WHERE user_id = ? ORDER BY id DESC LIMIT 60) ORDER BY id").bind(user.id).all()).results;
    return json({ messages: rows });
  }
  if (path === "/api/messages" && method === "DELETE") {
    await env.DB.prepare("DELETE FROM messages WHERE user_id = ?").bind(user.id).run();
    return json({ ok: true });
  }
  if (path === "/api/chat" && method === "POST") return chat(env, request, user, ctx);
  throw new HttpError(404, "Not found.");
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === "/start") return startHandoff(request, url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request);
    try {
      return await api(request, env, ctx, url);
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message, code: e.code }, e.status);
      console.error("unhandled", e);
      return json({ error: "Something went wrong on the server." }, 500);
    }
  },

  // Daily cleanup of expired sessions and old throttle rows.
  async scheduled(_event, env) {
    await env.DB.batch([
      env.DB.prepare("DELETE FROM sessions WHERE expires_at < ?").bind(nowSec()),
      env.DB.prepare("DELETE FROM auth_attempts WHERE window < ?").bind(nowSec() - 2 * 3600),
      env.DB.prepare("DELETE FROM usage WHERE day < ?").bind(new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10)),
    ]);
  },
};
