import { computeRegionalAqi } from "@/lib/env/aqi-adapters";
import { evaluateFreshnessAndConfidence, validatePollutantRanges } from "@/lib/env/validation";
import type {
  AqiStandard,
  EnvironmentalReading,
  ForecastPoint,
  HistoricalPoint,
  PollutantConcentrations,
  WeatherContext,
} from "@/types/domain";

export interface GeocodedPlace {
  label: string;
  city: string;
  region: string | null;
  countryCode: string;
  latitude: number;
  longitude: number;
}

async function queryOpenMeteoGeo(query: string): Promise<GeocodedPlace[]> {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    query
  )}&count=6&language=en&format=json`;
  const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    results?: Array<{
      name: string;
      admin1?: string;
      country_code?: string;
      country?: string;
      latitude: number;
      longitude: number;
    }>;
  };
  return (data.results ?? []).map((r) => ({
    label: [r.name, r.admin1, r.country].filter(Boolean).join(", "),
    city: r.name,
    region: r.admin1 ?? null,
    countryCode: (r.country_code ?? "US").toUpperCase(),
    latitude: r.latitude,
    longitude: r.longitude,
  }));
}

async function queryPhotonGeo(query: string): Promise<GeocodedPlace[]> {
  const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=8&lang=en`;
  const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    features?: Array<{
      geometry?: { coordinates?: [number, number] };
      properties?: {
        name?: string;
        city?: string;
        town?: string;
        village?: string;
        state?: string;
        county?: string;
        country?: string;
        countrycode?: string;
        osm_value?: string;
        type?: string;
      };
    }>;
  };

  const settlementTypes = new Set([
    "city",
    "town",
    "village",
    "suburb",
    "borough",
    "district",
    "locality",
    "neighbourhood",
    "quarter",
    "hamlet",
    "county",
    "municipality",
    "administrative",
  ]);

  const ranked = (data.features ?? [])
    .filter((f) => f.geometry?.coordinates && (f.properties?.name || f.properties?.city))
    .map((f) => {
      const p = f.properties!;
      const [lon, lat] = f.geometry!.coordinates!;
      const primaryName = p.name || p.city || p.town || p.village || "Location";
      const region = p.state || p.county || null;
      const isSettlement =
        settlementTypes.has((p.type || "").toLowerCase()) ||
        settlementTypes.has((p.osm_value || "").toLowerCase());
      return {
        place: {
          label: [primaryName, region, p.country].filter(Boolean).join(", "),
          city: primaryName,
          region,
          countryCode: (p.countrycode ?? "US").toUpperCase(),
          latitude: lat,
          longitude: lon,
        } satisfies GeocodedPlace,
        score: isSettlement ? 0 : 1,
      };
    })
    .sort((a, b) => a.score - b.score);

  return ranked.map((r) => r.place);
}

