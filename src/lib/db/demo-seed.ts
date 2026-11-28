/**
 * Shared demo household fixture definitions reused by both local JSON and Supabase repositories.
 */

export const DEMO_LOCATION_SPEC = {
  label: "New Delhi, India",
  city: "New Delhi",
  region: "Delhi",
  countryCode: "IN",
  latitude: 28.6139,
  longitude: 77.209,
  aqiStandard: "INDIA_CPCB" as const,
};

export function getDemoMemberSpecs(displayName: string) {
  return [
    {
      name: displayName,
      ageGroup: "adult" as const,
      role: "guardian" as const,
      managedByGuardian: false,
      dailyActivities: ["Work commute", "Grocery errands"],
      outdoorExposure: "moderate" as const,
      sensitivities: [] as string[],
      notificationChannel: "in_app" as const,
      avatarColor: "#DDF3E5",
      isPrimaryAccount: true,
    },
    {
      name: "Aarav",
      ageGroup: "child" as const,
      role: "member" as const,
      managedByGuardian: true,
      dailyActivities: ["School bus", "Football practice"],
      outdoorExposure: "high" as const,
      sensitivities: ["Dust / seasonal sensitivity"],
      notificationChannel: "in_app" as const,
      avatarColor: "#DCEEFF",
      isPrimaryAccount: false,
    },
    {
      name: "Dadi (Grandma)",
      ageGroup: "older_adult" as const,
      role: "member" as const,
      managedByGuardian: false,
      dailyActivities: ["Morning park walk"],
      outdoorExposure: "moderate" as const,
      sensitivities: ["Sensitive to winter smog"],
      notificationChannel: "digest" as const,
      avatarColor: "#EAE3FA",
      isPrimaryAccount: false,
    },
  ];
}

export const DEMO_ROOM_SPECS = [
  {
    name: "Living Room",
    roomType: "living_room" as const,
    sizeSqm: 26,
    ventilationType: "natural_windows" as const,
    hasWindows: true,
    indoorSources: [] as string[],
    cookingExposure: "low" as const,
    hasPurifier: true,
  },
  {
    name: "Kitchen",
    roomType: "kitchen" as const,
    sizeSqm: 14,
    ventilationType: "exhaust_fan" as const,
    hasWindows: true,
    indoorSources: ["Gas stove cooking"],
    cookingExposure: "high" as const,
    hasPurifier: false,
  },
  {
    name: "Aarav's Room",
    roomType: "childrens_room" as const,
    sizeSqm: 16,
    ventilationType: "natural_windows" as const,
    hasWindows: true,
    indoorSources: [] as string[],
    cookingExposure: "none" as const,
    hasPurifier: true,
  },
];

export const DEMO_ACTIVITY_SPECS = [
  {
    memberIndex: 2,
    title: "Morning Walk",
    category: "morning_walk" as const,
    scheduledStart: "07:00",
    durationMinutes: 40,
    isOutdoor: true,
    isRecurring: true,
    recurrenceDays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  },
  {
    memberIndex: 1,
    title: "Football Practice",
    category: "outdoor_sports" as const,
    scheduledStart: "17:00",
    durationMinutes: 60,
    isOutdoor: true,
    isRecurring: true,
    recurrenceDays: ["Mon", "Wed", "Fri"],
  },
  {
    memberIndex: 0,
    title: "Office Commute",
    category: "office_commute" as const,
    scheduledStart: "08:45",
    durationMinutes: 45,
    isOutdoor: false,
    isRecurring: true,
    recurrenceDays: ["Mon", "Tue", "Wed", "Thu", "Fri"],
  },
];

export function getDemoPurifierSpec() {
  return {
    modelName: "HEPA H13 Family Purifier",
    filterType: "True HEPA H13 + Activated Carbon",
    roomCoverageSqm: 32,
    installedAt: new Date(Date.now() - 120 * 86400_000).toISOString().slice(0, 10),
    manufacturerIntervalDays: 180,
    notes: "Manufacturer suggests checking pre-filter monthly in winter smog season.",
  };
}
