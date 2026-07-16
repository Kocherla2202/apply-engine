import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = await req.json();
  const data = {
    name: String(body.name ?? ""),
    email: String(body.email ?? ""),
    headline: String(body.headline ?? ""),
    skills: String(body.skills ?? ""),
    resume: String(body.resume ?? ""),
    preferences: String(body.preferences ?? ""),
  };
  const existing = await prisma.profile.findFirst();
  const profile = existing
    ? await prisma.profile.update({ where: { id: existing.id }, data })
    : await prisma.profile.create({ data });
  return NextResponse.json({ ok: true, id: profile.id });
}
