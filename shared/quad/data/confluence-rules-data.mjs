export default {
  "schema_version": "1.0.0",
  "layer": "confluence_rules",
  "hierarchy": {
    "description": "Non-overlapping 4-system division of labor with Cardology as the master spine.",
    "weights": {
      "cardology": 0.45,
      "earth_branches": 0.20,
      "astrology": 0.20,
      "numerology": 0.15
    },
    "roles": {
      "cardology": "Master spine: Birth Card, Planetary Ruling Card, 7x52-day chapters, Long Range/Pluto/Result, weekly and daily cards.",
      "earth_branches": "Macro terrain: 12-year Lunar weather (Secret Friend, Trine Ally, Own-Sign, Opposition Friction, Cross-Current) and relational trines.",
      "astrology": "Exact triggers: NASA tropical ephemeris Sun-ruler bridge, Moon phase, retrogrades, live aspects, and houses when timed.",
      "numerology": "Tactical cadence: Dual-method Life Path parity, birthday-anchored Personal Year, Universal/Personal Day tempo, and compound day flags."
    }
  },
  "card_period_bias": {
    "Mercury": { "focus": "speed, outreach, learning, quick tests", "intents": ["publish", "strategy", "travel"] },
    "Venus": { "focus": "relationships, taste, goodwill, comfort", "intents": ["relationships", "publish", "property"] },
    "Mars": { "focus": "friction, bold moves, physical drive, boundaries", "intents": ["money", "legal", "cleanup"] },
    "Jupiter": { "focus": "expansion, pricing, revenue, scale", "intents": ["money", "publish", "property"] },
    "Saturn": { "focus": "audits, endurance, limits, fixing leaks", "intents": ["legal", "cleanup", "strategy"] },
    "Uranus": { "focus": "sudden turns, unconventional bets, tech, liberation", "intents": ["publish", "travel", "strategy"] },
    "Neptune": { "focus": "vision, rest, distance, long-range dreaming", "intents": ["strategy", "travel", "cleanup"] }
  },
  "intents": {
    "general": {
      "label": "General daily timing",
      "favored_periods": ["Jupiter", "Venus", "Mercury"],
      "caution_periods": ["Saturn"],
      "favored_suits": ["♦", "♣", "♥"],
      "favored_numbers": [1, 3, 5, 8, 11, 22],
      "favored_cal_days": [1, 3, 5, 8, 10, 17, 22, 26, 28],
      "friction_cal_days": [4, 13, 31],
      "friction_univ_days": [4],
      "favored_astro_planets": ["Jupiter", "Sun", "Venus"],
      "caution_retrogrades": ["Mercury"]
    },
    "money": {
      "label": "Money, pricing, and offers",
      "favored_periods": ["Jupiter", "Mars", "Venus"],
      "caution_periods": ["Neptune", "Saturn"],
      "favored_suits": ["♦", "♠"],
      "favored_numbers": [8, 1, 22],
      "favored_cal_days": [8, 17, 22, 26, 28, 1, 10],
      "friction_cal_days": [4, 13, 31, 9, 18, 27],
      "friction_univ_days": [4, 9],
      "favored_astro_planets": ["Jupiter", "Venus", "Sun"],
      "caution_retrogrades": ["Mercury", "Venus"]
    },
    "publish": {
      "label": "Content, media, and launching",
      "favored_periods": ["Mercury", "Jupiter", "Uranus", "Venus"],
      "caution_periods": ["Saturn"],
      "favored_suits": ["♣", "♦", "♥"],
      "favored_numbers": [3, 5, 11, 8, 1],
      "favored_cal_days": [3, 5, 11, 12, 14, 21, 23, 28, 29, 30],
      "friction_cal_days": [4, 13, 31],
      "friction_univ_days": [4, 7],
      "favored_astro_planets": ["Mercury", "Jupiter", "Sun", "Uranus"],
      "caution_retrogrades": ["Mercury"]
    },
    "relationships": {
      "label": "People, hiring, and conversations",
      "favored_periods": ["Venus", "Jupiter", "Mercury"],
      "caution_periods": ["Mars", "Saturn"],
      "favored_suits": ["♥", "♣"],
      "favored_numbers": [2, 6, 3, 11],
      "favored_cal_days": [2, 6, 12, 15, 21, 24, 30],
      "friction_cal_days": [4, 13, 31, 9, 18, 27],
      "friction_univ_days": [4, 9],
      "favored_astro_planets": ["Venus", "Moon", "Jupiter"],
      "caution_retrogrades": ["Venus", "Mercury"]
    },
    "travel": {
      "label": "Travel, trips, and logistics",
      "favored_periods": ["Mercury", "Uranus", "Jupiter", "Neptune"],
      "caution_periods": ["Saturn", "Mars"],
      "favored_suits": ["♣", "♥"],
      "favored_numbers": [5, 3, 1],
      "favored_cal_days": [5, 14, 23, 3, 12, 21, 30],
      "friction_cal_days": [11, 29, 4, 13, 31],
      "friction_univ_days": [11, 4],
      "favored_astro_planets": ["Jupiter", "Mercury", "Sun"],
      "caution_retrogrades": ["Mercury", "Mars"]
    },
    "legal": {
      "label": "Contracts, compliance, and audits",
      "favored_periods": ["Saturn", "Jupiter", "Mercury"],
      "caution_periods": ["Neptune", "Mars"],
      "favored_suits": ["♠", "♣", "♦"],
      "favored_numbers": [4, 8, 2, 22],
      "favored_cal_days": [2, 8, 17, 22, 26, 28],
      "friction_cal_days": [13, 31, 9],
      "friction_univ_days": [9],
      "favored_astro_planets": ["Saturn", "Jupiter", "Mercury"],
      "caution_retrogrades": ["Mercury"]
    },
    "property": {
      "label": "Property, leases, and space changes",
      "favored_periods": ["Venus", "Jupiter", "Saturn"],
      "caution_periods": ["Uranus", "Mars"],
      "favored_suits": ["♦", "♠", "♥"],
      "favored_numbers": [6, 8, 22, 2],
      "favored_cal_days": [6, 8, 15, 17, 22, 24, 26, 28],
      "friction_cal_days": [4, 13, 31, 5],
      "friction_univ_days": [4, 5],
      "favored_astro_planets": ["Venus", "Jupiter", "Saturn"],
      "caution_retrogrades": ["Mercury", "Venus"]
    },
    "cleanup": {
      "label": "Cutting dead weight and closing loops",
      "favored_periods": ["Saturn", "Mars", "Neptune"],
      "caution_periods": [],
      "favored_suits": ["♠", "♣"],
      "favored_numbers": [9, 4, 7],
      "favored_cal_days": [9, 18, 27, 4, 13, 31],
      "friction_cal_days": [],
      "friction_univ_days": [],
      "favored_astro_planets": ["Saturn", "Pluto", "Mars"],
      "caution_retrogrades": []
    },
    "strategy": {
      "label": "Deep work, research, and architecture",
      "favored_periods": ["Saturn", "Mercury", "Neptune", "Uranus"],
      "caution_periods": [],
      "favored_suits": ["♣", "♠"],
      "favored_numbers": [7, 4, 22, 11],
      "favored_cal_days": [7, 16, 22, 25, 4],
      "friction_cal_days": [],
      "friction_univ_days": [],
      "favored_astro_planets": ["Mercury", "Saturn", "Uranus"],
      "caution_retrogrades": []
    }
  },
  "verdict_bands": [
    {
      "id": "green_lock",
      "min_score": 68,
      "label": "Green Lock",
      "grounded_frame": "Multiple systems line up behind this move. Act cleanly while the window is open.",
      "anxiety_frame": "rare alignment. stop rehearsing and press send."
    },
    {
      "id": "lean_in",
      "min_score": 54,
      "label": "Lean In",
      "grounded_frame": "Tailwind outweighs drag. Push the core move and keep one eye on the small friction note.",
      "anxiety_frame": "usable window. do the thing before you talk yourself out of it."
    },
    {
      "id": "mixed_tension",
      "min_score": 40,
      "label": "Mixed Tension",
      "grounded_frame": "Systems pull in different directions. Build privately, verify details, and keep commitments reversible.",
      "anxiety_frame": "mixed signals. build in private and keep your receipts."
    },
    {
      "id": "hold_audit",
      "min_score": 0,
      "label": "Hold and Audit",
      "grounded_frame": "Drag stacks up across timing layers. Use today to review terms, rest, or cut weak drafts rather than forcing a launch.",
      "anxiety_frame": "high drag today. fix the foundation instead of forcing a yes."
    }
  ]
};
