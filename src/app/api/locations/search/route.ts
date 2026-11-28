import { NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/env/cache";
import { searchLocationsOpenMeteo } from "@/lib/env/providers/open-meteo";

export async function GET(req: Request) {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    if (!checkRateLimit(`geo:${ip}`, 45, 60_000)) {
      return NextResponse.json({ error: "Too many location searches. Please wait a moment." }, { status: 429 });
    }
    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q") ?? "";
    const results = await searchLocationsOpenMeteo(q);
    return NextResponse.json({ results });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Location search unavailable." },
      { status: 502 }
    );
  }
}
