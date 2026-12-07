// Real Tropical Ephemeris Astrology Engine built on NASA/VSOP87 astronomy-engine.
// Computes apparent geocentric tropical longitudes (True Equinox of Date), velocities,
// retrogrades, Moon phases, Ascendant/MC, Whole Sign + Placidus houses, dignities,
// natal aspects (applying/separating), live transits, and two-chart synastry.

import * as Astro from "astronomy-engine";
import { findCity, localCivilToUtc } from "./cities.mjs";

export const ZODIAC_SIGNS = [
  { index: 0, name: "Aries", glyph: "Ari", symbol: "\u2648\uFE0E", element: "Fire", modality: "Cardinal", ruler: "Mars", modernRuler: "Mars", exaltation: "Sun", detriment: ["Venus"], fall: "Saturn" },
  { index: 1, name: "Taurus", glyph: "Tau", symbol: "\u2649\uFE0E", element: "Earth", modality: "Fixed", ruler: "Venus", modernRuler: "Venus", exaltation: "Moon", detriment: ["Mars", "Pluto"], fall: "Uranus" },
  { index: 2, name: "Gemini", glyph: "Gem", symbol: "\u264A\uFE0E", element: "Air", modality: "Mutable", ruler: "Mercury", modernRuler: "Mercury", exaltation: null, detriment: ["Jupiter"], fall: null },
  { index: 3, name: "Cancer", glyph: "Can", symbol: "\u264B\uFE0E", element: "Water", modality: "Cardinal", ruler: "Moon", modernRuler: "Moon", exaltation: "Jupiter", detriment: ["Saturn"], fall: "Mars" },
  { index: 4, name: "Leo", glyph: "Leo", symbol: "\u264C\uFE0E", element: "Fire", modality: "Fixed", ruler: "Sun", modernRuler: "Sun", exaltation: null, detriment: ["Saturn", "Uranus"], fall: null },
  { index: 5, name: "Virgo", glyph: "Vir", symbol: "\u264D\uFE0E", element: "Earth", modality: "Mutable", ruler: "Mercury", modernRuler: "Mercury", exaltation: "Mercury", detriment: ["Jupiter", "Neptune"], fall: "Venus" },
  { index: 6, name: "Libra", glyph: "Lib", symbol: "\u264E\uFE0E", element: "Air", modality: "Cardinal", ruler: "Venus", modernRuler: "Venus", exaltation: "Saturn", detriment: ["Mars"], fall: "Sun" },
  { index: 7, name: "Scorpio", glyph: "Sco", symbol: "\u264F\uFE0E", element: "Water", modality: "Fixed", ruler: "Mars", modernRuler: "Pluto", exaltation: null, detriment: ["Venus"], fall: "Moon" },
  { index: 8, name: "Sagittarius", glyph: "Sag", symbol: "\u2650\uFE0E", element: "Fire", modality: "Mutable", ruler: "Jupiter", modernRuler: "Jupiter", exaltation: null, detriment: ["Mercury"], fall: null },
  { index: 9, name: "Capricorn", glyph: "Cap", symbol: "\u2651\uFE0E", element: "Earth", modality: "Cardinal", ruler: "Saturn", modernRuler: "Saturn", exaltation: "Mars", detriment: ["Moon"], fall: "Jupiter" },
  { index: 10, name: "Aquarius", glyph: "Aqu", symbol: "\u2652\uFE0E", element: "Air", modality: "Fixed", ruler: "Saturn", modernRuler: "Uranus", exaltation: null, detriment: ["Sun"], fall: null },
  { index: 11, name: "Pisces", glyph: "Pis", symbol: "\u2653\uFE0E", element: "Water", modality: "Mutable", ruler: "Jupiter", modernRuler: "Neptune", exaltation: "Venus", detriment: ["Mercury"], fall: "Mercury" },
];

