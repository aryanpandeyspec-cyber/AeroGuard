import type { AqiStandard, DerivedAqi, PollutantConcentrations } from "@/types/domain";

/**
 * Determine default authoritative regional AQI standard for a country code.
 * Never silently mixes standards; callers always see the standard label.
 */
export function defaultAqiStandardForCountry(countryCode: string): AqiStandard {
  const code = countryCode.trim().toUpperCase();
  if (code === "IN") return "INDIA_CPCB";
  if (
    [
      "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR",
      "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK",
      "SI", "ES", "SE", "GB", "UK", "NO", "CH",
    ].includes(code)
  ) {
    return "EU_EAQI";
  }
  return "US_EPA";
}

export function getStandardLabel(standard: AqiStandard): string {
  switch (standard) {
    case "INDIA_CPCB":
      return "India CPCB National AQI (0–500)";
    case "EU_EAQI":
      return "European Air Quality Index (1–6)";
    case "US_EPA":
    default:
      return "US EPA AQI (0–500)";
  }
}

interface Breakpoint {
  cLow: number;
  cHigh: number;
  iLow: number;
  iHigh: number;
}

function linearInterpolate(conc: number, bps: Breakpoint[]): number | null {
  if (!Number.isFinite(conc) || conc < 0) return null;
  for (let i = 0; i < bps.length; i++) {
    const bp = bps[i];
    if (conc >= bp.cLow && conc <= bp.cHigh) {
      return Math.round(((bp.iHigh - bp.iLow) / (bp.cHigh - bp.cLow)) * (conc - bp.cLow) + bp.iLow);
    }
    const next = bps[i + 1];
    if (next && conc > bp.cHigh && conc < next.cLow) {
      // Snap decimal values in breakpoint rounding gaps (e.g. 9.05 or 30.005) cleanly
      return next.iLow;
    }
  }
  const top = bps[bps.length - 1];
  if (conc > top.cHigh) return top.iHigh;
  return null;
}

// US EPA 2024 updated PM2.5 breakpoints (µg/m³) & PM10 breakpoints (µg/m³)
const US_PM25_BP: Breakpoint[] = [
  { cLow: 0, cHigh: 9.0, iLow: 0, iHigh: 50 },
  { cLow: 9.1, cHigh: 35.4, iLow: 51, iHigh: 100 },
  { cLow: 35.5, cHigh: 55.4, iLow: 101, iHigh: 150 },
  { cLow: 55.5, cHigh: 125.4, iLow: 151, iHigh: 200 },
  { cLow: 125.5, cHigh: 225.4, iLow: 201, iHigh: 300 },
  { cLow: 225.5, cHigh: 500.4, iLow: 301, iHigh: 500 },
];

const US_PM10_BP: Breakpoint[] = [
  { cLow: 0, cHigh: 54, iLow: 0, iHigh: 50 },
  { cLow: 55, cHigh: 154, iLow: 51, iHigh: 100 },
  { cLow: 155, cHigh: 254, iLow: 101, iHigh: 150 },
  { cLow: 255, cHigh: 354, iLow: 151, iHigh: 200 },
  { cLow: 355, cHigh: 424, iLow: 201, iHigh: 300 },
  { cLow: 425, cHigh: 604, iLow: 301, iHigh: 500 },
];

// India CPCB NAQI breakpoints (µg/m³)
const INDIA_PM25_BP: Breakpoint[] = [
  { cLow: 0, cHigh: 30, iLow: 0, iHigh: 50 },
  { cLow: 30.01, cHigh: 60, iLow: 51, iHigh: 100 },
  { cLow: 60.01, cHigh: 90, iLow: 101, iHigh: 200 },
  { cLow: 90.01, cHigh: 120, iLow: 201, iHigh: 300 },
  { cLow: 120.01, cHigh: 250, iLow: 301, iHigh: 400 },
  { cLow: 250.01, cHigh: 500, iLow: 401, iHigh: 500 },
];

const INDIA_PM10_BP: Breakpoint[] = [
  { cLow: 0, cHigh: 50, iLow: 0, iHigh: 50 },
  { cLow: 50.01, cHigh: 100, iLow: 51, iHigh: 100 },
  { cLow: 100.01, cHigh: 250, iLow: 101, iHigh: 200 },
  { cLow: 250.01, cHigh: 350, iLow: 201, iHigh: 300 },
  { cLow: 350.01, cHigh: 430, iLow: 301, iHigh: 400 },
  { cLow: 430.01, cHigh: 700, iLow: 401, iHigh: 500 },
];

const INDIA_NO2_BP: Breakpoint[] = [
  { cLow: 0, cHigh: 40, iLow: 0, iHigh: 50 },
  { cLow: 40.01, cHigh: 80, iLow: 51, iHigh: 100 },
  { cLow: 80.01, cHigh: 180, iLow: 101, iHigh: 200 },
  { cLow: 180.01, cHigh: 280, iLow: 201, iHigh: 300 },
  { cLow: 280.01, cHigh: 400, iLow: 301, iHigh: 400 },
  { cLow: 400.01, cHigh: 800, iLow: 401, iHigh: 500 },
];

