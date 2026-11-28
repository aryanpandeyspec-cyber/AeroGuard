import type {
  EnvironmentalReading,
  EnvironmentalSnapshot,
  EvidenceItem,
  FamilyActivity,
  FamilyMember,
  ForecastPoint,
  HomeRoom,
  IndoorReading,
  PurifierDevice,
  SafetyRecommendation,
} from "@/types/domain";

export const SAFETY_RULE_VERSION = "aeroguard-safety-v1.0";

export interface BetterTimeResult {
  available: boolean;
  windowLabel: string | null;
  expectedCategory: string | null;
  expectedAqi: number | null;
  expectedPm25: number | null;
  forecastTimestamp: string | null;
  sourceName: string;
  confidence: "medium" | "low" | "unavailable";
  explanation: string;
  reassessAt: string;
}

export interface RoomGuidance {
  roomId: string;
  roomName: string;
  measuredIndoorPm25: number | null;
  measurementLabel: string;
  ventilationAdvice: string;
  sourceControlAdvice: string[];
  filtrationAdvice: string;
  purifierMaintenanceNote: string | null;
}

export interface SustainableChoice {
  id: string;
  title: string;
  category: "commute" | "home_energy" | "routine";
  actionText: string;
  protectionCheck: string;
  estimatedCo2SavedKg: number | null;
  assumptions: string;
  suitableRightNow: boolean;
}

export interface HouseholdDecisionSummary {
  statusHeadline: string;
  needsRoutineChange: boolean;
  changeSummary: string;
  topActions: string[];
  indoorReminder: string;
  familyMessageDraft: string;
  reassessAt: string;
}

function isElevatedSeverity(level: EnvironmentalReading["aqi"]["severityLevel"]): boolean {
  return level === "sensitive" || level === "unhealthy" || level === "very_unhealthy" || level === "severe";
}

function isHighOrSevere(level: EnvironmentalReading["aqi"]["severityLevel"]): boolean {
  return level === "unhealthy" || level === "very_unhealthy" || level === "severe";
}

function isSensitiveMember(member: FamilyMember): boolean {
  return (
    member.ageGroup === "child" ||
    member.ageGroup === "older_adult" ||
    member.sensitivities.length > 0
  );
}

/**
 * Better-Time Finder: compares hourly forecasts without ever fabricating a "safe" guarantee.
 */
export function findBetterTimeWindows(snapshot: EnvironmentalSnapshot): BetterTimeResult {
  const reassessAt = new Date(Date.now() + 2 * 3600_000).toISOString();
  const forecasts = snapshot.hourlyForecast;

  if (!forecasts || forecasts.length === 0) {
    return {
      available: false,
      windowLabel: null,
      expectedCategory: null,
      expectedAqi: null,
      expectedPm25: null,
      forecastTimestamp: null,
      sourceName: snapshot.current.providerName,
      confidence: "unavailable",
      explanation:
        "Hourly forecasts are currently unavailable, so a relatively lower-pollution time window cannot be determined confidently.",
      reassessAt,
    };
  }

  // Only inspect next 18 hours of forecasts with numeric AQI or PM2.5
  const candidates = forecasts.slice(0, 18).filter((f) => f.aqi.value !== null || f.pollutants.pm25 !== null);
  if (candidates.length === 0) {
    return {
      available: false,
      windowLabel: null,
      expectedCategory: null,
      expectedAqi: null,
      expectedPm25: null,
      forecastTimestamp: null,
      sourceName: "Open-Meteo CAMS Atmospheric Model",
      confidence: "unavailable",
      explanation: "Forecast entries did not include enough particulate data to compare hours.",
      reassessAt,
    };
  }

  let best: ForecastPoint = candidates[0];
  for (const pt of candidates) {
    const ptScore = pt.pollutants.pm25 ?? pt.aqi.value ?? 9999;
    const bestScore = best.pollutants.pm25 ?? best.aqi.value ?? 9999;
    if (ptScore < bestScore) {
      best = pt;
    }
  }

  const bestDate = new Date(best.forecastFor);
  const hourStr = bestDate.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  const endHourStr = new Date(bestDate.getTime() + 2 * 3600_000).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });

  if (isHighOrSevere(best.aqi.severityLevel)) {
    return {
      available: false,
      windowLabel: null,
      expectedCategory: best.aqi.category,
      expectedAqi: best.aqi.value,
      expectedPm25: best.pollutants.pm25,
      forecastTimestamp: best.forecastFor,
      sourceName: "Open-Meteo CAMS Atmospheric Model",
      confidence: best.confidence,
      explanation: `Forecasts remain ${best.aqi.category} across the next 18 hours (lowest modelled PM2.5 around ${hourStr}: ${best.pollutants.pm25 ?? "N/A"} µg/m³). Keep strenuous activities indoors and re-check before going out.`,
      reassessAt,
    };
  }

  return {
    available: true,
    windowLabel: `${hourStr} – ${endHourStr}`,
    expectedCategory: best.aqi.category,
    expectedAqi: best.aqi.value,
    expectedPm25: best.pollutants.pm25,
    forecastTimestamp: best.forecastFor,
    sourceName: "Open-Meteo CAMS Atmospheric Model",
    confidence: best.confidence,
    explanation: `Modelled conditions look relatively lighter around ${hourStr} (${best.aqi.category}${
      best.pollutants.pm25 !== null ? `, PM2.5 ~${best.pollutants.pm25} µg/m³` : ""
    }). This is a forecast estimate rather than a guarantee—re-check live readings before heading out.`,
    reassessAt,
  };
}

