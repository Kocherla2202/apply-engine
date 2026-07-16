import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { generateArtifacts } from "@/lib/claude";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(req: Request) {
  const { jobId } = await req.json();
  const job = await prisma.job.findUnique({ where: { id: jobId }, include: { company: true } });
  if (!job) return NextResponse.json({ error: "job not found" }, { status: 404 });

  const profile = await prisma.profile.findFirst();
  if (!profile) return NextResponse.json({ error: "no profile" }, { status: 400 });

  const siblings = await prisma.job.findMany({
    where: { companyId: job.companyId, id: { not: job.id } },
    select: { title: true },
    take: 40,
  });

  const artifacts = await generateArtifacts({
    companyName: job.company.name,
    jobTitle: job.title,
    jobLocation: job.location,
    jobDescription: job.description,
    otherOpenRoles: siblings.map((s) => s.title),
    profile,
  });

  const app = await prisma.application.create({
    data: {
      jobId: job.id,
      status: "READY",
      resumeMd: artifacts.resumeMd,
      coverLetterMd: artifacts.coverLetterMd,
      valueMemoMd: artifacts.valueMemoMd,
      prototypeMd: artifacts.prototypeMd,
      dryRun: artifacts.dryRun,
    },
  });

  return NextResponse.json({ id: app.id });
}
