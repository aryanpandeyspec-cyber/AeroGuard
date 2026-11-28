import { NextResponse } from "next/server";
import { handleApiError, requireUser, resolveActiveHouseholdId } from "@/lib/api/helpers";
import { addActionLogRepo, toggleReadinessKeyRepo } from "@/lib/db/index";
import { actionLogInputSchema } from "@/lib/validation/schemas";

export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const householdId = await resolveActiveHouseholdId(user.id);
    if (!householdId) return NextResponse.json({ error: "No active household." }, { status: 400 });

    const body = await req.json();

    if (body.readinessKey && typeof body.readinessKey === "string") {
      const completedKeys = await toggleReadinessKeyRepo(user.id, householdId, body.readinessKey);
      return NextResponse.json({ completedKeys });
    }

    const parsed = actionLogInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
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
