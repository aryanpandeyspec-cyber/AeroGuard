import type {
  AirEventHistoryItem,
  EnvironmentalReading,
  EnvironmentalSnapshot,
  FamilyActivity,
  HomeRoom,
  PurifierDevice,
  ReadinessItem,
} from "@/types/domain";
import type { HouseholdDecisionSummary, SustainableChoice } from "@/lib/safety/engine";

function isHighOrSevere(level: EnvironmentalReading["aqi"]["severityLevel"]): boolean {
  return level === "unhealthy" || level === "very_unhealthy" || level === "severe";
}

/**
 * Sustainable Daily Choices: strictly prioritizes personal health protection over eco-commuting
 * when air pollution is high, and only reports CO2 estimates with explicit assumptions.
 */
export function generateSustainableChoices(reading: EnvironmentalReading): SustainableChoice[] {
  const highPollution = isHighOrSevere(reading.aqi.severityLevel);

  return [
    {
      id: "choice-public-transit",
      title: "Switch one 10 km solo car commute to metro or bus",
      category: "commute",
      actionText: "Use enclosed public transit or shared shuttle instead of driving alone.",
      protectionCheck: highPollution
        ? "Recommended today: enclosed transit lowers both tailpipe emissions and road-side breathing exposure."
        : "Great option today for lower emissions and relaxed travel.",
      estimatedCo2SavedKg: 1.4,
      assumptions:
        "Assumes ~0.21 kg CO2/km average passenger car vs. ~0.07 kg CO2/passenger-km urban transit over 10 km (IPCC/DEFRA typical factors). Individual trips do not measurably alter city-wide AQI.",
      suitableRightNow: true,
    },
    {
      id: "choice-no-idling",
      title: "Zero school-gate & errand engine idling",
      category: "commute",
      actionText: "Turn off the car engine when parked or waiting more than 30 seconds.",
      protectionCheck:
        "Protects children waiting near pickup zones from concentrated tailpipe exhaust.",
      estimatedCo2SavedKg: 0.3,
      assumptions:
        "Assumes avoiding ~10 minutes of idling per day (~0.03 kg CO2/min for a typical petrol car).",
      suitableRightNow: true,
    },
    {
      id: "choice-cycle-walk",
      title: "Walk or cycle short neighborhood errands (< 3 km)",
      category: "commute",
      actionText: highPollution
        ? "Paused for open-air cycling/jogging while outdoor pollution is unhealthy."
        : "Walk or cycle on quieter side streets for nearby errands instead of driving.",
      protectionCheck: highPollution
        ? "Personal protection first: we do NOT recommend cycling in heavy pollution. Wait for cleaner conditions or take enclosed transit."
        : "Conditions are suitable for light outdoor travel on quieter streets.",
      estimatedCo2SavedKg: highPollution ? null : 0.6,
      assumptions:
        "Assumes replacing a 3 km car round-trip (~0.21 kg CO2/km). Marked paused when AQI is Unhealthy or worse.",
      suitableRightNow: !highPollution,
    },
    {
      id: "choice-batch-errands",
      title: "Batch household errands & shift peak energy use",
      category: "home_energy",
      actionText:
        "Combine grocery/pharmacy stops into one loop and avoid unnecessary space-heater or dryer peaks.",
      protectionCheck:
        "Reduces total time spent outdoors near busy roads and lowers local combustion demand.",
      estimatedCo2SavedKg: 0.8,
      assumptions: "Assumes eliminating one 4 km extra cold-start car trip.",
      suitableRightNow: true,
    },
  ];
}

export function buildReadinessScorecard(params: {
  rooms: HomeRoom[];
  purifiers: PurifierDevice[];
  activities: FamilyActivity[];
  snapshot: EnvironmentalSnapshot;
  completedKeys: Set<string>;
}): ReadinessItem[] {
  const { rooms, purifiers, activities, snapshot, completedKeys } = params;
  return [
    {
      key: "advisory_checked",
      label: "Today's local air advisory checked",
      description: `Reviewed ${snapshot.current.aqi.standardLabel} (${snapshot.current.aqi.category}).`,
      completed: true,
    },
    {
      key: "activities_reviewed",
      label: "Family outdoor activities reviewed",
      description:
        activities.length > 0
          ? `${activities.length} scheduled activity item(s) tracked against hourly forecasts.`
          : "Add daily routines in the Family Scheduler to get time-aware alerts.",
      completed: activities.length > 0 || completedKeys.has("activities_reviewed"),
    },
    {
      key: "cooking_sources_reviewed",
      label: "Cooking & indoor pollution sources reviewed",
      description: rooms.some((r) => r.roomType === "kitchen")
        ? "Kitchen profile configured in Home Air Coach."
        : "Add your kitchen or living area in Home Air Coach.",
      completed:
        rooms.some((r) => r.roomType === "kitchen") ||
        completedKeys.has("cooking_sources_reviewed"),
    },
    {
      key: "purifier_filter_checked",
      label: "Purifier & filter maintenance checked",
      description:
        purifiers.length > 0
          ? `${purifiers.length} purifier filter schedule(s) tracked.`
          : "Log a purifier if you use one, or mark ventilation checked.",
      completed: purifiers.length > 0 || completedKeys.has("purifier_filter_checked"),
    },
    {
      key: "indoor_env_reviewed",
      label: "Indoor rooms & ventilation reviewed",
      description: `${rooms.length} room(s) registered for tailored Home Air Coach guidance.`,
      completed: rooms.length > 0 || completedKeys.has("indoor_env_reviewed"),
    },
  ];
}

