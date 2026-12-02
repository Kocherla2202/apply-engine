import { notFound } from "next/navigation";
import ScanStream from "@/components/ScanStream";
import { getStudent } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function Scan({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const rec = await getStudent(id);
  if (!rec) notFound();
  return (
    <main className="wrap">
      <ScanStream id={id} firstName={rec.profile.firstName} target={Number(process.env.ADMITLENSE_TARGET_MATCHES ?? 50)} />
    </main>
  );
}