async function queryNominatimGeo(query: string): Promise<GeocodedPlace[]> {
  const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
    query
  )}&format=jsonv2&addressdetails=1&limit=6&accept-language=en`;
  const res = await fetch(url, {
    headers: { "User-Agent": "AEROGUARD/1.0 (urban-air-quality-assistant)" },
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) return [];
  const data = (await res.json()) as Array<{
    lat: string;
    lon: string;
    name?: string;
    display_name?: string;
    address?: {
      city?: string;
      town?: string;
      village?: string;
      suburb?: string;
      state?: string;
      country_code?: string;
      country?: string;
    };
  }>;

  return data.map((item) => {
    const addr = item.address ?? {};
    const city = item.name || addr.city || addr.town || addr.village || addr.suburb || "Location";
    const region = addr.state ?? null;
    const label = [city, region, addr.country].filter(Boolean).join(", ") || item.display_name || city;
    return {
      label,
      city,
      region,
      countryCode: (addr.country_code ?? "US").toUpperCase(),
      latitude: Number(item.lat),
      longitude: Number(item.lon),
    };
  });
}

/**
 * Multi-provider global geocoding supporting major cities, small towns,
 * neighborhoods, and minor spelling typos (Open-Meteo + Photon + Nominatim).
 */
export async function searchLocationsOpenMeteo(query: string): Promise<GeocodedPlace[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const [omResults, photonResults] = await Promise.all([
    queryOpenMeteoGeo(trimmed).catch(() => []),
    queryPhotonGeo(trimmed).catch(() => []),
  ]);

  let combined = [...omResults, ...photonResults];
  if (combined.length === 0) {
    combined = await queryNominatimGeo(trimmed).catch(() => []);
  }

  // Deduplicate by normalized city + country + coarse coordinates
  const seen = new Set<string>();
  const deduped: GeocodedPlace[] = [];
  for (const item of combined) {
    if (!Number.isFinite(item.latitude) || !Number.isFinite(item.longitude)) continue;
    const key = `${item.city.toLowerCase()}|${item.countryCode}|${item.latitude.toFixed(1)}|${item.longitude.toFixed(1)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(item);
    if (deduped.length >= 7) break;
  }

  return deduped;
}

interface OpenMeteoAqResponse {
  current?: {
    time?: string;
    pm2_5?: number | null;
    pm10?: number | null;
    nitrogen_dioxide?: number | null;
    ozone?: number | null;
    carbon_monoxide?: number | null;
    sulphur_dioxide?: number | null;
  };
  hourly?: {
    time?: string[];
    pm2_5?: Array<number | null>;
    pm10?: Array<number | null>;
    nitrogen_dioxide?: Array<number | null>;
    ozone?: Array<number | null>;
    carbon_monoxide?: Array<number | null>;
    sulphur_dioxide?: Array<number | null>;
  };
}

export async function fetchOpenMeteoAirQuality(params: {
  latitude: number;
  longitude: number;
  standard: AqiStandard;
}): Promise<{
  current: EnvironmentalReading;
  hourlyForecast: ForecastPoint[];
  historicalTrend: HistoricalPoint[];
}> {
  const url =
    `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${params.latitude}&longitude=${params.longitude}` +
    `&current=pm2_5,pm10,nitrogen_dioxide,ozone,carbon_monoxide,sulphur_dioxide` +
    `&hourly=pm2_5,pm10,nitrogen_dioxide,ozone,carbon_monoxide,sulphur_dioxide` +
    `&past_days=1&forecast_days=2&timezone=auto`;

  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) {
    throw new Error(`Open-Meteo Air Quality returned HTTP ${res.status}`);
  }
  const json = (await res.json()) as OpenMeteoAqResponse;
  const nowIso = new Date().toISOString();

  const rawCurrent: PollutantConcentrations = {
    pm25: json.current?.pm2_5 ?? null,
    pm10: json.current?.pm10 ?? null,
    no2: json.current?.nitrogen_dioxide ?? null,
    o3: json.current?.ozone ?? null,
    co: json.current?.carbon_monoxide ?? null,
    so2: json.current?.sulphur_dioxide ?? null,
  };

  const { cleaned, warnings } = validatePollutantRanges(rawCurrent);
  const measuredAt = json.current?.time ? new Date(json.current.time).toISOString() : nowIso;
  const aqi = computeRegionalAqi(cleaned, params.standard);
  const quality = evaluateFreshnessAndConfidence({
    measuredAt,
    observationType: "modelled_estimate",
    distanceKm: null,
    pollutants: cleaned,
  });

  const current: EnvironmentalReading = {
    id: `om-${params.latitude.toFixed(2)}-${params.longitude.toFixed(2)}-${measuredAt}`,
    providerId: "open-meteo",
    providerName: "Open-Meteo CAMS Atmospheric Model",
    observationType: "modelled_estimate",
    measuredAt,
    fetchedAt: nowIso,
    freshnessMinutes: quality.freshnessMinutes,
    station: null,
    pollutants: cleaned,
    aqi,
    confidence: quality.confidence,
    confidenceReason: quality.confidenceReason,
    warnings: [...warnings, ...quality.warnings],
  };

  const hourlyTimes = json.hourly?.time ?? [];
  const nowMs = Date.now();
  const hourlyForecast: ForecastPoint[] = [];
  const historicalTrend: HistoricalPoint[] = [];

  for (let i = 0; i < hourlyTimes.length; i++) {
    const tIso = new Date(hourlyTimes[i]).toISOString();
    const tMs = Date.parse(tIso);
    const pRaw: PollutantConcentrations = {
      pm25: json.hourly?.pm2_5?.[i] ?? null,
      pm10: json.hourly?.pm10?.[i] ?? null,
      no2: json.hourly?.nitrogen_dioxide?.[i] ?? null,
      o3: json.hourly?.ozone?.[i] ?? null,
      co: json.hourly?.carbon_monoxide?.[i] ?? null,
      so2: json.hourly?.sulphur_dioxide?.[i] ?? null,
    };
    const { cleaned: pClean } = validatePollutantRanges(pRaw);
    const hourAqi = computeRegionalAqi(pClean, params.standard);

    if (tMs >= nowMs - 30 * 60_000 && hourlyForecast.length < 24) {
      hourlyForecast.push({
        forecastFor: tIso,
        providerId: "open-meteo",
        pollutants: pClean,
        aqi: hourAqi,
        confidence: hourlyForecast.length < 12 ? "medium" : "low",
      });
    } else if (tMs < nowMs && tMs >= nowMs - 24 * 3600_000) {
      historicalTrend.push({
        timestamp: tIso,
        pm25: pClean.pm25,
        pm10: pClean.pm10,
        aqiValue: hourAqi.value,
        sourceLabel: "Open-Meteo Reanalysis",
      });
    }
  }

  return { current, hourlyForecast, historicalTrend };
}

