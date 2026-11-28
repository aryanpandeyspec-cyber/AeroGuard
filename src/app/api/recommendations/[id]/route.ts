import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireUser, resolveActiveHouseholdId } from "@/lib/api/helpers";
import { addActionLogRepo, setRecommendationStatusRepo } from "@/lib/db/index";

const recPatchSchema = z.object({
  status: z.enum(["active", "accepted", "completed", "dismissed"]),
  title: z.string().trim().max(160).optional(),
  category: z.string().trim().max(40).optional(),
  memberId: z.string().max(80).optional().nullable(),
});

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { id } = await context.params;
    const householdId = await resolveActiveHouseholdId(user.id);
    if (!householdId) return NextResponse.json({ error: "No active household." }, { status: 400 });

    const body = await req.json();
    const parsed = recPatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid payload." }, { status: 400 });
    }

    const { status, title, category, memberId } = parsed.data;
    await setRecommendationStatusRepo(user.id, householdId, id, status);

    if (status === "completed") {
      await addActionLogRepo(user.id, householdId, {
        memberId: memberId ?? null,
        actionKind: category === "indoor" ? "indoor_improvement" : "recommendation_completed",
        title: title ?? "Completed air protection recommendation",
        impactCategory: category === "sustainable" ? "emissions_reduction" : "personal_protection",
        estimatedCo2SavedKg: null,
        assumptions: null,
      });
    }

    return NextResponse.json({ id, status });
  } catch (err) {
    return handleApiError(err);
  }
}
