import type { ConfidenceLevel, ObservationType, PollutantConcentrations } from "@/types/domain";

export function haversineDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

/**
 * Normalize pollutant units to µg/m³ when providers return mg/m³ or ppm/ppb.
 */
export function normalizeToUgM3(parameter: string, value: number, unit: string): number | null {
  if (!Number.isFinite(value) || value < 0) return null;
  const u = unit.trim().toLowerCase();
  const p = parameter.trim().toLowerCase();

  if (u === "µg/m³" || u === "ug/m3" || u === "µg/m3" || u === "ug/m³") {
    return Math.round(value * 100) / 100;
  }
  if (u === "mg/m³" || u === "mg/m3") {
    return Math.round(value * 1000 * 100) / 100;
  }
  // Standard 25°C 1 atm gas conversions
  if (u === "ppm") {
    if (p === "co") return Math.round(value * 1145 * 100) / 100;
    if (p === "o3") return Math.round(value * 1960 * 100) / 100;
    if (p === "no2") return Math.round(value * 1880 * 100) / 100;
    if (p === "so2") return Math.round(value * 2620 * 100) / 100;
  }
  if (u === "ppb") {
    if (p === "o3") return Math.round(value * 1.96 * 100) / 100;
    if (p === "no2") return Math.round(value * 1.88 * 100) / 100;
    if (p === "so2") return Math.round(value * 2.62 * 100) / 100;
    if (p === "co") return Math.round(value * 1.145 * 100) / 100;
  }
  return null;
}

export function validatePollutantRanges(raw: PollutantConcentrations): {
  cleaned: PollutantConcentrations;
  warnings: string[];
} {
  const warnings: string[] = [];
  const check = (val: number | null, max: number, label: string): number | null => {
    if (val === null || val === undefined) return null;
    if (!Number.isFinite(val) || val < 0) {
      warnings.push(`Ignored invalid negative/non-numeric ${label} reading.`);
      return null;
    }
    if (val > max) {
      warnings.push(`Ignored implausible ${label} spike (${val} µg/m³ > ${max}).`);
      return null;
    }
    return Math.round(val * 10) / 10;
  };

  const cleaned: PollutantConcentrations = {
    pm25: check(raw.pm25, 1500, "PM2.5"),
    pm10: check(raw.pm10, 2500, "PM10"),
    no2: check(raw.no2, 2000, "NO2"),
    o3: check(raw.o3, 1500, "O3"),
    co: check(raw.co, 60000, "CO"),
    so2: check(raw.so2, 3000, "SO2"),
  };

  if (cleaned.pm25 === null && cleaned.pm10 === null) {
    warnings.push("Particulate matter (PM2.5/PM10) measurements are unavailable from this source.");
  }

  return { cleaned, warnings };
}

export function evaluateFreshnessAndConfidence(params: {
  measuredAt: string | null;
  observationType: ObservationType;
  distanceKm: number | null;
  pollutants: PollutantConcentrations;
}): {
  freshnessMinutes: number | null;
  confidence: ConfidenceLevel;
  confidenceReason: string;
  warnings: string[];
} {
  const warnings: string[] = [];
  if (params.observationType === "unavailable" || !params.measuredAt) {
    return {
      freshnessMinutes: null,
      confidence: "unavailable",
      confidenceReason: "No valid environmental measurement or model output is currently available.",
      warnings: ["Live environmental readings are currently unavailable."],
    };
  }

  const parsedMs = Date.parse(params.measuredAt);
  if (Number.isNaN(parsedMs)) {
    return {
      freshnessMinutes: null,
      confidence: "low",
      confidenceReason: "Measurement timestamp could not be verified.",
      warnings: ["Unrecognized timestamp from environmental provider."],
    };
  }

  const freshnessMinutes = Math.max(0, Math.round((Date.now() - parsedMs) / 60000));
  const hasPm25 = params.pollutants.pm25 !== null;

  if (freshnessMinutes > 360) {
    warnings.push(`Reading is ${Math.round(freshnessMinutes / 60)} hours old and may not reflect sudden local changes.`);
  }

  if (params.observationType === "observed_station") {
    if (freshnessMinutes <= 120 && (params.distanceKm === null || params.distanceKm <= 25) && hasPm25) {
      return {
        freshnessMinutes,
        confidence: "high",
        confidenceReason: `Direct ground-station observation (${params.distanceKm ?? "?"} km away, updated ${freshnessMinutes}m ago).`,
        warnings,
      };
    }
    if (freshnessMinutes <= 360 && (params.distanceKm === null || params.distanceKm <= 60)) {
      return {
        freshnessMinutes,
        confidence: "medium",
        confidenceReason: `Ground-station reading (${params.distanceKm ?? "?"} km away, ${freshnessMinutes}m ago).`,
        warnings,
      };
    }
    return {
      freshnessMinutes,
      confidence: "low",
      confidenceReason: `Station is either distant (${params.distanceKm ?? "?"} km) or stale (${freshnessMinutes}m old).`,
      warnings,
    };
  }

  // modelled_estimate
  if (freshnessMinutes <= 180 && hasPm25) {
    return {
      freshnessMinutes,
      confidence: "medium",
      confidenceReason: "Regional atmospheric model estimate (not a street-level ground sensor).",
      warnings,
    };
  }

  return {
    freshnessMinutes,
    confidence: "low",
    confidenceReason: "Older modelled atmospheric estimate; treat as directional guidance only.",
    warnings,
  };
}
