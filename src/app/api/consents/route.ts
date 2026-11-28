import { NextResponse } from "next/server";
import { handleApiError, requireUser, resolveActiveHouseholdId } from "@/lib/api/helpers";
import { saveConsentRepo } from "@/lib/db/index";
import type { ConsentRecord } from "@/types/domain";

export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const householdId = await resolveActiveHouseholdId(user.id);
    if (!householdId) return NextResponse.json({ error: "No active household." }, { status: 400 });

    const body = (await req.json()) as {
      consentType: ConsentRecord["consentType"];
      granted: boolean;
    };
    if (
      !["household_data", "child_profile_guardian", "location_lookup", "notifications"].includes(
        body.consentType
      )
    ) {
      return NextResponse.json({ error: "Invalid consent type." }, { status: 400 });
    }
    const record = await saveConsentRepo(user.id, householdId, body.consentType, Boolean(body.granted));
    return NextResponse.json({ record });
  } catch (err) {
    return handleApiError(err);
  }
}
