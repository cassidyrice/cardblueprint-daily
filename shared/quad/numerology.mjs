/**
 * Layer 4 (Tactical Cadence): Distilled Dual-Method Numerology Engine.
 *
 * Implements BOTH:
 *  - Straight-across digit addition (preserving Master 11, 22, 33 + Hidden 11 & Zero Amplifier flags)
 *  - Component-by-component Pythagorean reduction (explicitly flagging any divergence)
 * Plus:
 *  - Birthday-anchored Personal Year (transitions on the person's birthday, not Jan 1)
 *  - Universal Year, Universal Day (straight-across target date), Personal Day
 *  - Compound Birth Day and Calendar Day signatures (10, 11, 13, 14, 16, 17, 19, 20, 22, 26, 28, 29, 31, 33, 38)
 *  - 4 Pinnacles & Challenges, Karmic Debts (13/4, 14/5, 16/7, 19/1)
 *  - Name Expression / Soul Urge / Personality (linguistic Y vowel rule + Chaldean compound)
 *  - House / Address reduction
 *
 * All prose comes from data/number-cadence.json (Card Blueprints behavioral schema, zero brand leakage).
 */

import DATA from "./data/number-cadence-data.mjs";

const PYTHAGOREAN_MAP = {
  A: 1, J: 1, S: 1,
  B: 2, K: 2, T: 2,
  C: 3, L: 3, U: 3,
  D: 4, M: 4, V: 4,
  E: 5, N: 5, W: 5,
  F: 6, O: 6, X: 6,
  G: 7, P: 7, Y: 7,
  H: 8, Q: 8, Z: 8,
  I: 9, R: 9,
};

const CHALDEAN_MAP = {
  A: 1, I: 1, J: 1, Q: 1, Y: 1,
  B: 2, K: 2, R: 2,
  C: 3, G: 3, L: 3, S: 3,
  D: 4, M: 4, T: 4,
  E: 5, H: 5, N: 5, X: 5,
  U: 6, V: 6, W: 6,
  O: 7, Z: 7,
  F: 8, P: 8,
};

const KARMIC_SET = new Set([13, 14, 16, 19]);
const MASTER_SET = new Set([11, 22, 33]);
const HIDDEN_11_SUMS = new Set([20, 29, 38, 47]);

export function sumDigits(val) {
  return String(val || "")
    .replace(/\D/g, "")
    .split("")
    .reduce((acc, ch) => acc + Number(ch), 0);
}

export function reduceNumber(n, { keepMasters = true } = {}) {
  let cur = Math.abs(Math.trunc(Number(n) || 0));
  const steps = [cur];
  let karmicDebt = null;
  if (KARMIC_SET.has(cur)) karmicDebt = DATA.compound_signatures[String(cur)] || null;

  while (cur > 9 && !(keepMasters && MASTER_SET.has(cur))) {
    cur = sumDigits(cur);
    steps.push(cur);
    if (!karmicDebt && KARMIC_SET.has(cur)) {
      karmicDebt = DATA.compound_signatures[String(cur)] || null;
    }
  }
  const baseDigit = cur === 11 ? 2 : cur === 22 ? 4 : cur === 33 ? 6 : cur;
  const compound = steps.find((v) => v >= 10) || cur;
  const isMaster = MASTER_SET.has(cur);
  const hasZeroAmplifier = steps.some((v) => v >= 10 && v % 10 === 0);
  const isHidden11 = steps.some((v) => HIDDEN_11_SUMS.has(v));

  return {
    value: cur,
    baseDigit,
    compound,
    steps,
    isMaster,
    isHidden11,
    hasZeroAmplifier,
    karmicDebt,
    label: compound !== cur ? `${compound}/${cur}` : String(cur),
    meaning: DATA.numbers[String(cur)] || DATA.numbers[String(baseDigit)],
  };
}

