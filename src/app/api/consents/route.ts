import { NextResponse } from "next/server";
import {
  handleApiError,
  parseJsonBody,
  requireUser,
  resolveActiveHouseholdId,
} from "@/lib/api/helpers";
import { saveConsentRepo } from "@/lib/db/index";
import { consentInputSchema } from "@/lib/validation/schemas";

export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const householdId = await resolveActiveHouseholdId(user.id);
    if (!householdId) return NextResponse.json({ error: "No active household." }, { status: 400 });

    const parsed = await parseJsonBody(req, consentInputSchema);
    if (parsed.response) return parsed.response;

    const record = await saveConsentRepo(
      user.id,
      householdId,
      parsed.data.consentType,
      parsed.data.granted
    );
    return NextResponse.json({ record });
  } catch (err) {
    return handleApiError(err);
  }
}
