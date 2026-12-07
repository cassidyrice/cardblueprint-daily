/**
 * 4-System Confluence & Tension Engine (Quad Blueprint Core)
 *
 * Unifies:
 *   1. Cardology (45% Master Spine)      — Unmodified Card Blueprints engine
 *   2. Earth Branches (20% Macro Terrain)— Distilled Lunar New Year + 12 Branches + 5 Elements
 *   3. Astrology (20% Exact Triggers)    — NASA/VSOP87 tropical ephemeris + live transits
 *   4. Numerology (15% Tactical Cadence) — Dual-method Life Path + Birthday-Anchored PY + Compound Days
 *
 * Produces:
 *   - Deterministic weighted Confluence Score (0..100) + Verdict Band (Green Lock / Lean In / Mixed Tension / Hold and Audit)
 *   - Explicit Cross-System Locks (where layers reinforce) AND Honest Tension Reads (where layers pull apart)
 *   - Dual-Voice output: Grounded (Humanizer-compliant) and Anxiety-Style (deadpan lowercase)
 *   - Multi-day Tactical Window Scanner (7 / 30 / 90 days) for any intent
 *   - 4-System Two-Person Compatibility Engine
 */

import { computeCardBlueprint, compareCardBlueprints } from "./cardology.mjs";
import { computeEarthBranches, compareEarthBranches } from "./earth-branches.mjs";
import { computeNatalChart, computeTransits, compareAstrology } from "./astrology.mjs";
import { computeNumerology, compareNumerology } from "./numerology.mjs";
import { buildPersonalCompanion, buildRelationshipCompanion } from "./companion.mjs";

import RULES from "./data/confluence-rules-data.mjs";

const RANK_TO_ROOT = {
  A: 1, "2": 2, "3": 3, "4": 4, "5": 5, "6": 6, "7": 7, "8": 8, "9": 9, "10": 1,
  J: 11, Q: 3, K: 4,
};

const SUIT_ANXIETY_ROAST = {
  "♥": "you treat feelings like a courtroom cross-examination.",
  "♣": "you build three backup arguments before anyone disagrees with you.",
  "♦": "you price your own time like an apology or a weapon.",
  "♠": "you call it work ethic so you never have to sit still.",
};

const PLANET_SURREAL_DARE = {
  Mercury: "close eleven browser tabs without reading them.",
  Venus: "throw out one object you only keep out of guilt.",
  Mars: "walk fast around one block like you are late for nothing.",
  Jupiter: "say no to one small favor before noon.",
  Saturn: "clean one drawer until you can see the wood.",
  Uranus: "take the wrong street on purpose and see where it turns.",
  Neptune: "turn off all background audio for twenty minutes.",
};