function isYVowel(word, idx) {
  const vowels = new Set(["A", "E", "I", "O", "U"]);
  const prev = idx > 0 ? word[idx - 1] : null;
  const next = idx < word.length - 1 ? word[idx + 1] : null;
  if (idx === 0 && next && vowels.has(next)) return false;
  if (prev && vowels.has(prev)) return false;
  if (next && vowels.has(next)) return false;
  return true;
}

export function computeNameNumerology(fullName) {
  const cleaned = String(fullName || "").trim();
  if (!cleaned) return null;
  const words = cleaned
    .toUpperCase()
    .split(/\s+/)
    .map((w) => w.replace(/[^A-Z]/g, ""))
    .filter(Boolean);
  if (!words.length) return null;

  let expSum = 0;
  let soulSum = 0;
  let persSum = 0;
  let chaldeanSum = 0;
  const wordBreakdown = [];

  for (const w of words) {
    let wExp = 0;
    let wSoul = 0;
    let wPers = 0;
    const letters = [];
    for (let i = 0; i < w.length; i++) {
      const ch = w[i];
      const val = PYTHAGOREAN_MAP[ch] || 0;
      const chVal = CHALDEAN_MAP[ch] || 0;
      const isVowel = "AEIOU".includes(ch) || (ch === "Y" && isYVowel(w, i));
      wExp += val;
      chaldeanSum += chVal;
      if (isVowel) wSoul += val;
      else wPers += val;
      letters.push({ letter: ch, value: val, chaldean: chVal, role: isVowel ? "vowel" : "consonant" });
    }
    expSum += reduceNumber(wExp).value;
    soulSum += reduceNumber(wSoul).value;
    persSum += reduceNumber(wPers).value;
    wordBreakdown.push({ word: w, letters });
  }

  return {
    fullName: cleaned,
    expression: reduceNumber(expSum),
    soulUrge: reduceNumber(soulSum),
    personality: reduceNumber(persSum),
    chaldean: reduceNumber(chaldeanSum, { keepMasters: false }),
    wordBreakdown,
  };
}

export function computeAddressMechanics(addressInput) {
  const cleaned = String(addressInput || "").trim();
  const digitsOnly = cleaned.replace(/\D/g, "");
  if (!digitsOnly) return null;
  const rawSum = sumDigits(digitsOnly);
  const reduced = reduceNumber(rawSum);
  return {
    input: cleaned,
    digitsOnly,
    rawSum,
    value: reduced.value,
    label: reduced.label,
    steps: reduced.steps,
    summary: DATA.address_mechanics[String(reduced.value)] || DATA.address_mechanics[String(reduced.baseDigit)],
  };
}

function getBirthdayAnchoredAgeAndYear(bYear, bMonth, bDay, tYear, tMonth, tDay) {
  const beforeBirthday = tMonth < bMonth || (tMonth === bMonth && tDay < bDay);
  const age = tYear - bYear - (beforeBirthday ? 1 : 0);
  const activePersonalCycleYear = beforeBirthday ? tYear - 1 : tYear;
  return { age, beforeBirthday, activePersonalCycleYear };
}

