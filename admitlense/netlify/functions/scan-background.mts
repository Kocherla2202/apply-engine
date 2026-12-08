import { runScanJob } from "../../lib/scanjob";

// Netlify background function (the "-background" suffix gives it up to 15
// minutes). /api/scan/[id] queues a job with a one-time token and calls this;
// the job refuses to run without that token, so this URL can't be used to
// start scans directly.
export default async (req: Request) => {
  if (req.method !== "POST") return;
  const { id, token } = (await req.json().catch(() => ({}))) as { id?: string; token?: string };
  if (typeof id !== "string" || typeof token !== "string") return;
  await runScanJob(id, token);
};
