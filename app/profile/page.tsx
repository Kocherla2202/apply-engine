import { prisma } from "@/lib/db";
import { ProfileForm } from "@/components/ProfileForm";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const profile = await prisma.profile.findFirst();
  const companies = await prisma.company.findMany({ orderBy: { name: "asc" } });

  return (
    <div>
      <h1>Profile</h1>
      <p className="sub">The master profile every tailored application is generated from. Stored locally, never sent anywhere except the Claude API when generating artifacts.</p>
      <ProfileForm
        initial={{
          name: profile?.name ?? "",
          email: profile?.email ?? "",
          headline: profile?.headline ?? "",
          skills: profile?.skills ?? "",
          resume: profile?.resume ?? "",
          preferences: profile?.preferences ?? "",
        }}
      />
      <h2>Watched companies</h2>
      {companies.map((c) => (
        <div className="card row" key={c.id}>
          <div>
            <div className="title">{c.name}</div>
            <div className="meta">{c.ats.toLowerCase()} · {c.slug} · last sync {c.lastSyncAt ? c.lastSyncAt.toLocaleString() : "never"}</div>
          </div>
          <span className={`badge ${c.active ? "score-hi" : "score-lo"}`}>{c.active ? "active" : "off"}</span>
        </div>
      ))}
    </div>
  );
}
