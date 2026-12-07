// Wrapper around the unmodified Card Blueprints engine (vendor/cardblueprints.mjs).
// Exposes natal identity, life spread, yearly cards, 52-day periods, weekly/daily streams,
// marked events, and two-person compatibility + 45-day shared card alerts.

import { CardBlueprints as CB } from "../../vendor/engine.mjs";

const SUIT_META = {
  "♥": { name: "Hearts", element: "Water", domain: "Relationships, trust, affection, emotional candor" },
  "♣": { name: "Clubs", element: "Air", domain: "Ideas, speech, plans, mental framing, persuasion" },
  "♦": { name: "Diamonds", element: "Earth", domain: "Money, pricing, craft value, tangible priorities" },
  "♠": { name: "Spades", element: "Earth / Saturnian", domain: "Work, willpower, structure, endurance, mastery" },
};

const RANK_NUMBER = {
  A: 1, "2": 2, "3": 3, "4": 4, "5": 5, "6": 6, "7": 7, "8": 8, "9": 9, "10": 10,
  J: 11, Q: 12, K: 13,
};

function enrichCardNode(node) {
  if (!node || !node.card) return null;
  const code = node.card.code;
  const bible = CB.cardBible(code) || null;
  const copy = CB.cardCopy ? CB.cardCopy(code) : null;
  const yearCard = CB.toYearCard ? CB.toYearCard(code) : null;
  const notes = yearCard && CB.NOTES ? CB.NOTES[yearCard.slug] || null : null;
  const suitMeta = SUIT_META[node.card.suit] || null;
  const rankNumber = RANK_NUMBER[node.card.rank] || null;

  return {
    code,
    name: node.card.name,
    title: node.card.title,
    rank: node.card.rank,
    suit: node.card.suit,
    red: Boolean(node.card.red),
    slug: node.card.slug,
    rankNumber,
    suitMeta,
    note: node.note || copy || null,
    coreIdentity: node.coreIdentity || bible?.coreIdentity || null,
    sweetSpot: node.sweetSpot || bible?.sweetSpot || null,
    shadow: node.shadow || bible?.shadow || null,
    cost: node.cost || bible?.cost || null,
    watchFor: node.watchFor || bible?.watchFor || null,
    gifts: node.gifts || bible?.gifts || [],
    lens: node.lens || bible?.lens || null,
    lifeDirection: node.lifeDirection || bible?.lifeDirection || null,
    archetype: bible?.archetype || null,
    coreShadow: bible?.coreShadow || null,
    inTheLight: bible?.inTheLight || null,
    worldview: bible?.worldview || null,
    love: notes?.love || null,
    work: notes?.work || null,
    timing: notes?.timing || null,
  };
}

