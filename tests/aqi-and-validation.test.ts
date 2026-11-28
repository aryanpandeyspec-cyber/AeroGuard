import { describe, expect, it } from "vitest";
import { computeRegionalAqi, defaultAqiStandardForCountry, evaluateWhoGuidelines } from "@/lib/env/aqi-adapters";
import { evaluateFreshnessAndConfidence, normalizeToUgM3, validatePollutantRanges } from "@/lib/env/validation";

describe("Environmental Normalization & Validation", () => {
  it("normalizes mg/m3 and ppb gas units to ug/m3", () => {
    expect(normalizeToUgM3("co", 1.2, "mg/m3")).toBe(1200);
    expect(normalizeToUgM3("o3", 50, "ppb")).toBe(98);
    expect(normalizeToUgM3("pm25", 42.5, "µg/m³")).toBe(42.5);
    expect(normalizeToUgM3("pm25", -5, "µg/m³")).toBeNull();
  });

  it("filters implausible spikes and negative readings while flagging missing PM", () => {
    const res = validatePollutantRanges({
      pm25: -3,
      pm10: 4000,
      no2: 32.4,
      o3: 55.1,
      co: 410,
      so2: 12,
    });
    expect(res.cleaned.pm25).toBeNull();
    expect(res.cleaned.pm10).toBeNull();
    expect(res.cleaned.no2).toBe(32.4);
    expect(res.warnings.length).toBeGreaterThanOrEqual(2);
  });

  it("assigns high confidence only to fresh nearby ground stations", () => {
    const fresh = evaluateFreshnessAndConfidence({
      measuredAt: new Date(Date.now() - 20 * 60_000).toISOString(),
      observationType: "observed_station",
      distanceKm: 4.2,
      pollutants: { pm25: 25, pm10: 45, no2: null, o3: null, co: null, so2: null },
    });
    expect(fresh.confidence).toBe("high");

    const modelled = evaluateFreshnessAndConfidence({
      measuredAt: new Date(Date.now() - 30 * 60_000).toISOString(),
      observationType: "modelled_estimate",
      distanceKm: null,
      pollutants: { pm25: 25, pm10: 45, no2: null, o3: null, co: null, so2: null },
    });
    expect(modelled.confidence).toBe("medium");
  });
});

describe("Regional AQI Adapters & Separate WHO Guidelines", () => {
  it("selects appropriate regional standard by country", () => {
    expect(defaultAqiStandardForCountry("IN")).toBe("INDIA_CPCB");
    expect(defaultAqiStandardForCountry("DE")).toBe("EU_EAQI");
    expect(defaultAqiStandardForCountry("US")).toBe("US_EPA");
  });

  it("computes US EPA, India CPCB, and European EAQI independently without mixing scales", () => {
    const sample = { pm25: 75, pm10: 140, no2: 45, o3: 60, co: 700, so2: 15 };

    const us = computeRegionalAqi(sample, "US_EPA");
    const india = computeRegionalAqi(sample, "INDIA_CPCB");
    const eu = computeRegionalAqi(sample, "EU_EAQI");

    expect(us.scaleMax).toBe(500);
    expect(us.value).toBeGreaterThan(150);
    expect(us.category).toBe("Unhealthy");

    expect(india.scaleMax).toBe(500);
    expect(india.value).toBeGreaterThan(100);
    expect(india.category).toBe("Moderately Polluted");

    expect(eu.scaleMax).toBe(6);
    expect(eu.value).toBe(5);
    expect(eu.category).toBe("Very Poor");

    const euExtreme = computeRegionalAqi({ ...sample, pm25: 80 }, "EU_EAQI");
    expect(euExtreme.value).toBe(6);
    expect(euExtreme.category).toBe("Extremely Poor");

    // Breakpoint rounding gap values should never return null
    const usBoundary = computeRegionalAqi(
      { pm25: 9.05, pm10: null, no2: null, o3: null, co: null, so2: null },
      "US_EPA"
    );
    expect(usBoundary.value).not.toBeNull();
    const inBoundary = computeRegionalAqi(
      { pm25: 30.005, pm10: null, no2: null, o3: null, co: null, so2: null },
      "INDIA_CPCB"
    );
    expect(inBoundary.value).not.toBeNull();
  });

  it("evaluates WHO 2021 guidelines separately from AQI", () => {
    const notes = evaluateWhoGuidelines({
      pm25: 30,
      pm10: 50,
      no2: 18,
      o3: 70,
      co: null,
      so2: null,
    });
    expect(notes.some((n) => n.includes("2.0x the WHO 24-hour guideline"))).toBe(true);
    expect(notes.some((n) => n.includes("PM10"))).toBe(true);
    expect(notes.some((n) => n.includes("NO2"))).toBe(false);
  });
});
