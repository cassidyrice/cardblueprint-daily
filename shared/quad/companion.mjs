/**
 * Warm, Verbose Personal Companion Narrative Engine
 *
 * Turns deterministic 4-system output (Cardology Master Spine + Chinese Earth Branches +
 * NASA Tropical Ephemeris + Dual-Method Numerology) into rich, deeply personal, human-readable
 * chapters tailored to:
 *   1. Your Blueprint (Personality & Gifts, Money & Work, Life Purpose & Karma, 4-System Synthesis)
 *   2. Right Now & Ahead (Today's full narrative, 52-day chapter essay, Birthday Year essays & timeline)
 *   3. Family & People (Partner, Parent & Child Support, and Work / Team lenses)
 *   4. How It Works (Personalized live explanation of the 52-card clockwork, suits, planets & 4 systems)
 *
 * Strictly Humanizer-compliant (zero em-dashes, zero AI filler, zero fatalism) and zero brand leakage.
 */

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

const SUIT_GUIDE = {
  "♥": {
    name: "Hearts",
    season: "Spring",
    lifeStage: "Youth and emotional bonding",
    domain: "Love, family, friendship, emotional honesty, and belonging",
    childNeeds: "Feels safest through warmth, verbal reassurance, and knowing relationships are steady even after a disagreement. Harsh or cold distance hurts them faster than strict rules do.",
    childSupport: "Name feelings out loud before jumping to corrections. Give them room to talk through what upset them, and reassure them that conflict does not threaten your bond.",
    howItWorks: "Hearts track how you connect, care, attach, and protect your emotional world. When Hearts show up in your chart or timing, people and honesty take priority over spreadsheets.",
  },
  "♣": {
    name: "Clubs",
    season: "Summer",
    lifeStage: "Learning, ideas, and voice",
    domain: "Thinking, communication, plans, curiosity, and mental clarity",
    childNeeds: "Needs answers to 'why', room to ask questions, and stimulation for a fast, curious mind. Gets restless or argumentative when handed rigid orders with no explanation.",
    childSupport: "Explain the reasoning behind rules instead of saying 'because I said so'. Let them brainstorm options with you, and give them outlets to write, speak, build, or teach back what they learn.",
    howItWorks: "Clubs govern your mind, communication, education, and mental framing. Clubs cards show where clarity, planning, or talking things through changes the outcome.",
  },
  "♦": {
    name: "Diamonds",
    season: "Autumn",
    lifeStage: "Value, craft, and resources",
    domain: "Money, self-worth, tangible results, priorities, and practical security",
    childNeeds: "Values fairness, concrete choices, and seeing tangible proof of their effort. Can worry quietly about security, fairness, or whether they measure up.",
    childSupport: "Give them real, age-appropriate ownership (a small budget, a visible project, clear expectations). Praise specific effort and follow-through rather than vague compliments.",
    howItWorks: "Diamonds map what you value, how you price your time and talent, and how you build tangible stability. They ask what is genuinely worth your effort.",
  },
  "♠": {
    name: "Spades",
    season: "Winter",
    lifeStage: "Work, wisdom, and mastery",
    domain: "Craft, discipline, resilience, health habits, and long-term transformation",
    childNeeds: "Has a serious, observant streak and deep willpower even when young. Needs respect for their autonomy, predictable routines, and physical or hands-on ways to work off pressure.",
    childSupport: "Avoid power struggles where neither side can back down. Give them meaningful tasks, protect their quiet recovery time, and teach them that rest is part of strength rather than laziness.",
    howItWorks: "Spades govern work, health, willpower, and deeper wisdom earned through real experience. Spades cards reward patience, craft, and cutting away what no longer works.",
  },
};

const MOON_EMOTIONAL_GUIDE = {
  Fire: "processes feelings quickly and physically; needs space to burn off frustration before talking calmly, and bounces back fast once heard.",
  Earth: "needs steady routines, physical comfort, and predictable follow-through to feel secure; dislikes sudden surprises without a heads-up.",
  Air: "processes feelings by talking them out and making sense of them logically; shuts down when pushed to feel something before they can name it.",
  Water: "absorbs the emotional weather of the whole room; needs quiet decompression time and gentle, private check-ins rather than public correction.",
};