export const HOUSE_TOPICS = {
  1: "Self, physical presence, automatic posture",
  2: "Money, earned resources, self-valuation",
  3: "Speech, local terrain, siblings, daily mechanics",
  4: "Home base, family roots, private foundation",
  5: "Creative risk, pleasure, romance, offspring",
  6: "Daily operations, craft, health habits, service",
  7: "Committed partnerships, contracts, open mirrors",
  8: "Shared capital, debt, deep trust, transformation",
  9: "Long-range worldview, publishing, travel, study",
  10: "Public role, career authority, visible reputation",
  11: "Networks, audience, allies, future blueprints",
  12: "Solitude, blind spots, rest, behind-the-scenes work",
};

const PLANET_META = [
  { key: "Sun", name: "Sun", symbol: "\u2609\uFE0E", kind: "luminary", orbWeight: 1.0, domain: "Core vitality, conscious aim, visible identity" },
  { key: "Moon", name: "Moon", symbol: "\u263D\uFE0E", kind: "luminary", orbWeight: 1.0, domain: "Instinct, nervous system, emotional baseline, daily rhythm" },
  { key: "Mercury", name: "Mercury", symbol: "\u263F\uFE0E", kind: "personal", orbWeight: 0.85, domain: "Speech, analysis, trade, pattern wiring" },
  { key: "Venus", name: "Venus", symbol: "\u2640\uFE0E", kind: "personal", orbWeight: 0.85, domain: "Attraction, taste, value, relational ease" },
  { key: "Mars", name: "Mars", symbol: "\u2642\uFE0E", kind: "personal", orbWeight: 0.85, domain: "Drive, friction, heat, decisive cuts" },
  { key: "Jupiter", name: "Jupiter", symbol: "\u2643\uFE0E", kind: "social", orbWeight: 0.8, domain: "Growth, confidence, scale, opportunity" },
  { key: "Saturn", name: "Saturn", symbol: "\u2644\uFE0E", kind: "social", orbWeight: 0.8, domain: "Limits, mastery, structure, earned authority" },
  { key: "Uranus", name: "Uranus", symbol: "\u2645\uFE0E", kind: "outer", orbWeight: 0.7, domain: "Disruption, originality, sudden voltage, autonomy" },
  { key: "Neptune", name: "Neptune", symbol: "\u2646\uFE0E", kind: "outer", orbWeight: 0.7, domain: "Imagination, porosity, dissolution, idealization" },
  { key: "Pluto", name: "Pluto", symbol: "\u2647\uFE0E", kind: "outer", orbWeight: 0.7, domain: "Structural overhaul, compulsion, truth under pressure" },
  { key: "NorthNode", name: "North Node", symbol: "\u260A\uFE0E", kind: "node", orbWeight: 0.65, domain: "Unfamiliar growth edge, appetite to develop" },
  { key: "SouthNode", name: "South Node", symbol: "\u260B\uFE0E", kind: "node", orbWeight: 0.65, domain: "Default muscle memory, over-practiced fallback" },
];

const ASPECT_TYPES = [
  { name: "Conjunction", angle: 0, baseOrb: 8, nature: "fusion", verb: "conjunct" },
  { name: "Opposition", angle: 180, baseOrb: 7.5, nature: "tension", verb: "opposite" },
  { name: "Square", angle: 90, baseOrb: 6.5, nature: "tension", verb: "square" },
  { name: "Trine", angle: 120, baseOrb: 6.5, nature: "flow", verb: "trine" },
  { name: "Sextile", angle: 60, baseOrb: 4.5, nature: "flow", verb: "sextile" },
];

function norm360(deg) {
  return ((deg % 360) + 360) % 360;
}

function signedDeltaDeg(a, b) {
  let d = ((a - b) % 360 + 540) % 360 - 180;
  return d;
}

export function formatLongitude(lon) {
  const norm = norm360(lon);
  const signIdx = Math.floor(norm / 30) % 12;
  const sign = ZODIAC_SIGNS[signIdx];
  const within = norm - signIdx * 30;
  let deg = Math.floor(within);
  let min = Math.round((within - deg) * 60);
  if (min === 60) {
    min = 0;
    deg += 1;
  }
  const safeDeg = Math.min(29, deg);
  return {
    longitude: Number(norm.toFixed(4)),
    signIndex: signIdx,
    sign: sign.name,
    signGlyph: sign.glyph,
    signSymbol: sign.symbol,
    element: sign.element,
    modality: sign.modality,
    degree: safeDeg,
    minute: min,
    degreeFormatted: `${safeDeg}\u00B0${String(min).padStart(2, "0")}' ${sign.name}`,
    shortFormatted: `${safeDeg}\u00B0 ${sign.glyph}`,
  };
}

