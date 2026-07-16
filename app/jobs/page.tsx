import Link from "next/link";
import { prisma } from "@/lib/db";
import { SyncButton, PrepareButton } from "@/components/Buttons";

export const dynamic = "force-dynamic";

export default async function JobsPage() {
  const jobs = await prisma.job.findMany({
    orderBy: [{ matchScore: "desc" }, { discoveredAt: "desc" }],
    take: 100,
    include: { company: true, applications: { select: { id: true } } },
  });

  return (
    <div>
      <h1>Job feed</h1>
      <p className="sub">Live postings from watched company boards, ranked by match. <SyncButton /></p>
      {jobs.map((j) => (
        <div className="card row" key={j.id}>
          <div>
            <div className="title">{j.title}</div>
            <div className="meta">
              {j.company.name} · {j.location || "location n/a"} ·{" "}
              <a className="joblink" href={j.url} target="_blank">posting ↗</a>
            </div>
          </div>
          <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
            <span className={`badge ${j.matchScore >= 50 ? "score-hi" : j.matchScore >= 25 ? "score-mid" : "score-lo"}`}>
              {j.matchScore}%
            </span>
            {j.applications.length > 0 ? (
              <Link className="btn secondary" href={`/applications/${j.applications[0].id}`}>View</Link>
            ) : (
              <PrepareButton jobId={j.id} />
            )}
          </div>
        </div>
      ))}
      {jobs.length === 0 && <p className="sub">Nothing yet. Sync to pull live postings.</p>}
    </div>
  );
}
