import { NextResponse } from "next/server";
import { handleApiError, requireUser, resolveActiveHouseholdId } from "@/lib/api/helpers";
import { addActionLogRepo, deleteActivityRepo, updateActivityRepo } from "@/lib/db/index";
import { activityPatchSchema } from "@/lib/validation/schemas";

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { id } = await context.params;
    const householdId = await resolveActiveHouseholdId(user.id);
    if (!householdId) return NextResponse.json({ error: "No active household." }, { status: 400 });

    const body = await req.json();
    const parsed = activityPatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
    }

    const activity = await updateActivityRepo(user.id, householdId, id, parsed.data);
    if (parsed.data.status === "adjusted" || parsed.data.status === "moved_indoors") {
      await addActionLogRepo(user.id, householdId, {
        memberId: activity.memberId,
        actionKind: "activity_modified",
        title: `Updated "${activity.title}" (${parsed.data.status.replace("_", " ")})`,
        impactCategory: "personal_protection",
        estimatedCo2SavedKg: null,
        assumptions: null,
      });
    }
    return NextResponse.json({ activity });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(_req: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { id } = await context.params;
    const householdId = await resolveActiveHouseholdId(user.id);
    if (!householdId) return NextResponse.json({ error: "No active household." }, { status: 400 });

    await deleteActivityRepo(user.id, householdId, id);
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}
