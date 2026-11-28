import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { hashPassword, verifyPassword } from "@/lib/auth/session";
import { defaultAqiStandardForCountry } from "@/lib/env/aqi-adapters";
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
  HouseholdMembership,
  IndoorReading,
  PurifierDevice,
  UserAccount,
} from "@/types/domain";

export interface ChatSessionRecord {
  id: string;
  householdId: string;
  userId: string;
  title: string;
  explanationStyle: ExplanationStyle;
  createdAt: string;
}

interface DatabaseState {
  users: UserAccount[];
  households: Household[];
  memberships: HouseholdMembership[];
  familyMembers: FamilyMember[];
  locations: HouseholdLocation[];
  activities: FamilyActivity[];
  rooms: HomeRoom[];
  indoorReadings: IndoorReading[];
  purifiers: PurifierDevice[];
  broadcasts: BroadcastMessage[];
  actionLogs: ActionLog[];
  chatSessions: ChatSessionRecord[];
  chatMessages: ChatMessage[];
  consents: ConsentRecord[];
  recommendationStates: Record<string, Record<string, "active" | "accepted" | "completed" | "dismissed">>;
  readinessCompletedKeys: Record<string, string[]>;
}

const EMPTY_STATE: DatabaseState = {
  users: [],
  households: [],
  memberships: [],
  familyMembers: [],
  locations: [],
  activities: [],
  rooms: [],
  indoorReadings: [],
  purifiers: [],
  broadcasts: [],
  actionLogs: [],
  chatSessions: [],
  chatMessages: [],
  consents: [],
  recommendationStates: {},
  readinessCompletedKeys: {},
};

function getDbFilePath(): string {
  if (process.env.AEROGUARD_DB_PATH?.trim()) {
    return process.env.AEROGUARD_DB_PATH.trim();
  }
  if (process.env.VERCEL) {
    return path.join(os.tmpdir(), "aeroguard.json");
  }
  return path.join(process.cwd(), ".data", "aeroguard.json");
}

function readDb(): DatabaseState {
  const filePath = getDbFilePath();
  if (!fs.existsSync(filePath)) {
    return structuredClone(EMPTY_STATE);
  }
  try {
    const raw = fs.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(raw) as Partial<DatabaseState>;
    return {
      ...structuredClone(EMPTY_STATE),
      ...parsed,
    };
  } catch {
    return structuredClone(EMPTY_STATE);
  }
}

function writeDb(state: DatabaseState): void {
  const filePath = getDbFilePath();
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), "utf8");
  fs.renameSync(tmpPath, filePath);
}

function newId(): string {
  return crypto.randomUUID();
}

