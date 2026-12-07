/**
 * Layer 2 (Macro Terrain): Distilled Chinese Earth Branches & Lunar Year Engine.
 *
 * Uses exact Gregorian Lunar New Year (Month 1 Day 1 in Asia/Shanghai) for 1900..2045
 * so Jan/Feb birthdays and Jan/Feb target dates never misassign the Lunar Year.
 * All copy is loaded from data/earth-branches.json (Card Blueprints behavioral schema).
 */

import DATA from "./data/earth-branches-data.mjs";

export const BRANCH_ORDER = [
  "Rat", "Ox", "Tiger", "Rabbit", "Dragon", "Snake",
  "Horse", "Goat", "Monkey", "Rooster", "Dog", "Pig",
];

const ELEMENTS_BY_YEAR_DIGIT = [
  "Metal", "Metal", "Water", "Water", "Wood",
  "Wood", "Fire", "Fire", "Earth", "Earth",
];

// Exact Gregorian MM-DD of Chinese Lunar New Year (Asia/Shanghai) for 1900..2045.
export const LUNAR_NEW_YEAR_MMDD = (() => {
  const table = {};
  const fmt = new Intl.DateTimeFormat("en-US-u-ca-chinese", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  });
  for (let y = 1900; y <= 2045; y++) {
    for (let d = 20; d <= 52; d++) {
      const dt = new Date(Date.UTC(y, 0, d, 12, 0, 0));
      const parts = Object.fromEntries(fmt.formatToParts(dt).map((p) => [p.type, p.value]));
      if (parts.month === "1" && parts.day === "1") {
        const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
        const day = String(dt.getUTCDate()).padStart(2, "0");
        table[y] = `${m}-${day}`;
        break;
      }
    }
  }
  // 2027 New Moon occurs 2027-02-06 23:56 CST (Purple Mountain Observatory civil day Feb 6).
  table[2027] = "02-06";
  return table;
})();

export function getLunarBranchForDate(isoDate) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(isoDate || ""))) {
    throw new Error(`Invalid ISO date (expected YYYY-MM-DD): ${isoDate}`);
  }
  const [yStr, mStr, dStr] = isoDate.split("-");
  const calendarYear = Number(yStr);
  const mmdd = `${mStr}-${dStr}`;
  const lunarNewYearMMDD = LUNAR_NEW_YEAR_MMDD[calendarYear] || "02-04";
  const shiftedToPrevYear = mmdd < lunarNewYearMMDD;
  const lunarYear = shiftedToPrevYear ? calendarYear - 1 : calendarYear;

  const branchIdx = (((lunarYear - 1900) % 12) + 12) % 12;
  const branch = BRANCH_ORDER[branchIdx];
  const element = ELEMENTS_BY_YEAR_DIGIT[((lunarYear % 10) + 10) % 10];
  const branchData = DATA.branches[branch];
  const elementData = DATA.elements[element];
  const trineData = DATA.trines[String(branchData.trine)];

  return {
    isoDate,
    calendarYear,
    lunarNewYearMMDD,
    shiftedToPrevYear,
    lunarYear,
    branch,
    altName: branchData.alt_name,
    element,
    polarity: branchData.polarity,
    fullSign: `${element} ${branch}`,
    trine: branchData.trine,
    trineName: trineData.name,
    trineAllies: branchData.trine_allies,
    secretFriend: branchData.secret_friend,
    clash: branchData.clash,
    harm: branchData.harm,
    profile: {
      under: branchData.under,
      sweetSpot: branchData.sweet_spot,
      over: branchData.over,
      watchFor: branchData.watch_for,
      dare: branchData.dare,
      anxietyLine: branchData.anxiety_line,
    },
    elementProfile: {
      focus: elementData.focus,
      under: elementData.under,
      sweetSpot: elementData.sweet_spot,
      over: elementData.over,
    },
  };
}

export function classifyBranchRelation(natalBranch, otherBranch) {
  const meta = DATA.branches[natalBranch];
  if (!meta) throw new Error(`Unknown branch: ${natalBranch}`);
  if (meta.secret_friend === otherBranch) return "secret_friend";
  if (meta.trine_allies.includes(otherBranch)) return "trine_ally";
  if (natalBranch === otherBranch) return "own_sign";
  if (meta.clash === otherBranch) return "clash_year";
  if (meta.harm === otherBranch) return "harm_year";
  return "neutral";
}

