import crypto from "node:crypto";
import { defaultAqiStandardForCountry } from "@/lib/env/aqi-adapters";
import { ForbiddenError, type ChatSessionRecord } from "@/lib/db/repository";
import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
} from "@/lib/supabase/server";
import type {
  ActionLog,
  BroadcastMessage,
  ChatMessage,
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

function makeInviteCode(): string {
  return `AG-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}

function mapUser(row: Record<string, unknown>): UserAccount {
  return {
    id: String(row.id),
    email: String(row.email),
    displayName: String(row.display_name),
    preferredExplanationStyle: row.preferred_explanation_style as ExplanationStyle,
    preferredLocale: String(row.preferred_locale ?? "en"),
    createdAt: String(row.created_at),
  };
}

function mapHousehold(row: Record<string, unknown>): Household {
  return {
    id: String(row.id),
    name: String(row.name),
    createdBy: String(row.created_by),
    inviteCode: String(row.invite_code),
    pollutionEventAcknowledgedAt: (row.pollution_event_acknowledged_at as string | null) ?? null,
    createdAt: String(row.created_at),
  };
}

function mapMember(row: Record<string, unknown>): FamilyMember {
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

function mapLocation(row: Record<string, unknown>): HouseholdLocation {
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

function mapActivity(row: Record<string, unknown>): FamilyActivity {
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

function mapRoom(row: Record<string, unknown>): HomeRoom {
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

function mapIndoorReading(row: Record<string, unknown>): IndoorReading {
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

function mapPurifier(row: Record<string, unknown>): PurifierDevice {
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

function mapBroadcast(row: Record<string, unknown>): BroadcastMessage {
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

function mapActionLog(row: Record<string, unknown>): ActionLog {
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

function mapConsent(row: Record<string, unknown>): ConsentRecord {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    householdId: String(row.household_id),
    consentType: row.consent_type as ConsentRecord["consentType"],
    granted: Boolean(row.granted),
    grantedAt: String(row.granted_at),
  };
}

// ============================================================================
// Auth & Account Operations
// ============================================================================

export async function sbSignUp(params: {
  email: string;
  password: string;
  displayName: string;
}): Promise<{ user: UserAccount; requiresEmailConfirmation: boolean }> {
  const email = params.email.trim().toLowerCase();
  const displayName = params.displayName.trim();
  const supabase = await createSupabaseServerClient();

  let userId: string | null = null;
  let requiresEmailConfirmation = false;

  if (process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    const admin = createSupabaseAdminClient();
    const { data: created, error: adminErr } = await admin.auth.admin.createUser({
      email,
      password: params.password,
      email_confirm: true,
      user_metadata: { display_name: displayName },
    });
    if (adminErr || !created.user) {
      throw new Error(adminErr?.message ?? "Could not create Supabase user.");
    }
    userId = created.user.id;
    const { error: signInErr } = await supabase.auth.signInWithPassword({
      email,
      password: params.password,
    });
    if (signInErr) throw new Error(signInErr.message);

    const { data: row, error: profErr } = await admin
      .from("users")
      .upsert({
        id: userId,
        email,
        display_name: displayName,
        preferred_explanation_style: "simple",
        preferred_locale: "en",
      })
      .select("*")
      .single();
    if (profErr || !row) throw new Error(profErr?.message ?? "Could not create profile.");
    return { user: mapUser(row), requiresEmailConfirmation: false };
  }

  // Standard public signUp flow via anon key
  const { data, error } = await supabase.auth.signUp({
    email,
    password: params.password,
    options: { data: { display_name: displayName } },
  });
  if (error || !data.user) {
    throw new Error(error?.message ?? "Could not create Supabase account.");
  }
  userId = data.user.id;
  requiresEmailConfirmation = !data.session;

  if (data.session) {
    const { data: row, error: profErr } = await supabase
      .from("users")
      .upsert({
        id: userId,
        email,
        display_name: displayName,
        preferred_explanation_style: "simple",
        preferred_locale: "en",
      })
      .select("*")
      .single();
    if (profErr || !row) throw new Error(profErr?.message ?? "Could not create profile.");
    return { user: mapUser(row), requiresEmailConfirmation: false };
  }

  return {
    user: {
      id: userId,
      email,
      displayName,
      preferredExplanationStyle: "simple",
      preferredLocale: "en",
      createdAt: new Date().toISOString(),
    },
    requiresEmailConfirmation,
  };
}

export async function sbSignIn(email: string, password: string): Promise<UserAccount | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });
  if (error || !data.user) return null;

  const { data: existing } = await supabase
    .from("users")
    .select("*")
    .eq("id", data.user.id)
    .maybeSingle();

  if (existing) return mapUser(existing);

  // Backfill profile row on first confirmed login
  const displayName =
    (data.user.user_metadata?.display_name as string | undefined) ||
    data.user.email?.split("@")[0] ||
    "Family Member";
  const { data: created, error: insErr } = await supabase
    .from("users")
    .upsert({
      id: data.user.id,
      email: data.user.email ?? email.trim().toLowerCase(),
      display_name: displayName,
      preferred_explanation_style: "simple",
      preferred_locale: "en",
    })
    .select("*")
    .single();
  if (insErr || !created) return null;
  return mapUser(created);
}

export async function sbSignOut(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
}

export async function sbGetCurrentUser(): Promise<UserAccount | null> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: row } = await supabase
    .from("users")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (row) return mapUser(row);

  const displayName =
    (user.user_metadata?.display_name as string | undefined) ||
    user.email?.split("@")[0] ||
    "Family Member";
  const { data: created } = await supabase
    .from("users")
    .upsert({
      id: user.id,
      email: user.email ?? "",
      display_name: displayName,
      preferred_explanation_style: "simple",
      preferred_locale: "en",
    })
    .select("*")
    .single();
  return created ? mapUser(created) : null;
}

export async function sbUpdateUserPreferences(
  userId: string,
  patch: { displayName?: string; preferredExplanationStyle?: ExplanationStyle; preferredLocale?: string }
): Promise<UserAccount> {
  const supabase = await createSupabaseServerClient();
  const updateBody: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.displayName) updateBody.display_name = patch.displayName;
  if (patch.preferredExplanationStyle)
    updateBody.preferred_explanation_style = patch.preferredExplanationStyle;
  if (patch.preferredLocale) updateBody.preferred_locale = patch.preferredLocale;

  const { data, error } = await supabase
    .from("users")
    .update(updateBody)
    .eq("id", userId)
    .select("*")
    .single();
  if (error || !data) throw new Error(error?.message ?? "Could not update preferences.");
  return mapUser(data);
}

export async function sbDeleteUserAccount(userId: string): Promise<void> {
  const supabase = await createSupabaseServerClient();
  if (process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    const admin = createSupabaseAdminClient();
    await admin.from("households").delete().eq("created_by", userId);
    await admin.auth.admin.deleteUser(userId);
  } else {
    await supabase.from("households").delete().eq("created_by", userId);
    await supabase.from("users").delete().eq("id", userId);
  }
  await supabase.auth.signOut();
}

// ============================================================================
// Households & Memberships
// ============================================================================

export async function sbGetUserHouseholds(
  userId: string
): Promise<Array<{ household: Household; role: "guardian" | "member" }>> {
  const supabase = await createSupabaseServerClient();
  const { data: memberships, error } = await supabase
    .from("household_memberships")
    .select("role, households(*)")
    .eq("user_id", userId);
  if (error || !memberships) return [];

  return memberships
    .map((m) => {
      const hh = m.households as unknown as Record<string, unknown> | null;
      if (!hh) return null;
      return {
        household: mapHousehold(hh),
        role: m.role as "guardian" | "member",
      };
    })
    .filter((x): x is { household: Household; role: "guardian" | "member" } => Boolean(x));
}

export async function sbCreateHousehold(userId: string, name: string): Promise<Household> {
  const supabase = await createSupabaseServerClient();
  const { data: userRow } = await supabase
    .from("users")
    .select("display_name")
    .eq("id", userId)
    .single();

  const { data: hh, error: hhErr } = await supabase
    .from("households")
    .insert({
      name: name.trim(),
      created_by: userId,
      invite_code: makeInviteCode(),
    })
    .select("*")
    .single();
  if (hhErr || !hh) throw new Error(hhErr?.message ?? "Could not create household.");

  const { error: memErr } = await supabase.from("household_memberships").insert({
    household_id: hh.id,
    user_id: userId,
    role: "guardian",
  });
  if (memErr) throw new Error(memErr.message);

  await supabase.from("family_members").insert({
    household_id: hh.id,
    linked_user_id: userId,
    name: userRow?.display_name ?? "Parent",
    age_group: "adult",
    role: "guardian",
    managed_by_guardian: false,
    daily_activities: ["Commute"],
    outdoor_exposure: "moderate",
    sensitivities: [],
    avatar_color: "#DDF3E5",
  });

  await supabase.from("consent_records").insert({
    user_id: userId,
    household_id: hh.id,
    consent_type: "household_data",
    granted: true,
  });

  return mapHousehold(hh);
}

export async function sbJoinHouseholdByCode(userId: string, inviteCode: string): Promise<Household> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    throw new Error("Joining by invite code in Supabase mode requires SUPABASE_SERVICE_ROLE_KEY.");
  }
  const admin = createSupabaseAdminClient();
  const { data: hh } = await admin
    .from("households")
    .select("*")
    .ilike("invite_code", inviteCode.trim())
    .maybeSingle();
  if (!hh) throw new Error("No household matched that invite code.");

  const { data: existing } = await admin
    .from("household_memberships")
    .select("id")
    .eq("household_id", hh.id)
    .eq("user_id", userId)
    .maybeSingle();

  if (!existing) {
    const { data: userRow } = await admin
      .from("users")
      .select("display_name")
      .eq("id", userId)
      .single();
    await admin.from("household_memberships").insert({
      household_id: hh.id,
      user_id: userId,
      role: "member",
    });
    await admin.from("family_members").insert({
      household_id: hh.id,
      linked_user_id: userId,
      name: userRow?.display_name ?? "Member",
      age_group: "adult",
      role: "member",
      managed_by_guardian: false,
      daily_activities: [],
      outdoor_exposure: "moderate",
      sensitivities: [],
      avatar_color: "#DCEEFF",
    });
  }
  return mapHousehold(hh);
}

export async function sbSeedDemoHouseholdForUser(userId: string): Promise<Household> {
  const supabase = await createSupabaseServerClient();
  const { data: userRow } = await supabase
    .from("users")
    .select("display_name")
    .eq("id", userId)
    .single();
  const displayName = userRow?.display_name ?? "Meera";

  const { data: hh, error: hhErr } = await supabase
    .from("households")
    .insert({
      name: `${displayName}'s Family Home`,
      created_by: userId,
      invite_code: makeInviteCode(),
    })
    .select("*")
    .single();
  if (hhErr || !hh) throw new Error(hhErr?.message ?? "Could not create demo household.");

  await supabase.from("household_memberships").insert({
    household_id: hh.id,
    user_id: userId,
    role: "guardian",
  });

  const { data: insertedMembers } = await supabase
    .from("family_members")
    .insert([
      {
        household_id: hh.id,
        linked_user_id: userId,
        name: displayName,
        age_group: "adult",
        role: "guardian",
        managed_by_guardian: false,
        daily_activities: ["Work commute", "Grocery errands"],
        outdoor_exposure: "moderate",
        sensitivities: [],
        notification_channel: "in_app",
        avatar_color: "#DDF3E5",
      },
      {
        household_id: hh.id,
        linked_user_id: null,
        name: "Aarav",
        age_group: "child",
        role: "member",
        managed_by_guardian: true,
        daily_activities: ["School bus", "Football practice"],
        outdoor_exposure: "high",
        sensitivities: ["Dust / seasonal sensitivity"],
        notification_channel: "in_app",
        avatar_color: "#DCEEFF",
      },
      {
        household_id: hh.id,
        linked_user_id: null,
        name: "Dadi (Grandma)",
        age_group: "older_adult",
        role: "member",
        managed_by_guardian: false,
        daily_activities: ["Morning park walk"],
        outdoor_exposure: "moderate",
        sensitivities: ["Sensitive to winter smog"],
        notification_channel: "digest",
        avatar_color: "#EAE3FA",
      },
    ])
    .select("*");

  const parent = insertedMembers?.[0];
  const child = insertedMembers?.[1];
  const elder = insertedMembers?.[2];

  await supabase.from("locations").insert({
    household_id: hh.id,
    label: "New Delhi, India",
    city: "New Delhi",
    region: "Delhi",
    country_code: "IN",
    latitude: 28.6139,
    longitude: 77.209,
    aqi_standard: "INDIA_CPCB",
    is_primary: true,
  });

  if (parent && child && elder) {
    await supabase.from("activities").insert([
      {
        household_id: hh.id,
        member_id: elder.id,
        title: "Morning Walk",
        category: "morning_walk",
        scheduled_start: "07:00",
        duration_minutes: 40,
        is_outdoor: true,
        is_recurring: true,
        recurrence_days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
      },
      {
        household_id: hh.id,
        member_id: child.id,
        title: "Football Practice",
        category: "outdoor_sports",
        scheduled_start: "17:00",
        duration_minutes: 60,
        is_outdoor: true,
        is_recurring: true,
        recurrence_days: ["Mon", "Wed", "Fri"],
      },
      {
        household_id: hh.id,
        member_id: parent.id,
        title: "Office Commute",
        category: "office_commute",
        scheduled_start: "08:45",
        duration_minutes: 45,
        is_outdoor: false,
        is_recurring: true,
        recurrence_days: ["Mon", "Tue", "Wed", "Thu", "Fri"],
      },
    ]);
  }

  const { data: rooms } = await supabase
    .from("rooms")
    .insert([
      {
        household_id: hh.id,
        name: "Living Room",
        room_type: "living_room",
        size_sqm: 26,
        ventilation_type: "natural_windows",
        has_windows: true,
        indoor_sources: [],
        cooking_exposure: "low",
        has_purifier: true,
      },
      {
        household_id: hh.id,
        name: "Kitchen",
        room_type: "kitchen",
        size_sqm: 14,
        ventilation_type: "exhaust_fan",
        has_windows: true,
        indoor_sources: ["Gas stove cooking"],
        cooking_exposure: "high",
        has_purifier: false,
      },
      {
        household_id: hh.id,
        name: "Aarav's Room",
        room_type: "childrens_room",
        size_sqm: 16,
        ventilation_type: "natural_windows",
        has_windows: true,
        indoor_sources: [],
        cooking_exposure: "none",
        has_purifier: true,
      },
    ])
    .select("*");

  if (rooms?.[0]) {
    await supabase.from("purifier_devices").insert({
      household_id: hh.id,
      room_id: rooms[0].id,
      model_name: "HEPA H13 Family Purifier",
      filter_type: "True HEPA H13 + Activated Carbon",
      room_coverage_sqm: 32,
      installed_at: new Date(Date.now() - 120 * 86400_000).toISOString().slice(0, 10),
      manufacturer_interval_days: 180,
      notes: "Manufacturer suggests checking pre-filter monthly in winter smog season.",
    });
  }

  return mapHousehold(hh);
}

