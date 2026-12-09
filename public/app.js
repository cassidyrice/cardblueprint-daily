(function () {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };
  var CB = window.CardBlueprints;
  var Q = window.QuadCompanion;

  var me = null;
  var B = null;
  var brainState = null;
  var today = "";
  var busy = false;
  var ctrl = null;
  var history = [];
  var plist = [];
  var ppl = { people: [], alerts: [], errors: [] };

  var state = {
    view: "ask",
    bpTab: "personality",
    cycTab: "today",
    famTab: "household",
    askTab: "chat",
    selectedPeriodIdx: null,
    selectedSuit: null,
    selectedPlanetIdx: 0,
    selectedSpreadKind: "life",
    selectedSpreadCard: null,
    selectedPairId: null,
    selectedChildId: null,
    voice: "grounded",
    date: "",
    yearMonth: "",
    eraAge: null,
    intent: "general",
    scanIntent: "money",
    scanDays: 30,
    profile: null,
    monthly: null,
    era: null,
    scan: null,
    familyHub: null,
    spreadAtlas: null,
    journal: [],
  };

  // --- helpers ----------------------------------------------------------------

  function localTodayIso() {
    var d = new Date();
    var p = function (n) { return String(n).padStart(2, "0"); }; // taste-skill-ignore
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
  }

  function shiftYearMonth(ym, delta) {
    var parts = ym.split("-").map(Number);
    var dt = new Date(Date.UTC(parts[0], parts[1] - 1 + delta, 15));
    return dt.getUTCFullYear() + "-" + String(dt.getUTCMonth() + 1).padStart(2, "0"); // taste-skill-ignore
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  var SUIT_SVG = {
    "\u2666": '<svg class="suit-icon suit-red" viewBox="0 0 12 12" aria-label=" of Diamonds"><path d="M6 0.8L10.6 6L6 11.2L1.4 6Z" fill="currentColor"/></svg>',
    "\u2665": '<svg class="suit-icon suit-red" viewBox="0 0 12 12" aria-label=" of Hearts"><path d="M6 10.7L1.5 6.1C0.6 5.1 0.7 3.4 1.8 2.5C2.9 1.6 4.6 1.8 5.6 2.9L6 3.4L6.4 2.9C7.4 1.8 9.1 1.6 10.2 2.5C11.3 3.4 11.4 5.1 10.5 6.1Z" fill="currentColor"/></svg>',
    "\u2660": '<svg class="suit-icon" viewBox="0 0 12 12" aria-label=" of Spades"><path d="M6 1.1L1.6 5.7C0.8 6.6 1 8.1 2.2 8.7C3.2 9.2 4.5 8.8 5.2 7.9C5.1 9.1 4.6 10.1 3.9 10.9H8.1C7.4 10.1 6.9 9.1 6.8 7.9C7.5 8.8 8.8 9.2 9.8 8.7C11 8.1 11.2 6.6 10.4 5.7Z" fill="currentColor"/></svg>',
    "\u2663": '<svg class="suit-icon" viewBox="0 0 12 12" aria-label=" of Clubs"><circle cx="6" cy="3.3" r="2.2" fill="currentColor"/><circle cx="3.3" cy="6.4" r="2.1" fill="currentColor"/><circle cx="8.7" cy="6.4" r="2.1" fill="currentColor"/><path d="M5.2 7.2L4.1 10.9H7.9L6.8 7.2Z" fill="currentColor"/></svg>',
  };

  function renderSuits(str) {
    return esc(str).replace(/[\u2660\u2663\u2665\u2666]/g, function (m) { return SUIT_SVG[m] || m; });
  }

  function formatCardHtml(code) {
    if (!code) return "-";
    var isRed = code.indexOf("\u2665") >= 0 || code.indexOf("\u2666") >= 0;
    return '<span class="card-code' + (isRed ? " suit-red" : "") + '">' + renderSuits(code) + "</span>";
  }

  function renderParagraphs(list) {
    return (list || []).filter(Boolean).map(function (p) { return "<p>" + renderSuits(p) + "</p>"; }).join("");
  }

  function polarityPillClass(polarity) {
    if (polarity === "supportive") return "pill pill-green";
    if (polarity === "drag") return "pill pill-hold";
    return "pill pill-lean";
  }

  function verdictPillClass(id) {
    if (id === "green_lock") return "pill pill-green";
    if (id === "lean_in") return "pill pill-lean";
    if (id === "mixed_tension") return "pill pill-mixed";
    return "pill pill-hold";
  }

  function shortDateLabel(iso) {
    var parts = String(iso || "").split("-").map(Number);
    if (parts.length !== 3) return iso;
    var dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
    return dt.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
  }

  function inlineMd(s) {
    return renderSuits(s)
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, "$1<em>$2</em>");
  }

  function md(text) {
    var out = [], list = null, para = [];
    function flushP() { if (para.length) { out.push("<p>" + para.join("<br>") + "</p>"); para = []; } }
    function flushL() { if (list) { out.push("<" + list.tag + ">" + list.items.join("") + "</" + list.tag + ">"); list = null; } }
    String(text || "").split("\n").forEach(function (raw) {
      var l = raw.trim(), m;
      if (!l) { flushP(); flushL(); return; }
      if ((m = l.match(/^#{1,6}\s+(.*)$/))) { flushP(); flushL(); out.push("<h3>" + inlineMd(m[1]) + "</h3>"); return; }
      if ((m = l.match(/^[-*•]\s+(.*)$/))) { flushP(); if (!list || list.tag !== "ul") { flushL(); list = { tag: "ul", items: [] }; } list.items.push("<li>" + inlineMd(m[1]) + "</li>"); return; }
      if ((m = l.match(/^\d+[.)]\s+(.*)$/))) { flushP(); if (!list || list.tag !== "ol") { flushL(); list = { tag: "ol", items: [] }; } list.items.push("<li>" + inlineMd(m[1]) + "</li>"); return; }
      flushL(); para.push(inlineMd(l));
    });
    flushP(); flushL();
    return out.join("");
  }

  function api(path, method, body) {
    return fetch(path, {
      method: method || "GET",
      credentials: "same-origin",
      headers: body ? { "content-type": "application/json" } : {},
      body: body ? JSON.stringify(body) : undefined,
    }).then(
      function (r) {
        return r.json().catch(function () { return {}; }).then(function (d) {
          if (r.status === 401 && me) {
            me = null;
            showAuth("login", "Your session ended. Sign in again.");
          }
          if (!r.ok) {
            var err = new Error(d.error || "Something went wrong. Try again.");
            err.status = r.status;
            err.code = d.code;
            throw err;
          }
          return d;
        });
      },
      function () { throw new Error("Can't reach the server. Check your connection."); }
    );
  }

  // --- subscription & access helpers -----------------------------------------

  function hasFullAccess() { return Boolean(me && me.subscribed); }
  function freeLeft() { return me && !me.subscribed && me.billing ? Math.max(0, Number(me.billing.freeRemaining || 0)) : 0; }
  function freeTotal() { return me && me.billing ? Math.max(0, Number(me.billing.freeLimit || 0)) : 0; }
  function canAsk() { return Boolean(me && (me.subscribed || freeLeft() > 0)); }

  function renderGateCard(title, copy) {
    var price = me && me.billing ? me.billing.price : "$20 a month";
    var tryFreeBtn = freeLeft() > 0
      ? '<button type="button" class="btn btn-secondary js-go-ask">Try a free AI question</button>'
      : "";
    return (
      '<div class="gate-box">' +
      '<h3 class="gate-title">' + esc(title) + "</h3>" +
      '<p class="gate-copy">' + esc(copy) + "</p>" +
      '<div class="gate-actions">' +
      '<button type="button" class="btn btn-accent js-open-paywall">View full membership (' + esc(price) + ")</button>" +
      tryFreeBtn +
      "</div></div>"
    );
  }

  function wireGateButtons(root) {
    if (!root) return;
    root.querySelectorAll(".js-open-paywall").forEach(function (btn) {
      btn.addEventListener("click", openPaywall);
    });
    root.querySelectorAll(".js-go-ask").forEach(function (btn) {
      btn.addEventListener("click", function () {
        switchView("ask");
        switchAskTab("chat");
      });
    });
  }

  function notice(text) {
    var n = $("notice");
    n.textContent = text || "";
    n.hidden = !text;
  }

  // --- local 4-system computations (instant via window.QuadCompanion) ---------

  function recomputeLocalProfile() {
    if (!me) return;
    state.profile = Q.computeQuadProfile({
      birthdate: me.birthdate,
      targetDate: state.date,
      fullName: me.name,
      birthTime: me.birthTime || "",
      city: me.birthCity || "",
      intent: state.intent,
    });
    var c = state.profile.layers.cardology;
    if (state.selectedPeriodIdx === null && !c.isJoker) {
      state.selectedPeriodIdx = c.currentPeriod.index;
    }
    if (!state.selectedSuit && !c.isJoker) {
      state.selectedSuit = c.birthCard.suit;
    }
    if (state.eraAge === null) {
      state.eraAge = state.profile.layers.numerology.age;
      $("inp-era-age").value = String(state.eraAge);
    }
  }

  function computeMonthlyLocal() {
    if (!me) return;
    state.monthly = Q.computeMonthlyReading({
      birthdate: me.birthdate,
      yearMonth: state.yearMonth,
      fullName: me.name,
      birthTime: me.birthTime || "",
      city: me.birthCity || "",
      intent: state.intent,
    });
  }

  function computeEraLocal(ageVal) {
    if (!me) return;
    var safeAge = Math.max(0, Math.min(89, Math.trunc(Number(ageVal != null ? ageVal : (state.eraAge != null ? state.eraAge : 35)))));
    state.eraAge = safeAge;
    $("inp-era-age").value = String(safeAge);
    state.era = Q.computeLifeEra({
      birthdate: me.birthdate,
      age: safeAge,
      fullName: me.name,
      birthTime: me.birthTime || "",
      city: me.birthCity || "",
    });
  }

  function computeScanLocal() {
    if (!me) return;
    state.scan = Q.scanTacticalWindows({
      birthdate: me.birthdate,
      startDate: state.date,
      days: state.scanDays,
      intent: state.scanIntent,
      fullName: me.name,
      birthTime: me.birthTime || "",
      city: me.birthCity || "",
      top: 5,
    });
  }

  function computeFamilyHubLocal() {
    if (!me) return Promise.resolve();
    return Q.computeFamilyHub({
      owner: {
        name: me.name,
        birthdate: me.birthdate,
        birthTime: me.birthTime || "",
        birthCity: me.birthCity || "",
      },
      members: plist.map(function (p) {
        return { id: p.id, name: p.name, birthdate: p.birthdate, role: p.role || "partner" };
      }),
      targetDate: state.date,
    }).then(function (hub) {
      state.familyHub = hub;
      if (state.view === "family") renderFamilyTab();
    }).catch(function () {});
  }

  function computeSpreadAtlasLocal() {
    if (!me) return;
    state.spreadAtlas = Q.computeSpreadAtlas({
      birthdate: me.birthdate,
      targetDate: state.date,
      ownerName: me.name || "You",
      familyMembers: plist.map(function (p) {
        return { id: p.id, name: p.name, birthdate: p.birthdate, role: p.role || "partner" };
      }),
    });
    if (!state.selectedSpreadCard && state.profile && !state.profile.layers.cardology.isJoker) {
      state.selectedSpreadCard = state.profile.layers.cardology.birthCard.code;
    }
  }

  function runAddressCheck(q) {
    var box = $("address-result");
    try {
      var res = Q.computeAddressMechanics(q);
      box.innerHTML = "<strong>Number " + esc(res.label) + ":</strong> " + esc(res.summary);
    } catch (err) {
      box.textContent = (err && err.message) || "Enter a street address or number.";
    }
  }

  // --- render: identity bar & voice ------------------------------------------

  function syncVoiceButtons() {
    document.querySelectorAll("[data-voice]").forEach(function (b) {
      var on = b.getAttribute("data-voice") === state.voice;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", String(on));
    });
    var helper = $("voice-helper");
    if (helper) {
      helper.textContent = state.voice === "anxiety"
        ? "Short mode: brief, direct takeaways focused on what is in front of you."
        : "Long mode: calm, full-length readings in plain language.";
    }
  }

  function collapseProfileDrawer() {
    var drawer = $("profile-drawer");
    var toggleBtn = $("btn-toggle-profile");
    if (!drawer || !toggleBtn) return;
    drawer.hidden = true;
    toggleBtn.setAttribute("aria-expanded", "false");
    toggleBtn.textContent = "Birth details";
  }

  function renderIdentityBar() {
    var p = state.profile;
    if (!p || !me) return;
    var c = p.layers.cardology;
    var b = p.layers.earthBranches;
    var a = p.layers.astrology.natal;
    var n = p.layers.numerology;

    $("id-card-badge").innerHTML = c.isJoker ? "Joker" : formatCardHtml(c.birthCard.code);
    $("id-headline").innerHTML = c.isJoker
      ? esc(me.name + " · December 31 Joker")
      : renderSuits(me.name + " · " + c.birthCard.name + " (" + c.birthCard.code + ")" + (c.primaryRuling ? " · Ruling " + c.primaryRuling.code : ""));

    var tierPill = $("id-tier-pill");
    if (me.lifetime) {
      tierPill.textContent = "Lifetime member";
      tierPill.className = "pill pill-green";
    } else if (me.subscribed) {
      tierPill.textContent = "Full companion";
      tierPill.className = "pill pill-green";
    } else {
      tierPill.textContent = "Free preview";
      tierPill.className = "pill pill-lean";
    }

    var periodNote = !c.isJoker && c.currentPeriod ? c.currentPeriod.planet + " chapter (" + c.currentPeriod.birth.code + ")" : "Outside 52-card spread";
    var todayNote = !c.isJoker && c.today && c.today.birth ? "Today " + c.today.birth.code : "Joker";
    var karmaNote = !c.isJoker && c.karma && c.karma.gift && c.karma.challenge ? " · Karma " + c.karma.gift.code + " / " + c.karma.challenge.code : "";
    $("id-subline").innerHTML = renderSuits(periodNote + " · " + todayNote + karmaNote);
  }

  // --- render: TAB 1 BLUEPRINT -----------------------------------------------

  function renderBlueprintTab() {
    var p = state.profile;
    if (!p || !p.companion) return;
    var bp = p.companion.blueprint;
    var pl = p.confluence.plainLanguage;
    var box = $("bp-chapter-content");
    var isAnx = state.voice === "anxiety";
    var paid = hasFullAccess();
    var html = "";
    var plainCopy = "";

    if (state.bpTab === "personality") {
      var sec = bp.personality;
      plainCopy = isAnx ? sec.anxiety : sec.paragraphs.join("\n\n");
      var lensHtml = !isAnx && sec.lens
        ? '<div class="three-notes">' +
          '<div class="note-box"><div class="note-label">When underplayed</div><p class="note-copy">' + renderSuits(sec.lens.under) + "</p></div>" +
          '<div class="note-box"><div class="note-label">In your sweet spot</div><p class="note-copy">' + renderSuits(sec.lens.balanced) + "</p></div>" +
          '<div class="note-box"><div class="note-label">When overplayed</div><p class="note-copy">' + renderSuits(sec.lens.over) + "</p></div>" +
          "</div>"
        : "";
      var giftsHtml = !isAnx && sec.gifts && sec.gifts.length
        ? '<div class="divider-block"><h3 class="block-heading">Natural strengths and talents</h3><ul class="gift-list">' +
          sec.gifts.map(function (g) { return "<li>" + esc(g) + "</li>"; }).join("") +
          "</ul></div>"
        : "";
      html =
        '<h2 class="story-title">' + esc(sec.title) + "</h2>" +
        '<p class="story-meta">Chapter 1 of 4 · Core identity, strengths, and temperament</p>' +
        '<div class="story-prose' + (isAnx ? " is-anxiety" : "") + '">' + (isAnx ? renderSuits(sec.anxiety) : renderParagraphs(sec.paragraphs)) + "</div>" +
        lensHtml + giftsHtml;
    } else if (state.bpTab === "money") {
      var mSec = bp.moneyWork;
      plainCopy = isAnx ? mSec.anxiety : mSec.paragraphs.join("\n\n");
      if (!paid) {
        html =
          '<h2 class="story-title">' + esc(mSec.title) + "</h2>" +
          '<p class="story-meta">Chapter 2 of 4 · Relationship with money, work, and business potential</p>' +
          '<div class="story-prose">' + renderParagraphs((mSec.paragraphs || []).slice(0, 1)) + "</div>" +
          renderGateCard("Continue reading Money & Business", "Full companion membership opens all four personal blueprint chapters, monthly forecasts, life eras, whole-family & child playbooks, and daily AI chat.");
      } else {
        html =
          '<h2 class="story-title">' + esc(mSec.title) + "</h2>" +
          '<p class="story-meta">Chapter 2 of 4 · Relationship with money, work, and business potential</p>' +
          '<div class="story-prose' + (isAnx ? " is-anxiety" : "") + '">' + (isAnx ? renderSuits(mSec.anxiety) : renderParagraphs(mSec.paragraphs)) + "</div>";
      }
    } else if (state.bpTab === "purpose") {
      var pSec = bp.purposeKarma;
      plainCopy = isAnx ? pSec.anxiety : pSec.paragraphs.join("\n\n");
      if (!paid) {
        html =
          '<h2 class="story-title">' + esc(pSec.title) + "</h2>" +
          '<p class="story-meta">Chapter 3 of 4 · Life purpose, karma cards, and personal growth</p>' +
          '<div class="story-prose">' + renderParagraphs((pSec.paragraphs || []).slice(0, 1)) + "</div>" +
          renderGateCard("Continue reading Purpose & Karma", "See your full karma gift and challenge cards, life direction across decades, and how your four systems line up.");
      } else {
        var karmaHtml = !isAnx && pSec.karmaGift && pSec.karmaChallenge
          ? '<div class="two-notes">' +
            '<div class="note-box"><div class="note-label">Karma gift: ' + formatCardHtml(pSec.karmaGift.code) + " " + esc(pSec.karmaGift.name) + '</div><p class="note-copy">' + renderSuits(pSec.karmaGift.copy) + "</p></div>" +
            '<div class="note-box"><div class="note-label">Karma challenge: ' + formatCardHtml(pSec.karmaChallenge.code) + " " + esc(pSec.karmaChallenge.name) + '</div><p class="note-copy">' + renderSuits(pSec.karmaChallenge.copy) + "</p></div>" +
            "</div>"
          : "";
        html =
          '<h2 class="story-title">' + esc(pSec.title) + "</h2>" +
          '<p class="story-meta">Chapter 3 of 4 · Life purpose, karma cards, and personal growth</p>' +
          '<div class="story-prose' + (isAnx ? " is-anxiety" : "") + '">' + (isAnx ? renderSuits(pSec.anxiety) : renderParagraphs(pSec.paragraphs)) + "</div>" +
          karmaHtml;
      }
    } else {
      var combinedText = isAnx ? pl.combined.anxiety : pl.combined.grounded;
      plainCopy = [combinedText, ""].concat(pl.engines.map(function (e) { return e.name + " (" + e.signal + "): " + (isAnx ? e.anxiety : e.grounded); })).join("\n\n");
      if (!paid) {
        var teaserParagraph = isAnx
          ? combinedText
          : combinedText.split("\n\n").filter(Boolean).join(" ");
        html =
          '<h2 class="story-title">How your cards work together today</h2>' +
          '<p class="story-meta">Chapter 4 of 4 · Your 52-day chapter and daily card streams read together</p>' +
          '<div class="story-prose' + (isAnx ? " is-anxiety" : "") + '">' + (isAnx ? renderSuits(teaserParagraph) : "<p>" + renderSuits(teaserParagraph) + "</p>") + "</div>" +
          renderGateCard("Read your full card-layer breakdown", "See your active 52-day planetary chapter and daily birth & ruling card streams broken down side by side.");
      } else {
        var enginesHtml = pl.engines.map(function (eng) {
          return (
            '<div class="engine-item">' +
            '<div class="engine-head"><div class="engine-title-group"><span class="engine-name">' + esc(eng.name) + '</span><span class="engine-role">' + esc(eng.role) + "</span></div>" +
            '<span class="' + polarityPillClass(eng.polarity) + '">' + esc(eng.signal) + "</span></div>" +
            '<div class="engine-sub">' + renderSuits(eng.headline) + "</div>" +
            '<p class="engine-copy">' + renderSuits(isAnx ? eng.anxiety : eng.grounded) + "</p></div>"
          );
        }).join("");
        html =
          '<h2 class="story-title">How your cards work together today</h2>' +
          '<p class="story-meta">Chapter 4 of 4 · Your 52-day chapter and daily card streams read together</p>' +
          '<div class="story-prose' + (isAnx ? " is-anxiety" : "") + '">' + (isAnx ? renderSuits(combinedText) : renderParagraphs(combinedText.split("\n\n"))) + "</div>" +
          '<div class="divider-block"><h3 class="block-heading">Each card layer on its own</h3><div class="engine-stack">' + enginesHtml + "</div></div>";
      }
    }

    box.innerHTML = html;
    box.dataset.plain = plainCopy;
    wireGateButtons(box);
  }

  // --- render: TAB 2 MONTHLY & CYCLES ----------------------------------------

  function renderCyclesTab() {
    var p = state.profile;
    if (!p || !p.companion) return;
    var c = p.layers.cardology;
    var cf = p.confluence;
    var pl = cf.plainLanguage;
    var rn = p.companion.rightNow;
    var isAnx = state.voice === "anxiety";

    $("btn-export-ics").setAttribute("href", "/api/ics?date=" + encodeURIComponent(state.date) + "&intent=" + encodeURIComponent(state.intent));

    // At-a-glance 3-tier strip (Today -> This Week -> This 52-Day Season)
    var glanceEl = $("cycles-glance");
    if (glanceEl) {
      if (c.isJoker) {
        glanceEl.innerHTML =
          '<div class="glance-tile"><span class="glance-label">Today</span><span class="glance-card">December 31 Joker</span><span class="glance-meta">Outside the 52-card grid</span></div>';
      } else {
        var wk = c.currentWeek;
        var cp = c.currentPeriod;
        glanceEl.innerHTML =
          '<button type="button" class="glance-tile" data-jump-cyc="today">' +
          '<span class="glance-label">Today (' + esc(shortDateLabel(p.meta.targetDate)) + ')</span>' +
          '<span class="glance-card">' + formatCardHtml(c.today.birth.code) + " " + esc(c.today.birth.name) + "</span>" +
          '<span class="glance-meta">' + esc(c.today.birth.title || "Daily focus card") + "</span>" +
          "</button>" +
          '<button type="button" class="glance-tile" data-jump-cyc="month">' +
          '<span class="glance-label">This week (' + esc(wk.startLabel) + " to " + esc(wk.endLabel) + ")</span>" +
          '<span class="glance-card">' + formatCardHtml(wk.birth.code) + " " + esc(wk.birth.name) + "</span>" +
          '<span class="glance-meta">' + esc(wk.planet) + " week · " + esc(wk.domain) + "</span>" +
          "</button>" +
          '<button type="button" class="glance-tile" data-jump-cyc="chapter">' +
          '<span class="glance-label">This 52-day season (Day ' + cp.dayInPeriod + " of " + cp.lengthDays + ")</span>" +
          '<span class="glance-card">' + esc(cp.planet) + " · " + formatCardHtml(cp.birth.code) + "</span>" +
          '<span class="glance-meta">' + esc(cp.startLabel) + " to " + esc(cp.endLabel) + "</span>" +
          "</button>";
        glanceEl.querySelectorAll("[data-jump-cyc]").forEach(function (btn) {
          btn.addEventListener("click", function () { switchCyclesTab(btn.getAttribute("data-jump-cyc")); });
        });
      }
    }

    var pill = $("today-verdict-pill");
    pill.textContent = cf.verdict.label + " (" + cf.score + "/100)";
    pill.className = verdictPillClass(cf.verdict.id);

    $("today-heading").innerHTML = c.isJoker
      ? esc("Today (" + shortDateLabel(p.meta.targetDate) + "): December 31 Joker")
      : (isAnx
          ? esc("Today (" + p.meta.targetDate + "), short read")
          : "Today's Card: " + formatCardHtml(c.today.birth.code) + " " + esc(c.today.birth.name));

    var combinedBox = $("today-combined");
    combinedBox.className = isAnx ? "story-prose is-anxiety" : "story-prose";
    var combinedRaw = isAnx ? pl.combined.anxiety : pl.combined.grounded;
    combinedBox.innerHTML = isAnx ? renderSuits(combinedRaw) : renderParagraphs(combinedRaw.split("\n\n"));

    $("today-do").textContent = cf.grounded.doToday;
    $("today-watch").textContent = cf.grounded.watchFor;

    // 3 distinct, non-redundant Cardology zoom levels: Today -> This Week -> This 52-Day Season
    if (c.isJoker) {
      $("today-engines-list").innerHTML = '<div class="empty-note">December 31 sits outside the standard 52-card spread as the Joker.</div>';
    } else {
      var td = c.today.birth;
      var tdR = c.today.ruling;
      var wk2 = c.currentWeek;
      var cp2 = c.currentPeriod;
      var layersHtml = [
        '<div class="engine-item">' +
          '<div class="engine-head"><div class="engine-title-group"><span class="engine-name">Today: ' + formatCardHtml(td.code) + " " + esc(td.name) + '</span><span class="engine-role">' + esc(shortDateLabel(p.meta.targetDate)) + "</span></div>" +
          '<span class="pill pill-lean">Daily card</span></div>' +
          '<div class="engine-sub">' + esc(td.title || "Immediate daily focus") + (tdR ? " · Ruling stream: " + formatCardHtml(tdR.code) + " " + esc(tdR.name) : "") + "</div>" +
          '<p class="engine-copy">' + renderSuits(isAnx ? (td.note && td.note.shadow) || td.watchFor || "" : ((td.note && td.note.light) || td.sweetSpot || "") + (td.note && td.note.shadow ? " Watch out for: " + td.note.shadow : "")) + "</p></div>",
        '<div class="engine-item">' +
          '<div class="engine-head"><div class="engine-title-group"><span class="engine-name">This Week: ' + formatCardHtml(wk2.birth.code) + " " + esc(wk2.birth.name) + '</span><span class="engine-role">' + esc(wk2.startLabel) + " to " + esc(wk2.endLabel) + "</span></div>" +
          '<span class="pill pill-lean">' + esc(wk2.planet) + " week</span></div>" +
          '<div class="engine-sub">7-day theme: ' + esc(wk2.domain) + "</div>" +
          '<p class="engine-copy">' + renderSuits(isAnx ? (wk2.birth.note && wk2.birth.note.shadow) || "" : ((wk2.birth.note && wk2.birth.note.light) || wk2.birth.sweetSpot || "") + (wk2.birth.note && wk2.birth.note.dare ? " Try this: " + wk2.birth.note.dare : "")) + "</p></div>",
        '<div class="engine-item">' +
          '<div class="engine-head"><div class="engine-title-group"><span class="engine-name">52-Day Season: ' + esc(cp2.planet) + " " + formatCardHtml(cp2.birth.code) + " " + esc(cp2.birth.name) + '</span><span class="engine-role">Day ' + cp2.dayInPeriod + " of " + cp2.lengthDays + " · " + esc(cp2.startLabel) + " to " + esc(cp2.endLabel) + "</span></div>" +
          '<span class="pill pill-green">Active season</span></div>' +
          '<div class="engine-sub">' + esc((cp2.reading && cp2.reading.title) || cp2.domain) + "</div>" +
          '<p class="engine-copy">' + renderSuits(isAnx ? (cp2.reading && cp2.reading.shadowWatch) || "" : (cp2.reading && cp2.reading.omenLine) || cp2.frame || "") + "</p></div>",
      ].join("");
      $("today-engines-list").innerHTML = layersHtml;
    }

    // 52-day chapters
    var picker = $("chapter-picker");
    var essayBox = $("chapter-essay");
    if (!rn.yearPeriods.length) {
      picker.innerHTML = "";
      essayBox.innerHTML = '<div class="empty-note">December 31 Joker sits outside standard 52-day spread chapters.</div>';
    } else {
      var activeIdx = state.selectedPeriodIdx != null ? state.selectedPeriodIdx : 0;
      picker.innerHTML = rn.yearPeriods.map(function (per) {
        var isNow = per.state === "current";
        return '<button type="button" class="chapter-pill' + (per.index === activeIdx ? " is-active" : "") + (isNow ? " is-now" : "") + '" data-period-idx="' + per.index + '">' + esc(per.planet) + " " + formatCardHtml(per.cardCode) + (isNow ? " · Now" : "") + "</button>";
      }).join("");
      picker.querySelectorAll("[data-period-idx]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          state.selectedPeriodIdx = Number(btn.getAttribute("data-period-idx"));
          renderCyclesTab();
        });
      });

      var chosen = rn.yearPeriods[activeIdx] || rn.yearPeriods[0];
      var stateLabel = chosen.state === "current"
        ? "Active right now (Day " + c.currentPeriod.dayInPeriod + " of " + c.currentPeriod.lengthDays + ")"
        : (chosen.state === "past" ? "Completed earlier this birthday year" : "Upcoming later this birthday year");
      essayBox.innerHTML =
        '<h2 class="story-title">' + formatCardHtml(chosen.cardCode) + " " + esc(chosen.cardName) + ": " + esc(chosen.title) + "</h2>" +
        '<p class="story-meta">' + esc(chosen.plainPlanet) + " · " + esc(chosen.startLabel) + " to " + esc(chosen.endLabel) + " · " + esc(stateLabel) + "</p>" +
        (chosen.omenLine ? '<p class="story-omen">' + renderSuits(chosen.omenLine) + "</p>" : "") +
        '<div class="story-prose">' + renderParagraphs(chosen.longReading) + "</div>" +
        '<div class="two-notes">' +
        '<div class="note-box"><div class="note-label">Practical exercise</div><p class="note-copy">' + renderSuits(chosen.practice) + "</p></div>" +
        '<div class="note-box"><div class="note-label">Watch out for</div><p class="note-copy">' + renderSuits(chosen.shadowWatch) + "</p></div>" +
        "</div>" +
        (chosen.reflection ? '<div class="note-box" style="margin-top:14px"><div class="note-label">Reflection question</div><p class="note-copy">' + renderSuits(chosen.reflection) + "</p></div>" : "") +
        '<div style="margin-top:16px"><button type="button" class="btn btn-secondary btn-sm" id="btn-ask-period">Ask companion about this 52-day chapter</button></div>';
      $("btn-ask-period").addEventListener("click", function () {
        askFromAnywhere("Walk me through my " + chosen.planet + " 52-day period (" + chosen.cardName + ", " + chosen.startLabel + " to " + chosen.endLabel + "). What should I lean into and what should I avoid?");
      });
    }

    // Quick age chips for Life Eras
    var curAge = p.layers.numerology.age;
    var quickAges = [Math.max(1, curAge - 7), curAge, curAge + 1, curAge + 3].filter(function (v, i, arr) { return arr.indexOf(v) === i && v <= 89; });
    var chipBox = $("era-quick-chips");
    chipBox.innerHTML = quickAges.map(function (a) {
      return '<button type="button" class="btn btn-secondary btn-sm" data-quick-age="' + a + '">' + (a === curAge ? "Now (" + a + ")" : "Age " + a) + "</button>";
    }).join("");
    chipBox.querySelectorAll("[data-quick-age]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        computeEraLocal(Number(btn.getAttribute("data-quick-age")));
        renderEraPane();
      });
    });

    if (state.monthly) renderMonthlyPane();
    if (state.era) renderEraPane();
    if (state.scan) renderBestDates();
  }

  function renderMonthlyPane() {
    var m = state.monthly;
    var box = $("monthly-content");
    if (!m) return;
    var isAnx = state.voice === "anxiety";

    if (!hasFullAccess()) {
      box.innerHTML =
        '<h2 class="story-title">' + esc(m.monthLabel) + " reading</h2>" +
        '<p class="story-meta">Average monthly pace: ' + m.avgScore + "/100</p>" +
        '<div class="story-prose">' + renderParagraphs((m.overviewParagraphs || []).slice(0, 1)) + "</div>" +
        renderGateCard("Read full monthly forecasts", "See every weekly card, strongest open days to schedule, and your monthly reflection prompt for any month.");
      wireGateButtons(box);
      return;
    }

    var weeksHtml = (m.weeksInMonth || []).map(function (w) {
      return (
        '<div class="engine-item"><div class="engine-head"><div class="engine-title-group">' +
        '<span class="engine-name">' + esc(w.startLabel) + " to " + esc(w.endLabel) + ": " + formatCardHtml(w.cardCode) + " " + esc(w.cardName) + "</span></div>" +
        '<span class="pill pill-lean">' + esc(w.planet) + " week</span></div>" +
        '<p class="engine-copy">' + renderSuits(w.light) + (w.dare ? " Try this: " + renderSuits(w.dare) : "") + "</p></div>"
      );
    }).join("");

    var moonsHtml = (m.moonHighlights || []).map(function (mh) {
      return '<div class="note-box"><div class="note-label">' + esc(mh.phase) + " · " + esc(shortDateLabel(mh.date)) + '</div><p class="note-copy">' + esc(mh.note) + "</p></div>";
    }).join("");

    var bestHtml = (m.bestDays || []).map(function (d) {
      var icsUrl = "/api/ics?date=" + encodeURIComponent(d.date) + "&intent=" + encodeURIComponent(state.intent);
      return (
        '<div class="calm-date-row"><div>' +
        '<div class="calm-date-title">' + esc(shortDateLabel(d.date)) + " (" + d.date + ") · " + formatCardHtml(d.cardToday) + ' <span class="' + verdictPillClass(d.verdictId) + '">' + esc(d.verdict) + " · " + d.score + "/100</span></div>" +
        '<p class="calm-date-note">' + renderSuits(d.groundedNote) + "</p></div>" +
        '<div class="calm-date-actions"><a class="btn btn-secondary btn-sm" href="' + icsUrl + '" download>Calendar</a></div></div>'
      );
    }).join("");

    var paceLabel = m.avgScore >= 72 ? "Strong momentum" : (m.avgScore >= 58 ? "Steady and workable" : "Slower, review-focused");
    var periodSummary = (m.periodsInMonth || []).map(function (p) { return p.planet + " (" + p.cardCode + ")"; }).join(" → ") || "Steady calendar";
    var topDatesSummary = (m.bestDays || []).slice(0, 2).map(function (d) { return shortDateLabel(d.date); }).join(", ") || "Steady throughout";

    box.innerHTML =
      '<h2 class="story-title">' + esc(m.monthLabel) + " overview</h2>" +
      '<div class="month-summary-grid">' +
      '<div class="note-box"><div class="note-label">Active 52-day season</div><p class="note-copy">' + renderSuits(periodSummary) + "</p></div>" +
      '<div class="note-box"><div class="note-label">Strongest days to act</div><p class="note-copy">' + esc(topDatesSummary) + "</p></div>" +
      '<div class="note-box"><div class="note-label">Overall month pace</div><p class="note-copy">' + esc(paceLabel) + " (" + m.avgScore + "/100)</p></div>" +
      "</div>" +
      '<div class="story-prose' + (isAnx ? " is-anxiety" : "") + '">' + (isAnx ? renderSuits(m.anxietySummary) : renderParagraphs(m.overviewParagraphs)) + "</div>" +
      (moonsHtml ? '<div class="two-notes">' + moonsHtml + "</div>" : "") +
      '<div class="note-box" style="margin-top:16px"><div class="note-label">Monthly reflection question</div><p class="note-copy">' + renderSuits(m.monthlyPrompt) + "</p></div>" +
      '<div style="margin-top:14px"><button type="button" class="btn btn-secondary btn-sm" id="btn-ask-month">Ask companion about ' + esc(m.monthLabel) + "</button></div>" +
      '<div class="divider-block"><h3 class="block-heading">Week-by-week cards in ' + esc(m.monthLabel) + '</h3><p class="story-meta">Each 7-day stretch brings a fresh focus card inside your active 52-day season.</p><div class="engine-stack">' + (weeksHtml || '<div class="empty-note">Weekly card stream applies to standard calendar birth cards.</div>') + "</div></div>" +
      '<div class="divider-block"><h3 class="block-heading">Strongest open days in ' + esc(m.monthLabel) + '</h3><p class="story-meta">Best dates for key decisions, launches, or important conversations.</p><div class="calm-date-list">' + bestHtml + "</div></div>";

    $("btn-ask-month").addEventListener("click", function () {
      askFromAnywhere("Give me practical advice for " + m.monthLabel + " based on my monthly reading, active 52-day periods, and best days.");
    });
  }

  function renderEraPane() {
    var e = state.era;
    var box = $("era-content");
    if (!e) return;

    if (!hasFullAccess()) {
      box.innerHTML =
        '<h2 class="story-title">Age ' + e.age + " (" + esc(e.yearRange) + ")</h2>" +
        '<p class="story-meta">Birthday year spread · 7-year Long Range cycle</p>' +
        '<div class="story-prose">' + renderParagraphs((e.eraStory || []).slice(0, 1)) + "</div>" +
        renderGateCard("Explore every life era from age 0 to 89", "Inspect past turning points, your current 7-year cycle, and upcoming decades with all five yearly anchor cards and seven 52-day chapters.");
      wireGateButtons(box);
      return;
    }

    var septHtml = e.septennial
      ? '<h3 class="block-heading" style="margin-top:16px">7-year life cycle (Cycle ' + e.septennial.cycleNumber + ' · click any age to jump)</h3><div class="sept-grid">' +
        e.septennial.years.map(function (y) {
          return '<button type="button" class="sept-cell' + (y.isCurrentAge ? " is-current" : "") + '" data-jump-age="' + y.age + '"><div class="sept-age">Age ' + y.age + '</div><div class="sept-card">' + formatCardHtml(y.cardCode) + "</div></button>";
        }).join("") + "</div>"
      : "";

    var rolesHtml = (e.yearRoles || []).map(function (r) {
      return (
        '<div class="engine-item"><div class="engine-head"><div class="engine-title-group"><span class="engine-name">' + esc(r.role) + ": " + formatCardHtml(r.cardCode) + " " + esc(r.cardName) + "</span></div>" +
        '<span class="pill pill-lean">' + esc(r.title) + "</span></div>" +
        '<div class="engine-sub">' + esc(r.plainRole) + "</div>" +
        '<p class="engine-copy">' + renderSuits(r.reading) + "</p>" +
        (r.reflection ? '<p class="story-meta" style="margin:8px 0 0">Question for age ' + e.age + ": " + renderSuits(r.reflection) + "</p>" : "") + "</div>"
      );
    }).join("");

    var periodsHtml = (e.periods || []).map(function (per) {
      return (
        '<div class="engine-item"><div class="engine-head"><div class="engine-title-group"><span class="engine-name">' + esc(per.planet) + ": " + formatCardHtml(per.cardCode) + " " + esc(per.cardName) + '</span><span class="engine-role">' + esc(per.startLabel) + " to " + esc(per.endLabel) + "</span></div>" +
        '<span class="pill pill-lean">' + esc(per.title) + "</span></div>" +
        '<p class="engine-copy">' + renderSuits(per.omenLine || per.practice) + "</p></div>"
      );
    }).join("");

    box.innerHTML =
      '<h2 class="story-title">Age ' + e.age + " (" + esc(e.yearRange) + ")</h2>" +
      '<p class="story-meta">Birthday year spread · 7-year Long Range cycle</p>' +
      '<div class="story-prose">' + renderParagraphs(e.eraStory) + "</div>" +
      '<div style="margin-top:14px"><button type="button" class="btn btn-secondary btn-sm" id="btn-ask-era">Ask companion about age ' + e.age + "</button></div>" +
      septHtml +
      '<div class="divider-block"><h3 class="block-heading">Your 5 yearly anchor cards at age ' + e.age + '</h3><div class="engine-stack">' + (rolesHtml || '<div class="empty-note">Anchor cards apply to standard calendar birth cards.</div>') + "</div></div>" +
      (periodsHtml ? '<div class="divider-block"><h3 class="block-heading">All seven 52-day chapters during age ' + e.age + '</h3><div class="engine-stack">' + periodsHtml + "</div></div>" : "");

    box.querySelectorAll("[data-jump-age]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        computeEraLocal(Number(btn.getAttribute("data-jump-age")));
        renderEraPane();
      });
    });
    $("btn-ask-era").addEventListener("click", function () {
      askFromAnywhere("Tell me about my year at age " + e.age + " (" + e.yearRange + "). What is the core lesson and opportunity of that chapter?");
    });
  }

  function renderBestDates() {
    var s = state.scan;
    if (!s) return;

    var renderRows = function (rows, includeIcs) {
      return (rows || []).map(function (d) {
        var icsUrl = "/api/ics?date=" + encodeURIComponent(d.date) + "&intent=" + encodeURIComponent(s.intent);
        return (
          '<div class="calm-date-row"><div><div class="calm-date-title">' +
          "<span>" + esc(shortDateLabel(d.date)) + " (" + d.date + ") · " + formatCardHtml(d.cardToday) + "</span>" +
          '<span class="' + verdictPillClass(d.verdictId) + '">' + esc(d.verdict) + " · " + d.score + "/100</span></div>" +
          '<p class="calm-date-note">' + renderSuits(state.voice === "anxiety" ? d.anxietyNote.replace(/\n\n/g, " ") : d.groundedNote) + "</p></div>" +
          '<div class="calm-date-actions"><button type="button" class="btn btn-secondary btn-sm" data-open-day="' + d.date + '">Read day</button>' +
          (includeIcs ? '<a class="btn btn-secondary btn-sm" href="' + icsUrl + '" download>Calendar</a>' : "") +
          "</div></div>"
        );
      }).join("");
    };

    if (!hasFullAccess()) {
      var topBest = (s.bestWindows || []).slice(0, 1);
      var topDrag = (s.dragWindows || []).slice(0, 1);
      var moreStrong = Math.max(1, (s.bestWindows || []).length - 1);
      $("dates-content").innerHTML =
        '<div class="divider-block"><h2 class="block-heading">Top upcoming strong day (free preview)</h2><div class="calm-date-list">' + renderRows(topBest, false) + "</div></div>" +
        '<div class="divider-block"><h2 class="block-heading">Upcoming rest &amp; review day (free preview)</h2><div class="calm-date-list">' + renderRows(topDrag, false) + "</div></div>" +
        renderGateCard(
          "+" + moreStrong + " more strong days unlocked with membership",
          "See all 5 strongest dates, every rest day, 60- and 90-day card scans, and one-click calendar export."
        );
      wireGateButtons($("dates-content"));
    } else {
      $("dates-content").innerHTML =
        '<div class="divider-block"><h2 class="block-heading">Your 5 best upcoming days</h2><div class="calm-date-list">' + renderRows(s.bestWindows, true) + "</div></div>" +
        '<div class="divider-block"><h2 class="block-heading">Days better spent resting or reviewing details</h2><div class="calm-date-list">' + renderRows(s.dragWindows, true) + "</div></div>";
    }

    $("dates-content").querySelectorAll("[data-open-day]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.date = btn.getAttribute("data-open-day");
        $("inp-date").value = state.date;
        state.intent = state.scanIntent;
        $("inp-intent").value = state.intent;
        recomputeLocalProfile();
        switchCyclesTab("today");
        renderIdentityBar();
        renderBlueprintTab();
        renderCyclesTab();
      });
    });
  }

  // --- render: TAB 3 MY FAMILY -----------------------------------------------

  function loadPeople() {
    return api("/api/people").then(function (d) {
      plist = d.people || [];
      return recomputePeople();
    }).catch(function () {});
  }

  function recomputePeople() {
    var forDay = today;
    state.spreadAtlas = null;
    return B.people(brainState.app, plist, forDay).then(function (r) {
      if (forDay !== today) return;
      ppl = r;
      renderAlerts();
      return computeFamilyHubLocal();
    });
  }

  function todaysAlerts() {
    return ppl.alerts.filter(function (e) { return e.date <= today && (e.end || e.date) >= today; });
  }

  function renderAlerts() {
    var t = todaysAlerts();
    var bar = $("alertbar");
    var badge = $("badge");
    badge.hidden = !t.length;
    badge.textContent = String(t.length);
    if (!t.length) { bar.hidden = true; return; }
    bar.hidden = false;
    bar.innerHTML = "<span><strong>Today in your circle:</strong> " + renderSuits(t[0].title) + (t.length > 1 ? " (+" + (t.length - 1) + " more)" : "") + '</span><span class="pill pill-lean">Open family</span>';
  }

  function renderFamilyTab() {
    var hub = state.familyHub;
    var rosterEl = $("family-roster-strip");
    var contentEl = $("family-hub-content");
    var isAnx = state.voice === "anxiety";
    if (!hub) {
      contentEl.innerHTML = '<div class="empty-note">Computing your family dynamics...</div>';
      return;
    }

    rosterEl.innerHTML = hub.members.map(function (m) {
      return (
        '<div class="roster-chip">' +
        "<span>" + formatCardHtml(m.birthCard) + "</span>" +
        "<div><strong>" + esc(m.name) + '</strong><span class="engine-role"> · ' + esc(m.role === "owner" ? "You" : m.role) + "</span></div>" +
        (m.role !== "owner" ? '<button type="button" class="roster-remove" data-remove-member="' + esc(m.id) + '" aria-label="Remove ' + esc(m.name) + '">Remove</button>' : "") +
        "</div>"
      );
    }).join("");

    rosterEl.querySelectorAll("[data-remove-member]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (!btn.dataset.sure) {
          btn.dataset.sure = "1";
          btn.textContent = "Confirm";
          return;
        }
        var id = btn.getAttribute("data-remove-member");
        btn.disabled = true;
        api("/api/people/" + id, "DELETE").then(function (d) {
          plist = d.people || [];
          return recomputePeople();
        }).catch(function () { btn.disabled = false; });
      });
    });

    var paid = hasFullAccess();

    if (state.famTab === "household") {
      var h = hub.household;
      var memberCards = hub.members.map(function (m) {
        var askBtn = m.role !== "owner"
          ? '<button type="button" class="btn btn-secondary btn-sm" data-ask-person="' + esc(m.name) + '" data-ask-role="' + esc(m.role) + '">Ask about ' + esc(m.name) + "</button>"
          : "";
        return (
          '<div class="engine-item"><div class="engine-head"><div class="engine-title-group">' +
          '<span class="engine-name">' + esc(m.name) + ": " + formatCardHtml(m.birthCard) + " " + esc(m.birthCardName) + "</span>" +
          '<span class="engine-role">' + esc(m.role === "owner" ? "You" : m.role) + " · Age " + m.age + "</span></div>" +
          '<span class="pill pill-lean">' + renderSuits(m.currentPeriod) + "</span></div>" +
          '<div class="engine-sub">Birth Card ' + formatCardHtml(m.birthCard) + (m.rulingCard ? " · Ruling " + formatCardHtml(m.rulingCard) : "") + "</div>" +
          (askBtn ? '<div style="margin-top:8px">' + askBtn + "</div>" : "") +
          "</div>"
        );
      }).join("");

      var famDays = (h.upcomingFamilyDays || []).map(function (d) {
        return (
          '<div class="calm-date-row"><div><div class="calm-date-title">' + esc(shortDateLabel(d.date)) + " (" + d.date + ") · " + esc(d.pairLabel) + " · " + formatCardHtml(d.card) + "</div>" +
          '<p class="calm-date-note">' + renderSuits(d.detail) + "</p></div></div>"
        );
      }).join("");

      var householdNarrative = paid || hub.members.length <= 1
        ? '<div class="story-prose' + (isAnx ? " is-anxiety" : "") + '">' + (isAnx ? renderSuits(h.anxiety) : renderParagraphs(h.paragraphs)) + "</div>"
        : '<div class="story-prose">' + renderParagraphs((h.paragraphs || []).slice(0, 1)) + "</div>" +
          renderGateCard("Read your full whole-household dynamics", "See how every person in your home shapes the room together, plus your dedicated Child Support Playbook and full pair guides.");

      contentEl.innerHTML =
        '<h2 class="story-title">Your household blueprint together</h2>' +
        '<p class="story-meta">' + hub.members.length + (hub.members.length === 1 ? " person" : " people") + " in your family circle</p>" +
        householdNarrative +
        '<div class="divider-block"><h3 class="block-heading">Everyone\'s blueprint right now</h3><div class="engine-stack">' + memberCards + "</div></div>" +
        (famDays ? '<div class="divider-block"><h3 class="block-heading">Upcoming shared family days</h3><div class="calm-date-list">' + famDays + "</div></div>" : "");
    } else if (state.famTab === "children") {
      var kids = hub.childPlaybooks || [];
      if (!kids.length) {
        contentEl.innerHTML =
          '<h2 class="story-title">Child support playbook</h2>' +
          '<p class="story-prose">Add a child above (set Role to "Child (Parenting Guide)") to open a dedicated parenting guide covering their emotional needs, learning style, stress triggers, current 52-day season, and how each parent connects with them.</p>';
        return;
      }
      var activeId = state.selectedChildId && kids.some(function (k) { return k.childId === state.selectedChildId; }) ? state.selectedChildId : kids[0].childId;
      var child = kids.find(function (k) { return k.childId === activeId; }) || kids[0];
      var switcher = kids.length > 1
        ? '<div class="chapter-strip">' + kids.map(function (k) { return '<button type="button" class="chapter-pill' + (k.childId === child.childId ? " is-active" : "") + '" data-pick-child="' + esc(k.childId) + '">' + esc(k.childName) + " (" + formatCardHtml(k.birthCard) + ")</button>"; }).join("") + "</div>"
        : "";

      if (!paid) {
        contentEl.innerHTML =
          switcher +
          '<h2 class="story-title">' + esc(child.childName) + "'s support playbook</h2>" +
          '<p class="story-meta">Age ' + child.age + " · " + formatCardHtml(child.birthCard) + " " + esc(child.birthCardName) + (child.currentPeriod ? " · " + renderSuits(child.currentPeriod) : "") + "</p>" +
          '<div class="story-prose">' + renderParagraphs((child.sections[0] && child.sections[0].paragraphs || []).slice(0, 1)) + "</div>" +
          renderGateCard("Open " + child.childName + "'s full Child Support Playbook", "Read their complete emotional needs, learning style, trigger map, active 52-day season, and how each parent uniquely connects with them.");
      } else {
        var secHtml = child.sections.map(function (s, idx) {
          return '<div class="' + (idx > 0 ? "divider-block" : "") + '"><h3 class="story-title">' + esc(s.title) + '</h3><div class="story-prose">' + renderParagraphs(s.paragraphs) + "</div></div>";
        }).join("");
        var parentsHtml = (child.parentLinks || []).map(function (pl) {
          return (
            '<div class="engine-item"><div class="engine-head"><span class="engine-name">' + esc(pl.label) + '</span><span class="pill pill-lean">' + esc(pl.branchLabel) + "</span></div>" +
            '<p class="engine-copy">' + renderSuits(pl.summary) + "</p>" +
            (pl.nextSharedDay ? '<p class="story-meta" style="margin:6px 0 0">Next shared card day: ' + esc(shortDateLabel(pl.nextSharedDay.date)) + " (" + formatCardHtml(pl.nextSharedDay.card) + ")</p>" : "") + "</div>"
          );
        }).join("");
        contentEl.innerHTML =
          switcher +
          '<h2 class="story-title">' + esc(child.childName) + "'s support playbook</h2>" +
          '<p class="story-meta">Age ' + child.age + " · " + formatCardHtml(child.birthCard) + " " + esc(child.birthCardName) + (child.currentPeriod ? " · " + renderSuits(child.currentPeriod) : "") + "</p>" +
          '<div style="margin-bottom:16px"><button type="button" class="btn btn-secondary btn-sm" data-ask-person="' + esc(child.childName) + '" data-ask-role="child">Ask companion how to support ' + esc(child.childName) + " today</button></div>" +
          secHtml +
          (parentsHtml ? '<div class="divider-block"><h3 class="block-heading">How each parent connects with ' + esc(child.childName) + '</h3><div class="engine-stack">' + parentsHtml + "</div></div>" : "");
      }
      contentEl.querySelectorAll("[data-pick-child]").forEach(function (btn) {
        btn.addEventListener("click", function () { state.selectedChildId = btn.getAttribute("data-pick-child"); renderFamilyTab(); });
      });
    } else {
      var pairs = hub.pairs || [];
      if (!pairs.length) {
        contentEl.innerHTML = '<div class="empty-note">Add at least one family member above to read pair dynamics.</div>';
        return;
      }
      var activePairId = state.selectedPairId && pairs.some(function (p) { return p.id === state.selectedPairId; }) ? state.selectedPairId : pairs[0].id;
      var pair = pairs.find(function (p) { return p.id === activePairId; }) || pairs[0];
      var pairButtons = pairs.map(function (pr) {
        return '<button type="button" class="chapter-pill' + (pr.id === pair.id ? " is-active" : "") + '" data-pick-pair="' + esc(pr.id) + '">' + esc(pr.label) + "</button>";
      }).join("");
      var comp = pair.companion;

      if (!paid) {
        contentEl.innerHTML =
          '<div class="chapter-strip">' + pairButtons + "</div>" +
          '<h2 class="story-title">' + esc(pair.label) + "</h2>" +
          '<p class="story-meta">' + esc(comp.roleLabel) + " · Behavioral ease " + pair.alignmentIndex + "/100</p>" +
          '<div class="story-prose">' + renderParagraphs((comp.sections[0] && comp.sections[0].paragraphs || []).slice(0, 1)) + "</div>" +
          renderGateCard("Read full pair dynamics", "See every lifetime card seat, communication style, friction map, and shared card dates across your family.");
      } else {
        var pairSecHtml = isAnx
          ? '<div class="story-prose is-anxiety">' + renderSuits(comp.anxiety) + "</div>"
          : comp.sections.map(function (s, idx) {
              return '<div class="' + (idx > 0 ? "divider-block" : "") + '"><h3 class="story-title">' + esc(s.title) + '</h3><div class="story-prose">' + renderParagraphs(s.paragraphs) + "</div></div>";
            }).join("");
        var alerts = (pair.layers.cardology && pair.layers.cardology.sharedAlerts) || [];
        var alertsHtml = alerts.length
          ? '<div class="divider-block"><h3 class="block-heading">Upcoming shared card days for ' + esc(pair.label) + '</h3><div class="calm-date-list">' +
            alerts.slice(0, 4).map(function (a) {
              return '<div class="calm-date-row"><div><div class="calm-date-title">' + esc(shortDateLabel(a.date)) + " (" + a.date + ") · " + formatCardHtml(a.card) + '</div><p class="calm-date-note">' + renderSuits(a.detail) + "</p></div></div>";
            }).join("") + "</div></div>"
          : "";
        contentEl.innerHTML =
          '<div class="chapter-strip">' + pairButtons + "</div>" +
          '<h2 class="story-title">' + esc(pair.label) + "</h2>" +
          '<p class="story-meta">' + esc(comp.roleLabel) + " · Behavioral ease " + pair.alignmentIndex + "/100 · " + renderSuits(pair.personA.name + " (" + pair.personA.birthCard + ") + " + pair.personB.name + " (" + pair.personB.birthCard + ")") + "</p>" +
          pairSecHtml + alertsHtml;
      }
      contentEl.querySelectorAll("[data-pick-pair]").forEach(function (btn) {
        btn.addEventListener("click", function () { state.selectedPairId = btn.getAttribute("data-pick-pair"); renderFamilyTab(); });
      });
    }

    contentEl.querySelectorAll("[data-ask-person]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var nm = btn.getAttribute("data-ask-person");
        var role = btn.getAttribute("data-ask-role");
        if (role === "child") {
          askFromAnywhere("How can I best support " + nm + " right now based on their birth card, current 52-day season, and our parent-child dynamic?");
        } else {
          askFromAnywhere("Tell me about " + nm + " and me. How do our cards connect, what is each of us carrying right now, and what should I keep in mind today?");
        }
      });
    });
    wireGateButtons(contentEl);
  }

  // --- render: TAB 4 HOW IT WORKS + 7x7 SPREAD ATLAS -------------------------

  function openSpreadCardSheet(info, hitCell) {
    if (!info || !hitCell) return;
    var tagsLine = hitCell.tags.length ? " · " + hitCell.tags.map(function (t) { return t.label; }).join(" | ") : "";
    var h = [];
    h.push('<div class="sheet-meta">' + esc(hitCell.positionLabel + tagsLine) + "</div>");
    h.push("<h2>" + formatCardHtml(info.code) + " " + esc(info.name) + "</h2>");
    h.push('<p class="sub">' + renderSuits(info.coreIdentity) + "</p><dl>");
    if (info.sweetSpot) h.push("<dt>Sweet spot</dt><dd>" + renderSuits(info.sweetSpot) + "</dd>");
    if (info.shadow) h.push("<dt>Watch out for</dt><dd>" + renderSuits(info.shadow) + "</dd>");
    if (info.love) h.push("<dt>In relationships</dt><dd>" + renderSuits(info.love) + "</dd>");
    if (info.work) h.push("<dt>In work and money</dt><dd>" + renderSuits(info.work) + "</dd>");
    h.push("</dl>");
    h.push('<div class="sheet-row"><button type="button" class="btn btn-secondary" id="spreadSheetClose">Close</button><button type="button" class="btn btn-accent" id="spreadSheetAsk">Ask about ' + esc(info.name) + "</button></div>");
    $("sheet").dataset.kind = "spread-card";
    $("sheet").innerHTML = h.join("");
    $("scrim").hidden = false;
    $("spreadSheetClose").onclick = closeSheet;
    $("spreadSheetAsk").onclick = function () {
      closeSheet();
      askFromAnywhere("Explain the " + info.name + " (" + hitCell.positionLabel + ") and how it relates to my personal blueprint.");
    };
    $("sheet").scrollTop = 0;
  }

  function highlightSpreadInspector() {
    var el = $("spread-card-inspector");
    if (!el) return;
    el.classList.remove("is-highlighted");
    void el.offsetWidth;
    el.classList.add("is-highlighted");
    if (window.innerWidth > 740) {
      el.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
    setTimeout(function () { el.classList.remove("is-highlighted"); }, 1400);
  }

  function renderGuideTab(fromSpreadClick) {
    var p = state.profile;
    if (!p || !p.companion || !p.companion.howItWorks) return;
    if (!state.spreadAtlas) computeSpreadAtlasLocal();
    var atlas = state.spreadAtlas;
    var hw = p.companion.howItWorks;

    if (atlas) {
      $("guide-spread-intro").textContent = atlas.howPositionsWork;
      var spread = atlas.spreads[state.selectedSpreadKind] || atlas.spreads.life;
      var selCode = state.selectedSpreadCard || (!p.layers.cardology.isJoker ? p.layers.cardology.birthCard.code : "8\u2666");

      var cellHtml = function (cell) {
        var hasOwner = cell.tags.some(function (t) { return t.kind === "owner"; });
        var hasKarma = cell.tags.some(function (t) { return t.kind === "karma" || t.kind === "ruling"; });
        var hasFam = cell.tags.some(function (t) { return t.kind === "family" || t.kind === "child"; });
        var isSel = cell.code === selCode;
        var cardInfo = atlas.cardLibrary[cell.code];
        var ariaName = cardInfo ? cardInfo.name + ", " + cell.positionLabel : cell.positionLabel;
        return (
          '<button type="button" class="spread-cell' + (hasOwner ? " has-owner" : "") + (isSel ? " is-selected" : "") + '" data-spread-card="' + esc(cell.code) + '" aria-label="' + esc(ariaName) + '">' +
          "<span>" + formatCardHtml(cell.code) + "</span>" +
          '<span class="spread-cell-dots">' +
          (hasOwner ? '<span class="dot dot-owner" title="Your Birth Card"></span>' : "") +
          (hasKarma ? '<span class="dot dot-karma" title="Ruling or Karma"></span>' : "") +
          (hasFam ? '<span class="dot dot-family" title="Family Member"></span>' : "") +
          "</span></button>"
        );
      };

      var crownHtml = '<div class="crown-row"><div class="spread-row-hdr">Crown Line</div>' + spread.crown.map(cellHtml).join("") + "</div>";
      var gridHtml =
        '<div class="spread-grid-table"><div></div>' +
        spread.colHeaders.map(function (h) { return '<div class="spread-col-hdr">' + esc(h) + "</div>"; }).join("") +
        spread.rows.map(function (r) { return '<div class="spread-row-hdr">' + esc(r.rowPlanet) + "</div>" + r.cells.map(cellHtml).join(""); }).join("") +
        "</div>";

      var boardEl = $("spread-board");
      boardEl.innerHTML = crownHtml + gridHtml;
      boardEl.querySelectorAll("[data-spread-card]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          state.selectedSpreadCard = btn.getAttribute("data-spread-card");
          renderGuideTab(true);
        });
      });

      var allCells = spread.crown.concat(spread.rows.reduce(function (acc, r) { return acc.concat(r.cells); }, []));
      var hitCell = allCells.find(function (c) { return c.code === selCode; }) || allCells[0];
      var info = atlas.cardLibrary[hitCell.code];
      var tagsHtml = hitCell.tags.length ? " · <strong>" + esc(hitCell.tags.map(function (t) { return t.label; }).join(" | ")) + "</strong>" : "";

      $("spread-card-inspector").innerHTML = info
        ? '<div class="note-label">' + formatCardHtml(info.code) + " " + esc(info.name) + " · " + esc(hitCell.positionLabel) + tagsHtml + "</div>" +
          '<p class="note-copy">' + renderSuits(info.coreIdentity) + "</p>" +
          (info.sweetSpot ? '<p class="note-copy" style="margin-top:8px"><strong>Sweet spot:</strong> ' + renderSuits(info.sweetSpot) + "</p>" : "") +
          (info.shadow ? '<p class="note-copy" style="margin-top:6px"><strong>Watch out for:</strong> ' + renderSuits(info.shadow) + "</p>" : "") + // taste-skill-ignore
          (info.love ? '<p class="note-copy" style="margin-top:6px"><strong>In relationships:</strong> ' + renderSuits(info.love) + "</p>" : "") +
          (info.work ? '<p class="note-copy" style="margin-top:6px"><strong>In work and money:</strong> ' + renderSuits(info.work) + "</p>" : "") +
          '<div style="margin-top:12px"><button type="button" class="btn btn-secondary btn-sm" id="btn-ask-spread-card">Ask companion about ' + esc(info.name) + "</button></div>"
        : '<div class="empty-note">Select a card on the spread above.</div>';

      if ($("btn-ask-spread-card")) {
        $("btn-ask-spread-card").addEventListener("click", function () {
          askFromAnywhere("Explain the " + info.name + " (" + hitCell.positionLabel + ") and how it relates to my personal blueprint.");
        });
      }

      if (fromSpreadClick && info) {
        if (window.innerWidth <= 740) {
          openSpreadCardSheet(info, hitCell);
        }
        highlightSpreadInspector();
      }

      $("guide-rank-groups").innerHTML = atlas.rankGroups.map(function (rg) {
        return '<div class="engine-item"><div class="engine-name" style="margin-bottom:4px">' + esc(rg.title) + '</div><p class="engine-copy">' + esc(rg.meaning) + "</p></div>";
      }).join("");
    }

    $("guide-clockwork").innerHTML = renderSuits(hw.clockworkIntro);

    var activeSuit = state.selectedSuit || hw.suits[0].suit;
    var suitTabs = $("guide-suit-tabs");
    suitTabs.innerHTML = hw.suits.map(function (s) {
      return '<button type="button" class="suit-pill' + (s.suit === activeSuit ? " is-active" : "") + '" data-suit-pick="' + s.suit + '">' + formatCardHtml(s.suit) + " " + esc(s.name) + (s.isBirthSuit ? " (Your suit)" : "") + "</button>";
    }).join("");
    suitTabs.querySelectorAll("[data-suit-pick]").forEach(function (btn) {
      btn.addEventListener("click", function () { state.selectedSuit = btn.getAttribute("data-suit-pick"); renderGuideTab(); });
    });

    var chosenSuit = hw.suits.find(function (s) { return s.suit === activeSuit; }) || hw.suits[0];
    $("guide-suit-detail").innerHTML =
      '<div class="note-label">' + formatCardHtml(chosenSuit.suit) + " " + esc(chosenSuit.name) + " · " + esc(chosenSuit.season) + " · " + esc(chosenSuit.lifeStage) + "</div>" +
      '<p class="note-copy">' + esc(chosenSuit.howItWorks) + "</p>" +
      '<p class="story-meta" style="margin:8px 0 0">Core arena: ' + esc(chosenSuit.domain) + ". Strength in your life spread: " + chosenSuit.countInUserSpread + " points.</p>";

    var pPills = $("guide-planet-pills");
    var pDetail = $("guide-planet-detail");
    if (!hw.lifeSpreadMap.length) {
      pPills.innerHTML = "";
      pDetail.innerHTML = '<div class="empty-note">December 31 Joker sits outside the 7-planet spread map.</div>';
    } else {
      var idx = state.selectedPlanetIdx || 0;
      pPills.innerHTML = hw.lifeSpreadMap.map(function (pl, i) {
        return '<button type="button" class="chapter-pill' + (i === idx ? " is-active" : "") + '" data-life-planet="' + i + '">' + esc(pl.planet) + " " + formatCardHtml(pl.cardCode) + "</button>";
      }).join("");
      pPills.querySelectorAll("[data-life-planet]").forEach(function (btn) {
        btn.addEventListener("click", function () { state.selectedPlanetIdx = Number(btn.getAttribute("data-life-planet")); renderGuideTab(); });
      });
      var chosenPl = hw.lifeSpreadMap[idx] || hw.lifeSpreadMap[0];
      pDetail.innerHTML =
        '<div class="note-label">' + esc(chosenPl.plainName) + " · Your card here: " + formatCardHtml(chosenPl.cardCode) + " " + esc(chosenPl.cardName) + "</div>" +
        '<p class="note-copy">' + esc(chosenPl.meaning) + "</p>" +
        '<p class="note-copy" style="margin-top:8px"><strong>At its best in your life:</strong> ' + renderSuits(chosenPl.light) + "</p>" +
        '<p class="note-copy" style="margin-top:6px"><strong>Watch out for:</strong> ' + renderSuits(chosenPl.shadow) + "</p>";
    }

    $("guide-four-systems").innerHTML = hw.fourSystemsBridge.map(function (item) {
      return '<div class="engine-item"><div class="engine-name" style="margin-bottom:4px">' + esc(item.name) + '</div><p class="engine-copy">' + esc(item.plain) + "</p></div>";
    }).join("");
  }

  // --- render: TAB 5 ASK COMPANION (OpenRouter) & JOURNAL --------------------

  function seats() {
    var a = brainState.app, y = a.year, cur = y.current, wk = a.week.current;
    return [
      { ask: "card for today", seat: "Today", when: a.day.today.weekday + " " + a.day.today.label, n: a.day.today.birth, also: a.day.today.ruling, about: a.copy.daily, now: true },
      { ask: "card for this week", seat: "This week", when: wk.startLabel + " - " + wk.endLabel, n: wk.birth, also: wk.ruling, about: a.copy.weekly + " " + wk.planet + " week: " + wk.domain + "." },
      { ask: cur.planet + " period card", seat: cur.planet, when: cur.startLabel + " - " + cur.endLabel, n: cur.birth, also: cur.ruling, about: cur.frame + " Your 52-day period card.", lib: brainState.lib.periods[cur.index] },
      { ask: "Long Range card, the theme of my year", seat: "Year theme", when: "to " + y.endLabel.split(",")[0], n: y.birth.longRange, about: a.copy.longRange },
      { ask: "Pluto card for this year", seat: "Pluto", when: "this year", n: y.birth.pluto, about: a.copy.pluto },
      { ask: "Result card for this year", seat: "Result", when: "this year", n: y.birth.result, about: a.copy.result },
      { ask: "birth card", seat: "Birth card", when: "lifelong", n: a.identity.birth, about: a.copy.birth },
      { ask: "planetary ruling card", seat: "Ruling card", when: "lifelong", n: a.identity.ruling[0], about: a.copy.ruling },
    ].filter(function (s) { return s.n; });
  }

  function renderStrip() {
    var el = $("strip");
    el.innerHTML = "";
    seats().forEach(function (s) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "tile" + (s.now ? " now" : "");
      b.setAttribute("aria-label", s.seat + ": " + s.n.card.name);
      b.innerHTML = '<div class="seat">' + esc(s.seat) + '</div><div class="code">' + formatCardHtml(s.n.card.code) + '</div><div class="when">' + esc(s.when) + "</div>";
      b.addEventListener("click", function () { openCardSheet(s); });
      el.appendChild(b);
    });
  }

  function openCardSheet(s) {
    var c = s.n.card, h = [];
    h.push('<div class="sheet-meta">' + esc(s.seat) + " · " + esc(s.when) + "</div>");
    h.push("<h2>" + formatCardHtml(c.code) + " " + esc(c.name) + "</h2>");
    h.push('<p class="sub">' + esc(c.title) + ". " + esc(s.about) + "</p><dl>");
    if (s.lib) h.push("<dt>This period</dt><dd>" + renderSuits(s.lib.omenLine) + "</dd>");
    h.push("<dt>In the light</dt><dd>" + renderSuits(s.n.note.light) + "</dd>");
    h.push("<dt>Watch out for</dt><dd>" + renderSuits(s.n.note.shadow) + "</dd>");
    h.push("<dt>Practical dare</dt><dd>" + renderSuits(s.n.note.dare) + "</dd>");
    if (s.lib) h.push("<dt>Practice</dt><dd>" + renderSuits(s.lib.practice) + "</dd>");
    h.push("</dl>");
    if (s.also) h.push('<p class="small-msg">Ruling-card stream: ' + formatCardHtml(s.also.card.code) + " " + esc(s.also.card.name) + ". " + renderSuits(s.also.note.light) + "</p>");
    h.push('<div class="sheet-row"><button type="button" class="btn btn-secondary" id="sheetClose">Close</button><button type="button" class="btn btn-accent" id="sheetAsk">Ask about this</button></div>');
    $("sheet").dataset.kind = "card";
    $("sheet").innerHTML = h.join("");
    $("scrim").hidden = false;
    $("sheetClose").onclick = closeSheet;
    $("sheetAsk").onclick = function () {
      closeSheet();
      askFromAnywhere("Tell me about my " + s.ask + " (" + c.name + "). What does it mean for me right now, and what should I do with it today?");
    };
    $("sheet").scrollTop = 0;
  }

  function todaysMessages() { return history.filter(function (m) { return m.day === today; }); }

  function syncComposer() {
    var inp = $("input");
    var send = $("send");
    var form = $("form");
    var lockedBar = $("chat-locked-bar");
    if (!inp || !me) return;
    var locked = !me.subscribed && freeLeft() === 0;
    inp.disabled = locked;
    if (form) form.classList.toggle("is-locked", locked);
    if (send && !busy) send.disabled = locked;
    if (lockedBar) {
      lockedBar.hidden = !locked;
      if (locked) {
        var total = freeTotal() || 2;
        var price = me.billing ? me.billing.price : "$20 a month";
        $("chat-locked-title").textContent = "You've used your " + (total === 1 ? "free question" : total + " free questions");
        $("chat-locked-cta").textContent = "View membership (" + price + ")";
      }
    }
    if (me.subscribed) inp.placeholder = "Ask anything about your cards, cycles, or family...";
    else if (freeLeft() === 1) inp.placeholder = "Ask anything... (1 free left)";
    else if (freeLeft() > 1) inp.placeholder = "Ask anything... (" + freeLeft() + " free)";
    else inp.placeholder = "You've used your " + (freeTotal() || 2) + " free questions";
  }

  function makeTrialBanner() {
    var pw = document.createElement("button");
    pw.type = "button";
    var left = freeLeft();
    if (left > 0) {
      pw.className = "trial-banner is-trial";
      pw.innerHTML = "<b>" + (left === 1 ? "1 free sample question left" : left + " free sample questions included") + "</b><span>Tap a prompt below or ask your own · full companion access is " + esc(me.billing.price) + "</span>";
    } else {
      pw.className = "trial-banner is-locked";
      pw.innerHTML = "<b>" + (freeTotal() > 0 ? "Keep asking your cards" : "Ask your cards anything") + "</b><span>" + esc(me.billing.price) + " · up to " + me.billing.dailyLimit + " questions a day · cancel anytime</span>";
    }
    pw.addEventListener("click", openPaywall);
    return pw;
  }

  function appendUpgradeBanner() {
    var log = $("log");
    if (!log || !me || me.subscribed || freeLeft() > 0) return;
    var old = log.querySelector(".trial-end");
    if (old) old.remove();
    var pw = makeTrialBanner();
    pw.classList.add("trial-end");
    log.appendChild(pw);
    requestAnimationFrame(function () { log.scrollTop = log.scrollHeight; });
  }

  function renderLog() {
    var log = $("log");
    log.innerHTML = "";
    syncComposer();
    var a = brainState.app, t = a.day.today.birth.card, p = a.year.current;
    if (!todaysMessages().length) {
      if (!me.subscribed && freeLeft() > 0) {
        var left = freeLeft();
        var deck = document.createElement("div");
        deck.className = "ask-deck hello";
        var q1 = "What is my strongest opening today with the " + t.name + " (" + t.code + ") in my " + p.planet + " chapter?";
        var q2 = "Where am I most likely to trip myself up in this " + p.planet + " chapter, and how do I play it clean?";
        deck.innerHTML =
          '<div class="ask-deck-head">' +
          '<span class="ask-deck-card" aria-hidden="true">' + formatCardHtml(t.code) + "</span>" +
          "<div>" +
          '<h2 class="ask-deck-title">Today is a ' + esc(t.name) + " day</h2>" +
          '<p class="ask-deck-sub">In your ' + esc(p.planet) + " chapter (" + formatCardHtml(p.birth.card.code) + ") through " + esc(p.endLabel) + " — " + left + " free " + (left === 1 ? "question" : "questions") + " included.</p>" +
          "</div></div>" +
          '<p class="ask-deck-label">Start with one of these two questions, or type your own below</p>' +
          '<div class="ask-starter-list">' +
          '<button type="button" class="ask-starter idea" data-q="' + esc(q1) + '">' + esc(q1) + "</button>" +
          '<button type="button" class="ask-starter idea" data-q="' + esc(q2) + '">' + esc(q2) + "</button>" +
          "</div>" +
          '<div class="ask-deck-foot"><span>Full daily AI companion (up to ' + me.billing.dailyLimit + " questions/day): " + esc(me.billing.price) + '</span><button type="button" class="ask-upgrade-link js-open-paywall">View membership</button></div>';
        deck.querySelectorAll(".ask-starter").forEach(function (b) {
          b.addEventListener("click", function () { ask(b.getAttribute("data-q")); });
        });
        wireGateButtons(deck);
        log.appendChild(deck);
      } else {
        var hello = document.createElement("div");
        hello.className = "hello";
        hello.innerHTML = "<h2>Today is a " + formatCardHtml(t.code) + " " + esc(t.name) + " day.</h2><p>You're in your " + esc(p.planet) + " period (" + formatCardHtml(p.birth.card.code) + ") until " + esc(p.endLabel) + ". Ask me anything about your blueprint, timing, money, or family.</p>";
        if (canAsk()) {
          var ideas = document.createElement("div");
          ideas.className = "ideas";
          [
            "What should I focus on with today's card and 52-day chapter?",
            "What should I watch out for this week?",
            "Is this a good season to push on money and business?",
            "How should I handle a key family conversation today?",
            "What are my strongest open days coming up this month?",
          ].forEach(function (q) {
            var b = document.createElement("button");
            b.type = "button";
            b.className = "idea";
            b.textContent = q;
            b.addEventListener("click", function () { ask(q); });
            ideas.appendChild(b);
          });
          hello.appendChild(ideas);
        }
        log.appendChild(hello);
      }
    }
    var last = null;
    history.forEach(function (m) {
      if (m.day !== last) {
        var d = document.createElement("div");
        d.className = "day-divider";
        d.textContent = m.day === today ? "Today" : m.day;
        log.appendChild(d);
        last = m.day;
      }
      addBubble(m.role, m.content);
    });
    if (todaysMessages().length && !me.subscribed && freeLeft() === 0) appendUpgradeBanner();
    log.scrollTop = log.scrollHeight;
  }

  function addBubble(role, content) {
    var row = document.createElement("div");
    row.className = "msg " + (role === "user" ? "user" : "bot");
    var b = document.createElement("div");
    b.className = "bubble";
    if (role === "user") b.textContent = content; else b.innerHTML = md(content);
    row.appendChild(b);
    $("log").appendChild(row);
    return b;
  }

  function setBusy(v) {
    busy = v;
    var s = $("send");
    s.textContent = v ? "Stop" : "Send";
    s.setAttribute("aria-label", v ? "Stop" : "Send");
    if (v) {
      s.disabled = false;
    } else {
      syncComposer();
    }
  }

  function askFromAnywhere(question) {
    switchView("ask");
    switchAskTab("chat");
    ask(question);
  }

  function ask(text) {
    text = String(text || "").trim();
    if (!text || busy || !me) return;
    if (!canAsk()) { openPaywall(); return; }
    refreshDay();
    var hello = $("log").querySelector(".hello");
    if (hello) hello.remove();
    var oldEnd = $("log").querySelector(".trial-end");
    if (oldEnd) oldEnd.remove();
    if (!todaysMessages().length) {
      var d = document.createElement("div");
      d.className = "day-divider";
      d.textContent = "Today";
      $("log").appendChild(d);
    }
    history.push({ role: "user", content: text, day: today });
    addBubble("user", text);
    $("input").value = "";
    grow();
    runChat(text);
  }

  function runChat(text) {
    var bubble = addBubble("assistant", "");
    bubble.innerHTML =
      '<div class="ai-loading" role="status" aria-live="polite">' +
      '<div class="ai-loading-card" aria-hidden="true"><span class="ai-card-diamond">&#9670;</span></div>' +
      '<div class="ai-loading-body">' +
      '<div class="ai-loading-title">Reading your Card Blueprint\u2026</div>' +
      '<div class="ai-shimmer-track" aria-hidden="true"><div class="ai-shimmer-bar"></div></div>' +
      '<div class="ai-loading-sub">Checking your Birth Card, 52-day chapter, and today\'s cards</div>' +
      "</div></div>";
    var log = $("log");
    log.scrollTop = log.scrollHeight;
    setBusy(true);
    notice("");
    ctrl = new AbortController();
    var got = "", failed = null;

    function paint() {
      var stick = log.scrollHeight - log.scrollTop - log.clientHeight < 80;
      if (got) bubble.innerHTML = md(got);
      if (stick) log.scrollTop = log.scrollHeight;
    }

    function onEvent(name, data) {
      if (name === "text") { got += data.delta || ""; paint(); }
      else if (name === "done" && data && typeof data.freeRemaining === "number" && me && me.billing) {
        me.billing.freeRemaining = data.freeRemaining;
      } else if (name === "error") {
        failed = data.message || "Something went wrong.";
      }
    }

    fetch("/api/chat", {
      method: "POST",
      credentials: "same-origin",
      signal: ctrl.signal,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ message: text, today: today, voice: state.voice }),
    })
      .then(function (res) {
        if (!res.ok || !res.body) {
          return res.json().catch(function () { return {}; }).then(function (d) {
            if (res.status === 401) { me = null; showAuth("login", "Your session ended. Sign in again."); }
            if (res.status === 402) {
              me.subscribed = false;
              if (me.billing) me.billing.freeRemaining = 0;
              syncComposer();
              renderBlueprintTab();
              renderCyclesTab();
              renderJournalPane();
              if (state.familyHub) renderFamilyTab();
              openPaywall();
            }
            throw new Error(d.error || "That didn't go through.");
          });
        }
        var reader = res.body.getReader(), dec = new TextDecoder(), buf = "";
        function pump() {
          return reader.read().then(function (r) {
            if (r.done) return;
            buf += dec.decode(r.value, { stream: true });
            var cut;
            while ((cut = buf.indexOf("\n\n")) >= 0) {
              var chunk = buf.slice(0, cut), name = "message", data = "";
              buf = buf.slice(cut + 2);
              chunk.split("\n").forEach(function (l) {
                if (l.indexOf("event:") === 0) name = l.slice(6).trim();
                else if (l.indexOf("data:") === 0) data += l.slice(5).trim();
              });
              try { onEvent(name, JSON.parse(data)); } catch (_e) {}
            }
            return pump();
          });
        }
        return pump();
      })
      .then(function () { if (failed) throw new Error(failed); if (!got.trim()) throw new Error("No answer came back."); })
      .then(function () {
        bubble.innerHTML = md(got);
        history.push({ role: "assistant", content: got.trim(), day: today });
        syncComposer();
        if (!me.subscribed && freeLeft() === 0) {
          appendUpgradeBanner();
          renderBlueprintTab();
          renderCyclesTab();
          renderJournalPane();
          if (state.familyHub) renderFamilyTab();
        }
      })
      .catch(function (e) {
        if (ctrl.signal.aborted) {
          if (got.trim()) { bubble.innerHTML = md(got); history.push({ role: "assistant", content: got.trim(), day: today }); }
          else bubble.parentNode.remove();
          return;
        }
        if (got.trim()) history.push({ role: "assistant", content: got.trim(), day: today });
        bubble.innerHTML = (got ? md(got) : "") + '<div class="err-text">' + esc((e && e.message) || "That didn't go through.") + "</div>";
        var r = document.createElement("button");
        r.type = "button";
        r.className = "btn btn-secondary btn-sm retry-btn";
        r.textContent = "Try again";
        r.addEventListener("click", function () { if (busy) return; bubble.parentNode.remove(); runChat(text); });
        bubble.appendChild(r);
      })
      .then(function () { setBusy(false); log.scrollTop = log.scrollHeight; });
  }

  // --- Discovery Journal (D1) ------------------------------------------------

  function loadJournal() {
    return api("/api/journal").then(function (d) {
      state.journal = d.entries || [];
      renderJournalPane();
    }).catch(function () {});
  }

  function renderJournalPrompt() {
    var p = state.profile;
    if (!p || !p.companion) return;
    var ch = p.companion.rightNow.currentChapter;
    var prompt = (ch && ch.reflection) || "What pattern showed up clearly for you today, and how did you respond?";
    $("journal-prompt-text").innerHTML = renderSuits(prompt);
  }

  function renderJournalPane() {
    renderJournalPrompt();
    var paid = hasFullAccess();
    var form = $("journal-form");
    var gate = $("journal-gate-slot");
    var box = $("journal-entries-list");

    if (!paid) {
      form.hidden = true;
      gate.innerHTML = renderGateCard("Save your personal discovery journal", "Capture reflections auto-tagged with your date, daily card, and 52-day chapter, synced across all your devices.");
      wireGateButtons(gate);
      box.innerHTML = '<div class="empty-note">Your saved reflections will appear here once full membership is active.</div>';
      return;
    }

    form.hidden = false;
    gate.innerHTML = "";
    if (!state.journal.length) {
      box.innerHTML = '<div class="empty-note">No reflections saved yet. Write your first note above to track patterns across cycles.</div>';
      return;
    }

    box.innerHTML = state.journal.map(function (e) {
      return (
        '<div class="engine-item"><div class="engine-head"><div class="engine-title-group">' +
        '<span class="engine-name">' + esc(shortDateLabel(e.entry_date)) + " (" + esc(e.entry_date) + ")</span>" +
        (e.card_code ? "<span>" + formatCardHtml(e.card_code) + "</span>" : "") +
        (e.period_label ? '<span class="engine-role">' + esc(e.period_label) + "</span>" : "") +
        '</div><button type="button" class="roster-remove" data-del-journal="' + esc(e.id) + '" aria-label="Delete note">Delete</button></div>' +
        (e.prompt ? '<div class="engine-sub">Prompt: ' + renderSuits(e.prompt) + "</div>" : "") +
        '<p class="engine-copy">' + esc(e.body) + "</p></div>"
      );
    }).join("");

    box.querySelectorAll("[data-del-journal]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-del-journal");
        api("/api/journal/" + id, "DELETE").then(function (d) {
          state.journal = d.entries || [];
          renderJournalPane();
        }).catch(function () {});
      });
    });
  }

  // --- Paywall & Account Modal Sheets ----------------------------------------

  function closeSheet() { $("scrim").hidden = true; }

  function openPaywall() {
    var sh = $("sheet");
    sh.dataset.kind = "paywall";
    var usedUp = !me.subscribed && freeTotal() > 0 && freeLeft() === 0;
    var heading = usedUp ? "Keep asking your AI companion" : "Your Daily AI Companion";
    var lead = usedUp
      ? "You've used your " + (freeTotal() === 1 ? "free question" : freeTotal() + " free questions") + ". Subscribe for unlimited daily access (up to " + me.billing.dailyLimit + " questions/day) to your personal Card Blueprints AI."
      : "An always-on AI companion built around your live Cardology blueprint, plus full chapters, monthly forecasts, and family guides.";
    sh.innerHTML =
      '<div class="sheet-meta">Membership</div><h2>' + esc(heading) + "</h2>" +
      '<p class="sub">' + esc(lead) + "</p>" +
      '<div class="price-box"><b></b><span></span></div>' +
      '<ul class="perks">' +
      "<li><strong>Daily AI companion</strong> (up to " + me.billing.dailyLimit + " questions/day) wired directly to your live cards and 52-day chapters</li>" +
      "<li>All 4 personal blueprint chapters (Personality, Money &amp; Business, Purpose &amp; Karma, Your Card System)</li>" +
      "<li>Ongoing Monthly Readings, Life Eras for any age (0 to 89), and 30/60/90-day date scanner</li>" +
      "<li>Whole-household Family Hub, Child Support Playbook, and synced Discovery Journal</li>" +
      "<li>Cancel anytime</li></ul>" +
      '<p class="small-msg err" id="pwMsg"></p>' +
      '<div class="sheet-row"><button type="button" class="btn btn-secondary" id="pwClose">Not now</button><a class="btn btn-accent" id="pwGo" rel="noopener">Subscribe</a></div>' +
      '<p class="small-msg">Payment is handled securely by Stripe. Your Birth Card summary, today\'s card, spread atlas, and family list stay free.</p>' +
      '<p class="legal"><a href="/terms">Terms of Service</a> &middot; <a href="/privacy">Privacy Policy</a></p>';
    sh.querySelector(".price-box b").textContent = me.billing.price;
    sh.querySelector(".price-box span").textContent = "Up to " + me.billing.dailyLimit + " AI questions a day";
    $("pwClose").onclick = closeSheet;
    if (me.billing.payUrl) $("pwGo").href = me.billing.payUrl;
    else { $("pwGo").removeAttribute("href"); $("pwGo").style.opacity = ".5"; $("pwMsg").textContent = "Subscriptions aren't open yet. Check back soon."; }
    $("scrim").hidden = false;
    sh.scrollTop = 0;
  }

  function confirmPayment() {
    var tries = 0;
    notice("Confirming your payment...");
    (function poll() {
      api("/api/me").then(function (d) {
        if (d.user && d.user.subscribed) {
          me = d.user;
          notice("");
          closeSheet();
          renderAllSignedIn();
          loadJournal();
          return;
        }
        if (++tries < 10) setTimeout(poll, 2000);
        else notice("Your payment is still processing. Reload in a minute; if it hasn't activated, reply to your Stripe receipt.");
      }).catch(function () { notice(""); });
    })();
  }

  function openAccount() {
    var sh = $("sheet");
    sh.dataset.kind = "account";
    sh.innerHTML =
      '<div class="sheet-meta">Account</div><h2></h2><p class="sub"></p>' +
      '<h3>Membership</h3><p class="small-msg" id="acSub" style="margin:0 0 10px"></p><div class="sheet-stack" id="acBill"></div>' +
      '<h3>Companion data</h3><div class="sheet-stack"><button type="button" class="btn btn-secondary" id="acClear">Clear chat history</button><button type="button" class="btn btn-secondary" id="acOut">Sign out</button></div>' +
      '<h3>Legal</h3><div class="sheet-stack"><a class="btn btn-secondary" href="/terms">Terms of Service</a><a class="btn btn-secondary" href="/privacy">Privacy Policy</a></div>' +
      '<h3>Delete account</h3><p class="small-msg" style="margin:0 0 10px">Removes your account, family list, journal, and chat history permanently.</p>' +
      '<form class="auth-form" id="acDel"><label class="field"><span class="field-label">Your password</span><input id="acPw" type="password" autocomplete="current-password" required></label><button type="submit" class="btn btn-primary">Delete my account</button></form>' +
      '<p class="small-msg err" id="acMsg"></p><div class="sheet-row"><button type="button" class="btn btn-secondary" id="acClose">Close</button></div>';

    sh.querySelector("h2").textContent = me.name;
    sh.querySelector(".sub").textContent = me.email + " · born " + brainState.app.birthdateDisplay;

    var renew = me.renews ? new Date(me.renews * 1000).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "";
    var freeNote = freeTotal() > 0 ? (freeLeft() > 0 ? " (" + freeLeft() + " free " + (freeLeft() === 1 ? "question" : "questions") + " left)" : " (" + freeTotal() + " of " + freeTotal() + " free questions used)") : "";

    if (me.lifetime) {
      $("acSub").textContent = "Lifetime member: full companion access with no recurring billing.";
    } else if (!me.billing.required) {
      $("acSub").textContent = "No subscription needed right now.";
    } else if (me.subscribed) {
      $("acSub").textContent = "Active: " + me.billing.price + ", up to " + me.billing.dailyLimit + " AI questions a day." + (renew ? " Current period ends " + renew + "." : "");
    } else if (me.status === "past_due") {
      $("acSub").textContent = "Your last payment didn't go through. Update your card to keep full access.";
    } else {
      $("acSub").textContent = "Not subscribed" + freeNote + ". Full companion access is " + me.billing.price + ".";
    }

    if (me.billing.required && !me.subscribed) {
      var sb = document.createElement("button");
      sb.type = "button";
      sb.className = "btn btn-accent";
      sb.textContent = "Subscribe";
      sb.onclick = openPaywall;
      $("acBill").appendChild(sb);
    }
    if (!me.lifetime && me.billing.portalUrl && me.status !== "none") {
      var pl = document.createElement("a");
      pl.className = "btn btn-secondary";
      pl.href = me.billing.portalUrl;
      pl.rel = "noopener";
      pl.textContent = "Manage or cancel subscription";
      $("acBill").appendChild(pl);
    }
    if (!me.lifetime && me.canCancelDirectly) {
      var cb = document.createElement("button");
      cb.type = "button";
      cb.id = "acCancelDirect";
      cb.className = "btn btn-danger";
      cb.textContent = "Cancel subscription directly";
      cb.onclick = function () {
        if (!cb.dataset.sure) {
          cb.dataset.sure = "1";
          cb.textContent = "Tap again to confirm cancellation";
          return;
        }
        cb.disabled = true;
        api("/api/subscription/cancel", "POST").then(function (d) {
          if (d.user) me = d.user;
          renderAllSignedIn();
          openAccount();
        }).catch(function (e) {
          cb.disabled = false;
          delete cb.dataset.sure;
          cb.textContent = "Cancel subscription directly";
          $("acMsg").textContent = e.message;
        });
      };
      $("acBill").appendChild(cb);
    }

    $("acClose").onclick = closeSheet;
    $("acClear").onclick = function () {
      var b = $("acClear");
      if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "Tap again to clear everything"; return; }
      if (busy && ctrl) ctrl.abort();
      api("/api/messages", "DELETE").then(function () { history = []; renderLog(); closeSheet(); }).catch(function (e) { $("acMsg").textContent = e.message; });
    };
    $("acOut").onclick = function () {
      api("/api/logout", "POST").catch(function () {}).then(function () { me = null; closeSheet(); showAuth("login"); });
    };
    $("acDel").addEventListener("submit", function (ev) {
      ev.preventDefault();
      api("/api/account", "DELETE", { password: $("acPw").value }).then(function () {
        me = null;
        closeSheet();
        showAuth("signup", "Your account and data were deleted.");
      }).catch(function (e) { $("acMsg").textContent = e.message; });
    });

    $("scrim").hidden = false;
    sh.scrollTop = 0;
  }

  // --- Navigation & View Switching -------------------------------------------

  function switchView(viewName) {
    collapseProfileDrawer();
    state.view = viewName;
    document.querySelectorAll(".view").forEach(function (sec) {
      var active = sec.id === "view-" + viewName;
      sec.hidden = !active;
      sec.classList.toggle("is-active", active);
    });
    document.querySelectorAll(".nav-link").forEach(function (btn) {
      btn.classList.toggle("is-active", btn.getAttribute("data-view") === viewName);
    });
    if (viewName === "cycles") {
      if (state.cycTab === "month" && !state.monthly) { computeMonthlyLocal(); renderMonthlyPane(); }
      if (state.cycTab === "eras" && !state.era) { computeEraLocal(state.eraAge); renderEraPane(); }
      if (state.cycTab === "dates" && !state.scan) { computeScanLocal(); renderBestDates(); }
    }
    if (viewName === "family") {
      if (!state.familyHub) computeFamilyHubLocal();
      else renderFamilyTab();
    }
    if (viewName === "guide") {
      renderGuideTab();
    }
    if (viewName === "ask") {
      if (state.askTab === "journal") renderJournalPane();
      else {
        var log = $("log");
        if (log) log.scrollTop = log.scrollHeight;
      }
    }
  }

  function switchBlueprintTab(tab) {
    collapseProfileDrawer();
    state.bpTab = tab;
    document.querySelectorAll("[data-bp-tab]").forEach(function (btn) {
      var on = btn.getAttribute("data-bp-tab") === tab;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-selected", String(on));
    });
    renderBlueprintTab();
  }

  function switchCyclesTab(tab) {
    collapseProfileDrawer();
    state.cycTab = tab;
    document.querySelectorAll("[data-cyc-tab]").forEach(function (btn) {
      var on = btn.getAttribute("data-cyc-tab") === tab;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-selected", String(on));
    });
    document.querySelectorAll(".cyc-pane").forEach(function (pane) {
      pane.hidden = pane.id !== "cyc-pane-" + tab;
    });
    if (tab === "month") { if (!state.monthly) computeMonthlyLocal(); renderMonthlyPane(); }
    if (tab === "eras") { if (!state.era) computeEraLocal(state.eraAge); renderEraPane(); }
    if (tab === "dates") { if (!state.scan) computeScanLocal(); renderBestDates(); }
  }

  function switchFamilyTab(tab) {
    collapseProfileDrawer();
    state.famTab = tab;
    document.querySelectorAll("[data-fam-tab]").forEach(function (btn) {
      var on = btn.getAttribute("data-fam-tab") === tab;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-selected", String(on));
    });
    renderFamilyTab();
  }

  function switchAskTab(tab) {
    collapseProfileDrawer();
    state.askTab = tab;
    document.querySelectorAll("[data-ask-tab]").forEach(function (btn) {
      var on = btn.getAttribute("data-ask-tab") === tab;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-selected", String(on));
    });
    document.querySelectorAll(".ask-pane").forEach(function (pane) {
      pane.hidden = pane.id !== "ask-pane-" + tab;
    });
    if (tab === "journal") renderJournalPane();
  }

  function renderAllSignedIn() {
    renderIdentityBar();
    renderBlueprintTab();
    renderCyclesTab();
    renderStrip();
    renderLog();
    if (state.familyHub) renderFamilyTab();
    if (state.view === "guide") renderGuideTab();
    renderJournalPane();
  }

  function refreshDay() {
    var d = localTodayIso();
    if (d === today && brainState && state.profile) return false;
    today = d;
    if (!state.date) state.date = today;
    if (!state.yearMonth) state.yearMonth = today.slice(0, 7);
    brainState = B.build(today);
    recomputeLocalProfile();
    renderAllSignedIn();
    recomputePeople();
    return true;
  }

  // --- Handoff from cardblueprints.com ---------------------------------------

  var handoff = (function () {
    var m = document.cookie.match(/(?:^|;\s*)cb_start=([^;]*)/);
    if (!m) return null;
    document.cookie = "cb_start=; Path=/; Max-Age=0; SameSite=Lax" + (location.protocol === "https:" ? "; Secure" : "");
    var raw = "";
    try { raw = decodeURIComponent(m[1]); } catch (_e) { return null; }
    var i = raw.indexOf("|"), bd = i < 0 ? raw : raw.slice(0, i), q = i < 0 ? "" : raw.slice(i + 1);
    return /^\d{4}-\d{2}-\d{2}$/.test(bd) ? { bd: bd, q: q.slice(0, 200) } : null;
  })();

  function useHandoffQuestion() {
    if (!handoff || !handoff.q) return;
    var q = handoff.q;
    handoff = null;
    switchView("ask");
    switchAskTab("chat");
    var t = $("input");
    t.value = q;
    grow();
    try { t.focus(); } catch (_e) {}
  }

  // --- Auth & Birthday-First Onboarding --------------------------------------

  var authMode = "signup";
  var authSubmitting = false;
  var teaserBirthdate = "";

  function setAuthLoading(isLoading) {
    var btn = $("authGo");
    var up = authMode === "signup";
    authSubmitting = isLoading;
    btn.disabled = isLoading;
    btn.classList.toggle("is-loading", isLoading);
    if (isLoading) {
      btn.setAttribute("aria-busy", "true");
      btn.innerHTML = '<span class="btn-spinner" aria-hidden="true"></span><span>' + (up ? "Creating your blueprint\u2026" : "Signing in\u2026") + "</span>";
    } else {
      btn.removeAttribute("aria-busy");
      btn.textContent = up ? "Create account" : "Sign in";
    }
  }

  function renderBirthdayTeaser(birthdateIso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(birthdateIso || "")) return;
    teaserBirthdate = birthdateIso;
    var p = Q.computeQuadProfile({
      birthdate: birthdateIso,
      targetDate: localTodayIso(),
      fullName: "You",
      intent: "general",
    });
    var c = p.layers.cardology;
    var b = p.layers.earthBranches;
    var a = p.layers.astrology.natal;
    var n = p.layers.numerology;
    var cf = p.confluence;

    var badgeHtml = c.isJoker ? "Joker" : formatCardHtml(c.birthCard.code);
    var cardLabel = c.isJoker ? "December 31 Joker" : c.birthCard.name + " (" + c.birthCard.code + ")";
    var cardTitle = c.isJoker ? "Outside the 52-card solar grid" : (c.birthCard.title || "Your Birth Card");
    var rulingLabel = c.isJoker ? "Outside 52-card grid" : (c.primaryRuling ? c.primaryRuling.name + " (" + c.primaryRuling.code + ")" : cardLabel);
    var chapterLabel = c.isJoker ? "Outside 52-card grid" : (c.currentPeriod.planet + " (" + c.currentPeriod.birth.code + ")");
    var todayCardLabel = c.isJoker ? "December 31 Joker" : (c.today.birth.name + " (" + c.today.birth.code + ")");
    var hookCopy = c.isJoker
      ? "December 31 sits outside the 52-card solar grid as the Joker, giving you wide adaptability across every season."
      : (c.birthCard.sweetSpot || (cf.grounded && cf.grounded.doToday) || "");

    var resEl = $("teaserResult");
    resEl.innerHTML =
      '<div class="teaser-head">' +
      '<div class="teaser-card-id">' +
      '<span class="teaser-badge">' + badgeHtml + "</span>" +
      '<div><div class="teaser-card-name">' + renderSuits(cardLabel) + '</div><div class="teaser-card-title">' + esc(cardTitle) + "</div></div>" +
      "</div>" +
      '<span class="' + verdictPillClass(cf.verdict.id) + '">' + esc(cf.verdict.label) + " " + cf.score + "/100</span>" +
      "</div>" +
      '<div class="teaser-grid">' +
      '<div class="teaser-cell"><div class="teaser-cell-label">Birth Card</div><div class="teaser-cell-val">' + renderSuits(cardLabel) + "</div></div>" +
      '<div class="teaser-cell"><div class="teaser-cell-label">Planetary Ruling Card</div><div class="teaser-cell-val">' + renderSuits(rulingLabel) + "</div></div>" +
      '<div class="teaser-cell"><div class="teaser-cell-label">Active 52-Day Chapter</div><div class="teaser-cell-val">' + renderSuits(chapterLabel) + "</div></div>" +
      '<div class="teaser-cell"><div class="teaser-cell-label">Today\'s Card</div><div class="teaser-cell-val">' + renderSuits(todayCardLabel) + "</div></div>" +
      "</div>" +
      (hookCopy ? '<p class="teaser-hook">' + renderSuits(hookCopy) + "</p>" : "") +
      '<div class="teaser-foot">' +
      '<span class="small-msg" style="margin:0">Today\'s card score: <strong>' + esc(cf.verdict.label) + " " + cf.score + "/100</strong></span>" +
      '<button type="button" id="teaserChangeBtn" class="teaser-change-btn">Change birthday</button>' +
      "</div>";

    $("teaserChangeBtn").addEventListener("click", function () {
      teaserBirthdate = "";
      showAuth("signup");
      try { $("tBirth").focus(); } catch (_e) {}
    });

    $("aBirth").value = birthdateIso;
    $("tBirth").value = birthdateIso;
    $("teaserStep").hidden = true;
    resEl.hidden = false;
    $("authFormWrap").hidden = false;
    $("saveBlueprintHead").hidden = false;
    $("authTitle").textContent = "Your Card Blueprint preview";
    $("authSub").hidden = true;
    var cardEl = document.querySelector(".auth-card");
    if (cardEl) cardEl.classList.add("has-teaser");
  }

  function showAuth(mode, note) {
    authMode = mode || authMode;
    var up = authMode === "signup";
    setAuthLoading(false);
    $("boot").hidden = true;
    $("app").hidden = true;
    $("auth").hidden = false;
    $("fName").hidden = $("fBirth").hidden = !up;
    $("aName").required = $("aBirth").required = up;
    $("aPass").autocomplete = up ? "new-password" : "current-password";
    $("authGo").textContent = up ? "Create account" : "Sign in";
    $("authSwap").textContent = up ? "I already have an account" : "Create a new account";
    $("authMsg").textContent = note || "";
    $("authMsg").className = "small-msg" + (note && /ended|match|already|needs|18|Joker|characters/.test(note) ? " err" : "");
    var maxDate = localTodayIso();
    $("aBirth").max = maxDate;
    $("tBirth").max = maxDate;
    $("authPrice").hidden = !up;

    var cardEl = document.querySelector(".auth-card");
    if (up) {
      var prefill = teaserBirthdate || (handoff && handoff.bd) || "";
      if (prefill) {
        renderBirthdayTeaser(prefill);
      } else {
        $("authTitle").textContent = "Enter your birthday";
        $("authSub").hidden = false;
        $("authSub").textContent = "Get an instant free preview of your Birth Card, Planetary Ruling Card, active 52-day chapter, and today's card.";
        $("teaserStep").hidden = false;
        $("teaserResult").hidden = true;
        $("authFormWrap").hidden = true;
        $("saveBlueprintHead").hidden = true;
        if (cardEl) cardEl.classList.remove("has-teaser");
      }
    } else {
      $("authTitle").textContent = "Welcome back";
      $("authSub").hidden = false;
      $("authSub").textContent = "Sign in to open your blueprint and companion.";
      $("teaserStep").hidden = true;
      $("teaserResult").hidden = true;
      $("authFormWrap").hidden = false;
      $("saveBlueprintHead").hidden = true;
      if (cardEl) cardEl.classList.remove("has-teaser");
    }
  }

  function start(user) {
    me = user;
    history = [];
    plist = [];
    ppl = { people: [], alerts: [], errors: [] };
    brainState = null;
    today = "";
    state.voice = me.voice === "anxiety" ? "anxiety" : "grounded";
    state.date = localTodayIso();
    state.yearMonth = state.date.slice(0, 7);
    state.selectedPeriodIdx = null;
    state.selectedSuit = null;
    state.eraAge = null;
    state.monthly = null;
    state.era = null;
    state.scan = null;
    state.familyHub = null;
    state.spreadAtlas = null;

    B = window.makeBrain(CB, me.birthdate, me.name, {
      quad: Q,
      birthTime: me.birthTime || "",
      birthCity: me.birthCity || "",
      voice: state.voice,
    });

    $("inp-name").value = me.name || "";
    $("inp-date").value = state.date;
    if ($("inp-time")) $("inp-time").value = me.birthTime || "";
    if ($("inp-city")) $("inp-city").value = me.birthCity || "";
    $("inp-month").value = state.yearMonth;
    $("pDate").max = state.date;
    collapseProfileDrawer();
    syncVoiceButtons();

    $("boot").hidden = true;
    $("auth").hidden = true;
    $("app").hidden = false;
    switchView("ask");

    try {
      refreshDay();
      renderAlerts();
    } catch (e) {
      notice("The card engine failed to load: " + ((e && e.message) || e));
      return;
    }

    setBusy(false);
    api("/api/messages").then(function (d) { history = d.messages || []; renderLog(); }).catch(function () {});
    loadPeople();
    loadJournal();
    useHandoffQuestion();

    if (/[?&]paid=1/.test(location.search)) {
      try { window.history.replaceState(null, "", location.pathname); } catch (_e) {}
      if (!me.subscribed) confirmPayment();
    }
  }

  // --- Event wiring ----------------------------------------------------------

  function grow() {
    var t = $("input");
    t.style.height = "auto";
    t.style.height = Math.min(t.scrollHeight + 2, 132) + "px";
  }

  function initEvents() {
    $("authSwap").addEventListener("click", function () { showAuth(authMode === "signup" ? "login" : "signup"); });
    $("teaserForm").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var bd = $("tBirth").value;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(bd)) return;
      $("authMsg").textContent = "";
      renderBirthdayTeaser(bd);
    });
    $("authForm").addEventListener("submit", function (ev) {
      ev.preventDefault();
      if (authSubmitting) return;
      var up = authMode === "signup";
      var body = { email: $("aEmail").value.trim(), password: $("aPass").value };
      if (up) { body.name = $("aName").value.trim(); body.birthdate = $("aBirth").value; }
      setAuthLoading(true);
      $("authMsg").textContent = "";
      api(up ? "/api/signup" : "/api/login", "POST", body)
        .then(function (d) {
          $("aPass").value = "";
          teaserBirthdate = "";
          setAuthLoading(false);
          start(d.user);
        })
        .catch(function (e) {
          setAuthLoading(false);
          $("authMsg").textContent = e.message;
          $("authMsg").className = "small-msg err";
        });
    });
    $("chat-locked-cta").addEventListener("click", openPaywall);

    document.querySelectorAll("[data-view]").forEach(function (btn) {
      btn.addEventListener("click", function () { switchView(btn.getAttribute("data-view")); });
    });
    document.querySelector("[data-nav='ask']").addEventListener("click", function (e) {
      e.preventDefault();
      switchView("ask");
    });

    document.querySelectorAll("[data-voice]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.voice = btn.getAttribute("data-voice");
        syncVoiceButtons();
        if (me) {
          me.voice = state.voice;
          api("/api/profile", "PATCH", { voice: state.voice }).catch(function () {});
        }
        renderBlueprintTab();
        renderCyclesTab();
        if (state.familyHub) renderFamilyTab();
      });
    });

    $("accountBtn").addEventListener("click", openAccount);
    $("alertbar").addEventListener("click", function () { switchView("family"); });
    $("scrim").addEventListener("click", function (e) { if (e.target === $("scrim")) closeSheet(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeSheet(); });

    // Profile drawer (birth time / city / reading date)
    var drawer = $("profile-drawer");
    var toggleBtn = $("btn-toggle-profile");
    toggleBtn.addEventListener("click", function () {
      var opening = drawer.hidden;
      drawer.hidden = !opening;
      toggleBtn.setAttribute("aria-expanded", String(opening));
      toggleBtn.textContent = opening ? "Hide details" : "Birth details";
    });

    drawer.addEventListener("submit", function (e) {
      e.preventDefault();
      var name = $("inp-name").value.trim() || me.name;
      var dateVal = $("inp-date").value || localTodayIso();
      var birthTime = $("inp-time") ? $("inp-time").value || "" : (me.birthTime || "");
      var birthCity = $("inp-city") ? $("inp-city").value.trim() : (me.birthCity || "");
      $("profileMsg").textContent = "Saving...";
      api("/api/profile", "PATCH", { name: name, birthTime: birthTime, birthCity: birthCity, voice: state.voice })
        .then(function (d) {
          me = d.user;
          state.date = dateVal;
          state.yearMonth = state.date.slice(0, 7);
          $("inp-month").value = state.yearMonth;
          state.monthly = null;
          state.era = null;
          state.scan = null;
          state.familyHub = null;
          state.spreadAtlas = null;
          B = window.makeBrain(CB, me.birthdate, me.name, { quad: Q, birthTime: me.birthTime, birthCity: me.birthCity, voice: state.voice });
          recomputeLocalProfile();
          renderAllSignedIn();
          computeFamilyHubLocal();
          $("profileMsg").textContent = "Saved.";
          setTimeout(function () {
            collapseProfileDrawer();
            $("profileMsg").textContent = "";
          }, 300);
        })
        .catch(function (err) {
          $("profileMsg").textContent = err.message;
          $("profileMsg").className = "small-msg err";
        });
    });

    // Blueprint sub-tabs & buttons
    document.querySelectorAll("[data-bp-tab]").forEach(function (btn) {
      btn.addEventListener("click", function () { switchBlueprintTab(btn.getAttribute("data-bp-tab")); });
    });
    $("btn-copy-chapter").addEventListener("click", function (e) {
      var txt = $("bp-chapter-content").dataset.plain || "";
      if (navigator.clipboard && txt) {
        navigator.clipboard.writeText(txt).then(function () {
          e.target.textContent = "Copied";
          setTimeout(function () { e.target.textContent = "Copy chapter"; }, 1200);
        }).catch(function () {});
      }
    });
    $("btn-ask-chapter").addEventListener("click", function () {
      var labels = { personality: "personality and gifts", money: "money and business potential", purpose: "life purpose and karma cards", systems: "how my active card layers work together" };
      askFromAnywhere("Give me practical guidance on my " + (labels[state.bpTab] || "personal blueprint") + " based on what is active for me right now.");
    });

    // Cycles sub-tabs & controls
    document.querySelectorAll("[data-cyc-tab]").forEach(function (btn) {
      btn.addEventListener("click", function () { switchCyclesTab(btn.getAttribute("data-cyc-tab")); });
    });
    $("inp-intent").addEventListener("change", function () {
      state.intent = $("inp-intent").value;
      state.monthly = null;
      recomputeLocalProfile();
      renderCyclesTab();
    });
    $("inp-month").addEventListener("change", function () {
      state.yearMonth = $("inp-month").value;
      computeMonthlyLocal();
      renderMonthlyPane();
    });
    $("btn-prev-month").addEventListener("click", function () {
      state.yearMonth = shiftYearMonth(state.yearMonth, -1);
      $("inp-month").value = state.yearMonth;
      computeMonthlyLocal();
      renderMonthlyPane();
    });
    $("btn-next-month").addEventListener("click", function () {
      state.yearMonth = shiftYearMonth(state.yearMonth, 1);
      $("inp-month").value = state.yearMonth;
      computeMonthlyLocal();
      renderMonthlyPane();
    });
    $("btn-load-era").addEventListener("click", function () {
      computeEraLocal($("inp-era-age").value);
      renderEraPane();
    });
    $("btn-run-scan").addEventListener("click", function () {
      state.scanIntent = $("scan-intent").value;
      state.scanDays = Number($("scan-days").value);
      computeScanLocal();
      renderBestDates();
    });

    // Family sub-tabs & add form
    document.querySelectorAll("[data-fam-tab]").forEach(function (btn) {
      btn.addEventListener("click", function () { switchFamilyTab(btn.getAttribute("data-fam-tab")); });
    });
    $("family-add-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var name = $("pName").value.trim();
      var date = $("pDate").value;
      var role = $("pRole").value;
      if (!name || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
      var btn = $("pAddBtn");
      btn.disabled = true;
      $("pMsg").textContent = "Adding...";
      $("pMsg").className = "small-msg";
      api("/api/people", "POST", { name: name, birthdate: date, role: role, relation: role })
        .then(function (d) {
          plist = d.people || [];
          $("pName").value = "";
          $("pDate").value = "";
          $("pMsg").textContent = "Saved to your family circle.";
          return recomputePeople();
        })
        .catch(function (e) {
          $("pMsg").textContent = e.message;
          $("pMsg").className = "small-msg err";
        })
        .then(function () { btn.disabled = false; });
    });

    // Spread kind toggle & address tool
    document.querySelectorAll("[data-spread-kind]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.selectedSpreadKind = btn.getAttribute("data-spread-kind");
        document.querySelectorAll("[data-spread-kind]").forEach(function (b) {
          b.classList.toggle("is-active", b.getAttribute("data-spread-kind") === state.selectedSpreadKind);
        });
        renderGuideTab();
      });
    });
    if ($("address-form")) {
      $("address-form").addEventListener("submit", function (e) {
        e.preventDefault();
        runAddressCheck($("inp-address").value);
      });
    }

    // Ask & Journal sub-tabs, chat form, journal form
    document.querySelectorAll("[data-ask-tab]").forEach(function (btn) {
      btn.addEventListener("click", function () { switchAskTab(btn.getAttribute("data-ask-tab")); });
    });
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", function () {
        var l = $("log");
        if (l) l.scrollTop = l.scrollHeight;
      });
    }
    $("input").addEventListener("input", grow);
    $("input").addEventListener("keydown", function (e) {
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing && window.matchMedia("(pointer: fine)").matches) {
        e.preventDefault();
        ask($("input").value);
      }
    });
    $("form").addEventListener("submit", function (e) {
      e.preventDefault();
      if (busy) { if (ctrl) ctrl.abort(); return; }
      ask($("input").value);
    });

    $("journal-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var body = $("inp-journal-body").value.trim();
      if (!body) return;
      var c = state.profile && state.profile.layers && state.profile.layers.cardology;
      var ch = state.profile && state.profile.companion && state.profile.companion.rightNow && state.profile.companion.rightNow.currentChapter;
      var btn = $("journalSaveBtn");
      btn.disabled = true;
      $("journalMsg").textContent = "Saving...";
      $("journalMsg").className = "small-msg";
      api("/api/journal", "POST", {
        entryDate: state.date,
        cardCode: c && !c.isJoker ? c.today.birth.code : "",
        periodLabel: ch ? ch.planet + " (" + ch.cardCode + ")" : "",
        prompt: (ch && ch.reflection) || "",
        body: body,
      })
        .then(function (d) {
          state.journal = d.entries || [];
          $("inp-journal-body").value = "";
          $("journalMsg").textContent = "Saved to your journal.";
          renderJournalPane();
        })
        .catch(function (err) {
          if (err.status === 402) openPaywall();
          $("journalMsg").textContent = err.message;
          $("journalMsg").className = "small-msg err";
        })
        .then(function () { btn.disabled = false; });
    });

    document.addEventListener("visibilitychange", function () {
      if (me && !document.hidden && !busy && refreshDay()) renderLog();
    });
  }

  initEvents();
  api("/api/me").then(
    function (d) { if (d.user) start(d.user); else showAuth("signup"); },
    function (e) { showAuth("login", e.message); }
  );
})();
