import { newId } from "./crypto";
import { runScan, type ScanOptions } from "./engine";
import { deleteScan, getScan, getStudent, saveScan, saveStudent } from "./store";
import type { Match, ScanJob } from "./types";

// A scan job: runs the scan to completion and writes progress to the scans
// store as it goes, so the page can poll it. Runs inside a Netlify background
// function in production and in the Next.js process in development.

const FLUSH_MS = 1500;
// A job that hasn't written progress for this long is treated as dead
// (its function crashed or was killed), so a new scan may start.
export const STALE_MS = 3 * 60_000;

// Join the student's existing scan, or start a new one. A finished scan is
// only replaced when `rescan` is set; a running one never is (unless dead).
export async function queueScan(id: string, rescan: boolean): Promise<{ job: ScanJob; fresh: boolean }> {
  const existing = await getScan(id);
  if (existing) {
    const active = existing.status === "queued" || existing.status === "running";
    const alive = Date.now() - Date.parse(existing.updatedAt) < STALE_MS;
    if ((active && alive) || (!active && !rescan)) return { job: existing, fresh: false };
  }
  const now = new Date().toISOString();
  const job: ScanJob = { id, token: newId(), status: "queued", startedAt: now, updatedAt: now, events: [] };
  await saveScan(job);
  return { job, fresh: true };
}

export async function runScanJob(id: string, token: string, opts: ScanOptions = {}): Promise<void> {
  const job = await getScan(id);
  if (!job || job.token !== token || job.status !== "queued") {
    console.warn("[scanjob] refused: unknown job, wrong token, or already started");
    return;
  }
  const t0 = Date.now();
  const log = (msg: string) => console.log(`[scanjob] +${Date.now() - t0}ms ${msg} (events=${job.events.length})`);

  let lastFlush = 0;
  const flush = async (force = false) => {
    if (!force && Date.now() - lastFlush < FLUSH_MS) return;
    lastFlush = Date.now();
    job.updatedAt = new Date().toISOString();
    await saveScan(job);
  };

  job.status = "running";
  await flush(true);
  log("start");

  const rec = await getStudent(id);
  if (!rec) {
    job.status = "error";
    job.events.push({ type: "error", message: "Student not found." });
    await flush(true);
    return;
  }

  const matches: Match[] = [];
  try {
    for await (const ev of runScan(rec.profile, opts)) {
      if (ev.type === "match") matches.push(ev.match);
      if (ev.type === "done") {
        // Re-read so packets bought during the scan aren't overwritten. If the
        // student deleted their data mid-scan, keep nothing.
        const fresh = await getStudent(id);
        if (!fresh) {
          log("student deleted during scan; discarding");
          await deleteScan(id);
          return;
        }
        fresh.matches = matches.sort((a, b) => b.score - a.score);
        fresh.lastScanAt = new Date().toISOString();
        await saveStudent(fresh);
        job.status = "done";
      }
      job.events.push(ev);
      await flush(ev.type === "done");
    }
    if (job.status !== "done") {
      job.status = "error";
      job.events.push({ type: "error", message: "The scan ended without finishing. Please rescan." });
    }
  } catch (err) {
    log(`error: ${(err as Error).message}`);
    job.status = "error";
    job.events.push({ type: "error", message: "Something went wrong during the scan. Please rescan." });
  }
  // The student may have deleted their data while we were scanning: don't
  // leave their scan progress behind.
  if (!(await getStudent(id))) {
    await deleteScan(id);
    log("student gone; progress removed");
    return;
  }
  await flush(true);
  log(`finished: ${job.status}`);
}