function rawBodyLongitudeAt(key, time) {
  if (key === "Sun") {
    return Astro.SunPosition(time).elon;
  }
  if (key === "Moon") {
    return Astro.EclipticGeoMoon(time).lon;
  }
  if (key === "NorthNode" || key === "SouthNode") {
    // Osculating True Lunar Node from NASA/DE405 lunar state vector rotated to True Ecliptic of Date (ECT).
    const ms = Astro.GeoMoonState(time);
    const rot = Astro.Rotation_EQJ_ECT(time);
    const r = Astro.RotateVector(rot, new Astro.Vector(ms.x, ms.y, ms.z, time));
    const v = Astro.RotateVector(rot, new Astro.Vector(ms.vx, ms.vy, ms.vz, time));
    const hx = r.y * v.z - r.z * v.y;
    const hy = r.z * v.x - r.x * v.z;
    const nn = norm360((Math.atan2(hx, -hy) * 180) / Math.PI);
    return key === "NorthNode" ? nn : norm360(nn + 180);
  }
  const bodyEnum = Astro.Body[key];
  const vec = Astro.GeoVector(bodyEnum, time, true);
  return Astro.Ecliptic(vec).elon;
}

function dignityFor(planetKey, signObj) {
  if (signObj.ruler === planetKey || signObj.modernRuler === planetKey) return "Domicile";
  if (signObj.exaltation === planetKey) return "Exaltation";
  if (signObj.detriment && signObj.detriment.includes(planetKey)) return "Detriment";
  if (signObj.fall === planetKey) return "Fall";
  return null;
}

function computeBodyState(meta, utcDate) {
  const dtDays = 0.05; // 1.2-hour central difference for instantaneous daily speed
  const t0 = Astro.MakeTime(utcDate);
  const tPrev = Astro.MakeTime(new Date(utcDate.getTime() - dtDays * 86400000));
  const tNext = Astro.MakeTime(new Date(utcDate.getTime() + dtDays * 86400000));

  const lon = rawBodyLongitudeAt(meta.key, t0);
  const lonPrev = rawBodyLongitudeAt(meta.key, tPrev);
  const lonNext = rawBodyLongitudeAt(meta.key, tNext);
  const speedPerDay = signedDeltaDeg(lonNext, lonPrev) / (2 * dtDays);

  const pos = formatLongitude(lon);
  const signObj = ZODIAC_SIGNS[pos.signIndex];
  const canRetrograde = meta.key !== "Sun" && meta.key !== "Moon";
  const retrograde = canRetrograde && speedPerDay < 0;
  const stationaryThreshold = meta.kind === "outer" ? 0.004 : 0.03;
  const stationary = canRetrograde && Math.abs(speedPerDay) < stationaryThreshold;

  return {
    key: meta.key,
    name: meta.name,
    symbol: meta.symbol,
    kind: meta.kind,
    domain: meta.domain,
    orbWeight: meta.orbWeight,
    ...pos,
    speedPerDay: Number(speedPerDay.toFixed(4)),
    retrograde,
    stationary,
    dignity: dignityFor(meta.key, signObj),
    house: null,
    placidusHouse: null,
  };
}

function moonPhaseSummary(utcDate) {
  const t = Astro.MakeTime(utcDate);
  const angle = norm360(Astro.MoonPhase(t)); // 0 = New, 90 = First Quarter, 180 = Full, 270 = Last Quarter
  const illumination = Math.round(((1 - Math.cos((angle * Math.PI) / 180)) / 2) * 100);
  let name = "New Moon";
  if (angle < 22.5 || angle >= 337.5) name = "New Moon";
  else if (angle < 67.5) name = "Waxing Crescent";
  else if (angle < 112.5) name = "First Quarter";
  else if (angle < 157.5) name = "Waxing Gibbous";
  else if (angle < 202.5) name = "Full Moon";
  else if (angle < 247.5) name = "Waning Gibbous";
  else if (angle < 292.5) name = "Last Quarter";
  else name = "Waning Crescent";

  return {
    angle: Number(angle.toFixed(1)),
    illumination,
    name,
    waxing: angle < 180,
  };
}

