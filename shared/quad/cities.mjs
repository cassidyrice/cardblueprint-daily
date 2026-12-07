// Instant offline gazetteer + exact IANA timezone conversion using Intl.DateTimeFormat.

export const CITIES = [
  { name: "Kalispell, MT", lat: 48.1920, lon: -114.3168, tz: "America/Denver" },
  { name: "Whitefish, MT", lat: 48.4107, lon: -114.3353, tz: "America/Denver" },
  { name: "Columbia Falls, MT", lat: 48.3725, lon: -114.1815, tz: "America/Denver" },
  { name: "Polson, MT", lat: 47.6936, lon: -114.1632, tz: "America/Denver" },
  { name: "Missoula, MT", lat: 46.8721, lon: -113.9940, tz: "America/Denver" },
  { name: "Bozeman, MT", lat: 45.6770, lon: -111.0429, tz: "America/Denver" },
  { name: "Billings, MT", lat: 45.7833, lon: -108.5007, tz: "America/Denver" },
  { name: "Helena, MT", lat: 46.5891, lon: -112.0391, tz: "America/Denver" },
  { name: "Great Falls, MT", lat: 47.5053, lon: -111.3008, tz: "America/Denver" },
  { name: "Butte, MT", lat: 46.0038, lon: -112.5348, tz: "America/Denver" },
  { name: "Coeur d'Alene, ID", lat: 47.6777, lon: -116.7805, tz: "America/Los_Angeles" },
  { name: "Boise, ID", lat: 43.6150, lon: -116.2023, tz: "America/Boise" },
  { name: "Spokane, WA", lat: 47.6588, lon: -117.4260, tz: "America/Los_Angeles" },
  { name: "Seattle, WA", lat: 47.6062, lon: -122.3321, tz: "America/Los_Angeles" },
  { name: "Portland, OR", lat: 45.5152, lon: -122.6784, tz: "America/Los_Angeles" },
  { name: "San Francisco, CA", lat: 37.7749, lon: -122.4194, tz: "America/Los_Angeles" },
  { name: "Los Angeles, CA", lat: 34.0522, lon: -118.2437, tz: "America/Los_Angeles" },
  { name: "San Diego, CA", lat: 32.7157, lon: -117.1611, tz: "America/Los_Angeles" },
  { name: "Sacramento, CA", lat: 38.5816, lon: -121.4944, tz: "America/Los_Angeles" },
  { name: "Las Vegas, NV", lat: 36.1699, lon: -115.1398, tz: "America/Los_Angeles" },
  { name: "Reno, NV", lat: 39.5296, lon: -119.8138, tz: "America/Los_Angeles" },
  { name: "Phoenix, AZ", lat: 33.4484, lon: -112.0740, tz: "America/Phoenix" },
  { name: "Tucson, AZ", lat: 32.2226, lon: -110.9747, tz: "America/Phoenix" },
  { name: "Salt Lake City, UT", lat: 40.7608, lon: -111.8910, tz: "America/Denver" },
  { name: "Denver, CO", lat: 39.7392, lon: -104.9903, tz: "America/Denver" },
  { name: "Boulder, CO", lat: 40.0150, lon: -105.2705, tz: "America/Denver" },
  { name: "Albuquerque, NM", lat: 35.0844, lon: -106.6504, tz: "America/Denver" },
  { name: "Cheyenne, WY", lat: 41.1400, lon: -104.8202, tz: "America/Denver" },
  { name: "Jackson, WY", lat: 43.4799, lon: -110.7624, tz: "America/Denver" },
  { name: "Fargo, ND", lat: 46.8772, lon: -96.7898, tz: "America/Chicago" },
  { name: "Sioux Falls, SD", lat: 43.5446, lon: -96.7311, tz: "America/Chicago" },
  { name: "Omaha, NE", lat: 41.2565, lon: -95.9345, tz: "America/Chicago" },
  { name: "Kansas City, MO", lat: 39.0997, lon: -94.5786, tz: "America/Chicago" },
  { name: "St. Louis, MO", lat: 38.6270, lon: -90.1994, tz: "America/Chicago" },
  { name: "Minneapolis, MN", lat: 44.9778, lon: -93.2650, tz: "America/Chicago" },
  { name: "Milwaukee, WI", lat: 43.0389, lon: -87.9065, tz: "America/Chicago" },
  { name: "Chicago, IL", lat: 41.8781, lon: -87.6298, tz: "America/Chicago" },
  { name: "Dallas, TX", lat: 32.7767, lon: -96.7970, tz: "America/Chicago" },
  { name: "Austin, TX", lat: 30.2672, lon: -97.7431, tz: "America/Chicago" },
  { name: "Houston, TX", lat: 29.7604, lon: -95.3698, tz: "America/Chicago" },
  { name: "San Antonio, TX", lat: 29.4241, lon: -98.4936, tz: "America/Chicago" },
  { name: "Oklahoma City, OK", lat: 35.4676, lon: -97.5164, tz: "America/Chicago" },
  { name: "New Orleans, LA", lat: 29.9511, lon: -90.0715, tz: "America/Chicago" },
  { name: "Nashville, TN", lat: 36.1627, lon: -86.7816, tz: "America/Chicago" },
  { name: "Memphis, TN", lat: 35.1495, lon: -90.0490, tz: "America/Chicago" },
  { name: "Indianapolis, IN", lat: 39.7684, lon: -86.1581, tz: "America/Indiana/Indianapolis" },
  { name: "Detroit, MI", lat: 42.3314, lon: -83.0458, tz: "America/Detroit" },
  { name: "Columbus, OH", lat: 39.9612, lon: -82.9988, tz: "America/New_York" },
  { name: "Cleveland, OH", lat: 41.4993, lon: -81.6944, tz: "America/New_York" },
  { name: "Cincinnati, OH", lat: 39.1031, lon: -84.5120, tz: "America/New_York" },
  { name: "Pittsburgh, PA", lat: 40.4406, lon: -79.9959, tz: "America/New_York" },
  { name: "Philadelphia, PA", lat: 39.9526, lon: -75.1652, tz: "America/New_York" },
  { name: "New York, NY", lat: 40.7128, lon: -74.0060, tz: "America/New_York" },
  { name: "Brooklyn, NY", lat: 40.6782, lon: -73.9442, tz: "America/New_York" },
  { name: "Buffalo, NY", lat: 42.8864, lon: -78.8784, tz: "America/New_York" },
  { name: "Boston, MA", lat: 42.3601, lon: -71.0589, tz: "America/New_York" },
  { name: "Providence, RI", lat: 41.8240, lon: -71.4128, tz: "America/New_York" },
  { name: "Hartford, CT", lat: 41.7658, lon: -72.6734, tz: "America/New_York" },
  { name: "Portland, ME", lat: 43.6591, lon: -70.2568, tz: "America/New_York" },
  { name: "Burlington, VT", lat: 44.4759, lon: -73.2121, tz: "America/New_York" },
  { name: "Washington, DC", lat: 38.9072, lon: -77.0369, tz: "America/New_York" },
  { name: "Baltimore, MD", lat: 39.2904, lon: -76.6122, tz: "America/New_York" },
  { name: "Richmond, VA", lat: 37.5407, lon: -77.4360, tz: "America/New_York" },
  { name: "Charlotte, NC", lat: 35.2271, lon: -80.8431, tz: "America/New_York" },
  { name: "Raleigh, NC", lat: 35.7796, lon: -78.6382, tz: "America/New_York" },
  { name: "Charleston, SC", lat: 32.7765, lon: -79.9311, tz: "America/New_York" },
  { name: "Atlanta, GA", lat: 33.7490, lon: -84.3880, tz: "America/New_York" },
  { name: "Miami, FL", lat: 25.7617, lon: -80.1918, tz: "America/New_York" },
  { name: "Orlando, FL", lat: 28.5383, lon: -81.3792, tz: "America/New_York" },
  { name: "Tampa, FL", lat: 27.9506, lon: -82.4572, tz: "America/New_York" },
  { name: "Anchorage, AK", lat: 61.2181, lon: -149.9003, tz: "America/Anchorage" },
  { name: "Honolulu, HI", lat: 21.3069, lon: -157.8583, tz: "Pacific/Honolulu" },
  { name: "Calgary, AB", lat: 51.0447, lon: -114.0719, tz: "America/Edmonton" },
  { name: "Edmonton, AB", lat: 53.5461, lon: -113.4938, tz: "America/Edmonton" },
  { name: "Vancouver, BC", lat: 49.2827, lon: -123.1207, tz: "America/Vancouver" },
  { name: "Toronto, ON", lat: 43.6532, lon: -79.3832, tz: "America/Toronto" },
  { name: "Montreal, QC", lat: 45.5017, lon: -73.5673, tz: "America/Toronto" },
  { name: "Mexico City, Mexico", lat: 19.4326, lon: -99.1332, tz: "America/Mexico_City" },
  { name: "London, UK", lat: 51.5074, lon: -0.1278, tz: "Europe/London" },
  { name: "Dublin, Ireland", lat: 53.3498, lon: -6.2603, tz: "Europe/Dublin" },
  { name: "Paris, France", lat: 48.8566, lon: 2.3522, tz: "Europe/Paris" },
  { name: "Berlin, Germany", lat: 52.5200, lon: 13.4050, tz: "Europe/Berlin" },
  { name: "Madrid, Spain", lat: 40.4168, lon: -3.7038, tz: "Europe/Madrid" },
  { name: "Rome, Italy", lat: 41.9028, lon: 12.4964, tz: "Europe/Rome" },
  { name: "Amsterdam, Netherlands", lat: 52.3676, lon: 4.9041, tz: "Europe/Amsterdam" },
  { name: "Zurich, Switzerland", lat: 47.3769, lon: 8.5417, tz: "Europe/Zurich" },
  { name: "Stockholm, Sweden", lat: 59.3293, lon: 18.0686, tz: "Europe/Stockholm" },
  { name: "Athens, Greece", lat: 37.9838, lon: 23.7275, tz: "Europe/Athens" },
  { name: "Tokyo, Japan", lat: 35.6762, lon: 139.6503, tz: "Asia/Tokyo" },
  { name: "Seoul, South Korea", lat: 37.5665, lon: 126.9780, tz: "Asia/Seoul" },
  { name: "Singapore", lat: 1.3521, lon: 103.8198, tz: "Asia/Singapore" },
  { name: "Mumbai, India", lat: 19.0760, lon: 72.8777, tz: "Asia/Kolkata" },
  { name: "Delhi, India", lat: 28.6139, lon: 77.2090, tz: "Asia/Kolkata" },
  { name: "Dubai, UAE", lat: 25.2048, lon: 55.2708, tz: "Asia/Dubai" },
  { name: "Sydney, Australia", lat: -33.8688, lon: 151.2093, tz: "Australia/Sydney" },
  { name: "Melbourne, Australia", lat: -37.8136, lon: 144.9631, tz: "Australia/Melbourne" },
  { name: "Auckland, New Zealand", lat: -36.8509, lon: 174.7645, tz: "Pacific/Auckland" },
  { name: "Sao Paulo, Brazil", lat: -23.5505, lon: -46.6333, tz: "America/Sao_Paulo" },
  { name: "Buenos Aires, Argentina", lat: -34.6037, lon: -58.3816, tz: "America/Argentina/Buenos_Aires" },
];

