import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

// Tier-1 submission stub. In dry-run mode (always, for now) it records a
// receipt of exactly what WOULD be posted to the ATS endpoint, without
// sending anything. Real submission ships later behind an explicit flag.
export async function POST(req: Request) {
  const { appId } = await req.json();
  const app = await prisma.application.findUnique({
    where: { id: appId },
    include: { job: { include: { company: true } } },
  });
  if (!app) return NextResponse.json({ error: "not found" }, { status: 404 });

  const receipt = {
    mode: "DRY_RUN",
    ats: app.job.company.ats,
    company: app.job.company.name,
    role: app.job.title,
    wouldSubmitTo: app.job.url,
    approvedAt: new Date().toISOString(),
    note: "No data was sent to the employer. Enable live submission in a future release.",
  };

  await prisma.application.update({
    where: { id: appId },
    data: { status: "SUBMITTED_DRY", receipt: JSON.stringify(receipt, null, 2) },
  });

  return NextResponse.json({ ok: true, receipt });
}
