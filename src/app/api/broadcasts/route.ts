import { NextResponse } from "next/server";
import { handleApiError, requireUser, resolveActiveHouseholdId } from "@/lib/api/helpers";
import { addBroadcastRepo } from "@/lib/db/index";
import { broadcastInputSchema } from "@/lib/validation/schemas";

export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const householdId = await resolveActiveHouseholdId(user.id);
    if (!householdId) return NextResponse.json({ error: "No active household." }, { status: 400 });

    const body = await req.json();
    const parsed = broadcastInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
    }

    const broadcast = await addBroadcastRepo(user.id, householdId, parsed.data);
    return NextResponse.json({ broadcast }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
