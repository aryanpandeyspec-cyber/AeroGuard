import { NextResponse } from "next/server";
import { handleApiError, requireUser, resolveActiveHouseholdId } from "@/lib/api/helpers";
import { addPurifier } from "@/lib/db/repository";
import { purifierInputSchema } from "@/lib/validation/schemas";

export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const householdId = await resolveActiveHouseholdId(user.id);
    if (!householdId) return NextResponse.json({ error: "No active household." }, { status: 400 });

    const body = await req.json();
    const parsed = purifierInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
    }

    const purifier = addPurifier(user.id, householdId, {
      ...parsed.data,
      roomId: parsed.data.roomId ?? null,
      notes: parsed.data.notes ?? null,
    });
    return NextResponse.json({ purifier }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