// ============================================================================
// Workspace Read (Strictly RLS-Protected)
// ============================================================================

export async function sbGetHouseholdWorkspace(userId: string, householdId: string) {
  const supabase = await createSupabaseServerClient();
  const { data: membership } = await supabase
    .from("household_memberships")
    .select("role")
    .eq("household_id", householdId)
    .eq("user_id", userId)
    .maybeSingle();

  if (!membership) throw new ForbiddenError();

  const [
    hhRes,
    membersRes,
    locsRes,
    actsRes,
    roomsRes,
    indoorRes,
    purifiersRes,
    broadcastsRes,
    logsRes,
    consentsRes,
  ] = await Promise.all([
    supabase.from("households").select("*").eq("id", householdId).single(),
    supabase.from("family_members").select("*").eq("household_id", householdId),
    supabase.from("locations").select("*").eq("household_id", householdId),
    supabase.from("activities").select("*").eq("household_id", householdId),
    supabase.from("rooms").select("*").eq("household_id", householdId),
    supabase.from("indoor_readings").select("*").eq("household_id", householdId),
    supabase.from("purifier_devices").select("*").eq("household_id", householdId),
    supabase
      .from("notifications")
      .select("*")
      .eq("household_id", householdId)
      .order("created_at", { ascending: false }),
    supabase
      .from("action_logs")
      .select("*")
      .eq("household_id", householdId)
      .order("logged_at", { ascending: false }),
    supabase
      .from("consent_records")
      .select("*")
      .eq("household_id", householdId)
      .eq("user_id", userId),
  ]);

  if (hhRes.error || !hhRes.data) throw new Error("Household not found.");
  const locations = (locsRes.data ?? []).map(mapLocation);

  return {
    household: mapHousehold(hhRes.data),
    role: membership.role as "guardian" | "member",
    members: (membersRes.data ?? []).map(mapMember),
    locations,
    primaryLocation: locations.find((l) => l.isPrimary) ?? locations[0] ?? null,
    activities: (actsRes.data ?? []).map(mapActivity),
    rooms: (roomsRes.data ?? []).map(mapRoom),
    indoorReadings: (indoorRes.data ?? []).map(mapIndoorReading),
    purifiers: (purifiersRes.data ?? []).map(mapPurifier),
    broadcasts: (broadcastsRes.data ?? []).map(mapBroadcast),
    actionLogs: (logsRes.data ?? []).map(mapActionLog),
    consents: (consentsRes.data ?? []).map(mapConsent),
    recommendationStates:
      (hhRes.data.recommendation_states as Record<
        string,
        "active" | "accepted" | "completed" | "dismissed"
      >) ?? {},
    readinessCompletedKeys: (hhRes.data.readiness_completed_keys as string[]) ?? [],
  };
}

