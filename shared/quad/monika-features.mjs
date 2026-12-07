/**
 * Monika-Spec Deep Companion Modules:
 *   1. Monthly Companion Reading (any calendar month YYYY-MM, overlapping 52-day shifts, weekly cards, New/Full Moon, top dates)
 *   2. Life Eras & Age Explorer (inspect any age 1..90: 7-Year Septennial Cycle, 5 Annual Anchors, 7x52-day chapters, Pinnacle & Lunar Year)
 *   3. Whole-Household Family Hub + Dedicated Child Support Playbook (3+ person triad + every pair + deep parenting playbook)
 *   4. Interactive 52-Card Grand Solar Spread Atlas (authentic Life Spread & Spirit Spread 7x7 + Crown Line, with user & family seats lit up)
 *
 * Strictly Humanizer-compliant (zero em-dashes, zero AI tells, zero brand leakage, zero fatalism).
 */

import { CardBlueprints as CB } from "../../vendor/engine.mjs";
import { computeCardBlueprint } from "./cardology.mjs";
import { computeEarthBranches, compareEarthBranches } from "./earth-branches.mjs";
import { computeNatalChart, computeTransits } from "./astrology.mjs";
import { computeNumerology } from "./numerology.mjs";
import { computeQuadProfile, compareQuadProfiles, scoreDayForIntent } from "./confluence.mjs";