/**
 * Computes Ascendant, Midheaven, Whole Sign houses, and Placidus (with Porphyry polar fallback) cusps.
 */
function computeAnglesAndHouses(utcDate, latDeg, lonDeg) {
  const t = Astro.MakeTime(utcDate);
  const epsDeg = Astro.e_tilt(t).tobl;
  const eps = (epsDeg * Math.PI) / 180;
  const gastHours = Astro.SiderealTime(t);
  const ramcDeg = norm360(gastHours * 15 + lonDeg);
  const ramc = (ramcDeg * Math.PI) / 180;
  const phi = (latDeg * Math.PI) / 180;

  const mcDeg = norm360((Math.atan2(Math.sin(ramc), Math.cos(ramc) * Math.cos(eps)) * 180) / Math.PI);
  const ascDeg = norm360(
    (Math.atan2(Math.cos(ramc), -(Math.sin(eps) * Math.tan(phi) + Math.cos(eps) * Math.sin(ramc))) * 180) / Math.PI
  );
  const dscDeg = norm360(ascDeg + 180);
  const icDeg = norm360(mcDeg + 180);

  const ascFmt = formatLongitude(ascDeg);
  const mcFmt = formatLongitude(mcDeg);
  const dscFmt = formatLongitude(dscDeg);
  const icFmt = formatLongitude(icDeg);

  // Whole Sign houses: 1st house begins at 0 deg of Ascendant's sign.
  const wholeSignHouses = [];
  for (let i = 0; i < 12; i++) {
    const signIndex = (ascFmt.signIndex + i) % 12;
    const cuspLon = signIndex * 30;
    const sign = ZODIAC_SIGNS[signIndex];
    wholeSignHouses.push({
      house: i + 1,
      system: "whole-sign",
      longitude: cuspLon,
      sign: sign.name,
      signGlyph: sign.glyph,
      signSymbol: sign.symbol,
      formatted: `0\u00B000' ${sign.name}`,
      topic: HOUSE_TOPICS[i + 1],
    });
  }

  // Placidus cusps (iterative spherical trisection; Porphyry fallback above |lat| >= 65.5 deg)
  let placidusCusps = null;
  let houseMethod = "Placidus";
  if (Math.abs(latDeg) < 65.5) {
    function placidusCusp(fraction, nocturnal) {
      let lam = norm360((nocturnal ? icDeg : mcDeg) + fraction * 90);
      for (let iter = 0; iter < 18; iter++) {
        const lamRad = (lam * Math.PI) / 180;
        const sinDec = Math.sin(eps) * Math.sin(lamRad);
        const tanDec = sinDec / Math.sqrt(Math.max(1e-9, 1 - sinDec * sinDec));
        const prod = Math.max(-0.9999, Math.min(0.9999, -Math.tan(phi) * tanDec));
        const dsa = Math.acos(prod); // semi-diurnal arc in radians
        const targetRa = nocturnal
          ? norm360(ramcDeg + 180 + fraction * (((Math.PI - dsa) * 180) / Math.PI))
          : norm360(ramcDeg + fraction * ((dsa * 180) / Math.PI));
        const raRad = (targetRa * Math.PI) / 180;
        const nextLam = norm360((Math.atan2(Math.sin(raRad), Math.cos(raRad) * Math.cos(eps)) * 180) / Math.PI);
        if (Math.abs(signedDeltaDeg(nextLam, lam)) < 1e-5) {
          lam = nextLam;
          break;
        }
        lam = nextLam;
      }
      return lam;
    }

    const c11 = placidusCusp(1 / 3, false);
    const c12 = placidusCusp(2 / 3, false);
    const c2 = placidusCusp(1 / 3, true);
    const c3 = placidusCusp(2 / 3, true);
    placidusCusps = [
      ascDeg,
      c2,
      c3,
      icDeg,
      norm360(c11 + 180),
      norm360(c12 + 180),
      dscDeg,
      norm360(c2 + 180),
      norm360(c3 + 180),
      mcDeg,
      c11,
      c12,
    ];
  } else {
    houseMethod = "Porphyry (high-latitude)";
    const arc1 = norm360(icDeg - ascDeg) / 3;
    const arc2 = norm360(dscDeg - icDeg) / 3;
    placidusCusps = [
      ascDeg,
      norm360(ascDeg + arc1),
      norm360(ascDeg + 2 * arc1),
      icDeg,
      norm360(icDeg + arc2),
      norm360(icDeg + 2 * arc2),
      dscDeg,
      norm360(ascDeg + arc1 + 180),
      norm360(ascDeg + 2 * arc1 + 180),
      mcDeg,
      norm360(icDeg + arc2 + 180),
      norm360(icDeg + 2 * arc2 + 180),
    ];
  }

  const placidusHouses = placidusCusps.map((lon, idx) => {
    const f = formatLongitude(lon);
    return {
      house: idx + 1,
      system: houseMethod.toLowerCase(),
      longitude: f.longitude,
      sign: f.sign,
      signGlyph: f.signGlyph,
      signSymbol: f.signSymbol,
      formatted: f.degreeFormatted,
      topic: HOUSE_TOPICS[idx + 1],
    };
  });

  return {
    ascendant: { key: "Ascendant", name: "Ascendant", symbol: "ASC", ...ascFmt },
    midheaven: { key: "Midheaven", name: "Midheaven", symbol: "MC", ...mcFmt },
    descendant: { key: "Descendant", name: "Descendant", symbol: "DSC", ...dscFmt },
    ic: { key: "IC", name: "Imum Coeli", symbol: "IC", ...icFmt },
    wholeSignHouses,
    placidusHouses,
    quadrantSystemName: houseMethod,
  };
}

