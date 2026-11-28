import { NextResponse } from "next/server";
import { handleApiError, requireUser, resolveActiveHouseholdId } from "@/lib/api/helpers";
import { addIndoorReadingRepo } from "@/lib/db/index";
import { indoorReadingInputSchema } from "@/lib/validation/schemas";

export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const householdId = await resolveActiveHouseholdId(user.id);
    if (!householdId) return NextResponse.json({ error: "No active household." }, { status: 400 });

    const body = await req.json();
    const parsed = indoorReadingInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
    }

    const reading = await addIndoorReadingRepo(user.id, householdId, {
      roomId: parsed.data.roomId,
      sourceKind: parsed.data.sourceKind,
      sensorDeviceId: parsed.data.sensorDeviceId ?? null,
      pm25: parsed.data.pm25 ?? null,
      pm10: parsed.data.pm10 ?? null,
      co2Ppm: parsed.data.co2Ppm ?? null,
      humidityPct: parsed.data.humidityPct ?? null,
    });
    return NextResponse.json({ reading }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