// ============================================================================
// Mutations
// ============================================================================

export async function sbSaveHouseholdLocation(
  _userId: string,
  householdId: string,
  input: Omit<HouseholdLocation, "id" | "householdId" | "isPrimary" | "createdAt" | "aqiStandard"> & {
    aqiStandard?: HouseholdLocation["aqiStandard"];
  }
): Promise<HouseholdLocation> {
  const supabase = await createSupabaseServerClient();
  await supabase
    .from("locations")
    .update({ is_primary: false })
    .eq("household_id", householdId);

  const { data, error } = await supabase
    .from("locations")
    .insert({
      household_id: householdId,
      label: input.label,
      city: input.city,
      region: input.region ?? null,
      country_code: input.countryCode,
      latitude: input.latitude,
      longitude: input.longitude,
      aqi_standard: input.aqiStandard ?? defaultAqiStandardForCountry(input.countryCode),
      is_primary: true,
    })
    .select("*")
    .single();
  if (error || !data) throw new Error(error?.message ?? "Could not save location.");
  return mapLocation(data);
}

export async function sbAddFamilyMember(
  userId: string,
  householdId: string,
  input: Omit<FamilyMember, "id" | "householdId" | "managedByGuardian" | "createdAt" | "avatarColor"> & {
    avatarColor?: string;
  }
): Promise<FamilyMember> {
  const supabase = await createSupabaseServerClient();
  const { data: membership } = await supabase
    .from("household_memberships")
    .select("role")
    .eq("household_id", householdId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!membership || membership.role !== "guardian") {
    throw new ForbiddenError("Only household guardians can add family members.");
  }

  const palette = ["#DDF3E5", "#DCEEFF", "#EAE3FA", "#FFE8B6", "#F7D5D1"];
  const { count } = await supabase
    .from("family_members")
    .select("id", { count: "exact", head: true })
    .eq("household_id", householdId);

  const { data, error } = await supabase
    .from("family_members")
    .insert({
      household_id: householdId,
      name: input.name,
      age_group: input.ageGroup,
      role: input.ageGroup === "child" ? "member" : input.role,
      managed_by_guardian: input.ageGroup === "child",
      daily_activities: input.dailyActivities,
      outdoor_exposure: input.outdoorExposure,
      sensitivities: input.sensitivities,
      notification_enabled: input.notificationEnabled,
      notification_channel: input.notificationChannel,
      avatar_color: input.avatarColor || palette[(count ?? 0) % palette.length],
    })
    .select("*")
    .single();
  if (error || !data) throw new Error(error?.message ?? "Could not add family member.");
  return mapMember(data);
}

