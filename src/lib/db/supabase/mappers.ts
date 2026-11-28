import crypto from "node:crypto";
import type {
  ActionLog,
  BroadcastMessage,
  ConsentRecord,
  ExplanationStyle,
  FamilyActivity,
  FamilyMember,
  HomeRoom,
  Household,
  HouseholdLocation,
  IndoorReading,
  PurifierDevice,
  UserAccount,
} from "@/types/domain";

export function makeInviteCode(): string {
  return `AG-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}

export function mapUser(row: Record<string, unknown>): UserAccount {
  return {
    id: String(row.id),
    email: String(row.email),
    displayName: String(row.display_name),
    preferredExplanationStyle: row.preferred_explanation_style as ExplanationStyle,
    preferredLocale: String(row.preferred_locale ?? "en"),
    createdAt: String(row.created_at),
  };
}

export function mapHousehold(row: Record<string, unknown>): Household {
  return {
    id: String(row.id),
    name: String(row.name),
    createdBy: String(row.created_by),
    inviteCode: String(row.invite_code),
    pollutionEventAcknowledgedAt: (row.pollution_event_acknowledged_at as string | null) ?? null,
    createdAt: String(row.created_at),
  };
}

export function mapMember(row: Record<string, unknown>): FamilyMember {
  return {
    id: String(row.id),
    householdId: String(row.household_id),
    linkedUserId: (row.linked_user_id as string | null) ?? null,
    name: String(row.name),
    ageGroup: row.age_group as FamilyMember["ageGroup"],
    role: row.role as FamilyMember["role"],
    managedByGuardian: Boolean(row.managed_by_guardian),
    dailyActivities: (row.daily_activities as string[]) ?? [],
    outdoorExposure: row.outdoor_exposure as FamilyMember["outdoorExposure"],
    sensitivities: (row.sensitivities as string[]) ?? [],
    notificationEnabled: Boolean(row.notification_enabled),
    notificationChannel: row.notification_channel as FamilyMember["notificationChannel"],
    avatarColor: String(row.avatar_color ?? "#DDF3E5"),
    createdAt: String(row.created_at),
  };
}

export function mapLocation(row: Record<string, unknown>): HouseholdLocation {
  return {
    id: String(row.id),
    householdId: String(row.household_id),
    label: String(row.label),
    city: String(row.city),
    region: (row.region as string | null) ?? null,
    countryCode: String(row.country_code),
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    aqiStandard: row.aqi_standard as HouseholdLocation["aqiStandard"],
    isPrimary: Boolean(row.is_primary),
    createdAt: String(row.created_at),
  };
}

export function mapActivity(row: Record<string, unknown>): FamilyActivity {
  return {
    id: String(row.id),
    householdId: String(row.household_id),
    memberId: String(row.member_id),
    title: String(row.title),
    category: row.category as FamilyActivity["category"],
    scheduledStart: String(row.scheduled_start),
    durationMinutes: Number(row.duration_minutes),
    isOutdoor: Boolean(row.is_outdoor),
    isRecurring: Boolean(row.is_recurring),
    recurrenceDays: (row.recurrence_days as string[]) ?? [],
    isEnabled: Boolean(row.is_enabled),
    status: row.status as FamilyActivity["status"],
    suggestedTime: (row.suggested_time as string | null) ?? null,
    suggestedNote: (row.suggested_note as string | null) ?? null,
    createdAt: String(row.created_at),
  };
}

export function mapRoom(row: Record<string, unknown>): HomeRoom {
  return {
    id: String(row.id),
    householdId: String(row.household_id),
    name: String(row.name),
    roomType: row.room_type as HomeRoom["roomType"],
    sizeSqm: Number(row.size_sqm),
    ventilationType: row.ventilation_type as HomeRoom["ventilationType"],
    hasWindows: Boolean(row.has_windows),
    indoorSources: (row.indoor_sources as string[]) ?? [],
    cookingExposure: row.cooking_exposure as HomeRoom["cookingExposure"],
    hasPurifier: Boolean(row.has_purifier),
    createdAt: String(row.created_at),
  };
}

export function mapIndoorReading(row: Record<string, unknown>): IndoorReading {
  return {
    id: String(row.id),
    householdId: String(row.household_id),
    roomId: String(row.room_id),
    sourceKind: row.source_kind as IndoorReading["sourceKind"],
    sensorDeviceId: (row.sensor_device_id as string | null) ?? null,
    pm25: row.pm25_ugm3 === null ? null : Number(row.pm25_ugm3),
    pm10: row.pm10_ugm3 === null ? null : Number(row.pm10_ugm3),
    co2Ppm: row.co2_ppm === null ? null : Number(row.co2_ppm),
    humidityPct: row.humidity_pct === null ? null : Number(row.humidity_pct),
    measuredAt: String(row.measured_at),
  };
}

export function mapPurifier(row: Record<string, unknown>): PurifierDevice {
  return {
    id: String(row.id),
    householdId: String(row.household_id),
    roomId: (row.room_id as string | null) ?? null,
    modelName: String(row.model_name),
    filterType: String(row.filter_type),
    roomCoverageSqm: Number(row.room_coverage_sqm),
    installedAt: String(row.installed_at),
    manufacturerIntervalDays: Number(row.manufacturer_interval_days),
    notes: (row.notes as string | null) ?? null,
    createdAt: String(row.created_at),
  };
}

export function mapBroadcast(row: Record<string, unknown>): BroadcastMessage {
  return {
    id: String(row.id),
    householdId: String(row.household_id),
    senderName: String(row.sender_name),
    title: String(row.title),
    message: String(row.message),
    kind: row.kind as BroadcastMessage["kind"],
    recipientMemberIds: (row.recipient_member_ids as string[]) ?? [],
    acknowledgedBy: (row.acknowledged_by as string[]) ?? [],
    completedBy: (row.completed_by as string[]) ?? [],
    createdAt: String(row.created_at),
  };
}

export function mapActionLog(row: Record<string, unknown>): ActionLog {
  return {
    id: String(row.id),
    householdId: String(row.household_id),
    memberId: (row.member_id as string | null) ?? null,
    actionKind: row.action_kind as ActionLog["actionKind"],
    title: String(row.title),
    impactCategory: row.impact_category as ActionLog["impactCategory"],
    estimatedCo2SavedKg:
      row.estimated_co2_saved_kg === null ? null : Number(row.estimated_co2_saved_kg),
    assumptions: (row.assumptions as string | null) ?? null,
    loggedAt: String(row.logged_at),
  };
}

export function mapConsent(row: Record<string, unknown>): ConsentRecord {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    householdId: String(row.household_id),
    consentType: row.consent_type as ConsentRecord["consentType"],
    granted: Boolean(row.granted),
    grantedAt: String(row.granted_at),
  };
}