function makeInviteCode(): string {
  return `AG-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}

export class ForbiddenError extends Error {
  constructor(message = "You do not have permission to access this household.") {
    super(message);
    this.name = "ForbiddenError";
  }
}

export function assertHouseholdMember(state: DatabaseState, userId: string, householdId: string): HouseholdMembership {
  const membership = state.memberships.find(
    (m) => m.userId === userId && m.householdId === householdId
  );
  if (!membership) {
    throw new ForbiddenError();
  }
  return membership;
}

export function assertGuardian(state: DatabaseState, userId: string, householdId: string): HouseholdMembership {
  const m = assertHouseholdMember(state, userId, householdId);
  if (m.role !== "guardian") {
    throw new ForbiddenError("Only household guardians can perform this action.");
  }
  return m;
}

// ============================================================================
// Auth & Account Operations
// ============================================================================

function sanitizeUser(user: UserAccount): UserAccount {
  const copy = { ...user };
  delete copy.passwordHash;
  return copy;
}

export function createUserAccount(params: {
  email: string;
  password: string;
  displayName: string;
}): UserAccount {
  const db = readDb();
  const normalizedEmail = params.email.trim().toLowerCase();
  if (db.users.some((u) => u.email === normalizedEmail)) {
    throw new Error("An account with this email already exists.");
  }
  const user: UserAccount = {
    id: newId(),
    email: normalizedEmail,
    passwordHash: hashPassword(params.password),
    displayName: params.displayName.trim(),
    preferredExplanationStyle: "simple",
    preferredLocale: "en",
    createdAt: new Date().toISOString(),
  };
  db.users.push(user);
  writeDb(db);
  return sanitizeUser(user);
}

export function authenticateUser(email: string, password: string): UserAccount | null {
  const db = readDb();
  const normalizedEmail = email.trim().toLowerCase();
  const user = db.users.find((u) => u.email === normalizedEmail);
  if (!user || !user.passwordHash) return null;
  if (!verifyPassword(password, user.passwordHash)) return null;
  return sanitizeUser(user);
}

export function getUserById(userId: string): UserAccount | null {
  const db = readDb();
  const user = db.users.find((u) => u.id === userId);
  if (!user) return null;
  return sanitizeUser(user);
}

export function updateUserPreferences(
  userId: string,
  patch: { displayName?: string; preferredExplanationStyle?: ExplanationStyle; preferredLocale?: string }
): UserAccount {
  const db = readDb();
  const idx = db.users.findIndex((u) => u.id === userId);
  if (idx === -1) throw new Error("User not found.");
  db.users[idx] = {
    ...db.users[idx],
    ...(patch.displayName ? { displayName: patch.displayName } : {}),
    ...(patch.preferredExplanationStyle ? { preferredExplanationStyle: patch.preferredExplanationStyle } : {}),
    ...(patch.preferredLocale ? { preferredLocale: patch.preferredLocale } : {}),
  };
  writeDb(db);
  return sanitizeUser(db.users[idx]);
}

export function deleteUserAccount(userId: string): void {
  const db = readDb();
  // Remove households solely owned/member of, and unlink profile references in joined households
  const ownedIds = new Set(db.households.filter((h) => h.createdBy === userId).map((h) => h.id));
  db.users = db.users.filter((u) => u.id !== userId);
  db.memberships = db.memberships.filter((m) => m.userId !== userId && !ownedIds.has(m.householdId));
  db.households = db.households.filter((h) => !ownedIds.has(h.id));
  db.familyMembers = db.familyMembers
    .filter((f) => !ownedIds.has(f.householdId))
    .map((f) => (f.linkedUserId === userId ? { ...f, linkedUserId: null } : f));
  db.locations = db.locations.filter((l) => !ownedIds.has(l.householdId));
  db.activities = db.activities.filter((a) => !ownedIds.has(a.householdId));
  db.rooms = db.rooms.filter((r) => !ownedIds.has(r.householdId));
  db.indoorReadings = db.indoorReadings.filter((r) => !ownedIds.has(r.householdId));
  db.purifiers = db.purifiers.filter((p) => !ownedIds.has(p.householdId));
  db.broadcasts = db.broadcasts.filter((b) => !ownedIds.has(b.householdId));
  db.actionLogs = db.actionLogs.filter((a) => !ownedIds.has(a.householdId));
  db.chatSessions = db.chatSessions.filter((s) => s.userId !== userId && !ownedIds.has(s.householdId));
  const sessionIds = new Set(db.chatSessions.map((s) => s.id));
  db.chatMessages = db.chatMessages.filter((m) => sessionIds.has(m.sessionId));
  db.consents = db.consents.filter((c) => c.userId !== userId);
  writeDb(db);
}

// ============================================================================
// Household & Membership Operations
// ============================================================================

export function getUserHouseholds(userId: string): Array<{ household: Household; role: "guardian" | "member" }> {
  const db = readDb();
  const userMemberships = db.memberships.filter((m) => m.userId === userId);
  return userMemberships
    .map((m) => {
      const household = db.households.find((h) => h.id === m.householdId);
      return household ? { household, role: m.role } : null;
    })
    .filter((x): x is { household: Household; role: "guardian" | "member" } => Boolean(x));
}

export function createHousehold(userId: string, name: string): Household {
  const db = readDb();
  const user = db.users.find((u) => u.id === userId);
  if (!user) throw new Error("User not found.");

  const household: Household = {
    id: newId(),
    name: name.trim(),
    createdBy: userId,
    inviteCode: makeInviteCode(),
    pollutionEventAcknowledgedAt: null,
    createdAt: new Date().toISOString(),
  };

  const membership: HouseholdMembership = {
    id: newId(),
    householdId: household.id,
    userId,
    role: "guardian",
    joinedAt: new Date().toISOString(),
  };

  // Also add creator as a default guardian family profile
  const selfMember: FamilyMember = {
    id: newId(),
    householdId: household.id,
    linkedUserId: userId,
    name: user.displayName,
    ageGroup: "adult",
    role: "guardian",
    managedByGuardian: false,
    dailyActivities: ["Commute"],
    outdoorExposure: "moderate",
    sensitivities: [],
    notificationEnabled: true,
    notificationChannel: "in_app",
    avatarColor: "#DDF3E5",
    createdAt: new Date().toISOString(),
  };

  db.households.push(household);
  db.memberships.push(membership);
  db.familyMembers.push(selfMember);
  db.consents.push({
    id: newId(),
    userId,
    householdId: household.id,
    consentType: "household_data",
    granted: true,
    grantedAt: new Date().toISOString(),
  });

  writeDb(db);
  return household;
}

export function joinHouseholdByCode(userId: string, inviteCode: string): Household {
  const db = readDb();
  const user = db.users.find((u) => u.id === userId);
  if (!user) throw new Error("User not found.");

  const household = db.households.find(
    (h) => h.inviteCode.toUpperCase() === inviteCode.trim().toUpperCase()
  );
  if (!household) {
    throw new Error("No household matched that invite code.");
  }

  const existing = db.memberships.find(
    (m) => m.householdId === household.id && m.userId === userId
  );
  if (!existing) {
    db.memberships.push({
      id: newId(),
      householdId: household.id,
      userId,
      role: "member",
      joinedAt: new Date().toISOString(),
    });
    db.familyMembers.push({
      id: newId(),
      householdId: household.id,
      linkedUserId: userId,
      name: user.displayName,
      ageGroup: "adult",
      role: "member",
      managedByGuardian: false,
      dailyActivities: [],
      outdoorExposure: "moderate",
      sensitivities: [],
      notificationEnabled: true,
      notificationChannel: "in_app",
      avatarColor: "#DCEEFF",
      createdAt: new Date().toISOString(),
    });
    writeDb(db);
  }
  return household;
}

export function seedDemoHouseholdForUser(userId: string): Household {
  const db = readDb();
  const user = db.users.find((u) => u.id === userId);
  if (!user) throw new Error("User not found.");

  const household: Household = {
    id: newId(),
    name: `${user.displayName}'s Family Home`,
    createdBy: userId,
    inviteCode: makeInviteCode(),
    pollutionEventAcknowledgedAt: null,
    createdAt: new Date().toISOString(),
  };

  db.households.push(household);
  db.memberships.push({
    id: newId(),
    householdId: household.id,
    userId,
    role: "guardian",
    joinedAt: new Date().toISOString(),
  });

  const parentId = newId();
  const childId = newId();
  const elderId = newId();
  const now = new Date().toISOString();

  db.familyMembers.push(
    {
      id: parentId,
      householdId: household.id,
      linkedUserId: userId,
      name: user.displayName,
      ageGroup: "adult",
      role: "guardian",
      managedByGuardian: false,
      dailyActivities: ["Work commute", "Grocery errands"],
      outdoorExposure: "moderate",
      sensitivities: [],
      notificationEnabled: true,
      notificationChannel: "in_app",
      avatarColor: "#DDF3E5",
      createdAt: now,
    },
    {
      id: childId,
      householdId: household.id,
      linkedUserId: null,
      name: "Aarav",
      ageGroup: "child",
      role: "member",
      managedByGuardian: true,
      dailyActivities: ["School bus", "Football practice"],
      outdoorExposure: "high",
      sensitivities: ["Dust / seasonal sensitivity"],
      notificationEnabled: true,
      notificationChannel: "in_app",
      avatarColor: "#DCEEFF",
      createdAt: now,
    },
    {
      id: elderId,
      householdId: household.id,
      linkedUserId: null,
      name: "Dadi (Grandma)",
      ageGroup: "older_adult",
      role: "member",
      managedByGuardian: false,
      dailyActivities: ["Morning park walk"],
      outdoorExposure: "moderate",
      sensitivities: ["Sensitive to winter smog"],
      notificationEnabled: true,
      notificationChannel: "digest",
      avatarColor: "#EAE3FA",
      createdAt: now,
    }
  );

  db.locations.push({
    id: newId(),
    householdId: household.id,
    label: "New Delhi, India",
    city: "New Delhi",
    region: "Delhi",
    countryCode: "IN",
    latitude: 28.6139,
    longitude: 77.209,
    aqiStandard: "INDIA_CPCB",
    isPrimary: true,
    createdAt: now,
  });

  db.activities.push(
    {
      id: newId(),
      householdId: household.id,
      memberId: elderId,
      title: "Morning Walk",
      category: "morning_walk",
      scheduledStart: "07:00",
      durationMinutes: 40,
      isOutdoor: true,
      isRecurring: true,
      recurrenceDays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
      isEnabled: true,
      status: "planned",
      createdAt: now,
    },
    {
      id: newId(),
      householdId: household.id,
      memberId: childId,
      title: "Football Practice",
      category: "outdoor_sports",
      scheduledStart: "17:00",
      durationMinutes: 60,
      isOutdoor: true,
      isRecurring: true,
      recurrenceDays: ["Mon", "Wed", "Fri"],
      isEnabled: true,
      status: "planned",
      createdAt: now,
    },
    {
      id: newId(),
      householdId: household.id,
      memberId: parentId,
      title: "Office Commute",
      category: "office_commute",
      scheduledStart: "08:45",
      durationMinutes: 45,
      isOutdoor: false,
      isRecurring: true,
      recurrenceDays: ["Mon", "Tue", "Wed", "Thu", "Fri"],
      isEnabled: true,
      status: "planned",
      createdAt: now,
    }
  );

  const livingId = newId();
  const kitchenId = newId();
  const kidsRoomId = newId();

  db.rooms.push(
    {
      id: livingId,
      householdId: household.id,
      name: "Living Room",
      roomType: "living_room",
      sizeSqm: 26,
      ventilationType: "natural_windows",
      hasWindows: true,
      indoorSources: [],
      cookingExposure: "low",
      hasPurifier: true,
      createdAt: now,
    },
    {
      id: kitchenId,
      householdId: household.id,
      name: "Kitchen",
      roomType: "kitchen",
      sizeSqm: 14,
      ventilationType: "exhaust_fan",
      hasWindows: true,
      indoorSources: ["Gas stove cooking"],
      cookingExposure: "high",
      hasPurifier: false,
      createdAt: now,
    },
    {
      id: kidsRoomId,
      householdId: household.id,
      name: "Aarav's Room",
      roomType: "childrens_room",
      sizeSqm: 16,
      ventilationType: "natural_windows",
      hasWindows: true,
      indoorSources: [],
      cookingExposure: "none",
      hasPurifier: true,
      createdAt: now,
    }
  );

  db.purifiers.push({
    id: newId(),
    householdId: household.id,
    roomId: livingId,
    modelName: "HEPA H13 Family Purifier",
    filterType: "True HEPA H13 + Activated Carbon",
    roomCoverageSqm: 32,
    installedAt: new Date(Date.now() - 120 * 86400_000).toISOString().slice(0, 10),
    manufacturerIntervalDays: 180,
    notes: "Manufacturer suggests checking pre-filter monthly in winter smog season.",
    createdAt: now,
  });

  writeDb(db);
  return household;
}

