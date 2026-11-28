import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  addActivity,
  addBroadcast,
  addFamilyMember,
  authenticateUser,
  createHousehold,
  createUserAccount,
  deleteUserAccount,
  ForbiddenError,
  getHouseholdWorkspace,
  getUserById,
  saveHouseholdLocation,
  updateBroadcastStatus,
} from "@/lib/db/repository";

let tmpDbPath = "";

beforeEach(() => {
  tmpDbPath = path.join(os.tmpdir(), `aeroguard-test-${Date.now()}-${Math.random()}.json`);
  process.env.AEROGUARD_DB_PATH = tmpDbPath;
});

afterEach(() => {
  if (tmpDbPath && fs.existsSync(tmpDbPath)) {
    fs.unlinkSync(tmpDbPath);
  }
  delete process.env.AEROGUARD_DB_PATH;
});

describe("Auth, Household Isolation & Persistence", () => {
  it("creates accounts, authenticates, builds households, and isolates data between users", () => {
    const alice = createUserAccount({
      email: "alice@example.com",
      password: "password123",
      displayName: "Alice",
    });
    const bob = createUserAccount({
      email: "bob@example.com",
      password: "password456",
      displayName: "Bob",
    });

    expect(authenticateUser("alice@example.com", "password123")?.id).toBe(alice.id);
    expect(authenticateUser("alice@example.com", "wrongpass")).toBeNull();

    const aliceHome = createHousehold(alice.id, "Alice Household");
    saveHouseholdLocation(alice.id, aliceHome.id, {
      label: "London, UK",
      city: "London",
      region: "England",
      countryCode: "GB",
      latitude: 51.5074,
      longitude: -0.1278,
    });

    const child = addFamilyMember(alice.id, aliceHome.id, {
      name: "Leo",
      ageGroup: "child",
      role: "member",
      dailyActivities: ["School walk"],
      outdoorExposure: "moderate",
      sensitivities: [],
      notificationEnabled: true,
      notificationChannel: "in_app",
    });
    expect(child.managedByGuardian).toBe(true);

    // Bob must NOT be able to read or mutate Alice's household
    expect(() => getHouseholdWorkspace(bob.id, aliceHome.id)).toThrow(ForbiddenError);
    expect(() =>
      addActivity(bob.id, aliceHome.id, {
        memberId: child.id,
        title: "Unauthorized",
        category: "other",
        scheduledStart: "09:00",
        durationMinutes: 30,
        isOutdoor: true,
        isRecurring: false,
        recurrenceDays: [],
        isEnabled: true,
      })
    ).toThrow(ForbiddenError);

    // Alice can schedule activity & send broadcast with ack tracking
    const act = addActivity(alice.id, aliceHome.id, {
      memberId: child.id,
      title: "Park Play",
      category: "outdoor_sports",
      scheduledStart: "16:30",
      durationMinutes: 45,
      isOutdoor: true,
      isRecurring: true,
      recurrenceDays: ["Sat"],
      isEnabled: true,
    });
    expect(act.title).toBe("Park Play");

    const msg = addBroadcast(alice.id, aliceHome.id, {
      title: "Move play indoors",
      message: "Air deteriorated this afternoon.",
      kind: "broadcast",
      recipientMemberIds: [child.id],
    });
    const acked = updateBroadcastStatus(alice.id, aliceHome.id, msg.id, child.id, "complete");
    expect(acked.acknowledgedBy).toContain(child.id);
    expect(acked.completedBy).toContain(child.id);

    const ws = getHouseholdWorkspace(alice.id, aliceHome.id);
    expect(ws.members).toHaveLength(2);
    expect(ws.activities).toHaveLength(1);
    expect(ws.primaryLocation?.aqiStandard).toBe("EU_EAQI");

    // Account deletion cleans up user & owned household
    deleteUserAccount(alice.id);
    expect(getUserById(alice.id)).toBeNull();
  });
});