const PLANET_EXPLAINER = {
  Mercury: {
    order: 1,
    plainName: "Mercury (Fast Mind and Early Moves)",
    meaning: "How you think on your feet, learn, communicate, and handle quick shifts. In a year, Mercury is your first 52-day chapter starting on your birthday.",
  },
  Venus: {
    order: 2,
    plainName: "Venus (Home, Love, and What Feels Good)",
    meaning: "Affection, family life, friendships, taste, and comfort. Your second 52-day chapter turns attention toward the people and spaces you care about.",
  },
  Mars: {
    order: 3,
    plainName: "Mars (Drive, Courage, and Friction)",
    meaning: "Ambition, direct action, competition, and boundary tests. Your third 52-day chapter brings high drive and asks you to channel heat into action instead of arguments.",
  },
  Jupiter: {
    order: 4,
    plainName: "Jupiter (Growth, Money, and Reach)",
    meaning: "Expansion, generosity, business momentum, and wider visibility. Your fourth 52-day chapter is traditionally the strongest stretch for pricing, offers, and scaling up.",
  },
  Saturn: {
    order: 5,
    plainName: "Saturn (Discipline, Limits, and Real Structure)",
    meaning: "Responsibility, health habits, audits, and pruning what is weak. Your fifth 52-day chapter slows the pace so you fix leaks before the final stretch of your year.",
  },
  Uranus: {
    order: 6,
    plainName: "Uranus (Freedom, Originality, and Surprises)",
    meaning: "Unconventional breakthroughs, independence, sudden pivots, and community. Your sixth 52-day chapter shakes loose stale habits.",
  },
  Neptune: {
    order: 7,
    plainName: "Neptune (Vision, Rest, and Letting Go)",
    meaning: "Imagination, travel, spiritual perspective, and closing out the birthday year. Your final 52-day chapter favors reflection and preparing for your birthday reset.",
  },
};

