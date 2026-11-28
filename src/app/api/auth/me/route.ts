import { NextResponse } from "next/server";
import { handleApiError, parseJsonBody, requireUser } from "@/lib/api/helpers";
import {
  deleteUserAccountRepo,
  getUserHouseholdsRepo,
  updateUserPreferencesRepo,
} from "@/lib/db/index";
import { userPreferencesPatchSchema } from "@/lib/validation/schemas";

export async function GET() {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ user: null, households: [] });
  }
  const households = await getUserHouseholdsRepo(user.id);
  return NextResponse.json({ user, households });
}

export async function PATCH(req: Request) {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const parsed = await parseJsonBody(req, userPreferencesPatchSchema);
    if (parsed.response) return parsed.response;

    const updated = await updateUserPreferencesRepo(user.id, parsed.data);
    return NextResponse.json({ user: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE() {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    await deleteUserAccountRepo(user.id);
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}
