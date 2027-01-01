/**
 * Platform crypto, matching the Go and PHP SDKs and the web app byte for byte.
 * Uses WebCrypto, so it runs in browsers and Node.js 22+. A key is a raw
 * string; ciphertext is base64(IV[12] + ciphertext + tag[16]).
 *
 *  - data key:  PBKDF2-HMAC-SHA256 over the key's UTF-8 bytes -> 32-byte AES key.
 *  - key proof: "v2:" + base64(HMAC-SHA256(dataKey, "dotenv:key-proof:v2")).
 */

import { DecryptionError } from "../errors";

export const KEY_PROOF_ITERATIONS = 600000;

const webCrypto = (): Crypto => {
  const c = (globalThis as { crypto?: Crypto }).crypto;
  if (!c || !c.subtle) {
    throw new Error("WebCrypto (crypto.subtle) is not available in this environment");
  }
  return c;
};

const subtle = (): SubtleCrypto => webCrypto().subtle;

/** Normalize an iteration count: zero/negative/undefined falls back to the default. */
function normalizeIterations(iterations: number): number {
  return iterations > 0 ? iterations : KEY_PROOF_ITERATIONS;
}

function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i] ?? 0);
  return btoa(bin);
}

/** The key's UTF-8 bytes, '0'-padded or truncated to exactly 32 bytes. */
function padKey(key: string): Uint8Array<ArrayBuffer> {
  const padded = new Uint8Array(32).fill(0x30);
  padded.set(new TextEncoder().encode(key).subarray(0, 32));
  return padded;
}