// ============================================================================
// Household Workspace Read (Strictly Isolated)
// ============================================================================

export function getHouseholdWorkspace(userId: string, householdId: string) {
  const db = readDb();
  const membership = assertHouseholdMember(db, userId, householdId);
  const household = db.households.find((h) => h.id === householdId);
  if (!household) throw new Error("Household not found.");

  const members = db.familyMembers.filter((m) => m.householdId === householdId);
  const locations = db.locations.filter((l) => l.householdId === householdId);
  const activities = db.activities.filter((a) => a.householdId === householdId);
  const rooms = db.rooms.filter((r) => r.householdId === householdId);
  const indoorReadings = db.indoorReadings.filter((r) => r.householdId === householdId);
  const purifiers = db.purifiers.filter((p) => p.householdId === householdId);
  const broadcasts = db.broadcasts
    .filter((b) => b.householdId === householdId)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const actionLogs = db.actionLogs
    .filter((l) => l.householdId === householdId)
    .sort((a, b) => Date.parse(b.loggedAt) - Date.parse(a.loggedAt));
  const consents = db.consents.filter((c) => c.householdId === householdId && c.userId === userId);
  const recommendationStates = db.recommendationStates[householdId] ?? {};
  const readinessCompletedKeys = db.readinessCompletedKeys[householdId] ?? [];

  return {
    household,
    role: membership.role,
    members,
    locations,
    primaryLocation: locations.find((l) => l.isPrimary) ?? locations[0] ?? null,
    activities,
    rooms,
    indoorReadings,
    purifiers,
    broadcasts,
    actionLogs,
    consents,
    recommendationStates,
    readinessCompletedKeys,
  };
}

