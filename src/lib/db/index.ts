import { clearSessionCookie, getSessionUserId, setSessionCookie } from "@/lib/auth/session";
import * as local from "@/lib/db/repository";
import * as sb from "@/lib/db/supabase-repository";
import { isSupabaseActive } from "@/lib/supabase/server";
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

export { ForbiddenError } from "@/lib/db/repository";

export async function signUpAndCreateSession(params: {
  email: string;
  password: string;
  displayName: string;
}): Promise<{ user: UserAccount; requiresEmailConfirmation: boolean }> {
  if (isSupabaseActive()) {
    return sb.sbSignUp(params);
  }
  const user = local.createUserAccount(params);
  await setSessionCookie(user.id);
  return { user, requiresEmailConfirmation: false };
}

export async function signInAndCreateSession(
  email: string,
  password: string
): Promise<UserAccount | null> {
  if (isSupabaseActive()) {
    return sb.sbSignIn(email, password);
  }
  const user = local.authenticateUser(email, password);
  if (!user) return null;
  await setSessionCookie(user.id);
  return user;
}

export async function signOutCurrentSession(): Promise<void> {
  if (isSupabaseActive()) {
    await sb.sbSignOut();
  }
  await clearSessionCookie();
}

export async function getAuthenticatedUser(): Promise<UserAccount | null> {
  if (isSupabaseActive()) {
    return sb.sbGetCurrentUser();
  }
  const userId = await getSessionUserId();
  if (!userId) return null;
  return local.getUserById(userId);
}

export async function updateUserPreferencesRepo(
  userId: string,
  patch: { displayName?: string; preferredExplanationStyle?: ExplanationStyle; preferredLocale?: string }
): Promise<UserAccount> {
  return isSupabaseActive()
    ? sb.sbUpdateUserPreferences(userId, patch)
    : local.updateUserPreferences(userId, patch);
}

export async function deleteUserAccountRepo(userId: string): Promise<void> {
  if (isSupabaseActive()) {
    await sb.sbDeleteUserAccount(userId);
    await clearSessionCookie();
    return;
  }
  local.deleteUserAccount(userId);
  await clearSessionCookie();
}

export async function getUserHouseholdsRepo(userId: string) {
  return isSupabaseActive() ? sb.sbGetUserHouseholds(userId) : local.getUserHouseholds(userId);
}

export async function createHouseholdRepo(userId: string, name: string): Promise<Household> {
  return isSupabaseActive() ? sb.sbCreateHousehold(userId, name) : local.createHousehold(userId, name);
}

export async function joinHouseholdByCodeRepo(userId: string, inviteCode: string): Promise<Household> {
  return isSupabaseActive()
    ? sb.sbJoinHouseholdByCode(userId, inviteCode)
    : local.joinHouseholdByCode(userId, inviteCode);
}

export async function seedDemoHouseholdForUserRepo(userId: string): Promise<Household> {
  return isSupabaseActive()
    ? sb.sbSeedDemoHouseholdForUser(userId)
    : local.seedDemoHouseholdForUser(userId);
}

export async function getHouseholdWorkspaceRepo(userId: string, householdId: string) {
  return isSupabaseActive()
    ? sb.sbGetHouseholdWorkspace(userId, householdId)
    : local.getHouseholdWorkspace(userId, householdId);
}

export async function saveHouseholdLocationRepo(
  userId: string,
  householdId: string,
  input: Omit<HouseholdLocation, "id" | "householdId" | "isPrimary" | "createdAt" | "aqiStandard"> & {
    aqiStandard?: HouseholdLocation["aqiStandard"];
  }
): Promise<HouseholdLocation> {
  return isSupabaseActive()
    ? sb.sbSaveHouseholdLocation(userId, householdId, input)
    : local.saveHouseholdLocation(userId, householdId, input);
}

export async function addFamilyMemberRepo(
  userId: string,
  householdId: string,
  input: Omit<FamilyMember, "id" | "householdId" | "managedByGuardian" | "createdAt" | "avatarColor"> & {
    avatarColor?: string;
  }
): Promise<FamilyMember> {
  return isSupabaseActive()
    ? sb.sbAddFamilyMember(userId, householdId, input)
    : local.addFamilyMember(userId, householdId, input);
}

export async function updateFamilyMemberRepo(
  userId: string,
  householdId: string,
  memberId: string,
  patch: Partial<FamilyMember>
): Promise<FamilyMember> {
  return isSupabaseActive()
    ? sb.sbUpdateFamilyMember(userId, householdId, memberId, patch)
    : local.updateFamilyMember(userId, householdId, memberId, patch);
}

export async function deleteFamilyMemberRepo(
  userId: string,
  householdId: string,
  memberId: string
): Promise<void> {
  return isSupabaseActive()
    ? sb.sbDeleteFamilyMember(userId, householdId, memberId)
    : local.deleteFamilyMember(userId, householdId, memberId);
}

export async function addActivityRepo(
  userId: string,
  householdId: string,
  input: Omit<FamilyActivity, "id" | "householdId" | "status" | "createdAt">
): Promise<FamilyActivity> {
  return isSupabaseActive()
    ? sb.sbAddActivity(userId, householdId, input)
    : local.addActivity(userId, householdId, input);
}

