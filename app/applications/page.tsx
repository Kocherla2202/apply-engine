import Link from "next/link";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function ApplicationsPage() {
  const apps = await prisma.application.findMany({
    orderBy: { createdAt: "desc" },
    include: { job: { include: { company: true } } },
  });

  return (
    <div>
      <h1>Applications</h1>
      <p className="sub">Every prepared application with its artifacts and receipt.</p>
      {apps.map((a) => (
        <div className="card row" key={a.id}>
          <div>
            <div className="title">{a.job.title}</div>
            <div className="meta">{a.job.company.name} · prepared {a.createdAt.toLocaleString()}</div>
          </div>
          <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
            <span className="badge status">{a.status}</span>
            <Link className="btn secondary" href={`/applications/${a.id}`}>Open</Link>
          </div>
        </div>
      ))}
      {apps.length === 0 && <p className="sub">None yet. Prepare one from the job feed.</p>}
    </div>
  );
}
