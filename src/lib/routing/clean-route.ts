import { computeRegionalAqi, defaultAqiStandardForCountry } from "@/lib/env/aqi-adapters";
import { fetchOpenMeteoAirQuality, searchLocationsOpenMeteo } from "@/lib/env/providers/open-meteo";
import type { AqiStandard } from "@/types/domain";

export interface RouteAlternative {
  id: string;
  label: string;
  distanceKm: number;
  durationMinutes: number;
  geometry: [number, number][]; // [lon, lat]
  midpointPm25: number | null;
  midpointAqi: number | null;
  aqiCategory: string;
  dataCoverageNote: string;
  freshnessTimestamp: string | null;
}

export interface CleanRouteResult {
  startLabel: string;
  endLabel: string;
  startCoords: [number, number];
  endCoords: [number, number];
  mode: "walking" | "cycling" | "driving" | "transit";
  aqiStandard: AqiStandard;
  spatialResolutionWarning: string;
  exposurePriorityWarning: string | null;
  routes: RouteAlternative[];
}

export async function planCleanRoutes(params: {
  startQuery: string;
  endQuery: string;
  mode: "walking" | "cycling" | "driving" | "transit";
  fallbackStandard?: AqiStandard;
}): Promise<CleanRouteResult> {
  const [startMatches, endMatches] = await Promise.all([
    searchLocationsOpenMeteo(params.startQuery),
    searchLocationsOpenMeteo(params.endQuery),
  ]);

  if (startMatches.length === 0) {
    throw new Error(`Could not geocode starting location "${params.startQuery}". Try adding a city name.`);
  }
  if (endMatches.length === 0) {
    throw new Error(`Could not geocode destination "${params.endQuery}". Try adding a city name.`);
  }

  const start = startMatches[0];
  const end = endMatches[0];
  const standard = params.fallbackStandard ?? defaultAqiStandardForCountry(start.countryCode);

  const osrmProfile =
    params.mode === "walking" ? "foot" : params.mode === "cycling" ? "bike" : "driving";

  const osrmUrl = `https://router.project-osrm.org/route/v1/${osrmProfile}/${start.longitude},${start.latitude};${end.longitude},${end.latitude}?alternatives=true&overview=full&geometries=geojson`;

  const routeRes = await fetch(osrmUrl, { signal: AbortSignal.timeout(9000) });
  if (!routeRes.ok) {
    throw new Error(`Routing service (OSRM) returned HTTP ${routeRes.status}.`);
  }

  const routeJson = (await routeRes.json()) as {
    code: string;
    routes?: Array<{
      distance: number;
      duration: number;
      geometry?: { coordinates: [number, number][] };
    }>;
  };

  if (!routeJson.routes || routeJson.routes.length === 0) {
    throw new Error("No routes found between these two points for the selected travel mode.");
  }

  const alternatives: RouteAlternative[] = [];
  for (let i = 0; i < Math.min(routeJson.routes.length, 3); i++) {
    const r = routeJson.routes[i];
    const coords = r.geometry?.coordinates ?? [
      [start.longitude, start.latitude],
      [end.longitude, end.latitude],
    ];
    const mid = coords[Math.floor(coords.length / 2)];
    let midpointPm25: number | null = null;
    let midpointAqi: number | null = null;
    let aqiCategory = "Unavailable";
    let freshnessTimestamp: string | null = null;

    try {
      const aq = await fetchOpenMeteoAirQuality({
        latitude: mid[1],
        longitude: mid[0],
        standard,
      });
      midpointPm25 = aq.current.pollutants.pm25;
      const derived = computeRegionalAqi(aq.current.pollutants, standard);
      midpointAqi = derived.value;
      aqiCategory = derived.category;
      freshnessTimestamp = aq.current.measuredAt;
    } catch {
      // Keep honest unavailable state per route if AQ lookup fails
    }

    alternatives.push({
      id: `route-${i + 1}`,
      label: i === 0 ? "Primary route" : `Alternative ${i}`,
      distanceKm: Math.round((r.distance / 1000) * 10) / 10,
      durationMinutes: Math.max(1, Math.round(r.duration / 60)),
      geometry: coords,
      midpointPm25,
      midpointAqi,
      aqiCategory,
      dataCoverageNote:
        "Regional atmospheric model (~11–40 km resolution). Cannot resolve block-by-block roadside traffic exhaust.",
      freshnessTimestamp,
    });
  }

  const topAqi = alternatives[0]?.midpointAqi ?? null;
  const highExposure =
    (standard === "EU_EAQI" && topAqi !== null && topAqi >= 4) ||
    (standard !== "EU_EAQI" && topAqi !== null && topAqi > 150);

  return {
    startLabel: start.label,
    endLabel: end.label,
    startCoords: [start.longitude, start.latitude],
    endCoords: [end.longitude, end.latitude],
    mode: params.mode,
    aqiStandard: standard,
    spatialResolutionWarning:
      "Honest data limit: available atmospheric models have city/regional resolution and are too coarse to claim one street is definitively cleaner than a parallel street merely by distance or geometry.",
    exposurePriorityWarning:
      highExposure && (params.mode === "walking" || params.mode === "cycling")
        ? "Outdoor pollution along this corridor is elevated. Consider enclosed public transit or postponing open-air cycling/walking."
        : null,
    routes: alternatives,
  };
}
