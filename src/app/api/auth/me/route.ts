import { NextResponse } from "next/server";
import { handleApiError, requireUser } from "@/lib/api/helpers";
import {
  deleteUserAccountRepo,
  getUserHouseholdsRepo,
  updateUserPreferencesRepo,
} from "@/lib/db/index";
import { explanationStyleSchema } from "@/lib/validation/schemas";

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
    const body = await req.json();
    const style = body.preferredExplanationStyle
      ? explanationStyleSchema.parse(body.preferredExplanationStyle)
      : undefined;
    const updated = await updateUserPreferencesRepo(user.id, {
      displayName: typeof body.displayName === "string" ? body.displayName.trim() : undefined,
      preferredExplanationStyle: style,
      preferredLocale: typeof body.preferredLocale === "string" ? body.preferredLocale : undefined,
    });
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