// ============================================================================
// Locations
// ============================================================================

export function saveHouseholdLocation(
  userId: string,
  householdId: string,
  input: Omit<HouseholdLocation, "id" | "householdId" | "isPrimary" | "createdAt" | "aqiStandard"> & {
    aqiStandard?: HouseholdLocation["aqiStandard"];
  }
): HouseholdLocation {
  const db = readDb();
  assertHouseholdMember(db, userId, householdId);
  // Mark existing locations non-primary
  db.locations = db.locations.map((l) =>
    l.householdId === householdId ? { ...l, isPrimary: false } : l
  );
  const loc: HouseholdLocation = {
    id: newId(),
    householdId,
    label: input.label,
    city: input.city,
    region: input.region ?? null,
    countryCode: input.countryCode,
    latitude: input.latitude,
    longitude: input.longitude,
    aqiStandard: input.aqiStandard ?? defaultAqiStandardForCountry(input.countryCode),
    isPrimary: true,
    createdAt: new Date().toISOString(),
  };
  db.locations.push(loc);
  writeDb(db);
  return loc;
}

// ============================================================================
// Family Members
// ============================================================================

export function addFamilyMember(
  userId: string,
  householdId: string,
  input: Omit<FamilyMember, "id" | "householdId" | "managedByGuardian" | "createdAt" | "avatarColor"> & {
    avatarColor?: string;
  }
): FamilyMember {
  const db = readDb();
  assertGuardian(db, userId, householdId);
  const palette = ["#DDF3E5", "#DCEEFF", "#EAE3FA", "#FFE8B6", "#F7D5D1"];
  const member: FamilyMember = {
    id: newId(),
    householdId,
    linkedUserId: null,
    name: input.name,
    ageGroup: input.ageGroup,
    role: input.ageGroup === "child" ? "member" : input.role,
    managedByGuardian: input.ageGroup === "child",
    dailyActivities: input.dailyActivities,
    outdoorExposure: input.outdoorExposure,
    sensitivities: input.sensitivities,
    notificationEnabled: input.notificationEnabled,
    notificationChannel: input.notificationChannel,
    avatarColor: input.avatarColor || palette[db.familyMembers.length % palette.length],
    createdAt: new Date().toISOString(),
  };
  db.familyMembers.push(member);
  writeDb(db);
  return member;
}

