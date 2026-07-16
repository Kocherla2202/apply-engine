import Link from "next/link";
import { prisma } from "@/lib/db";
import { SyncButton, PrepareButton } from "@/components/Buttons";

export const dynamic = "force-dynamic";

export default async function Dashboard() {
  const [companies, jobCount, appCount, submittedCount, topJobs, profile] = await Promise.all([
    prisma.company.count({ where: { active: true } }),
    prisma.job.count(),
    prisma.application.count(),
    prisma.application.count({ where: { status: "SUBMITTED_DRY" } }),
    prisma.job.findMany({
      orderBy: [{ matchScore: "desc" }, { discoveredAt: "desc" }],
      take: 8,
      include: { company: true, applications: { select: { id: true } } },
    }),
    prisma.profile.findFirst(),
  ]);

  const keyless = !process.env.ANTHROPIC_API_KEY;

  return (
    <div>
      <h1>Dashboard</h1>
      <p className="sub">Watching {companies} companies. Fresh postings, tailored applications, and a value memo for every one.</p>

      {keyless && (
        <div className="notice">
          Running in dry-run mode (no ANTHROPIC_API_KEY in .env). Discovery and workflow are fully live; AI artifacts are placeholders.
        </div>
      )}

      <div className="grid">
        <div className="stat"><div className="num">{jobCount}</div><div className="label">Jobs discovered</div></div>
        <div className="stat"><div className="num">{appCount}</div><div className="label">Applications prepared</div></div>
        <div className="stat"><div className="num">{submittedCount}</div><div className="label">Approved (dry run)</div></div>
        <div className="stat"><div className="num">{companies}</div><div className="label">Companies watched</div></div>
      </div>

      <SyncButton />

      <h2>Top matches for {profile?.name ?? "you"}</h2>
      {topJobs.length === 0 && <p className="sub">No jobs yet. Hit "Sync jobs now" to pull live postings.</p>}
      {topJobs.map((j) => (
        <div className="card row" key={j.id}>
          <div>
            <div className="title">{j.title}</div>
            <div className="meta">{j.company.name} · {j.location || "location n/a"}</div>
          </div>
          <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
            <span className={`badge ${j.matchScore >= 50 ? "score-hi" : j.matchScore >= 25 ? "score-mid" : "score-lo"}`}>
              {j.matchScore}% match
            </span>
            {j.applications.length > 0 ? (
              <Link className="btn secondary" href={`/applications/${j.applications[0].id}`}>View application</Link>
            ) : (
              <PrepareButton jobId={j.id} />
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