export async function sbUpdateFamilyMember(
  userId: string,
  householdId: string,
  memberId: string,
  patch: Partial<FamilyMember>
): Promise<FamilyMember> {
  const supabase = await createSupabaseServerClient();
  const { data: membership } = await supabase
    .from("household_memberships")
    .select("role")
    .eq("household_id", householdId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!membership || membership.role !== "guardian") {
    throw new ForbiddenError("Only household guardians can update family members.");
  }

  const body: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.name !== undefined) body.name = patch.name;
  if (patch.ageGroup !== undefined) {
    body.age_group = patch.ageGroup;
    body.managed_by_guardian = patch.ageGroup === "child";
    if (patch.ageGroup === "child") body.role = "member";
  }
  if (patch.outdoorExposure !== undefined) body.outdoor_exposure = patch.outdoorExposure;
  if (patch.sensitivities !== undefined) body.sensitivities = patch.sensitivities;
  if (patch.notificationEnabled !== undefined)
    body.notification_enabled = patch.notificationEnabled;
  if (patch.notificationChannel !== undefined)
    body.notification_channel = patch.notificationChannel;

  const { data, error } = await supabase
    .from("family_members")
    .update(body)
    .eq("id", memberId)
    .eq("household_id", householdId)
    .select("*")
    .single();
  if (error || !data) throw new Error(error?.message ?? "Family member not found.");
  return mapMember(data);
}

