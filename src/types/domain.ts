export type ExplanationStyle = "simple" | "detailed" | "child";
export type AqiStandard = "US_EPA" | "INDIA_CPCB" | "EU_EAQI";
export type AgeGroup = "child" | "teen" | "adult" | "older_adult";
export type MemberRole = "guardian" | "member";
export type ExposureLevel = "low" | "moderate" | "high";
export type NotificationChannel = "in_app" | "digest" | "muted";
export type ObservationType = "observed_station" | "modelled_estimate" | "unavailable";
export type ConfidenceLevel = "high" | "medium" | "low" | "unavailable";

export interface UserAccount {
  id: string;
  email: string;
  passwordHash?: string;
  displayName: string;
  preferredExplanationStyle: ExplanationStyle;
  preferredLocale: string;
  createdAt: string;
}

export interface Household {
  id: string;
  name: string;
  createdBy: string;
  inviteCode: string;
  pollutionEventAcknowledgedAt?: string | null;
  createdAt: string;
}

export interface HouseholdMembership {
  id: string;
  householdId: string;
  userId: string;
  role: MemberRole;
  joinedAt: string;
}

export interface FamilyMember {
  id: string;
  householdId: string;
  linkedUserId?: string | null;
  name: string;
  ageGroup: AgeGroup;
  role: MemberRole;
  managedByGuardian: boolean;
  dailyActivities: string[];
  outdoorExposure: ExposureLevel;
  sensitivities: string[]; // voluntarily declared, never medical diagnoses
  notificationEnabled: boolean;
  notificationChannel: NotificationChannel;
  avatarColor: string;
  createdAt: string;
}

export interface HouseholdLocation {
  id: string;
  householdId: string;
  label: string;
  city: string;
  region?: string | null;
  countryCode: string;
  latitude: number;
  longitude: number;
  aqiStandard: AqiStandard;
  isPrimary: boolean;
  createdAt: string;
}

export interface PollutantConcentrations {
  pm25: number | null; // µg/m³
  pm10: number | null; // µg/m³
  no2: number | null; // µg/m³
  o3: number | null; // µg/m³
  co: number | null; // µg/m³
  so2: number | null; // µg/m³
}

export interface DerivedAqi {
  value: number | null;
  scaleMax: number;
  standard: AqiStandard;
  standardLabel: string;
  category: string;
  severityLevel: "good" | "moderate" | "sensitive" | "unhealthy" | "very_unhealthy" | "severe" | "unavailable";
  dominantPollutant: keyof PollutantConcentrations | null;
  whoExceedanceNotes: string[];
}

export interface MonitoringStationInfo {
  id: string;
  name: string;
  providerId: string;
  latitude: number;
  longitude: number;
  distanceKm: number;
  parameters: string[];
  lastSeenAt: string | null;
}

export interface EnvironmentalReading {
  id: string;
  providerId: string;
  providerName: string;
  observationType: ObservationType;
  measuredAt: string | null;
  fetchedAt: string;
  freshnessMinutes: number | null;
  station: MonitoringStationInfo | null;
  pollutants: PollutantConcentrations;
  aqi: DerivedAqi;
  confidence: ConfidenceLevel;
  confidenceReason: string;
  warnings: string[];
}

export interface ForecastPoint {
  forecastFor: string; // ISO timestamp
  providerId: string;
  pollutants: PollutantConcentrations;
  aqi: DerivedAqi;
  confidence: "medium" | "low";
}

export interface HistoricalPoint {
  timestamp: string;
  pm25: number | null;
  pm10: number | null;
  aqiValue: number | null;
  sourceLabel: string;
}

export interface WeatherContext {
  temperatureC: number | null;
  relativeHumidityPct: number | null;
  windSpeedKmh: number | null;
  windDirectionDeg: number | null;
  precipitationMm: number | null;
  dispersionNote: string;
  measuredAt: string | null;
  providerName: string;
}

export interface EnvironmentalSnapshot {
  location: HouseholdLocation;
  current: EnvironmentalReading;
  weather?: WeatherContext | null;
  hourlyForecast: ForecastPoint[];
  historicalTrend: HistoricalPoint[];
  nearbyStations: MonitoringStationInfo[];
  providerErrors: { provider: string; message: string }[];
  isSevereEvent: boolean;
  officialAdvisoryNote: string | null;
}

export type ActivityCategory =
  | "morning_walk"
  | "school_commute"
  | "office_commute"
  | "outdoor_sports"
  | "shopping"
  | "exercise"
  | "other";