function cleanWarm(str) {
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

function cleanAnxiety(str) {
  if (!str) return "";
  return String(str)
    .replace(/\u2014|\u2013/g, ".")
    .replace(/!/g, ".")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .toLowerCase();
}

const PLANET_COLS_RTL = ["Neptune", "Uranus", "Saturn", "Jupiter", "Mars", "Venus", "Mercury"];
const PLANET_ROWS_TTB = ["Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune"];
const CROWN_LABELS = ["Crown · Saturn", "Crown · Uranus", "Crown · Neptune"];

const RANK_GROUPS = [
  {
    id: "aces",
    title: "Aces (1): Fresh starts and solo spark",
    ranks: ["A"],
    meaning: "Aces open a brand-new cycle. They carry initiative, curiosity, and hunger to start something of your own, paired with restlessness if you try to copy someone else's template.",
  },
  {
    id: "early",
    title: "Twos through Fives (2 to 5): Connection, creation, structure, and change",
    ranks: ["2", "3", "4", "5"],
    meaning: "Twos learn partnership and calibration. Threes explore creativity and voice. Fours build sturdy walls and home foundations. Fives break out of stale boxes through movement, travel, and experiments.",
  },
  {
    id: "mid",
    title: "Sixes through Tens (6 to 10): Responsibility, trust, mastery, and completion",
    ranks: ["6", "7", "8", "9", "10"],
    meaning: "Sixes hold balance and promises. Sevens question surface answers to find deeper truth. Eights wield practical power and resources. Nines finish big chapters and let go. Tens bring visible accomplishment and public scale.",
  },
  {
    id: "courts",
    title: "Jacks, Queens, and Kings (11 to 13): Creative voice, stewardship, and authority",
    ranks: ["J", "Q", "K"],
    meaning: "Jacks bring fresh, playful, unconventional angles. Queens hold calm command over people, craft, and environments. Kings carry decisive leadership, high standards, and ownership of the whole room.",
  },
];

const SUIT_CHILD_PLAYBOOK = {
  "♥": {
    name: "Hearts",
    emotionalCore: "Relationship-first and deeply tuned to tone of voice. Feels safest when affection is spoken out loud and repaired quickly after conflict.",
    learningStyle: "Learns best through stories, warm connection with a teacher or parent, and seeing how an idea helps real people.",
    stressTrigger: "Cold silence, feeling brushed off, or hearing sharp criticism in front of other people.",
    whatWorksInstead: "Start with connection before correction: sit beside them, name what they are feeling, and reassure them the bond is steady before setting the boundary.",
    praiseStyle: "Notice their kindness, honesty, and emotional courage rather than only praising grades or performance.",
  },
  "♣": {
    name: "Clubs",
    emotionalCore: "Fast-minded, questioning, and observant. Needs to make sense of what is happening before feelings can settle.",
    learningStyle: "Learns best through dialogue, books, experiments, asking 'why', and teaching back what they just figured out.",
    stressTrigger: "Arbitrary rules with zero explanation ('because I said so'), boredom, or being interrupted mid-thought.",
    whatWorksInstead: "Give them the honest reason behind a rule, offer two concrete choices, and let them help design the solution so their mind works with you instead of debating you.",
    praiseStyle: "Notice their curiosity, sharp questions, and the effort they put into finishing an idea past the first exciting spark.",
  },
  "♦": {
    name: "Diamonds",
    emotionalCore: "Practical, fairness-minded, and quietly proud. Feels safest when expectations, promises, and routines are concrete and predictable.",
    learningStyle: "Learns best through hands-on projects, tangible goals, building real things, and seeing visible progress.",
    stressTrigger: "Moving goalposts, broken promises, or feeling compared unfairly to peers or siblings.",
    whatWorksInstead: "Keep promises literally, give them real age-appropriate ownership (a project, small allowance, or clear chore), and celebrate measurable follow-through.",
    praiseStyle: "Praise specific craft, resourcefulness, and keeping their word rather than generic cheerleading.",
  },
  "♠": {
    name: "Spades",
    emotionalCore: "Old-soul determination with strong private willpower. Takes life seriously even when young and needs respect for their inner space.",
    learningStyle: "Learns best through real mastery, physical movement, deep focus on one interest at a time, and hands-on problem solving.",
    stressTrigger: "Public power struggles, micromanaging every step, or rushing them out of deep focus without warning.",
    whatWorksInstead: "Give a five-minute transition warning, step out of win-lose arguments, give them meaningful responsibility, and protect quiet downtime after busy days.",
    praiseStyle: "Acknowledge their persistence, grit, and quiet dependability, and remind them they do not have to carry everything alone.",
  },
};

const MOON_ELEMENT_CHILD = {
  Fire: "Emotions flare bright and pass fast. Physical movement (a walk, sport, or shaking off steam) calms them faster than a long lecture.",
  Earth: "Emotions settle through physical comfort, steady snacks and sleep rhythms, and knowing what happens next on the schedule.",
  Air: "Emotions settle once put into words. Ask curious, calm questions and avoid demanding an instant emotional reaction.",
  Water: "Emotions run deep and pick up the whole household's mood. Give private decompression time and gentle one-on-one check-ins.",
};

// ==================== 1. MONTHLY COMPANION READING ====================

export function computeMonthlyReading({
  birthdate,
  yearMonth,
  fullName = "",
  birthTime = "",
  city = "",
  intent = "general",
}) {
  const now = new Date();
  const safeYM = /^\d{4}-\d{2}$/.test(String(yearMonth || ""))
    ? yearMonth
    : `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const [y, m] = safeYM.split("-").map(Number);
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const monthLabel = new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

  const astro = computeNatalChart({ birthdate, birthTime, city });
  const dailyRows = [];
  const periodMap = new Map();
  const weeklyMap = new Map();
  const moonHighlights = [];
  let prevPhase = null;

  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const cards = computeCardBlueprint(birthdate, iso);
    const branches = computeEarthBranches(birthdate, iso);
    const transits = computeTransits(astro, iso);
    const num = computeNumerology(birthdate, iso, fullName);
    const scored = scoreDayForIntent({ cards, branches, astro, transits, num, intent });

    if (!cards.isJoker) {
      const pKey = `${cards.currentPeriod.planet}:${cards.currentPeriod.birth.code}:${cards.currentPeriod.start}`;
      if (!periodMap.has(pKey)) {
        periodMap.set(pKey, {
          planet: cards.currentPeriod.planet,
          cardCode: cards.currentPeriod.birth.code,
          cardName: cards.currentPeriod.birth.name,
          start: cards.currentPeriod.start,
          end: cards.currentPeriod.end,
          startLabel: cards.currentPeriod.startLabel,
          endLabel: cards.currentPeriod.endLabel,
          firstDayInMonth: iso,
          title: cards.currentPeriod.reading?.title || `${cards.currentPeriod.planet} Chapter`,
          omenLine: cleanWarm(cards.currentPeriod.reading?.omenLine || ""),
          practice: cleanWarm(cards.currentPeriod.reading?.practice || ""),
          reflection: cleanWarm(cards.currentPeriod.reading?.reflection || ""),
        });
      }
      const wKey = `${cards.currentWeek.start}:${cards.currentWeek.birth.code}`;
      if (!weeklyMap.has(wKey)) {
        weeklyMap.set(wKey, {
          start: cards.currentWeek.start,
          end: cards.currentWeek.end,
          startLabel: cards.currentWeek.startLabel,
          endLabel: cards.currentWeek.endLabel,
          planet: cards.currentWeek.planet,
          cardCode: cards.currentWeek.birth.code,
          cardName: cards.currentWeek.birth.name,
          light: cleanWarm(cards.currentWeek.birth.note?.light || cards.currentWeek.birth.sweetSpot || ""),
          dare: cleanWarm(cards.currentWeek.birth.note?.dare || ""),
        });
      }
    }

    const phaseName = transits.moonPhase?.name;
    if ((phaseName === "New Moon" || phaseName === "Full Moon") && phaseName !== prevPhase) {
      moonHighlights.push({
        date: iso,
        phase: phaseName,
        note:
          phaseName === "New Moon"
            ? "Clean reset window for starting one fresh priority quietly."
            : "Peak visibility and heightened emotion; pause before reacting.",
      });
    }
    prevPhase = phaseName;

    dailyRows.push({
      date: iso,
      score: scored.score,
      verdict: scored.verdict.label,
      verdictId: scored.verdict.id,
      cardToday: cards.isJoker ? "Joker" : cards.today.birth.code,
      periodPlanet: cards.isJoker ? "Joker" : cards.currentPeriod.planet,
      universalDay: num.timing.universalDay.value,
      personalDay: num.timing.personalDay.value,
      groundedNote: scored.grounded.summary,
      anxietyNote: scored.anxiety.summary,
    });
  }

  const periodsInMonth = [...periodMap.values()];
  const weeksInMonth = [...weeklyMap.values()];
  const avgScore = Math.round(dailyRows.reduce((s, r) => s + r.score, 0) / dailyRows.length);
  const bestDays = [...dailyRows].sort((a, b) => b.score - a.score || a.date.localeCompare(b.date)).slice(0, 4);
  const slowDays = [...dailyRows].sort((a, b) => a.score - b.score || a.date.localeCompare(b.date)).slice(0, 3);

  const midIso = `${y}-${String(m).padStart(2, "0")}-15`;
  const midBranch = computeEarthBranches(birthdate, midIso);
  const midNum = computeNumerology(birthdate, midIso, fullName);

  const chapterShiftText =
    periodsInMonth.length > 1
      ? `${monthLabel} is a turning-point month: you open inside your ${periodsInMonth[0].planet} chapter (${periodsInMonth[0].cardCode}: ${periodsInMonth[0].title}) and then shift into your ${periodsInMonth[1].planet} chapter (${periodsInMonth[1].cardCode}: ${periodsInMonth[1].title}) starting around ${periodsInMonth[1].firstDayInMonth}. Notice how your priorities pivot in the second half of the month rather than forcing early-month rules onto late-month terrain.`
      : periodsInMonth.length === 1
        ? `All of ${monthLabel} sits inside your ${periodsInMonth[0].planet} 52-day chapter (${periodsInMonth[0].cardCode}: ${periodsInMonth[0].title}). ${periodsInMonth[0].omenLine} Having the entire month under one steady chapter gives you room to go deep instead of rushing.`
        : `${monthLabel} moves steadily across your Chinese Zodiac, planetary transits, and numerology cadence.`;

  const overviewParagraphs = [
    cleanWarm(chapterShiftText),
    cleanWarm(
      `Across the wider calendar, you are moving through a ${midBranch.activeLunarYear.fullSign} lunar year (${midBranch.weather.label} for your natal ${midBranch.natal.fullSign}) and Personal Year ${midNum.timing.personalYear.value} (${midNum.timing.personalYear.meaning.archetype}). The average daily pace this month lands at ${avgScore}/100, with your strongest open windows clustering around ${bestDays.slice(0, 2).map((d) => `${d.date} (${d.cardToday}, ${d.score}/100)`).join(" and ")}.`
    ),
    cleanWarm(
      `${periodsInMonth[0]?.practice ? `Practical focus for ${monthLabel}: ${periodsInMonth[0].practice} ` : ""}Save the slower days (${slowDays.slice(0, 2).map((d) => d.date).join(", ")}) for recovery, reviewing paperwork, and trimming clutter rather than forcing big yes-or-no decisions.`
    ),
  ];

  const monthlyPrompt =
    periodsInMonth[0]?.reflection ||
    `What one habit or commitment in ${monthLabel} deserves your full attention instead of half-effort?`;

  const anxietySummary = cleanAnxiety(
    [
      `${monthLabel}. average pace ${avgScore}/100.`,
      periodsInMonth.length > 1
        ? `mid-month chapter turn: ${periodsInMonth[0].planet} (${periodsInMonth[0].cardCode}) into ${periodsInMonth[1].planet} (${periodsInMonth[1].cardCode}).`
        : periodsInMonth[0]
          ? `whole month sits in ${periodsInMonth[0].planet} (${periodsInMonth[0].cardCode}).`
          : `steady monthly terrain.`,
      `best days to press: ${bestDays.slice(0, 2).map((d) => d.date).join(" and ")}.`,
      `slow days to keep your mouth shut and review the fine print: ${slowDays.slice(0, 2).map((d) => d.date).join(" and ")}.`,
    ].join("\n\n")
  );

  return {
    yearMonth: safeYM,
    monthLabel,
    avgScore,
    periodsInMonth,
    weeksInMonth,
    moonHighlights,
    bestDays,
    slowDays,
    overviewParagraphs,
    monthlyPrompt: cleanWarm(monthlyPrompt),
    anxietySummary,
  };
}

// ==================== 2. LIFE ERAS & AGE EXPLORER ====================

export function computeLifeEra({ birthdate, age, fullName = "", birthTime = "", city = "" }) {
  const [bYear, bMonth, bDay] = birthdate.split("-").map(Number);
  const safeAge = Math.max(0, Math.min(89, Math.trunc(Number(age) || 0)));

  // Pick a date 7 days after that birthday so the year cards & personal year are locked cleanly into that age
  const anchorDt = new Date(Date.UTC(bYear + safeAge, bMonth - 1, bDay + 7));
  const anchorIso = anchorDt.toISOString().slice(0, 10);

  const cards = computeCardBlueprint(birthdate, anchorIso);
  const branches = computeEarthBranches(birthdate, anchorIso);
  const num = computeNumerology(birthdate, anchorIso, fullName);

  let septennial = null;
  if (!cards.isJoker) {
    try {
      septennial = CB.cardology.getSeptennial(cards.birthCard.code, safeAge);
    } catch {
      septennial = null;
    }
  }

  const yearRoles = !cards.isJoker
    ? [
        { role: "Long Range", card: cards.year.longRange, essay: cards.year.roleReadings?.["Long Range"], plainRole: "Big theme of this entire year of life" },
        { role: "Pluto", card: cards.year.pluto, essay: cards.year.roleReadings?.["Pluto"], plainRole: "What this age asks you to transform or release" },
        { role: "Result", card: cards.year.result, essay: cards.year.roleReadings?.["Result"], plainRole: "What the year pays back for that work" },
        { role: "Environment", card: cards.year.environment, essay: cards.year.roleReadings?.["Environment"], plainRole: "Support and helpful people around you" },
        { role: "Displacement", card: cards.year.displacement, essay: cards.year.roleReadings?.["Displacement"], plainRole: "Where you sit and what stretches you" },
      ].map((r) => ({
        role: r.role,
        plainRole: r.plainRole,
        cardCode: r.card?.code || "-",
        cardName: r.card?.name || "-",
        title: r.essay?.title || r.card?.title || r.role,
        reading: cleanWarm(r.essay?.reading || r.card?.coreIdentity || r.card?.note?.light || ""),
        reflection: cleanWarm(r.essay?.reflection || r.card?.note?.dare || ""),
      }))
    : [];

  const periods = !cards.isJoker
    ? (cards.year.periods || []).map((p) => ({
        index: p.index,
        planet: p.planet,
        startLabel: p.startLabel,
        endLabel: p.endLabel,
        cardCode: p.birth?.code || "-",
        cardName: p.birth?.name || "-",
        title: p.reading?.title || `${p.planet} Chapter`,
        omenLine: cleanWarm(p.reading?.omenLine || ""),
        longReading: (p.reading?.longReading || []).map(cleanWarm),
        practice: cleanWarm(p.reading?.practice || p.birth?.note?.dare || ""),
      }))
    : [];

  const eraStory = !cards.isJoker
    ? [
        cleanWarm(
          `Age ${safeAge} (${cards.year.startLabel} to ${cards.year.endLabel}) is year ${cards.year.longRange.yearInCycle} of your 7-year cycle spanning ages ${cards.year.longRange.cycleStartAge} to ${cards.year.longRange.cycleEndAge}. Your Long Range theme card is the ${cards.year.longRange.name} (${cards.year.longRange.code}), while ${cards.year.pluto.name} (${cards.year.pluto.code}) marks the core change this year invites and ${cards.year.result.name} (${cards.year.result.code}) shows what grows out of it.`
        ),
        cleanWarm(
          `At age ${safeAge}, you are also inside your ${num.currentPinnacle.title} (${num.currentPinnacle.ageRangeLabel}) with Pinnacle ${num.currentPinnacle.pinnacle.value} (${num.currentPinnacle.pinnacle.meaning.archetype}), Personal Year ${num.timing.personalYear.value} (${num.timing.personalYear.meaning.archetype}), and a ${branches.activeLunarYear.fullSign} lunar year (${branches.weather.label}).`
        ),
      ]
    : [
        cleanWarm(
          `At age ${safeAge}, you sit inside your ${num.currentPinnacle.title} (${num.currentPinnacle.ageRangeLabel}) with Personal Year ${num.timing.personalYear.value} and a ${branches.activeLunarYear.fullSign} lunar year (${branches.weather.label}).`
        ),
      ];

  return {
    birthdate,
    age: safeAge,
    anchorDate: anchorIso,
    yearRange: !cards.isJoker ? `${cards.year.startLabel} to ${cards.year.endLabel}` : `${bYear + safeAge}`,
    lunarWeather: branches.weather.label,
    lunarSign: branches.activeLunarYear.fullSign,
    personalYear: num.timing.personalYear.value,
    pinnacle: {
      title: num.currentPinnacle.title,
      ageRangeLabel: num.currentPinnacle.ageRangeLabel,
      value: num.currentPinnacle.pinnacle.value,
      archetype: num.currentPinnacle.pinnacle.meaning.archetype,
      challenge: num.currentPinnacle.challenge,
    },
    septennial: septennial
      ? {
          cycleNumber: septennial.cycle,
          yearInCycle: septennial.current_year_in_cycle,
          years: septennial.years.map((y) => ({
            age: y.age_at_start,
            cardCode: y.card,
            yearInCycle: y.year_in_cycle,
            isCurrentAge: y.age_at_start === safeAge,
          })),
        }
      : null,
    eraStory,
    yearRoles,
    periods,
  };
}

// ==================== 3. WHOLE-HOUSEHOLD FAMILY HUB & CHILD PLAYBOOK ====================

function buildChildPlaybook(childMember, childQuad, parentQuads, parentPairs) {
  const c = childQuad.layers.cardology;
  const b = childQuad.layers.earthBranches;
  const moon = childQuad.layers.astrology.natal.byKey.Moon;
  const sun = childQuad.layers.astrology.natal.byKey.Sun;
  const n = childQuad.layers.numerology;

  const suitKey = !c.isJoker ? c.birthCard.suit : "♣";
  const suitInfo = SUIT_CHILD_PLAYBOOK[suitKey] || SUIT_CHILD_PLAYBOOK["♥"];
  const moonTip = MOON_ELEMENT_CHILD[moon.element] || MOON_ELEMENT_CHILD.Earth;

  const whoTheyAre = [
    cleanWarm(
      `${childMember.name} is wired around ${c.isJoker ? "the Joker, bringing unusual curiosity and adaptability across settings" : `the ${c.birthCard.name} (${c.birthCard.code})${c.primaryRuling ? ` paired with the ${c.primaryRuling.name} (${c.primaryRuling.code}) as their Planetary Ruling Card` : ""}. ${c.birthCard.coreIdentity || ""}`}`
    ),
    cleanWarm(
      `With a ${b.natal.fullSign} Chinese Zodiac sign (${b.natal.trineName}), ${sun.sign} Sun, ${moon.sign} Moon, and Life Path ${n.lifePath.label} (${n.lifePath.meaning.archetype}), their natural spark shows up best when ${b.natal.profile.sweetSpot.charAt(0).toLowerCase() + b.natal.profile.sweetSpot.slice(1)}`
    ),
  ];

  const emotionalAndLearning = [
    cleanWarm(
      `Emotional core (${suitInfo.name} suit + ${moon.sign} Moon): ${suitInfo.emotionalCore} ${moonTip}`
    ),
    cleanWarm(
      `How ${childMember.name} learns and communicates best: ${suitInfo.learningStyle}`
    ),
  ];

  const triggersAndSupport = [
    cleanWarm(
      `What tends to trigger resistance or shutdown: ${suitInfo.stressTrigger} Under stress, watch for this pattern from their blueprint: ${!c.isJoker ? c.birthCard.lens?.under || c.birthCard.watchFor || b.natal.profile.under : b.natal.profile.under}`
    ),
    cleanWarm(
      `What works much better instead: ${suitInfo.whatWorksInstead} When encouraging them: ${suitInfo.praiseStyle}`
    ),
  ];

  const rightNowSeason = !c.isJoker
    ? [
        cleanWarm(
          `Right now (${c.currentPeriod.startLabel} to ${c.currentPeriod.endLabel}), ${childMember.name} is moving through their ${c.currentPeriod.planet} 52-day season (${c.currentPeriod.birth.code}: ${c.currentPeriod.reading?.title || c.currentPeriod.planet}). ${c.currentPeriod.reading?.omenLine || ""} Meanwhile, this ${b.activeLunarYear.fullSign} lunar year feels like a ${b.weather.label} for them: ${b.weather.summary}`
        ),
      ]
    : [
        cleanWarm(
          `This ${b.activeLunarYear.fullSign} lunar year brings a ${b.weather.label} for ${childMember.name}: ${b.weather.summary}`
        ),
      ];

  const parentLinks = parentPairs.map((pair) => ({
    label: `${pair.personA.name} and ${childMember.name}`,
    branchLabel: pair.layers.earthBranches.label,
    summary: cleanWarm(
      `${pair.layers.cardology.permanentLinks[0] ? `${pair.layers.cardology.permanentLinks[0].summary} ` : ""}${pair.layers.earthBranches.summary} ${pair.layers.earthBranches.watchFor}`
    ),
    nextSharedDay: pair.layers.cardology.sharedAlerts[0] || null,
  }));

  return {
    childId: childMember.id,
    childName: childMember.name,
    birthdate: childMember.birthdate,
    age: n.age,
    birthCard: c.isJoker ? "Joker" : c.birthCard.code,
    birthCardName: c.isJoker ? "Joker" : c.birthCard.name,
    rulingCard: c.isJoker ? null : c.primaryRuling?.code || null,
    branch: b.natal.fullSign,
    sunSign: sun.sign,
    moonSign: moon.sign,
    lifePath: n.lifePath.label,
    currentPeriod: c.isJoker ? null : `${c.currentPeriod.planet} (${c.currentPeriod.birth.code})`,
    sections: [
      { title: `Who ${childMember.name} is at their core`, paragraphs: whoTheyAre },
      { title: `Emotional needs and how they learn best`, paragraphs: emotionalAndLearning },
      { title: `What triggers pushback, and what works instead`, paragraphs: triggersAndSupport },
      { title: `What ${childMember.name} is moving through right now`, paragraphs: rightNowSeason },
    ],
    parentLinks,
  };
}

export async function computeFamilyHub({ owner, members = [], targetDate }) {
  const ownerName = owner.name || "You";
  const ownerQuad = computeQuadProfile({
    birthdate: owner.birthdate,
    targetDate,
    fullName: ownerName,
    birthTime: owner.birth_time || owner.birthTime || "",
    city: owner.birth_city || owner.birthCity || "",
  });

  const allPeople = [
    {
      id: "owner",
      name: ownerName,
      birthdate: owner.birthdate,
      role: "owner",
      quad: ownerQuad,
    },
  ];

  for (const m of members) {
    const q = computeQuadProfile({
      birthdate: m.birthdate,
      targetDate,
      fullName: m.name,
      birthTime: m.birth_time || m.birthTime || "",
      city: m.birth_city || m.birthCity || "",
    });
    allPeople.push({
      id: m.id,
      name: m.name,
      birthdate: m.birthdate,
      role: m.role || "partner",
      quad: q,
    });
  }

  // Compute every pair (owner with every member, plus partner with every child!)
  const pairs = [];
  for (let i = 0; i < allPeople.length; i++) {
    for (let j = i + 1; j < allPeople.length; j++) {
      const p1 = allPeople[i];
      const p2 = allPeople[j];
      const pairRole =
        p1.role === "child" || p2.role === "child"
          ? "child"
          : p1.role === "work" || p2.role === "work"
            ? "work"
            : "partner";
      const cmp = await compareQuadProfiles(
        { fullName: p1.name, birthdate: p1.birthdate },
        { fullName: p2.name, birthdate: p2.birthdate },
        targetDate,
        pairRole
      );
      pairs.push({
        id: `${p1.id}__${p2.id}`,
        aId: p1.id,
        bId: p2.id,
        role: pairRole,
        label: `${p1.name} + ${p2.name}`,
        ...cmp,
      });
    }
  }

  // Build Child Support Playbooks for every member with role === "child"
  const childPlaybooks = allPeople
    .filter((p) => p.role === "child")
    .map((child) => {
      const relevantPairs = pairs.filter((pr) => pr.aId === child.id || pr.bId === child.id).map((pr) => {
        if (pr.aId === child.id) {
          return { ...pr, personA: pr.personB, personB: pr.personA };
        }
        return pr;
      });
      return buildChildPlaybook(child, child.quad, allPeople.filter((x) => x.role !== "child"), relevantPairs);
    });

  // Whole-Household Synthesis (for 2+ total people, especially shines at 3+ like Me + Husband + Son!)
  const suitBalance = { Hearts: 0, Clubs: 0, Diamonds: 0, Spades: 0 };
  const suitNames = { "♥": "Hearts", "♣": "Clubs", "♦": "Diamonds", "♠": "Spades" };
  for (const p of allPeople) {
    const c = p.quad.layers.cardology;
    if (!c.isJoker) {
      suitBalance[suitNames[c.birthCard.suit]] += 2;
      if (c.primaryRuling) suitBalance[suitNames[c.primaryRuling.suit]] += 1;
    }
  }
  const sortedSuits = Object.entries(suitBalance).sort((a, b) => b[1] - a[1]);
  const topSuit = sortedSuits[0];
  const quietSuit = sortedSuits[sortedSuits.length - 1];

  const clashPairs = pairs.filter(
    (pr) => pr.layers.earthBranches.relationCode === "clash_year" || pr.layers.earthBranches.relationCode === "harm_year"
  );
  const allyPairs = pairs.filter(
    (pr) => pr.layers.earthBranches.relationCode === "secret_friend" || pr.layers.earthBranches.relationCode === "trine_ally"
  );

  // Merge upcoming shared card days across the whole household
  const familyDays = [];
  for (const pr of pairs) {
    for (const al of (pr.layers.cardology.sharedAlerts || []).slice(0, 3)) {
      familyDays.push({
        date: al.date,
        pairLabel: pr.label,
        card: al.card,
        title: al.title,
        detail: al.detail,
      });
    }
  }
  familyDays.sort((a, b) => a.date.localeCompare(b.date));

  const memberSnapshots = allPeople.map((p) => {
    const c = p.quad.layers.cardology;
    const b = p.quad.layers.earthBranches;
    const a = p.quad.layers.astrology.natal;
    const n = p.quad.layers.numerology;
    return {
      id: p.id,
      name: p.name,
      role: p.role,
      birthdate: p.birthdate,
      age: n.age,
      birthCard: c.isJoker ? "Joker" : c.birthCard.code,
      birthCardName: c.isJoker ? "Joker" : c.birthCard.name,
      rulingCard: c.isJoker ? null : c.primaryRuling?.code || null,
      currentPeriod: c.isJoker ? "Outside spread" : `${c.currentPeriod.planet} (${c.currentPeriod.birth.code})`,
      branch: b.natal.fullSign,
      lunarWeather: b.weather.label,
      sunSign: a.byKey.Sun.sign,
      moonSign: a.byKey.Moon.sign,
      lifePath: n.lifePath.label,
    };
  });

  const householdParagraphs =
    allPeople.length < 2
      ? [
          cleanWarm(
            "Add your partner, child, or close family members above to unlock your whole-household map, individual pair dynamics, and dedicated child support guide."
          ),
        ]
      : [
          cleanWarm(
            `Together, your household (${allPeople.map((p) => `${p.name} ${p.quad.layers.cardology.isJoker ? "Joker" : p.quad.layers.cardology.birthCard.code}`).join(", ")}) leans strongest toward ${topSuit[0]} themes in daily life, while ${quietSuit[0]} shows up least automatically. That means ${topSuit[0] === "Hearts" ? "feelings and belonging drive the room" : topSuit[0] === "Clubs" ? "conversation, ideas, and mental curiosity drive the room" : topSuit[0] === "Diamonds" ? "practical plans, fairness, and tangible stability drive the room" : "discipline, grit, and quiet focus drive the room"}, and making deliberate space for ${quietSuit[0] === "Hearts" ? "slow emotional check-ins" : quietSuit[0] === "Clubs" ? "open curiosity and talking things out" : quietSuit[0] === "Diamonds" ? "clear practical routines and fun rewards" : "calm boundaries and real rest"} keeps the house balanced.`
          ),
          cleanWarm(
            `${allyPairs.length ? `Natural glue in the home: ${allyPairs.map((p) => `${p.label} (${p.layers.earthBranches.label})`).join(" and ")} share easy, instinctive alignment that helps steady everyone else. ` : ""}${clashPairs.length ? `Where friction shows up fastest: ${clashPairs.map((p) => `${p.label} (${p.layers.earthBranches.label})`).join(" and ")} process pace and priorities differently, so naming expectations out loud prevents small misunderstandings from snowballing.` : "None of your pairs sit in a hard Chinese Zodiac clash, meaning tension usually comes from busy schedules rather than opposing instincts."}`
          ),
          cleanWarm(
            `${familyDays[0] ? `Watch ${familyDays[0].date} (${familyDays[0].card}): ${familyDays[0].pairLabel} share an active card overlap, making it a meaningful day for unhurried connection.` : "Pick one predictable weekly rhythm together where phones stay away and each person gets a turn choosing what you do."}`
          ),
        ];

  return {
    targetDate,
    members: memberSnapshots,
    household: {
      suitBalance,
      paragraphs: householdParagraphs,
      anxiety: cleanAnxiety(
        allPeople.length < 2
          ? "add your people above to see how your whole house actually collides."
          : `${allPeople.map((p) => `${p.name} (${p.quad.layers.cardology.isJoker ? "joker" : p.quad.layers.cardology.birthCard.code})`).join(" + ")}.\n\nstrongest suit in the house: ${topSuit[0]}. quietest: ${quietSuit[0]}.\n\n${clashPairs.length ? `friction pair: ${clashPairs[0].label}. say what you mean before guessing.` : "no hard zodiac clash in the house. the stress is mostly your calendar."}`
      ),
      upcomingFamilyDays: familyDays.slice(0, 6),
    },
    childPlaybooks,
    pairs,
  };
}

// ==================== 4. INTERACTIVE 52-CARD GRAND SOLAR SPREAD ATLAS ====================

function describeSingleCard(code) {
  const bible = CB.cardBible ? CB.cardBible(code) : null;
  const copy = CB.cardCopy ? CB.cardCopy(code) : null;
  const yc = CB.toYearCard ? CB.toYearCard(code) : null;
  const notes = yc && CB.NOTES ? CB.NOTES[yc.slug] || null : null;
  const suit = code.slice(-1);
  const rank = code.slice(0, -1);
  const suitWord = { "♥": "Hearts", "♣": "Clubs", "♦": "Diamonds", "♠": "Spades" }[suit] || "";
  const rankWord =
    { A: "Ace", "2": "Two", "3": "Three", "4": "Four", "5": "Five", "6": "Six", "7": "Seven", "8": "Eight", "9": "Nine", "10": "Ten", J: "Jack", Q: "Queen", K: "King" }[rank] || rank;

  return {
    code,
    name: `${rankWord} of ${suitWord}`,
    suit,
    rank,
    archetype: bible?.archetype || null,
    coreIdentity: cleanWarm(bible?.coreIdentity || copy?.light || ""),
    sweetSpot: cleanWarm(bible?.sweetSpot || copy?.light || ""),
    shadow: cleanWarm(bible?.shadow || copy?.shadow || ""),
    dare: cleanWarm(copy?.dare || bible?.watchFor || ""),
    love: cleanWarm(notes?.love || ""),
    work: cleanWarm(notes?.work || ""),
  };
}

export function computeSpreadAtlas({ birthdate, targetDate, ownerName = "You", familyMembers = [] }) {
  const ownerCards = computeCardBlueprint(birthdate, targetDate);
  const tagsByCard = {};
  const addTag = (code, tag) => {
    if (!code) return;
    if (!tagsByCard[code]) tagsByCard[code] = [];
    if (!tagsByCard[code].some((t) => t.label === tag.label)) tagsByCard[code].push(tag);
  };

  if (!ownerCards.isJoker) {
    addTag(ownerCards.birthCard.code, { kind: "owner", label: `${ownerName} (Birth)` });
    if (ownerCards.primaryRuling) {
      addTag(ownerCards.primaryRuling.code, { kind: "ruling", label: `${ownerName} (Ruling)` });
    }
    if (ownerCards.karma.gift) {
      addTag(ownerCards.karma.gift.code, { kind: "karma", label: "Karma Gift" });
    }
    if (ownerCards.karma.challenge) {
      addTag(ownerCards.karma.challenge.code, { kind: "karma", label: "Karma Challenge" });
    }
  }

  for (const m of familyMembers) {
    const mc = computeCardBlueprint(m.birthdate, targetDate);
    if (!mc.isJoker) {
      addTag(mc.birthCard.code, {
        kind: m.role === "child" ? "child" : "family",
        label: `${m.name} (${m.role === "child" ? "Child" : m.role === "work" ? "Work" : "Family"})`,
      });
    }
  }

  const buildSpreadMatrix = (spreadObj, spreadName) => {
    const crown = (spreadObj.crown || []).map((code, idx) => ({
      code,
      positionLabel: CROWN_LABELS[idx] || `Crown ${idx + 1}`,
      rowPlanet: "Crown Line",
      colPlanet: CROWN_LABELS[idx],
      tags: tagsByCard[code] || [],
    }));
    const rows = (spreadObj.grid || []).map((rowCodes, rIdx) => ({
      rowPlanet: PLANET_ROWS_TTB[rIdx],
      cells: rowCodes.map((code, cIdx) => ({
        code,
        rowPlanet: PLANET_ROWS_TTB[rIdx],
        colPlanet: PLANET_COLS_RTL[cIdx],
        positionLabel: `${PLANET_ROWS_TTB[rIdx]} row · ${PLANET_COLS_RTL[cIdx]} column`,
        tags: tagsByCard[code] || [],
      })),
    }));
    return { name: spreadName, crown, colHeaders: PLANET_COLS_RTL, rows };
  };

  // Pre-build quick dictionary for all 52 cards so clicking ANY cell is instant on the client!
  const cardLibrary = {};
  const lifeRaw = CB.cardology.SPREADS[1];
  for (const code of [...lifeRaw.crown, ...lifeRaw.grid.flat()]) {
    cardLibrary[code] = describeSingleCard(code);
  }

  return {
    spreads: {
      life: buildSpreadMatrix(CB.cardology.SPREADS[1], "Life Spread (Grand Solar Spread)"),
      spirit: buildSpreadMatrix(CB.cardology.SPREADS[0], "Spirit Spread (Natural Deck Order)"),
    },
    rankGroups: RANK_GROUPS,
    cardLibrary,
    howPositionsWork: cleanWarm(
      "Every card sits at the intersection of two planetary lines: its horizontal row (its lifetime foundation planet) and its vertical column (how it expresses outwardly). Reading right-to-left across the 7 columns from Mercury to Neptune traces the exact seven 52-day planetary chapters of your year. The 3 Crown Line cards at the top (K♠, 8♦, and 10♣ on the Life Spread) sit above the 7x7 square as standalone anchor cards."
    ),
  };
}
