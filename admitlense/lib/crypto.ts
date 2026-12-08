import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

// Field-level encryption for student records: AES-256-GCM with a random
// 96-bit IV per write and an auth tag, so tampering is detected on read.
//
// Production: set ADMITLENSE_ENCRYPTION_KEY (32 bytes, base64). The app refuses
// to start without it. Development: a key is generated once into .data/dev.key
// (gitignored) so the demo works out of the box.

const DATA_DIR = path.join(process.cwd(), ".data");
let cachedKey: Buffer | null = null;

function loadKey(): Buffer {
  if (cachedKey) return cachedKey;
  const fromEnv = process.env.ADMITLENSE_ENCRYPTION_KEY;
  if (fromEnv) {
    const key = Buffer.from(fromEnv, "base64");
    if (key.length !== 32) throw new Error("ADMITLENSE_ENCRYPTION_KEY must be 32 bytes, base64 encoded (npm run keygen).");
    cachedKey = key;
    return key;
  }
  // Never fall back to a throwaway key on a real deployment: Netlify functions
  // don't always run with NODE_ENV=production, so check the storage mode too.
  if (process.env.NODE_ENV === "production" || process.env.ADMITLENSE_STORAGE === "blobs" || process.env.NETLIFY) {
    throw new Error("ADMITLENSE_ENCRYPTION_KEY is required in production. Generate one with: npm run keygen");
  }
  const keyFile = path.join(DATA_DIR, "dev.key");
  fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  if (!fs.existsSync(keyFile)) {
    fs.writeFileSync(keyFile, crypto.randomBytes(32).toString("base64"), { mode: 0o600 });
    console.warn("[admitlense] Generated a development encryption key at .data/dev.key. Set ADMITLENSE_ENCRYPTION_KEY in production.");
  }
  cachedKey = Buffer.from(fs.readFileSync(keyFile, "utf8").trim(), "base64");
  return cachedKey;
}

const VERSION = "v1";

export function encrypt(plain: string): string {
  const key = loadKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const ct = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [VERSION, iv.toString("base64"), tag.toString("base64"), ct.toString("base64")].join(".");
}

export function decrypt(token: string): string {
  const [ver, ivB64, tagB64, ctB64] = token.split(".");
  if (ver !== VERSION) throw new Error("Unknown ciphertext version");
  const decipher = crypto.createDecipheriv("aes-256-gcm", loadKey(), Buffer.from(ivB64, "base64"));
  decipher.setAuthTag(Buffer.from(tagB64, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(ctB64, "base64")), decipher.final()]).toString("utf8");
}

// Unguessable record ids: the id is the student's only access token in this
// MVP (no accounts yet), so it must not be enumerable.
export function newId(): string {
  return crypto.randomBytes(18).toString("base64url");
}
