import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { fetchJobsForCompany, matchScore } from "@/lib/ats";

export const dynamic = "force-dynamic";

export async function POST() {
  const companies = await prisma.company.findMany({ where: { active: true } });
  const profile = await prisma.profile.findFirst();
  const profileText = profile ? `${profile.skills}, ${profile.headline}` : "";

  let added = 0;
  let total = 0;
  const errors: string[] = [];

  for (const c of companies) {
    try {
      const jobs = await fetchJobsForCompany(c.ats, c.slug);
      total += jobs.length;
      for (const j of jobs) {
        const score = matchScore(profileText, j);
        const existing = await prisma.job.findUnique({
          where: { companyId_externalId: { companyId: c.id, externalId: j.externalId } },
        });
        if (existing) {
          await prisma.job.update({ where: { id: existing.id }, data: { matchScore: score } });
        } else {
          await prisma.job.create({
            data: {
              companyId: c.id,
              externalId: j.externalId,
              title: j.title,
              location: j.location,
              url: j.url,
              description: j.description,
              postedAt: j.postedAt,
              matchScore: score,
            },
          });
          added++;
        }
      }
      await prisma.company.update({ where: { id: c.id }, data: { lastSyncAt: new Date() } });
    } catch (e: any) {
      errors.push(`${c.name}: ${e.message}`);
    }
  }

  return NextResponse.json({
    added,
    total,
    errors,
    summary: `${total} jobs seen, ${added} new${errors.length ? `, ${errors.length} source(s) failed` : ""}`,
  });
}
