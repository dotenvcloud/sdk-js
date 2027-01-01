import {
  deriveLegacyKeyProof,
  deriveDataKey,
  deriveKeyProof,
  verifyKeyProof,
  encryptWithProjectKey,
  decryptWithProjectKey,
  decryptWithDataKey,
} from "../src/encryption";

// Cross-language vectors produced by the authoritative implementation
// (apps/web App\Services\EncryptionService) — identical across Go/JS/PHP SDKs.
const SALT = "AAAAAAAAAAAAAAAAAAAAAA=="; // 16 zero bytes
const KEY = "my-secret-key";
const EXPECTED_PROOF = "t1blQrcqLOrq70tPts7ZMKO93Yb14kmiSEmfJ2yhLUU=";
const EXPECTED_DATA_KEY = "63b130/bcmRACdUDPor1auEY8TlSGiqtxAJOatrrznw=";

function toBase64(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i] ?? 0);
  return Buffer.from(bin, "binary").toString("base64");
}

describe("encryption cross-language vectors", () => {
  test("deriveLegacyKeyProof matches the pre-v2 vector", async () => {
    expect(await deriveLegacyKeyProof(KEY, SALT, 600000)).toBe(EXPECTED_PROOF);
  });

  test("deriveDataKey matches the vector", async () => {
    expect(toBase64(await deriveDataKey(KEY, SALT, 600000))).toBe(EXPECTED_DATA_KEY);
  });

  test("verifyKeyProof accepts the right key and rejects a wrong one", async () => {
    const proof = await deriveKeyProof(KEY, SALT, 600000);

    expect(await verifyKeyProof(KEY, SALT, 600000, proof)).toBe(true);
    expect(await verifyKeyProof("wrong-key", SALT, 600000, proof)).toBe(false);
  });

  test("verifyKeyProof rejects a pre-v2 proof", async () => {
    expect(await verifyKeyProof(KEY, SALT, 600000, EXPECTED_PROOF)).toBe(false);
  });

  test("project key round-trips", async () => {
    const cipher = await encryptWithProjectKey("FOO=bar\nBAZ=qux", KEY);
    expect(await decryptWithProjectKey(cipher, KEY)).toBe("FOO=bar\nBAZ=qux");
  });

  test.each(["clé-secrète-ü-🔑", "é".repeat(31), "🔑".repeat(16) + "x", "short"])(
    "project key %s is the UTF-8 bytes '0'-padded or truncated to 32 bytes",
    async (key) => {
      const padded = new Uint8Array(32).fill(0x30);
      padded.set(new TextEncoder().encode(key).subarray(0, 32));

      const cipher = await encryptWithProjectKey("FOO=bär", key);

      expect(await decryptWithDataKey(cipher, padded)).toBe("FOO=bär");
    },
  );
});
