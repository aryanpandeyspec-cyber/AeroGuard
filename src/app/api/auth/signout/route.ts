import { NextResponse } from "next/server";
import { signOutCurrentSession } from "@/lib/db/index";

export async function POST() {
  await signOutCurrentSession();
  return NextResponse.json({ ok: true });
}
