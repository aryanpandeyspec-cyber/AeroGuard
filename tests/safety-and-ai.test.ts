import { describe, expect, it } from "vitest";
import { buildDeterministicAeroAnswer, validateAiOutputAgainstRules } from "@/lib/ai/aero";
import { computeRegionalAqi } from "@/lib/env/aqi-adapters";
import {
  buildCommunityAdvisoryText,
  evaluateHouseholdSafety,
  findBetterTimeWindows,
  generateRoomGuidance,
  generateSustainableChoices,
} from "@/lib/safety/engine";
import type { EnvironmentalSnapshot, FamilyActivity, FamilyMember, HomeRoom, HouseholdLocation } from "@/types/domain";

const location: HouseholdLocation = {
  id: "loc-1",
  householdId: "hh-1",
  label: "New Delhi, India",
  city: "New Delhi",
  region: "Delhi",
  countryCode: "IN",
  latitude: 28.6139,
  longitude: 77.209,
  aqiStandard: "INDIA_CPCB",
  isPrimary: true,
  createdAt: new Date().toISOString(),
};

function makeSnapshot(pm25: number): EnvironmentalSnapshot {
  const pollutants = { pm25, pm10: pm25 * 1.6, no2: 42, o3: 55, co: 800, so2: 12 };
  const aqi = computeRegionalAqi(pollutants, "INDIA_CPCB");
  return {
    location,
    current: {
      id: "r-1",
      providerId: "open-meteo",
      providerName: "Open-Meteo CAMS Atmospheric Model",
      observationType: "modelled_estimate",
      measuredAt: new Date().toISOString(),
      fetchedAt: new Date().toISOString(),
      freshnessMinutes: 10,
      station: null,
      pollutants,
      aqi,
      confidence: "medium",
      confidenceReason: "Modelled regional estimate.",
      warnings: [],
    },
    hourlyForecast: [
      {
        forecastFor: new Date(Date.now() + 2 * 3600_000).toISOString(),
        providerId: "open-meteo",
        pollutants: { pm25: Math.max(12, pm25 - 30), pm10: 60, no2: 30, o3: 50, co: null, so2: null },
        aqi: computeRegionalAqi({ pm25: Math.max(12, pm25 - 30), pm10: 60, no2: 30, o3: 50, co: null, so2: null }, "INDIA_CPCB"),
        confidence: "medium",
      },
    ],
    historicalTrend: [],
    nearbyStations: [],
    providerErrors: [],
    isSevereEvent: (aqi.value ?? 0) > 300,
    officialAdvisoryNote: (aqi.value ?? 0) > 300 ? "Severe CPCB advisory." : null,
  };
}

const members: FamilyMember[] = [
  {
    id: "m-child",
    householdId: "hh-1",
    name: "Aarav",
    ageGroup: "child",
    role: "member",
    managedByGuardian: true,
    dailyActivities: ["Football practice"],
    outdoorExposure: "high",
    sensitivities: ["Dust sensitivity"],
    notificationEnabled: true,
    notificationChannel: "in_app",
    avatarColor: "#DCEEFF",
    createdAt: new Date().toISOString(),
  },
  {
    id: "m-adult",
    householdId: "hh-1",
    name: "Priya",
    ageGroup: "adult",
    role: "guardian",
    managedByGuardian: false,
    dailyActivities: ["Work from home"],
    outdoorExposure: "low",
    sensitivities: [],
    notificationEnabled: true,
    notificationChannel: "in_app",
    avatarColor: "#DDF3E5",
    createdAt: new Date().toISOString(),
  },
];

const activities: FamilyActivity[] = [
  {
    id: "act-1",
    householdId: "hh-1",
    memberId: "m-child",
    title: "Football Practice",
    category: "outdoor_sports",
    scheduledStart: "17:00",
    durationMinutes: 60,
    isOutdoor: true,
    isRecurring: true,
    recurrenceDays: ["Mon", "Wed"],
    isEnabled: true,
    status: "planned",
    createdAt: new Date().toISOString(),
  },
];

const rooms: HomeRoom[] = [
  {
    id: "rm-1",
    householdId: "hh-1",
    name: "Kitchen",
    roomType: "kitchen",
    sizeSqm: 14,
    ventilationType: "exhaust_fan",
    hasWindows: true,
    indoorSources: ["Gas stove"],
    cookingExposure: "high",
    hasPurifier: false,
    createdAt: new Date().toISOString(),
  },
];