export function updateFamilyMember(
  userId: string,
  householdId: string,
  memberId: string,
  patch: Partial<FamilyMember>
): FamilyMember {
  const db = readDb();
  assertGuardian(db, userId, householdId);
  const idx = db.familyMembers.findIndex(
    (m) => m.id === memberId && m.householdId === householdId
  );
  if (idx === -1) throw new Error("Family member not found.");
  const current = db.familyMembers[idx];
  const ageGroup = patch.ageGroup ?? current.ageGroup;
  db.familyMembers[idx] = {
    ...current,
    ...patch,
    ageGroup,
    managedByGuardian: ageGroup === "child" ? true : patch.managedByGuardian ?? current.managedByGuardian,
    role: ageGroup === "child" ? "member" : patch.role ?? current.role,
  };
  writeDb(db);
  return db.familyMembers[idx];
}

export function deleteFamilyMember(userId: string, householdId: string, memberId: string): void {
  const db = readDb();
  assertGuardian(db, userId, householdId);
  const target = db.familyMembers.find(
    (m) => m.id === memberId && m.householdId === householdId
  );
  if (!target) throw new Error("Family member not found.");
  if (target.linkedUserId === userId) {
    throw new Error("You cannot delete your own guardian profile from this screen; use Account Settings to delete your account.");
  }
  db.familyMembers = db.familyMembers.filter((m) => m.id !== memberId);
  db.activities = db.activities.filter((a) => a.memberId !== memberId);
  writeDb(db);
}