export async function sbDeleteFamilyMember(
  userId: string,
  householdId: string,
  memberId: string
): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { data: membership } = await supabase
    .from("household_memberships")
    .select("role")
    .eq("household_id", householdId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!membership || membership.role !== "guardian") {
    throw new ForbiddenError("Only household guardians can remove family members.");
  }

  const { data: target } = await supabase
    .from("family_members")
    .select("linked_user_id")
    .eq("id", memberId)
    .eq("household_id", householdId)
    .single();
  if (target?.linked_user_id === userId) {
    throw new Error("Cannot delete your own guardian profile from here.");
  }

  await supabase.from("family_members").delete().eq("id", memberId).eq("household_id", householdId);
}

export async function sbAddActivity(
  _userId: string,
  householdId: string,
  input: Omit<FamilyActivity, "id" | "householdId" | "status" | "createdAt">
): Promise<FamilyActivity> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("activities")
    .insert({
      household_id: householdId,
      member_id: input.memberId,
      title: input.title,
      category: input.category,
      scheduled_start: input.scheduledStart,
      duration_minutes: input.durationMinutes,
      is_outdoor: input.isOutdoor,
      is_recurring: input.isRecurring,
      recurrence_days: input.recurrenceDays,
      is_enabled: input.isEnabled,
      status: "planned",
    })
    .select("*")
    .single();
  if (error || !data) throw new Error(error?.message ?? "Could not add activity.");
  return mapActivity(data);
}

