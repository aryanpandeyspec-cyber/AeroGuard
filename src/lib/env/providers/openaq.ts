import { computeRegionalAqi } from "@/lib/env/aqi-adapters";
import {
  evaluateFreshnessAndConfidence,
  haversineDistanceKm,
  normalizeToUgM3,
  validatePollutantRanges,
} from "@/lib/env/validation";
import type {
  AqiStandard,
  EnvironmentalReading,
  MonitoringStationInfo,
  PollutantConcentrations,
} from "@/types/domain";

interface OpenAqLocationResult {
  id: number;
  name?: string;
  coordinates?: { latitude: number; longitude: number };
  sensors?: Array<{
    id: number;
    parameter?: { name: string; units: string };
  }>;
  datetimeLast?: { utc?: string };
}

interface OpenAqLatestResult {
  sensorsId: number;
  value: number;
  datetime?: { utc?: string };
}

export async function fetchOpenAqNearest(params: {
  latitude: number;
  longitude: number;
  standard: AqiStandard;
}): Promise<{
  reading: EnvironmentalReading | null;
  nearbyStations: MonitoringStationInfo[];
  error?: string;
}> {
  const apiKey = process.env.OPENAQ_API_KEY?.trim();
  if (!apiKey) {
    return {
      reading: null,
      nearbyStations: [],
      error: "OpenAQ v3 API key (OPENAQ_API_KEY) is not configured; using modelled atmospheric estimates where available.",
    };
  }

  try {
    const locUrl = `https://api.openaq.org/v3/locations?coordinates=${params.latitude},${params.longitude}&radius=25000&limit=6`;
    const locRes = await fetch(locUrl, {
      headers: { "X-API-Key": apiKey, Accept: "application/json" },
      signal: AbortSignal.timeout(7000),
    });

    if (!locRes.ok) {
      return {
        reading: null,
        nearbyStations: [],
        error: `OpenAQ station lookup returned HTTP ${locRes.status}.`,
      };
    }

    const locJson = (await locRes.json()) as { results?: OpenAqLocationResult[] };
    const locations = locJson.results ?? [];

    const nearbyStations: MonitoringStationInfo[] = locations
      .filter((loc) => loc.coordinates)
      .map((loc) => ({
        id: String(loc.id),
        name: loc.name ?? `Station #${loc.id}`,
        providerId: "openaq-v3",
        latitude: loc.coordinates!.latitude,
        longitude: loc.coordinates!.longitude,
        distanceKm: haversineDistanceKm(
          params.latitude,
          params.longitude,
          loc.coordinates!.latitude,
          loc.coordinates!.longitude
        ),
        parameters: (loc.sensors ?? [])
          .map((s) => s.parameter?.name)
          .filter((x): x is string => Boolean(x)),
        lastSeenAt: loc.datetimeLast?.utc ?? null,
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm);

    if (nearbyStations.length === 0) {
      return {
        reading: null,
        nearbyStations: [],
        error: "No OpenAQ ground monitoring stations found within 25 km.",
      };
    }

    const primaryLoc = locations.find((l) => String(l.id) === nearbyStations[0].id);
    if (!primaryLoc) {
      return { reading: null, nearbyStations };
    }

    const latestRes = await fetch(`https://api.openaq.org/v3/locations/${primaryLoc.id}/latest`, {
      headers: { "X-API-Key": apiKey, Accept: "application/json" },
      signal: AbortSignal.timeout(7000),
    });

    if (!latestRes.ok) {
      return {
        reading: null,
        nearbyStations,
        error: `OpenAQ latest measurements returned HTTP ${latestRes.status}.`,
      };
    }

    const latestJson = (await latestRes.json()) as { results?: OpenAqLatestResult[] };
    const sensorMap = new Map<number, { name: string; units: string }>();
    for (const s of primaryLoc.sensors ?? []) {
      if (s.parameter?.name) {
        sensorMap.set(s.id, { name: s.parameter.name.toLowerCase(), units: s.parameter.units ?? "µg/m³" });
      }
    }

    const rawPollutants: PollutantConcentrations = {
      pm25: null,
      pm10: null,
      no2: null,
      o3: null,
      co: null,
      so2: null,
    };
    let latestTime: string | null = null;

    for (const item of latestJson.results ?? []) {
      const meta = sensorMap.get(item.sensorsId);
      if (!meta) continue;
      const normalized = normalizeToUgM3(meta.name, item.value, meta.units);
      if (normalized === null) continue;
      if (meta.name === "pm25") rawPollutants.pm25 = normalized;
      if (meta.name === "pm10") rawPollutants.pm10 = normalized;
      if (meta.name === "no2") rawPollutants.no2 = normalized;
      if (meta.name === "o3") rawPollutants.o3 = normalized;
      if (meta.name === "co") rawPollutants.co = normalized;
      if (meta.name === "so2") rawPollutants.so2 = normalized;

      if (item.datetime?.utc && (!latestTime || item.datetime.utc > latestTime)) {
        latestTime = item.datetime.utc;
      }
    }

    const { cleaned, warnings } = validatePollutantRanges(rawPollutants);
    const aqi = computeRegionalAqi(cleaned, params.standard);
    const quality = evaluateFreshnessAndConfidence({
      measuredAt: latestTime,
      observationType: latestTime && aqi.value !== null ? "observed_station" : "unavailable",
      distanceKm: nearbyStations[0].distanceKm,
      pollutants: cleaned,
    });

    if (aqi.value === null) {
      return {
        reading: null,
        nearbyStations,
        error: "Nearest OpenAQ station had no recent particulate or gas readings.",
      };
    }

    return {
      reading: {
        id: `openaq-${primaryLoc.id}-${latestTime ?? Date.now()}`,
        providerId: "openaq-v3",
        providerName: "OpenAQ Ground Monitoring Network",
        observationType: "observed_station",
        measuredAt: latestTime,
        fetchedAt: new Date().toISOString(),
        freshnessMinutes: quality.freshnessMinutes,
        station: nearbyStations[0],
        pollutants: cleaned,
        aqi,
        confidence: quality.confidence,
        confidenceReason: quality.confidenceReason,
        warnings: [...warnings, ...quality.warnings],
      },
      nearbyStations,
    };
  } catch (err) {
    return {
      reading: null,
      nearbyStations: [],
      error: err instanceof Error ? err.message : "OpenAQ request failed.",
    };
  }
}