// ============================================================================
// Activities & Routine Memory
// ============================================================================

export function addActivity(
  userId: string,
  householdId: string,
  input: Omit<FamilyActivity, "id" | "householdId" | "status" | "createdAt">
): FamilyActivity {
  const db = readDb();
  assertHouseholdMember(db, userId, householdId);
  const memberExists = db.familyMembers.some(
    (m) => m.id === input.memberId && m.householdId === householdId
  );
  if (!memberExists) throw new Error("Selected family member does not belong to this household.");

  const act: FamilyActivity = {
    id: newId(),
    householdId,
    memberId: input.memberId,
    title: input.title,
    category: input.category,
    scheduledStart: input.scheduledStart,
    durationMinutes: input.durationMinutes,
    isOutdoor: input.isOutdoor,
    isRecurring: input.isRecurring,
    recurrenceDays: input.recurrenceDays,
    isEnabled: input.isEnabled,
    status: "planned",
    createdAt: new Date().toISOString(),
  };
  db.activities.push(act);
  writeDb(db);
  return act;
}

export function updateActivity(
  userId: string,
  householdId: string,
  activityId: string,
  patch: Partial<FamilyActivity>
): FamilyActivity {
  const db = readDb();
  assertHouseholdMember(db, userId, householdId);
  const idx = db.activities.findIndex(
    (a) => a.id === activityId && a.householdId === householdId
  );
  if (idx === -1) throw new Error("Activity not found.");
  db.activities[idx] = { ...db.activities[idx], ...patch };
  writeDb(db);
  return db.activities[idx];
}

export function deleteActivity(userId: string, householdId: string, activityId: string): void {
  const db = readDb();
  assertHouseholdMember(db, userId, householdId);
  db.activities = db.activities.filter(
    (a) => !(a.id === activityId && a.householdId === householdId)
  );
  writeDb(db);
}

// ============================================================================
// Rooms, Indoor Readings & Purifiers
// ============================================================================

export function addRoom(
  userId: string,
  householdId: string,
  input: Omit<HomeRoom, "id" | "householdId" | "createdAt">
): HomeRoom {
  const db = readDb();
  assertHouseholdMember(db, userId, householdId);
  const room: HomeRoom = {
    id: newId(),
    householdId,
    ...input,
    createdAt: new Date().toISOString(),
  };
  db.rooms.push(room);
  writeDb(db);
  return room;
}

