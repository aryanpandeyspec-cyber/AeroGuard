import { NextResponse } from "next/server";
import { setSessionCookie } from "@/lib/auth/session";
import { authenticateUser, getUserHouseholds } from "@/lib/db/repository";
import { setActiveHouseholdCookie } from "@/lib/api/helpers";
import { checkRateLimit } from "@/lib/env/cache";
import { signInSchema } from "@/lib/validation/schemas";

export async function POST(req: Request) {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    if (!checkRateLimit(`signin:${ip}`, 25, 60_000)) {
      return NextResponse.json({ error: "Too many sign-in attempts. Please wait a minute." }, { status: 429 });
    }
    const body = await req.json();
    const parsed = signInSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid credentials." },
        { status: 400 }
      );
    }

    const user = authenticateUser(parsed.data.email, parsed.data.password);
    if (!user) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    await setSessionCookie(user.id);
    const households = getUserHouseholds(user.id);
    if (households[0]) {
      await setActiveHouseholdCookie(households[0].household.id);
    }

    return NextResponse.json({ user, households });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Sign-in failed.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
