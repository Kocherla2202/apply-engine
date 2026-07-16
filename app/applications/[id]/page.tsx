import { prisma } from "@/lib/db";
import { ApproveButton } from "@/components/Buttons";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function ApplicationDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const app = await prisma.application.findUnique({
    where: { id: Number(id) },
    include: { job: { include: { company: true } } },
  });
  if (!app) notFound();

  return (
    <div>
      <h1>{app.job.title}</h1>
      <p className="sub">
        {app.job.company.name} · {app.job.location || "location n/a"} ·{" "}
        <a className="joblink" href={app.job.url} target="_blank">original posting ↗</a>{" "}
        · <span className="badge status">{app.status}</span>
      </p>

      {app.dryRun && (
        <div className="notice">Dry-run artifacts. Add ANTHROPIC_API_KEY to .env and re-prepare for the real thing.</div>
      )}

      {app.status !== "SUBMITTED_DRY" && <ApproveButton appId={app.id} />}

      <div className="artifact">
        <h3>💰 Value memo (the secret sauce)</h3>
        {app.valueMemoMd || "(empty)"}
      </div>
      <div className="artifact">
        <h3>🛠 Interview prototype spec</h3>
        {app.prototypeMd || "(empty)"}
      </div>
      <div className="artifact">
        <h3>📄 Tailored resume</h3>
        {app.resumeMd || "(empty)"}
      </div>
      <div className="artifact">
        <h3>✉️ Cover letter</h3>
        {app.coverLetterMd || "(empty)"}
      </div>
      {app.receipt && (
        <div className="artifact">
          <h3>🧾 Submission receipt</h3>
          {app.receipt}
        </div>
      )}
    </div>
  );
}