/**
 * Deterministic Safety & Recommendation Engine.
 * Produces auditable recommendations with explicit evidence items and rule version.
 */
export function evaluateHouseholdSafety(params: {
  householdId: string;
  snapshot: EnvironmentalSnapshot;
  members: FamilyMember[];
  activities: FamilyActivity[];
  rooms: HomeRoom[];
}): {
  summary: HouseholdDecisionSummary;
  recommendations: SafetyRecommendation[];
  betterTime: BetterTimeResult;
} {
  const { householdId, snapshot, members, activities, rooms } = params;
  const reading = snapshot.current;
  const severity = reading.aqi.severityLevel;
  const betterTime = findBetterTimeWindows(snapshot);
  const nowIso = new Date().toISOString();
  const reassessAt = new Date(Date.now() + 2 * 3600_000).toISOString();

  const baseObsEvidence: EvidenceItem = {
    evidenceType: reading.observationType === "observed_station" ? "observation" : "forecast",
    label: `${reading.aqi.standardLabel} — ${reading.aqi.category}`,
    value:
      reading.aqi.value !== null
        ? `AQI ${reading.aqi.value}${reading.pollutants.pm25 !== null ? ` · PM2.5 ${reading.pollutants.pm25} µg/m³` : ""}`
        : "Unavailable",
    source: reading.providerName,
    observedAt: reading.measuredAt,
  };

  const recommendations: SafetyRecommendation[] = [];

  // 1. Unavailable data safeguard
  if (severity === "unavailable") {
    recommendations.push({
      id: `rec-unavail-${householdId}`,
      householdId,
      memberId: null,
      category: "indoor",
      priority: "moderate",
      title: "Environmental readings temporarily unavailable",
      actionSummary:
        "Check local public-health air advisories and keep indoor cooking ventilation active while live feeds reconnect.",
      whyItMatters:
        "AEROGUARD never invents air readings when monitoring networks or forecast services cannot be reached.",
      ruleVersion: SAFETY_RULE_VERSION,
      status: "active",
      reassessAt,
      evidence: [baseObsEvidence],
      createdAt: nowIso,
    });

    return {
      summary: {
        statusHeadline: "Air quality data is currently unavailable for your location",
        needsRoutineChange: false,
        changeSummary:
          "We could not reach live monitoring stations or forecast models right now. Avoid assumptions and refresh shortly.",
        topActions: [
          "Tap Refresh Air Data in a few minutes or check local civic advisories.",
          "Run kitchen exhaust fans while cooking to keep indoor smoke low.",
        ],
        indoorReminder:
          "Indoor air is separate from outdoor air—use exhaust fans during cooking regardless of outdoor feeds.",
        familyMessageDraft:
          "Live air readings are temporarily unavailable. Please check local conditions before long outdoor workouts.",
        reassessAt,
      },
      recommendations,
      betterTime,
    };
  }

  // 2. Severe / Emergency alert rule
  if (snapshot.isSevereEvent) {
    recommendations.push({
      id: `rec-severe-${householdId}`,
      householdId,
      memberId: null,
      category: "emergency",
      priority: "urgent",
      title: "High pollution alert: switch outdoor routines indoors",
      actionSummary:
        "Keep windows closed during peak outdoor smog, move active play or exercise indoors, and run HEPA purifiers if available.",
      whyItMatters: `Current ${reading.aqi.standardLabel} is ${reading.aqi.category} (${reading.aqi.value}). Reducing strenuous outdoor breathing lowers short-term particulate intake.`,
      ruleVersion: SAFETY_RULE_VERSION,
      status: "active",
      reassessAt,
      evidence: [
        baseObsEvidence,
        {
          evidenceType: "official_guideline",
          label: "Regional public-health priority",
          value: snapshot.officialAdvisoryNote ?? "Follow local air-quality advisories.",
          source: reading.aqi.standardLabel,
          observedAt: nowIso,
        },
      ],
      createdAt: nowIso,
    });
  }

  // 3. Personalized member & scheduled activity rules
  for (const member of members) {
    const sensitive = isSensitiveMember(member);
    const memberActivities = activities.filter((a) => a.memberId === member.id && a.isEnabled && a.isOutdoor);

    if (memberActivities.length > 0 && (isElevatedSeverity(severity) || (severity === "moderate" && sensitive))) {
      for (const act of memberActivities) {
        const moveIndoors = isHighOrSevere(severity) || (severity === "sensitive" && sensitive);
        const priority: SafetyRecommendation["priority"] = isHighOrSevere(severity)
          ? "urgent"
          : isElevatedSeverity(severity) && sensitive
          ? "high"
          : "moderate";

        const actionSummary = moveIndoors
          ? `Move ${member.name}'s "${act.title}" (${act.scheduledStart}) indoors or reschedule.${
              betterTime.available && betterTime.windowLabel
                ? ` Lighter modelled conditions appear around ${betterTime.windowLabel}.`
                : ""
            }`
          : `Shorten or lighten ${member.name}'s "${act.title}" (${act.scheduledStart}) and watch for any discomfort.`;

        const whyParts: string[] = [
          `Conditions are ${reading.aqi.category} (${reading.aqi.value} on ${reading.aqi.standardLabel}).`,
        ];
        if (member.ageGroup === "child") {
          whyParts.push("Children breathe faster per body weight during active play.");
        } else if (member.ageGroup === "older_adult") {
          whyParts.push("Older adults can be more affected by fine particles during outdoor exertion.");
        }
        if (member.sensitivities.length > 0) {
          whyParts.push(`Profile notes sensitivity considerations (${member.sensitivities.join(", ")}).`);
        }

        recommendations.push({
          id: `rec-act-${act.id}`,
          householdId,
          memberId: member.id,
          memberName: member.name,
          activityId: act.id,
          category: act.category.includes("commute") ? "commute" : "outdoor",
          priority,
          title: `${member.name}: Review ${act.title} at ${act.scheduledStart}`,
          actionSummary,
          whyItMatters: whyParts.join(" "),
          ruleVersion: SAFETY_RULE_VERSION,
          status: "active",
          reassessAt,
          evidence: [
            baseObsEvidence,
            {
              evidenceType: "profile",
              label: `${member.name} (${member.ageGroup.replace("_", " ")})`,
              value: `Outdoor activity "${act.title}" at ${act.scheduledStart}`,
              source: "Household Profile & Schedule",
              observedAt: null,
            },
          ],
          createdAt: nowIso,
        });
      }
    } else if (sensitive && isElevatedSeverity(severity)) {
      recommendations.push({
        id: `rec-member-${member.id}`,
        householdId,
        memberId: member.id,
        memberName: member.name,
        category: "outdoor",
        priority: isHighOrSevere(severity) ? "high" : "moderate",
        title: `Extra care for ${member.name} outdoors today`,
        actionSummary: isHighOrSevere(severity)
          ? `Keep ${member.name}'s outdoor time brief and low-intensity while air is ${reading.aqi.category}.`
          : `Limit prolonged strenuous outdoor exertion for ${member.name} and take indoor breaks.`,
        whyItMatters: `${member.ageGroup.replace("_", " ")} profiles${
          member.sensitivities.length ? ` with declared sensitivities (${member.sensitivities.join(", ")})` : ""
        } benefit from earlier outdoor adjustments when ${reading.aqi.category} conditions occur.`,
        ruleVersion: SAFETY_RULE_VERSION,
        status: "active",
        reassessAt,
        evidence: [
          baseObsEvidence,
          {
            evidenceType: "profile",
            label: "Household member profile",
            value: `${member.name} · ${member.ageGroup}${
              member.sensitivities.length ? ` · ${member.sensitivities.join(", ")}` : ""
            }`,
            source: "Family Protection Center",
            observedAt: null,
          },
        ],
        createdAt: nowIso,
      });
    }
  }

  // 4. Indoor ventilation & source control rule (never assumes outdoor == indoor)
  const hasKitchen = rooms.some((r) => r.roomType === "kitchen" || r.cookingExposure !== "none");
  const hasPurifier = rooms.some((r) => r.hasPurifier);

  if (isElevatedSeverity(severity)) {
    recommendations.push({
      id: `rec-indoor-vent-${householdId}`,
      householdId,
      memberId: null,
      category: "indoor",
      priority: isHighOrSevere(severity) ? "high" : "moderate",
      title: "Keep windows closed & control indoor sources",
      actionSummary: hasPurifier
        ? "Keep exterior windows shut while outdoor air is elevated, run your air purifier on medium/auto, and avoid incense or indoor smoke."
        : "Keep exterior windows closed during peak outdoor pollution, avoid indoor smoke (candles, incense, frying without exhaust), and damp-dust floors.",
      whyItMatters:
        "Outdoor readings do not directly tell us your indoor air quality, but keeping windows closed during outdoor spikes while cutting indoor cooking/smoke sources helps protect indoor air.",
      ruleVersion: SAFETY_RULE_VERSION,
      status: "active",
      reassessAt,
      evidence: [
        baseObsEvidence,
        {
          evidenceType: "room_config",
          label: "Registered rooms",
          value: `${rooms.length} room(s)${hasPurifier ? " · air purifier available" : ""}${
            hasKitchen ? " · kitchen/cooking area" : ""
          }`,
          source: "Home Air Coach",
          observedAt: null,
        },
      ],
      createdAt: nowIso,
    });
  } else {
    recommendations.push({
      id: `rec-indoor-fresh-${householdId}`,
      householdId,
      memberId: null,
      category: "indoor",
      priority: "low",
      title: "Cross-ventilate briefly & run kitchen exhaust while cooking",
      actionSummary:
        "Outdoor conditions are currently relatively favourable for short cross-ventilation (15–20 mins), especially after cooking or cleaning.",
      whyItMatters:
        "Indoor activities like cooking and cleaning can build up fine particles and CO2 indoors even on lower-pollution outdoor days.",
      ruleVersion: SAFETY_RULE_VERSION,
      status: "active",
      reassessAt,
      evidence: [baseObsEvidence],
      createdAt: nowIso,
    });
  }

  // 5. Low-emission commute / sustainable daily choice rule (prioritizes personal protection first)
  recommendations.push({
    id: `rec-sustain-${householdId}`,
    householdId,
    memberId: null,
    category: "sustainable",
    priority: "low",
    title: isHighOrSevere(severity)
      ? "Choose enclosed low-emission transit over open-air cycling today"
      : "Combine errands or use public transit to cut tailpipe emissions",
    actionSummary: isHighOrSevere(severity)
      ? "Avoid open-road cycling or jogging alongside traffic today; if travelling, prefer enclosed public transit, carpooling, or postponing non-essential trips."
      : "Batch short car errands into one trip, switch off the engine while waiting (avoid idling), or walk on quieter paths away from heavy traffic.",
    whyItMatters:
      "Cutting vehicle trips and idling reduces local tailpipe emissions, while choosing enclosed transport during smog spikes protects your family's breathing.",
    ruleVersion: SAFETY_RULE_VERSION,
    status: "active",
    reassessAt,
    evidence: [baseObsEvidence],
    createdAt: nowIso,
  });

  // Sort by priority
  const rank: Record<SafetyRecommendation["priority"], number> = {
    urgent: 0,
    high: 1,
    moderate: 2,
    low: 3,
  };
  recommendations.sort((a, b) => rank[a.priority] - rank[b.priority]);

  // Build parent-friendly decision-first summary
  const needsRoutineChange =
    isElevatedSeverity(severity) ||
    recommendations.some((r) => r.priority === "urgent" || r.priority === "high");

  const statusHeadline =
    severity === "good"
      ? "Air looks generally comfortable for normal family routines"
      : severity === "moderate"
      ? "Air is moderate — most plans are fine with gentle care for sensitive members"
      : severity === "sensitive"
      ? "Air is elevated for kids, older adults, and sensitive routines"
      : severity === "unhealthy"
      ? "Unhealthy air outside — shift active plans indoors"
      : "Severe air pollution alert — protect indoor spaces & pause outdoor exertion";

  const changeSummary = needsRoutineChange
    ? `Yes — ${recommendations.filter((r) => r.priority === "urgent" || r.priority === "high").length} family or home adjustment(s) need your attention today.`
    : "No major schedule changes needed right now, though indoor cooking ventilation and low-emission habits still help.";

  const topActions = recommendations.slice(0, 3).map((r) => r.title);
  const indoorReminder =
    recommendations.find((r) => r.category === "indoor")?.actionSummary ??
    "Keep cooking exhaust running and damp-wipe surfaces regularly.";

  const familyMessageDraft = snapshot.isSevereEvent
    ? `Air quality alert in ${snapshot.location.city} (${reading.aqi.category}, AQI ${reading.aqi.value}). Let's move outdoor plans indoors, keep windows closed, and check in before evening.`
    : needsRoutineChange
    ? `Heads-up for today in ${snapshot.location.city}: air is ${reading.aqi.category}. Please review adjusted outdoor times and keep home windows shut during peak hours.`
    : `Air conditions in ${snapshot.location.city} are ${reading.aqi.category} right now. Normal plans look okay—remember to run the kitchen fan while cooking.`;

  return {
    summary: {
      statusHeadline,
      needsRoutineChange,
      changeSummary,
      topActions,
      indoorReminder,
      familyMessageDraft,
      reassessAt,
    },
    recommendations,
    betterTime,
  };
}

