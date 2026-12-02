import fs from "node:fs";
import path from "node:path";
import { decrypt, encrypt, newId } from "./crypto";
import { EMPTY_PROFILE, SENSITIVE_FIELDS, type StudentProfile, type StudentRecord } from "./types";

// Encrypted student store: one record per student, the whole record encrypted
// with lib/crypto.ts before it leaves this process.
//
// Backends:
//   - Netlify Blobs when ADMITLENSE_STORAGE=blobs (production on Netlify).
//     Strong consistency so a scan sees the record that was just created.
//   - Local files in .data/students otherwise (development).
// Move to a real database (Netlify DB / Postgres) when accounts arrive.

const DIR = path.join(process.cwd(), ".data", "students");
const useBlobs = () => process.env.ADMITLENSE_STORAGE === "blobs";

async function blobStore() {
  const { getStore } = await import("@netlify/blobs");
  return getStore({ name: "students", consistency: "strong" });
}

// Ask whether a key exists before reading it. On Netlify, a get() for a
// missing key can hang until the function is killed (the client cancels the
// 404 body and that stalls), so we never ask for a key we haven't seen.
async function blobExists(store: Awaited<ReturnType<typeof blobStore>>, id: string) {
  const { blobs } = await store.list({ prefix: id });
  return blobs.some((b) => b.key === id);
}

function checkId(id: string) {
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(id)) throw new Error("bad id");
  return id;
}

function file(id: string) {
  return path.join(DIR, `${checkId(id)}.enc`);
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

export async function saveStudent(rec: StudentRecord): Promise<void> {
  const blob = encrypt(JSON.stringify(rec));
  if (useBlobs()) {
    await (await blobStore()).set(checkId(rec.id), blob);
    return;
  }
  fs.mkdirSync(DIR, { recursive: true, mode: 0o700 });
  fs.writeFileSync(file(rec.id), blob, { mode: 0o600 });
}

export async function getStudent(id: string): Promise<StudentRecord | null> {
  try {
    let blob: string | null;
    if (useBlobs()) {
      const store = await blobStore();
      blob = (await blobExists(store, checkId(id))) ? await store.get(id, { type: "text" }) : null;
    } else {
      const f = file(id);
      blob = fs.existsSync(f) ? fs.readFileSync(f, "utf8") : null;
    }
    return blob ? JSON.parse(decrypt(blob)) : null;
  } catch (err) {
    console.error(`[store] read failed: ${(err as Error).message}`);
    return null;
  }
}

export async function deleteStudent(id: string): Promise<boolean> {
  try {
    if (useBlobs()) {
      const store = await blobStore();
      if (!(await blobExists(store, checkId(id)))) return false;
      await store.delete(id);
      return true;
    }
    const f = file(id);
    if (!fs.existsSync(f)) return false;
    fs.unlinkSync(f);
    return true;
  } catch {
    return false;
  }
}