export function findCity(query) {
  if (!query) return null;
  const q = String(query).trim().toLowerCase();
  if (!q) return null;
  const exact = CITIES.find((c) => c.name.toLowerCase() === q);
  if (exact) return exact;
  const prefix = CITIES.find((c) => c.name.toLowerCase().startsWith(q));
  if (prefix) return prefix;
  return CITIES.find((c) => c.name.toLowerCase().includes(q)) || null;
}

export function searchCities(query, limit = 10) {
  const q = String(query || "").trim().toLowerCase();
  if (!q) return CITIES.slice(0, limit);
  const starts = [];
  const contains = [];
  for (const city of CITIES) {
    const low = city.name.toLowerCase();
    if (low.startsWith(q)) starts.push(city);
    else if (low.includes(q)) contains.push(city);
  }
  return starts.concat(contains).slice(0, limit);
}

/**
 * Converts a local civil wall-clock date ("YYYY-MM-DD") and time ("HH:MM")
 * in a given IANA timezone (e.g. "America/Denver") into an exact UTC Date,
 * honoring historical DST rules via Intl.DateTimeFormat.
 */
export function localCivilToUtc(dateIso, timeHHMM = "12:00", timeZone = "UTC") {
  const [year, month, day] = String(dateIso).split("-").map(Number);
  const [hour, minute] = String(timeHHMM || "12:00").split(":").map(Number);

  const targetUtcAsIfZero = Date.UTC(year, month - 1, day, hour || 0, minute || 0, 0, 0);
  if (!timeZone || timeZone === "UTC") {
    return { utcDate: new Date(targetUtcAsIfZero), offsetMinutes: 0, tzLabel: "UTC" };
  }

  let fmt;
  try {
    fmt = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
  } catch {
    return { utcDate: new Date(targetUtcAsIfZero), offsetMinutes: 0, tzLabel: "UTC" };
  }

  function wallClockAt(ms) {
    const parts = fmt.formatToParts(new Date(ms));
    const map = {};
    for (const p of parts) {
      if (p.type !== "literal") map[p.type] = Number(p.value);
    }
    return Date.UTC(map.year, map.month - 1, map.day, map.hour, map.minute, map.second || 0);
  }

  // Two-pass Newton step resolves DST transitions cleanly to the minute.
  let guess = targetUtcAsIfZero;
  for (let i = 0; i < 3; i++) {
    const observed = wallClockAt(guess);
    const diff = targetUtcAsIfZero - observed;
    if (diff === 0) break;
    guess += diff;
  }

  const finalObserved = wallClockAt(guess);
  const offsetMinutes = Math.round((finalObserved - guess) / 60000);
  const sign = offsetMinutes >= 0 ? "+" : "-";
  const abs = Math.abs(offsetMinutes);
  const hh = String(Math.floor(abs / 60)).padStart(2, "0");
  const mm = String(abs % 60).padStart(2, "0");

  return {
    utcDate: new Date(guess),
    offsetMinutes,
    tzLabel: `${timeZone} (UTC${sign}${hh}:${mm})`,
  };
}