export function computeCardBlueprint(birthdateIso, targetDateIso) {
  const [, month, day] = String(birthdateIso).split("-").map(Number);
  if (month === 12 && day === 31) {
    return {
      isJoker: true,
      birthdate: birthdateIso,
      targetDate: targetDateIso,
      message: "December 31 is the Joker outside the 52-card solar grid.",
    };
  }

  const app = CB.buildCardApp(birthdateIso, targetDateIso);
  const lib = CB.appReadingLibrary(app);
  const cur = app.year.current;
  const dayInPeriod = Math.max(
    1,
    Math.round((Date.parse(app.today) - Date.parse(cur.start)) / 86400000) + 1
  );
  const periodLib = lib.periods?.[cur.index] || null;

  const birthCard = enrichCardNode(app.identity.birth);
  const rulingCards = (app.identity.ruling || []).map(enrichCardNode);
  const primaryRuling = rulingCards.find((r) => r.code !== birthCard.code) || rulingCards[0] || null;

  // Suit distribution across the 7-planet Life Spread + Birth + Ruling
  const suitCounts = { "♥": 0, "♣": 0, "♦": 0, "♠": 0 };
  for (const p of app.lifeSpread.periods) {
    if (p.card?.suit && suitCounts[p.card.suit] !== undefined) {
      suitCounts[p.card.suit] += 1;
    }
  }
  if (birthCard?.suit && suitCounts[birthCard.suit] !== undefined) suitCounts[birthCard.suit] += 2;
  if (primaryRuling?.suit && suitCounts[primaryRuling.suit] !== undefined) suitCounts[primaryRuling.suit] += 1.5;

  const dominantSuitEntry = Object.entries(suitCounts).sort((a, b) => b[1] - a[1])[0];

  return {
    isJoker: false,
    birthdate: birthdateIso,
    birthdateDisplay: app.birthdateDisplay,
    targetDate: targetDateIso,
    todayLabel: app.todayLabel,
    age: app.age,
    birthCard,
    rulingCards,
    primaryRuling,
    karma: {
      gift: enrichCardNode(app.karma.gift),
      challenge: enrichCardNode(app.karma.challenge),
      copyGift: app.copy.karmaGift,
      copyChallenge: app.copy.karmaChallenge,
    },
    lifeSpread: {
      periods: app.lifeSpread.periods.map((p) => ({
        planet: p.planet,
        card: enrichCardNode(p),
      })),
      pluto: enrichCardNode(app.lifeSpread.pluto),
      result: enrichCardNode(app.lifeSpread.result),
      suitCounts,
      dominantSuit: dominantSuitEntry ? { suit: dominantSuitEntry[0], ...SUIT_META[dominantSuitEntry[0]] } : null,
    },
    currentPeriod: {
      index: cur.index,
      planet: cur.planet,
      start: cur.start,
      end: cur.end,
      startLabel: cur.startLabel,
      endLabel: cur.endLabel,
      dayInPeriod,
      lengthDays: cur.lengthDays,
      domain: cur.domain,
      frame: cur.frame,
      pressure: cur.pressure,
      birth: enrichCardNode(cur.birth),
      ruling: enrichCardNode(cur.ruling),
      reading: periodLib,
    },
    currentWeek: {
      planet: app.week.current.planet,
      domain: app.week.current.domain,
      start: app.week.current.start,
      end: app.week.current.end,
      startLabel: app.week.current.startLabel,
      endLabel: app.week.current.endLabel,
      birth: enrichCardNode(app.week.current.birth),
      ruling: enrichCardNode(app.week.current.ruling),
    },
    today: {
      label: app.day.today.label,
      birth: enrichCardNode(app.day.today.birth),
      ruling: enrichCardNode(app.day.today.ruling),
      next6Days: (app.day.next || []).map((d) => ({
        date: d.date,
        weekday: d.weekday,
        label: d.label,
        birth: enrichCardNode(d.birth),
        ruling: enrichCardNode(d.ruling),
      })),
    },
    year: {
      startLabel: app.year.startLabel,
      endLabel: app.year.endLabel,
      longRange: {
        ...enrichCardNode(app.year.birth.longRange),
        yearInCycle: app.year.birth.longRange.yearInCycle,
        cycleStartAge: app.year.birth.longRange.cycleStartAge,
        cycleEndAge: app.year.birth.longRange.cycleEndAge,
      },
      pluto: enrichCardNode(app.year.birth.pluto),
      result: enrichCardNode(app.year.birth.result),
      environment: enrichCardNode(app.year.environment),
      displacement: enrichCardNode(app.year.displacement),
      rulingStream: app.year.ruling
        ? {
            longRange: enrichCardNode(app.year.ruling.longRange),
            pluto: enrichCardNode(app.year.ruling.pluto),
            result: enrichCardNode(app.year.ruling.result),
          }
        : null,
      roleReadings: lib.year || {},
      signals: app.year.signals || [],
      periods: app.year.periods.map((p, idx) => ({
        index: idx,
        planet: p.planet,
        state: p.state,
        start: p.start,
        end: p.end,
        startLabel: p.startLabel,
        endLabel: p.endLabel,
        domain: p.domain,
        birth: enrichCardNode(p.birth),
        ruling: enrichCardNode(p.ruling),
        reading: lib.periods?.[idx] || null,
      })),
    },
    upcomingEvents: (app.events || [])
      .filter((e) => e.date >= app.today)
      .slice(0, 12),
    rawApp: app,
  };
}

function isoAddDays(iso, days) {
  return new Date(Date.parse(iso + "T00:00:00Z") + days * 86400000).toISOString().slice(0, 10);
}

function dailyCodeFor(cardCode, bdIso, dateIso) {
  const [by, bm, bd] = bdIso.split("-").map(Number);
  const [ty, tm, td] = dateIso.split("-").map(Number);
  const w = CB.cardology.getWeekly(cardCode, by, bm, bd, new Date(ty, tm - 1, td, 12, 0, 0, 0));
  return w ? w.current_card : null;
}