function houseInCusps(lon, cusps) {
  const n = norm360(lon);
  for (let i = 0; i < 12; i++) {
    const start = cusps[i].longitude;
    const end = cusps[(i + 1) % 12].longitude;
    const span = norm360(end - start);
    const offset = norm360(n - start);
    if (offset < span) return i + 1;
  }
  return 1;
}

export function findAspectsBetween(bodiesA, bodiesB, { sameChart = false, orbScale = 1.0 } = {}) {
  const aspects = [];
  for (let i = 0; i < bodiesA.length; i++) {
    const a = bodiesA[i];
    const startJ = sameChart ? i + 1 : 0;
    for (let j = startJ; j < bodiesB.length; j++) {
      const b = bodiesB[j];
      if (sameChart && ((a.key === "NorthNode" && b.key === "SouthNode") || (a.key === "SouthNode" && b.key === "NorthNode"))) {
        continue; // Nodes are always 180 deg apart by definition
      }
      const rawSep = Math.abs(signedDeltaDeg(a.longitude, b.longitude));
      const weight = ((a.orbWeight || 0.75) + (b.orbWeight || 0.75)) / 2;

      for (const asp of ASPECT_TYPES) {
        const maxOrb = asp.baseOrb * weight * orbScale;
        const orb = Math.abs(rawSep - asp.angle);
        if (orb <= maxOrb) {
          // Determine applying vs separating using instantaneous speeds
          const dt = 0.05; // 1.2 hours ahead
          const nextA = norm360(a.longitude + (a.speedPerDay || 0) * dt);
          const nextB = norm360(b.longitude + (b.speedPerDay || 0) * dt);
          const nextSep = Math.abs(signedDeltaDeg(nextA, nextB));
          const nextOrb = Math.abs(nextSep - asp.angle);
          const applying = nextOrb < orb - 1e-6;

          const deg = Math.floor(orb);
          const min = Math.round((orb - deg) * 60);
          const orbFormatted = min === 60 ? `${deg + 1}\u00B000'` : `${deg}\u00B0${String(min).padStart(2, "0")}'`;

          aspects.push({
            body1: a.name,
            key1: a.key,
            sign1: a.sign,
            body2: b.name,
            key2: b.key,
            sign2: b.sign,
            aspect: asp.name,
            verb: asp.verb,
            angle: asp.angle,
            nature: asp.nature,
            orb: Number(orb.toFixed(2)),
            orbFormatted,
            applying,
            phase: applying ? "applying" : "separating",
            tightness: Number((1 - orb / Math.max(0.1, maxOrb)).toFixed(3)),
          });
          break;
        }
      }
    }
  }
  return aspects.sort((x, y) => x.orb - y.orb);
}