const INDIA_O3_BP: Breakpoint[] = [
  { cLow: 0, cHigh: 50, iLow: 0, iHigh: 50 },
  { cLow: 50.01, cHigh: 100, iLow: 51, iHigh: 100 },
  { cLow: 100.01, cHigh: 168, iLow: 101, iHigh: 200 },
  { cLow: 168.01, cHigh: 208, iLow: 201, iHigh: 300 },
  { cLow: 208.01, cHigh: 748, iLow: 301, iHigh: 400 },
  { cLow: 748.01, cHigh: 1000, iLow: 401, iHigh: 500 },
];

/**
 * Evaluate WHO 2021 24-hour / 8-hour air quality guideline exceedances.
 * Kept strictly separate from regional AQI calculations.
 */
export function evaluateWhoGuidelines(p: PollutantConcentrations): string[] {
  const notes: string[] = [];
  if (p.pm25 !== null && p.pm25 > 15) {
    const ratio = (p.pm25 / 15).toFixed(1);
    notes.push(`PM2.5 (${p.pm25.toFixed(1)} µg/m³) is ${ratio}x the WHO 24-hour guideline (15 µg/m³).`);
  }
  if (p.pm10 !== null && p.pm10 > 45) {
    const ratio = (p.pm10 / 45).toFixed(1);
    notes.push(`PM10 (${p.pm10.toFixed(1)} µg/m³) is ${ratio}x the WHO 24-hour guideline (45 µg/m³).`);
  }
  if (p.no2 !== null && p.no2 > 25) {
    notes.push(`NO2 (${p.no2.toFixed(1)} µg/m³) exceeds the WHO 24-hour guideline (25 µg/m³).`);
  }
  if (p.o3 !== null && p.o3 > 100) {
    notes.push(`Ozone (${p.o3.toFixed(1)} µg/m³) exceeds the WHO 8-hour guideline (100 µg/m³).`);
  }
  return notes;
}

function classifyUsEpa(aqi: number): { category: string; severityLevel: DerivedAqi["severityLevel"] } {
  if (aqi <= 50) return { category: "Good", severityLevel: "good" };
  if (aqi <= 100) return { category: "Moderate", severityLevel: "moderate" };
  if (aqi <= 150) return { category: "Unhealthy for Sensitive Groups", severityLevel: "sensitive" };
  if (aqi <= 200) return { category: "Unhealthy", severityLevel: "unhealthy" };
  if (aqi <= 300) return { category: "Very Unhealthy", severityLevel: "very_unhealthy" };
  return { category: "Hazardous", severityLevel: "severe" };
}

function classifyIndiaCpcb(aqi: number): { category: string; severityLevel: DerivedAqi["severityLevel"] } {
  if (aqi <= 50) return { category: "Good", severityLevel: "good" };
  if (aqi <= 100) return { category: "Satisfactory", severityLevel: "moderate" };
  if (aqi <= 200) return { category: "Moderately Polluted", severityLevel: "sensitive" };
  if (aqi <= 300) return { category: "Poor", severityLevel: "unhealthy" };
  if (aqi <= 400) return { category: "Very Poor", severityLevel: "very_unhealthy" };
  return { category: "Severe", severityLevel: "severe" };
}

function computeEuEaqi(p: PollutantConcentrations): {
  value: number | null;
  category: string;
  severityLevel: DerivedAqi["severityLevel"];
  dominant: keyof PollutantConcentrations | null;
} {
  const bands: { key: keyof PollutantConcentrations; val: number | null; limits: number[] }[] = [
    { key: "pm25", val: p.pm25, limits: [10, 20, 25, 50, 75] },
    { key: "pm10", val: p.pm10, limits: [20, 40, 50, 100, 150] },
    { key: "no2", val: p.no2, limits: [40, 90, 120, 230, 340] },
    { key: "o3", val: p.o3, limits: [50, 100, 130, 240, 380] },
    { key: "so2", val: p.so2, limits: [100, 200, 350, 500, 750] },
  ];

  let worstBand = 0;
  let dominant: keyof PollutantConcentrations | null = null;
  for (const item of bands) {
    if (item.val === null || !Number.isFinite(item.val)) continue;
    let level = 1;
    for (const lim of item.limits) {
      if (item.val > lim) level += 1;
    }
    if (level > worstBand) {
      worstBand = level;
      dominant = item.key;
    }
  }

  if (worstBand === 0) {
    return { value: null, category: "Unavailable", severityLevel: "unavailable", dominant: null };
  }
  const map: Record<number, { category: string; severityLevel: DerivedAqi["severityLevel"] }> = {
    1: { category: "Good", severityLevel: "good" },
    2: { category: "Fair", severityLevel: "moderate" },
    3: { category: "Moderate", severityLevel: "sensitive" },
    4: { category: "Poor", severityLevel: "unhealthy" },
    5: { category: "Very Poor", severityLevel: "very_unhealthy" },
    6: { category: "Extremely Poor", severityLevel: "severe" },
  };
  return { value: worstBand, ...map[worstBand], dominant };
}

