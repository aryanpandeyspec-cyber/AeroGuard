import { NextResponse } from "next/server";
import { handleApiError, requireUser, resolveActiveHouseholdId } from "@/lib/api/helpers";
import { getHouseholdWorkspaceRepo } from "@/lib/db/index";
import { checkRateLimit } from "@/lib/env/cache";
import { planCleanRoutes } from "@/lib/routing/clean-route";
import { routePlannerSchema } from "@/lib/validation/schemas";

export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!checkRateLimit(`route:${user.id}`, 15, 60_000)) {
    return NextResponse.json({ error: "Rate limit reached for route comparisons. Try again shortly." }, { status: 429 });
  }

  try {
    const householdId = await resolveActiveHouseholdId(user.id);
    let fallbackStandard = undefined;
    if (householdId) {
      const ws = await getHouseholdWorkspaceRepo(user.id, householdId);
      fallbackStandard = ws.primaryLocation?.aqiStandard;
    }

    const body = await req.json();
    const parsed = routePlannerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
    }

    const result = await planCleanRoutes({
      ...parsed.data,
      fallbackStandard,
    });
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