export function computeNumerology(birthdateIso, targetDateIso, fullName = "") {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(birthdateIso || ""))) {
    throw new Error(`Invalid birthdate (expected YYYY-MM-DD): ${birthdateIso}`);
  }
  const [bYear, bMonth, bDay] = birthdateIso.split("-").map(Number);
  const [tYear, tMonth, tDay] = targetDateIso.split("-").map(Number);

  // 1. Straight-across Life Path (adds every digit of MMDDYYYY in one pass)
  const digitString = `${String(bMonth).padStart(2, "0")}${String(bDay).padStart(2, "0")}${bYear}`;
  const straightRawSum = sumDigits(digitString);
  const lifePathStraight = reduceNumber(straightRawSum);

  // 2. Component Pythagorean Life Path (reduces month, day, year separately then sums)
  const mRed = reduceNumber(bMonth);
  const dRed = reduceNumber(bDay);
  const yRed = reduceNumber(sumDigits(bYear));
  const lifePathComponent = reduceNumber(mRed.value + dRed.value + yRed.value);
  const methodDivergence = lifePathStraight.value !== lifePathComponent.value;

  // Primary Life Path uses straight-across, while exposing component parity transparently.
  const lifePath = lifePathStraight;
  const birthday = reduceNumber(bDay);
  const attitude = reduceNumber(bMonth + bDay);

  const isPureSameNumber =
    lifePath.value === birthday.value || lifePath.baseDigit === birthday.baseDigit;
  const internalFriction = (lifePath.meaning?.friction || []).includes(birthday.baseDigit);

  // Compound birth day & life path signatures
  const birthDaySignature = DATA.compound_signatures[String(bDay)] || null;
  const lifePathCompoundSignature = DATA.compound_signatures[String(straightRawSum)] || null;

  // Birthday-anchored Personal Year vs Calendar Year
  const { age, beforeBirthday, activePersonalCycleYear } = getBirthdayAnchoredAgeAndYear(
    bYear, bMonth, bDay, tYear, tMonth, tDay
  );
  const personalYearRaw = sumDigits(
    `${String(bMonth).padStart(2, "0")}${String(bDay).padStart(2, "0")}${activePersonalCycleYear}`
  );
  const personalYear = reduceNumber(personalYearRaw);

  const universalYear = reduceNumber(sumDigits(tYear));
  const universalDayRaw = sumDigits(
    `${String(tMonth).padStart(2, "0")}${String(tDay).padStart(2, "0")}${tYear}`
  );
  const universalDay = reduceNumber(universalDayRaw);

  const personalDayRaw = sumDigits(
    `${String(bMonth).padStart(2, "0")}${String(bDay).padStart(2, "0")}${String(tMonth).padStart(2, "0")}${String(tDay).padStart(2, "0")}${tYear}`
  );
  const personalDay = reduceNumber(personalDayRaw);
  const calendarDaySignature = DATA.compound_signatures[String(tDay)] || null;

  // 4 Pinnacles & Challenges (using single-digit roots)
  const mRoot = mRed.baseDigit;
  const dRoot = dRed.baseDigit;
  const yRoot = yRed.baseDigit;
  const p1End = Math.max(24, 36 - lifePath.baseDigit);
  const pinnacles = [
    {
      index: 1,
      title: "First Pinnacle",
      ageRangeLabel: `ages 0 to ${p1End}`,
      active: age <= p1End,
      pinnacle: reduceNumber(mRoot + dRoot),
      challenge: Math.abs(mRoot - dRoot),
    },
    {
      index: 2,
      title: "Second Pinnacle",
      ageRangeLabel: `ages ${p1End + 1} to ${p1End + 9}`,
      active: age >= p1End + 1 && age <= p1End + 9,
      pinnacle: reduceNumber(dRoot + yRoot),
      challenge: Math.abs(dRoot - yRoot),
    },
    {
      index: 3,
      title: "Third Pinnacle",
      ageRangeLabel: `ages ${p1End + 10} to ${p1End + 18}`,
      active: age >= p1End + 10 && age <= p1End + 18,
      pinnacle: reduceNumber(reduceNumber(mRoot + dRoot).baseDigit + reduceNumber(dRoot + yRoot).baseDigit),
      challenge: Math.abs(Math.abs(mRoot - dRoot) - Math.abs(dRoot - yRoot)),
    },
    {
      index: 4,
      title: "Fourth Pinnacle",
      ageRangeLabel: `ages ${p1End + 19}+`,
      active: age >= p1End + 19,
      pinnacle: reduceNumber(mRoot + yRoot),
      challenge: Math.abs(mRoot - yRoot),
    },
  ];
  const currentPinnacle = pinnacles.find((p) => p.active) || pinnacles[3];

  const nameProfile = computeNameNumerology(fullName);
  const karmicDebts = [];
  if (lifePath.karmicDebt) karmicDebts.push({ source: "Life Path", ...lifePath.karmicDebt });
  if (birthday.karmicDebt) karmicDebts.push({ source: "Birth Day", ...birthday.karmicDebt });
  if (nameProfile?.expression.karmicDebt) {
    karmicDebts.push({ source: "Expression", ...nameProfile.expression.karmicDebt });
  }

  const flags = [];
  if (methodDivergence) {
    flags.push(
      `Method parity note: straight-across digits give Life Path ${lifePathStraight.label}, while component reduction gives ${lifePathComponent.label}.`
    );
  }
  if (lifePath.isHidden11) {
    flags.push(`Hidden 11 cadence detected in Life Path sum (${lifePath.steps.join(" -> ")}).`);
  }
  if (lifePath.hasZeroAmplifier) {
    flags.push(`Zero amplifier present in Life Path sum (${lifePath.steps.join(" -> ")}).`);
  }
  if (isPureSameNumber) {
    flags.push(`Pure ${lifePath.value} alignment: Life Path and Birth Day share root ${lifePath.baseDigit}.`);
  } else if (internalFriction) {
    flags.push(`Internal checks and balances: Life Path ${lifePath.value} and Birth Day ${bDay} pull in contrasting directions.`);
  }
  if (birthDaySignature) {
    flags.push(`Birth Day ${bDay}: ${birthDaySignature.label}.`);
  }
  if (beforeBirthday) {
    flags.push(
      `Birthday-anchored cycle: because ${targetDateIso} is before your ${tYear} birthday, Personal Year ${personalYear.value} still anchors to ${activePersonalCycleYear}.`
    );
  }

  return {
    birthdate: birthdateIso,
    targetDate: targetDateIso,
    age,
    digitString,
    straightRawSum,
    lifePath,
    lifePathComponent,
    methodDivergence,
    birthday,
    birthDayRaw: bDay,
    birthDaySignature,
    lifePathCompoundSignature,
    attitude,
    isPureSameNumber,
    internalFriction,
    karmicDebts,
    pinnacles,
    currentPinnacle,
    nameProfile,
    timing: {
      calendarDayOfMonth: tDay,
      calendarDaySignature,
      universalYear,
      universalDay,
      personalYear,
      personalYearAnchorYear: activePersonalCycleYear,
      beforeBirthday,
      personalDay,
    },
    flags,
  };
}