/**
 * Compute regional AQI strictly according to the selected jurisdiction standard.
 * Never converts between standards using magic multipliers.
 */
export function computeRegionalAqi(
  pollutants: PollutantConcentrations,
  standard: AqiStandard
): DerivedAqi {
  const whoExceedanceNotes = evaluateWhoGuidelines(pollutants);
  const standardLabel = getStandardLabel(standard);

  if (standard === "EU_EAQI") {
    const res = computeEuEaqi(pollutants);
    return {
      value: res.value,
      scaleMax: 6,
      standard,
      standardLabel,
      category: res.category,
      severityLevel: res.severityLevel,
      dominantPollutant: res.dominant,
      whoExceedanceNotes,
    };
  }

  const subIndices: Partial<Record<keyof PollutantConcentrations, number>> = {};

  if (standard === "INDIA_CPCB") {
    if (pollutants.pm25 !== null) {
      const idx = linearInterpolate(pollutants.pm25, INDIA_PM25_BP);
      if (idx !== null) subIndices.pm25 = idx;
    }
    if (pollutants.pm10 !== null) {
      const idx = linearInterpolate(pollutants.pm10, INDIA_PM10_BP);
      if (idx !== null) subIndices.pm10 = idx;
    }
    if (pollutants.no2 !== null) {
      const idx = linearInterpolate(pollutants.no2, INDIA_NO2_BP);
      if (idx !== null) subIndices.no2 = idx;
    }
    if (pollutants.o3 !== null) {
      const idx = linearInterpolate(pollutants.o3, INDIA_O3_BP);
      if (idx !== null) subIndices.o3 = idx;
    }
  } else {
    // US_EPA
    if (pollutants.pm25 !== null) {
      const idx = linearInterpolate(Math.round(pollutants.pm25 * 10) / 10, US_PM25_BP);
      if (idx !== null) subIndices.pm25 = idx;
    }
    if (pollutants.pm10 !== null) {
      const idx = linearInterpolate(Math.round(pollutants.pm10), US_PM10_BP);
      if (idx !== null) subIndices.pm10 = idx;
    }
    // Simplified sub-index check for O3/NO2 when only hourly µg/m³ available (approx 1 ppb O3 ≈ 2 µg/m³)
    if (pollutants.o3 !== null) {
      const o3Ppb = pollutants.o3 / 2.0;
      const idx = linearInterpolate(o3Ppb, [
        { cLow: 0, cHigh: 54, iLow: 0, iHigh: 50 },
        { cLow: 55, cHigh: 70, iLow: 51, iHigh: 100 },
        { cLow: 71, cHigh: 85, iLow: 101, iHigh: 150 },
        { cLow: 86, cHigh: 105, iLow: 151, iHigh: 200 },
        { cLow: 106, cHigh: 200, iLow: 201, iHigh: 300 },
      ]);
      if (idx !== null) subIndices.o3 = idx;
    }
    if (pollutants.no2 !== null) {
      const no2Ppb = pollutants.no2 / 1.88;
      const idx = linearInterpolate(no2Ppb, [
        { cLow: 0, cHigh: 53, iLow: 0, iHigh: 50 },
        { cLow: 54, cHigh: 100, iLow: 51, iHigh: 100 },
        { cLow: 101, cHigh: 360, iLow: 101, iHigh: 150 },
        { cLow: 361, cHigh: 649, iLow: 151, iHigh: 200 },
        { cLow: 650, cHigh: 1249, iLow: 201, iHigh: 300 },
      ]);
      if (idx !== null) subIndices.no2 = idx;
    }
  }

  let maxIdx: number | null = null;
  let dominant: keyof PollutantConcentrations | null = null;
  for (const [k, v] of Object.entries(subIndices) as [keyof PollutantConcentrations, number][]) {
    if (maxIdx === null || v > maxIdx) {
      maxIdx = v;
      dominant = k;
    }
  }

  if (maxIdx === null) {
    return {
      value: null,
      scaleMax: 500,
      standard,
      standardLabel,
      category: "Unavailable",
      severityLevel: "unavailable",
      dominantPollutant: null,
      whoExceedanceNotes,
    };
  }

  const cls = standard === "INDIA_CPCB" ? classifyIndiaCpcb(maxIdx) : classifyUsEpa(maxIdx);
  return {
    value: maxIdx,
    scaleMax: 500,
    standard,
    standardLabel,
    category: cls.category,
    severityLevel: cls.severityLevel,
    dominantPollutant: dominant,
    whoExceedanceNotes,
  };
}
