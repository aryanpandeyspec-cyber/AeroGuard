import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { ForbiddenError, getUserById, getUserHouseholds } from "@/lib/db/repository";

export const ACTIVE_HOUSEHOLD_COOKIE = "aeroguard_household";

export async function requireUser() {
  const userId = await getSessionUserId();
  if (!userId) {
    return null;
  }
  return getUserById(userId);
}

export async function resolveActiveHouseholdId(userId: string, explicitId?: string | null): Promise<string | null> {
  const memberships = getUserHouseholds(userId);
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
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export function handleApiError(err: unknown) {
  if (err instanceof ForbiddenError) {
    return NextResponse.json({ error: err.message }, { status: 403 });
  }
  if (err instanceof Error) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
  return NextResponse.json({ error: "Unexpected server error." }, { status: 500 });
}