export type ActivityStatus = "planned" | "adjusted" | "moved_indoors" | "completed" | "dismissed";

export interface FamilyActivity {
  id: string;
  householdId: string;
  memberId: string;
  title: string;
  category: ActivityCategory;
  scheduledStart: string; // "HH:MM"
  durationMinutes: number;
  isOutdoor: boolean;
  isRecurring: boolean;
  recurrenceDays: string[];
  isEnabled: boolean;
  status: ActivityStatus;
  suggestedTime?: string | null;
  suggestedNote?: string | null;
  createdAt: string;
}

export interface EvidenceItem {
  evidenceType: "observation" | "forecast" | "profile" | "room_config" | "official_guideline";
  label: string;
  value: string;
  source: string;
  observedAt: string | null;
}

export interface SafetyRecommendation {
  id: string;
  householdId: string;
  memberId: string | null;
  memberName?: string;
  roomId?: string | null;
  activityId?: string | null;
  category: "outdoor" | "indoor" | "commute" | "sustainable" | "emergency";
  priority: "urgent" | "high" | "moderate" | "low";
  title: string;
  actionSummary: string;
  whyItMatters: string;
  ruleVersion: string;
  status: "active" | "accepted" | "completed" | "dismissed";
  reassessAt: string | null;
  evidence: EvidenceItem[];
  createdAt: string;
}

export type RoomType = "bedroom" | "living_room" | "kitchen" | "childrens_room" | "study_room" | "other";
export type VentilationType = "natural_windows" | "exhaust_fan" | "mechanical_hvac" | "limited";

export interface HomeRoom {
  id: string;
  householdId: string;
  name: string;
  roomType: RoomType;
  sizeSqm: number;
  ventilationType: VentilationType;
  hasWindows: boolean;
  indoorSources: string[];
  cookingExposure: "none" | "low" | "moderate" | "high";
  hasPurifier: boolean;
  createdAt: string;
}

export interface IndoorReading {
  id: string;
  householdId: string;
  roomId: string;
  sourceKind: "esp32_sensor" | "manual_sensor" | "user_observation";
  sensorDeviceId?: string | null;
  pm25: number | null;
  pm10: number | null;
  co2Ppm: number | null;
  humidityPct: number | null;
  measuredAt: string;
}

export interface PurifierDevice {
  id: string;
  householdId: string;
  roomId: string | null;
  modelName: string;
  filterType: string;
  roomCoverageSqm: number;
  installedAt: string; // YYYY-MM-DD
  manufacturerIntervalDays: number;
  notes?: string | null;
  createdAt: string;
}

export interface BroadcastMessage {
  id: string;
  householdId: string;
  senderName: string;
  title: string;
  message: string;
  kind: "broadcast" | "air_alert" | "maintenance";
  recipientMemberIds: string[];
  acknowledgedBy: string[];
  completedBy: string[];
  createdAt: string;
}

export interface ActionLog {
  id: string;
  householdId: string;
  memberId?: string | null;
  actionKind: "recommendation_completed" | "activity_modified" | "indoor_improvement" | "sustainable_choice" | "readiness_check";
  title: string;
  impactCategory: "personal_protection" | "emissions_reduction";
  estimatedCo2SavedKg: number | null;
  assumptions: string | null;
  loggedAt: string;
}

export interface ConsentRecord {
  id: string;
  userId: string;
  householdId: string;
  consentType: "household_data" | "child_profile_guardian" | "location_lookup" | "notifications";
  granted: boolean;
  grantedAt: string;
}

export interface ChatStructuredResponse {
  headline: string;
  directAnswer: string;
  recommendedActions: string[];
  whyAndEvidence: string[];
  uncertaintyAndLimits: string;
  explanationStyle: ExplanationStyle;
  aiProvider: "gemini" | "deterministic_fallback";
}

export interface ChatMessage {
  id: string;
  sessionId: string;
  role: "user" | "assistant";
  content: string;
  structuredPayload?: ChatStructuredResponse | null;
  createdAt: string;
}

export interface ReadinessItem {
  key: string;
  label: string;
  description: string;
  completed: boolean;
}

export interface AirEventHistoryItem {
  id: string;
  householdId: string;
  recordedAt: string;
  locationLabel: string;
  aqiValue: number | null;
  aqiStandard: AqiStandard;
  category: string;
  changeNote: string;
  sourceName: string;
}
