import { NextResponse } from "next/server";
import { askAeroAssistant } from "@/lib/ai/aero";
import { handleApiError, requireUser, resolveActiveHouseholdId } from "@/lib/api/helpers";
import {
  appendChatMessagesRepo,
  createNewChatSessionRepo,
  getHouseholdWorkspaceRepo,
  getOrCreateChatSessionRepo,
  listChatSessionsRepo,
} from "@/lib/db/index";
import { getEnvironmentalSnapshot } from "@/lib/env/service";
import { checkRateLimit } from "@/lib/env/cache";
import { evaluateHouseholdSafety } from "@/lib/safety/engine";
import { chatRequestSchema } from "@/lib/validation/schemas";

export async function GET(req: Request) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const householdId = await resolveActiveHouseholdId(user.id);
    if (!householdId) return NextResponse.json({ error: "No active household." }, { status: 400 });

    const { searchParams } = new URL(req.url);
    const sessionId = searchParams.get("sessionId");
    const sessions = await listChatSessionsRepo(user.id, householdId);
    const current = await getOrCreateChatSessionRepo(user.id, householdId, sessionId, user.preferredExplanationStyle);

    return NextResponse.json({
      sessions,
      activeSession: current.session,
      messages: current.messages,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!checkRateLimit(`aero:${user.id}`, 25, 60_000)) {
    return NextResponse.json({ error: "Please wait a few seconds before sending more questions." }, { status: 429 });
  }

  try {
    const householdId = await resolveActiveHouseholdId(user.id);
    if (!householdId) return NextResponse.json({ error: "No active household." }, { status: 400 });

    const body = await req.json();

    if (body.action === "new_session") {
      const session = await createNewChatSessionRepo(user.id, householdId, user.preferredExplanationStyle);
      return NextResponse.json({ session, messages: [] }, { status: 201 });
    }

    const parsed = chatRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
    }

    const ws = await getHouseholdWorkspaceRepo(user.id, householdId);
    if (!ws.primaryLocation) {
      return NextResponse.json(
        { error: "Please select a household location before chatting with Aero." },
        { status: 400 }
      );
    }

    const snapshot = await getEnvironmentalSnapshot(ws.primaryLocation);
    const safety = evaluateHouseholdSafety({
      householdId,
      snapshot,
      members: ws.members,
      activities: ws.activities,
      rooms: ws.rooms,
    });

    const { session } = await getOrCreateChatSessionRepo(
      user.id,
      householdId,
      parsed.data.sessionId,
      parsed.data.explanationStyle
    );

    const structured = await askAeroAssistant({
      question: parsed.data.message,
      style: parsed.data.explanationStyle,
      context: {
        snapshot,
        members: ws.members,
        activities: ws.activities,
        rooms: ws.rooms,
        indoorReadings: ws.indoorReadings,
        recommendations: safety.recommendations,
      },
    });

    const created = await appendChatMessagesRepo(user.id, householdId, session.id, [
      {
        role: "user",
        content: parsed.data.message,
        structuredPayload: null,
      },
      {
        role: "assistant",
        content: structured.directAnswer,
        structuredPayload: structured,
      },
    ]);

    return NextResponse.json({
      session,
      messages: created,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
