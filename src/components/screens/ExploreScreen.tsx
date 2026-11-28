"use client";

import React, { useEffect, useRef, useState } from "react";
import { AlertCircle, Compass, MapPin, Navigation, Radio } from "lucide-react";
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ClayButton, ClayCard } from "@/components/ui/ClayPrimitives";
import type { CleanRouteResult } from "@/lib/routing/clean-route";
import type { WorkspacePayload } from "@/types/workspace";

export function ExploreScreen({ workspace }: { workspace: WorkspacePayload }) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<import("maplibre-gl").Map | null>(null);
  const [mapReady, setMapReady] = useState(false);

  const [startQuery, setStartQuery] = useState(workspace.primaryLocation?.city ?? "New Delhi");
  const [endQuery, setEndQuery] = useState("");
  const [mode, setMode] = useState<"walking" | "cycling" | "driving" | "transit">("transit");
  const [routeResult, setRouteResult] = useState<CleanRouteResult | null>(null);
  const [planning, setPlanning] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  const snapshot = workspace.snapshot;
  const loc = workspace.primaryLocation;
  const stations = snapshot?.nearbyStations;

  useEffect(() => {
    if (!mapContainerRef.current || !loc) return;
    let active = true;
    setMapReady(false);

    import("maplibre-gl").then((maplibregl) => {
      if (!active || !mapContainerRef.current) return;

      const map = new maplibregl.Map({
        container: mapContainerRef.current,
        style: {
          version: 8,
          sources: {
            osm: {
              type: "raster",
              tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
              tileSize: 256,
              attribution: "© OpenStreetMap contributors",
            },
          },
          layers: [{ id: "osm", type: "raster", source: "osm" }],
        },
        center: [loc.longitude, loc.latitude],
        zoom: 11,
      });

      new maplibregl.Marker({ color: "#276749" })
        .setLngLat([loc.longitude, loc.latitude])
        .setPopup(new maplibregl.Popup().setText(`Home: ${loc.label}`))
        .addTo(map);

      for (const st of stations ?? []) {
        new maplibregl.Marker({ color: "#2B6CB0" })
          .setLngLat([st.longitude, st.latitude])
          .setPopup(
            new maplibregl.Popup().setText(`${st.name} (${st.distanceKm} km away)`)
          )
          .addTo(map);
      }

      map.on("load", () => {
        if (active) setMapReady(true);
      });

      mapInstanceRef.current = map;
    });

    return () => {
      active = false;
      mapInstanceRef.current?.remove();
      mapInstanceRef.current = null;
    };
  }, [loc, stations]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !mapReady || !routeResult?.routes[0]) return;
    const coords = routeResult.routes[0].geometry;

    import("maplibre-gl").then((maplibregl) => {
      if (mapInstanceRef.current !== map) return;
      const geojson: GeoJSON.Feature<GeoJSON.LineString> = {
        type: "Feature",
        properties: {},
        geometry: { type: "LineString", coordinates: coords },
      };

      const existing = map.getSource("clean-route") as import("maplibre-gl").GeoJSONSource | undefined;
      if (existing) {
        existing.setData(geojson);
      } else {
        map.addSource("clean-route", { type: "geojson", data: geojson });
        map.addLayer({
          id: "clean-route-line",
          type: "line",
          source: "clean-route",
          paint: { "line-color": "#276749", "line-width": 5 },
        });
      }

      if (coords.length > 1) {
        const bounds = coords.reduce(
          (b, c) => b.extend(c as [number, number]),
          new maplibregl.LngLatBounds(coords[0] as [number, number], coords[0] as [number, number])
        );
        map.fitBounds(bounds, { padding: 48, duration: 500 });
      }
    });
  }, [mapReady, routeResult]);

  async function handlePlanRoute(e: React.FormEvent) {
    e.preventDefault();
    setPlanning(true);
    setRouteError(null);
    try {
      const res = await fetch("/api/routes/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ startQuery, endQuery, mode }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not calculate route.");
      setRouteResult(json);
    } catch (err) {
      setRouteError(err instanceof Error ? err.message : "Route planning failed.");
    } finally {
      setPlanning(false);
    }
  }

  const forecastBars = (snapshot?.hourlyForecast ?? []).slice(0, 14).map((f) => ({
    hour: new Date(f.forecastFor).toLocaleTimeString("en-US", { hour: "numeric" }),
    pm25: f.pollutants.pm25,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold">
          Explore Local Air &amp; Clean Routes
        </h1>
        <p className="text-sm text-[#52675D]">
          Neighborhood monitoring stations, hourly forecast comparison, and exposure-aware route planning
        </p>
      </div>

      {/* Map + Nearby Stations */}
      <div className="grid lg:grid-cols-3 gap-6">
        <ClayCard tone="ivory" className="lg:col-span-2 p-3 sm:p-4 space-y-3">
          <div
            ref={mapContainerRef}
            className="w-full h-72 sm:h-80 rounded-2xl overflow-hidden border border-[#24352D]/10"
            aria-label="Interactive local air quality and route map"
          />
          <p className="text-xs text-[#52675D] flex items-center gap-2">
            <MapPin className="w-3.5 h-3.5 text-[#276749]" />
            Green pin: Household location ({loc?.label}). Blue pins: Nearby monitoring stations (when OpenAQ station data is active).
          </p>
        </ClayCard>

        <ClayCard tone="sky" className="space-y-3">
          <div className="flex items-center gap-2">
            <Radio className="w-5 h-5 text-[#276749]" />
            <h2 className="font-display text-lg font-bold">Nearby Monitoring Stations</h2>
          </div>
          {snapshot?.nearbyStations && snapshot.nearbyStations.length > 0 ? (
            <div className="space-y-2">
              {snapshot.nearbyStations.map((st) => (
                <div key={st.id} className="clay-inset bg-white/80 p-3 text-xs space-y-1">
                  <p className="font-bold">{st.name}</p>
                  <p className="text-[#52675D]">
                    {st.distanceKm} km away · {st.parameters.join(", ") || "Multi-pollutant"}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="clay-inset bg-white/75 p-3.5 text-xs space-y-2">
              <p className="font-bold">No ground station feed active</p>
              <p className="text-[#52675D]">
                {snapshot?.providerErrors.find((e) => e.provider === "OpenAQ v3")?.message ??
                  "No OpenAQ monitoring stations found within 25 km."}
              </p>
              <p className="text-[#276749] font-semibold">
                Currently displaying clearly-labelled Open-Meteo atmospheric model estimates instead.
              </p>
            </div>
          )}
        </ClayCard>
      </div>

      {/* Clean Route Planner */}
      <ClayCard tone="mint" className="space-y-4">
        <div className="flex items-start gap-3">
          <Compass className="w-6 h-6 text-[#276749] shrink-0 mt-1" />
          <div>
            <h2 className="font-display text-xl font-bold">Clean Route Planner</h2>
            <p className="text-sm text-[#24352D]/90">
              Compare route distance, travel time, and available regional air estimates before commuting.
            </p>
          </div>
        </div>

        <form onSubmit={handlePlanRoute} className="grid sm:grid-cols-4 gap-3">
          <input
            aria-label="Starting city or neighborhood"
            required
            value={startQuery}
            onChange={(e) => setStartQuery(e.target.value)}
            placeholder="Starting city or neighborhood"
            className="clay-inset bg-[#FCFBF6] px-3.5 py-2.5 text-sm"
          />
          <input
            aria-label="Destination city or neighborhood"
            required
            value={endQuery}
            onChange={(e) => setEndQuery(e.target.value)}
            placeholder="Destination (e.g., Noida or Gurugram)"
            className="clay-inset bg-[#FCFBF6] px-3.5 py-2.5 text-sm"
          />
          <select
            aria-label="Commute mode"
            value={mode}
            onChange={(e) =>
              setMode(e.target.value as "walking" | "cycling" | "driving" | "transit")
            }
            className="clay-inset bg-[#FCFBF6] px-3.5 py-2.5 text-sm"
          >
            <option value="transit">Public Transit</option>
            <option value="driving">Car / Carpool</option>
            <option value="walking">Walking</option>
            <option value="cycling">Cycling</option>
          </select>
          <ClayButton type="submit" disabled={planning}>
            <Navigation className="w-4 h-4" />
            {planning ? "Calculating..." : "Compare Routes"}
          </ClayButton>
        </form>

        {routeError && (
          <div role="alert" className="clay-card-coral p-3 text-sm font-semibold text-[#9B2C2C]">
            {routeError}
          </div>
        )}

        {routeResult && (
          <div className="space-y-3 pt-2">
            <div className="clay-card-amber p-3 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold">{routeResult.spatialResolutionWarning}</p>
                {routeResult.exposurePriorityWarning && (
                  <p className="font-bold text-[#9B2C2C]">{routeResult.exposurePriorityWarning}</p>
                )}
              </div>
            </div>

            <div className="grid md:grid-cols-3 gap-3">
              {routeResult.routes.map((r) => (
                <div key={r.id} className="clay-card p-4 space-y-1.5 text-sm">
                  <p className="font-display font-bold text-[#276749]">{r.label}</p>
                  <p className="text-xs text-[#52675D]">
                    {r.distanceKm} km · ~{r.durationMinutes} min ({routeResult.mode})
                  </p>
                  <p className="text-xs font-semibold">
                    Midpoint Model: {r.aqiCategory}
                    {r.midpointAqi !== null ? ` (AQI ${r.midpointAqi})` : ""}
                    {r.midpointPm25 !== null ? ` · PM2.5 ${r.midpointPm25} µg/m³` : ""}
                  </p>
                  <p className="text-[11px] text-[#52675D]">{r.dataCoverageNote}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </ClayCard>

      {/* Hourly Forecast Bar Chart */}
      <ClayCard tone="ivory" className="space-y-3">
        <h2 className="font-display text-lg font-bold">
          14-Hour Modelled PM2.5 Outlook (µg/m³)
        </h2>
        {forecastBars.length > 0 ? (
          <div className="h-56 w-full clay-inset p-3">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={forecastBars}>
                <XAxis dataKey="hour" tick={{ fontSize: 11, fill: "#52675D" }} />
                <YAxis tick={{ fontSize: 11, fill: "#52675D" }} width={35} />
                <Tooltip />
                <Bar dataKey="pm25" fill="#276749" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="text-sm text-[#52675D]">Forecast chart is currently unavailable.</p>
        )}
      </ClayCard>
    </div>
  );
}