export async function sbUpdateActivity(
  _userId: string,
  householdId: string,
  activityId: string,
  patch: Partial<FamilyActivity>
): Promise<FamilyActivity> {
  const supabase = await createSupabaseServerClient();
  const body: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.status !== undefined) body.status = patch.status;
  if (patch.scheduledStart !== undefined) body.scheduled_start = patch.scheduledStart;
  if (patch.isOutdoor !== undefined) body.is_outdoor = patch.isOutdoor;
  if (patch.isEnabled !== undefined) body.is_enabled = patch.isEnabled;
  if (patch.title !== undefined) body.title = patch.title;

  const { data, error } = await supabase
    .from("activities")
    .update(body)
    .eq("id", activityId)
    .eq("household_id", householdId)
    .select("*")
    .single();
  if (error || !data) throw new Error(error?.message ?? "Activity not found.");
  return mapActivity(data);
}

export async function sbDeleteActivity(
  _userId: string,
  householdId: string,
  activityId: string
): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase.from("activities").delete().eq("id", activityId).eq("household_id", householdId);
}

export async function sbAddRoom(
  _userId: string,
  householdId: string,
  input: Omit<HomeRoom, "id" | "householdId" | "createdAt">
): Promise<HomeRoom> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("rooms")
    .insert({
      household_id: householdId,
      name: input.name,
      room_type: input.roomType,
      size_sqm: input.sizeSqm,
      ventilation_type: input.ventilationType,
      has_windows: input.hasWindows,
      indoor_sources: input.indoorSources,
      cooking_exposure: input.cookingExposure,
      has_purifier: input.hasPurifier,
    })
    .select("*")
    .single();
  if (error || !data) throw new Error(error?.message ?? "Could not add room.");
  return mapRoom(data);
}

export async function sbDeleteRoom(
  _userId: string,
  householdId: string,
  roomId: string
): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase.from("rooms").delete().eq("id", roomId).eq("household_id", householdId);
}

export async function sbAddIndoorReading(
  _userId: string,
  householdId: string,
  input: Omit<IndoorReading, "id" | "householdId" | "measuredAt">
): Promise<IndoorReading> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("indoor_readings")
    .insert({
      household_id: householdId,
      room_id: input.roomId,
      source_kind: input.sourceKind,
      sensor_device_id: input.sensorDeviceId ?? null,
      pm25_ugm3: input.pm25,
      pm10_ugm3: input.pm10,
      co2_ppm: input.co2Ppm,
      humidity_pct: input.humidityPct,
    })
    .select("*")
    .single();
  if (error || !data) throw new Error(error?.message ?? "Could not save indoor reading.");
  return mapIndoorReading(data);
}

export async function sbAddPurifier(
  _userId: string,
  householdId: string,
  input: Omit<PurifierDevice, "id" | "householdId" | "createdAt">
): Promise<PurifierDevice> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("purifier_devices")
    .insert({
      household_id: householdId,
      room_id: input.roomId,
      model_name: input.modelName,
      filter_type: input.filterType,
      room_coverage_sqm: input.roomCoverageSqm,
      installed_at: input.installedAt,
      manufacturer_interval_days: input.manufacturerIntervalDays,
      notes: input.notes ?? null,
    })
    .select("*")
    .single();
  if (error || !data) throw new Error(error?.message ?? "Could not add purifier.");

  if (input.roomId) {
    await supabase
      .from("rooms")
      .update({ has_purifier: true })
      .eq("id", input.roomId)
      .eq("household_id", householdId);
  }
  return mapPurifier(data);
}

