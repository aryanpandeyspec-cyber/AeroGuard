import { NextResponse } from "next/server";
import { handleApiError, requireUser, resolveActiveHouseholdId } from "@/lib/api/helpers";
import { saveHouseholdLocationRepo } from "@/lib/db/index";
import { locationInputSchema } from "@/lib/validation/schemas";

export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const householdId = await resolveActiveHouseholdId(user.id);
    if (!householdId) {
      return NextResponse.json({ error: "Create or join a household first." }, { status: 400 });
    }
    const body = await req.json();
    const parsed = locationInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
    }
    const location = await saveHouseholdLocationRepo(user.id, householdId, parsed.data);
    return NextResponse.json({ location }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
