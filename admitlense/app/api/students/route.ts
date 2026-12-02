import { NextResponse } from "next/server";
import { createStudent, sanitizeProfile } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "invalid body" }, { status: 400 });
  const profile = sanitizeProfile(body);
  if (!profile.firstName || !profile.state) {
    return NextResponse.json({ error: "First name and state are required" }, { status: 400 });
  }
  const rec = await createStudent(profile);
  return NextResponse.json({ id: rec.id });
}
