import { NextResponse } from "next/server";
import { queueScan, runScanJob } from "@/lib/scanjob";
import { getScan, getStudent, saveScan } from "@/lib/store";

export const dynamic = "force-dynamic";

// POST: join the student's scan, starting one if there is none.
// Body {"rescan": true} replaces a finished scan with a new one.
// On Netlify the scan runs in a background function (up to 15 minutes). In
// development it runs inside this process.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!(await getStudent(id))) return NextResponse.json({ error: "not found" }, { status: 404 });

  const body = (await req.json().catch(() => ({}))) as { rescan?: unknown };
  const { job, fresh } = await queueScan(id, body.rescan === true);
  if (!fresh) return NextResponse.json({ status: job.status, started: false });

  if (process.env.ADMITLENSE_STORAGE === "blobs") {
    const origin = new URL(req.url).origin;
    const res = await fetch(`${origin}/.netlify/functions/scan-background`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id, token: job.token }),
    }).catch((err: Error) => ({ ok: false, status: 0, statusText: err.message }));
    if (!res.ok) {
      console.error(`[scan] could not start background job: ${res.status} ${res.statusText}`);
      job.status = "error";
      job.events.push({ type: "error", message: "Could not start the scan. Please try again." });
      job.updatedAt = new Date().toISOString();
      await saveScan(job);
      return NextResponse.json({ error: "could not start scan" }, { status: 502 });
    }
  } else {
    void runScanJob(id, job.token);
  }
  return NextResponse.json({ status: "queued", started: true });
}

// GET ?since=N: scan progress from event N onward. The page polls this.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const job = await getScan(id);
  if (!job) return NextResponse.json({ status: "none", events: [], next: 0 });
  const since = Math.max(0, Number(new URL(req.url).searchParams.get("since")) || 0);
  return NextResponse.json(
    { status: job.status, events: job.events.slice(since), next: job.events.length },
    { headers: { "cache-control": "no-store" } },
  );
}
