import { NextResponse } from "next/server";
import { handleApiError, requireUser, resolveActiveHouseholdId } from "@/lib/api/helpers";
import { updateBroadcastStatusRepo } from "@/lib/db/index";

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { id } = await context.params;
    const householdId = await resolveActiveHouseholdId(user.id);
    if (!householdId) return NextResponse.json({ error: "No active household." }, { status: 400 });

    const body = (await req.json()) as {
      memberId: string;
      action: "acknowledge" | "complete";
    };
    if (!body.memberId || !["acknowledge", "complete"].includes(body.action)) {
      return NextResponse.json({ error: "memberId and valid action are required." }, { status: 400 });
    }

    const broadcast = await updateBroadcastStatusRepo(user.id, householdId, id, body.memberId, body.action);
    return NextResponse.json({ broadcast });
  } catch (err) {
    return handleApiError(err);
  }
}
