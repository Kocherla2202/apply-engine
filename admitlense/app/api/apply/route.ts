import { NextResponse } from "next/server";
import { buildPacket } from "@/lib/packet";
import { getStudent, saveStudent } from "@/lib/store";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

// Builds an Assisted Apply packet. Billing ($2/packet) is NOT charged yet:
// wire Stripe Checkout here before charging, and only after the student
// confirms the price on screen.
export async function POST(req: Request) {
  const { studentId, scholarshipId } = await req.json().catch(() => ({}));
  const rec = typeof studentId === "string" ? await getStudent(studentId) : null;
  if (!rec) return NextResponse.json({ error: "student not found" }, { status: 404 });
  const match = rec.matches.find((m) => m.id === scholarshipId);
  if (!match) return NextResponse.json({ error: "scholarship not in your matches" }, { status: 404 });

  const existing = rec.packets.find((p) => p.scholarshipId === scholarshipId);
  if (existing) return NextResponse.json({ packet: existing });

  const packet = await buildPacket(rec.profile, match);
  rec.packets.push(packet);
  await saveStudent(rec);
  return NextResponse.json({ packet });
}