function sanitizeGrounded(str) {
  if (!str) return "";
  return String(str)
    .replace(/\s*\u2014\s*/g, ", ")
    .replace(/\s*\u2013\s*/g, " to ")
    .replace(/\s+--\s+/g, ", ")
    .replace(/\benergy\b/gi, "momentum")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function sanitizeAnxiety(str) {
  if (!str) return "";
  return String(str)
    .replace(/\u2014|\u2013/g, ".")
    .replace(/!/g, ".")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .toLowerCase();
}

function isoAddDays(iso, days) {
  const dt = new Date(Date.parse(iso + "T12:00:00Z") + days * 86400000);
  return dt.toISOString().slice(0, 10);
}

function getTodayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function pickVerdictBand(score) {
  for (const band of RULES.verdict_bands) {
    if (score >= band.min_score) return band;
  }
  return RULES.verdict_bands[RULES.verdict_bands.length - 1];
}

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function scoreCardLayer(cards, intentSpec) {
  if (cards.isJoker) {
    return { score: 50, polarity: "neutral", notes: ["December 31 Joker sits outside standard 52-card spread scoring."] };
  }
  let raw = 50;
  const notes = [];
  const period = cards.currentPeriod.planet;
  const periodSuit = cards.currentPeriod.birth?.suit;
  const todaySuit = cards.today.birth?.suit;
  const todayCode = cards.today.birth?.code;
  const periodCode = cards.currentPeriod.birth?.code;

  if (intentSpec.favored_periods.includes(period)) {
    raw += 18;
    notes.push(`Your active ${period} 52-day period (${periodCode}) directly supports ${intentSpec.label.toLowerCase()}.`);
  } else if (intentSpec.caution_periods.includes(period)) {
    raw -= 16;
    notes.push(`Your active ${period} 52-day period (${periodCode}) adds slow drag to ${intentSpec.label.toLowerCase()}.`);
  } else {
    notes.push(`Your active ${period} 52-day period (${periodCode}) runs neutral for ${intentSpec.label.toLowerCase()}.`);
  }

  if (periodSuit && intentSpec.favored_suits.includes(periodSuit)) {
    raw += 8;
  }
  if (todaySuit && intentSpec.favored_suits.includes(todaySuit)) {
    raw += 10;
    notes.push(`Today's card ${todayCode} matches the suit profile for this move.`);
  } else if (todayCode) {
    raw -= 3;
  }

  // Check if today hits a marked Card Blueprints event
  const todayEvents = (cards.upcomingEvents || []).filter((e) => e.date === cards.targetDate);
  for (const ev of todayEvents) {
    if (ev.kind === "good") {
      raw += 12;
      notes.push(`Marked lean-in day on your Card Blueprint: ${ev.title}.`);
    } else if (ev.kind === "watch") {
      raw -= 12;
      notes.push(`Marked go-slow day on your Card Blueprint: ${ev.title}.`);
    } else if (ev.kind === "turn") {
      raw -= 4;
      notes.push(`Chapter boundary day: ${ev.title}. Keep moves flexible while the cycle turns.`);
    }
  }

  const score = clamp(Math.round(raw), 5, 98);
  const polarity = score >= 62 ? "supportive" : score <= 40 ? "drag" : "neutral";
  return { score, polarity, notes };
}

function scoreEarthBranchLayer(branches) {
  // weather.terrainScore ranges roughly -2..+2
  const t = branches.weather.terrainScore;
  const score = clamp(Math.round(52 + t * 18), 12, 92);
  const polarity = score >= 64 ? "supportive" : score <= 38 ? "drag" : "neutral";
  const notes = [
    `${branches.activeLunarYear.fullSign} lunar terrain registers as ${branches.weather.label} for your natal ${branches.natal.fullSign}.`,
  ];
  return { score, polarity, notes };
}

function scoreAstrologyLayer(transits, intentSpec) {
  let raw = 52;
  const notes = [];

  // Active retrogrades relevant to this intent
  const activeCautionRx = (transits.retrogradesNow || []).filter((r) =>
    intentSpec.caution_retrogrades.includes(r.name)
  );
  if (activeCautionRx.length > 0) {
    raw -= 14 * activeCautionRx.length;
    notes.push(
      `Retrograde friction: ${activeCautionRx.map((r) => `${r.name} in ${r.sign}`).join(", ")} asks for double-checking details before locking terms.`
    );
  }

  // Tight transit hits to natal planets
  const topHits = (transits.hits || []).slice(0, 6);
  let hardCount = 0;
  let softCount = 0;
  for (const h of topHits) {
    const isFavoredPlanet = intentSpec.favored_astro_planets.includes(h.transitBody);
    const weight = isFavoredPlanet ? 10 : 5;
    if (h.nature === "harmonious" || h.aspect === "Trine" || h.aspect === "Sextile") {
      raw += weight;
      softCount += 1;
    } else if (h.nature === "challenging" || h.aspect === "Square" || h.aspect === "Opposition") {
      raw -= weight;
      hardCount += 1;
    } else if (h.aspect === "Conjunction") {
      raw += isFavoredPlanet ? 7 : 2;
    }
  }

  if (topHits.length > 0) {
    notes.push(`Tightest sky hit: ${topHits[0].label} (${topHits[0].orbFormatted} orb).`);
  } else {
    notes.push(`Quiet natal sky today (${transits.moonPhase.name}).`);
  }

  if (transits.moonPhase?.name === "Full Moon") {
    raw -= 4;
    notes.push("Full Moon peak heightens visibility and emotional reactions.");
  } else if (transits.moonPhase?.name === "New Moon") {
    raw += 5;
    notes.push("New Moon favors quiet starts and clean resets.");
  }

  const score = clamp(Math.round(raw), 8, 95);
  const polarity = score >= 62 ? "supportive" : score <= 40 ? "drag" : "neutral";
  return { score, polarity, hardCount, softCount, activeCautionRx, notes };
}

function scoreNumerologyLayer(num, intentSpec) {
  let raw = 50;
  const notes = [];
  const uDay = num.timing.universalDay.value;
  const pDay = num.timing.personalDay.value;
  const calDay = num.timing.calendarDayOfMonth;

  if (intentSpec.favored_numbers.includes(uDay)) {
    raw += 14;
    notes.push(`Universal Day ${uDay} (${num.timing.universalDay.meaning.archetype}) aligns with ${intentSpec.label.toLowerCase()}.`);
  }
  if (intentSpec.favored_numbers.includes(pDay)) {
    raw += 12;
    notes.push(`Personal Day ${pDay} (${num.timing.personalDay.meaning.archetype}) reinforces the pace.`);
  }
  if (intentSpec.favored_cal_days.includes(calDay)) {
    raw += 10;
    notes.push(`Calendar day ${calDay}${num.timing.calendarDaySignature ? ` (${num.timing.calendarDaySignature.label})` : ""} adds tailwind.`);
  }

  if (intentSpec.friction_univ_days.includes(uDay)) {
    raw -= 18;
    notes.push(`Universal Day ${uDay} adds compliance or completion drag to this intent.`);
  }
  if (intentSpec.friction_cal_days.includes(calDay)) {
    raw -= 18;
    notes.push(
      `Calendar day ${calDay}${num.timing.calendarDaySignature ? ` (${num.timing.calendarDaySignature.label})` : ""} flags extra logistics or detail friction.`
    );
  }

  if (!notes.length) {
    notes.push(`Universal Day ${uDay} and Personal Day ${pDay} run steady without extreme spikes.`);
  }

  const score = clamp(Math.round(raw), 8, 95);
  const polarity = score >= 62 ? "supportive" : score <= 40 ? "drag" : "neutral";
  return { score, polarity, notes };
}

function buildLocksAndTensions({ cards, branches, astro, transits, num, layerScores, intentSpec }) {
  const locks = [];
  const tensions = [];

  // 1. Natal Sun Ruler -> Planetary Ruling Card Lock
  if (!cards.isJoker && cards.primaryRuling) {
    const sun = astro.byKey.Sun;
    const modRuler = astro.sunRulers.modern;
    const rulerBody = astro.byKey[modRuler] || astro.byKey[astro.sunRulers.traditional];
    const houseTxt = rulerBody?.house ? ` in House ${rulerBody.house}` : "";
    locks.push({
      id: "sun-ruler-card-bridge",
      layers: ["cardology", "astrology"],
      headline: `${sun.degreeFormatted} Sun locks into ${cards.primaryRuling.code} (${cards.primaryRuling.name})`,
      grounded: sanitizeGrounded(
        `Your Birth Card is ${cards.birthCard.code} (${cards.birthCard.name}). Because your Sun sits at ${sun.degreeFormatted}, ${modRuler} pulls ${cards.primaryRuling.code} as your Planetary Ruling Card, while natal ${rulerBody.name} sits at ${rulerBody.degreeFormatted}${houseTxt}.`
      ),
      anxiety: sanitizeAnxiety(
        `${cards.birthCard.code} birth card routed through ${sun.sign} sun into ${cards.primaryRuling.code}.\n\n${SUIT_ANXIETY_ROAST[cards.birthCard.suit] || "you rehearse spontaneity in advance."}`
      ),
    });
  }

  // 2. Card Rank x Dual-Method Numerology Echo
  if (!cards.isJoker) {
    const bcRoot = RANK_TO_ROOT[cards.birthCard.rank] || cards.birthCard.rankNumber;
    const rcRoot = cards.primaryRuling ? RANK_TO_ROOT[cards.primaryRuling.rank] || cards.primaryRuling.rankNumber : null;
    const lp = num.lifePath.value;
    const bDay = num.birthday.value;
    const matches = [];
    if (bcRoot === bDay || cards.birthCard.rankNumber === bDay) {
      matches.push(`Birth Day ${num.birthDayRaw} (${num.birthday.label}) repeats the ${cards.birthCard.rank} rank of your ${cards.birthCard.code} Birth Card`);
    }
    if (bcRoot === lp || bcRoot === num.lifePath.baseDigit) {
      matches.push(`Life Path ${lp} mirrors the ${cards.birthCard.rank} rank of ${cards.birthCard.code}`);
    }
    if (rcRoot && (rcRoot === lp || rcRoot === bDay)) {
      matches.push(`Ruling Card ${cards.primaryRuling.code} repeats your ${rcRoot === lp ? `Life Path ${lp}` : `Birth Day ${bDay}`}`);
    }
    if (matches.length) {
      locks.push({
        id: "rank-number-echo",
        layers: ["cardology", "numerology"],
        headline: `Numeric lock: ${matches[0]}`,
        grounded: sanitizeGrounded(
          `${matches.join(". ")}. That repetition concentrates your default response around ${cards.birthCard.suitMeta?.domain.toLowerCase() || "core execution"} and ${num.lifePath.meaning.archetype.toLowerCase()} pacing.`
        ),
        anxiety: sanitizeAnxiety(
          `${matches[0]}.\n\n${num.lifePath.meaning.anxiety_line}`
        ),
      });
    }
  }

  // 3. Macro Weather Lock or Tension (Cardology 52-day vs Earth Branch Lunar Year)
  if (!cards.isJoker) {
    const cardPol = layerScores.cardology.polarity;
    const branchPol = layerScores.earth_branches.polarity;
    if (cardPol === "supportive" && branchPol === "supportive") {
      locks.push({
        id: "spine-terrain-lock",
        layers: ["cardology", "earth_branches"],
        headline: `${cards.currentPeriod.planet} period + ${branches.weather.label} double tailwind`,
        grounded: sanitizeGrounded(
          `Your ${cards.currentPeriod.planet} 52-day chapter (${cards.currentPeriod.birth.code}) moves in the same direction as your ${branches.activeLunarYear.fullSign} ${branches.weather.label}. Use this overlap to push concrete outcomes rather than sitting on drafts.`
        ),
        anxiety: sanitizeAnxiety(
          `${cards.currentPeriod.planet} period plus ${branches.weather.label}.\n\n${branches.weather.anxietyLine}`
        ),
      });
    } else if ((cardPol === "supportive" && branchPol === "drag") || (cardPol === "drag" && branchPol === "supportive")) {
      tensions.push({
        id: "spine-terrain-tension",
        layers: ["cardology", "earth_branches"],
        headline:
          cardPol === "supportive"
            ? `${cards.currentPeriod.planet} push vs. ${branches.weather.label} headwind`
            : `${cards.currentPeriod.planet} audit inside a ${branches.weather.label}`,
        grounded: sanitizeGrounded(
          cardPol === "supportive"
            ? `Your ${cards.currentPeriod.planet} chapter (${cards.currentPeriod.birth.code}) wants expansion, while the ${branches.activeLunarYear.fullSign} ${branches.weather.label} penalizes sloppy bets. Build privately, price cleanly, and keep downside capped.`
            : `The ${branches.activeLunarYear.fullSign} ${branches.weather.label} brings background goodwill, while your ${cards.currentPeriod.planet} 52-day chapter (${cards.currentPeriod.birth.code}) demands discipline and clean limits. Fix weak systems first so the year's tailwind has something sturdy to carry.`
        ),
        anxiety: sanitizeAnxiety(
          cardPol === "supportive"
            ? `${cards.currentPeriod.planet} says push. ${branches.activeLunarYear.branch} year says check the exits.\n\nbuild in private. skip the victory lap.`
            : `${branches.activeLunarYear.branch} year opens doors. ${cards.currentPeriod.planet} checks your homework first.\n\nclean up the boring leak before scaling.`
        ),
      });
    }
  }

  // 4. Tactical Clash Detector (Numerology or Retrograde pulling against Cardology spine)
  if (!cards.isJoker) {
    if (layerScores.cardology.polarity === "supportive" && (layerScores.numerology.polarity === "drag" || layerScores.astrology.polarity === "drag")) {
      const dragSources = [];
      if (layerScores.numerology.polarity === "drag") {
        dragSources.push(`calendar/number cadence (day ${num.timing.calendarDayOfMonth}, Universal Day ${num.timing.universalDay.value})`);
      }
      if (layerScores.astrology.polarity === "drag") {
        dragSources.push(
          layerScores.astrology.activeCautionRx.length
            ? `${layerScores.astrology.activeCautionRx.map((r) => `${r.name} retrograde`).join(" and ")}`
            : `tight hard transit pressure`
        );
      }
      tensions.push({
        id: "tactical-timing-clash",
        layers: ["cardology", "numerology", "astrology"],
        headline: `Good chapter, noisy day for ${intentSpec.label.toLowerCase()}`,
        grounded: sanitizeGrounded(
          `Your broader ${cards.currentPeriod.planet} period supports ${intentSpec.label.toLowerCase()}, yet today carries short-term drag from ${dragSources.join(" and ")}. Prep the work today and wait for a cleaner date window to sign or publish.`
        ),
        anxiety: sanitizeAnxiety(
          `right chapter, sloppy day.\n\ndraft it now. send it when the friction drops.`
        ),
      });
    }
  }

  // 5. Dual-Method Numerology Parity Transparency
  if (num.methodDivergence) {
    tensions.push({
      id: "numerology-method-delta",
      layers: ["numerology"],
      headline: `Life Path ${num.lifePath.label} (straight-across) vs. ${num.lifePathComponent.label} (component)`,
      grounded: sanitizeGrounded(
        `Adding every birthdate digit straight across produces Life Path ${num.lifePath.label} (${num.lifePath.meaning.archetype}), while reducing month, day, and year separately gives ${num.lifePathComponent.label} (${num.lifePathComponent.meaning.archetype}). Both flavors show up in your timing, with ${num.lifePath.value} leading raw cadence.`
      ),
      anxiety: sanitizeAnxiety(
        `two math paths, two gears: ${num.lifePath.value} in the sprint, ${num.lifePathComponent.value} in the structure.`
      ),
    });
  }

  return { locks, tensions };
}

const PERIOD_PLAIN = {
  Mercury: "fast conversations, quick tests, outreach, and moving ideas quickly",
  Venus: "relationships, goodwill, taste, pricing comfort, and keeping bonds warm",
  Mars: "direct action, friction, bold pushes, and holding firm boundaries",
  Jupiter: "growth, bigger pricing, expansion, and turning work into money",
  Saturn: "slowing down, auditing weak spots, honoring limits, and fixing leaks",
  Uranus: "unexpected turns, unconventional bets, tech, and breaking stale routines",
  Neptune: "stepping back, long-range vision, rest, and avoiding foggy commitments",
};

const MOON_PHASE_PLAIN = {
  "New Moon": "favors quiet starts and setting one clean target",
  "Waxing Crescent": "favors early drafts, testing, and building small momentum",
  "First Quarter": "pushes a decision point where action beats overthinking",
  "Waxing Gibbous": "favors refining work that is already in motion",
  "Full Moon": "turns up visibility and emotional reactions, so keep replies measured",
  "Waning Gibbous": "favors sharing results, teaching, and reviewing feedback",
  "Last Quarter": "favors cutting dead weight and dropping habits that stalled",
  "Waning Crescent": "favors wrapping up loose ends, resting, and preparing for the next cycle",
};

const PLANET_TOPIC_PLAIN = {
  Sun: "confidence and visibility",
  Moon: "mood and gut reactions",
  Mercury: "messages, contracts, and decisions",
  Venus: "money, taste, and relationships",
  Mars: "drive, urgency, and conflict",
  Jupiter: "growth, reach, and big bets",
  Saturn: "limits, structure, and long-term proof",
  Uranus: "sudden pivots and independence",
  Neptune: "imagination and blind spots",
  Pluto: "deep control and permanent change",
};

function signalWord(polarity) {
  if (polarity === "supportive") return "Tailwind";
  if (polarity === "drag") return "Drag";
  return "Steady";
}

function translateTransitPlain(hit) {
  if (!hit) return "No tight transit is pressing your birth chart today, so external sky noise stays low.";
  const tTopic = PLANET_TOPIC_PLAIN[hit.transitBody] || hit.transitBody.toLowerCase();
  const nTopic = PLANET_TOPIC_PLAIN[hit.natalBody] || hit.natalBody.toLowerCase();
  if (hit.nature === "challenging" || hit.aspect === "Square" || hit.aspect === "Opposition") {
    return `Live ${hit.transitBody} squares or opposes your birth ${hit.natalBody} (${hit.orbFormatted} orb), creating friction between ${tTopic} and ${nTopic}. Slow down instead of forcing a quick yes.`;
  }
  if (hit.nature === "harmonious" || hit.aspect === "Trine" || hit.aspect === "Sextile") {
    return `Live ${hit.transitBody} connects smoothly with your birth ${hit.natalBody} (${hit.orbFormatted} orb), giving an easier opening between ${tTopic} and ${nTopic}.`;
  }
  return `Live ${hit.transitBody} sits right on your birth ${hit.natalBody} (${hit.orbFormatted} orb), turning up the spotlight on ${tTopic} and ${nTopic}.`;
}

function buildPlainLanguageAnalysis({ cards, branches, astro, transits, num, layerScores, verdict, score, intentSpec, locks, tensions }) {
  // 1. Cardology plain summary
  const cardScore = layerScores.cardology;
  let cardGrounded;
  let cardAnxiety;
  if (cards.isJoker) {
    cardGrounded = sanitizeGrounded(
      "December 31 sits outside the standard 52-card grid as the Joker, so timing relies on your Earth Branch, sky transits, and number pace today."
    );
    cardAnxiety = sanitizeAnxiety("joker birthday. no card grid to blame today.");
  } else {
    const periodDesc = PERIOD_PLAIN[cards.currentPeriod.planet] || cards.currentPeriod.domain.toLowerCase();
    const todayLight = cards.today.birth?.note?.light || cards.today.birth?.sweetSpot || "";
    const todayShadow = cards.today.birth?.note?.shadow || cards.today.birth?.watchFor || "";
    const fitLine =
      cardScore.polarity === "supportive"
        ? `This chapter backs ${intentSpec.label.toLowerCase()} directly.`
        : cardScore.polarity === "drag"
          ? `This chapter adds drag to ${intentSpec.label.toLowerCase()}, so keep moves smaller and reversible.`
          : `This chapter stays neutral for ${intentSpec.label.toLowerCase()}, leaving room for steady work.`;
    cardGrounded = sanitizeGrounded(
      `Your ${cards.birthCard.code} Birth Card is inside a ${cards.currentPeriod.planet} 52-day chapter (${cards.currentPeriod.birth.code}), which puts the focus on ${periodDesc}. Today's card is ${cards.today.birth.code} (${cards.today.birth.name}). ${fitLine}${todayLight ? ` At its best today: ${todayLight}` : ""}${todayShadow ? ` Watch out for: ${todayShadow}` : ""}`
    );
    cardAnxiety = sanitizeAnxiety(
      `${cards.today.birth.code} inside your ${cards.currentPeriod.planet} chapter (${cards.currentPeriod.birth.code}).\n\n${todayShadow || "stop rehearsing and make one clean call."}`
    );
  }

  // 2. Earth Branches (Chinese Zodiac) plain summary
  const branchScore = layerScores.earth_branches;
  const branchGrounded = sanitizeGrounded(
    `You were born in a ${branches.natal.fullSign} year, and the active lunar calendar is ${branches.activeLunarYear.fullSign}. That sets up a ${branches.weather.label}: ${branches.weather.summary} Your main watch-out here: ${branches.weather.watchFor}`
  );
  const branchAnxiety = sanitizeAnxiety(
    `${branches.natal.branch} inside a ${branches.activeLunarYear.branch} year (${branches.weather.label}).\n\n${branches.weather.anxietyLine}`
  );

  // 3. Real-Sky Astrology plain summary
  const astroScore = layerScores.astrology;
  const moonDesc = MOON_PHASE_PLAIN[transits.moonPhase?.name] || "keeps the daily mood steady";
  const rxList = astroScore.activeCautionRx || [];
  const rxLine = rxList.length
    ? `${rxList.map((r) => `${r.name} retrograde in ${r.sign}`).join(" and ")} is active for this goal, so double-check dates, pricing, and written terms before committing.`
    : "No key planets for this goal are retrograde today, so logistics and messages move cleanly.";
  const topHit = transits.hits?.[0] || null;
  const astroGrounded = sanitizeGrounded(
    `Today's ${transits.moonPhase.name} ${moonDesc}. ${rxLine} ${translateTransitPlain(topHit)}`
  );
  const astroAnxiety = sanitizeAnxiety(
    `${transits.moonPhase.name}.${rxList.length ? ` ${rxList.map((r) => `${r.name} retrograde`).join(", ")}.` : " no deal-blocking retrogrades."}\n\n${topHit ? `${topHit.transitBody} hits your birth ${topHit.natalBody}. check your tone before hitting send.` : "quiet sky. whatever happens next is on you."}`
  );

  // 4. Numerology plain summary
  const numScore = layerScores.numerology;
  const uDay = num.timing.universalDay;
  const pDay = num.timing.personalDay;
  const calSig = num.timing.calendarDaySignature;
  const calNote = calSig ? ` Day ${num.timing.calendarDayOfMonth} also carries a ${calSig.label} flag: ${calSig.mechanic}` : "";
  const divNote = num.methodDivergence
    ? ` Your Life Path reads ${num.lifePath.label} straight across and ${num.lifePathComponent.label} by components, giving both gears.`
    : "";
  const numGrounded = sanitizeGrounded(
    `With Life Path ${num.lifePath.label} in Personal Year ${num.timing.personalYear.value}, today runs on Universal Day ${uDay.value} (${uDay.meaning.archetype}) and Personal Day ${pDay.value} (${pDay.meaning.archetype}). Today's pace favors: ${uDay.meaning.day_tempo}${calNote}${divNote}`
  );
  const numAnxiety = sanitizeAnxiety(
    `universal day ${uDay.value}. personal day ${pDay.value}. personal year ${num.timing.personalYear.value}.\n\n${uDay.meaning.anxiety_line}`
  );

  const engines = [
    {
      id: "cardology",
      name: "Cardology",
      role: "Main chapter · 45%",
      score: cardScore.score,
      polarity: cardScore.polarity,
      signal: signalWord(cardScore.polarity),
      headline: cards.isJoker
        ? "Joker (outside 52-card spread)"
        : `${cards.today.birth.code} today inside ${cards.currentPeriod.planet} (${cards.currentPeriod.birth.code})`,
      grounded: cardGrounded,
      anxiety: cardAnxiety,
    },
    {
      id: "earth_branches",
      name: "Chinese Zodiac",
      role: "Yearly weather · 20%",
      score: branchScore.score,
      polarity: branchScore.polarity,
      signal: signalWord(branchScore.polarity),
      headline: `${branches.weather.label} (${branches.natal.branch} in ${branches.activeLunarYear.branch})`,
      grounded: branchGrounded,
      anxiety: branchAnxiety,
    },
    {
      id: "astrology",
      name: "Real-Sky Astrology",
      role: "Sky trigger · 20%",
      score: astroScore.score,
      polarity: astroScore.polarity,
      signal: signalWord(astroScore.polarity),
      headline: topHit ? `${transits.moonPhase.name} · ${topHit.transitBody} ${topHit.aspect} ${topHit.natalBody}` : `${transits.moonPhase.name} · Quiet natal sky`,
      grounded: astroGrounded,
      anxiety: astroAnxiety,
    },
    {
      id: "numerology",
      name: "Numerology",
      role: "Daily pace · 15%",
      score: numScore.score,
      polarity: numScore.polarity,
      signal: signalWord(numScore.polarity),
      headline: `Universal Day ${uDay.value} · Personal Day ${pDay.value} · PY ${num.timing.personalYear.value}`,
      grounded: numGrounded,
      anxiety: numAnxiety,
    },
  ];

  // Combined 4-Engine Analysis in plain English
  const tailwinds = engines.filter((e) => e.polarity === "supportive").map((e) => e.name);
  const steadies = engines.filter((e) => e.polarity === "neutral").map((e) => e.name);
  const drags = engines.filter((e) => e.polarity === "drag").map((e) => e.name);

  let bottomLine;
  if (verdict.id === "green_lock") {
    bottomLine = `All four engines lean strongly in your favor for ${intentSpec.label.toLowerCase()} on ${cards.targetDate} (${score}/100). This is a clean green window to act, publish, pitch, or lock terms without second-guessing.`;
  } else if (verdict.id === "lean_in") {
    bottomLine = `Taken together, the four engines give you a workable green-leaning day for ${intentSpec.label.toLowerCase()} on ${cards.targetDate} (${score}/100). Move the main ball forward, and handle one or two small guardrails cleanly.`;
  } else if (verdict.id === "mixed_tension") {
    bottomLine = `The four engines split on ${cards.targetDate} for ${intentSpec.label.toLowerCase()} (${score}/100). Some layers push forward while others flag friction, which makes today better for drafting, prepping, and reversible tests than high-stakes launches.`;
  } else {
    bottomLine = `Drag outweighs tailwind across the four engines on ${cards.targetDate} for ${intentSpec.label.toLowerCase()} (${score}/100). Use today to audit numbers, clean up loose ends, or rest instead of forcing an outcome.`;
  }

  const balanceBits = [];
  if (tailwinds.length) balanceBits.push(`Pushing with you: ${tailwinds.join(" and ")}.`);
  if (steadies.length) balanceBits.push(`Running steady in the background: ${steadies.join(" and ")}.`);
  if (drags.length) balanceBits.push(`Asking you to slow down or verify details: ${drags.join(" and ")}.`);

  const strongest = [...engines].sort((a, b) => b.score - a.score)[0];
  const weakest = [...engines].sort((a, b) => a.score - b.score)[0];
  const playIt =
    tensions.length > 0
      ? `How to play today: lean on ${strongest.name} (${strongest.score}/100) for momentum, while respecting the main friction point (${tensions[0].headline.toLowerCase()}).`
      : locks.length > 0
        ? `How to play today: your strongest lift comes from ${strongest.name} (${strongest.score}/100), backed by a clear cross-system lock (${locks[0].headline}). Keep ${weakest.name} (${weakest.score}/100) tidy and move.`
        : `How to play today: lean on ${strongest.name} (${strongest.score}/100) and keep your expectations grounded where ${weakest.name} (${weakest.score}/100) runs slower.`;

  const combinedGrounded = sanitizeGrounded([bottomLine, balanceBits.join(" "), playIt].join("\n\n"));

  const combinedAnxiety = sanitizeAnxiety(
    [
      `four engines checked for ${intentSpec.label.toLowerCase()} on ${cards.targetDate}: ${verdict.label} (${score}/100).`,
      tailwinds.length
        ? `helping you: ${tailwinds.join(", ")}.`
        : "no engine is handing you a free pass today.",
      drags.length
        ? `slowing you down: ${drags.join(", ")}. do not pretend you missed the warning.`
        : `loudest lever is ${strongest.name} (${strongest.score}/100). quietest is ${weakest.name} (${weakest.score}/100).`,
      verdict.anxiety_frame,
    ].join("\n\n")
  );

  return {
    combined: {
      grounded: combinedGrounded,
      anxiety: combinedAnxiety,
    },
    engines,
  };
}

export function scoreDayForIntent({ cards, branches, astro, transits, num, intent = "general" }) {
  const intentKey = RULES.intents[intent] ? intent : "general";
  const intentSpec = RULES.intents[intentKey];
  const w = RULES.hierarchy.weights;

  const layerScores = {
    cardology: scoreCardLayer(cards, intentSpec),
    earth_branches: scoreEarthBranchLayer(branches),
    astrology: scoreAstrologyLayer(transits, intentSpec),
    numerology: scoreNumerologyLayer(num, intentSpec),
  };

  let weighted =
    layerScores.cardology.score * w.cardology +
    layerScores.earth_branches.score * w.earth_branches +
    layerScores.astrology.score * w.astrology +
    layerScores.numerology.score * w.numerology;

  // Cross-system confluence bonus or stacked-drag penalty
  const supportiveCount = Object.values(layerScores).filter((x) => x.polarity === "supportive").length;
  const dragCount = Object.values(layerScores).filter((x) => x.polarity === "drag").length;
  if (supportiveCount >= 3) weighted += 7;
  if (dragCount >= 3) weighted -= 8;

  const score = clamp(Math.round(weighted), 5, 99);
  const verdict = pickVerdictBand(score);
  const { locks, tensions } = buildLocksAndTensions({
    cards,
    branches,
    astro,
    transits,
    num,
    layerScores,
    intentSpec,
  });

  // Build crisp Grounded & Anxiety-Style daily summaries
  const cardPart = cards.isJoker
    ? "December 31 Joker sits outside the 52-card spread."
    : `Your ${cards.currentPeriod.planet} 52-day chapter (${cards.currentPeriod.birth.code}) sets the main frame, with ${cards.today.birth.code} running today.`;

  const groundedSummary = sanitizeGrounded(
    `${verdict.label} (${score}/100) for ${intentSpec.label.toLowerCase()} on ${cards.targetDate}. ${cardPart} ${branches.activeLunarYear.fullSign} gives ${branches.weather.label} terrain, while Universal Day ${num.timing.universalDay.value} and Personal Day ${num.timing.personalDay.value} set the daily tempo. ${verdict.grounded_frame}`
  );

  const doAction = sanitizeGrounded(
    !cards.isJoker && cards.today.birth?.note?.dare
      ? cards.today.birth.note.dare
      : num.timing.universalDay.meaning.day_tempo
  );

  const avoidAction = sanitizeGrounded(
    tensions.length > 0
      ? tensions[0].headline + ". Slow down before making irreversible commitments."
      : branches.weather.watchFor
  );

  const surrealLine =
    !cards.isJoker && PLANET_SURREAL_DARE[cards.currentPeriod.planet]
      ? PLANET_SURREAL_DARE[cards.currentPeriod.planet]
      : "drink cold water standing by a window. text no one.";

  const anxietySummary = sanitizeAnxiety(
    [
      `${cards.targetDate}. ${verdict.label} (${score}/100).`,
      cards.isJoker
        ? "joker card. no grid is saving you today."
        : `${cards.today.birth.code} today inside your ${cards.currentPeriod.planet} chapter (${cards.currentPeriod.birth.code}). ${branches.natal.branch} in a ${branches.activeLunarYear.branch} year.`,
      verdict.anxiety_frame,
      surrealLine,
    ].join("\n\n")
  );

  const plainLanguage = buildPlainLanguageAnalysis({
    cards,
    branches,
    astro,
    transits,
    num,
    layerScores,
    verdict,
    score,
    intentSpec,
    locks,
    tensions,
  });

  return {
    date: cards.targetDate,
    intent: intentKey,
    intentLabel: intentSpec.label,
    score,
    verdict: {
      id: verdict.id,
      label: verdict.label,
    },
    supportiveLayers: supportiveCount,
    dragLayers: dragCount,
    layerScores,
    locks,
    tensions,
    plainLanguage,
    grounded: {
      summary: groundedSummary,
      doToday: doAction,
      watchFor: avoidAction,
    },
    anxiety: {
      summary: anxietySummary,
    },
  };
}

export function computeQuadProfile({
  birthdate,
  targetDate = getTodayIso(),
  fullName = "",
  birthTime = "",
  city = "",
  tz = "",
  houseSystem = "whole-sign",
  intent = "general",
}) {
  const cards = computeCardBlueprint(birthdate, targetDate);
  const branches = computeEarthBranches(birthdate, targetDate);
  const astro = computeNatalChart({ birthdate, birthTime, city, tz, houseSystem });
  const transits = computeTransits(astro, targetDate);
  const num = computeNumerology(birthdate, targetDate, fullName);

  const confluence = scoreDayForIntent({ cards, branches, astro, transits, num, intent });

  const baseProfile = {
    meta: {
      engine: "quad-blueprint-core",
      version: "1.0.0",
      birthdate,
      targetDate,
      fullName: fullName || null,
      hierarchyWeights: RULES.hierarchy.weights,
    },
    layers: {
      cardology: cards,
      earthBranches: branches,
      astrology: { natal: astro, transits },
      numerology: num,
    },
    confluence,
  };
  baseProfile.companion = buildPersonalCompanion(baseProfile);
  return baseProfile;
}

export function scanTacticalWindows({
  birthdate,
  startDate = getTodayIso(),
  days = 30,
  intent = "general",
  fullName = "",
  birthTime = "",
  city = "",
  tz = "",
  topN = 5,
}) {
  const safeDays = clamp(Math.trunc(Number(days) || 30), 3, 120);
  const astro = computeNatalChart({ birthdate, birthTime, city, tz });
  const results = [];

  for (let i = 0; i < safeDays; i++) {
    const d = isoAddDays(startDate, i);
    const cards = computeCardBlueprint(birthdate, d);
    const branches = computeEarthBranches(birthdate, d);
    const transits = computeTransits(astro, d);
    const num = computeNumerology(birthdate, d, fullName);
    const scored = scoreDayForIntent({ cards, branches, astro, transits, num, intent });

    results.push({
      date: d,
      score: scored.score,
      verdict: scored.verdict.label,
      verdictId: scored.verdict.id,
      cardToday: cards.isJoker ? "Joker" : cards.today.birth.code,
      periodPlanet: cards.isJoker ? "Joker" : cards.currentPeriod.planet,
      lunarWeather: branches.weather.label,
      universalDay: num.timing.universalDay.value,
      personalDay: num.timing.personalDay.value,
      calendarDayFlag: num.timing.calendarDaySignature?.label || null,
      supportiveLayers: scored.supportiveLayers,
      dragLayers: scored.dragLayers,
      tensionCount: scored.tensions.length,
      groundedNote: scored.grounded.summary,
      anxietyNote: scored.anxiety.summary,
    });
  }

  const sortedBest = [...results].sort((a, b) => b.score - a.score || a.date.localeCompare(b.date));
  const sortedDrag = [...results].sort((a, b) => a.score - b.score || a.date.localeCompare(b.date));

  return {
    birthdate,
    startDate,
    endDate: isoAddDays(startDate, safeDays - 1),
    daysScanned: safeDays,
    intent: RULES.intents[intent] ? intent : "general",
    intentLabel: (RULES.intents[intent] || RULES.intents.general).label,
    bestWindows: sortedBest.slice(0, topN),
    dragWindows: sortedDrag.slice(0, topN),
    allDays: results,
  };
}

export async function compareQuadProfiles(personA, personB, targetDate = getTodayIso(), role = "partner") {
  const nameA = personA.fullName || personA.name || "Person A";
  const nameB = personB.fullName || personB.name || "Person B";

  const quadA = computeQuadProfile({ ...personA, targetDate });
  const quadB = computeQuadProfile({ ...personB, targetDate });

  const cardComp = await compareCardBlueprints(
    quadA.layers.cardology,
    quadB.layers.cardology,
    nameA,
    nameB,
    targetDate
  );
  const branchComp = compareEarthBranches(personA.birthdate, personB.birthdate, targetDate);
  const astroComp = compareAstrology(quadA.layers.astrology.natal, quadB.layers.astrology.natal);
  const numComp = compareNumerology(
    personA.birthdate,
    personB.birthdate,
    targetDate,
    nameA,
    nameB
  );

  // Score combined behavioral alignment (never a relationship verdict, purely friction vs ease index)
  const cardEase = cardComp.permanentLinks.length > 0 ? 64 : 52;
  const branchEase = clamp(Math.round(52 + branchComp.score * 18), 18, 92);
  const numEase = clamp(Math.round(52 + numComp.score * 16), 22, 88);
  const hardSynastry = astroComp.crossAspects.filter((a) => a.nature === "challenging").length;
  const softSynastry = astroComp.crossAspects.filter((a) => a.nature === "harmonious").length;
  const astroEase = clamp(Math.round(52 + (softSynastry - hardSynastry) * 5), 22, 90);

  const w = RULES.hierarchy.weights;
  const alignmentIndex = clamp(
    Math.round(
      cardEase * w.cardology +
        branchEase * w.earth_branches +
        astroEase * w.astrology +
        numEase * w.numerology
    ),
    10,
    95
  );

  const topCardLine = cardComp.permanentLinks[0]
    ? cardComp.permanentLinks[0].summary
    : `No direct permanent seat overlap between ${quadA.layers.cardology.birthCard?.code || "Joker"} and ${quadB.layers.cardology.birthCard?.code || "Joker"}; shared timing days carry more weight.`;

  const groundedSummary = sanitizeGrounded(
    `${nameA} (${quadA.layers.cardology.birthCard?.code || "Joker"}, ${quadA.layers.earthBranches.natal.fullSign}, Life Path ${quadA.layers.numerology.lifePath.value}) and ${nameB} (${quadB.layers.cardology.birthCard?.code || "Joker"}, ${quadB.layers.earthBranches.natal.fullSign}, Life Path ${quadB.layers.numerology.lifePath.value}) score ${alignmentIndex}/100 on behavioral ease. ${topCardLine} On the Earth Branch wheel, ${branchComp.summary} In numerology, ${numComp.summary} Patterns show friction and ease, never a verdict on what you choose to build.`
  );

  const anxietySummary = sanitizeAnxiety(
    [
      `${nameA} (${quadA.layers.cardology.birthCard?.code || "joker"} / ${quadA.layers.earthBranches.natal.branch}) + ${nameB} (${quadB.layers.cardology.birthCard?.code || "joker"} / ${quadB.layers.earthBranches.natal.branch}).`,
      `ease index ${alignmentIndex}/100. branch pairing: ${branchComp.label}.`,
      branchComp.watchFor,
      cardComp.sharedAlerts[0]
        ? `next shared card day: ${cardComp.sharedAlerts[0].date} (${cardComp.sharedAlerts[0].card}).`
        : "put expectations in writing before guessing what they meant.",
    ].join("\n\n")
  );

  const result = {
    targetDate,
    role,
    alignmentIndex,
    personA: {
      name: nameA,
      birthdate: personA.birthdate,
      birthCard: quadA.layers.cardology.birthCard?.code || "Joker",
      branch: quadA.layers.earthBranches.natal.fullSign,
      sunSign: quadA.layers.astrology.natal.byKey.Sun.sign,
      lifePath: quadA.layers.numerology.lifePath.label,
    },
    personB: {
      name: nameB,
      birthdate: personB.birthdate,
      birthCard: quadB.layers.cardology.birthCard?.code || "Joker",
      branch: quadB.layers.earthBranches.natal.fullSign,
      sunSign: quadB.layers.astrology.natal.byKey.Sun.sign,
      lifePath: quadB.layers.numerology.lifePath.label,
    },
    layers: {
      cardology: cardComp,
      earthBranches: branchComp,
      astrology: astroComp,
      numerology: numComp,
    },
    synthesis: {
      grounded: groundedSummary,
      anxiety: anxietySummary,
    },
  };
  result.companion = buildRelationshipCompanion(result, quadA, quadB, role);
  return result;
}
