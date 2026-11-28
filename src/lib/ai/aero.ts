import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { findBetterTimeWindows } from "@/lib/safety/engine";
import type {
  ChatStructuredResponse,
  EnvironmentalSnapshot,
  ExplanationStyle,
  FamilyActivity,
  FamilyMember,
  HomeRoom,
  IndoorReading,
  SafetyRecommendation,
} from "@/types/domain";

const geminiPayloadSchema = z.object({
  headline: z.string().min(3).max(160),
  directAnswer: z.string().min(10).max(900),
  recommendedActions: z.array(z.string().min(3).max(240)).min(1).max(5),
  whyAndEvidence: z.array(z.string().min(3).max(260)).min(1).max(5),
  uncertaintyAndLimits: z.string().min(5).max(400),
});

export interface AeroContext {
  snapshot: EnvironmentalSnapshot;
  members: FamilyMember[];
  activities: FamilyActivity[];
  rooms: HomeRoom[];
  indoorReadings: IndoorReading[];
  recommendations: SafetyRecommendation[];
}

/**
 * Post-generation validation to ensure the LLM never violates deterministic safety rules.
 */
export function validateAiOutputAgainstRules(
  payload: z.infer<typeof geminiPayloadSchema>,
  context: AeroContext
): { valid: boolean; sanitized: z.infer<typeof geminiPayloadSchema>; violations: string[] } {
  const violations: string[] = [];
  const combined = `${payload.headline} ${payload.directAnswer} ${payload.recommendedActions.join(" ")}`.toLowerCase();

  // 1. Never guarantee safety
  if (/(100% safe|completely safe|guaranteed safe|zero risk)/i.test(combined)) {
    violations.push("Removed unverified safety guarantee.");
    payload.directAnswer = payload.directAnswer.replace(
      /(100% safe|completely safe|guaranteed safe|zero risk)/gi,
      "relatively lower-exposure"
    );
  }

  // 2. Never diagnose diseases
  if (/(you have asthma|diagnos|prescribe|take medication|inhaler dose)/i.test(combined)) {
    violations.push("Added non-medical disclaimer.");
    payload.uncertaintyAndLimits = `${payload.uncertaintyAndLimits} Note: AEROGUARD does not diagnose or treat medical conditions; consult a clinician for personal health advice.`;
  }

  // 3. Never claim indoor air quality from outdoor readings when no indoor readings exist
  if (context.indoorReadings.length === 0 && /your indoor (pm2\.5|aqi|air quality) is \d+/i.test(combined)) {
    violations.push("Clarified lack of indoor sensor data.");
    payload.uncertaintyAndLimits =
      "No indoor air sensor is connected—outdoor measurements cannot tell us your exact indoor pollutant levels.";
  }

  // 4. Never override severe emergency guidance
  if (context.snapshot.isSevereEvent && /(great day for outdoor|go run outside|open all windows now)/i.test(combined)) {
    violations.push("Blocked advice contradicting severe pollution advisory.");
    return { valid: false, sanitized: payload, violations };
  }

  return { valid: true, sanitized: payload, violations };
}

/**
 * Deterministic structured response used when GEMINI_API_KEY is unset, fails, or is blocked by safety validator.
 */
