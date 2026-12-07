/**
 * Isomorphic entry point for the 4-System Card Blueprints Companion Engine.
 * Zero node:fs or native dependencies: runs identically in Cloudflare Workers and the browser bundle.
 */

export { computeCardBlueprint, compareCardBlueprints } from "./cardology.mjs";
export {
  BRANCH_ORDER,
  LUNAR_NEW_YEAR_MMDD,
  getLunarBranchForDate,
  classifyBranchRelation,
  computeEarthBranches,
  compareEarthBranches,
} from "./earth-branches.mjs";
export { computeNatalChart, computeTransits, compareAstrology } from "./astrology.mjs";
export {
  sumDigits,
  reduceNumber,
  computeNameNumerology,
  computeAddressMechanics,
  computeNumerology,
  compareNumerology,
} from "./numerology.mjs";
export {
  scoreDayForIntent,
  computeQuadProfile,
  scanTacticalWindows,
  compareQuadProfiles,
} from "./confluence.mjs";
export {
  buildPersonalCompanion,
  buildRelationshipCompanion,
} from "./companion.mjs";
export {
  computeMonthlyReading,
  computeLifeEra,
  computeFamilyHub,
  computeSpreadAtlas,
} from "./monika-features.mjs";
export { CITIES, searchCities, localCivilToUtc } from "./cities.mjs";