async function pbkdf2(passwordBytes: Uint8Array<ArrayBuffer>, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<Uint8Array<ArrayBuffer>> {
  const baseKey = await subtle().importKey("raw", passwordBytes, "PBKDF2", false, ["deriveBits"]);
  const bits = await subtle().deriveBits(
    { name: "PBKDF2", salt, iterations: normalizeIterations(iterations), hash: "SHA-256" },
    baseKey,
    256,
  );
  return new Uint8Array(bits);
}

export const KEY_PROOF_PREFIX = "v2:";

/** The key proof sent on writes. */
export interface KeyProofs {
  /** @deprecated The server accepts only `v2`; always empty. */
  legacy: string;
  v2: string;
}

/** v2 key proof, one-way over the data key. */
export async function deriveKeyProof(key: string, saltB64: string, iterations: number): Promise<string> {
  const dataKey = await deriveDataKey(key, saltB64, iterations);
  const hmacKey = await subtle().importKey("raw", dataKey, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await subtle().sign("HMAC", hmacKey, new TextEncoder().encode("dotenv:key-proof:v2"));
  return KEY_PROOF_PREFIX + bytesToBase64(new Uint8Array(mac));
}

/**
 * Pre-v2 proof format.
 *
 * @deprecated The server no longer accepts this format; use deriveKeyProof.
 */
export async function deriveLegacyKeyProof(key: string, saltB64: string, iterations: number): Promise<string> {
  const proof = await pbkdf2(padKey(key), base64ToBytes(saltB64), normalizeIterations(iterations));
  return bytesToBase64(proof);
}

/**
 * The v2 key proof in `v2`.
 *
 * @deprecated Use deriveKeyProof.
 */
export async function deriveKeyProofs(key: string, saltB64: string, iterations: number): Promise<KeyProofs> {
  return { legacy: "", v2: await deriveKeyProof(key, saltB64, iterations) };
}

const KEY_PROOF_SALT_BYTES = 16;

/** A new client-managed key's proof parameters, sent as key_check, key_check_salt and key_check_iterations. */
export interface GeneratedKeyProof {
  salt: string;
  proof: string;
  iterations: number;
}

/** A fresh random salt and the matching v2 proof, for establishing a client-managed key (project create or key rotation). */
export async function generateKeyProof(key: string): Promise<GeneratedKeyProof> {
  const salt = bytesToBase64(webCrypto().getRandomValues(new Uint8Array(KEY_PROOF_SALT_BYTES)));
  return { salt, proof: await deriveKeyProof(key, salt, KEY_PROOF_ITERATIONS), iterations: KEY_PROOF_ITERATIONS };
}

/** Constant-time-ish check that a key matches a stored v2 proof; a proof in any other format never matches. */
export async function verifyKeyProof(
  key: string,
  saltB64: string,
  iterations: number,
  expectedProofB64: string,
): Promise<boolean> {
  if (!expectedProofB64.startsWith(KEY_PROOF_PREFIX)) return false;
  const got = await deriveKeyProof(key, saltB64, iterations);
  if (got.length !== expectedProofB64.length) return false;
  let diff = 0;
  for (let i = 0; i < got.length; i++) diff |= got.charCodeAt(i) ^ expectedProofB64.charCodeAt(i);
  return diff === 0;
}

/** Derive the raw 32-byte AES-256 data key from the RAW key (UTF-8). */
export async function deriveDataKey(key: string, saltB64: string, iterations: number): Promise<Uint8Array<ArrayBuffer>> {
  if (key === "") throw new Error("Encryption key must not be empty");
  return pbkdf2(new TextEncoder().encode(key), base64ToBytes(saltB64), normalizeIterations(iterations));
}

/** AES-256-GCM encrypt under the data key derived from the key, the project's keyCheckSalt and keyCheckIterations. */
export async function encryptWithKey(data: string, key: string, saltB64: string, iterations: number): Promise<string> {
  return encryptWithDataKey(data, await deriveDataKey(key, saltB64, iterations));
}

/** AES-256-GCM decrypt data written by encryptWithKey. */
export async function decryptWithKey(encryptedData: string, key: string, saltB64: string, iterations: number): Promise<string> {
  return decryptWithDataKey(encryptedData, await deriveDataKey(key, saltB64, iterations));
}

/** AES-256-GCM encrypt with raw 32-byte key bytes. */
export async function encryptWithDataKey(data: string, keyBytes: Uint8Array): Promise<string> {
  if (keyBytes.length !== 32) throw new Error("Data key must be 32 bytes");
  const iv = webCrypto().getRandomValues(new Uint8Array(12));
  const key = await subtle().importKey("raw", toBufferSource(keyBytes), { name: "AES-GCM" }, false, ["encrypt"]);
  const ct = new Uint8Array(
    await subtle().encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(data)),
  );
  const combined = new Uint8Array(iv.length + ct.length);
  combined.set(iv, 0);
  combined.set(ct, iv.length);
  return bytesToBase64(combined);
}

/** AES-256-GCM decrypt with raw 32-byte key bytes. */
export async function decryptWithDataKey(encryptedData: string, keyBytes: Uint8Array): Promise<string> {
  if (keyBytes.length !== 32) throw new Error("Data key must be 32 bytes");
  let data: Uint8Array<ArrayBuffer>;
  try {
    data = base64ToBytes(encryptedData);
  } catch (error) {
    throw decryptionFailed(error);
  }
  if (data.length < 12 + 16) throw new DecryptionError("Invalid encrypted data format");
  // slice (not subarray): fresh ArrayBuffer-backed copies satisfy WebCrypto's
  // BufferSource types under TS 5.9's ArrayBuffer/SharedArrayBuffer split.
  const iv = data.slice(0, 12);
  const ct = data.slice(12);
  const key = await subtle().importKey("raw", toBufferSource(keyBytes), { name: "AES-GCM" }, false, ["decrypt"]);
  let plain: ArrayBuffer;
  try {
    plain = await subtle().decrypt({ name: "AES-GCM", iv }, key, ct);
  } catch (error) {
    throw decryptionFailed(error);
  }
  return new TextDecoder().decode(plain);
}

function decryptionFailed(error: unknown): DecryptionError {
  return new DecryptionError(error instanceof Error ? error.message : String(error), error);
}

/** Copy arbitrary Uint8Array views into a fresh ArrayBuffer-backed array. */
function toBufferSource(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(bytes.length);
  out.set(bytes);
  return out;
}

/**
 * AES-256-GCM encrypt with a project key string (padded to 32 bytes).
 *
 * @deprecated Use encryptWithKey.
 */
export async function encryptWithProjectKey(data: string, key: string): Promise<string> {
  if (key === "") throw new Error("Project key must not be empty");
  return encryptWithDataKey(data, padKey(key));
}

/**
 * AES-256-GCM decrypt data under a key without a salt, with the key string padded to 32 bytes.
 *
 * @deprecated Only for data under a key without a salt; use decryptWithKey.
 */
export async function decryptWithLegacyProjectKey(encryptedData: string, key: string): Promise<string> {
  if (key === "") throw new Error("Project key must not be empty");
  return decryptWithDataKey(encryptedData, padKey(key));
}

/**
 * AES-256-GCM decrypt with a project key string (padded to 32 bytes).
 *
 * @deprecated Use decryptWithKey, or decryptWithLegacyProjectKey for data under a key without a salt.
 */
export async function decryptWithProjectKey(encryptedData: string, key: string): Promise<string> {
  return decryptWithLegacyProjectKey(encryptedData, key);
}
