import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";
import {
  ForbiddenError,
  getAuthenticatedUser,
  getUserHouseholdsRepo,
} from "@/lib/db/index";

export const ACTIVE_HOUSEHOLD_COOKIE = "aeroguard_household";

export async function requireUser() {
  return getAuthenticatedUser();
}

export async function resolveActiveHouseholdId(userId: string, explicitId?: string | null): Promise<string | null> {
  const memberships = await getUserHouseholdsRepo(userId);
  if (memberships.length === 0) return null;
  if (explicitId && memberships.some((m) => m.household.id === explicitId)) {
    return explicitId;
  }
  const cookieStore = await cookies();
  const cookieHid = cookieStore.get(ACTIVE_HOUSEHOLD_COOKIE)?.value;
  if (cookieHid && memberships.some((m) => m.household.id === cookieHid)) {
    return cookieHid;
  }
  return memberships[0].household.id;
}

export async function setActiveHouseholdCookie(householdId: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_HOUSEHOLD_COOKIE, householdId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

/**
 * Parses and validates a JSON request body against a Zod schema, returning typed data or a clean 400 response.
 */
export async function parseJsonBody<T>(
  req: Request,
  schema: ZodType<T>
): Promise<{ data: T; response?: never } | { data?: never; response: NextResponse }> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return { response: NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 }) };
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return {
      response: NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request input." },
        { status: 400 }
      ),
    };
  }
  return { data: parsed.data };
}

export function handleApiError(err: unknown) {
  if (err instanceof ForbiddenError) {
    return NextResponse.json({ error: err.message }, { status: 403 });
  }
  if (err instanceof ZodError) {
    return NextResponse.json({ error: err.issues[0]?.message ?? "Invalid input." }, { status: 400 });
  }
  if (err instanceof Error) {
    // Avoid exposing internal SQL/stack messages while preserving clean validation/domain errors
    const msg = err.message;
    if (/invalid|required|not found|access denied|already exists|rate limit|unauthenticated|missing|expired/i.test(msg)) {
      return NextResponse.json({ error: msg }, { status: 400 });
    }
    console.error("[AEROGUARD API Error]", msg);
    return NextResponse.json({ error: "Request could not be completed. Please try again." }, { status: 400 });
  }
  return NextResponse.json({ error: "Unexpected server error." }, { status: 500 });
}