export function compareNumerology(birthdateA, birthdateB, targetDateIso, nameA = "", nameB = "") {
  const a = computeNumerology(birthdateA, targetDateIso, nameA);
  const b = computeNumerology(birthdateB, targetDateIso, nameB);

  const allies = a.lifePath.meaning?.allies || [];
  const friction = a.lifePath.meaning?.friction || [];
  const isHarmony =
    a.lifePath.value === b.lifePath.value ||
    allies.includes(b.lifePath.value) ||
    allies.includes(b.lifePath.baseDigit);
  const isFriction =
    friction.includes(b.lifePath.value) || friction.includes(b.lifePath.baseDigit);

  let relation = "neutral";
  let score = 0.25;
  let summary = `Life Path ${a.lifePath.value} and Life Path ${b.lifePath.value} operate on distinct rhythms. Alignment depends on how you divide decisions and pace.`;
  if (isHarmony && !isFriction) {
    relation = "harmony";
    score = 1.5;
    summary = `Life Path ${a.lifePath.value} (${a.lifePath.meaning.archetype}) and Life Path ${b.lifePath.value} (${b.lifePath.meaning.archetype}) share compatible pacing and low translation drag.`;
  } else if (isFriction) {
    relation = "friction";
    score = -1.25;
    summary = `Life Path ${a.lifePath.value} (${a.lifePath.meaning.archetype}) and Life Path ${b.lifePath.value} (${b.lifePath.meaning.archetype}) naturally test each other's pace. Clear ownership prevents repeated standoffs.`;
  }

  return {
    personA: a,
    personB: b,
    relation,
    score,
    summary,
  };
}