export async function fetchOpenMeteoWeather(params: {
  latitude: number;
  longitude: number;
}): Promise<WeatherContext | null> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${params.latitude}&longitude=${params.longitude}` +
    `&current=temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,wind_direction_10m&timezone=auto`;

  const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
  if (!res.ok) {
    throw new Error(`Open-Meteo Weather returned HTTP ${res.status}`);
  }
  const json = (await res.json()) as {
    current?: {
      time?: string;
      temperature_2m?: number | null;
      relative_humidity_2m?: number | null;
      precipitation?: number | null;
      wind_speed_10m?: number | null;
      wind_direction_10m?: number | null;
    };
  };

  const c = json.current;
  if (!c) return null;

  const wind = c.wind_speed_10m ?? null;
  const rain = c.precipitation ?? null;
  const temp = c.temperature_2m ?? null;
  const humidity = c.relative_humidity_2m ?? null;

  let dispersionNote = "Standard atmospheric mixing.";
  if (rain !== null && rain >= 0.5) {
    dispersionNote = `Active rainfall (${rain} mm) can help wash coarse particles out of the air.`;
  } else if (wind !== null && wind < 8) {
    dispersionNote =
      temp !== null && temp <= 16
        ? `Calm wind (${wind} km/h) and cool air can trap winter smog near ground level.`
        : `Low wind speed (${wind} km/h) slows down pollutant dispersion near busy roads.`;
  } else if (wind !== null && wind >= 18) {
    dispersionNote = `Brisk winds (${wind} km/h) help disperse trapped local emissions.`;
  }

  return {
    temperatureC: temp,
    relativeHumidityPct: humidity,
    windSpeedKmh: wind,
    windDirectionDeg: c.wind_direction_10m ?? null,
    precipitationMm: rain,
    dispersionNote,
    measuredAt: c.time ? new Date(c.time).toISOString() : new Date().toISOString(),
    providerName: "Open-Meteo Weather Forecast",
  };
}
