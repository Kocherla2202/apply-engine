import fs from "node:fs";
import path from "node:path";
import { decrypt, encrypt, newId } from "./crypto";
import { EMPTY_PROFILE, SENSITIVE_FIELDS, type StudentProfile, type StudentRecord } from "./types";

// Encrypted file store: one file per student, the whole record encrypted.
// Good for a pilot on a single server. Swap for Postgres (store the same
// ciphertext in a bytea column) before running multiple instances.

const DIR = path.join(process.cwd(), ".data", "students");

function file(id: string) {
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(id)) throw new Error("bad id");
  return path.join(DIR, `${id}.enc`);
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

export function createStudent(profile: StudentProfile): StudentRecord {
  const rec: StudentRecord = {
    id: newId(),
    createdAt: new Date().toISOString(),
    profile,
    matches: [],
    lastScanAt: null,
    packets: [],
  };
  saveStudent(rec);
  return rec;
}

export function saveStudent(rec: StudentRecord) {
  fs.mkdirSync(DIR, { recursive: true, mode: 0o700 });
  fs.writeFileSync(file(rec.id), encrypt(JSON.stringify(rec)), { mode: 0o600 });
}

export function getStudent(id: string): StudentRecord | null {
  try {
    const f = file(id);
    if (!fs.existsSync(f)) return null;
    return JSON.parse(decrypt(fs.readFileSync(f, "utf8")));
  } catch {
    return null;
  }
}

export function deleteStudent(id: string): boolean {
  try {
    const f = file(id);
    if (!fs.existsSync(f)) return false;
    fs.unlinkSync(f);
    return true;
  } catch {
    return false;
  }
}
