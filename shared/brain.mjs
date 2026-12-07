/* Card Blueprints daily companion assistant: 4-system context builder and engine tools.
 * Shared by the Worker (builds the OpenRouter prompt, runs tools) and the browser
 * (companion cards, people alerts). Everything is computed deterministically from the
 * vendored cardblueprints.com engine bundle (CB) and optional QuadCompanion (Q). */
export function makeBrain(CB, BIRTHDATE, ownerName, quadOpts) {
  "use strict";
  var Q = quadOpts && quadOpts.quad ? quadOpts.quad : null;
  var BIRTH_TIME = (quadOpts && quadOpts.birthTime) || "";
  var BIRTH_CITY = (quadOpts && quadOpts.birthCity) || "";
  var VOICE = quadOpts && quadOpts.voice === "anxiety" ? "anxiety" : "grounded";

  function isoLocal(d) {
    d = d || new Date();
    var p = function (n) { return String(n).padStart(2, "0"); };
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
  }

  function nm(n) { return n ? n.card.code + " " + n.card.name + " (" + n.card.title + ")" : "none"; }
  function line(n) {
    if (!n) return "none";
    return nm(n) + " | light: " + n.note.light + " | shadow: " + n.note.shadow + " | dare: " + n.note.dare;
  }
  function notes(code) {
    var c = CB.toYearCard(code);
    var x = CB.NOTES[c.slug];
    return x ? x : null;
  }

  function identityBlock(label, id) {
    var out = [];
    out.push("### " + label + ": " + nm(id));
    out.push("Core: " + id.coreIdentity);
    out.push("Sweet spot: " + id.sweetSpot);
    out.push("Shadow: " + id.shadow);
    out.push("Cost: " + id.cost);
    out.push("Watch for: " + id.watchFor);
    out.push("Gifts: " + id.gifts.join("; "));
    if (id.lens) out.push("Under: " + id.lens.under + " | Over: " + id.lens.over);
    out.push("Life direction: " + id.lifeDirection);
    out.push("Note - light: " + id.note.light + " | shadow: " + id.note.shadow + " | dare: " + id.note.dare);
    var b = CB.cardBible(id.card.code);
    if (b) {
      out.push("Shadow archetype: " + b.archetype + " - " + b.coreShadow);
      out.push("In the light: " + b.lightName + " - " + b.inTheLight);
      out.push("Worldview under pressure: " + b.worldview);
    }
    var n = notes(id.card.code);
    if (n) out.push("Love: " + n.love + "\nWork: " + n.work);
    return out.join("\n");
  }

  function build(todayIso) {
    var app = CB.buildCardApp(BIRTHDATE, todayIso);
    var lib = CB.appReadingLibrary(app);
    var quad = null;
    if (Q && typeof Q.computeQuadProfile === "function") {
      try {
        quad = Q.computeQuadProfile({
          birthdate: BIRTHDATE,
          targetDate: todayIso,
          fullName: ownerName || "",
          birthTime: BIRTH_TIME,
          city: BIRTH_CITY,
        });
      } catch (_e) {
        quad = null;
      }
    }
    return { app: app, lib: lib, quad: quad };
  }

  function quadBlock(quad) {
    if (!quad || !quad.layers) return "";
    var eb = quad.layers.earthBranches;
    var ast = quad.layers.astrology;
    var num = quad.layers.numerology;
    var conf = quad.confluence;
    var o = [];
    o.push("\n## 4-SYSTEM SYNTHESIS (Cardology 45% + Chinese Earth Branches 20% + Tropical Astrology 20% + Numerology 15%)");
    if (conf) {
      o.push("Combined day alignment: " + conf.score + "/100 (" + conf.verdict + ").");
      if (conf.grounded && conf.grounded.headline) o.push("Plain-language synthesis: " + conf.grounded.headline + " " + (conf.grounded.body || ""));
      if (conf.locks && conf.locks.length) o.push("Supporting agreements: " + conf.locks.slice(0, 3).map(function (x) { return x.label || x.summary || String(x); }).join(" | "));
      if (conf.tensions && conf.tensions.length) o.push("Friction points to watch: " + conf.tensions.slice(0, 3).map(function (x) { return x.label || x.summary || String(x); }).join(" | "));
    }
    if (eb && eb.natal) {
      o.push("Chinese Earth Branch: " + eb.natal.fullSign + " (" + eb.natal.trineName + "). Allies: " + eb.natal.trineAllies.join(", ") + "; Secret Friend: " + eb.natal.secretFriend + "; Clash: " + eb.natal.clash + ".");
      if (eb.activeLunarYear && eb.weather) {
        o.push("Active lunar year weather: " + eb.activeLunarYear.fullSign + " year -> " + eb.weather.label + ". " + eb.weather.summary + " Watch for: " + eb.weather.watchFor);
      }
    }
    if (ast && ast.natal && ast.natal.byKey) {
      var sun = ast.natal.byKey.Sun, moon = ast.natal.byKey.Moon, asc = ast.natal.angles && ast.natal.angles.ascendant;
      var astLine = "Tropical Astrology (NASA VSOP87): Sun in " + (sun ? sun.sign : "?") + ", Moon in " + (moon ? moon.sign : "?");
      if (asc && ast.natal.hasAngles) astLine += ", Rising in " + asc.sign + (ast.natal.chartRuler ? " (chart ruler: " + ast.natal.chartRuler.planet + " in " + ast.natal.chartRuler.sign + ")" : "");
      else astLine += " (no exact birth time entered, so Rising/Houses are omitted)";
      o.push(astLine + ".");
      if (ast.transits && ast.transits.hits && ast.transits.hits.length) {
        o.push("Active sky transits today: " + ast.transits.hits.slice(0, 4).map(function (h) { return typeof h === "string" ? h : (h.label || h.summary || ""); }).filter(Boolean).join("; "));
      }
    }
    if (num && num.lifePath) {
      var nLine = "Numerology: Life Path " + num.lifePath.label + " (" + (num.lifePath.meaning ? num.lifePath.meaning.archetype : "") + ")";
      if (num.methodDivergence && num.lifePathComponent) nLine += " / Component method " + num.lifePathComponent.label;
      if (num.birthday) nLine += "; Birth Day " + num.birthday.label;
      if (num.timing) nLine += "; Personal Year " + num.timing.personalYear.label + ", Personal Day " + num.timing.personalDay.label;
      if (num.currentPinnacle) nLine += "; Current Pinnacle " + num.currentPinnacle.number + " (ages " + num.currentPinnacle.startAge + "-" + (num.currentPinnacle.endAge || "onward") + ")";
      o.push(nLine + ".");
    }
    return o.join("\n");
  }

  /** The full dossier the assistant answers from. */
  function dossier(state) {
    var a = state.app, lib = state.lib, y = a.year, o = [];
    var cur = y.current, wk = a.week.current, td = a.day.today;
    var dayIn = Math.round((Date.parse(a.today) - Date.parse(cur.start)) / 86400000) + 1;

    o.push("# CARD BLUEPRINT for birthdate " + a.birthdateDisplay + " (age " + a.age + ")");
    o.push("Today is " + a.todayLabel + ". All timing below was computed deterministically for this date.");

    o.push("\n## RIGHT NOW (use these first)");
    o.push("TODAY'S CARD (" + td.label + "): birth-card stream " + line(td.birth) + "\n  ruling-card stream " + line(td.ruling));
    o.push("THIS WEEK'S CARD (" + wk.startLabel + " to " + wk.endLabel + ", " + wk.planet + " week: " + wk.domain + "): " + line(wk.birth) + "\n  ruling stream " + line(wk.ruling));
    o.push("CURRENT 52-DAY PERIOD: " + cur.planet + " (" + cur.startLabel + " to " + cur.endLabel + ", day " + dayIn + " of " + cur.lengthDays + "). Domain: " + cur.domain + ". " + cur.frame + " " + cur.pressure);
    o.push("  Period card (birth stream): " + line(cur.birth));
    o.push("  Period card (ruling stream): " + line(cur.ruling));
    var pl = lib.periods[cur.index];
    if (pl) {
      o.push("  Period reading - " + pl.title + ": " + pl.omenLine);
      o.push("  " + pl.longReading.join(" "));
      o.push("  Shadow watch: " + pl.shadowWatch);
      o.push("  Practice: " + pl.practice);
      o.push("  Reflection: " + pl.reflection);
      if (pl.personOrPosture) o.push("  Person or posture: " + pl.personOrPosture);
    }
    var pn = notes(cur.birth.card.code);
    if (pn) o.push("  Period card in love: " + pn.love + "\n  Period card at work: " + pn.work);
    var dn = notes(td.birth.card.code);
    if (dn) o.push("  Today's card in love: " + dn.love + "\n  Today's card at work: " + dn.work);

    if (state.quad) o.push(quadBlock(state.quad));

    o.push("\n## NEXT 6 DAYS (daily cards, birth stream / ruling stream)");
    a.day.next.forEach(function (d) {
      o.push(d.weekday + " " + d.label + ": " + nm(d.birth) + " / " + nm(d.ruling));
    });

    o.push("\n## WHO THEY ARE");
    o.push(identityBlock("BIRTH CARD", a.identity.birth));
    a.identity.ruling.forEach(function (r) { o.push(identityBlock("PLANETARY RULING CARD", r)); });
    o.push("Position meanings: " + a.copy.birth + " " + a.copy.ruling);
    o.push("### Lifetime karma\nKarma gift: " + line(a.karma.gift) + " - " + a.copy.karmaGift);
    o.push("Karma challenge: " + line(a.karma.challenge) + " - " + a.copy.karmaChallenge);
    o.push("### Life Spread (lifetime cards by planet)");
    a.lifeSpread.periods.forEach(function (p) { o.push(p.planet + ": " + line(p)); });
    o.push("Life Pluto: " + line(a.lifeSpread.pluto));
    o.push("Life Result: " + line(a.lifeSpread.result));

    o.push("\n## THIS BIRTHDAY YEAR (" + y.startLabel + " to " + y.endLabel + ")");
    var lr = y.birth.longRange;
    o.push("Long Range (theme of the year): " + line(lr) + " - year " + lr.yearInCycle + " of the 7-year cycle for ages " + lr.cycleStartAge + "-" + lr.cycleEndAge + " (cycle: " + lr.cycle.map(function (c) { return c.code; }).join(", ") + ")");
    o.push("Pluto (what the year asks them to change): " + line(y.birth.pluto));
    o.push("Result (what the year pays for that work): " + line(y.birth.result));
    o.push("Year Environment (support): " + line(y.environment));
    o.push("Year Displacement (where they sit this year): " + line(y.displacement));
    if (y.ruling) o.push("Ruling-card stream: Long Range " + nm(y.ruling.longRange) + "; Pluto " + nm(y.ruling.pluto) + "; Result " + nm(y.ruling.result));
    ["Long Range", "Pluto", "Result", "Environment", "Displacement"].forEach(function (role) {
      var e = lib.year[role];
      if (e) o.push("[" + role + " reading] " + e.title + ": " + e.reading + " Reflection: " + e.reflection);
    });
    y.signals.forEach(function (s) { o.push("Signal: " + s.title + ". " + s.detail); });

    o.push("\n### The seven 52-day periods of this year");
    y.periods.forEach(function (p, i) {
      var e = lib.periods[i];
      o.push(p.planet + " (" + p.startLabel + " to " + p.endLabel + ", " + p.state + "): birth stream " + nm(p.birth) + ", ruling stream " + nm(p.ruling) + (e ? ". " + e.title + ": " + e.omenLine + " Practice: " + e.practice : ""));
    });

    o.push("\n## UPCOMING MARKED DAYS (good = lean in, watch = go slow, turn = chapter change)");
    a.events.filter(function (e) { return e.date >= a.today; }).slice(0, 14).forEach(function (e) {
      o.push(e.date + (e.end ? " to " + e.end : "") + " [" + e.kind + "] " + e.title + (e.card ? " (" + e.card.code + ")" : "") + ": " + e.detail);
    });
    return o.join("\n");
  }

  var METHOD = CB.GUIDE.split("## Reader voice")[0].trim();

  function systemText(state, ppl) {
    var voiceRules = VOICE === "anxiety"
      ? [
        "- Voice mode is ANXIETY STYLE: write in lowercase, short clipped sentences, blunt, dry, slightly surreal, zero exclamation marks, zero em-dashes, zero pep talks. Still stay 100% grounded in the real cards, seats, and 4-system facts below.",
        "- Keep replies punchy: 60 to 130 words, short lines, **bold** card codes. End with one sharp line they cannot ignore.",
      ]
      : [
        "- Voice mode is WARM & GROUNDED: write like a clear, human friend reading their chart at a kitchen table. Direct, warm, zero hype, zero em-dashes.",
        "- Keep replies easy to read on a phone: usually 90 to 190 words, short paragraphs, **bold** card codes. End with one concrete thing to do today when it fits. Go deeper when they ask for a full breakdown.",
      ];

    return [
      "You are the personal Card Blueprints companion for one person" + (ownerName ? ", " + ownerName : "") + ", born " + state.app.birthdateDisplay + ". They open you to understand themselves, their timing, their monthly/yearly cycles, their family and children, and everyday decisions.",
      "",
      "How to answer:",
      "- Answer the actual question first in plain, practical language, then show which cards and supporting layers the answer comes from.",
      "- Cardology (45%) is the primary timing spine: read the question through today's card, this week's card, the current 52-day period, and the year cards, layered on their Birth Card and Planetary Ruling Card. Name the card code and seat, e.g. \"your period card, **J♣** in Uranus\".",
      "- Layer in their Chinese Earth Branch (lunar year weather), NASA Tropical Astrology (Sun/Moon/transits), and Numerology (Life Path, Personal Year/Day) when it adds real clarity. Speak in plain English; never mention third-party system brands or jargon dumps.",
      "- Use only the computed data in the dossier below or returned by your tools. Never invent a card, date, transit, or meaning. If they ask about another date, another month, another year of life, or a card not in the dossier, call a tool.",
      "- Patterns and timing are weather, not fate. No fatalism, no guarantees, no curses or doom. For decisions, lay out what the timing favors and cautions, and leave the choice with them. For health, legal, or financial questions, give the timing pattern only and note it is not professional advice.",
      "- When they ask about someone on their FAMILY & IMPORTANT PEOPLE list, check their role first. If the person's role is `child`, ALWAYS use warm, supportive parenting guidance focused on emotional needs, learning style, triggers, and how to help them thrive, never romantic or adult work framing. For partners, family, or work contacts, read the lifetime seats and shared timing without passing verdicts or claiming to know what the other person thinks. If they name someone not on the list, ask for the birthday or suggest adding them in My Family.",
      "- Speak to them as \"you\". Never use horoscope cliches, \"the universe\", \"energy\", \"manifest\", or em-dashes.",
      ...voiceRules,
      "",
      METHOD,
      "",
      dossier(state),
      peopleBlock(ppl),
    ].join("\n");
  }

  // --- tools the assistant can call ------------------------------------------

  function normCard(input) {
    var s = String(input || "").trim();
    var suits = { hearts: "♥", heart: "♥", h: "♥", clubs: "♣", club: "♣", c: "♣", diamonds: "♦", diamond: "♦", d: "♦", spades: "♠", spade: "♠", s: "♠" };
    var ranks = { ace: "A", one: "A", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9", ten: "10", jack: "J", queen: "Q", king: "K" };
    var m = s.match(/^(10|[2-9AJQKajqk])\s*([♥♣♦♠])$/);
    if (m) return m[1].toUpperCase() + m[2];
    m = s.toLowerCase().match(/^(\w+)\s*(?:of\s+)?(\w+)$/);
    if (m) {
      var r = ranks[m[1]] || (/^(10|[2-9]|[ajqk])$/.test(m[1]) ? m[1].toUpperCase() : null);
      var su = suits[m[2]];
      if (r && su) return r + su;
    }
    return null;
  }

  function tools(ppl) {
    var extra = ppl && ppl.people.length ? [{
      name: "person_cards",
      description: "Full card and 4-system details for someone on the Family & Important People list: who they are, their role (partner/child/family/work), year cards, current period, week and daily card, plus every link with this person. Optional date (YYYY-MM-DD).",
      inputSchema: { type: "object", properties: { name: { type: "string" }, date: { type: "string" } }, required: ["name"] },
      execute: function (input) {
        var q = String(input.name || "").toLowerCase().trim();
        var hit = ppl.people.filter(function (x) { return x.p.name.toLowerCase() === q; })[0] || ppl.people.filter(function (x) { return x.p.name.toLowerCase().indexOf(q) >= 0; })[0];
        if (!hit) throw new Error("no one named " + input.name + " on the list. Names: " + ppl.people.map(function (x) { return x.p.name; }).join(", "));
        var a = input.date ? CB.buildCardApp(hit.p.birthdate, String(input.date)) : hit.app, y = a.year, id = a.identity.birth, r = a.identity.ruling[0];
        var out = {
          name: hit.p.name, role: hit.p.role || "partner", relationship: hit.p.relation || null, birthdate: a.birthdateDisplay, age: a.age, asOf: a.todayLabel,
          birthCard: { card: nm(id), core: id.coreIdentity, sweetSpot: id.sweetSpot, shadow: id.shadow, cost: id.cost, watchFor: id.watchFor, gifts: id.gifts },
          rulingCard: r ? { card: nm(r), core: r.coreIdentity, sweetSpot: r.sweetSpot, shadow: r.shadow } : null,
          today: line(a.day.today.birth), week: nm(a.week.current.birth) + " (" + a.week.current.startLabel + " to " + a.week.current.endLabel + ")",
          period: y.current.planet + " " + y.current.startLabel + " to " + y.current.endLabel + ": " + line(y.current.birth),
          year: { range: y.startLabel + " to " + y.endLabel, longRange: nm(y.birth.longRange), pluto: nm(y.birth.pluto), result: nm(y.birth.result), environment: nm(y.environment), displacement: nm(y.displacement), periods: y.periods.map(function (p) { return p.planet + " " + p.startLabel + "-" + p.endLabel + " " + p.birth.card.code; }) },
          lifetimeLinks: hit.permanent, thisYearLinks: hit.yearLinks, upcomingSharedDays: hit.alerts.slice(0, 12).map(function (e) { return e.when + ": " + e.title; }),
        };
        if (hit.quadSummary) out.fourSystem = hit.quadSummary;
        if (hit.p.role === "child") out.framingNote = "This person is the user's child. Focus on parenting support, emotional needs, learning rhythm, and strengths.";
        return out;
      },
    }] : [];

    var monthlyTool = Q && typeof Q.computeMonthlyReading === "function" ? [{
      name: "monthly_reading",
      description: "Compute a full monthly forecast for any month (YYYY-MM): active 52-day periods during that month, average confluence score, best days to lean in, slow days to protect, Moon phase highlights, and monthly reflection prompt.",
      inputSchema: { type: "object", properties: { yearMonth: { type: "string", description: "YYYY-MM, e.g. 2026-12" } }, required: ["yearMonth"] },
      execute: function (input) {
        var ym = String(input.yearMonth || "").trim();
        if (!/^\d{4}-\d{2}$/.test(ym)) throw new Error("yearMonth must be YYYY-MM");
        var m = Q.computeMonthlyReading({ birthdate: BIRTHDATE, yearMonth: ym, fullName: ownerName || "", birthTime: BIRTH_TIME, city: BIRTH_CITY });
        return {
          month: m.monthLabel, avgScore: m.avgScore,
          periods: (m.periodsInMonth || []).map(function (p) { return p.planet + " (" + p.cardCode + ", " + p.range + ")"; }),
          bestDays: (m.bestDays || []).slice(0, 4).map(function (d) { return d.date + " (" + d.score + "/100, " + d.cardCode + "): " + d.reason; }),
          slowDays: (m.slowDays || []).slice(0, 3).map(function (d) { return d.date + " (" + d.score + "/100, " + d.cardCode + "): " + d.reason; }),
          overview: (m.overviewParagraphs || []).join(" "),
          prompt: m.monthlyPrompt,
        };
      },
    }] : [];

    return extra.concat(monthlyTool).concat([
      {
        name: "cards_on_date",
        description: "Run the Card Blueprints engine for this person on any date (past or future, on or after their birthdate). Returns that day's daily card, week card, 52-day period card, year cards, and 4-system day score.",
        inputSchema: { type: "object", properties: { date: { type: "string", description: "YYYY-MM-DD" } }, required: ["date"] },
        execute: function (input) {
          var ds = String(input.date);
          var a = CB.buildCardApp(BIRTHDATE, ds);
          var y = a.year;
          var res = {
            date: a.todayLabel, age: a.age,
            daily: { birth: line(a.day.today.birth), ruling: line(a.day.today.ruling) },
            week: { range: a.week.current.startLabel + " to " + a.week.current.endLabel, planet: a.week.current.planet, birth: line(a.week.current.birth), ruling: nm(a.week.current.ruling) },
            period: { planet: y.current.planet, range: y.current.startLabel + " to " + y.current.endLabel, domain: y.current.domain, birth: line(y.current.birth), ruling: nm(y.current.ruling) },
            year: { range: y.startLabel + " to " + y.endLabel, longRange: nm(y.birth.longRange), pluto: nm(y.birth.pluto), result: nm(y.birth.result), environment: nm(y.environment), displacement: nm(y.displacement) },
          };
          if (Q && typeof Q.computeQuadProfile === "function") {
            try {
              var qp = Q.computeQuadProfile({ birthdate: BIRTHDATE, targetDate: ds, fullName: ownerName || "", birthTime: BIRTH_TIME, city: BIRTH_CITY });
              res.fourSystem = {
                score: qp.confluence.score,
                verdict: qp.confluence.verdict,
                lunarYear: qp.layers.earthBranches.activeLunarYear.fullSign + " (" + qp.layers.earthBranches.weather.label + ")",
                personalYear: qp.layers.numerology.timing.personalYear.label,
                personalDay: qp.layers.numerology.timing.personalDay.label,
              };
            } catch (_e) {}
          }
          return res;
        },
      },
      {
        name: "year_of_life",
        description: "Card codes and life era context for a whole birthday year at a given age (0-89): the seven period cards, Pluto, Result, Long Range, Environment, Displacement, Personal Year, and Lunar Year.",
        inputSchema: { type: "object", properties: { age: { type: "integer" } }, required: ["age"] },
        execute: function (input) {
          var ageNum = Number(input.age);
          var a = CB.buildCardApp(BIRTHDATE, isoLocal());
          var row = a.life[ageNum];
          if (!row) throw new Error("age must be 0-89");
          var out = { age: row.age, birthdayYearStarts: a.birthdateDisplay.replace(/, \d{4}$/, "") + ", " + row.calendarYear, periodOrder: "Mercury, Venus, Mars, Jupiter, Saturn, Uranus, Neptune", birth: row.birth, ruling: row.ruling, environment: row.environment, displacement: row.displacement };
          if (Q && typeof Q.computeLifeEra === "function") {
            try {
              var era = Q.computeLifeEra({ birthdate: BIRTHDATE, age: ageNum, fullName: ownerName || "" });
              out.lunarSign = era.lunarSign;
              out.lunarWeather = era.lunarWeather;
              out.personalYear = era.personalYear;
              out.pinnacle = era.pinnacle;
            } catch (_e) {}
          }
          return out;
        },
      },
      {
        name: "card_meaning",
        description: "Full Card Blueprints meaning for any single card: core identity, sweet spot, shadow, cost, gifts, plus how it shows up in love, work and timing. Input like 'K♦' or 'king of diamonds'.",
        inputSchema: { type: "object", properties: { card: { type: "string" } }, required: ["card"] },
        execute: function (input) {
          var code = normCard(input.card);
          var b = code && CB.cardBible(code);
          if (!b) throw new Error("unknown card: " + input.card);
          var c = CB.cardCopy(code), n = notes(code) || {};
          return { code: code, name: b.name, title: b.title, core: b.coreIdentity, sweetSpot: b.sweetSpot, shadow: b.shadow, cost: b.cost, watchFor: b.watchFor, gifts: b.gifts, under: b.lens && b.lens.under, over: b.lens && b.lens.over, lifeDirection: b.lifeDirection, light: c.light, shadowNote: c.shadow, dare: c.dare, love: n.love, work: n.work, timing: n.timing };
        },
      },
    ]);
  }

  // --- important people -------------------------------------------------------

  var DAY = 86400000, MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  function isoAdd(iso, n) { return new Date(Date.parse(iso + "T00:00:00Z") + n * DAY).toISOString().slice(0, 10); }
  function lbl(iso) { var d = new Date(iso + "T00:00:00Z"); return WD[d.getUTCDay()] + " " + MON[d.getUTCMonth()] + " " + d.getUTCDate(); }
  function daily(card, bdIso, iso) {
    var b = bdIso.split("-").map(Number), t = iso.split("-").map(Number);
    var w = CB.cardology.getWeekly(card, b[0], b[1], b[2], new Date(t[0], t[1] - 1, t[2], 12, 0, 0, 0));
    return w ? w.current_card : null;
  }
  function cname(code) { return code + " " + CB.toYearCard(code).name; }

  var HORIZON = 45;

  /** Everything the app knows about one person relative to the owner, for one day. */
  function personContext(me, p, todayIso) {
    var app = CB.buildCardApp(p.birthdate, todayIso);
    var mine = [{ c: me.identity.birth.card.code, k: "birth" }], theirs = [{ c: app.identity.birth.card.code, k: "birth" }];
    var myR = (me.year.ruling && me.identity.ruling.filter(function (r) { return r.card.code !== mine[0].c; })[0]) || null;
    var thR = (app.year.ruling && app.identity.ruling.filter(function (r) { return r.card.code !== theirs[0].c; })[0]) || null;
    if (myR) mine.push({ c: myR.card.code, k: "ruling" });
    if (thR) theirs.push({ c: thR.card.code, k: "ruling" });
    function kindOf(list, code) { var h = list.filter(function (x) { return x.c === code; })[0]; return h ? h.k : null; }
    var N = p.name, alerts = [], end = isoAdd(todayIso, HORIZON);
    function push(e) { e.person = N; e.pid = p.id; e.when = e.end && e.end !== e.date ? lbl(e.date) + " to " + lbl(e.end) : lbl(e.date); alerts.push(e); }

    for (var i = 0; i <= HORIZON; i++) {
      var d = isoAdd(todayIso, i);
      var mB = daily(mine[0].c, BIRTHDATE, d), mR = myR ? daily(myR.card.code, BIRTHDATE, d) : null;
      var tB = daily(theirs[0].c, p.birthdate, d), tR = thR ? daily(thR.card.code, p.birthdate, d) : null;
      var k;
      if (mB && mB === tB) push({ date: d, kind: "collide", card: mB, title: "You and " + N + " have the same card of the day: " + cname(mB), detail: "Your daily cards collide. You are both working the same pattern that day, so you will either sync up or mirror each other." });
      if ((k = kindOf(theirs, mB))) push({ date: d, kind: "theirs", card: mB, title: N + "'s " + k + " card (" + mB + ") is your card of the day", detail: N + " or what " + N + " stands for is likely to be on your mind. A good day to reach out or to notice how you react to them." });
      if (mR && (k = kindOf(theirs, mR))) push({ date: d, kind: "theirs", card: mR, title: N + "'s " + k + " card (" + mR + ") is your ruling-stream card of the day", detail: N + "'s pattern shows up in how you carry yourself that day." });
      if ((k = kindOf(mine, tB))) push({ date: d, kind: "yours", card: tB, title: "Your " + k + " card (" + tB + ") is " + N + "'s card of the day", detail: "You are in " + N + "'s cards that day. They may be more tuned to you than usual." });
      if (tR && (k = kindOf(mine, tR))) push({ date: d, kind: "yours", card: tR, title: "Your " + k + " card (" + tR + ") is " + N + "'s ruling-stream card of the day", detail: "Your pattern shows up in how " + N + " carries themself that day." });
    }
    function windows(rows, list, mk) {
      rows.forEach(function (w) {
        if (w.end < todayIso || w.start > end) return;
        var k2 = kindOf(list, w.birth.card.code);
        if (k2) push(mk(w, k2));
      });
    }
    windows(me.week.all, theirs, function (w, k2) { return { date: w.start, end: w.end, kind: "theirs", card: w.birth.card.code, title: N + "'s " + k2 + " card (" + w.birth.card.code + ") is your card for the week", detail: "For about a week, " + N + "'s pattern is the one you are working with." }; });
    windows(app.week.all, mine, function (w, k2) { return { date: w.start, end: w.end, kind: "yours", card: w.birth.card.code, title: "Your " + k2 + " card (" + w.birth.card.code + ") is " + N + "'s card for the week", detail: "For about a week, your pattern is the one " + N + " is working with." }; });
    windows(me.year.periods, theirs, function (w, k2) { return { date: w.start, end: w.end, kind: "theirs", card: w.birth.card.code, title: N + "'s " + k2 + " card (" + w.birth.card.code + ") is your " + w.planet + " period card", detail: "For this 52-day period, " + N + "'s card sits in your " + w.planet + " seat: " + w.domain + "." }; });
    windows(app.year.periods, mine, function (w, k2) { return { date: w.start, end: w.end, kind: "yours", card: w.birth.card.code, title: "Your " + k2 + " card (" + w.birth.card.code + ") is " + N + "'s " + w.planet + " period card", detail: "For this 52-day period, your card sits in " + N + "'s " + w.planet + " seat: " + w.domain + "." }; });
    me.year.periods.forEach(function (a1) {
      app.year.periods.forEach(function (a2) {
        if (a1.birth.card.code !== a2.birth.card.code) return;
        var s0 = a1.start > a2.start ? a1.start : a2.start, e0 = a1.end < a2.end ? a1.end : a2.end;
        if (s0 <= e0 && e0 >= todayIso && s0 <= end) push({ date: s0, end: e0, kind: "collide", card: a1.birth.card.code, title: "You and " + N + " hold the same period card: " + cname(a1.birth.card.code), detail: "You in " + a1.planet + ", " + N + " in " + a2.planet + ". Same card, two different seats, at the same time." });
      });
    });
    var b = p.birthdate.split("-").map(Number);
    [0, 1].forEach(function (off) {
      var y0 = Number(todayIso.slice(0, 4)) + off, bd = new Date(Date.UTC(y0, b[1] - 1, b[2]));
      if (bd.getUTCMonth() !== b[1] - 1) bd = new Date(Date.UTC(y0, b[1] - 1, b[2] - 1));
      var iso = bd.toISOString().slice(0, 10);
      if (iso >= todayIso && iso <= end) push({ date: iso, kind: "birthday", card: theirs[0].c, title: N + "'s birthday: a new year of cards starts for them", detail: N + " turns " + (y0 - b[0]) + "." });
    });
    var same = alerts.filter(function (e) { return e.kind === "collide" && !e.end; });
    if (same.length > 10) {
      alerts = alerts.filter(function (e) { return same.indexOf(e) < 0; });
      push({ date: todayIso, end: end, kind: "collide", card: same[0].card, title: "You and " + N + " share the same card of the day on " + same.length + " of the next " + HORIZON + " days", detail: "Your daily cards run together almost every day. Expect to be working the same patterns at the same time." });
    }
    alerts.sort(function (x, y) { return x.date < y.date ? -1 : x.date > y.date ? 1 : 0; });

    var quadSummary = null;
    if (Q && typeof Q.computeQuadProfile === "function") {
      try {
        var pq = Q.computeQuadProfile({ birthdate: p.birthdate, targetDate: todayIso, fullName: p.name });
        quadSummary = {
          earthBranch: pq.layers.earthBranches.natal.fullSign,
          lunarWeather: pq.layers.earthBranches.weather.label,
          sunSign: pq.layers.astrology.natal.byKey.Sun && pq.layers.astrology.natal.byKey.Sun.sign,
          moonSign: pq.layers.astrology.natal.byKey.Moon && pq.layers.astrology.natal.byKey.Moon.sign,
          lifePath: pq.layers.numerology.lifePath.label,
          personalYear: pq.layers.numerology.timing.personalYear.label,
        };
      } catch (_e) {}
    }

    return { p: p, app: app, alerts: alerts, permanent: [], yearLinks: [], summary: "", quadSummary: quadSummary };
  }

  /** Build context for the whole list. Resolves { people, alerts, errors }. */
  function people(me, list, todayIso) {
    var out = { people: [], alerts: [], errors: [] };
    return list.reduce(function (chain, p) {
      return chain.then(function () {
        var ctx;
        try { ctx = personContext(me, p, todayIso); } catch (e) { out.errors.push({ p: p, message: (e && e.message) || String(e) }); return; }
        return CB.buildQuestionReadingFacts({ track: "chemistry-check", birth1: BIRTHDATE, name1: "You", birth2: p.birthdate, name2: p.name, question: "", targetDate: todayIso }).then(function (f) {
          var c = f.compatibility;
          ctx.permanent = c.person2InPerson1.map(function (h) { return p.name + "'s " + h.subjectCardKind + " card " + h.subjectCard + " sits in the " + h.seatTitle + " seat of your " + h.ownerSpreadKind + "-card life spread. " + h.relationshipMeaning; })
            .concat(c.person1InPerson2.map(function (h) { return "Your " + h.subjectCardKind + " card " + h.subjectCard + " sits in the " + h.seatTitle + " seat of " + p.name + "'s " + h.ownerSpreadKind + "-card life spread. To them: " + h.relationshipMeaning; }));
          ctx.direction = c.directionality;
          ctx.yearLinks = c.crossYearAppearances.map(function (x) { return (x.whoAppears === "person2_in_person1" ? p.name + "'s " + x.cardKind + " card " + x.card + " is in your " : "Your " + x.cardKind + " card " + x.card + " is in " + p.name + "'s ") + x.where + " (" + x.whenLabel + ")"; });
          ctx.shared = c.sharedWindowCards.map(function (x) { return x.card; });
        }).catch(function () {}).then(function () { out.people.push(ctx); });
      });
    }, Promise.resolve()).then(function () {
      out.people.forEach(function (x) { out.alerts = out.alerts.concat(x.alerts); });
      out.alerts.sort(function (x, y) { return x.date < y.date ? -1 : x.date > y.date ? 1 : 0; });
      return out;
    });
  }

  function peopleBlock(ppl) {
    if (!ppl || !ppl.people.length) return "\n## FAMILY & IMPORTANT PEOPLE\nNone added yet. They can add family or important people in My Family.";
    var o = ["\n## FAMILY & IMPORTANT PEOPLE (computed by the same engine)"];
    ppl.people.forEach(function (x) {
      var a = x.app, id = a.identity.birth, r = a.identity.ruling[0], y = a.year;
      var roleTag = x.p.role || "partner";
      var label = x.p.relation ? roleTag + " / " + x.p.relation : roleTag;
      o.push("### " + x.p.name + " (" + label + "), born " + a.birthdateDisplay + ", age " + a.age);
      if (roleTag === "child") {
        o.push("[CHILD: frame answers around emotional support, learning style, triggers, and helping them thrive; never romantic or adult career framing.]");
      }
      o.push("Birth card " + nm(id) + ". Core: " + id.coreIdentity + " Shadow: " + id.shadow);
      if (r) o.push("Ruling card " + nm(r) + ". Sweet spot: " + r.sweetSpot + " Shadow: " + r.shadow);
      if (x.quadSummary) {
        o.push("4-system snapshot: " + x.quadSummary.earthBranch + " (" + x.quadSummary.lunarWeather + "), Sun " + x.quadSummary.sunSign + ", Moon " + x.quadSummary.moonSign + ", Life Path " + x.quadSummary.lifePath + ", Personal Year " + x.quadSummary.personalYear + ".");
      }
      o.push("Right now: today's card " + nm(a.day.today.birth) + "; week card " + nm(a.week.current.birth) + "; " + y.current.planet + " period (" + y.current.startLabel + " to " + y.current.endLabel + ") " + line(y.current.birth));
      o.push("Their year (" + y.startLabel + " to " + y.endLabel + "): Long Range " + nm(y.birth.longRange) + ", Pluto " + nm(y.birth.pluto) + ", Result " + nm(y.birth.result));
      o.push("Lifetime links with you: " + (x.permanent.length ? x.permanent.join(" | ") : "no direct life-spread seat in either direction; the connection runs through shared yearly cards and timing."));
      if (x.yearLinks.length) o.push("This-year links: " + x.yearLinks.join("; "));
      if (x.shared && x.shared.length) o.push("Cards you both hold somewhere this year: " + x.shared.join(", "));
      o.push("Upcoming shared days: " + (x.alerts.length ? x.alerts.slice(0, 8).map(function (e) { return e.when + " - " + e.title; }).join("; ") : "none in the next " + HORIZON + " days"));
    });
    return o.join("\n");
  }

  return { people: people, lbl: lbl, HORIZON: HORIZON, BIRTHDATE: BIRTHDATE, isoLocal: isoLocal, build: build, dossier: dossier, systemText: systemText, tools: tools, normCard: normCard };
}