export async function compareCardBlueprints(cardA, cardB, nameA, nameB, targetDateIso) {
  if (cardA.isJoker || cardB.isJoker) {
    return { permanentLinks: [], yearLinks: [], sharedAlerts: [], sharedWindowCards: [] };
  }

  let permanentLinks = [];
  let yearLinks = [];
  let sharedWindowCards = [];
  let directionality = null;

  try {
    const facts = await CB.buildQuestionReadingFacts({
      track: "chemistry-check",
      birth1: cardA.birthdate,
      name1: nameA || "You",
      birth2: cardB.birthdate,
      name2: nameB || "Them",
      question: "",
      targetDate: targetDateIso,
    });
    const c = facts.compatibility;
    permanentLinks = [
      ...(c.person2InPerson1 || []).map((h) => ({
        direction: "them_in_you",
        card: h.subjectCard,
        cardKind: h.subjectCardKind,
        seat: h.seatTitle,
        spread: h.ownerSpreadKind,
        meaning: h.relationshipMeaning,
        summary: `${nameB}'s ${h.subjectCardKind} card (${h.subjectCard}) sits in your ${h.seatTitle} seat (${h.ownerSpreadKind} spread): ${h.relationshipMeaning}`,
      })),
      ...(c.person1InPerson2 || []).map((h) => ({
        direction: "you_in_them",
        card: h.subjectCard,
        cardKind: h.subjectCardKind,
        seat: h.seatTitle,
        spread: h.ownerSpreadKind,
        meaning: h.relationshipMeaning,
        summary: `Your ${h.subjectCardKind} card (${h.subjectCard}) sits in ${nameB}'s ${h.seatTitle} seat (${h.ownerSpreadKind} spread): ${h.relationshipMeaning}`,
      })),
    ];
    directionality = c.directionality || null;
    yearLinks = (c.crossYearAppearances || []).map((x) =>
      x.whoAppears === "person2_in_person1"
        ? `${nameB}'s ${x.cardKind} card (${x.card}) appears in your ${x.where} (${x.whenLabel})`
        : `Your ${x.cardKind} card (${x.card}) appears in ${nameB}'s ${x.where} (${x.whenLabel})`
    );
    sharedWindowCards = (c.sharedWindowCards || []).map((x) => x.card);
  } catch {
    // Fallback if buildQuestionReadingFacts fails on edge dates
  }

  // Scan next 30 days for shared daily card collisions & mutual card days
  const sharedAlerts = [];
  const myBirthCode = cardA.birthCard.code;
  const myRulingCode = cardA.primaryRuling?.code || null;
  const theirBirthCode = cardB.birthCard.code;
  const theirRulingCode = cardB.primaryRuling?.code || null;

  for (let i = 0; i <= 30; i++) {
    const d = isoAddDays(targetDateIso, i);
    const mDaily = dailyCodeFor(myBirthCode, cardA.birthdate, d);
    const tDaily = dailyCodeFor(theirBirthCode, cardB.birthdate, d);

    if (mDaily && mDaily === tDaily) {
      sharedAlerts.push({
        date: d,
        kind: "same-daily",
        card: mDaily,
        title: `Shared daily card (${mDaily})`,
        detail: `Both of you run ${mDaily} on ${d}. Expect synchronized pace or mirrored blind spots.`,
      });
    } else if (mDaily === theirBirthCode || (theirRulingCode && mDaily === theirRulingCode)) {
      sharedAlerts.push({
        date: d,
        kind: "theirs-on-yours",
        card: mDaily,
        title: `${nameB}'s card (${mDaily}) is your daily card`,
        detail: `${nameB}'s pattern sits directly in your daily card slot on ${d}.`,
      });
    } else if (tDaily === myBirthCode || (myRulingCode && tDaily === myRulingCode)) {
      sharedAlerts.push({
        date: d,
        kind: "yours-on-theirs",
        card: tDaily,
        title: `Your card (${tDaily}) is ${nameB}'s daily card`,
        detail: `Your pattern sits directly in ${nameB}'s daily card slot on ${d}.`,
      });
    }
  }

  return {
    permanentLinks,
    directionality,
    yearLinks,
    sharedWindowCards,
    sharedAlerts: sharedAlerts.slice(0, 10),
  };
}