export async function updateActivityRepo(
  userId: string,
  householdId: string,
  activityId: string,
  patch: Partial<FamilyActivity>
): Promise<FamilyActivity> {
  return isSupabaseActive()
    ? sb.sbUpdateActivity(userId, householdId, activityId, patch)
    : local.updateActivity(userId, householdId, activityId, patch);
}

export async function deleteActivityRepo(
  userId: string,
  householdId: string,
  activityId: string
): Promise<void> {
  return isSupabaseActive()
    ? sb.sbDeleteActivity(userId, householdId, activityId)
    : local.deleteActivity(userId, householdId, activityId);
}

export async function addRoomRepo(
  userId: string,
  householdId: string,
  input: Omit<HomeRoom, "id" | "householdId" | "createdAt">
): Promise<HomeRoom> {
  return isSupabaseActive() ? sb.sbAddRoom(userId, householdId, input) : local.addRoom(userId, householdId, input);
}

export async function deleteRoomRepo(userId: string, householdId: string, roomId: string): Promise<void> {
  return isSupabaseActive()
    ? sb.sbDeleteRoom(userId, householdId, roomId)
    : local.deleteRoom(userId, householdId, roomId);
}

export async function addIndoorReadingRepo(
  userId: string,
  householdId: string,
  input: Omit<IndoorReading, "id" | "householdId" | "measuredAt">
): Promise<IndoorReading> {
  return isSupabaseActive()
    ? sb.sbAddIndoorReading(userId, householdId, input)
    : local.addIndoorReading(userId, householdId, input);
}

export async function addPurifierRepo(
  userId: string,
  householdId: string,
  input: Omit<PurifierDevice, "id" | "householdId" | "createdAt">
): Promise<PurifierDevice> {
  return isSupabaseActive()
    ? sb.sbAddPurifier(userId, householdId, input)
    : local.addPurifier(userId, householdId, input);
}

export async function addBroadcastRepo(
  userId: string,
  householdId: string,
  input: Omit<BroadcastMessage, "id" | "householdId" | "senderName" | "acknowledgedBy" | "completedBy" | "createdAt">
): Promise<BroadcastMessage> {
  return isSupabaseActive()
    ? sb.sbAddBroadcast(userId, householdId, input)
    : local.addBroadcast(userId, householdId, input);
}

export async function updateBroadcastStatusRepo(
  userId: string,
  householdId: string,
  broadcastId: string,
  memberId: string,
  action: "acknowledge" | "complete"
): Promise<BroadcastMessage> {
  return isSupabaseActive()
    ? sb.sbUpdateBroadcastStatus(userId, householdId, broadcastId, memberId, action)
    : local.updateBroadcastStatus(userId, householdId, broadcastId, memberId, action);
}

export async function setRecommendationStatusRepo(
  userId: string,
  householdId: string,
  recommendationId: string,
  status: "active" | "accepted" | "completed" | "dismissed"
): Promise<void> {
  return isSupabaseActive()
    ? sb.sbSetRecommendationStatus(userId, householdId, recommendationId, status)
    : local.setRecommendationStatus(userId, householdId, recommendationId, status);
}

export async function addActionLogRepo(
  userId: string,
  householdId: string,
  input: Omit<ActionLog, "id" | "householdId" | "loggedAt">
): Promise<ActionLog> {
  return isSupabaseActive()
    ? sb.sbAddActionLog(userId, householdId, input)
    : local.addActionLog(userId, householdId, input);
}

export async function toggleReadinessKeyRepo(
  userId: string,
  householdId: string,
  key: string
): Promise<string[]> {
  return isSupabaseActive()
    ? sb.sbToggleReadinessKey(userId, householdId, key)
    : local.toggleReadinessKey(userId, householdId, key);
}

export async function saveConsentRepo(
  userId: string,
  householdId: string,
  consentType: ConsentRecord["consentType"],
  granted: boolean
): Promise<ConsentRecord> {
  return isSupabaseActive()
    ? sb.sbSaveConsent(userId, householdId, consentType, granted)
    : local.saveConsent(userId, householdId, consentType, granted);
}

export async function getOrCreateChatSessionRepo(
  userId: string,
  householdId: string,
  sessionId?: string | null,
  explanationStyle: ExplanationStyle = "simple"
) {
  return isSupabaseActive()
    ? sb.sbGetOrCreateChatSession(userId, householdId, sessionId, explanationStyle)
    : local.getOrCreateChatSession(userId, householdId, sessionId, explanationStyle);
}

export async function listChatSessionsRepo(userId: string, householdId: string) {
  return isSupabaseActive()
    ? sb.sbListChatSessions(userId, householdId)
    : local.listChatSessions(userId, householdId);
}

export async function createNewChatSessionRepo(
  userId: string,
  householdId: string,
  explanationStyle: ExplanationStyle = "simple"
) {
  return isSupabaseActive()
    ? sb.sbCreateNewChatSession(userId, householdId, explanationStyle)
    : local.createNewChatSession(userId, householdId, explanationStyle);
}

export async function appendChatMessagesRepo(
  userId: string,
  householdId: string,
  sessionId: string,
  items: Array<Omit<ChatMessage, "id" | "sessionId" | "createdAt">>
) {
  return isSupabaseActive()
    ? sb.sbAppendChatMessages(userId, householdId, sessionId, items)
    : local.appendChatMessages(userId, householdId, sessionId, items);
}
