import { notFound } from "next/navigation";
import MatchList from "@/components/MatchList";
import { getStudent } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function Matches({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const rec = await getStudent(id);
  if (!rec) notFound();
  return (
    <main className="wrap" style={{ padding: "40px 0 80px" }}>
      <span className="eyebrow">Your matches</span>
      <h1 className="display" style={{ fontSize: "clamp(34px, 5vw, 56px)", margin: "16px 0 8px" }}>
        {rec.profile.firstName}, here's <span className="grad-text">{rec.matches.length} ways</span> to pay for college.
      </h1>
      <p className="lede">Every match links to its official page. Confirm the current deadline there before you apply.</p>
      <MatchList id={id} matches={rec.matches} packets={rec.packets} />
    </main>
  );
}
