import { NextResponse } from "next/server";
import {
  handleApiError,
  parseJsonBody,
  requireUser,
  setActiveHouseholdCookie,
} from "@/lib/api/helpers";
import {
  createHouseholdRepo,
  getUserHouseholdsRepo,
  joinHouseholdByCodeRepo,
  seedDemoHouseholdForUserRepo,
} from "@/lib/db/index";
import { householdActionSchema } from "@/lib/validation/schemas";

export async function GET() {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({ households: await getUserHouseholdsRepo(user.id) });
}

export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const parsed = await parseJsonBody(req, householdActionSchema);
    if (parsed.response) return parsed.response;
    const data = parsed.data;

    if ("action" in data && data.action === "switch") {
      const all = await getUserHouseholdsRepo(user.id);
      if (!all.some((h) => h.household.id === data.householdId)) {
        return NextResponse.json({ error: "Household access denied." }, { status: 403 });
      }
      await setActiveHouseholdCookie(data.householdId);
      return NextResponse.json({ activeHouseholdId: data.householdId });
    }

    if ("action" in data && data.action === "seed_demo") {
      const household = await seedDemoHouseholdForUserRepo(user.id);
      await setActiveHouseholdCookie(household.id);
      return NextResponse.json({ household }, { status: 201 });
    }

    if ("action" in data && data.action === "join") {
      const household = await joinHouseholdByCodeRepo(user.id, data.inviteCode);
      await setActiveHouseholdCookie(household.id);
      return NextResponse.json({ household }, { status: 201 });
    }

    const household = await createHouseholdRepo(user.id, data.name);
    await setActiveHouseholdCookie(household.id);
    return NextResponse.json({ household }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
