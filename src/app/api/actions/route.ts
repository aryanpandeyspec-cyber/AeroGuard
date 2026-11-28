import { NextResponse } from "next/server";
import { z } from "zod";
import {
  handleApiError,
  parseJsonBody,
  requireUser,
  resolveActiveHouseholdId,
} from "@/lib/api/helpers";
import { addActionLogRepo, toggleReadinessKeyRepo } from "@/lib/db/index";
import { actionLogInputSchema, readinessToggleSchema } from "@/lib/validation/schemas";

const actionsPostSchema = z.union([readinessToggleSchema, actionLogInputSchema]);

export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const householdId = await resolveActiveHouseholdId(user.id);
    if (!householdId) return NextResponse.json({ error: "No active household." }, { status: 400 });

    const parsed = await parseJsonBody(req, actionsPostSchema);
    if (parsed.response) return parsed.response;

    if ("readinessKey" in parsed.data) {
      const completedKeys = await toggleReadinessKeyRepo(
        user.id,
        householdId,
        parsed.data.readinessKey
      );
      return NextResponse.json({ completedKeys });
    }

    const log = await addActionLogRepo(user.id, householdId, {
      memberId: parsed.data.memberId ?? null,
      actionKind: parsed.data.actionKind,
      title: parsed.data.title,
      impactCategory: parsed.data.impactCategory,
      estimatedCo2SavedKg: parsed.data.estimatedCo2SavedKg ?? null,
      assumptions: parsed.data.assumptions ?? null,
    });
    return NextResponse.json({ log }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