export function resolveLocation(input = {}) {
  if (typeof input.lat === "number" && typeof input.lon === "number" && !Number.isNaN(input.lat) && !Number.isNaN(input.lon)) {
    return {
      name: input.city || `${input.lat.toFixed(2)}, ${input.lon.toFixed(2)}`,
      lat: input.lat,
      lon: input.lon,
      tz: input.tz || "UTC",
      resolved: true,
    };
  }
  if (input.city) {
    const hit = findCity(input.city);
    if (hit) return { ...hit, resolved: true };
  }
  return null;
}

export function computeNatalChart({
  birthdate,
  birthTime = "",
  city = "",
  lat = null,
  lon = null,
  tz = "",
  houseSystem = "whole-sign",
}) {
  const hasBirthTime = Boolean(String(birthTime || "").trim());
  const loc = resolveLocation({ city, lat, lon, tz });
  const hasAngles = hasBirthTime && Boolean(loc);

  const effectiveTz = loc?.tz || tz || "America/Denver";
  const effectiveTime = hasBirthTime ? String(birthTime).trim() : "12:00";
  const { utcDate, offsetMinutes, tzLabel } = localCivilToUtc(birthdate, effectiveTime, effectiveTz);

  const bodies = PLANET_META.map((meta) => computeBodyState(meta, utcDate));
  const byKey = Object.fromEntries(bodies.map((b) => [b.key, b]));

  // Date-only Moon span check (00:00 to 23:59 local time) so we never fake Moon certainty without birth time.
  let moonSpan = null;
  if (!hasBirthTime) {
    const startUtc = localCivilToUtc(birthdate, "00:00", effectiveTz).utcDate;
    const endUtc = localCivilToUtc(birthdate, "23:59", effectiveTz).utcDate;
    const mStart = formatLongitude(rawBodyLongitudeAt("Moon", Astro.MakeTime(startUtc)));
    const mEnd = formatLongitude(rawBodyLongitudeAt("Moon", Astro.MakeTime(endUtc)));
    moonSpan = {
      sameSign: mStart.sign === mEnd.sign,
      startFormatted: mStart.degreeFormatted,
      endFormatted: mEnd.degreeFormatted,
      startSign: mStart.sign,
      endSign: mEnd.sign,
      note: mStart.sign === mEnd.sign
        ? `Moon stays in ${mStart.sign} all day (${mStart.degreeFormatted} to ${mEnd.degreeFormatted}); add birth time to lock exact degree and house.`
        : `Moon shifts from ${mStart.sign} (${mStart.degreeFormatted}) into ${mEnd.sign} (${mEnd.degreeFormatted}) on this date; add birth time to lock your Moon sign.`,
    };
  }

  let angles = null;
  let sect = null;
  let partOfFortune = null;
  let chartRuler = null;

  if (hasAngles) {
    angles = computeAnglesAndHouses(utcDate, loc.lat, loc.lon);

    // Check Sun altitude at birth for exact Day vs Night sect
    const obs = new Astro.Observer(loc.lat, loc.lon, 0);
    const t = Astro.MakeTime(utcDate);
    const eq = Astro.Equator(Astro.Body.Sun, t, obs, true, true);
    const hor = Astro.Horizon(t, obs, eq.ra, eq.dec, "normal");
    const isDayChart = hor.altitude >= 0;
    sect = isDayChart ? "Day chart" : "Night chart";

    const ascLon = angles.ascendant.longitude;
    const sunLon = byKey.Sun.longitude;
    const moonLon = byKey.Moon.longitude;
    const pofLon = isDayChart
      ? norm360(ascLon + moonLon - sunLon)
      : norm360(ascLon + sunLon - moonLon);
    const pofFmt = formatLongitude(pofLon);

    for (const b of bodies) {
      b.wholeSignHouse = ((b.signIndex - angles.ascendant.signIndex + 12) % 12) + 1;
      b.placidusHouse = houseInCusps(b.longitude, angles.placidusHouses);
      b.house = houseSystem === "placidus" ? b.placidusHouse : b.wholeSignHouse;
    }

    const pofWsHouse = ((pofFmt.signIndex - angles.ascendant.signIndex + 12) % 12) + 1;
    const pofPlHouse = houseInCusps(pofLon, angles.placidusHouses);
    partOfFortune = {
      name: "Part of Fortune",
      symbol: "\u2297",
      ...pofFmt,
      wholeSignHouse: pofWsHouse,
      placidusHouse: pofPlHouse,
      house: houseSystem === "placidus" ? pofPlHouse : pofWsHouse,
      formula: isDayChart ? "ASC + Moon - Sun (Day sect)" : "ASC + Sun - Moon (Night sect)",
    };

    const ascSignObj = ZODIAC_SIGNS[angles.ascendant.signIndex];
    const tradRulerBody = byKey[ascSignObj.ruler];
    const modRulerBody = byKey[ascSignObj.modernRuler];
    chartRuler = {
      traditional: {
        planet: ascSignObj.ruler,
        sign: tradRulerBody.sign,
        house: tradRulerBody.house,
        formatted: `${ascSignObj.ruler} in ${tradRulerBody.sign} (House ${tradRulerBody.house})`,
      },
      modern: ascSignObj.modernRuler !== ascSignObj.ruler
        ? {
            planet: ascSignObj.modernRuler,
            sign: modRulerBody.sign,
            house: modRulerBody.house,
            formatted: `${ascSignObj.modernRuler} in ${modRulerBody.sign} (House ${modRulerBody.house})`,
          }
        : null,
    };
  }

  // Element & Modality balance (weighted across Sun..Saturn + Ascendant when available)
  const elements = { Fire: 0, Earth: 0, Air: 0, Water: 0 };
  const modalities = { Cardinal: 0, Fixed: 0, Mutable: 0 };
  const weights = { Sun: 2, Moon: 2, Mercury: 1.5, Venus: 1.5, Mars: 1.5, Jupiter: 1, Saturn: 1 };
  for (const [k, w] of Object.entries(weights)) {
    const b = byKey[k];
    if (b) {
      elements[b.element] += w;
      modalities[b.modality] += w;
    }
  }
  if (angles) {
    elements[angles.ascendant.element] += 2;
    modalities[angles.ascendant.modality] += 2;
    elements[angles.midheaven.element] += 1;
    modalities[angles.midheaven.modality] += 1;
  }

  const dominantElement = Object.entries(elements).sort((a, b) => b[1] - a[1])[0][0];
  const deficientElement = Object.entries(elements).sort((a, b) => a[1] - b[1])[0][0];
  const dominantModality = Object.entries(modalities).sort((a, b) => b[1] - a[1])[0][0];

  // Aspects: include Ascendant & Midheaven if exact birth time + city exist
  const aspectBodies = angles
    ? [
        ...bodies.filter((b) => b.key !== "SouthNode"),
        { ...angles.ascendant, orbWeight: 0.9, speedPerDay: 360 },
        { ...angles.midheaven, orbWeight: 0.85, speedPerDay: 360 },
      ]
    : bodies.filter((b) => b.key !== "SouthNode");

  const aspects = findAspectsBetween(aspectBodies, aspectBodies, { sameChart: true });

  // Sun sign planetary rulers (bridges directly into Card Blueprints Planetary Ruling Card!)
  const sunSignObj = ZODIAC_SIGNS[byKey.Sun.signIndex];

  return {
    birthdate,
    birthTime: hasBirthTime ? effectiveTime : null,
    hasBirthTime,
    hasAngles,
    houseSystem,
    location: loc,
    timezone: tzLabel,
    utcIso: utcDate.toISOString(),
    offsetMinutes,
    sect,
    moonPhase: moonPhaseSummary(utcDate),
    moonSpan,
    bodies,
    byKey,
    angles,
    houses: angles
      ? houseSystem === "placidus"
        ? angles.placidusHouses
        : angles.wholeSignHouses
      : null,
    partOfFortune,
    chartRuler,
    sunRulers: {
      sign: sunSignObj.name,
      traditional: sunSignObj.ruler,
      modern: sunSignObj.modernRuler,
    },
    balance: {
      elements,
      modalities,
      dominantElement,
      deficientElement,
      dominantModality,
    },
    aspects,
    retrogradeNatal: bodies.filter((b) => b.retrograde).map((b) => b.name),
  };
}