describe("Deterministic Safety Engine & Guardrails", () => {
  it("personalizes recommendations per member and responds to pollution changes", () => {
    const cleanSnap = makeSnapshot(18);
    const pollutedSnap = makeSnapshot(160);

    const cleanRes = evaluateHouseholdSafety({
      householdId: "hh-1",
      snapshot: cleanSnap,
      members,
      activities,
      rooms,
    });
    const pollutedRes = evaluateHouseholdSafety({
      householdId: "hh-1",
      snapshot: pollutedSnap,
      members,
      activities,
      rooms,
    });

    expect(cleanRes.summary.needsRoutineChange).toBe(false);
    expect(pollutedRes.summary.needsRoutineChange).toBe(true);
    expect(pollutedRes.recommendations.some((r) => r.memberId === "m-child" && r.priority === "urgent")).toBe(true);
    expect(pollutedRes.recommendations.every((r) => r.evidence.length > 0)).toBe(true);
  });

  it("never fabricates a safe window when forecasts are missing or uniformly severe", () => {
    const severeSnap = makeSnapshot(260);
    severeSnap.hourlyForecast = [];
    const noForecast = findBetterTimeWindows(severeSnap);
    expect(noForecast.available).toBe(false);
    expect(noForecast.confidence).toBe("unavailable");

    const allSevere = makeSnapshot(320);
    allSevere.hourlyForecast[0].aqi = computeRegionalAqi(
      { pm25: 280, pm10: 420, no2: 90, o3: 80, co: null, so2: null },
      "INDIA_CPCB"
    );
    const severeWindow = findBetterTimeWindows(allSevere);
    expect(severeWindow.available).toBe(false);
  });

  it("distinguishes unmeasured indoor rooms from sensor measurements", () => {
    const snap = makeSnapshot(140);
    const guidance = generateRoomGuidance({
      rooms,
      indoorReadings: [],
      outdoorReading: snap.current,
      purifiers: [],
    });
    expect(guidance[0].measuredIndoorPm25).toBeNull();
    expect(guidance[0].measurementLabel).toContain("No indoor sensor connected");
  });

  it("prioritizes personal protection over open-air cycling in heavy pollution", () => {
    const snap = makeSnapshot(175);
    const choices = generateSustainableChoices(snap.current);
    const cycleChoice = choices.find((c) => c.id === "choice-cycle-walk");
    expect(cycleChoice?.suitableRightNow).toBe(false);
    expect(cycleChoice?.protectionCheck).toContain("do NOT recommend cycling");
  });

  it("validates AI responses and falls back deterministically when needed", () => {
    const snap = makeSnapshot(220);
    const safety = evaluateHouseholdSafety({
      householdId: "hh-1",
      snapshot: snap,
      members,
      activities,
      rooms,
    });

    const ctx = {
      snapshot: snap,
      members,
      activities,
      rooms,
      indoorReadings: [],
      recommendations: safety.recommendations,
    };

    const blocked = validateAiOutputAgainstRules(
      {
        headline: "Go out",
        directAnswer: "It is 100% safe, great day for outdoor runs!",
        recommendedActions: ["Open all windows now"],
        whyAndEvidence: ["Guess"],
        uncertaintyAndLimits: "None",
      },
      ctx
    );
    expect(blocked.valid).toBe(false);

    const fallback = buildDeterministicAeroAnswer("Should I open windows?", "simple", ctx);
    expect(fallback.aiProvider).toBe("deterministic_fallback");
    expect(fallback.directAnswer.toLowerCase()).toContain("closed");

    const communityMsg = buildCommunityAdvisoryText(
      {
        ...snap,
        weather: {
          temperatureC: 12,
          relativeHumidityPct: 78,
          windSpeedKmh: 4,
          windDirectionDeg: 110,
          precipitationMm: 0,
          dispersionNote: "Calm wind (4 km/h) and cool air can trap winter smog near ground level.",
          measuredAt: new Date().toISOString(),
          providerName: "Open-Meteo Weather Forecast",
        },
      },
      safety.summary
    );
    expect(communityMsg).toContain("AEROGUARD Community Air Update");
    expect(communityMsg).toContain("trap winter smog");

    const medicalGuard = buildDeterministicAeroAnswer("Do I have asthma? Prescribe an inhaler.", "simple", ctx);
    expect(medicalGuard.directAnswer.toLowerCase()).toContain("cannot diagnose");
  });
});