export function deleteRoom(userId: string, householdId: string, roomId: string): void {
  const db = readDb();
  assertHouseholdMember(db, userId, householdId);
  db.rooms = db.rooms.filter((r) => !(r.id === roomId && r.householdId === householdId));
  db.indoorReadings = db.indoorReadings.filter((r) => r.roomId !== roomId);
  writeDb(db);
}

export function addIndoorReading(
  userId: string,
  householdId: string,
  input: Omit<IndoorReading, "id" | "householdId" | "measuredAt">
): IndoorReading {
  const db = readDb();
  assertHouseholdMember(db, userId, householdId);
  const roomExists = db.rooms.some((r) => r.id === input.roomId && r.householdId === householdId);
  if (!roomExists) throw new Error("Room not found in this household.");
  const reading: IndoorReading = {
    id: newId(),
    householdId,
    ...input,
    measuredAt: new Date().toISOString(),
  };
  db.indoorReadings.push(reading);
  writeDb(db);
  return reading;
}

export function addPurifier(
  userId: string,
  householdId: string,
  input: Omit<PurifierDevice, "id" | "householdId" | "createdAt">
): PurifierDevice {
  const db = readDb();
  assertHouseholdMember(db, userId, householdId);
  const purifier: PurifierDevice = {
    id: newId(),
    householdId,
    ...input,
    createdAt: new Date().toISOString(),
  };
  db.purifiers.push(purifier);
  if (input.roomId) {
    db.rooms = db.rooms.map((r) =>
      r.id === input.roomId && r.householdId === householdId ? { ...r, hasPurifier: true } : r
    );
  }
  writeDb(db);
  return purifier;
}

// ============================================================================
// Broadcasts, Recommendations, Action Logs & Readiness
// ============================================================================

export function addBroadcast(
  userId: string,
  householdId: string,
  input: Omit<BroadcastMessage, "id" | "householdId" | "senderName" | "acknowledgedBy" | "completedBy" | "createdAt">
): BroadcastMessage {
  const db = readDb();
  assertHouseholdMember(db, userId, householdId);
  const sender = db.users.find((u) => u.id === userId);
  const msg: BroadcastMessage = {
    id: newId(),
    householdId,
    senderName: sender?.displayName ?? "Parent",
    title: input.title,
    message: input.message,
    kind: input.kind,
    recipientMemberIds: input.recipientMemberIds,
    acknowledgedBy: [],
    completedBy: [],
    createdAt: new Date().toISOString(),
  };
  db.broadcasts.push(msg);
  writeDb(db);
  return msg;
}

export function updateBroadcastStatus(
  userId: string,
  householdId: string,
  broadcastId: string,
  memberId: string,
  action: "acknowledge" | "complete"
): BroadcastMessage {
  const db = readDb();
  assertHouseholdMember(db, userId, householdId);
  const idx = db.broadcasts.findIndex(
    (b) => b.id === broadcastId && b.householdId === householdId
  );
  if (idx === -1) throw new Error("Broadcast not found.");
  const b = db.broadcasts[idx];
  if (action === "acknowledge" && !b.acknowledgedBy.includes(memberId)) {
    b.acknowledgedBy.push(memberId);
  }
  if (action === "complete" && !b.completedBy.includes(memberId)) {
    b.completedBy.push(memberId);
    if (!b.acknowledgedBy.includes(memberId)) b.acknowledgedBy.push(memberId);
  }
  db.broadcasts[idx] = b;
  writeDb(db);
  return b;
}

export function setRecommendationStatus(
  userId: string,
  householdId: string,
  recommendationId: string,
  status: "active" | "accepted" | "completed" | "dismissed"
): void {
  const db = readDb();
  assertHouseholdMember(db, userId, householdId);
  db.recommendationStates[householdId] = {
    ...(db.recommendationStates[householdId] ?? {}),
    [recommendationId]: status,
  };
  writeDb(db);
}

