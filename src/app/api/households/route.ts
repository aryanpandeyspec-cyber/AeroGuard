import { NextResponse } from "next/server";
import {
  handleApiError,
  requireUser,
  setActiveHouseholdCookie,
} from "@/lib/api/helpers";
import {
  createHouseholdRepo,
  getUserHouseholdsRepo,
  joinHouseholdByCodeRepo,
  seedDemoHouseholdForUserRepo,
} from "@/lib/db/index";
import { createHouseholdSchema, joinHouseholdSchema } from "@/lib/validation/schemas";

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
    const body = await req.json();

    if (body.action === "switch" && typeof body.householdId === "string") {
      const all = await getUserHouseholdsRepo(user.id);
      if (!all.some((h) => h.household.id === body.householdId)) {
        return NextResponse.json({ error: "Household access denied." }, { status: 403 });
      }
      await setActiveHouseholdCookie(body.householdId);
      return NextResponse.json({ activeHouseholdId: body.householdId });
    }

    if (body.action === "seed_demo") {
      const household = await seedDemoHouseholdForUserRepo(user.id);
      await setActiveHouseholdCookie(household.id);
      return NextResponse.json({ household }, { status: 201 });
    }

    if (body.action === "join") {
      const parsed = joinHouseholdSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
      }
      const household = await joinHouseholdByCodeRepo(user.id, parsed.data.inviteCode);
      await setActiveHouseholdCookie(household.id);
      return NextResponse.json({ household }, { status: 201 });
    }

    const parsed = createHouseholdSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
    }
    const household = await createHouseholdRepo(user.id, parsed.data.name);
    await setActiveHouseholdCookie(household.id);
    return NextResponse.json({ household }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