export function buildPersonalCompanion(quadProfile) {
  const { layers, confluence, meta } = quadProfile;
  const c = layers.cardology;
  const b = layers.earthBranches;
  const a = layers.astrology;
  const n = layers.numerology;

  const sun = a.natal.byKey.Sun;
  const moon = a.natal.byKey.Moon;
  const venus = a.natal.byKey.Venus;
  const mars = a.natal.byKey.Mars;
  const asc = a.natal.angles?.ascendant || null;
  const moonSuitGuide = MOON_EMOTIONAL_GUIDE[moon.element] || MOON_EMOTIONAL_GUIDE.Earth;

  // ==================== 1. PERSONALITY, STRENGTHS & GIFTS ====================
  let personalityParagraphs = [];
  let personalityAnxiety = "";
  let moneyParagraphs = [];
  let moneyAnxiety = "";
  let purposeParagraphs = [];
  let purposeAnxiety = "";

  if (c.isJoker) {
    personalityParagraphs = [
      cleanWarm(
        `Being born on December 31 places you on the Joker, the one card outside the fixed 52-card solar grid. Rather than locking into one predictable role, you learn by stepping into different hats and adapting quickly to whoever is in front of you.`
      ),
      cleanWarm(
        `In Chinese Earth Astrology, your natal sign is ${b.natal.fullSign} in the ${b.natal.trineName}. At your best, ${b.natal.profile.sweetSpot.charAt(0).toLowerCase() + b.natal.profile.sweetSpot.slice(1)} With your ${sun.sign} Sun and ${moon.sign} Moon, your emotional system ${moonSuitGuide}`
      ),
      cleanWarm(
        `Your Life Path ${n.lifePath.label} (${n.lifePath.meaning.archetype}) gives your daily pacing its edge: ${n.lifePath.meaning.sweet_spot}`
      ),
    ];
    personalityAnxiety = cleanAnxiety(
      `joker birthday. ${b.natal.fullSign}. ${sun.sign} sun, ${moon.sign} moon.\n\n${b.natal.profile.anxietyLine}`
    );
    moneyParagraphs = [
      cleanWarm(
        `Because the Joker thrives on range, money works best when you package your adaptability into a repeatable offer instead of reinventing your business every month. Your ${b.natal.element} element brings focus around ${b.natal.elementProfile.focus.toLowerCase()}`
      ),
      cleanWarm(
        `In numerology, Life Path ${n.lifePath.label} paired with Birth Day ${n.birthDayRaw} shapes how you earn and negotiate. Watch for ${n.lifePath.meaning.watch_for.toLowerCase()}`
      ),
    ];
    moneyAnxiety = cleanAnxiety(`life path ${n.lifePath.label}. birth day ${n.birthDayRaw}.\n\n${n.lifePath.meaning.anxiety_line}`);
    purposeParagraphs = [
      cleanWarm(
        `Right now you are inside your ${n.currentPinnacle.title} (${n.currentPinnacle.ageRangeLabel}), working with Pinnacle ${n.currentPinnacle.pinnacle.value} and Challenge ${n.currentPinnacle.challenge}. Growth comes from choosing one clear craft and staying with it past the novelty stage.`
      ),
    ];
    purposeAnxiety = cleanAnxiety(`pinnacle ${n.currentPinnacle.pinnacle.value}, challenge ${n.currentPinnacle.challenge}. stay in the room after the fun part ends.`);
  } else {
    const bc = c.birthCard;
    const rc = c.primaryRuling;
    const giftsSentence = bc.gifts?.length
      ? `Your core natural strengths show up clearly: ${bc.gifts.map((g) => g.charAt(0).toLowerCase() + g.slice(1)).join("; ")}.`
      : "";

    personalityParagraphs = [
      cleanWarm(
        `Your Birth Card is the ${bc.name} (${bc.code}), anchored in the ${bc.suitMeta?.name || "core"} suit (${bc.suitMeta?.domain.toLowerCase() || "life patterns"}). ${bc.coreIdentity || ""} ${bc.inTheLight ? bc.inTheLight : ""}`
      ),
      cleanWarm(
        `${rc ? `Because your Sun sits in ${sun.sign}, your Planetary Ruling Card is the ${rc.name} (${rc.code}), which acts as your second engine in public life. ${rc.coreIdentity || ""} ` : ""}${giftsSentence}`
      ),
      cleanWarm(
        `Layering in the other three systems sharpens the picture. Your Chinese Zodiac sign is ${b.natal.fullSign} in the ${b.natal.trineName}, meaning ${b.natal.profile.sweetSpot.charAt(0).toLowerCase() + b.natal.profile.sweetSpot.slice(1)} Your ${moon.sign} Moon${asc ? ` and ${asc.sign} Rising` : ""} shows an emotional style that ${moonSuitGuide} Meanwhile, Life Path ${n.lifePath.label} (${n.lifePath.meaning.archetype}) gives your choices their everyday cadence: ${n.lifePath.meaning.sweet_spot.charAt(0).toLowerCase() + n.lifePath.meaning.sweet_spot.slice(1)}`
      ),
    ];

    personalityAnxiety = cleanAnxiety(
      `${bc.code} birth card${rc ? ` with ${rc.code} ruling` : ""}. ${b.natal.fullSign}. ${sun.sign} sun, ${moon.sign} moon. life path ${n.lifePath.label}.\n\n${bc.watchFor || bc.shadow || b.natal.profile.anxietyLine}\n\n${n.lifePath.meaning.anxiety_line}`
    );

    // ==================== 2. MONEY, BUSINESS & WORK POTENTIAL ====================
    const bDayNote = n.birthDaySignature
      ? `Your Birth Day (${n.birthDayRaw}) carries the ${n.birthDaySignature.label} signature: ${n.birthDaySignature.mechanic}`
      : `Your Birth Day (${n.birthDayRaw}, reducing to ${n.birthday.value}) adds ${n.birthday.meaning.archetype.toLowerCase()} instincts to how you price and execute.`;

    moneyParagraphs = [
      cleanWarm(
        `In work, money, and business, the ${bc.name} (${bc.code}) has a very clear operating manual. ${bc.work || bc.sweetSpot || ""} ${bc.lifeDirection ? bc.lifeDirection : ""}`
      ),
      cleanWarm(
        `${rc && rc.work ? `Your Ruling Card (${rc.code}) shapes how people actually experience your work in the marketplace: ${rc.work} ` : ""}In your birth sky, Venus sits in ${venus.sign} (what you value and attract) while Mars sits in ${mars.sign} (how you compete and execute). Combining that with your ${b.natal.element} ${b.natal.branch} instinct (${b.natal.elementProfile.focus.toLowerCase()}), you make your best money when ${b.natal.elementProfile.sweetSpot.charAt(0).toLowerCase() + b.natal.elementProfile.sweetSpot.slice(1)}`
      ),
      cleanWarm(
        `${bDayNote} Watch the trap where money or status becomes defensive: ${bc.lens?.over || bc.cost || bc.shadow || n.lifePath.meaning.over}`
      ),
    ];

    moneyAnxiety = cleanAnxiety(
      `${bc.code} money pattern + birth day ${n.birthDayRaw}.\n\nunderplayed: ${bc.lens?.under || n.lifePath.meaning.under}\n\noverplayed: ${bc.lens?.over || bc.cost || n.lifePath.meaning.over}`
    );

    // ==================== 3. LIFE PURPOSE, KARMA & GROWTH EDGES ====================
    const kg = c.karma.gift;
    const kc = c.karma.challenge;
    const debtText = n.karmicDebts.length
      ? ` In numerology, ${n.karmicDebts.map((d) => `${d.code} (${d.source}): ${d.mechanic}`).join(" ")}`
      : "";

    purposeParagraphs = [
      cleanWarm(
        `Every Birth Card carries two permanent balancing cards in the deck that explain your deeper growth arc. Your Karma Gift card is the ${kg?.name || "none"} (${kg?.code || "-"}), which represents natural support you can lean on without forcing: ${c.karma.copyGift || ""} Your Karma Challenge card is the ${kc?.name || "none"} (${kc?.code || "-"}), which marks the recurring lesson life keeps putting on your desk until you master it: ${c.karma.copyChallenge || ""}`
      ),
      cleanWarm(
        `Under pressure, the shadow loop of the ${bc.name} sounds like this: ${bc.worldview ? `"${bc.worldview}" ` : ""}${bc.shadow || ""} The cost when that habit runs unchecked is clear: ${bc.cost || bc.watchFor || ""} Your growth edge is staying in the sweet spot: ${bc.sweetSpot || ""}`
      ),
      cleanWarm(
        `Zooming out to your current life chapter at age ${n.age}, you are inside your ${n.currentPinnacle.title} (${n.currentPinnacle.ageRangeLabel}), carrying Pinnacle ${n.currentPinnacle.pinnacle.value} (${n.currentPinnacle.pinnacle.meaning.archetype}) with Challenge ${n.currentPinnacle.challenge}.${debtText} Combined with your ${b.natal.branch} reminder (${b.natal.profile.watchFor.toLowerCase()}), real progress comes from choosing depth over proving a point.`
      ),
    ];

    purposeAnxiety = cleanAnxiety(
      `karma gift: ${kg?.code || "none"}. karma challenge: ${kc?.code || "none"}. pinnacle ${n.currentPinnacle.pinnacle.value} (${n.currentPinnacle.ageRangeLabel}).\n\n${bc.watchFor || bc.shadow || "stop solving the wrong problem faster."}`
    );
  }

  // ==================== 4. RIGHT NOW & YEAR AHEAD ESSAYS ====================
  const periodReading = !c.isJoker ? c.currentPeriod.reading : null;
  const yearRoles = !c.isJoker
    ? [
        { role: "Long Range", card: c.year.longRange, essay: c.year.roleReadings?.["Long Range"] || null, plainRole: "Main theme of your entire birthday year" },
        { role: "Pluto", card: c.year.pluto, essay: c.year.roleReadings?.["Pluto"] || null, plainRole: "What this year asks you to transform or outgrow" },
        { role: "Result", card: c.year.result, essay: c.year.roleReadings?.["Result"] || null, plainRole: "The concrete payoff for doing the Pluto work" },
        { role: "Environment", card: c.year.environment, essay: c.year.roleReadings?.["Environment"] || null, plainRole: "Support, allies, and helpful circumstances around you" },
        { role: "Displacement", card: c.year.displacement, essay: c.year.roleReadings?.["Displacement"] || null, plainRole: "The seat you step into and tests you meet this year" },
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

  const yearPeriods = !c.isJoker
    ? (c.year.periods || []).map((p) => ({
        index: p.index,
        planet: p.planet,
        plainPlanet: PLANET_EXPLAINER[p.planet]?.plainName || p.planet,
        state: p.state,
        start: p.start,
        end: p.end,
        startLabel: p.startLabel,
        endLabel: p.endLabel,
        cardCode: p.birth?.code || "-",
        cardName: p.birth?.name || "-",
        rulingCode: p.ruling?.code || null,
        title: p.reading?.title || `${p.planet} Chapter`,
        omenLine: cleanWarm(p.reading?.omenLine || ""),
        longReading: (p.reading?.longReading || []).map(cleanWarm),
        shadowWatch: cleanWarm(p.reading?.shadowWatch || p.birth?.note?.shadow || ""),
        practice: cleanWarm(p.reading?.practice || p.birth?.note?.dare || ""),
        reflection: cleanWarm(p.reading?.reflection || ""),
      }))
    : [];

  // ==================== 5. PERSONALIZED "HOW IT WORKS" GUIDE ====================
  const suitCounts = !c.isJoker ? c.lifeSpread.suitCounts : { "♥": 0, "♣": 0, "♦": 0, "♠": 0 };
  const suitsList = ["♥", "♣", "♦", "♠"].map((sym) => ({
    suit: sym,
    ...SUIT_GUIDE[sym],
    countInUserSpread: Number(suitCounts[sym] || 0),
    isBirthSuit: !c.isJoker && c.birthCard.suit === sym,
  }));

  const lifeSpreadMap = !c.isJoker
    ? (c.lifeSpread.periods || []).map((p) => ({
        planet: p.planet,
        plainName: PLANET_EXPLAINER[p.planet]?.plainName || p.planet,
        meaning: PLANET_EXPLAINER[p.planet]?.meaning || "",
        cardCode: p.card?.code || "-",
        cardName: p.card?.name || "-",
        light: cleanWarm(p.card?.note?.light || p.card?.sweetSpot || ""),
        shadow: cleanWarm(p.card?.note?.shadow || p.card?.watchFor || ""),
      }))
    : [];

  let rulingExplainer = "";
  if (!c.isJoker) {
    const prc = c.primaryRuling || c.birthCard;
    if (prc.code === c.birthCard.code) {
      rulingExplainer = ` Your birthday (${meta.birthdate}) maps directly to the ${c.birthCard.name} (${c.birthCard.code}). While every birthday year opens with your Mercury chapter, your Sun sign is ${sun.sign} (ruled by the Sun), so your Birth Card also serves as your Planetary Ruling Card.`;
    } else if (Array.isArray(c.rulingCards) && c.rulingCards.length > 1) {
      const r1 = c.rulingCards[0];
      const r2 = c.rulingCards[1];
      const p1 = (c.lifeSpread.periods || []).find((p) => p.card?.code === r1.code)?.planet || a.natal.sunRulers.traditional;
      const p2 = c.lifeSpread.pluto?.code === r2.code ? "Pluto" : a.natal.sunRulers.modern;
      rulingExplainer = ` Your birthday (${meta.birthdate}) maps directly to the ${c.birthCard.name} (${c.birthCard.code}). While every birthday year opens with your Mercury chapter, your Sun sign is ${sun.sign} (co-ruled by ${p1} and ${p2}), so your ${p1} seat pulls the ${r1.name} (${r1.code}) and your ${p2} seat pulls the ${r2.name} (${r2.code}) as your Planetary Ruling Cards.`;
    } else {
      const matchedSeat = (c.lifeSpread.periods || []).find((p) => p.card?.code === prc.code)?.planet;
      const rulingPlanet = matchedSeat || (sun.sign === "Cancer" ? "Moon" : a.natal.sunRulers.modern);
      const seatPhrase = rulingPlanet === "Moon" ? "your Moon position (just before your Birth Card in the Life Spread)" : `your ${rulingPlanet} seat in the Life Spread`;
      rulingExplainer = ` Your birthday (${meta.birthdate}) maps directly to the ${c.birthCard.name} (${c.birthCard.code}). While every birthday year opens with your Mercury chapter, your Sun sign is ${sun.sign} (ruled by ${rulingPlanet}), so ${seatPhrase} pulls the ${prc.name} (${prc.code}) as your Planetary Ruling Card.`;
    }
  }

  const howItWorks = {
    clockworkIntro: cleanWarm(
      `A standard deck of playing cards is not random. It is a solar calendar disguised as a game: 52 cards for the 52 weeks of the year, 4 suits for the 4 seasons and core arenas of life, 13 ranks (Ace through King) for the 13 lunar cycles, and 7 planetary periods of 52 days each (7 x 52 = 364 days, plus December 31 as the Joker).${rulingExplainer}`
    ),
    suits: suitsList,
    lifeSpreadMap,
    fourSystemsBridge: [
      {
        name: "1. Cardology (Your Core Identity and 52-Day Chapters)",
        plain: cleanWarm(
          `Cardology is the master spine. It maps your fixed lifetime blueprint (Birth Card, Ruling Card, Karma cards, and 7-planet Life Spread) and then rotates your cards every birthday through seven exact 52-day planetary chapters, weekly cards, and daily cards.`
        ),
      },
      {
        name: "2. Chinese Zodiac Earth Branches (Your 12-Year Background Weather)",
        plain: cleanWarm(
          `Anchored to the real Lunar New Year (not January 1), the 12 Earth Branches and 5 Elements describe the macro weather of the year. Some years act like a Secret Friend or Trine tailwind where doors open quietly; other years act like an opposition headwind where steady private work beats loud gambles.`
        ),
      },
      {
        name: "3. Real-Sky Astrology (Exact Turning Points and Emotional Wiring)",
        plain: cleanWarm(
          `Using real NASA planetary positions for your birthday and today's sky, Astrology connects your Sun sign's ruler straight into your Cardology Ruling Card, shows how your Moon processes emotions, and flags the exact days live planets trigger your chart.`
        ),
      },
      {
        name: "4. Numerology (Your Everyday Pace and Compound Day Rhythm)",
        plain: cleanWarm(
          `Tracking both straight-across digit sums and traditional component reduction transparently, Numerology gives you your birthday-anchored Personal Year, Life Path pacing, and daily tempo so you know whether today favors starting, negotiating, auditing, or closing open loops.`
        ),
      },
    ],
  };

  return {
    blueprint: {
      personality: {
        title: "Personality, strengths, and natural gifts",
        paragraphs: personalityParagraphs,
        anxiety: personalityAnxiety,
        gifts: !c.isJoker ? c.birthCard.gifts || [] : [],
        lens: !c.isJoker ? c.birthCard.lens || null : null,
      },
      moneyWork: {
        title: "Money, business, and work potential",
        paragraphs: moneyParagraphs,
        anxiety: moneyAnxiety,
      },
      purposeKarma: {
        title: "Life purpose, karma, and growth edges",
        paragraphs: purposeParagraphs,
        anxiety: purposeAnxiety,
        karmaGift: !c.isJoker ? { code: c.karma.gift?.code, name: c.karma.gift?.name, copy: cleanWarm(c.karma.copyGift) } : null,
        karmaChallenge: !c.isJoker ? { code: c.karma.challenge?.code, name: c.karma.challenge?.name, copy: cleanWarm(c.karma.copyChallenge) } : null,
        pinnacle: {
          title: n.currentPinnacle.title,
          ageRangeLabel: n.currentPinnacle.ageRangeLabel,
          value: n.currentPinnacle.pinnacle.value,
          archetype: n.currentPinnacle.pinnacle.meaning.archetype,
          challenge: n.currentPinnacle.challenge,
        },
      },
    },
    rightNow: {
      currentChapter: periodReading
        ? {
            planet: c.currentPeriod.planet,
            plainPlanet: PLANET_EXPLAINER[c.currentPeriod.planet]?.plainName || c.currentPeriod.planet,
            startLabel: c.currentPeriod.startLabel,
            endLabel: c.currentPeriod.endLabel,
            dayInPeriod: c.currentPeriod.dayInPeriod,
            lengthDays: c.currentPeriod.lengthDays,
            cardCode: c.currentPeriod.birth?.code,
            cardName: c.currentPeriod.birth?.name,
            title: periodReading.title,
            omenLine: cleanWarm(periodReading.omenLine),
            longReading: (periodReading.longReading || []).map(cleanWarm),
            shadowWatch: cleanWarm(periodReading.shadowWatch),
            practice: cleanWarm(periodReading.practice),
            reflection: cleanWarm(periodReading.reflection),
            personOrPosture: cleanWarm(periodReading.personOrPosture),
          }
        : null,
      yearRange: !c.isJoker ? `${c.year.startLabel} to ${c.year.endLabel}` : "",
      yearRoles,
      yearPeriods,
    },
    howItWorks,
  };
}

export function buildRelationshipCompanion(compareResult, quadA, quadB, role = "partner") {
  const safeRole = role === "child" || role === "work" ? role : "partner";
  const nameA = compareResult.personA.name;
  const nameB = compareResult.personB.name;
  const cA = quadA.layers.cardology;
  const cB = quadB.layers.cardology;
  const bA = quadA.layers.earthBranches;
  const bB = quadB.layers.earthBranches;
  const aB = quadB.layers.astrology.natal;
  const nA = quadA.layers.numerology;
  const nB = quadB.layers.numerology;

  const branchRel = compareResult.layers.earthBranches;
  const numRel = compareResult.layers.numerology;
  const cardLinks = compareResult.layers.cardology.permanentLinks || [];
  const sharedAlerts = compareResult.layers.cardology.sharedAlerts || [];

  const suitB = !cB.isJoker ? SUIT_GUIDE[cB.birthCard.suit] || SUIT_GUIDE["♥"] : SUIT_GUIDE["♣"];
  const moonB = aB.byKey.Moon;
  const moonBGuide = MOON_EMOTIONAL_GUIDE[moonB.element] || MOON_EMOTIONAL_GUIDE.Earth;

  if (safeRole === "child") {
    const childPortrait = [
      cleanWarm(
        `${nameB}'s blueprint is built around ${cB.isJoker ? "the Joker, giving them wide adaptability and strong curiosity across different environments" : `the ${cB.birthCard.name} (${cB.birthCard.code})${cB.primaryRuling ? ` with the ${cB.primaryRuling.name} (${cB.primaryRuling.code}) as their Planetary Ruling Card` : ""}. ${cB.birthCard.coreIdentity || ""}`}`
      ),
      cleanWarm(
        `In Chinese Earth Astrology, ${nameB} is a ${bB.natal.fullSign} (${bB.natal.trineName}), which adds ${bB.natal.elementProfile.focus.toLowerCase()} With Life Path ${nB.lifePath.label} (${nB.lifePath.meaning.archetype}), their natural growth curve thrives when ${nB.lifePath.meaning.sweet_spot.charAt(0).toLowerCase() + nB.lifePath.meaning.sweet_spot.slice(1)}`
      ),
    ];

    const emotionalNeeds = [
      cleanWarm(
        `Emotional wiring (${suitB.name} suit + ${moonB.sign} Moon): ${suitB.childNeeds} Because their Moon sits in ${moonB.sign} (${moonB.element}), ${nameB} ${moonBGuide}`
      ),
      cleanWarm(
        `How to support ${nameB} day to day: ${suitB.childSupport} When ${nameB} feels overwhelmed or stubborn, watch for this pattern from their blueprint: ${!cB.isJoker ? cB.birthCard.lens?.under || cB.birthCard.watchFor || bB.natal.profile.under : bB.natal.profile.under}`
      ),
    ];

    const parentDynamic = [
      cleanWarm(
        `Between ${nameA} (${cA.isJoker ? "Joker" : cA.birthCard.code}, ${bA.natal.fullSign}) and ${nameB} (${cB.isJoker ? "Joker" : cB.birthCard.code}, ${bB.natal.fullSign}): ${cardLinks[0] ? cardLinks[0].summary : "You do not have a rigid permanent seat lock, which gives your child more breathing room to develop their own rhythm alongside yours."} On the Earth Branch wheel, you form a ${branchRel.label}. ${branchRel.summary}`
      ),
      cleanWarm(
        `Pacing note: ${numRel.summary} ${branchRel.watchFor} ${sharedAlerts[0] ? `Mark ${sharedAlerts[0].date} (${sharedAlerts[0].card}): it is a shared card day between the two of you, making it an especially good day for unhurried one-on-one time.` : "Build one predictable weekly ritual together where your child gets to pick the activity."}`
      ),
    ];

    return {
      role: "child",
      roleLabel: "Parent and child support",
      sections: [
        { title: `How ${nameB} is naturally wired`, paragraphs: childPortrait },
        { title: `${nameB}'s emotional needs and how to support them`, paragraphs: emotionalNeeds },
        { title: `How ${nameA} and ${nameB} interact`, paragraphs: parentDynamic },
      ],
      anxiety: cleanAnxiety(
        `parent (${nameA}, ${cA.isJoker ? "joker" : cA.birthCard.code}) + child (${nameB}, ${cB.isJoker ? "joker" : cB.birthCard.code}, ${moonB.sign} moon).\n\n${suitB.childNeeds}\n\nbranch pairing: ${branchRel.label}. ${branchRel.watchFor}`
      ),
    };
  }

  if (safeRole === "work") {
    const workPortrait = [
      cleanWarm(
        `${nameA} (${cA.isJoker ? "Joker" : cA.birthCard.code}) brings ${!cA.isJoker && cA.birthCard.work ? cA.birthCard.work : "steady operational drive"} ${nameB} (${cB.isJoker ? "Joker" : cB.birthCard.code}) brings ${!cB.isJoker && cB.birthCard.work ? cB.birthCard.work : "distinct complementary execution"}`
      ),
      cleanWarm(
        `Cardology seats and Earth Branches: ${cardLinks[0] ? cardLinks[0].summary : "Neither chart sits in a heavy permanent seat over the other, keeping ownership flexible."} On the Chinese Zodiac wheel, ${branchRel.summary} In numerology, ${numRel.summary}`
      ),
      cleanWarm(
        `How to work together without friction: write down who owns final decisions in each lane before pressure hits. ${branchRel.watchFor} ${sharedAlerts[0] ? `Watch ${sharedAlerts[0].date} (${sharedAlerts[0].card}): your daily cards intersect, making it a strong day for alignment talks or reviewing key milestones.` : ""}`
      ),
    ];
    return {
      role: "work",
      roleLabel: "Work, co-founder, and team dynamic",
      sections: [
        { title: `Working styles and division of labor`, paragraphs: workPortrait.slice(0, 2) },
        { title: `How to prevent friction`, paragraphs: workPortrait.slice(2) },
      ],
      anxiety: compareResult.synthesis.anxiety,
    };
  }

  // Default: Partner / Relationship mode
  const partnerHowTheyLove = [
    cleanWarm(
      `${nameA} (${cA.isJoker ? "Joker" : cA.birthCard.code}, ${bA.natal.fullSign}): ${!cA.isJoker && cA.birthCard.love ? cA.birthCard.love : bA.natal.profile.sweetSpot}`
    ),
    cleanWarm(
      `${nameB} (${cB.isJoker ? "Joker" : cB.birthCard.code}, ${bB.natal.fullSign}, ${moonB.sign} Moon): ${!cB.isJoker && cB.birthCard.love ? cB.birthCard.love : bB.natal.profile.sweetSpot} Emotionally, ${nameB} ${moonBGuide}`
    ),
  ];

  const partnerDynamic = [
    cleanWarm(
      `${cardLinks[0] ? `Your strongest Cardology bond shows up in the permanent spread: ${cardLinks[0].summary} ` : "Your cards connect more through timing cycles and shared seasons than a single fixed seat. "}${cardLinks[1] ? `${cardLinks[1].summary}` : ""}`
    ),
    cleanWarm(
      `Across the other three systems, your Earth Branch pairing is ${branchRel.label}: ${branchRel.summary} Numerology adds this pacing dynamic: ${numRel.summary} Your combined behavioral ease index sits at ${compareResult.alignmentIndex}/100, which describes where effort flows easily versus where explicit agreements protect trust.`
    ),
    cleanWarm(
      `What keeps this bond strong: ${branchRel.watchFor} ${sharedAlerts[0] ? `Your next shared card day lands on ${sharedAlerts[0].date} (${sharedAlerts[0].card}: ${sharedAlerts[0].title}). Use that day for an honest conversation or shared reset.` : "Schedule check-ins when both of you are calm rather than waiting for tension to force the conversation."}`
    ),
  ];

  return {
    role: "partner",
    roleLabel: "Partner and relationship dynamic",
    sections: [
      { title: `How each of you shows up in love`, paragraphs: partnerHowTheyLove },
      { title: `Your 4-system relationship dynamic`, paragraphs: partnerDynamic },
    ],
    anxiety: compareResult.synthesis.anxiety,
  };
}