export function computeEarthBranches(birthdateIso, targetDateIso) {
  const natal = getLunarBranchForDate(birthdateIso);
  const activeYear = getLunarBranchForDate(targetDateIso);
  const weatherKey = classifyBranchRelation(natal.branch, activeYear.branch);
  const weatherMeta = DATA.lunar_year_weather[weatherKey];

  const flags = [];
  if (natal.shiftedToPrevYear) {
    flags.push(
      `Born before ${natal.calendarYear} Lunar New Year (${natal.lunarNewYearMMDD}), placing your Earth Branch in ${natal.lunarYear} (${natal.fullSign}).`
    );
  }
  if (activeYear.shiftedToPrevYear) {
    flags.push(
      `${targetDateIso} falls before ${activeYear.calendarYear} Lunar New Year (${activeYear.lunarNewYearMMDD}), so the active lunar terrain is still ${activeYear.lunarYear} (${activeYear.fullSign}).`
    );
  }
  if (natal.altName) {
    flags.push(`Fourth Trine note: ${natal.branch} is also read as ${natal.altName} in Vietnamese and hybrid calendars.`);
  }

  return {
    natal,
    activeLunarYear: {
      lunarYear: activeYear.lunarYear,
      lunarNewYearMMDD: activeYear.lunarNewYearMMDD,
      shiftedToPrevYear: activeYear.shiftedToPrevYear,
      branch: activeYear.branch,
      element: activeYear.element,
      fullSign: activeYear.fullSign,
    },
    weather: {
      code: weatherKey,
      label: weatherMeta.label,
      terrainScore: weatherMeta.terrain_score,
      summary: weatherMeta.summary,
      watchFor: weatherMeta.watch_for,
      anxietyLine: weatherMeta.anxiety_line,
    },
    flags,
  };
}

export function compareEarthBranches(birthdateA, birthdateB, targetDateIso) {
  const a = computeEarthBranches(birthdateA, targetDateIso);
  const b = computeEarthBranches(birthdateB, targetDateIso);
  const relKey = classifyBranchRelation(a.natal.branch, b.natal.branch);

  const relationDescriptions = {
    secret_friend: {
      label: "Secret Friends (Liu He)",
      score: 2,
      summary: `${a.natal.branch} and ${b.natal.branch} form a Secret Friend pair. Mutual backing comes easily when expectations stay concrete.`,
      watchFor: "Assuming unspoken loyalty means you can skip clear agreements.",
    },
    trine_ally: {
      label: `Same Trine (${a.natal.trineName})`,
      score: 1.5,
      summary: `${a.natal.branch} and ${b.natal.branch} share Trine ${a.natal.trine}. Pace and instincts line up with low translation friction.`,
      watchFor: "Reinforcing each other's shared blind spots.",
    },
    own_sign: {
      label: "Mirror Branch (Same Sign)",
      score: 0.75,
      summary: `Both carry ${a.natal.branch}. Instant shorthand on instincts, paired with identical pressure habits.`,
      watchFor: "Competing over the same lane or avoiding the exact same chore.",
    },
    clash_year: {
      label: "Opposition Axis (Six Clashes)",
      score: -1.75,
      summary: `${a.natal.branch} and ${b.natal.branch} sit directly opposite on the 12-branch wheel. Strong contrast that works best with explicit roles and clear boundaries.`,
      watchFor: "Turning stylistic differences into power struggles.",
    },
    harm_year: {
      label: "Cross-Current Pair (Six Harms)",
      score: -1.0,
      summary: `${a.natal.branch} and ${b.natal.branch} often talk past each other on timing and priorities unless terms are written down.`,
      watchFor: "Letting small unspoken irritations pile up.",
    },
    neutral: {
      label: "Neutral Branch Pair",
      score: 0.25,
      summary: `${a.natal.branch} and ${b.natal.branch} carry no built-in trine boost or structural clash. Daily dynamics follow your Card Blueprint seats.`,
      watchFor: "Treating calm neutrality as lack of momentum.",
    },
  };

  const rel = relationDescriptions[relKey];
  return {
    personA: a,
    personB: b,
    relationCode: relKey,
    ...rel,
  };
}
