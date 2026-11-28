import { getStandardLabel } from "@/lib/env/aqi-adapters";
import { getCached, getStaleCached, setCached } from "@/lib/env/cache";
import { fetchOpenMeteoAirQuality, fetchOpenMeteoWeather } from "@/lib/env/providers/open-meteo";
import { fetchOpenAqNearest } from "@/lib/env/providers/openaq";
import type {
  EnvironmentalReading,
  EnvironmentalSnapshot,
  HouseholdLocation,
} from "@/types/domain";

const SNAPSHOT_TTL_MS = 10 * 60 * 1000; // 10 minutes

function buildUnavailableReading(location: HouseholdLocation): EnvironmentalReading {
  return {
    id: `unavailable-${location.id}`,
    providerId: "none",
    providerName: "No active provider",
    observationType: "unavailable",
    measuredAt: null,
    fetchedAt: new Date().toISOString(),
    freshnessMinutes: null,
    station: null,
    pollutants: { pm25: null, pm10: null, no2: null, o3: null, co: null, so2: null },
    aqi: {
      value: null,
      scaleMax: location.aqiStandard === "EU_EAQI" ? 6 : 500,
      standard: location.aqiStandard,
      standardLabel: getStandardLabel(location.aqiStandard),
      category: "Data Unavailable",
      severityLevel: "unavailable",
      dominantPollutant: null,
      whoExceedanceNotes: [],
    },
    confidence: "unavailable",
    confidenceReason: "Both ground monitoring stations and atmospheric forecast APIs could not be reached.",
    warnings: [
      "Environmental data is temporarily unavailable. AEROGUARD will not fabricate readings; check local public-health channels.",
    ],
  };
}

function isSevereSnapshot(reading: EnvironmentalReading): { isSevere: boolean; advisory: string | null } {
  const { aqi, pollutants } = reading;
  if (aqi.value === null) return { isSevere: false, advisory: null };

  if (aqi.standard === "EU_EAQI" && aqi.value >= 5) {
    return {
      isSevere: true,
      advisory:
        "European AQI indicates Very Poor or Extremely Poor air. Follow your national environmental agency advisories and minimize prolonged outdoor exertion.",
    };
  }
  if (aqi.standard === "INDIA_CPCB" && aqi.value > 300) {
    return {
      isSevere: true,
      advisory:
        "India CPCB AQI is in the Very Poor / Severe range (>300). Refer to CPCB / GRAP regional advisories and keep indoor spaces sealed and filtered where possible.",
    };
  }
  if (aqi.standard === "US_EPA" && aqi.value > 200) {
    return {
      isSevere: true,
      advisory:
        "US EPA AQI is Very Unhealthy or Hazardous (>200). Follow local air district guidance and move strenuous activities indoors.",
    };
  }
  if (pollutants.pm25 !== null && pollutants.pm25 >= 150) {
    return {
      isSevere: true,
      advisory:
        "Elevated PM2.5 particulate concentration detected. Prioritize indoor air protection and follow local public-health advisories.",
    };
  }
  return { isSevere: false, advisory: null };
}

/**
 * Retrieve complete EnvironmentalSnapshot following the strict data hierarchy:
 * 1. Nearby validated OpenAQ ground station (if available & fresh)
 * 2. Clearly labelled Open-Meteo atmospheric model estimate + hourly forecast
 * 3. Stale cached valid reading with explicit warning if upstream fails
 * 4. Honest unavailable state (never fabricated)
 */
export async function getEnvironmentalSnapshot(
  location: HouseholdLocation,
  options?: { forceRefresh?: boolean }
): Promise<EnvironmentalSnapshot> {
  const cacheKey = `env:${location.latitude.toFixed(3)}:${location.longitude.toFixed(3)}:${location.aqiStandard}`;

  if (!options?.forceRefresh) {
    const cached = getCached<EnvironmentalSnapshot>(cacheKey);
    if (cached) {
      return { ...cached, location };
    }
  }

  const providerErrors: { provider: string; message: string }[] = [];

  const [openAqResult, openMeteoResult, weatherResult] = await Promise.all([
    fetchOpenAqNearest({
      latitude: location.latitude,
      longitude: location.longitude,
      standard: location.aqiStandard,
    }),
    fetchOpenMeteoAirQuality({
      latitude: location.latitude,
      longitude: location.longitude,
      standard: location.aqiStandard,
    }).catch((err) => {
      providerErrors.push({
        provider: "Open-Meteo Air Quality",
        message: err instanceof Error ? err.message : "Forecast provider unavailable.",
      });
      return null;
    }),
    fetchOpenMeteoWeather({
      latitude: location.latitude,
      longitude: location.longitude,
    }).catch(() => null),
  ]);

  if (openAqResult.error) {
    providerErrors.push({ provider: "OpenAQ v3", message: openAqResult.error });
  }

  let current: EnvironmentalReading | null = null;
  if (openAqResult.reading) {
    current = openAqResult.reading;
    // Detect conflict if modelled estimate differs substantially from ground station
    if (
      openMeteoResult?.current.pollutants.pm25 !== null &&
      openMeteoResult?.current.pollutants.pm25 !== undefined &&
      current.pollutants.pm25 !== null
    ) {
      const diff = Math.abs(current.pollutants.pm25 - openMeteoResult.current.pollutants.pm25);
      if (diff > 35) {
        current.warnings.push(
          `Source divergence noted: station PM2.5 is ${current.pollutants.pm25} µg/m³ while regional model estimates ${openMeteoResult.current.pollutants.pm25} µg/m³.`
        );
      }
    }
  } else if (openMeteoResult) {
    current = openMeteoResult.current;
  }

  if (!current) {
    const stale = getStaleCached<EnvironmentalSnapshot>(cacheKey);
    if (stale) {
      return {
        ...stale,
        location,
        current: {
          ...stale.current,
          confidence: "low",
          warnings: [
            ...stale.current.warnings,
            "Upstream providers failed to refresh; showing the last valid cached reading with its original timestamp.",
          ],
        },
        providerErrors,
      };
    }

    const unavailable = buildUnavailableReading(location);
    return {
      location,
      current: unavailable,
      weather: weatherResult,
      hourlyForecast: [],
      historicalTrend: [],
      nearbyStations: openAqResult.nearbyStations,
      providerErrors,
      isSevereEvent: false,
      officialAdvisoryNote: null,
    };
  }

  const severe = isSevereSnapshot(current);
  const snapshot: EnvironmentalSnapshot = {
    location,
    current,
    weather: weatherResult,
    hourlyForecast: openMeteoResult?.hourlyForecast ?? [],
    historicalTrend: openMeteoResult?.historicalTrend ?? [],
    nearbyStations: openAqResult.nearbyStations,
    providerErrors,
    isSevereEvent: severe.isSevere,
    officialAdvisoryNote: severe.advisory,
  };

  setCached(cacheKey, snapshot, SNAPSHOT_TTL_MS);
  return snapshot;
}