export function addActionLog(
  userId: string,
  householdId: string,
  input: Omit<ActionLog, "id" | "householdId" | "loggedAt">
): ActionLog {
  const db = readDb();
  assertHouseholdMember(db, userId, householdId);
  const log: ActionLog = {
    id: newId(),
    householdId,
    ...input,
    loggedAt: new Date().toISOString(),
  };
  db.actionLogs.push(log);
  writeDb(db);
  return log;
}

export function toggleReadinessKey(userId: string, householdId: string, key: string): string[] {
  const db = readDb();
  assertHouseholdMember(db, userId, householdId);
  const current = new Set(db.readinessCompletedKeys[householdId] ?? []);
  if (current.has(key)) current.delete(key);
  else current.add(key);
  db.readinessCompletedKeys[householdId] = Array.from(current);
  writeDb(db);
  return db.readinessCompletedKeys[householdId];
}

export function saveConsent(
  userId: string,
  householdId: string,
  consentType: ConsentRecord["consentType"],
  granted: boolean
): ConsentRecord {
  const db = readDb();
  assertHouseholdMember(db, userId, householdId);
  db.consents = db.consents.filter(
    (c) => !(c.userId === userId && c.householdId === householdId && c.consentType === consentType)
  );
  const record: ConsentRecord = {
    id: newId(),
    userId,
    householdId,
    consentType,
    granted,
    grantedAt: new Date().toISOString(),
  };
  db.consents.push(record);
  writeDb(db);
  return record;
}

// ============================================================================
// Chat Sessions & Messages
// ============================================================================

export function getOrCreateChatSession(
  userId: string,
  householdId: string,
  sessionId?: string | null,
  explanationStyle: ExplanationStyle = "simple"
): { session: ChatSessionRecord; messages: ChatMessage[] } {
  const db = readDb();
  assertHouseholdMember(db, userId, householdId);
  let session = sessionId
    ? db.chatSessions.find((s) => s.id === sessionId && s.householdId === householdId)
    : db.chatSessions
        .filter((s) => s.householdId === householdId && s.userId === userId)
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0];

  if (!session) {
    session = {
      id: newId(),
      householdId,
      userId,
      title: "Aero Family Chat",
      explanationStyle,
      createdAt: new Date().toISOString(),
    };
    db.chatSessions.push(session);
    writeDb(db);
  }

  const messages = db.chatMessages
    .filter((m) => m.sessionId === session.id)
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));

  return { session, messages };
}

export function listChatSessions(userId: string, householdId: string): ChatSessionRecord[] {
  const db = readDb();
  assertHouseholdMember(db, userId, householdId);
  return db.chatSessions
    .filter((s) => s.householdId === householdId)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

export function createNewChatSession(
  userId: string,
  householdId: string,
  explanationStyle: ExplanationStyle = "simple"
): ChatSessionRecord {
  const db = readDb();
  assertHouseholdMember(db, userId, householdId);
  const session: ChatSessionRecord = {
    id: newId(),
    householdId,
    userId,
    title: `Aero Chat · ${new Date().toLocaleDateString()}`,
    explanationStyle,
    createdAt: new Date().toISOString(),
  };
  db.chatSessions.push(session);
  writeDb(db);
  return session;
}

export function appendChatMessages(
  userId: string,
  householdId: string,
  sessionId: string,
  items: Array<Omit<ChatMessage, "id" | "sessionId" | "createdAt">>
): ChatMessage[] {
  const db = readDb();
  assertHouseholdMember(db, userId, householdId);
  const session = db.chatSessions.find((s) => s.id === sessionId && s.householdId === householdId);
  if (!session) throw new Error("Chat session not found.");
  const created: ChatMessage[] = items.map((item) => ({
    id: newId(),
    sessionId,
    role: item.role,
    content: item.content,
    structuredPayload: item.structuredPayload ?? null,
    createdAt: new Date().toISOString(),
  }));
  db.chatMessages.push(...created);
  writeDb(db);
  return created;
}