export function buildDeterministicAeroAnswer(
  question: string,
  style: ExplanationStyle,
  context: AeroContext
): ChatStructuredResponse {
  const q = question.toLowerCase();
  const { snapshot, members, activities, rooms, indoorReadings, recommendations } = context;
  const reading = snapshot.current;
  const betterTime = findBetterTimeWindows(snapshot);
  const aqiText =
    reading.aqi.value !== null
      ? `${reading.aqi.category} (AQI ${reading.aqi.value} on ${reading.aqi.standardLabel}${
          reading.pollutants.pm25 !== null ? `, PM2.5 ${reading.pollutants.pm25} µg/m³` : ""
        })`
      : "currently unavailable";

  const obsKind =
    reading.observationType === "observed_station"
      ? `nearby monitoring station (${reading.station?.name ?? "local station"})`
      : reading.observationType === "modelled_estimate"
      ? "atmospheric forecast/model estimate (Open-Meteo)"
      : "no active provider";

  const agePrefix =
    style === "child"
      ? "Let's check the air outside like weather detectives! "
      : style === "detailed"
      ? `Based on ${obsKind} updated ${reading.measuredAt ? new Date(reading.measuredAt).toLocaleString() : "recently"}: `
      : "";

  let headline = `Here is what today's air means for your family`;
  let directAnswer = `${agePrefix}In ${snapshot.location.city}, outdoor air is ${aqiText}. `;
  let actions = recommendations.slice(0, 3).map((r) => r.actionSummary);

  if (/diagnos|asthma|copd|inhaler|medicine|medication|prescribe|medical|disease|doctor/i.test(q)) {
    headline = "Environmental info (not medical advice)";
    directAnswer =
      `${agePrefix}AEROGUARD cannot diagnose medical conditions, assess personal health risk, or recommend medications. ` +
      `For personal symptoms or medical decisions, please consult a qualified healthcare professional. ` +
      `Objectively, outdoor air in ${snapshot.location.city} is ${aqiText}.`;
  } else if (/window|open|ventilat|indoor|purifier|cook/i.test(q)) {
    headline = "Indoor air & window guidance";
    const hasSensor = indoorReadings.length > 0;
    const outdoorElevated =
      reading.aqi.severityLevel === "sensitive" ||
      reading.aqi.severityLevel === "unhealthy" ||
      reading.aqi.severityLevel === "very_unhealthy" ||
      reading.aqi.severityLevel === "severe";

    directAnswer =
      `${agePrefix}Outdoor air is ${aqiText}. ` +
      (outdoorElevated
        ? "Keeping exterior windows closed right now helps stop outdoor particles from drifting inside. "
        : "Outdoor conditions are mild enough for a brief 15-minute cross-breeze if indoor air feels stuffy. ") +
      (hasSensor
        ? `Your latest indoor sensor reading shows PM2.5 at ${indoorReadings[0].pm25 ?? "N/A"} µg/m³.`
        : "Because no indoor sensor is connected, we cannot measure your exact indoor air—focus on running your kitchen exhaust while cooking and using a HEPA purifier if you have one.");

    actions = [
      outdoorElevated ? "Keep outdoor-facing windows closed during peak smog hours." : "Open two windows briefly for cross-ventilation after cooking.",
      "Run your kitchen exhaust hood before and 10–15 minutes after stove cooking.",
      rooms.some((r) => r.hasPurifier)
        ? "Keep your air purifier running on auto or medium in occupied rooms."
        : "Avoid indoor smoke (candles/incense) and damp-wipe dusty surfaces.",
    ];
  } else if (/pm2\.5|pm25|what is|pollutant|aqi/i.test(q)) {
    headline = style === "child" ? "What is PM2.5? Tiny invisible dust!" : "Understanding PM2.5 & your local AQI";
    directAnswer =
      style === "child"
        ? "PM2.5 are super tiny dust specks floating in the air—much smaller than a single strand of hair! Because they are so small, they can tickle our lungs when there are lots of them outside. That's why we check the air before big outdoor games!"
        : style === "detailed"
        ? `PM2.5 refers to fine particulate matter 2.5 micrometers or smaller in diameter (measured in µg/m³). Today in ${snapshot.location.city}, PM2.5 is ${
            reading.pollutants.pm25 ?? "unavailable"
          } µg/m³ and ${reading.aqi.standardLabel} reports ${aqiText}. WHO's 24-hour health guideline for PM2.5 is 15 µg/m³ (kept separate from regional AQI bands).`
        : `PM2.5 are tiny particles in the air from traffic, smoke, and dust that are small enough to breathe deep into your lungs. Today in ${snapshot.location.city}, air is ${aqiText}.`;
  } else if (/play|outside|walk|football|sport|better time|when/i.test(q)) {
    headline = "Outdoor timing & family activity guidance";
    const childMembers = members.filter((m) => m.ageGroup === "child" || m.ageGroup === "older_adult");
    const outdoorActs = activities.filter((a) => a.isOutdoor);
    directAnswer =
      `${agePrefix}Current conditions in ${snapshot.location.city} are ${aqiText}. ` +
      (snapshot.isSevereEvent
        ? "Because pollution is in a severe/high band, it is best to move active outdoor play indoors today. "
        : reading.aqi.severityLevel === "sensitive" || reading.aqi.severityLevel === "unhealthy"
        ? `For ${childMembers.length > 0 ? childMembers.map((m) => m.name).join(", ") : "children and sensitive family members"}, keep outdoor play shorter and lower-intensity. `
        : "Current conditions allow normal outdoor play with standard breaks. ") +
      (betterTime.available && betterTime.windowLabel
        ? `Modelled forecasts suggest relatively lighter air around ${betterTime.windowLabel} (${betterTime.expectedCategory}), though this is an estimate rather than a guarantee.`
        : betterTime.explanation);

    if (outdoorActs.length > 0) {
      actions = [
        ...outdoorActs.slice(0, 2).map((a) => `Review "${a.title}" scheduled at ${a.scheduledStart}.`),
        "Re-check live readings 30 minutes before heading outside.",
      ];
    }
  } else if (/commute|travel|bus|car|bike|cycle/i.test(q)) {
    headline = "Lower-exposure & lower-emission commute tips";
    const highPol = snapshot.isSevereEvent || reading.aqi.severityLevel === "unhealthy";
    directAnswer =
      `${agePrefix}With conditions at ${aqiText}, ` +
      (highPol
        ? "prioritize personal protection: enclosed public transit or shared car rides reduce roadside breathing exposure compared to cycling alongside traffic."
        : "you can batch errands, avoid engine idling, or take quieter residential routes away from main roads.");
    actions = [
      highPol ? "Choose metro/bus or carpool with recirculate mode in heavy traffic." : "Use public transit or combine errands into one trip.",
      "Switch off your engine while parked or waiting at school pickups.",
    ];
  } else {
    directAnswer += recommendations[0]?.actionSummary ?? "Check your daily family checklist for tailored next steps.";
  }

  const evidence: string[] = [
    `Source: ${reading.providerName} (${reading.observationType.replace("_", " ")})`,
    `Standard: ${reading.aqi.standardLabel} — ${reading.aqi.category}${
      reading.aqi.value !== null ? ` (${reading.aqi.value})` : ""
    }`,
    reading.measuredAt
      ? `Observed/Modelled timestamp: ${new Date(reading.measuredAt).toLocaleString()}`
      : "Timestamp unavailable",
  ];
  if (reading.aqi.whoExceedanceNotes.length > 0) {
    evidence.push(reading.aqi.whoExceedanceNotes[0]);
  }

  return {
    headline,
    directAnswer,
    recommendedActions: actions.length > 0 ? actions : ["Refresh readings and check your Home Air Coach checklist."],
    whyAndEvidence: evidence,
    uncertaintyAndLimits: `${reading.confidenceReason} Indoor air is never inferred from outdoor readings alone, and forecasts are estimates rather than safety guarantees.`,
    explanationStyle: style,
    aiProvider: "deterministic_fallback",
  };
}

