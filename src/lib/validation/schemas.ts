import { z } from "zod";

export const explanationStyleSchema = z.enum(["simple", "detailed", "child"]);
export const aqiStandardSchema = z.enum(["US_EPA", "INDIA_CPCB", "EU_EAQI"]);
export const ageGroupSchema = z.enum(["child", "teen", "adult", "older_adult"]);
export const memberRoleSchema = z.enum(["guardian", "member"]);
export const exposureLevelSchema = z.enum(["low", "moderate", "high"]);
export const notificationChannelSchema = z.enum(["in_app", "digest", "muted"]);

export const signUpSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(6, "Password must be at least 6 characters."),
  displayName: z.string().trim().min(1, "Name is required.").max(60),
});

export const signInSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

export const createHouseholdSchema = z.object({
  name: z.string().trim().min(2, "Household name must be at least 2 characters.").max(80),
});

export const joinHouseholdSchema = z.object({
  inviteCode: z.string().trim().min(4, "Enter a valid invite code.").max(20),
});

export const locationInputSchema = z.object({
  label: z.string().trim().min(1, "Location label is required.").max(80),
  city: z.string().trim().min(1, "City is required.").max(80),
  region: z.string().trim().max(80).optional().nullable(),
  countryCode: z.string().trim().min(2).max(3).toUpperCase(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  aqiStandard: aqiStandardSchema.optional(),
});

export const familyMemberInputSchema = z.object({
  name: z.string().trim().min(1, "Name or nickname is required.").max(50),
  ageGroup: ageGroupSchema,
  role: memberRoleSchema.default("member"),
  dailyActivities: z.array(z.string().trim().max(60)).max(10).default([]),
  outdoorExposure: exposureLevelSchema.default("moderate"),
  sensitivities: z.array(z.string().trim().max(60)).max(8).default([]),
  notificationEnabled: z.boolean().default(true),
  notificationChannel: notificationChannelSchema.default("in_app"),
  avatarColor: z.string().trim().max(20).optional(),
});

export const activityInputSchema = z.object({
  memberId: z.string().min(1, "Select a family member."),
  title: z.string().trim().min(2, "Activity title is required.").max(80),
  category: z.enum([
    "morning_walk",
    "school_commute",
    "office_commute",
    "outdoor_sports",
    "shopping",
    "exercise",
    "other",
  ]),
  scheduledStart: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM time format."),
  durationMinutes: z.number().int().min(5).max(480).default(45),
  isOutdoor: z.boolean().default(true),
  isRecurring: z.boolean().default(false),
  recurrenceDays: z.array(z.string().max(12)).max(7).default([]),
  isEnabled: z.boolean().default(true),
});

export const activityPatchSchema = z.object({
  status: z.enum(["planned", "adjusted", "moved_indoors", "completed", "dismissed"]).optional(),
  scheduledStart: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  isOutdoor: z.boolean().optional(),
  isEnabled: z.boolean().optional(),
  title: z.string().trim().min(2).max(80).optional(),
});

export const roomInputSchema = z.object({
  name: z.string().trim().min(1, "Room name is required.").max(60),
  roomType: z.enum(["bedroom", "living_room", "kitchen", "childrens_room", "study_room", "other"]),
  sizeSqm: z.number().int().min(4).max(250).default(18),
  ventilationType: z.enum(["natural_windows", "exhaust_fan", "mechanical_hvac", "limited"]),
  hasWindows: z.boolean().default(true),
  indoorSources: z.array(z.string().trim().max(50)).max(10).default([]),
  cookingExposure: z.enum(["none", "low", "moderate", "high"]).default("low"),
  hasPurifier: z.boolean().default(false),
});

export const indoorReadingInputSchema = z.object({
  roomId: z.string().min(1),
  sourceKind: z.enum(["esp32_sensor", "manual_sensor", "user_observation"]),
  sensorDeviceId: z.string().trim().max(60).optional().nullable(),
  pm25: z.number().min(0).max(2000).optional().nullable(),
  pm10: z.number().min(0).max(3000).optional().nullable(),
  co2Ppm: z.number().min(250).max(10000).optional().nullable(),
  humidityPct: z.number().min(0).max(100).optional().nullable(),
});

export const purifierInputSchema = z.object({
  roomId: z.string().optional().nullable(),
  modelName: z.string().trim().min(2, "Model name is required.").max(80),
  filterType: z.string().trim().min(2, "Filter type is required.").max(60),
  roomCoverageSqm: z.number().int().min(5).max(300).default(25),
  installedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD date format."),
  manufacturerIntervalDays: z.number().int().min(14).max(1095),
  notes: z.string().trim().max(240).optional().nullable(),
});

export const broadcastInputSchema = z.object({
  title: z.string().trim().min(2, "Title is required.").max(100),
  message: z.string().trim().min(3, "Message is required.").max(500),
  kind: z.enum(["broadcast", "air_alert", "maintenance"]).default("broadcast"),
  recipientMemberIds: z.array(z.string()).default([]),
});

export const actionLogInputSchema = z.object({
  memberId: z.string().optional().nullable(),
  actionKind: z.enum([
    "recommendation_completed",
    "activity_modified",
    "indoor_improvement",
    "sustainable_choice",
    "readiness_check",
  ]),
  title: z.string().trim().min(2).max(140),
  impactCategory: z.enum(["personal_protection", "emissions_reduction"]),
  estimatedCo2SavedKg: z.number().min(0).max(500).optional().nullable(),
  assumptions: z.string().trim().max(300).optional().nullable(),
});

export const chatRequestSchema = z.object({
  sessionId: z.string().optional().nullable(),
  message: z.string().trim().min(1, "Please enter a question.").max(1000),
  explanationStyle: explanationStyleSchema.default("simple"),
});

export const routePlannerSchema = z.object({
  startQuery: z.string().trim().min(2),
  endQuery: z.string().trim().min(2),
  mode: z.enum(["walking", "cycling", "driving", "transit"]),
});

export const consentInputSchema = z.object({
  consentType: z.enum([
    "household_data",
    "child_profile_guardian",
    "location_lookup",
    "notifications",
  ]),
  granted: z.boolean(),
});

export const userPreferencesPatchSchema = z.object({
  displayName: z.string().trim().min(1).max(60).optional(),
  preferredExplanationStyle: explanationStyleSchema.optional(),
  preferredLocale: z.string().trim().min(2).max(16).optional(),
});

export const householdActionSchema = z.union([
  z.object({
    action: z.literal("switch"),
    householdId: z.string().min(1, "Household ID is required."),
  }),
  z.object({
    action: z.literal("seed_demo"),
  }),
  z.object({
    action: z.literal("join"),
    inviteCode: z.string().trim().min(4, "Enter a valid invite code.").max(20),
  }),
  createHouseholdSchema.extend({
    action: z.undefined().optional(),
  }),
]);

export const readinessToggleSchema = z.object({
  readinessKey: z.string().trim().min(1).max(80),
});