export function buildEventHistoryFromSnapshot(
  householdId: string,
  snapshot: EnvironmentalSnapshot
): AirEventHistoryItem[] {
  const trend = snapshot.historicalTrend;
  if (trend.length === 0) {
    return [
      {
        id: `hist-now-${snapshot.location.id}`,
        householdId,
        recordedAt: snapshot.current.measuredAt ?? snapshot.current.fetchedAt,
        locationLabel: snapshot.location.label,
        aqiValue: snapshot.current.aqi.value,
        aqiStandard: snapshot.current.aqi.standard,
        category: snapshot.current.aqi.category,
        changeNote: "Current snapshot recorded.",
        sourceName: snapshot.current.providerName,
      },
    ];
  }

  const earliest = trend[0];
  const midpoint = trend[Math.floor(trend.length / 2)];
  const currentPm = snapshot.current.pollutants.pm25;
  const earlyPm = earliest.pm25;
  let changeNote = "Conditions steady over the past 24 hours.";
  if (currentPm !== null && earlyPm !== null) {
    const diff = Math.round((currentPm - earlyPm) * 10) / 10;
    if (diff > 10) changeNote = `PM2.5 rose by +${diff} µg/m³ compared to ~24h ago.`;
    else if (diff < -10) changeNote = `PM2.5 eased by ${diff} µg/m³ compared to ~24h ago.`;
  }

  return [
    {
      id: `hist-now-${snapshot.location.id}`,
      householdId,
      recordedAt: snapshot.current.measuredAt ?? snapshot.current.fetchedAt,
      locationLabel: snapshot.location.label,
      aqiValue: snapshot.current.aqi.value,
      aqiStandard: snapshot.current.aqi.standard,
      category: snapshot.current.aqi.category,
      changeNote,
      sourceName: snapshot.current.providerName,
    },
    {
      id: `hist-mid-${snapshot.location.id}`,
      householdId,
      recordedAt: midpoint.timestamp,
      locationLabel: snapshot.location.label,
      aqiValue: midpoint.aqiValue,
      aqiStandard: snapshot.current.aqi.standard,
      category: "Past ~12h Reanalysis",
      changeNote: `Modelled PM2.5 was ${midpoint.pm25 ?? "N/A"} µg/m³.`,
      sourceName: midpoint.sourceLabel,
    },
    {
      id: `hist-early-${snapshot.location.id}`,
      householdId,
      recordedAt: earliest.timestamp,
      locationLabel: snapshot.location.label,
      aqiValue: earliest.aqiValue,
      aqiStandard: snapshot.current.aqi.standard,
      category: "Past ~24h Reanalysis",
      changeNote: `Modelled PM2.5 was ${earliest.pm25 ?? "N/A"} µg/m³.`,
      sourceName: earliest.sourceLabel,
    },
  ];
}

/**
 * Generates a factual, source-attributed community advisory for sharing with neighbors or schools.
 */
export function buildCommunityAdvisoryText(
  snapshot: EnvironmentalSnapshot,
  summary: HouseholdDecisionSummary
): string {
  const r = snapshot.current;
  const aqiPart =
    r.aqi.value !== null
      ? `${r.aqi.category} (AQI ${r.aqi.value} · ${r.aqi.standardLabel})`
      : r.aqi.category;
  const pmPart = r.pollutants.pm25 !== null ? ` · PM2.5 ${r.pollutants.pm25} µg/m³` : "";
  const weatherPart = snapshot.weather ? `\nWeather context: ${snapshot.weather.dispersionNote}` : "";
  const timePart = r.measuredAt ? new Date(r.measuredAt).toLocaleString() : "Recent update";

  return [
    `AEROGUARD Community Air Update — ${snapshot.location.label}`,
    `Current status: ${aqiPart}${pmPart}`,
    `Source: ${r.providerName} (${timePart})`,
    weatherPart,
    `Recommended community actions:`,
    `• ${summary.statusHeadline}`,
    `• Avoid vehicle engine idling near schools, parks, and residential gates.`,
    `• ${summary.indoorReminder}`,
  ]
    .filter(Boolean)
    .join("\n");
}