/**
 * Ask Aero AI: grounds Gemini strictly in validated household + environmental context,
 * validates the structured JSON output against safety rules, and falls back gracefully.
 */
export async function askAeroAssistant(params: {
  question: string;
  style: ExplanationStyle;
  context: AeroContext;
}): Promise<ChatStructuredResponse> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return buildDeterministicAeroAnswer(params.question, params.style, params.context);
  }

  const configuredModel = process.env.GEMINI_MODEL?.trim() || "gemini-flash-latest";
  const candidateModels = Array.from(
    new Set([configuredModel, "gemini-flash-latest", "gemini-flash-lite-latest", "gemini-3.5-flash"])
  );
  const { snapshot, members, activities, rooms, indoorReadings, recommendations } = params.context;

  const systemPrompt = [
    "You are Aero, AEROGUARD's friendly, trustworthy family air-protection assistant.",
    "STRICT SAFETY & HONESTY RULES:",
    "1. Use ONLY the provided JSON environmental readings, units, timestamps, family profiles, rooms, and deterministic safety recommendations.",
    "2. Never invent numbers, stations, or safe-time guarantees. Distinguish measured station data from modelled forecasts.",
    "3. Never diagnose medical conditions or override severe public-health advisories.",
    "4. Never claim indoor air quality from outdoor readings alone; if indoorReadings is empty, state that no indoor sensor is connected.",
    `5. Match explanationStyle="${params.style}": simple (everyday parent language), detailed (include pollutant µg/m³ & WHO comparison), or child (warm, clear, age-appropriate analogies).`,
    "Return ONLY valid JSON with keys: headline, directAnswer, recommendedActions (string[]), whyAndEvidence (string[]), uncertaintyAndLimits.",
  ].join("\n");

  const groundedPayload = {
    question: params.question,
    explanationStyle: params.style,
    location: snapshot.location,
    currentReading: snapshot.current,
    weatherContext: snapshot.weather ?? null,
    isSevereEvent: snapshot.isSevereEvent,
    officialAdvisoryNote: snapshot.officialAdvisoryNote,
    hourlyForecastSample: snapshot.hourlyForecast.slice(0, 8),
    familyMembers: members.map((m) => ({
      name: m.name,
      ageGroup: m.ageGroup,
      outdoorExposure: m.outdoorExposure,
      sensitivities: m.sensitivities,
    })),
    scheduledActivities: activities,
    rooms,
    indoorReadings: indoorReadings.slice(0, 5),
    deterministicRecommendations: recommendations.slice(0, 5),
  };

  try {
    const ai = new GoogleGenAI({ apiKey });
    for (const model of candidateModels) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: [
            {
              role: "user",
              parts: [{ text: `${systemPrompt}\n\nCONTEXT:\n${JSON.stringify(groundedPayload)}` }],
            },
          ],
          config: {
            responseMimeType: "application/json",
            temperature: 0.2,
          },
        });

        const rawText = response.text?.trim();
        if (!rawText) continue;

        const parsedJson = JSON.parse(rawText);
        const parsed = geminiPayloadSchema.safeParse(parsedJson);
        if (!parsed.success) continue;

        const checked = validateAiOutputAgainstRules(parsed.data, params.context);
        if (!checked.valid) {
          return buildDeterministicAeroAnswer(params.question, params.style, params.context);
        }

        return {
          ...checked.sanitized,
          explanationStyle: params.style,
          aiProvider: "gemini",
        };
      } catch {
        // Try next available Gemini model on transient 503/404 before deterministic fallback
      }
    }
    return buildDeterministicAeroAnswer(params.question, params.style, params.context);
  } catch {
    return buildDeterministicAeroAnswer(params.question, params.style, params.context);
  }
}
