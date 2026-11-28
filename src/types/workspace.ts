import type {
  BetterTimeResult,
  HouseholdDecisionSummary,
  RoomGuidance,
  SustainableChoice,
} from "@/lib/safety/engine";
import type {
  ActionLog,
  AirEventHistoryItem,
  BroadcastMessage,
  ConsentRecord,
  EnvironmentalSnapshot,
  FamilyActivity,
  FamilyMember,
  HomeRoom,
  Household,
  HouseholdLocation,
  IndoorReading,
  PurifierDevice,
  ReadinessItem,
  SafetyRecommendation,
  UserAccount,
} from "@/types/domain";

export interface WorkspacePayload {
  user: UserAccount;
  needsHousehold?: boolean;
  needsLocation?: boolean;
  household?: Household;
  role?: "guardian" | "member";
  members: FamilyMember[];
  locations: HouseholdLocation[];
  primaryLocation: HouseholdLocation | null;
  activities: FamilyActivity[];
  rooms: HomeRoom[];
  indoorReadings: IndoorReading[];
  purifiers: PurifierDevice[];
  broadcasts: BroadcastMessage[];
  actionLogs: ActionLog[];
  consents: ConsentRecord[];
  snapshot: EnvironmentalSnapshot | null;
  safety: {
    summary: HouseholdDecisionSummary;
    recommendations: SafetyRecommendation[];
    betterTime: BetterTimeResult;
  } | null;
  roomGuidance: RoomGuidance[];
  sustainableChoices: SustainableChoice[];
  readiness: ReadinessItem[];
  eventHistory: AirEventHistoryItem[];
}