export async function sbAddBroadcast(
  userId: string,
  householdId: string,
  input: Omit<BroadcastMessage, "id" | "householdId" | "senderName" | "acknowledgedBy" | "completedBy" | "createdAt">
): Promise<BroadcastMessage> {
  const supabase = await createSupabaseServerClient();
  const { data: userRow } = await supabase
    .from("users")
    .select("display_name")
    .eq("id", userId)
    .single();

  const { data, error } = await supabase
    .from("notifications")
    .insert({
      household_id: householdId,
      sender_name: userRow?.display_name ?? "Parent",
      title: input.title,
      message: input.message,
      kind: input.kind,
      recipient_member_ids: input.recipientMemberIds,
    })
    .select("*")
    .single();
  if (error || !data) throw new Error(error?.message ?? "Could not send broadcast.");
  return mapBroadcast(data);
}

export async function sbUpdateBroadcastStatus(
  _userId: string,
  householdId: string,
  broadcastId: string,
  memberId: string,
  action: "acknowledge" | "complete"
): Promise<BroadcastMessage> {
  const supabase = await createSupabaseServerClient();
  const { data: cur, error: fetchErr } = await supabase
    .from("notifications")
    .select("*")
    .eq("id", broadcastId)
    .eq("household_id", householdId)
    .single();
  if (fetchErr || !cur) throw new Error("Broadcast not found.");

  const ack = new Set<string>((cur.acknowledged_by as string[]) ?? []);
  const comp = new Set<string>((cur.completed_by as string[]) ?? []);
  if (action === "acknowledge") ack.add(memberId);
  if (action === "complete") {
    ack.add(memberId);
    comp.add(memberId);
  }

  const { data, error } = await supabase
    .from("notifications")
    .update({ acknowledged_by: Array.from(ack), completed_by: Array.from(comp) })
    .eq("id", broadcastId)
    .eq("household_id", householdId)
    .select("*")
    .single();
  if (error || !data) throw new Error(error?.message ?? "Could not update broadcast.");
  return mapBroadcast(data);
}

export async function sbSetRecommendationStatus(
  _userId: string,
  householdId: string,
  recommendationId: string,
  status: "active" | "accepted" | "completed" | "dismissed"
): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { data: hh } = await supabase
    .from("households")
    .select("recommendation_states")
    .eq("id", householdId)
    .single();
  const next = {
    ...((hh?.recommendation_states as Record<string, string>) ?? {}),
    [recommendationId]: status,
  };
  await supabase
    .from("households")
    .update({ recommendation_states: next })
    .eq("id", householdId);
}

export async function sbAddActionLog(
  _userId: string,
  householdId: string,
  input: Omit<ActionLog, "id" | "householdId" | "loggedAt">
): Promise<ActionLog> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("action_logs")
    .insert({
      household_id: householdId,
      member_id: input.memberId ?? null,
      action_kind: input.actionKind,
      title: input.title,
      impact_category: input.impactCategory,
      estimated_co2_saved_kg: input.estimatedCo2SavedKg,
      assumptions: input.assumptions,
    })
    .select("*")
    .single();
  if (error || !data) throw new Error(error?.message ?? "Could not log action.");
  return mapActionLog(data);
}

export async function sbToggleReadinessKey(
  _userId: string,
  householdId: string,
  key: string
): Promise<string[]> {
  const supabase = await createSupabaseServerClient();
  const { data: hh } = await supabase
    .from("households")
    .select("readiness_completed_keys")
    .eq("id", householdId)
    .single();
  const set = new Set<string>((hh?.readiness_completed_keys as string[]) ?? []);
  if (set.has(key)) set.delete(key);
  else set.add(key);
  const arr = Array.from(set);
  await supabase
    .from("households")
    .update({ readiness_completed_keys: arr })
    .eq("id", householdId);
  return arr;
}