export function computeTransits(natalChart, targetDateIso) {
  // Compute noon local time in natal/reference timezone for targetDate
  const tz = natalChart.location?.tz || "America/Denver";
  const { utcDate } = localCivilToUtc(targetDateIso, "12:00", tz);
  const skyBodies = PLANET_META.filter((m) => m.key !== "SouthNode").map((m) => computeBodyState(m, utcDate));

  if (natalChart.angles) {
    for (const sb of skyBodies) {
      sb.wholeSignHouse = ((sb.signIndex - natalChart.angles.ascendant.signIndex + 12) % 12) + 1;
      sb.placidusHouse = houseInCusps(sb.longitude, natalChart.angles.placidusHouses);
      sb.natalHouse = natalChart.houseSystem === "placidus" ? sb.placidusHouse : sb.wholeSignHouse;
    }
  }

  const skyByKey = Object.fromEntries(skyBodies.map((b) => [b.key, b]));
  const natalTargets = natalChart.angles
    ? [
        ...natalChart.bodies.filter((b) => b.key !== "SouthNode"),
        { ...natalChart.angles.ascendant, orbWeight: 0.85, speedPerDay: 0 },
        { ...natalChart.angles.midheaven, orbWeight: 0.8, speedPerDay: 0 },
      ]
    : natalChart.bodies.filter((b) => b.key !== "SouthNode");

  // Tight transit orbs (max ~3 deg scaled) so every reported transit is genuinely felt today/this week.
  const rawHits = findAspectsBetween(skyBodies, natalTargets, { sameChart: false, orbScale: 0.42 });
  const hits = rawHits.map((h) => ({
    ...h,
    transitBody: h.body1,
    transitKey: h.key1,
    transitSign: h.sign1,
    natalBody: h.body2,
    natalKey: h.key2,
    natalSign: h.sign2,
    label: `Transit ${h.body1} (${h.sign1}) ${h.verb} natal ${h.body2} (${h.sign2})`,
  }));

  return {
    targetDate: targetDateIso,
    utcIso: utcDate.toISOString(),
    moonPhase: moonPhaseSummary(utcDate),
    skyBodies,
    skyByKey,
    retrogradesNow: skyBodies.filter((b) => b.retrograde).map((b) => ({
      name: b.name,
      sign: b.sign,
      degreeFormatted: b.degreeFormatted,
      natalHouse: b.natalHouse || null,
    })),
    hits,
  };
}

export function compareAstrology(chartA, chartB) {
  const targetsA = chartA.angles
    ? [...chartA.bodies.filter((b) => b.key !== "SouthNode"), { ...chartA.angles.ascendant, orbWeight: 0.85, speedPerDay: 0 }]
    : chartA.bodies.filter((b) => b.key !== "SouthNode");
  const targetsB = chartB.angles
    ? [...chartB.bodies.filter((b) => b.key !== "SouthNode"), { ...chartB.angles.ascendant, orbWeight: 0.85, speedPerDay: 0 }]
    : chartB.bodies.filter((b) => b.key !== "SouthNode");

  const crossAspects = findAspectsBetween(targetsA, targetsB, { sameChart: false, orbScale: 0.65 }).slice(0, 14);
  const sunA = chartA.byKey.Sun;
  const sunB = chartB.byKey.Sun;
  const moonA = chartA.byKey.Moon;
  const moonB = chartB.byKey.Moon;

  return {
    sunElementPair: `${sunA.sign} (${sunA.element}) & ${sunB.sign} (${sunB.element})`,
    moonElementPair: `${moonA.sign} (${moonA.element}) & ${moonB.sign} (${moonB.element})`,
    crossAspects,
  };
}
