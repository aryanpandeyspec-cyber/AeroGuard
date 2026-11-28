import { NextResponse } from "next/server";
import {
  handleApiError,
  requireUser,
  resolveActiveHouseholdId,
} from "@/lib/api/helpers";
import { getHouseholdWorkspaceRepo } from "@/lib/db/index";
import { checkRateLimit } from "@/lib/env/cache";
import { getEnvironmentalSnapshot } from "@/lib/env/service";
import {
  buildEventHistoryFromSnapshot,
  buildReadinessScorecard,
  evaluateHouseholdSafety,
  generateRoomGuidance,
  generateSustainableChoices,
} from "@/lib/safety/engine";

export async function GET(req: Request) {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const forceRefresh = searchParams.get("refresh") === "1";
    const requestedHid = searchParams.get("householdId");
    const householdId = await resolveActiveHouseholdId(user.id, requestedHid);

    if (!householdId) {
      return NextResponse.json({
        user,
        needsHousehold: true,
      });
    }

    const ws = await getHouseholdWorkspaceRepo(user.id, householdId);

    if (!ws.primaryLocation) {
      return NextResponse.json({
        user,
        needsLocation: true,
        ...ws,
        snapshot: null,
        safety: null,
        roomGuidance: [],
        sustainableChoices: [],
        readiness: [],
        eventHistory: [],
      });
    }

    if (forceRefresh && !checkRateLimit(`refresh:${user.id}`, 15, 60_000)) {
      return NextResponse.json(
        { error: "Please wait a moment before refreshing environmental feeds again." },
        { status: 429 }
      );
    }

    const snapshot = await getEnvironmentalSnapshot(ws.primaryLocation, { forceRefresh });
    const safety = evaluateHouseholdSafety({
      householdId,
      snapshot,
      members: ws.members,
      activities: ws.activities,
      rooms: ws.rooms,
    });

    // Apply persisted recommendation statuses (accepted, completed, dismissed)
    const mergedRecommendations = safety.recommendations.map((rec) => ({
      ...rec,
      status: ws.recommendationStates[rec.id] ?? rec.status,
    }));

    const roomGuidance = generateRoomGuidance({
      rooms: ws.rooms,
      indoorReadings: ws.indoorReadings,
      outdoorReading: snapshot.current,
      purifiers: ws.purifiers,
    });

    const sustainableChoices = generateSustainableChoices(snapshot.current);
    const readiness = buildReadinessScorecard({
      rooms: ws.rooms,
      purifiers: ws.purifiers,
      activities: ws.activities,
      snapshot,
      completedKeys: new Set(ws.readinessCompletedKeys),
    });
    const eventHistory = buildEventHistoryFromSnapshot(householdId, snapshot);

    return NextResponse.json({
      user,
      needsHousehold: false,
      needsLocation: false,
      ...ws,
      snapshot,
      safety: {
        summary: safety.summary,
        recommendations: mergedRecommendations,
        betterTime: safety.betterTime,
      },
      roomGuidance,
      sustainableChoices,
      readiness,
      eventHistory,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