export async function sbSaveConsent(
  userId: string,
  householdId: string,
  consentType: ConsentRecord["consentType"],
  granted: boolean
): Promise<ConsentRecord> {
  const supabase = await createSupabaseServerClient();
  await supabase
    .from("consent_records")
    .delete()
    .eq("user_id", userId)
    .eq("household_id", householdId)
    .eq("consent_type", consentType);

  const { data, error } = await supabase
    .from("consent_records")
    .insert({
      user_id: userId,
      household_id: householdId,
      consent_type: consentType,
      granted,
    })
    .select("*")
    .single();
  if (error || !data) throw new Error(error?.message ?? "Could not save consent.");
  return mapConsent(data);
}

export async function sbGetOrCreateChatSession(
  userId: string,
  householdId: string,
  sessionId?: string | null,
  explanationStyle: ExplanationStyle = "simple"
): Promise<{ session: ChatSessionRecord; messages: ChatMessage[] }> {
  const supabase = await createSupabaseServerClient();
  let sessionRow: Record<string, unknown> | null = null;

  if (sessionId) {
    const { data } = await supabase
      .from("chat_sessions")
      .select("*")
      .eq("id", sessionId)
      .eq("household_id", householdId)
      .maybeSingle();
    sessionRow = data;
  } else {
    const { data } = await supabase
      .from("chat_sessions")
      .select("*")
      .eq("household_id", householdId)
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    sessionRow = data;
  }

  if (!sessionRow) {
    const { data: created, error } = await supabase
      .from("chat_sessions")
      .insert({
        household_id: householdId,
        user_id: userId,
        title: "Aero Family Chat",
        explanation_style: explanationStyle,
      })
      .select("*")
      .single();
    if (error || !created) throw new Error(error?.message ?? "Could not start chat session.");
    sessionRow = created;
  }

  const activeSession = sessionRow;
  if (!activeSession) {
    throw new Error("Could not resolve chat session.");
  }

  const { data: msgRows } = await supabase
    .from("chat_messages")
    .select("*")
    .eq("session_id", String(activeSession.id))
    .order("created_at", { ascending: true });

  return {
    session: {
      id: String(activeSession.id),
      householdId: String(activeSession.household_id),
      userId: String(activeSession.user_id),
      title: String(activeSession.title),
      explanationStyle: activeSession.explanation_style as ExplanationStyle,
      createdAt: String(activeSession.created_at),
    },
    messages: (msgRows ?? []).map((m) => ({
      id: String(m.id),
      sessionId: String(m.session_id),
      role: m.role as "user" | "assistant",
      content: String(m.content),
      structuredPayload: (m.structured_payload as ChatMessage["structuredPayload"]) ?? null,
      createdAt: String(m.created_at),
    })),
  };
}

export async function sbListChatSessions(
  _userId: string,
  householdId: string
): Promise<ChatSessionRecord[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("chat_sessions")
    .select("*")
    .eq("household_id", householdId)
    .order("created_at", { ascending: false });
  return (data ?? []).map((s) => ({
    id: String(s.id),
    householdId: String(s.household_id),
    userId: String(s.user_id),
    title: String(s.title),
    explanationStyle: s.explanation_style as ExplanationStyle,
    createdAt: String(s.created_at),
  }));
}

export async function sbCreateNewChatSession(
  userId: string,
  householdId: string,
  explanationStyle: ExplanationStyle = "simple"
): Promise<ChatSessionRecord> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("chat_sessions")
    .insert({
      household_id: householdId,
      user_id: userId,
      title: `Aero Chat · ${new Date().toLocaleDateString()}`,
      explanation_style: explanationStyle,
    })
    .select("*")
    .single();
  if (error || !data) throw new Error(error?.message ?? "Could not create chat session.");
  return {
    id: String(data.id),
    householdId: String(data.household_id),
    userId: String(data.user_id),
    title: String(data.title),
    explanationStyle: data.explanation_style as ExplanationStyle,
    createdAt: String(data.created_at),
  };
}

export async function sbAppendChatMessages(
  _userId: string,
  _householdId: string,
  sessionId: string,
  items: Array<Omit<ChatMessage, "id" | "sessionId" | "createdAt">>
): Promise<ChatMessage[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("chat_messages")
    .insert(
      items.map((item) => ({
        session_id: sessionId,
        role: item.role,
        content: item.content,
        structured_payload: item.structuredPayload ?? null,
      }))
    )
    .select("*");
  if (error || !data) throw new Error(error?.message ?? "Could not save messages.");
  return data.map((m) => ({
    id: String(m.id),
    sessionId: String(m.session_id),
    role: m.role as "user" | "assistant",
    content: String(m.content),
    structuredPayload: (m.structured_payload as ChatMessage["structuredPayload"]) ?? null,
    createdAt: String(m.created_at),
  }));
}