/**
 * Home Air Coach: room-by-room guidance applying source control, ventilation, and filtration.
 * Explicitly separates measured indoor readings from unmeasured guidance.
 */
export function generateRoomGuidance(params: {
  rooms: HomeRoom[];
  indoorReadings: IndoorReading[];
  outdoorReading: EnvironmentalReading;
  purifiers: PurifierDevice[];
}): RoomGuidance[] {
  const { rooms, indoorReadings, outdoorReading, purifiers } = params;
  const outdoorHigh = isElevatedSeverity(outdoorReading.aqi.severityLevel);

  return rooms.map((room) => {
    const latestIndoor = indoorReadings
      .filter((r) => r.roomId === room.id)
      .sort((a, b) => Date.parse(b.measuredAt) - Date.parse(a.measuredAt))[0];

    const roomPurifier = purifiers.find((p) => p.roomId === room.id);

    let measurementLabel = "No indoor sensor connected — guidance based on room profile (outdoor AQI is not assumed to match indoor air).";
    let measuredIndoorPm25: number | null = null;
    if (latestIndoor) {
      measuredIndoorPm25 = latestIndoor.pm25;
      const src =
        latestIndoor.sourceKind === "esp32_sensor"
          ? `ESP32 Sensor (${latestIndoor.sensorDeviceId ?? "paired"})`
          : latestIndoor.sourceKind === "manual_sensor"
          ? "Manual Indoor Meter"
          : "User Observation";
      measurementLabel = `Measured indoor (${src} at ${new Date(latestIndoor.measuredAt).toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
      })}): ${latestIndoor.pm25 !== null ? `PM2.5 ${latestIndoor.pm25} µg/m³` : "No PM2.5 reading"}${
        latestIndoor.co2Ppm !== null ? ` · CO2 ${latestIndoor.co2Ppm} ppm` : ""
      }`;
    }

    const sourceControlAdvice: string[] = [];
    if (room.roomType === "kitchen" || room.cookingExposure === "high" || room.cookingExposure === "moderate") {
      sourceControlAdvice.push(
        "Turn on your range hood / exhaust fan before lighting the stove and keep it running 10–15 minutes after cooking."
      );
      sourceControlAdvice.push("Cover pots when boiling or simmering and prefer lower-smoke cooking methods during smog days.");
    }
    if (room.indoorSources.some((s) => /incense|candle|smoke|tobacco/i.test(s))) {
      sourceControlAdvice.push("Pause candles, incense, or indoor smoke sources—they raise fine particles rapidly indoors.");
    }
    if (sourceControlAdvice.length === 0) {
      sourceControlAdvice.push("Avoid aerosol sprays and damp-mop or HEPA-vacuum weekly instead of dry sweeping.");
    }

    let ventilationAdvice: string;
    if (!room.hasWindows || room.ventilationType === "limited") {
      ventilationAdvice =
        "This room has limited window ventilation. Keep interior doors open to cleaner rooms or use mechanical/filtered circulation.";
    } else if (outdoorHigh) {
      ventilationAdvice =
        "Outdoor air is currently elevated—keep exterior windows closed and rely on interior filtration or brief ventilation only if indoor smoke/CO2 builds up.";
    } else {
      ventilationAdvice =
        "Outdoor air is currently suitable for a 15-minute cross-breeze to refresh indoor air and lower CO2.";
    }

    let filtrationAdvice: string;
    if (room.hasPurifier || roomPurifier) {
      filtrationAdvice = roomPurifier
        ? `Run ${roomPurifier.modelName} (${roomPurifier.filterType}) continuously on auto/medium when occupied${
            roomPurifier.roomCoverageSqm < room.sizeSqm
              ? ` (Note: purifier coverage ${roomPurifier.roomCoverageSqm} m² is smaller than this ${room.sizeSqm} m² room, so place it near beds/desks).`
              : "."
          }`
        : "Run your HEPA air purifier with doors/windows closed during outdoor pollution peaks.";
    } else {
      filtrationAdvice =
        "No air purifier registered for this room. Focus on keeping dusty fabrics washed and closing windows during traffic/smog spikes.";
    }

    let purifierMaintenanceNote: string | null = null;
    if (roomPurifier) {
      const installedMs = Date.parse(roomPurifier.installedAt);
      const dueMs = installedMs + roomPurifier.manufacturerIntervalDays * 86400_000;
      const daysLeft = Math.ceil((dueMs - Date.now()) / 86400_000);
      purifierMaintenanceNote =
        daysLeft <= 0
          ? `Filter check due (${Math.abs(daysLeft)} day(s) past the ${roomPurifier.manufacturerIntervalDays}-day manufacturer schedule).`
          : `Next manufacturer-scheduled filter check in ${daysLeft} day(s) (${new Date(dueMs).toLocaleDateString()}).`;
    }

    return {
      roomId: room.id,
      roomName: room.name,
      measuredIndoorPm25,
      measurementLabel,
      ventilationAdvice,
      sourceControlAdvice,
      filtrationAdvice,
      purifierMaintenanceNote,
    };
  });
}

export {
  buildCommunityAdvisoryText,
  buildEventHistoryFromSnapshot,
  buildReadinessScorecard,
  generateSustainableChoices,
} from "@/lib/safety/insights-helpers";
