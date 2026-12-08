import fs from "node:fs";
import path from "node:path";
import { decrypt, encrypt, newId } from "./crypto";
import { EMPTY_PROFILE, SENSITIVE_FIELDS, type ScanJob, type StudentProfile, type StudentRecord } from "./types";

// Encrypted storage. Every value is encrypted with lib/crypto.ts before it
// leaves this process. Two collections:
//   students: one record per student (profile, matches, packets)
//   scans:    progress of the student's current scan job
//
// Backends:
//   - Netlify Blobs when ADMITLENSE_STORAGE=blobs (production on Netlify).
//     Strong consistency so a reader sees what was just written.
//   - Local files in .data/<collection> otherwise (development).
// Move to a real database (Netlify DB / Postgres) when accounts arrive.

type Collection = "students" | "scans";

const useBlobs = () => process.env.ADMITLENSE_STORAGE === "blobs";
const dir = (c: Collection) => path.join(process.cwd(), ".data", c);

async function blobStore(c: Collection) {
  const { getStore } = await import("@netlify/blobs");
  return getStore({ name: c, consistency: "strong" });
}

function checkId(id: string) {
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(id)) throw new Error("bad id");
  return id;
}

const file = (c: Collection, id: string) => path.join(dir(c), `${checkId(id)}.enc`);

// On Netlify, a get() for a missing key can hang until the function is
// killed (the client cancels the 404 body and that stalls), so we list first
// and never ask for a key that isn't there.
async function blobExists(store: Awaited<ReturnType<typeof blobStore>>, id: string) {
  const { blobs } = await store.list({ prefix: id });
  return blobs.some((b) => b.key === id);
}

async function put(c: Collection, id: string, value: unknown) {
  const blob = encrypt(JSON.stringify(value));
  if (useBlobs()) {
    await (await blobStore(c)).set(checkId(id), blob);
    return;
  }
  fs.mkdirSync(dir(c), { recursive: true, mode: 0o700 });
  fs.writeFileSync(file(c, id), blob, { mode: 0o600 });
}

async function get<T>(c: Collection, id: string): Promise<T | null> {
  try {
    let blob: string | null;
    if (useBlobs()) {
      const store = await blobStore(c);
      blob = (await blobExists(store, checkId(id))) ? await store.get(id, { type: "text" }) : null;
    } else {
      const f = file(c, id);
      blob = fs.existsSync(f) ? fs.readFileSync(f, "utf8") : null;
    }
    return blob ? (JSON.parse(decrypt(blob)) as T) : null;
  } catch (err) {
    console.error(`[store] ${c} read failed: ${(err as Error).message}`);
    return null;
  }
}

async function remove(c: Collection, id: string): Promise<boolean> {
  try {
    if (useBlobs()) {
      const store = await blobStore(c);
      if (!(await blobExists(store, checkId(id)))) return false;
      await store.delete(id);
      return true;
    }
    const f = file(c, id);
    if (!fs.existsSync(f)) return false;
    fs.unlinkSync(f);
    return true;
  } catch {
    return false;
  }
}

// Drop sensitive fields unless the student consented to storing them.
export function sanitizeProfile(input: Partial<StudentProfile>): StudentProfile {
  const p: StudentProfile = { ...EMPTY_PROFILE };
  for (const key of Object.keys(EMPTY_PROFILE) as (keyof StudentProfile)[]) {
    const v = input[key];
    if (v === undefined) continue;
    const expected = typeof EMPTY_PROFILE[key];
    if (expected === "boolean") (p as any)[key] = Boolean(v);
    else (p as any)[key] = String(v).slice(0, 4000);
  }
  if (!p.consentSensitive) {
    for (const k of SENSITIVE_FIELDS) (p as any)[k] = EMPTY_PROFILE[k];
    p.consentSearchUse = false;
  }
  return p;
}

export async function createStudent(profile: StudentProfile): Promise<StudentRecord> {
  const rec: StudentRecord = {
    id: newId(),
    createdAt: new Date().toISOString(),
    profile,
    matches: [],
    lastScanAt: null,
    packets: [],
  };
  await saveStudent(rec);
  return rec;
}

export const saveStudent = (rec: StudentRecord) => put("students", rec.id, rec);
export const getStudent = (id: string) => get<StudentRecord>("students", id);

// "Delete my data" removes the student and any scan progress.
export async function deleteStudent(id: string): Promise<boolean> {
  const ok = await remove("students", id);
  await remove("scans", id);
  return ok;
}

export const saveScan = (job: ScanJob) => put("scans", job.id, job);
export const getScan = (id: string) => get<ScanJob>("scans", id);
export const deleteScan = (id: string) => remove("scans", id);
