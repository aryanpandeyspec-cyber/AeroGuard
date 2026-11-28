import { NextResponse } from "next/server";
import { setActiveHouseholdCookie } from "@/lib/api/helpers";
import {
  seedDemoHouseholdForUserRepo,
  signUpAndCreateSession,
} from "@/lib/db/index";
import { checkRateLimit } from "@/lib/env/cache";
import { signUpSchema } from "@/lib/validation/schemas";

export async function POST(req: Request) {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    if (!checkRateLimit(`signup:${ip}`, 20, 60_000)) {
      return NextResponse.json({ error: "Too many account creation attempts. Please wait a minute." }, { status: 429 });
    }
    const body = await req.json();
    const parsed = signUpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid signup input." },
        { status: 400 }
      );
    }

    const { user, requiresEmailConfirmation } = await signUpAndCreateSession(parsed.data);
    if (requiresEmailConfirmation) {
      return NextResponse.json(
        {
          user,
          requiresEmailConfirmation: true,
          message: "Check your email inbox to confirm your account, then sign in.",
        },
        { status: 201 }
      );
    }

    if (body?.seedDemo === true) {
      const household = await seedDemoHouseholdForUserRepo(user.id);
      await setActiveHouseholdCookie(household.id);
      return NextResponse.json({ user, household }, { status: 201 });
    }

    return NextResponse.json({ user }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Could not create account.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
